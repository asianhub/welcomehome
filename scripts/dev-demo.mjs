// Local-only, in-memory demo. Never deploy this development server.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {handleApi} from '../server/api.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
for(const name of fs.readdirSync(path.join(root,'drizzle')).filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync(path.join(root,'drizzle',name),'utf8'));
const DB={prepare(q){return {bind(...args){return {q,args,first:async()=>sql.prepare(q).get(...args)??null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>sql.prepare(q).run(...args)};}};},async batch(statements){sql.exec('BEGIN');try{const result=statements.map(s=>sql.prepare(s.q).run(...s.args));sql.exec('COMMIT');return result;}catch(error){sql.exec('ROLLBACK');throw error;}}};
const roles={student:'demo-student',teacher:'demo-teacher',admin:'demo-admin'};
const env={DB,ADMIN_EMAIL:'demo-admin@test.invalid'};
const headersFor=user=>({'content-type':'application/json',origin:'http://127.0.0.1','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@test.invalid'});
async function action(user,action,p={}){const response=await handleApi(new Request('http://127.0.0.1/api/action',{method:'POST',headers:headersFor(user),body:JSON.stringify({action,...p})}),env);const result=await response.json();if(!response.ok)throw Error(result.error);return result;}
for(const [role,user] of Object.entries(roles))await action(user,'profile.complete',{name:{student:'데모 학습자',teacher:'데모 강사',admin:'데모 운영자'}[role]});
for(const [id,name,culture,types] of [['demo-vi-a','데모 선생님 A','일상 · 여행 · 음식',['free','purpose','book']],['demo-vi-b','데모 선생님 B','문화 · 동화책',['free','book']]])sql.prepare('INSERT INTO settings VALUES (?,?)').run('teacherRecord:'+id,JSON.stringify({id,name,country:'베트남',lang:'vi',teachingLanguages:['vi'],types,level:['입문','초급','중급'],interests:['일상','문화'],culture,intro:'로컬 데모를 위한 가상의 강사 프로필입니다.',published:true,emoji:'👤',color:'mint'}));
await action(roles.admin,'member.role',{id:roles.teacher,role:'teacher',teacherId:'demo-vi-a'});
sql.prepare('INSERT INTO settings VALUES (?,?)').run('bookRecord:demo-book',JSON.stringify({id:'demo-book',title:'가상 동화책 · 함께 인사해요',subtitle:'공개 소스용 창작 샘플',lang:'vi',topic:'일상',level:'입문',scene:'table',color:'butter',summary:'실제 출간 도서와 관계없는 가상 책 소개입니다. 공개본에는 실제 표지·본문·PDF를 포함하지 않습니다.',published:true}));
const dateKR=date=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
const times=Array.from({length:7},(_,i)=>dateKR(new Date(Date.now()+(i+1)*86400000))).flatMap(date=>['10:00','10:30','11:00','11:30','14:00','14:30','15:00','15:30'].map(time=>({date,time})));
for(const teacher of ['demo-vi-a','demo-vi-b'])await action(roles.admin,'availability.blocks.save',{teacher,times});
const html=JSON.parse(fs.readFileSync(path.join(root,'app/client-html.ts'),'utf8').trim().replace(/^export default /,'').replace(/;$/,''));
const toolbar='<aside style="position:fixed;bottom:8px;left:8px;z-index:99999;background:#fff7d6;border:1px solid #c8ad4b;border-radius:10px;padding:8px 12px;font:14px sans-serif;max-width:95vw">가상 자료 전용 · 개인정보 입력 금지 · 역할 전환: <a href="/__demo/role/student">학습자</a> | <a href="/__demo/role/teacher">강사</a> | <a href="/__demo/role/admin">운영자</a></aside>';
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{try{
 const origin='http://127.0.0.1:'+server.address().port,url=new URL(req.url,origin);
 if(url.pathname.startsWith('/__demo/role/')){const role=url.pathname.split('/').at(-1);if(!roles[role]){res.writeHead(404);res.end();return;}res.writeHead(302,{'Set-Cookie':`welcome-demo-role=${role}; Path=/; HttpOnly; SameSite=Strict`,Location:'/#/'+(role==='student'?'':role)});res.end();return;}
 const role=/welcome-demo-role=(student|teacher|admin)(?:;|$)/.exec(req.headers.cookie||'')?.[1]||'student';
 if(url.pathname.startsWith('/api/')){
  if(req.method==='POST'&&req.headers.origin!==origin){res.writeHead(403);res.end('Local origin required');return;}
  const chunks=[];let bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>12000000){res.writeHead(413);res.end();return;}chunks.push(chunk);}
  // Caller-supplied identity headers are ignored. All identities here are local fixtures.
  const response=await handleApi(new Request(origin+url.pathname+url.search,{method:req.method,headers:{...headersFor(roles[role]),origin},...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}),env);
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
 }
 if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html.replace(/<body([^>]*)>/,'<body$1>'+toolbar));return;}
 const publicRoot=path.join(root,'public'),file=path.resolve(publicRoot,'.'+decodeURIComponent(url.pathname));
 if(!file.startsWith(publicRoot+path.sep)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(file));
 }catch(error){res.writeHead(404);res.end('Not found');}
});
const port=Number(process.env.DEMO_PORT||4173);server.listen(port,'127.0.0.1',()=>console.log(`Welcome Home local demo: http://127.0.0.1:${port}\nAll accounts and data are fictional, in memory, and discarded on exit. Ctrl+C to stop.`));
process.on('SIGINT',()=>server.close(()=>{sql.close();process.exit(0);}));
