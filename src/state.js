import {mkdir,readFile,writeFile,rename,open,unlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const dir=fileURLToPath(new URL('../data/',import.meta.url));
const path=dir+'sent.json',lockPath=dir+'scanner.lock';
let entries={},chain=Promise.resolve();
export async function init(){
 await mkdir(dir,{recursive:true});
 try{entries=JSON.parse(await readFile(path,'utf8'));if(!entries||typeof entries!=='object'||Array.isArray(entries))throw Error('invalid');}
 catch(e){if(e.code!=='ENOENT')throw Error('data/sent.json không hợp lệ; kiểm tra file để tránh gửi trùng.');}
}
export function wasSent(key){return Object.hasOwn(entries,key);}
export async function markSent(key,start){
 entries[key]=start;
 const cutoff=Date.now()-7*86400000;
 for(const k of Object.keys(entries))if(entries[k]<cutoff)delete entries[k];
 const write=async()=>{await writeFile(path+'.tmp',JSON.stringify(entries,null,2));await rename(path+'.tmp',path);};
 chain=chain.catch(()=>{}).then(write);await chain;
}
export async function lock(){
 await mkdir(dir,{recursive:true});
 for(let attempt=0;attempt<2;attempt++){
   try{
     const handle=await open(lockPath,'wx');
     await handle.writeFile(String(process.pid));await handle.close();
     return async()=>{await unlink(lockPath).catch(()=>{});};
   }catch(e){
     if(e.code!=='EEXIST')throw e;
     const pid=Number(await readFile(lockPath,'utf8'));
     if(!Number.isInteger(pid)||pid<=0)throw Error('Lock lỗi; kiểm tra không có tiến trình đang chạy trước khi xóa data/scanner.lock.');
     try{process.kill(pid,0);}
     catch(err){if(err.code==='ESRCH'){await unlink(lockPath);continue;}throw err;}
     throw Error('Scanner đã chạy (PID '+pid+'). Dừng instance cũ trước.');
   }
 }
 throw Error('Không lấy được lock');
}
