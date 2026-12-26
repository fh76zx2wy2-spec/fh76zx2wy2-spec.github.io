import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';
import { signedAvatarUrl } from './teamProfile';

export interface MemberVisit {
  id: string;
  date: string;
  arrived_at: string;
  left_at: string | null;
  duration_seconds: number;
}

export async function fetchMemberVisits(userId: string, limit = 12): Promise<MemberVisit[]> {
  if (!supabase || !userId || userId.startsWith('pending:')) return [];
  const { data, error } = await supabase.rpc('get_group_recent_visits', { p_user_id: userId, p_limit: limit });
  if (error) throw error;
  return ((data ?? []) as MemberVisit[]).map((v) => ({ ...v, duration_seconds: Number(v.duration_seconds ?? 0) }));
}

export type BuddyReactionKind = 'kfu' | 'fire' | 'beatme' | 'yourturn' | 'beast4';

export interface BuddyStat {
  user_id: string;
  member_id?: string | null;
  display_name: string;
  email: string;
  avatar_path?: string | null;
  avatar_url?: string | null;
  weekly_sessions: number;
  weekly_visits: number;
  weekly_visit_seconds: number;
  monthly_visits: number;
  monthly_visit_seconds: number;
  all_visits: number;
  all_visit_seconds: number;
  first_arrived_at: string | null;
  last_arrived_at: string | null;
  last_left_at: string | null;
  last_visit_seconds: number;
  in_gym: boolean;
  active_arrived_at: string | null;
  streak_4of4: number;
}

export interface BuddyReaction {
  id: string;
  sender_name: string;
  kind: BuddyReactionKind;
  created_at: string;
  /** عبارة كتبها المرسل بنفسه (إن وجدت) — تُعرض بدل العبارة الجاهزة */
  message?: string | null;
}

export const BUDDY_MESSAGE_MAX = 120;

/** نص التشجيع للعرض: العبارة المكتوبة إن وجدت، وإلا العبارة الجاهزة */
export function reactionText(r: Pick<BuddyReaction, 'kind' | 'message'>): string {
  return r.message?.trim() || BUDDY_REACTION_LABEL[r.kind] || '👏';
}

export const BUDDY_REACTION_LABEL: Record<BuddyReactionKind, string> = {
  kfu: '👏 كفو',
  fire: '🔥 شد حيلك',
  beatme: '😅 سبقتني',
  yourturn: '👉 اليوم عليك',
  beast4: '🔥 4/4 يا وحش',
};

export interface BuddyAttendanceDay {
  user_id: string;
  display_name: string;
  email: string;
  visit_date: string;
  visit_count: number;
  visit_seconds: number;
}

export async function fetchBuddyAttendance(from: string, to: string): Promise<BuddyAttendanceDay[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('get_buddy_attendance', { p_from: from, p_to: to });
  if (error) throw error;
  return ((data ?? []) as BuddyAttendanceDay[]).map((x) => ({
    ...x,
    visit_count: Number(x.visit_count ?? 0),
    visit_seconds: Number(x.visit_seconds ?? 0),
  }));
}

export function useBuddy() {
  const { user } = useAuth();
  const [stats, setStats] = useState<BuddyStat[]>([]);
  const [reactions, setReactions] = useState<BuddyReaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState<BuddyReactionKind | 'custom' | null>(null);
  /** تظهر خانة العبارة المكتوبة فقط بعد تثبيت تحديث قاعدة البيانات */
  const [canMessage, setCanMessage] = useState(false);

  const refresh = useCallback(async () => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    try {
      const [s, r] = await Promise.all([
        supabase.rpc('get_buddy_stats'),
        supabase.rpc('get_buddy_reactions'),
      ]);
      if (s.error) throw s.error;
      if (r.error) throw r.error;
      const normalized = ((s.data ?? []) as BuddyStat[]).map((x) => ({
        ...x,
        user_id: String(x.user_id ?? `pending:${x.email}`),
        weekly_sessions: Number(x.weekly_sessions ?? 0),
        weekly_visits: Number(x.weekly_visits ?? 0),
        weekly_visit_seconds: Number(x.weekly_visit_seconds ?? 0),
        monthly_visits: Number(x.monthly_visits ?? 0),
        monthly_visit_seconds: Number(x.monthly_visit_seconds ?? 0),
        all_visits: Number(x.all_visits ?? 0),
        all_visit_seconds: Number(x.all_visit_seconds ?? 0),
        first_arrived_at: x.first_arrived_at ?? null,
        last_arrived_at: x.last_arrived_at ?? null,
        last_left_at: x.last_left_at ?? null,
        active_arrived_at: x.active_arrived_at ?? null,
        last_visit_seconds: Number(x.last_visit_seconds ?? 0),
        streak_4of4: Number(x.streak_4of4 ?? 0),
        in_gym: Boolean(x.in_gym),
      }));
      const withAvatars = await Promise.all(normalized.map(async (x) => ({
        ...x,
        avatar_url: await signedAvatarUrl(x.avatar_path ?? null, x.email),
      })));
      setStats(withAvatars);
      let list = (r.data ?? []) as BuddyReaction[];
      // العبارات المكتوبة تُجلب بدالة مستقلة؛ إن لم تتوفر يبقى العرض بالعبارات الجاهزة
      const m = await supabase.rpc('get_buddy_reaction_messages', { p_ids: list.map((x) => x.id) });
      setCanMessage(!m.error);
      if (!m.error && Array.isArray(m.data)) {
        const byId = new Map((m.data as { id: string; message: string | null }[]).map((x) => [x.id, x.message]));
        list = list.map((x) => ({ ...x, message: byId.get(x.id) ?? null }));
      }
      setReactions(list);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  /** to: معرّف عضو واحد (للأدمن فقط)؛ بدونه تذهب للجميع كما كانت */
  const sendReaction = useCallback(async (kind: BuddyReactionKind, to?: string | null): Promise<string> => {
    if (!supabase) throw new Error('الخدمة غير مهيأة');
    setSending(kind);
    try {
      const { data, error: sendError } = to
        ? await supabase.rpc('send_buddy_to', { p_kind: kind, p_text: null, p_receiver: to })
        : await supabase.rpc('send_buddy_reaction', { p_kind: kind });
      if (sendError) throw sendError;
      await refresh();
      return String(data ?? 'الفريق');
    } finally {
      setSending(null);
    }
  }, [refresh]);

  const sendMessage = useCallback(async (text: string, to?: string | null): Promise<string> => {
    if (!supabase) throw new Error('الخدمة غير مهيأة');
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, BUDDY_MESSAGE_MAX);
    if (!clean) throw new Error('empty');
    setSending('custom');
    try {
      const { data, error: sendError } = to
        ? await supabase.rpc('send_buddy_to', { p_kind: 'kfu', p_text: clean, p_receiver: to })
        : await supabase.rpc('send_buddy_message', { p_text: clean });
      if (sendError) throw sendError;
      await refresh();
      return String(data ?? 'الفريق');
    } finally {
      setSending(null);
    }
  }, [refresh]);

  const me = useMemo(
    () => stats.find((s) => s.email.toLowerCase() === user?.email.toLowerCase()) ?? null,
    [stats, user],
  );
  const others = useMemo(
    () => stats.filter((s) => s.email.toLowerCase() !== user?.email.toLowerCase()),
    [stats, user],
  );
  const buddy = others[0] ?? null;

  return { me, buddy, others, stats, reactions, latestReaction: reactions[0] ?? null, loading, error, sending, canMessage, refresh, sendReaction, sendMessage };
}
