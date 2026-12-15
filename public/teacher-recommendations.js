import {teachingLanguages} from './teacher-languages.js';
export const recommendationThreadId='welcome-recommendations';
const levels={beginner:'입문',basic:'초급',intermediate:'중급',advanced:'고급'};
const interestLabels={daily:'일상',food:'음식',culture:'문화',travel:'여행',books:'동화책',work:'커리어'};
export function recommendationReasons(teacher,prefs){
 const reasons=['선택한 언어','학습 수준 일치'];
 if(prefs.goal==='travel'&&teacher.types?.includes('purpose')||prefs.goal==='conversation'&&teacher.types?.includes('free')||prefs.goal==='exam'&&/시험|자격증|TOEIC|TOEFL|IELTS|TOPIK|JLPT|HSK/i.test([teacher.intro,teacher.experience,teacher.culture,...(teacher.interests||[])].join(' ')))reasons.push('학습 목표와 연결');
 const topics=[teacher.intro,teacher.culture,...(teacher.interests||[])].join(' ');
 if((prefs.interests||[]).some(key=>topics.includes(interestLabels[key]||key)||teacher.interests?.includes(key)))reasons.push('관심 주제와 연결');
 return reasons;
}
export function recommendTeachers(teachers,prefs,enabled){
 if(!prefs||!enabled.includes(prefs.language))return [];
 return teachers.filter(t=>t.published===true&&teachingLanguages(t).includes(prefs.language)&&t.level?.includes(levels[prefs.level])&&t.types?.length).map((teacher,index)=>({teacher,index,score:recommendationReasons(teacher,prefs).slice(2).reduce((n,reason)=>n+(reason==='학습 목표와 연결'?3:1),0)})).sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,3).map(x=>x.teacher);
}
export const preferenceSignature=prefs=>JSON.stringify({language:prefs.language,level:prefs.level,goal:prefs.goal,interests:[...prefs.interests].sort()});
export function recommendationConversation(state){const item=state.profile?.role==='student'&&state.teacherRecommendations;return item?{id:recommendationThreadId,system:true,unread:item.read?0:1,updatedAt:item.createdAt,preview:'학습 설정에 맞는 선생님을 확인해 보세요.'}:null;}
export function recommendationMessage({record,teachers,language,esc}){
 const prefs=record.preferences;
 return `<div class="recommendation-message"><span class="pill">자동 추천 안내</span><h3>학습 설정에 맞는 선생님을 만나보세요.</h3><p>선택한 언어와 수준을 우선 반영하고, 학습 목표와 관심사도 함께 살펴 추천했어요.</p><p class="small muted">${esc(language(prefs.language)?.name||prefs.language)} · ${esc(levels[prefs.level])} · ${esc({travel:'여행',conversation:'대화',exam:'자격증'}[prefs.goal])}</p>${teachers.length?teachers.map(t=>`<article class="recommendation-teacher"><h4 translate="no">${esc(t.name)}</h4><p>${esc(t.country||'')} · ${esc(t.level.join(' · '))}</p><div class="tags">${recommendationReasons(t,prefs).map(reason=>`<span class="pill">${esc(reason)}</span>`).join('')}</div><a class="btn light" href="#/teachers/${esc(t.id)}">프로필·수업 일정</a></article>`).join(''):'<p class="recommendation-empty">현재 언어와 수준에 맞는 공개 강사를 찾지 못했어요. 다른 언어를 둘러보거나 학습 설정을 바꿔 보세요.</p>'}<p class="small muted">강사가 직접 보낸 메시지가 아닌 웰컴홈의 자동 추천입니다. 예약은 프로필에서 직접 선택해 주세요.</p><a class="text-link" href="#/learning/edit">학습 설정 수정</a></div>`;
}
