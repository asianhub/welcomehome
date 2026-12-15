import * as S from './store.js';
import {localizeUI} from './ui-locale.js';
async function accountAction(action,confirmation){
 const response=await fetch('/api/action',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,confirmation})});
 const data=await response.json();if(!response.ok)throw Error(data.error||'처리하지 못했어요. 다시 시도해 주세요.');return data;
}
export function openWithdrawal(){
 if(S.user()?.role!=='student'||document.querySelector('#account-withdrawal'))return;
 const opener=document.activeElement,dialog=document.createElement('dialog');dialog.id='account-withdrawal';dialog.className='withdrawal-dialog';dialog.setAttribute('aria-labelledby','withdrawal-title');
 dialog.innerHTML=`<form><h2 id="withdrawal-title">회원탈퇴</h2><p>웰컴홈 계정을 탈퇴하시겠어요?</p><ul><li>계정 정보, 학습 설정, 주고받은 메시지가 삭제됩니다.</li><li>지난 수업은 이름을 제거한 기록으로 남습니다.</li><li>신청 중이거나 예정된 수업은 먼저 마치거나 취소해 주세요.</li></ul><p>ChatGPT 계정은 삭제되지 않습니다. 다시 가입해도 이전 정보는 복구되지 않습니다.</p><label class="check"><input type="checkbox" name="agree" required>안내를 확인했으며 회원탈퇴에 동의합니다.</label><p class="form-error" role="alert"></p><div class="actions"><button class="btn light" type="button" data-withdraw-cancel>돌아가기</button><button class="btn withdrawal-confirm" type="submit">탈퇴하기</button></div></form>`;
 const close=()=>{dialog.close();dialog.remove();opener?.focus();};dialog.querySelector('[data-withdraw-cancel]').addEventListener('click',close);dialog.addEventListener('cancel',event=>{event.preventDefault();if(!dialog.dataset.saving)close();});
 dialog.querySelector('form').addEventListener('submit',async event=>{
  event.preventDefault();event.stopPropagation();if(dialog.dataset.saving)return;
  const form=event.currentTarget;if(!form.reportValidity())return;
  dialog.dataset.saving='true';const buttons=[...form.querySelectorAll('button')];buttons.forEach(button=>button.disabled=true);form.querySelector('.form-error').textContent='';
  try{await accountAction('account.withdraw','withdraw');try{localStorage.removeItem(S.STORAGE_KEY);}catch{}S.logout();}
  catch(error){form.querySelector('.form-error').textContent=error.message;delete dialog.dataset.saving;buttons.forEach(button=>button.disabled=false);}
 });document.body.append(dialog);dialog.showModal();localizeUI();dialog.querySelector('[data-withdraw-cancel]').focus();
}
export async function rejoinAccount(){await accountAction('account.rejoin','rejoin');await S.reload();}
