export const languageGuideFields=[
 ['overview','언어 소개',900],
 ['regions','주요 사용 국가·지역',160],
 ['communities','주요 사용 공동체',180],
 ['speakers','화자 수와 집계 기준',180],
 ['family','어족·가까운 언어',180],
 ['comparison','한국어·영어와 비교',240],
 ['learning','처음 배울 때',300],
];
const automaticValues=new WeakMap();
export function resetLanguageLookup(form){
 const previous=automaticValues.get(form);
 if(previous)for(const [key,value] of Object.entries(previous))if(form.elements.namedItem(key)?.value===value)form.elements.namedItem(key).value='';
 automaticValues.delete(form);delete form.dataset.lookupName;
 form.querySelector('[data-language-lookup]').textContent='';
}
export async function autofillLanguage(form,lookup){
 const name=form.elements.namedItem('name').value.trim(),status=form.querySelector('[data-language-lookup]');
 if(!name){form.elements.namedItem('name').reportValidity();return;}
 status.textContent='공개 자료에서 언어 정보를 찾고 있어요…';
 try{
  const draft=await lookup(name);
  if(!form.isConnected||form.elements.namedItem('name').value.trim()!==name)return;
  const values={english:draft.english,country:draft.country,countryCode:draft.countryCode,hello:draft.hello,...draft.guide,sources:draft.guide?.sources?.join('\n')};
  const assigned={};
  for(const [key,value] of Object.entries(values)){
   const field=form.elements.namedItem(key);
   if(field&&typeof value==='string'&&value&&!field.value.trim()){field.value=value;assigned[key]=value;}
  }
  automaticValues.set(form,{...automaticValues.get(form),...assigned});form.dataset.lookupName=name;
  status.textContent='확인된 정보를 채웠어요. 여러 국가에서 쓰이는 언어는 지구본으로 표시돼요. 찾지 못한 항목은 직접 입력할 수 있어요.';
 }catch(error){
  if(form.isConnected&&form.elements.namedItem('name').value.trim()===name){form.dataset.lookupName=name;status.textContent=error.message+' 이름만으로 등록하려면 언어 등록을 눌러 주세요.';}
 }
}
const localFlags=new Set(["au", "bd", "bo", "cn", "eg", "es", "fr", "gb", "hn", "id", "jp", "kh", "kr", "lk", "ma", "mm", "mn", "np", "pe", "ph", "ru", "th", "tw", "us", "uz", "vn"]);

export function sourceUrl(value){
 try{
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password?url.href:'';
 }catch{return '';}
}

function languageCountryCode(language){
 if(!language)return '';
 return language.countryCode??(/^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(language.flag||'')?Array.from(language.flag,letter=>String.fromCodePoint(letter.codePointAt(0)-0x1F1E6+65)).join(''):'');
}
export function languageFlag(language,esc){
 const code=languageCountryCode(language);
 if(!/^[A-Z]{2}$/.test(code))return '<span class="flag lang-flag" aria-hidden="true">🌐</span>';
 const country=new Intl.DisplayNames(['ko'],{type:'region'}).of(code),key=code.toLowerCase();
 if(!localFlags.has(key)){const flag=Array.from(code,c=>String.fromCodePoint(0x1F1E6+c.charCodeAt(0)-65)).join('');return `<span class="flag lang-flag" role="img" aria-label="${esc(country)}">${flag}</span>`;}
 const image=`/language-flags/${key}.png`;
 return `<span class="flag lang-flag" role="img" aria-label="대표 지역 ${esc(country)}"><span aria-hidden="true">${code}</span><img class="language-flag-img" src="${image}" alt="" width="30" height="20" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>`;
}

export function languageGuide(language,esc){
 const guide=language.guide||{};
 const paragraph=values=>values.filter(Boolean).map(value=>/[.!?。！？]$/u.test(value)?value:value+'.').join(' ');
 const paragraphs=[
  guide.overview,
  paragraph([guide.regions|| (language.country&&`주요 사용 지역은 ${language.country}입니다.`),guide.communities,guide.speakers]),
  paragraph([guide.family,guide.comparison,guide.learning]),
 ].filter(Boolean);
 const sources=(guide.sources||[]).map(sourceUrl).filter(Boolean);
 if(!paragraphs.length&&!sources.length)return '';
 return `<section class="language-guide" aria-label="${esc(language.name)} 알아보기">
  ${paragraphs.map(value=>`<p>${esc(value)}</p>`).join('')}
  ${sources.length?`<div class="language-guide-sources"><span>출처</span>${sources.map(url=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(new URL(url).hostname.replace(/^www\./,''))} ↗</a>`).join('')}</div>`:''}
 </section>`;
}

export function languageEditor(language,esc){
 const guide=language?.guide||{};
 return `<form id="language-editor-form" class="panel form" data-id="${esc(language?.id)}">
  <h3 tabindex="-1">${language?esc(language.name)+' 소개 수정':'새 수업 언어 추가'}</h3>
  ${language?`<input name="name" type="hidden" value="${esc(language.name)}">`:'<label>언어 이름 <input name="name" maxlength="60" required placeholder="예시 · 네팔어"></label><p class="small muted">언어 이름만 입력해도 등록할 수 있어요. 공개 자료에서 소개·대표 국가·국기·인사말을 자동으로 찾아 채워 드려요.</p>'}
  <button type="button" class="btn light" data-action="language-autofill">언어 정보 자동 채우기</button>
  <p class="small muted" data-language-lookup role="status"></p>
  <details class="language-edit-details"><summary>소개 확인·직접 수정 (선택)</summary><div class="form">
  <label>영문 이름 (선택) <input name="english" maxlength="70" value="${esc(language?.english)}"></label>
  <label>대표 국가·지역 (선택) <input name="country" maxlength="80" value="${esc(language?.country)}"></label>
  <label>국기 표시용 국가 코드 (선택) <input name="countryCode" maxlength="2" pattern="[A-Za-z]{2}" value="${esc(languageCountryCode(language))}" placeholder="예시 · LK" autocomplete="off"></label>
  <p class="small muted">여러 지역에서 널리 쓰이는 언어는 국가 코드를 비워 두면 지구본으로 표시돼요.</p>
  <label>인사말 (선택) <input name="hello" maxlength="80" value="${esc(language?.hello)}"></label>
  <fieldset class="language-editor-fields"><legend>학습자에게 보여줄 언어 소개</legend>
   <p class="small muted">확인한 항목만 채워 주세요. 화자 수에는 모어·제2언어 여부와 조사 시점 또는 출처 기준을 적어 주세요.</p>
   ${languageGuideFields.map(([key,label,max])=>`<label>${label} (선택)<textarea name="${key}" maxlength="${max}" rows="2">${esc(guide[key])}</textarea></label>`).join('')}
   <label>출처 링크 (줄마다 HTTPS 주소 1개, 최대 5개)<textarea name="sources" maxlength="2000" rows="3">${esc((guide.sources||[]).join('\n'))}</textarea></label>
  </fieldset>
  </div></details>
  <div class="actions"><button type="button" class="btn light" data-action="language-editor-close">닫기</button><button type="submit" class="btn">${language?'소개 저장':'언어 등록'}</button></div>
 </form>`;
}
