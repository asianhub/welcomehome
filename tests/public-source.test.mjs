import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {officialPeople} from '../public/official-content.js';
test('public archive omits actual video identities, hosting IDs and live data while retaining full roles',()=>{
 assert.deepEqual(officialPeople,[]);
 const hosting=JSON.parse(fs.readFileSync(new URL('../.openai/hosting.json',import.meta.url),'utf8'));
 assert.deepEqual(hosting,{d1:'DB',r2:'BUCKET'});
 const demo=fs.readFileSync(new URL('../scripts/dev-demo.mjs',import.meta.url),'utf8');
 assert.match(demo,/:memory:/);assert.match(demo,/가상 자료 전용/);assert.match(demo,/demo-student/);assert.match(demo,/demo-teacher/);assert.match(demo,/demo-admin/);
 for(const name of ['server/api.mjs','server/teacher-applications.mjs','public/admin-teacher-picker.js','public/teacher-calendar.js'])assert.ok(fs.existsSync(new URL('../'+name,import.meta.url)));
 for(const name of ['.git','.env','.dev.vars','.wrangler','node_modules'])assert.equal(fs.existsSync(new URL('../'+name,import.meta.url)),false,name);
});
