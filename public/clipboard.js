export async function copyText(value){
 if(!value)throw Error('복사할 코드가 없어요.');
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);return;}}catch{}
 const active=document.activeElement,input=document.createElement('textarea');input.value=value;input.readOnly=true;input.style.cssText='position:fixed;left:-10000px;top:0;font-size:16px';document.body.append(input);
 try{input.select();input.setSelectionRange(0,value.length);if(!document.execCommand('copy'))throw Error();}
 catch{throw Error('코드를 복사하지 못했어요. 표시된 코드를 직접 선택해 복사해 주세요.');}
 finally{input.remove();active?.focus();}
}
