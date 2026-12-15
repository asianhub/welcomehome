import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupLanguage} from '../server/language-lookup.mjs';
import {autofillLanguage,resetLanguageLookup} from '../public/language-catalog.js';
import {lookupLanguageMetadata,regionalDefaults} from '../server/language-metadata.mjs';
test('metadata finds countries and greeting, uses a flag only for a single country, and tolerates unavailable sources',async()=>{
 const claim=value=>({mainsnak:{datavalue:{value}}});
 let multiple=false;
 const fetcher=async url=>({ok:true,json:async()=>url.hostname==='en.wiktionary.org'?{query:{pages:{1:{revisions:[{revid:44,slots:{main:{'*':'====Translations====\n{{trans-top|greeting}}\n* Example: {{tt+|xx|인사말}}\n{{trans-bottom}}\n{{t|xx|잘못된 다른 뜻}}'}}}]}}}}:{entities:url.searchParams.get('ids')==='Q1'?{Q1:{claims:{P218:[claim('xx')],P17:[claim({id:'Q2'}),...(multiple?[claim({id:'Q3'})]:[])]}}}:{Q2:{labels:{ko:{value:'대표 국가'}},claims:{P297:[claim('NP')]}},Q3:{labels:{ko:{value:'다른 국가'}},claims:{P297:[claim('IN')]}}}}});
 const result=await lookupLanguageMetadata('Q1',fetcher);
 assert.equal(result.country,'대표 국가');assert.equal(result.countryCode,'NP');assert.equal(result.hello,'인사말');assert.ok(result.sources.some(source=>source.includes('oldid=44')));
 multiple=true;const global=await lookupLanguageMetadata('Q1',fetcher);assert.equal(global.countryCode,'');assert.match(global.country,/다른 국가/);
 assert.deepEqual(await lookupLanguageMetadata('Q1',async()=>{throw Error('offline');}),{});
 assert.equal(regionalDefaults({flag:'🇱🇰'}).countryCode,'LK');assert.equal(regionalDefaults({flag:'🌐'}).countryCode,'');
});
test('language lookup verifies language articles and attaches revision and attribution',async()=>{
 const lookup=async url=>{assert.equal(url.hostname,'ko.wikipedia.org');return {ok:true,json:async()=>({query:{pages:[{title:'네팔어',extract:'네팔어는 인도아리아어군의 언어이다. 네팔에서 쓰인다. 데바나가리 문자를 사용한다.',lastrevid:123,langlinks:[{title:'Nepali language'}]}]}})};};
 const result=await lookupLanguage('네팔어',[],lookup);
 assert.equal(result.english,'Nepali');assert.match(result.guide.overview,/인도아리아/);assert.match(result.guide.sources[0],/oldid=123/);assert.match(result.guide.sources[1],/licenses/);
 await assert.rejects(lookupLanguage('네팔',[],async()=>({ok:true,json:async()=>({query:{pages:[{title:'네팔',extract:'네팔은 국가이다.'}]}})})),/찾지 못/);
 await assert.rejects(lookupLanguage('알수없는언어',[],async()=>({ok:false})),/이름만/);
});
test('autofill preserves manual edits, clears automatic fields when language changes, and allows lookup failure',async()=>{
 const fields=Object.fromEntries(['name','english','overview','sources','country','countryCode','hello'].map(name=>[name,{value:name==='name'?'네팔어':name==='country'?'직접 입력':''}]));
 const status={textContent:''};const form={isConnected:true,dataset:{},elements:{namedItem:key=>fields[key]},querySelector:()=>status};
 await autofillLanguage(form,async()=>({english:'Nepali',country:'네팔',countryCode:'NP',hello:'नमस्ते',guide:{overview:'언어 소개',sources:['https://example.com/']}}));
 assert.equal(fields.country.value,'직접 입력');assert.equal(fields.countryCode.value,'NP');assert.equal(fields.hello.value,'नमस्ते');assert.equal(fields.overview.value,'언어 소개');
 fields.english.value='직접 수정';resetLanguageLookup(form);
 assert.equal(fields.overview.value,'');assert.equal(fields.sources.value,'');assert.equal(fields.english.value,'직접 수정');
 await autofillLanguage(form,async()=>{throw Error('조회 실패');});assert.match(status.textContent,/이름만으로/);assert.equal(form.dataset.lookupName,'네팔어');
});
