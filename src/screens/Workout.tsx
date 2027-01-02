import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DAYS, SAFETY_NOTE, SESSION_STRUCTURE, WEEKLY_GOAL, type DayId } from '../data/program';
import { MACHINES, exercisePoolFor } from '../data/machines';
import { RoutineList } from '../components/RoutineList';
import { useDerived } from '../lib/derived';
import { useStartActions } from '../lib/actions';
import { resolvePlan, setsRepsLabel } from '../lib/plan';
import { Illustration } from '../components/Illustration';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/ui';
import { ExerciseVideoGuide } from '../components/ExerciseVideoGuide';
import { EX3D_IDS } from '../three/ids';
import { ExtraSheet, ShortSheet, dayIllustrations } from '../components/pickers';

export default function Workout() {
  const d = useDerived();
  const nav = useNavigate();
  const act = useStartActions(d);
  const [preview, setPreview] = useState<DayId | null>(null);
  const [guideId, setGuideId] = useState<string | null>(null);
  const [shortOpen, setShortOpen] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  const live = d.db?.live;
  const plan = preview ? resolvePlan(preview, d.position.week, d.settings) : null;

  return (
    <div className="page stack">
      <div className="topbar">
        <div>
          <h1>تمرين اليوم</h1>
          <div className="eyebrow">نفّذ أجزاء الجلسة بأي ترتيب يناسبك · هذا الأسبوع {d.info.count}/{WEEKLY_GOAL}</div>
        </div>
      </div>

      {live && (
        <button className="card tap card-cold" onClick={() => nav('/live')}>
          <div className="row-between">
            <div>
              <div className="card-title">جلسة جارية</div>
              <div className="card-sub" style={{ color: 'var(--cold-ink)' }}>اضغط لمتابعتها من حيث توقفت</div>
            </div>
            <Icon name="chevL" className="chev" />
          </div>
        </button>
      )}

      {d.suggested && (() => {
        const todayDay = DAYS.find((x) => x.id === d.suggested)!;
        return (
          <section className="card today-workout-hero">
            <div className="eyebrow">المقترح اليوم</div>
            <div className="row-between" style={{ alignItems: 'flex-start', gap: 12 }}>
              <div className="grow"><div className="card-title">{todayDay.title}</div><div className="card-sub">{todayDay.subtitle} · {todayDay.ironSummary}</div></div>
              <span className="tag tag-hot">45 دقيقة تقريبًا</span>
            </div>
            <div className="today-workout-note">الإحماء والحديد والمقاومة والكارديو والإطالة ضمن البرنامج، لكن <b>الترتيب متروك لك</b>. ويمكنك الرجوع لأي جزء لم تكمله.</div>
            <button className="btn btn-primary btn-lg btn-block" onClick={() => act.startDay(todayDay.id)}><Icon name="play" /> ابدأ تمرين اليوم</button>
          </section>
        );
      })()}

      <div className="row-between" style={{ marginTop: 4 }}><div className="card-title">أيام البرنامج</div><span className="muted" style={{ fontSize: 13 }}>اختر أي يوم عند الحاجة</span></div>
      <div className="stack" style={{ gap: 12 }}>
        {[...DAYS].sort((a, b) => a.id === d.suggested ? -1 : b.id === d.suggested ? 1 : a.id - b.id).map((day) => {
          const done = d.info.doneDays.has(day.id);
          const sug = d.suggested === day.id;
          return (
            <button key={day.id} className={`card tap day-card ${sug ? 'sug' : ''} ${done ? 'done' : ''}`} onClick={() => setPreview(day.id)}>
              <div className="day-ills">
                {dayIllustrations(day).slice(0, 2).map((id) => (
                  <Illustration key={id} id={id} className="sm" />
                ))}
              </div>
              <div className="row-between" style={{ marginTop: 12, alignItems: 'flex-start' }}>
                <div>
                  <div className="eyebrow">اليوم {day.id}</div>
                  <div className="card-title">{day.focus}</div>
                  <div className="card-sub">{day.ironSummary}</div>
                </div>
                {done ? (
                  <span className="tag tag-solid"><Icon name="check" size={14} /> مكتمل</span>
                ) : sug ? (
                  <span className="tag tag-hot">مقترح اليوم</span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      <div className="card">
        <button className="list-row" style={{ padding: '4px 0' }} onClick={() => setShortOpen(true)}>
          <span className="ic"><Icon name="bolt" /></span>
          <div className="grow"><div className="t">وقتي اليوم قصير</div><div className="s">اختصار اختياري للجلسة، ومدة {SESSION_STRUCTURE.total} دقيقة مجرد مثال</div></div>
          <Icon name="chevL" className="chev" />
        </button>
        <button className="list-row" style={{ padding: '4px 0' }} onClick={() => setExtraOpen(true)}>
          <span className="ic cold"><Icon name="leaf" /></span>
          <div className="grow"><div className="t">جلسة إضافية</div><div className="s">سباحة، كارديو خفيف، إطالة… لا تُحتسب ضمن 4/4</div></div>
          <Icon name="chevL" className="chev" />
        </button>
        <button className="list-row" style={{ padding: '4px 0' }} onClick={() => { act.comeback(); nav('/'); }}>
          <span className="ic"><Icon name="sparkle" /></span>
          <div className="grow"><div className="t">رجعت للنادي</div><div className="s">بداية خفيفة بأوزان خفيفة جدًا في أول جلستين</div></div>
        </button>
      </div>

      <p className="muted center" style={{ fontSize: 13 }}>{SAFETY_NOTE}</p>
      <ExerciseVideoGuide machine={guideId ? MACHINES[guideId] : null} onClose={() => setGuideId(null)} />

      <Sheet
        open={!!plan}
        onClose={() => setPreview(null)}
        title={plan ? `اليوم ${plan.day.id} — ${plan.day.focus}` : ''}
        footer={
          plan && (
            <button className="btn btn-primary btn-lg btn-block" onClick={() => { const id = plan.day.id; setPreview(null); act.startDay(id); }}>
              <Icon name="play" /> ابدأ هذا اليوم
            </button>
          )
        }
      >
        {plan && (
          <>
            <div className="chips">
              <span className="tag">{plan.phase.badge}</span>
              <span className="tag">المدة مرنة · نحو {SESSION_STRUCTURE.total} دقيقة</span>
              {d.info.doneDays.has(plan.day.id) && <span className="tag tag-solid"><Icon name="check" size={14} /> مكتمل هذا الأسبوع</span>}
            </div>
            <div className="plan-list">
              {plan.weightsFirst && plan.warmupMinutes > 0 && (
                <div className="plan-row">
                  <Illustration id={MACHINES['warmup-track'].illustration} className="sm plan-ill" />
                  <div className="grow">
                    <div className="t">الإحماء على مضمار النادي</div>
                    <div className="s">{plan.day.warmupHint ?? `${plan.warmupMinutes} دقائق · مشي سريع + هرولة خفيفة + حركة ديناميكية`}</div>
                  </div>
                </div>
              )}
              {!plan.weightsFirst && (
                <div className="plan-row">
                  <Illustration id={MACHINES[plan.cardio.machineId].illustration} className="sm plan-ill" />
                  <div className="grow">
                    <div className="t">الكارديو</div>
                    <div className="s">{plan.cardio.note}</div>
                  </div>
                </div>
              )}
              {plan.exercises.map((e) => {
                const pool = exercisePoolFor(e.machineId);
                return (
                  <button type="button" className="plan-row plan-choice-row plan-tap" key={e.machineId} onClick={() => setGuideId(e.machineId)} aria-label={`شرح ${MACHINES[e.machineId].ar}`}>
                    <Illustration id={MACHINES[e.machineId].illustration} className="sm plan-ill" />
                    <div className="grow">
                      <div className="t">{pool?.label ?? MACHINES[e.machineId].ar}</div>
                      <div className="s">{pool ? `اختر 1 من ${pool.options.length} · المقترح: ${MACHINES[e.machineId].ar}` : MACHINES[e.machineId].ar}</div>
                      <div className="s">{plan.circuit ? `${plan.circuit.rounds} جولات × ${e.reps}` : setsRepsLabel(e)} · راحة {e.rest} ث</div>
                    </div>
                    {EX3D_IDS.has(e.machineId) ? <span className="tag tag-3d">3D</span> : pool && <span className="tag tag-cold">{pool.options.length} بدائل</span>}
                  </button>
                );
              })}
              <RoutineList kind="resistance" day={plan.day.id} />
              {plan.day.ironHint && (
                <div className="note-box cold" style={{ margin: '4px 0 8px' }}>
                  <b>ملاحظة الحديد:</b> {plan.day.ironHint}
                </div>
              )}
              {plan.weightsFirst && (
                <div className="plan-row">
                  <Illustration id={MACHINES[plan.cardio.machineId].illustration} className="sm plan-ill" />
                  <div className="grow">
                    <div className="t">الكارديو</div>
                    <div className="s">{plan.cardio.note}</div>
                  </div>
                </div>
              )}
              <RoutineList kind="stretch" day={plan.day.id} />
            </div>
            {plan.circuit && (
              <p className="muted" style={{ fontSize: 13.5 }}>تمرين دائري: نفّذ التمارين واحدًا بعد الآخر بدون توقف طويل، ثم راحة دقيقة قبل الجولة التالية. الجولة الثالثة اختيارية.</p>
            )}
          </>
        )}
      </Sheet>
      <ShortSheet open={shortOpen} onClose={() => setShortOpen(false)} d={d} onStart={(id, m) => act.startDay(id, m)} />
      <ExtraSheet open={extraOpen} onClose={() => setExtraOpen(false)} onStart={act.startExtra} />
    </div>
  );
}
