const agent='WelcomeHome/1.0 (https://asianhub-language-culture.sjhwisdom11208.chatgpt.site)';
const claims=(entity,key)=>(entity?.claims?.[key]||[]).filter(item=>item.rank!=='deprecated'&&!item.qualifiers?.P582).map(item=>item.mainsnak?.datavalue?.value).filter(Boolean);
export function regionalDefaults(language){
 const flag=language?.flag||'';
 const countryCode=language?.countryCode??(/^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(flag)?Array.from(flag,letter=>String.fromCodePoint(letter.codePointAt(0)-0x1F1E6+65)).join(''):'');
 return {...language,countryCode};
}
export async function lookupLanguageMetadata(entityId,fetcher=fetch){
 if(!/^Q\d+$/.test(entityId||''))return {};
 const signal=AbortSignal.timeout(10000);
 const request=async(url)=>{
  const response=await fetcher(url,{headers:{'User-Agent':agent},signal,cf:{cacheTtl:86400,cacheEverything:true}});
  if(!response.ok)throw Error('언어 부가 정보를 불러오지 못했어요.');
  return response.json();
 };
 const entities=async ids=>{
  const url=new URL('https://www.wikidata.org/w/api.php');
  url.search=new URLSearchParams({action:'wbgetentities',format:'json',ids:ids.join('|'),props:'claims|labels',languages:'ko|en'});
  return (await request(url)).entities||{};
 };
 try{
  const entity=(await entities([entityId]))[entityId];
  const code=claims(entity,'P218')[0]||claims(entity,'P220')[0];
  const countryIds=[...new Set(claims(entity,'P17').map(value=>value.id).filter(value=>/^Q\d+$/.test(value||'')))];
  const result={sources:[]};
  const tasks=[];
  if(countryIds.length)tasks.push((async()=>{
   const records=await entities(countryIds.slice(0,20));
   const countries=countryIds.map(id=>records[id]).filter(Boolean);
   const labels=countries.map(country=>country.labels?.ko?.value||country.labels?.en?.value).filter(Boolean);
   if(labels.length){result.country=labels.slice(0,5).join(' · ')+(countryIds.length>5?' 등':'');result.sources.push('https://www.wikidata.org/wiki/'+entityId);}
   const flag=countryIds.length===1?claims(countries[0],'P297')[0]:'';
   result.countryCode=/^[A-Z]{2}$/.test(flag||'')?flag:'';
  })());
  if(/^[a-z]{2,3}$/.test(code||''))tasks.push((async()=>{
   const url=new URL('https://en.wiktionary.org/w/api.php');
   url.search=new URLSearchParams({action:'query',format:'json',prop:'revisions',rvprop:'content|ids',rvslots:'main',titles:'hello'});
   const page=Object.values((await request(url)).query?.pages||{})[0];
   const revision=page?.revisions?.[0],text=revision?.slots?.main?.['*']||'';
   const section=text.split('====Translations====')[1]?.split('{{trans-bottom}}')[0]||'';
   const match=section.match(new RegExp('\\{\\{t(?:t)?\\+?\\|'+code+'\\|([^|{}\\n]+)'));
   const greeting=match?.[1]?.replace(/\[\[([^|\]]*\|)?([^\]]+)\]\]/g,'$2').trim();
   if(greeting&&greeting.length<=80&&!/[<>{}\[\]]/.test(greeting)){
    result.hello=greeting;
    result.sources.push('https://en.wiktionary.org/w/index.php?title=hello'+(Number.isSafeInteger(revision.revid)?'&oldid='+revision.revid:''));
   }
  })());
  await Promise.allSettled(tasks);
  return result;
 }catch{return {};}
}
