const normalize=value=>String(value||'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'');
export const matchesScheduleTeacher=(text,query)=>normalize(text).includes(normalize(query));
function filter(root,value){let count=0;root.querySelectorAll('[data-schedule-teacher-option]').forEach(option=>{option.hidden=!matchesScheduleTeacher(option.dataset.scheduleTeacherOption,value);if(!option.hidden)count++;});root.querySelector('[data-schedule-teacher-empty]').hidden=count>0;}
if(globalThis.document?.addEventListener){
 document.addEventListener('input',event=>{if(event.target.matches?.('[data-schedule-teacher-search]'))filter(event.target.closest('.schedule-teacher-select'),event.target.value);});
 document.addEventListener('toggle',event=>{const root=event.target;if(!root.matches?.('.schedule-teacher-select')||!root.open)return;const input=root.querySelector('[data-schedule-teacher-search]');input.value='';filter(root,'');input.focus({preventScroll:true});},true);
 document.addEventListener('keydown',event=>{const root=event.target.closest?.('.schedule-teacher-select');if(!root?.open)return;const options=[...root.querySelectorAll('[data-schedule-teacher-option]')].filter(option=>!option.hidden),index=options.indexOf(event.target);
 if(event.key==='Escape'){event.preventDefault();root.open=false;root.querySelector('summary').focus();}
 if(event.target.matches('[data-schedule-teacher-search]')&&event.key==='Enter'){event.preventDefault();options[0]?.click();}
 if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();options[(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();}
 });
}
