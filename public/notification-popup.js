import {notices} from './data.js';

export function notificationBooking(item,bookings){
 if(!item||!['my','teacher','admin','manage'].includes(item.path?.split('/')[0]))return null;
 const linked=item.path.split('/')[1];
 if(linked)return bookings.find(b=>b.id===linked)||null;
 const byId=bookings.filter(b=>(item.id||'').split(':').includes(b.id));
 if(byId.length===1)return byId[0];
 const matches=bookings.filter(b=>(item.text||'').includes(b.date)&&(item.text||'').includes(b.time));
 return matches.length===1?matches[0]:null;
}
export function teacherNotificationTarget(item,bookings,profile){
 if(profile?.role!=='teacher')return '';
 const b=notificationBooking(item,bookings);
 return b&&b.teacher===profile.teacherId&&b.user!==profile.id?'my/'+b.id:'';
}

export function renderNotificationPopup({category,detailId,unreadOnly,items,bookings,esc,icon,teacher,language,lesson,formatDate,endTime,statusNames,noticeDate,canConfirm=()=>false}){
 const announcement=n=>n.path.split('/')[0]==='notices';
 const isLesson=n=>['my','teacher','admin','manage'].includes(n.path.split('/')[0])&&/수업|예약/.test(n.title+' '+n.text);
 const scoped=category==='notices'?items.filter(announcement):category==='lessons'?items.filter(isLesson):items;
 const unread=scoped.filter(n=>!n.read).length;
 const list=scoped.filter(n=>!unreadOnly||!n.read||n.id===detailId);
 function detail(item){
  const booking=notificationBooking(item,bookings);
  if(!booking){const notice=notices.find(n=>item.path==='notices/'+n.id);return notice?`<div class="notice-inline-detail"><p>${esc(notice.body)}</p></div>`:'';}
  const fields=[['강사',(teacher(booking.teacher)?.name||'강사')+' 선생님'],['언어·수업',(language(booking.lang)?.name||booking.lang)+' · '+(lesson(booking.type)?.name||booking.type)],['일정 (KST)',formatDate(booking.date)+' '+booking.time+'–'+endTime(booking)],['진행 시간',booking.duration+'분'],['예약 상태',statusNames[booking.status]||booking.status],...(booking.topic?[['관심 주제',booking.topic]]:[]),...(booking.note?[['전할 말',booking.note]]:[])];
  return `<section class="notice-inline-detail" aria-label="예약 상세"><dl>${fields.map(([key,value])=>`<div><dt>${key}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>${canConfirm(booking)?`<button type="button" class="btn" data-action="confirm-booking" data-id="${esc(booking.id)}">신청 확정</button>`:''}</section>`;
 }
 function rows(entries){
  return entries.map(n=>{const expanded=detailId===n.id;return `<article class="notice-popup-item"><button type="button" class="notice-popup-row ${n.read?'':'is-unread'}" data-action="open-notification" data-id="${esc(n.id)}" aria-expanded="${expanded}"><span class="notice-row-icon">${icon('book')}</span><span class="notice-row-body"><span class="notice-row-meta"><time datetime="${esc(n.createdAt)}">${noticeDate.format(new Date(n.createdAt))}</time></span><strong>${esc(n.title)}</strong><span>${esc(n.text)}</span></span>${n.read?'':'<span class="notice-unread-dot" aria-label="읽지 않음"></span>'}</button>${expanded?detail(n):''}</article>`;}).join('');
 }
 const contents=category==='notices'?rows(items.filter(announcement))+notices.map(n=>`<article class="notice-announcement"><span class="notice-row-meta"><span>${esc(n.tag)}</span> · <time>${esc(n.date)}</time></span><h2>${esc(n.title)}</h2><p>${esc(n.body)}</p></article>`).join(''):rows(list)||`<div class="chat-empty"><strong>${unreadOnly?'읽지 않은 소식이 없어요.':'아직 도착한 소식이 없어요.'}</strong></div>`;
 return `<section class="message-shell message-compact notice-popup" role="dialog" aria-labelledby="notice-title"><div class="message-top"><h1 id="notice-title" tabindex="-1">나에게 온 소식</h1><button type="button" class="chat-control" data-action="notice-close" aria-label="알림창 닫기">${icon('close')}</button></div><div class="notice-popup-body ${category==='notices'?'notices-view':''}">
 <div class="notice-popup-shortcuts" role="tablist" aria-label="알림 종류">${[['all','전체 알림'],['lessons','수업·예약'],['notices','공지사항']].map(([key,label])=>`<button type="button" id="notice-tab-${key}" role="tab" data-action="notice-tab" data-id="${key}" aria-selected="${category===key}" aria-controls="notice-tab-content">${label}</button>`).join('')}</div>
 ${category!=='notices'?`<div class="notice-popup-toolbar"><div class="chat-filters" role="group" aria-label="알림 필터"><button type="button" data-action="notice-filter" data-id="all" aria-pressed="${!unreadOnly}">전체</button><button type="button" data-action="notice-filter" data-id="unread" aria-pressed="${unreadOnly}">읽지 않음 ${unread||''}</button></div><button type="button" class="text-link notice-read-all" data-action="read-notifications" ${items.some(n=>!n.read)?'':'disabled'}>모두 읽음</button></div>`:''}
 <div class="notice-popup-list" id="notice-tab-content" role="tabpanel" aria-labelledby="notice-tab-${category}">${contents}</div></div></section>`;
}
