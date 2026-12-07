import {createInterface} from 'node:readline';
import {realpath,lstat,open,opendir} from 'node:fs/promises';
import {resolve,relative,isAbsolute,join,sep} from 'node:path';
const root=await realpath(process.argv[2]);let initialized=false;
const schema=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const pathProperty={type:'string',description:'Chemin relatif au dossier autorisé. Utiliser . pour sa racine.'};
const tools=[
 {name:'list_directory',description:'Liste les fichiers et sous-dossiers du dossier autorisé, sans récursion. Utiliser path="." pour découvrir le projet.',inputSchema:schema({path:pathProperty}),annotations:{readOnlyHint:true}},
 {name:'read_file',description:'Lit un fichier texte UTF-8 du dossier autorisé, maximum 128 Kio.',inputSchema:schema({path:pathProperty}),annotations:{readOnlyHint:true}}
];
function blocked(part){return /^\./.test(part)||['node_modules','data'].includes(part.toLowerCase())||/\.(pem|key|pfx|p12)$/i.test(part);}
async function checked(path){
 if(typeof path!=='string'||!path||path.includes('\0')||isAbsolute(path)||path.includes(':'))throw new Error('Chemin relatif requis');
 const target=resolve(root,path),rel=relative(root,target);
 if(rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel))throw new Error('Chemin hors du dossier autorisé');
 const parts=rel.split(sep).filter(Boolean);if(parts.some(blocked))throw new Error('Chemin privé ou interne refusé');
 let cursor=root;for(let i=0;i<parts.length;i++){cursor=join(cursor,parts[i]);const s=await lstat(cursor);if(s.isSymbolicLink())throw new Error('Liens symboliques et jonctions refusés');}
 const verified=await realpath(target);const verifiedRel=relative(root,verified);
 if(verifiedRel==='..'||verifiedRel.startsWith('..'+sep)||isAbsolute(verifiedRel))throw new Error('Chemin réel hors périmètre');
 return target;
}
async function call(name,args){
 if(!args||typeof args!=='object'||Array.isArray(args)||typeof args.path!=='string')throw new Error('Arguments invalides');
 const definition=tools.find(t=>t.name===name);if(!definition)throw new Error('Outil inconnu');
 if(Object.keys(args).some(k=>!Object.hasOwn(definition.inputSchema.properties,k)))throw new Error('Argument inconnu');
 const target=await checked(args.path);
 if(name==='list_directory'){const entries=[];const directory=await opendir(target);for await(const entry of directory){if(blocked(entry.name)||entry.isSymbolicLink())continue;entries.push({name:entry.name,type:entry.isDirectory()?'directory':'file'});if(entries.length>=500)break;}return JSON.stringify({entries,limit:500});}
 if(name==='read_file'){if(!(await lstat(target)).isFile())throw new Error('Fichier non régulier');const file=await open(target,'r');try{const s=await file.stat();if(!s.isFile()||s.size>131072)throw new Error('Fichier non régulier ou supérieur à 128 Kio');const buffer=Buffer.alloc(131073);const {bytesRead}=await file.read(buffer,0,buffer.length,0);if(bytesRead>131072||buffer.subarray(0,bytesRead).includes(0))throw new Error('Fichier trop volumineux ou binaire');return buffer.subarray(0,bytesRead).toString('utf8');}finally{await file.close();}}
 throw new Error('Outil inconnu');
}
const lines=createInterface({input:process.stdin,crlfDelay:Infinity});
for await(const line of lines){
 let request;try{request=JSON.parse(line);}catch{continue;}
 const reply=result=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:request.id,result})+'\n');
 if(request.method==='notifications/initialized'){initialized=true;continue;}
 if(request.id===undefined)continue;
 try{
  if(request.method==='initialize'){reply({protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'plug-mcp-in-filesystem',version:'0.1.0'}});continue;}
  if(request.method==='ping'){reply({});continue;}
  if(!initialized)throw new Error('Initialisation requise');
  if(request.method==='tools/list'){reply({tools});continue;}
  if(request.method==='tools/call'){try{reply({content:[{type:'text',text:await call(request.params.name,request.params.arguments)}]});}catch(e){reply({isError:true,content:[{type:'text',text:e.message}]});}continue;}
  throw new Error('Méthode non prise en charge');
 }catch(e){process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:request.id,error:{code:-32601,message:e.message}})+'\n');}
}
