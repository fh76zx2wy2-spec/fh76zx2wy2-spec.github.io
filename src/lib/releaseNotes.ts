import { supabase } from './supabase';

// الإصدار الجديد يظهر مرة واحدة لكل عضو؛ آلية تسجيل المشاهدة السابقة لا تتغير.
export const RELEASE_INFO = {
  version: '1.9.7',
  features: [
    { emoji: '💪', title: 'مقاومة أقوى… بدون مطاط!', description: 'استبدلنا حركات الحبال المطاطية بـ8 تمارين عملية بوزن الجسم؛ لا تحتاج أجهزة ولا أوزانًا إضافية.' },
    { emoji: '🧘', title: 'إطالات جديدة ومتنوعة', description: 'اخترنا 8 إطالات للصدر والأكتاف والأرجل والمؤخرة والظهر والجذع، بدل الإطالات القديمة المتكررة.' },
    { emoji: '🎯', title: 'تمارين تناسب عضلات يومك', description: 'لكل جلسة تمرينان إضافيان للمقاومة وتمرينان للإطالة، موزّعة تلقائيًا بحسب جدولك المعتاد.' },
    { emoji: '🎬', title: 'شرح ومتابعة أسهل', description: 'صور وإرشادات عربية وعدد التكرارات أو مدة الثبات، مع روابط فيديو متاحة للتمارين الموثّقة وزر لتسجيل الإنجاز.' },
  ],
} as const;

function cacheKey(userId: string, version: string) {
  return `45-4.release-seen.${userId}.${version}`;
}

function cached(userId: string, version: string) {
  try { return window.localStorage.getItem(cacheKey(userId, version)) === '1'; }
  catch { return false; }
}
function saveLocal(userId: string, version: string) {
  try { window.localStorage.setItem(cacheKey(userId, version), '1'); }
  catch { /* التخزين قد يكون محظورًا في وضع المتصفح الخاص */ }
}

export async function hasSeenRelease(userId: string, version: string): Promise<boolean> {
  if (cached(userId, version)) return true;
  if (!supabase) return false;
  try {
    // عند عدم وصول الجدول الجديد يبقى الملخص يعمل على الجهاز نفسه.
    const { data, error } = await supabase
      .from('app_release_seen')
      .select('release_version')
      .eq('user_id', userId)
      .eq('release_version', version)
      .maybeSingle();
    if (error) return false;
    if (data) saveLocal(userId, version);
    return !!data;
  } catch { return false; }
}

export async function markReleaseSeen(userId: string, version: string): Promise<void> {
  // التسجيل المحلي أولًا، حتى لو انقطع الإنترنت بعد إغلاق النافذة.
  saveLocal(userId, version);
  if (!supabase) return;
  try {
    const { error } = await supabase.from('app_release_seen')
      .insert({ user_id: userId, release_version: version });
    // 23505 = سبق الإقرار به على جهاز آخر.
    if (error && error.code !== '23505') console.warn('Release note acknowledgement not synced');
  } catch {
    // لا يفسد التحديث أو الإشعارات لو تعذّر حفظ إقرار القراءة.
  }
}
