import {uiEnglish} from './ui-english.js';
let language;const originalText=new WeakMap(),originalAttributes=new WeakMap();let observer,scheduled=false,installed=false;
export function getLocale(){if(!language){try{language=localStorage.getItem('welcome-ui-language')==='en'?'en':'ko';}catch{language='ko';}}return language;}
const weekdays={'일':'Sun','월':'Mon','화':'Tue','수':'Wed','목':'Thu','금':'Fri','토':'Sat'};
export function translateUiText(value){
 if(getLocale()!=='en'||typeof value!=='string')return value;
 const key=value.trim().replace(/\s+/g,' '),space=value.match(/^\s*/)[0],tail=value.match(/\s*$/)[0];if(!key)return value;
 let result=uiEnglish[key];
 if(!result){
  const patterns=[
   [/^읽지 않음 (\d+)$/,m=>`Unread ${m[1]}`],
   [/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) · 선생님 확인 후 확정됩니다\.$/,m=>`${m[1]} ${m[2]} · Pending teacher confirmation.`],
   [/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) 취소를 확인했어요\.$/,m=>`${m[1]} ${m[2]} · Cancellation confirmed.`],
   [/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) 취소가 접수됐어요\.$/,m=>`${m[1]} ${m[2]} · Cancellation received.`],
   [/^(0[1-4]) (언어|선생님|수업·일정|신청 확인)$/,m=>`${m[1]} ${uiEnglish[m[2]]}`],[/^(.+) 수업 안내$/,m=>`${m[1]} lesson guide`],[/^(.+) 수업$/,m=>`${uiEnglish[m[1]]||m[1]} lessons`],[/^(베트남어|중국어|영어|한국어|태국어) (Free Talk|Purpose Course|Book Talk)$/,m=>`${uiEnglish[m[1]]} ${m[2]}`],
   [/^(\d+)명의 선생님$/,m=>`${m[1]} teacher${m[1]==='1'?'':'s'}`],[/^(\d+)권의 이야기$/,m=>`${m[1]} book${m[1]==='1'?'':'s'}`],
   [/^(\d+)분$/,m=>`${m[1]} min`],[/^(\d+)회$/,m=>`${m[1]} lessons`],[/^(\d+)개 선택$/,m=>`${m[1]} selected`],
   [/^(\d{4})년 (\d+)월$/,m=>new Intl.DateTimeFormat('en',{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(+m[1],+m[2]-1,1)))],
   [/^(\d+)월$/,m=>new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,+m[1]-1,1)))],
   [/^(\d+)월 (\d+)일\s*\(([일월화수목금토])\)$/,m=>`${new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,+m[1]-1,1)))} ${m[2]} (${weekdays[m[3]]})`],
   [/^(.+)님의 배움$/,m=>`${m[1]}'s learning journey`],[/^(.+), 안녕하세요\.$/,m=>`Welcome, ${m[1]}.`],
   [/^(.+), 함께 이야기할 선생님$/,m=>`${uiEnglish[m[1]]||m[1]} teachers to talk with`],[/^(.+) 출신 선생님$/,m=>`Teachers from ${uiEnglish[m[1]]||m[1]}`],
   [/^(.+) 선생님의 일정$/,m=>`${m[1]}'s availability`],[/^([^·]+) 선생님$/,m=>`Teacher ${m[1]}`],
   [/^(.+) 기준으로 골라 주세요\.$/,m=>`Choose your level in ${uiEnglish[m[1]]||m[1]}.`],
   [/^연락 이메일과 전화번호는 본인과 운영자만 볼 수 있어요\. 로그인 계정의 이메일은 (.+)입니다\.$/,m=>`Only you and administrators can view your contact details. Your login email is ${m[1]}.`],
   [/^신청자:\s*(.+)$/,m=>`Learner: ${m[1]}`],[/^신청 번호 (.+)$/,m=>`Booking reference ${m[1]}`],
   [/^(\d{4}-\d{2}-\d{2}) 수업$/,m=>`Lessons on ${m[1]}`],
   [/^(.+)님이 보낸 일정 문의$/,m=>`Time request from ${m[1]}`],[/^(.+)님의 문의$/,m=>`Request from ${m[1]}`],
   [/^(.+) 선생님과 만나는 아시안허브의 언어와 문화\.$/,m=>`Explore AsianHub's languages and cultures with ${m[1]}.`],
   [/^알림 · 읽지 않은 소식 (\d+)개$/,m=>`Notifications · ${m[1]} unread`],[/^메시지함 · 읽지 않은 메시지 (\d+)개$/,m=>`Messages · ${m[1]} unread`],
   [/^(.+)\s*·\s*수업 일정을 확인해 주세요\.$/,m=>`${m[1]} · Please check your lesson.`],
   [/^([일월화수목금토])요일$/,m=>weekdays[m[1]]],
  ];
  for(const [pattern,format] of patterns){const match=key.match(pattern);if(match){result=format(match);break;}}
 }
 if(!result&&/[.!?]\s/.test(key)){const parts=key.split(/(?<=[.!?])\s+/);if(parts.length>1&&parts.some(x=>uiEnglish[x]))result=parts.map(x=>uiEnglish[x]||x).join(' ');}
 if(!result&&key.startsWith('· ')&&uiEnglish[key.slice(2)])result='· '+uiEnglish[key.slice(2)];
 if(!result&&key.includes(' · ')){const parts=key.split(' · ');const translated=parts.map(x=>translateUiText(x));if(translated.some((x,i)=>x!==parts[i]))result=translated.join(' · ');}
 if(!result&&/^[\d\s:.,()\-–]+분/.test(key))result=key.replace(/(\d+)분/g,'$1 min');
 if(!result&&/^[←↗→]\s*/.test(key)){const plain=key.replace(/^[←↗→]\s*/, '');if(uiEnglish[plain])result=uiEnglish[plain];}
 if(!result&&key.endsWith(' (선택)')&&uiEnglish[key.slice(0,-5)])result=uiEnglish[key.slice(0,-5)]+' (optional)';
 if(!result&&/\d+분/.test(key))result=key.replace(/(\d+)분/g,'$1 min');
 const formatted=(result||key).replace(/(\d+)월\s*(\d+)일\s*\(([일월화수목금토])\)/g,(_,m,d,w)=>new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,+m-1,1)))+' '+d+' ('+weekdays[w]+')').replace(/\(([일월화수목금토])\)/g,(_,w)=>'('+weekdays[w]+')').replace(/(\d+)분/g,'$1 min');if(formatted!==(result||key))result=formatted;
 return result?space+result+tail:value;
}
const protectedSelector='[translate="no"],[data-user-content],script,style,textarea,input,pre,code,.chat-message p,.coord-message p,.coord-list-item p,.lesson-review-panel article p,.catalog-book-detail .prose,.language-guide [data-original-notes]';
function textNode(node){if(!node.parentElement||node.parentElement.closest(protectedSelector))return;const previous=originalText.get(node),source=previous&&node.nodeValue===previous.output?previous.source:node.nodeValue,output=translateUiText(source);originalText.set(node,{source,output});if(node.nodeValue!==output)node.nodeValue=output;}
export function localizeUI(root=globalThis.document?.body){
 if(!root?.querySelectorAll||!globalThis.document?.createTreeWalker)return;
 observer?.disconnect();
 try{
  if(document.documentElement)document.documentElement.lang=getLocale();
  if(root===document.body){const main=document.querySelector('#main'),route=globalThis.location?.hash?.split('/')[1];if(main&&['books','profile','teachers'].includes(route)){let note=main.querySelector('.ui-original-note');if(!note){note=document.createElement('p');note.className='ui-original-note';note.textContent='이름과 메시지, 책 내용 및 번역이 없는 소개는 원문으로 표시됩니다.';main.prepend(note);}note.hidden=getLocale()!=='en';}}
  const walker=document.createTreeWalker(root,4);let node;while((node=walker.nextNode()))textNode(node);
  for(const el of root.querySelectorAll('[placeholder],[aria-label],[title],option')){
   if(el.closest('[translate="no"],[data-user-content]'))continue;
   if(el.tagName==='OPTION'&&!el.hasAttribute('value'))el.setAttribute('value',originalText.get(el.firstChild)?.source||el.textContent);
   const memory=originalAttributes.get(el)||{};
   for(const attr of ['placeholder','aria-label','title']){if(!el.hasAttribute(attr))continue;const old=memory[attr],value=el.getAttribute(attr),source=old&&value===old.output?old.source:value,output=translateUiText(source);memory[attr]={source,output};if(value!==output)el.setAttribute(attr,output);}originalAttributes.set(el,memory);
  }
  for(const select of root.querySelectorAll('[data-ui-language]'))select.value=getLocale();
 }finally{if(observer&&document.body)observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','aria-label','title']});}
}
export function setLocale(value){language=value==='en'?'en':'ko';try{localStorage.setItem('welcome-ui-language',language);}catch{}localizeUI();if(globalThis.document?.dispatchEvent&&typeof CustomEvent==='function')document.dispatchEvent(new CustomEvent('welcome-language-change',{detail:language}));}
export function languageControl(){return `<label class="ui-language-control"><span class="sr-only">한국어 · English</span><select data-ui-language aria-label="한국어 · English"><option value="ko" ${getLocale()==='ko'?'selected':''}>한국어</option><option value="en" ${getLocale()==='en'?'selected':''}>English</option></select></label>`;}
export function installLocalization(){
 if(installed||!globalThis.document?.body?.querySelectorAll)return;installed=true;
 document.addEventListener('change',event=>{if(event.target.matches?.('[data-ui-language]'))setLocale(event.target.value);});
 if(typeof MutationObserver==='function')observer=new MutationObserver(()=>{if(!scheduled){scheduled=true;queueMicrotask(()=>{scheduled=false;localizeUI();});}});
 localizeUI();
}
