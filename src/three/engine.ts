import * as THREE from 'three';
import { buildRig, lerpPose, mergePose, RED, SKIN, type MuscleId, type Pose, type Rig } from './rig';
import { makeKit, type Kit } from './kit';

export type Timing = 'lift' | 'hold' | 'alt';
export interface Mistake {
  t: string;
  a?: Pose; b?: Pose;
  /** عضلات تتلوّن بالخطأ (مثل الترابيس عند رفع الكتف) */
  extra?: MuscleId[];
}
export interface ExerciseSpec {
  build: (k: Kit, rig: Rig) => ((p: number) => void) | void;
  a: Pose; b: Pose;
  timing?: Timing;
  cycle?: number;
  primary: MuscleId[];
  secondary?: MuscleId[];
  mistakes: Mistake[];
  view?: { az?: number; el?: number; dist?: number; target?: [number, number, number] };
}

export interface Controller {
  setMuscle: (id: MuscleId | 'all') => void;
  setMistake: (i: number) => void;
  setPlaying: (b: boolean) => void;
  setSpeed: (s: number) => void;
  seek: (t: number) => void;
  onProgress: (cb: (t: number) => void) => void;
  dispose: () => void;
}

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
function phase(t: number, timing: Timing): number {
  if (timing === 'hold') return 0.5 + 0.5 * Math.sin(t * Math.PI * 2); // تنفّس خفيف أثناء الثبات
  if (t < 0.4) return ease(t / 0.4);
  if (t < 0.52) return 1;
  return 1 - ease((t - 0.52) / 0.48);
}

export function mount(host: HTMLElement, spec: ExerciseSpec): Controller {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c4bc, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(1.6, 3.4, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -1.2, near: 0.5, far: 9 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfffe9, 0.7); fill.position.set(-2, 1.5, -1.5); scene.add(fill);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const rig = buildRig();
  scene.add(rig.root);
  rig.apply(spec.a);
  const kit = makeKit(scene);
  const update = spec.build(kit, rig) || (() => undefined);
  const timing = spec.timing ?? 'lift';

  // الكاميرا: تتمركز تلقائيًا حول المجسّم والجهاز
  const box = new THREE.Box3().setFromObject(rig.root).union(new THREE.Box3().setFromObject(kit.group));
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const target = spec.view?.target ? new THREE.Vector3(...spec.view.target) : new THREE.Vector3(center.x, Math.max(0.45, center.y * 0.92), center.z);
  const baseView = { az: spec.view?.az ?? 0.6, el: spec.view?.el ?? 0.22 };
  let az = baseView.az, el = baseView.el;
  let dist = spec.view?.dist ?? Math.max(2.6, Math.max(size.x, size.y * 1.1, size.z) * 1.55);
  let aim: [number, number] | null = null;
  const place = () => {
    if (aim && !drag) {
      const d = ((aim[0] - az + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      az += d * 0.08; el += (aim[1] - el) * 0.08;
      if (Math.abs(d) < 0.002 && Math.abs(aim[1] - el) < 0.002) aim = null;
    }
    camera.position.set(target.x + dist * Math.sin(az) * Math.cos(el), target.y + dist * Math.sin(el), target.z + dist * Math.cos(az) * Math.cos(el));
    camera.lookAt(target);
  };

  let drag: { x: number; y: number; az: number; el: number } | null = null;
  const el0 = renderer.domElement;
  el0.style.touchAction = 'none';
  const down = (e: PointerEvent) => { aim = null; drag = { x: e.clientX, y: e.clientY, az, el }; el0.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    az = drag.az - (e.clientX - drag.x) * 0.01;
    el = Math.max(-0.1, Math.min(1.2, drag.el + (e.clientY - drag.y) * 0.006));
  };
  const up = () => { drag = null; };
  const wheel = (e: WheelEvent) => { e.preventDefault(); dist = Math.max(1.8, Math.min(8, dist + e.deltaY * 0.003)); };
  el0.addEventListener('pointerdown', down); el0.addEventListener('pointermove', move);
  el0.addEventListener('pointerup', up); el0.addEventListener('pointercancel', up);
  el0.addEventListener('wheel', wheel, { passive: false });

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  // العضلات المستهدفة: الأساسية أقوى من المساعدة
  const all = new Set<MuscleId>([...spec.primary, ...(spec.secondary ?? [])]);
  let muscle: MuscleId | 'all' = 'all', mistake = -1, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, speed = 1, t = 0.15;
  const cur = { w: 0 }; // نعومة الانتقال بين الأداء الصحيح والخطأ
  let progress: (t: number) => void = () => undefined;
  let last = performance.now(), raf = 0, visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(host);

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    if (playing) { t = (t + dt * speed / (spec.cycle ?? 3.4)) % 1; progress(t); }
    const p = phase(t, timing);
    const m = mistake >= 0 ? spec.mistakes[mistake] : null;
    cur.w += ((m ? 1 : 0) - cur.w) * 0.1;
    let A = spec.a, B = spec.b;
    if (m && cur.w > 0.01) {
      A = lerpPose(spec.a, mergePose(spec.a, m.a), cur.w);
      B = lerpPose(spec.b, mergePose(spec.b, m.b), cur.w);
    } else if (lastMistake && cur.w > 0.01) {
      A = lerpPose(spec.a, mergePose(spec.a, lastMistake.a), cur.w);
      B = lerpPose(spec.b, mergePose(spec.b, lastMistake.b), cur.w);
    }
    if (m) lastMistake = m;
    rig.apply(lerpPose(A, B, p));
    update(p);
    const eff = timing === 'hold' ? 0.75 + 0.25 * p : 0.35 + 0.65 * p;
    for (const id of Object.keys(rig.muscles) as MuscleId[]) {
      let k = 0;
      if (muscle === 'all') k = spec.primary.includes(id) ? eff : all.has(id) ? 0.55 * eff : 0;
      else if (muscle === id) k = 0.6 + 0.4 * (timing === 'hold' ? 1 : p);
      if (m?.extra?.includes(id)) k = Math.max(k, 0.9);
      const mat = rig.muscles[id];
      mat.color.copy(SKIN).lerp(RED, k);
      mat.emissive.setRGB(0.35 * k, 0.04 * k, 0.02 * k);
    }
    place();
    renderer.render(scene, camera);
  };
  let lastMistake: Mistake | null = null;
  raf = requestAnimationFrame(frame);

  // زاوية تلقائية توضّح العضلة المختارة (أمام/خلف)
  const BACK: MuscleId[] = ['rearDelt', 'lats', 'rhom', 'traps', 'triceps', 'lowBack', 'glutes', 'hams', 'calves', 'gluteMed'];
  return {
    setMuscle: (id) => {
      muscle = id;
      if (id === 'all') aim = [baseView.az, baseView.el];
      else aim = BACK.includes(id) ? [0.15, 0.3] : [Math.PI - 0.5, 0.2];
    },
    setMistake: (i) => { mistake = i; },
    setPlaying: (b) => { playing = b; last = performance.now(); },
    setSpeed: (s) => { speed = s; },
    seek: (x) => { t = x; },
    onProgress: (cb) => { progress = cb; },
    dispose: () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      el0.removeEventListener('pointerdown', down); el0.removeEventListener('pointermove', move);
      el0.removeEventListener('pointerup', up); el0.removeEventListener('pointercancel', up); el0.removeEventListener('wheel', wheel);
      scene.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) { mm.geometry.dispose(); } });
      renderer.dispose(); el0.remove();
    },
  };
}
