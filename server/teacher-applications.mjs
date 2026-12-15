import {lessonTypes} from '../public/data.js';
import {koreanLevels} from '../public/teacher-languages.js';
const clean=(value,max)=>String(value??'').trim().slice(0,max);
export const applicationKey=userId=>'teacherApplication:'+userId;
export const normalizedName=value=>String(value??'').normalize('NFKC').replace(/\s+/gu,'').toLowerCase();
export function applicationProfile(application,id){
 return {id,name:application.name,country:application.country,lang:application.teachingLanguages[0],teachingLanguages:application.teachingLanguages,
  types:application.types,level:application.level,spoken:application.spoken,experience:application.experience,intro:application.intro,
  audience:application.audience,culture:application.culture,interests:[],koreanLevel:application.koreanLevel,emoji:'👤',color:'mint',published:false};
}
export async function teacherApplicationAction(action,p,{u,languages,registered,teacher,one,all,stmt,db,fail,id,now}){
 if(action==='teacher-application.submit'){
  if(u.role!=='student')fail('학습자 계정에서 강사 등록을 신청해 주세요.',403);
  const current=await one('SELECT value FROM settings WHERE key=?',applicationKey(u.id));
  const previous=current&&JSON.parse(current.value);
  if(previous?.status==='approved')fail('이미 승인된 신청입니다. 계정 연결은 운영자에게 문의해 주세요.',409);
  if(previous&&p.revision!==previous.revision)fail('신청 내용이 변경됐어요. 새로고침 후 다시 확인해 주세요.',409);
  const name=clean(p.name,40),country=clean(p.country,50),email=clean(p.contactEmail,254),phone=clean(p.phone,30).replace(/[\s()-]/g,'');
  if(!name||!country||!/^\+?[0-9]{7,15}$/.test(phone)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('이름, 출신 국가, 연락 이메일과 전화번호를 확인해 주세요.');
  const choices=(value,valid,label)=>{
   if(!Array.isArray(value)||!value.length||value.length>valid.length||value.some(key=>!valid.includes(key)))fail(label+'을 하나 이상 선택해 주세요.');
   return [...new Set(value)];
  };
  const teachingLanguages=choices(p.teachingLanguages,languages.map(l=>l.id),'수업 언어'),types=choices(p.types,lessonTypes.map(t=>t.id),'제공 수업'),level=choices(p.level,['입문','초급','중급','고급'],'학습 수준');
  const intro=clean(p.intro,800),koreanLevel=clean(p.koreanLevel,30);
  if(!intro||p.consent!==true)fail('자기소개와 신청 정보 검토 동의를 확인해 주세요.');
  if(koreanLevel&&!koreanLevels.includes(koreanLevel))fail('한국어 소통 수준을 확인해 주세요.');
  const record={userId:u.id,name,country,contactEmail:email,phone,teachingLanguages,types,level,intro,koreanLevel,
   spoken:clean(p.spoken,100),experience:clean(p.experience,300),audience:clean(p.audience,100),culture:clean(p.culture,100),
   operatorNote:clean(p.operatorNote,500),consent:true,status:'pending',revision:id(),submittedAt:previous?.submittedAt||now,updatedAt:now,feedback:''};
  const statement=previous?stmt(`UPDATE settings SET value=? WHERE key=? AND json_extract(value,'$.revision')=? AND json_extract(value,'$.status') IN ('pending','revision') AND EXISTS(SELECT 1 FROM profiles WHERE id=? AND role='student')`,JSON.stringify(record),applicationKey(u.id),previous.revision,u.id):
   stmt("INSERT OR IGNORE INTO settings(key,value) SELECT ?,? WHERE EXISTS(SELECT 1 FROM profiles WHERE id=? AND role='student')",applicationKey(u.id),JSON.stringify(record),u.id);
  const [saved]=await db.batch([statement,
   stmt(`UPDATE profiles SET name=?,phone=?,country=?,profile_completed=1 WHERE id=? AND role='student' AND EXISTS(SELECT 1 FROM settings WHERE key=? AND json_extract(value,'$.revision')=?)`,name,phone,country,u.id,applicationKey(u.id),record.revision),
   stmt(`INSERT OR IGNORE INTO notifications(id,user_id,title,text,path,created_at) SELECT 'teacher-application:'||?||':'||p.id,p.id,'강사 등록 신청이 도착했어요',?,'admin',? FROM profiles p WHERE p.role='admin' AND EXISTS(SELECT 1 FROM settings WHERE key=? AND json_extract(value,'$.revision')=?)`,record.revision,name+' · '+country,now,applicationKey(u.id),record.revision)
  ]);
  if((saved.meta?.changes??saved.changes)===0)fail('신청이 이미 접수되거나 처리됐어요. 새로고침해 주세요.',409);
  return;
 }
 if(u.role!=='admin')fail('운영자만 강사 신청을 검토할 수 있어요.',403);
 const userId=clean(p.userId,200),row=await one('SELECT value FROM settings WHERE key=?',applicationKey(userId));
 if(!row)fail('강사 신청을 찾을 수 없어요.',404);
 const application=JSON.parse(row.value),applicant=await one('SELECT * FROM profiles WHERE id=?',userId);
 if(application.status!=='pending'||application.revision!==p.revision||applicant?.role!=='student')fail('신청 또는 회원 권한이 변경됐어요. 새로고침 후 확인해 주세요.',409);
 if(action==='teacher-application.revise'){
  const feedback=clean(p.feedback,600);if(!feedback)fail('보완할 내용을 입력해 주세요.');
  const record={...application,status:'revision',feedback,reviewedAt:now,reviewedBy:u.id};
  const [updated]=await db.batch([
   stmt(`UPDATE settings SET value=? WHERE key=? AND json_extract(value,'$.revision')=? AND json_extract(value,'$.status')='pending'`,JSON.stringify(record),applicationKey(userId),application.revision),
   stmt(`INSERT OR IGNORE INTO notifications(id,user_id,title,text,path,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM settings WHERE key=? AND json_extract(value,'$.status')='revision' AND json_extract(value,'$.revision')=?)`,'teacher-revise:'+application.revision,userId,'강사 신청 내용을 보완해 주세요',feedback,'teacher-apply',now,applicationKey(userId),application.revision)
  ]);
  if((updated.meta?.changes??updated.changes)===0)fail('다른 운영자가 이미 처리했어요.',409);
  return;
 }
 if(action!=='teacher-application.approve')fail('지원하지 않는 강사 신청 작업입니다.');
 const exact=registered.filter(base=>{const detail=teacher(base.id);return [detail.name,detail.displayName].some(name=>normalizedName(name)===normalizedName(application.name))&&normalizedName(detail.country)===normalizedName(application.country);});
 let target=p.teacherId?teacher(clean(p.teacherId,80)):exact.length===1?teacher(exact[0].id):null;
 if(p.teacherId&&!target)fail('연결할 강사 프로필을 찾을 수 없어요.',404);
 if(!target&&exact.length>1)fail('이름과 출신 국가가 같은 프로필이 여러 개예요. 연결할 프로필을 선택해 주세요.',409);
 if(target&&await one("SELECT id FROM profiles WHERE role='teacher' AND teacher_id=?",target.id))fail('이미 다른 회원에게 연결된 프로필입니다.',409);
 const teacherId=target?.id||'t-app-'+id(),reviewToken=id();
 const approved={...application,status:'approved',teacherId,reviewedAt:now,reviewedBy:u.id,reviewToken};
 const isApproved=`EXISTS(SELECT 1 FROM settings WHERE key=? AND json_extract(value,'$.reviewToken')=?)`;
 const commands=[
  stmt(`UPDATE settings SET value=? WHERE key=? AND json_extract(value,'$.revision')=? AND json_extract(value,'$.status')='pending' AND EXISTS(SELECT 1 FROM profiles WHERE id=? AND role='student')`,JSON.stringify(approved),applicationKey(userId),application.revision,userId),
  stmt(`UPDATE profiles SET role='teacher',teacher_id=?,profile_completed=1 WHERE id=? AND role='student' AND ${isApproved}`,teacherId,userId,applicationKey(userId),reviewToken)
 ];
 let profile;
 if(!target){profile=applicationProfile(application,teacherId);commands.push(stmt(`INSERT INTO settings(key,value) SELECT ?,? WHERE ${isApproved}`,'teacherRecord:'+teacherId,JSON.stringify(profile),applicationKey(userId),reviewToken));}
 commands.push(stmt(`INSERT INTO notifications(id,user_id,title,text,path,created_at) SELECT ?,?,?,?,?,? WHERE ${isApproved}`,'teacher-approved:'+reviewToken,userId,'강사 등록이 승인되었어요','강사 화면에서 프로필과 가능한 수업 시간을 설정해 주세요.','teacher',now,applicationKey(userId),reviewToken));
 const [updated]=await db.batch(commands);
 if((updated.meta?.changes??updated.changes)===0)fail('다른 운영자가 이미 처리했어요.',409);
 if(profile)registered.push(profile);
}
