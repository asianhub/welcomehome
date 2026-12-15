import {hasBookingNotice} from './booking-policy.js';
export {hasBookingNotice} from './booking-policy.js';
import {getLocale} from './ui-locale.js';
import {languages as builtInLanguages} from './data.js';

export const STORAGE_KEY='asianhub-draft-v3',SESSION_KEY='server-session';
export const now=()=>new Date(),uid=()=>crypto.randomUUID();
export const localDate=(date=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export function nextDates(count=8){return Array.from({length:count},(_,i)=>localDate(new Date(Date.now()+(i+1)*86400000)));}
export const startsAt=s=>new Date(`${s.date}T${s.time}:00+09:00`);
export const formatDate=d=>new Intl.DateTimeFormat(getLocale()==='en'?'en-GB':'ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short'}).format(new Date(d+'T00:00:00+09:00'));
let db={accounts:[],slots:[],bookings:[],materials:[],benefits:[],referrals:[],notifications:[],teacherEdits:{},bookEnabled:{},enabled:['vi','zh','ru','mn'],duration:25,draft:null,profile:null};
try{db.draft=JSON.parse(localStorage.getItem(STORAGE_KEY));}catch{}
export const state=()=>db,user=()=>db.profile;
export const languageCatalog=()=>db.languageCatalog||builtInLanguages;
export async function lookupLanguage(name){
 const response=await fetch('/api/action',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'language.lookup',name})});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'언어 정보를 찾지 못했어요.');
 return data.languageDraft;
}
export function persist(){try{if(db.draft)localStorage.setItem(STORAGE_KEY,JSON.stringify(db.draft));else localStorage.removeItem(STORAGE_KEY);}catch{}}
async function request(path,body){const r=await fetch(path,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw Error(data.error||'서버에 연결하지 못했어요.');if(data.compactUpdate==='message'){db={...db,conversations:data.conversations,conversationId:data.conversationId};return {...db,...data};}if(data.compactUpdate==='booking'){const b=data.booking,start=+startsAt(b),end=start+b.duration*60000;db={...db,bookingId:b.id,bookings:[b,...db.bookings.filter(item=>item.id!==b.id)],slots:db.slots.map(slot=>{const from=+startsAt(slot),to=from+slot.duration*60000;return from<end&&to>start?{...slot,booked:slot.booked||slot.teacher===b.teacher,ownConflict:true}:slot;})};return {...db,...data};}const draft=db.draft;db=data.catalogUpdate?{...db,catalogBooks:data.catalogBooks}:{...data,draft};return db;}
export const reload=()=>request('/api/state'),start=reload;
let availabilityRequest=0;
export async function reloadAvailability(){
 const previous=db,sequence=++availabilityRequest;
 const response=await fetch('/api/state',{credentials:'same-origin',cache:'no-store'});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'최신 일정을 불러오지 못했어요.');
 // Do not overwrite an account change or booking action completed during this read.
 if(sequence!==availabilityRequest||db!==previous)return false;
 db={...db,slots:data.slots||[],publicSlots:data.publicSlots||[]};
 return true;
}

export async function reloadNotifications(){
 const previous=db;
 const response=await fetch('/api/notifications',{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw Error('알림을 불러오지 못했어요.');
 const {notifications}=await response.json();
 if(db===previous)db={...db,notifications};
}
export function action(action,p={}){
 const query=new URLSearchParams();
 if(['booking.request','message.send','message.booking'].includes(action))query.set('compact','1');
 if(p.preview)query.set('preview','1');
 else if(p.photoUpload||p.coverUpload||p.backgroundUpload)query.set('photo','1');
 if(['book.save','book.publication'].includes(action))query.set('catalog','1');
 return request('/api/action'+(query.size?'?'+query:''),{action,...p});
}
export function logout(){try{localStorage.removeItem(STORAGE_KEY);for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key?.startsWith('welcome-lesson-alerts:'))sessionStorage.removeItem(key);}}catch{}db.draft=null;location.assign('/signout-with-chatgpt?return_to=%2F');}
export const signinUrl=(path='')=>'/signin-with-chatgpt?return_to='+encodeURIComponent('/#/'+(path||(db.draft?'confirm':'portal')));
export const roster=()=>db.teacherDirectory||[];
export const teacherInfo=id=>{const base=roster().find(t=>t.id===id);if(!base)return db.teacherReferences?.find(t=>t.id===id)||null;const t={...base,...db.teacherEdits[id]};return {...t,name:t.displayName||t.name};};
export async function readChat(id,before=''){const r=await fetch('/api/chat?'+new URLSearchParams({id,before}),{credentials:'same-origin',cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error||'대화를 불러오지 못했어요.');return data;}
export const activeBooking=b=>['requested','confirmed'].includes(b.status);
export const slotFree=s=>s&&!s.booked&&!s.ownConflict&&hasBookingNotice(startsAt(s));
export const canManage=b=>b&&user()&&(user().role==='admin'||user().role==='teacher'&&user().teacherId===b.teacher);
export const locked=async fn=>{await reload();return fn();};
export async function bookRequest(){if(!db.draft)throw Error('선택한 수업이 없어요.');const result=await action('booking.request',db.draft);db.draft=null;persist();return result.bookingId;}
export const cancelBooking=id=>action('booking.cancel',{id});
export const confirmBooking=id=>action('booking.confirm',{id});
export const requestChange=(id,slot,note)=>action('booking.change',{id,slot,note});
export const resolveChange=(id,accept)=>action('booking.resolve',{id,accept});
export const claimReferral=code=>action('referral.claim',{code});
export const benefitStatus=c=>c.usedBy?'사용 완료':'사용 가능';
export async function useBenefit(){throw Error('무료 수업 혜택은 운영 정책 확정 후 제공됩니다.');}

export async function readCoordination(id,before=''){const response=await fetch('/api/coordination?'+new URLSearchParams({id,before}),{credentials:'same-origin',cache:'no-store'});const data=await response.json();if(!response.ok)throw Error(data.error||'조율 메시지를 불러오지 못했어요.');return data;}
