const completed=new WeakMap();
// One-time operational cleanup explicitly requested for prototype non-grid schedules.
export function normalizePrototypeTimetable(db){
 if(completed.has(db))return completed.get(db);
 const task=(async()=>{
  const key='timetable-half-hour-v1',query=(sql,...args)=>db.prepare(sql).bind(...args);
  if(await query('SELECT key FROM settings WHERE key=?',key).first())return;
  const once='NOT EXISTS(SELECT 1 FROM settings WHERE key=?)';
  await db.batch([
   query(`INSERT OR IGNORE INTO notifications(id,user_id,title,text,path,created_at)
    SELECT 'grid-cancel:'||b.id||':'||p.id,p.id,'시제품 수업 일정이 정리되었어요','수업 시작 시간이 정각·30분으로 통일되어 기존 시제품 예약은 취소되었습니다.',CASE WHEN p.id=b.user_id THEN 'my/' ELSE 'manage/' END||b.id,strftime('%Y-%m-%dT%H:%M:%fZ','now')
    FROM bookings b JOIN slots s ON s.id=b.slot_id JOIN profiles p ON p.id=b.user_id OR (p.role='teacher' AND p.teacher_id=b.teacher_id)
    WHERE b.status IN ('requested','confirmed') AND substr(s.time,4,2) NOT IN ('00','30') AND ${once}`,key),
   query(`UPDATE bookings SET status='cancelled',change_slot=NULL,change_note=NULL WHERE status IN ('requested','confirmed') AND slot_id IN (SELECT id FROM slots WHERE substr(time,4,2) NOT IN ('00','30')) AND ${once}`,key),
   query(`DELETE FROM weekly_slots WHERE substr(time,4,2) NOT IN ('00','30') AND ${once}`,key),
   query(`DELETE FROM slots WHERE substr(time,4,2) NOT IN ('00','30') AND NOT EXISTS(SELECT 1 FROM bookings WHERE slot_id=slots.id) AND ${once}`,key),
   query('INSERT OR IGNORE INTO settings(key,value) VALUES (?,?)',key,JSON.stringify({completed:true}))
  ]);
 })().catch(error=>{completed.delete(db);throw error;});
 completed.set(db,task);return task;
}
