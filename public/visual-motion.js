// Decorative motion only; never reads or changes account or booking data.
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const precisePointer=window.matchMedia('(hover: hover) and (pointer: fine)');
let scene=null,frame=0,position=null;
export function motionValues(x,y,width,height){
  if(!width||!height)return {x:0,y:0,rx:0,ry:0};
  const nx=Math.max(-1,Math.min(1,x/width*2-1)),ny=Math.max(-1,Math.min(1,y/height*2-1));
  return {x:nx*12,y:ny*9,rx:-ny*5,ry:nx*7};
}
function reset(){if(frame)cancelAnimationFrame(frame);frame=0;position=null;if(scene){for(const key of ['--mx','--my','--rx','--ry'])scene.style.removeProperty(key);scene.classList.remove('is-hovered');scene=null;}}
function paint(){frame=0;if(!scene?.isConnected||!position){reset();return;}const b=scene.getBoundingClientRect(),m=motionValues(position.x-b.left,position.y-b.top,b.width,b.height);scene.style.setProperty('--mx',m.x+'px');scene.style.setProperty('--my',m.y+'px');scene.style.setProperty('--rx',m.rx+'deg');scene.style.setProperty('--ry',m.ry+'deg');}
document.addEventListener('pointermove',event=>{
  if(reduceMotion.matches||!precisePointer.matches||event.pointerType==='touch')return;
  const target=event.target.closest('[data-hero-scene]');
  if(!target){reset();return;}
  if(target!==scene){reset();scene=target;scene.classList.add('is-hovered');}
  position={x:event.clientX,y:event.clientY};if(!frame)frame=requestAnimationFrame(paint);
},{passive:true});
document.addEventListener('pointerout',event=>{if(scene&&!scene.contains(event.relatedTarget))reset();},{passive:true});
window.addEventListener('blur',reset);
window.addEventListener('hashchange',reset);
reduceMotion.addEventListener('change',reset);
precisePointer.addEventListener('change',reset);
document.addEventListener('visibilitychange',()=>{document.documentElement.classList.toggle('motion-paused',document.hidden);if(document.hidden)reset();});
