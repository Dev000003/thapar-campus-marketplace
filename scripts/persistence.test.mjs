import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
test('profile data survives a full database close and process restart',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'campus-persist-'));
 const run=code=>execFileSync(process.execPath,['--input-type=module','-e',`import {database,action} from './lib/classroom-db.mjs'; ${code}; await (await database()).close()`],{env:{...process.env,CLASSROOM_DB_DIR:dir},encoding:'utf8'});
 try {
 run(`await action(1,'profile',{full_name:'Persistent Student',hostel_code:'D'})`);
 const output=run(`console.log(JSON.stringify((await action(1,'snapshot')).account))`);
 assert.equal(JSON.parse(output).full_name,'Persistent Student');
 assert.equal(JSON.parse(output).hostel_code,'D');
 }finally{await rm(dir,{recursive:true,force:true})}
});
