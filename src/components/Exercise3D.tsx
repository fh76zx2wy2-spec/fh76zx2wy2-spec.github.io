import { useEffect, useRef, useState } from 'react';
import type { Machine } from '../data/machines';
import type { Controller, ExerciseSpec } from '../three/engine';
import type { MuscleId } from '../three/rig';

/** الشرح ثلاثي الأبعاد: مجسّم يؤدي الحركة وتتلوّن عضلاته. مكتبة 3D تُحمَّل فقط عند فتحه. */
const SPEEDS = [1, 1.5, 0.5];

type Loaded = { spec: ExerciseSpec; names: Record<MuscleId, string>; mount: (h: HTMLElement, s: ExerciseSpec) => Controller };
let loading: Promise<Omit<Loaded, 'spec'> & { SPECS: Record<string, ExerciseSpec> }> | null = null;
const load = () => (loading ??= Promise.all([import('../three/engine'), import('../three/specs'), import('../three/rig')])
  .then(([e, s, r]) => ({ mount: e.mount, SPECS: s.SPECS, names: r.MUSCLE_AR })));

export function Exercise3D({ machine }: { machine: Machine }) {
  const host = useRef<HTMLDivElement>(null);
  const ctl = useRef<Controller | null>(null);
  const range = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [muscle, setMuscle] = useState<MuscleId | 'all'>('all');
  const [tab, setTab] = useState<'good' | 'bad'>('good');
  const [mistake, setMistake] = useState(-1);
  const [playing, setPlaying] = useState(true);
  const [si, setSi] = useState(0);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    let alive = true;
    setData(null); setFailed(false); setMuscle('all'); setTab('good'); setMistake(-1); setPlaying(true); setSi(0); setTouched(false);
    load().then((m) => { if (alive) setData({ spec: m.SPECS[machine.id], names: m.names, mount: m.mount }); }).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [machine.id]);

  useEffect(() => {
    if (!data || !host.current) return;
    let c: Controller;
    try { c = data.mount(host.current, data.spec); } catch { setFailed(true); return; }
    ctl.current = c;
    c.onProgress((t) => { if (range.current) range.current.value = String(Math.round(t * 1000)); });
    return () => { c.dispose(); ctl.current = null; };
  }, [data]);

  useEffect(() => { ctl.current?.setMuscle(muscle); }, [muscle]);
  useEffect(() => { ctl.current?.setMistake(tab === 'bad' ? mistake : -1); }, [tab, mistake]);
  useEffect(() => { ctl.current?.setPlaying(playing); }, [playing]);
  useEffect(() => { ctl.current?.setSpeed(SPEEDS[si]); }, [si]);

  if (failed) return null;
  const spec = data?.spec;
  const chips: (MuscleId | 'all')[] = spec ? ['all', ...spec.primary, ...(spec.secondary ?? [])] : ['all'];

  return (
    <section className="ex3d" aria-label={`شرح ثلاثي الأبعاد: ${machine.ar}`}>
      <div className="ex3d-chips" role="group" aria-label="العضلات">
        {chips.map((id) => (
          <button key={id} type="button" aria-pressed={muscle === id} onClick={() => setMuscle(id)}>
            {id === 'all' ? 'كل العضلات' : data?.names[id]}
          </button>
        ))}
      </div>
      <div className="ex3d-stage" ref={host} onPointerDown={() => setTouched(true)}>
        {!data && <div className="ex3d-load">يجهّز المجسّم…</div>}
        {tab === 'bad' && mistake >= 0 && <div className="ex3d-bad">✕ خطأ شائع</div>}
        {data && !touched && <div className="ex3d-hint">اسحب لتدوير المجسّم 360°</div>}
      </div>

      <div className="ex3d-seg">
        <button type="button" aria-pressed={tab === 'good'} onClick={() => { setTab('good'); setMistake(-1); }}>الأداء الصحيح</button>
        <button type="button" className="x" aria-pressed={tab === 'bad'} onClick={() => { setTab('bad'); setMistake((m) => (m < 0 ? 0 : m)); }}>الأخطاء الشائعة</button>
      </div>
      {tab === 'good' ? (
        <ol className="ex3d-tips">
          {machine.steps.map((s, i) => <li key={i}><b className="num">{i + 1}</b><span>{s}</span></li>)}
        </ol>
      ) : (
        <ul className="ex3d-tips bad">
          {spec?.mistakes.map((m, i) => (
            <li key={m.t} className={i === mistake ? 'on' : ''}>
              <b>✕</b><button type="button" onClick={() => setMistake(i)}>{m.t}</button>
            </li>
          ))}
          <li className="ex3d-note">اضغط أي خطأ ليعرضه المجسّم.</li>
        </ul>
      )}

      <div className="ex3d-bar">
        <button type="button" className="pp" onClick={() => setPlaying((p) => !p)}>{playing ? 'إيقاف' : 'تشغيل'}</button>
        <input ref={range} type="range" min={0} max={1000} defaultValue={150} aria-label="موضع الحركة"
          onInput={(e) => { setPlaying(false); ctl.current?.seek(Number((e.target as HTMLInputElement).value) / 1000); }} />
        <button type="button" className="sp" aria-label="السرعة" onClick={() => setSi((i) => (i + 1) % SPEEDS.length)}>{SPEEDS[si]}×</button>
      </div>
    </section>
  );
}
