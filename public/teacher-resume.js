import {openPreviewPdf} from './book-preview.js';
import {mapCountries} from './home-map.js';
import {languages} from './data.js';

const fields={
 name:/(?:^|\s)(?:(?:성\s*명|이\s*름)(?:\s*\/\s*국\s*적)?(?:\s*\(\s*한\s*글\s*\))?|한\s*글\s*(?:성\s*명|이\s*름)?)(?=\s|[:/]|$)[\s:/]*/u,
 country:/(?:^|\s)(?:출\s*신\s*(?:국\s*가|국)?(?:\s*\/\s*국\s*적)?|(?:이\s*름\s*\/\s*)?국\s*적|nationality|country of origin)(?=\s|[:/]|$)[\s:/]*/iu,
};
const following=/(?:\s|^)(?:출\s*신\s*국(?:\s*가)?|국\s*적|영\s*문(?:\s*이\s*름)?|생\s*년\s*월\s*일|생\s*년|주\s*소|거\s*주\s*지|연\s*락\s*처|전\s*화|이\s*메\s*일|성\s*별|직\s*업|학\s*력|자\s*격)(?=\s|[：:/]|$)/u;
const countryNames=[...new Set([...mapCountries.map(c=>c.name),...languages.map(l=>l.country),'대한민국','한국'])].sort((a,b)=>b.length-a.length);
const languageAliases=new Map(languages.map(l=>[l.name,[l.name,l.english]]));
for(const [name,aliases] of [
 ['중국어',['표준중국어','Mandarin']],['미얀마어',['버마어','Myanmar language']],
 ['우즈베크어',['우즈벡어','우즈베키스탄어']],['벵골어',['방글라어','방글라데시어','Bangla']],
 ['필리핀어',['타갈로그어','따갈로그어','Tagalog']],['인도네시아어',['인니어']],
 ['스페인어',['스페인어','스패인어']],['프랑스어',['불어','French']],['독일어',['German']],
 ['말레이어',['Malay']],['포르투갈어',['Portuguese']],['힌디어',['Hindi']],['광둥어',['Cantonese']],
])languageAliases.set(name,[...(languageAliases.get(name)||[name]),...aliases]);
const languageHeading=/어학(?:능력|사항|실력)|(?:구사|사용)(?:가능)?언어|언어(?:능력|사항)|모국어|^외국어(?:명|(?=[:/(]|$))/iu;
const sectionEnd=/^(?:제?\d+[.)·]|[ⅠⅡⅢⅣⅤ]+[.)])?(?:자격(?:증|명|면허|사항)|면허|학력|교육사항|(?:주요)?경력|강의및경력|수료|수상|자기소개|활동(?:내역|경력)|봉사활동|이름|성명|국적|생년월일)/u;

function spokenLanguages(lines){
 const entries=[];
 let remaining=0;
 for(const line of lines){
  const compact=line.replace(/\s/g,'');
  if(/TOPIK\s*I{0,2}\s*[:(]?\s*[1-6]\s*급?\b|한국어능력시험.{0,30}[1-6]\s*급/iu.test(line))entries.push('한국어');
  if(languageHeading.test(compact))remaining=10;
  else if(sectionEnd.test(compact.replace(/^[□■●•-]/u,'')))remaining=0;
  if(remaining>0){
   entries.push(line);
   remaining--;
  }
 }
 const matches=new Set();
 for(const entry of entries){
  const korean=entry.replace(/\s/g,'');
  for(const [name,aliases] of languageAliases){
   if(aliases.some(alias=>/^[a-z ]+$/i.test(alias)?new RegExp(`\\b${alias}\\b`,'i').test(entry):korean.includes(alias)))matches.add(name);
  }
  if(/TOPIK|한국어능력시험/iu.test(korean))matches.add('한국어');
 }
 return [...matches].join(' · ');
}
const activities=[['언어 교육',/언어교육|외국어교육|한국어교원|한국어교육|(?:한국|영|중국|일본|베트남|태국|스페인)어(?:수업|강의|교육|지도)/u],['다문화 교육',/다문화(?:교육|강의|강사|이해|수업)|문화다양성|세계문화/u],['통번역',/통번역|통역|번역/u],['전통놀이',/전통놀이/u],['동화·그림책',/동화구연|그림책|동화책/u],['유아·아동 교육',/(?:유아|아동|어린이)(?:교육|수업|지도)|방과후/u]];

function fieldValues(lines,label){
 const values=[];
 for(const [index,line] of lines.entries()){
  const match=line.match(label);
  if(!match)continue;
  const remainder=line.slice(match.index+match[0].length);
  if(remainder)values.push(remainder);
  else if(lines[index+1])values.push(lines[index+1]);
 }
 return values;
}

function personName(value){
 const name=value.replace(/^한\s*글\s*[:/]?\s*/u,'').split(following)[0].split(/[\d@/|()]/u)[0].replace(/\s+/g,' ').trim();
 return /^[\p{L}\p{M}][\p{L}\p{M} .’'-]{1,39}$/u.test(name)?name:'';
}

const countryAliases=new Map([['viet nam','베트남'],['burma','미얀마'],['taiwanese','대만'],['uzbek','우즈베키스탄'],['filipino','필리핀']]);
for(const c of mapCountries){
 countryAliases.set(c.id,c.name);
 for(const alias of c.aliases||[])countryAliases.set(alias,c.name);
}
function findCountry(value){
 const key=value.split(/(?:\s|^)(?:생\s*년|주\s*소|연\s*락\s*처|전\s*화|이\s*메\s*일)/u)[0].toLowerCase().replace(/\s/g,'');
 return countryNames.find(name=>key.includes(name))||[...countryAliases].find(([alias])=>key.includes(alias.replace(/\s/g,'')))?.[1]||'';
}

function countryInFilename(filename){
 const tokens=filename.normalize('NFKC').replace(/^\[[^\]]+\]\s*/u,'').replace(/(?:\s*\(\d+\))?\.pdf$/iu,'')
  .replace(/(?:강사\s*)?이력서|\b(?:resume|cv)\b/giu,' ').split(/[\s_()[\],–—-]+/u).filter(Boolean);
 const aliases=new Map([...countryNames.map(name=>[name.toLowerCase(),name]),...countryAliases]);
 for(let i=0;i<tokens.length;i++){
  const country=aliases.get(tokens[i].toLowerCase())||aliases.get(tokens.slice(i,i+2).join(' ').toLowerCase());
  if(country)return country;
 }
 return '';
}

export function resumeFields(text,filename=''){
 const lines=text.normalize('NFKC').replace(/[\u0000\u200b\u00ad]/gu,'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 const filenameParts=filename.normalize('NFKC').replace(/(?:\s*\(\d+\))?\.pdf$/iu,'').match(/이력서[_\s-]+([^_]+?)[_\s]+([^_]+)$/u);
 const compact=text.normalize('NFKC').replace(/\s/g,'');
 const fromFile=countryInFilename(filename);
 const country=fieldValues(lines,fields.country).map(findCountry).find(value=>value&&(!fromFile||!['한국','대한민국'].includes(value)))||fromFile||'';
 const bodyName=fieldValues(lines,fields.name).map(personName).find(value=>value&&!/^(?:영문|한글|국적|출신|이름|성명)$/u.test(value));
 const fileName=filenameParts&&countryInFilename(filenameParts[1])?personName(filenameParts[2]):'';
 const name=fileName||bodyName||'';
 const topics=activities.filter(([,pattern])=>pattern.test(compact)).map(([label])=>label);
 return {name,country,spoken:spokenLanguages(lines),culture:topics.join(' · '),experience:topics.length?`이력서에서 확인한 활동 분야: ${topics.join(', ')}`:''};
}

export async function readTeacherResume(file){
 const {pdf,close}=await openPreviewPdf(file);
 try{
  const pages=[];
  for(let number=1;number<=Math.min(pdf.numPages,12);number++){
   const {items}=await (await pdf.getPage(number)).getTextContent();
   pages.push(items.map(item=>'str' in item?item.str+(item.hasEOL?'\n':' '):'').join(''));
  }
  const text=pages.join('\n');
  return resumeFields(text,file.name);
 }finally{await close();}
}
