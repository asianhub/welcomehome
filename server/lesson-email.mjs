// Disabled until a company-controlled sending service and unattended caller are configured.
export const emailConfigured=env=>!!(env.RESEND_API_KEY&&env.LESSON_MAIL_FROM&&env.LESSON_REMINDER_TOKEN&&env.LESSON_SITE_URL);
export async function runLessonEmails(env,{now=new Date(),fetcher=fetch}={}){
 if(!emailConfigured(env))return {enabled:false,sent:0,failed:0};
 const db=env.DB,query=(sql,...args)=>db.prepare(sql).bind(...args),time=now.toISOString();
 const due=(await query(`SELECT b.id,b.slot_id,b.user_id,b.teacher_id,s.date,s.time,s.starts_at,b.duration,
 p.id AS recipient_id,p.email,p.role FROM bookings b JOIN slots s ON s.id=b.slot_id JOIN profiles p
 ON p.id=b.user_id OR (p.role='teacher' AND p.teacher_id=b.teacher_id)
 WHERE b.status='confirmed' AND s.starts_at>? AND s.starts_at<=? ORDER BY s.starts_at LIMIT 100`,time,new Date(+now+30*60000).toISOString()).all()).results;
 let sent=0,failed=0;
 for(const row of due){
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email))continue;
  const key='lesson-mail:'+row.id+':'+row.slot_id+':'+row.recipient_id,token=crypto.randomUUID();
  const destination=new URL('/#/'+(row.recipient_id===row.user_id?'my/':'manage/')+row.id,env.LESSON_SITE_URL);
  if(destination.protocol!=='https:')throw Error('HTTPS site URL is required');
  const payload={from:env.LESSON_MAIL_FROM,to:[row.email],subject:'[웰컴홈] 곧 수업이 시작됩니다',text:`예약한 수업이 곧 시작돼요.\n\n${row.date} ${row.time} (한국시간 KST) · ${row.duration}분\n내 수업에서 최신 일정과 참여 링크를 확인해 주세요.\n${destination.href}\n\n시간 변경이나 취소가 있었다면 최신 예약 상태를 확인해 주세요.`};
  const value=JSON.stringify({token,lease:+now,payload});
  await query('INSERT OR IGNORE INTO settings(key,value) VALUES (?,?)',key,value).run();
  await query(`UPDATE settings SET value=json_set(value,'$.token',?,'$.lease',?) WHERE key=? AND json_extract(value,'$.sent') IS NULL AND json_extract(value,'$.lease')<?`,token,+now,key,+now-120000).run();
  const record=await query('SELECT value FROM settings WHERE key=?',key).first(),stored=record&&JSON.parse(record.value);
  if(!stored||stored.token!==token||stored.sent)continue;
  const stillDue=await query("SELECT b.id FROM bookings b JOIN slots s ON b.slot_id=s.id JOIN profiles p ON p.id=? WHERE b.id=? AND b.slot_id=? AND b.status='confirmed' AND s.starts_at>? AND p.email=? AND (p.id=b.user_id OR (p.role='teacher' AND p.teacher_id=b.teacher_id))",row.recipient_id,row.id,row.slot_id,new Date().toISOString(),stored.payload.to[0]).first();
  if(!stillDue){await query('DELETE FROM settings WHERE key=? AND json_extract(value,\'$.token\')=?',key,token).run();continue;}
  try{
   const response=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(stored.payload),signal:AbortSignal.timeout(8000)});
   if(!response.ok)throw Error('Mail service request failed');
   const result=await response.json();if(!result.id)throw Error('Mail service did not confirm acceptance');
   await query("UPDATE settings SET value=json_set(value,'$.sent',?,'$.providerId',?) WHERE key=? AND json_extract(value,'$.token')=?",new Date().toISOString(),result.id,key,token).run();sent++;
  }catch{failed++;}
 }
 await query('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','lesson-mail-runner',JSON.stringify({checkedAt:time,sent,failed})).run();
 return {enabled:true,sent,failed};
}
export async function handleLessonEmailTask(request,env){
 if(request.method!=='POST')return Response.json({error:'Method not allowed'},{status:405});
 if(!env.LESSON_REMINDER_TOKEN||env.LESSON_REMINDER_TOKEN.length<32||request.headers.get('authorization')!=='Bearer '+env.LESSON_REMINDER_TOKEN)return Response.json({error:'Unauthorized'},{status:401});
 try{return Response.json(await runLessonEmails(env),{headers:{'Cache-Control':'no-store'}});}
 catch{return Response.json({error:'Reminder task failed'},{status:503});}
}
