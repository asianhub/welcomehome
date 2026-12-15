import {preferenceSteps} from './learning-preferences.js';

export function bookingLearnerInfo(learner,{esc,language}){
 if(!learner)return '';
 const preferences=learner.preferences;
 const label=(key,value)=>preferenceSteps.find(step=>step.key===key)?.options.find(([id])=>id===value)?.[1]||value||'미설정';
 const goal=preferences?label('goal',preferences.goal):'학습 설정 미등록';
 const fields=preferences?[
  ['관심 언어',language(preferences.language)?.name||preferences.language],
  ['현재 수준',label('level',preferences.level)],
  ['학습 목표',goal],
  ['관심사',preferences.interests.map(value=>label('interests',value)).join(' · ')||'미설정'],
 ]:[];
 return `<details class="booking-learner-info"><summary>학습자 정보</summary><div class="booking-learner-content">${preferences?`<dl>${fields.map(([key,value])=>`<div><dt>${key}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`:'<p>아직 학습 설정을 등록하지 않았어요.</p>'}</div></details>`;
}
