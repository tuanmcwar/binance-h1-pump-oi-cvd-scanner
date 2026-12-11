import {cfg} from './config.js';
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
class APIError extends Error{constructor(message,status,code,retryAfter){super(message);Object.assign(this,{status,code,retryAfter});}}
async function call(url,{body,timeout=cfg.timeout}={}){
 const response=await fetch(url,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(timeout)});
 const data=await response.json().catch(()=>null);
 if(!response.ok||data?.ok===false||(typeof data?.code==='number'&&data.code<0)){
   throw new APIError(String(data?.msg??data?.description??'HTTP '+response.status).slice(0,300),response.status,data?.code??data?.error_code,Number(response.headers.get('retry-after')??data?.parameters?.retry_after??0));
 }
 if(data===null)throw Error('API không trả JSON');
 return data;
}
let nextAt=0,blockedUntil=0,banned=false,gate=Promise.resolve();
async function pace(){
 let release;
 const old=gate;gate=new Promise(r=>{release=r;});
 await old;
 try{
   if(banned)throw Error('Binance IP ban HTTP 418; dừng yêu cầu đến khi khởi động lại sau thời hạn ban');
   while(Math.max(nextAt,blockedUntil)>Date.now()){await sleep(Math.max(0,Math.max(nextAt,blockedUntil)-Date.now()));}
   if(banned)throw Error('Binance IP ban HTTP 418');
   nextAt=Date.now()+Math.ceil(1000/cfg.rps);
 } finally{release();}
}
export async function binance(path,params={}){
 const u=new URL(path,cfg.base);
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
 for(let i=0;;i++){
   await pace();
   try{return await call(u);}
   catch(e){
     if(e.status===418){banned=true;throw e;}
     if(e.status===429)blockedUntil=Math.max(blockedUntil,Date.now()+Math.max(60000,(e.retryAfter||0)*1000));
     if(i>=1||(e.status&&e.status<500&&e.status!==429))throw e;
     await sleep(500);
   }
 }
}
export async function serverTime(){
 const x=await binance('/fapi/v1/time');
 if(!Number.isSafeInteger(x.serverTime))throw Error('Server time không hợp lệ');return x.serverTime;
}
export async function symbols(){
 const x=await binance('/fapi/v1/exchangeInfo');
 if(!Array.isArray(x.symbols))throw Error('exchangeInfo không hợp lệ');
 return [...new Set(x.symbols.filter(s=>s.status==='TRADING'&&s.contractType==='PERPETUAL'&&s.quoteAsset==='USDT'&&s.marginAsset==='USDT').map(s=>s.symbol))];
}
export const klines=(symbol,start,baseline)=>binance('/fapi/v1/klines',{
 symbol,interval:'1h',startTime:start-baseline*3600000,endTime:start+3600000-1,limit:baseline+1});
export const oiHistory=(symbol,start)=>binance('/futures/data/openInterestHist',{
 symbol,period:'1h',startTime:start,endTime:start+3600000+1,limit:5});
export async function telegram(text,markup,{parseMode}={}){
 if(cfg.dry)return;
 const url='https://api.telegram.org/bot'+cfg.token+'/sendMessage';
 const body={chat_id:cfg.chat,text,...(parseMode?{parse_mode:parseMode}:{}),...(markup?{reply_markup:markup}:{})};
 try{await call(url,{body});}
 catch(e){if(e.status!==429)throw e;await sleep(Math.max(1,e.retryAfter||1)*1000);await call(url,{body});}
}
