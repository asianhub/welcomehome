import * as S from './store.js';
import {lessonTypes} from './data.js';

const levels={beginner:'입문',basic:'초급',intermediate:'중급',advanced:'고급'};
const matchesLevel=(teacher,prefs)=>teacher.level.includes(levels[prefs.level]);
function matchesGoal(teacher,goal){
 if(goal==='travel')return teacher.types.includes('purpose');
 if(goal==='conversation')return teacher.types.includes('free');
 return /(?:시험|자격증|검정)\s*(?:대비|준비)|TOEIC|TOEFL|IELTS|TOPIK|JLPT|HSK/iu.test([teacher.culture,teacher.intro,teacher.experience,...(teacher.interests||[])].join(' '));
}

// Give a single rating limited influence until more learners have responded.
function reviewScore(review){
 if(!review)return 0;
 const {average,count,recommendations,answered}=review;
 return (average-3)*count/(count+5)+(2*recommendations-answered)/(answered+5);
}

export function rankTeachers(teachers,prefs,reviews={}){
 const score=t=>reviewScore(reviews[t.id]);
 return [...teachers].sort((a,b)=>Number(matchesLevel(b,prefs))-Number(matchesLevel(a,prefs))||
  Number(matchesGoal(b,prefs.goal))-Number(matchesGoal(a,prefs.goal))||score(b)-score(a));
}

export function lessonReviewSummary(review){
 if(!review?.count)return '<p class="small muted">아직 등록된 후기가 없어요.</p>';
 return `<p class="lesson-rating"><span aria-hidden="true">★</span> <strong>${review.average.toFixed(1)}</strong><span class="sr-only"> / 5점</span> · 후기 ${review.count}개${review.answered?` · 추천 ${review.recommendations}/${review.answered}명`:''}</p>`;
}

export function lessonReviewPanel(review,esc){
 return `<section class="panel lesson-review-panel"><h2>수업 후기</h2>${lessonReviewSummary(review)}
 ${review?.comments?.map(({rating,comment})=>`<article><strong>${rating} / 5점</strong><p>${esc(comment)}</p></article>`).join('')||''}</section>`;
}

export function makeLessonReviewUI(esc,runAction,onNoticeRead){
 const opened=new Set();
 const eligible=booking=>booking?.user===S.user()?.id&&booking?.status==='completed'&&!booking.lessonReview;
 const notificationId=booking=>'lesson-review:'+booking.id;
 const pending=()=>S.state().bookings.find(b=>eligible(b)&&!opened.has(notificationId(b))&&
  S.state().notifications.some(n=>n.id===notificationId(b)&&!n.read));
 const show=booking=>{
  if(!eligible(booking)||document.hidden||document.querySelector('dialog[open]'))return;
  const bookingNotice=notificationId(booking);
  opened.add(bookingNotice);
  document.body.insertAdjacentHTML('beforeend',`<dialog class="lesson-review-dialog" aria-labelledby="lesson-review-title">
   <form class="form" id="lesson-review-form" data-id="${esc(booking.id)}">
    <h2 id="lesson-review-title">수업은 어땠나요?</h2>
    <p>${esc(S.teacherInfo(booking.teacher)?.name||'강사')} 선생님 · ${esc(lessonTypes.find(t=>t.id===booking.type)?.name)} · ${esc(S.formatDate(booking.date))}</p>
    <fieldset class="lesson-review-field"><legend>별점</legend><div class="lesson-review-stars">${[1,2,3,4,5].map(n=>`<label><input type="radio" name="rating" value="${n}" required><span>★ ${n}점</span></label>`).join('')}</div></fieldset>
    <label for="lesson-review-comment">수업 후기 (선택)</label><textarea id="lesson-review-comment" name="comment" maxlength="500" rows="3" placeholder="수업에서 좋았던 점이나 아쉬웠던 점을 적어 주세요."></textarea>
    <fieldset class="lesson-review-field"><legend>이 선생님을 다른 학습자에게 추천하시겠어요? (선택)</legend><div class="lesson-review-options"><label class="check"><input type="radio" name="recommended" value="yes"> 네</label><label class="check"><input type="radio" name="recommended" value="no"> 아니요</label><label class="check"><input type="radio" name="recommended" value="" checked> 응답 안 함</label></div></fieldset>
    <p class="small muted">별점과 후기는 이름 없이 공개돼요. 연락처 등 개인정보는 적지 말아 주세요.</p>
    <p class="form-error" role="alert" data-review-error></p>
    <div class="actions"><button type="button" class="btn light" data-action="lesson-review-later">나중에</button><button type="submit" class="btn">후기 등록</button></div>
   </form></dialog>`);
  const dialog=document.querySelector('.lesson-review-dialog');
  dialog.addEventListener('close',()=>{
   dialog.remove();
   if(dialog.returnValue!=='saved'&&S.state().notifications.some(n=>n.id===bookingNotice&&!n.read)){
    void runAction(async()=>{await S.action('notifications.read',{id:bookingNotice});onNoticeRead();});
   }
  },{once:true});
  dialog.showModal();
 };
 return {eligible,show,prompt:()=>show(pending())};
}
