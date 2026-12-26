import { supabase } from './supabase';

// الإصدار الجديد يظهر مرة واحدة لكل عضو؛ آلية تسجيل المشاهدة السابقة لا تتغير.
export const RELEASE_INFO = {
  version: '1.9.8',
  title: '45/4 بحلّة جديدة',
  features: [
    { emoji: '🟢', title: 'هوية بلون الملعب', description: 'اخترنا الأخضر لأنه لون الملعب والاستمرار؛ هادئ على العين في إضاءة النادي، ويخلّي المهم يبرز. والأزرار الأساسية صارت ليمونية واضحة تنضغط بسهولة وأنت مستعجل.' },
    { emoji: '🔁', title: 'جدولك ما يرجع للصفر', description: 'إذا فاتك يوم، الأسبوع الجاي يكمّل من حيث وقفت بدل ما يبدأ من اليوم الأول؛ كذا كل عضلة تاخذ حقها، وما يتكرر يوم على حساب يوم.' },
    { emoji: '⚡', title: 'التحديثات توصلك لحالها', description: 'أول ما ترجع للتطبيق يتحدّث تلقائيًا، بدون ما تقفله وتفتحه.' },
    { emoji: '🎬', title: 'شرح أدق', description: 'حدّثنا مقطعي «سوبرمان الخفيف» و«إطالة العضلة الكمثرية» بمقاطع تعرض الحركة نفسها بالضبط.' },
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
