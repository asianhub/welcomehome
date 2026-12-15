import {languages} from './data.js';

export const preferenceSteps=[
 {key:'language',title:'어떤 언어를 배우고 싶나요?',options:languages.map(({id,name})=>[id,name])},
 {key:'level',title:'지금 어느 정도 할 수 있나요?',options:[['beginner','처음 시작해요'],['basic','기본 표현을 알아요'],['intermediate','일상 대화가 가능해요'],['advanced','다양한 주제로 대화해요']]},
 {key:'interests',title:'어떤 이야기에 관심 있나요?',hint:'관심 있는 주제를 여러 개 고를 수 있어요.',options:[['daily','일상'],['food','음식'],['culture','문화'],['travel','여행'],['books','동화책'],['work','일과 커리어']]},
 {key:'goal',title:'이 언어를 배우는 목표는 무엇인가요?',options:[['travel','여행'],['conversation','대화'],['exam','자격증']]},
];

export function validPreferences(value,catalog=languages){
 return preferenceSteps.every(({key,options})=>{
  if(key==='language')return catalog.some(language=>language.id===value.language);
  const allowed=id=>options.some(([choice])=>choice===id);
  if(key!=='interests')return allowed(value[key]);
  const picks=value[key];
  return Array.isArray(picks)&&picks.length<=options.length&&new Set(picks).size===picks.length&&picks.every(allowed);
 });
}
