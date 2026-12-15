const dayMs=86400000;
export const validTime=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const weekday=date=>new Date(date+'T00:00:00Z').getUTCDay();
export function makeSchedule({all,one,run,now,dateKR,cfg,fail}){
 let snapshot;
 async function load(){
  if(snapshot)return snapshot;
  const [weekly,closed,raw,blocks]=await Promise.all([
   all('SELECT * FROM weekly_slots ORDER BY weekday,time'),
   all('SELECT * FROM schedule_exceptions WHERE date>=? ORDER BY date',dateKR(new Date(now))),
   all(`SELECT s.*,EXISTS(SELECT 1 FROM bookings b WHERE b.slot_id=s.id AND b.status IN ('requested','confirmed')) AS booked
        FROM slots s WHERE s.ends_at>? ORDER BY s.starts_at`,now),
   all('SELECT * FROM availability_blocks WHERE ends_at>? ORDER BY starts_at',now)
  ]);
  const futureDates=Array.from({length:28},(_,i)=>dateKR(new Date(+new Date(now)+i*dayMs)));
  const isClosed=(teacher,date)=>closed.some(x=>x.teacher_id===teacher&&x.date===date);
  const visible=s=>['00','30'].includes(s.time.slice(3))&&!isClosed(s.teacher_id,s.date)&&(!s.id.startsWith('weekly:')||weekly.some(r=>r.teacher_id===s.teacher_id&&r.weekday===weekday(s.date)&&r.time===s.time));
  // Keep booked materialized options for history; derive free options from current blocks.
  const slots=raw.filter(s=>visible(s)&&(!s.id.startsWith('availability:')||s.booked)).map(s=>({...s,virtual:false}));
  for(const r of weekly.filter(row=>['00','30'].includes(row.time.slice(3))))for(const date of futureDates){
   if(weekday(date)!==r.weekday||isClosed(r.teacher_id,date))continue;
   const start=new Date(date+'T'+r.time+':00+09:00'),end=new Date(+start+cfg.duration*60000);
   if(start.toISOString()<=now)continue;
   const overlap=slots.some(s=>s.teacher_id===r.teacher_id&&s.starts_at<end.toISOString()&&s.ends_at>start.toISOString());
   if(!overlap)slots.push({id:`weekly:${r.teacher_id}:${date}:${r.time}`,teacher_id:r.teacher_id,date,time:r.time,duration:cfg.duration,starts_at:start.toISOString(),ends_at:end.toISOString(),booked:0,virtual:true});
  }
  const blockStarts=new Set(blocks.map(b=>b.teacher_id+'|'+b.starts_at));
  const occupied=slots.slice();
  for(const b of blocks){
   if(b.starts_at<=now||isClosed(b.teacher_id,b.date))continue;
   for(const duration of [25,50]){
    const next=new Date(Date.parse(b.starts_at)+30*60000).toISOString();
    if(duration===50&&(!blockStarts.has(b.teacher_id+'|'+next)||dateKR(new Date(next))!==b.date))continue;
    const end=new Date(Date.parse(b.starts_at)+duration*60000).toISOString();
    if(occupied.some(s=>s.teacher_id===b.teacher_id&&s.starts_at<end&&s.ends_at>b.starts_at))continue;
    slots.push({id:'availability:'+b.teacher_id+':'+b.date+':'+b.time+':'+duration,teacher_id:b.teacher_id,date:b.date,time:b.time,duration,starts_at:b.starts_at,ends_at:end,booked:0,virtual:true});
   }
  }
  slots.sort((a,b)=>a.starts_at.localeCompare(b.starts_at));
  return snapshot={weekly,closed,slots,blocks};
 }
 async function bookable(id,teacherId){
  const s=(await load()).slots.find(s=>s.id===id&&s.teacher_id===teacherId&&s.starts_at>now&&[25,50].includes(s.duration));
  if(!s)fail('신청 가능 시간이 변경됐어요. 일정을 다시 선택해 주세요.',409);
  if(s.virtual)await run('INSERT OR IGNORE INTO slots(id,teacher_id,date,time,duration,starts_at,ends_at) VALUES (?,?,?,?,?,?,?)',s.id,s.teacher_id,s.date,s.time,s.duration,s.starts_at,s.ends_at);
  const stored=await one('SELECT * FROM slots WHERE id=?',s.id);
  if(!stored)fail('시간이 변경됐어요. 다른 시간을 선택해 주세요.',409);
  return stored;
 }
 return {load,bookable,invalidate(){snapshot=null;}};
}

const membership=`(c.learner_id=? OR (c.teacher_account=? AND EXISTS
 (SELECT 1 FROM profiles p WHERE p.id=c.teacher_account AND p.role='teacher' AND p.teacher_id=c.teacher_id)))`;
export function makeChat({u,one,all,run,stmt,db,fail,id,iso,note}){
 const participant=async cid=>{
  if(!u)fail('메시지를 보려면 로그인해 주세요.',401);
  const c=await one(`SELECT c.* FROM conversations c WHERE c.id=? AND ${membership}`,cid,u.id,u.id);
  if(!c)fail('이 대화에 접근할 수 없어요.',403);
  return c;
 };
 return {
  async list(){
   if(!u)return [];
   return all(`SELECT c.id,c.teacher_id AS teacherId,c.updated_at AS updatedAt,
      CASE WHEN c.learner_id=? THEN 0 ELSE 1 END AS incoming,
      CASE WHEN c.learner_id=? THEN '' ELSE COALESCE(p.name,'학습자') END AS learnerName,
      (SELECT substr(m.body,1,100) FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC,m.id DESC LIMIT 1) AS preview,
      (SELECT count(*) FROM messages m WHERE m.conversation_id=c.id AND m.sender_id<>? AND m.seen=0) AS unread
    FROM conversations c JOIN profiles p ON p.id=c.learner_id WHERE ${membership} ORDER BY c.updated_at DESC LIMIT 100`,u.id,u.id,u.id,u.id,u.id);
  },
  async read(cid,before){
   const c=await participant(cid);
   const cursor=before?await one('SELECT created_at,id FROM messages WHERE conversation_id=? AND id=?',c.id,before):null;
   const rows=await all(`SELECT id,body,created_at AS createdAt,(sender_id=?) AS mine FROM messages WHERE conversation_id=?
      AND (? IS NULL OR created_at<? OR (created_at=? AND id<?)) ORDER BY created_at DESC,id DESC LIMIT 41`,u.id,c.id,cursor?.id??null,cursor?.created_at??'',cursor?.created_at??'',cursor?.id??'');
   return {messages:rows.slice(0,40).reverse(),hasMore:rows.length>40};
  },
  async seen(cid){const c=await participant(cid);await run('UPDATE messages SET seen=1 WHERE conversation_id=? AND sender_id<>? AND seen=0',c.id,u.id);},
  async openBooking(bookingId){
   if(u?.role!=='teacher'||!u.teacherId)fail('담당 강사만 학습자와 대화를 시작할 수 있어요.',403);
   const b=await one("SELECT user_id,teacher_id,status FROM bookings WHERE id=?",bookingId);
   if(!b||b.teacher_id!==u.teacherId||!['requested','confirmed','completed','no_show'].includes(b.status))fail('담당 수업의 학습자만 선택할 수 있어요.',403);
   if(b.user_id===u.id)fail('본인과 대화할 수 없어요.',409);
   await run('INSERT OR IGNORE INTO conversations(id,learner_id,teacher_account,teacher_id,updated_at) VALUES (?,?,?,?,?)',id(),b.user_id,u.id,b.teacher_id,iso());
   const c=await one('SELECT id FROM conversations WHERE learner_id=? AND teacher_account=? AND teacher_id=?',b.user_id,u.id,b.teacher_id);
   return c.id;
  },
  async send(p,teacher){
   if(!u.profileCompleted)fail('회원 정보를 먼저 저장해 주세요.',403);
   const body=typeof p.body==='string'?p.body.trim():'';
   if(!body||body.length>1500)fail('메시지를 1~1,500자로 입력해 주세요.');
   let c;
   if(p.id)c=await participant(p.id);
   else{
    const t=teacher(p.teacher);
    if(!t)fail('강사를 찾을 수 없어요.',404);
    const account=await one("SELECT id FROM profiles WHERE role='teacher' AND teacher_id=?",t.id);
    if(!account||account.id===u.id)fail('메시지를 받을 수 있는 강사 계정이 아직 연결되지 않았어요.',409);
    await run('INSERT OR IGNORE INTO conversations(id,learner_id,teacher_account,teacher_id,updated_at) VALUES (?,?,?,?,?)',id(),u.id,account.id,t.id,iso());
    c=await one('SELECT * FROM conversations WHERE learner_id=? AND teacher_account=? AND teacher_id=?',u.id,account.id,t.id);
   }
   if(!await one("SELECT id FROM profiles WHERE id=? AND role='teacher' AND teacher_id=?",c.teacher_account,c.teacher_id))fail('현재 이 강사에게 새 메시지를 보낼 수 없어요.',409);
   const recipient=c.learner_id===u.id?c.teacher_account:c.learner_id,time=iso();
   await db.batch([stmt('INSERT INTO messages(id,conversation_id,sender_id,body,created_at) VALUES (?,?,?,?,?)',id(),c.id,u.id,body,time),
      stmt('UPDATE conversations SET updated_at=? WHERE id=?',time,c.id),note(recipient,'새 메시지가 도착했어요.','메시지함에서 대화를 확인하세요.','messages/'+c.id)]);
   return c.id;
  }
 };
}
