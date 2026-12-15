let lens=null,svg=null,glassMap=null,point=null,target=null,frame=0,previous=null;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const controlAt=element=>element?.closest?.('[data-origin-focus]');
const mapAt=element=>element?.closest?.('.origin-pins');

function paint(){
 lens.setAttribute('transform',`translate(${point.x} ${point.y})`);
 glassMap.setAttribute('x',-point.x);glassMap.setAttribute('y',-point.y);
}
function hideLens(){
 if(frame)cancelAnimationFrame(frame);frame=0;previous=null;
 lens?.classList.remove('is-active');lens=svg=glassMap=point=target=null;
}
function animate(time){
 frame=0;if(!lens?.isConnected||!target){hideLens();return;}
 const delta=previous===null?16:Math.min(64,Math.max(0,time-previous));previous=time;
 const amount=reduced.matches?1:1-Math.exp(-delta/70);
 point.x+=(target.x-point.x)*amount;point.y+=(target.y-point.y)*amount;
 if(Math.hypot(target.x-point.x,target.y-point.y)<.05){point={...target};paint();previous=null;return;}
 paint();frame=requestAnimationFrame(animate);
}
function aim(map,nextPoint){
 const next=map?.querySelector('.origin-lens');if(!next)return;
 if(lens!==next){hideLens();lens=next;svg=map;glassMap=lens.querySelector('.origin-lens-map');point={...nextPoint};}
 target=nextPoint;lens.classList.add('is-active');
 if(reduced.matches){if(frame)cancelAnimationFrame(frame);frame=0;previous=null;point={...target};paint();}
 else if(Math.hypot(target.x-point.x,target.y-point.y)<.05)paint();
 else if(!frame){previous=null;frame=requestAnimationFrame(animate);}
}
function focusLens(control){
 const map=mapAt(control),x=Number(control?.dataset.lensX),y=Number(control?.dataset.lensY);
 if(Number.isFinite(x)&&Number.isFinite(y))aim(map,{x,y});
}
document.addEventListener('pointermove',event=>{
 if(event.pointerType==='touch')return;
 const map=mapAt(event.target);if(!map)return;
 const bounds=map.getBoundingClientRect(),view=map.viewBox.baseVal;if(!bounds.width||!bounds.height)return;
 // Use the same pointer coordinates on land, labels and houses; never snap to a pin.
 aim(map,{x:view.x+(event.clientX-bounds.left)*view.width/bounds.width,y:view.y+(event.clientY-bounds.top)*view.height/bounds.height});
},{passive:true});
document.addEventListener('pointerout',event=>{
 if(!svg||mapAt(event.target)!==svg||svg.contains(event.relatedTarget))return;
 hideLens();const focused=controlAt(document.activeElement);if(focused?.matches(':focus-visible'))focusLens(focused);
},{passive:true});
document.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')hideLens();},{passive:true});
document.addEventListener('focusin',event=>{const control=controlAt(event.target);if(control?.matches(':focus-visible'))focusLens(control);});
document.addEventListener('focusout',event=>{if(controlAt(event.target)&&mapAt(event.relatedTarget)!==svg)hideLens();});
window.addEventListener('blur',hideLens);
window.addEventListener('hashchange',hideLens);
document.addEventListener('visibilitychange',()=>{if(document.hidden)hideLens();});
reduced.addEventListener('change',()=>{if(reduced.matches&&svg&&target)aim(svg,{...target});});
