import {hasTeacherBackground,encodeJpegCanvas} from './teacher-photo.js';
const prepared=new WeakMap();
export function teacherBackgroundEditor(teacher,esc){
 const background=hasTeacherBackground(teacher.background)?teacher.background:'';
 return `<fieldset class="teacher-background-editor" data-current-background="${esc(background)}"><legend>프로필 배경사진</legend><div class="teacher-background-preview"><img data-background-preview ${background?`src="${esc(background)}"`:'hidden'} alt="배경사진 미리보기"><img data-background-avatar hidden alt="프로필 사진 위치"><span data-background-avatar-placeholder>프로필 사진</span></div><label for="own-background">배경사진 파일 선택<input id="own-background" name="own-background" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="background-size-help"></label><p class="small muted" id="background-size-help">권장 크기 1200 × 500px (가로형) · JPG, PNG, WebP · 8MB 이하</p><p class="small muted">사진은 가운데를 기준으로 맞춰집니다. 중요한 글이나 그림은 가장자리보다 중앙에 배치해 주세요.</p><p class="small muted" data-background-status role="status"></p><label class="check"><input type="checkbox" name="own-background-consent">선택한 배경사진을 내 강사 프로필에 게시하는 데 동의합니다.</label>${background?'<label class="check"><input type="checkbox" name="own-background-remove">현재 배경사진 삭제</label>':''}</fieldset>`;
}
async function encodeBackground(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('8MB 이하의 JPEG, PNG, WebP 사진을 골라주세요.');
 let bitmap;try{bitmap=await createImageBitmap(file);}catch{throw Error('사진을 읽을 수 없어요. 다른 이미지 파일을 골라주세요.');}
 try{
  let width=bitmap.width,height=width/2.4;if(height>bitmap.height){height=bitmap.height;width=height*2.4;}
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.min(1200,Math.round(width)));canvas.height=Math.max(1,Math.round(canvas.width/2.4));
  const context=canvas.getContext('2d',{alpha:false});context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(bitmap,(bitmap.width-width)/2,(bitmap.height-height)/2,width,height,0,0,canvas.width,canvas.height);
  return encodeJpegCanvas(canvas,240000);
 }finally{bitmap.close();}
}
function prepare(form,file){const cached=prepared.get(form);if(cached?.file===file)return cached.promise;const promise=encodeBackground(file);prepared.set(form,{file,promise});return promise;}
export function refreshBackgroundAvatar(form){
 const preview=form?.querySelector('[data-background-avatar]');if(!preview)return;
 const photo=form.querySelector('[data-own-photo-preview]'),visible=photo&&!photo.hidden&&photo.getAttribute('src');
 preview.hidden=!visible;if(visible)preview.src=photo.src;form.querySelector('[data-background-avatar-placeholder]').hidden=!!visible;
}
export async function previewOwnBackground(input){
 const form=input.form,box=input.closest('.teacher-background-editor'),image=box.querySelector('[data-background-preview]'),status=box.querySelector('[data-background-status]'),file=input.files?.[0];
 form.elements.namedItem('own-background-consent').checked=false;const remove=form.elements.namedItem('own-background-remove');if(remove)remove.checked=false;
 refreshBackgroundAvatar(form);
 if(!file){prepared.delete(form);image.hidden=!box.dataset.currentBackground;if(!image.hidden)image.src=box.dataset.currentBackground;status.textContent='';return;}
 status.textContent='배경사진 미리보기를 준비하고 있어요…';
 try{const encoded=await prepare(form,file);if(!input.isConnected||input.files?.[0]!==file)return;image.src='data:image/jpeg;base64,'+encoded;image.hidden=false;status.textContent='미리보기입니다. 아래 저장 버튼을 눌러야 반영돼요.';}
 catch(error){if(input.isConnected&&input.files?.[0]===file){input.value='';prepared.delete(form);image.hidden=!box.dataset.currentBackground;if(!image.hidden)image.src=box.dataset.currentBackground;status.textContent=error.message;}throw error;}
}
export function previewBackgroundRemoval(input){
 const form=input.form,box=input.closest('.teacher-background-editor'),image=box.querySelector('[data-background-preview]');form.elements.namedItem('own-background').value='';prepared.delete(form);
 image.hidden=input.checked||!box.dataset.currentBackground;if(!image.hidden)image.src=box.dataset.currentBackground;
 box.querySelector('[data-background-status]').textContent=input.checked?'저장하면 현재 배경사진이 삭제됩니다.':'';
}
export async function ownBackgroundPayload(form){
 if(form.elements.namedItem('own-background-remove')?.checked)return {removeBackground:true};const file=form.elements.namedItem('own-background')?.files?.[0];if(!file)return {};
 if(!form.elements.namedItem('own-background-consent')?.checked)throw Error('배경사진 게시 동의를 확인해 주세요.');
 return {backgroundUpload:await prepare(form,file),mediaApproved:true};
}
