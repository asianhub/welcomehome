import {lookupLanguageMetadata,regionalDefaults} from './language-metadata.mjs';
export async function lookupLanguage(name,catalog,fetcher=fetch){
 const normalize=value=>value.normalize('NFKC').replace(/\s+/gu,'').toLowerCase();
 const known=catalog.find(language=>normalize(language.name)===normalize(name)||language.english&&normalize(language.english)===normalize(name));
 if(known?.guide&&known.country&&known.hello)return regionalDefaults(known);
 const query=new URL('https://ko.wikipedia.org/w/api.php');
 query.search=new URLSearchParams({action:'query',format:'json',formatversion:'2',redirects:'1',prop:'extracts|pageprops|info|langlinks',exintro:'1',explaintext:'1',exchars:'700',inprop:'url',lllang:'en',lllimit:'1',titles:name});
 const response=await fetcher(query,{headers:{'User-Agent':'WelcomeHome/1.0 (https://asianhub-language-culture.sjhwisdom11208.chatgpt.site)'},signal:AbortSignal.timeout(6000)});
 if(!response.ok)throw Error('공개 자료를 불러오지 못했어요. 이름만으로도 등록할 수 있어요.');
 const page=(await response.json()).query?.pages?.[0];
 const extract=String(page?.extract||'').replace(/\s+/gu,' ').trim();
 if(!page||page.missing||page.pageprops?.disambiguation!==undefined||!/(?:어|언어|수화)(?:\s*\([^)]*\))?$/u.test(page.title)||
  !/언어|어족|어파|어군|공용어/u.test(extract.slice(0,250))||/프로그래밍|마크업 언어|컴퓨터 언어/u.test(extract.slice(0,250))){
  throw Error('해당 언어의 소개를 찾지 못했어요. 정확한 이름으로 다시 찾거나 이름만으로 등록해 주세요.');
 }
 const sentences=extract.match(/.*?[.!?。](?:\s|$)/gu)||[extract];
 const overview=sentences.slice(0,3).join(' ').replace(/\s+/gu,' ').trim().slice(0,700);
 const canonical=catalog.find(language=>normalize(language.name)===normalize(page.title));
 if(canonical?.guide&&canonical.country&&canonical.hello)return regionalDefaults(canonical);
 const source=new URL('https://ko.wikipedia.org/wiki/'+encodeURIComponent(page.title));
 if(Number.isSafeInteger(page.lastrevid))source.searchParams.set('oldid',page.lastrevid);
 const metadata=await lookupLanguageMetadata(page.pageprops?.wikibase_item,fetcher);
 const existing=canonical||known;
 const guide={overview,...existing?.guide};
 guide.sources=[...new Set([...(guide.sources||[]),source.href,...(metadata.sources||[]),'https://creativecommons.org/licenses/by-sa/4.0/'])].slice(0,5);
 return regionalDefaults({name:page.title,english:page.langlinks?.[0]?.title?.replace(/ language$/iu,'')||existing?.english||'',country:existing?.country||metadata.country||'',countryCode:existing?.countryCode||metadata.countryCode,flag:existing?.flag,hello:existing?.hello||metadata.hello||'',guide});
}
