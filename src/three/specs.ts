import { MAT, V, type Kit } from './kit';
import type { ExerciseSpec } from './engine';
import type { Pose, Rig, Side } from './rig';

/**
 * تعريف حركة كل تمرين: الجهاز + وضعية البداية A + وضعية الجهد B + العضلات + الأخطاء الشائعة.
 * الوضعيات بالدرجات. المجسّم وجهه نحو -z.
 */

const SIDES: Side[] = [-1, 1];
const SEAT = 0.55; // ارتفاع الحوض عند الجلوس
const seated = (extra: Pose = {}): Pose => ({ root: [0, SEAT, 0.12], leg: { flex: 90, kn: 90, abd: 6 }, ...extra });
const standing = (extra: Pose = {}): Pose => ({ root: [0, 0.95, 0], leg: { abd: 4 }, ...extra });

/** مقعد بظهر اختياري */
function seat(k: Kit, z: number, opts: { back?: boolean; backZ?: number; tilt?: number } = {}) {
  k.box(0.06, SEAT - 0.1, 0.06, MAT.frame, [0, (SEAT - 0.1) / 2, z]);
  k.pad(0.4, 0.36, 0.07, [0, SEAT - 0.08, z], [-Math.PI / 2, 0, 0]);
  if (opts.back) {
    const bz = opts.backZ ?? z + 0.2;
    k.box(0.06, 0.6, 0.06, MAT.frame, [0, SEAT + 0.2, bz + 0.06]);
    const b = k.pad(0.38, 0.58, 0.07, [0, SEAT + 0.33, bz], [opts.tilt ?? -0.08, 0, 0]);
    return b;
  }
  return null;
}

/** مقابض تتبع اليدين، وذراع رافعة من محور ثابت */
function handles(k: Kit, rig: Rig, pivot: (s: Side) => ReturnType<typeof V>, opts: { vertical?: boolean; len?: number } = {}) {
  const lev = SIDES.map(() => k.cyl(0.022, MAT.metal));
  const grip = SIDES.map(() => k.cyl(0.02, MAT.pad));
  return () => SIDES.forEach((s, i) => {
    const h = rig.joints.hand(s);
    const half = (opts.len ?? 0.17) / 2;
    const a = opts.vertical ? V(h.x, h.y - half, h.z) : V(h.x - s * half, h.y, h.z);
    const b = opts.vertical ? V(h.x, h.y + half, h.z) : V(h.x + s * half, h.y, h.z);
    k.rod(grip[i], a, b);
    k.rod(lev[i], pivot(s), opts.vertical ? b : V(h.x + s * half, h.y, h.z));
  });
}

export const SPECS: Record<string, ExerciseSpec> = {};

// ============ الكتف الخلفي ============
SPECS['rear-delt-machine'] = {
  build: (k, rig) => {
    k.base(0.64, 1.3, -0.25);
    seat(k, 0.14);
    k.box(0.06, 0.78, 0.06, MAT.frame, [0, 0.39, -0.2]);
    k.pad(0.32, 0.46, 0.07, [0, 0.9, -0.1]);
    const st = k.stack(0, -0.82);
    k.box(0.08, 0.08, 0.45, MAT.frame, [0, 1.98, -0.6]);
    k.rod(k.cyl(0.03, MAT.metal), V(0, 1.98, -0.42), V(0, 1.0, -0.42));
    const hub = k.cyl(0.07, MAT.frame, 0.1); hub.position.set(0, 1.0, -0.42);
    const upd = handles(k, rig, (s) => V(s * 0.05, 1.0, -0.42), { vertical: true });
    return (p) => { st.lift(p); upd(); };
  },
  a: seated({ spine: 10, chest: 6, arm: { flex: 88, h: 12, twist: 90, el: 14 } }),
  b: seated({ spine: 10, chest: 6, arm: { flex: 88, h: 88, twist: 90, el: 14 } }),
  primary: ['rearDelt'], secondary: ['rhom', 'traps'],
  mistakes: [
    { t: 'ثني الكوع وتحويل الحركة لسحب', b: { arm: { el: 75, h: 70 } } },
    { t: 'رجوع الذراع خلف خط الكتف', b: { arm: { h: 122 }, spine: -4, chest: -6 } },
    { t: 'رفع الكتف نحو الأذن', b: { shrug: 1 }, extra: ['traps'] },
  ],
  view: { az: 0.5, el: 0.22 },
};
SPECS['reverse-pec-deck'] = SPECS['rear-delt-machine'];

// ============ جهاز ضغط الصدر ============
SPECS['chest-press'] = {
  build: (k, rig) => {
    k.base(0.64, 1.3, 0.1);
    seat(k, 0.14, { back: true, backZ: 0.3 });
    const st = k.stack(0, 0.62);
    k.box(0.08, 0.08, 0.5, MAT.frame, [0, 1.98, 0.42]);
    const upd = handles(k, rig, (s) => V(s * 0.3, 1.5, 0.35), { vertical: true, len: 0.14 });
    return (p) => { st.lift(p); upd(); };
  },
  a: seated({ arm: { flex: 86, h: 72, twist: 90, el: 98 } }),
  b: seated({ arm: { flex: 86, h: 14, twist: 90, el: 6 } }),
  primary: ['chest'], secondary: ['frontDelt', 'triceps'],
  mistakes: [
    { t: 'رفع الكوعين فوق مستوى الكتف', a: { arm: { flex: 100, h: 88 } }, b: { arm: { flex: 100 } } },
    { t: 'فرد الكوع بقوة وقفله في النهاية', b: { arm: { el: -8 } } },
    { t: 'إبعاد الظهر عن المسند', b: { spine: 14, chest: 10 } },
  ],
  view: { az: 2.35, el: 0.22 },
};

// ============ سحب عالي ============
SPECS['lat-pulldown'] = {
  build: (k, rig) => {
    k.base(0.64, 1.2, -0.15);
    seat(k, 0.14);
    k.box(0.06, 0.62, 0.06, MAT.frame, [0, 0.31, -0.42]);
    k.pad(0.5, 0.12, 0.1, [0, 0.72, -0.2]);
    const st = k.stack(0, -0.62, { h: 2.3 });
    k.box(0.08, 0.08, 0.7, MAT.frame, [0, 2.3, -0.3]);
    const pul = k.cyl(0.05, MAT.frame, 0.05); pul.position.set(0, 2.24, 0.02); pul.rotation.z = Math.PI / 2;
    const bar = k.cyl(0.016, MAT.metal);
    const cab = k.cable();
    return (p) => {
      st.lift(p);
      const l = rig.joints.hand(-1), r = rig.joints.hand(1);
      const d = r.clone().sub(l).normalize();
      k.rod(bar, l.clone().addScaledVector(d, -0.18), r.clone().addScaledVector(d, 0.18));
      cab(l.clone().add(r).multiplyScalar(0.5), V(0, 2.22, 0.02));
    };
  },
  a: seated({ arm: { abd: 162, twist: -90, el: 10 } }),
  b: seated({ spine: -8, arm: { abd: 48, twist: -90, el: 112 } }),
  primary: ['lats'], secondary: ['biceps', 'rhom', 'rearDelt'],
  mistakes: [
    { t: 'سحب البار خلف الرقبة', b: { neck: 25, spine: 14, arm: { abd: 60, h: 25 } } },
    { t: 'الميلان للخلف بقوة لتحريك الوزن', b: { spine: -30, chest: -10 } },
    { t: 'رفع الكتف بدل سحب الكوع', b: { shrug: 1, arm: { abd: 90, el: 95 } }, extra: ['traps'] },
  ],
  view: { az: 0.55, el: 0.18 },
};

// ============ ضغط الكتف ============
SPECS['shoulder-press'] = {
  build: (k, rig) => {
    k.base(0.64, 1.0, 0.2);
    seat(k, 0.14, { back: true, backZ: 0.3 });
    const st = k.stack(0, 0.62, { h: 2.1 });
    k.box(0.08, 0.08, 0.35, MAT.frame, [0, 2.08, 0.46]);
    const upd = handles(k, rig, (s) => V(s * 0.32, 1.3, 0.38), { vertical: true, len: 0.13 });
    return (p) => { st.lift(p); upd(); };
  },
  a: seated({ arm: { abd: 84, twist: -90, el: 96 } }),
  b: seated({ arm: { abd: 168, twist: -90, el: 10 } }),
  primary: ['frontDelt', 'sideDelt'], secondary: ['triceps', 'traps'],
  mistakes: [
    { t: 'تقويس أسفل الظهر وإبعاده عن المسند', b: { spine: -18, chest: -8 } },
    { t: 'نزول اليدين تحت مستوى الأذن بكثير', a: { arm: { abd: 45, el: 130 } } },
    { t: 'قفل الكوع بقوة في الأعلى', b: { arm: { el: -6, abd: 176 } } },
  ],
  view: { az: 2.4, el: 0.2 },
};

// ============ جهاز البايسبس ============
SPECS['biceps-curl-machine'] = {
  build: (k, rig) => {
    k.base(0.6, 1.0, -0.1);
    seat(k, 0.14);
    k.box(0.06, 0.75, 0.06, MAT.frame, [0, 0.38, -0.3]);
    const pad = k.pad(0.52, 0.3, 0.07, [0, 0.84, -0.06], [-2.41, 0, 0]);
    void pad;
    const bar = k.cyl(0.018, MAT.metal);
    const lev = SIDES.map(() => k.cyl(0.02, MAT.metal));
    const st = k.stack(0, -0.75);
    return (p) => {
      st.lift(p);
      const l = rig.joints.hand(-1), r = rig.joints.hand(1);
      k.rod(bar, V(l.x - 0.06, l.y, l.z), V(r.x + 0.06, r.y, r.z));
      SIDES.forEach((s, i) => { const e = rig.joints.elbow(s), h = rig.joints.hand(s); k.rod(lev[i], V(s * 0.27, e.y, e.z), V(s * 0.27, h.y, h.z)); });
    };
  },
  a: seated({ spine: 14, arm: { flex: 42, abd: 6, el: 18 } }),
  b: seated({ spine: 14, arm: { flex: 42, abd: 6, el: 128 } }),
  primary: ['biceps'], secondary: ['forearm'],
  mistakes: [
    { t: 'رفع الكوع عن المسند', b: { arm: { flex: 75 } } },
    { t: 'مرجحة الجسم للخلف', b: { spine: -8, chest: -6 } },
    { t: 'نزول ناقص وعدم فرد الذراع', a: { arm: { el: 65 } } },
  ],
  view: { az: 2.2, el: 0.25 },
};

// ============ ترايسبس بالكيبل ============
SPECS['triceps-pushdown'] = {
  build: (k, rig) => {
    const st = k.stack(0, -0.5, { h: 2.1 });
    k.box(0.08, 0.08, 0.2, MAT.frame, [0, 2.08, -0.4]);
    const cab = k.cable();
    const rope = k.cyl(0.018, MAT.pad);
    return (p) => {
      st.lift(p);
      const l = rig.joints.hand(-1), r = rig.joints.hand(1), m = l.clone().add(r).multiplyScalar(0.5);
      k.rod(rope, l, r);
      cab(m, V(0, 2.02, -0.36));
    };
  },
  a: standing({ spine: 8, arm: { flex: 8, abd: -6, el: 96 } }),
  b: standing({ spine: 8, arm: { flex: 2, abd: 4, el: 4 } }),
  primary: ['triceps'], secondary: ['forearm'],
  mistakes: [
    { t: 'تحريك الكوع للأمام والخلف', a: { arm: { flex: 45, el: 120 } } },
    { t: 'الانحناء بالجسم فوق الكيبل', b: { spine: 30, chest: 12 } },
    { t: 'فتح الكوعين للجانب', a: { arm: { abd: 35 } }, b: { arm: { abd: 35 } } },
  ],
  view: { az: 0.9, el: 0.15 },
};

// ============ دفع الأرجل ============
SPECS['leg-press'] = {
  build: (k, rig) => {
    k.base(0.7, 1.9, -0.25);
    k.box(0.06, 0.38, 0.06, MAT.frame, [0, 0.19, 0.2]);
    k.pad(0.42, 0.36, 0.07, [0, 0.44, 0.18], [-Math.PI / 2, 0, 0]);
    k.pad(0.42, 0.62, 0.07, [0, 0.82, 0.42], [0.56, 0, 0]);
    k.box(0.06, 0.06, 1.0, MAT.metal, [0.32, 0.45, -0.6]);
    k.box(0.06, 0.06, 1.0, MAT.metal, [-0.32, 0.45, -0.6]);
    const plate = k.box(0.62, 0.5, 0.05, MAT.frame, [0, 0.6, -0.6]);
    const st = k.stack(-0.75, -0.3, { h: 1.5, rotY: Math.PI / 2 });
    return (p) => {
      st.lift(p);
      const a = rig.joints.ankle(1).add(rig.joints.ankle(-1)).multiplyScalar(0.5);
      const t0 = rig.joints.toe(1); plate.position.set(0, a.y + 0.05, Math.min(a.z, t0.z) - 0.04);
    };
  },
  a: { root: [0, 0.5, 0.2], rot: [32, 0, 0], leg: { flex: 125, kn: 105, abd: 10, an: 0 }, arm: { flex: 30, abd: 20, el: 20 } },
  b: { root: [0, 0.5, 0.2], rot: [32, 0, 0], leg: { flex: 70, kn: 10, abd: 10, an: -12 }, arm: { flex: 30, abd: 20, el: 20 } },
  primary: ['quads', 'glutes'], secondary: ['hams', 'adductors'],
  mistakes: [
    { t: 'قفل الركبة في نهاية الدفع', b: { leg: { kn: -6 } } },
    { t: 'نزول عميق يرفع الحوض عن المقعد', a: { leg: { flex: 140, kn: 130 }, spine: 0 } },
    { t: 'دخول الركبتين للداخل', b: { leg: { abd: -4 } }, a: { leg: { abd: -6 } } },
  ],
  view: { az: 1.1, el: 0.2 },
};

// ============ فرد الأرجل ============
SPECS['leg-extension'] = {
  build: (k, rig) => {
    k.base(0.62, 1.0, 0.0);
    seat(k, 0.14, { back: true, backZ: 0.32 });
    const st = k.stack(-0.6, 0.2, { h: 1.4, rotY: Math.PI / 2 });
    const pad = k.cyl(0.05, MAT.pad, 0.4); pad.rotation.z = Math.PI / 2;
    const lev = k.cyl(0.024, MAT.metal);
    const axle = k.cyl(0.03, MAT.metal, 0.5); axle.rotation.z = Math.PI / 2;
    return (p) => {
      st.lift(p);
      const kn = rig.joints.knee(1), a = rig.joints.ankle(1).add(rig.joints.ankle(-1)).multiplyScalar(0.5);
      axle.position.set(0.02, kn.y, kn.z);
      pad.position.set(0, a.y + 0.02, a.z - 0.07);
      k.rod(lev, V(0.27, kn.y, kn.z), V(0.27, a.y + 0.02, a.z - 0.07));
    };
  },
  a: seated({ root: [0, SEAT, 0.14], leg: { flex: 90, kn: 90, abd: 5 }, arm: { flex: 8, abd: 18, el: 10 } }),
  b: seated({ root: [0, SEAT, 0.14], leg: { flex: 90, kn: 4, abd: 5, an: 10 }, arm: { flex: 8, abd: 18, el: 10 } }),
  primary: ['quads'],
  mistakes: [
    { t: 'رفع الحوض عن المقعد', b: { root: [0, SEAT + 0.06, 0.16], leg: { flex: 75 } } },
    { t: 'ركل الوزن بسرعة وقفل الركبة', b: { leg: { kn: -8 } } },
    { t: 'نزول ناقص لا يكمل الحركة', a: { leg: { kn: 45 } } },
  ],
  view: { az: 1.9, el: 0.18 },
};

// ============ ثني الأرجل جلوس ============
SPECS['leg-curl'] = {
  build: (k, rig) => {
    k.base(0.62, 1.1, -0.05);
    seat(k, 0.14, { back: true, backZ: 0.32, tilt: 0.15 });
    const st = k.stack(-0.6, 0.2, { h: 1.4, rotY: Math.PI / 2 });
    const thigh = k.pad(0.36, 0.14, 0.07, [0, 0.72, -0.15], [-Math.PI / 2, 0, 0]);
    void thigh;
    const pad = k.cyl(0.05, MAT.pad, 0.4); pad.rotation.z = Math.PI / 2;
    const lev = k.cyl(0.024, MAT.metal);
    return (p) => {
      st.lift(p);
      const kn = rig.joints.knee(1), a = rig.joints.ankle(1).add(rig.joints.ankle(-1)).multiplyScalar(0.5);
      pad.position.set(0, a.y - 0.07, a.z + 0.03);
      k.rod(lev, V(0.27, kn.y, kn.z), V(0.27, a.y - 0.07, a.z + 0.03));
    };
  },
  a: seated({ root: [0, SEAT, 0.14], spine: -8, leg: { flex: 86, kn: 6, abd: 5 }, arm: { flex: 8, abd: 18, el: 10 } }),
  b: seated({ root: [0, SEAT, 0.14], spine: -8, leg: { flex: 86, kn: 98, abd: 5 }, arm: { flex: 8, abd: 18, el: 10 } }),
  primary: ['hams'], secondary: ['calves'],
  mistakes: [
    { t: 'رفع الحوض والظهر عن المقعد', b: { spine: 12, root: [0, SEAT + 0.05, 0.1] } },
    { t: 'رجوع سريع بدون تحكم', a: { leg: { kn: -2 } } },
    { t: 'مدى حركة قصير', b: { leg: { kn: 50 } } },
  ],
  view: { az: 1.9, el: 0.2 },
};

// ============ لانجز مشي ============
SPECS['walking-lunge'] = {
  build: (k, rig) => { k.dumbbell(rig.joints.handNode(-1), true); k.dumbbell(rig.joints.handNode(1), true); },
  a: standing({ root: [0, 0.93, 0.08], legR: { flex: 28, kn: 8, an: 0 }, legL: { flex: -14, kn: 8, an: -8 }, arm: { abd: 6 } }),
  b: standing({ root: [0, 0.57, 0.08], legR: { flex: 82, kn: 88, an: 4 }, legL: { flex: -6, kn: 78, an: -45 }, arm: { abd: 6 } }),
  primary: ['quads', 'glutes'], secondary: ['hams', 'calves'],
  mistakes: [
    { t: 'دخول الركبة الأمامية للداخل', b: { legR: { abd: -14 } } },
    { t: 'انحناء الجذع للأمام', b: { spine: 28, chest: 12 } },
    { t: 'خطوة قصيرة تدفع الركبة أمام أصابع القدم', b: { root: [0, 0.6, -0.02], legR: { flex: 60, kn: 105 } } },
  ],
  view: { az: 1.35, el: 0.15 },
};

// ============ سمانة وقوف ============
SPECS['standing-calf-machine'] = {
  build: (k, rig) => {
    k.base(0.7, 0.8, 0);
    k.box(0.5, 0.08, 0.2, MAT.plate, [0, 0.04, -0.06]);
    for (const x of [-0.32, 0.32]) k.box(0.06, 2.0, 0.06, MAT.frame, [x, 1.0, 0.25]);
    const pads = SIDES.map(() => k.pad(0.14, 0.1, 0.18, [0, 0, 0], [-Math.PI / 2, 0, 0]));
    const carriage = k.box(0.7, 0.06, 0.08, MAT.frame, [0, 1.5, 0.25]);
    const st = k.stack(0, 0.55, { h: 2.0 });
    return (p) => {
      st.lift(p);
      SIDES.forEach((s, i) => { const sh = rig.joints.shoulder(s); pads[i].position.set(sh.x, sh.y + 0.08, sh.z); });
      carriage.position.y = rig.joints.shoulder(1).y + 0.08;
    };
  },
  a: standing({ root: [0, 1.0, 0], leg: { abd: 4, an: 22 }, arm: { abd: 50, twist: -90, el: 105 } }),
  b: standing({ root: [0, 1.09, 0], leg: { abd: 4, an: -32 }, arm: { abd: 50, twist: -90, el: 105 } }),
  primary: ['calves'],
  mistakes: [
    { t: 'ثني الركبة أثناء الرفع', b: { leg: { kn: 25, flex: 12, an: -20 }, root: [0, 1.03, 0] } },
    { t: 'نزول ناقص بدون شدّ السمانة', a: { leg: { an: -5 }, root: [0, 1.05, 0] } },
    { t: 'القفز بسرعة بدل الثبات في الأعلى', b: { root: [0, 1.13, 0] } },
  ],
  view: { az: 1.3, el: 0.15 },
};

// ============ جهاز البطن ============
SPECS['machine-crunch'] = {
  build: (k, rig) => {
    k.base(0.62, 0.9, 0.1);
    seat(k, 0.14, { back: true, backZ: 0.32 });
    const st = k.stack(-0.6, 0.3, { h: 1.6, rotY: Math.PI / 2 });
    const upd = handles(k, rig, (s) => V(s * 0.3, 1.5, 0.35), { vertical: true, len: 0.12 });
    return (p) => { st.lift(p); upd(); };
  },
  a: seated({ arm: { flex: 150, abd: 20, twist: 0, el: 135 } }),
  b: seated({ spine: 30, chest: 26, neck: -10, arm: { flex: 150, abd: 20, twist: 0, el: 135 } }),
  primary: ['abs'], secondary: ['obliques'],
  mistakes: [
    { t: 'السحب باليدين بدل البطن', b: { spine: 8, chest: 6, arm: { flex: 110, el: 100 } } },
    { t: 'ثني الرقبة بقوة', b: { neck: 40 } },
    { t: 'رجوع سريع يترك الوزن يسقط', a: { spine: -10, chest: -8 } },
  ],
  view: { az: 1.9, el: 0.2 },
};

// ============ بلانك ============
const plankA: Pose = { root: [0, 0.22, 0.28], rot: [-81, 0, 0], arm: { flex: 83, abd: 8, el: 90 }, leg: { abd: 3, an: -50 } };
SPECS['plank'] = {
  build: (k) => { k.box(0.7, 0.015, 2.0, MAT.mat, [0, 0.0075, 0]); },
  a: plankA,
  b: { ...plankA, root: [0, 0.23, 0.28] },
  timing: 'hold', cycle: 4,
  primary: ['abs'], secondary: ['obliques', 'frontDelt', 'glutes'],
  mistakes: [
    { t: 'نزول الحوض للأرض', a: { spine: -14, root: [0, 0.17, 0.28] }, b: { spine: -14, root: [0, 0.17, 0.28] } },
    { t: 'رفع الحوض للأعلى', a: { leg: { flex: 30 }, spine: 14, root: [0, 0.33, 0.28] }, b: { leg: { flex: 30 }, spine: 14, root: [0, 0.33, 0.28] } },
    { t: 'إسقاط الرأس للأسفل', a: { neck: 35 }, b: { neck: 35 } },
  ],
  view: { az: 1.35, el: 0.28, dist: 3.6 },
};

// ============ ضغط دمبل مائل ============
SPECS['incline-dumbbell-press'] = {
  build: (k, rig) => {
    k.dumbbell(rig.joints.handNode(-1)); k.dumbbell(rig.joints.handNode(1));
    k.box(0.08, 0.42, 0.08, MAT.frame, [0, 0.21, 0.2]);
    k.box(0.5, 0.05, 1.0, MAT.frame, [0, 0.025, 0.2]);
    k.pad(0.36, 0.34, 0.07, [0, 0.44, 0.05], [-Math.PI / 2, 0, 0]);
    const back = k.pad(0.34, 0.8, 0.07, [0, 0.82, 0.42], [-0.58, 0, 0]);
    void back;
  },
  a: { root: [0, 0.52, 0.12], rot: [33, 0, 0], leg: { flex: 60, kn: 118, abd: 14 }, arm: { flex: 90, h: 74, twist: 90, el: 100 } },
  b: { root: [0, 0.52, 0.12], rot: [33, 0, 0], leg: { flex: 60, kn: 118, abd: 14 }, arm: { flex: 90, h: 10, twist: 90, el: 6 } },
  primary: ['chest'], secondary: ['frontDelt', 'triceps'],
  mistakes: [
    { t: 'فتح الكوعين على خط الكتف', a: { arm: { flex: 100, h: 90 } } },
    { t: 'تقويس الظهر ورفعه عن المقعد', b: { spine: -20 } },
    { t: 'اصطدام الدمبلين في الأعلى', b: { arm: { h: -6 } } },
  ],
  view: { az: 2.0, el: 0.25, dist: 3.4 },
};

// ============ الفراشة ============
SPECS['pec-deck'] = {
  build: (k, rig) => {
    k.base(0.64, 1.0, 0.15);
    seat(k, 0.14, { back: true, backZ: 0.3 });
    const st = k.stack(0, 0.6, { h: 2.0 });
    k.box(0.08, 0.08, 0.3, MAT.frame, [0, 1.98, 0.45]);
    const pads = SIDES.map(() => k.pad(0.08, 0.3, 0.06, [0, 0, 0]));
    const lev = SIDES.map(() => k.cyl(0.022, MAT.metal));
    return (p) => {
      st.lift(p);
      SIDES.forEach((s, i) => {
        const e = rig.joints.elbow(s), h = rig.joints.hand(s), m = e.clone().add(h).multiplyScalar(0.5);
        pads[i].position.copy(m).add(V(0, 0, -0.05));
        pads[i].rotation.y = Math.atan2(m.x, -(m.z - 0.3)) * 0.0;
        k.rod(lev[i], V(s * 0.05, 1.7, 0.33), V(m.x, m.y + 0.18, m.z));
      });
    };
  },
  a: seated({ arm: { flex: 90, h: 82, el: 88 } }),
  b: seated({ arm: { flex: 90, h: 12, el: 88 } }),
  primary: ['chest'], secondary: ['frontDelt'],
  mistakes: [
    { t: 'نزول الكوع تحت مستوى الكتف', a: { arm: { flex: 60 } }, b: { arm: { flex: 60 } } },
    { t: 'فتح الذراعين خلف الجسم بكثير', a: { arm: { h: 115 } } },
    { t: 'إبعاد الظهر عن المسند', b: { spine: 14, chest: 10 } },
  ],
  view: { az: 2.5, el: 0.22 },
};

// ============ سحب أرضي ============
SPECS['seated-row'] = {
  build: (k, rig) => {
    k.box(0.36, 0.06, 1.6, MAT.frame, [0, 0.2, -0.1]);
    k.box(0.08, 0.2, 0.08, MAT.frame, [0, 0.1, 0.45]);
    k.pad(0.34, 0.5, 0.07, [0, 0.27, 0.3], [-Math.PI / 2, 0, 0]);
    k.box(0.5, 0.36, 0.05, MAT.plate, [0, 0.28, -0.62]);
    const st = k.stack(0, -1.0, { h: 1.8 });
    const cab = k.cable();
    const bar = k.cyl(0.016, MAT.metal);
    return (p) => {
      st.lift(p);
      const l = rig.joints.hand(-1), r = rig.joints.hand(1), m = l.clone().add(r).multiplyScalar(0.5);
      k.rod(bar, l, r);
      cab(m, V(0, 0.42, -0.95));
    };
  },
  a: { root: [0, 0.37, 0.3], spine: 14, chest: 4, leg: { flex: 78, kn: 32, abd: 8, an: -10 }, arm: { flex: 82, abd: 4, el: 6 } },
  b: { root: [0, 0.37, 0.3], spine: -4, chest: -4, leg: { flex: 78, kn: 32, abd: 8, an: -10 }, arm: { flex: -24, abd: 10, el: 104 } },
  primary: ['lats', 'rhom'], secondary: ['biceps', 'rearDelt'],
  mistakes: [
    { t: 'الميلان للخلف بقوة', b: { spine: -28, chest: -12 } },
    { t: 'تقويس الظهر للأمام عند الرجوع', a: { spine: 34, chest: 24 } },
    { t: 'رفع الكتفين بدل ضمّ اللوحين', b: { shrug: 1 }, extra: ['traps'] },
  ],
  view: { az: 1.15, el: 0.22 },
};

// ============ فيس بول ============
SPECS['face-pull'] = {
  build: (k, rig) => {
    const st = k.stack(0, -0.95, { h: 2.1 });
    const cab = k.cable();
    const rope = [k.cyl(0.016, MAT.pad), k.cyl(0.016, MAT.pad)];
    const pul = k.cyl(0.04, MAT.frame, 0.05); pul.position.set(0, 1.55, -0.88); pul.rotation.z = Math.PI / 2;
    return (p) => {
      st.lift(p);
      const l = rig.joints.hand(-1), r = rig.joints.hand(1), m = l.clone().add(r).multiplyScalar(0.5);
      const knot = m.clone().lerp(V(0, 1.55, -0.88), 0.12);
      k.rod(rope[0], l, knot); k.rod(rope[1], r, knot);
      cab(knot, V(0, 1.55, -0.88));
    };
  },
  a: standing({ root: [0, 0.95, 0], legR: { flex: 14, kn: 6 }, legL: { flex: -8 }, arm: { flex: 96, h: 8, el: 8 } }),
  b: standing({ root: [0, 0.95, 0], legR: { flex: 14, kn: 6 }, legL: { flex: -8 }, arm: { flex: 92, h: 80, el: 112 } }),
  primary: ['rearDelt'], secondary: ['rhom', 'traps', 'biceps'],
  mistakes: [
    { t: 'نزول الكوعين والسحب للصدر', b: { arm: { flex: 40, h: 20, el: 120 } } },
    { t: 'الميلان للخلف لسحب الوزن', b: { spine: -24 } },
    { t: 'رفع الكتفين للأذن', b: { shrug: 1 }, extra: ['traps'] },
  ],
  view: { az: 0.55, el: 0.18 },
};

// ============ هامر كيرل ============
SPECS['hammer-curl'] = {
  build: (k, rig) => { k.dumbbell(rig.joints.handNode(-1), true); k.dumbbell(rig.joints.handNode(1), true); },
  a: standing({ arm: { abd: 6, el: 6 } }),
  b: standing({ arm: { abd: 6, flex: 8, el: 132 } }),
  primary: ['biceps', 'forearm'],
  mistakes: [
    { t: 'مرجحة الجسم لرفع الدمبل', b: { spine: -14 } },
    { t: 'تقدّم الكوع للأمام', b: { arm: { flex: 55 } } },
    { t: 'نزول ناقص بدون فرد الذراع', a: { arm: { el: 60 } } },
  ],
  view: { az: 2.3, el: 0.15 },
};

// ============ هيب ثرست ============
SPECS['hip-thrust'] = {
  build: (k, rig) => {
    k.box(1.2, 0.4, 0.4, MAT.pad, [0, 0.2, 0.75]);
    k.box(1.3, 0.05, 0.45, MAT.frame, [0, 0.025, 0.75]);
    const bar = k.cyl(0.022, MAT.metal, 1);
    const plates = [k.cyl(0.15, MAT.plate, 0.05), k.cyl(0.15, MAT.plate, 0.05)];
    return () => {
      const pv = rig.joints.pelvis();
      k.rod(bar, V(-0.6, pv.y + 0.13, pv.z - 0.02), V(0.6, pv.y + 0.13, pv.z - 0.02));
      plates.forEach((pl, i) => { pl.position.set(i ? 0.5 : -0.5, pv.y + 0.13, pv.z - 0.02); pl.rotation.z = Math.PI / 2; });
    };
  },
  a: { root: [0, 0.2, 0.33], rot: [48, 0, 0], leg: { flex: 80, kn: 128, abd: 12 }, arm: { abd: 30, el: 20 } },
  b: { root: [0, 0.46, 0.3], rot: [88, 0, 0], leg: { flex: 4, kn: 92, abd: 12 }, arm: { abd: 30, el: 20 } },
  primary: ['glutes'], secondary: ['hams', 'quads'],
  mistakes: [
    { t: 'تقويس أسفل الظهر في الأعلى', b: { spine: -20, rot: [98, 0, 0] } },
    { t: 'القدم بعيدة جدًا فيشتغل الفخذ الخلفي فقط', b: { leg: { flex: -6, kn: 55 } }, extra: ['hams'] },
    { t: 'دخول الركبتين للداخل', b: { leg: { abd: -4 } } },
  ],
  view: { az: 1.25, el: 0.32, dist: 3.8 },
};

// ============ جهاز فتح الفخذ ============
SPECS['hip-abduction-machine'] = {
  build: (k, rig) => {
    k.base(0.7, 1.0, 0.0);
    seat(k, 0.14, { back: true, backZ: 0.33, tilt: 0.12 });
    const st = k.stack(0, 0.65, { h: 1.5 });
    const pads = SIDES.map(() => k.pad(0.06, 0.2, 0.26, [0, 0, 0]));
    return (p) => {
      st.lift(p);
      SIDES.forEach((s, i) => { const kn = rig.joints.knee(s); pads[i].position.set(kn.x + s * 0.09, kn.y, kn.z + 0.1); pads[i].rotation.y = s * 0; });
    };
  },
  a: seated({ root: [0, SEAT, 0.14], spine: -10, leg: { flex: 90, kn: 92, abd: 5 }, arm: { flex: 10, abd: 22, el: 20 } }),
  b: seated({ root: [0, SEAT, 0.14], spine: -10, leg: { flex: 90, kn: 92, abd: 36 }, arm: { flex: 10, abd: 22, el: 20 } }),
  primary: ['gluteMed'], secondary: ['glutes'],
  mistakes: [
    { t: 'الميلان للأمام لتحريك الوزن', b: { spine: 24 } },
    { t: 'ترك الوزن يرجع بسرعة', a: { leg: { abd: 0 } } },
    { t: 'رفع الحوض عن المقعد', b: { root: [0, SEAT + 0.06, 0.14] } },
  ],
  view: { az: 2.5, el: 0.32 },
};

// ============ ثني الأرجل انبطاح ============
SPECS['lying-leg-curl'] = {
  build: (k, rig) => {
    k.box(0.06, 0.55, 0.06, MAT.frame, [0, 0.27, -0.2]);
    k.box(0.06, 0.55, 0.06, MAT.frame, [0, 0.27, 0.6]);
    k.pad(0.36, 1.2, 0.07, [0, 0.58, 0.1], [-Math.PI / 2, 0, 0]);
    k.box(0.5, 0.05, 1.5, MAT.frame, [0, 0.025, 0.2]);
    const pad = k.cyl(0.05, MAT.pad, 0.4); pad.rotation.z = Math.PI / 2;
    const lev = k.cyl(0.024, MAT.metal);
    const st = k.stack(-0.6, 0.3, { h: 1.3, rotY: Math.PI / 2 });
    return (p) => {
      st.lift(p);
      const kn = rig.joints.knee(1), a = rig.joints.ankle(1).add(rig.joints.ankle(-1)).multiplyScalar(0.5);
      pad.position.set(0, a.y + 0.07, a.z + 0.04);
      k.rod(lev, V(0.27, kn.y, kn.z), V(0.27, a.y + 0.07, a.z + 0.04));
    };
  },
  a: { root: [0, 0.71, 0.02], rot: [-90, 0, 0], neck: -20, leg: { abd: 4, kn: 4, an: -40 }, arm: { flex: 150, abd: 30, el: 70 } },
  b: { root: [0, 0.71, 0.02], rot: [-90, 0, 0], neck: -20, leg: { abd: 4, kn: 105, an: -10 }, arm: { flex: 150, abd: 30, el: 70 } },
  primary: ['hams'], secondary: ['calves', 'glutes'],
  mistakes: [
    { t: 'رفع الحوض عن المقعد', b: { leg: { flex: 25 }, spine: 12 } },
    { t: 'مدى حركة قصير', b: { leg: { kn: 55 } } },
    { t: 'رجوع سريع يضرب الوزن', a: { leg: { kn: -4 } } },
  ],
  view: { az: 1.45, el: 0.3 },
};

// ============ بلغاري سبليت ============
SPECS['bulgarian-split-squat'] = {
  build: (k, rig) => {
    k.dumbbell(rig.joints.handNode(-1), true); k.dumbbell(rig.joints.handNode(1), true);
    k.box(0.5, 0.38, 0.34, MAT.pad, [0, 0.19, 0.64]);
  },
  a: standing({ root: [0, 0.78, 0.1], legR: { flex: 45, kn: 60, an: 14 }, legL: { flex: -25, kn: 85, an: -55 }, arm: { abd: 6 } }),
  b: standing({ root: [0, 0.5, 0.14], spine: 10, legR: { flex: 85, kn: 95, an: 8 }, legL: { flex: -20, kn: 125, an: -55 }, arm: { abd: 6 } }),
  primary: ['quads', 'glutes'], secondary: ['hams', 'adductors'],
  mistakes: [
    { t: 'دخول الركبة الأمامية للداخل', b: { legR: { abd: -14 } } },
    { t: 'القدم الأمامية قريبة جدًا من المقعد', b: { legR: { flex: 60, kn: 110 }, root: [0, 0.6, 0.2] } },
    { t: 'انحناء الظهر بقوة للأمام', b: { spine: 35, chest: 15 } },
  ],
  view: { az: 1.3, el: 0.15 },
};

// ============ سمانة جلوس ============
SPECS['seated-calf-raise'] = {
  build: (k, rig) => {
    k.base(0.6, 0.9, -0.05);
    seat(k, 0.14);
    k.box(0.44, 0.08, 0.2, MAT.plate, [0, 0.04, -0.36]);
    const pad = k.pad(0.44, 0.14, 0.08, [0, 0, 0], [-Math.PI / 2, 0, 0]);
    const lev = k.cyl(0.03, MAT.metal);
    return () => {
      const kn = rig.joints.knee(1);
      pad.position.set(0, kn.y + 0.09, kn.z + 0.08);
      k.rod(lev, V(0.3, kn.y + 0.09, kn.z + 0.08), V(0.3, 0.2, 0.3));
    };
  },
  a: seated({ root: [0, SEAT + 0.04, 0.12], leg: { flex: 90, kn: 90, abd: 6, an: 20 }, arm: { flex: 35, abd: 10, el: 40 } }),
  b: seated({ root: [0, SEAT + 0.04, 0.12], leg: { flex: 98, kn: 96, abd: 6, an: -30 }, arm: { flex: 35, abd: 10, el: 40 } }),
  primary: ['calves'],
  mistakes: [
    { t: 'نزول ناقص للكعب', a: { leg: { an: -5 } } },
    { t: 'الدفع بالجسم بدل السمانة', b: { spine: -14 } },
    { t: 'سرعة بدون ثبات في الأعلى', b: { leg: { an: -40 } } },
  ],
  view: { az: 1.6, el: 0.2 },
};

// ============ بلانك جانبي ============
const sideA: Pose = { root: [0, 0.35, 0], rot: [0, 0, -72], armR: { abd: 76, el: 88, flex: 0 }, armL: { abd: 4, el: 25 }, leg: { abd: 0 }, legL: { abd: 4 } };
SPECS['side-plank'] = {
  build: (k) => { k.box(2.0, 0.015, 0.7, MAT.mat, [0, 0.0075, 0]); },
  a: sideA,
  b: { ...sideA, root: [0, 0.365, 0] },
  timing: 'hold', cycle: 4,
  primary: ['obliques'], secondary: ['abs', 'gluteMed', 'sideDelt'],
  mistakes: [
    { t: 'نزول الحوض للأرض', a: { bend: 22, root: [0, 0.28, 0] }, b: { bend: 22, root: [0, 0.28, 0] } },
    { t: 'الكوع بعيد عن خط الكتف', a: { armR: { abd: 110 } }, b: { armR: { abd: 110 } } },
    { t: 'لف الجسم للأمام', a: { twist: 30, rot: [0, 25, -72] }, b: { twist: 30, rot: [0, 25, -72] } },
  ],
  view: { az: 0.1, el: 0.2, dist: 3.6 },
};
