export function makeLessonAlerts({state,esc,icon}){
 let current='',timer,owner='',expiresAt=0,shown=new Set();
 const host=()=>document.querySelector('#lesson-alert');
 const storageKey=user=>'welcome-lesson-alerts:'+user;
 const clear=()=>{clearTimeout(timer);const node=host();if(node)node.innerHTML='';document.body?.classList?.remove('has-lesson-banner');current='';expiresAt=0;};
 const dismiss=()=>{clear();sync();};
 function expire(){const node=host();if(node?.matches(':hover')||node?.contains(document.activeElement)){timer=setTimeout(expire,1000);return;}dismiss();}
 const meeting=url=>{try{const u=new URL(url);return u.protocol==='https:'&&(u.hostname==='meet.google.com'||u.hostname==='zoom.us'||u.hostname.endsWith('.zoom.us'));}catch{return false;}};
 function sync(){
  const {profile,notifications}=state(),user=profile?.id||'';
  if(owner!==user){clear();owner=user;shown=new Set();if(user)try{shown=new Set(JSON.parse(sessionStorage.getItem(storageKey(user)))||[]);}catch{}}
  const node=host();if(!user||!node){clear();return;}if(expiresAt&&Date.now()>=expiresAt)clear();if(document.hidden||document.querySelector('dialog[open]'))return;
  const now=Date.now(),starts=notifications.filter(n=>n.userId===user&&n.banner==='start'&&Date.parse(n.lessonStart)<=now+600000&&Date.parse(n.lessonEnd)>now&&Date.parse(n.lessonStart)+600000>now).sort((a,b)=>Date.parse(a.lessonStart)-Date.parse(b.lessonStart));
  const alert=starts[0]||notifications.find(n=>n.userId===user&&n.banner==='request'&&!n.read&&!shown.has(n.id));
  if(!alert){clear();return;}
  const persistent=alert.banner==='start',begun=persistent&&Date.parse(alert.lessonStart)<=now,join=persistent&&meeting(alert.lessonMeeting),key=alert.id+':'+begun+':'+(join?alert.lessonMeeting:'')+':'+alert.lessonStart+':'+alert.lessonEnd;
  if(current===key)return;clear();current=key;if(persistent)expiresAt=Math.min(Date.parse(alert.lessonEnd),Date.parse(alert.lessonStart)+600000);document.body?.classList?.toggle('has-lesson-banner',persistent);
  if(!persistent){shown.add(alert.id);try{sessionStorage.setItem(storageKey(user),JSON.stringify([...shown].slice(-120)));}catch{}}
  node.innerHTML=`<div class="lesson-alert-card ${persistent?'lesson-alert-persistent':''}" role="status"><span class="lesson-alert-icon">${icon('bell')}</span><div class="lesson-alert-copy"><strong>${esc(persistent?(begun?'수업이 시작됐어요. 강의실에 입장해 주세요.':'수업이 곧 시작돼요. 미리 입장해 주세요.'):alert.title)}</strong><small>${esc(alert.text)}</small></div><a ${join?`href="${esc(alert.lessonMeeting)}" target="_blank" rel="noopener noreferrer"`:`href="#/${esc(alert.path)}" data-action="open-notification" data-id="${esc(alert.id)}"`}>${join?'수업 참여':persistent?'수업 보기':'예약 보기'}</a>${persistent?'':`<button type="button" data-action="dismiss-lesson-alert" aria-label="화면 알림 닫기">${icon('close')}</button>`}</div>`;
  if(!persistent)timer=setTimeout(expire,10000);else timer=setTimeout(()=>{current='';sync();},Math.max(1,(begun?expiresAt:Date.parse(alert.lessonStart))-now));
 }
 return {sync,dismiss};
}
