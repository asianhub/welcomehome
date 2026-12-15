import {encodeJpegCanvas} from './teacher-photo.js';

export const maxPreviewPages=10;
export const maxPreviewImage=320000;
const bytesPerMB=1024*1024;
const maxPdfMB=200;
const maxPdfBytes=maxPdfMB*bytesPerMB;
const choosePdf='동화책 PDF를 선택하면 아래에서 표지 쪽과 미리보기 범위를 설정할 수 있어요.';
const draftByForm=new WeakMap();
const loadingByForm=new WeakMap();
const suggestedTitleByForm=new WeakMap();
const renderedByPdf=new WeakMap();
const readerImages=new WeakMap();

const cleanTitle=value=>value.normalize('NFKC').replace(/[\u0000\u200B\u00AD]/gu,'').replace(/\s+/gu,' ').trim();
const titleKey=value=>value.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const usableTitle=value=>/\p{L}/u.test(value)&&value.length<=100&&
 !/^(?:(?:[a-z]{2,4}|\d{1,2})[-_ ]*)?(?:표지|동화책|그림책|본문|미리보기|cover|preview|document|scan|untitled)(?:\s*\d+)?$/iu.test(value);

export function suggestBookTitle(items,filename){
 const fileTitle=cleanTitle(filename.replace(/\.pdf$/iu,'').replace(/[\u0000]/gu,'').replace(/\s*\(\d+\)$/u,'')
  .replace(/^\[\s*아시안허브\s*\]\s*/u,'').replace(/[_]+/gu,' ')
  .replace(/\s*[- ]\s*(?:최종본?|인쇄용|배포용|미리보기|표지|final|preview)$/iu,''));
 const fallback=usableTitle(fileTitle)?fileTitle:'';
 const lines=[];
 let line;
 for(const item of items){
  if(typeof item.str!=='string')continue;
  const [,shear,,vertical,x=0,y=0]=item.transform||[];
  const size=Math.abs(item.height)||Math.hypot(shear||0,vertical||0)||1;
  if(!line||Math.abs(line.y-y)>Math.max(size,line.size)*.35){
   line={text:'',size,y,right:x};
   lines.push(line);
  }
  if(line.text&&x-line.right>size*.2&&!/\s$/u.test(line.text)&&!/^\s/u.test(item.str))line.text+=' ';
  line.text+=item.str;
  line.right=x+(item.width||0);
  line.size=Math.max(line.size,size);
  if(item.hasEOL)line=null;
 }
 const candidates=lines.map(({text,size,y})=>({text:cleanTitle(text),size,y}))
  .filter(({text})=>usableTitle(text)&&!/^(?:©|copyright|isbn|https?:|아시안허브(?:\s|$)|asian\s*hub\b|(?:글|그림|번역|지은이|옮긴이|펴낸곳|출판사|저자)\s*[:：·|]|(?:written|illustrated|translated)\s+by\b)/iu.test(text));
 const key=titleKey(fallback);
 const confirmed=candidates.find(({text})=>{
  const cover=titleKey(text);
  return cover.length>=2&&key===cover;
 });
 if(confirmed)return confirmed.text;
 const largest=candidates.reduce((max,{size})=>Math.max(max,size),0);
 const headline=candidates.filter(({size})=>size>=largest*.86);
 if(headline.length===1&&(!fallback||largest>=12))return headline[0].text;
 if(headline.length>1&&headline.length<=3&&headline.every(({y},i)=>i===0||headline[i-1].y-y>0&&headline[i-1].y-y<=largest*1.8)){
  const joined=headline.map(({text})=>text).join(' ');
  if(usableTitle(joined))return joined;
 }
 return fallback;
}

export async function openPreviewPdf(file){
 if(!file?.name.toLowerCase().endsWith('.pdf'))throw Error('확장자가 .pdf인 동화책 파일을 선택해 주세요.');
 if(!file.size)throw Error('내용이 없는 PDF예요. 원본 파일을 다시 확인해 주세요.');
 if(file.size>maxPdfBytes)throw Error(`선택한 PDF는 ${Math.ceil(file.size/bytesPerMB)}MB예요. ${maxPdfMB}MB 이하로 줄인 뒤 다시 선택해 주세요.`);
 const assets=new URL('./pdfjs/',document.baseURI);
 const pdfjs=await import(new URL('pdf.min.mjs',assets).href);
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',assets).href;
 const task=pdfjs.getDocument({
  data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,stopAtErrors:true,maxImageSize:25000000,
  cMapUrl:new URL('cmaps/',assets).href,standardFontDataUrl:new URL('standard_fonts/',assets).href,
  wasmUrl:new URL('wasm/',assets).href,iccUrl:new URL('iccs/',assets).href,
 });
 try{return {pdf:await task.promise,close:()=>task.destroy()};}
 catch(error){await task.destroy();throw Error(error.name==='PasswordException'?'암호가 없는 PDF를 올려 주세요.':'PDF를 열지 못했어요. 파일을 확인해 주세요.');}
}

async function renderPage(pdf,number,maxSide,maxLength){
 let cache=renderedByPdf.get(pdf);
 if(!cache){cache=new Map();renderedByPdf.set(pdf,cache);}
 const key=`${number}:${maxSide}`;
 if(cache.has(key))return cache.get(key);
 const pending=drawPage(pdf,number,maxSide,maxLength);
 cache.set(key,pending);
 try{
  const image=await pending;
  while(cache.size>maxPreviewPages+2)cache.delete(cache.keys().next().value);
  return image;
 }catch(error){cache.delete(key);throw error;}
}

async function drawPage(pdf,number,maxSide,maxLength){
 const page=await pdf.getPage(number);
 const size=page.getViewport({scale:1});
 const viewport=page.getViewport({scale:maxSide/Math.max(size.width,size.height)});
 const canvas=document.createElement('canvas');
 canvas.width=Math.ceil(viewport.width);
 canvas.height=Math.ceil(viewport.height);
 try{
  await page.render({canvas,viewport,background:'#fff'}).promise;
  return encodeJpegCanvas(canvas,maxLength);
 }finally{canvas.width=canvas.height=0;page.cleanup();}
}

export async function prepareBookPreview(pdf,{start,end,coverPage},onProgress=()=>{}){
 if(![start,end].every(Number.isInteger)||start<1||end<start||end>pdf.numPages||end-start+1>maxPreviewPages)throw Error(`PDF ${pdf.numPages}쪽 중 최대 ${maxPreviewPages}쪽의 연속 범위를 선택해 주세요.`);
 if(coverPage!==null&&(!Number.isInteger(coverPage)||coverPage<1||coverPage>pdf.numPages))throw Error('PDF 안에서 앞표지로 사용할 쪽 번호를 확인해 주세요.');
 const pages=[];
 const total=end-start+1;
 for(let number=start;number<=end;number+=2){
  const numbers=[number,...(number<end?[number+1]:[])];
  const batch=await Promise.allSettled(numbers.map(page=>renderPage(pdf,page,1400,maxPreviewImage)));
  const failed=batch.find(result=>result.status==='rejected');
  if(failed)throw failed.reason;
  pages.push(...batch.map(result=>result.value));
  onProgress(pages.length,total);
 }
 const coverUpload=coverPage===null?undefined:await renderPage(pdf,coverPage,600,90000);
 return {start,pages,coverUpload};
}

export function bookPdfInput(key){
 return `<label for="catalog-pdf-${key}">동화책 PDF</label><input id="catalog-pdf-${key}" name="pdf" type="file" accept="application/pdf,.pdf" aria-describedby="catalog-pdf-status-${key}">
 <p id="catalog-pdf-status-${key}" class="small muted" data-pdf-status role="status">PDF 한 번으로 제목과 첫 장 표지를 준비할 수 있어요. 최대 ${maxPdfMB}MB.</p>
 <button type="button" class="btn light" data-action="book-pdf-open" hidden>PDF 다시 열기</button>`;
}

export function previewFields(book){
 const preview=book?.preview;
 return `<fieldset class="catalog-preview-fields" data-pdf-range disabled><legend>표지와 미리보기 공개 범위</legend>
  ${preview?`<p class="small muted">저장된 미리보기 · PDF ${preview.start}~${preview.start+preview.count-1}쪽</p>`:''}
  <p class="small muted">공개한 페이지 이미지와 표지만 서버에 저장돼요. 미리보기는 연속 최대 ${maxPreviewPages}쪽입니다.</p>
  <p class="small muted" data-pdf-count>${choosePdf}</p><div class="catalog-preview-range">
   <label>PDF에서 표지로 쓸 쪽<input name="preview-cover" type="number" min="1" step="1" value="1"></label>
   <label>시작 쪽<input name="preview-start" type="number" min="1" step="1" value="1"></label>
   <label>마지막 쪽<input name="preview-end" type="number" min="1" step="1" value="5"></label>
  </div>${book?'<p class="small muted">기존 표지를 유지하려면 표지 쪽을 비워 주세요.</p>':''}
  <button type="button" class="btn light" data-action="book-pdf-review">공개 범위 확인하기</button>
  <p class="small muted" data-pdf-progress role="status" hidden></p>
  <div data-pdf-review hidden><h4>공개할 표지와 페이지</h4><div class="catalog-preview-thumbs" data-pdf-thumbs></div><label class="check"><input name="preview-approved" type="checkbox"> 위에 표시된 표지와 미리보기 페이지의 웹 공개 승인을 확인했습니다.</label><button type="submit" class="btn" name="publish-preview">${book?.published?'표지와 미리보기 함께 저장':'표지와 미리보기 비공개 저장'}</button></div>
 </fieldset>`;
}

export function invalidatePreview(form,name){
 const draft=draftByForm.get(form);
 if(!draft||!['pdf','preview-start','preview-end','preview-cover'].includes(name))return;
 if(name==='pdf'){
  draftByForm.delete(form);
  void draft.close().catch(()=>{});
  form.querySelector('[data-pdf-range]').disabled=true;
 }
 draft.review=null;
 form.querySelector('[data-pdf-review]').hidden=true;
 form.querySelector('[data-pdf-thumbs]').replaceChildren();
 form.elements['preview-approved'].checked=false;
}

export async function loadBookPdf(form){
 invalidatePreview(form,'pdf');
 const file=form.elements.pdf.files[0],status=form.querySelector('[data-pdf-status]');
 const retry=form.querySelector('[data-action="book-pdf-open"]'),title=form.elements.title;
 const range=form.querySelector('[data-pdf-range]'),count=form.querySelector('[data-pdf-count]');
 const previousSuggestion=suggestedTitleByForm.get(form);
 if(previousSuggestion&&title.value===previousSuggestion)title.value='';
 suggestedTitleByForm.delete(form);
 const ticket={};
 loadingByForm.set(form,ticket);
 const current=()=>form.isConnected&&loadingByForm.get(form)===ticket&&form.elements.pdf.files[0]===file;
 retry.hidden=true;
 range.disabled=true;
 count.textContent=choosePdf;
 if(!file){status.textContent=`동화책 PDF를 선택해 주세요. 최대 ${maxPdfMB}MB.`;return;}
 status.textContent='PDF에서 책 제목과 페이지 정보를 읽고 있어요.';
 count.textContent='PDF의 전체 쪽 수를 확인하고 있어요.';
 let draft;
 try{draft=await openPreviewPdf(file);}
 catch(error){
  if(current()){
   status.textContent=error.message;
   count.textContent='PDF를 열면 표지 쪽과 미리보기 범위를 설정할 수 있어요.';
   retry.hidden=!file.size||file.size>maxPdfBytes||!file.name.toLowerCase().endsWith('.pdf');
  }
  return;
 }
 if(!current()){await draft.close();return;}
 draftByForm.set(form,draft);
 count.textContent=`전체 ${draft.pdf.numPages}쪽 · PDF 파일에 표시되는 순서로 선택해 주세요.`;
 for(const name of ['preview-start','preview-end','preview-cover'])form.elements[name].max=draft.pdf.numPages;
 form.elements['preview-start'].value=1;
 form.elements['preview-end'].value=Math.min(5,draft.pdf.numPages);
 form.elements['preview-cover'].value=1;
 range.disabled=false;
 status.textContent='PDF를 열었어요. 표지 쪽과 미리보기 범위를 설정할 수 있어요.';
 if(title.value.trim())return;
 let items=[];
 try{items=(await (await draft.pdf.getPage(1)).getTextContent()).items;}
 catch{/* The file name is also usable for image-only or unreadable covers. */}
 if(!current()||draftByForm.get(form)!==draft||title.value.trim())return;
 const suggestion=suggestBookTitle(items,file.name);
 if(suggestion){
  title.value=suggestion;
  suggestedTitleByForm.set(form,suggestion);
  status.textContent='책 제목을 채웠어요. 제목과 공개할 페이지를 확인해 주세요.';
 }else status.textContent='PDF를 열었어요. 책 제목을 직접 입력해 주세요.';
}

export async function withBookFeedback(button,label,task){
 const original=button?.textContent,disabled=button?.disabled,form=button?.form;
 if(button){button.disabled=true;button.textContent=label;}
 form?.setAttribute('aria-busy','true');
 try{
  await new Promise(resolve=>setTimeout(resolve,16));
  return await task();
 }finally{
  if(button){button.disabled=disabled;button.textContent=original;}
  form?.removeAttribute('aria-busy');
 }
}

export async function reviewBookPdf(form){
 const draft=draftByForm.get(form);
 if(!draft)throw Error('먼저 PDF를 열어 주세요.');
 const start=form.elements['preview-start'],end=form.elements['preview-end'],cover=form.elements['preview-cover'];
 const values=[start.value,end.value,cover.value];
 if(!form.dataset.id&&!values[2])throw Error('PDF에서 표지로 사용할 쪽을 골라 주세요.');
 invalidatePreview(form,'preview-start');
 const progress=form.querySelector('[data-pdf-progress]');
 progress.hidden=false;progress.textContent='공개할 페이지를 준비하고 있어요.';
 let review;
 try{
  review=await prepareBookPreview(draft.pdf,{start:+values[0],end:+values[1],coverPage:values[2]?+values[2]:null},(done,total)=>{progress.textContent=`미리보기 ${done} / ${total}쪽 준비 중`;} );
 }finally{progress.hidden=true;}
 if(!form.isConnected||draftByForm.get(form)!==draft||[start.value,end.value,cover.value].some((value,i)=>value!==values[i]))return;
 draft.review=review;
 const entries=review.pages.map((data,index)=>[`PDF ${review.start+index}쪽`,'data:image/jpeg;base64,'+data]);
 const existing=form.closest('#catalog-book-editor')?.querySelector('.catalog-admin-cover img')?.getAttribute('src');
 if(review.coverUpload||existing)entries.unshift(['책 앞표지',review.coverUpload?'data:image/jpeg;base64,'+review.coverUpload:existing]);
 const tiles=entries.map(([label,source])=>{
  const figure=document.createElement('figure'),image=document.createElement('img'),caption=document.createElement('figcaption');
  image.src=source;image.alt=label;caption.textContent=label;figure.append(image,caption);return figure;
 });
 form.querySelector('[data-pdf-thumbs]').replaceChildren(...tiles);
 form.querySelector('[data-pdf-review]').hidden=false;
 form.elements['preview-approved'].focus();
}

export function reviewedBookPdf(form){
 const review=draftByForm.get(form)?.review;
 if(!review||!form.elements['preview-approved'].checked)throw Error('공개 범위를 확인하고 미리보기 공개 승인에 체크해 주세요.');
 return review;
}

export function closeBookPdfs(container){
 for(const form of container.querySelectorAll('.catalog-book-form')){
  const draft=draftByForm.get(form);
  if(draft){draftByForm.delete(form);void draft.close().catch(()=>{});}
 }
}

export function publicBookPreview(book){
 const preview=book.preview;
 if(!preview)return '<p class="notice">미리보기는 준비 중이에요.</p>';
 return `<div class="catalog-preview-entry"><button type="button" class="btn" data-action="book-preview-open" aria-haspopup="dialog">동화책 미리보기</button>
  <dialog class="book-preview-dialog" aria-label="동화책 미리보기" data-preview-book="${book.id}" data-preview-version="${preview.version}" data-preview-count="${preview.count}" data-preview-index="0">
   <div class="book-preview-heading"><h2>동화책 미리보기</h2><button class="chat-control" type="button" data-action="book-preview-close" aria-label="미리보기 닫기">✕</button></div>
   <figure><img class="catalog-preview-page" alt="미리보기 1쪽"></figure>
   <div class="book-preview-load" hidden><span role="status"></span><button type="button" class="btn light" data-action="book-preview-retry" hidden>다시 불러오기</button></div>
   <div class="reader-controls"><button type="button" class="btn light" data-action="book-preview-prev" disabled>← 이전 쪽</button><span aria-live="polite">1 / ${preview.count}</span><button type="button" class="btn light" data-action="book-preview-next" ${preview.count===1?'disabled':''}>다음 쪽 →</button></div>
  </dialog></div>`;
}

export function openBookPreview(button){
 const dialog=button.closest('.catalog-preview-entry').querySelector('dialog');
 if(dialog.open)return;
 dialog.showModal();
 showPreviewImage(dialog,Number(dialog.dataset.previewIndex)+1);
 dialog.addEventListener('close',()=>{if(button.isConnected)button.focus({preventScroll:true});},{once:true});
 if(!dialog.dataset.keyboardReady){
  dialog.dataset.keyboardReady='true';
  dialog.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();dialog.close();return;}
   const action=event.key==='ArrowLeft'?'prev':event.key==='ArrowRight'?'next':'';
   if(!action)return;
   event.preventDefault();
   const control=dialog.querySelector(`[data-action="book-preview-${action}"]`);
   if(!control.disabled)turnPreviewPage(control,action==='next'?1:-1);
  });
 }
}

function showPreviewImage(reader,page){
 let cache=readerImages.get(reader);
 if(!cache){cache=new Map();readerImages.set(reader,cache);}
 const status=reader.querySelector('.book-preview-load'),retry=status.querySelector('button');
 const isSelected=number=>Number(reader.dataset.previewIndex)+1===number;
 const ready=()=>{
  if(!isSelected(page))return;
  status.hidden=true;
  if(page<Number(reader.dataset.previewCount)&&reader.open)load(page+1);
 };
 function load(number){
  if(cache.has(number))return cache.get(number);
  const image=document.createElement('img');
  image.className='catalog-preview-page';image.alt=`미리보기 ${number}쪽`;image.decoding='async';
  image.addEventListener('load',()=>{if(isSelected(number))showPreviewImage(reader,number);});
  image.addEventListener('error',()=>{
   image.dataset.failed='true';
   if(!isSelected(number))return;
   status.hidden=false;status.querySelector('[role=status]').textContent='페이지를 불러오지 못했어요.';retry.hidden=false;
  });
  cache.set(number,image);
  image.src=`/api/book-preview?id=${encodeURIComponent(reader.dataset.previewBook)}&v=${encodeURIComponent(reader.dataset.previewVersion)}&page=${number}`;
  return image;
 }
 const image=load(page);
 if(reader.querySelector('.catalog-preview-page')!==image)reader.querySelector('.catalog-preview-page').replaceWith(image);
 status.hidden=image.complete&&image.naturalWidth>0;
 retry.hidden=!image.dataset.failed;
 status.querySelector('[role=status]').textContent=image.dataset.failed?'페이지를 불러오지 못했어요.':'페이지를 불러오고 있어요…';
 for(const number of cache.keys())if(Math.abs(number-page)>1)cache.delete(number);
 if(status.hidden)ready();
}

export function retryBookPreview(button){
 const reader=button.closest('[data-preview-book]'),page=Number(reader.dataset.previewIndex)+1;
 readerImages.get(reader)?.delete(page);
 showPreviewImage(reader,page);
}

export function turnPreviewPage(button,delta){
 const reader=button.closest('[data-preview-book]');
 const {previewCount,previewIndex}=reader.dataset;
 const page=Number(previewIndex)+delta+1;
 if(page<1||page>Number(previewCount))return;
 reader.dataset.previewIndex=page-1;
 showPreviewImage(reader,page);
 reader.querySelector('[aria-live]').textContent=`${page} / ${previewCount}`;
 const previous=reader.querySelector('[data-action="book-preview-prev"]'),next=reader.querySelector('[data-action="book-preview-next"]');
 previous.disabled=page===1;
 next.disabled=page===Number(previewCount);
 if(button.disabled)(delta>0?previous:next).focus();
}
