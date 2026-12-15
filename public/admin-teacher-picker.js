const normalize=value=>String(value||'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'');
export function teacherPicker({id,value,options,esc}){
 const selected=options.find(option=>option.id===value),panelId=id+'-panel';
 return `<div class="teacher-picker"><input type="hidden" id="${esc(id)}" value="${esc(value||'')}"><button type="button" class="teacher-picker-trigger" data-teacher-picker-open="${esc(panelId)}" aria-haspopup="dialog" aria-expanded="false">${esc(selected?.label||'강사 선택')}</button><div class="teacher-picker-panel" id="${esc(panelId)}" popover="auto" role="dialog" aria-label="연결할 강사 검색"><label>강사 이름·언어 검색<input type="search" data-teacher-picker-search placeholder="이름 또는 수업 언어 입력" autocomplete="off"></label><div class="teacher-picker-options" role="listbox" aria-label="강사 검색 결과"><button type="button" role="option" aria-selected="${!value}" data-teacher-picker-value="" data-search="">선택 해제</button>${options.map(option=>`<button type="button" role="option" aria-selected="${option.id===value}" data-teacher-picker-value="${esc(option.id)}" data-search="${esc(option.label+' '+(option.search||''))}">${esc(option.label)}</button>`).join('')}</div><p data-teacher-picker-empty hidden>검색 결과가 없어요.</p></div></div>`;
}
function close(panel){panel.hidePopover();panel.parentElement.querySelector('[data-teacher-picker-open]').setAttribute('aria-expanded','false');}
if(globalThis.document?.addEventListener){
 document.addEventListener('click',event=>{
  const trigger=event.target.closest('[data-teacher-picker-open]');
  if(trigger){
   const panel=document.getElementById(trigger.dataset.teacherPickerOpen);if(!panel)return;
   if(panel.matches(':popover-open')){close(panel);return;}
   const rect=trigger.getBoundingClientRect(),width=Math.min(Math.max(rect.width,280),innerWidth-20);
   panel.style.width=width+'px';panel.style.left=Math.max(10,Math.min(rect.left,innerWidth-width-10))+'px';
   panel.showPopover();trigger.setAttribute('aria-expanded','true');
   const field=panel.querySelector('input');field.value='';filter(panel,'');field.focus();return;
  }
  const choice=event.target.closest('[data-teacher-picker-value]');
  if(choice){const panel=choice.closest('.teacher-picker-panel'),root=panel.parentElement,field=root.querySelector('input[type=hidden]');field.value=choice.dataset.teacherPickerValue;root.querySelector('.teacher-picker-trigger').textContent=field.value?choice.textContent:'강사 선택';panel.querySelectorAll('[role=option]').forEach(option=>option.setAttribute('aria-selected',String(option===choice)));close(panel);root.querySelector('.teacher-picker-trigger').focus();}
 });
 document.addEventListener('input',event=>{if(event.target.matches('[data-teacher-picker-search]'))filter(event.target.closest('.teacher-picker-panel'),event.target.value);});
 document.addEventListener('keydown',event=>{
  const panel=event.target.closest('.teacher-picker-panel');if(!panel)return;
  const options=[...panel.querySelectorAll('[role=option]')].filter(option=>!option.hidden),index=options.indexOf(event.target);
  if(event.key==='Escape'){event.preventDefault();close(panel);panel.parentElement.querySelector('.teacher-picker-trigger').focus();}
  if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();options[(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();}
  if(event.key==='Enter'&&event.target.matches('input')){event.preventDefault();options[0]?.click();}
 });
 document.addEventListener('toggle',event=>{if(event.target.matches?.('.teacher-picker-panel'))event.target.parentElement.querySelector('.teacher-picker-trigger')?.setAttribute('aria-expanded',String(event.newState==='open'));},true);
}
function filter(panel,value){const query=normalize(value);let count=0;panel.querySelectorAll('[role=option]').forEach(option=>{option.hidden=!!query&&!normalize(option.dataset.search).includes(query);if(!option.hidden)count++;});panel.querySelector('[data-teacher-picker-empty]').hidden=count>0;position(panel);}
function position(panel){if(!panel.matches(':popover-open'))return;const rect=panel.parentElement.querySelector('.teacher-picker-trigger').getBoundingClientRect(),height=panel.getBoundingClientRect().height;panel.style.top=Math.max(10,rect.bottom+height+8<=innerHeight?rect.bottom+4:rect.top-height-4)+'px';}
