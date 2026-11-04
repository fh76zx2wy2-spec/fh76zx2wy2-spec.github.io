import { useEffect, useState } from 'react';
import { routinesForDay, type RoutineKind, type RoutineExercise } from '../data/routines';
import type { DayId } from '../data/program';

/** Local session checklist: isolated from the attendance, weights and history tables. */
function saved(key: string): string[] {
  try { const parsed: unknown = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(parsed) ? parsed.filter((v):v is string=>typeof v==='string') : []; }
  catch { return []; }
}

export function RoutineList({kind,day,sessionId}: {kind:RoutineKind;day:DayId | null;sessionId?:string}) {
  const items = routinesForDay(kind,day);
  const key = sessionId ? `45-4:routine-complete:v2:${sessionId}:${kind}` : '';
  const [done,setDone] = useState<string[]>(()=>key?saved(key):[]);
  const [openVideo,setOpenVideo] = useState<string|null>(null);
  useEffect(()=>{setDone(key?saved(key):[]);setOpenVideo(null);},[key]);
  const count=items.filter(item=>done.includes(item.id)).length;
  const isResistance=kind==='resistance';
  function toggle(id:string) {
    if (!key) return;
    const next=done.includes(id) ? done.filter(x=>x!==id) : [...done,id];
    setDone(next);
    try { localStorage.setItem(key,JSON.stringify(next)); } catch { /* Still works for the current page. */ }
  }
  if (!items.length) return null;
  return <section className="card routine-list">
    <div className="row-between routine-head">
      <div><div className="eyebrow">{isResistance?'مقاومة إضافية بوزن الجسم':'بعد التمرين · إطالات اليوم'}</div>
        <div className="card-title">{isResistance?'تمرينان بدون أجهزة أو مطاط':'إطالتان لعضلات اليوم'}</div>
        <div className="muted routine-note">{isResistance?'مجموعتان لكل حركة · استراحة 30–60 ثانية · ضمن مرحلة المقاومة':'تمدد برفق دون ألم أو حركات ارتدادية'}</div>
      </div>
      {sessionId && <span className="tag tag-cold">{count}/{items.length} مكتمل</span>}
    </div>
    {sessionId && <div className="routine-progress" role="progressbar" aria-label="تقدم التمارين الإضافية" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={count}><span style={{width:`${(count/items.length)*100}%`}} /></div>}
    <div className="routine-tiles">
      {items.map(item=><RoutineTile key={item.id} item={item} checked={done.includes(item.id)} onToggle={sessionId?()=>toggle(item.id):undefined} videoOpen={openVideo===item.id} onVideo={()=>setOpenVideo(openVideo===item.id?null:item.id)} />)}
    </div>
  </section>;
}

function RoutineTile({item,checked,onToggle,videoOpen,onVideo}:{item:RoutineExercise;checked:boolean;onToggle?:()=>void;videoOpen:boolean;onVideo:()=>void}) {
  const [photoBad,setPhotoBad]=useState(false);
  useEffect(()=>setPhotoBad(false),[item.videoId]);
  const videoUrl=item.videoId?`https://www.youtube.com/watch?v=${item.videoId}`:'';
  return <article className={`routine-tile ${checked?'routine-done':''}`}>
    <div className="routine-main">
      <div className="routine-image" aria-label={`صورة ${item.ar}`}>
        {item.videoId&&!photoBad ? <img loading="lazy" src={`https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`} onError={()=>setPhotoBad(true)} alt={item.ar}/> : <svg viewBox="0 0 80 80" role="img" aria-label={`رسم توضيحي ${item.ar}`}><circle cx="40" cy="18" r="10" fill="none" stroke="currentColor" strokeWidth="4"/><path d="M40 30 V53 M40 36 L22 48 M40 36 L58 48 M40 53 L25 72 M40 53 L55 72" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round"/></svg>}
      </div>
      <div className="routine-copy"><b>{item.ar}</b><small lang="en">{item.en}</small><div className="muted">{item.target}</div><span className="tag">{item.dose}</span></div>
    </div>
    <p className="routine-how">{item.how}</p>
    {item.safety && <p className="muted routine-note">{item.safety}</p>}
    <div className="routine-actions">
      {item.videoId ? <><button className="btn btn-soft btn-sm" type="button" aria-expanded={videoOpen} onClick={onVideo}>{videoOpen?'إخفاء الفيديو':'▶ شاهد الطريقة'}</button><a className="btn btn-ghost btn-sm" href={videoUrl} target="_blank" rel="noopener noreferrer">فتح يوتيوب ↗</a></> : <span className="muted routine-note">الفيديو غير معتمد حتى التحقق من النسخة الصحيحة.</span>}
      {onToggle&&<button type="button" className={`btn btn-sm ${checked?'btn-soft':'btn-primary'}`} aria-pressed={checked} onClick={onToggle}>{checked?'✓ مكتمل · تراجع':item.kind==='stretch'?'أنهيت الإطالة':'أنهيت التمرين'}</button>}
    </div>
    {videoOpen&&item.videoId&&<div className="exercise-guide-frame routine-video"><iframe loading="lazy" src={`https://www.youtube-nocookie.com/embed/${item.videoId}?playsinline=1&rel=0`} title={`شرح ${item.ar}`} allow="encrypted-media; picture-in-picture; web-share" allowFullScreen /></div>}
  </article>;
}
