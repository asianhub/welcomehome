export function makeCoordinationMessages({u,one,all,stmt,db,fail,id,now}){
 const visible=r=>!!u&&(u.role==='admin'||r.learner_id===u.id||u.role==='teacher'&&(r.teacher_id===u.teacherId||r.status==='accepted'&&r.proposed_teacher===u.teacherId));
 const request=async requestId=>{
  if(!u)fail('일정 조율을 보려면 로그인해 주세요.',401);
  const r=await one('SELECT * FROM matching_requests WHERE id=?',String(requestId||'').slice(0,80));
  if(!r||!visible(r))fail('이 일정 조율을 확인할 권한이 없어요.',403);
  return r;
 };
 return {
  async read(requestId,before=''){
   const r=await request(requestId),cursor=before?await one('SELECT id,created_at FROM coordination_messages WHERE request_id=? AND id=?',r.id,before):null;
   if(before&&!cursor)fail('이전 메시지를 찾을 수 없어요.',404);
   const rows=await all(`SELECT m.id,m.body,m.created_at AS createdAt,p.name AS senderName,
     CASE WHEN m.sender_id=? THEN '학습자' WHEN p.role='admin' THEN '운영자' ELSE '강사' END AS senderRole,(m.sender_id=?) AS mine
     FROM coordination_messages m JOIN profiles p ON p.id=m.sender_id WHERE m.request_id=?
     AND (? IS NULL OR m.created_at<? OR (m.created_at=? AND m.id<?)) ORDER BY m.created_at DESC,m.id DESC LIMIT 41`,r.learner_id,u.id,r.id,cursor?.id??null,cursor?.created_at??'',cursor?.created_at??'',cursor?.id??'');
   return {messages:rows.slice(0,40).reverse(),hasMore:rows.length>40};
  },
  async send(p){
   const r=await request(p.id),body=typeof p.body==='string'?p.body.trim():'';
   if(!body||body.length>1500)fail('조율 메시지를 1~1,500자로 입력해 주세요.');
   if(!['requested','proposed','accepted'].includes(r.status))fail('종료된 일정 조율에는 새 메시지를 보낼 수 없어요.',409);
   const mid=id();
   const [saved]=await db.batch([
    stmt(`INSERT INTO coordination_messages(id,request_id,sender_id,body,created_at) SELECT ?,?,?,?,? FROM matching_requests
     WHERE id=? AND status IN ('requested','proposed','accepted') AND (?='admin' OR learner_id=? OR (?='teacher' AND (teacher_id=? OR (status='accepted' AND proposed_teacher=?))))`,mid,r.id,u.id,body,now,r.id,u.role,u.id,u.role,u.teacherId||'',u.teacherId||''),
    stmt(`INSERT INTO notifications(id,user_id,title,text,path,created_at)
     SELECT 'coordination:'||?||':'||p.id,p.id,'일정 조율 답장이 도착했어요',?,'requests/'||?,?
     FROM profiles p JOIN matching_requests r ON r.id=? WHERE p.id<>?
     AND (p.id=r.learner_id OR p.role='admin' OR (p.role='teacher' AND (p.teacher_id=r.teacher_id OR (r.status='accepted' AND p.teacher_id=r.proposed_teacher))))
     AND EXISTS(SELECT 1 FROM coordination_messages WHERE id=?)`,mid,body.slice(0,120),r.id,now,r.id,u.id,mid)
   ]);
   if((saved.meta?.changes??saved.changes)===0)fail('조율 상태나 권한이 변경됐어요. 새로고침해 주세요.',409);
  }
 };
}
