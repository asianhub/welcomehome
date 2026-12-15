import {externalVideoGate,loadExternalVideo} from './external-video.js';
import {privacyLoginNotice,privacyHelp,privacyInformation} from './privacy-info.js';
import {recommendationConversation,recommendationThreadId} from './teacher-recommendations.js';
import {teacherPicker} from './admin-teacher-picker.js?v=20261127-banner-ten-minutes';
import './ui-content-english.js?v=20261128-learning-recommendations';
import {bookingLearnerInfo} from './booking-learner.js?v=20261124-compact-learner';
import {renderNotificationPopup,teacherNotificationTarget} from './notification-popup.js?v=20261127-teacher-notice-detail';
import {teacherBackgroundEditor,previewOwnBackground,previewBackgroundRemoval,ownBackgroundPayload,refreshBackgroundAvatar} from './teacher-background-editor.js';
import {copyText} from './clipboard.js';
import {openWithdrawal,rejoinAccount} from './account-withdrawal.js';
import {teacherOriginFlag} from './teacher-origin-flag.js';
import {languageControl,installLocalization,localizeUI,getLocale} from './ui-locale.js';
import {teacherCalendarMarkup,shiftCalendarMonth} from './teacher-calendar.js';
import {coordinationMessagesMarkup} from './coordination-inbox.js';
import {teacherPhotoEditor,previewOwnPhoto,previewPhotoRemoval,ownPhotoPayload} from './teacher-photo-editor.js';
import {makeTeacherApplicationUI} from './teacher-application-ui.js';
import {timeMinutes} from './weekly-timetable.js';
import {officialPeople,officialChannel} from './official-content.js';
import {lessonTypes,books,notices} from './data.js';
import * as S from './store.js';
import {hasTeacherPhoto,hasTeacherBackground,encodeJpegImage} from './teacher-photo.js';
import {bookPdfInput,previewFields,loadBookPdf,reviewBookPdf,reviewedBookPdf,invalidatePreview,closeBookPdfs,publicBookPreview,openBookPreview,turnPreviewPage,retryBookPreview,withBookFeedback} from './book-preview.js';
import {mapCountries,mapRegions,countryForOrigin,matchesMapCountry,renderHomeMap} from './home-map.js';
import {teachingLanguages,koreanLevels} from './teacher-languages.js';
import {makeCoordinationUI,endTime} from './coordination-ui.js?v=20261128-learning-recommendations';
import {readTeacherResume} from './teacher-resume.js';
import {preferenceSteps} from './learning-preferences.js';
import {lessonReviewSummary,makeLessonReviewUI,rankTeachers} from './lesson-reviews.js';
import {autofillLanguage,resetLanguageLookup,languageEditor,languageFlag,languageGuide} from './language-catalog.js';
import {makeLessonAlerts} from './lesson-alerts.js?v=20261127-banner-ten-minutes';
let resumeReview=null;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lang=id=>S.languageCatalog().find(x=>x.id===id),type=id=>lessonTypes.find(x=>x.id===id),teacher=id=>S.teacherInfo(id),book=id=>catalogBooks().find(x=>x.id===id)||books.find(x=>x.id===id),db=()=>S.state(),me=()=>S.user();
const publicLanguages=t=>teachingLanguages(t).filter(id=>db().enabled.includes(id));
const languageNames=ids=>ids.map(id=>lang(id)?.name).filter(Boolean).join(' · ');
const catalogBooks=()=>db().catalogBooks||[];
const liveBooks=()=>catalogBooks().filter(b=>b.published),isPast=b=>S.startsAt(b)<=new Date();
const statusNames={declined:'신청 거절',expired:'신청 만료',no_show:'미참석',requested:'신청 확인 중',confirmed:'예약 확정',completed:'수업 완료',cancelled:'취소됨'};
let chatSnapshot=null;
let chatState=null,chatPanel=null,chatReturn=null,chatResume=null,chatOpener=null,chatFocus='';
let noticePopup=false,noticeUnreadOnly=false,noticeCategory='all',noticeDetailId='',popupDock='',hoverPopup='',hoverOpenTimer,hoverCloseTimer;
const chatFilters={query:'',unread:false},chatDrafts=new Map(),loadingChatLogs=new WeakMap(),chatSendRevision=new Map();
let scheduleGridWeek=0;
let teacherCalendarOpen=false,teacherCalendarMonth='',teacherCalendarDate='';
const hasEnded=b=>+S.startsAt(b)+Number(b.duration||25)*60000<=Date.now();
let chosenWeek=null,chosenSlot=null,bookingCalendarOpen=false,myTab='upcoming',adminTab='bookings',cancelId='',authRecovery='',prepBooking='',busy=false;
let bookEditId='',languageEditorId='',selectedLessonDuration=null,selectedLessonType='';
let learningDraft=null;
let coordinationOpen=false,coordinationSelected='',coordinationOpener=null;
const coordinationDrafts=new Map(),coordinationCache=new Map(),coordinationLoading=new WeakSet();

const activePreferenceSteps=()=>preferenceSteps.map(step=>step.key==='language'?{...step,options:S.languageCatalog().filter(l=>l.id===me()?.learningPreferences?.language||(!l.id.startsWith('l-')&&l.id!=='si')||db().enabled.includes(l.id)).map(l=>[l.id,l.name])}:step);
function learningDestination(mode,language){
 if(mode==='edit')return 'account';
 if(db().draft)return 'confirm';
 return language&&publicTeacherList().some(t=>publicLanguages(t).includes(language))?'teachers/'+language:'languages';
}
function learningPage(mode){
 if(!me())return login();
 if(!me().profileCompleted)return onboarding();
 if(me().role!=='student')return accountPage();
 if(!learningDraft||learningDraft.uid!==me().id){
  learningDraft={uid:me().id,step:0,answers:{interests:[],...me().learningPreferences}};
 }
 const {step,answers}=learningDraft,{key,title,hint,options}=activePreferenceSteps()[step],multiple=key==='interests',last=step===preferenceSteps.length-1;
 const picked=id=>multiple?answers.interests.includes(id):answers[key]===id;
 const selectedLanguage=lang(answers.language)?.name;
 return `<div class="wrap narrow"><section class="panel learning-wizard" aria-labelledby="learning-question">
  <div class="learning-progress"><span>학습 설정</span><span>${step+1} / ${preferenceSteps.length}</span></div>
  <progress value="${step+1}" max="${preferenceSteps.length}" aria-label="학습 설정 진행률"></progress>
  <h1 class="page-title" id="learning-question" tabindex="-1">${title}</h1>
  ${step===1&&selectedLanguage?`<p class="muted">${esc(selectedLanguage)} 기준으로 골라 주세요.</p>`:hint?`<p class="muted">${hint}</p>`:''}
  <form id="learning-form" data-mode="${mode==='edit'?'edit':'join'}">
   <fieldset class="learning-options"><legend class="sr-only">${title}</legend>${options.map(([id,label])=>`<label><input type="${multiple?'checkbox':'radio'}" name="choice" value="${id}" ${picked(id)?'checked':''} ${multiple?'':'required'}><span>${esc(label)}</span></label>`).join('')}</fieldset>
   <div class="learning-actions">${step?`<button class="btn light" type="button" data-action="learning-prev">이전</button>`:''}<a class="text-link" href="#/${learningDestination(mode)}">${mode==='edit'?'취소':'나중에 하기'}</a><button class="btn" type="submit">${last?'학습 설정 저장':'다음'} ${icon('arrow')}</button></div>
  </form>
 </section></div>`;
}
function readLearningChoice(form){
 const {key}=preferenceSteps[learningDraft.step],values=new FormData(form).getAll('choice');
 if(key!=='interests'&&!values.length)return;
 if(key==='language'&&learningDraft.answers.language!==values[0])delete learningDraft.answers.level;
 learningDraft.answers[key]=key==='interests'?values:values[0];
}
function renderLearningQuestion(){
 render();
 $('#learning-question')?.focus();
}
function learningSettingsLink(user){
 const answers=user.learningPreferences;
 const summary=answers?activePreferenceSteps().flatMap(({key,options})=>{
  const picked=key==='interests'?answers.interests:[answers[key]];
  return options.filter(([id])=>picked.includes(id)).map(([,label])=>label);
 }).join(' · '):'관심 언어와 학습 목표를 설정할 수 있어요.';
 return `<section class="panel"><h2>학습 설정</h2><p>${esc(summary)}</p>${button('learning/edit',answers?'학습 설정 수정':'학습 설정 시작',true)}</section>`;
}
let mapRegion='';
let filters={q:'',language:'',topic:'',level:'',category:''};
const iconPaths={expand:'M14 4h6v6M20 4l-7 7M10 20H4v-6m0 6 7-7',shrink:'M20 10h-6V4m0 6 6-6M4 14h6v6m0-6-6 6',close:'m6 6 12 12M18 6 6 18',home:'M3 10 12 3l9 7v10H15v-7H9v7H3Z',book:'M12 5C9 3 5 3 2 4v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v15',chat:'M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5ZM7 10h10M7 14h6',compass:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM16 8l-3 5-5 3 3-5Z',arrow:'M5 12h14m-5-5 5 5-5 5',search:'M21 21l-6-6m2-6a7 7 0 1 0-14 0 7 7 0 0 0 14 0',clock:'M12 8v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',people:'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3M16 3a4 4 0 0 1 0 8m6 10v-3a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6',flower:'M12 9c-8-12-15 0-5 3-13 4-3 15 3 5 1 14 15 6 7-1 14 1 11-13 0-9 3-13-11-13-5 2Z',play:'m8 4 13 8-13 8Z',globe:'M2 12h20M12 2a17 17 0 0 0 0 20 17 17 0 0 0 0-20Zm10 10a10 10 0 1 1-20 0 10 10 0 0 1 20 0'};
const icon=name=>`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[name]||iconPaths.arrow}"/></svg>`;
function toast(message){$('#toast').textContent=message;$('#toast').style.display='block';clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>$('#toast').style.display='none',4200);}
function go(path){if(location.hash==='#/'+path)render();else location.hash='/'+path;}
const back=(path='',text='홈으로')=>`<a class="back" href="#/${path}">← ${text}</a>`;
const button=(path,text,light=false)=>`<a class="btn ${light?'light':''}" href="#/${path}" ${path==='requests'?'data-coordination-open':''}>${text} ${icon('arrow')}</a>`;
const tag=(text,warm=false)=>`<span class="pill ${warm?'orange':''}">${esc(text)}</span>`;
const demoNote=()=>`<div class="notice">로그인과 예약은 서버에 저장됩니다. 강사·동화책은 시연용 예시이며 AI 수업안은 샘플입니다. 화상 수업은 직접 만든 Google Meet 링크로 연결합니다.</div>`;
function empty(title,text='다른 언어나 주제로 새로운 만남을 찾아보세요.',path='languages',label='언어 둘러보기'){return `<div class="empty">${icon('flower')}<h3>${title}</h3><p>${text}</p>${button(path,label,true)}</div>`;}
const denied=(role='')=>`<div class="wrap narrow">${back()}${empty('이 화면을 이용할 권한이 없어요.',role?'승인된 '+role+' 계정으로 접속해 주세요.':'로그인 상태와 권한을 확인해 주세요.','login','로그인하기')}</div>`;
const notFound=()=>`<div class="wrap narrow">${back()}${empty('지금은 이 페이지를 만날 수 없어요.','주소를 확인하거나 다른 콘텐츠를 둘러보세요.','','홈으로')}</div>`;
const steps=n=>`<div class="steps" aria-label="수업 신청 단계">${['언어','선생님','수업·일정','신청 확인'].map((x,i)=>`<span class="${i===n?'active':''}" ${i===n?'aria-current="step"':''}>${String(i+1).padStart(2,'0')} ${x}</span>${i<3?'<span>›</span>':''}`).join('')}</div>`;
const pageHead=(k,t,d)=>`<div class="page-heading"><div class="eyebrow">${k}</div><h1 class="page-title">${t}</h1><p class="lead">${d}</p></div>`;
const sectionHead=(k,t,d='',path='',link='더 보기')=>`<div class="section-head"><div><div class="eyebrow">${k}</div><h2>${t}</h2>${d?`<p>${d}</p>`:''}</div>${path?`<a class="text-link" href="#/${path}">${link} ↗</a>`:''}</div>`;
function externalLinks(){return `<div class="mission-links"><a class="btn" href="https://asianhub.kr/" target="_blank" rel="noopener noreferrer" aria-label="아시안허브 홈페이지 (새 탭)">아시안허브 홈페이지 ↗</a><a class="btn light" href="https://smartstore.naver.com/asianhub2013" target="_blank" rel="noopener noreferrer" aria-label="그림책 스토어 (새 탭)">그림책 스토어 ↗</a></div>`;}
const roster=()=>S.roster();
const coordination=makeCoordinationUI({esc,back,button,tag,icon,pageHead,notFound,membershipGate,languageFields});
const lessonReviews=makeLessonReviewUI(esc,runAction,refreshChatChrome);
const lessonAlerts=makeLessonAlerts({state:db,esc,icon});
function header(){const u=me(),route=location.hash.split('/')[1]||'',unread=notificationUnread();const links=[['books','동화책 보기'],['about','서비스 소개'],...(u?(u.role==='teacher'?[['teacher','내 수업']]:[['languages','수업 예약'],...(u.role==='student'?[['my','내 수업']]:[])]):[])];$('#header').innerHTML=`<a href="#/" class="brand" aria-label="Welcome home 아시안허브 홈"><span class="brand-house">${icon('home')}</span><span class="brand-wordmark">Welcome<span class="brand-accent"> home</span><small>아시안허브</small></span></a><nav aria-label="주 메뉴">${languageControl()}${links.map(([p,n])=>`<a class="nav-item ${route===p?'current':''}" href="#/${p}">${n}</a>`).join('')}${u?`<a class="nav-bell nav-chat" href="#/messages" data-chat-open="inbox" data-hover-popup="messages" aria-controls="chat-panel" aria-expanded="${!!chatPanel}" aria-label="${chatBadgeLabel()}">${icon('chat')}<span class="nav-chat-count" aria-hidden="true">${chatCountLabel()}</span></a><a class="nav-bell nav-notice" href="#/notifications" data-notice-open data-hover-popup="notifications" aria-controls="chat-panel" aria-expanded="${noticePopup}" aria-label="알림 · 읽지 않은 소식 ${unread}개">${icon('bell')}<span class="nav-chat-count" aria-hidden="true">${countLabel(unread)}</span></a><a class="nav-login" href="#/${u.role==='admin'?'admin':'account'}">MY</a>`:'<a class="nav-login" href="#/signup" aria-label="로그인 또는 회원가입"><span class="auth-label-full">로그인 / 회원가입</span><span class="auth-label-short" aria-hidden="true">로그인·가입</span></a>'}<button class="menu-toggle" data-action="menu" aria-expanded="false" aria-controls="mobile-menu" aria-label="메뉴 열기">☰</button></nav><div id="mobile-menu" class="mobile-menu" hidden>${[...links,...(u?[['messages','메시지함'],['notifications','나에게 온 소식']]:[]),['notices','공지사항'],['privacy','개인정보·권리 안내']].map(([p,n])=>`<a href="#/${p}" ${p==='messages'?'data-chat-open="inbox"':p==='notifications'?'data-notice-open':p==='requests'?'data-coordination-open':''}>${n}</a>`).join('')}</div>`;}
function footer(){
 const brand=`<a href="#/" class="brand" aria-label="Welcome home 아시안허브 홈"><span class="brand-house">${icon('home')}</span><span class="brand-wordmark">Welcome<span class="brand-accent"> home</span><small>아시안허브</small></span></a>`;
 const official='<a href="https://asianhub.kr/" target="_blank" rel="noopener noreferrer">아시안허브 공식 홈페이지 <span aria-hidden="true">↗</span><span class="sr-only"> (새 탭)</span></a>';
 const store='<a href="https://smartstore.naver.com/asianhub2013" target="_blank" rel="noopener noreferrer">네이버 그림책 스토어 <span aria-hidden="true">↗</span><span class="sr-only"> (새 탭)</span></a>';
 const bottom=`<div class="footer-bottom"><span>© 2026 AsianHub · Welcome Home 팀 시제품</span><a href="#/privacy">개인정보·권리 안내</a><a href="mailto:info@asianhub.kr">아시안허브 문의</a><span>결제 없는 수업 신청</span></div>`;
 const intro='<p>서로 다른 언어, 함께 머무는 배움.<br>당신의 이야기를 환영합니다.</p>';
 const isHome=!location.hash.replace(/^#\/?/,'');
 if(!isHome){
  $('#footer').innerHTML=`<div class="footer-top">${brand}${intro}<div class="footer-links"><a href="#/about">서비스 소개</a><a href="#/notices">공지사항</a>${official}${store}</div></div>${bottom}`;
  return;
 }
 $('#footer').innerHTML=`<div class="home-footer-grid">
  <div class="home-footer-brand">${brand}${intro}</div>
  <nav class="home-footer-nav" aria-label="웰컴홈 하단 메뉴">
   <div><h2>배움 둘러보기</h2><ul>${me()?.role==='teacher'?'<li><a href="#/schedule">가능한 시간 설정</a></li>':`<li><a href="#/languages">${me()?'수업 예약':'언어별 수업 둘러보기'}</a></li>`}<li><a href="#/books">다문화 동화책</a></li><li><a href="#/about">서비스 소개</a></li></ul></div>
   <div><h2>이용 안내</h2><ul><li><a href="#/demo-guide">수업 신청·참여 방법</a></li><li><a href="#/notices">공지사항</a></li><li><a href="${me()?.role==='teacher'?'#/teacher':me()?'#/my':'#/signup'}">${me()?'내 수업':'로그인 / 회원가입'}</a></li></ul></div>
   <div><h2>아시안허브 공식 채널</h2><ul><li>${official}</li><li>${store}</li><li><a href="${officialChannel}" target="_blank" rel="noopener noreferrer">아시안허브 YouTube <span aria-hidden="true">↗</span><span class="sr-only"> (새 탭)</span></a></li></ul></div>
  </nav>
 </div>${bottom}`;
}
function languageCards(){const available=new Set(publicTeacherList().flatMap(publicLanguages));const choices=S.languageCatalog().filter(l=>db().enabled.includes(l.id)&&available.has(l.id));if(!choices.length)return empty('수업 가능한 언어를 준비하고 있어요.','공개된 선생님과 수업이 등록되면 이곳에서 볼 수 있어요.','teachers','강사 소개 보기');return `<div class="language-grid">${choices.map(l=>`<a class="language-card" href="#/teachers/${l.id}"><div class="language-top">${languageFlag(l,esc)}<span class="tiny-arrow">↗</span></div>${l.english?`<span class="language-en">${esc(l.english)}</span>`:''}<div class="language-name-row"><h3>${esc(l.name)}</h3>${l.hello?`<p class="greeting" dir="auto">${esc(l.hello)}</p>`:''}</div></a>`).join('')}</div>`;}
function cover(b,small=false){if(b.cover)return `<img class="catalog-book-cover ${small?'catalog-book-cover-small':''}" src="${esc(b.cover)}" alt="${esc(b.title)} 표지" loading="lazy">`;return `<div class="story-cover ${b.color} ${small?'small-cover':''}"><div class="cover-stamp">WELCOME HOME · SAMPLE</div><div class="cover-title">${b.title}</div><div class="cover-scene ${b.scene}" aria-hidden="true"><i class="cover-sun"></i><i class="cover-hill h1"></i><i class="cover-hill h2"></i><span class="scene-object">${({table:'🍚',lantern:'🏮',seasons:'✉️',wind:'🏡'})[b.scene]}</span></div><div class="cover-subtitle">${b.subtitle}</div></div>`;}
function bookCard(b){return `<a class="story-card" href="#/books/${esc(b.id)}"><div class="story-card-art">${cover(b,true)}</div><div class="story-card-body"><div class="tags">${tag('등록 도서',true)}${lang(b.lang)?tag(esc(lang(b.lang).name)):''}</div><h3>${esc(b.title)}</h3>${b.summary?`<p>${esc(b.summary)}</p>`:''}<span class="text-link">도서 소개 ↗</span></div></a>`;}
function teacherCard(t,lesson='',language='',recommended=false){const path=`profile/${t.id}/${lesson||t.types[0]}${language?'/'+language:''}`;return `<article class="teacher-tile"><a class="teacher-card" href="#/${language||lesson?path:`teachers/${t.id}`}"><div class="portrait ${t.color}">${hasTeacherBackground(t.background)?`<img class="teacher-card-background" src="${esc(t.background)}" alt="" loading="lazy">`:''}${hasTeacherPhoto(t.photo)?`<img class="teacher-card-avatar" src="${esc(t.photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:`<span class="portrait-shape"></span><span class="portrait-face">${esc(t.emoji)}</span>`}<span class="portrait-label">공개 강사</span></div><div class="teacher-body"><span class="teacher-language">${esc(languageNames(publicLanguages(t)))} 수업 · ${esc(t.country||lang(t.lang)?.country||'')}</span><h3>${teacherOriginFlag(t.country,esc)}${esc(t.name)} 선생님</h3>${recommended?tag('내 학습 목표에 맞는 추천',true):''}${lessonReviewSummary(db().reviewsByTeacher?.[t.id])}<p>${esc(t.intro)}</p>${t.koreanLevel||t.topikLevel?`<p class="small muted">한국어 · ${[t.koreanLevel,t.topikLevel&&`TOPIK ${t.topikLevel}급`].filter(Boolean).map(esc).join(' · ')}</p>`:''}<div class="tags">${t.level.map(x=>tag(x)).join('')}${t.interests.slice(0,3).map(x=>tag(x)).join('')}</div><div class="tags teacher-offerings" aria-label="제공 수업">${t.types.map(id=>tag(type(id).name,true)).join('')}</div></div></a><div class="teacher-tile-actions">${button(path,'수업·일정 보기')}${db().contactTeachers?.includes(t.id)?coordination.contact(t):''}</div></article>`;}
function upcomingBanner(){const b=me()&&db().bookings.filter(b=>b.user===me().id&&S.activeBooking(b)&&!isPast(b)).sort((a,b)=>S.startsAt(a)-S.startsAt(b))[0];return b?`<div class="upcoming"><span>${icon('clock')} ${S.formatDate(b.date)} ${b.time} · ${esc(teacher(b.teacher).name)} 선생님 · ${statusNames[b.status]}</span><a href="#/my">내 수업 확인 →</a></div>`:'';}
function publicTeacherList(){return roster().map(entry=>teacher(entry.id)).filter(t=>t.published===true&&t.types.length&&publicLanguages(t).length);}
function teacherFrom(t,country){return matchesMapCountry(t.country,country);}
function homeWorld(){
 const origins=new Set(publicTeacherList().map(t=>countryForOrigin(t.country)?.id));
 return renderHomeMap(mapRegion,country=>origins.has(country.id));
}
function homeBookings(){
 if(!me())return '';
 const list=db().bookings.filter(b=>['requested','confirmed'].includes(b.status)&&(b.user===me().id||me().role==='teacher'&&b.teacher===me().teacherId)&&+S.startsAt(b)+b.duration*60000>Date.now()).sort((a,b)=>S.startsAt(a)-S.startsAt(b));
 if(!list.length)return '';
 return `<section class="home-upcoming" aria-labelledby="home-upcoming-title"><div class="home-upcoming-window"><div class="home-upcoming-heading"><h2 id="home-upcoming-title">다가오는 내 수업</h2><a class="text-link" href="#/${me().role==='teacher'?'teacher':'my'}">전체 수업 보기</a></div><div class="home-upcoming-list">${list.slice(0,3).map(b=>`<article class="home-lesson"><div class="home-lesson-date"><small>${Number(b.date.slice(5,7))}월</small><strong>${Number(b.date.slice(8))}</strong></div><div><span class="pill">${b.status==='confirmed'?'예약 확정':'선생님 확인 중'}</span><h3>${S.formatDate(b.date)} · ${b.time}–${endTime(b)}</h3><p>${esc(teacher(b.teacher)?.name||'강사')} 선생님 · ${esc(lang(b.lang)?.name)} · ${esc(type(b.type)?.name)} · ${b.duration}분</p><a class="text-link" href="#/my/${b.id}">예약 내용 보기</a>${b.status==='confirmed'&&safeMeetingUrl(b.meeting)?`<a class="btn" href="${esc(b.meeting)}" target="_blank" rel="noopener noreferrer">수업 참여</a>`:''}</div></article>`).join('')}</div></div></section>`;
}
function home(){return `${homeBookings()}<section class="hero"><div class="hero-inner"><div class="hero-copy"><div class="eyebrow"><span class="little-flower">✿</span> WELCOME HOME, WELCOME TO ASIANHUB</div><h1>언어를 배우고,<br><em>서로의 세계를 만나요.</em></h1><p>한마디의 인사, 한 권의 동화책, 한 사람의 이야기.<br>그 문화를 살아온 선생님과 함께하는 다정한 배움.</p><div class="hero-actions">${me()?.role==='teacher'?button('schedule','가능한 시간 설정'):button('languages','새로운 언어 만나기')}${button('books','동화책 둘러보기',true)}</div><div class="hero-note"><span class="mini-faces">👩🏻 👩🏼 👩🏻‍🦱</span> 모국어와 문화의 경험이, 우리의 배움이 됩니다.</div></div>${homeWorld()}</div></section>`;}
function languagesPage(){if(me()?.role==='teacher')return teacherDashboard();return `<div class="wrap">${back()}${steps(0)}${pageHead('YOUR NEXT HELLO','어떤 언어를 만나볼까요?','언어를 고르면 그 언어로 수업하는 선생님과 제공 수업을 바로 볼 수 있어요.')}${languageCards()}</div>`;}
function filterMatches(item,language=filters.language){const text=[item.title,item.name,item.intro,item.summary,item.culture,...(item.interests||[]),...(item.topics||[])].join(' ').toLowerCase();return (!filters.q||text.includes(filters.q.toLowerCase()))&&(!language||item.lang===language)&&(!filters.level||(Array.isArray(item.level)?item.level.includes(filters.level):item.level===filters.level))&&(!filters.topic||item.topic===filters.topic||item.interests?.includes(filters.topic)||item.topics?.includes(filters.topic));}
function filterForm(kind,category=false,language=''){return `<form id="filter-form" class="filter-bar"><div class="search-field">${icon('search')}<label class="sr-only" for="filter-query">검색어</label><input id="filter-query" name="q" type="search" value="${esc(filters.q)}" placeholder="${kind==='books'?'제목이나 이야기 속 주제 검색':'선생님, 관심 분야, 주제 검색'}"></div>${language?'':`<label class="sr-only" for="filter-language">언어</label><select id="filter-language"><option value="">모든 언어</option>${S.languageCatalog().filter(l=>db().enabled.includes(l.id)).map(l=>`<option value="${l.id}" ${filters.language===l.id?'selected':''}>${esc(l.name)}</option>`).join('')}</select>`}<label class="sr-only" for="filter-topic">주제</label><select id="filter-topic"><option value="">모든 주제</option>${['일상','음식','문화','동화책','여행','유학','출장','가족'].map(x=>`<option value="${x}" ${filters.topic===x?'selected':''}>${x}</option>`).join('')}</select><label class="sr-only" for="filter-level">난이도</label><select id="filter-level"><option value="">모든 난이도</option>${['입문','초급','중급'].map(x=>`<option value="${x}" ${filters.level===x?'selected':''}>${x}</option>`).join('')}</select>${category?`<label class="sr-only" for="filter-category">수업 유형</label><select id="filter-category"><option value="">모든 수업</option>${lessonTypes.map(t=>`<option value="${t.id}" ${filters.category===t.id?'selected':''}>${t.name}</option>`).join('')}</select>`:''}<button class="btn" type="submit">검색</button><button class="filter-reset" type="button" data-action="reset-filters">초기화</button></form>`;}
function teachersPage(language='',lesson='',origin=''){const country=mapCountries.find(entry=>entry.id===origin);if(origin&&!country)return notFound();if(language&&(!lang(language)||!db().enabled.includes(language))||lesson&&!type(lesson))return notFound();const filtered=publicTeacherList().filter(t=>(!country||teacherFrom(t,country))&&(!(language||filters.language)||publicLanguages(t).includes(language||filters.language))&&(!lesson||t.types.includes(lesson))&&filterMatches(t,'')&&(!filters.category||t.types.includes(filters.category)));const preferences=me()?.learningPreferences,selected=language||filters.language;const personalized=selected&&preferences?.language===selected;const list=personalized?rankTeachers(filtered,preferences,db().reviewsByTeacher):filtered;
 const heading=pageHead('PEOPLE MAKE THE DIFFERENCE',language?`${esc(lang(language).name)}, 함께 이야기할 선생님`:country?`${country.name} 출신 선생님`:'어떤 이야기를 가진 선생님을 만날까요?',country?'선생님이 실제로 제공하는 수업 언어와 유형을 카드에서 확인하세요.':(lesson?type(lesson).name+' · ':'')+'언어뿐 아니라 살아온 문화와 경험을 함께 나누는 만남.');
 return `<div class="wrap">${back(language?'languages':'',language?'언어 다시 선택':country?'홈 지도로':'홈으로')}${language?steps(1):''}${language?`<div class="language-page-heading">${heading}${languageGuide(lang(language),esc)}</div>`:heading} ${filterForm('teachers',true,language)}<h2>온라인 회화 강사</h2><div class="results-count">${list.length}명의 선생님</div>${list.length?`<div class="teacher-grid">${list.map((t,i)=>teacherCard(t,lesson,selected,personalized&&i===0)).join('')}</div>`:empty(country?'이 지역의 공개 강사 프로필을 준비 중이에요.':'조건에 맞는 선생님을 준비하고 있어요.',country?'현재 공개된 다른 지역의 선생님을 둘러볼 수 있어요.':'검색 조건을 바꾸거나 다른 언어를 살펴보세요.',language?'languages':'teachers',language?'다른 언어 보기':'모든 선생님 보기')}${!country&&!language&&!lesson?officialDirectory():''}</div>`;}
function videoPanel(t){const url=t.videoUrl;if(url){const yt=youtubeId(url);if(yt)return externalVideoGate({url:'https://www.youtube-nocookie.com/embed/'+yt,title:t.name+' 선생님의 수업 소개 영상',esc});if(safeMediaUrl(url))return externalVideoGate({url,title:t.name+' 선생님의 수업 소개 영상',esc,youtube:false});}return `<div class="video-empty">${icon('play')}<strong>선생님의 수업 영상을 준비하고 있어요.</strong><p>공개 확인을 마친 영상이 등록되면 볼 수 있습니다.</p></div>`;}
function teacherDetail(id){return profile(id);}
function bookStoreLink(){return `<a class="btn book-store-link" href="https://smartstore.naver.com/asianhub2013" target="_blank" rel="noopener noreferrer">네이버 스마트스토어에서 책 구매하기<span class="sr-only"> (새 탭)</span></a>`;}
function booksPage(){const list=liveBooks().filter(b=>filterMatches(b));return `<div class="wrap">${back()}${pageHead('LITTLE STORIES, SHARED WORLDS','동화책 속으로, 한 걸음.','다른 언어로 읽는 이야기에서 닮은 마음을 발견해 보세요. 로그인 없이 볼 수 있어요.')}<div class="book-store-banner"><p>마음에 드는 이야기를 책으로 만나보세요.</p>${bookStoreLink()}</div>${filterForm('books')}<div class="results-count">${list.length}권의 이야기</div>${list.length?`<div class="books-grid">${list.map(bookCard).join('')}</div>`:empty('조건에 맞는 동화책이 없어요.','다른 주제나 언어로 검색해 보세요.','books','동화책 목록으로')}</div>`;}
function bookDetail(id){const catalog=catalogBooks().find(b=>b.id===id&&b.published);if(catalog)return `<div class="wrap catalog-book-detail">${back('books','동화책 목록으로')}<div class="book-detail-grid"><div class="book-detail-art catalog-book-art">${cover(catalog)}</div><div>${tag('등록 도서',true)}<h1 class="page-title"><span translate="no">${esc(catalog.title)}</span></h1>${lang(catalog.lang)?tag(esc(lang(catalog.lang).name)):''}${catalog.summary?`<p class="prose"><span translate="no">${esc(catalog.summary)}</span></p>`:''}${publicBookPreview(catalog)}<div class="book-purchase-action">${bookStoreLink()}</div></div></div></div>`;return notFound();}

function membershipGate(){return authShell('다음 만남은, 회원으로 함께해요.','강사 소개와 동화책, 공식 영상은 누구나 볼 수 있어요. 실시간 회화 예약은 로그인 후 이용할 수 있습니다.',`${privacyLoginNotice()}<div class="membership-benefits"><strong>회원이 되면 이런 배움이 열려요.</strong><p>Free Talk · 일상과 문화를 나누는 1:1 대화<br>Purpose Course · 여행·유학·출장을 위한 표현<br>Book Talk · 그림책과 함께 나누는 언어와 문화</p></div>${button('signup','가입하고 실시간 회화 시작하기')}<p class="auth-bottom">이미 회원이신가요? <a class="text-link" href="#/login">로그인</a></p>${button('teachers','강사 소개 먼저 둘러보기',true)}`);}
const teacherApplicationsUI=makeTeacherApplicationUI({esc,back,pageHead,button});
function teacherApplicationPage(mode=''){
 if(!me())return authShell('강사로 함께해 주세요.','회사에서 등록한 프로필이 있어도 먼저 본인의 계정으로 로그인해 주세요.',`<p class="prose">로그인 → 강사 신청서 작성 → 운영자 확인 → 강사 화면 이용 순서로 진행합니다.</p><a class="btn full" href="${S.signinUrl('teacher-apply')}" target="_top">로그인하고 강사 등록하기</a><p class="small muted">신청 후 운영자가 승인하기 전까지 강사 권한은 부여되지 않습니다.</p><a class="text-link" href="#/login">학습자로 로그인하기</a>`);
 if(me().role==='teacher')return teacherDashboard();
 if(me().role==='admin')return `<div class="wrap narrow">${back()}<p class="notice">현재 운영자 계정입니다. 강사 신청은 강사 본인의 계정에서 제출해 주세요.</p>${button('admin','운영 관리로')}</div>`;
 return teacherApplicationsUI.application(mode==='edit');
}
function teacherApplicationLink(){return me()?.role==='student'?`<div class="teacher-join-link"><p>선생님으로 함께하고 싶으신가요?</p><a class="btn light full" href="#/teacher-apply">${db().teacherApplication?'강사 신청 현황 보기':'강사로 등록하기'}</a></div>`:'';}
function onboarding(){if(!me())return signup();return authShell('어떻게 불러드릴까요?','이름을 저장하면 실시간 회화 예약을 시작할 수 있어요. 전화번호는 선택사항입니다.',`${privacyLoginNotice()}<form id="onboarding-form" class="panel form"><label for="join-name">이름 또는 별명</label><input id="join-name" name="name" autocomplete="name" value="${esc(me().name==='새로운 이웃'?'':me().name)}" maxlength="40" required><label for="join-phone">전화번호 (선택)</label><input id="join-phone" name="phone" type="tel" autocomplete="tel" value="${esc(me().phone)}" maxlength="25" placeholder="010-1234-5678"><p class="small muted">입력한 전화번호는 본인과 운영자만 회원 관리용으로 확인합니다. 지금은 전화번호 인증이나 문자 발송을 하지 않습니다. 전화번호 없이도 가입할 수 있어요.</p><div class="notice">선생님과 실시간으로 이야기하고, 내 수업에서 예약과 수업자료를 모아보세요. 결제 없이 시연할 수 있습니다.</div><button class="btn full" type="submit">저장하고 계속하기 ${icon('arrow')}</button></form>${teacherApplicationLink()}`);}
function portal(){if(!me())return login();if(me().role==='admin')return admin();if(me().role==='teacher')return teacherDashboard();if(db().teacherApplication)return teacherApplicationPage();if(!me().profileCompleted)return onboarding();return languagesPage();}
function officialPlayer(p){return externalVideoGate({url:'https://www.youtube-nocookie.com/embed/'+p.video,title:p.title,esc})+`<a class="text-link video-fallback" href="https://www.youtube.com/watch?v=${p.video}" target="_blank" rel="noopener noreferrer">YouTube에서 원본 영상 보기 ↗</a>`;}
function officialCard(p){return `<article class="panel official-video-card">${officialPlayer(p)}<div class="tags">${tag(p.label)}${tag('공식 채널 공개 영상',true)}</div><h3>${esc(p.topic)}</h3><p class="prose">${esc(p.name)} 선생님과 만나는 아시안허브의 언어와 문화.</p><a class="btn light" href="#/teachers/${p.id}">${esc(p.name)} 강사 소개 보기 ${icon('arrow')}</a></article>`;}
function officialDirectory(){const list=officialPeople.filter(p=>(!filters.q||[p.name,p.topic,p.label].join(' ').includes(filters.q))&&(!filters.language||({'vi':'official-yoon-arin','zh':'official-wang-ke'})[filters.language]===p.id)&&!filters.level&&!filters.category&&!filters.topic);return list.length?`<section class="official-directory"><div class="section-head"><div><span class="eyebrow">MEET ASIANHUB</span><h2>공식 영상으로 만나는 강사</h2><p>아시안허브 공개 영상에 소개된 선생님들을 만나보세요.</p></div></div><div class="official-grid">${list.map(p=>`<a class="panel official-profile-card" href="#/teachers/${p.id}"><span class="pill">${p.label}</span><h3>${p.name} 선생님</h3><p class="prose">${p.topic}</p><span class="text-link">강사 소개와 영상 보기 →</span></a>`).join('')}</div></section>`:'';}
function officialTeacher(id){const p=officialPeople.find(p=>p.id===id);if(!p)return notFound();return `<div class="wrap narrow">${back('teachers','강사 소개 목록으로')}${pageHead('PEOPLE OF ASIANHUB',esc(p.name)+' 선생님',esc(p.topic))}<div class="tags">${tag(p.label)}${tag('아시안허브 공식 영상 소개',true)}</div><section class="panel"><h3>영상 속 선생님을 만나세요.</h3><p class="prose">${esc(p.intro)}</p>${officialPlayer(p)}</section><div class="notice">이 소개는 공식 채널의 공개 영상에 나온 정보로 구성했습니다. 현재 이 강사의 실시간 회화 예약 일정은 등록되지 않았습니다.</div>${button('about','아시안허브의 다른 서비스 보기',true)}</div>`;}
function authShell(title,desc,content){return `<div class="wrap auth-wrap">${back(db().draft?'confirm':'',db().draft?'신청으로 돌아가기':'홈으로')}<div class="auth-layout"><aside class="auth-welcome"><span class="big-home">${icon('home')}</span><div class="eyebrow">YOU ARE ALWAYS WELCOME</div><h2>새로운 언어도,<br>낯선 만남도.<br><em>여기서는 편안하게.</em></h2><p>다른 언어로 시작해<br>더 가까운 우리가 됩니다.</p><span class="auth-flower">✿</span></aside><section><h1 class="page-title">${title}</h1><p class="lead">${desc}</p>${content}<div class="auth-disclaimer">인증은 ChatGPT에서 안전하게 진행합니다.<br>프로필과 예약은 서버에 저장되며 결제는 없습니다.</div></section></div></div>`;}
function login(){if(db().accountWithdrawn)return withdrawnMembership();if(me()&&!me().profileCompleted)return onboarding();if(me())return `<div class="wrap narrow">${back()}${empty('이미 로그인되어 있어요.','이어서 나의 수업을 확인해 보세요.',db().draft?'confirm':me().role==='student'?'my':me().role,'이어서 이용하기')}<button class="btn light full" data-action="logout">다른 계정으로 로그인</button>${teacherApplicationLink()}</div>`;return authShell('반가워요, 다시 만나요.',db().draft?'선택한 수업을 기억하고 있어요. 로그인 후 신청을 이어가세요.':'간편하게 로그인하고, 나의 배움을 이어가세요.',`${privacyLoginNotice()}<a class="btn full" href="${S.signinUrl()}" target="_top">ChatGPT 계정으로 시작하기 ${icon('arrow')}</a><a class="btn light full teacher-join-button" href="#/teacher-apply">강사로 등록하기</a><p class="prose">일반 가입은 학습자로 시작합니다. 강사로 등록하려면 신청서를 제출하고 운영자 승인을 받아 주세요.</p><div class="notice">예약과 내 정보는 서버에 저장되어 다른 기기에서도 이어집니다. 강사 권한은 운영자가 승인해요.</div><p class="small muted">ChatGPT 계정이 필요합니다. 비밀번호 관리와 재설정은 ChatGPT 로그인 화면에서 진행해 주세요.</p><a class="text-link" href="#/demo-guide">수업 시연 방법 보기 →</a>`);}
function signup(){if(db().accountWithdrawn)return withdrawnMembership();if(me())return me().profileCompleted?accountPage():onboarding();return authShell('첫 대화가, 새로운 세계의 시작.','보고 듣는 배움에서, 직접 이야기하는 배움으로. 회원가입 후 선생님과 실시간으로 만나보세요.',`<div class="membership-benefits"><span class="pill">회원 전용 · 1:1 실시간 회화 예약</span><h3>나에게 맞는 수업을 골라보세요.</h3><p><strong>Free Talk</strong> · 일상과 문화에 대해 편안하게 대화해요.<br><strong>Purpose Course</strong> · 여행·유학·출장의 필요한 순간을 준비해요.<br><strong>Book Talk</strong> · 그림책을 함께 읽고 이야기를 나눠요.</p></div><a class="btn full" href="${S.signinUrl('onboarding')}" target="_top">ChatGPT 계정으로 가입 시작하기 ${icon('arrow')}</a><a class="btn light full teacher-join-button" href="#/teacher-apply">강사로 등록하기</a><p class="small muted">만 14세 미만의 가입은 보호자와 함께 아시안허브에 먼저 문의해 주세요. 일반 가입은 인증 후 이름과 전화번호(선택)를 입력합니다. 강사 등록은 추가 정보를 작성하고 승인을 받아요.</p><div class="auth-links"><a href="#/login">이미 회원이에요 · 로그인</a><a href="#/about">공식 영상 먼저 보기 →</a></div>`);}
function reset(){return login();}
function profile(id,lesson,language){
 const d=db().draft;
 const draft=d?.teacher===id&&(!lesson||d.type===lesson)&&(!language||!d.language||d.language===language)?d:null;
 return coordination.profile(id,selectedLessonType||lesson||draft?.type,{language:language||draft?.language,slot:chosenSlot??draft?.slot,week:chosenWeek,duration:selectedLessonDuration||db().slots.find(s=>s.id===draft?.slot)?.duration||db().duration});
}
function confirmation(){if(me()?.role==='teacher')return teacherDashboard();if(!me())return membershipGate();if(!me().profileCompleted)return onboarding();const d=db().draft;if(!d)return `<div class="wrap narrow">${back()}${empty('선택한 수업이 없어요.','선생님과 시간을 먼저 골라주세요.')}</div>`;if(!me())return login();const t=teacher(d.teacher),language=d.language||teachingLanguages(t)[0],s=db().slots.find(s=>s.id===d.slot);if(!t||t.published!==true||!publicLanguages(t).includes(language)||!t.types.includes(d.type)||!S.slotFree(s))return `<div class="wrap narrow">${empty('선택한 시간이 마감됐어요.','다른 예약 가능한 시간을 선택해 주세요.',t&&publicLanguages(t).length?`teachers/${publicLanguages(t)[0]}`:'languages','일정 다시 선택')}</div>`;return `<div class="wrap narrow">${back(`profile/${t.id}/${d.type}/${language}`,'일정 다시 선택')}${steps(3)}${pageHead('ONE MORE STEP TO SAY HELLO','이 만남을 신청할까요?','신청을 보내면 선생님이 확인한 후 확정해 드려요.')}<dialog id="booking-confirmation" class="booking-confirmation" aria-labelledby="booking-confirmation-title"><div class="confirmation-heading"><h2 id="booking-confirmation-title">예약 내용 확인</h2><a class="chat-control" href="#/profile/${t.id}/${d.type}/${language}" aria-label="예약 확인창 닫기">${icon('close')}</a></div><div class="panel">${[['수업',lang(language).name+' · '+type(d.type).name],['선생님',t.name+' 선생님'],['희망 일정',S.formatDate(s.date)+' '+s.time+'–'+endTime(s)+' (KST)'],['진행 시간',s.duration+'분'],['예상 결제 금액','결제 없음'],['주제',d.topic],...(d.book?[['동화책',book(d.book)?.title]]:[]),['신청자',me().name]].map(([a,b])=>`<div class="summary-row"><span>${a}</span><strong>${esc(b)}</strong></div>`).join('')}${d.note?`<p class="prose">전할 말: ${esc(d.note)}</p>`:''}<div class="notice">결제 단계 없이 신청합니다. 수업 확정과 참여 링크는 ‘내 수업’에서 확인하세요. 신청 접수 후 시작 전까지 선택한 시간을 임시 확보합니다. 시작 시각까지 미확정이면 만료됩니다. 시작 전 취소·변경 요청이 가능합니다.</div><label class="check"><input id="booking-agree" type="checkbox">결제 없이 신청하며, 선생님의 확인 후 확정됨을 이해했습니다.</label><button class="btn full" data-action="request-booking">수업 신청 보내기</button><a class="btn light full" href="#/profile/${t.id}/${d.type}/${language}">시간 다시 선택</a></div></dialog></div>`;}
function bookingDateTile(b){const parts=S.formatDate(b.date).match(/^(.*?월)\s*(\d+)일\s*(.*)$/);return parts?`<div class="booking-date-tile" aria-hidden="true"><span>${parts[1]}</span><strong>${parts[2]}</strong><span>${parts[3]}</span></div>`:'';}
function bookingActions(b,manager=false,{hideManage=false}={}){const t=teacher(b.teacher),cancellable=S.activeBooking(b)&&!isPast(b),material=db().materials.find(m=>m.booking===b.id&&m.published);return `${manager&&me()?.role==='teacher'&&['requested','confirmed','completed','no_show'].includes(b.status)?`<button class="btn light" data-action="message-learner" data-id="${esc(b.id)}">학습자에게 메시지</button>`:''}${!manager&&lessonReviews.eligible(b)?`<button class="btn light" data-action="lesson-review-open" data-id="${esc(b.id)}">수업 후기 남기기</button>`:!manager&&b.lessonReview?tag('내 별점 '+b.lessonReview.rating+' / 5 · 후기 등록 완료'):''}${manager&&b.status==='requested'?'<button class="btn light" data-action="decline-booking" data-id="'+b.id+'">신청 거절</button>':''}${!manager&&t&&db().contactTeachers?.includes(t.id)?coordination.contact(t):''}${manager&&b.status==='requested'?`<button class="btn" data-action="confirm-booking" data-id="${b.id}" ${isPast(b)?'disabled':''}>신청 확정</button>`:''}${b.status==='confirmed'?`${b.meeting&&safeMeetingUrl(b.meeting)?`<a class="btn" href="${esc(b.meeting)}" target="_blank" rel="noopener noreferrer">온라인 수업 참여 ↗</a>`:'<span class="meeting-pending">참여 링크를 준비하고 있어요.</span>'}`:''}${manager&&S.activeBooking(b)&&!hideManage?`<a class="btn light" href="#/manage/${b.id}">참여 링크·자료 관리</a>`:''}${!manager&&cancellable?`<a class="btn light" href="#/change/${b.id}">일정 변경 요청</a>`:''}${cancellable?`<button class="btn danger" data-action="ask-cancel" data-id="${b.id}">신청 취소</button>`:''}${material&&(b.user===me()?.id||manager)?`<a class="btn light" href="#/review/${b.id}">수업자료 보기</a>`:''}${manager&&b.status==='confirmed'&&Date.now()>=+S.startsAt(b)+b.duration*60000?`<button class="btn light" data-action="complete-booking" data-id="${b.id}">수업 완료 표시</button><button class="btn light" data-action="no-show-booking" data-id="${b.id}">미참석 기록</button>`:''}`;}
function bookingCard(b,manager=false,{hideManage=false}={}){const t=teacher(b.teacher);return `<article class="panel booking booking-with-date">${bookingDateTile(b)}<div class="booking-main"><div class="tags">${tag(statusNames[b.status],b.status==='requested')}${b.change?tag('변경 요청 중',true):''}${b.benefitId?tag('체험 혜택 사용'):''}</div><h3>${esc(lang(b.lang)?.name)} ${type(b.type).name} · ${esc(t?.name||'강사')} 선생님</h3><p>${S.formatDate(b.date)} ${b.time}–${endTime(b)} (KST) · ${b.duration}분${b.topic?' · '+esc(b.topic):''}</p>${manager?`<div class="booking-applicant small muted"><span>신청자: <span translate="no">${esc(b.learner?.name||db().accounts.find(a=>a.id===b.user)?.name||'회원')}</span></span>${bookingLearnerInfo(b.learner,{esc,language:lang})}</div>${b.note?`<p class="small muted">${esc(b.note)}</p>`:''}`:''}${b.change?`<div class="notice">희망 변경 일정: ${S.formatDate(b.change.date)} ${b.change.time}<br>승인 전까지 기존 일정이 유지됩니다.${manager&&me().role==='admin'?`<div class="actions"><button class="btn light" data-action="resolve-change" data-id="${b.id}" data-accept="yes">변경 승인</button><button class="btn light" data-action="resolve-change" data-id="${b.id}" data-accept="no">반려</button></div>`:''}</div>`:''}<span class="small muted">신청 번호 ${b.id.slice(0,8)}</span></div><div class="booking-actions">${bookingActions(b,manager,{hideManage})}</div>${cancelId===b.id?`<div class="cancel-confirm" role="group" aria-label="취소 확인"><p>이 신청을 취소할까요? 적용한 체험 혜택은 다시 사용할 수 있어요.</p><div class="actions"><button class="btn danger" data-action="cancel-booking" data-id="${b.id}">네, 취소할게요</button><button class="btn light" data-action="close-cancel">유지하기</button></div></div>`:''}</article>`;}
function bookingReceipt(id){
 if(!me())return membershipGate();
 const booking=db().bookings.find(b=>b.id===id);
 if(!booking||booking.user!==me().id&&!S.canManage(booking))return notFound();
 const manager=S.canManage(booking)&&booking.user!==me().id,target=manager?me().role:'my';
 const title=booking.status==='requested'?(manager?'수업 신청이 도착했어요':'수업 신청이 접수됐어요'):booking.status==='confirmed'?'수업 예약이 확정됐어요':statusNames[booking.status];
 const details=booking.status==='requested'?(manager?'신청 내용을 확인한 뒤 확정하거나 거절할 수 있어요.':'선생님 또는 운영자가 일정을 확인하면 이 화면에 예약 확정 상태가 표시돼요.'):booking.status==='confirmed'?'참여 링크가 등록되면 아래 수업 카드에서 입장할 수 있어요.':'아래 수업 카드에서 현재 상태를 확인하세요.';
 return `<div class="wrap narrow booking-receipt">${back(target,'전체 예약 내역으로')}<div class="page-heading"><h1 class="page-title">${esc(title)}</h1><p class="lead">${esc(details)}</p></div>${bookingCard(booking,manager)}${button(target,'전체 예약 내역 보기',true)}</div>`;
}
function myPage(){if(!me())return membershipGate();if(!me())return `<div class="wrap narrow">${back()}${empty('나의 배움을 이어가려면 로그인해 주세요.','선생님과 나눌 이야기를 이곳에 모아둘게요.','login','로그인 / 회원가입')}</div>`;const list=db().bookings.filter(b=>b.user===me().id).sort((a,b)=>S.startsAt(a)-S.startsAt(b)).filter(b=>myTab==='cancelled'?['cancelled','declined','expired','no_show'].includes(b.status):myTab==='past'?b.status==='completed'||S.activeBooking(b)&&hasEnded(b):S.activeBooking(b)&&!hasEnded(b));return `<div class="wrap">${back()}${pageHead('MY LITTLE LEARNING JOURNEY',`${esc(me().name)}님의 배움`,'새로운 언어로 나누는 이야기, 여기서 이어가세요.')}<div class="account-shortcuts">${me()?.role==='teacher'?'':`<a href="#/benefits">${icon('flower')} 추천인·혜택</a>`}</div><div class="tabs" role="tablist">${[['upcoming','다가오는 수업'],['past','지난 수업·학습 기록'],['cancelled','종료된 신청']].map(([a,b])=>`<button role="tab" aria-selected="${myTab===a}" class="${myTab===a?'active':''}" data-action="my-tab" data-tab="${a}">${b}</button>`).join('')}</div>${list.length?list.map(b=>bookingCard(b)).join(''):empty(myTab==='upcoming'?'아직 예정된 만남이 없어요.':'아직 이곳에 모인 수업이 없어요.','새로운 언어로 작은 이야기를 시작해 보세요.')}<div class="notice">‘신청 확인 중’은 아직 확정 전입니다. ‘예약 확정’ 표시와 참여 링크를 확인한 뒤 수업에 참여하세요.</div></div>`;}
function changePage(id){const b=db().bookings.find(b=>b.id===id);if(!b||b.user!==me()?.id||!S.activeBooking(b)||isPast(b))return denied();const slots=db().slots.filter(s=>s.teacher===b.teacher&&S.slotFree(s)).sort((a,b)=>S.startsAt(a)-S.startsAt(b));return `<div class="wrap narrow">${back('my','내 수업으로')}${pageHead('MAKE ROOM FOR A NEW TIME','일정 변경을 요청해요.','승인 전까지 기존 예약은 유지됩니다. 희망 시간은 승인 시 다시 확인해요.')}<form id="change-form" data-id="${id}" class="panel form"><p class="prose">기존 일정: ${S.formatDate(b.date)} ${b.time} (KST)</p><label for="change-slot">희망 일정</label><select id="change-slot" required><option value="">일정을 골라주세요</option>${slots.map(s=>`<option value="${s.id}">${S.formatDate(s.date)} ${s.time} · ${s.duration}분</option>`).join('')}</select><label for="change-note">전할 말 (선택)</label><textarea id="change-note" maxlength="300"></textarea><button class="btn full" type="submit" ${!slots.length?'disabled':''}>변경 요청 보내기</button></form></div>`;}
function referralPanel(){const r=db().referrals.find(r=>r.user===me().id);return `<div class="panel form"><h3>친구와 나누는 첫 만남</h3><p class="prose">추천인 코드로 신규 가입자에게 1회 무료 수업을 제공하는 기능을 준비했어요. 실제 혜택과 지급 조건은 운영 정책 확정 후 적용합니다.</p>${r?`<div class="notice">등록한 코드 <strong>${esc(r.code)}</strong><br>${r.status==='granted'?'체험용 혜택 지급 완료':'운영 정책 확정 전 · 혜택 적용 대기'}</div>`:`<form id="referral-form"><label for="referral-code">추천인 코드</label><div class="inline-input"><input id="referral-code" placeholder="친구의 HOME… 코드" maxlength="20" required autocomplete="off"><button class="btn" type="submit">코드 등록</button></div></form>`}<div class="policy-note">${db().referralPolicy?'운영자 체험에서 켠 데모 정책입니다. 실제 무료 수업을 보장하지 않습니다.':'현재 혜택 지급 전입니다. 유효한 코드를 등록해도 무료 수업은 아직 지급되지 않아요.'}</div></div>`;}
function referralPage(){if(!me())return denied();if(me().role==='teacher')return teacherDashboard();return `<div class="wrap narrow">${back(db().draft?'confirm':'my',db().draft?'수업 신청 이어가기':'내 수업으로')}${pageHead('GOOD THINGS GROW TOGETHER',authRecovery?'가입을 환영해요!':'함께 시작하는 배움','추천인 코드가 있다면 등록해 주세요. 나중에 입력해도 괜찮아요.')}${authRecovery?`<div class="recovery-box"><strong>체험 계정 복구 코드</strong><code>${authRecovery}</code><p>비밀번호를 잊었을 때 필요해요. 별도로 보관해 주세요.<br>이 화면을 벗어나면 다시 표시되지 않습니다.</p></div>`:''}${referralPanel()}${button(db().draft?'confirm':'my',db().draft?'수업 신청 이어가기':'나의 배움 시작하기',true)}</div>`;}
function benefitsPage(){if(!me())return denied();if(me().role==='teacher')return teacherDashboard();const credits=db().benefits.filter(c=>c.user===me().id),bookings=db().bookings.filter(b=>b.user===me().id&&S.activeBooking(b)&&!isPast(b)&&!b.benefitId);return `<div class="wrap narrow">${back('my','내 수업으로')}${pageHead('A WARM WELCOME FOR EVERYONE','추천인과 나의 혜택','정책과 지급 상태를 명확하게 확인하세요.')}<div class="panel"><h3>나의 추천인 코드</h3><div class="referral-code-row"><code class="my-code" translate="no">${esc(me().code)}</code><button class="btn light" type="button" data-action="copy-referral-code">코드 복사</button></div><p class="small muted">다른 계정에서 등록할 수 있어요. 본인 코드는 사용할 수 없습니다.</p></div>${referralPanel()}<div class="panel"><h3>받은 혜택</h3>${credits.length?credits.map(c=>`<div class="credit-card">${tag(S.benefitStatus(c))}<h3>온라인 수업 1회 · 체험용</h3>${!c.usedBy&&db().referralPolicy?`<form class="use-benefit-form" data-credit="${c.id}"><label class="sr-only" for="credit-${c.id}">혜택을 적용할 수업</label><select id="credit-${c.id}" name="booking" required><option value="">적용할 신청 선택</option>${bookings.map(b=>`<option value="${b.id}">${S.formatDate(b.date)} ${b.time} · ${type(b.type).name}</option>`).join('')}</select><button class="btn light" type="submit" ${!bookings.length?'disabled':''}>혜택 적용</button></form>`:''}</div>`).join(''):'<p class="prose">아직 지급된 혜택이 없습니다. 정책 확정 전까지 적용 대기로 표시됩니다.</p>'}</div><div class="notice">계정당 코드 등록은 1회입니다. 서버에서 계정당 코드 1회 등록과 본인 코드 사용을 제한합니다. 실제 혜택은 정책 확정 전까지 지급되지 않습니다.</div></div>`;}
function accountPage(){const u=me();if(!u)return denied();return `<div class="wrap narrow">${back(u.role==='student'?'my':u.role,'나의 화면으로')}${pageHead('A LITTLE MORE ABOUT YOU','나의 계정','나를 소개하는 정보는 필요한 만큼만 적어주세요.')}${teacherAccountProfile(u)}<form id="profile-form" class="panel form"><label for="profile-name">이름 또는 별명</label><input id="profile-name" value="${esc(u.name)}" maxlength="40" required><label for="profile-email">이메일</label><input id="profile-email" value="${esc(u.email||'가상 체험 계정')}" disabled><label for="profile-phone">전화번호 (선택)</label><input id="profile-phone" type="tel" autocomplete="tel" maxlength="25" value="${esc(u.phone)}" placeholder="010-1234-5678"><p class="small muted">본인과 운영자만 확인합니다. 전화번호 인증이나 문자 발송은 제공하지 않습니다.</p><label for="profile-country">국적 (선택)</label><input id="profile-country" value="${esc(u.country)}" maxlength="50"><label for="profile-native">모국어 (선택)</label><input id="profile-native" value="${esc(u.native)}" maxlength="50"><label for="profile-city">현재 거주지 (선택)</label><input id="profile-city" value="${esc(u.city)}" maxlength="70" placeholder="시·도 정도만 입력해 주세요"><button class="btn full" type="submit">정보 저장</button></form>${u.role==='student'?learningSettingsLink(u):''}<button class="btn light full" data-action="logout">로그아웃</button>${u.role==='student'?'<button class="account-withdraw-link" type="button" data-action="account-withdraw-open">회원탈퇴</button>':''}${privacyHelp()}${demoNote()}</div>`;}
function notificationsPage(){if(!me())return denied();const list=db().notifications.filter(n=>n.userId===me().id);return `<div class="wrap narrow">${back('my','내 수업으로')}${pageHead('A NOTE FOR YOU','나에게 온 소식','수업 일정, 신청 상태와 혜택 소식을 모았어요.')}<button class="btn light" data-action="read-notifications" ${!list.some(n=>!n.read)?'disabled':''}>모두 읽음으로 표시</button><div class="notification-list">${list.map(n=>`<a href="#/${esc(n.path)}" class="panel notification ${n.read?'':'unread'}" data-action="open-notification" data-id="${n.id}"><span class="small muted">${new Date(n.createdAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})}</span><h3>${esc(n.title)}</h3><p class="prose">${esc(n.text)}</p></a>`).join('')||empty('아직 도착한 소식이 없어요.','신청 상태가 바뀌면 이곳에 알려드려요.','my','내 수업 보기')}</div></div>`;}
function lessonGuide(){return `<section class="lesson-guide" aria-labelledby="lesson-guide-title"><h2 id="lesson-guide-title">어떤 수업이 있나요?</h2><div class="lesson-guide-grid">${lessonTypes.map(t=>`<article><span class="lesson-guide-icon ${t.color}">${icon(t.icon)}</span><h3>${t.name}</h3><p>${t.desc}</p></article>`).join('')}</div>${me()?.role==='teacher'?button('schedule','가능한 시간 설정',true):button('languages',me()?'수업 예약 시작하기':'언어·선생님 둘러보기',true)}</section>`;}
function about(){
 const inquiry='mailto:info@asianhub.kr?subject='+encodeURIComponent('[웰컴홈] 서비스 문의')+'&body='+encodeURIComponent('안녕하세요. 웰컴홈 서비스에 대해 문의드립니다.\r\n\r\n문의 내용: \r\n\r\n');
 return `<div class="wrap service-about">${back()}${pageHead('WELCOME HOME · ASIANHUB','서로의 세계를 환영하는 곳.','언어를 배우고, 문화를 만나고, 사람과 연결되는 시간.')}
 <section class="about-introduction" aria-labelledby="about-intro-title"><div><span class="eyebrow">웰컴홈 · 아시안허브 소개</span><h2 id="about-intro-title">누군가의 모국어가,<br>나의 새로운 배움이 됩니다.</h2><p>웰컴홈은 아시안허브가 운영하는 언어·문화 학습 공간입니다. 다양한 나라에서 온 선생님과 직접 대화하며 일상의 표현과 그 안에 담긴 문화를 함께 만나요.</p><p>아시안허브는 이주민 강사의 언어와 문화적 경험을 배움으로 연결합니다. 웰컴홈에서는 선생님을 만나고, 다문화 그림책과 공개 영상을 둘러보며 나에게 맞는 배움을 시작할 수 있어요.</p></div><aside class="about-intro-note">${icon('home')}<h3>언어 너머, 사람을 만나는 배움</h3><p>다른 나라의 일상과 이야기에 귀 기울이고, 나의 이야기도 편안하게 나누는 곳을 지향합니다.</p><a class="text-link" href="https://asianhub.kr/" target="_blank" rel="noopener noreferrer">아시안허브 공식 홈페이지</a></aside></section>
 <section class="about-section" aria-labelledby="about-process-title"><h2 id="about-process-title">학습 과정</h2><p class="about-section-lead">배우고 싶은 언어에서, 함께 이야기할 선생님까지.</p><ol class="about-process">${[['언어 선택','관심 있는 언어와 소개를 살펴보세요.'],['선생님 선택','수업 언어·경력·관심 분야를 확인해요.'],['수업·시간 선택','수업 종류와 선생님의 가능한 시간을 골라요.'],['신청 확인','내 수업에서 신청·확정 상태를 확인해요.'],['수업 참여','확정된 수업의 참여 링크로 만나요.']].map(([title,copy])=>`<li><h3>${title}</h3><p>${copy}</p></li>`).join('')}</ol></section>
 <section class="about-section about-teaching" aria-labelledby="about-method-title"><h2 id="about-method-title">교육 방식</h2><p class="about-section-lead">선생님과 함께하는 1:1 온라인 수업. 제공되는 일정에 따라 25분 또는 50분 수업을 선택할 수 있어요.</p>${lessonGuide()}<p class="about-method-note">언어와 관심사, 학습 목표에 맞춰 수업을 골라 보세요. 제공 수업과 예약 가능한 시간은 선생님마다 달라요.</p></section>
 <section class="about-section" aria-labelledby="about-effects-title"><h2 id="about-effects-title">학습 기대 효과</h2><div class="about-effects">${[['말하기 자신감','인사와 자기소개부터 내 생각을 말하는 연습까지, 직접 대화하는 경험을 쌓아요.'],['일상에서 쓰는 표현','여행·취미·생활 속 상황을 이야기하며 필요한 표현을 익히고 연습해요.'],['서로의 문화 이해','선생님의 경험과 그림책 속 이야기를 통해 다양한 생활 방식과 관점을 만나요.']].map(([title,copy])=>`<article><h3>${title}</h3><p>${copy}</p></article>`).join('')}</div><p class="about-method-note">학습 경험과 변화는 수업 참여도, 연습 시간, 개인의 목표와 수준에 따라 달라질 수 있어요.</p></section>
 <details class="about-video-section"><summary>공개 영상으로 아시안허브 만나보기</summary><p>언어 수업과 다문화 활동을 공식 채널의 영상으로 만나보세요. 로그인 없이 시청할 수 있어요.</p><div class="official-grid">${officialPeople.map(officialCard).join('')}</div><a class="text-link" href="${officialChannel}" target="_blank" rel="noopener noreferrer">아시안허브 공식 채널 전체 영상 보기</a></details>
 <section class="about-contact" aria-labelledby="about-contact-title"><div><h2 id="about-contact-title">아시안허브 문의하기</h2><p>수업이나 웰컴홈 이용에 대해 궁금한 점이 있나요?<br>이메일로 문의 내용을 보내 주세요.</p><a class="about-email" href="${esc(inquiry)}">info@asianhub.kr</a><p class="about-method-note">문의 버튼을 누르면 기기에 설정된 메일 앱이 열려요. 웹메일을 이용한다면 위 주소를 복사해 보내 주세요.</p></div><div class="about-contact-actions"><a class="btn" href="${me()?.role==='teacher'?'#/schedule':'#/languages'}">${me()?.role==='teacher'?'가능한 시간 설정':'수업 예약'}</a><a class="btn light" href="${esc(inquiry)}">이메일로 문의하기</a></div></section>
 </div>`;
}
function noticeList(list){return `<div class="notice-list">${list.map(n=>`<a href="#/notices/${n.id}"><span class="notice-tag">${n.tag}</span><strong>${n.title}</strong><time>${n.date}</time><span>↗</span></a>`).join('')}</div>`;}
function noticesPage(id=''){const n=notices.find(n=>n.id===id);if(id&&!n)return notFound();return `<div class="wrap ${n?'narrow':''}">${back(n?'notices':'',n?'공지사항 목록으로':'홈으로')}${pageHead('NEWS & NOTICES',n?n.title:'아시안허브의 소식',n?n.date:'서비스 안내와 혜택 소식을 확인하세요.')}${n?`<article class="panel">${tag(n.tag)}<p class="prose" style="margin-top:24px">${n.body}</p></article>`:noticeList(notices)+'<div class="notice">현재 실제 진행 중인 이벤트나 프로모션은 없습니다.</div>'}</div>`;}
function teacherDashboard(){if(me()?.role!=='teacher')return denied('강사');const hasProfile=roster().some(t=>t.id===me().teacherId),list=db().bookings.filter(b=>b.teacher===me().teacherId&&S.activeBooking(b)&&!hasEnded(b)).sort((a,b)=>S.startsAt(a)-S.startsAt(b));return `<div class="wrap">${back()}${pageHead('TEACHER STUDIO',`${esc(me().name)}, 안녕하세요.`,'선생님의 경험이 누군가의 새로운 배움이 됩니다.')}<div class="actions"><button type="button" class="btn light" data-action="teacher-calendar-open">수업 달력</button>${hasProfile?button('teachers/'+me().teacherId,'학습자 화면 미리보기',true):''}</div><div class="dashboard-links"><a class="stat" href="#/teacher">오늘의 수업<strong>${list.filter(b=>b.date===S.localDate()).length}회</strong></a>${hasProfile?'<a class="stat" href="#/schedule">가능한 시간 설정<strong>일정 관리 ↗</strong></a>':''}<a class="stat" href="#/prepare">수업 준비하기<strong>샘플 수업안 ↗</strong></a></div><div class="section-head"><h2>신청과 다가오는 만남</h2>${hasProfile?'<a class="text-link" href="#/teacher-profile">프로필·제공 수업 수정 ↗</a>':''}</div>${list.length?list.map(b=>bookingCard(b,true)).join(''):hasProfile?empty('아직 신청된 수업이 없어요.','먼저 가능한 시간을 열어보세요.','schedule','일정 설정하기'):'<p class="notice">이 계정에서 확인할 예정 수업이 없어요.</p>'}</div>`;}
function schedule(id){return coordination.schedule(id,{week:scheduleGridWeek});}
function teacherAccountProfile(u){
 if(u.role!=='teacher')return '';
 const t=teacher(u.teacherId);if(!t||t.archived)return '';
 return `<section class="panel account-teacher-profile" aria-labelledby="account-teacher-profile-title"><div class="account-teacher-profile-heading">${hasTeacherPhoto(t.photo)?`<img class="account-teacher-photo" src="${esc(t.photo)}" alt="내 강사 프로필 사진" referrerpolicy="no-referrer">`:''}<div><h2 id="account-teacher-profile-title">내 강사 프로필</h2><p><span translate="no">${esc(t.name)}</span> · ${t.published?'공개 중':'비공개'}</p></div></div><p class="small muted">학습자에게 보이는 이름, 소개, 프로필 사진과 제공 수업을 수정할 수 있어요.</p>${button('teacher-profile','강사 프로필 수정하기',true)}</section>`;
}
function teacherProfile(){if(me()?.role!=='teacher')return denied('강사');const t=teacher(me().teacherId);if(!t||t.archived)return notFound();return `<div class="wrap narrow">${back('account','나의 계정으로')}${pageHead('YOUR STORY MATTERS','선생님의 이야기를 소개해 주세요.','언어와 문화의 경험, 관심 분야를 학습자와 나눠보세요.')}<form id="teacher-profile-form" class="panel form">${teacherPhotoEditor(t,esc)}${teacherBackgroundEditor(t,esc)}${coordination.profileFields(t,{includeAudience:false})}<label for="teacher-bio">소개</label><textarea id="teacher-bio" maxlength="800" required>${esc(t.intro)}</textarea><label for="teacher-interests">관심 분야 (쉼표로 구분)</label><input id="teacher-interests" value="${esc(t.interests.join(', '))}" maxlength="120">${koreanField(t)}${teacherLessonFields(t,'내가 제공할 수업')}<div class="notice">공개 중인 프로필은 저장한 수업 유형이 바로 반영됩니다. 이미 접수된 신청과 예약은 유지됩니다. 사진 변경은 저장 후 반영됩니다. 프로필 공개·숨김과 영상은 운영자가 관리합니다.</div><button class="btn" type="submit">프로필과 수업 저장</button></form>${t.published!==undefined?teacherLanguageRequest(t):''}</div>`;}
function prepare(){if(!['teacher','admin'].includes(me()?.role))return denied('강사');const list=db().bookings.filter(b=>S.activeBooking(b)&&(me().role==='admin'||b.teacher===me().teacherId));return `<div class="wrap">${back(me().role,'대시보드로')}${pageHead('A LITTLE HELP, YOUR OWN VOICE','이야기를 준비하는 시간','샘플을 수정하고 선생님의 경험을 더해 주세요. 실제 AI API는 연결되지 않았습니다.')}<div class="split"><div class="panel form"><h3>어떤 수업을 준비할까요?</h3><label for="prep-type">수업 유형</label><select id="prep-type">${lessonTypes.map(t=>`<option value="${t.id}">${t.name}</option>`).join('')}</select><label for="prep-level">학습자 수준</label><select id="prep-level"><option>입문</option><option>초급</option><option>중급</option></select><label for="prep-topic">주제</label><input id="prep-topic" value="음식과 인사" maxlength="80"><label for="prep-book">동화책</label><select id="prep-book">${liveBooks().map(b=>`<option value="${esc(b.id)}">${esc(b.title)}${lang(b.lang)?' · '+esc(lang(b.lang).name):''}</option>`).join('')}</select><label for="prep-booking">연결할 수업</label><select id="prep-booking"><option value="">개인 준비자료로 저장</option>${list.map(b=>`<option value="${b.id}" ${prepBooking===b.id?'selected':''}>${S.formatDate(b.date)} ${b.time} · ${type(b.type).name}</option>`).join('')}</select><button class="btn full" data-action="generate" style="margin-top:24px">샘플 수업안 불러오기 ✧</button><p class="small muted">미리 작성한 예시를 제공합니다. AI 생성으로 표시하지 않습니다.</p></div><form id="material-form" class="panel form"><h3>검토하고 나의 수업안으로 만들기</h3><textarea id="material-text" style="min-height:400px" placeholder="수업안을 불러오거나 직접 작성하세요.">${esc(db().materialDrafts?.[me().id]||'')}</textarea><label class="check"><input id="material-reviewed" type="checkbox">외국어 표현과 문화 설명을 검토했습니다.</label><div class="actions"><button class="btn light" type="button" data-action="save-material">초안 저장</button><button class="btn" type="submit">검토 후 확정</button></div></form></div></div>`;}
function review(id){const b=db().bookings.find(b=>b.id===id),m=db().materials.find(m=>m.booking===id&&m.published);if(!b||!me()||!(b.user===me().id||S.canManage(b))||!m)return denied();return `<div class="wrap narrow">${back(b.user===me().id?'my':me().role,'나의 수업으로')}${pageHead('KEEP THE CONVERSATION GOING','오늘의 배움을 다시 만나요.','선생님이 검토하고 확정한 수업·복습자료입니다.')}<div class="panel prose" style="white-space:pre-wrap">${esc(m.text)}</div></div>`;}
function manage(id){const b=db().bookings.find(b=>b.id===id);if(!b||!S.canManage(b))return denied();return `<div class="wrap narrow">${back(me().role,'대시보드로')}${pageHead('READY FOR THE NEXT HELLO','온라인 만남을 준비해요.',esc(teacher(b.teacher).name)+' 선생님 · '+S.formatDate(b.date)+' '+b.time)}${bookingCard(b,true,{hideManage:true})}<section class="panel"><h3>1. Google Meet 링크 만들기</h3><p class="prose">아래에서 Google Meet를 열고 ‘새 회의 → 나중에 진행할 회의 만들기’를 선택해 링크를 복사하세요.</p><a class="btn light" href="https://meet.google.com/" target="_blank" rel="noopener noreferrer">Google Meet에서 회의 만들기 ↗</a><p class="small muted">Google 계정 로그인이 필요할 수 있어요. 회의 링크는 자동 생성되지 않습니다.</p></section><form id="meeting-form" data-id="${id}" class="panel form"><h3>2. 이 수업에 링크 연결하기</h3><label for="meeting-url">Google Meet 참여 링크</label><input id="meeting-url" type="url" value="${esc(b.meeting)}" placeholder="https://meet.google.com/abc-defg-hij"><p class="small muted">복사한 링크를 붙여 넣고 저장하세요. 신청을 확정하면 학습자의 ‘내 수업’에 참여 버튼이 표시됩니다.</p><button class="btn" type="submit">링크 저장</button>${b.meeting?`<a class="text-link" href="${esc(b.meeting)}" target="_blank" rel="noopener noreferrer">강사도 같은 회의에 참여하기 ↗</a>`:''}</form><div class="notice">회의를 만든 강사가 먼저 입장하고 학습자의 참여 요청을 승인해 주세요. 카메라·마이크는 Google Meet에서 허용합니다.</div><div class="panel"><h3>학습자에게 전할 수업자료</h3><button class="btn light" data-action="prepare-for" data-id="${id}">이 수업의 자료 준비하기 →</button></div></div>`;}
function adminBookForm(b){
 const key=b?.id||'new';
 return `<form class="catalog-book-form form" data-id="${esc(b?.id)}">
  ${bookPdfInput(key)}
  <label for="catalog-title-${key}">책 제목</label><input id="catalog-title-${key}" name="title" required maxlength="100" value="${esc(b?.title)}">
  <label for="catalog-lang-${key}">언어 (선택)</label><select id="catalog-lang-${key}" name="lang"><option value="">언어 미지정</option>${S.languageCatalog().map(l=>`<option value="${l.id}" ${b?.lang===l.id?'selected':''}>${esc(l.name)}</option>`).join('')}</select>
  <label for="catalog-summary-${key}">책 소개 (선택)</label><textarea id="catalog-summary-${key}" name="summary" maxlength="500" rows="2">${esc(b?.summary)}</textarea>
  ${previewFields(b)}
  ${b?'<button class="btn light" type="submit" name="save-book-details">도서 정보만 저장</button>':''}
 </form>`;
}
function adminBooks(){
 const items=catalogBooks(),selected=items.find(b=>b.id===bookEditId);
 return `${selected?'':`<section class="panel"><h2>등록 도서</h2>
  <p class="prose">PDF 한 개로 표지와 미리보기를 등록하세요. 새 도서는 비공개로 저장되며 도서 목록에서 공개할 수 있어요.</p>${adminBookForm()}
 </section>`}<section class="panel"><h2>등록된 동화책</h2>${items.length?`<div class="table-wrap"><table class="catalog-book-table">
  <thead><tr><th scope="col">동화책</th><th scope="col">언어</th><th scope="col">공개 상태</th><th scope="col">관리</th></tr></thead>
  <tbody>${items.map(b=>`<tr><th scope="row">${esc(b.title)}</th><td>${esc(lang(b.lang)?.name||'미지정')}</td><td><span class="pill">${b.published?'공개 중':'비공개'}</span></td><td><div class="catalog-book-actions">
   <button class="btn light" data-action="edit-book" data-id="${esc(b.id)}" aria-expanded="${b.id===bookEditId}">검토·수정</button>
   <button class="btn ${b.published?'light':''}" data-action="book-publication" data-id="${esc(b.id)}" data-published="${!b.published}">${b.published?'숨기기':'승인 및 공개'}</button></div></td></tr>`).join('')}</tbody>
  </table></div>`:'<p class="muted">등록된 동화책이 없어요.</p>'}</section>
  ${selected?`<section class="panel" id="catalog-book-editor"><h2 tabindex="-1">${esc(selected.title)} 검토·수정</h2><div class="catalog-admin-cover">${cover(selected,true)}</div>${selected.preview?publicBookPreview(selected):''}${adminBookForm(selected)}<div class="actions"><button class="btn light" data-action="edit-book" data-id="${esc(selected.id)}">검토 닫기</button>${selected.published?button('books/'+selected.id,'공개 화면 보기',true):''}</div></section>`:''}`;
}
function admin(){if(me()?.role!=='admin')return denied('운영자');return `<div class="wrap">${back()}${pageHead('WELCOME HOME OPERATIONS','함께하는 배움을 관리해요.','결제·정산 없이, 강사·콘텐츠와 수업 신청에 집중하는 운영 화면입니다.')}${button('schedule','강사 일정 관리',true)}<div class="stats"><div class="stat">확인할 신청<strong>${db().bookings.filter(b=>b.status==='requested').length}</strong></div><div class="stat">진행 중 신청·수업<strong>${db().bookings.filter(S.activeBooking).length}</strong></div><div class="stat">체험 회원<strong>${db().accounts.length}</strong></div></div><div class="tabs">${[['bookings','수업 신청'],['teachers','강사 관리'],['teacherApplications','강사 신청'+(db().teacherApplications?.filter(a=>a.status==='pending').length?' ('+db().teacherApplications.filter(a=>a.status==='pending').length+')':'')],['members','회원'],['content','동화책'],['settings','운영·혜택 설정']].map(([a,b])=>`<button data-action="admin-tab" data-tab="${a}" class="${adminTab===a?'active':''}">${b}</button>`).join('')}</div>${adminTab==='bookings'?(db().bookings.length?db().bookings.slice().reverse().map(b=>bookingCard(b,true)).join(''):empty('아직 도착한 신청이 없어요.','다른 기기에서 학습자가 수업을 신청하면 이곳에서 확인할 수 있어요.')):adminTab==='teachers'?adminTeachers():adminTab==='teacherApplications'?teacherApplicationsUI.reviewList():adminTab==='members'?adminMembers():adminTab==='content'?adminBooks():adminSettings()}<div class="actions">${button('account','나의 계정',true)}<button class="btn light" data-action="logout">로그아웃</button></div></div>`;}
function koreanField(t){return `<label>한국어 소통 수준<select name="koreanLevel"><option value="">미확인</option>${koreanLevels.map(level=>`<option ${level===t.koreanLevel?'selected':''}>${level}</option>`).join('')}</select></label>`;}
function languageFields(selected,label){return `<fieldset><legend>${label}</legend><div class="tags">${S.languageCatalog().map(l=>`<label class="check"><input type="checkbox" name="teaching-language" value="${l.id}" ${selected.includes(l.id)?'checked':''}> ${esc(l.name)}</label>`).join('')}</div></fieldset>`;}
function teacherLanguageRequest(t){const approved=teachingLanguages(t),pending=db().teacherLanguageRequests?.[t.id];return `<form id="teacher-language-request" class="panel form"><h2>수업 언어 변경 요청</h2><p>현재 승인된 언어 · ${esc(languageNames(approved)||'미정')}</p>${pending?`<p>검토 대기 · ${esc(languageNames(pending))}</p>`:''}<p class="small muted">실제로 수업할 수 있는 언어를 모두 선택해 주세요. 운영자가 확인한 언어가 학습자 화면에 표시됩니다.</p>${languageFields(pending||approved,'제공할 수업 언어')}<button class="btn" type="submit">운영자에게 검토 요청</button></form>`;}
function teacherLessonFields(t,label){return `<fieldset><legend>${label}</legend>${lessonTypes.map(lt=>`<label class="check"><input name="lesson-type" value="${lt.id}" type="checkbox" ${t.types.includes(lt.id)?'checked':''}>${lt.name}</label>`).join('')}</fieldset>`;}
function adminTeachers(){return coordination.registration()+roster().map(base=>{const t=teacher(base.id);return `<details class="panel teacher-admin-card" id="admin-teacher-${t.id}"><summary><strong class="teacher-admin-title">${teacherOriginFlag(t.country,esc)}${esc(t.name)} · ${esc(languageNames(teachingLanguages(t))||'수업 언어 미정')} · ${t.hidden?'숨김':t.published?'공개':'비공개 초안'}${db().teacherLanguageRequests?.[t.id]?' · 수업 언어 검토 대기':''}</strong><button type="button" class="btn ${t.published?'light':''} teacher-publication-button" data-action="${t.published?'hide-teacher':'teacher-publication-open'}" data-id="${esc(t.id)}">${t.published?'비공개로 전환':'공개하기'}</button></summary><form class="admin-teacher-form form" data-id="${t.id}">${coordination.profileFields(t)}${koreanField(t)}<label>TOPIK 급수 (제출 자료 기준)<select name="topikLevel"><option value="">미확인</option>${[1,2,3,4,5,6].map(n=>`<option value="${n}" ${t.topikLevel===String(n)?'selected':''}>${n}급</option>`).join('')}</select></label><label>출신 국가<input name="country" maxlength="50" value="${esc(t.country||lang(t.lang)?.country)}"></label><label>주요 활동 분야<input name="culture" maxlength="100" value="${esc(t.culture)}"></label><label for="bio-${t.id}">프로필 소개</label><textarea id="bio-${t.id}" name="bio" maxlength="800">${esc(t.intro)}</textarea>${coordination.mediaFields(t)}<label class="check"><input name="media-consent" type="checkbox"> 사진·영상 공개 동의를 확인했습니다.</label>${t.published!==undefined?`${languageFields(teachingLanguages(t),'확인된 실제 수업 언어')}${db().teacherLanguageRequests?.[t.id]?`<div class="notice">강사가 요청한 언어 · ${esc(languageNames(db().teacherLanguageRequests[t.id]))}<label class="check"><input type="checkbox" name="language-review" value="${esc(JSON.stringify(db().teacherLanguageRequests[t.id]))}">강사와 확인했고, 위에서 실제 제공할 언어를 선택했습니다.</label></div>`:''}<fieldset><legend>학습 수준</legend>${['입문','초급','중급','고급'].map(l=>`<label class="check"><input type="checkbox" name="level" value="${l}" ${t.level.includes(l)?'checked':''}> ${l}</label>`).join('')}</fieldset>`:''}${teacherLessonFields(t,'제공 수업')}<button class="btn light" type="submit">프로필 저장</button>${t.published===false?`<p class="small muted">공개 전에 수업 언어, 학습 수준, 제공 수업을 저장해 주세요. 언어가 비활성 상태라면 ‘운영·혜택 설정’에서 활성화할 수 있어요.</p>`:t.published?`<p class="small muted">숨기면 목록과 프로필에서 내려가고 새 수업 신청이 중지됩니다. 기존 신청·예약과 대화는 유지됩니다.</p>`:''}</form></details>`;}).join('');}
function memberControls(account){
 if(account.siteOwner)return '<td colspan="2">대표 운영자</td>';
 if(account.id===me().id||account.role==='admin'&&!db().canManageAdmins)return '<td colspan="2">운영자</td>';
 const roles=[['student','학습자'],['teacher','강사'],...(db().canManageAdmins?[['admin','운영자']]:[])];
 return `<td>${teacherPicker({id:'assign-'+account.id,value:account.teacherId,esc,options:roster().map(base=>{const t=teacher(base.id);return {id:t.id,label:t.name+' · '+(languageNames(teachingLanguages(t))||'수업 언어 미정')+(t.country?' · '+t.country:''),search:teachingLanguages(t).map(id=>lang(id)?.english||'').join(' ')};})})}</td>
 <td><div class="member-role-controls"><select id="role-${esc(account.id)}" aria-label="${esc(account.name)} 변경할 역할">${roles.map(([role,label])=>`<option value="${role}" ${role===account.role?'selected':''}>${label}</option>`).join('')}</select><button class="btn light" data-action="save-member-role" data-id="${esc(account.id)}">권한 저장</button></div></td>`;
}
function adminMembers(){
 const labels={admin:'운영자',teacher:'강사',student:'학습자'};
 return `<div class="panel table-wrap member-table"><table><thead><tr><th>이름</th><th>이메일</th><th>전화번호</th><th>현재 역할</th><th>연결할 강사 프로필</th><th>권한 관리</th></tr></thead><tbody>${db().accounts.map(a=>`<tr><td>${esc(a.name)}</td><td>${esc(a.email)}</td><td>${esc(a.phone||'미입력')}</td><td>${labels[a.role]}</td>${memberControls(a)}</tr>`).join('')}</tbody></table><div class="notice">새 회원은 학습자로 가입합니다. 강사 권한에는 강사 프로필을 연결해 주세요. 운영자는 회원·예약·강사·콘텐츠를 관리할 수 있고, 대표 운영자만 운영자 권한을 부여하거나 해제할 수 있어요.</div></div>`;
}
function adminSettings(){return `<form id="settings-form" class="panel form"><div class="settings-heading"><h3>제공 언어와 수업</h3><button type="button" class="btn" data-action="language-editor-new">새 수업 언어 추가</button></div><div class="tags">${S.languageCatalog().map(l=>`<label class="check"><input type="checkbox" name="language" value="${l.id}" ${db().enabled.includes(l.id)?'checked':''}>${esc(l.name)}</label>`).join('')}</div><details><summary>등록된 언어 소개 수정</summary><div class="actions"><select id="language-editor-select" aria-label="소개를 수정할 언어">${S.languageCatalog().map(l=>`<option value="${l.id}" ${languageEditorId===l.id?'selected':''}>${esc(l.name)}</option>`).join('')}</select><button type="button" class="btn light" data-action="language-editor-open">소개 열기</button></div></details><label for="settings-duration">새 일정의 수업 시간 (분)</label><select id="settings-duration">${[25,50].map(n=>`<option value="${n}" ${n===db().duration?'selected':''}>${n}분</option>`).join('')}</select><p class="small muted">기존 일정과 신청의 길이는 유지됩니다. 이후 추가하는 일정부터 반영됩니다.</p><button class="btn" type="submit">설정 저장</button></form>${languageEditorId?languageEditor(lang(languageEditorId),esc):''}`;}
function demoGuide(){return `<div class="wrap narrow">${back()}${pageHead('LET’S MEET, FROM ANYWHERE','함께 수업을 시연해 봐요.','휴대폰과 컴퓨터에서 같은 주소를 열면 됩니다.')}<div class="panel prose"><h3>1. 계정 준비</h3><p>학습자와 강사가 각각 자신의 ChatGPT 계정으로 로그인하세요. 운영자는 MY → 회원에서 강사를 승인하고 시연할 프로필을 선택합니다. 운영자도 직접 예약 확정과 링크 등록을 할 수 있어요.</p><h3>2. 수업 신청과 확인</h3><p>학습자가 언어 → 선생님 → 제공 수업과 날짜·시간을 선택해 신청합니다. 강사는 MY의 강사 대시보드에서 신청을 확인하세요.</p><h3>3. Meet 링크 연결과 확정</h3><p>‘참여 링크·자료 관리’에서 Google Meet를 열어 회의를 만들고 링크를 저장한 뒤 신청을 확정합니다.</p><h3>4. 함께 참여하기</h3><p>강사와 학습자가 동일한 ‘온라인 수업 참여’ 버튼으로 입장합니다. 강사가 먼저 입장해 참여 요청을 승인해 주세요. Book Talk는 그림책 화면을 공유해서 진행하면 됩니다.</p></div><div class="notice">새로운 예약과 확정 상태는 약 12초마다 자동 확인하며 ‘새로고침’으로 바로 불러올 수 있어요. 이 알림은 웹앱 안에서 제공되며 문자·이메일은 발송하지 않습니다.</div>${demoNote()}${button('languages','수업 둘러보기',true)}</div>`;}
function safeMeetingUrl(url){try{const u=new URL(url);return u.protocol==='https:'&&(u.hostname==='meet.google.com'||u.hostname==='zoom.us'||u.hostname.endsWith('.zoom.us'));}catch{return false;}}
function youtubeId(url){try{const u=new URL(url);const id=u.hostname==='youtu.be'?u.pathname.slice(1):['www.youtube.com','youtube.com','m.youtube.com'].includes(u.hostname)?(u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1]):'';return /^[\w-]{11}$/.test(id||'')?id:null;}catch{return null;}}
function safeMediaUrl(url){try{const u=new URL(url);return u.protocol==='https:'&&/\.(mp4|webm)$/i.test(u.pathname);}catch{return false;}}
function saveBookingSelection(form){const s=(me()?db().slots:db().publicSlots||[]).find(x=>x.id===form.dataset.slot&&x.teacher===form.dataset.teacher);if(!S.slotFree(s))throw Error('신청 가능한 시간을 골라주세요.');db().draft={teacher:form.dataset.teacher,type:form.dataset.type,language:form.dataset.language,slot:s.id,topic:$('#booking-topic').value,book:$('#booking-book')?.value||''};S.persist();go(me()?'confirm':'login');}
function showBookingCalendar(){
 const dialog=$('#booking-calendar');
 if(!dialog||dialog.open)return;
 dialog.addEventListener('cancel',()=>{bookingCalendarOpen=false;},{once:true});
 const outside=event=>{const rect=dialog.getBoundingClientRect();return event.target===dialog&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom);};
 let pressedOutside=false;
 dialog.addEventListener('pointerdown',event=>{pressedOutside=outside(event);});
 dialog.addEventListener('click',event=>{if(pressedOutside&&outside(event)){bookingCalendarOpen=false;dialog.close();$('[data-action="booking-calendar-open"]')?.focus();}pressedOutside=false;});
 dialog.showModal();
 const content=dialog.querySelector?.('.booking-calendar-content'),target=dialog.querySelector?.('.time-btn.selected')||dialog.querySelector?.('.time-btn.available');
 if(content&&target)content.scrollTop=Math.max(0,target.offsetTop-content.offsetTop-90);
}
let calendarRefreshGeneration=0;
async function refreshBookingCalendar(){
 const generation=++calendarRefreshGeneration,route=location.hash;
 const status=$('#booking-calendar [data-calendar-sync]');
 if(status)status.textContent='최신 일정 확인 중…';
 try{
  const updated=await S.reloadAvailability();
  if(generation!==calendarRefreshGeneration||location.hash!==route||!bookingCalendarOpen||!$('#booking-calendar')?.open)return;
  if(!updated){if(status?.isConnected)status.textContent='';return;}
  const dialog=$('#booking-calendar'),scroll=dialog.querySelector('.booking-calendar-content').scrollTop;
  const topic=$('#booking-topic')?.value,book=$('#booking-book')?.value,previous=$('#booking-options')?.dataset.slot||$('#public-booking-options')?.dataset.slot;
  const active=document.activeElement,focus=dialog.contains(active)?{action:active.dataset.action,id:active.dataset.id,duration:active.dataset.duration}:null;
  chosenWeek=Number(dialog.dataset.week||0);
  render();
  if($('#booking-topic')&&topic)$('#booking-topic').value=topic;
  if($('#booking-book'))$('#booking-book').value=book||'';
  $('#booking-calendar .booking-calendar-content').scrollTop=scroll;
  if(focus?.action)[...document.querySelectorAll('#booking-calendar [data-action]')].find(el=>el.dataset.action===focus.action&&el.dataset.id===focus.id&&el.dataset.duration===focus.duration&&!el.disabled)?.focus({preventScroll:true});
  const current=$('#booking-options')?.dataset.slot||$('#public-booking-options')?.dataset.slot;
  if(previous&&!current)toast('선택한 시간이 마감됐어요. 다른 시간을 골라 주세요.');
 }catch{
  if(generation===calendarRefreshGeneration&&location.hash===route&&bookingCalendarOpen){const node=$('#booking-calendar [data-calendar-sync]');if(node)node.textContent='최신 일정 확인이 지연되고 있어요. 예약 전에 다시 확인합니다.';localizeUI();}
 }
 localizeUI();
}
function render(){if(adminTab==='content'||location.hash.startsWith('#/admin'))closeBookPdfs($('#main'));header();footer();const [page='',a='',b='',c='']=location.hash.replace(/^#\/?/,'').split('/');const routes={'':home,languages:languagesPage,types:()=>teachersPage(a),teachers:()=>a==='origin'?teachersPage('','',b):officialPeople.some(p=>p.id===a)?officialTeacher(a):teacher(a)?teacherDetail(a):teachersPage(a,b),lessons:about,books:()=>a?bookDetail(a):booksPage(),profile:()=>profile(a,b,c),login,signup,reset,confirm:confirmation,my:()=>a?bookingReceipt(a):myPage(),change:()=>changePage(a),referral:referralPage,benefits:benefitsPage,account:accountPage,notifications:notificationsPage,about,notices:()=>noticesPage(a),teacher:teacherDashboard,schedule:()=>schedule(a),messages:()=>fullChat({id:a}),contact:()=>fullChat({teacherId:a}),requests:()=>coordination.requests(a,{draft:coordinationDrafts.get(a)||''}),request:()=>coordination.requestForm(a,b,c),'teacher-profile':teacherProfile,'teacher-apply':()=>teacherApplicationPage(a),prepare,review:()=>review(a),manage:()=>manage(a),admin,culture:booksPage,portal,onboarding,privacy:privacyInformation,learning:()=>learningPage(a),'demo-guide':demoGuide};document.body.classList.toggle('home-only',page==='');$('#main').innerHTML=(routes[page]||notFound)();if($('#teacher-profile-form'))refreshBackgroundAvatar($('#teacher-profile-form'));if(bookingCalendarOpen)showBookingCalendar();if(teacherCalendarOpen)paintTeacherCalendar();const confirmationDialog=$('#booking-confirmation');if(confirmationDialog&&!confirmationDialog.open){confirmationDialog.addEventListener('cancel',event=>{event.preventDefault();go('profile/'+db().draft.teacher+'/'+db().draft.type+'/'+db().draft.language);},{once:true});confirmationDialog.showModal();}if(me()&&['my','teacher','admin','notifications','portal'].includes(page))$('#main').querySelector('.page-heading')?.insertAdjacentHTML('afterend','<div class="actions"><button class="btn light" data-action="refresh">새로고침 ↻</button>'+(me().role==='student'?'':'<a class="text-link" href="#/demo-guide">수업 시연 안내 →</a>')+'</div>');if((chatPanel||noticePopup)&&!$('#chat-panel')?.firstElementChild)paintChatPanel();else void hydrateChat();document.title=({'':'언어와 사람을 만나는 따뜻한 배움',books:'동화책 보기',teachers:'강사 소개',lessons:'온라인 수업',my:'내 수업',messages:'메시지함',requests:'일정 조율',signup:'회원가입',login:'로그인',admin:'운영 관리'}[page]||'웰컴홈')+' | Welcome home · 아시안허브';lessonReviews.prompt();lessonAlerts.sync();if(coordinationOpen)paintCoordinationInbox();else void hydrateCoordination();localizeUI();}
function saveAndRender(message){S.persist();render();if(message)toast(message);}
async function runAction(fn){if(busy)return;busy=true;document.body.classList.add('is-busy');try{await fn();}catch(error){toast(error.message||'처리하지 못했습니다. 잠시 후 다시 시도해 주세요.');}finally{busy=false;document.body.classList.remove('is-busy');}}
function redirectAfterLogin(u){go(u.role==='teacher'?'teacher':db().teacherApplication?'teacher-apply':db().draft?'confirm':u.role==='student'?'my':u.role);toast('반가워요. 이야기를 이어가 볼까요?');}
document.addEventListener('click',event=>{const coordinationLink=event.target.closest('[data-coordination-open]');if(coordinationLink&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();void runAction(()=>openCoordinationInbox('',coordinationLink));return;}if(event.target.closest('.skip')){event.preventDefault();$('#main').focus();return;}if(handleNoticeLink(event)||handleChatLink(event))return;const el=event.target.closest('[data-action]');if(!el||el.disabled)return;const action=el.dataset.action,id=el.dataset.id;if(action==='open-notification'||el.closest?.('summary'))event.preventDefault();runAction(async()=>{
 if(action==='teacher-calendar-open'){if(me()?.role!=='teacher')return;teacherCalendarOpen=true;teacherCalendarDate=S.localDate();teacherCalendarMonth=teacherCalendarDate.slice(0,7);paintTeacherCalendar();return;}
 if(action==='teacher-calendar-close'){closeTeacherCalendar();return;}
 if(action==='teacher-calendar-month'){teacherCalendarMonth=shiftCalendarMonth(teacherCalendarMonth,Number(el.dataset.delta));teacherCalendarDate=teacherCalendarMonth+'-01';paintTeacherCalendar();return;}
 if(action==='teacher-calendar-today'){teacherCalendarDate=S.localDate();teacherCalendarMonth=teacherCalendarDate.slice(0,7);paintTeacherCalendar();return;}
 if(action==='teacher-calendar-day'){teacherCalendarDate=el.dataset.date;paintTeacherCalendar();return;}
 if(action==='coord-close'){closeCoordinationInbox();return;}
 if(action==='coord-expand'){event.preventDefault();const id=$('#coord-message-log')?.dataset.id||'';closeCoordinationInbox(false);go('requests'+(id?'/'+id:''));return;}
 if(action==='coord-select'){selectCoordination(id);return;}
 if(action==='coord-older'){await hydrateCoordination(true);return;}
 if(action.startsWith('chat-')&&action!=='chat-older'){handleChatAction(action,id);return;}
 if(action==='map-region'&&Object.hasOwn(mapRegions,id)){mapRegion=id;$('.origin-map').outerHTML=homeWorld();$('.origin-map [data-id="'+id+'"]').focus({preventScroll:true});}
 if(action==='learning-prev'&&learningDraft?.step){readLearningChoice(el.form);learningDraft.step--;renderLearningQuestion();}
 if(action==='external-video-load'){loadExternalVideo(el);return;}
 if(action==='chat-older'){await hydrateChat(id);}
 if(action==='message-learner'){const result=await withBookFeedback(el,'대화 여는 중…',()=>S.action('message.booking',{id}));openPopup('messages',el,{context:{id:result.conversationId}});return;}
 if(action==='decline-booking'||action==='no-show-booking'){await S.action(action==='decline-booking'?'booking.decline':'booking.no_show',{id});render();toast('신청 상태를 기록했어요.');}
 if(['matching-accept','matching-decline','matching-cancel'].includes(action)){await S.action(action.replace('-','.'),{id});render();toast('요청 상태를 저장했어요.');}
 if(action==='weekly-remove'||action==='reopen-date'){await S.action(action==='weekly-remove'?'availability.weekly.remove':'availability.reopen',{id,teacher:el.dataset.teacher});render();toast('일정을 반영했어요.');}
 if(action==='teacher-publication-open'){if(me()?.role!=='admin')return;openTeacherPublication(id);return;}
 if(action==='teacher-publication-close'){closeTeacherPublication();return;}
 if(action==='teacher-publication-confirm'){const dialog=$('#teacher-publication-dialog');if(!dialog?.querySelector('[name=publication-consent]')?.checked){dialog.querySelector('[data-publication-error]').textContent='공개 내용과 당사자 동의를 확인해 주세요.';return;}try{await withBookFeedback(el,'공개하고 있어요…',()=>S.action('teacher.publish',{id,approved:true}));closeTeacherPublication();render();toast('강사 프로필을 공개했어요.');}catch(error){dialog.querySelector('[data-publication-error]').textContent=error.message;}return;}
 if(action==='hide-teacher'&&window.confirm('이 강사의 프로필을 숨길까요? 기존 신청·예약과 대화는 유지됩니다.')){await S.action('teacher.hide',{id});render();toast('강사 프로필을 숨겼어요.');}
 if(action==='publish-teacher'){await S.action('teacher.publish',{id,approved:$('#publish-'+id)?.checked===true});render();toast('강사 프로필을 공개했어요.');}
 if(action==='refresh'){await withBookFeedback(el,'새로고침 중…',()=>S.reload());render();toast('최신 내용을 불러왔어요.');}
 if(action==='menu'){const expanded=el.getAttribute('aria-expanded')==='true';el.setAttribute('aria-expanded',String(!expanded));$('#mobile-menu').hidden=expanded;}

 if(action==='notice-tab'){if(!['all','lessons','notices'].includes(id))return;noticeCategory=id;noticeDetailId='';hoverPopup='';paintChatPanel();const list=$('.notice-popup-list');if(list)list.scrollTop=0;$('#notice-tab-'+id)?.focus({preventScroll:true});return;}
 if(action==='logout')S.logout();
 if(action==='reset-filters'){filters={q:'',language:'',topic:'',level:'',category:''};render();}
 if(action==='booking-calendar-open'){
  bookingCalendarOpen=true;
  showBookingCalendar();
  void refreshBookingCalendar();
  return;
 }
 if(action==='account-withdraw-open'){if(me()?.role==='student')openWithdrawal();return;}
 if(action==='copy-referral-code'){await copyText(me()?.code||'');toast('추천인 코드를 복사했어요.');return;}
 if(action==='account-rejoin'){await rejoinAccount();go('onboarding');return;}
 if(action==='lesson-duration'){updateBookingChoice({duration:Number(el.dataset.duration),inCalendar:!!el.closest?.('#booking-calendar')});}
 if(action==='booking-calendar-review'){
  const form=$('#booking-options')||$('#public-booking-options');
  if(form)saveBookingSelection(form);return;
 }
 if(action==='schedule-grid-cell'){const picker=el.closest('.schedule-picker'),selected=el.getAttribute('aria-pressed')!=='true';el.setAttribute('aria-pressed',String(selected));el.classList.toggle('selected',selected);$('#grid-selection-count').textContent=picker.querySelectorAll('[data-action="schedule-grid-cell"][aria-pressed="true"]').length+'개 선택';}
 if(action==='schedule-grid-clear'){$('.schedule-picker').querySelectorAll('[aria-pressed="true"]').forEach(cell=>{cell.setAttribute('aria-pressed','false');cell.classList.remove('selected');});$('#grid-selection-count').textContent='0개 선택';}
 if(action==='availability-block-delete'){await S.action('availability.blocks.remove',{teacher:el.dataset.teacher,id});render();toast('가능 시간을 삭제했어요.');}
 if(action==='schedule-grid-week'){if($('.schedule-picker').querySelector('[aria-pressed="true"]'))throw Error('선택한 시간을 저장하거나 선택 지우기를 눌러 주세요.');scheduleGridWeek=Math.max(0,Math.min(7,scheduleGridWeek+Number(el.dataset.delta)));render();}
 if(action==='schedule-grid-save'){
  const picker=$('.schedule-picker'),times=[...picker.querySelectorAll('[data-action="schedule-grid-cell"][aria-pressed="true"]')].map(cell=>({date:cell.dataset.date,time:cell.dataset.time}));
  if(!times.length)throw Error('추가할 시작 시간을 선택해 주세요.');
  await withBookFeedback(el,'가능 시간을 저장하고 있어요…',()=>S.action('availability.blocks.save',{teacher:picker.dataset.teacher,times}));render();toast('선택한 가능 시간을 저장했어요.');
 }
 if(action==='booking-calendar-close'){bookingCalendarOpen=false;$('#booking-calendar')?.close();$('[data-action="booking-calendar-open"]')?.focus();}
 if(action==='slot'||action==='week'){
  const gridScroll=$('#booking-calendar .booking-calendar-content')?.scrollTop;
  const topic=$('#booking-topic')?.value,book=$('#booking-book')?.value;
  if(action==='week')chosenWeek=Number($('#booking-calendar').dataset.week)+Number(el.dataset.delta);
  else chosenSlot=$('#booking-options')?.dataset.slot===id||$('#public-booking-options')?.dataset.slot===id?'':id;
  render();
  if($('#booking-topic')&&topic)$('#booking-topic').value=topic;
  if($('#booking-book'))$('#booking-book').value=book||'';
  if(action==='slot'&&!chosenSlot&&gridScroll!=null)$('#booking-calendar .booking-calendar-content').scrollTop=gridScroll;
  if(action==='slot')($('#booking-calendar .time-btn.selected')||[...document.querySelectorAll('#booking-calendar [data-action=slot]')].find(button=>button.dataset.id===id))?.focus();
  else $('#booking-calendar [data-action="week"][data-delta="'+el.dataset.delta+'"]:not(:disabled)')?.focus();
 }
 if(action==='request-booking'){if(!$('#booking-agree')?.checked)throw Error('신청 안내를 확인해 주세요.');const bookingId=await withBookFeedback(el,'수업 신청을 보내고 있어요…',()=>S.bookRequest());myTab='upcoming';go(bookingId?'my/'+bookingId:'my');}
 if(action==='my-tab'){myTab=el.dataset.tab;cancelId='';render();}
 if(action==='admin-tab'){adminTab=el.dataset.tab;cancelId='';render();}
 if(action==='ask-cancel'){cancelId=id;render();}
 if(action==='close-cancel'){cancelId='';render();}
 if(action==='cancel-booking'){await S.locked(()=>S.cancelBooking(id));cancelId='';render();toast('신청을 취소했어요.');}
 if(action==='confirm-booking'){await withBookFeedback(el,'신청을 확정하고 있어요…',()=>S.confirmBooking(id));render();if(noticePopup)paintChatPanel();toast('수업 신청을 확정했어요.');}
 if(action==='resolve-change'){await S.locked(()=>S.resolveChange(id,el.dataset.accept==='yes'));render();toast('변경 요청을 처리했어요.');}
 if(action==='language-editor-new'||action==='language-editor-open'){languageEditorId=action==='language-editor-new'?'new':$('#language-editor-select').value;render();$('#language-editor-form h3')?.focus();}
 if(action==='language-autofill')await withBookFeedback(el,'언어 정보를 찾고 있어요…',()=>autofillLanguage(el.closest('form'),S.lookupLanguage));
 if(action==='language-editor-close'){const previous=languageEditorId;languageEditorId='';render();$('[data-action="language-editor-'+(previous==='new'?'new':'open')+'"]')?.focus();}
 if(action==='lesson-review-open')lessonReviews.show(db().bookings.find(b=>b.id===id));
 if(action==='lesson-review-later')el.closest('dialog')?.close('later');
 if(action==='complete-booking'){await S.action('booking.complete',{id});render();toast('수업을 완료로 표시했어요.');}

 if(action==='notice-close')closeChatPanel(true);
 if(action==='notice-filter'){noticeUnreadOnly=id==='unread';paintChatPanel();$('[data-action="notice-filter"][data-id="'+id+'"]')?.focus();}
 if(action==='read-notifications'){await S.action('notifications.read');lessonAlerts.sync();if(noticePopup){paintChatPanel();$('#notice-title')?.focus();}else render();toast('모두 읽음으로 표시했어요.');}
 if(action==='dismiss-lesson-alert')lessonAlerts.dismiss();
 if(action==='open-notification')await openNotification(id);
 if(action==='delete-slot'){await S.action('slot.delete',{id});render();toast('일정을 삭제했어요.');}
 if(action==='prepare-for'){prepBooking=id;go('prepare');}
 if(action==='generate'){if(!['teacher','admin'].includes(me()?.role))throw Error('강사 권한이 필요해요.');const t=type($('#prep-type').value),b=liveBooks().find(book=>book.id===$('#prep-book').value),level=$('#prep-level').value,topic=$('#prep-topic').value.trim()||t.topics[0];if(t.id==='book'&&!b)throw Error('공개된 동화책을 선택해 주세요.');const booking=db().bookings.find(b=>b.id===$('#prep-booking').value),duration=booking?.duration||db().duration;$('#material-text').value=`[편집 가능한 샘플 · 실제 AI 생성 아님]\n수업: ${t.name} / 수준: ${level} / 주제: ${topic}\n\n${duration}분 진행안\n· 5분: 인사와 관심 주제 확인\n· ${duration-10}분: ${t.id==='book'?b.title+'을 함께 읽고 장면과 표현 나누기':t.id==='purpose'?topic+' 상황을 정하고 역할 대화 연습하기':topic+'에 대해 서로의 경험 나누기'}\n· 5분: 핵심 표현과 다음 이야기 정리\n\n추천 질문\n1. 이 상황에서 어떤 말을 먼저 건네고 싶나요?\n2. 선생님이 직접 경험한 생활 문화는 어떤가요?\n3. 나의 경험과 비슷하거나 다른 점은 무엇인가요?\n\n${t.id==='book'?'책 속 주요 단어\n'+'선생님이 책에서 함께 살펴볼 단어를 직접 적어 주세요.':'주요 표현과 어휘\n선생님이 수업 언어에 맞는 인사·감사·질문 표현을 직접 작성해 주세요.'}\n\n문화 이야기\n문화는 지역과 가정에 따라 다를 수 있어요. 선생님의 직접 경험을 중심으로 설명해 주세요.\n\n오늘 배운 표현\n1. (강사 작성)\n2. (강사 작성)\n\n복습 퀴즈\n1. 오늘 만난 인사를 소리 내어 말해 보세요.\n2. 나의 일상에서 써볼 상황을 정해 보세요.\n\n다음 수업 추천: ${t.id==='purpose'?'교통과 길 묻기':'우리 동네 이야기'}`;toast('샘플을 불러왔어요. 직접 검토하고 수정해 주세요.');}
 if(action==='save-material')await saveMaterial(false);
 if(action==='edit-book'){
  bookEditId=bookEditId===id?'':id;render();
  if(bookEditId)$('#catalog-book-editor h2')?.focus();
  else $(`[data-action="edit-book"][data-id="${id}"]`)?.focus();
 }
 if(action==='book-publication'){const published=el.dataset.published==='true';await withBookFeedback(el,published?'공개하고 있어요…':'숨기고 있어요…',()=>S.action('book.publication',{id,published}));render();toast(published?'동화책을 공개했어요.':'동화책을 숨겼어요.');}
 if(action==='book-pdf-open')await loadBookPdf(el.form);
 if(action==='book-pdf-review')await withBookFeedback(el,'페이지 준비 중…',()=>reviewBookPdf(el.form));
 if(action==='book-preview-open')openBookPreview(el);
 if(action==='book-preview-retry')retryBookPreview(el);
 if(action==='book-preview-close')el.closest('dialog').close();
 if(action==='book-preview-next'||action==='book-preview-prev')turnPreviewPage(el,action==='book-preview-next'?1:-1);
 if(action==='teacher-application-refresh'){await S.reload();if(me().role==='teacher')go('teacher');else render();toast('검토 결과를 확인했어요.');}
 if(action==='approve-teacher-application'||action==='revise-teacher-application'){
  const card=el.closest('.application-review-card');
  await withBookFeedback(el,action==='approve-teacher-application'?'강사 계정을 연결하고 있어요…':'보완 요청을 보내고 있어요…',()=>S.action(action==='approve-teacher-application'?'teacher-application.approve':'teacher-application.revise',{userId:card.dataset.user,revision:card.dataset.revision,teacherId:card.querySelector('[data-application-profile]').value,feedback:card.querySelector('[data-application-feedback]').value}));
  render();toast(action==='approve-teacher-application'?'강사 승인과 프로필 연결을 완료했어요.':'보완 요청을 보냈어요.');
 }
 if(action==='save-member-role'){
  const account=db().accounts.find(a=>a.id===id),role=$('#role-'+id).value,teacherId=$('#assign-'+id).value;
  if(role==='admin'&&account.role!=='admin'&&!window.confirm(`${account.name}님에게 회원·예약·콘텐츠를 관리할 수 있는 운영자 권한을 부여할까요?`))return;
  await S.action('member.role',{id,role,teacherId});render();toast('회원 권한을 저장했어요.');
 }
});});
async function saveMaterial(publish){const text=$('#material-text').value.trim(),booking=$('#prep-booking').value;if(publish&&!$('#material-reviewed').checked)throw Error('외국어 표현과 문화 설명 검토를 확인해 주세요.');await S.action('material.save',{text,booking,published:publish});toast(publish?'자료를 검토 후 공개했어요.':'초안을 저장했어요.');}
document.addEventListener('submit',event=>{event.preventDefault();const form=event.target;runAction(async()=>{
 if(form.id==='lesson-review-form'){
  const data=new FormData(form),recommendation=data.get('recommended'),error=form.querySelector('[data-review-error]');
  error.textContent='';
  try{await S.action('lesson-review.submit',{id:form.dataset.id,rating:Number(data.get('rating')),comment:data.get('comment'),recommended:recommendation?recommendation==='yes':null});}
  catch(failure){error.textContent=failure.message;return;}
  form.closest('dialog').close('saved');render();toast('수업 후기를 등록했어요.');return;
 }
 if(form.id==='message-form')await sendChat(form);
 if(form.id==='matching-form'){const data=new FormData(form);const result=await S.action('matching.request',{teacher:form.dataset.teacher,language:form.dataset.language||data.get('language'),lesson:data.get('lesson'),times:data.getAll('times').filter(Boolean),level:data.get('level'),purpose:data.get('purpose'),alternative:data.get('alternative')==='yes'});go('requests/'+result.matchingId);toast('일정 문의를 보냈어요. 이곳에서 답장을 확인하세요.');}
 if(form.id==='coordination-reply-form'){
  const body=new FormData(form).get('body').trim(),id=form.dataset.id;
  await withBookFeedback(event.submitter,'답장을 보내고 있어요…',()=>S.action('matching.message',{id,body}));
  coordinationDrafts.delete(id);coordinationCache.delete(id);
  if(coordinationOpen)paintCoordinationInbox();else render();
 }
 if(form.classList.contains('match-proposal')){await S.action('matching.propose',{id:form.dataset.id,teacher:new FormData(form).get('teacher')});render();toast('학습자에게 선생님 안내를 보냈어요.');}
 if(form.id==='weekly-form'){const data=new FormData(form);await S.action('availability.weekly.add',{teacher:form.dataset.teacher,weekday:Number(data.get('weekday')),time:data.get('time')});render();toast('반복 시간을 추가했어요.');}
 if(form.id==='close-date-form'){await S.action('availability.close',{teacher:form.dataset.teacher,date:new FormData(form).get('date')});render();toast('휴무를 등록했어요. 기존 확정 수업은 유지됩니다.');}
 if(form.id==='teacher-application-form'){
  const data=new FormData(form);
  await withBookFeedback(event.submitter,'강사 신청서를 제출하고 있어요…',()=>S.action('teacher-application.submit',{...Object.fromEntries(data),revision:form.dataset.revision,teachingLanguages:data.getAll('teaching-language'),types:data.getAll('lesson-type'),level:data.getAll('level'),consent:data.has('consent')}));
  go('teacher-apply');render();toast('강사 등록 신청을 접수했어요. 운영자 확인 후 알려드릴게요.');
 }
 if(form.id==='teacher-register'){const data=new FormData(form);await S.action('teacher.register',{...Object.fromEntries(data),teachingLanguages:data.getAll('teaching-language'),types:data.getAll('types'),level:data.getAll('level')});render();toast('비공개 초안으로 등록했어요.');}
 if(form.id==='teacher-resume'){
  const file=form.elements.resume.files[0],review=form.querySelector('[data-resume-review]');
  const name=form.elements['resume-name'],country=form.elements['resume-country'];
  const extracted=resumeReview?.file===file?resumeReview.profile:await readTeacherResume(file);
  if(!form.isConnected)return;
  if(form.elements.resume.files[0]!==file)return;
  if((!extracted.name||!extracted.country)&&review.hidden){
   resumeReview={file,profile:extracted};
   name.value=extracted.name;country.value=extracted.country;
   name.disabled=country.disabled=false;
   review.hidden=false;
   form.querySelector('button[type=submit]').textContent='확인하고 비공개 초안 만들기';
   (name.value?country:name).focus();
   return;
  }
  const profile=review.hidden?extracted:{...extracted,name:name.value.trim(),country:country.value.trim()};
  const result=await S.action('teacher.resumeDraft',profile);
  if(!form.isConnected)return;
  render();
  const draft=document.getElementById('admin-teacher-'+result.teacherDraftId);
  if(draft){draft.open=true;draft.querySelector('summary')?.focus();}
  toast('비공개 초안을 만들었어요. 읽어 온 정보를 검토해 주세요.');
 }
 if(form.id==='filter-form'){filters={q:$('#filter-query').value.trim(),language:($('#filter-language')?.value||''),topic:$('#filter-topic').value,level:$('#filter-level').value,category:$('#filter-category')?.value||''};render();}



 if(['booking-options','public-booking-options'].includes(form.id))saveBookingSelection(form);
 if(form.id==='change-form'){await S.locked(()=>S.requestChange(form.dataset.id,$('#change-slot').value,$('#change-note').value.trim()));go('my');toast('변경 요청을 보냈어요. 기존 일정은 승인 전까지 유지됩니다.');}
 if(form.id==='referral-form'){await S.locked(()=>S.claimReferral($('#referral-code').value));render();toast('추천인 코드를 등록했어요.');}
 if(form.classList.contains('use-benefit-form')){await S.locked(()=>S.useBenefit(form.dataset.credit,form.elements.booking.value));render();toast('체험 혜택을 적용했어요.');}
 if(form.id==='onboarding-form'){
  const needsLearning=me().role==='student'&&!me().profileCompleted;
  await S.action('profile.complete',{name:$('#join-name').value,phone:$('#join-phone').value});
  go(needsLearning?'learning':db().draft?'confirm':me().role==='student'?'languages':me().role);
 }
 if(form.id==='learning-form'&&learningDraft){
  readLearningChoice(form);
  if(learningDraft.step<preferenceSteps.length-1){learningDraft.step++;renderLearningQuestion();return;}
  const answers=learningDraft.answers,route=location.hash;
  await S.action('profile.learning',answers);
  if(location.hash===route){go(learningDestination(form.dataset.mode,answers.language));toast('학습 설정을 저장했어요. 메시지함에서 맞춤 추천을 확인해 주세요.');}
 }
 if(form.id==='profile-form'){await S.action('profile.update',{name:$('#profile-name').value,phone:$('#profile-phone').value,country:$('#profile-country').value,native:$('#profile-native').value,city:$('#profile-city').value});render();toast('정보를 저장했어요.');}
 if(form.id==='slot-form'){await S.action('slot.add',{teacher:form.dataset.teacher,date:$('#slot-date').value,time:$('#slot-time').value,duration:Number($('#slot-duration').value)});render();toast('일정을 추가했어요.');}
 if(form.id==='teacher-profile-form'){
  const data=new FormData(form),fields=Object.fromEntries(data);delete fields['own-profile-photo'];delete fields['own-photo-consent'];delete fields['own-photo-remove'];for(const key of ['own-background','own-background-consent','own-background-remove'])delete fields[key];
  await withBookFeedback(event.submitter,'프로필과 사진을 저장하고 있어요…',async()=>S.action('teacher.update',{...fields,...await ownPhotoPayload(form),...await ownBackgroundPayload(form),intro:$('#teacher-bio').value,types:data.getAll('lesson-type'),interests:$('#teacher-interests').value.split(',').map(x=>x.trim()).filter(Boolean)}));
  render();toast('프로필과 사진을 저장했어요.');
 }
 if(form.id==='teacher-language-request'){const data=new FormData(form);await S.action('teacher.languages.request',{languages:data.getAll('teaching-language')});render();toast('수업 언어 검토를 요청했어요.');}
 if(form.id==='material-form')await saveMaterial(true);
 if(form.id==='meeting-form'){await S.action('meeting.update',{id:form.dataset.id,url:$('#meeting-url').value});render();toast('참여 링크를 저장했어요.');}
 if(form.classList.contains('catalog-book-form')){
  const data=new FormData(form);
  const publishPreview=event.submitter?.name==='publish-preview';
  const review=publishPreview?reviewedBookPdf(form):null;
  if(!review&&!form.dataset.id)throw Error('PDF를 선택한 뒤 표지와 공개 범위를 확인해 주세요.');
  await withBookFeedback(event.submitter,'표지와 미리보기를 저장하고 있어요…',()=>S.action('book.save',{id:form.dataset.id,title:data.get('title'),lang:data.get('lang'),summary:data.get('summary'),coverApproved:!!review,coverUpload:review?.coverUpload,previewApproved:!!review,preview:review?{start:review.start,pages:review.pages}:undefined}));
  render();toast(form.dataset.id?'도서 수정 사항을 저장했어요.':'비공개로 저장했어요. 도서 목록에서 검토 후 공개할 수 있어요.');
 }
 if(form.classList.contains('admin-teacher-form')){const data=new FormData(form),fields=['photo','introVideo','demoVideo'],media=Object.fromEntries(fields.map(k=>[k,String(data.get(k)||'').trim()])),old=teacher(form.dataset.id);const photoFile=data.get('photo-file'),upload=photoFile?.size>0;if(!media.photo&&!data.has('remove-photo')&&old.photo?.startsWith('/api/teacher-photo?'))media.photo=old.photo;if(upload&&!data.has('media-consent'))throw Error('사진 공개 동의를 확인해 주세요.');const photoUpload=upload?await encodeJpegImage(photoFile):undefined;if(fields.some(k=>media[k]&&media[k]!==String(old[k]||(k==='demoVideo'?old.videoUrl:'')||''))&&!data.has('media-consent'))throw Error('사진·영상 공개 동의를 확인해 주세요.');if([media.introVideo,media.demoVideo].some(v=>v&&!youtubeId(v)&&!safeMediaUrl(v)))throw Error('YouTube 또는 HTTPS 영상 주소를 입력해 주세요.');await S.action('teacher.update',{id:form.dataset.id,displayName:data.get('displayName'),spoken:data.get('spoken'),audience:data.get('audience'),experience:data.get('experience'),intro:data.get('bio'),country:data.get('country'),culture:data.get('culture'),...media,photoUpload,mediaApproved:data.has('media-consent'),videoUrl:'',types:data.getAll('lesson-type'),teachingLanguages:data.getAll('teaching-language'),languageReview:data.get('language-review'),koreanLevel:data.get('koreanLevel'),topikLevel:data.get('topikLevel'),level:data.getAll('level')});render();const panel=$('#admin-teacher-'+form.dataset.id);panel.open=true;panel.querySelector('[id^="publish-"]')?.focus();toast('강사 정보를 저장했어요.');}
 if(form.id==='language-editor-form'){
  await withBookFeedback(event.submitter,'언어를 등록하고 있어요…',async()=>{
   if(!form.dataset.id&&form.dataset.lookupName!==form.elements.name.value.trim())await autofillLanguage(form,S.lookupLanguage);
   const fields=Object.fromEntries(new FormData(form));await S.action('language.save',{...fields,id:form.dataset.id});
  });
  languageEditorId='';render();$('[data-action="language-editor-new"]')?.focus();
  toast(form.dataset.id?'언어 소개를 저장했어요.':'언어를 등록했어요. 제공 언어 목록에서 활성화할 수 있어요.');return;
 }
 if(form.id==='settings-form'){await S.action('settings.update',{duration:Number($('#settings-duration').value),enabled:[...form.querySelectorAll('[name="language"]:checked')].map(e=>e.value)});toast('설정을 저장했어요.');}
});});
window.addEventListener('hashchange',()=>{
 closeTeacherPublication(false);
 closeTeacherCalendar(false);
 closeCoordinationInbox(false);
 if(!location.hash.startsWith('#/learning'))learningDraft=null;
 chosenWeek=null;chosenSlot=null;selectedLessonDuration=null;selectedLessonType='';bookingCalendarOpen=false;cancelId='';filters={q:'',language:'',topic:'',level:'',category:''};
 clearTimeout(hoverOpenTimer);clearTimeout(hoverCloseTimer);
 if(!location.hash.startsWith('#/referral'))authRecovery='';
 const resume=chatResume?.hash===location.hash?chatResume:null;
 chatResume=null;
 if(resume){chatPanel=resume.context;chatFocus=chatPanel.id||chatPanel.teacherId?'thread':'title';}
 else if(chatPanel||noticePopup)closeChatPanel(false);
 render();
 window.scrollTo({top:resume?.scroll||0,behavior:'instant'});
 if(chatFocus){focusChat(chatFocus);chatFocus='';}
 else $('#main').focus({preventScroll:true});
});

render();
installLocalization();

function chatBadgeLabel(){return `메시지함 · 읽지 않은 메시지 ${chatUnread()}개`;}
function chatUnread(){return (recommendationConversation(db())?.unread||0)+(db().conversations||[]).reduce((sum,c)=>sum+c.unread,0);}
function countLabel(count){return count>99?'99+':count||'';}
function chatCountLabel(){return countLabel(chatUnread());}
function notifications(){return db().notifications.filter(n=>n.userId===me()?.id);}
function notificationUnread(){return notifications().filter(n=>!n.read).length;}
function noticeType(path){
 const area=path.split('/')[0];
 if(area==='messages')return ['메시지','chat'];
 if(area==='requests')return ['일정 조율','clock'];
 if(['my','teacher','admin','manage'].includes(area))return ['수업·예약','book'];
 if(['benefits','referral'].includes(area))return ['혜택','flower'];
 return ['공지','bell'];
}
const noticeDate={format:date=>new Intl.DateTimeFormat(getLocale()==='en'?'en-US':'ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(date)};
function noticeMarkup(){return renderNotificationPopup({category:noticeCategory,detailId:noticeDetailId,unreadOnly:noticeUnreadOnly,items:notifications(),bookings:db().bookings,esc,icon,teacher,language:lang,lesson:type,formatDate:S.formatDate,endTime,statusNames,noticeDate,canConfirm:booking=>S.canManage(booking)&&booking.status==='requested'&&!isPast(booking)});}
function fullChatPath({id,teacherId}){return id?'messages/'+id:teacherId?'contact/'+teacherId:'messages';}
function activeChat(){
 if(chatPanel)return chatPanel;
 const [,page,id='']=location.hash.split('/');
 if(page==='messages')return {id};
 if(page==='contact')return {teacherId:id};
 return null;
}
function chatContext(context){
 const {id='',teacherId=''}=context||{};
 const existing=teacherId&&(db().conversations||[]).find(c=>c.teacherId===teacherId&&!c.incoming);
 return {id:id||existing?.id||'',teacherId};
}
function chatDraftKey({id,teacherId}){return id||'new:'+teacherId;}
function chatMarkup(context,compact=false){
 const selection=chatContext(context);
 const markup=coordination.chat(selection.id,selection.teacherId,{...chatFilters,compact,draft:chatDrafts.get(chatDraftKey(selection))||''});
 const cached=chatSnapshot?.id===selection.id?chatSnapshot:chatState?.id===selection.id?chatState:null;
 return cached?markup.replace('<p class="muted">대화를 불러오는 중이에요.</p>',coordination.bubbles(cached.messages,cached.hasMore)):markup;
}
function fullChat(context){return chatMarkup(context);}
function refreshChatChrome(){
 const toggle=$('.nav-chat');
 if(toggle){
  toggle.setAttribute('aria-expanded',String(!!chatPanel));
  toggle.setAttribute('aria-label',chatBadgeLabel());
  const badge=toggle.querySelector('.nav-chat-count');
  if(badge)badge.textContent=chatCountLabel();
 }
 const bell=$('.nav-notice');
 if(bell){
  const count=notificationUnread();
  bell.setAttribute('aria-expanded',String(noticePopup));
  bell.setAttribute('aria-label',`알림 · 읽지 않은 소식 ${count}개`);
  const badge=bell.querySelector('.nav-chat-count');
  if(badge)badge.textContent=countLabel(count);
 }
 const unread=$('[data-chat-unread]');
 if(unread)unread.textContent=chatCountLabel();
 const list=$('#chat-threads');
 if(list){
  const contents=coordination.chatThreads({...chatFilters,id:chatContext(activeChat()).id});
  if(list.innerHTML!==contents){
   const top=list.scrollTop,focused=document.activeElement?.dataset.chatThread;
   list.innerHTML=contents;list.scrollTop=top;
   if(focused)Array.from(list.querySelectorAll('[data-chat-thread]')).find(a=>a.dataset.chatThread===focused)?.focus({preventScroll:true});
  }
 }
}
function paintChatPanel(){
 const panel=$('#chat-panel');
 if(!panel)return;
 panel.dataset.dock=popupDock;
 if(popupDock==='top')panel.style.setProperty('--popup-top',Math.max(10,($('#header')?.getBoundingClientRect().bottom||0)+7)+'px');
 const previousScroll=$('.notice-popup-list')?.scrollTop;
 panel.innerHTML=noticePopup?noticeMarkup():chatPanel?chatMarkup(chatPanel,true):'';
 if(previousScroll&&noticePopup)$('.notice-popup-list').scrollTop=previousScroll;
 refreshChatChrome();
 if(chatPanel)void hydrateChat();
}
function focusChat(part){
 const target=part==='thread'?$('.chat-heading h2')||$('#chat-title'):part==='composer'?$('#message-body'):part==='search'?$('#chat-query'):$('#chat-title');
 target?.focus({preventScroll:true});
}
function closeChatPanel(restoreFocus){
 const fallback=noticePopup?'.nav-notice':'.nav-chat';
 clearTimeout(hoverOpenTimer);clearTimeout(hoverCloseTimer);
 chatPanel=null;noticePopup=false;hoverPopup='';popupDock='';paintChatPanel();
 if(restoreFocus)(chatOpener?.isConnected&&chatOpener.getClientRects().length?chatOpener:$(fallback))?.focus();
}
function openPopup(kind,link,{hover=false,context={}}={}){
 clearTimeout(hoverOpenTimer);clearTimeout(hoverCloseTimer);
 if(!me())return;
 if(link?.closest?.('#mobile-menu')){
  $('#mobile-menu').hidden=true;
  $('.menu-toggle')?.setAttribute('aria-expanded','false');
 }
 chatOpener=link;
 popupDock=link?.dataset.hoverPopup?'top':'';
 hoverPopup=hover?kind:'';
 if(kind==='notifications'){noticeCategory='all';noticeDetailId='';}
 noticePopup=kind==='notifications';
 chatPanel=noticePopup?null:context;
 paintChatPanel();
 if(!hover){
  if(noticePopup)$('#notice-title')?.focus({preventScroll:true});
  else focusChat(context.id||context.teacherId?'thread':'title');
 }
 void refreshLive();
}
function handleNoticeLink(event){
 const link=event.target.closest('[data-notice-open]');
 if(!link||!me()||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button>0)return false;
 event.preventDefault();
 if(noticePopup&&hoverPopup){hoverPopup='';$('#notice-title')?.focus({preventScroll:true});}
 else if(noticePopup)closeChatPanel(true);
 else openPopup('notifications',link);
 return true;
}
async function openNotification(id){
 const item=notifications().find(n=>n.id===id);
 if(!item)return;
 const fromPopup=noticePopup;
 if(!item.read)await S.action('notifications.read',{id});
 lessonAlerts.sync();
 const reservation=teacherNotificationTarget(item,db().bookings,me());
 if(reservation){closeChatPanel(false);go(reservation);return;}
 if(item.path==='messages/'+recommendationThreadId&&me()?.role==='student'){closeChatPanel(false);openPopup('messages',null,{context:{id:recommendationThreadId}});return;}
 if(fromPopup){noticeDetailId=noticeDetailId===id?'':id;hoverPopup='';paintChatPanel();return;}
 if(item.path==='requests'||item.path.startsWith('requests/')){await openCoordinationInbox(item.path.split('/')[1]||'');return;}
 go(item.path);
}
function navigateChat(path,focus){
 if(location.hash==='#/'+path){focusChat(focus);return;}
 chatFocus=focus;go(path);
}
function handleChatLink(event){
 const link=event.target.closest('[data-chat-open],[data-chat-thread]');
 if(!link){
  const inside=event.target.closest('#chat-panel a');
  if((chatPanel||noticePopup)&&inside&&!inside.dataset.action)closeChatPanel(false);
  return false;
 }
 if(!me()||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button>0)return false;
 event.preventDefault();
 if(link.dataset.chatThread){
  if(chatPanel){hoverPopup='';chatPanel={id:link.dataset.chatThread};paintChatPanel();focusChat('thread');}
  else navigateChat('messages/'+link.dataset.chatThread,'thread');
 }else if(link.dataset.chatOpen==='inbox'&&chatPanel){
  if(hoverPopup){hoverPopup='';focusChat('title');}else closeChatPanel(true);
 }else{
  const teacherId=link.dataset.chatOpen==='contact'?link.getAttribute('href').split('/').at(-1):'';
  const context=teacherId?{teacherId}:{};
  if(activeChat()&&!chatPanel)navigateChat(fullChatPath(chatContext(context)),teacherId?'thread':'title');
  else openPopup('messages',link,{context});
 }
 return true;
}
function handleChatAction(action,id){
 if(action==='chat-close'){closeChatPanel(true);return;}
 if(action==='chat-expand'&&chatPanel){
  chatReturn={hash:location.hash||'#/',scroll:window.scrollY};
  const context=chatContext(chatPanel);
  closeChatPanel(false);navigateChat(fullChatPath(context),context.id||context.teacherId?'thread':'title');return;
 }
 if(action==='chat-shrink'){
  const origin=chatReturn||{hash:'#/'+(me()?.role==='teacher'?'teacher':me()?.role==='admin'?'admin':'my'),scroll:0};
  chatResume={...origin,context:chatContext(activeChat())};location.hash=origin.hash;return;
 }
 if(action==='chat-back'){
  if(chatPanel){chatPanel={};paintChatPanel();focusChat('search');}
  else navigateChat('messages','search');
  return;
 }
 if(action==='chat-filter'||action==='chat-reset-filter'){
  chatFilters.unread=id==='unread';
  if(action==='chat-reset-filter'){chatFilters.query='';$('#chat-query').value='';}
  for(const button of document.querySelectorAll('[data-action="chat-filter"]'))button.setAttribute('aria-pressed',String((button.dataset.id==='unread')===chatFilters.unread));
  refreshChatChrome();
  if(action==='chat-reset-filter')focusChat('search');
 }
}
document.addEventListener('input',event=>{
 if(event.target.form?.id==='language-editor-form'&&event.target.name==='name')resetLanguageLookup(event.target.form);
 const field=event.target;
 if(field.id==='coordination-select')selectCoordination(field.value);
 if(field.id==='teacher-resume-file'){
  resumeReview=null;
  const form=field.form;
  form.querySelector('[data-resume-review]').hidden=true;
  form.elements['resume-name'].disabled=form.elements['resume-country'].disabled=true;
  form.querySelector('button[type=submit]').textContent='PDF 읽고 비공개 초안 만들기';
 }
 if(field.name!=='pdf'&&field.form?.classList.contains('catalog-book-form'))invalidatePreview(field.form,field.name);
 if(event.target.id==='chat-query'){chatFilters.query=event.target.value;refreshChatChrome();}
 if(event.target.id==='coordination-reply')coordinationDrafts.set(event.target.form.dataset.id,event.target.value);
 if(event.target.id==='message-body')chatDrafts.set(chatDraftKey(chatContext(activeChat())),event.target.value);
});
document.addEventListener('change',event=>{
 const field=event.target;
 if(field.id==='calendar-lesson-type'){void runAction(()=>updateBookingChoice({lesson:field.value,inCalendar:true}));return;}
 if(field.name==='own-profile-photo')void previewOwnPhoto(field).then(()=>refreshBackgroundAvatar(field.form)).catch(error=>toast(error.message));
 if(field.name==='own-photo-remove'){previewPhotoRemoval(field);refreshBackgroundAvatar(field.form);}
 if(field.name==='own-background')void previewOwnBackground(field).catch(error=>toast(error.message));
 if(field.name==='own-background-remove')previewBackgroundRemoval(field);
 if(field.name==='pdf'&&field.form?.classList.contains('catalog-book-form'))void loadBookPdf(field.form).catch(error=>toast(error.message));
});
document.addEventListener('keydown',event=>{
 if(event.target?.dataset?.action==='notice-tab'&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const tabs=['all','lessons','notices'],index=tabs.indexOf(event.target.dataset.id),next=event.key==='Home'?0:event.key==='End'?2:(index+(event.key==='ArrowRight'?1:2))%3;$('#notice-tab-'+tabs[next])?.click();return;}

 if(event.key==='Escape'&&(chatPanel||noticePopup)){event.preventDefault();closeChatPanel(true);}
});
const hoverTrigger=target=>target?.closest?.('[data-hover-popup]');
const overPopup=target=>target?.closest?.('#chat-panel');
const canHover=event=>event.pointerType==='mouse'&&window.matchMedia('(hover: hover) and (pointer: fine)').matches;
document.addEventListener('pointerover',event=>{
 if(!me()||!canHover(event))return;
 if(overPopup(event.target)){clearTimeout(hoverCloseTimer);return;}
 const link=hoverTrigger(event.target),kind=link?.dataset.hoverPopup;
 if(!kind||hoverTrigger(event.relatedTarget)===link)return;
 clearTimeout(hoverCloseTimer);clearTimeout(hoverOpenTimer);
 if(kind==='notifications'&&noticePopup||kind==='messages'&&(chatPanel||activeChat()))return;
 hoverOpenTimer=setTimeout(()=>openPopup(kind,link,{hover:true}),120);
}, {passive:true});
document.addEventListener('pointerout',event=>{
 if(!canHover(event)||(!hoverTrigger(event.target)&&!overPopup(event.target)))return;
 if(hoverTrigger(event.relatedTarget)||overPopup(event.relatedTarget))return;
 clearTimeout(hoverOpenTimer);
 if(!hoverPopup)return;
 clearTimeout(hoverCloseTimer);
 hoverCloseTimer=setTimeout(()=>{
  if(hoverPopup&&!$('#chat-panel')?.contains(document.activeElement))closeChatPanel(false);
 },360);
}, {passive:true});
async function sendChat(form){
 const selection=chatContext(activeChat()),body=form.elements.body.value;
 const submit=form.querySelector('button[type="submit"]');
 submit.disabled=true;submit.textContent='보내는 중';
 const pending=document.createElement('div');pending.className='chat-message mine chat-pending';pending.setAttribute('role','status');pending.innerHTML=`<p>${esc(body)}</p><small>보내는 중…</small>`;
 const log=$('#chat-log');log?.append(pending);if(log)log.scrollTop=log.scrollHeight;
 let result;
 try{result=await S.action('message.send',{id:form.dataset.id,teacher:form.dataset.teacher,body});}
 finally{pending.remove();submit.disabled=false;submit.textContent='보내기';}
 if(result.chat){chatSnapshot={id:result.conversationId,...result.chat};chatSendRevision.set(result.conversationId,(chatSendRevision.get(result.conversationId)||0)+1);const log=$('#chat-log');if(log?.dataset.id===result.conversationId)loadingChatLogs.delete(log);}
 const key=chatDraftKey(selection);
 if(chatDrafts.get(key)===body)chatDrafts.delete(key);
 refreshChatChrome();
 const currentForm=$('#message-form');
 if(form!==currentForm){
  if(currentForm&&key===chatDraftKey(chatContext(activeChat()))&&currentForm.elements.body.value===body)currentForm.elements.body.value='';
  return;
 }
 if(chatPanel){chatPanel={id:result.conversationId};paintChatPanel();focusChat('composer');}
 else if(selection.id===result.conversationId){if(form.elements.body.value===body)form.elements.body.value='';focusChat('composer');await hydrateChat();}
 else navigateChat('messages/'+result.conversationId,'composer');
}

let refreshing=false;
async function refreshLive(){
 const chat=activeChat(),route=location.hash.split('/')[1]||'';
 if(refreshing||busy||document.hidden||!me()||$('#lesson-review-form'))return;
 if(coordinationOpen){refreshing=true;try{await S.reload();if(document.activeElement?.id==='coordination-reply')await hydrateCoordination();else paintCoordinationInbox();refreshChatChrome();}catch{}finally{refreshing=false;}return;}
 const liveRoute=['','my','teacher','admin','notifications','portal','requests','teacher-apply'].includes(route);
 const awaitingCompletion=db().bookings.some(b=>b.user===me().id&&b.status==='confirmed'&&Date.now()>=+S.startsAt(b)+b.duration*60000);
 const protectedEditor=!!$('#teacher-application-form')||route==='admin'&&(adminTab==='content'||adminTab==='settings'&&languageEditorId);
 const editing=document.activeElement?.matches('input,textarea,select');
 const noticesOnly=!chat&&!noticePopup&&(protectedEditor||editing||!liveRoute&&!awaitingCompletion);
 refreshing=true;
 try{
  if(noticesOnly){await S.reloadNotifications();refreshChatChrome();lessonAlerts.sync();return;}
  const before=JSON.stringify(db()),beforeNotices=JSON.stringify(db().notifications);await S.reload();
  if(route==='teacher-apply'&&me()?.role==='teacher'){go('teacher');return;}
  if(noticePopup){refreshChatChrome();if(beforeNotices!==JSON.stringify(db().notifications)&&!$('#chat-panel').contains(document.activeElement))paintChatPanel();}
  else if(activeChat()){refreshChatChrome();await hydrateChat();}
  else if(!chat&&liveRoute&&route===(location.hash.split('/')[1]||'')&&before!==JSON.stringify(db()))render();
  if(route==='requests')await hydrateCoordination();
  if(!document.activeElement?.matches('input,textarea,select'))lessonReviews.prompt();
  lessonAlerts.sync();
 }catch{}finally{refreshing=false;}
}
setInterval(refreshLive,12000);window.addEventListener('focus',refreshLive);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshLive();});
document.addEventListener('error',event=>{if(event.target.matches?.('.language-flag-img'))event.target.hidden=true;},true);

let recommendationReading=false;
async function hydrateChat(before=''){
 if(chatContext(activeChat()).id===recommendationThreadId){if(db().teacherRecommendations&&!db().teacherRecommendations.read&&!recommendationReading){recommendationReading=true;try{await S.action('recommendations.read');refreshChatChrome();}catch(error){toast(error.message);}finally{recommendationReading=false;}}return;}
 const el=$('#chat-log'),cid=el?.dataset.id;if(!cid||loadingChatLogs.has(el))return;
 const loadToken={};loadingChatLogs.set(el,loadToken);const revision=chatSendRevision.get(cid)||0;
 try{
  const snapshot=!before&&chatSnapshot?.id===cid?chatSnapshot:null;
  if(snapshot)chatSnapshot=null;
  const data=snapshot||await S.readChat(cid,before);
  if(el!==$('#chat-log')||revision!==(chatSendRevision.get(cid)||0))return;
  const old=chatState?.id===cid?chatState:null;
  const messages=before?[...data.messages,...(old?.messages||[])]:old?.hasLoadedOlder?[...old.messages.filter(m=>!data.messages.some(n=>n.id===m.id)),...data.messages]:data.messages;
  const hasMore=before||!old?.hasLoadedOlder?data.hasMore:old.hasMore;
  const wasAtEnd=el.scrollHeight-el.scrollTop-el.clientHeight<55,oldHeight=el.scrollHeight,priorTop=el.scrollTop;
  const content=coordination.bubbles(messages,hasMore);
  if(el.innerHTML!==content){el.innerHTML=content;el.scrollTop=before?priorTop+el.scrollHeight-oldHeight:wasAtEnd||!old?el.scrollHeight:priorTop;}
  chatState={id:cid,messages,hasMore,hasLoadedOlder:!!before||!!old?.hasLoadedOlder};
  if(!busy&&!document.hidden&&db().conversations?.find(c=>c.id===cid)?.unread){await S.action('message.seen',{id:cid});refreshChatChrome();}
 }catch(error){if(el===$('#chat-log'))el.textContent=error.message;}
 finally{if(loadingChatLogs.get(el)===loadToken)loadingChatLogs.delete(el);}
}



async function openCoordinationInbox(id='',opener=null){
 if(!me()){go('login');return;}
 closeChatPanel(false);coordinationOpen=true;coordinationSelected=id;coordinationOpener=opener;paintCoordinationInbox();
 try{await S.reload();if(coordinationOpen)paintCoordinationInbox();}catch(error){toast(error.message||'최신 조율 내용을 불러오지 못했어요.');}
}
function closeCoordinationInbox(restore=true){
 const wasOpen=coordinationOpen;coordinationOpen=false;const dialog=$('#coordination-inbox');if(dialog){dialog.close();dialog.remove();}
 if(wasOpen&&restore&&coordinationOpener?.isConnected)coordinationOpener.focus();coordinationOpener=null;
}
function selectCoordination(id){
 if(coordinationOpen){coordinationSelected=id;paintCoordinationInbox();}else go('requests/'+id);
}
function paintCoordinationInbox(){
 if(!coordinationOpen||!me())return;
 $('#coordination-inbox')?.remove();
 const holder=document.createElement('div');holder.innerHTML=coordination.requests(coordinationSelected,{compact:true,draft:coordinationDrafts.get(coordinationSelected)||''});
 const dialog=holder.firstElementChild;document.body.append(dialog);
 const selected=dialog.querySelector('#coord-message-log')?.dataset.id;if(selected)coordinationSelected=selected;
 const reply=dialog.querySelector('#coordination-reply');if(reply)reply.value=coordinationDrafts.get(selected)||'';
 dialog.addEventListener('cancel',event=>{event.preventDefault();closeCoordinationInbox();},{once:true});dialog.showModal();void hydrateCoordination();
}
async function hydrateCoordination(older=false){
 const log=$('#coord-message-log'),id=log?.dataset.id;if(!id||coordinationLoading.has(log))return;
 const cached=coordinationCache.get(id);if(cached)log.innerHTML=coordinationMessagesMarkup(cached,esc);
 coordinationLoading.add(log);
 const scroll=log.closest('.coord-thread-scroll'),oldHeight=scroll?.scrollHeight||0,oldTop=scroll?.scrollTop||0,nearBottom=scroll?scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<80:true;
 try{
  const data=await S.readCoordination(id,older?cached?.messages[0]?.id||'':'');
  if(log!==$('#coord-message-log'))return;
  const old=cached?.messages||[];
  const messages=older?[...data.messages,...old]:cached?.hasLoadedOlder?[...old.filter(m=>!data.messages.some(next=>next.id===m.id)),...data.messages]:data.messages;
  const result={messages,hasMore:older||!cached?.hasLoadedOlder?data.hasMore:cached.hasMore,hasLoadedOlder:older||cached?.hasLoadedOlder};
  coordinationCache.set(id,result);log.innerHTML=coordinationMessagesMarkup(result,esc);
  if(scroll){if(older)scroll.scrollTop=oldTop+scroll.scrollHeight-oldHeight;else if(nearBottom&&messages.length)scroll.scrollTop=scroll.scrollHeight;}
 }catch(error){if(log===$('#coord-message-log'))log.innerHTML='<p class="notice">'+esc(error.message)+'</p>';}
 finally{coordinationLoading.delete(log);}
}

function closeTeacherCalendar(restore=true){teacherCalendarOpen=false;$('#teacher-calendar')?.close();$('#teacher-calendar')?.remove();if(restore)$('[data-action="teacher-calendar-open"]')?.focus();}
function paintTeacherCalendar(){
 if(me()?.role!=='teacher'){closeTeacherCalendar(false);return;}
 let dialog=$('#teacher-calendar'),focused=document.activeElement?.closest?.('#teacher-calendar')?{action:document.activeElement.dataset.action,date:document.activeElement.dataset.date,delta:document.activeElement.dataset.delta}:null;
 if(!dialog){dialog=document.createElement('dialog');dialog.id='teacher-calendar';dialog.className='teacher-calendar';dialog.setAttribute('aria-labelledby','teacher-calendar-title');dialog.addEventListener('cancel',event=>{event.preventDefault();closeTeacherCalendar();});document.body.append(dialog);}
 dialog.innerHTML=teacherCalendarMarkup({month:teacherCalendarMonth,selected:teacherCalendarDate,today:S.localDate(),bookings:db().bookings.filter(b=>b.teacher===me().teacherId),accounts:db().accounts,esc,lessonName:id=>type(id)?.name||'수업',languageName:id=>lang(id)?.name||'',endTime,safeMeetingUrl});
 if(!dialog.open)dialog.showModal();
 if(focused)[...dialog.querySelectorAll('[data-action]')].find(node=>node.dataset.action===focused.action&&node.dataset.date===focused.date&&node.dataset.delta===focused.delta)?.focus({preventScroll:true});
}
function closeTeacherPublication(restore=true){const dialog=$('#teacher-publication-dialog'),id=dialog?.dataset.teacher;dialog?.close();dialog?.remove();if(restore&&id)$(`#admin-teacher-${id} .teacher-publication-button`)?.focus();}
function openTeacherPublication(id){
 const person=teacher(id);if(!person||me()?.role!=='admin')return;
 closeTeacherPublication(false);const dialog=document.createElement('dialog');dialog.id='teacher-publication-dialog';dialog.className='publication-dialog';dialog.dataset.teacher=id;dialog.setAttribute('aria-labelledby','teacher-publication-title');
 dialog.innerHTML=`<div class="publication-heading"><h2 id="teacher-publication-title">강사 프로필 공개</h2><button type="button" class="chat-control" data-action="teacher-publication-close" aria-label="닫기">${icon('close')}</button></div><h3>${teacherOriginFlag(person.country,esc)}<span translate="no">${esc(person.name)}</span></h3><dl><div><dt>출신 국가</dt><dd>${esc(person.country||'미등록')}</dd></div><div><dt>수업 언어</dt><dd>${esc(languageNames(teachingLanguages(person))||'미등록')}</dd></div><div><dt>학습 수준</dt><dd>${esc(person.level.join(' · ')||'미등록')}</dd></div><div><dt>제공 수업</dt><dd>${esc(person.types.map(id=>type(id)?.name).filter(Boolean).join(' · ')||'미등록')}</dd></div></dl><p>저장된 프로필을 학습자에게 공개합니다. 수정한 내용이 있다면 프로필을 먼저 저장해 주세요.</p><label class="check"><input type="checkbox" name="publication-consent"> 공개 내용과 당사자 동의를 확인했습니다.</label><p class="form-error" data-publication-error role="alert"></p><div class="actions"><button type="button" class="btn light" data-action="teacher-publication-close">취소</button><button type="button" class="btn" data-action="teacher-publication-confirm" data-id="${esc(id)}">확인 후 공개하기</button></div>`;
 dialog.addEventListener('cancel',event=>{event.preventDefault();closeTeacherPublication();});document.body.append(dialog);dialog.showModal();localizeUI();
}
function updateBookingChoice({lesson,duration,inCalendar=false}){
 const form=$('#booking-options')||$('#public-booking-options');if(!form)return;
 const tid=form.dataset.teacher,person=teacher(tid),kind=lesson||form.dataset.type;
 if(!person?.types.includes(kind))throw Error('이 선생님이 제공하는 수업을 선택해 주세요.');
 const currentDuration=selectedLessonDuration||Number($('#booking-calendar .calendar-duration [aria-pressed=true]')?.dataset.duration)||db().duration;
 const minutes=duration??currentDuration;if(![25,50].includes(minutes))return;
 const previous=(me()?db().slots:db().publicSlots||[]).find(s=>s.id===form.dataset.slot),topic=$('#booking-topic')?.value,book=$('#booking-book')?.value;
 const replacement=previous&&(me()?db().slots:db().publicSlots||[]).find(s=>s.teacher===tid&&s.date===previous.date&&s.time===previous.time&&s.duration===minutes&&S.slotFree(s));
 selectedLessonType=kind;selectedLessonDuration=minutes;chosenSlot=replacement?.id||'';
 if(inCalendar)chosenWeek=Number($('#booking-calendar')?.dataset.week||0);else chosenWeek=null;
 bookingCalendarOpen=inCalendar;
 if(lesson)globalThis.history?.replaceState(null,'','#/profile/'+encodeURIComponent(tid)+'/'+kind+'/'+encodeURIComponent(form.dataset.language));
 render();
 const topicField=$('#booking-topic');if(topicField&&[...topicField.options].some(option=>option.value===topic))topicField.value=topic;
 const bookField=$('#booking-book');if(bookField&&[...bookField.options].some(option=>option.value===book))bookField.value=book;
 if(inCalendar){if(lesson)$('#calendar-lesson-type')?.focus();else $('#booking-calendar .calendar-duration [aria-pressed=true]')?.focus();}
}

function withdrawnMembership(){return authShell('회원탈퇴가 완료된 계정이에요.','다시 이용하려면 새 회원으로 가입해 주세요. 이전 정보는 복구되지 않습니다.',`<button class="btn full" data-action="account-rejoin">새 회원으로 가입하기</button><button class="btn light full" data-action="logout">다른 계정으로 로그인</button>`);}
