import {hasTeacherPhoto,encodeJpegImage} from './teacher-photo.js';
const prepared=new WeakMap();
export function teacherPhotoEditor(teacher,esc){
 const current=hasTeacherPhoto(teacher.photo)?teacher.photo:'';
 return `<fieldset class="teacher-photo-editor" data-current-photo="${esc(current)}"><legend>프로필 사진</legend><img class="teacher-photo-preview" data-own-photo-preview src="${esc(current||'') }" alt="프로필 사진 미리보기" ${current?'':'hidden'} referrerpolicy="no-referrer"><label for="own-profile-photo">사진 선택<input id="own-profile-photo" name="own-profile-photo" type="file" accept="image/jpeg,image/png,image/webp"></label><p class="small muted">8MB 이하의 JPG, PNG, WebP 파일을 선택해 주세요. 사진은 저장에 맞게 크기를 줄여 등록합니다.</p><p class="small muted" data-own-photo-status role="status"></p><label class="check"><input type="checkbox" name="own-photo-consent">선택한 사진을 내 강사 프로필에 게시하는 데 동의합니다.</label>${current?'<label class="check"><input type="checkbox" name="own-photo-remove">현재 프로필 사진 삭제</label>':''}</fieldset>`;
}
function prepare(form,file){
 const cached=prepared.get(form);
 if(cached?.file===file)return cached.promise;
 const promise=encodeJpegImage(file);prepared.set(form,{file,promise});return promise;
}
export async function previewOwnPhoto(input){
 const form=input.form,box=input.closest('.teacher-photo-editor'),image=box.querySelector('[data-own-photo-preview]'),status=box.querySelector('[data-own-photo-status]');
 const consent=form.elements.namedItem('own-photo-consent'),remove=form.elements.namedItem('own-photo-remove'),file=input.files?.[0];
 if(consent)consent.checked=false;if(remove)remove.checked=false;
 if(!file){prepared.delete(form);image.hidden=!box.dataset.currentPhoto;if(box.dataset.currentPhoto)image.src=box.dataset.currentPhoto;status.textContent='';return;}
 status.textContent='사진 미리보기를 준비하고 있어요…';
 try{
  const encoded=await prepare(form,file);
  if(!input.isConnected||input.files?.[0]!==file)return;
  image.src='data:image/jpeg;base64,'+encoded;image.hidden=false;status.textContent='미리보기입니다. 아래 저장 버튼을 눌러야 반영돼요.';
 }catch(error){if(input.isConnected&&input.files?.[0]===file){input.value='';prepared.delete(form);image.hidden=!box.dataset.currentPhoto;if(box.dataset.currentPhoto)image.src=box.dataset.currentPhoto;status.textContent=error.message;}throw error;}
}
export function previewPhotoRemoval(input){
 const form=input.form,box=input.closest('.teacher-photo-editor'),image=box.querySelector('[data-own-photo-preview]');
 form.elements.namedItem('own-profile-photo').value='';prepared.delete(form);
 image.hidden=input.checked||!box.dataset.currentPhoto;if(!image.hidden)image.src=box.dataset.currentPhoto;
 box.querySelector('[data-own-photo-status]').textContent=input.checked?'저장하면 현재 프로필 사진이 삭제됩니다.':'';
}
export async function ownPhotoPayload(form){
 if(form.elements.namedItem('own-photo-remove')?.checked)return {removePhoto:true};
 const file=form.elements.namedItem('own-profile-photo')?.files?.[0];
 if(!file)return {};
 if(!form.elements.namedItem('own-photo-consent')?.checked)throw Error('사진 게시 동의를 확인해 주세요.');
 return {photoUpload:await prepare(form,file),mediaApproved:true};
}
