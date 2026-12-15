import {recommendationConversation,recommendationMessage} from './teacher-recommendations.js';
import './schedule-teacher-search.js';
import {teacherOriginFlag} from './teacher-origin-flag.js';
import {renderCoordinationInbox} from './coordination-inbox.js';
import {timetableRows,timeCell,halfHourTimes,timeMinutes,selectedTimeCell} from './weekly-timetable.js?v=20261125-toggle-slots';
import * as S from './store.js';
import {hasTeacherPhoto} from './teacher-photo.js';
import {teachingLanguages} from './teacher-languages.js';
import {lessonTypes} from './data.js';
import {lessonReviewPanel} from './lesson-reviews.js';

const days=['일','월','화','수','목','금','토'];
const levels=['입문','초급','중급','고급'];
const localDateTime=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'});
export const endTime=s=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(+S.startsAt(s)+s.duration*60000));
const asDate=(n,base=S.localDate())=>S.localDate(new Date(+new Date(base+'T00:00:00+09:00')+n*86400000));
const weekOf=(date,today)=>Math.floor((Date.parse(date)-Date.parse(today))/604800000);
export function makeCoordinationUI({esc,back,button,tag,icon,pageHead,notFound,membershipGate,languageFields}){
 const state=S.state,me=S.user,t=S.teacherInfo,lang=id=>S.languageCatalog().find(l=>l.id===id),lesson=id=>lessonTypes.find(l=>l.id===id);
 const publicLanguages=t=>teachingLanguages(t).filter(id=>state().enabled.includes(id));
 const known=()=>S.roster().map(x=>t(x.id)).filter(x=>x.published===true);
 const stamp=iso=>iso?localDateTime.format(new Date(iso)):'';
 const text=(value,fallback='미등록')=>esc(value||fallback);
 function contact(t){
  return state().contactTeachers?.includes(t.id)?`<a class="btn light" href="#/contact/${esc(t.id)}" data-chat-open="contact">메시지 보내기</a>`:'<small class="muted">메시지를 받을 강사 계정이 아직 연결되지 않았어요.</small>';
 }
 function available(tid,duration){
  return (me()?state().slots:state().publicSlots||[]).filter(s=>s.teacher===tid&&(duration==null||s.duration===duration)&&['00','30'].includes(s.time.slice(3))&&S.startsAt(s)>new Date());
 }
 function profile(id,kind,{language,slot,week,duration=state().duration}={}){
  const teacher=t(id),options=publicLanguages(teacher),selectedLanguage=language||options[0];
  if(!teacher||teacher.published!==true||!options.includes(selectedLanguage)||!teacher.types.length)return notFound();
  const product=lesson(kind||teacher.types[0]);if(!product||!teacher.types.includes(product.id))return notFound();
  const all=available(id,duration).filter(S.slotFree).sort((a,b)=>S.startsAt(a)-S.startsAt(b));
  const chosen=all.find(s=>s.id===slot),nearest=chosen||all[0],today=S.localDate();
  const lastWeek=Math.max(3,week??0,all.length?weekOf(all.at(-1).date,today):0);
  const displayedWeek=Math.min(week??(nearest?weekOf(nearest.date,today):0),lastWeek);
  const first=asDate(displayedWeek*7,today),dates=Array.from({length:7},(_,i)=>asDate(i,first));
  const weekSlots=dates.map(date=>({date,times:all.filter(s=>s.date===date)}));
  const visibleSlots=available(id),rows=timetableRows(visibleSlots);

  const country=teacher.country||lang(teacher.lang||selectedLanguage).country;
  const draft=state().draft?.teacher===id&&state().draft?.type===product.id&&(!state().draft.language||state().draft.language===selectedLanguage)?state().draft:null;
  const stage=me()?'booking-options':'public-booking-options';
  const facts=[
   ['수업 언어',options.map(id=>lang(id).name).join(' · ')],
   ['구사 언어',teacher.spoken],
   ['한국어 소통',[teacher.koreanLevel,teacher.topikLevel&&`TOPIK ${teacher.topikLevel}급`].filter(Boolean).join(' · ')||'확인 중'],
   ['학습 수준',teacher.level.join(' · ')],
   ['주요 활동 분야',teacher.interests?.join(' · ')||teacher.culture],
   ['경력',teacher.experience],
  ].filter(([,value])=>value);
  return `<div class="wrap booking-profile">${back('teachers/'+selectedLanguage,'이 언어의 선생님 목록으로')}
   <div class="booking-profile-layout">
    <div class="booking-profile-copy">
     <section class="panel profile-overview"><div class="profile-top"><div class="avatar ${teacher.color}">${hasTeacherPhoto(teacher.photo)?`<img src="${esc(teacher.photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:esc(teacher.emoji)}</div><div>${tag(country)}<h1 class="page-title">${teacherOriginFlag(teacher.country,esc)}${esc(teacher.name)} 선생님</h1></div></div>
      ${teacher.intro?`<p class="prose profile-intro">${esc(teacher.intro)}</p>`:''}
      <dl class="profile-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd data-profile-fact>${esc(value)}</dd></div>`).join('')}</dl>
     </section>
     <details class="panel profile-lesson-info"><summary>${esc(product.name)} 수업 안내</summary><p class="prose">${esc(product.desc)}</p><p class="small muted">${esc(product.flow)}</p></details>
     ${lessonReviewPanel(state().reviewsByTeacher?.[id],esc)}
    </div>
    <aside class="booking-side">
     ${me()?.role==='teacher'?`<section class="panel"><h2>강사 프로필 미리보기</h2><p class="muted">학습자에게 표시되는 프로필 정보입니다.</p>${me().teacherId===id?button('teacher-profile','내 프로필 수정',true):''}</section>`:`<form id="${stage}" class="panel form" data-teacher="${id}" data-type="${product.id}" data-language="${selectedLanguage}" data-slot="${esc(chosen?.id)}">
      <div class="booking-panel-heading"><h2>수업 신청</h2><span class="pill">결제 없음</span></div>
      ${options.length>1?`<div class="tags" aria-label="수업 언어 선택">${options.map(key=>`<a class="btn light" ${key===selectedLanguage?'aria-current="true"':''} href="#/profile/${id}/${product.id}/${key}">${esc(lang(key).name)}${key===selectedLanguage?' · 선택됨':''}</a>`).join('')}</div>`:''}
      <div class="product-grid">${teacher.types.map(key=>`<a class="product-option ${key===product.id?'selected':''}" ${key===product.id?'aria-current="true"':''} href="#/profile/${id}/${key}/${selectedLanguage}"><strong>${esc(lesson(key).name)}</strong></a>`).join('')}</div>
      <div class="tags" role="group" aria-label="수업 시간 선택">${[25,50].map(minutes=>`<button class="btn ${duration===minutes?'':'light'}" type="button" data-action="lesson-duration" data-duration="${minutes}" aria-pressed="${duration===minutes}">${minutes}분</button>`).join('')}</div>
      ${all.length?`<p class="small muted">${chosen?'선택한 일정은 아래에서 확인해 주세요.':`가장 빠른 시간 · ${S.formatDate(all[0].date)} ${all[0].time} (KST)`}</p>`:'<p class="small muted">현재 신청 가능한 시간이 없어요. 메시지로 가능한 일정을 문의해 주세요.</p>'}
      <button class="btn light full" type="button" data-action="booking-calendar-open" aria-haspopup="dialog">${icon('clock')} ${chosen?'다른 시간 선택':'가능 시간 선택'}</button>
      <label for="booking-topic">관심 주제</label><select id="booking-topic">${product.topics.map(x=>`<option value="${esc(x)}" ${x===draft?.topic?'selected':''}>${esc(x)}</option>`).join('')}</select>
      ${product.id==='book'?`<label for="booking-book">함께 읽을 그림책</label><select id="booking-book"><option value="">선생님과 상의하기</option>${(state().catalogBooks||[]).filter(b=>b.published&&b.lang===selectedLanguage).map(b=>`<option value="${esc(b.id)}" ${b.id===draft?.book?'selected':''}>${esc(b.title)}</option>`).join('')}</select>`:''}
      <dl class="booking-summary"><div><dt>선택 일정 (KST)</dt><dd>${chosen?`${S.formatDate(chosen.date)} ${chosen.time}–${endTime(chosen)} · ${chosen.duration}분`:'가능 시간을 선택해 주세요'}</dd></div></dl>
      <p class="small muted">신청 후 아시안허브가 강사 일정을 확인해 예약을 확정합니다. 신청자 이름·선택한 학습 설정·예약 내용은 담당 강사와 운영자가 수업 준비를 위해 확인합니다.</p>
      ${me()?'':'<p class="small muted">회원으로 함께해요. 로그인해도 선택한 강사·수업·시간은 유지됩니다.</p>'}
      <button class="btn full" type="submit" ${chosen?'':'disabled'}>선택한 일정으로 수업 신청 ${icon('arrow')}</button>
      ${state().contactTeachers?.includes(teacher.id)?`<div class="booking-contact">${contact(teacher)}</div>`:''}
     </form>
     <dialog id="booking-calendar" class="booking-calendar" data-week="${displayedWeek}" aria-labelledby="booking-calendar-title">
      <header class="booking-calendar-header"><h2 id="booking-calendar-title">수업 시간 선택</h2><button type="button" class="chat-control" aria-label="시간 선택창 닫기" data-action="booking-calendar-close">${icon('close')}</button></header>
      <div class="booking-calendar-details"><div class="booking-calendar-fields"><div class="calendar-teacher"><span class="calendar-teacher-label"><span>${esc(lang(selectedLanguage).name)}</span> <span>선생님</span></span><strong>${teacherOriginFlag(teacher.country,esc)}<span translate="no">${esc(teacher.name)}</span></strong></div><label for="calendar-lesson-type">수업 종류<select id="calendar-lesson-type">${teacher.types.map(key=>`<option value="${esc(key)}" ${key===product.id?'selected':''}>${esc(lesson(key).name)}</option>`).join('')}</select></label><div class="calendar-duration" role="group" aria-label="진행 시간"><span>진행 시간</span><div>${[25,50].map(minutes=>`<button class="btn ${duration===minutes?'':'light'}" type="button" data-action="lesson-duration" data-duration="${minutes}" aria-pressed="${duration===minutes}">${minutes}분</button>`).join('')}</div></div></div>
       <div class="booking-calendar-toolbar"><div class="week-nav"><button type="button" class="btn light" data-action="week" data-delta="-1" aria-label="이전 주" ${displayedWeek===0?'disabled':''}>‹</button><strong>${S.formatDate(first)} – ${S.formatDate(dates[6])}</strong><button type="button" class="btn light" data-action="week" data-delta="1" aria-label="다음 주" ${displayedWeek===lastWeek?'disabled':''}>›</button></div><p><span>시작 시간</span> · <span>한국시간 (KST)</span> · <span>시작 3시간 전 예약 마감</span><small class="calendar-sync" data-calendar-sync role="status" aria-live="polite"></small></p></div>
       ${duration===50?'<p class="calendar-range-help">초록색은 공개 시간입니다. 50분 수업은 연속 두 칸이 필요하며, 마지막 칸에서는 시작할 수 없어요. 선택한 시간을 다시 누르면 해제됩니다.</p>':''}<p class="timetable-legend"><span class="legend-available">예약 가능한 시간</span><span class="legend-booked">예약된 시간</span><span>회색 · 예약 불가</span><span class="legend-selected">선택한 시간</span></p>
      </div>
      <div class="booking-calendar-content">
       <div class="booking-week-grid aligned-timetable">${weekSlots.map(({date,times})=>`<section class="booking-day ${times.length?'has-times':''}" aria-label="${S.formatDate(date)}"><h3><span>${days[new Date(date+'T00:00:00Z').getUTCDay()]}</span><strong>${+date.slice(-2)}</strong></h3><div class="booking-day-times">${rows.map(time=>{const cell=timeCell(visibleSlots,date,time,duration),past=+new Date(date+'T'+time+':00+09:00')<=Date.now(),tooSoon=!S.hasBookingNotice(date+'T'+time+':00+09:00'),can=!!cell.slot&&!tooSoon,selected=selectedTimeCell(chosen,date,time);return `<button type="button" class="time-btn ${can?'available':tooSoon?'unavailable':cell.kind} ${selected?'selected':''}" ${can||selected?`data-action="slot" data-id="${esc(selected?chosen.id:cell.slot.id)}"`:'disabled'} aria-label="${S.formatDate(date)} ${time} · ${selected?'선택한 수업 시간':past?'지난 시간':tooSoon?'수업 시작 3시간 전 예약 마감':cell.label}" title="${selected?'선택한 수업 시간':past?'지난 시간':tooSoon?'수업 시작 3시간 전 예약 마감':cell.label}" aria-pressed="${selected}">${time}</button>`;}).join('')}</div></section>`).join('')}</div>
       ${weekSlots.some(day=>day.times.length)?'':'<p class="booking-week-empty">이 주에는 신청 가능한 시간이 없어요.</p>'}
      </div>
      <footer class="booking-calendar-footer"><span aria-live="polite">${chosen?`${S.formatDate(chosen.date)} ${chosen.time}–${endTime(chosen)}`:'가능한 시작 시간을 선택해 주세요.'}</span><button type="button" class="btn" data-action="booking-calendar-review" ${chosen?'':'disabled'}>예약 내용 확인</button></footer>
     </dialog>` }
    </aside>
   </div></div>`;
 }
 function requestForm(id,kind,language){
  if(!me())return membershipGate();
  const teacher=id?t(id):null,options=publicLanguages(teacher),selectedLanguage=language||options[0];if(id&&(!teacher||teacher.published!==true||!options.includes(selectedLanguage)))return notFound();
  const availableTypes=teacher?lessonTypes.filter(x=>teacher.types.includes(x.id)):lessonTypes;
  return `<div class="wrap narrow">${back(teacher?'teachers/'+id:'teachers','강사 소개로')}${pageHead('FIND A TIME TOGETHER',teacher?'선생님께 일정 문의하기':'수업 일정 문의하기','가능한 시간과 문의 내용을 보내 주세요. 일정 조율에서 답장을 확인할 수 있어요.')}
  <form id="matching-form" class="panel form" data-teacher="${id||''}" data-language="${selectedLanguage||''}">${teacher?`<p>${esc(teacher.name)} 선생님 · ${esc(lang(selectedLanguage).name)}</p>`:`<label for="match-language">학습 언어</label><select id="match-language" name="language">${S.languageCatalog().filter(l=>state().enabled.includes(l.id)).map(l=>`<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select>`}
  <label for="match-lesson">수업 종류</label><select id="match-lesson" name="lesson">${availableTypes.map(x=>`<option value="${x.id}" ${x.id===kind?'selected':''}>${x.name}</option>`).join('')}</select>
  ${[1,2,3].map(n=>`<label for="match-time-${n}">희망 일정 ${n} (한국시간)${n===3?' · 선택':''}</label><input id="match-time-${n}" name="times" type="datetime-local" ${n<3?'required':''}>`).join('')}
  <label for="match-level">학습 수준</label><select id="match-level" name="level">${levels.map(l=>`<option>${l}</option>`).join('')}</select>
  <label for="match-purpose">문의 내용과 학습 목적</label><textarea id="match-purpose" name="purpose" maxlength="350" rows="3" required></textarea>
  ${teacher?`<fieldset><legend>다른 강사 추천</legend><label class="check"><input type="radio" name="alternative" value="no" checked> 해당 강사만 희망</label><label class="check"><input type="radio" name="alternative" value="yes"> 다른 강사 추천도 가능</label></fieldset>`:''}
  <button class="btn" type="submit">일정 문의 보내기</button></form></div>`;
 }
 function requests(selectedId='',options={}){if(!me())return membershipGate();return renderCoordinationInbox({selectedId,...options,esc,back,button,tag,icon,pageHead});}
 function schedule(id,{week=0}={}){
  if(!me()||!['teacher','admin'].includes(me().role))return membershipGate();
  id=me().role==='teacher'?me().teacherId:id||S.roster()[0]?.id;
  const teacher=t(id);if(!teacher||teacher.archived)return notFound();
  const gridDates=Array.from({length:7},(_,i)=>asDate(week*7+i)),closed=(state().closed||[]).filter(x=>x.teacherId===id),weekly=(state().weekly||[]).filter(x=>x.teacherId===id);
  const blocks=(state().availabilityBlocks||[]).filter(x=>x.teacherId===id),legacy=state().slots.filter(s=>s.teacher===id&&!s.id.startsWith('availability:'));
  const active=state().bookings.filter(b=>b.teacher===id&&['requested','confirmed'].includes(b.status)&&+S.startsAt(b)+b.duration*60000>Date.now());
  const occupied=(date,time)=>active.some(b=>b.date===date&&timeMinutes(b.time)<timeMinutes(time)+30&&timeMinutes(b.time)+b.duration>timeMinutes(time));
  const action=(name,key,booked=false)=>booked?tag('예약된 시간'):`<button type="button" class="btn light" data-action="${name}" data-id="${esc(key)}" data-teacher="${esc(id)}">삭제</button>`;
  const adminChoice=me().role==='admin'?`<details class="schedule-teacher-select"><summary><span>관리할 강사</span><strong>${teacherOriginFlag(teacher.country,esc)}${esc(teacher.name)}</strong><small>${esc(teacher.country||'출신 국가 미등록')}</small></summary><div><div class="schedule-teacher-search"><label>강사 검색<input type="search" data-schedule-teacher-search placeholder="강사 이름 또는 국가 입력" autocomplete="off"></label></div>${S.roster().map(x=>{const person=t(x.id);return `<a data-schedule-teacher-option="${esc(person.name+' '+(person.country||''))}" href="#/schedule/${esc(x.id)}" ${x.id===id?'aria-current="true"':''}>${teacherOriginFlag(person.country,esc)}<span translate="no">${esc(person.name)}</span><small>${esc(person.country||'출신 국가 미등록')}</small></a>`;}).join('')}<p data-schedule-teacher-empty role="status" hidden>검색 결과가 없어요.</p></div></details>`:'';
  return `<div class="wrap schedule-workspace">${back(me().role,'대시보드로')}${pageHead('AVAILABILITY STUDIO',esc(teacher.name)+' 선생님의 일정','한국시간 기준. 가능 시간을 수정해도 기존 확정 수업은 변경되지 않습니다.')}${adminChoice}
   <section class="panel schedule-picker compact-schedule" data-teacher="${esc(id)}" data-week="${week}"><h2>수업 가능한 시간 선택</h2><p class="muted">30분 칸을 여러 개 선택한 뒤 한 번에 저장하세요. 연속된 가능 시간에서는 학습자가 50분 수업도 선택할 수 있어요.</p>
   <div class="schedule-grid-tools"><div class="week-nav"><button type="button" class="btn light" data-action="schedule-grid-week" data-delta="-1" ${week===0?'disabled':''}>이전 주</button><strong>${S.formatDate(gridDates[0])} – ${S.formatDate(gridDates[6])}</strong><button type="button" class="btn light" data-action="schedule-grid-week" data-delta="1" ${week>=7?'disabled':''}>다음 주</button></div><span class="small muted">한국시간 (KST)</span></div>
   <p class="timetable-legend"><span class="legend-available">등록된 시간</span><span class="legend-booked">예약된 시간</span><span>회색 · 선택 가능</span><span class="legend-selected">새로 선택한 시간</span></p>
   <div class="schedule-grid-scroll"><div class="booking-week-grid aligned-timetable">${gridDates.map(date=>`<section class="booking-day"><h3><span>${days[new Date(date+'T00:00:00Z').getUTCDay()]}</span><strong>${+date.slice(-2)}</strong></h3><div class="booking-day-times">${halfHourTimes.map(time=>{const mins=timeMinutes(time),present=blocks.some(b=>b.date===date&&b.time===time)||legacy.some(slot=>slot.date===date&&timeMinutes(slot.time)<mins+30&&timeMinutes(slot.time)+slot.duration>mins),booked=occupied(date,time),past=+new Date(date+'T'+time+':00+09:00')<=Date.now(),closedDay=closed.some(day=>day.date===date),label=past?'지난 시간':booked?'예약된 시간':closedDay?'휴무일':present?'등록된 시간':'가능 시간으로 추가';return `<button type="button" class="time-btn ${booked?'booked-time':present?'registered-time':''}" data-action="schedule-grid-cell" data-date="${date}" data-time="${time}" aria-pressed="false" ${present||booked||past||closedDay?'disabled':''} title="${label}" aria-label="${S.formatDate(date)} ${time} · ${label}">${time}</button>`;}).join('')}</div></section>`).join('')}</div></div>
   <div class="schedule-grid-tools schedule-save-bar"><span id="grid-selection-count" role="status">0개 선택</span><div class="actions"><button type="button" class="btn light" data-action="schedule-grid-clear">선택 지우기</button><button type="button" class="btn" data-action="schedule-grid-save">선택한 시간 저장</button></div></div></section>
   <details class="panel schedule-saved-list"><summary>등록한 가능 시간 관리</summary><ul class="schedule-rows">${blocks.slice(0,96).map(b=>`<li><span>${S.formatDate(b.date)} ${b.time}–${endTime({...b,duration:30})}</span>${action('availability-block-delete',b.id,occupied(b.date,b.time))}</li>`).join('')}${legacy.filter(s=>!s.virtual).slice(0,40).map(slot=>`<li><span>${S.formatDate(slot.date)} ${slot.time}–${endTime(slot)}</span>${action('delete-slot',slot.id,slot.booked)}</li>`).join('')}${weekly.map(r=>`<li><span>${days[r.weekday]}요일 ${r.time} · 주간 반복 시간</span>${action('weekly-remove',r.id)}</li>`).join('')}${!blocks.length&&!legacy.length&&!weekly.length?'<li>등록된 가능 시간이 없어요.</li>':''}</ul></details></div>`;
 }

 const chatConversations=()=>{const system=recommendationConversation(state());return [...(system?[system]:[]),...(state().conversations||[])];};
 const chatLabel=c=>c.system?'웰컴홈 추천 안내':c.incoming?(c.learnerName||'학습자'):(t(c.teacherId)?.name||'강사')+' 선생님';
 const chatAvatar=(name,person)=>`<span class="chat-avatar" aria-hidden="true">${hasTeacherPhoto(person?.photo)?`<img src="${esc(person.photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:esc(Array.from(name||'대')[0])}</span>`;
 function chatThreads({id='',query='',unread=false}={}){
  const all=chatConversations();
  const list=all.filter(c=>(!unread||c.unread)&&chatLabel(c).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  if(!all.length)return me()?.role==='teacher'?'<div class="chat-empty"><strong>아직 대화가 없어요.</strong><p>학습자가 메시지를 보내면 이곳에서 확인하고 답장할 수 있어요.</p></div>':`<div class="chat-empty"><strong>아직 대화가 없어요.</strong><p>강사 프로필에서 먼저 말을 걸어 보세요.</p>${button('teachers','강사 둘러보기',true)}</div>`;
  if(!list.length)return `<div class="chat-empty"><strong>${query?'검색 결과가 없어요.':'읽지 않은 대화가 없어요.'}</strong><button type="button" class="text-link" data-action="chat-reset-filter">모든 대화 보기</button></div>`;
  return list.map(c=>`<a class="chat-thread ${c.id===id?'selected':''}" href="#/messages/${esc(c.id)}" data-chat-thread="${esc(c.id)}" ${c.id===id?'aria-current="true"':''}>${chatAvatar(chatLabel(c),c.incoming?null:t(c.teacherId))}<span class="chat-thread-copy"><strong>${esc(chatLabel(c))}</strong><small>${esc(c.preview||'새 대화')}</small></span><span class="chat-thread-meta"><time datetime="${esc(c.updatedAt)}">${stamp(c.updatedAt)}</time>${c.unread?`<span class="chat-count" aria-label="읽지 않은 메시지 ${c.unread}개">${c.unread>99?'99+':c.unread}</span>`:''}</span></a>`).join('');
 }
 function chat(id='',teacherId='',{compact=false,query='',unread=false,draft='',canShrink=true}={}){
  if(!me())return membershipGate();
  const conv=chatConversations(),selected=conv.find(x=>x.id===id),person=teacherId?t(teacherId):selected?t(selected.teacherId):null;
  const heading=selected?chatLabel(selected):person?person.name+' 선생님':'대화를 선택하세요';
  const system=!!selected?.system;
  const send=!!(selected||person&&state().contactTeachers?.includes(person.id));
  const canBook=me()?.role!=='teacher'&&send&&person&&!selected?.incoming&&person.published===true&&publicLanguages(person).length&&person.types?.length;
  const total=conv.reduce((sum,c)=>sum+c.unread,0);
  const profilePath=canBook?'teachers/'+person.id:'';
  return `<section class="message-shell ${compact?'message-compact':'message-expanded'}" ${compact?'role="dialog" aria-labelledby="chat-title"':'aria-labelledby="chat-title"'}>
   <div class="message-top"><h1 id="chat-title" tabindex="-1">메시지함</h1><div class="message-controls">
    ${compact?`<button type="button" data-action="chat-expand" class="chat-control" aria-label="메시지함 확대" title="메시지함 확대">${icon('expand')}</button><button type="button" data-action="chat-close" class="chat-control" aria-label="메시지함 닫기" title="메시지함 닫기">${icon('close')}</button>`:canShrink?`<button type="button" data-action="chat-shrink" class="chat-control" aria-label="메시지함 축소" title="메시지함 축소">${icon('shrink')} <span>작은 창으로</span></button>`:''}
   </div></div>
   <div class="chat-layout ${send?'chat-selected':''} ${!compact&&send&&!system?'chat-with-details':''}">
    <aside class="chat-list" aria-label="대화 목록">
     <div class="chat-search"><label for="chat-query" class="sr-only">대화 상대 이름</label>${icon('search')}<input id="chat-query" type="search" value="${esc(query)}" placeholder="이름으로 대화 찾기" autocomplete="off"></div>
     <div class="chat-filters" role="group" aria-label="대화 필터"><button type="button" data-action="chat-filter" data-id="all" aria-pressed="${!unread}">전체</button><button type="button" data-action="chat-filter" data-id="unread" aria-pressed="${unread}">읽지 않음 <span data-chat-unread>${total||''}</span></button></div>
     <div id="chat-threads" class="chat-threads">${chatThreads({id,query,unread})}</div>
    </aside>
    <section class="chat-pane" aria-label="선택한 대화">
     ${send?`<div class="chat-heading"><button type="button" data-action="chat-back" class="text-link chat-mobile-back">← 대화 목록</button>${chatAvatar(heading,selected?.incoming?null:person)}<div><h2 tabindex="-1">${esc(heading)}</h2><span class="small muted">${system?'자동 추천 안내':'1:1 대화 · 한국시간'}</span></div></div>`:''}
     <div id="chat-log" class="chat-log" role="log" aria-label="메시지 내역" data-id="${esc(system?'':selected?.id||'')}">${system?recommendationMessage({record:state().teacherRecommendations,teachers:state().teacherRecommendations.teacherIds.map(t).filter(person=>person?.published===true),language:lang,esc}):selected?'<p class="muted">대화를 불러오는 중이에요.</p>':send?'<p class="prose">수업 방식이나 가능한 일정에 대해 질문해 보세요.</p>':'<div class="chat-empty chat-start"><strong>대화를 선택하세요.</strong><p>수업과 일정에 대해 이야기를 나눠 보세요.</p></div>'}</div>
     ${send&&!system?`<div class="chat-bottom">${canBook?`<div class="chat-links">${button(profilePath,'프로필·수업 일정',true)}</div>`:''}<form id="message-form" class="chat-compose" data-id="${esc(selected?.id||'')}" data-teacher="${esc(person?.id||'')}"><label class="sr-only" for="message-body">메시지 내용</label><textarea id="message-body" name="body" required maxlength="1500" rows="2" placeholder="메시지를 입력하세요.">${esc(draft)}</textarea><button type="submit" class="btn">보내기</button></form></div>`:''}
    </section>
    ${!compact&&send&&!system?`<aside class="chat-details" aria-label="대화 상대 정보"><h2>${selected?.incoming?'학습자':'선생님'} 정보</h2>${chatAvatar(heading,selected?.incoming?null:person)}<strong>${esc(heading)}</strong>${canBook?`<dl><div><dt>수업 언어</dt><dd>${publicLanguages(person).map(id=>esc(lang(id).name)).join(' · ')}</dd></div>${person.country?`<div><dt>출신 국가</dt><dd>${esc(person.country)}</dd></div>`:''}</dl>${button(profilePath,'프로필·수업 일정',true)}`:''}${button(me().role==='teacher'?'teacher':'my','내 수업 확인',true)}</aside>`:''}
   </div></section>`;
 }
 function bubbles(messages,more){
  return (more?`<button type="button" class="btn light chat-more" data-action="chat-older" data-id="${messages[0]?.id||''}">이전 메시지</button>`:'')+(messages.length?messages.map(m=>`<div class="chat-message ${m.mine?'mine':''}"><p>${esc(m.body)}</p><time>${stamp(m.createdAt)}</time></div>`).join(''):'<p class="prose">첫 메시지를 보내 보세요.</p>');
 }
 function registration(){
  return `<section class="panel"><h3>이력서 PDF로 초안 등록</h3><form id="teacher-resume" class="form"><label for="teacher-resume-file">강사 이력서 PDF</label><input id="teacher-resume-file" name="resume" type="file" accept="application/pdf,.pdf" required><p class="small muted">이름, 출신 국가, 구사 언어와 활동 분야를 읽어 비공개 초안으로 저장해요. 이력서 원본과 연락처·주소·사진은 저장하지 않아요. 텍스트가 포함된 PDF의 처음 12쪽까지 읽습니다.</p><div class="form" data-resume-review hidden><p class="notice">이름이나 출신 국가를 자동으로 확인하지 못했어요. 비어 있는 항목을 입력하면 읽어 온 정보와 함께 저장됩니다.</p><label for="teacher-resume-name">이름</label><input id="teacher-resume-name" name="resume-name" maxlength="40" disabled required><label for="teacher-resume-country">출신 국가</label><input id="teacher-resume-country" name="resume-country" maxlength="50" disabled required></div><button class="btn" type="submit">PDF 읽고 비공개 초안 만들기</button></form></section><details class="panel"><summary><strong>새 강사 프로필 직접 등록</strong></summary><form id="teacher-register" class="form"><p class="prose">비공개 초안으로 저장됩니다. 검토 후 공개하고 회원 화면에서 강사 계정을 연결하세요.</p>
  <label for="reg-name">공개 이름</label><input id="reg-name" name="name" required maxlength="40">
  <label for="reg-country">출신 국가</label><input id="reg-country" name="country" required maxlength="50">
  ${languageFields([],'확인된 실제 수업 언어')}
  <label for="reg-spoken">구사 언어</label><input id="reg-spoken" name="spoken" maxlength="100">
  <label for="reg-audience">학습 대상</label><input id="reg-audience" name="audience" maxlength="100">
  <label for="reg-experience">경력</label><textarea id="reg-experience" name="experience" maxlength="300" rows="2"></textarea>
  <label for="reg-culture">주요 활동 분야</label><input id="reg-culture" name="culture" maxlength="100">
  <label for="reg-intro">소개글</label><textarea id="reg-intro" name="intro" maxlength="800" rows="3" required></textarea>
  <fieldset><legend>수업 가능 수준</legend>${levels.map(x=>`<label class="check"><input type="checkbox" name="level" value="${x}"> ${x}</label>`).join('')}</fieldset>
  <fieldset><legend>승인할 수업 유형</legend>${lessonTypes.map(x=>`<label class="check"><input type="checkbox" name="types" value="${x.id}"> ${x.name}</label>`).join('')}</fieldset>
  <button class="btn">비공개 초안으로 등록</button></form></details>`;
 }
 function profileFields(t,{includeAudience=true}={}){
  return [['displayName','공개 이름',40,t.name],['spoken','구사 언어 (수업 언어와 별도)',100,t.spoken],['audience','학습 대상',100,t.audience],['experience','경력',300,t.experience]].filter(([key])=>includeAudience||key!=='audience').map(([key,label,max,value])=>`<label for="${key}-${t.id}">${label}</label><input id="${key}-${t.id}" name="${key}" maxlength="${max}" value="${esc(value)}">`).join('');
 }
 function mediaFields(t){
  return `${hasTeacherPhoto(t.photo)?`<img class="teacher-photo-preview" src="${esc(t.photo)}" alt="현재 등록된 사진" referrerpolicy="no-referrer">`:''}<label>프로필 사진 파일 <input type="file" name="photo-file" accept="image/jpeg,image/png,image/webp"></label><p class="small muted">이력서 전체 대신 공개 동의를 받은 얼굴 사진만 선택해 주세요.</p>${t.photo?.startsWith('/api/teacher-photo?')?'<label class="check"><input type="checkbox" name="remove-photo"> 등록한 사진 삭제</label>':''}`+[['photo','공개 프로필 사진 URL',t.photo?.startsWith('https://')?t.photo:''],['introVideo','자기소개 영상 URL',t.introVideo],['demoVideo','수업 시연 영상 URL',t.demoVideo||t.videoUrl]].map(([key,label,value])=>`<label for="${key}-${t.id}">${label}</label><input id="${key}-${t.id}" name="${key}" type="url" maxlength="500" value="${esc(value)}" placeholder="https://...">`).join('');
 }
 return {profile,requests,requestForm,schedule,chat,chatThreads,bubbles,contact,registration,profileFields,mediaFields};
}
