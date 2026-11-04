import type { DayId } from './program';

export type RoutineKind = 'resistance' | 'stretch';
export interface RoutineExercise {
  id: string;
  kind: RoutineKind;
  ar: string;
  en: string;
  target: string;
  dose: string;
  how: string;
  safety?: string;
  videoId?: string;
}

/** 16 bodyweight + stretching exercises; no rubber-band equipment required. */
export const ROUTINES: RoutineExercise[] = [
  {id:'wall-push-up',kind:'resistance',ar:'الضغط على الجدار',en:'Wall Push-Up',target:'الصدر والأكتاف',dose:'مجموعتان × 12 تكرارًا',how:'قف أمام الجدار، ضع يديك عليه، قرّب صدرك منه ثم ادفع جسمك للخلف.',videoId:'hug4LxsU0ic'},
  {id:'shoulder-taps',kind:'resistance',ar:'لمس الأكتاف بالتبادل',en:'Shoulder Taps',target:'الأكتاف وثبات الجذع',dose:'مجموعتان × 8 لكل جهة',how:'اتخذ وضعية الضغط ولمس الكتف المقابل بالتبادل مع تثبيت الحوض. يمكن الارتكاز على الركبتين.',videoId:'BfZbYBxwrE0'},
  {id:'bodyweight-squat',kind:'resistance',ar:'السكوات بوزن الجسم',en:'Bodyweight Squat',target:'الفخذان والمؤخرة',dose:'مجموعتان × 12 تكرارًا',how:'انزل بالحوض كأنك تجلس على كرسي مع بقاء القدمين ثابتتين، ثم قف.',videoId:'8uoaYwS6iFM'},
  {id:'glute-bridge',kind:'resistance',ar:'رفع الحوض',en:'Glute Bridge',target:'المؤخرة والفخذ الخلفي',dose:'مجموعتان × 12 تكرارًا',how:'استلقِ على ظهرك، اثنِ الركبتين وارفع الحوض ثم أنزله ببطء.',videoId:'POVQoWpt_0Y'},
  {id:'bird-dog',kind:'resistance',ar:'الطائر والكلب',en:'Bird Dog',target:'الظهر وثبات الجذع',dose:'مجموعتان × 8 لكل جهة',how:'ارتكز على اليدين والركبتين، ثم مدّ الذراع والساق المقابلة بالتبادل دون تقويس الظهر.',videoId:'d9YGhx0toSs'},
  {id:'modified-superman',kind:'resistance',ar:'سوبرمان الخفيف',en:'Modified Superman',target:'عضلات الظهر الخلفية',dose:'مجموعتان × 10 تكرارات',how:'استلقِ على بطنك وارفع الصدر قليلًا فقط، ثم انزل ببطء؛ لا تبالغ في تقويس أسفل الظهر.',safety:'لم يُعتمد فيديو حتى يُتحقق من أن الحركة المعروضة هي النسخة الخفيفة تحديدًا.'},
  {id:'dead-bug',kind:'resistance',ar:'الحشرة الميتة',en:'Dead Bug',target:'البطن وثبات الجذع',dose:'مجموعتان × 8 لكل جهة',how:'استلقِ على ظهرك وارفع الذراعين والساقين، ثم مدّ الذراع والساق المقابلة بالتبادل.',videoId:'jbWmbhElf3Q'},
  {id:'knee-plank',kind:'resistance',ar:'البلانك على الركبتين',en:'Knee Plank',target:'البطن وعضلات الجذع',dose:'مجموعتان × 20–30 ثانية',how:'ارتكز على الساعدين والركبتين مع بقاء الجسم مستقيمًا والتنفس الطبيعي.',videoId:'9YTZbKfQuh8'},
  {id:'doorway-chest',kind:'stretch',ar:'إطالة الصدر عند الباب',en:'Doorway Chest Stretch',target:'الصدر ومقدمة الكتف',dose:'30 ثانية لكل جهة',how:'ضع ساعدك على إطار الباب ولف جسمك قليلًا في الاتجاه المعاكس للشعور بتمدد مريح.',videoId:'n_hCdNVsuso'},
  {id:'cross-body-shoulder',kind:'stretch',ar:'إطالة الكتف عبر الصدر',en:'Cross-Body Shoulder Stretch',target:'الأكتاف',dose:'30 ثانية لكل جهة',how:'مرّر ذراعك أمام الصدر واسحبه برفق باليد الأخرى مع إبقاء الكتف منخفضًا.',videoId:'6u5z77GQtdc'},
  {id:'standing-quad',kind:'stretch',ar:'إطالة الفخذ الأمامي واقفًا',en:'Standing Quad Stretch',target:'الفخذ الأمامي',dose:'30 ثانية لكل رجل',how:'قف بجانب جدار للتوازن، اثنِ ركبتك وقرّب قدمك للمؤخرة برفق.',videoId:'kzAsm4WQqvQ'},
  {id:'piriformis',kind:'stretch',ar:'إطالة العضلة الكمثرية والمؤخرة',en:'Piriformis Stretch',target:'المؤخرة والورك',dose:'30 ثانية لكل جهة',how:'استلقِ على ظهرك واسحب الركبة برفق تجاه الكتف المقابل حتى تشعر بتمدد المؤخرة.',videoId:'EpBfFdDfpT0'},
  {id:'child-pose',kind:'stretch',ar:'وضعية الطفل',en:"Child's Pose",target:'الظهر والكتفان',dose:'30 ثانية',how:'اجلس للخلف على الركبتين، مدّ ذراعيك للأمام وأنزل الصدر برفق.',videoId:'9TMhcZkJLks'},
  {id:'cat-cow',kind:'stretch',ar:'القطة والبقرة',en:'Cat-Cow Stretch',target:'الظهر والعمود الفقري',dose:'مجموعة واحدة × 10 ببطء',how:'ارتكز على اليدين والركبتين وحرّك ظهرك بالتبادل للأعلى والأسفل مع التنفس.',videoId:'Kn-QtqK_UeU'},
  {id:'gentle-cobra',kind:'stretch',ar:'الكوبرا الخفيفة',en:'Cobra Stretch',target:'البطن وأمام الجذع',dose:'15–20 ثانية',how:'استلقِ على بطنك وارفع الصدر قليلًا مع بقاء الحوض على الأرض دون مبالغة في تقويس الظهر.',videoId:'LzhaUrU6M5g'},
  {id:'standing-side-bend',kind:'stretch',ar:'الإطالة الجانبية واقفًا',en:'Standing Side Bend',target:'جانبا الجذع',dose:'20–30 ثانية لكل جهة',how:'قف مستقيمًا، ارفع ذراعًا فوق الرأس وانحنِ برفق إلى الجانب المقابل.',videoId:'TG-OC6qOPMQ'},
];

// Uses the muscle groups already trained on each of the existing four days.
// Upper A includes chest/shoulders, Lower A legs/glutes, Upper B back, Lower B core.
const RESISTANCE_BY_DAY: Record<DayId, readonly string[]> = {
  1:['wall-push-up','shoulder-taps'], 2:['bodyweight-squat','glute-bridge'],
  3:['bird-dog','modified-superman'], 4:['dead-bug','knee-plank'],
};
const STRETCH_BY_DAY: Record<DayId, readonly string[]> = {
  1:['doorway-chest','cross-body-shoulder'], 2:['standing-quad','piriformis'],
  3:['child-pose','cat-cow'], 4:['gentle-cobra','standing-side-bend'],
};
const BY_ID = new Map(ROUTINES.map(item => [item.id,item]));
export function routinesForDay(kind: RoutineKind, day: DayId | null): RoutineExercise[] {
  if (!day) return [];
  return (kind === 'resistance' ? RESISTANCE_BY_DAY[day] : STRETCH_BY_DAY[day])
    .map(id=>BY_ID.get(id)).filter((item):item is RoutineExercise=>Boolean(item));
}
