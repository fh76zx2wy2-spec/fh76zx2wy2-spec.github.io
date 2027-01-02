import * as THREE from 'three';

/**
 * مجسّم 45/4: هيكل بسيط بمفاصل (Forward Kinematics).
 * الوحدة بالمتر. الوجه نحو -z، والأعلى +y، واليمين +x.
 * كل وضعية تُكتب بزوايا بالدرجات، والحركة تنتقل بين وضعيتين A وB.
 */

export type Side = -1 | 1;
export interface ArmPose { flex?: number; abd?: number; h?: number; twist?: number; el?: number; wrist?: number }
export interface LegPose { flex?: number; abd?: number; kn?: number; an?: number; yaw?: number }
export interface Pose {
  root?: [number, number, number];
  rot?: [number, number, number]; // pitch, yaw, roll
  spine?: number; // انحناء أمامي للبطن (+ للأمام)
  chest?: number; // انحناء أمامي للصدر
  bend?: number; // ميل جانبي
  twist?: number; // لف الجذع
  neck?: number;
  shrug?: number; // رفع الكتفين (0..1)
  arm?: ArmPose; armL?: ArmPose; armR?: ArmPose;
  leg?: LegPose; legL?: LegPose; legR?: LegPose;
}

export type MuscleId =
  | 'chest' | 'frontDelt' | 'sideDelt' | 'rearDelt' | 'lats' | 'rhom' | 'traps'
  | 'biceps' | 'triceps' | 'forearm' | 'abs' | 'obliques' | 'lowBack'
  | 'glutes' | 'gluteMed' | 'quads' | 'hams' | 'adductors' | 'calves';

export const MUSCLE_AR: Record<MuscleId, string> = {
  chest: 'الصدر', frontDelt: 'الكتف الأمامي', sideDelt: 'الكتف الجانبي', rearDelt: 'الكتف الخلفي',
  lats: 'الظهر العريض', rhom: 'أعلى الظهر', traps: 'الترابيس', biceps: 'البايسبس', triceps: 'الترايسبس',
  forearm: 'الساعد', abs: 'البطن', obliques: 'الخواصر', lowBack: 'أسفل الظهر', glutes: 'المؤخرة',
  gluteMed: 'جانب المؤخرة', quads: 'الفخذ الأمامي', hams: 'الفخذ الخلفي', adductors: 'الفخذ الداخلي', calves: 'السمانة',
};

const D = Math.PI / 180;
export const SKIN = new THREE.Color(0xd5dade);
export const RED = new THREE.Color(0xe5483c);

export interface Rig {
  root: THREE.Object3D;
  apply: (p: Pose) => void;
  joints: {
    hand: (s: Side) => THREE.Vector3;
    elbow: (s: Side) => THREE.Vector3;
    shoulder: (s: Side) => THREE.Vector3;
    knee: (s: Side) => THREE.Vector3;
    ankle: (s: Side) => THREE.Vector3;
    toe: (s: Side) => THREE.Vector3;
    hip: (s: Side) => THREE.Vector3;
    chest: () => THREE.Vector3;
    head: () => THREE.Vector3;
    pelvis: () => THREE.Vector3;
    handNode: (s: Side) => THREE.Object3D;
    footNode: (s: Side) => THREE.Object3D;
  };
  muscles: Record<MuscleId, THREE.MeshStandardMaterial>;
}

export function buildRig(): Rig {
  const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.5, metalness: 0.04 });
  const mats = {} as Record<MuscleId, THREE.MeshStandardMaterial>;
  for (const id of Object.keys(MUSCLE_AR) as MuscleId[]) mats[id] = new THREE.MeshStandardMaterial({ color: SKIN.clone(), roughness: 0.45 });

  const node = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
  const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], s?: [number, number, number]) => {
    const o = new THREE.Mesh(geo, m); o.position.set(...p); if (s) o.scale.set(...s);
    o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
  };
  const sph = (r: number) => new THREE.SphereGeometry(r, 26, 18);
  const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 6, 16);
  const mus = (parent: THREE.Object3D, id: MuscleId, p: [number, number, number], s: [number, number, number]) => mesh(parent, sph(1), mats[id], p, s);

  const root = new THREE.Object3D();
  // الحوض
  mesh(root, sph(1), skin, [0, 0, 0.01], [0.17, 0.11, 0.12]);
  mus(root, 'glutes', [0.072, -0.03, 0.085], [0.085, 0.09, 0.05]);
  mus(root, 'glutes', [-0.072, -0.03, 0.085], [0.085, 0.09, 0.05]);
  mus(root, 'gluteMed', [0.14, 0.02, 0.03], [0.04, 0.06, 0.06]);
  mus(root, 'gluteMed', [-0.14, 0.02, 0.03], [0.04, 0.06, 0.06]);

  // الجذع: بطن + صدر
  const spine = node(root, 0, 0.06, 0);
  mesh(spine, cap(0.135, 0.12), skin, [0, 0.1, 0.005], [1.12, 1, 0.78]);
  mus(spine, 'abs', [0, 0.11, -0.09], [0.075, 0.13, 0.03]);
  mus(spine, 'obliques', [0.11, 0.09, -0.04], [0.035, 0.1, 0.06]);
  mus(spine, 'obliques', [-0.11, 0.09, -0.04], [0.035, 0.1, 0.06]);
  mus(spine, 'lowBack', [0.045, 0.08, 0.085], [0.04, 0.11, 0.03]);
  mus(spine, 'lowBack', [-0.045, 0.08, 0.085], [0.04, 0.11, 0.03]);
  const chest = node(spine, 0, 0.2, 0);
  const chestMesh = mesh(chest, sph(1), skin, [0, 0.13, 0], [0.2, 0.19, 0.125]);
  mus(chest, 'chest', [0.08, 0.16, -0.095], [0.085, 0.07, 0.035]);
  mus(chest, 'chest', [-0.08, 0.16, -0.095], [0.085, 0.07, 0.035]);
  mus(chest, 'lats', [0.13, 0.07, 0.055], [0.05, 0.12, 0.045]);
  mus(chest, 'lats', [-0.13, 0.07, 0.055], [0.05, 0.12, 0.045]);
  mus(chest, 'rhom', [0.07, 0.16, 0.1], [0.06, 0.1, 0.03]);
  mus(chest, 'rhom', [-0.07, 0.16, 0.1], [0.06, 0.1, 0.03]);
  const traps = mus(chest, 'traps', [0, 0.29, 0.045], [0.15, 0.055, 0.06]);
  const neck = node(chest, 0, 0.3, 0);
  mesh(neck, cap(0.045, 0.06), skin, [0, 0.03, 0]);
  const head = node(neck, 0, 0.1, 0);
  mesh(head, sph(0.1), skin, [0, 0.05, -0.015], [0.9, 1.12, 1]);

  // الذراعان: يد -> (لف أفقي) -> رفع أمامي -> رفع جانبي -> لف ذاتي -> العضد
  type ArmNodes = { base: THREE.Object3D; h: THREE.Object3D; f: THREE.Object3D; a: THREE.Object3D; t: THREE.Object3D; el: THREE.Object3D; wr: THREE.Object3D; hand: THREE.Object3D };
  const arms = {} as Record<Side, ArmNodes>;
  for (const s of [-1, 1] as Side[]) {
    const base = node(chest, s * 0.2, 0.235, -0.005);
    const h = node(base), f = node(h), a = node(f), t = node(a);
    mesh(t, sph(0.07), skin, [0, 0, 0]);
    mus(t, 'frontDelt', [0, -0.02, -0.045], [0.05, 0.06, 0.035]);
    mus(t, 'sideDelt', [s * 0.045, -0.02, 0], [0.035, 0.06, 0.05]);
    mus(t, 'rearDelt', [0, -0.02, 0.045], [0.05, 0.06, 0.035]);
    mesh(t, cap(0.05, 0.19), skin, [0, -0.145, 0]);
    mus(t, 'biceps', [0, -0.15, -0.035], [0.035, 0.08, 0.03]);
    mus(t, 'triceps', [0, -0.14, 0.035], [0.037, 0.09, 0.03]);
    const el = node(t, 0, -0.285, 0);
    mesh(el, sph(0.045), skin, [0, 0, 0]);
    mesh(el, cap(0.042, 0.19), skin, [0, -0.13, 0]);
    mus(el, 'forearm', [0, -0.09, -0.02], [0.035, 0.07, 0.03]);
    const wr = node(el, 0, -0.265, 0);
    const hand = node(wr, 0, -0.045, 0);
    mesh(wr, sph(1), skin, [0, -0.045, 0], [0.038, 0.055, 0.026]);
    arms[s] = { base, h, f, a, t, el, wr, hand };
  }

  // الرجلان
  type LegNodes = { hip: THREE.Object3D; yaw: THREE.Object3D; kn: THREE.Object3D; an: THREE.Object3D; toe: THREE.Object3D };
  const legs = {} as Record<Side, LegNodes>;
  for (const s of [-1, 1] as Side[]) {
    const hip = node(root, s * 0.095, -0.03, 0);
    const yaw = node(hip);
    mesh(yaw, cap(0.075, 0.3), skin, [0, -0.2, 0]);
    mus(yaw, 'quads', [0, -0.2, -0.05], [0.055, 0.15, 0.04]);
    mus(yaw, 'hams', [0, -0.21, 0.05], [0.05, 0.14, 0.035]);
    mus(yaw, 'adductors', [-s * 0.045, -0.12, -0.005], [0.03, 0.11, 0.045]);
    const kn = node(yaw, 0, -0.43, 0);
    mesh(kn, sph(0.06), skin, [0, 0, 0]);
    mesh(kn, cap(0.056, 0.3), skin, [0, -0.2, 0]);
    mus(kn, 'calves', [0, -0.13, 0.04], [0.045, 0.1, 0.035]);
    const an = node(kn, 0, -0.42, 0);
    mesh(an, sph(1), skin, [0, -0.035, -0.055], [0.05, 0.035, 0.115]);
    const toe = node(an, 0, -0.05, -0.16);
    legs[s] = { hip, yaw, kn, an, toe };
  }

  const zero = { flex: 0, abd: 0, h: 0, twist: 0, el: 0, wrist: 0 };
  const apply = (p: Pose) => {
    const [x, y, z] = p.root ?? [0, 0.98, 0];
    root.position.set(x, y, z);
    const [pi, ya, ro] = p.rot ?? [0, 0, 0];
    root.rotation.set(pi * D, ya * D, ro * D, 'YXZ');
    spine.rotation.set(-(p.spine ?? 0) * D, (p.twist ?? 0) * D * 0.5, (p.bend ?? 0) * D * 0.5);
    chest.rotation.set(-(p.chest ?? 0) * D, (p.twist ?? 0) * D * 0.5, (p.bend ?? 0) * D * 0.5);
    neck.rotation.set(-(p.neck ?? 0) * D, 0, 0);
    const shrug = (p.shrug ?? 0) * 0.045;
    traps.position.y = 0.29 + shrug * 0.6;
    traps.scale.y = 0.055 + shrug * 0.5;
    chestMesh.scale.y = 0.19;
    for (const s of [-1, 1] as Side[]) {
      const A = { ...zero, ...(p.arm ?? {}), ...((s < 0 ? p.armL : p.armR) ?? {}) };
      const n = arms[s];
      n.base.position.y = 0.235 + shrug;
      n.h.rotation.set(0, -s * A.h * D, 0);
      n.f.rotation.set(A.flex * D, 0, 0);
      n.a.rotation.set(0, 0, s * A.abd * D);
      n.t.rotation.set(0, s * A.twist * D, 0);
      n.el.rotation.set(A.el * D, 0, 0);
      n.wr.rotation.set(A.wrist * D, 0, 0);
      const L = { flex: 0, abd: 0, kn: 0, an: 0, yaw: 0, ...(p.leg ?? {}), ...((s < 0 ? p.legL : p.legR) ?? {}) };
      const g = legs[s];
      g.hip.rotation.set(L.flex * D, 0, s * L.abd * D);
      g.yaw.rotation.set(0, s * L.yaw * D, 0);
      g.kn.rotation.set(-L.kn * D, 0, 0);
      g.an.rotation.set(L.an * D, 0, 0);
    }
    root.updateMatrixWorld(true);
  };

  const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
  return {
    root, apply, muscles: mats,
    joints: {
      hand: (s) => wp(arms[s].hand), elbow: (s) => wp(arms[s].el), shoulder: (s) => wp(arms[s].base),
      knee: (s) => wp(legs[s].kn), ankle: (s) => wp(legs[s].an), toe: (s) => wp(legs[s].toe), hip: (s) => wp(legs[s].hip),
      chest: () => wp(chest).add(new THREE.Vector3(0, 0.13, 0)), head: () => wp(head), pelvis: () => wp(root),
      handNode: (s) => arms[s].hand, footNode: (s) => legs[s].an,
    },
  };
}

/** دمج وضعيتين بنسبة t (0..1) */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const mix = (x: unknown, y: unknown): unknown => {
    if (typeof x === 'number' || typeof y === 'number') {
      const xa = typeof x === 'number' ? x : 0, ya = typeof y === 'number' ? y : 0;
      return xa + (ya - xa) * t;
    }
    if (Array.isArray(x) || Array.isArray(y)) {
      const xa = (x as number[] | undefined) ?? (y as number[]), ya = (y as number[] | undefined) ?? xa;
      return xa.map((v, i) => v + (ya[i] - v) * t);
    }
    if (x && typeof x === 'object' || y && typeof y === 'object') {
      const out: Record<string, unknown> = {};
      const xo = (x ?? {}) as Record<string, unknown>, yo = (y ?? {}) as Record<string, unknown>;
      for (const k of new Set([...Object.keys(xo), ...Object.keys(yo)])) out[k] = mix(xo[k], yo[k]);
      return out;
    }
    return x ?? y;
  };
  return mix(splitPose(a), splitPose(b)) as Pose;
}

/** الذراع/الرجل العامة تُفرد لكل جهة حتى لا تضيع قيم جهة واحدة */
export function splitPose(p: Pose): Pose {
  const { arm, leg, ...rest } = p;
  return {
    ...rest,
    armL: { ...(arm ?? {}), ...(p.armL ?? {}) }, armR: { ...(arm ?? {}), ...(p.armR ?? {}) },
    legL: { ...(leg ?? {}), ...(p.legL ?? {}) }, legR: { ...(leg ?? {}), ...(p.legR ?? {}) },
  };
}

/** يدمج تعديل وضعية (للأخطاء الشائعة) فوق وضعية أساسية */
export function mergePose(base0: Pose, over0?: Pose): Pose {
  if (!over0) return base0;
  const base = splitPose(base0), over = splitPose(over0);
  const out: Pose = { ...base };
  for (const k of Object.keys(over) as (keyof Pose)[]) {
    const v = over[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) (out as Record<string, unknown>)[k] = { ...((base[k] as object) ?? {}), ...v };
    else (out as Record<string, unknown>)[k] = v;
  }
  return out;
}
