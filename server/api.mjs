import {recommendTeachers,preferenceSignature} from '../public/teacher-recommendations.js';
import {hasBookingNotice} from '../public/booking-policy.js';
import {withdrawAccount} from './account-withdrawal.mjs';
import {makeCoordinationMessages} from './coordination-messages.mjs';
import {teacherApplicationAction,applicationKey} from './teacher-applications.mjs';
import {normalizePrototypeTimetable} from './timetable-normalization.mjs';
import {handleLessonEmailTask} from './lesson-email.mjs';
import {lessonTypes,languages as builtInLanguages} from '../public/data.js';
import {validPreferences} from '../public/learning-preferences.js';
import {languageGuideFields,sourceUrl} from '../public/language-catalog.js';
import {lookupLanguage} from './language-lookup.mjs';
import {makeChat,makeSchedule,validTime,weekday} from './coordination.mjs';
import {teachingLanguages,koreanLevels} from '../public/teacher-languages.js';
import {maxPreviewImage,maxPreviewPages} from '../public/book-preview.js';
// Display names retained for authorized access to existing bookings and conversations.
const archivedTeacherNames={linh:'린',mai:'마이',wei:'웨이',anna:'안나',nara:'나라'};
const id=()=>crypto.randomUUID(),iso=()=>new Date().toISOString();
const clean=(v,max=200)=>String(v??'').trim().slice(0,max);
const languageNameKey=value=>value.normalize('NFKC').replace(/\s+/gu,'').toLowerCase();
const dateKR=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const camel=r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k.replace(/_([a-z])/g,(_,c)=>c.toUpperCase()),v]));
const fail=(m,status=400)=>{throw Object.assign(Error(m),{status});};
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function readBody(request,limit=24000){
 const reader=request.body?.getReader();if(!reader)return '';
 const decoder=new TextDecoder();let bytes=0,text='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit){await reader.cancel();fail('입력 내용이 너무 길어요.',413);}text+=decoder.decode(value,{stream:true});}return text+decoder.decode();}finally{reader.releaseLock();}
}
function jpegBytes(value,limit=90000){
 if(typeof value!=='string'||value.length>limit||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))fail('사진 파일을 확인해 주세요.');
 let bytes;try{bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0));}catch{fail('사진 파일을 확인해 주세요.');}
 if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)fail('JPEG 사진만 등록할 수 있어요.');
 return bytes;
}
const previewKey=(bookId,version,index)=>`book-previews/${bookId}/${version}/${index}.jpg`;
const jpegHeaders={'Content-Type':'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
async function discardPreview(bucket,bookId,preview){
 if(!preview)return;
 try{await bucket.delete(Array.from({length:preview.count},(_,index)=>previewKey(bookId,preview.version,index)));}
 catch(error){console.error('Book preview cleanup failed',error.message);}
}
export async function handleApi(request,env){
 const db=env.DB;
 const stmt=(q,...v)=>db.prepare(q).bind(...v),one=async(q,...v)=>stmt(q,...v).first(),all=async(q,...v)=>(await stmt(q,...v).all()).results,run=async(q,...v)=>stmt(q,...v).run();
 try{
  if(!db)return json({error:'데이터베이스 연결을 준비하고 있어요.'},503);
  const url=new URL(request.url);
  if(url.pathname==='/api/tasks/lesson-reminders')return handleLessonEmailTask(request,env);
  if(!['GET','POST'].includes(request.method))return json({error:'허용되지 않은 요청입니다.'},405);
  if(request.method==='POST'&&(request.headers.get('origin')!==url.origin||!request.headers.get('content-type')?.startsWith('application/json')))return json({error:'같은 웹앱에서 다시 시도해 주세요.'},403);
  await normalizePrototypeTimetable(db);
  const sid=request.headers.get('oai-authenticated-user-id'),email=request.headers.get('oai-authenticated-user-email');
  let u=null;
  const accountWithdrawn=!!(sid&&email&&await one('SELECT key FROM settings WHERE key=?','withdrawnAccount:'+sid));
  if(sid&&email&&!accountWithdrawn){
   let name=request.headers.get('oai-authenticated-user-full-name')||'새로운 이웃';
   if(request.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8')try{name=decodeURIComponent(name);}catch{}
   await run('INSERT OR IGNORE INTO profiles (id,email,name,role,code,created_at) VALUES (?,?,?,?,?,?)',sid,email,clean(name,40),env.ADMIN_EMAIL&&email.toLowerCase()===env.ADMIN_EMAIL.toLowerCase()?'admin':'student','HOME'+id().replaceAll('-','').slice(0,10).toUpperCase(),iso());
   u=camel(await one('SELECT * FROM profiles WHERE id=?',sid));
  }
  const now=iso();
  const scheduleNotices=()=>[
   stmt(`INSERT OR IGNORE INTO notifications(id,user_id,title,text,path,created_at)
    SELECT 'reminder:'||b.id||':'||b.slot_id||':'||?,?,'수업 일정이 다가와요.',s.date||' '||s.time||' (KST)',CASE WHEN b.user_id=? THEN 'my/' ELSE 'manage/' END||b.id,?
    FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE b.status='confirmed' AND (b.user_id=? OR b.teacher_id=?) AND s.starts_at>? AND s.starts_at<=?`,u.id,u.id,u.id,now,u.id,u.role==='teacher'?u.teacherId??'':'',now,new Date(Date.parse(now)+86400000).toISOString()),
   stmt(`INSERT OR IGNORE INTO notifications(id,user_id,title,text,path,created_at)
    SELECT 'lesson-start:'||b.id||':'||b.slot_id||':'||?,?,'곧 수업이 시작돼요',s.date||' '||s.time||' (KST) · 수업 일정을 확인해 주세요.',CASE WHEN b.user_id=? THEN 'my/' ELSE 'manage/' END||b.id,?
    FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE b.status='confirmed' AND (b.user_id=? OR b.teacher_id=?) AND s.ends_at>? AND s.starts_at<=?`,u.id,u.id,u.id,now,u.id,u.role==='teacher'?u.teacherId??'':'',now,new Date(Date.parse(now)+600000).toISOString())
  ];
  const readNotices=async()=>(await all(`SELECT n.*, CASE
    WHEN n.id='booking-request:'||b.id||':'||n.user_id AND b.status='requested' AND s.starts_at>? AND ?='teacher' AND b.teacher_id=? THEN 'request'
    WHEN n.id='lesson-start:'||b.id||':'||b.slot_id||':'||n.user_id AND b.status='confirmed' AND s.ends_at>? AND s.starts_at<=? AND (b.user_id=n.user_id OR b.teacher_id=?) THEN 'start'
    END AS banner, s.starts_at AS lesson_start, s.ends_at AS lesson_end, CASE WHEN b.status='confirmed' THEN b.meeting ELSE '' END AS lesson_meeting
    FROM notifications n LEFT JOIN bookings b ON (n.id LIKE 'booking-request:%' OR n.id LIKE 'lesson-start:%') AND b.id=substr(n.path,instr(n.path,'/')+1)
    LEFT JOIN slots s ON s.id=b.slot_id WHERE n.user_id=? ORDER BY n.created_at DESC,n.id DESC LIMIT 100`,
   now,u.role,u.teacherId??'',now,new Date(Date.parse(now)+600000).toISOString(),u.role==='teacher'?u.teacherId??'':'',u.id)).map(camel);
  if(url.pathname==='/api/notifications'&&request.method==='GET'){
   if(!u)fail('로그인 후 이용해 주세요.',401);
   await db.batch(scheduleNotices());
   return json({notifications:await readNotices()});
  }
  if(['/api/teacher-photo','/api/teacher-background'].includes(url.pathname)&&request.method==='GET'){
   const background=url.pathname==='/api/teacher-background',tid=clean(url.searchParams.get('id'),80),key=(background?'teacherBackground:':'teacherPhoto:')+tid;
   const picture=await one(`SELECT photo.value FROM settings photo JOIN settings profile ON profile.key=?
     JOIN settings edit ON edit.key=? WHERE photo.key=? AND json_extract(edit.value,?) LIKE ?
     AND (json_extract(profile.value,'$.published')=1 OR ?='admin' OR (?='teacher' AND ?=?))`,'teacherRecord:'+tid,'teacherEdit:'+tid,key,background?'$.background':'$.photo',url.pathname+'?%',u?.role||'',u?.role||'',u?.teacherId||'',tid);
   if(!picture)return json({error:'사진을 찾을 수 없어요.'},404);
   return new Response(jpegBytes(picture.value,background?240000:90000),{headers:jpegHeaders});
  }
  if(url.pathname==='/api/book-cover'&&request.method==='GET'){
   const bookId=clean(url.searchParams.get('id'),48);
   const cover=await one(`SELECT cover.value FROM settings cover JOIN settings book ON book.key=?
    WHERE cover.key=? AND (json_extract(book.value,'$.published')=1 OR ?='admin')`,
    'bookRecord:'+bookId,'bookCover:'+bookId,u?.role||'');
   if(!cover)return json({error:'표지를 찾을 수 없어요.'},404);
   return new Response(jpegBytes(cover.value),{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(url.pathname==='/api/book-preview'&&request.method==='GET'){
   const bookId=url.searchParams.get('id')||'',version=url.searchParams.get('v')||'',page=url.searchParams.get('page')||'';
   if(!/^b-[\da-f-]{36}$/.test(bookId)||!/^\d{1,2}$/.test(page))fail('미리보기 페이지를 찾을 수 없어요.',404);
   const book=await one("SELECT value FROM settings WHERE key=? AND (json_extract(value,'$.published')=1 OR ?='admin')",'bookRecord:'+bookId,u?.role||'');
   const preview=book&&JSON.parse(book.value).preview,index=Number(page)-1;
   if(!preview||preview.version!==version||index<0||index>=preview.count)fail('미리보기 페이지를 찾을 수 없어요.',404);
   const object=await env.BUCKET?.get(previewKey(bookId,version,index));
   if(!object)fail('미리보기 페이지를 찾을 수 없어요.',404);
   return new Response(object.body,{headers:jpegHeaders});
  }
  const importKeys=['TEACHER_DRAFT_BATCH_1','TEACHER_DRAFT_BATCH_2','TEACHER_DRAFT_BATCH_3'];
  if(importKeys.every(k=>env[k])&&!await one("SELECT key FROM settings WHERE key='teacherImport:v1'")){
   const drafts=importKeys.flatMap(k=>JSON.parse(env[k]));
   if(!Array.isArray(drafts)||drafts.length!==12)fail('강사 초안 가져오기를 확인해 주세요.',503);
   const records=drafts.map((p,i)=>({id:'teacher-import-'+String(i+1).padStart(2,'0'),name:clean(p.name,40),country:clean(p.country,50),spoken:clean(p.spoken,100),experience:clean(p.experience,300),intro:clean(p.intro,800),culture:clean(p.culture,100),audience:clean(p.audience,100),lang:'',types:[],level:[],interests:[],emoji:'👤',color:'mint',published:false}));
   if(records.some(p=>!p.name||!p.country))fail('강사 초안 가져오기를 확인해 주세요.',503);
   await db.batch([...records.map(p=>stmt('INSERT OR IGNORE INTO settings(key,value) VALUES (?,?)','teacherRecord:'+p.id,JSON.stringify(p))),stmt("INSERT OR IGNORE INTO settings(key,value) VALUES ('teacherImport:v1',?)",String(records.length))]);
  }
  const settingsRows=await all("SELECT * FROM settings WHERE key NOT LIKE 'teacherPhoto:%' AND key NOT LIKE 'teacherBackground:%' AND key NOT LIKE 'bookCover:%' AND key NOT LIKE 'teacherRecommendations:%'"),cfg={enabled:['vi','zh','ru','mn'],duration:25,referralPolicy:false,referrerReward:false,teacherEdits:{},bookEnabled:{}};
  const registered=[],registeredBooks=[];
  for(const r of settingsRows){try{const value=JSON.parse(r.value);if(r.key.startsWith('teacherRecord:'))registered.push(value);else if(r.key.startsWith('bookRecord:'))registeredBooks.push(value);else if(Object.hasOwn(cfg,r.key))cfg[r.key]=value;}catch{}}
  if(![25,50].includes(cfg.duration))cfg.duration=25;
  for(const r of settingsRows.filter(r=>r.key.startsWith('teacherEdit:'))){try{cfg.teacherEdits[r.key.slice(12)]=JSON.parse(r.value);}catch{}}
  const setting=(key,value)=>run('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(value));
  const languageRecords=new Map();
  for(const row of settingsRows.filter(r=>r.key.startsWith('languageRecord:'))){
   try{const record=JSON.parse(row.value);languageRecords.set(record.id,record);}catch{}
  }
  const languages=[...builtInLanguages.map(l=>languageRecords.get(l.id)||l),...Array.from(languageRecords.values()).filter(l=>!builtInLanguages.some(base=>base.id===l.id))];
  const languageList=value=>{
   if(!Array.isArray(value)||value.some(id=>!languages.some(l=>l.id===id)))fail('수업 언어를 확인해 주세요.');
   return [...new Set(value)];
  };
  const teacher=t=>{const base=registered.find(x=>x.id===t);return base?{...base,...cfg.teacherEdits[t],published:base.published}:null;};
  const canTeach=(t,language)=>t?.published===true&&cfg.enabled.includes(language)&&teachingLanguages(t).includes(language);
  const requestedLanguages=Object.fromEntries(settingsRows.filter(r=>r.key.startsWith('teacherLanguages:')).map(r=>[r.key.slice(17),r.value]));
  const admin=()=>{if(u?.role!=='admin')fail('운영자 권한이 필요해요.',403);};
  const ownerEmail=env.ADMIN_EMAIL?.trim().toLowerCase();
  const isOwner=profile=>Boolean(ownerEmail&&profile?.email?.toLowerCase()===ownerEmail);
  const canManageAdmins=u?.role==='admin'&&isOwner(u)&&email?.toLowerCase()===ownerEmail;
  const manager=b=>!!u&&(u.role==='admin'||u.role==='teacher'&&u.teacherId===b.teacherId);
  const getBooking=async bid=>{const b=await one('SELECT * FROM bookings WHERE id=?',clean(bid));if(!b)fail('신청을 찾을 수 없어요.',404);return camel(b);};
  const getSlot=async sid=>{const s=await one('SELECT * FROM slots WHERE id=?',clean(sid));if(!s)fail('일정을 찾을 수 없어요.',404);return camel(s);};
  const future=s=>{if(s.startsAt<=iso())fail('수업 시작 전의 일정만 변경할 수 있어요.');};
  const active=b=>{if(!['requested','confirmed'].includes(b.status))fail('이미 처리된 신청입니다.');};
  const note=(userId,title,text,path='my')=>stmt('INSERT INTO notifications(id,user_id,title,text,path,created_at) VALUES (?,?,?,?,?,?)',id(),userId,title,text,path,iso());
  const notify=async(uid,title,text,path='my')=>db.batch([note(uid,title,text,path)]);
  const notifyManagers=async(b,title,text)=>{const recipients=await all("SELECT id,role FROM profiles WHERE role='admin' OR (role='teacher' AND teacher_id=?)",b.teacherId);if(recipients.length)await db.batch(recipients.map(r=>note(r.id,title,text,r.role)));};
  const chat=makeChat({u,one,all,run,stmt,db,fail,id,iso,note});
  if(url.pathname==='/api/chat'&&request.method==='GET')return json(await chat.read(clean(url.searchParams.get('id'),80),clean(url.searchParams.get('before'),80)));
  const schedule=makeSchedule({all,one,run,now,dateKR,cfg,fail});
  const coordinationMessages=makeCoordinationMessages({u,one,all,stmt,db,fail,id,now});
  if(url.pathname==='/api/coordination'&&request.method==='GET')return json(await coordinationMessages.read(clean(url.searchParams.get('id'),80),clean(url.searchParams.get('before'),80)));
  if(u){
   await db.batch([
    stmt("INSERT OR IGNORE INTO notifications(id,user_id,title,text,path,created_at) SELECT 'expired:'||b.id,b.user_id,'신청 시간이 만료됐어요.','확정되지 않은 신청이 종료됐어요. 새 일정을 골라주세요.','my',? FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE (b.user_id=? OR ?='admin' OR b.teacher_id=?) AND b.status='requested' AND s.starts_at<=?",now,u.id,u.role,u.teacherId??'',now),
    stmt("UPDATE bookings SET status='expired',change_slot=NULL,change_note=NULL WHERE status='requested' AND slot_id IN (SELECT id FROM slots WHERE starts_at<=?) AND (user_id=? OR ?='admin' OR teacher_id=?)",now,u.id,u.role,u.teacherId??''),
    ...scheduleNotices(),
   ]);
  }
  const scopeTeacher=p=>{if(u.role==='teacher'&&p.teacher&&p.teacher!==u.teacherId)fail('본인의 강사 일정만 변경할 수 있어요.',403);const t=u.role==='admin'?clean(p.teacher,80):u.role==='teacher'?u.teacherId:null;if(!teacher(t))fail('본인 또는 담당 강사 일정을 선택해 주세요.',403);return t;};
  const checkedDate=value=>{const d=clean(value,10),obj=new Date(d+'T00:00:00+09:00');if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(+obj)||dateKR(obj)!==d||d<dateKR(new Date(now))||+obj>Date.now()+366*86400000)fail('1년 이내의 날짜를 입력해 주세요.');return d;};
  let conversationId=null,bookingId=null,teacherDraftId=null,matchingId=null;
  if(url.pathname==='/api/action'){
   if(request.method!=='POST')return json({error:'POST 요청이 필요합니다.'},405);
   // Consume bounded request bodies before returning an auth rejection. Otherwise
   // a reused local Worker connection can interrupt the following valid request.
   const limit=u?.role==='admin'?(url.searchParams.has('preview')?maxPreviewPages*maxPreviewImage+120000:url.searchParams.has('photo')?400000:24000):u?.role==='teacher'&&url.searchParams.has('photo')?400000:24000;
   const raw=await readBody(request,limit);
   let p;try{p=JSON.parse(raw);}catch{fail('요청을 읽을 수 없어요.');}
   const a=p?.action;if(typeof a!=='string')fail('작업을 확인해 주세요.');
   if(a==='account.rejoin'&&accountWithdrawn&&sid&&email){
    if(p.confirmation!=='rejoin')fail('새 회원가입을 확인해 주세요.');
    await db.batch([stmt("INSERT OR IGNORE INTO profiles(id,email,name,role,code,created_at) VALUES (?,?,?,?,?,?)",sid,email,'새로운 이웃','student','HOME'+id().replaceAll('-','').slice(0,10).toUpperCase(),now),stmt('DELETE FROM settings WHERE key=?','withdrawnAccount:'+sid)]);
    return json({rejoined:true});
   }
   if(!u)fail('로그인 후 이용해 주세요.',401);
   if(a==='account.withdraw')return json(await withdrawAccount(p,{u,isOwner,one,stmt,db,id,now,fail}));
   if(a.startsWith('teacher-application.'))await teacherApplicationAction(a,p,{u,languages,registered,teacher,one,all,stmt,db,fail,id,now});
   else if(a==='message.send')conversationId=await chat.send(p,key=>{const t=teacher(key);return t?.published===true?t:null;});
   else if(a==='message.booking')conversationId=await chat.openBooking(clean(p.id,80));
   else if(a==='message.seen')await chat.seen(clean(p.id,80));
   else if(a==='matching.message')await coordinationMessages.send(p);
   else if(a.startsWith('matching.')){
    if(a==='matching.request'){
     if(u.role==='teacher')fail('강사 계정에서는 받은 일정 문의에 답장해 주세요.',403);
     if(!u.profileCompleted)fail('회원 정보를 먼저 저장해 주세요.',403);
     const tid=clean(p.teacher,80),t=tid?teacher(tid):null,language=clean(p.language??teachingLanguages(t)[0],10),lesson=clean(p.lesson,20);
     if((tid&&(!canTeach(t,language)||!t.types.includes(lesson)))||!cfg.enabled.includes(language)||!lessonTypes.some(x=>x.id===lesson))fail('신청할 언어와 수업을 확인해 주세요.');
     if(!Array.isArray(p.times)||p.times.length<2||p.times.length>3||new Set(p.times).size!==p.times.length)fail('서로 다른 희망 시간 2~3개를 입력해 주세요.');
     for(const time of p.times){if(typeof time!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time)||!validTime(time.slice(11))||!checkedDate(time.slice(0,10))||new Date(time+':00+09:00').toISOString()<=now)fail('미래의 희망 시간을 입력해 주세요.');}
     const purpose=clean(p.purpose,350),level=clean(p.level,20);if(!purpose||!['입문','초급','중급','고급'].includes(level))fail('학습 목적과 수준을 입력해 주세요.');
     matchingId=id();
     await run('INSERT INTO matching_requests(id,learner_id,teacher_id,language,lesson,times,purpose,level,allow_alternative,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',matchingId,u.id,t?.id??null,language,lesson,JSON.stringify(p.times),purpose,level,!t||p.alternative===true?1:0,now);
     await notify(u.id,'희망 일정을 접수했어요.','일정 조율에서 보낸 내용과 답장을 확인하세요.','requests/'+matchingId);
     await notifyManagers({teacherId:t?.id??''},'새 일정 조율 문의가 도착했어요','일정 조율에서 희망 시간과 문의 내용을 확인해 주세요.');
    }else{
     const r=await one('SELECT * FROM matching_requests WHERE id=?',clean(p.id,80));if(!r)fail('요청을 찾을 수 없어요.',404);
     let status,proposed=r.proposed_teacher,recipient=r.learner_id;
     if(a==='matching.propose'){
      if(!manager({teacherId:r.teacher_id}))fail('담당 강사 또는 운영자만 제안할 수 있어요.',403);
      const t=teacher(p.teacher);if(!['requested','proposed'].includes(r.status)||!canTeach(t,r.language)||!t.types.includes(r.lesson)||!t.level.includes(r.level))fail('요청 조건에 맞는 강사를 선택해 주세요.');
      if(t.id!==r.teacher_id&&(u.role!=='admin'||!r.allow_alternative))fail('다른 강사 추천에 동의한 요청만 운영자가 제안할 수 있어요.',403);
      proposed=t.id;status='proposed';
     }else if(a==='matching.accept'||a==='matching.cancel'){
      if(r.learner_id!==u.id)fail('본인 요청만 처리할 수 있어요.',403);
      if(a==='matching.accept'&&r.status==='proposed'){
       const t=teacher(proposed);
       if(!canTeach(t,r.language)||!t.types.includes(r.lesson))fail('현재 이 선생님의 수업을 새로 신청할 수 없어요.',409);
       status='accepted';
      }
      if(a==='matching.cancel'&&['requested','proposed','accepted'].includes(r.status))status='cancelled';
     }else if(a==='matching.decline'&&manager({teacherId:r.teacher_id})&&['requested','proposed'].includes(r.status))status='declined';
     if(!status)fail('현재 처리할 수 없는 요청입니다.',409);
     const changed=await run('UPDATE matching_requests SET status=?,proposed_teacher=? WHERE id=? AND status=? AND proposed_teacher IS ?',status,proposed,r.id,r.status,r.proposed_teacher);if((changed.meta?.changes??changed.changes)===0)fail('요청 상태가 변경됐어요.',409);
     await notify(recipient,'일정 조율 상태가 변경됐어요','일정 조율에서 안내와 답장을 확인하세요.','requests/'+r.id);
     if(status==='accepted')await notifyManagers({teacherId:proposed},'학습자가 강사 제안을 확인했어요.','일정 조율에서 확인하세요.');
    }
   }else if(a==='booking.request'){
    if(u.role==='teacher')fail('강사 계정에서는 학습자 수업을 새로 예약할 수 없어요.',403);
    if(!u.profileCompleted)fail('이름과 회원 정보를 먼저 저장해 주세요.',403);
    const t=teacher(p.teacher),language=clean(p.language??teachingLanguages(t)[0],10);
    if(!canTeach(t,language)||!t.types.includes(p.type))fail('현재 신청할 수 없는 수업입니다.');
    const s=camel(await schedule.bookable(clean(p.slot),t.id));future(s);
    if(!hasBookingNotice(s.startsAt))fail('수업 시작 3시간 전까지 신청할 수 있어요. 다른 시간을 선택해 주세요.',409);
    if(p.type==='book'&&p.book&&!registeredBooks.some(b=>b.id===p.book&&b.lang===language&&b.published))fail('수업 언어에 맞는 공개 그림책을 선택해 주세요.');
    const bid=id();
    const [inserted]=await db.batch([stmt(`INSERT INTO bookings(id,user_id,teacher_id,language,type,slot_id,duration,topic,book_id,note,created_at)
      SELECT ?,?,?,?,?,?,?,?,?,?,?
      WHERE EXISTS(SELECT 1 FROM settings WHERE key=? AND json_extract(value,'$.published')=1)
      AND EXISTS(SELECT 1 FROM json_each(COALESCE((SELECT json_extract(value,'$.types') FROM settings WHERE key=?),?)) WHERE value=?)
      AND EXISTS(SELECT 1 FROM json_each(COALESCE((SELECT json_extract(value,'$.teachingLanguages') FROM settings WHERE key=?),?)) WHERE value=?)
      AND EXISTS(SELECT 1 FROM json_each(COALESCE((SELECT value FROM settings WHERE key='enabled'),?)) WHERE value=?)`,
     bid,u.id,t.id,language,p.type,s.id,s.duration,clean(p.topic,100),p.type==='book'?(p.book||''):'',clean(p.note,500),iso(),
     'teacherRecord:'+t.id,'teacherEdit:'+t.id,JSON.stringify(t.types),p.type,
     'teacherEdit:'+t.id,JSON.stringify(teachingLanguages(t)),language,JSON.stringify(cfg.enabled),language),
     stmt('INSERT INTO notifications(id,user_id,title,text,path,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM bookings WHERE id=?)',
      id(),u.id,'수업 신청을 받았어요.',`${s.date} ${s.time} · 선생님 확인 후 확정됩니다.`,'my',now,bid),
     stmt(`INSERT INTO notifications(id,user_id,title,text,path,created_at)
      SELECT 'booking-request:'||?||':'||p.id,p.id,'새 수업 예약 신청이 들어왔어요',?,?,?
      FROM profiles p WHERE (p.role='admin' OR (p.role='teacher' AND p.teacher_id=?)) AND EXISTS (SELECT 1 FROM bookings WHERE id=?)`,
      bid,`${t.name} 선생님 · ${s.date} ${s.time} (KST)`,'manage/'+bid,now,t.id,bid)]);
    if((inserted.meta?.changes??inserted.changes)===0)fail('현재 신청할 수 없는 수업입니다.',409);
    bookingId=bid;
    schedule.invalidate();
   }else if(a==='lesson-review.submit'){
    const b=await getBooking(p.id);
    if(b.userId!==u.id)fail('내 수업의 후기만 작성할 수 있어요.',403);
    if(!Number.isInteger(p.rating)||p.rating<1||p.rating>5)fail('별점을 1점부터 5점까지 선택해 주세요.');
    if(p.comment!=null&&(typeof p.comment!=='string'||p.comment.trim().length>500))fail('후기는 500자 이하로 입력해 주세요.');
    if(p.recommended!=null&&typeof p.recommended!=='boolean')fail('추천 응답을 확인해 주세요.');
    const [saved]=await db.batch([
     stmt(`INSERT OR IGNORE INTO lesson_reviews (booking_id,rating,comment,recommended,created_at)
      SELECT id,?,?,?,? FROM bookings WHERE id=? AND user_id=? AND status='completed'`,
      p.rating,clean(p.comment,500),p.recommended==null?null:Number(p.recommended),now,b.id,u.id),
     stmt("UPDATE notifications SET read=1 WHERE id=? AND user_id=? AND EXISTS (SELECT 1 FROM lesson_reviews WHERE booking_id=?)",'lesson-review:'+b.id,u.id,b.id)
    ]);
    if((saved.meta?.changes??saved.changes)===0)fail(b.status==='completed'?'이미 이 수업의 후기를 작성했어요.':'완료된 수업의 후기만 작성할 수 있어요.',409);
   }else if(a.startsWith('booking.')){
    const b=await getBooking(p.id),s=await getSlot(b.slotId);schedule.invalidate();
    if(a==='booking.cancel'){
     if(b.userId!==u.id&&!manager(b))fail('취소할 권한이 없습니다.',403);active(b);future(s);
     await db.batch([stmt("UPDATE bookings SET status='cancelled',change_slot=NULL,change_note=NULL WHERE id=?",b.id),stmt('UPDATE benefits SET used_by=NULL WHERE used_by=?',b.id),note(b.userId,'수업 신청이 취소되었어요.',`${s.date} ${s.time} 취소를 확인했어요.`)]);
     if(b.userId===u.id)await notifyManagers(b,'수업 신청이 취소되었어요.',`${s.date} ${s.time} 취소가 접수됐어요.`);
    }else if(a==='booking.change'){
     if(b.userId!==u.id)fail('본인의 신청만 변경할 수 있어요.',403);active(b);future(s);const ns=camel(await schedule.bookable(clean(p.slot),b.teacherId));future(ns);
     if(ns.teacherId!==b.teacherId||ns.id===s.id||await one("SELECT id FROM bookings WHERE slot_id=? AND status IN ('requested','confirmed')",ns.id))fail('다른 예약 가능한 시간을 선택해 주세요.');
     await run('UPDATE bookings SET change_slot=?,change_note=? WHERE id=?',ns.id,clean(p.note,300),b.id);await notifyManagers(b,'일정 변경 요청','희망 일정을 확인해 주세요.');
    }else{
     if(!manager(b))fail('담당 강사 또는 운영자만 처리할 수 있어요.',403);
     if(a==='booking.decline'){
      if(b.status!=='requested')fail('확정 전 신청만 거절할 수 있어요.',409);
      await db.batch([stmt("UPDATE bookings SET status='declined',change_slot=NULL,change_note=NULL WHERE id=? AND status='requested'",b.id),note(b.userId,'이번 수업은 진행하기 어려워요.','내 수업에서 신청 결과를 확인하고 다른 일정을 골라주세요.')]);
     }else if(a==='booking.no_show'){
      if(b.status!=='confirmed'||s.endsAt>now)fail('확정된 수업 종료 후 기록할 수 있어요.',409);
      await db.batch([stmt("UPDATE bookings SET status='no_show',change_slot=NULL,change_note=NULL WHERE id=? AND status='confirmed'",b.id),note(b.userId,'수업이 미참석으로 기록됐어요.','내 수업에서 상태를 확인해 주세요.')]);
     }else if(a==='booking.confirm'){
      future(s);if(b.status!=='requested')fail('확정할 수 없는 신청입니다.');
      await db.batch([stmt("UPDATE bookings SET status='confirmed' WHERE id=? AND status='requested'",b.id),note(b.userId,'선생님과의 만남이 확정됐어요.',`${s.date} ${s.time} · 내 수업에서 참여 링크를 확인하세요.`)]);
     }else if(a==='booking.resolve'){
      admin();
      active(b);future(s);if(!b.changeSlot)fail('변경 요청이 없어요.');
      if(p.accept){const ns=camel(await schedule.bookable(b.changeSlot,b.teacherId));future(ns);await run('UPDATE bookings SET slot_id=?,duration=?,change_slot=NULL,change_note=NULL WHERE id=?',ns.id,ns.duration,b.id);}else await run('UPDATE bookings SET change_slot=NULL,change_note=NULL WHERE id=?',b.id);
      schedule.invalidate();
      await notify(b.userId,p.accept?'일정 변경이 승인됐어요.':'일정 변경 요청이 반려됐어요.','내 수업에서 일정을 확인해 주세요.');
     }else if(a==='booking.complete'){
      if(b.status!=='confirmed'||s.endsAt>now)fail('수업이 끝난 후 완료 처리해 주세요.');
      await db.batch([
       stmt("UPDATE bookings SET status='completed',change_slot=NULL,change_note=NULL WHERE id=? AND status='confirmed'",b.id),
       stmt("INSERT OR IGNORE INTO notifications(id,user_id,title,text,path,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM bookings WHERE id=? AND status='completed')",
        'lesson-review:'+b.id,b.userId,'수업은 어땠나요?','별점과 후기를 남겨 주세요.','my/'+b.id,now,b.id)
      ]);
     }else fail('알 수 없는 작업입니다.');
    }
   }else if(a==='meeting.update'){
    const b=await getBooking(p.id);if(!manager(b))fail('담당 수업만 관리할 수 있어요.',403);active(b);const meeting=clean(p.url,300);
    if(meeting&&!/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/.test(meeting))fail('Google Meet에서 복사한 https://meet.google.com/abc-defg-hij 형식의 링크를 입력해 주세요.');
    await db.batch([stmt('UPDATE bookings SET meeting=? WHERE id=?',meeting,b.id),note(b.userId,'온라인 수업 링크가 업데이트됐어요.','예약 확정 후 내 수업에서 참여할 수 있어요.')]);
   }else if(a.startsWith('availability.')){
    const tid=scopeTeacher(p);
    if(a==='availability.blocks.save'){
     if(!Array.isArray(p.times)||!p.times.length||p.times.length>336)fail('1~336개의 가능 시간을 선택해 주세요.');
     const pending=p.times.map(item=>{
      const date=checkedDate(item.date),time=clean(item.time,5);
      if(!validTime(time)||!['00','30'].includes(time.slice(3)))fail('시작 시간은 30분 단위로 선택해 주세요.');
      const start=new Date(date+'T'+time+':00+09:00');
      if(+start<=Date.now()||+start>Date.now()+366*86400000)fail('1년 이내의 미래 일정을 선택해 주세요.');
      return {date,time,start:start.toISOString(),end:new Date(+start+1800000).toISOString()};
     });
     if(new Set(pending.map(item=>item.start)).size!==pending.length)fail('같은 시간을 중복 선택할 수 없어요.');
     const current=await schedule.load(),existing=current.slots.filter(slot=>slot.teacher_id===tid&&(!slot.id.startsWith('availability:')||slot.booked));
     if(pending.some(item=>current.closed.some(day=>day.teacher_id===tid&&day.date===item.date)||current.blocks.some(block=>block.teacher_id===tid&&block.starts_at===item.start)||existing.some(slot=>slot.starts_at<item.end&&slot.ends_at>item.start)))fail('휴무일 또는 등록된 수업 시간과 겹쳐요. 시간표를 확인해 주세요.',409);
     await db.batch(pending.map(item=>stmt('INSERT INTO availability_blocks(id,teacher_id,date,time,starts_at,ends_at) VALUES (?,?,?,?,?,?)',id(),tid,item.date,item.time,item.start,item.end)));
    }else if(a==='availability.blocks.remove'){
     const block=await one('SELECT * FROM availability_blocks WHERE id=? AND teacher_id=?',clean(p.id,80),tid);
     if(!block)fail('등록된 가능 시간을 찾을 수 없어요.',404);
     if(await one("SELECT b.id FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE b.teacher_id=? AND b.status IN ('requested','confirmed') AND s.starts_at<? AND s.ends_at>?",tid,block.ends_at,block.starts_at))fail('예약된 시간은 삭제할 수 없어요.',409);
     await run('DELETE FROM availability_blocks WHERE id=? AND teacher_id=?',block.id,tid);
    }else if(a==='availability.weekly.add'){
     const day=p.weekday,time=clean(p.time,5);if(!Number.isInteger(day)||day<0||day>6||(!validTime(time)||!['00','30'].includes(time.slice(3))))fail('시작 시간은 정각·30분으로 선택해 주세요.');
     const mins=t=>+t.slice(0,2)*60+ +t.slice(3);
     if(mins(time)+cfg.duration>1440)fail('수업은 같은 날짜 안에 종료되어야 해요.');
     const existing=await all('SELECT time FROM weekly_slots WHERE teacher_id=? AND weekday=?',tid,day);
     if(existing.some(r=>Math.abs(mins(r.time)-mins(time))<cfg.duration))fail('기존 반복 시간과 겹쳐요.',409);
     await run('INSERT INTO weekly_slots(id,teacher_id,weekday,time) VALUES (?,?,?,?)',id(),tid,day,time);
    }else if(a==='availability.weekly.remove')await run('DELETE FROM weekly_slots WHERE id=? AND teacher_id=?',clean(p.id,80),tid);
    else if(a==='availability.close')await run('INSERT OR IGNORE INTO schedule_exceptions(id,teacher_id,date) VALUES (?,?,?)',id(),tid,checkedDate(p.date));
    else if(a==='availability.reopen')await run('DELETE FROM schedule_exceptions WHERE id=? AND teacher_id=?',clean(p.id,80),tid);
    else fail('지원하지 않는 일정 작업입니다.');
    schedule.invalidate();
   }else if(a==='slot.batch'){
    const tid=scopeTeacher(p),duration=p.duration;
    if(![25,50].includes(duration)||!Array.isArray(p.times)||!p.times.length||p.times.length>96)fail('1~96개의 시작 시간과 수업 길이를 선택해 주세요.');
    const pending=p.times.map(item=>{
     const date=checkedDate(item.date),time=clean(item.time,5);
     if(!validTime(time)||!['00','30'].includes(time.slice(3)))fail('시작 시간은 30분 단위로 선택해 주세요.');
     const start=new Date(date+'T'+time+':00+09:00'),end=new Date(+start+duration*60000);
     if(!Number.isFinite(+start)||+start<=Date.now()||+start>Date.now()+366*86400000||Number(time.slice(0,2))*60+Number(time.slice(3))+duration>1440)fail('같은 날짜 안에 끝나는 미래 일정을 선택해 주세요.');
     return {date,time,start:start.toISOString(),end:end.toISOString()};
    }).sort((a,b)=>a.start.localeCompare(b.start));
    if(pending.some((item,index)=>index&&item.start<pending[index-1].end))fail('선택한 수업 시간끼리 겹쳐요. 50분 수업은 시작 시간을 1시간 이상 띄워 주세요.',409);
    const existing=(await schedule.load()).slots.filter(slot=>slot.teacher_id===tid),closed=(await schedule.load()).closed;
    if(pending.some(item=>closed.some(day=>day.teacher_id===tid&&day.date===item.date)||existing.some(slot=>slot.starts_at<item.end&&slot.ends_at>item.start)))fail('휴무일 또는 등록된 수업 시간과 겹쳐요. 시간표를 확인해 주세요.',409);
    await db.batch(pending.map(item=>stmt('INSERT INTO slots(id,teacher_id,date,time,duration,starts_at,ends_at) VALUES (?,?,?,?,?,?,?)',id(),tid,item.date,item.time,duration,item.start,item.end)));
    schedule.invalidate();
   }else if(a==='slot.add'){
    const tid=scopeTeacher(p);
    const duration=p.duration??cfg.duration;
    if(![25,50].includes(duration))fail('수업 시간을 확인해 주세요.');
    const date=clean(p.date,10),time=clean(p.time,5);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!validTime(time)||!['00','30'].includes(time.slice(3)))fail('날짜와 시간을 확인해 주세요.');
    const start=new Date(`${date}T${time}:00+09:00`);if(!Number.isFinite(+start)||+start<=Date.now()||+start>Date.now()+366*86400000)fail('1년 이내의 미래 일정을 선택해 주세요.');
    checkedDate(date);
    if(Number(time.slice(0,2))*60+Number(time.slice(3))+duration>1440)fail('수업은 같은 날짜 안에 종료되어야 해요.');
    await run('INSERT INTO slots(id,teacher_id,date,time,duration,starts_at,ends_at) VALUES (?,?,?,?,?,?,?)',id(),tid,date,time,duration,start.toISOString(),new Date(+start+duration*60000).toISOString());
   }else if(a==='slot.delete'){
    const s=await getSlot(p.id);if(u.role!=='admin'&&(u.role!=='teacher'||u.teacherId!==s.teacherId))fail('본인의 일정만 삭제할 수 있어요.',403);
    if(await one('SELECT id FROM bookings WHERE slot_id=?',s.id))fail('신청 기록이 있는 일정은 보존됩니다.');await run('DELETE FROM slots WHERE id=?',s.id);
   }else if(a==='profile.learning'){
    if(u.role!=='student'||!u.profileCompleted)fail('회원 정보를 먼저 저장해 주세요.',403);
    if(!validPreferences(p,languages))fail('학습 언어, 수준, 관심사와 목표를 확인해 주세요.');
    await run(`INSERT INTO learning_preferences(user_id,language,level,interests,goal) VALUES (?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET language=excluded.language,level=excluded.level,interests=excluded.interests,goal=excluded.goal`,
     u.id,p.language,p.level,JSON.stringify(p.interests),p.goal);
    const preferences={language:p.language,level:p.level,interests:p.interests,goal:p.goal};
    const key='teacherRecommendations:'+u.id,previous=await one('SELECT value FROM settings WHERE key=?',key);
    const old=previous?JSON.parse(previous.value):null;
    if(!old||preferenceSignature(old.preferences)!==preferenceSignature(preferences)){
     const record={preferences,teacherIds:recommendTeachers(registered.map(t=>teacher(t.id)),preferences,cfg.enabled).map(t=>t.id),createdAt:iso(),read:false};
     await db.batch([stmt('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(record)),stmt("DELETE FROM notifications WHERE user_id=? AND path='messages/welcome-recommendations'",u.id),note(u.id,'웰컴홈 추천 안내','학습 설정에 맞는 선생님을 확인해 보세요.','messages/welcome-recommendations')]);
    }
   }else if(a==='recommendations.read'){
    if(u.role!=='student')fail('학습자 계정에서만 확인할 수 있어요.',403);
    await db.batch([stmt("UPDATE settings SET value=json_set(value,'$.read',json('true')) WHERE key=?",'teacherRecommendations:'+u.id),stmt("UPDATE notifications SET read=1 WHERE user_id=? AND path='messages/welcome-recommendations'",u.id)]);
   }else if(a==='profile.update'||a==='profile.complete'){
    const name=clean(p.name,40),rawPhone=clean(p.phone,30),phone=rawPhone.replace(/[\s()-]/g,'');if(!name)fail('이름을 입력해 주세요.');if(rawPhone&&!/^\+?[0-9]{7,15}$/.test(phone))fail('전화번호는 숫자 7~15자리로 입력해 주세요. 국가번호에는 +를 사용할 수 있어요.');
    await run('UPDATE profiles SET name=?,phone=?,country=?,native=?,city=?,profile_completed=? WHERE id=?',name,phone,clean(p.country??u.country,50),clean(p.native??u.native,50),clean(p.city??u.city,70),a==='profile.complete'?1:u.profileCompleted,u.id);
   }else if(a==='member.role'){
    admin();const target=await one('SELECT * FROM profiles WHERE id=?',clean(p.id));if(!target||isOwner(target)||target.id===u.id)fail('이 계정은 변경할 수 없어요.',403);
    if((target.role==='admin'||p.role==='admin')&&!canManageAdmins)fail('대표 운영자만 운영자 권한을 변경할 수 있어요.',403);
    if(!['student','teacher','admin'].includes(p.role)||p.role==='teacher'&&!teacher(p.teacherId))fail('역할과 연결할 강사 프로필을 확인해 주세요.');
    if(p.role==='teacher'&&await one("SELECT id FROM profiles WHERE role='teacher' AND teacher_id=? AND id<>?",p.teacherId,target.id))fail('이미 다른 계정이 담당하는 강사 프로필입니다.');
    const updated=await one('UPDATE profiles SET role=?,teacher_id=? WHERE id=? AND role=? RETURNING id',p.role,p.role==='teacher'?p.teacherId:null,target.id,target.role);
    if(!updated)fail('회원 권한이 변경됐어요. 새로고침 후 다시 시도해 주세요.',409);
   }else if(['teacher.register','teacher.resumeDraft','teacher.publish','teacher.hide'].includes(a)){
    admin();
    if(a==='teacher.resumeDraft'){
     const name=clean(p.name,40),country=clean(p.country,50);
     if(!name||!country)fail('이름과 출신 국가를 확인해 주세요.');
     const normalized=value=>String(value??'').normalize('NFKC').replace(/\s/g,'').toLowerCase();
     if(registered.some(record=>[record.name,teacher(record.id).displayName].some(value=>normalized(value)===normalized(name))&&normalized(teacher(record.id).country)===normalized(country)))fail('같은 이름과 출신 국가의 강사 프로필이 이미 있어요. 기존 프로필을 확인해 주세요.',409);
     const key='t-'+id(),t={id:key,name,country,lang:'',teachingLanguages:[],types:[],level:[],interests:[],emoji:'👤',color:'mint',intro:'',audience:'',culture:clean(p.culture,100),spoken:clean(p.spoken,100),experience:clean(p.experience,300),published:false};
     await setting('teacherRecord:'+key,t);
     registered.push(t);teacherDraftId=key;
    }else if(a==='teacher.register'){
     const name=clean(p.name,40),values=languageList(p.teachingLanguages??(p.language?[p.language]:[])),country=clean(p.country,50),level=Array.isArray(p.level)?[...new Set(p.level)].filter(x=>['입문','초급','중급','고급'].includes(x)):[],types=Array.isArray(p.types)?[...new Set(p.types)].filter(x=>lessonTypes.some(t=>t.id===x)):[];
     if(!name||!country||!values.length||!types.length||!level.length)fail('공개 이름, 출신 국가, 수업 언어, 수준과 수업 종류를 입력해 주세요.');
     const key='t-'+id();const t={id:key,name,lang:values[0],teachingLanguages:values,country,types,level,emoji:'👤',color:'mint',intro:clean(p.intro,800),culture:clean(p.culture,100),spoken:clean(p.spoken,100),experience:clean(p.experience,300),audience:clean(p.audience,100),interests:[],published:false};
     registered.push(t);await setting('teacherRecord:'+key,t);
    }else{
     const t=registered.find(t=>t.id===p.id);if(!t)fail('등록한 강사를 찾을 수 없어요.',404);
     if(a==='teacher.publish'){
      const details=teacher(t.id);
      if(p.approved!==true)fail('공개 동의를 확인해 주세요.');
      if(!teachingLanguages(details).length||!details.level.length||!details.types.length)fail('공개 전에 수업 언어, 수업 유형, 학습 수준을 저장해 주세요.');
      if(!teachingLanguages(details).some(l=>cfg.enabled.includes(l)))fail('운영·혜택 설정에서 수업 언어를 하나 이상 활성화해 주세요.');
      t.published=true;t.hidden=false;
     }else if(t.published){
      t.published=false;t.hidden=true;
     }
     await setting('teacherRecord:'+t.id,t);
    }
   }else if(a==='teacher.languages.request'){
    if(u.role!=='teacher'||!registered.some(t=>t.id===u.teacherId))fail('연결된 실제 강사 계정에서 수업 언어를 요청할 수 있어요.',403);
    const values=languageList(p.languages);
    if(!values.length)fail('제공할 수업 언어를 하나 이상 선택해 주세요.');
    requestedLanguages[u.teacherId]=JSON.stringify(values);
    await setting('teacherLanguages:'+u.teacherId,values);
   }else if(a==='teacher.update'){
    const tid=u.role==='admin'?clean(p.id):u.teacherId;
    if(!teacher(tid)||!['teacher','admin'].includes(u.role)||u.role==='teacher'&&p.id&&p.id!==tid)fail('본인의 강사 프로필만 수정할 수 있어요.',403);
    const current=teacher(tid),edit={...cfg.teacherEdits[tid]},mediaStatements=[];
    if(Object.hasOwn(p,'koreanLevel')){
     if(p.koreanLevel!==''&&!koreanLevels.includes(p.koreanLevel))fail('한국어 소통 수준을 확인해 주세요.');
     edit.koreanLevel=p.koreanLevel;
    }
    if(typeof p.intro==='string')edit.intro=clean(p.intro,800);
    if(u.role==='admin'||Object.hasOwn(p,'types')){
     if(!Array.isArray(p.types)||(!p.types.length&&(u.role!=='admin'||current.published!==false||current.hidden))||p.types.some(x=>!lessonTypes.some(t=>t.id===x)))fail('제공할 수업 유형을 하나 이상 선택해 주세요.');
     edit.types=[...new Set(p.types)];
    }
    if(Array.isArray(p.interests))edit.interests=p.interests.slice(0,8).map(x=>clean(x,30));
    for(const [field,max] of Object.entries({displayName:40,spoken:100,audience:100,experience:300}))if(typeof p[field]==='string')edit[field]=clean(p[field],max);
    if(u.role==='admin'){
     if(Object.hasOwn(p,'topikLevel')){
      if(typeof p.topikLevel!=='string'||!/^([1-6])?$/.test(p.topikLevel))fail('TOPIK 급수를 확인해 주세요.');
      edit.topikLevel=p.topikLevel;
     }
     for(const [field,max] of Object.entries({country:50,culture:100}))if(typeof p[field]==='string')edit[field]=clean(p[field],max);
     if(current.published!==undefined&&(Object.hasOwn(p,'teachingLanguages')||typeof p.language==='string')){
      const values=languageList(p.teachingLanguages??(p.language?[p.language]:[]));
      if(!values.length&&(current.published||current.hidden))fail('수업 언어를 하나 이상 선택해 주세요.');
      const levels=Array.isArray(p.level)?p.level.filter(l=>['입문','초급','중급','고급'].includes(l)):[];
      if(current.published&&!levels.length)fail('수업 가능 수준을 골라 주세요.');
      edit.teachingLanguages=values;edit.lang=values[0]||'';edit.level=levels;
     }
     for(const field of ['videoUrl','introVideo','demoVideo','photo'])if(typeof p[field]==='string'){
      const value=clean(p[field],500);if(value!==current[field]&&value&&!/^https:\/\//.test(value))fail('HTTPS 주소를 입력해 주세요.');
      if(value&&value!==(current[field]||(field==='demoVideo'?current.videoUrl:'')||'')&&p.mediaApproved!==true)fail('사진·영상 공개 동의를 확인해 주세요.');
      edit[field]=value;
     }
    }
    if(p.photoUpload!==undefined&&p.removePhoto===true)fail('사진 등록과 삭제 중 하나만 선택해 주세요.');
    if(p.photoUpload!==undefined){
     if(p.mediaApproved!==true)fail('사진 공개 동의를 확인해 주세요.');
     jpegBytes(p.photoUpload);
     edit.photo='/api/teacher-photo?id='+encodeURIComponent(tid)+'&v='+id();
     mediaStatements.push(stmt('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','teacherPhoto:'+tid,p.photoUpload));
    }else if(u.role==='teacher'&&p.removePhoto===true){
     edit.photo='';mediaStatements.push(stmt('DELETE FROM settings WHERE key=?','teacherPhoto:'+tid));
    }else if(u.role==='admin'&&typeof edit.photo==='string'&&edit.photo!==current.photo&&current.photo?.startsWith('/api/teacher-photo?')){
     mediaStatements.push(stmt('DELETE FROM settings WHERE key=?','teacherPhoto:'+tid));
    }
    if(p.backgroundUpload!==undefined&&p.removeBackground===true)fail('배경사진 등록과 삭제 중 하나만 선택해 주세요.');
    if(p.backgroundUpload!==undefined){
     if(p.mediaApproved!==true)fail('배경사진 공개 동의를 확인해 주세요.');
     jpegBytes(p.backgroundUpload,240000);
     edit.background='/api/teacher-background?id='+encodeURIComponent(tid)+'&v='+id();
     mediaStatements.push(stmt('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','teacherBackground:'+tid,p.backgroundUpload));
    }else if(p.removeBackground===true){
     edit.background='';mediaStatements.push(stmt('DELETE FROM settings WHERE key=?','teacherBackground:'+tid));
    }
    const pending=requestedLanguages[tid];
    if(u.role==='admin'&&pending&&p.languageReview===pending){
     const [,removed]=await db.batch([stmt('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','teacherEdit:'+tid,JSON.stringify(edit)),stmt('DELETE FROM settings WHERE key=? AND value=?','teacherLanguages:'+tid,pending),...mediaStatements]);
     if(removed.meta?.changes??removed.changes)delete requestedLanguages[tid];
    }else if(mediaStatements.length)await db.batch([stmt('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','teacherEdit:'+tid,JSON.stringify(edit)),...mediaStatements]);
    else await setting('teacherEdit:'+tid,edit);
    cfg.teacherEdits[tid]=edit;
   }else if(a==='book.save'){
    admin();
    const index=p.id?registeredBooks.findIndex(b=>b.id===p.id):-1;
    if(p.id&&index<0)fail('책을 찾을 수 없어요.',404);
    const title=clean(p.title,100),lang=clean(p.lang,10),summary=clean(p.summary,500);
    if(!title||lang&&!languages.some(l=>l.id===lang))fail('책 제목과 언어를 확인해 주세요.');
    const current=registeredBooks[index];
    if(!current&&!p.coverUpload)fail('표지 파일을 선택해 주세요.');
    const bookId=current?.id||'b-'+id(),key='bookRecord:'+bookId;
    const book={id:bookId,title,lang,summary,published:false,cover:current?.cover};
    const updates=[];
    let previewImages,preview;
    if(p.preview!==undefined){
     if(p.previewApproved!==true)fail('선택한 페이지의 웹 공개 승인을 확인해 주세요.');
     if(!env.BUCKET)fail('미리보기 파일 저장소를 준비하고 있어요.',503);
     const {start,pages}=p.preview||{};
     if(!Number.isSafeInteger(start)||start<1||start>10000||!Array.isArray(pages)||pages.length<1||pages.length>maxPreviewPages)fail('공개할 페이지 범위를 확인해 주세요.');
     previewImages=pages.map(page=>jpegBytes(page,maxPreviewImage));
     preview={start,count:pages.length,version:id()};
     book.preview=preview;
    }
    if(p.coverUpload!==undefined){
     if(p.coverApproved!==true)fail('표지의 웹 공개 승인을 확인해 주세요.');
     jpegBytes(p.coverUpload);
     book.cover='/api/book-cover?id='+encodeURIComponent(bookId)+'&v='+id();
     updates.push(stmt('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','bookCover:'+bookId,p.coverUpload));
    }
    if(current){
     const metadata=['$.title',title,'$.lang',lang,'$.summary',summary];
     if(p.coverUpload!==undefined)metadata.push('$.cover',book.cover);
     if(preview){
      updates.unshift(stmt(`UPDATE settings SET value=json_set(value,${metadata.map(()=>'?').join(',')},'$.preview',json(?)) WHERE key=? AND json_extract(value,'$.preview.version') IS ?`,...metadata,JSON.stringify(preview),key,current.preview?.version||null));
      if(updates.length>1)updates[1]=stmt(`INSERT INTO settings(key,value) SELECT ?,? WHERE EXISTS (SELECT 1 FROM settings WHERE key=? AND json_extract(value,'$.preview.version')=?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`,'bookCover:'+bookId,p.coverUpload,key,preview.version);
     }else updates.unshift(stmt(`UPDATE settings SET value=json_set(value,${metadata.map(()=>'?').join(',')}) WHERE key=?`,...metadata,key));
    }else updates.unshift(stmt('INSERT INTO settings(key,value) VALUES (?,?)',key,JSON.stringify(book)));
    if(preview){
     try{
      for(let offset=0;offset<previewImages.length;offset+=3){
       const uploads=await Promise.allSettled(previewImages.slice(offset,offset+3).map((image,index)=>env.BUCKET.put(previewKey(bookId,preview.version,offset+index),image)));
       const failed=uploads.find(result=>result.status==='rejected');
       if(failed)throw failed.reason;
      }
     }
     catch(error){await discardPreview(env.BUCKET,bookId,preview);throw error;}
    }
    const [savedUpdate]=await db.batch(updates);
    if(preview&&savedUpdate.meta?.changes===0){await discardPreview(env.BUCKET,bookId,preview);fail('다른 곳에서 미리보기가 변경됐어요. 새로고침 후 다시 시도해 주세요.',409);}
    if(preview&&current?.preview)await discardPreview(env.BUCKET,bookId,current.preview);
    const saved=JSON.parse((await one('SELECT value FROM settings WHERE key=?',key)).value);
    if(current)registeredBooks[index]=saved;
    else registeredBooks.push(saved);
   }else if(a==='book.publication'){
    admin();
    const index=registeredBooks.findIndex(b=>b.id===p.id);
    if(index<0)fail('책을 찾을 수 없어요.',404);
    if(typeof p.published!=='boolean')fail('공개 상태를 선택해 주세요.');
    const row=await one(`UPDATE settings SET value=json_set(value,'$.published',json(?)) WHERE key=? RETURNING value`,JSON.stringify(p.published),'bookRecord:'+p.id);
    registeredBooks[index]=JSON.parse(row.value);
   }else if(a==='language.lookup'){
    admin();
    const name=clean(p.name,60);
    if(!/\p{L}/u.test(name))fail('언어 이름을 입력해 주세요.');
    try{return json({languageDraft:await lookupLanguage(name,languages)});}
    catch(error){fail(error.name==='TimeoutError'?'자료 검색이 늦어지고 있어요. 이름만으로 등록하거나 다시 찾아 주세요.':error.message,502);}
   }else if(a==='language.save'){
    admin();
    const index=p.id?languages.findIndex(l=>l.id===p.id):-1;
    if(p.id&&index<0)fail('등록한 언어를 찾을 수 없어요.',404);
    const current=languages[index],name=current?.name||clean(p.name,60);
    if(!/\p{L}/u.test(name))fail('언어 이름을 입력해 주세요.');
    const nameKey=languageNameKey(name);
    if(!current&&languages.some(l=>languageNameKey(l.name)===nameKey))fail('이미 등록된 언어예요. 기존 언어의 소개를 수정해 주세요.',409);
    const urls=clean(p.sources,2000).split(/\r?\n/u).map(value=>value.trim()).filter(Boolean),sources=[...new Set(urls.map(sourceUrl))];
    if(sources.length>5||sources.includes(''))fail('출처는 HTTPS 주소를 한 줄에 하나씩, 최대 5개 입력해 주세요.');
    const guide=Object.fromEntries(languageGuideFields.map(([key,,max])=>[key,clean(p[key],max)]));
    if(guide.speakers&&!sources.length)fail('화자 수를 입력했다면 출처 주소도 함께 적어 주세요.');
    const countryCode=clean(p.countryCode,10).toUpperCase();
    if(countryCode&&(!/^[A-Z]{2}$/.test(countryCode)||!new Intl.DisplayNames(['ko'],{type:'region',fallback:'none'}).of(countryCode)))fail('국기 표시용 국가 코드를 확인해 주세요.');
    const record={...(current||{id:'l-'+id().slice(0,8),name,flag:'🌐'}),nameKey,guide:{...guide,sources}};
    for(const [field,max] of Object.entries({english:70,country:80,hello:80}))if(Object.hasOwn(p,field))record[field]=clean(p[field],max);
    if(Object.hasOwn(p,'countryCode'))record.countryCode=countryCode;
    const key='languageRecord:'+record.id;
    if(current){await setting(key,record);languages[index]=record;}
    else{
     const inserted=await run(`INSERT OR IGNORE INTO settings(key,value) SELECT ?,?
      WHERE NOT EXISTS (SELECT 1 FROM settings WHERE key LIKE 'languageRecord:%' AND json_extract(value,'$.nameKey')=?)`,key,JSON.stringify(record),nameKey);
     if((inserted.meta?.changes??inserted.changes)===0)fail('이미 등록된 언어예요. 목록을 새로고침해 주세요.',409);
     languages.push(record);
    }
   }else if(a==='settings.update'){
    admin();if(![25,50].includes(p.duration)||!Array.isArray(p.enabled)||p.enabled.some(x=>!languages.some(l=>l.id===x)))fail('운영 설정을 확인해 주세요.');
    await db.batch([stmt('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','duration',JSON.stringify(p.duration)),stmt('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','enabled',JSON.stringify(p.enabled))]);cfg.duration=p.duration;cfg.enabled=p.enabled;
   }else if(a==='notifications.read'){
    if(p.id)await run('UPDATE notifications SET read=1 WHERE id=? AND user_id=?',p.id,u.id);else await run('UPDATE notifications SET read=1 WHERE user_id=?',u.id);
   }else if(a==='material.save'){
    if(!['teacher','admin'].includes(u.role))fail('강사 권한이 필요해요.',403);const bid=clean(p.booking),text=clean(p.text,16000);if(!text)fail('자료를 작성해 주세요.');
    if(bid&&!manager(await getBooking(bid)))fail('담당 수업만 관리할 수 있어요.',403);
    const mid=`${u.id}:${bid||'draft'}:${p.published?'published':'draft'}`;
    await run('INSERT INTO materials(id,booking_id,author_id,text,published,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET text=excluded.text,published=excluded.published,updated_at=excluded.updated_at',mid,bid||null,u.id,text,p.published?1:0,iso());
    if(p.published&&bid)await notify((await getBooking(bid)).userId,'수업자료가 준비됐어요.','내 수업에서 검토된 자료를 확인해 주세요.');
   }else if(a==='referral.claim'){
    const code=clean(p.code,30).toUpperCase(),ref=await one('SELECT id FROM profiles WHERE code=?',code);if(!ref||ref.id===u.id)fail('다른 회원의 유효한 코드를 입력해 주세요.');
    await run('INSERT INTO referrals(id,user_id,referrer_id,code,status) VALUES (?,?,?,?,?)',id(),u.id,ref.id,code,'policy_pending');
   }else fail('현재 지원하지 않는 작업입니다.');
   if(url.searchParams.has('compact')&&['message.send','message.booking'].includes(a))return json({compactUpdate:'message',conversationId,chat:await chat.read(conversationId),conversations:await chat.list()});
   if(url.searchParams.has('compact')&&a==='booking.request'){
    const r=await one('SELECT b.*,s.date,s.time FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE b.id=? AND b.user_id=?',bookingId,u.id);
    return json({compactUpdate:'booking',bookingId,booking:{id:r.id,user:r.user_id,teacher:r.teacher_id,lang:r.language,type:r.type,slot:r.slot_id,date:r.date,time:r.time,duration:r.duration,topic:r.topic,book:r.book_id,note:r.note,status:r.status,meeting:'',createdAt:r.created_at,change:null}});
   }
   if(url.searchParams.has('catalog')&&['book.save','book.publication'].includes(a))return json({catalogUpdate:true,catalogBooks:registeredBooks});
   u=camel(await one('SELECT * FROM profiles WHERE id=?',u.id));
  }else if(url.pathname!=='/api/state')return json({error:'찾을 수 없는 요청입니다.'},404);
  const bookingSelect='SELECT b.*,s.date AS slot_date,s.time AS slot_time,s.ends_at AS slot_ends_at,cs.date AS change_date,cs.time AS change_time FROM bookings b JOIN slots s ON s.id=b.slot_id LEFT JOIN slots cs ON cs.id=b.change_slot';
  const [availability,rows]=await Promise.all([schedule.load(),!u?[]:u.role==='admin'?all(bookingSelect):u.role==='teacher'?all(bookingSelect+' WHERE b.teacher_id=? OR b.user_id=?',u.teacherId,u.id):all(bookingSelect+' WHERE b.user_id=?',u.id)]);
  const reschedulable=new Set(rows.filter(r=>r.user_id===u?.id&&['requested','confirmed'].includes(r.status)).map(r=>r.teacher_id));
  const isPublicTeacher=tid=>{const t=teacher(tid);return cfg.enabled.some(language=>canTeach(t,language));};
  const slots=availability.slots.filter(r=>r.starts_at>now&&(teacher(r.teacher_id)&&manager({teacherId:r.teacher_id})||reschedulable.has(r.teacher_id)||isPublicTeacher(r.teacher_id))).map(r=>({id:r.id,teacher:r.teacher_id,date:r.date,time:r.time,duration:r.duration,booked:!!r.booked,virtual:r.virtual||r.id.startsWith('weekly:')}));
  const occupied=await all("SELECT b.teacher_id,b.user_id,s.starts_at,s.ends_at FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE b.status IN ('requested','confirmed') AND s.ends_at>?",now);
  for(const s of slots){const start=new Date(`${s.date}T${s.time}:00+09:00`),end=new Date(+start+s.duration*60000);s.booked||=occupied.some(r=>r.teacher_id===s.teacher&&r.starts_at<end.toISOString()&&r.ends_at>start.toISOString());s.ownConflict=!!u&&occupied.some(r=>r.user_id===u.id&&r.starts_at<end.toISOString()&&r.ends_at>start.toISOString());}
  const learnerRows=u&&['teacher','admin'].includes(u.role)?await all(`SELECT DISTINCT p.id,p.name,l.language,l.level,l.interests,l.goal FROM profiles p JOIN bookings b ON b.user_id=p.id JOIN slots s ON s.id=b.slot_id LEFT JOIN learning_preferences l ON l.user_id=p.id WHERE b.status IN ('requested','confirmed') AND s.ends_at>? AND (?='admin' OR b.teacher_id=?)`,now,u.role,u.teacherId||''):[];
  const learnerInfo=new Map(learnerRows.map(row=>[row.id,{name:row.name,preferences:row.language?{language:row.language,level:row.level,interests:JSON.parse(row.interests||'[]'),goal:row.goal}:null}]));
  const bookingList=[];
  for(const r of rows){const s={date:r.slot_date,time:r.slot_time,ends_at:r.slot_ends_at},cs=r.change_date?{date:r.change_date,time:r.change_time}:null;bookingList.push({...(['requested','confirmed'].includes(r.status)&&s.ends_at>now&&manager(camel(r))&&learnerInfo.has(r.user_id)?{learner:learnerInfo.get(r.user_id)}:{}),id:r.id,user:r.user_id,teacher:r.teacher_id,lang:r.language,type:r.type,slot:r.slot_id,date:s.date,time:s.time,duration:r.duration,topic:r.topic,book:r.book_id,note:r.note,status:r.status,meeting:r.status==='confirmed'||r.status==='completed'||manager(camel(r))?r.meeting:'',createdAt:r.created_at,change:cs?{slot:r.change_slot,...cs,note:r.change_note}:null});}
  if(u){
   const ownReviews=await all('SELECT r.* FROM lesson_reviews r JOIN bookings b ON b.id=r.booking_id WHERE b.user_id=?',u.id);
   const byBooking=new Map(ownReviews.map(r=>[r.booking_id,{rating:r.rating,comment:r.comment,recommended:r.recommended===null?null:Boolean(r.recommended)}]));
   for(const booking of bookingList)if(byBooking.has(booking.id))booking.lessonReview=byBooking.get(booking.id);
  }
  const reviewsByTeacher=Object.create(null);
  for(const row of await all(`SELECT b.teacher_id,AVG(r.rating) AS average,COUNT(*) AS count,
    COALESCE(SUM(r.recommended),0) AS recommendations,COUNT(r.recommended) AS answered
    FROM lesson_reviews r JOIN bookings b ON b.id=r.booking_id GROUP BY b.teacher_id`)){
   if(isPublicTeacher(row.teacher_id))reviewsByTeacher[row.teacher_id]={average:row.average,count:row.count,recommendations:row.recommendations,answered:row.answered,comments:[]};
  }
  for(const row of await all(`SELECT teacher_id,rating,comment FROM (
    SELECT b.teacher_id,r.rating,r.comment,ROW_NUMBER() OVER (PARTITION BY b.teacher_id ORDER BY r.created_at DESC,r.booking_id DESC) AS position
    FROM lesson_reviews r JOIN bookings b ON b.id=r.booking_id WHERE r.comment<>''
   ) WHERE position<=3 ORDER BY teacher_id,position`)){
   reviewsByTeacher[row.teacher_id]?.comments.push({rating:row.rating,comment:row.comment});
  }
  const accounts=!u?[]:u.role==='admin'?(await all("SELECT * FROM profiles WHERE role<>'withdrawn'")).map(row=>({...camel(row),siteOwner:isOwner(row)})):[u];
  if(u?.role==='student'){
   const row=await one('SELECT language,level,interests,goal FROM learning_preferences WHERE user_id=?',u.id);
   if(row)u={...u,learningPreferences:{...row,interests:JSON.parse(row.interests)}};
  }
  if(u?.role==='teacher'){const names=await all('SELECT DISTINCT p.id,p.name FROM profiles p JOIN bookings b ON b.user_id=p.id WHERE b.teacher_id=? AND p.id<>?',u.teacherId,u.id);accounts.push(...names);}
  const mats=!u?[]:u.role==='admin'?await all('SELECT * FROM materials'):await all('SELECT m.* FROM materials m LEFT JOIN bookings b ON b.id=m.booking_id WHERE m.author_id=? OR (m.published=1 AND (b.user_id=? OR (?=\'teacher\' AND b.teacher_id=?)))',u.id,u.id,u.role,u.teacherId);
  const materialDrafts={};for(const m of mats)if(!m.published&&m.author_id===u?.id)materialDrafts[u.id]=m.text;
  const canSeeSchedule=r=>teacher(r.teacher_id)&&manager({teacherId:r.teacher_id});
  const matching=!u?[]:(await all("SELECT r.*,p.name AS learner_name,(SELECT body FROM coordination_messages m WHERE m.request_id=r.id ORDER BY m.created_at DESC,m.id DESC LIMIT 1) AS last_message,(SELECT created_at FROM coordination_messages m WHERE m.request_id=r.id ORDER BY m.created_at DESC,m.id DESC LIMIT 1) AS last_message_at FROM matching_requests r JOIN profiles p ON p.id=r.learner_id WHERE r.learner_id=? OR ?='admin' OR r.teacher_id=? OR (r.proposed_teacher=? AND r.status='accepted') ORDER BY r.created_at DESC LIMIT 100",u.id,u.role,u.teacherId??'',u.teacherId??'')).map(r=>({...camel(r),times:JSON.parse(r.times)}));
  const contactTeachers=(await all("SELECT teacher_id FROM profiles WHERE role='teacher' AND teacher_id IS NOT NULL")).map(r=>r.teacher_id).filter(id=>teacher(id)?.published===true);
  const teacherDirectory=registered.filter(t=>t.published||u?.role==='admin'||u?.teacherId===t.id);
  const teacherLanguageRequests=Object.fromEntries(Object.entries(requestedLanguages).filter(([tid])=>manager({teacherId:tid})).map(([tid,value])=>[tid,JSON.parse(value)]));
  const applicationRows=u?.role==='admin'?await all("SELECT value FROM settings WHERE key LIKE 'teacherApplication:%'"):u?[await one('SELECT value FROM settings WHERE key=?',applicationKey(u.id))].filter(Boolean):[];
  const applications=applicationRows.flatMap(row=>{try{const {reviewToken,...application}=JSON.parse(row.value);return [application];}catch{return [];}});
  const ownApplication=applications.find(application=>application.userId===u?.id)||null;
  let teacherRecommendations=null;
  if(u?.role==='student'){
   const row=await one('SELECT value FROM settings WHERE key=?','teacherRecommendations:'+u.id);
   if(row){const record=JSON.parse(row.value),eligible=record.teacherIds.filter(id=>recommendTeachers([teacher(id)].filter(Boolean),record.preferences,cfg.enabled).length);teacherRecommendations={...record,teacherIds:eligible};}
  }
  const conversations=await chat.list();
  const relatedTeacherIds=new Set([...bookingList.map(b=>b.teacher),...matching.flatMap(r=>[r.teacherId,r.proposedTeacher]),...conversations.map(c=>c.teacherId)]);
  const teacherReferences=registered.filter(t=>relatedTeacherIds.has(t.id)&&!teacherDirectory.includes(t)).map(t=>({id:t.id,name:teacher(t.id).displayName||t.name,published:false}));
  for(const teacherId of new Set([...relatedTeacherIds,...accounts.map(a=>a.teacherId)])){
   if(!teacher(teacherId)&&Object.hasOwn(archivedTeacherNames,teacherId))teacherReferences.push({id:teacherId,name:cfg.teacherEdits[teacherId]?.displayName||archivedTeacherNames[teacherId],published:false,archived:true});
  }
  const teacherEdits=Object.fromEntries(Object.entries(cfg.teacherEdits).filter(([key])=>teacherDirectory.some(t=>t.id===key)));
  return json({...cfg,accountWithdrawn,languageCatalog:languages.map(({nameKey,...language})=>language),reviewsByTeacher,catalogBooks:registeredBooks.filter(b=>b.published||u?.role==='admin'),teacherEdits,teacherDirectory,teacherReferences,teacherLanguageRequests,teacherApplication:ownApplication,teacherApplications:u?.role==='admin'?applications:[],profile:u,accounts,slots:u?slots:[],publicSlots:slots.filter(s=>!s.booked&&[25,50].includes(s.duration)&&isPublicTeacher(s.teacher)).map(({id,teacher,date,time,duration})=>({id,teacher,date,time,duration})),availabilityBlocks:availability.blocks.filter(canSeeSchedule).map(camel),weekly:availability.weekly.filter(canSeeSchedule).map(camel),closed:availability.closed.filter(canSeeSchedule).map(camel),matching,contactTeachers,teacherRecommendations,conversations,conversationId,bookingId,matchingId,teacherDraftId,canManageAdmins,bookings:bookingList,materials:mats.map(m=>({id:m.id,booking:m.booking_id,teacher:m.author_id,text:m.text,published:!!m.published})),materialDrafts,notifications:u?await readNotices():[],referrals:u?(await all('SELECT * FROM referrals WHERE user_id=?',u.id)).map(r=>({id:r.id,user:r.user_id,referrer:r.referrer_id,code:r.code,status:r.status})):[],benefits:[]});
 }catch(e){const conflict=/UNIQUE constraint|overlapping_slot|overlapping_booking|FOREIGN KEY constraint/.test(e.message||'');if(!e.status&&!conflict)console.error('AsianHub API error',e.message);return json({error:conflict?'강사 또는 학습자의 일정과 겹치거나 이미 처리된 요청이에요. 다른 시간을 확인해 주세요.':e.status?e.message:'요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.'},e.status|| (conflict?409:500));}
}
