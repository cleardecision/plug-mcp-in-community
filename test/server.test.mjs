import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const server=fileURLToPath(new URL('../server.mjs',import.meta.url));
test('MCP read-only tools and path restrictions',async()=>{
 const root=await mkdtemp(join(tmpdir(),'plug-community-'));
 try{
 await writeFile(join(root,'hello.txt'),'hello');
 await writeFile(join(root,'.secret'),'hidden');
 await mkdir(join(root,'data'));
 const requests=[{id:1,method:'initialize'},{method:'notifications/initialized'},{id:2,method:'tools/list'},...['hello.txt','.secret','../outside','data'].map((path,i)=>({id:i+3,method:'tools/call',params:{name:'read_file',arguments:{path}}})),{id:7,method:'tools/call',params:{name:'create_file',arguments:{path:'new.txt',content:'no'}}},{id:8,method:'tools/call',params:{name:'list_directory',arguments:{path:'.'}}}].map(r=>({jsonrpc:'2.0',...r}));
 const run=spawnSync(process.execPath,[server,root],{input:requests.map(JSON.stringify.bind(JSON)).join('\n')+'\n',encoding:'utf8',timeout:5000});
 assert.equal(run.status,0,run.stderr);
 const replies=Object.fromEntries(run.stdout.trim().split('\n').map(s=>{const r=JSON.parse(s);return [r.id,r.result]}));
 assert.deepEqual(replies[2].tools.map(t=>t.name),['list_directory','read_file']);
 assert.equal(replies[3].content[0].text,'hello');
 for(const id of [4,5,6,7])assert.equal(replies[id].isError,true);
 assert.deepEqual(JSON.parse(replies[8].content[0].text).entries.map(e=>e.name),['hello.txt']);
 }finally{await rm(root,{recursive:true,force:true});}
});
