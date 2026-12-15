import test from 'node:test';
import assert from 'node:assert/strict';

test('background availability refresh preserves local state and cannot overwrite a newer action',async()=>{
 const original=globalThis.fetch;
 const S=await import('../public/store.js?availability-refresh-test');
 const response=data=>({ok:true,json:async()=>data});
 try{
  globalThis.fetch=async()=>response({profile:{id:'learner'},slots:[{id:'old'}],publicSlots:[],notifications:[{id:'keep'}],catalogBooks:[{id:'book'}]});
  await S.start();S.state().draft={slot:'local-choice'};
  globalThis.fetch=async()=>response({slots:[{id:'fresh'}],publicSlots:[{id:'public'}],profile:{id:'ignored'},notifications:[],catalogBooks:[]});
  assert.equal(await S.reloadAvailability(),true);
  assert.equal(S.user().id,'learner');assert.equal(S.state().slots[0].id,'fresh');assert.equal(S.state().notifications[0].id,'keep');assert.equal(S.state().draft.slot,'local-choice');assert.equal(S.state().catalogBooks[0].id,'book');
  let finish;
  globalThis.fetch=()=>new Promise(resolve=>{finish=resolve;});
  const pending=S.reloadAvailability();
  globalThis.fetch=async()=>response({profile:{id:'new-account'},slots:[{id:'new-action'}],publicSlots:[]});
  await S.action('profile.update',{name:'updated'});
  finish(response({slots:[{id:'outdated'}],publicSlots:[]}));
  assert.equal(await pending,false);assert.equal(S.user().id,'new-account');assert.equal(S.state().slots[0].id,'new-action');
  const completions=[];
  globalThis.fetch=()=>new Promise(resolve=>completions.push(resolve));
  const older=S.reloadAvailability(),newer=S.reloadAvailability();
  completions[0](response({slots:[{id:'older-open'}],publicSlots:[]}));assert.equal(await older,false);
  completions[1](response({slots:[{id:'latest-open'}],publicSlots:[]}));assert.equal(await newer,true);assert.equal(S.state().slots[0].id,'latest-open');
  globalThis.fetch=async()=>({ok:false,json:async()=>({error:'network unavailable'})});
  await assert.rejects(S.reloadAvailability(),/network unavailable/);assert.equal(S.state().slots[0].id,'latest-open');
 }finally{globalThis.fetch=original;}
});
