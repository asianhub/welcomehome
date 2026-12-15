export async function withdrawAccount(p,{u,isOwner,one,stmt,db,id,now,fail}){
 if(p.confirmation!=='withdraw')fail('회원탈퇴 안내를 확인해 주세요.');
 if(p.id!==undefined&&p.id!==u.id)fail('본인의 계정만 탈퇴할 수 있어요.',403);
 if(isOwner(u))fail('대표 운영자 계정은 탈퇴할 수 없어요. 운영 담당자를 먼저 변경해 주세요.',409);
 if(u.role!=='student')fail('학습자 계정에서만 회원탈퇴를 할 수 있어요.',403);
 const tid='';
 const active=`SELECT 1 FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE b.status IN ('requested','confirmed') AND (b.user_id=? OR (?<>'' AND b.teacher_id=?)) AND s.ends_at>?`;
 const args=[u.id,tid,tid,now],blocked='신청 중이거나 예정된 수업이 있어요. 수업을 마치거나 신청을 취소한 뒤 다시 시도해 주세요.';
 if(await one(active,...args))fail(blocked,409);
 const anonymous='withdrawn:'+id();
 const statements=[
  // The NOT NULL constraint makes the eligibility check atomic with deletion.
  stmt(`UPDATE profiles SET name=CASE WHEN EXISTS(${active}) THEN NULL ELSE name END WHERE id=?`,...args,u.id),
  stmt('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','withdrawnAccount:'+u.id,now),
  stmt("DELETE FROM notifications WHERE user_id=? OR path IN (SELECT 'messages/'||id FROM conversations WHERE learner_id=? OR teacher_account=?) OR path IN (SELECT 'requests/'||id FROM matching_requests WHERE learner_id=?) OR path IN (SELECT 'manage/'||id FROM bookings WHERE user_id=?)",u.id,u.id,u.id,u.id,u.id),
  stmt('DELETE FROM messages WHERE sender_id=? OR conversation_id IN (SELECT id FROM conversations WHERE learner_id=? OR teacher_account=?)',u.id,u.id,u.id),
  stmt('DELETE FROM conversations WHERE learner_id=? OR teacher_account=?',u.id,u.id),
  stmt('DELETE FROM coordination_messages WHERE sender_id=?',u.id),
  stmt('DELETE FROM matching_requests WHERE learner_id=?',u.id),
  stmt('DELETE FROM lesson_reviews WHERE booking_id IN (SELECT id FROM bookings WHERE user_id=?)',u.id),
  stmt("INSERT INTO profiles(id,email,name,role,code,created_at) SELECT ?,'','탈퇴한 회원','withdrawn',?,? WHERE EXISTS(SELECT 1 FROM bookings WHERE user_id=?)",anonymous,'REMOVED'+id(),now,u.id),
  stmt("UPDATE bookings SET user_id=?,note='',change_note=NULL,topic='' WHERE user_id=?",anonymous,u.id),
  stmt('DELETE FROM materials WHERE author_id=?',u.id),
  stmt('DELETE FROM benefits WHERE user_id=? OR referral_id IN (SELECT id FROM referrals WHERE user_id=? OR referrer_id=?)',u.id,u.id,u.id),
  stmt('DELETE FROM referrals WHERE user_id=? OR referrer_id=?',u.id,u.id),
  stmt('DELETE FROM settings WHERE key=?','teacherApplication:'+u.id),
  stmt('DELETE FROM settings WHERE key=?','teacherRecommendations:'+u.id),
 ];
 statements.push(stmt('DELETE FROM profiles WHERE id=?',u.id));
 try{await db.batch(statements);}catch(error){if(/NOT NULL.*profiles.name|overlapping_booking/i.test(error.message))fail(blocked,409);throw error;}
 return {withdrawn:true};
}
