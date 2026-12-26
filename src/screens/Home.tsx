import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ACTIVE_PROGRAM, DAY_BY_ID, PROGRAM_WEEKS, SESSION_STRUCTURE, WEEKLY_GOAL } from '../data/program';
import { DAILY_FOCUS, pickByDate } from '../data/nutrition';
import { DURATION_PICKS, RECITERS } from '../data/audio';
import { useDerived } from '../lib/derived';
import { useStartActions } from '../lib/actions';
import { deleteGymVisit, dismiss, endGymVisit, reopenGymVisit, startGymVisit, useDB } from '../lib/store';
import { syncNow, useSyncInfo } from '../lib/sync';
import { addDaysISO, attendanceDayLabel, diffDaysISO, formatGreg, formatHijri, formatHijriMonth, hijriOf, weekdayName } from '../lib/dates';
import { attendanceWeekInfo, monthRecapTarget, monthSummary, sessionsWord, weekInfo } from '../lib/week';
import { CheckMark, Footer, Logo, Sheet, useNow, useToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { Illustration } from '../components/Illustration';
import { DayPickerSheet, ExtraSheet, ShortSheet, dayIllustrations } from '../components/pickers';
import { durationLabel, timeLabel } from '../lib/format';
import { BUDDY_MESSAGE_MAX, BUDDY_REACTION_LABEL, reactionText, useBuddy, type BuddyReactionKind, type BuddyStat } from '../lib/buddy';
import { MemberSummarySheet } from '../components/MemberSummarySheet';
import { buildAchievements } from '../lib/achievements';
import { dayIcon } from '../lib/profile';
import { useMyTeamProfile } from '../lib/teamProfile';
import { enablePush, getPushState, notifyBuddyArrival, notifyBuddyFourOfFour, notifyBuddyLeft, notifyBuddyMessage, notifyBuddyReaction, type PushState } from '../lib/push';
import { downloadGymSummaryCard, shareGymSummary, type GymSummaryShare } from '../lib/shareCard';
import { useSportActivities, sportLabel } from '../lib/sportActivities';
import { SportActivitySheet } from '../components/SportActivitySheet';

function attendanceWeekCopy(count: number) {
  const left = Math.max(0, WEEKLY_GOAL - count);
  if (left === 0) return { title: 'اكتمل حضور الأسبوع ✓', sub: 'أربعة أيام حضور من الأحد إلى السبت' };
  const title = count === 0 ? 'أسبوع جديد — أربع زيارات بانتظارك' : count === 1 ? 'أنجزت يوم حضور واحد هذا الأسبوع' : count === 2 ? 'أنجزت يومي حضور هذا الأسبوع' : `أنجزت ${count} أيام حضور هذا الأسبوع`;
  const sub = left === 1 ? 'باقي لك يوم حضور واحد' : left === 2 ? 'باقي لك يومان' : `باقي لك ${left} أيام حضور`;
  return { title, sub };
}

function attendanceNudge(count: number) {
  const left = WEEKLY_GOAL - count;
  if (left <= 0) return null;
  if (left === 1) return 'يوم حضور واحد يفصلك عن 4/4';
  if (left === 2) return 'يوما حضور يفصلانك عن 4/4';
  return `${left} أيام حضور تفصلك عن 4/4`;
}

function pastAttendanceCopy(count: number) {
  if (count >= WEEKLY_GOAL) return { title: 'اكتمل حضور الأسبوع ✓', sub: '4/4' };
  const missed = WEEKLY_GOAL - count;
  return { title: `الأسبوع الماضي: ${count} من 4 أيام حضور`, sub: missed === 1 ? 'فاتك يوم حضور واحد' : `فاتتك ${missed} أيام حضور` };
}

export default function Home() {
  const d = useDerived();
  const db = useDB();
  const nav = useNavigate();
  const act = useStartActions(d);
  const sync = useSyncInfo();
  const [pickOpen, setPickOpen] = useState(false);
  const [shortOpen, setShortOpen] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  const [sportOpen, setSportOpen] = useState(false);
  const sports = useSportActivities();
  const [exitSummary, setExitSummary] = useState<GymSummaryShare | null>(null);
  const [lastExitId, setLastExitId] = useState<string | null>(null);
  const { toast } = useToast();
  const buddy = useBuddy();
  const [buddyText, setBuddyText] = useState('');
  /** للأدمن: إرسال لعضو واحد بدل الجميع (null = الكل) */
  const [buddyTo, setBuddyTo] = useState<string | null>(null);

  const myProfile = useMyTeamProfile();
  const name = myProfile.display_name || ACTIVE_PROGRAM.defaultName;
  const { today, info, attendanceInfo: gymAttendance, suggested, position, stats, settings, curWeekStart, trainedToday } = d;
  // يوم واحد يحتسب مرة واحدة مهما تعددت زيارات النادي أو الرياضات الخارجية.
  const sportDates = sports.records.filter((a) => a.ended_at != null && a.date >= curWeekStart && a.date <= addDaysISO(curWeekStart, 6)).map((a) => a.date);
  const attendanceDates = [...new Set([...gymAttendance.dates, ...sportDates])].sort();
  const attendanceInfo = { ...gymAttendance, dates: attendanceDates, count: Math.min(WEEKLY_GOAL, attendanceDates.length), complete: attendanceDates.length >= WEEKLY_GOAL };
  const live = db?.live ?? null;
  const activeVisit = db?.visits.find((v) => !v.left_at) ?? null;
  const nowMs = useNow(15_000, !!activeVisit);
  const activeVisitSeconds = activeVisit ? Math.max(0, Math.floor((nowMs - Date.parse(activeVisit.arrived_at)) / 1000)) : 0;
  const exitReady = activeVisitSeconds >= 45 * 60;
  const todayVisits = (db?.visits ?? []).filter((v) => v.date === today);
  const lastEndedToday = todayVisits.find((v) => !!v.left_at) ?? null;
  const buddyMe = buddy.me;
  const teamStats = buddy.stats;
  const [memberOpen, setMemberOpen] = useState<BuddyStat | null>(null);
  const coachPhoto = myProfile.avatar_url;
  const [pushState, setPushState] = useState<PushState>('prompt');
  const achievementDates = [...new Set([...(db?.visits ?? []).map(v => v.date),...sports.records.filter(a => a.ended_at).map(a => a.date)])];
  const weekGroups = new Map<string, number>();
  for (const activityDate of achievementDates) {
    const dayNum = new Date(`${activityDate}T12:00:00Z`).getUTCDay();
    const weekStart = addDaysISO(activityDate, -dayNum);
    weekGroups.set(weekStart, (weekGroups.get(weekStart) ?? 0) + 1);
  }
  const achievementWeeksComplete = [...weekGroups.values()].filter(v => v >= WEEKLY_GOAL).length;
  const achievements = buildAchievements(db?.sessions ?? [], db?.visits ?? [], buddyMe?.streak_4of4 ?? stats.streak.current, achievementWeeksComplete);
  const isRestDay = d.advice.kind === 'rest' && !trainedToday && !sportDates.includes(today) && !info.complete;
  const todayIcon = dayIcon(suggested, isRestDay);

  useEffect(() => { void getPushState().then(setPushState); }, []);
  useEffect(() => {
    if (!lastExitId) return;
    const t = window.setTimeout(() => setLastExitId(null), 60_000);
    return () => window.clearTimeout(t);
  }, [lastExitId]);

  const arriveAtGym = async () => {
    if (sports.active) { toast('أنهِ الرياضة الأخرى أولًا قبل تسجيل دخول النادي.'); return; }
    const wasAttendanceCount = attendanceInfo.count;
    const alreadyCountedToday = attendanceInfo.dates.includes(today);
    const v = startGymVisit();
    toast(`بدأ الوقت، الله يقويك · وصلت ${timeLabel(v.arrived_at)}`);
    // الحضور مستقل عن برنامج التمارين: لا نبدأ جلسة ولا ننقل المستخدم تلقائيًا.
    try {
      await syncNow();
      await notifyBuddyArrival(v.id);
      const newCount = Math.min(WEEKLY_GOAL, wasAttendanceCount + (alreadyCountedToday ? 0 : 1));
      if (wasAttendanceCount < WEEKLY_GOAL && newCount >= WEEKLY_GOAL) await notifyBuddyFourOfFour(curWeekStart);
    } catch {
      // تسجيل الحضور يبقى محفوظًا محليًا حتى لو تعذّر إرسال الإشعار الآن.
    }
    void buddy.refresh();
  };
  const leaveGym = () => {
    if (!activeVisit) return;
    const liveSnapshot = db?.live;
    const latestSaved = (db?.sessions ?? []).filter((s) => s.date === today).sort((a, b) => b.ended_at.localeCompare(a.ended_at))[0];
    const exercises = liveSnapshot
      ? liveSnapshot.stages.filter((s) => s.kind === 'exercise' && s.status !== 'pending').length
      : latestSaved?.exercises.filter((e) => e.status === 'done' || e.status === 'partial').length ?? 0;
    const sets = liveSnapshot
      ? liveSnapshot.stages.filter((s) => s.kind === 'exercise').reduce((sum, s) => sum + s.setsDone, 0)
      : latestSaved?.exercises.reduce((sum, e) => sum + e.sets_done, 0) ?? 0;
    const v = endGymVisit(activeVisit.id);
    if (v) {
      const summary: GymSummaryShare = {
        coach: name,
        dateLabel: `${weekdayName(today)} · ${formatGreg(today)} م`,
        durationLabel: durationLabel(v.duration_seconds),
        exercises,
        sets,
        weekCount: attendanceInfo.count,
      };
      setExitSummary(summary);
      setLastExitId(v.id);
      void (async () => {
        try {
          await syncNow();
          await notifyBuddyLeft(v.id, v.duration_seconds);
        } catch { /* الزيارة محفوظة؛ الإشعار لا يمنع الخروج */ }
        void buddy.refresh();
      })();
      toast(`تم تسجيل خروجك · جلست في النادي ${summary.durationLabel}`);
    }
  };
  const undoArrival = () => {
    if (!activeVisit) return;
    if (!window.confirm('إلغاء تسجيل الوصول الحالي؟ سيُحذف وقت الوصول وكأنك لم تضغط «وصلت النادي».')) return;
    deleteGymVisit(activeVisit.id);
    void syncNow();
    toast('تم التراجع عن تسجيل الوصول');
  };
  const undoExit = () => {
    if (!lastExitId) return;
    const row = reopenGymVisit(lastExitId);
    if (!row) return;
    setLastExitId(null);
    setExitSummary(null);
    void syncNow();
    void buddy.refresh();
    toast('تم التراجع عن المغادرة — ما زلت في النادي');
  };
  const sendBuddyReaction = async (kind: BuddyReactionKind) => {
    try {
      const who = await buddy.sendReaction(kind, buddyTo);
      try { await notifyBuddyReaction(kind, buddyTo); } catch { /* يبقى التشجيع داخل 45/4 حتى لو تعذّر Push */ }
      toast(`أرسلت ${BUDDY_REACTION_LABEL[kind]} إلى ${who}`);
    } catch {
      toast('تعذّر إرسال التشجيع الآن');
    }
  };

  const sendBuddyMessage = async () => {
    const text = buddyText.replace(/\s+/g, ' ').trim();
    if (!text) return;
    try {
      const who = await buddy.sendMessage(text, buddyTo);
      setBuddyText('');
      try { await notifyBuddyMessage(text, buddyTo); } catch { /* تبقى العبارة داخل 45/4 حتى لو تعذّر Push */ }
      toast(`أرسلت عبارتك إلى ${who}`);
    } catch {
      toast('تعذّر إرسال العبارة الآن');
    }
  };

  const enableNotifications = async () => {
    try {
      const state = await enablePush();
      setPushState(state);
      toast(state === 'enabled' ? 'تم تفعيل إشعارات 45/4 🔔' : state === 'denied' ? 'الإشعارات مرفوضة من إعدادات الجهاز' : 'تعذر تفعيل الإشعارات على هذا الجهاز');
    } catch {
      toast('تعذر تفعيل الإشعارات الآن');
    }
  };

  const day = suggested ? DAY_BY_ID[suggested] : null;
  const msg = attendanceWeekCopy(attendanceInfo.count);
  const nudge = attendanceNudge(attendanceInfo.count);

  const pendingCount = db?.pending.length ?? 0;
  const offline = sync.state === 'offline' || (typeof navigator !== 'undefined' && !navigator.onLine);

  /* ---------- بطاقة تنبيه واحدة على الأكثر ---------- */
  const recentCompletedSport = sports.records.find(a => a.ended_at)?.date ?? null;
  const activityDatesForGap = [stats.lastSessionDate, recentCompletedSport].filter((x): x is string => !!x).sort();
  const mostRecentSportOrGym = activityDatesForGap.length ? activityDatesForGap[activityDatesForGap.length - 1] : null;
  const gap = mostRecentSportOrGym ? diffDaysISO(mostRecentSportOrGym, today) : 0;
  const prevWeekStart = addDaysISO(d.curWeekStart, -7);
  const prevGymAttendance = attendanceWeekInfo(db?.visits ?? [], prevWeekStart);
  const prevActivityDates = sports.records.filter(a => a.ended_at && a.date >= prevWeekStart && a.date <= addDaysISO(prevWeekStart,6)).map(a => a.date);
  const prevJoined = [...new Set([...prevGymAttendance.dates, ...prevActivityDates])];
  const prevAttendance = { ...prevGymAttendance, count: Math.min(WEEKLY_GOAL,prevJoined.length), complete: prevJoined.length >= WEEKLY_GOAL };
  const prevKey = `wk:${prevWeekStart}`;
  const hasPrevWeek = prevWeekStart >= position.startWeek && ((db?.visits ?? []).length > 0 || sports.records.length > 0);
  const recap = monthRecapTarget(today);
  const recapKey = recap ? `recap:${recap.monthStart}` : '';

  let notice: JSX.Element | null = null;
  if (settings.comeback_sessions_left > 0) {
    notice = (
      <div className="card card-cold">
        <div className="row-between">
          <div>
            <div className="card-title">بداية خفيفة</div>
            <div className="card-sub" style={{ color: 'var(--cold-ink)' }}>
              باقي {sessionsWord(settings.comeback_sessions_left)} بأوزان خفيفة جدًا — لا تُعوّض ما فات.
            </div>
          </div>
          <button className="link-btn" onClick={act.cancelComeback}>إلغاء</button>
        </div>
      </div>
    );
  } else if (mostRecentSportOrGym && gap >= 10) {
    notice = (
      <div className="card card-hot">
        <div className="card-title">غبتَ فترة؟ لا بأس</div>
        <div className="card-sub" style={{ color: 'var(--hot-ink)' }}>ابدأ بأوزان خفيفة جدًا في أول جلستين، دون محاولة تعويض ما فات.</div>
        <button className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={() => { act.comeback(); }}>
          رجعت للنادي
        </button>
      </div>
    );
  } else if (hasPrevWeek && !prevAttendance.complete && !settings.dismissed[prevKey] && prevAttendance.count > 0) {
    const pm = pastAttendanceCopy(prevAttendance.count);
    notice = (
      <div className="card card-flat">
        <div className="row-between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="eyebrow">الأسبوع الماضي</div>
            <div className="card-title">{pm.title}</div>
            <div className="card-sub">{pm.sub}. أسبوع جديد وفرصة جديدة — ابدأ من اليوم.</div>
          </div>
          <button className="icon-btn" style={{ width: 38, height: 38 }} onClick={() => dismiss(prevKey)} aria-label="إخفاء"><Icon name="x" size={18} /></button>
        </div>
      </div>
    );
  } else if (recap && !settings.dismissed[recapKey] && d.sessions.length > 0) {
    const ms = monthSummary(d.sessions, recap.monthStart, d.weekStartDay, today);
    const h = hijriOf(recap.monthStart);
    notice = (
      <div className="card card-flat">
        <div className="row-between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="eyebrow">{recap.label === 'ending' ? 'الشهر على وشك الانتهاء' : 'ملخص الشهر'} · {formatHijriMonth(h.y, h.m)}</div>
            <div className="card-title">{ms.visits === 0 ? 'لا زيارات مسجّلة هذا الشهر' : `${ms.visits} ${ms.visits === 1 ? 'زيارة' : 'زيارات'} للنادي`}</div>
            <div className="card-sub">
              {ms.base} جلسة خطة{ms.extra ? ` + ${ms.extra} إضافية` : ''} · ملخص التمارين فقط
            </div>
            <Link to="/calendar" className="link-btn" style={{ paddingInline: 0 }}>عرض التقويم</Link>
          </div>
          <button className="icon-btn" style={{ width: 38, height: 38 }} onClick={() => dismiss(recapKey)} aria-label="إخفاء"><Icon name="x" size={18} /></button>
        </div>
      </div>
    );
  }

  /* ---------- الاقتراحات اليومية ---------- */
  const focus = pickByDate(DAILY_FOCUS, today);
  const reciter = pickByDate(RECITERS, today);
  const pick = pickByDate(DURATION_PICKS, today, 3);
  const phase = position.phase;
  const shown = position.shown;

  const liveDay = live?.day ? DAY_BY_ID[live.day] : null;

  return (
    <div className="page stack">
      {/* هوية الكوتش */}
      <header className={`coach-hero ${ACTIVE_PROGRAM.key}`}>
        <span className="coach-orb orb-a" aria-hidden="true" />
        <span className="coach-orb orb-b" aria-hidden="true" />
        <div className="coach-top row-between">
          <Logo size={40} />
          <div className="row home-head-actions">
            {activeVisit && !exitReady && (
              <button type="button" className="gym-exit-chip" onClick={leaveGym}>
                خروج مبكر
              </button>
            )}
            <span className={`tag coach-sync ${offline ? 'warn' : ''}`} title="حالة المزامنة">
              <Icon name="cloud" size={16} />
              {offline ? 'بدون اتصال' : pendingCount > 0 || sync.state === 'syncing' ? 'جارٍ الحفظ' : 'تم الحفظ ✓'}
            </span>
            <Link to="/more" className="icon-btn on-dark" aria-label="أدوات أخرى"><Icon name="grid" size={19} /></Link>
            <Link to="/settings" className="icon-btn on-dark" aria-label="الإعدادات"><Icon name="gear" size={19} /></Link>
          </div>
        </div>
        <div className="coach-main">
          <div className="coach-copy">
            <h1 className="coach-name">الكوتش <span>/</span> {name}</h1>
            <div className="coach-date">
              <b>{formatHijri(today)}</b>
              <span>{weekdayName(today)} · {formatGreg(today)} م</span>
            </div>
          </div>
          <div className="coach-photo-wrap">
            {coachPhoto ? (
              <img src={coachPhoto} alt={`صورة الكوتش ${name}`} className="coach-photo" />
            ) : (
              <div className="coach-photo coach-photo-placeholder" aria-label={`صورة الكوتش ${name}`}>{name.slice(0, 1)}</div>
            )}
            <span className="coach-photo-badge">45/4</span>
          </div>
        </div>
      </header>

      {/* تسجيل الحضور مستقل عن نوع التمرين */}
      <section className={`gym-checkin ${activeVisit ? 'active' : ''}`} aria-label="تسجيل الحضور في النادي">
        {activeVisit ? (
          <>
            <div className="gym-checkin-row">
              <div>
                <div className="gym-checkin-kicker">أنت في النادي الآن</div>
                <div className="gym-checkin-time num">{durationLabel(activeVisitSeconds)}</div>
              </div>
              <span className="gym-checkin-dot" aria-hidden="true" />
            </div>
            <div className="gym-checkin-meta">
              وصلت {timeLabel(activeVisit.arrived_at)} · يمكنك إغلاق الموقع، فالمدة تُحسب من وقت الوصول المحفوظ.
            </div>
            {exitReady ? (
              <button type="button" className="gym-leave-hero" onClick={leaveGym}>
                <span className="gym-leave-icon"><Icon name="check" size={25} strokeWidth={3} /></span>
                <span><b>خرجت من النادي</b><small>أكملت 45 دقيقة · سجّل المغادرة الآن</small></span>
                <Icon name="chevL" size={22} />
              </button>
            ) : (
              <div className="gym-exit-wait"><Icon name="clock" size={16} /> يصبح زر الخروج كبيرًا وواضحًا بعد إكمال 45 دقيقة</div>
            )}
            <button type="button" className="gym-undo-btn" onClick={undoArrival}>تراجع عن الوصول</button>
          </>
        ) : (
          <>
            <div className="activity-arrival-buttons">
              <button type="button" className="gym-arrive-btn" disabled={!!sports.active} onClick={arriveAtGym}>
                <span>وصلت النادي</span><Icon name="check" size={26} strokeWidth={3} />
              </button>
              <button type="button" className="sport-open-btn" onClick={() => setSportOpen(true)}>
                <span>🚶 رياضة أخرى</span><small>{sports.active ? `جارٍ: ${sportLabel(sports.active)}` : 'مشي · دراجة · سباحة وأكثر'}</small>
              </button>
            </div>
            <div className="gym-checkin-meta">سواء النادي أو رياضة أخرى: كل تاريخ يُحسب يومًا واحدًا ضمن 4/4.</div>
            {sports.active && <div className="sport-live-indicator" role="status">💪 نشاط جارٍ: <b>{sportLabel(sports.active)}</b> · <button className="link-btn" onClick={() => setSportOpen(true)}>إكمال / إنهاء</button></div>}
            {lastEndedToday && (
              <div className="gym-last-visit">
                آخر زيارة اليوم: {timeLabel(lastEndedToday.arrived_at)} ← {timeLabel(lastEndedToday.left_at)} · <b>{durationLabel(lastEndedToday.duration_seconds)}</b>
              </div>
            )}
          </>
        )}
      </section>

      {lastExitId && (
        <div className="undo-exit-banner">
          <span>سجّلت المغادرة الآن.</span>
          <button type="button" className="link-btn" onClick={undoExit}>تراجع عن المغادرة</button>
          <small>متاح لمدة دقيقة</small>
        </div>
      )}

      <section className="card home-week-board">
        <div className="row-between" style={{ marginBottom: 10 }}>
          <div><div className="eyebrow">الأسبوع الحالي</div><div className="card-title">{formatGreg(curWeekStart, { year: false })} – {formatGreg(addDaysISO(curWeekStart, 6), { year: false })}</div></div>
          <Link to="/history" className="link-btn">السجل</Link>
        </div>
        {buddyMe && teamStats.length ? (
          <div className="buddy-period-grid home-week-grid team-three-grid">
            {teamStats.map((b) => (
              <button type="button" className={`buddy-period-person member-tap ${b.in_gym ? 'active' : ''}`} key={b.user_id} onClick={() => setMemberOpen(b)}>
                <span className="member-card-head">
                  {b.avatar_url ? <img className="member-mini-photo" src={b.avatar_url} alt="" /> : <span className="member-mini-avatar">{b.display_name.slice(0,1)}</span>}
                  <span>{b.user_id === buddyMe.user_id ? 'أنت' : b.display_name}{b.in_gym ? ' · بالنادي 🔥' : ''}</span>
                </span>
                <b className="num">{b.weekly_sessions}/4</b>
                <small>{b.weekly_visits} زيارة · {durationLabel(b.weekly_visit_seconds)}</small>
                <em>اضغط للملخص</em>
              </button>
            ))}
          </div>
        ) : <div className="muted" style={{ fontSize: 13 }}>يظهر هنا تقدم أعضاء 45/4 بعد المزامنة.</div>}
      </section>

      <section className="push-home-card">
        <span className="push-home-icon"><Icon name="bolt" /></span>
        <div className="grow">
          <b>تنبيهات 45/4</b>
          <small>{pushState === 'enabled' ? 'مفعّلة على هذا الجهاز ✓' : pushState === 'denied' ? 'الإشعارات مرفوضة من إعدادات الجهاز' : pushState === 'unsupported' ? 'افتح 45/4 من أيقونة الشاشة الرئيسية ثم اضغط تحقق' : 'دخول أعضاء الفريق، 4/4، التشجيعات، وتنبيها 45 دقيقة والساعة'}</small>
        </div>
        {pushState === 'prompt' && <button className="btn btn-sm btn-primary" onClick={() => void enableNotifications()}>تفعيل</button>}
        {pushState === 'unsupported' && <button className="btn btn-sm btn-ghost" onClick={() => void getPushState().then(setPushState)}>تحقق</button>}
        {pushState === 'enabled' && <span className="tag tag-cold">مفعّلة</span>}
      </section>

      {/* اليوم باختصار */}
      <section className={`today-brief ${isRestDay ? 'rest' : attendanceInfo.complete ? 'complete' : ''}`}>
        <span className="today-brief-icon"><Icon name={todayIcon} /></span>
        <div className="grow">
          <div className="eyebrow">اليوم باختصار</div>
          <div className="today-brief-title">
            {attendanceInfo.complete ? 'حضورك مكتمل 4/4 ✅' : isRestDay ? 'راحة واستشفاء 🌿' : day ? `اليوم ${day.id} — ${day.focus}` : 'جاهز للأسبوع'}
          </div>
          <div className="today-brief-meta">
            {attendanceInfo.complete
              ? 'أكملت أربعة أيام حضور هذا الأسبوع — برنامج التمرين يبقى اختياريًا' 
              : isRestDay
                ? `تمرينك القادم: ${day?.focus ?? 'حسب خطتك'} · ${SESSION_STRUCTURE.total} دقيقة`
                : `${SESSION_STRUCTURE.total} دقيقة · ${activeVisit ? 'أنت في النادي الآن' : trainedToday ? 'تمرين اليوم مكتمل' : 'بانتظار حضورك'}`}
          </div>
        </div>
        <span className="today-brief-score num">{attendanceInfo.count}/4</span>
      </section>

      {/* 1) تمرين اليوم */}
      {live ? (
        <section className="ticket" aria-label="جلسة جارية">
          <div className="ticket-top cold">
            <div className="ticket-blob" />
            <div className="ticket-eyebrow">جلسة جارية</div>
            <h2 className="ticket-title">{liveDay ? `اليوم ${liveDay.id} — ${liveDay.focus}` : 'جلسة إضافية'}</h2>
            <div className="ticket-sub">لديك جلسة لم تنتهِ — أكملها من حيث توقفت.</div>
            <div className="ticket-stripe" />
          </div>
          <div className="ticket-bottom">
            <button className="btn btn-teal btn-lg btn-block" onClick={() => nav('/live')}>متابعة الجلسة <Icon name="chevL" /></button>
          </div>
        </section>
      ) : day ? (
        <section className="ticket" aria-label="تمرينك المقترح اليوم">
          <div className="ticket-top">
            <div className="ticket-blob" />
            <div className="ticket-eyebrow">تمرينك المقترح اليوم</div>
            <h2 className="ticket-title">اليوم {day.id}<span style={{ opacity: .6 }}> — </span>{day.focus}</h2>
            <div className="ticket-sub">{day.subtitle}</div>
            <div className="ticket-tags">
              <span className="tag tag-ghost"><Icon name="clock" size={14} /> {SESSION_STRUCTURE.total} دقيقة</span>
              <span className="tag tag-ghost">{phase.badge}</span>
              <span className="tag tag-ghost">{d.advice.label}</span>
            </div>
            <div className="ticket-ill">
              {dayIllustrations(day).slice(0, 3).map((id) => (
                <Illustration key={id} id={id} className="sm" />
              ))}
            </div>
            <div className="ticket-stripe" />
          </div>
          <div className="ticket-bottom">
            <button className="btn btn-primary btn-lg btn-block" onClick={() => act.startDay(day.id)}>
              <Icon name="play" /> ابدأ تمرين اليوم
            </button>
            <button className="btn btn-ghost btn-block" onClick={() => setPickOpen(true)}>اختيار تمرين آخر</button>
            <div className="ticket-links">
              <button className="link-btn" onClick={() => setShortOpen(true)}><Icon name="bolt" size={18} /> وقتي اليوم قصير</button>
              <button className="link-btn" onClick={() => setExtraOpen(true)}><Icon name="leaf" size={18} /> جلسة إضافية</button>
            </div>
            <div className="muted center" style={{ fontSize: 13 }}>{d.advice.detail}</div>
          </div>
        </section>
      ) : (
        <section className="ticket" aria-label="اكتملت أيام خطة التمرين">
          <div className="ticket-top cold center">
            <div className="ticket-blob" />
            <div className="celebrate"><CheckMark size={92} /></div>
            <h2 className="ticket-title">أنهيت أيام خطة التمرين ✓</h2>
            <div className="ticket-sub">أنهيت الأيام الأربعة المقترحة{info.extras.length ? ' + جلسة إضافية' : ''} — والحضور 4/4 يُحسب مستقلًا من زيارات النادي.</div>
            <div className="ticket-stripe" />
          </div>
          <div className="ticket-bottom">
            <button className="btn btn-teal btn-lg btn-block" onClick={() => setExtraOpen(true)}><Icon name="leaf" /> جلسة إضافية اختيارية</button>
            <button className="btn btn-ghost btn-block" onClick={() => setPickOpen(true)}>إعادة أحد التمارين</button>
          </div>
        </section>
      )}

      {/* 2) تقدّم الأسبوع — الأحد إلى السبت دائمًا */}
      <section className={`card week-card ${attendanceInfo.complete ? 'is-complete' : ''}`} aria-label="تقدّم الأسبوع">
        {attendanceInfo.complete && (
          <div className="week-confetti" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => <i key={i} />)}
          </div>
        )}
        <div className="row-between">
          <div>
            <div className="eyebrow">هذا الأسبوع · الأحد ← السبت</div>
            <div className="week-big disp">
              <span className="num">{attendanceInfo.count}/{WEEKLY_GOAL}</span>
            </div>
            <div className="week-range">{formatGreg(curWeekStart)} — {formatGreg(addDaysISO(curWeekStart, 6))}</div>
          </div>
          <div className="week-msg">
            <div className="t">{attendanceInfo.complete ? 'أسبوع كامل ✅' : msg.title}</div>
            <div className="muted" style={{ fontSize: 13.5 }}>{attendanceInfo.complete ? '4 أيام من الأحد إلى السبت — ممتاز' : msg.sub}</div>
          </div>
        </div>
        <div className="bar" style={{ marginTop: 14 }} role="progressbar" aria-valuemin={0} aria-valuemax={WEEKLY_GOAL} aria-valuenow={attendanceInfo.count}>
          <i style={{ width: `${(attendanceInfo.count / WEEKLY_GOAL) * 100}%` }} />
        </div>
        <div className="week-dots" style={{ marginTop: 16 }}>
          {Array.from({ length: WEEKLY_GOAL }, (_, i) => {
            const visitDate = attendanceInfo.dates[i];
            const doneDot = i < attendanceInfo.count;
            const next = i === attendanceInfo.count;
            return (
              <div key={i} className={`wdot ${doneDot ? 'done' : ''} ${next ? 'next' : ''}`}>
                <div className="c">{doneDot ? <Icon name="check" /> : <span className="num">{i + 1}</span>}</div>
                <span>{visitDate ? weekdayName(visitDate) : doneDot ? 'حضور' : ' '}</span>
              </div>
            );
          })}
        </div>
        {nudge && !attendanceInfo.complete && attendanceInfo.count > 0 && <p className="muted" style={{ fontSize: 13.5, marginTop: 12 }}>{nudge}</p>}
        <div className="divider" style={{ margin: '14px 0 12px' }} />
        <div className="stack" style={{ gap: 8 }}>
          <div className="stat-line">
            <Icon name="clock" />
            <span>
              {(db?.visits ?? []).length ? (() => {
                const last = [...(db?.visits ?? [])].sort((a, b) => b.arrived_at.localeCompare(a.arrived_at))[0];
                return <>آخر حضور: <b>{attendanceDayLabel(last.arrived_at, today)} · {timeLabel(last.arrived_at)}</b></>;
              })() : (
                <>لم تسجّل حضورًا بعد — أول زيارة هي البداية</>
              )}
            </span>
          </div>
          {(buddyMe?.streak_4of4 ?? 0) > 0 && (
            <div className="stat-line">
              <Icon name="flag" />
              <span>
                سلسلة حضور 4/4: <b>{buddyMe?.streak_4of4 ?? 0}</b> {(buddyMe?.streak_4of4 ?? 0) === 1 ? 'أسبوع' : 'أسابيع'}
              </span>
            </div>
          )}
        </div>
      </section>

      {notice}

      {/* الإنجازات — تحفيز خفيف بلا تسجيل أوزان أو بيانات صحية */}
      <section className="card achievement-card" aria-label="الإنجازات والشارات">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <div>
            <div className="eyebrow">شاراتك</div>
            <div className="card-title">إنجازات 45/4 🏆</div>
          </div>
          <span className="tag tag-cold">{achievements.filter((a) => a.unlocked).length}/{achievements.length}</span>
        </div>
        <div className="achievement-grid">
          {achievements.map((a) => (
            <div key={a.id} className={`achievement ${a.unlocked ? 'on' : 'off'}`}>
              <span className="achievement-icon"><Icon name={a.icon} /></span>
              <div><b>{a.title}</b><small>{a.detail}</small></div>
              {a.unlocked && <span className="achievement-check"><Icon name="check" size={13} /></span>}
            </div>
          ))}
        </div>
      </section>

      {/* فريق 45/4 — الحضور والتحفيز فقط، دون بيانات صحية خاصة */}
      <section className="card buddy-card team-card" aria-label="فريق 45/4">
        <div className="row-between buddy-head">
          <div>
            <div className="eyebrow">{myProfile.is_admin ? 'فريق 45/4' : 'منافستك الخاصة'}</div>
            <div className="card-title">{myProfile.is_admin ? (teamStats.length ? teamStats.map((m) => m.user_id === buddyMe?.user_id ? 'أنت' : m.display_name).join(' · ') : 'أعضاء 45/4') : 'أنت · زياد 🔒'}</div>
          </div>
          <button type="button" className="icon-btn" onClick={() => void buddy.refresh()} aria-label="تحديث"><Icon name="undo" size={18} /></button>
        </div>

        {buddy.latestReaction && (
          <div className="buddy-received">
            {buddy.latestReaction.sender_name} أرسل لك: {reactionText(buddy.latestReaction)}
          </div>
        )}

        {buddy.loading ? (
          <div className="muted" style={{ fontSize: 13.5 }}>جاري تحميل الفريق…</div>
        ) : buddy.error || !buddyMe ? (
          <div className="muted" style={{ fontSize: 13.5 }}>تعذّر تحميل الفريق الآن. جرّب التحديث بعد قليل.</div>
        ) : (
          <>
            {teamStats.some((m) => m.in_gym && m.user_id !== buddyMe.user_id) && (
              <div className="team-live-strip">
                {teamStats.filter((m) => m.in_gym && m.user_id !== buddyMe.user_id).map((m) => (
                  <span key={m.user_id}><i /> <b>{m.display_name}</b> في النادي الآن 🔥</span>
                ))}
              </div>
            )}

            <div className="buddy-grid team-buddy-grid">
              {teamStats.map((b) => (
                <button type="button" className={`buddy-person member-tap ${b.in_gym ? 'active' : ''}`} key={b.user_id} onClick={() => setMemberOpen(b)}>
                  <div className="team-person-top">
                    {b.avatar_url ? <img className="team-person-photo" src={b.avatar_url} alt={`صورة ${b.display_name}`} /> : <span className="team-person-avatar">{b.display_name.slice(0,1)}</span>}
                    <div><div className="buddy-name">{b.user_id === buddyMe.user_id ? 'أنت' : b.display_name}{b.in_gym ? ' · بالنادي' : ''}</div><small>{b.user_id.startsWith('pending:') ? 'بانتظار أول دخول' : 'اضغط لعرض الزيارات'}</small></div>
                  </div>
                  <div className="buddy-score num">{b.weekly_sessions}/4</div>
                  <div className="buddy-mini"><span>النشاطات</span><b className="num">{b.weekly_visits}</b></div>
                  <div className="buddy-mini"><span>وقت النشاط</span><b>{durationLabel(b.weekly_visit_seconds)}</b></div>
                  <div className="buddy-mini"><span>سلسلة 4/4 🔥</span><b className="num">{b.streak_4of4}</b></div>
                </button>
              ))}
            </div>
            <div className="buddy-challenge">
              <span className="buddy-challenge-label">{myProfile.is_admin ? 'تحدي الأسبوع · الفريق كامل' : 'تحدي الأسبوع · أنت وزياد'}</span>
              {(() => {
                const max = Math.max(...teamStats.map((m) => m.weekly_sessions));
                const leaders = teamStats.filter((m) => m.weekly_sessions === max);
                if (teamStats.every((m) => m.weekly_sessions >= 4)) return myProfile.is_admin ? '🏆 الفريق كامل أكمل 4/4 هذا الأسبوع' : '🏆 أنتما أكملتما 4/4 هذا الأسبوع';
                if (leaders.length === teamStats.length) return `التحدي متعادل ${max}/4 — من يتقدم أول؟`;
                return `${leaders.map((m) => m.user_id === buddyMe.user_id ? 'أنت' : m.display_name).join(' و')} في الصدارة بـ ${max}/4 🔥`;
              })()}
            </div>
            {myProfile.is_admin && buddy.canMessage && (() => {
              const mates = teamStats.filter((m) => m.user_id !== buddyMe.user_id && !m.user_id.startsWith('pending:'));
              if (mates.length < 2) return null;
              return (
                <div className="buddy-to" role="radiogroup" aria-label="إرسال التشجيع إلى">
                  <span className="buddy-to-label">إلى</span>
                  {[{ id: null as string | null, label: 'الكل' }, ...mates.map((m) => ({ id: m.user_id as string | null, label: m.display_name }))].map((o) => (
                    <button key={o.id ?? 'all'} type="button" role="radio" aria-checked={buddyTo === o.id} className={`buddy-to-chip ${buddyTo === o.id ? 'on' : ''}`} onClick={() => setBuddyTo(o.id)}>
                      {o.label}
                    </button>
                  ))}
                </div>
              );
            })()}
            <div className="buddy-actions buddy-actions-many">
              {(['kfu','fire','beatme','yourturn','beast4'] as BuddyReactionKind[]).map((kind) => (
                <button key={kind} type="button" className="buddy-react-btn" disabled={!!buddy.sending} onClick={() => void sendBuddyReaction(kind)}>
                  {BUDDY_REACTION_LABEL[kind]}
                </button>
              ))}
            </div>
            {buddy.canMessage && <form className="buddy-compose" onSubmit={(e) => { e.preventDefault(); void sendBuddyMessage(); }}>
              <input
                type="text"
                value={buddyText}
                onChange={(e) => setBuddyText(e.target.value.slice(0, BUDDY_MESSAGE_MAX))}
                placeholder="أو اكتب عبارتك…"
                maxLength={BUDDY_MESSAGE_MAX}
                enterKeyHint="send"
                aria-label="عبارة تشجيع مخصصة"
              />
              <button type="submit" className="buddy-react-btn buddy-compose-send" disabled={!!buddy.sending || !buddyText.trim()}>
                {buddy.sending === 'custom' ? '…' : 'إرسال'}
              </button>
            </form>}
            <div className="buddy-privacy">{myProfile.is_admin ? 'بصفتك الأدمن ترى كل الأعضاء. الأوزان والقياسات تبقى خاصة بكل حساب.' : 'هذه المنافسة خاصة بينك وبين زياد فقط. لا تظهر لك حسابات الأعضاء الآخرين، ولا تظهر بياناتك لهم.'}</div>
          </>
        )}
      </section>

      {/* 4) اقتراح الأكل */}
      <Link to="/food" className="card tap" aria-label="اقتراح الأكل">
        <div className="row-between" style={{ marginBottom: 8 }}>
          <div className="row" style={{ gap: 10 }}>
            <span className="ic-round"><Icon name="plate" /></span>
            <div className="card-title">اقتراح الأكل اليوم</div>
          </div>
          <span className="badge-guide">إرشادي</span>
        </div>
        <div className="food-line"><span className="food-k more">ركّز على</span><span>{focus.focus}</span></div>
        <div className="food-line"><span className="food-k less">خفّف من</span><span>{focus.reduce}</span></div>
      </Link>

      {/* 5) اقتراح الاستماع */}
      <Link to="/listen" className="card tap" aria-label="اقتراح الاستماع">
        <div className="row-between" style={{ marginBottom: 6 }}>
          <div className="row" style={{ gap: 10 }}>
            <span className="ic-round cold"><Icon name="headphones" /></span>
            <div className="card-title">للاستماع أثناء التمرين</div>
          </div>
          <Icon name="chevL" className="chev" />
        </div>
        <div style={{ fontWeight: 700 }}>{reciter.name}</div>
        <div className="muted" style={{ fontSize: 14 }}>{pick.title} · {pick.approx}</div>
      </Link>

      {/* 6) المرحلة */}
      <section className="card" aria-label="مرحلة الـ 12 أسبوعًا">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <div>
            <div className="eyebrow">برنامج {PROGRAM_WEEKS} أسبوعًا</div>
            <div className="card-title">{position.beyond ? `أنهيت ${PROGRAM_WEEKS} أسبوعًا` : `الأسبوع ${shown} من ${PROGRAM_WEEKS}`} · {phase.name}</div>
          </div>
          <Link to="/program" className="link-btn">التفاصيل</Link>
        </div>
        <div className="segbar" aria-hidden="true">
          {Array.from({ length: PROGRAM_WEEKS }, (_, i) => (
            <i key={i} className={i + 1 < shown || position.beyond ? 'done' : i + 1 === shown ? 'cur' : ''} />
          ))}
        </div>
        <p className="muted" style={{ fontSize: 14, marginTop: 12 }}>
          {position.beyond ? 'واصل بنفس مرحلة التثبيت والشدّ، وارفع الوزن تدريجيًا.' : phase.short}
        </p>
      </section>

      <Footer />

      <Sheet open={!!exitSummary} onClose={() => setExitSummary(null)} title="ملخص زيارتك">
        {exitSummary && (
          <div className="exit-summary-sheet">
            <div className="exit-summary-card">
              <div className="exit-summary-brand">45/4</div>
              <div className="exit-summary-coach">الكوتش / {exitSummary.coach}</div>
              <div className="exit-summary-duration">{exitSummary.durationLabel}</div>
              <div className="exit-summary-caption">وقت النادي اليوم</div>
              <div className="exit-summary-stats">
                {exitSummary.exercises > 0 && <span><b className="num">{exitSummary.exercises}</b><small>تمارين</small></span>}
                {exitSummary.sets > 0 && <span><b className="num">{exitSummary.sets}</b><small>سيت</small></span>}
                <span><b className="num">{exitSummary.weekCount}/4</b><small>هذا الأسبوع</small></span>
              </div>
              <div className="exit-summary-date">{exitSummary.dateLabel}</div>
            </div>
            <div className="exit-summary-actions">
              <button className="btn btn-teal" onClick={() => { downloadGymSummaryCard(exitSummary); toast('تم تجهيز بطاقة للتحميل'); }}><Icon name="download" /> حفظ صورة</button>
              <button className="btn btn-primary" onClick={() => { void shareGymSummary(exitSummary).then((r) => toast(r === 'shared' ? 'تم فتح المشاركة' : 'تم نسخ الملخص')).catch(() => toast('تعذّرت المشاركة الآن')); }}><Icon name="share" /> مشاركة</button>
            </div>
            {lastExitId && <button className="btn btn-ghost btn-block" onClick={undoExit}><Icon name="undo" /> ضغطت الخروج بالغلط؟ تراجع الآن</button>}
            <p className="muted center" style={{ fontSize: 12.5 }}>بطاقة مختصرة فقط — لا تحتوي وزنًا أو نبضًا أو بيانات صحية خاصة.</p>
          </div>
        )}
      </Sheet>

      <MemberSummarySheet member={memberOpen} open={!!memberOpen} onClose={() => setMemberOpen(null)} isMe={memberOpen?.email.toLowerCase() === buddyMe?.email.toLowerCase()} />

      <DayPickerSheet open={pickOpen} onClose={() => setPickOpen(false)} d={d} onPick={(id) => act.startDay(id)} />
      <ShortSheet open={shortOpen} onClose={() => setShortOpen(false)} d={d} onStart={(id, m) => act.startDay(id, m)} />
      <ExtraSheet open={extraOpen} onClose={() => setExtraOpen(false)} onStart={act.startExtra} />
      <SportActivitySheet
        open={sportOpen} onClose={() => setSportOpen(false)} sports={sports} gymActive={!!activeVisit}
        afterFinish={() => {
          // عند اكتمال الرابع بنشاط خارج النادي يتم إرسال إنجاز 4/4 بعد الحفظ.
          if (sports.active && attendanceInfo.count === WEEKLY_GOAL - 1 && !attendanceInfo.dates.includes(today)) {
            void notifyBuddyFourOfFour(curWeekStart).catch(() => undefined);
          }
          void buddy.refresh();
        }}
      />
    </div>
  );
}
