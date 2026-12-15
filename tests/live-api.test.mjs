import {runLessonEmails,handleLessonEmailTask} from '../server/lesson-email.mjs';
import {normalizePrototypeTimetable} from '../server/timetable-normalization.mjs';
import {halfHourTimes,timeCell,selectedTimeCell} from '../public/weekly-timetable.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {handleApi} from '../server/api.mjs';
import {resumeFields} from '../public/teacher-resume.js';
import {openPreviewPdf,previewFields,suggestBookTitle,prepareBookPreview} from '../public/book-preview.js';
import {rankTeachers} from '../public/lesson-reviews.js';
import {languageFlag,languageGuide} from '../public/language-catalog.js';
import {languages} from '../public/data.js';

test('language cards distinguish regional flag images from global languages',()=>{
 const find=id=>languages.find(language=>language.id===id),text=value=>String(value??'');
 assert.match(languageFlag(find('ko'),text),/>KR<.*\/language-flags\/kr\.png/);
 assert.match(languageFlag(find('si'),text),/>LK<.*\/language-flags\/lk\.png/);
 for(const id of ['en','ar','es'])assert.doesNotMatch(languageFlag(find(id),text),/<img/);
 assert.match(languageGuide(find('si'),text),/신할리어 알아보기[\s\S]*1,600만[\s\S]*wals\.info/);
});

test('PDF preview generation reuses rendered pages with at most two active renderings',async()=>{
 const savedDocument=globalThis.document;
 let active=0,maximum=0,rendered=0;
 globalThis.document={createElement:()=>({width:0,height:0,toDataURL:()=>`data:image/jpeg;base64,${testJpeg}`})};
 const pdf={numPages:4,getPage:async()=>({getViewport:({scale})=>({width:200*scale,height:300*scale}),cleanup(){},render(){
  rendered++;active++;maximum=Math.max(maximum,active);
  return {promise:new Promise(resolve=>setTimeout(()=>{active--;resolve();},5))};
 }})};
 try{
  const progress=[];
  const first=await prepareBookPreview(pdf,{start:1,end:3,coverPage:1},done=>progress.push(done));
  const second=await prepareBookPreview(pdf,{start:1,end:3,coverPage:1});
  assert.deepEqual(first,second);assert.equal(rendered,4);assert.equal(maximum,2);assert.deepEqual(progress,[2,3]);
 }finally{globalThis.document=savedDocument;}
});

test('teacher recommendations prioritize level and goal before learner reviews',()=>{
 const teacher=(id,level,types)=>({id,level:[level],types:[types]});
 const choices=[teacher('wrong-level','중급','purpose'),teacher('right-level','입문','free'),teacher('goal','입문','purpose'),teacher('rated','입문','purpose')];
 const rating={average:5,count:4,recommendations:4,answered:4};
 assert.deepEqual(rankTeachers(choices,{level:'beginner',goal:'travel'},{rated:rating,'wrong-level':rating}).map(t=>t.id),['rated','goal','right-level','wrong-level']);
});

test('PDF title uses the cover text and can fall back to a descriptive filename',()=>{
 const line=(str,size,y)=>({str,height:size,transform:[size,0,0,size,20,y],hasEOL:true});
 assert.equal(suggestBookTitle([line('달빛을 담은 집',28,140),line('글: 웰컴홈',12,60)],'scan.pdf'),'달빛을 담은 집');
 assert.equal(suggestBookTitle([line('다문화 동화 시리즈',34,160),line('달빛을 담은 집',20,80)],'[아시안허브] 달빛을 담은 집 - 최종본.pdf'),'달빛을 담은 집');
 assert.equal(suggestBookTitle([],'[아시안허브] 달빛을_담은_집 (2).pdf'),'달빛을 담은 집');
 assert.equal(suggestBookTitle([line('표지',28,140),line('아시안허브',18,60)],'20261117.pdf'),'');
});

test('book page settings are visible before loading and PDF errors identify the cause',async()=>{
 const markup=previewFields();
 assert.match(markup,/<fieldset[^>]*data-pdf-range disabled>/);
 assert.match(markup,/name="preview-cover"[\s\S]*name="preview-start"[\s\S]*name="preview-end"/);
 assert.doesNotMatch(markup,/<[^>]*data-pdf-range[^>]*hidden/);
 await assert.rejects(openPreviewPdf({name:'poster.png',size:100}),/\.pdf/);
 await assert.rejects(openPreviewPdf({name:'book.pdf',size:0}),/내용이 없는 PDF/);
 await assert.rejects(openPreviewPdf({name:'book.pdf',size:201*1024*1024}),/201MB.*200MB/);
});

test('learning preferences are validated and stay with the signed-in learner',async()=>{
 const {call}=setup();
 const picks={language:'th',level:'beginner',interests:['food','culture'],goal:'travel'};
 assert.equal((await call('learner','profile.learning',picks)).status,403);
 await call('learner','profile.complete',{name:'학습자'});
 assert.equal((await call('learner','profile.learning',{...picks,goal:'unknown'})).status,400);
 assert.equal((await call('learner','profile.learning',{...picks,interests:['food','food']})).status,400);
 assert.equal((await call('learner','profile.learning',{...picks,userId:'other'})).status,200);
 assert.deepEqual((await call('learner')).data.profile.learningPreferences,picks);
 assert.equal((await call('other')).data.profile.learningPreferences,undefined);
 assert.equal((await call('owner')).data.accounts.find(a=>a.id==='learner').learningPreferences,undefined);
 const edited={...picks,interests:[],goal:'exam'};
 assert.equal((await call('learner','profile.learning',edited)).status,200);
 assert.deepEqual((await call('learner')).data.profile.learningPreferences,edited);
});
import {countryForOrigin,renderHomeMap} from '../public/home-map.js';

test('a recognized origin renders its territory and one linked house',()=>{
 const country=countryForOrigin('Portugal (포르투갈)');
 assert.equal(country.code,'PRT');
 assert.equal(countryForOrigin('portuguese'),undefined);
 const map=renderHomeMap('',candidate=>candidate===country);
 assert.match(map,/<path id="origin-shape-prt" fill="[^"]+" d="M/);
 assert.match(map,/data-id="europe" aria-pressed="true"/);
 assert.equal((map.match(/class="origin-pin origin-ready"/g)||[]).length,1);
 assert.match(map,/href="#\/teachers\/origin\/prt" aria-label="포르투갈 출신 선생님 보기"/);
});

test('resume reads languages under the proficiency heading and finds origin in flexible filenames',()=>{
 const resume=resumeFields('성명: 예시 강사\n국적: 대한민국\n2. 어 학 능 력 및 자격면허\n외국어\n한 국 어 TOPIK 5급\nEnglish 상\n따 갈 로 그 어\n자격명 취득일\n중국어 관련 자격증\n3. 경력\n일본어 교재 편집','예시 강사 - 필리핀 CV (2).pdf');
 assert.equal(resume.country,'필리핀');
 assert.deepEqual(new Set(resume.spoken.split(' · ')),new Set(['한국어','영어','필리핀어']));
 assert.equal(resumeFields('출신 국가: 태국','resume_Vietnam_example.pdf').country,'태국');
 assert.equal(resumeFields('성명: 예시 강사','예시_이력서_Viet Nam.pdf').country,'베트남');
 assert.equal(resumeFields('성명: 예시 강사','이력서_예시.pdf').spoken,'');
});

test('resume extraction accepts table labels, renamed files and partial results',()=>{
 const table=resumeFields('이 름 한 글 / 김 예 시 영 문 / Example Kim\n국 적\n(영문) Vietnam\n연락처: 010-0000-0000','첨부.pdf');
 assert.equal(table.name,'김 예 시');
 assert.equal(table.country,'베트남');
 const partial=resumeFields('성명: 김예시\n경력: 다문화 교육\n주소: 일본','첨부.pdf');
 assert.equal(partial.name,'김예시');
 assert.equal(partial.country,'');
 assert.match(partial.culture,/다문화 교육/);
 const named=resumeFields('','[아시안허브]강사이력서_태국_김예시 (2).pdf');
 assert.equal(named.name,'김예시');
 assert.equal(named.country,'태국');
});

test('resume drafts stay private and only the principal operator can delegate admin access',async()=>{
 const {call}=setup();
 await call('staff');await call('learner');
 const source=resumeFields('성명: 예시 이름\n국적: 베트남\n구사 언어: 베트남어\n경력: 다문화 교육과 통역\n연락처: 010-0000-0000','이력서.pdf');
 assert.equal(source.name,'예시 이름');assert.equal(source.country,'베트남');assert.equal(source.spoken,'베트남어');
 assert.match(source.culture,/다문화 교육/);
 assert.equal((await call('staff','teacher.resumeDraft',source)).status,403);
 assert.equal((await call('owner','member.role',{id:'staff',role:'admin'})).status,200);
 const staff=await call('staff');assert.equal(staff.data.profile.role,'admin');assert.equal(staff.data.canManageAdmins,false);
 assert.equal((await call('staff','member.role',{id:'learner',role:'admin'})).status,403);
 assert.equal((await call('staff','member.role',{id:'owner',role:'student'})).status,403);
 const created=await call('staff','teacher.resumeDraft',{...source,phone:'010-0000-0000',types:['free'],teachingLanguages:['vi'],published:true});
 assert.equal(created.status,200);
 const draft=created.data.teacherDirectory.find(t=>t.id===created.data.teacherDraftId);
 assert.equal(draft.published,false);assert.deepEqual(draft.teachingLanguages,[]);assert.equal(draft.phone,undefined);
 assert.ok(!(await call()).data.teacherDirectory.some(t=>t.id===draft.id));
 assert.equal((await call('staff','teacher.publish',{id:draft.id,approved:true})).status,400);
 assert.equal((await call('staff','teacher.resumeDraft',source)).status,409);
 assert.equal((await call('owner','member.role',{id:'staff',role:'student'})).status,200);
 assert.equal((await call('staff','teacher.resumeDraft',source)).status,403);
});

const testJpeg='/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AL+AD//Z';
const tomorrow=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+86400000));
function insertSlot(sql,teacher,time,date=tomorrow){
 const start=new Date(`${date}T${time}:00+09:00`),id=`${teacher}-${date}-${time}`;
 sql.prepare('INSERT INTO slots VALUES (?,?,?,?,?,?,?)').run(id,teacher,date,time,25,start.toISOString(),new Date(+start+25*60000).toISOString());
 return id;
}

// Trusted identity headers are supplied here only to exercise the server contract.
// The published Sites dispatcher verifies identity and strips caller supplied headers.
function setup(overrides={},fixtures=true){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const file of fs.readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 if(fixtures){
  const put=sql.prepare('INSERT INTO settings VALUES (?,?)');
  for(const [id,name,lang] of [['linh','린','vi'],['mai','마이','vi'],['wei','웨이','zh']]){
   put.run('teacherRecord:'+id,JSON.stringify({id,name,lang,country:lang==='vi'?'베트남':'중국',types:['free','purpose','book'],level:['입문','초급','중급'],interests:[],emoji:'👤',color:'mint',published:true}));
   for(const time of ['10:00','14:00','19:00','20:00'])insertSlot(sql,id,time);
  }
 }
 const DB={prepare(q){return {bind(...args){return {q,args,first:async()=>sql.prepare(q).get(...args)??null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>sql.prepare(q).run(...args)};}};},async batch(statements){sql.exec('BEGIN');try{const result=statements.map(s=>sql.prepare(s.q).run(...s.args));sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const env={DB,ADMIN_EMAIL:'owner@test.invalid',...overrides};
 const call=async(who,action,p={},options={})=>{
  const headers={'Content-Type':'application/json',Origin:'https://app.test'};
  if(who){headers['oai-authenticated-user-id']=who;headers['oai-authenticated-user-email']=`${who}@test.invalid`;headers['oai-authenticated-user-full-name']=encodeURIComponent(who==='owner'?'운영자':who);headers['oai-authenticated-user-full-name-encoding']='percent-encoded-utf-8';}
  const r=await handleApi(new Request('https://app.test/api/'+(options.path||(action?'action':'state')),{headers:{...headers,...options.headers},method:action?'POST':'GET',...(action?{body:JSON.stringify({action,...p})}:{})}),env);
  const media=r.headers.get('content-type')==='image/jpeg';
  return {status:r.status,data:media?new Uint8Array(await r.arrayBuffer()):await r.json()};
 };return {sql,call,env};
}
test('operators can register and activate a language used by teachers, guide pages and booking',async()=>{
 const {call,sql}=setup();
 assert.equal((await call('learner','language.lookup',{name:'네팔어'})).status,403);
 assert.equal((await call('owner','language.lookup',{name:'베트남어'})).status,200);
 assert.equal((await call('owner','language.save',{name:'자료 없는 언어'})).status,200);
 const data={name:'새 언어',english:'New language',countryCode:'lk',regions:'대표 사용 지역',speakers:'모어 화자 수 · 예시 기준',sources:'https://example.com/report'};
 assert.equal((await call('learner','language.save',data)).status,403);
 assert.equal((await call('owner','language.save',{...data,sources:'javascript:alert(1)'})).status,400);
 assert.equal((await call('owner','language.save',{...data,sources:''})).status,400);
 const saved=await call('owner','language.save',data);
 assert.equal(saved.status,200);
 const added=saved.data.languageCatalog.find(language=>language.name===data.name);
 assert.equal(added.countryCode,'LK');assert.equal(added.guide.regions,data.regions);
 assert.equal(saved.data.enabled.includes(added.id),false);
 assert.equal((await call('owner','language.save',{...data,name:'새언어'})).status,409);
 assert.equal((await call('owner','language.save',{...data,name:'신할리어'})).status,409);
 assert.equal((await call('owner','language.save',{...data,id:added.id,comparison:'한국어와 어순 비교'})).status,200);
 assert.equal((await call()).data.languageCatalog.find(language=>language.id===added.id).guide.comparison,'한국어와 어순 비교');
 assert.equal((await call('owner','settings.update',{duration:25,enabled:[...saved.data.enabled,added.id,'si']})).status,200);
 const registration=await call('owner','teacher.register',{name:'새 언어 강사',country:'스리랑카',teachingLanguages:[added.id,'si'],types:['free'],level:['입문']});
 assert.equal(registration.status,200);
 const teacher=registration.data.teacherDirectory.find(t=>t.name==='새 언어 강사');
 assert.equal((await call('owner','teacher.publish',{id:teacher.id,approved:true})).status,200);
 await call('learner','profile.complete',{name:'학습자'});
 assert.equal((await call('learner','profile.learning',{language:added.id,level:'beginner',goal:'travel',interests:[]})).status,200);
 const slot=insertSlot(sql,teacher.id,'11:00');
 assert.equal((await call('learner','booking.request',{teacher:teacher.id,type:'free',language:added.id,slot})).status,200);
});

test('shared booking, permissions, Meet link, materials, cancellation and duplicate protection',async()=>{
 const {call}=setup();
 const guest=await call();assert.equal(guest.status,200);assert.equal(guest.data.profile,null);assert.equal(guest.data.slots.length,0);
 assert.deepEqual(guest.data.accounts,[]);assert.equal((await call(null,'booking.request',{})).status,401);
 const owner=await call('owner');assert.equal(owner.data.profile.role,'admin');assert.equal(owner.data.profile.name,'운영자');
 const student=await call('learner'),other=await call('other'),t=await call('teacher'),stranger=await call('stranger');
 assert.equal(student.data.profile.role,'student');
 assert.equal((await call('learner','profile.complete',{name:'학습자',phone:'010-1234-5678'})).status,200);
 assert.equal((await call('other','profile.complete',{name:'다른 학습자',phone:''})).status,200);
 assert.equal((await call('teacher','member.role',{id:'teacher',role:'admin'})).status,403);
 assert.equal((await call('owner','member.role',{id:'teacher',role:'teacher',teacherId:'linh'})).status,200);
 await call('owner','member.role',{id:'stranger',role:'teacher',teacherId:'wei'});
 const slot=student.data.slots.find(s=>s.teacher==='linh'),payload={teacher:'linh',type:'free',slot:slot.id,topic:'인사',note:'시연 신청'};
 const results=await Promise.all([call('learner','booking.request',payload),call('other','booking.request',payload)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const winner=results[0].status===200?'learner':'other',loser=winner==='learner'?'other':'learner';
 const b=(await call(winner)).data.bookings[0];assert.equal(b.status,'requested');
 assert.equal((await call(loser)).data.bookings.length,0);
 assert.equal((await call('stranger')).data.bookings.length,0);
 assert.equal((await call('stranger','booking.confirm',{id:b.id})).status,403);
 assert.equal((await call(winner,'booking.confirm',{id:b.id})).status,403);
 assert.equal((await call(winner,'meeting.update',{id:b.id,url:'https://meet.google.com/abc-defg-hij'})).status,403);
 assert.equal((await call('teacher','meeting.update',{id:b.id,url:'https://evil.test/abc'})).status,400);
 assert.equal((await call('teacher','meeting.update',{id:b.id,url:'https://meet.google.com/abc-defg-hij'})).status,200);
 assert.equal((await call(winner)).data.bookings[0].meeting,'');
 assert.equal((await call('teacher','booking.confirm',{id:b.id})).status,200);
 const confirmed=(await call(winner)).data;assert.equal(confirmed.bookings[0].meeting,'https://meet.google.com/abc-defg-hij');assert.equal(confirmed.bookings[0].status,'confirmed');assert.ok(confirmed.notifications.some(n=>n.title.includes('확정')));
 await call('teacher','material.save',{booking:b.id,text:'검토한 수업자료',published:false});assert.equal((await call(winner)).data.materials.length,0);
 await call('teacher','material.save',{booking:b.id,text:'검토한 수업자료',published:true});assert.equal((await call(winner)).data.materials[0].text,'검토한 수업자료');assert.equal((await call(loser)).data.materials.length,0);
 assert.equal((await call(loser,'booking.cancel',{id:b.id})).status,403);
 const ns=confirmed.slots.find(s=>s.teacher==='linh'&&!s.booked);
 assert.equal((await call(winner,'booking.change',{id:b.id,slot:ns.id,note:'시간 변경'})).status,200);
 assert.equal((await call('teacher','booking.resolve',{id:b.id,accept:true})).status,403);
 assert.equal((await call('owner','booking.resolve',{id:b.id,accept:true})).status,200);
 assert.equal((await call(winner)).data.bookings[0].slot,ns.id);
 assert.equal((await call(winner,'booking.cancel',{id:b.id})).status,200);
 assert.equal((await call(winner)).data.bookings[0].status,'cancelled');
 assert.equal((await call(winner)).data.slots.find(s=>s.id===ns.id).booked,false);
 assert.equal((await call(winner,'profile.update',{name:'나의 이름',role:'admin'})).data.profile.role,'student');
 assert.equal((await call(winner,'profile.update',{name:'이름'},{headers:{Origin:'https://other.test'}})).status,403);
 assert.equal((await call()).data.bookings.length,0);
});
test('25 and 50 minute schedules remain bookable together and reject overlapping times',async()=>{
 const {call}=setup();
 await call('owner');await call('teacher');await call('learner','profile.complete',{name:'학습자'});
 await call('owner','member.role',{id:'teacher',role:'teacher',teacherId:'linh'});
 const short=(await call('learner')).data.slots.find(s=>s.teacher==='linh'&&s.time==='10:00');
 for(const duration of [20,30]){
  assert.equal((await call('teacher','slot.add',{date:tomorrow,time:'16:00',duration})).status,400);
  assert.equal((await call('owner','settings.update',{duration,enabled:['vi','zh','ru','mn']})).status,400);
 }
 const added=await call('teacher','slot.add',{date:tomorrow,time:'16:00',duration:50});
 assert.equal(added.status,200);
 const long=added.data.slots.find(s=>s.teacher==='linh'&&s.time==='16:00');
 assert.equal(long.duration,50);
 assert.equal((await call('teacher','slot.add',{date:tomorrow,time:'16:30',duration:25})).status,409);
 assert.ok((await call()).data.publicSlots.some(s=>s.id===long.id&&s.duration===50));
 assert.equal((await call('learner','booking.request',{teacher:'linh',type:'free',slot:long.id})).status,200);
 assert.equal((await call('owner','settings.update',{duration:50,enabled:['vi','zh','ru','mn']})).status,200);
 const booked=await call('learner','booking.request',{teacher:'linh',type:'free',slot:short.id});
 assert.equal(booked.status,200);
 assert.deepEqual(booked.data.bookings.map(b=>b.duration).sort((a,b)=>a-b),[25,50]);
});

test('new booking and ten-minute reminders reach only the appropriate accounts',async()=>{
 const {call,sql}=setup();
 await call('owner');await call('teacher');await call('other');
 await call('owner','member.role',{id:'teacher',role:'teacher',teacherId:'linh'});
 await call('owner','member.role',{id:'other',role:'teacher',teacherId:'wei'});
 await call('learner','profile.complete',{name:'학습자'});
 const slot=(await call('learner')).data.slots.find(s=>s.teacher==='linh');
 const booking=(await call('learner','booking.request',{teacher:'linh',type:'free',slot:slot.id})).data.bookingId;
 const notices=who=>call(who,null,{}, {path:'notifications'});
 assert.equal((await notices(null)).status,401);
 const bannerNotices=async who=>(await notices(who)).data.notifications.filter(n=>n.banner);
 const [request]=await bannerNotices('teacher');
 assert.equal(request.banner,'request');assert.equal(request.path,'manage/'+booking);
 assert.equal((await bannerNotices('owner')).length,0);
 assert.equal((await bannerNotices('learner')).length,0);
 assert.equal((await bannerNotices('other')).length,0);
 assert.equal((await call('teacher','booking.confirm',{id:booking})).status,200);
 assert.equal((await bannerNotices('teacher')).length,0);
 const move=(minutes)=>{
  const start=Date.now()+minutes*60000;
  sql.prepare('UPDATE slots SET starts_at=?,ends_at=? WHERE id=?').run(new Date(start).toISOString(),new Date(start+25*60000).toISOString(),slot.id);
 };
 move(12);assert.equal((await bannerNotices('learner')).length,0);
 move(9);
 for(const [who,path] of [['teacher','manage/'],['learner','my/']]){
  const [notice]=await bannerNotices(who);
  assert.equal(notice.banner,'start');assert.equal(notice.path,path+booking);
  assert.equal((await bannerNotices(who)).length,1);
 }
 assert.equal((await bannerNotices('other')).length,0);
 await call('learner','notifications.read');assert.equal(Boolean((await bannerNotices('learner'))[0].read),true);
 move(-1);assert.equal((await bannerNotices('learner'))[0].banner,'start');assert.ok((await bannerNotices('teacher'))[0].lessonEnd);
 move(-26);assert.equal((await bannerNotices('learner')).length,0);
 move(9);
 assert.equal((await call('learner','booking.cancel',{id:booking})).status,200);
 assert.equal((await bannerNotices('teacher')).length,0);
 assert.equal((await bannerNotices('learner')).length,0);
});

test('only the learner can review a completed lesson, once, with anonymous public feedback',async()=>{
 const {call,sql}=setup();
 await call('owner');await call('teacher');await call('owner','member.role',{id:'teacher',role:'teacher',teacherId:'linh'});
 await call('learner','profile.complete',{name:'비공개 학습자'});
 const slot=insertSlot(sql,'linh','09:00','2020-01-01');
 const insert=sql.prepare("INSERT INTO bookings(id,user_id,teacher_id,language,type,slot_id,status,duration,created_at) VALUES (?,'learner','linh','vi','free',?,?,25,?)");
 for(const [id,status] of [['lesson-done','confirmed'],['lesson-missed','no_show'],['lesson-cancelled','cancelled']])insert.run(id,slot,status,new Date().toISOString());
 const review={id:'lesson-done',rating:5,comment:'말하기가 한결 편해졌어요.',recommended:true};
 assert.equal((await call('learner','lesson-review.submit',review)).status,409);
 assert.equal((await call('learner','lesson-review.submit',{...review,id:'lesson-missed'})).status,409);
 assert.equal((await call('learner','lesson-review.submit',{...review,id:'lesson-cancelled'})).status,409);
 assert.equal((await call('teacher','booking.complete',{id:review.id})).status,200);
 assert.equal((await call('learner')).data.notifications.filter(n=>n.id==='lesson-review:'+review.id&&!n.read).length,1);
 assert.equal((await call('other')).data.notifications.length,0);
 assert.equal((await call('teacher','lesson-review.submit',review)).status,403);
 assert.equal((await call('learner','lesson-review.submit',{...review,rating:6})).status,400);
 assert.deepEqual((await Promise.all([call('learner','lesson-review.submit',review),call('learner','lesson-review.submit',review)])).map(r=>r.status).sort(),[200,409]);
 const learner=(await call('learner')).data;
 assert.deepEqual(learner.bookings.find(b=>b.id===review.id).lessonReview,{rating:5,comment:review.comment,recommended:true});
 assert.ok(learner.notifications.find(n=>n.id==='lesson-review:'+review.id).read);
 assert.equal((await call('teacher')).data.bookings.find(b=>b.id===review.id).lessonReview,undefined);
 assert.deepEqual((await call()).data.reviewsByTeacher.linh,{average:5,count:1,recommendations:1,answered:1,comments:[{rating:5,comment:review.comment}]});
 assert.equal((await call('owner','teacher.hide',{id:'linh'})).status,200);
 assert.equal((await call()).data.reviewsByTeacher.linh,undefined);
});

test('teacher availability enforces ownership and database overlap constraints',async()=>{
 const {call}=setup();await call('owner');await call('teacher');await call('owner','member.role',{id:'teacher',role:'teacher',teacherId:'linh'});
 const state=(await call('teacher')).data,slot=state.slots.find(s=>s.teacher==='linh');
 assert.equal((await call('teacher','slot.add',{date:slot.date,time:'10:10'})).status,400);
 const add=await call('teacher','slot.add',{date:slot.date,time:'18:00'});assert.equal(add.status,200);const s=add.data.slots.find(s=>s.time==='18:00');
 assert.equal((await call('teacher','slot.delete',{id:s.id})).status,200);
 const foreign=state.slots.find(s=>s.teacher==='wei');assert.equal((await call('teacher','slot.delete',{id:foreign.id})).status,403);
 assert.equal((await call('student','slot.add',{date:slot.date,time:'18:00'})).status,403);
});
test('referral codes are server validated, unique and policy pending',async()=>{
 const {call}=setup();const a=(await call('one')).data.profile;await call('two');
 assert.equal((await call('one','referral.claim',{code:a.code})).status,400);
 assert.equal((await call('two','referral.claim',{code:'INVALID'})).status,400);
 const registered=await call('two','referral.claim',{code:a.code});assert.equal(registered.status,200);assert.equal(registered.data.referrals[0].status,'policy_pending');assert.deepEqual(registered.data.benefits,[]);
 assert.equal((await call('two','referral.claim',{code:a.code})).status,409);
});
test('registration validates optional phone and keeps contact information private',async()=>{
 const {call}=setup();await call('owner');const first=(await call('new')).data;
 assert.equal(first.profile.profileCompleted,0);
 const slot=first.slots.find(s=>s.teacher==='linh');
 assert.equal((await call('new','booking.request',{teacher:'linh',type:'free',slot:slot.id})).status,403);
 assert.equal((await call('new','profile.complete',{name:'새 회원',phone:'not-a-phone'})).status,400);
 const done=(await call('new','profile.complete',{name:'새 회원',phone:'010-1234-5678',role:'admin'})).data;
 assert.equal(done.profile.phone,'01012345678');assert.equal(done.profile.role,'student');assert.equal(done.profile.profileCompleted,1);
 const admin=(await call('owner')).data;assert.equal(admin.accounts.find(a=>a.id==='new').phone,'01012345678');
 assert.equal((await call('unrelated')).data.accounts.some(a=>a.id==='new'),false);
 await call('assigned');await call('owner','member.role',{id:'assigned',role:'teacher',teacherId:'linh'});
 await call('new','booking.request',{teacher:'linh',type:'free',slot:slot.id});
 assert.equal((await call('assigned')).data.accounts.find(a=>a.id==='new').phone,undefined);
 assert.deepEqual((await call()).data.slots,[]);
 assert.equal((await call('new','profile.update',{name:'새 회원',phone:''})).data.profile.phone,'');
});
test('chat messages are private to the connected learner and approved teacher',async()=>{
 const {call}=setup();
 for(const uid of ['learner','mentor','stranger','owner'])await call(uid,'profile.complete',{name:uid,phone:''});
 assert.equal((await call('learner','message.send',{teacher:'linh',body:'안녕하세요.'})).status,409);
 await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 const sent=await call('learner','message.send',{teacher:'linh',body:'시간을 조율할 수 있을까요?'});
 assert.equal(sent.status,200);
 const id=sent.data.conversationId,path='chat?id='+id;
 assert.equal((await call('mentor')).data.conversations[0].unread,1);
 assert.equal((await call('owner',null,{}, {path})).status,403);
 assert.equal((await call('stranger','message.send',{id,body:'접근 테스트'})).status,403);
 assert.equal((await call(null,null,{}, {path})).status,401);
 assert.equal((await call('mentor',null,{}, {path})).data.messages[0].mine,0);
 await call('mentor','message.seen',{id});
 assert.equal((await call('mentor')).data.conversations[0].unread,0);
 assert.equal((await call('mentor','message.send',{id,body:'가능한 시간을 알려주세요.'})).status,200);
 const reply=(await call('learner',null,{}, {path})).data.messages;
 assert.equal(reply.length,2);assert.equal(reply[1].mine,0);
 await call('owner','member.role',{id:'mentor',role:'student'});
 assert.equal((await call('mentor',null,{}, {path})).status,403);
 assert.equal((await call('learner','message.send',{id,body:'다시 문의합니다.'})).status,409);
});
test('weekly exceptions preserve confirmed lessons and learner overlaps are rejected atomically',async()=>{
 const {call}=setup();
 await call('owner');await call('mentor');
 await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 const learner=(await call('learner','profile.complete',{name:'학습자'})).data;
 const slot=learner.slots.find(s=>s.teacher==='linh'),same=learner.slots.find(s=>s.teacher==='mai'&&s.date===slot.date&&s.time===slot.time);
 const result=await Promise.all([call('learner','booking.request',{teacher:'linh',type:'free',slot:slot.id}),call('learner','booking.request',{teacher:'mai',type:'free',slot:same.id})]);
 assert.deepEqual(result.map(r=>r.status).sort(),[200,409]);
 const old=(await call('learner')).data.bookings[0];await call('owner','booking.cancel',{id:old.id});
 const day=new Date(slot.date+'T00:00:00Z').getUTCDay();
 assert.equal((await call('mentor','availability.weekly.add',{weekday:day,time:'16:00'})).status,200);
 const visible=(await call()).data;
 const weekly=visible.publicSlots.find(x=>x.teacher==='linh'&&x.date===slot.date&&x.time==='16:00');
 assert.ok(weekly?.id.startsWith('weekly:'));assert.deepEqual(visible.weekly,[]);
 const request=await call('learner','booking.request',{teacher:'linh',type:'free',slot:weekly.id});
 assert.equal(request.status,200);
 const b=request.data.bookings.find(x=>x.status==='requested');
 assert.equal((await call('mentor','booking.confirm',{id:b.id})).status,200);
 assert.equal((await call('mentor','availability.close',{date:slot.date})).status,200);
 const after=(await call('learner')).data;
 assert.equal(after.bookings.find(x=>x.id===b.id).status,'confirmed');
 assert.equal(after.publicSlots.some(x=>x.teacher==='linh'&&x.date===slot.date),false);
 assert.equal((await call('learner','booking.request',{teacher:'linh',type:'free',slot:slot.id})).status,409);
});
test('recommendations require consent and never silently replace a selected teacher',async()=>{
 const {call}=setup();
 await call('owner');await call('mentor');
 await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 const state=(await call('learner','profile.complete',{name:'학습자'})).data;
 const times=state.publicSlots.filter(x=>x.teacher==='linh').slice(0,2).map(x=>x.date+'T'+x.time);
 const base={teacher:'linh',lesson:'free',times,level:'초급',purpose:'여행 회화'};
 const first=(await call('learner','matching.request',base)).data.matching[0];
 assert.equal((await call('owner','matching.propose',{id:first.id,teacher:'mai'})).status,403);
 assert.equal((await call('mentor','matching.propose',{id:first.id,teacher:'linh'})).status,200);
 assert.equal((await call('learner','matching.accept',{id:first.id})).data.matching.find(x=>x.id===first.id).status,'accepted');
 await call('learner','matching.request',{...base,alternative:true});
 const next=(await call('learner')).data.matching.find(x=>x.id!==first.id);
 const proposed=(await call('owner','matching.propose',{id:next.id,teacher:'mai'})).data.matching.find(x=>x.id===next.id);
 assert.equal(proposed.teacherId,'linh');assert.equal(proposed.proposedTeacher,'mai');assert.equal(proposed.status,'proposed');
 assert.equal((await call('stranger','matching.accept',{id:next.id})).status,403);
 assert.equal((await call('learner','matching.accept',{id:next.id})).data.bookings.length,0);
});
test('resume batches create only private editable drafts until explicit approval',async()=>{
 const drafts=Array.from({length:12},(_,i)=>({name:'테스트 강사 '+i,country:'베트남',spoken:'베트남어',intro:'교육 소개',phone:'DO-NOT-IMPORT'}));
 const {call}=setup(Object.fromEntries([0,4,8].map((n,i)=>['TEACHER_DRAFT_BATCH_'+(i+1),JSON.stringify(drafts.slice(n,n+4))])),false);
 assert.deepEqual((await call()).data.teacherDirectory,[]);
 const admin=(await call('owner')).data;assert.equal(admin.teacherDirectory.length,12);
 const row=admin.teacherDirectory[0];assert.equal(row.published,false);assert.equal(row.phone,undefined);assert.equal(row.lang,'');
 assert.equal((await call('owner','teacher.publish',{id:row.id,approved:true})).status,400);
 assert.equal((await call('owner','teacher.update',{id:row.id,language:'vi',level:['초급'],types:['free'],intro:'공개 소개'})).status,200);
 assert.equal((await call('owner','teacher.publish',{id:row.id,approved:false})).status,400);
 assert.equal((await call('owner','teacher.publish',{id:row.id,approved:true})).status,200);
 const publicState=(await call()).data;assert.equal(publicState.teacherDirectory.length,1);assert.equal(publicState.teacherEdits[row.id].lang,'vi');
});
test('publication and hiding protect discovery while preserving existing bookings and chats',async()=>{
 const {call}=setup({},false);
 await call('mentor');await call('other');
 const owner=(await call('owner','teacher.register',{name:'시연 강사',country:'베트남',language:'vi',level:['초급'],types:['free'],intro:'공개 프로필 내용'})).data;
 const teacherId=owner.teacherDirectory[0].id;
 await call('owner','member.role',{id:'mentor',role:'teacher',teacherId});
 assert.equal((await call('mentor','teacher.publish',{id:teacherId,approved:true})).status,403);
 assert.equal((await call('owner','teacher.publish',{id:teacherId,approved:true})).status,200);
 assert.equal((await call('mentor','teacher.update',{id:'linh',types:['purpose']})).status,403);
 assert.equal((await call('mentor','teacher.update',{types:[]})).status,400);
 assert.equal((await call('mentor','teacher.update',{types:['book'],published:false})).status,200);
 const date=tomorrow;
 await call('mentor','slot.add',{date,time:'08:00'});
 await call('mentor','slot.add',{date,time:'09:00'});
 const visible=(await call()).data;
 assert.equal(visible.teacherDirectory[0].published,true);
 assert.deepEqual(visible.teacherEdits[teacherId].types,['book']);
 const [first,second]=visible.publicSlots.filter(s=>s.teacher===teacherId);
 await call('learner','profile.complete',{name:'학습자'});
 await call('other','profile.complete',{name:'다른 학습자'});
 assert.equal((await call('learner','booking.request',{teacher:teacherId,type:'free',slot:first.id})).status,400);
 const booked=await call('learner','booking.request',{teacher:teacherId,type:'book',slot:first.id});
 assert.equal(booked.status,200);
 const bookingId=booked.data.bookings[0].id;
 assert.equal((await call('mentor','booking.confirm',{id:bookingId})).status,200);
 const sent=await call('learner','message.send',{teacher:teacherId,body:'수업 문의'});
 assert.equal(sent.status,200);
 assert.equal((await call('mentor','teacher.hide',{id:teacherId})).status,403);
 const hidden=await call('owner','teacher.hide',{id:teacherId});
 assert.equal(hidden.status,200);
 assert.equal(hidden.data.teacherDirectory[0].hidden,true);
 for(const who of [null,'other']){
  const {data}=await call(who);
  assert.deepEqual(data.teacherDirectory,[]);
  assert.deepEqual(data.teacherReferences,[]);
  assert.equal(data.teacherEdits[teacherId],undefined);
  assert.equal(data.publicSlots.some(s=>s.teacher===teacherId),false);
 }
 assert.equal((await call('other','booking.request',{teacher:teacherId,type:'book',slot:second.id})).status,400);
 const learner=(await call('learner')).data;
 assert.deepEqual(learner.teacherReferences,[{id:teacherId,name:'시연 강사',published:false}]);
 assert.equal(learner.bookings[0].status,'confirmed');
 assert.equal(learner.publicSlots.some(s=>s.teacher===teacherId),false);
 assert.ok(learner.slots.some(s=>s.id===second.id));
 assert.equal((await call('learner','message.send',{id:sent.data.conversationId,body:'기존 대화 답장'})).status,200);
 assert.equal((await call('owner','teacher.publish',{id:teacherId,approved:true})).status,200);
 assert.ok((await call()).data.publicSlots.some(s=>s.id===second.id));
});
test('approved teaching languages preserve the selected language and share a single schedule',async()=>{
 const {call}=setup({},false);
 await call('mentor');await call('other');
 const {data}=await call('owner','teacher.register',{name:'두 언어 강사',country:'베트남',teachingLanguages:['vi'],level:['초급'],types:['book']});
 const teacherId=data.teacherDirectory[0].id;
 await call('owner','member.role',{id:'mentor',role:'teacher',teacherId});
 await call('owner','teacher.publish',{id:teacherId,approved:true});
 const request=await call('mentor','teacher.languages.request',{languages:['vi','zh']});
 assert.deepEqual(request.data.teacherLanguageRequests[teacherId],['vi','zh']);
 assert.deepEqual((await call('other')).data.teacherLanguageRequests,{});
 assert.equal((await call('other','teacher.languages.request',{languages:['vi','zh']})).status,403);
 await call('mentor','teacher.update',{koreanLevel:'원활한 소통',topikLevel:'6',teachingLanguages:['ru']});
 const date=tomorrow;
 await call('mentor','slot.add',{date,time:'08:00'});
 const before=(await call()).data;
 const slot=before.publicSlots.find(s=>s.teacher===teacherId);
 assert.deepEqual(before.teacherDirectory[0].teachingLanguages,['vi']);
 assert.equal(before.teacherEdits[teacherId].topikLevel,undefined);
 await call('learner','profile.complete',{name:'학습자'});
 await call('other','profile.complete',{name:'다른 학습자'});
 const booking={teacher:teacherId,type:'book',slot:slot.id,language:'zh'};
 assert.equal((await call('learner','booking.request',booking)).status,400);
 const approval=await call('owner','teacher.update',{id:teacherId,types:['book'],level:['초급'],teachingLanguages:['vi','zh'],topikLevel:'5',languageReview:'["vi","zh"]'});
 assert.equal(approval.status,200);
 assert.deepEqual(approval.data.teacherLanguageRequests,{});
 assert.equal((await call()).data.teacherEdits[teacherId].topikLevel,'5');
 assert.equal((await call('learner','booking.request',{...booking,book:'table'})).status,400);
 const booked=await call('learner','booking.request',booking);
 assert.equal(booked.status,200);
 assert.equal(booked.data.bookings[0].lang,'zh');
 assert.equal((await call('other','booking.request',{...booking,language:'vi'})).status,409);
 await call('owner','teacher.update',{id:teacherId,types:['book'],level:['초급'],teachingLanguages:['vi']});
 assert.equal((await call('learner')).data.bookings[0].lang,'zh');
});
test('retired demonstration teachers remain accessible only through existing records',async()=>{
 const {sql,call}=setup({},false);
 await call('owner');
 await call('mentor','profile.complete',{name:'강사 계정'});
 await call('learner','profile.complete',{name:'학습자'});
 await call('other','profile.complete',{name:'다른 학습자'});
 sql.prepare("UPDATE profiles SET role='teacher',teacher_id='linh' WHERE id='mentor'").run();
 const slot=insertSlot(sql,'linh','10:00'),otherSlot=insertSlot(sql,'linh','14:00'),created=new Date().toISOString();
 sql.prepare("INSERT INTO bookings(id,user_id,teacher_id,language,type,slot_id,status,duration,created_at) VALUES ('legacy-booking','learner','linh','vi','free',?,'confirmed',25,?)").run(slot,created);
 sql.prepare("INSERT INTO conversations VALUES ('legacy-chat','learner','mentor','linh',?)").run(created);
 sql.prepare("INSERT INTO messages(id,conversation_id,sender_id,body,created_at) VALUES ('legacy-message','legacy-chat','learner','기존 대화',?)").run(created);
 const guest=(await call()).data;
 assert.deepEqual(guest.teacherDirectory,[]);
 assert.deepEqual(guest.teacherReferences,[]);
 assert.deepEqual(guest.publicSlots,[]);
 assert.deepEqual(guest.contactTeachers,[]);
 const history=(await call('learner')).data;
 assert.equal(history.bookings[0].status,'confirmed');
 assert.deepEqual(history.teacherReferences,[{id:'linh',name:'린',published:false,archived:true}]);
 assert.equal((await call('learner',null,{}, {path:'chat?id=legacy-chat'})).data.messages[0].body,'기존 대화');
 assert.equal((await call('mentor','message.send',{id:'legacy-chat',body:'기존 대화 답장'})).status,200);
 assert.deepEqual((await call('other')).data.teacherReferences,[]);
 assert.equal((await call('other','booking.request',{teacher:'linh',type:'free',slot:otherSlot})).status,400);
 assert.equal((await call('other','message.send',{teacher:'linh',body:'새 대화'})).status,404);
 assert.equal((await call('owner','member.role',{id:'other',role:'teacher',teacherId:'linh'})).status,400);
 assert.equal((await call('mentor','slot.add',{date:tomorrow,time:'17:00'})).status,403);
 assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM slots').get().count,2);
});
test('an uploaded photo requires consent and follows teacher visibility',async()=>{
 const {call}=setup({},false);
 const {data}=await call('owner','teacher.register',{name:'사진 확인용',country:'베트남',language:'vi',level:['초급'],types:['free']});
 const id=data.teacherDirectory[0].id;
 const photoUpload=testJpeg;
 const payload={id,types:['free'],photoUpload};
 assert.equal((await call('owner','teacher.update',payload)).status,400);
 const saved=await call('owner','teacher.update',{...payload,mediaApproved:true});
 assert.equal(saved.status,200);
 const path=saved.data.teacherEdits[id].photo.replace('/api/','');
 assert.equal((await call(null,null,{}, {path})).status,404);
 assert.equal((await call('owner',null,{}, {path})).data[0],255);
 await call('owner','teacher.publish',{id,approved:true});
 assert.equal((await call(null,null,{}, {path})).status,200);
 await call('owner','teacher.hide',{id});
 assert.equal((await call(null,null,{}, {path})).status,404);
});
test('a cover-only catalog entry requires approval and follows publication status',async()=>{
 const {call}=setup({},false),payload={title:'표지 등록 테스트',coverUpload:testJpeg};
 assert.equal((await call('learner','book.save',{...payload,coverApproved:true})).status,403);
 assert.equal((await call('owner','book.save',payload)).status,400);
 const result=await call('owner','book.save',{...payload,coverApproved:true});
 assert.equal(result.status,200);
 const book=result.data.catalogBooks[0],path=book.cover.replace('/api/','');
 assert.equal(book.title,payload.title);
 assert.equal(book.published,false);
 assert.deepEqual((await call()).data.catalogBooks,[]);
 assert.equal((await call(null,null,{}, {path})).status,404);
 assert.equal((await call('learner','book.publication',{id:book.id,published:true})).status,403);
 assert.equal((await call('owner','book.publication',{id:book.id,published:true})).status,200);
 assert.equal((await call()).data.catalogBooks.length,1);
 assert.equal((await call(null,null,{}, {path})).status,200);
 assert.equal((await call('owner','book.publication',{id:book.id,published:false})).status,200);
 assert.equal((await call('owner','book.save',{id:book.id,title:'수정된 제목'})).data.catalogBooks[0].published,false);
 assert.deepEqual((await call()).data.catalogBooks,[]);
 assert.equal((await call(null,null,{}, {path})).status,404);
 assert.equal((await call('owner',null,{}, {path})).status,200);
});
test('book updates can return just the catalog while preserving authorization and publication',async()=>{
 const {call}=setup({},false),payload={title:'빠른 도서 등록',coverUpload:testJpeg,coverApproved:true};
 const path='action?catalog=1&photo=1';
 assert.equal((await call('learner','book.save',payload,{path})).status,403);
 const saved=await call('owner','book.save',payload,{path});
 assert.deepEqual(Object.keys(saved.data).sort(),['catalogBooks','catalogUpdate']);
 assert.equal(saved.data.catalogUpdate,true);
 const book=saved.data.catalogBooks[0];
 const published=await call('owner','book.publication',{id:book.id,published:true},{path:'action?catalog=1'});
 assert.equal(published.data.catalogBooks[0].published,true);
 assert.equal((await call()).data.catalogBooks[0].id,book.id);
});
test('only approved pages of the current published book preview are available',async()=>{
 const files=new Map(),BUCKET={put:async(key,bytes)=>files.set(key,bytes),get:async key=>files.has(key)?{body:files.get(key)}:null,delete:async keys=>keys.forEach(key=>files.delete(key))};
 const {call}=setup({BUCKET},false),payload={title:'미리보기 테스트',coverUpload:testJpeg,coverApproved:true,preview:{start:3,pages:[testJpeg,testJpeg]}};
 assert.equal((await call('learner','book.save',{...payload,previewApproved:true})).status,403);
 assert.equal((await call('owner','book.save',payload)).status,400);
 assert.equal(files.size,0);
 const result=await call('owner','book.save',{...payload,previewApproved:true});
 assert.equal(result.status,200);
 const book=result.data.catalogBooks[0],path=`book-preview?id=${book.id}&v=${book.preview.version}&page=`;
 assert.equal(book.preview.start,3);
 assert.equal(files.size,2);
 assert.equal((await call(null,null,{}, {path:path+1})).status,404);
 assert.equal((await call('owner',null,{}, {path:path+1})).status,200);
 assert.equal((await call('owner','book.publication',{id:book.id,published:true})).status,200);
 assert.deepEqual((await call()).data.catalogBooks[0].preview,book.preview);
 for(const page of [1,2])assert.equal((await call(null,null,{}, {path:path+page})).status,200);
 assert.equal((await call(null,null,{}, {path:path+3})).status,404);
 assert.equal((await call('owner','book.publication',{id:book.id,published:false})).status,200);
 assert.equal((await call(null,null,{}, {path:path+1})).status,404);
 assert.equal((await call('owner',null,{}, {path:path+1})).status,200);
 const replacement=await call('owner','book.save',{...payload,id:book.id,previewApproved:true,preview:{start:2,pages:[testJpeg]}});
 assert.equal(replacement.status,200);
 assert.equal(replacement.data.catalogBooks[0].published,false);
 assert.equal(files.size,1);
 assert.equal((await call('owner',null,{}, {path:path+1})).status,404);
});
test('client routes render and the login round trip retains a selected booking',async()=>{
 const {call,sql}=setup(),nodes=new Map(),events={},wevents={};let who=null,working=false;
 const node=()=>({innerHTML:'',textContent:'',dataset:{},style:{setProperty(){}},focus(){},getBoundingClientRect(){return {bottom:80};},querySelector(){return {insertAdjacentHTML(){}};},querySelectorAll(){return [];}});
 for(const key of ['#header','#main','#footer','#toast','#chat-panel'])nodes.set(key,node());
 const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 globalThis.location={hash:'#/',assign(){}};
 globalThis.document={querySelector:s=>nodes.get(s)||null,getElementById:id=>nodes.get('#'+id)||null,addEventListener:(n,f)=>events[n]=f,body:{classList:{add:()=>working=true,remove:()=>working=false,toggle(){}}}};
 globalThis.window={addEventListener:(n,f)=>wevents[n]=f,matchMedia:()=>({matches:true}),scrollTo(){},setTimeout(){return 1;}};
 const savedFetch=globalThis.fetch,savedInterval=globalThis.setInterval;
 globalThis.fetch=async(path,options)=>{const body=options?.body?JSON.parse(options.body):null;const {status,data}=await call(who,body?.action,body||{});return Response.json(data,{status});};
 globalThis.setInterval=()=>0;
 try{
  const S=await import('../public/store.js');await S.start();await import('../public/v2-app.js');
  const go=path=>{location.hash='#/'+path;wevents.hashchange();return nodes.get('#main').innerHTML;};
  for(const route of ['', 'languages','types/vi','teachers/vi/free','teachers/linh','lessons','books','books/table','read/table','profile/linh/free','login','signup','about','notices','demo-guide','privacy'])assert.ok(go(route).length>100,route);
  assert.doesNotMatch(nodes.get('#header').innerHTML,/href="#\/(?:lessons|teachers)"/);
  assert.match(go('about'),/어떤 수업이 있나요\?[\s\S]*Free Talk[\s\S]*Purpose Course[\s\S]*Book Talk/);
  assert.match(go(''),/class="origin-pin origin-ready"[^>]*href="#\/teachers\/origin\/vietnam"/);
  assert.doesNotMatch(go(''),/href="#\/teachers\/origin\/thailand"/);
  assert.match(go(''),/href="#\/languages"[^>]*>새로운 언어 만나기/);
  assert.match(go('teachers/origin/thailand'),/태국 출신 선생님[\s\S]*공개 강사 프로필을 준비 중/);
  assert.match(go('teachers/origin/vietnam'),/베트남 출신 선생님[\s\S]*린 선생님/);
  assert.doesNotMatch(go('teachers/origin/vietnam'),/웨이 선생님/);
  const mapDraft=(await call('owner','teacher.register',{name:'포르투갈 출신 테스트 강사',country:'Portugal',language:'vi',level:['초급'],types:['free']})).data.teacherDirectory.find(t=>t.country==='Portugal');
  await S.reload();
  assert.doesNotMatch(go(''),/data-id="europe"/);
  await call('owner','teacher.publish',{id:mapDraft.id,approved:true});
  await S.reload();
  assert.match(go(''),/data-id="europe"/);
  assert.match(go('teachers/origin/prt'),/포르투갈 출신 테스트 강사 선생님/);
  await call('owner','teacher.hide',{id:mapDraft.id});
  await S.reload();
  assert.doesNotMatch(go(''),/data-id="europe"/);
  assert.ok(go('languages').includes('href="#/teachers/vi"'));
  const vietnamese=go('teachers/vi');
  assert.match(vietnamese,/린 선생님/);
  assert.match(vietnamese,/teacher-offerings[^>]*>[\s\S]*Book Talk/);
  assert.doesNotMatch(vietnamese,/웨이 선생님|id="filter-language"/);
  const login=go('login');assert.ok(login.includes('/signin-with-chatgpt?return_to='));assert.ok(login.includes('target="_top"'));assert.ok(!login.includes('demo-login'));assert.ok(!login.includes('type="password"'));
  assert.ok(!go('profile/linh/free').includes('id="booking-options"'));assert.ok(go('profile/linh/free').includes('회원으로 함께해요'));
  assert.match(go('profile/linh/free'),/가능 시간 선택[\s\S]*booking-week-grid/);
  const calendar={...node(),open:false,contains(){return false;},addEventListener(){},showModal(){this.open=true;},close(){this.open=false;}};
  nodes.set('#booking-calendar',calendar);nodes.set('#booking-calendar .booking-calendar-content',{scrollTop:0});
  const newlyAdded=insertSlot(sql,'linh','22:30');
  assert.ok(!nodes.get('#main').innerHTML.includes(newlyAdded));
  events.click({target:{closest:selector=>selector==='[data-action]'?{dataset:{action:'booking-calendar-open'},disabled:false}:null}});
  assert.equal(calendar.open,true,'the dialog opens before awaiting the server');
  for(let i=0;i<400&&!nodes.get('#main').innerHTML.includes(newlyAdded);i++)await new Promise(r=>setTimeout(r,5));
  assert.equal(calendar.open,true);
  const schedule=nodes.get('#main').innerHTML.split('<dialog id="booking-calendar"')[1];
  assert.equal((schedule.match(/<section class="booking-day\b/g)||[]).length,7);
  assert.match(schedule,/한국시간 \(KST\)/);
  assert.ok(schedule.includes(`data-id="${newlyAdded}"`));
  assert.ok(!schedule.includes('data-id="mai-'));
  nodes.delete('#booking-calendar');
  assert.doesNotMatch(go('profile/linh/free'),/booking-note/);
  assert.ok(!nodes.get('#header').innerHTML.includes('href="#/my"'));assert.ok(!go('').includes('home-wrap'));assert.ok(!go('').includes('intro-strip'));
  assert.ok(!go('about').includes('youtube-nocookie.com/embed/'));assert.ok(!go('about').includes('#/teachers/official-'));
  who='learner';await S.reload();assert.ok(go('portal').includes('id="onboarding-form"'));
  await S.action('profile.complete',{name:'학습자',phone:'010-1234-5678'});
  const learning=go('learning');
  assert.match(learning,/1 \/ 4[\s\S]*어떤 언어를 배우고 싶나요/);
  assert.doesNotMatch(learning,/지금 어느 정도|배우는 목표/);
  assert.match(go('account'),/href="#\/learning\/edit"/);
  go('portal');
  assert.match(nodes.get('#header').innerHTML,/href="#\/languages"[^>]*>수업 예약/);
  assert.doesNotMatch(nodes.get('#header').innerHTML,/href="#\/teachers"/);
  const slot=S.state().slots.find(s=>s.teacher==='linh');S.state().draft={teacher:'linh',type:'free',slot:slot.id,topic:'인사',note:''};S.persist();
  assert.equal(JSON.parse(storage.get(S.STORAGE_KEY)).slot,slot.id);
  assert.ok(S.signinUrl().includes('confirm'));
  who='learner';await S.reload();assert.equal(S.state().draft.slot,slot.id);assert.ok(go('confirm').includes('수업 신청 보내기'));
  nodes.set('#booking-agree',{checked:true});
  events.click({target:{closest:selector=>selector==='[data-action]'?{dataset:{action:'request-booking'},disabled:false}:null}});
  for(let i=0;i<100&&working;i++)await new Promise(r=>setTimeout(r,1));
  assert.equal(S.state().bookings.length,1);assert.equal(S.state().draft,null);assert.equal(storage.get(S.STORAGE_KEY),undefined);
  assert.equal(location.hash,'/my/'+S.state().bookings[0].id);
  assert.match(go('my/'+S.state().bookings[0].id),/수업 신청이 접수됐어요[\s\S]*booking-date-tile/);
  assert.ok(go('my').includes('신청 확인 중'));assert.ok(go('admin').includes('권한이 없어요'));
  await call('owner');await call('teacher');await call('owner','member.role',{id:'teacher',role:'teacher',teacherId:'linh'});
  who='teacher';await S.reload();assert.ok(go('teacher').includes('신청 확정'));assert.ok(go('manage/'+S.state().bookings[0].id).includes('Google Meet에서 회의 만들기'));
  const pendingId=S.state().bookings[0].id;
  const homeCard=go('').split('class="home-upcoming"')[1].split('</section>')[0];
  assert.match(homeCard,new RegExp('href="#/my/'+pendingId+'"'));assert.doesNotMatch(homeCard,/data-action="(?:confirm-booking|decline-booking|ask-cancel)"/);
  assert.match(go('my/'+pendingId),/booking-receipt[\s\S]*data-action="confirm-booking"/);
  const unrelated={...S.state().bookings[0],id:'not-assigned',teacher:'wei',user:'another-learner'};S.state().bookings.push(unrelated);
  assert.doesNotMatch(go('my/not-assigned'),/data-action="confirm-booking"/);S.state().bookings.pop();
  for(const route of ['schedule','teacher-profile','prepare','account','notifications'])assert.ok(go(route).length>100,route);
  assert.match(go('teacher-profile'),/내가 제공할 수업/);
  who='owner';await S.reload();assert.ok(go('admin').includes('함께하는 배움을 관리해요'));
  const bilingual=(await call('owner','teacher.register',{name:'두 언어 강사',country:'베트남',teachingLanguages:['vi','zh'],level:['초급'],types:['book']})).data.teacherDirectory.find(t=>t.name==='두 언어 강사').id;
  await call('owner','teacher.update',{id:bilingual,types:['book'],koreanLevel:'일상 대화',topikLevel:'4'});
  await call('owner','teacher.publish',{id:bilingual,approved:true});
  who=null;await S.reload();
  for(const language of ['vi','zh']){
   const list=go('teachers/'+language);
   assert.ok(list.includes(`#/profile/${bilingual}/book/${language}`));
   assert.match(list,/한국어 · 일상 대화 · TOPIK 4급/);
  }
  assert.match(go('profile/'+bilingual+'/book/zh'),/data-language="zh"/);
  assert.match(go('request/'+bilingual+'/book/zh'),/권한|로그인|가입/);
  who='learner';await S.reload();
  const {conversationId}=await S.action('message.send',{teacher:'linh',body:'수업 일정 질문'});
  const click=(selector,element)=>events.click({target:{closest:s=>s===selector?element:null},preventDefault(){}});
  const action=async action=>{
   click('[data-action]',{dataset:{action},disabled:false});
   for(let i=0;i<20&&working;i++)await Promise.resolve();
  };
  assert.match(go('my'),/다가오는 수업/);
  click('[data-chat-open],[data-chat-thread]',{dataset:{chatOpen:'inbox'}});
  assert.equal(location.hash,'#/my');
  assert.match(nodes.get('#chat-panel').innerHTML,/message-compact[\s\S]*이름으로 대화 찾기[\s\S]*수업 일정 질문/);
  click('[data-chat-open],[data-chat-thread]',{dataset:{chatThread:conversationId}});
  assert.match(nodes.get('#chat-panel').innerHTML,/프로필·수업 일정/);
  events.input({target:{id:'message-body',value:'전송하지 않은 초안'}});
  await action('chat-expand');
  assert.equal(location.hash,'/messages/'+conversationId);
  assert.match(go('messages/'+conversationId),/message-expanded[\s\S]*전송하지 않은 초안[\s\S]*대화 상대 정보/);
  await action('chat-shrink');
  assert.equal(location.hash,'#/my');
  assert.match(go('my'),/다가오는 수업/);
  assert.match(nodes.get('#chat-panel').innerHTML,/message-compact[\s\S]*전송하지 않은 초안/);
  events.keydown({key:'Escape',preventDefault(){}});
  assert.equal(nodes.get('#chat-panel').innerHTML,'');
  click('[data-notice-open]',{dataset:{}});
  assert.equal(location.hash,'#/my');
  assert.match(nodes.get('#chat-panel').innerHTML,/나에게 온 소식[\s\S]*수업·예약[\s\S]*공지사항[\s\S]*모두 읽음/);
  events.keydown({key:'Escape',preventDefault(){}});
  const hover=kind=>({closest:selector=>selector==='[data-hover-popup]'?{dataset:{hoverPopup:kind}}:null});
  events.pointerover({target:hover('notifications'),pointerType:'touch'});
  assert.equal(nodes.get('#chat-panel').innerHTML,'');
  const bell=hover('notifications');
  events.pointerover({target:bell,pointerType:'mouse'});
  await new Promise(resolve=>setTimeout(resolve,145));
  assert.match(nodes.get('#chat-panel').innerHTML,/notice-popup/);
  assert.equal(nodes.get('#chat-panel').dataset.dock,'top');
  events.pointerover({target:hover('messages'),pointerType:'mouse'});
  await new Promise(resolve=>setTimeout(resolve,145));
  assert.match(nodes.get('#chat-panel').innerHTML,/message-compact/);
  assert.doesNotMatch(nodes.get('#chat-panel').innerHTML,/notice-popup/);
  events.keydown({key:'Escape',preventDefault(){}});
  const coverEntry=(await call('owner','book.save',{title:'실제 표지 테스트',coverUpload:testJpeg,coverApproved:true})).data.catalogBooks[0];
  who='owner';await S.reload();go('admin');
  events.click({target:{closest:selector=>selector==='[data-action]'?{dataset:{action:'admin-tab',tab:'content'},disabled:false}:null}});
  const adminContent=nodes.get('#main').innerHTML;
  assert.match(adminContent,/동화책 PDF[\s\S]*등록된 동화책[\s\S]*실제 표지 테스트[\s\S]*비공개[\s\S]*승인 및 공개/);
  assert.equal((adminContent.match(/type="file"/g)||[]).length,1);
  assert.doesNotMatch(adminContent,/함께 먹는 밥|우리 동네 작은 등불/);
  who=null;await S.reload();
  assert.doesNotMatch(go('books'),/실제 표지 테스트|함께 먹는 밥/);
  await call('owner','book.publication',{id:coverEntry.id,published:true});await S.reload();
  assert.match(go('books'),/실제 표지 테스트 표지/);
  assert.match(go('books/'+coverEntry.id),/미리보기는 준비 중이에요/);
  assert.doesNotMatch(go('books/'+coverEntry.id),/href="#\/read\//);
  await call('teacher-ui');await call('owner','member.role',{id:'teacher-ui',role:'teacher',teacherId:'wei'});who='teacher-ui';await S.reload();
  go('teacher');assert.doesNotMatch(nodes.get('#header').innerHTML,/href="#\/languages"/);assert.match(nodes.get('#header').innerHTML,/href="#\/teacher"[^>]*>내 수업/);
  const teacherChat=go('messages');assert.doesNotMatch(teacherChat,/강사 둘러보기|강사 프로필에서 먼저/);assert.match(teacherChat,/학습자가 메시지를 보내면/);
  const preview=go('profile/wei/free');assert.doesNotMatch(preview,/id="booking-options"|가능 시간 선택/);assert.match(preview,/강사 프로필 미리보기/);
  assert.match(go('teacher-profile'),/name="own-profile-photo"[\s\S]*name="own-photo-consent"/);
  assert.doesNotMatch(go(''),/새로운 언어 만나기/);assert.match(go('languages'),/TEACHER STUDIO/);
 }finally{globalThis.fetch=savedFetch;globalThis.setInterval=savedInterval;}
});


test('half-hour grid keeps unavailable cells and handles bookings of either lesson length',()=>{
 assert.equal(halfHourTimes.length,48);assert.equal(halfHourTimes[47],'23:30');
 const slots=[{id:'free',date:tomorrow,time:'12:00',duration:25},{id:'held',date:tomorrow,time:'13:00',duration:50,booked:true}];
 assert.equal(timeCell(slots,tomorrow,'12:00',25).slot.id,'free');assert.equal(timeCell(slots,tomorrow,'13:30',25).kind,'occupied');assert.equal(timeCell(slots,tomorrow,'14:30',25).kind,'unavailable');
});
test('teacher batch schedule is authorized, grid-aligned and atomic on overlaps',async()=>{
 const {call,sql}=setup();await call('mentor');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 const count=()=>sql.prepare('SELECT count(*) AS n FROM slots').get().n,before=count();
 const times=[{date:tomorrow,time:'08:00'},{date:tomorrow,time:'08:30'}];
 assert.equal((await call('learner','slot.batch',{teacher:'linh',duration:25,times})).status,403);
 assert.equal((await call('mentor','slot.batch',{teacher:'mai',duration:25,times})).status,403);
 assert.equal((await call('mentor','slot.batch',{duration:50,times})).status,409);assert.equal(count(),before);
 assert.equal((await call('mentor','slot.batch',{duration:25,times:[{date:tomorrow,time:'08:10'}]})).status,400);
 assert.equal((await call('mentor','slot.add',{date:tomorrow,time:'08:10',duration:25})).status,400);
 assert.equal((await call('mentor','slot.batch',{duration:25,times})).status,200);assert.equal(count(),before+2);
 assert.equal((await call('mentor','slot.batch',{duration:25,times:[{date:tomorrow,time:'09:00'},{date:tomorrow,time:'10:00'}]})).status,409);assert.equal(count(),before+2);
});
test('prototype cleanup cancels non-grid bookings once and keeps aligned bookings',async()=>{
 const {call,sql,env}=setup();await call('learner','profile.complete',{name:'학습자'});
 const aligned=(await call('learner','booking.request',{teacher:'linh',type:'free',slot:'linh-'+tomorrow+'-10:00',language:'vi'})).data.bookingId;
 const odd=insertSlot(sql,'linh','14:40');
 sql.prepare('INSERT INTO bookings(id,user_id,teacher_id,language,type,slot_id,duration,created_at) VALUES (?,?,?,?,?,?,?,?)').run('old-demo','learner','linh','vi','free',odd,25,new Date().toISOString());
 sql.prepare('DELETE FROM settings WHERE key=?').run('timetable-half-hour-v1');
 await normalizePrototypeTimetable({...env.DB});
 assert.equal(sql.prepare('SELECT status FROM bookings WHERE id=?').get('old-demo').status,'cancelled');
 assert.equal(sql.prepare('SELECT status FROM bookings WHERE id=?').get(aligned).status,'requested');
 assert.equal(sql.prepare("SELECT count(*) AS n FROM notifications WHERE id LIKE 'grid-cancel:%'").get().n,1);
 await normalizePrototypeTimetable({...env.DB});assert.equal(sql.prepare("SELECT count(*) AS n FROM notifications WHERE id LIKE 'grid-cancel:%'").get().n,1);
});
test('email task is disabled without company setup, private, and deduplicated for both participants',async()=>{
 const token='test-secret-token-with-more-than-32-characters';
 assert.deepEqual(await runLessonEmails({}),{enabled:false,sent:0,failed:0});
 assert.equal((await handleLessonEmailTask(new Request('https://app.test/api/tasks/lesson-reminders',{method:'POST'}),{LESSON_REMINDER_TOKEN:token})).status,401);
 const {call,sql,env}=setup({RESEND_API_KEY:'test-only',LESSON_MAIL_FROM:'Welcome <test@example.com>',LESSON_REMINDER_TOKEN:token,LESSON_SITE_URL:'https://app.test'});
 await call('learner','profile.complete',{name:'학습자'});await call('mentor');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 const bid=(await call('learner','booking.request',{teacher:'linh',type:'free',slot:'linh-'+tomorrow+'-10:00',language:'vi'})).data.bookingId;await call('mentor','booking.confirm',{id:bid});
 const now=new Date(tomorrow+'T09:30:00+09:00'),sent=[];
 const fetcher=async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');sent.push(JSON.parse(options.body));assert.ok(options.headers['Idempotency-Key']);return Response.json({id:'message-'+sent.length});};
 assert.equal((await runLessonEmails(env,{now,fetcher})).sent,2);assert.equal(sent.length,2);assert.notEqual(sent[0].to[0],sent[1].to[0]);
 assert.ok(sent.every(message=>message.to.length===1&&message.text.includes('한국시간')));
 assert.equal((await runLessonEmails(env,{now,fetcher})).sent,0);assert.equal(sent.length,2);
 sql.prepare('UPDATE bookings SET status=? WHERE id=?').run('cancelled',bid);
 sql.prepare("DELETE FROM settings WHERE key LIKE 'lesson-mail:%'").run();
 assert.equal((await runLessonEmails(env,{now,fetcher})).sent,0);assert.equal(sent.length,2);
});


const validTeacherApplication={name:'새 선생님',country:'네팔',contactEmail:'teacher-contact@example.com',phone:'+82 10-1234-5678',teachingLanguages:['vi','zh'],types:['free','book'],level:['초급','중급'],intro:'언어와 문화 이야기를 나누고 싶습니다.',spoken:'베트남어 · 중국어',experience:'문화 수업 경력',koreanLevel:'일상 대화',consent:true,operatorNote:'확인 부탁드립니다.'};
test('teacher self-registration is private, requires review, and creates a linked private profile only on approval',async()=>{
 const {call}=setup();
 assert.equal((await call(null,'teacher-application.submit',validTeacherApplication)).status,401);
 assert.equal((await call('applicant','teacher-application.submit',{...validTeacherApplication,phone:'bad'})).status,400);
 assert.equal((await call('applicant','teacher-application.submit',{...validTeacherApplication,consent:false})).status,400);
 assert.equal((await call('applicant','teacher-application.submit',{...validTeacherApplication,teachingLanguages:['forged']})).status,400);
 const result=await call('applicant','teacher-application.submit',{...validTeacherApplication,userId:'owner',role:'admin',published:true});
 assert.equal(result.status,200);assert.equal(result.data.profile.role,'student');assert.equal(result.data.profile.profileCompleted,1);assert.equal(result.data.teacherApplication.userId,'applicant');assert.equal(result.data.teacherApplication.status,'pending');
 assert.equal((await call('applicant','slot.add',{date:tomorrow,time:'08:00'})).status,403);
 assert.equal((await call('applicant','teacher-application.approve',{userId:'applicant',revision:result.data.teacherApplication.revision})).status,403);
 for(const who of [null,'other']){const state=(await call(who)).data;assert.equal(state.teacherApplication,null);assert.deepEqual(state.teacherApplications,[]);assert.ok(!JSON.stringify(state).includes('teacher-contact@example.com'));}
 let admin=(await call('owner')).data,application=admin.teacherApplications[0];assert.equal(application.contactEmail,'teacher-contact@example.com');
 assert.equal((await call('owner','teacher-application.revise',{userId:'applicant',revision:application.revision,feedback:'경력을 보완해 주세요.'})).status,200);
 const revised=(await call('applicant')).data.teacherApplication;assert.equal(revised.status,'revision');assert.match(revised.feedback,/경력/);
 const pending=await call('applicant','teacher-application.submit',{...validTeacherApplication,revision:revised.revision,experience:'보완한 수업 경력'});assert.equal(pending.status,200);
 assert.equal((await call('owner','teacher-application.approve',{userId:'applicant',revision:application.revision})).status,409);
 application=pending.data.teacherApplication;
 const approved=await call('owner','teacher-application.approve',{userId:'applicant',revision:application.revision});assert.equal(approved.status,200);
 const member=(await call('applicant')).data;assert.equal(member.profile.role,'teacher');assert.equal(member.teacherApplication.status,'approved');assert.equal(member.profile.teacherId,member.teacherApplication.teacherId);
 const profile=member.teacherDirectory.find(t=>t.id===member.profile.teacherId);assert.equal(profile.published,false);assert.deepEqual(profile.teachingLanguages,['vi','zh']);assert.equal(profile.contactEmail,undefined);assert.equal(profile.phone,undefined);assert.equal(profile.operatorNote,undefined);
 assert.ok(!(await call()).data.teacherDirectory.some(t=>t.id===profile.id));assert.ok(member.notifications.some(n=>n.title.includes('강사 등록이 승인')));
 assert.equal((await call('applicant','teacher-application.submit',validTeacherApplication)).status,403);
});
test('approval reuses the exact existing teacher profile, rejects competing approval and cannot steal a linked profile',async()=>{
 const {call,sql}=setup();await call('staff');await call('owner','member.role',{id:'staff',role:'admin'});
 const application=(await call('existing','teacher-application.submit',{...validTeacherApplication,name:' 린 ',country:'베트남'})).data.teacherApplication;
 const before=sql.prepare("SELECT count(*) AS n FROM settings WHERE key LIKE 'teacherRecord:%'").get().n;
 const results=await Promise.all(['owner','staff'].map(who=>call(who,'teacher-application.approve',{userId:'existing',revision:application.revision})));
 assert.deepEqual(results.map(result=>result.status).sort(),[200,409]);
 assert.equal((await call('existing')).data.profile.teacherId,'linh');assert.equal(sql.prepare("SELECT count(*) AS n FROM settings WHERE key LIKE 'teacherRecord:%'").get().n,before);
 const duplicate=(await call('duplicate','teacher-application.submit',{...validTeacherApplication,name:'린',country:'베트남'})).data.teacherApplication;
 assert.equal((await call('owner','teacher-application.approve',{userId:'duplicate',revision:duplicate.revision})).status,409);assert.equal((await call('duplicate')).data.profile.role,'student');
 assert.equal(sql.prepare("SELECT count(*) AS n FROM settings WHERE key LIKE 'teacherRecord:%'").get().n,before);
});


test('teachers upload, replace and remove only their own photo, including private application profiles',async()=>{
 const {call}=setup();
 const application=(await call('photo-teacher','teacher-application.submit',validTeacherApplication)).data.teacherApplication;
 await call('owner','teacher-application.approve',{userId:'photo-teacher',revision:application.revision});
 const self=(await call('photo-teacher')).data.profile,id=self.teacherId;assert.ok(id.length>40);
 const payload={photoUpload:testJpeg,mediaApproved:true};
 assert.equal((await call('student','teacher.update',{id,...payload})).status,403);
 assert.equal((await call('photo-teacher','teacher.update',{id:'linh',...payload})).status,403);
 assert.equal((await call('photo-teacher','teacher.update',{photoUpload:testJpeg})).status,400);
 assert.equal((await call('photo-teacher','teacher.update',{...payload,removePhoto:true})).status,400);
 const saved=await call('photo-teacher','teacher.update',{...payload,padding:'x'.repeat(30000)},{path:'action?photo=1'});assert.equal(saved.status,200);
 const first=saved.data.teacherEdits[id].photo,path=first.replace('/api/','');
 assert.equal((await call('photo-teacher',null,{}, {path})).status,200);assert.equal((await call(null,null,{}, {path})).status,404);assert.equal((await call('student',null,{}, {path})).status,404);
 assert.equal(saved.data.teacherDirectory.find(t=>t.id===id).published,false);
 const replaced=await call('photo-teacher','teacher.update',payload);assert.equal(replaced.status,200);assert.notEqual(replaced.data.teacherEdits[id].photo,first);
 await call('owner','teacher.publish',{id,approved:true});assert.equal((await call(null,null,{}, {path})).status,200);
 const removed=await call('photo-teacher','teacher.update',{removePhoto:true});assert.equal(removed.status,200);assert.equal(removed.data.teacherEdits[id].photo,'');assert.equal((await call(null,null,{}, {path})).status,404);
 assert.equal((await call('photo-teacher','booking.request',{teacher:'linh',type:'free',slot:'linh-'+tomorrow+'-10:00',language:'vi'})).status,403);
});


test('coordination replies are private to participants, paginate, notify, and preserve closed history',async()=>{
 const {call,sql}=setup();await call('mentor');await call('other-teacher');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});await call('owner','member.role',{id:'other-teacher',role:'teacher',teacherId:'mai'});
 const state=(await call('learner','profile.complete',{name:'학습자'})).data,times=state.publicSlots.filter(slot=>slot.teacher==='linh').slice(0,2).map(slot=>slot.date+'T'+slot.time);
 const result=await call('learner','matching.request',{teacher:'linh',language:'vi',lesson:'free',times,level:'초급',purpose:'보낸 희망 일정 문의'}),id=result.data.matchingId;
 assert.ok(id);const route='coordination?id='+id;
 assert.equal((await call(null,null,{}, {path:route})).status,401);assert.equal((await call('stranger',null,{}, {path:route})).status,403);assert.equal((await call('other-teacher',null,{}, {path:route})).status,403);
 assert.equal((await call('stranger','matching.message',{id,body:'가짜 답장'})).status,403);
 assert.equal((await call('mentor','matching.message',{id,body:' '.repeat(3)})).status,400);
 assert.equal((await call('mentor','matching.message',{id,body:'x'.repeat(1501)})).status,400);
 assert.equal((await call('mentor','matching.message',{id,body:'두 번째 희망 시간에 가능해요.',senderId:'learner'})).status,200);
 const received=(await call('learner',null,{}, {path:route})).data;assert.equal(received.messages[0].senderRole,'강사');assert.equal(received.messages[0].mine,0);assert.equal(received.messages[0].body,'두 번째 희망 시간에 가능해요.');
 const learner=(await call('learner')).data;assert.ok(learner.notifications.some(n=>n.path==='requests/'+id&&n.title.includes('답장')));assert.equal(learner.matching.find(r=>r.id===id).lastMessage,'두 번째 희망 시간에 가능해요.');
 assert.ok(!JSON.stringify((await call('stranger')).data).includes('두 번째 희망 시간에 가능해요.'));
 assert.equal((await call('learner','matching.message',{id,body:'<script>일정 확인</script>'})).status,200);assert.equal((await call('owner',null,{}, {path:route})).status,200);
 const insert=sql.prepare('INSERT INTO coordination_messages(id,request_id,sender_id,body,created_at) VALUES (?,?,?,?,?)');for(let n=0;n<45;n++)insert.run('history-'+String(n).padStart(3,'0'),id,'learner','이전 답장 '+n,new Date(Date.now()+n*1000).toISOString());
 const latest=(await call('learner',null,{}, {path:route})).data;assert.equal(latest.messages.length,40);assert.equal(latest.hasMore,true);
 const previous=(await call('learner',null,{}, {path:route+'&before='+latest.messages[0].id})).data;assert.ok(previous.messages.length>0);assert.equal(previous.hasMore,false);assert.ok(previous.messages.every(old=>!latest.messages.some(next=>next.id===old.id)));
 await call('learner','matching.cancel',{id});assert.equal((await call('mentor','matching.message',{id,body:'종료 후 답장'})).status,409);assert.equal((await call('learner',null,{}, {path:route})).status,200);
 await call('owner','member.role',{id:'mentor',role:'student'});assert.equal((await call('mentor',null,{}, {path:route})).status,403);
});

test('half-hour availability offers both lengths, protects bookings atomically, and stays private',async()=>{
 const {call,sql}=setup();await call('owner');await call('mentor');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});await call('learner','profile.complete',{name:'학습자'});await call('second','profile.complete',{name:'둘째'});
 const times=['08:00','08:30','09:00','22:00','23:30'].map(time=>({date:tomorrow,time}));
 assert.equal((await call('learner','availability.blocks.save',{teacher:'linh',times})).status,403);
 assert.equal((await call('mentor','availability.blocks.save',{teacher:'wei',times})).status,403);
 assert.equal((await call('mentor','availability.blocks.save',{times:[{date:tomorrow,time:'08:15'}]})).status,400);
 assert.equal((await call('mentor','availability.blocks.save',{times})).status,200);
 const state=(await call('learner')).data;assert.equal(state.availabilityBlocks.length,0);
 const slots=state.slots.filter(s=>s.teacher==='linh'&&s.id.startsWith('availability:'));
 const long=slots.find(s=>s.time==='08:00'&&s.duration===50),short=slots.find(s=>s.time==='08:30'&&s.duration===25);assert.ok(long&&short);assert.ok(!slots.some(s=>s.time==='22:00'&&s.duration===50));assert.ok(!slots.some(s=>s.time==='23:30'&&s.duration===50));assert.ok(slots.some(s=>s.time==='23:30'&&s.duration===25));
 const [a,b]=await Promise.all([call('learner','booking.request',{teacher:'linh',type:'free',slot:long.id}),call('second','booking.request',{teacher:'linh',type:'free',slot:short.id})]);assert.deepEqual([a.status,b.status].sort(),[200,409]);
 const winner=a.status===200?'learner':'second',booking=(a.status===200?a:b).data.bookingId;
 const block=(await call('mentor')).data.availabilityBlocks.find(x=>x.time==='08:30');assert.equal((await call('mentor','availability.blocks.remove',{id:block.id})).status,409);
 assert.throws(()=>sql.prepare('DELETE FROM availability_blocks WHERE id=?').run(block.id),/overlapping_booking/);
 assert.equal((await call(winner,'booking.cancel',{id:booking})).status,200);
 assert.ok((await call('learner')).data.slots.some(s=>s.id===long.id&&!s.booked));
 const later=await call('second','booking.request',{teacher:'linh',type:'free',slot:long.id});assert.equal(later.status,200);await call('second','booking.cancel',{id:later.data.bookingId});
 assert.equal((await call('mentor','availability.blocks.remove',{id:block.id})).status,200);
 assert.equal((await call('learner','booking.request',{teacher:'linh',type:'free',slot:long.id})).status,409);
 const count=sql.prepare('SELECT count(*) n FROM availability_blocks').get().n;
 assert.equal((await call('mentor','availability.blocks.save',{times:[{date:tomorrow,time:'07:00'},{date:tomorrow,time:'08:00'}]})).status,409);assert.equal(sql.prepare('SELECT count(*) n FROM availability_blocks').get().n,count);
 assert.equal((await call('owner','availability.blocks.remove',{teacher:'wei',id:block.id})).status,404);
});

test('withdrawal requires self confirmation, removes private data and requires explicit rejoining',async()=>{
 const {call,sql}=setup();
 await call('learner','profile.complete',{name:'탈퇴 테스트',phone:'01012345678',country:'대한민국'});
 await call('mentor');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 await call('learner','message.send',{teacher:'linh',body:'삭제할 비공개 메시지'});
 await call('learner','matching.request',{teacher:'linh',language:'vi',lesson:'free',times:[tomorrow+'T10:00'],level:'초급',purpose:'삭제할 문의'});
 assert.equal((await call(null,'account.withdraw',{confirmation:'withdraw'})).status,401);
 assert.equal((await call('learner','account.withdraw')).status,400);
 assert.equal((await call('learner','account.withdraw',{confirmation:'withdraw',id:'mentor'})).status,403);
 assert.equal((await call('owner','account.withdraw',{confirmation:'withdraw'})).status,409);
 const result=await call('learner','account.withdraw',{confirmation:'withdraw'});assert.equal(result.status,200);assert.equal(result.data.withdrawn,true);
 assert.equal(sql.prepare("SELECT count(*) n FROM profiles WHERE id='learner'").get().n,0);
 assert.equal(sql.prepare('SELECT count(*) n FROM messages').get().n,0);
 assert.equal(sql.prepare('SELECT count(*) n FROM matching_requests').get().n,0);
 const after=await call('learner');assert.equal(after.data.profile,null);assert.equal(after.data.accountWithdrawn,true);
 assert.equal((await call('learner','profile.update',{name:'다시'})).status,401);
 assert.equal((await call('learner','account.rejoin')).status,400);
 assert.equal((await call('learner','account.rejoin',{confirmation:'rejoin'})).status,200);
 const fresh=(await call('learner')).data;assert.equal(fresh.profile.phone,'');assert.equal(fresh.profile.profileCompleted,0);assert.equal(fresh.accountWithdrawn,false);
});

test('withdrawal blocks upcoming lessons and anonymizes finished learner history',async()=>{
 const {call,sql}=setup();await call('learner','profile.complete',{name:'개인 이름'});
 const booked=await call('learner','booking.request',{teacher:'linh',type:'free',language:'vi',slot:'linh-'+tomorrow+'-10:00',note:'개인적인 내용'});
 assert.equal(booked.status,200);assert.equal((await call('learner','account.withdraw',{confirmation:'withdraw'})).status,409);
 sql.prepare("UPDATE bookings SET status='completed' WHERE id=?").run(booked.data.bookingId);
 const result=await call('learner','account.withdraw',{confirmation:'withdraw'});assert.equal(result.status,200);
 const row=sql.prepare('SELECT b.user_id,b.note,p.name,p.email FROM bookings b JOIN profiles p ON p.id=b.user_id WHERE b.id=?').get(booked.data.bookingId);
 assert.match(row.user_id,/^withdrawn:/);assert.equal(row.name,'탈퇴한 회원');assert.equal(row.email,'');assert.equal(row.note,'');
 assert.equal((await call('owner')).data.accounts.some(account=>account.role==='withdrawn'),false);
});

test('teachers cannot withdraw through the account endpoint',async()=>{
 const {call,sql}=setup();await call('mentor');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 assert.equal((await call('mentor','account.withdraw',{confirmation:'withdraw'})).status,403);
 assert.equal(sql.prepare("SELECT role FROM profiles WHERE id='mentor'").get().role,'teacher');
 assert.equal(JSON.parse(sql.prepare("SELECT value FROM settings WHERE key='teacherRecord:linh'").get().value).published,true);
});

test('a booking arriving during withdrawal atomically prevents account deletion',async()=>{
 const {call,sql,env}=setup();await call('learner','profile.complete',{name:'계정 유지'});
 const batch=env.DB.batch.bind(env.DB);let injected=false;
 env.DB.batch=async statements=>{
  if(!injected&&statements.some(statement=>statement.q.includes('UPDATE profiles SET name=CASE'))){
   injected=true;sql.prepare("INSERT INTO bookings(id,user_id,teacher_id,language,type,slot_id,duration,created_at) VALUES ('racing','learner','linh','vi','free',?,25,?)").run('linh-'+tomorrow+'-10:00',new Date().toISOString());
  }return batch(statements);
 };
 assert.equal((await call('learner','account.withdraw',{confirmation:'withdraw'})).status,409);
 assert.equal(sql.prepare("SELECT name FROM profiles WHERE id='learner'").get().name,'계정 유지');
 assert.equal(sql.prepare("SELECT count(*) n FROM settings WHERE key='withdrawnAccount:learner'").get().n,0);
});

test('teachers manage their own background and private images stay protected',async()=>{
 const {call,sql}=setup();
 await call('mentor');await call('other');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 assert.equal((await call('student','teacher.update',{backgroundUpload:testJpeg,mediaApproved:true})).status,403);
 assert.equal((await call('mentor','teacher.update',{id:'mai',backgroundUpload:testJpeg,mediaApproved:true})).status,403);
 assert.equal((await call('mentor','teacher.update',{backgroundUpload:testJpeg})).status,400);
 assert.equal((await call('mentor','teacher.update',{backgroundUpload:'not a jpeg',mediaApproved:true})).status,400);
 assert.equal((await call('mentor','teacher.update',{backgroundUpload:testJpeg,removeBackground:true,mediaApproved:true})).status,400);
 const saved=await call('mentor','teacher.update',{backgroundUpload:testJpeg,photoUpload:testJpeg,mediaApproved:true,padding:'x'.repeat(260000)},{path:'action?photo=1'});
 assert.equal(saved.status,200);const first=saved.data.teacherEdits.linh.background;assert.match(first,/^\/api\/teacher-background\?id=linh&v=/);
 assert.equal((await call(null,null,{}, {path:first.replace('/api/','')})).status,200);
 assert.equal(saved.data.teacherEdits.linh.photo.startsWith('/api/teacher-photo?'),true);
 assert.equal((await call('owner','teacher.hide',{id:'linh'})).status,200);
 assert.equal((await call(null,null,{}, {path:first.replace('/api/','')})).status,404);
 assert.equal((await call('other',null,{}, {path:first.replace('/api/','')})).status,404);
 assert.equal((await call('mentor',null,{}, {path:first.replace('/api/','')})).status,200);
 assert.equal((await call('owner',null,{}, {path:first.replace('/api/','')})).status,200);
 const replaced=await call('mentor','teacher.update',{backgroundUpload:testJpeg,mediaApproved:true});assert.equal(replaced.status,200);assert.notEqual(replaced.data.teacherEdits.linh.background,first);
 assert.equal((await call('mentor','teacher.update',{removeBackground:true})).status,200);
 assert.equal(sql.prepare("SELECT count(*) n FROM settings WHERE key='teacherBackground:linh'").get().n,0);
 assert.equal((await call('mentor',null,{}, {path:first.replace('/api/','')})).status,404);
 assert.ok((await call('mentor')).data.teacherEdits.linh.photo);
});

test('learning preferences are shared only with the matched teacher and active booking managers',async()=>{
 const {call,sql}=setup();await call('learner','profile.complete',{name:'매칭 학습자',phone:'01012345678'});
 const preferences={language:'vi',level:'basic',interests:['food','culture'],goal:'travel'};
 assert.equal((await call('learner','profile.learning',preferences)).status,200);
 await call('mentor');await call('unrelated');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});await call('owner','member.role',{id:'unrelated',role:'teacher',teacherId:'mai'});
 assert.equal(JSON.stringify((await call('mentor')).data).includes('매칭 학습자'),false);
 const response=await call('learner','booking.request',{teacher:'linh',type:'free',language:'vi',slot:'linh-'+tomorrow+'-10:00'});assert.equal(response.status,200);
 const bookingId=response.data.bookingId,get=async who=>(await call(who)).data.bookings.find(b=>b.id===bookingId);
 const pending=await get('mentor');assert.equal(pending.learner.name,'매칭 학습자');assert.deepEqual(pending.learner.preferences,preferences);
 assert.equal(JSON.stringify(pending.learner).includes('01012345678'),false);assert.equal(JSON.stringify(pending.learner).includes('@'),false);
 assert.equal((await get('learner')).learner,undefined);
 assert.equal(await get('unrelated'),undefined);assert.equal((await call(null)).data.bookings.length,0);
 assert.deepEqual((await get('owner')).learner.preferences,preferences);
 await call('mentor','meeting.update',{id:bookingId,url:'https://meet.google.com/abc-defg-hij'});assert.equal((await call('mentor','booking.confirm',{id:bookingId})).status,200);
 assert.equal((await get('mentor')).learner.preferences.goal,'travel');
 await call('learner','profile.learning',{...preferences,goal:'exam'});assert.equal((await get('mentor')).learner.preferences.goal,'exam');
 for(const status of ['cancelled','completed','declined','expired']){
  sql.prepare('UPDATE bookings SET status=? WHERE id=?').run(status,bookingId);assert.equal((await get('mentor')).learner,undefined);
 }
});

test('matched learners without preferences have an explicit empty state',async()=>{
 const {call}=setup();await call('learner','profile.complete',{name:'처음 온 학습자'});await call('mentor');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 const response=await call('learner','booking.request',{teacher:'linh',type:'free',language:'vi',slot:'linh-'+tomorrow+'-10:00'});
 const booking=(await call('mentor')).data.bookings.find(b=>b.id===response.data.bookingId);
 assert.equal(booking.learner.name,'처음 온 학습자');assert.equal(booking.learner.preferences,null);
});

test('50 minute selection needs consecutive half-hour coverage and highlights its entire hour',async()=>{
 const {call,sql}=setup();sql.prepare("DELETE FROM slots WHERE teacher_id='linh'").run();await call('mentor');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});await call('learner','profile.complete',{name:'학습자'});
 await call('mentor','availability.blocks.save',{times:['13:00','13:30','14:00'].map(time=>({date:tomorrow,time}))});
 const state=(await call('learner')).data,slots=state.slots.filter(s=>s.teacher==='linh');
 assert.ok(timeCell(slots,tomorrow,'14:00',25).slot);
 assert.equal(timeCell(slots,tomorrow,'14:00',50).kind,'continuation');
 assert.equal((await call('learner','booking.request',{teacher:'linh',type:'free',slot:'availability:linh:'+tomorrow+':14:00:50'})).status,409);
 const long=timeCell(slots,tomorrow,'13:30',50).slot;assert.ok(long);
 assert.deepEqual(halfHourTimes.filter(time=>selectedTimeCell(long,tomorrow,time)),['13:30','14:00']);
 assert.deepEqual(halfHourTimes.filter(time=>selectedTimeCell({...long,duration:25},tomorrow,time)),['13:30']);
 assert.equal(selectedTimeCell(long,'2099-01-01','13:30'),false);
 assert.equal(timeCell(slots.filter(s=>!(s.time==='14:00'&&s.duration===25)),tomorrow,'13:30',50).kind,'continuation');
 const booked=await call('learner','booking.request',{teacher:'linh',type:'free',slot:long.id});assert.equal(booked.status,200);assert.equal(booked.data.bookings.find(b=>b.id===booked.data.bookingId).duration,50);
 const clash=[{id:'open',date:tomorrow,time:'12:00',duration:50},{id:'taken',date:tomorrow,time:'12:30',duration:25,booked:true}];
 assert.equal(timeCell(clash,tomorrow,'12:00',50).kind,'continuation');
});

test('compact booking and message responses preserve authorization and committed records',async()=>{
 const {call,sql}=setup();await call('learner','profile.complete',{name:'학습자'});await call('mentor');await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 const compact={path:'action?compact=1'},payload={teacher:'linh',type:'free',language:'vi',slot:'linh-'+tomorrow+'-10:00'};
 assert.equal((await call(null,'booking.request',payload,compact)).status,401);
 const result=await call('learner','booking.request',payload,compact);assert.equal(result.status,200);assert.equal(result.data.compactUpdate,'booking');assert.equal(result.data.booking.status,'requested');assert.equal(result.data.booking.user,'learner');assert.equal(result.data.booking.meeting,'');assert.equal(result.data.accounts,undefined);assert.equal(result.data.catalogBooks,undefined);
 assert.equal((await call('learner','booking.request',payload,compact)).status,409);
 const full=(await call('learner')).data;assert.ok(full.bookings.some(b=>b.id===result.data.bookingId));assert.ok(JSON.stringify(result.data).length<JSON.stringify(full).length);
 const sent=await call('learner','message.send',{teacher:'linh',body:'빠른 전송 확인'},compact);assert.equal(sent.status,200);assert.equal(sent.data.compactUpdate,'message');assert.equal(sent.data.chat.messages.at(-1).body,'빠른 전송 확인');assert.ok(sent.data.chat.messages.at(-1).mine);assert.equal(sent.data.conversations[0].id,sent.data.conversationId);assert.equal(sent.data.accounts,undefined);
 assert.equal((await call('stranger','message.send',{id:sent.data.conversationId,body:'접근 금지'},compact)).status,403);
 assert.equal(sql.prepare('SELECT count(*) n FROM messages').get().n,1);
 assert.ok((await call('mentor')).data.notifications.some(n=>n.title==='새 메시지가 도착했어요.'));
});

test('refresh reads booking schedules in one query regardless of booking count',async()=>{
 const {call,sql,env}=setup();await call('owner');await call('learner','profile.complete',{name:'학습자'});
 const original=env.DB;let reads=0;env.DB={...original,prepare(query){if(/^SELECT/i.test(query.trim()))reads++;return original.prepare(query);}};
 reads=0;await call('owner');const baseline=reads;
 for(let i=0;i<25;i++){
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()-(i+2)*86400000));
  const slot=insertSlot(sql,'linh','09:00',date);
  sql.prepare("INSERT INTO bookings(id,user_id,teacher_id,language,type,slot_id,status,duration,created_at) VALUES (?,?,?,?,?,?,?,?,?)").run('history-'+i,'learner','linh','vi','free',slot,'completed',25,new Date().toISOString());
 }
 reads=0;const result=await call('owner');assert.equal(result.data.bookings.length,25);assert.ok(reads<=baseline+2,`reads grew from ${baseline} to ${reads}`);assert.ok(result.data.bookings.every(b=>b.date&&b.time==='09:00'));
});


test('assigned teacher starts a private booking conversation and reuses it for replies',async()=>{
 const {call,sql}=setup();
 for(const uid of ['learner','mentor','other','owner'])await call(uid,'profile.complete',{name:uid,phone:''});
 await call('owner','member.role',{id:'mentor',role:'teacher',teacherId:'linh'});
 await call('owner','member.role',{id:'other',role:'teacher',teacherId:'mai'});
 const slot=(await call('learner')).data.slots.find(s=>s.teacher==='linh');
 const booking=(await call('learner','booking.request',{teacher:'linh',language:'vi',type:'free',slot:slot.id})).data.bookingId;
 await call('mentor','booking.confirm',{id:booking});
 const compact={path:'action?compact=1'};
 for(const uid of ['learner','other','owner'])assert.equal((await call(uid,'message.booking',{id:booking},compact)).status,403);
 assert.equal((await call(null,'message.booking',{id:booking},compact)).status,401);
 const opened=await call('mentor','message.booking',{id:booking},compact);
 assert.equal(opened.status,200);assert.equal(opened.data.compactUpdate,'message');
 const cid=opened.data.conversationId;assert.ok(cid);assert.deepEqual(opened.data.chat.messages,[]);
 assert.equal(opened.data.conversations.find(c=>c.id===cid).learnerName,'learner');
 assert.equal((await call('mentor','message.booking',{id:booking},compact)).data.conversationId,cid);
 assert.equal(sql.prepare('SELECT count(*) n FROM conversations').get().n,1);
 assert.equal((await call('mentor','message.send',{id:cid,body:'수업 준비 안내입니다.'},compact)).status,200);
 const inbox=(await call('learner')).data.conversations;assert.equal(inbox.find(c=>c.id===cid).unread,1);
 assert.equal((await call('learner','message.send',{id:cid,body:'확인했습니다.'},compact)).status,200);
 assert.equal((await call('other',null,{}, {path:'chat?id='+cid})).status,403);
 await call('owner','member.role',{id:'mentor',role:'student'});
 assert.equal((await call('mentor','message.booking',{id:booking},compact)).status,403);
});


test('booking requires three hours notice, accepts same-day boundary and preserves existing bookings',async()=>{
 const saved=Date.now;const fixed=Date.parse('2031-05-15T09:00:00+09:00');Date.now=()=>fixed;
 try{
  const {call,sql}=setup();await call('learner','profile.complete',{name:'학습자'});
  const sameDay='2031-05-15';
  const make=(time)=>insertSlot(sql,'linh',time,sameDay);
  const tooSoon=make('11:30'),boundary=make('12:00');
  assert.equal((await call('learner','booking.request',{teacher:'linh',language:'vi',type:'free',slot:tooSoon})).status,409);
  const accepted=await call('learner','booking.request',{teacher:'linh',language:'vi',type:'free',slot:boundary});assert.equal(accepted.status,200);
  Date.now=()=>fixed+1;
  await call('other','profile.complete',{name:'other'});
  assert.equal((await call('other','booking.request',{teacher:'linh',language:'vi',type:'free',slot:boundary})).status,409);
  assert.equal(sql.prepare('SELECT status FROM bookings WHERE id=?').get(accepted.data.bookingId).status,'requested');
 }finally{Date.now=saved;}
});


test('learning survey creates one private recommendation message, refreshes on changes and hides private teachers',async()=>{
 const {call,sql}=setup();await call('learner','profile.complete',{name:'학습자'});
 const prefs={language:'vi',level:'beginner',interests:['culture','travel'],goal:'travel'};
 let result=await call('learner','profile.learning',prefs);assert.equal(result.status,200);
 let rec=result.data.teacherRecommendations;assert.ok(rec);assert.ok(rec.teacherIds.length<=3);assert.ok(rec.teacherIds.includes('linh'));assert.equal(rec.read,false);
 const key='teacherRecommendations:learner',stored=sql.prepare('SELECT value FROM settings WHERE key=?').get(key).value;
 assert.equal(result.data.notifications.filter(n=>n.path==='messages/welcome-recommendations').length,1);
 assert.equal((await call('stranger')).data.teacherRecommendations,null);assert.equal((await call('owner')).data.teacherRecommendations,null);
 assert.equal((await call('owner','recommendations.read')).status,403);
 result=await call('learner','recommendations.read');assert.equal(result.data.teacherRecommendations.read,true);
 result=await call('learner','profile.learning',{...prefs,interests:['travel','culture']});assert.equal(result.data.teacherRecommendations.read,true);assert.equal(result.data.notifications.filter(n=>n.path==='messages/welcome-recommendations').length,1);
 const hidden=rec.teacherIds[0];await call('owner','teacher.hide',{id:hidden});assert.equal((await call('learner')).data.teacherRecommendations.teacherIds.includes(hidden),false);
 result=await call('learner','profile.learning',{...prefs,language:'zh'});assert.equal(result.data.teacherRecommendations.read,false);assert.deepEqual(result.data.teacherRecommendations.teacherIds,['wei']);
 assert.equal(result.data.notifications.filter(n=>n.path==='messages/welcome-recommendations').length,1);
 result=await call('learner','profile.learning',{...prefs,language:'vi',level:'advanced'});assert.deepEqual(result.data.teacherRecommendations.teacherIds,[]);
 assert.equal((await call('learner','account.withdraw',{confirmation:'withdraw'})).status,200);assert.equal(sql.prepare('SELECT value FROM settings WHERE key=?').get(key),undefined);
});
