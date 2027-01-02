import * as THREE from 'three';

/** قطع أجهزة جاهزة تتركّب مع بعض: إطار، مقاعد، عمود أوزان، كيبل، بار، دمبل… */
export const MAT = {
  frame: new THREE.MeshStandardMaterial({ color: 0x0f6b4c, roughness: 0.45, metalness: 0.3 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xbfc4c7, roughness: 0.32, metalness: 0.55 }),
  pad: new THREE.MeshStandardMaterial({ color: 0x1d2225, roughness: 0.8 }),
  plate: new THREE.MeshStandardMaterial({ color: 0x2b3134, roughness: 0.5, metalness: 0.4 }),
  volt: new THREE.MeshStandardMaterial({ color: 0xd4f04a, roughness: 0.5 }),
  mat: new THREE.MeshStandardMaterial({ color: 0x24443a, roughness: 0.9 }),
};

export type V3 = THREE.Vector3;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Y = new THREE.Vector3(0, 1, 0);

export interface Kit {
  group: THREE.Group;
  box: (w: number, h: number, d: number, m: THREE.Material, p: [number, number, number]) => THREE.Mesh;
  pad: (w: number, h: number, d: number, p: [number, number, number], rot?: [number, number, number]) => THREE.Mesh;
  cyl: (r: number, m: THREE.Material, len?: number) => THREE.Mesh;
  ball: (r: number, m: THREE.Material, p: [number, number, number], s?: [number, number, number]) => THREE.Mesh;
  /** يضع أسطوانة بين نقطتين ويمدّها بطول المسافة */
  rod: (mesh: THREE.Object3D, a: V3, b: V3) => void;
  /** برج أوزان: الأقراص العليا ترتفع مع الجهد */
  stack: (x: number, z: number, opts?: { h?: number; rotY?: number }) => { lift: (p: number) => void; top: V3 };
  /** كيبل بين نقطتين يتحدّث كل إطار */
  cable: () => (a: V3, b: V3) => void;
  /** دمبل مربوط باليد */
  dumbbell: (hand: THREE.Object3D, neutral?: boolean) => void;
  /** قاعدة أرضية بإطار أخضر */
  base: (w: number, d: number, z?: number) => void;
}

export function makeKit(scene: THREE.Scene): Kit {
  const group = new THREE.Group();
  scene.add(group);
  const put = <T extends THREE.Object3D>(o: T) => { o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } }); group.add(o); return o; };
  const box: Kit['box'] = (w, h, d, m, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(...p); return put(o); };
  const pad: Kit['pad'] = (w, h, d, p, rot) => {
    const r = Math.min(0.05, w / 4, h / 4), s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 3 });
    g.translate(0, 0, -d / 2);
    const o = new THREE.Mesh(g, MAT.pad); o.position.set(...p); if (rot) o.rotation.set(...rot); return put(o);
  };
  const cyl: Kit['cyl'] = (r, m, len = 1) => put(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 18), m));
  const ball: Kit['ball'] = (r, m, p, sc) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); o.position.set(...p); if (sc) o.scale.set(...sc); return put(o); };
  const rod: Kit['rod'] = (mesh, a, b) => {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length() || 1e-4;
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.quaternion.setFromUnitVectors(Y, d.divideScalar(len));
    mesh.scale.set(1, len, 1);
  };
  const stack: Kit['stack'] = (x, z, opts = {}) => {
    const h = opts.h ?? 2.0, g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = opts.rotY ?? 0;
    for (const sx of [-0.17, 0.17]) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.05), MAT.frame); o.position.set(sx, h / 2, 0); g.add(o); }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.1), MAT.frame); topBar.position.set(0, h, 0); g.add(topBar);
    const plates: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.16), MAT.plate); o.position.set(0, 0.08 + i * 0.04, 0); g.add(o); plates.push(o); }
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.2), MAT.volt); g.add(pin);
    const rodM = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 8), MAT.metal); g.add(rodM);
    put(g);
    const lift = (p: number) => {
      const l = 0.13 * p;
      for (let i = 7; i < 12; i++) plates[i].position.y = 0.08 + i * 0.04 + l;
      pin.position.y = 0.08 + 7 * 0.04 + l;
      const y0 = 0.08 + 11 * 0.04 + l;
      rodM.position.set(0, (y0 + h) / 2, 0); rodM.scale.y = h - y0;
    };
    lift(0);
    return { lift, top: g.localToWorld(new THREE.Vector3(0, h - 0.03, 0)) };
  };
  const cable: Kit['cable'] = () => { const m = cyl(0.006, MAT.metal); return (a, b) => rod(m, a, b); };
  const dumbbell: Kit['dumbbell'] = (hand, neutral) => {
    const g = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 12), MAT.metal); bar.rotation.z = Math.PI / 2; g.add(bar);
    for (const sx of [-0.085, 0.085]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 20), MAT.plate); w.rotation.z = Math.PI / 2; w.position.x = sx; g.add(w); }
    g.traverse((c) => { if ((c as THREE.Mesh).isMesh) c.castShadow = true; });
    g.position.set(0, -0.01, 0);
    if (neutral) g.rotation.y = Math.PI / 2;
    hand.add(g);
  };
  const base: Kit['base'] = (w, d, z = 0) => {
    box(0.07, 0.05, d, MAT.frame, [w / 2, 0.025, z]); box(0.07, 0.05, d, MAT.frame, [-w / 2, 0.025, z]);
    box(w + 0.07, 0.05, 0.07, MAT.frame, [0, 0.025, z - d / 2]); box(w + 0.07, 0.05, 0.07, MAT.frame, [0, 0.025, z + d / 2]);
  };
  return { group, box, pad, cyl, ball, rod, stack, cable, dumbbell, base };
}
