import '../public/ui-content-english.js';
import {languages} from '../public/data.js';
import {languageGuide} from '../public/language-catalog.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {makeLessonAlerts} from '../public/lesson-alerts.js';import {setLocale,translateUiText} from '../public/ui-locale.js';
test('English UI translates labels and counts without changing unfamiliar content',()=>{setLocale('en');assert.equal(translateUiText('수업 예약'),'Book a lesson');assert.equal(translateUiText(' 3명의 선생님 '),' 3 teachers ');assert.equal(translateUiText('린 선생님'),'Teacher 린');assert.equal(translateUiText('태국어, 함께 이야기할 선생님'),'Thai teachers to talk with');assert.equal(translateUiText('제가 쓴 개인 메시지'),'제가 쓴 개인 메시지');setLocale('ko');assert.equal(translateUiText('수업 예약'),'수업 예약');});
test('lesson reminder persists after ten seconds and read state, updates at start, and clears at end or cancellation',()=>{
 const saved={document:globalThis.document,sessionStorage:globalThis.sessionStorage,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,now:Date.now};let now=1_800_000_000_000,timers=[];const node={innerHTML:''};Date.now=()=>now;globalThis.document={hidden:false,querySelector:s=>s==='#lesson-alert'?node:null};globalThis.sessionStorage={getItem:()=>null,setItem(){}};globalThis.setTimeout=(fn,ms)=>{timers.push({fn,ms});return 1;};globalThis.clearTimeout=()=>{};
 try{const notice={id:'n',userId:'u',banner:'start',read:true,title:'곧 수업이 시작돼요',text:'10:00 KST',path:'my/b',lessonStart:new Date(now+9*60000).toISOString(),lessonEnd:new Date(now+34*60000).toISOString(),lessonMeeting:'https://meet.google.com/abc-defg-hij'},data={profile:{id:'u'},notifications:[notice]},alerts=makeLessonAlerts({state:()=>data,esc:x=>String(x??''),icon:()=>''});alerts.sync();assert.ok(node.innerHTML.includes('수업 참여'));assert.ok(timers.length>0);assert.ok(timers.every(t=>t.ms>10000));now+=11000;alerts.sync();assert.ok(node.innerHTML.includes('곧 시작'));now+=9*60000;alerts.sync();assert.ok(node.innerHTML.includes('시작됐어요'));data.notifications=[];alerts.sync();assert.equal(node.innerHTML,'');data.notifications=[notice];alerts.sync();assert.ok(node.innerHTML);now+=26*60000;alerts.sync();assert.equal(node.innerHTML,'');now-=26*60000;data.profile={id:'other'};alerts.sync();assert.equal(node.innerHTML,'');}
 finally{for(const [key,value] of Object.entries(saved))if(key==='now')Date.now=value;else if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});

test('public language guide paragraphs and teacher introductions have English translations',()=>{
 setLocale('en');
 for(const language of languages){
  const paragraphs=[...languageGuide(language,x=>x).matchAll(/<p>(.*?)<\/p>/g)].map(m=>m[1]);
  for(const original of paragraphs)assert.doesNotMatch(translateUiText(original),/[가-힣]/,language.id);
 }
 assert.equal(translateUiText('온두라스'),'Honduras');assert.equal(translateUiText('볼리비아'),'Bolivia');
 const intro='모로코의 생활문화와 전통을 체험 활동으로 소개합니다.';
 assert.doesNotMatch(translateUiText(intro),/[가-힣]/);
 assert.equal(translateUiText('새로 작성한 개인 소개입니다.'),'새로 작성한 개인 소개입니다.');
 setLocale('ko');assert.equal(translateUiText(intro),intro);
});

test('notification labels, dynamic counts, system messages and footer translate to English',()=>{
 setLocale('en');
 for(const value of ['수업·예약','읽지 않음 12','모두 읽음','수업이 미참석으로 기록됐어요.','내 수업에서 상태를 확인해 주세요.','새 일정 조율 문의가 도착했어요','일정 조율에서 희망 시간과 문의 내용을 확인해 주세요.','새 수업 예약 신청이 들어왔어요','배움 둘러보기','다문화 동화책','서로 다른 언어, 함께 머무는 배움.','당신의 이야기를 환영합니다.','2026-11-30 06:30 · 선생님 확인 후 확정됩니다.','2026-11-30 06:30 취소가 접수됐어요.'])assert.doesNotMatch(translateUiText(value),/[가-힣]/,value);
 setLocale('ko');assert.equal(translateUiText('읽지 않음 12'),'읽지 않음 12');
});

test('teacher profile facts translate language lists, cultural fields and career text',()=>{
 setLocale('en');
 assert.equal(translateUiText('일본어 · 한국어'),'Japanese · Korean');
 assert.equal(translateUiText('일본어 교육 · 글로벌 시민교육'),'Japanese-language teaching · Global citizenship education');
 assert.equal(translateUiText('초등학교 일본어 강의와 아시안허브 글로벌 시민교육 경험이 있습니다.'),'Has experience teaching Japanese in primary schools and global citizenship education at AsianHub.');
 assert.doesNotMatch(translateUiText('타갈로그어 · 영어 · 한국어'),/[가-힣]/);
 assert.doesNotMatch(translateUiText('이력서에서 확인한 활동 분야: 다문화 교육, 통번역'),/[가-힣]/);
 assert.equal(translateUiText('개인이 새롭게 작성한 경력 원문'),'개인이 새롭게 작성한 경력 원문');
 setLocale('ko');assert.equal(translateUiText('일본어 · 한국어'),'일본어 · 한국어');
});

test('start banners expire exactly ten minutes after start and stay hidden on return',()=>{
 const saved={document:globalThis.document,sessionStorage:globalThis.sessionStorage,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,now:Date.now};
 const start=1_800_000_000_000;let now=start-600000,lastTimer;const node={innerHTML:''};let dialog=false;
 Date.now=()=>now;globalThis.document={hidden:false,body:{classList:{remove(){},toggle(){}}},querySelector:s=>s==='#lesson-alert'?node:s==='dialog[open]'&&dialog?{}:null};globalThis.sessionStorage={getItem:()=>null,setItem(){}};globalThis.setTimeout=(fn,ms)=>{lastTimer={fn,ms};return 1;};globalThis.clearTimeout=()=>{};
 try{
  const notice={id:'n',userId:'u',banner:'start',lessonStart:new Date(start).toISOString(),lessonEnd:new Date(start+50*60000).toISOString(),lessonMeeting:'https://meet.google.com/abc-defg-hij',text:'수업',path:'my/b'},state={profile:{id:'u'},notifications:[notice]},build=()=>makeLessonAlerts({state:()=>state,esc:x=>String(x??''),icon:()=>''});
  let alerts=build();alerts.sync();assert.match(node.innerHTML,/곧 시작/);assert.equal(lastTimer.ms,600000);
  now=start;lastTimer.fn();assert.match(node.innerHTML,/시작됐어요/);assert.equal(lastTimer.ms,600000);
  now=start+599999;alerts.sync();assert.ok(node.innerHTML);
  dialog=true;now=start+600000;lastTimer.fn();assert.equal(node.innerHTML,'');
  dialog=false;alerts=build();alerts.sync();assert.equal(node.innerHTML,'');
  now=start+9*60000;alerts=build();alerts.sync();assert.ok(node.innerHTML);assert.equal(lastTimer.ms,60000);
  now=start+50*60000;alerts.sync();assert.equal(node.innerHTML,'');
 }finally{for(const [key,value] of Object.entries(saved))if(key==='now')Date.now=value;else if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});
