import test from 'node:test';import assert from 'node:assert/strict';
test('booking submits once without a preflight reload and merges only the committed result',async()=>{
 const saved=globalThis.fetch,S=await import('../public/store.js?compact-store-test'),calls=[];
 const initial={profile:{id:'u'},bookings:[],slots:[{id:'slot',teacher:'t',date:'2099-01-01',time:'10:00',duration:25}],publicSlots:[],catalogBooks:[{id:'keep'}],notifications:[],conversations:[]};
 try{
  globalThis.fetch=async()=>({ok:true,json:async()=>initial});await S.start();S.state().draft={teacher:'t',type:'free',language:'vi',slot:'slot'};
  globalThis.fetch=async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>({compactUpdate:'booking',bookingId:'b',booking:{id:'b',user:'u',teacher:'t',slot:'slot',date:'2099-01-01',time:'10:00',duration:25,status:'requested'}})};};
  assert.equal(await S.bookRequest(),'b');assert.equal(calls.length,1);assert.match(calls[0].url,/compact=1/);assert.equal(calls[0].body.action,'booking.request');assert.equal(S.state().draft,null);assert.equal(S.state().bookings[0].id,'b');assert.equal(S.state().slots[0].booked,true);assert.equal(S.state().catalogBooks[0].id,'keep');
  globalThis.fetch=async()=>({ok:true,json:async()=>({compactUpdate:'message',conversationId:'c',conversations:[{id:'c'}],chat:{messages:[{body:'hello',mine:true}],hasMore:false}})});
  const message=await S.action('message.send',{body:'hello'});assert.equal(message.chat.messages[0].body,'hello');assert.equal(S.user().id,'u');assert.equal(S.state().bookings[0].id,'b');
  S.state().draft={slot:'retry'};globalThis.fetch=async()=>({ok:false,json:async()=>({error:'failed'})});await assert.rejects(S.bookRequest(),/failed/);assert.equal(S.state().draft.slot,'retry');
 }finally{globalThis.fetch=saved;}
});
