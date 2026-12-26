// المُــنـظِّـم — نسخة الجلسات: جلسات اليوم وما بعده من تقاضي عبر «مساعد تقاضي»، بدوائر متعددة.
// كل البيانات في جداول خاصة بالحساب (RLS)، ولا يُرسل شيء إلى أي جهة أخرى.
const CONFIG=window.APP_CONFIG||{};
const APP_NAME='المُــنـظِّـم';
const RIGHTS='حقوق: زياد بن محمد';
const rightsFoot=()=>`<footer class="rights-foot">© ${RIGHTS}</footer>`;
const KSA='Asia/Riyadh';
const $=s=>document.querySelector(s);
const app=$('#app');
const latinDigits=(v='')=>String(v??'').replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)-(d<='٩'?0x660:0x6f0)));
const esc=(v='')=>latinDigits(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const short=(v,len=90)=>String(v||'').length>len?String(v).slice(0,len)+'…':String(v||'');

// ===== التواريخ =====
const dayFmt=new Intl.DateTimeFormat('en-US',{timeZone:KSA,year:'numeric',month:'2-digit',day:'2-digit'});
const todayRiyadh=(now=new Date())=>{const p=Object.fromEntries(dayFmt.formatToParts(now).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`;};
const addDays=(iso,n)=>{const d=new Date(`${iso}T12:00:00Z`);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const riyadhMinutes=(now=new Date())=>((now.getUTCHours()+3)%24)*60+now.getUTCMinutes();
const HIJRI_MONTHS=['محرم','صفر','ربيع الأول','ربيع الآخر','جمادى الأولى','جمادى الآخرة','رجب','شعبان','رمضان','شوال','ذو القعدة','ذو الحجة'];
const hFmt=new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
function hijriParts(iso){if(!iso)return null;const x=Object.fromEntries(hFmt.formatToParts(new Date(`${iso}T12:00:00Z`)).map(p=>[p.type,p.value]));return {year:+x.year,month:+x.month,day:+parseInt(x.day)};}
function fromHijri(y,m,d){
 if(!y||!m||!d||m>12||d>30)return null;
 const cur=todayRiyadh(),cp=hijriParts(cur),delta=(y-cp.year)*12+(m-cp.month);
 const est=Date.parse(`${cur}T12:00:00Z`)+Math.round(delta*29.53059+d-cp.day)*864e5;
 for(let k=0;k<=24;k++)for(const s of k?[-1,1]:[0]){const iso=new Date(est+s*k*864e5).toISOString().slice(0,10),p=hijriParts(iso);if(p.year===y&&p.month===m&&p.day===d)return iso;}
 return null;
}
const hijriLong=iso=>{try{return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{numberingSystem:'latn',weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${iso}T12:00:00Z`));}catch{return iso||'—';}};
const hijriShort=iso=>{try{return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{numberingSystem:'latn',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${iso}T12:00:00Z`));}catch{return iso;}};
const gregorian=iso=>{try{return new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{numberingSystem:'latn',weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${iso}T12:00:00Z`));}catch{return iso;}};
const hijriText=v=>{const [d,m,y]=String(v||'').split('/').map(Number);return HIJRI_MONTHS[m-1]?`${d} ${HIJRI_MONTHS[m-1]} ${y}هـ`:esc(v);};
const hijriKey=v=>{const [d,m,y]=String(v||'').split('/').map(Number);return (y||0)*10000+(m||0)*100+(d||0);};
const weekday=iso=>new Intl.DateTimeFormat('ar-SA',{numberingSystem:'latn',weekday:'long',timeZone:'UTC'}).format(new Date(`${iso}T12:00:00Z`));
const tm=v=>{if(!v)return 'غير محدد';const [h,m]=String(v).split(':').map(Number);return `${h>12?h-12:h||12}:${String(m).padStart(2,'0')} ${h>=12?'م':'ص'}`;};
const minutesOf=t=>{const [h,m]=String(t||'').split(':').map(Number);return Number.isFinite(h)?h*60+(m||0):null;};
const hhmm=m=>tm(String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'));
const riyadhClock=()=>new Intl.DateTimeFormat('ar-SA',{numberingSystem:'latn',hour:'numeric',minute:'2-digit',timeZone:KSA}).format(new Date());
function sessionEnded(c,now=riyadhMinutes()){const s=minutesOf(c.session_time);if(s===null)return false;return (minutesOf(c.session_end_time)??s+30)<=now;}
function dayOrdinal(n){const u=['','الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة','الثامنة','التاسعة','العاشرة'];if(n<=10)return u[n]||String(n);if(n===11)return 'الحادية عشرة';if(n<20)return u[n-10]+' عشرة';if(n===20)return 'العشرون';const t=n%10?(n%10===1?'الحادية':u[n%10])+' و':'';const tens={2:'العشرون',3:'الثلاثون',4:'الأربعون'}[Math.floor(n/10)];return tens?t+tens:String(n);}
const sessionsWord=n=>n===1?'جلسة واحدة':n===2?'جلستان':n>=3&&n<=10?`${n} جلسات`:`${n} جلسة`;
function durationWord(m){m=Math.max(0,Math.round(m));const h=Math.floor(m/60),r=m%60;const hs=h===1?'ساعة':h===2?'ساعتين':h?`${h} ساعات`:'';const ms=r===1?'دقيقة':r===2?'دقيقتين':r?`${r} دقيقة`:'';return [hs,ms].filter(Boolean).join(' و')||'أقل من دقيقة';}
function notify(message,type=''){const el=document.createElement('div');el.className=`toast ${type}`;el.textContent=latinDigits(message);$('#toast-root').append(el);setTimeout(()=>el.remove(),4700);}

// ===== أذان الظهر لمدينة الحساب =====
const CITIES={riyadh:['الرياض',46.6753],makkah:['مكة المكرمة',39.8262],madinah:['المدينة المنورة',39.6142],dammam:['الدمام',50.1033],qassim:['بريدة',43.975],abha:['أبها',42.5053],tabuk:['تبوك',36.5662],hail:['حائل',41.6907],jouf:['سكاكا',40.2064],najran:['نجران',44.1277],baha:['الباحة',41.4677]};
function dhuhrMinute(lon,date){
 const [y,m,d]=date.split('-').map(Number),jd=Date.UTC(y,m-1,d,12)/864e5+2440587.5,t=(jd-2451545)/36525,r=Math.PI/180;
 const L0=(280.46646+t*(36000.76983+t*0.0003032))%360,M=357.52911+t*(35999.05029-0.0001537*t),e=0.016708634-t*(0.000042037+0.0000001267*t);
 const eps=23+(26+(21.448-t*(46.815+t*(0.00059-t*0.001813)))/60)/60,yv=Math.tan(eps*r/2)**2;
 const eot=4*(yv*Math.sin(2*L0*r)-2*e*Math.sin(M*r)+4*e*yv*Math.sin(M*r)*Math.cos(2*L0*r)-0.5*yv*yv*Math.sin(4*L0*r)-1.25*e*e*Math.sin(2*M*r))/r;
 return Math.ceil(720-4*lon-eot+180+1);
}
function dhuhrText(now=riyadhMinutes()){
 const [city,lon]=CITIES[state.account?.city]||CITIES.riyadh,at=dhuhrMinute(lon,todayRiyadh());
 return at>now?`أذان الظهر في ${city} ${hhmm(at)} · بعد ${durationWord(at-now)}`:'';
}
const minaret='<svg class="dhuhr-icon" viewBox="0 0 16 20" width="16" height="20" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M9.1.5a1.75 1.75 0 1 0 0 3.3 1.4 1.4 0 1 1 0-3.3z"/><rect x="7.6" y="3.9" width=".8" height="1.7" rx=".4"/><path d="M5.5 8.7C5.5 6.9 8 6.2 8 5.4c0 .8 2.5 1.5 2.5 3.3z"/><rect x="4.7" y="8.7" width="6.6" height="1.1" rx=".4"/><path d="M5.9 9.8h4.2v2.9H5.9zM7.4 11.9v-.8a.6.6 0 0 1 1.2 0v.8z"/><rect x="5.1" y="12.7" width="5.8" height=".9" rx=".3"/><path d="M5.5 13.6h5v5h-5zM7.25 18.6v-1.5a.75.75 0 0 1 1.5 0v1.5z"/><rect x="4.3" y="18.6" width="7.4" height="1.3" rx=".35"/></svg>';

// ===== الحالة =====
const state={client:null,user:null,account:null,booting:true,cases:[],circuits:[],filterDate:todayRiyadh(),circuit:'all',
 detailId:null,history:null,requests:new Map(),showSource:false,settingsOpen:false,attachOpen:false,authBusy:false,setupToken:null};
const CIRCUIT_KEY='jalasat-circuit';
try{state.circuit=localStorage.getItem(CIRCUIT_KEY)||'all';}catch{}

const activeCircuits=()=>state.circuits.filter(c=>c.active).sort((a,b)=>a.sort-b.sort||a.name.localeCompare(b.name,'ar'));
const hiddenCircuits=()=>new Set(state.circuits.filter(c=>!c.active).map(c=>c.name));
// الدوائر الظاهرة: المفعّلة، وأي دائرة لها جلسات ولم تُخفَ.
function shownCircuits(){
 const hidden=hiddenCircuits(),names=activeCircuits().map(c=>c.name);
 for(const c of state.cases)if(c.circuit&&!hidden.has(c.circuit)&&!names.includes(c.circuit))names.push(c.circuit);
 return names;
}
const multiCircuit=()=>shownCircuits().length>1;
function visibleCases(){const hidden=hiddenCircuits();return state.cases.filter(c=>!c.deleted_at&&!hidden.has(c.circuit));}
function dayList(day=state.filterDate){
 let list=visibleCases().filter(c=>c.session_date===day);
 if(multiCircuit()&&state.circuit!=='all')list=list.filter(c=>c.circuit===state.circuit);
 return list.sort((a,b)=>String(a.session_time||'99').localeCompare(String(b.session_time||'99'))||String(a.case_number).localeCompare(String(b.case_number)));
}
function displayDays(){
 const today=todayRiyadh(),days=new Set([today]);
 for(const c of visibleCases())if(c.session_date>=today)days.add(c.session_date);
 let d=today,n=0;for(let i=0;i<14&&n<6;i++){d=addDays(d,1);if(![5,6].includes(new Date(`${d}T12:00:00Z`).getUTCDay())){days.add(d);n++;}}
 return [...days].sort().slice(0,7);
}

// ===== البيانات =====
async function loadAccount(){
 const {data,error}=await state.client.from('solo_accounts').select('user_id,username,display_name,city').eq('user_id',state.user.id).maybeSingle();
 if(error)throw error;state.account=data;
}
async function loadAll(){
 if(!state.client||!state.account)return;
 const from=addDays(todayRiyadh(),-1);
 const [c,k]=await Promise.all([
  state.client.from('solo_cases').select('*').is('deleted_at',null).gte('session_date',from).order('session_date').order('session_time'),
  state.client.from('solo_circuits').select('id,name,active,sort')]);
 if(c.error){notify('تعذّر تحميل الجلسات: '+c.error.message,'error');return;}
 state.cases=c.data||[];state.circuits=k.data||[];
 if(state.circuit!=='all'&&!shownCircuits().includes(state.circuit))state.circuit='all';
 void loadAttachments();
}
async function loadDetailData(c){
 state.history={caseNumber:c.case_number,rows:null};state.requests.delete(c.case_number);
 const [h,r]=await Promise.all([
  state.client.from('solo_session_history').select('session_hijri,minutes').eq('case_number',c.case_number),
  state.client.from('solo_case_requests').select('requests').eq('case_number',c.case_number).maybeSingle()]);
 if(state.detailId!==c.id)return;
 state.history={caseNumber:c.case_number,rows:(h.data||[]).sort((a,b)=>hijriKey(a.session_hijri)-hijriKey(b.session_hijri))};
 state.requests.set(c.case_number,r.data?.requests||'');
 render();
}

// ===== حصيلة اليوم: حُكم / رُفعت / شُطبت =====
const VERDICTS=[['judged','حُكم','حكمت'],['adjourned','رُفعت','رفعت'],['struck','شُطبت','شطبت']];
const dayOutcomes={date:null,map:new Map(),loading:false};
async function loadDayOutcomes(day=todayRiyadh()){
 if(!state.client||dayOutcomes.loading||dayOutcomes.date===day)return;
 dayOutcomes.loading=true;
 const {data,error}=await state.client.from('solo_day_outcomes').select('case_id,outcome').eq('session_date',day);
 dayOutcomes.loading=false;if(error)return;
 dayOutcomes.date=day;dayOutcomes.map=new Map((data||[]).map(r=>[r.case_id,r.outcome]));paintVerdicts();
}
function verdictTally(){
 if(dayOutcomes.date!==todayRiyadh())return '';
 const ids=new Set(dayList(todayRiyadh()).map(c=>c.id)),vals=[...dayOutcomes.map].filter(([id])=>ids.has(id)).map(([,v])=>v);
 const parts=VERDICTS.map(([k,,label])=>{const n=vals.filter(v=>v===k).length;return n?`${label} <b>${n}</b>`:'';}).filter(Boolean);
 return parts.length?`حصيلة اليوم: ${parts.join(' · ')}`:'';
}
function verdictChips(c){
 if(c.session_date!==todayRiyadh())return '';
 const cur=dayOutcomes.date===c.session_date?dayOutcomes.map.get(c.id):null;
 return `<div class="verdict-chips" role="group" aria-label="نتيجة الجلسة">${VERDICTS.map(([k,label])=>`<button type="button" class="verdict-chip${cur===k?' on':''}" data-verdict="${k}" data-verdict-case="${esc(c.id)}" aria-pressed="${cur===k}">${label}</button>`).join('')}</div>`;
}
function paintVerdicts(){
 for(const b of document.querySelectorAll('[data-verdict-case]')){const on=dayOutcomes.map.get(b.dataset.verdictCase)===b.dataset.verdict;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));}
 for(const n of document.querySelectorAll('[data-verdict-tally]'))n.innerHTML=verdictTally();
}
async function setVerdict(caseId,outcome){
 const day=todayRiyadh();if(dayOutcomes.date!==day){dayOutcomes.date=day;dayOutcomes.map=new Map();}
 const prev=dayOutcomes.map.get(caseId),next=prev===outcome?null:outcome;
 if(next)dayOutcomes.map.set(caseId,next);else dayOutcomes.map.delete(caseId);paintVerdicts();
 const q=next?state.client.from('solo_day_outcomes').upsert({owner_id:state.user.id,session_date:day,case_id:caseId,outcome:next,updated_at:new Date().toISOString()})
  :state.client.from('solo_day_outcomes').delete().eq('session_date',day).eq('case_id',caseId);
 const {error}=await q;
 if(error){if(prev)dayOutcomes.map.set(caseId,prev);else dayOutcomes.map.delete(caseId);paintVerdicts();notify('تعذّر حفظ النتيجة: '+error.message,'error');}
}

// ===== المرفقات المؤقتة =====
const ATT_BUCKET='solo-attachments',ATT_MAX=10*1024*1024;
const attachState={list:[],at:0,busy:0};
async function loadAttachments(force=false){
 if(!state.client||(!force&&Date.now()-attachState.at<60000))return;
 attachState.at=Date.now();
 const {data,error}=await state.client.from('solo_attachments').select('id,case_number,name,path,size,mime,created_at,expires_at').order('created_at',{ascending:false});
 if(!error){attachState.list=data||[];paintAttachBadges();}
}
const attachFor=cn=>attachState.list.filter(a=>a.case_number===cn);
const attSize=b=>b>=1048576?`${(b/1048576).toFixed(1)} ميجا`:`${Math.max(1,Math.round(b/1024))} ك.ب`;
function attLeft(a){const ms=Date.parse(a.expires_at)-Date.now(),d=Math.floor(ms/864e5),h=Math.floor(ms/36e5);return ms<=0?'يُحذف قريبًا':d>=1?`يُحذف بعد ${d===1?'يوم':d===2?'يومين':d+' أيام'}`:`يُحذف بعد ${Math.max(1,h)} س`;}
function attachBadge(c){const n=attachFor(c.case_number).length;return `<span class="attach-badge" data-attach-badge="${esc(c.case_number)}"${n?'':' hidden'}>📎 ${n}</span>`;}
function paintAttachBadges(){for(const el of document.querySelectorAll('[data-attach-badge]')){const n=attachFor(el.dataset.attachBadge).length;el.hidden=!n;el.textContent=`📎 ${n}`;}}
const attItem=a=>`<li class="att-item"><button type="button" class="att-info" data-att-open="${esc(a.id)}"><span aria-hidden="true">${a.mime==='application/pdf'?'📄':'🖼️'}</span><span><b>${esc(a.name)}</b><small>${attSize(a.size)} · ${attLeft(a)}</small></span></button><div class="att-actions"><button type="button" class="btn btn-small btn-soft" data-att-open="${esc(a.id)}">فتح</button><button type="button" class="btn btn-small att-del" data-att-del="${esc(a.id)}" aria-label="حذف">✕</button></div></li>`;
function attachmentsPanel(c){
 const list=attachFor(c.case_number);
 return `<div class="detail-field detail-wide att-panel"><div class="att-head"><small>المرفقات المؤقتة · تُحذف بعد 5 أيام</small><label class="btn btn-small btn-soft att-add">＋ إضافة مرفق<input type="file" multiple accept="application/pdf,image/*" data-att-upload="${esc(c.case_number)}" hidden></label></div>${attachState.busy?'<p class="muted">جارٍ الرفع…</p>':''}${list.length?`<ul class="att-list">${list.map(attItem).join('')}</ul>`:'<p class="muted">لا توجد مرفقات لهذه القضية.</p>'}</div>`;
}
function attachmentsModal(){
 const groups=new Map();for(const a of attachState.list){if(!groups.has(a.case_number))groups.set(a.case_number,[]);groups.get(a.case_number).push(a);}
 const used=attachState.list.reduce((t,a)=>t+a.size,0);
 return `<div class="modal-backdrop" data-att-backdrop><div class="modal" role="dialog" aria-modal="true" aria-label="مرفقاتي"><div class="modal-head"><div><h2>مرفقاتي</h2><small>تُحذف تلقائيًا بعد 5 أيام · المستخدم ${attSize(used||1)} من 300 ميجا</small></div><div class="toolbar"><button class="icon-button" data-action="close-attachments" aria-label="إغلاق">✕</button></div></div><div class="modal-body"><div class="detail-field detail-wide att-panel"><div class="att-head"><small>سمِّ كل ملف برقم قضيته (مثل 4800000000.pdf) وارفع عدة ملفات معًا، فيرتبط كل ملف بقضيته.</small><label class="btn btn-small btn-soft att-add">＋ رفع ملفات<input type="file" multiple accept="application/pdf,image/*" data-att-upload="" hidden></label></div>${attachState.busy?'<p class="muted">جارٍ الرفع…</p>':''}</div>${groups.size?[...groups].map(([cn,list])=>`<div class="detail-field detail-wide"><small>القضية <bdi>${esc(cn)}</bdi></small><ul class="att-list">${list.map(attItem).join('')}</ul></div>`).join(''):'<p class="muted" style="margin-top:16px">لا توجد مرفقات حاليًا.</p>'}</div></div></div>`;
}
async function shrinkImage(file){
 if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)&&!/\.(heic|heif)$/i.test(file.name))return file;
 try{const bmp=await createImageBitmap(file),k=Math.min(1,1800/Math.max(bmp.width,bmp.height));const cv=document.createElement('canvas');cv.width=Math.round(bmp.width*k);cv.height=Math.round(bmp.height*k);cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',0.8));return blob&&blob.size<file.size?new File([blob],file.name.replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'}):file;}catch{return file;}
}
async function uploadAttachments(files,caseNumber){
 if(!files?.length)return;
 attachState.busy++;render();
 let ok=0;const fails=[];
 for(const original of files){
  const cn=caseNumber||(original.name.match(/\d{9,10}/)||[])[0];
  if(!cn){fails.push(`${original.name}: سمِّ الملف برقم القضية`);continue;}
  const file=await shrinkImage(original);
  const mime=file.type||(/\.pdf$/i.test(file.name)?'application/pdf':'');
  if(!/^(application\/pdf|image\/)/.test(mime)){fails.push(`${original.name}: الملف ليس PDF ولا صورة`);continue;}
  if(file.size>ATT_MAX){fails.push(`${original.name}: أكبر من 10 ميجا`);continue;}
  const ext=(file.name.match(/\.(\w+)$/)||[])[1]?.toLowerCase()||(mime==='application/pdf'?'pdf':'jpg');
  const path=`${state.user.id}/${cn}/${crypto.randomUUID()}.${ext}`;
  const row=await state.client.from('solo_attachments').insert({owner_id:state.user.id,case_number:cn,name:file.name,path,size:file.size,mime}).select('id').single();
  if(row.error){fails.push(`${original.name}: ${row.error.message}`);continue;}
  const up=await state.client.storage.from(ATT_BUCKET).upload(path,file,{contentType:mime,upsert:false});
  if(up.error){await state.client.from('solo_attachments').delete().eq('id',row.data.id);fails.push(`${original.name}: ${up.error.message}`);continue;}
  ok++;
 }
 attachState.busy--;await loadAttachments(true);render();
 if(ok)notify(ok===1?'رُفع المرفق.':`رُفعت ${ok} مرفقات.`,'success');
 if(fails.length)notify('تعذّر رفع: '+fails.join(' · '),'error');
}
async function openAttachment(id){
 const a=attachState.list.find(x=>x.id===id);if(!a)return;
 const w=window.open('','_blank');
 const {data,error}=await state.client.storage.from(ATT_BUCKET).createSignedUrl(a.path,600);
 if(error){w?.close();notify('تعذّر فتح المرفق: '+error.message,'error');return;}
 if(w)w.location.href=data.signedUrl;else location.href=data.signedUrl;
}
async function deleteAttachment(id){
 const a=attachState.list.find(x=>x.id===id);if(!a||!confirm(`حذف «${a.name}»؟`))return;
 const rm=await state.client.storage.from(ATT_BUCKET).remove([a.path]);
 if(rm.error){notify('تعذّر الحذف: '+rm.error.message,'error');return;}
 await state.client.from('solo_attachments').delete().eq('id',id);
 attachState.list=attachState.list.filter(x=>x.id!==id);render();
}

// ===== الشاشات =====
function sessionsCountdown(list,next,now){
 const total=list.length,remaining=next.length,done=total-remaining;
 const ends=list.map(c=>{const s=minutesOf(c.session_time);return s===null?null:(minutesOf(c.session_end_time)??s+30);}).filter(v=>v!==null);
 const lastEnd=ends.length?Math.max(...ends):null;
 const starts=list.map(c=>minutesOf(c.session_time)).filter(v=>v!==null),firstStart=starts.length?Math.min(...starts):null;
 const orderOf=c=>list.indexOf(c)+1;
 const current=next.find(c=>{const s=minutesOf(c.session_time);return s!==null&&s<=now;});
 const upcoming=next.find(c=>{const s=minutesOf(c.session_time);return s!==null&&s>now;});
 const pct=total?Math.round(done*100/total):0,notStarted=!done&&firstStart!==null&&now<firstStart;
 const big=notStarted?`عدد جلساتك اليوم <b>${sessionsWord(total)}</b>`:remaining?`باقي <b>${sessionsWord(remaining)}</b> من ${total}`:'<b>انتهت جلسات اليوم</b>';
 const lines=[];
 if(firstStart!==null&&lastEnd!==null)lines.push(`مدة جلسات اليوم ${durationWord(lastEnd-firstStart)} (${esc(hhmm(firstStart))} – ${esc(hhmm(lastEnd))})`);
 if(current)lines.push(`الآن: الجلسة ${dayOrdinal(orderOf(current))} · القضية ${esc(current.case_number)} (${esc(tm(current.session_time))})${multiCircuit()&&state.circuit==='all'&&current.circuit?` · ${esc(current.circuit)}`:''}`);
 if(upcoming)lines.push(`الجلسة ${dayOrdinal(orderOf(upcoming))} ${esc(tm(upcoming.session_time))} · بعد ${durationWord(minutesOf(upcoming.session_time)-now)}`);
 if(remaining&&lastEnd!==null&&lastEnd>now)lines.push(`تنتهي آخر جلسة ${esc(hhmm(lastEnd))} · بعد ${durationWord(lastEnd-now)}`);
 return `<div class="sessions-countdown"><div class="countdown-top"><span class="countdown-big">${big}</span>${notStarted?'':`<span class="countdown-pct">${done} انتهت</span>`}</div><div class="countdown-bar"><i style="width:${pct}%"></i></div>${lines.length?`<div class="countdown-lines">${lines.map(l=>`<span>${l}</span>`).join('')}</div>`:''}<div class="countdown-lines countdown-verdicts" data-verdict-tally>${verdictTally()}</div><div class="countdown-lines countdown-dhuhr">${minaret}<span data-dhuhr-line>${esc(dhuhrText(now))}</span></div></div>`;
}
function caseRow(c,list){
 const i=list.indexOf(c);
 const circ=multiCircuit()&&state.circuit==='all'&&c.circuit?`<span class="circuit-tag">${esc(c.circuit)}</span>`:'';
 const num=c.stage==='first'?'<span class="pill">جلسة أولى</span>':c.session_number?`<span class="pill">الجلسة ${esc(c.session_number)}</span>`:'';
 return `<article class="case-row" data-case-session-time="${esc(c.session_time)}" data-detail="${esc(c.id)}" role="button" tabindex="0" aria-label="فتح القضية ${esc(c.case_number)}"><div class="case-time-slot">${i>=0?`<span class="session-ordinal">${i+1} من ${list.length}</span>`:''}<div class="time-pill">${esc(tm(c.session_time))}</div>${c.session_end_time?`<span class="time-end">تنتهي ${esc(tm(c.session_end_time))}</span>`:''}</div><div class="case-content"><div class="case-title">${esc(c.case_type||'قضية دون تصنيف')} ${circ}</div><div class="case-sub"><span>رقم <bdi>${esc(c.case_number)}</bdi></span><span>${esc(short(c.plaintiffs,34))} × ${esc(short(c.defendants,34))}</span>${num}${attachBadge(c)}</div>${verdictChips(c)}</div></article>`;
}
let pastOpen=false;
function casesList(list){
 if(!list.length)return `<div class="card empty"><span class="empty-icon">▤</span><b>لا توجد جلسات هذا اليوم</b>${state.cases.length?'':'<p>تظهر الجلسات هنا بعد سحبها من تقاضي بأداة «مساعد تقاضي».</p>'}</div>`;
 if(state.filterDate!==todayRiyadh())return list.map(c=>caseRow(c,list)).join('');
 const now=riyadhMinutes(),past=list.filter(c=>sessionEnded(c,now)),next=list.filter(c=>!sessionEnded(c,now));
 void loadDayOutcomes();
 const counter=sessionsCountdown(list,next,now);
 if(!past.length)return counter+next.map(c=>caseRow(c,list)).join('');
 return `${counter}<details class="past-sessions" data-past-sessions ${pastOpen?'open':''}><summary>الجلسات السابقة لهذا اليوم <span>${past.length}</span></summary>${past.map(c=>caseRow(c,list)).join('')}</details>${next.map(c=>caseRow(c,list)).join('')||'<p class="hint">انتهت جلسات اليوم.</p>'}`;
}
function dayTabs(){
 return `<div class="workday-tabs" role="group" aria-label="اختيار اليوم">${displayDays().map(day=>{const p=hijriParts(day),n=dayList(day).length;return `<button type="button" data-day-tab="${day}" aria-pressed="${day===state.filterDate}" class="workday-tab ${day===state.filterDate?'active':''}"><b>${day===todayRiyadh()?'اليوم':weekday(day)}</b><span>${p.day} ${HIJRI_MONTHS[p.month-1]}</span><small class="${n?'':'none'}">${n?sessionsWord(n):'لا توجد جلسات'}</small></button>`;}).join('')}</div>`;
}
function circuitChips(){
 if(!multiCircuit())return '';
 const names=shownCircuits(),count=n=>visibleCases().filter(c=>c.session_date===state.filterDate&&(n==='all'||c.circuit===n)).length;
 return `<div class="circuit-chips" role="group" aria-label="الدائرة">${[['all','الكل'],...names.map(n=>[n,n])].map(([v,l])=>`<button type="button" class="circuit-chip${state.circuit===v?' on':''}" data-circuit="${esc(v)}" aria-pressed="${state.circuit===v}">${esc(l)} <small>${count(v)}</small></button>`).join('')}</div>`;
}
function shell(){
 const today=todayRiyadh(),list=dayList();
 return `<div class="app circuit-app solo-app"><main class="main"><header class="topbar ministry-top"><div class="topbar-heading"><div class="topbar-title">${APP_NAME}</div>${state.account?.display_name?`<div class="topbar-greet">مرحبًا فضيلة الشيخ <b>${esc(state.account.display_name)}</b></div>`:''}<div class="topbar-date">${hijriShort(today)} <span class="date-greg"><span>·</span> ${gregorian(today)}</span> <span>·</span> <time class="topbar-clock" data-riyadh-clock dir="ltr">${riyadhClock()}</time></div><div class="rights-top rights-top-m">© ${RIGHTS}</div></div><div class="toolbar"><span class="rights-top rights-top-d">© ${RIGHTS}</span><button class="icon-button" data-action="refresh" title="تحديث" aria-label="تحديث">↻</button><button class="icon-button" data-action="open-settings" title="الإعدادات" aria-label="الإعدادات">⚙</button></div></header>
 <div class="content">${state.booting?'<div class="card empty"><span class="load-spin">◌</span></div>':`<div class="section-head"><h2>الجلسات</h2><span class="hint">${esc(hijriLong(state.filterDate))}</span></div>${dayTabs()}${circuitChips()}<div class="cases-list">${casesList(list)}</div>`}${rightsFoot()}</div></main></div>${state.detailId?detailModal():''}${state.settingsOpen?settingsModal():''}${state.attachOpen?attachmentsModal():''}`;
}
function historyPanel(c){
 const h=state.history;
 if(!h||h.caseNumber!==c.case_number)return '';
 if(h.rows===null)return '<div class="detail-field detail-wide"><small>ملف القضية</small><p class="muted">جارٍ التحميل…</p></div>';
 if(!h.rows.length)return '';
 const rows=h.rows;
 const item=(row,i)=>`<li><div class="history-dot"></div><div class="history-body"><div class="history-head"><b>الجلسة ${i+1}</b><span>${hijriText(row.session_hijri)}</span></div>${row.minutes?`<details><summary>الضبط</summary><div class="source-box">${esc(row.minutes)}</div></details>`:'<p class="muted">لا يوجد ضبط محفوظ</p>'}</div></li>`;
 return `<div class="detail-field detail-wide history-card"><small>ملف القضية · ${rows.length===1?'جلسة سابقة':rows.length===2?'جلستان سابقتان':rows.length+' جلسات سابقة'}</small><ol class="history-list">${rows.map(item).join('')}<li class="history-now"><div class="history-dot"></div><div class="history-body"><div class="history-head"><b>الجلسة ${rows.length+1}</b><span>${hijriLong(c.session_date)}</span></div></div></li></ol></div>`;
}
function detailModal(){
 const c=state.cases.find(x=>x.id===state.detailId);if(!c)return '';
 const info=(t,v,wide=false)=>`<div class="detail-field ${wide?'detail-wide':''}"><small>${t}</small><p>${esc(v||'غير مدخل')}</p></div>`;
 const req=state.requests.get(c.case_number);
 return `<div class="modal-backdrop" data-detail-backdrop><div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><h2>القضية رقم <bdi>${esc(c.case_number)}</bdi></h2><small>${esc(c.case_type)} • ${hijriLong(c.session_date)} • ${tm(c.session_time)}${c.circuit?` • ${esc(c.circuit)}`:''}</small></div><div class="toolbar"><button type="button" class="btn btn-small btn-soft" data-action="copy-case">نسخ القضية</button><button class="icon-button" data-action="close-detail" aria-label="إغلاق">✕</button></div></div><div class="modal-body"><div class="detail-grid">${info('المدعي',c.plaintiffs)}${info('المدعى عليه',c.defendants)}${info('موضوع الدعوى',c.claim_summary,true)}${req?info('الطلبات',req,true):''}${c.previous_date?info('تاريخ الجلسة السابقة',hijriLong(c.previous_date),true):''}${attachmentsPanel(c)}${historyPanel(c)}<div class="detail-field detail-wide"><button class="btn btn-soft" data-action="toggle-source">${state.showSource?'إخفاء':'عرض'} ضبط الجلسة السابقة</button>${state.showSource?`<div class="source-box source-expanded">${esc(c.previous_minutes||'لا يوجد ضبط محفوظ')}</div>`:''}</div><div class="detail-field detail-wide"><small>ملاحظاتي</small><textarea class="input" data-notes="${esc(c.id)}" rows="3" placeholder="تظهر لك وحدك">${esc(c.notes||'')}</textarea></div></div></div><div class="modal-foot"><button class="btn" data-action="close-detail">إغلاق</button></div></div></div>`;
}
function seg(name,value,options){return `<div class="settings-seg" role="radiogroup">${options.map(([v,l])=>`<button role="radio" aria-checked="${v===value}" data-setting="${name}" data-value="${v}">${l}</button>`).join('')}</div>`;}
function settingsModal(){
 const d=window.organizerDisplay?.read()||{theme:'auto',design:'glass',scale:'normal'};
 const circuits=[...state.circuits].sort((a,b)=>a.sort-b.sort||a.name.localeCompare(b.name,'ar'));
 return `<div class="modal-backdrop" data-settings-backdrop><div class="modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title"><div class="modal-head"><h2 id="settings-title">الإعدادات</h2><button class="icon-button" data-action="close-settings" aria-label="إغلاق">✕</button></div><div class="modal-body">
 <section class="settings-group"><h3>دوائري <small>تُضاف الدائرة تلقائيًا عند سحب جلساتها</small></h3>
  ${circuits.length?circuits.map(c=>`<label class="settings-toggle"><span><b>${esc(c.name)}</b><small>${c.active?'ظاهرة':'مخفية'}</small></span><input type="checkbox" data-circuit-active="${esc(c.id)}" ${c.active?'checked':''}/><i aria-hidden="true"></i></label>`).join(''):'<p class="hint">لا توجد دوائر بعد.</p>'}
  <form class="circuit-add" data-circuit-add><input class="input" name="name" maxlength="80" placeholder="اسم دائرة جديدة" required><button class="btn btn-small btn-soft" type="submit">إضافة</button></form>
 </section>
 <section class="settings-group"><h3>العرض <small>لهذا الجهاز</small></h3>
  <div class="settings-row"><span>المظهر</span>${seg('theme',d.theme,[['auto','حسب الجهاز'],['light','فاتح'],['dark','ليلي']])}</div>
  <div class="settings-row"><span>التصميم</span>${seg('design',d.design,[['glass','زجاجي'],['classic','كلاسيكي']])}</div>
  <div class="settings-row"><span>حجم الخط</span>${seg('scale',d.scale,[['small','صغير'],['normal','عادي'],['large','كبير']])}</div>
  <div class="settings-row"><span>الخروج التلقائي بعد عدم الاستخدام</span>${seg('lock',String(lockHours()),[['4','4 ساعات'],['6','6 ساعات'],['8','8 ساعات']])}</div>
  <div class="settings-row"><span>مدينة أذان الظهر</span><select class="field" data-city>${Object.entries(CITIES).map(([k,[n]])=>`<option value="${k}" ${state.account?.city===k?'selected':''}>${n}</option>`).join('')}</select></div>
 </section>
 <section class="settings-group settings-actions"><h3>الحساب</h3>
  <button class="settings-link" data-action="settings-attachments">مرفقاتي<span>‹</span></button>
  <button class="settings-link" data-action="refresh">تحديث البيانات<span>‹</span></button>
  <button class="settings-link danger" data-action="logout">تسجيل الخروج<span>‹</span></button>
 </section></div></div></div>`;
}
function authScreen(){
 return `<div class="choose-screen"><div class="choose-header"><span class="choose-emblem">▦</span><span>${APP_NAME}</span></div><div class="choose-card account-card"><h1>تسجيل الدخول</h1><form id="login-form"><label class="form-label" for="u">اسم الدخول</label><input class="input" name="username" id="u" autocomplete="username" dir="ltr" autocapitalize="none" spellcheck="false" required maxlength="31"><label class="form-label" for="p">رمز المرور</label><input class="input" type="password" name="password" id="p" autocomplete="current-password" dir="ltr" required maxlength="128"><p class="case-error" role="alert" hidden></p><button type="submit" class="btn btn-primary">دخول</button></form></div>${rightsFoot()}</div>`;
}
function setupScreen(){
 return `<div class="choose-screen"><div class="choose-header"><span class="choose-emblem">▦</span><span>${APP_NAME}</span></div><div class="choose-card account-card"><h1>تجهيز الحساب</h1><p class="hint">اختر رمز المرور الذي ستدخل به. لا يظهر لأحد، ويُستعمل هذا الرابط مرة واحدة فقط.</p><form id="setup-form"><label class="form-label" for="p1">رمز المرور</label><input class="input" type="password" name="password" id="p1" autocomplete="new-password" dir="ltr" required minlength="6" maxlength="128"><label class="form-label" for="p2">تأكيد رمز المرور</label><input class="input" type="password" name="confirm" id="p2" autocomplete="new-password" dir="ltr" required minlength="6" maxlength="128"><p class="case-error" role="alert" hidden></p><button type="submit" class="btn btn-primary">حفظ والدخول</button></form></div>${rightsFoot()}</div>`;
}
const noAccountScreen=()=>`<div class="choose-screen"><div class="choose-card account-card"><h1>الحساب غير مفعّل</h1><p class="hint">هذا الحساب لا يملك مساحة في هذا الموقع.</p><button class="btn" data-action="logout">تسجيل الخروج</button></div></div>`;

// ===== الرسم =====
let splashReleased=false;
function releaseSplash(){if(splashReleased)return;splashReleased=true;const sp=$('#splash');setTimeout(()=>{sp?.classList.add('out');document.body.classList.remove('booting');setTimeout(()=>sp?.remove(),800);},Math.max(0,1600-performance.now()));}
const typingField=el=>!!el&&el.matches?.('textarea,input:not([type=checkbox]):not([type=file]),select');
let renderDeferred=false;
function render(force=false){
 if(!force&&typingField(document.activeElement)&&document.activeElement.closest('.modal,.choose-card')){renderDeferred=true;return;}
 renderDeferred=false;releaseSplash();
 const m=document.querySelector('.modal'),sc={win:window.scrollY,modal:m?m.scrollTop:0,body:m?.querySelector('.modal-body')?.scrollTop||0,detail:state.detailId};
 if(state.setupToken&&!state.user)app.innerHTML=setupScreen();
 else if(!state.user)app.innerHTML=authScreen();
 else if(!state.account&&!state.booting)app.innerHTML=noAccountScreen();
 else app.innerHTML=shell();
 const m2=document.querySelector('.modal');
 if(m2&&sc.detail===state.detailId){m2.scrollTop=sc.modal;const b=m2.querySelector('.modal-body');if(b)b.scrollTop=sc.body;}
 if(Math.abs(window.scrollY-sc.win)>2)window.scrollTo(0,sc.win);
 document.documentElement.classList.toggle('modal-open',!!m2);
}
document.addEventListener('focusout',()=>setTimeout(()=>{if(renderDeferred&&!typingField(document.activeElement))render();},0));

// ===== الأحداث =====
async function openDetail(id){const c=state.cases.find(x=>x.id===id);if(!c)return;state.detailId=id;state.showSource=false;render(true);void loadDetailData(c);void loadAttachments();}
function caseText(c){
 const rows=state.history?.caseNumber===c.case_number?state.history.rows||[]:[];
 return [`القضية رقم ${c.case_number}${c.circuit?` — ${c.circuit}`:''}`,`نوع الدعوى: ${c.case_type}`,`المدعي: ${c.plaintiffs}`,`المدعى عليه: ${c.defendants}`,c.claim_summary?`موضوع الدعوى: ${c.claim_summary}`:'',
  state.requests.get(c.case_number)?`الطلبات: ${state.requests.get(c.case_number)}`:'',
  ...rows.map((r,i)=>`\n— الجلسة ${i+1} (${r.session_hijri}):\n${r.minutes}`),
  !rows.length&&c.previous_minutes?`\n— الجلسة السابقة:\n${c.previous_minutes}`:''].filter(Boolean).join('\n');
}
async function saveNotes(el){
 const c=state.cases.find(x=>x.id===el.dataset.notes);if(!c||c.notes===el.value)return;
 const v=el.value.slice(0,8000);
 const {error}=await state.client.from('solo_cases').update({notes:v,updated_at:new Date().toISOString()}).eq('id',c.id);
 if(error)notify('تعذّر حفظ الملاحظة: '+error.message,'error');else{c.notes=v;notify('حُفظت الملاحظة.','success');}
}
async function logout(){await state.client?.auth.signOut({scope:'local'});state.user=null;state.account=null;state.cases=[];state.detailId=null;state.settingsOpen=false;state.attachOpen=false;render(true);}
async function refresh(){await loadAll();dayOutcomes.date=null;render();notify('تم التحديث.','success');}

document.addEventListener('click',e=>{
 const t=e.target;
 const v=t.closest('[data-verdict]');if(v){e.preventDefault();e.stopPropagation();void setVerdict(v.dataset.verdictCase,v.dataset.verdict);return;}
 const o=t.closest('[data-att-open]');if(o){e.preventDefault();e.stopPropagation();void openAttachment(o.dataset.attOpen);return;}
 const d=t.closest('[data-att-del]');if(d){e.preventDefault();e.stopPropagation();void deleteAttachment(d.dataset.attDel);return;}
 if(t.closest('.att-add'))return;
 const tab=t.closest('[data-day-tab]');if(tab){state.filterDate=tab.dataset.dayTab;render(true);return;}
 const ch=t.closest('[data-circuit]');if(ch){state.circuit=ch.dataset.circuit;try{localStorage.setItem(CIRCUIT_KEY,state.circuit);}catch{}render(true);return;}
 const st=t.closest('[data-setting]');if(st&&st.dataset.setting==='lock'){try{localStorage.setItem(LOCK_KEY,st.dataset.value);}catch{}render(true);return;}if(st){window.organizerDisplay?.set({[st.dataset.setting]:st.dataset.value});render(true);return;}
 const a=t.closest('[data-action]')?.dataset.action;
 if(a==='close-detail'||t.matches('[data-detail-backdrop]')){state.detailId=null;render(true);return;}
 if(a==='close-settings'||t.matches('[data-settings-backdrop]')){state.settingsOpen=false;render(true);return;}
 if(a==='close-attachments'||t.matches('[data-att-backdrop]')){state.attachOpen=false;render(true);return;}
 if(a==='open-settings'){state.settingsOpen=true;render(true);return;}
 if(a==='settings-attachments'){state.settingsOpen=false;state.attachOpen=true;void loadAttachments(true);render(true);return;}
 if(a==='refresh'){state.settingsOpen=false;void refresh();return;}
 if(a==='logout'){void logout();return;}
 if(a==='toggle-source'){state.showSource=!state.showSource;render(true);return;}
 if(a==='copy-case'){const c=state.cases.find(x=>x.id===state.detailId);if(c)navigator.clipboard?.writeText(caseText(c)).then(()=>notify('نُسخت القضية.','success'),()=>notify('تعذّر النسخ.','error'));return;}
 const row=t.closest('[data-detail]');if(row){void openDetail(row.dataset.detail);}
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&(state.detailId||state.settingsOpen||state.attachOpen)){state.detailId=null;state.settingsOpen=false;state.attachOpen=false;render(true);return;}
 if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('[data-detail]')){e.preventDefault();void openDetail(e.target.dataset.detail);}
});
document.addEventListener('toggle',e=>{if(e.target.matches?.('[data-past-sessions]'))pastOpen=e.target.open;},true);
document.addEventListener('change',async e=>{
 const t=e.target;
 if(t.matches('[data-att-upload]')){const files=[...t.files];t.value='';void uploadAttachments(files,t.dataset.attUpload||null);return;}
 if(t.matches('[data-notes]')){void saveNotes(t);return;}
 if(t.matches('[data-city]')){const city=t.value;const {error}=await state.client.from('solo_accounts').update({city}).eq('user_id',state.user.id);if(error){notify('تعذّر الحفظ: '+error.message,'error');return;}state.account.city=city;render(true);return;}
 if(t.matches('[data-circuit-active]')){const c=state.circuits.find(x=>x.id===t.dataset.circuitActive);if(!c)return;const {error}=await state.client.from('solo_circuits').update({active:t.checked}).eq('id',c.id);if(error){notify('تعذّر الحفظ: '+error.message,'error');t.checked=!t.checked;return;}c.active=t.checked;if(!c.active&&state.circuit===c.name)state.circuit='all';render(true);}
});
document.addEventListener('submit',async e=>{
 const f=e.target;e.preventDefault();
 if(f.id==='login-form')return void login(f);
 if(f.id==='setup-form')return void setup(f);
 if(f.matches('[data-circuit-add]')){const name=f.elements.name.value.trim().replace(/\s+/g,' ');if(!name)return;
  const {data,error}=await state.client.from('solo_circuits').insert({owner_id:state.user.id,name,sort:state.circuits.reduce((m,c)=>Math.max(m,c.sort),0)+1}).select('id,name,active,sort').single();
  if(error){notify(/duplicate|unique/i.test(error.message)?'الدائرة موجودة.':'تعذّر الإضافة: '+error.message,'error');return;}
  state.circuits.push(data);render(true);notify('أُضيفت الدائرة.','success');}
});
function formError(f,msg){const el=f.querySelector('[role="alert"]');el.textContent=msg;el.hidden=false;}
async function login(f){
 if(state.authBusy)return;state.authBusy=true;const b=f.querySelector('[type=submit]');b.disabled=true;f.querySelector('[role="alert"]').hidden=true;
 try{
  const {data,error}=await state.client.functions.invoke('solo-auth',{body:{username:f.elements.username.value.trim().toLowerCase(),password:latinDigits(f.elements.password.value)}});
  if(error){const s=error.context?.status;throw new Error(s===429?'محاولات كثيرة. انتظر خمس دقائق ثم حاول.':s===401?'اسم الدخول أو رمز المرور غير صحيح.':'تعذّر الدخول. تحقق من الاتصال.');}
  seenAt=0;markActive();await state.client.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
 }catch(err){formError(f,err.message);}
 finally{state.authBusy=false;b.disabled=false;}
}
async function setup(f){
 const p=latinDigits(f.elements.password.value),c=latinDigits(f.elements.confirm.value);
 if(p.length<6)return formError(f,'رمز المرور ستة أحرف أو أرقام على الأقل.');
 if(p!==c)return formError(f,'رمزا المرور غير متطابقين.');
 if(state.authBusy)return;state.authBusy=true;const b=f.querySelector('[type=submit]');b.disabled=true;
 try{
  const {data,error}=await state.client.functions.invoke('solo-auth',{body:{action:'setup',token:state.setupToken,password:p}});
  if(error){const s=error.context?.status;throw new Error(s===409?'الحساب مجهّز مسبقًا. ادخل باسم الدخول ورمز المرور.':s===400?'الرابط غير صالح أو استُعمل من قبل.':'تعذّر التجهيز. تحقق من الاتصال.');}
  state.setupToken=null;history.replaceState(null,'',location.pathname);
  if(data.access_token){seenAt=0;markActive();}if(data.access_token)await state.client.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
  notify(`تم تجهيز الحساب. اسم الدخول: ${data.username}`,'success');
 }catch(err){formError(f,err.message);}
 finally{state.authBusy=false;b.disabled=false;}
}

// ===== جسر «مساعد تقاضي» =====
const caseDigits=v=>(latinDigits(v).match(/\d{9,10}/)||[])[0]||'';
const hijriSlash=iso=>{const p=hijriParts(iso);return p?`${String(p.day).padStart(2,'0')}/${String(p.month).padStart(2,'0')}/${p.year}`:'';};
const ready=()=>!!(state.client&&state.user&&state.account);
window.taqadiBridge={
 version:2,solo:true,
 async status(){
  if(!ready())return {ready:false};
  const {data,error}=await state.client.rpc('solo_entry_window');
  if(error)return {ready:false,error:error.message};
  const days=(data||[]).map(x=>typeof x==='string'?x:Object.values(x)[0]).sort();
  return {ready:true,name:state.account.display_name,circuits:activeCircuits().map(c=>c.name),days:days.map(iso=>({iso,hijri:hijriSlash(iso)}))};
 },
 async reportExtension(){return {ok:true};},
 async reportRun(){return {ok:true};},
 existing(iso,circuit){return state.cases.filter(c=>c.session_date===iso&&(circuit==null||c.circuit===circuit)).map(c=>c.case_number);},
 async existingDetail(iso,circuit){
  if(!ready())return {error:'غير مسجل الدخول'};
  const list=state.cases.filter(c=>c.session_date===iso&&(circuit==null||c.circuit===circuit));
  const nums=list.map(c=>c.case_number),have=new Set();
  if(nums.length){const {data,error}=await state.client.from('solo_session_history').select('case_number,session_hijri').in('case_number',nums);if(error)return {error:error.message};for(const r of data||[])have.add(r.case_number+'|'+r.session_hijri);}
  return list.map(c=>{const prev=c.previous_date?hijriSlash(c.previous_date):'';return {case_number:c.case_number,stage:c.stage,previous_hijri:prev,history_ready:!!prev&&have.has(c.case_number+'|'+prev)};});
 },
 async importHistory(items){
  if(!ready())return {error:'غير مسجل الدخول'};
  const {data,error}=await state.client.rpc('solo_import_history',{p_items:items||[]});
  return error?{error:error.message}:data;
 },
 async requestsMissing(numbers){
  if(!ready())return [];
  const ns=[...new Set((numbers||[]).map(caseDigits).filter(Boolean))];if(!ns.length)return [];
  const {data,error}=await state.client.from('solo_case_requests').select('case_number').in('case_number',ns);
  if(error)return [];const have=new Set((data||[]).map(r=>r.case_number));return ns.filter(n=>!have.has(n));
 },
 async saveRequests(rows){
  if(!ready())return {error:'غير مسجل الدخول'};
  const {data,error}=await state.client.rpc('solo_save_requests',{p_rows:rows||[]});
  return error?{error:error.message}:{saved:data};
 },
 async importDay(iso,items,circuit=''){
  if(!ready())return {error:'غير مسجل الدخول'};
  const rows=(items||[]).map(it=>{const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(it.previous_hijri||'');return {...it,previous_date:m?(fromHijri(+m[3],+m[2],+m[1])||''):''};});
  const {data,error}=await state.client.rpc('solo_import_day',{p_date:iso,p_circuit:String(circuit||''),p_items:rows});
  if(error)return {error:error.message};
  await loadAll();render();return data;
 },
};

// ===== التشغيل =====
setInterval(()=>{
 for(const el of document.querySelectorAll('[data-riyadh-clock]'))el.textContent=riyadhClock();
 for(const el of document.querySelectorAll('[data-dhuhr-line]'))el.textContent=dhuhrText();
},20000);
let lastMinute=riyadhMinutes();
setInterval(()=>{const m=riyadhMinutes();if(m!==lastMinute&&ready()&&!state.detailId&&!state.settingsOpen&&!state.attachOpen){lastMinute=m;if(state.filterDate===todayRiyadh())render();}},30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&ready()){void loadAll().then(()=>render());}});
setInterval(()=>{if(document.visibilityState==='visible'&&ready())void loadAll().then(()=>render());},5*60000);


// ===== القفل بعد عدم الاستخدام (لهذا الجهاز): 4 أو 6 أو 8 ساعات، والأصل 4 =====
const LOCK_KEY='jalasat-lock-hours',SEEN_KEY='jalasat-last-active';
const lockHours=()=>{try{const v=+localStorage.getItem(LOCK_KEY);return [4,6,8].includes(v)?v:4;}catch{return 4;}};
const lastActive=()=>{try{return +localStorage.getItem(SEEN_KEY)||0;}catch{return 0;}};
let seenAt=0;
function markActive(){const n=Date.now();if(n-seenAt<30000)return;seenAt=n;try{localStorage.setItem(SEEN_KEY,String(n));}catch{}}
function idleExpired(){const l=lastActive();return !!l&&Date.now()-l>lockHours()*36e5;}
async function checkIdle(){if(state.user&&idleExpired()){try{localStorage.removeItem(SEEN_KEY);}catch{}await logout();notify('انتهت مدة الدخول لعدم الاستخدام. ادخل من جديد.');}}
for(const ev of ['pointerdown','keydown','touchstart'])document.addEventListener(ev,()=>{if(state.user)markActive();},{passive:true,capture:true});
setInterval(()=>{void checkIdle();},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void checkIdle();});

async function boot(){
 const m=/[#&]setup=([\w-]{10,100})/.exec(location.hash);if(m)state.setupToken=m[1];
 if(window.__demo){await window.__demo(state);state.booting=false;render(true);return;}
 try{
  if(!window.supabase?.createClient)throw new Error('تعذّر تحميل مكتبة الاتصال');
  state.client=window.supabase.createClient(CONFIG.supabaseUrl,CONFIG.supabasePublishableKey,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'jalasat-auth'}});
  const {data:{session}}=await state.client.auth.getSession();
  state.user=session?.user||null;
  if(state.user&&idleExpired()){await state.client.auth.signOut({scope:'local'});state.user=null;try{localStorage.removeItem(SEEN_KEY);}catch{}}
  if(state.user){markActive();await afterLogin();}
  state.booting=false;render(true);
  state.client.auth.onAuthStateChange((ev,s)=>{const old=state.user?.id;state.user=s?.user||null;if(state.user?.id!==old){state.account=null;state.cases=[];dayOutcomes.date=null;if(state.user){state.booting=true;render(true);void afterLogin().finally(()=>{state.booting=false;render(true);});}else render(true);}});
 }catch(e){releaseSplash();app.innerHTML=`<div class="empty" style="min-height:90vh"><b>تعذّر تشغيل الموقع</b><p>${esc(e.message)}. تحقق من الاتصال بالإنترنت.</p></div>`;}
}
async function afterLogin(){try{await loadAccount();if(state.account)await loadAll();}catch(e){notify('تعذّر تحميل الحساب: '+e.message,'error');}}
window.addEventListener('DOMContentLoaded',boot);
