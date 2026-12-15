import test from 'node:test';import assert from 'node:assert/strict';import {recommendTeachers,recommendationConversation,recommendationMessage} from '../public/teacher-recommendations.js';
const prefs={language:'vi',level:'beginner',goal:'travel',interests:['culture']},make=(id,extra={})=>({id,name:id,published:true,lang:'vi',level:['입문'],types:['free'],country:'베트남',...extra});
test('recommendations strictly match language and level and prioritize goals and interests',()=>{
 const list=[make('plain'),make('goal',{types:['purpose']}),make('both',{types:['purpose'],culture:'문화'}),make('hidden',{published:false}),make('wrong-language',{lang:'zh'}),make('wrong-level',{level:['고급']}),make('fourth')];
 assert.deepEqual(recommendTeachers(list,prefs,['vi']).map(t=>t.id),['both','goal','plain']);assert.deepEqual(recommendTeachers(list,prefs,[]),[]);
 assert.equal(recommendationConversation({profile:{role:'teacher'},teacherRecommendations:{}}),null);
 const html=recommendationMessage({record:{preferences:prefs},teachers:[make('<script>')],language:()=>({name:'Vietnamese'}),esc:v=>String(v||'').replaceAll('<','&lt;')});assert.ok(html.includes('자동 추천 안내'));assert.ok(html.includes('프로필·수업 일정'));assert.ok(!html.includes('<script>'));
});
