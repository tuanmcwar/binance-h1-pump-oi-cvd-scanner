import {cfg,HOUR} from './config.js';
import {symbols,klines,oiHistory,telegram,sleep} from './api.js';
import {getCandle,priceChange,cvdMetrics,oiMetrics,matchingCases,isCvdCandidate} from './metrics.js';
import {report,buttons,stamp} from './report.js';
import {wasSent,markSent} from './state.js';
async function pool(items,fn){
 let i=0;const out=[];
 await Promise.all(Array.from({length:Math.min(cfg.concurrency,items.length)},async()=>{
  while(i<items.length){const item=items[i++];out.push(await fn(item));}
 }));return out;
}
export async function scan(start){
 const all=await symbols();
 console.log('[SCAN]',stamp(start),'→',stamp(start+HOUR),'|',all.length,'USDT Perpetual');
 const stats={price:0,cvd:0,matched:0,alerts:0,duplicate:0,noBaseline:0};
 let pending=all,sendQueue=[],results=new Map();
 for(let pass=1;pass<=cfg.passes&&pending.length;pass++){
  const r=await pool(pending,async symbol=>{
   try{
    const rows=await klines(symbol,start,cfg.baseline);
    const c=getCandle(rows,start);
    if(!c)return {symbol,retry:'Thiếu nến đúng giờ'};
    const price=priceChange(c);
    if(price-cfg.price<=1e-9)return {symbol};
    const cvd=cvdMetrics(rows,start,cfg.baseline);
    if(cvd===null)return {symbol,price:true,noBaseline:true};
    if(!isCvdCandidate(cvd.change,cfg))return {symbol,price:true};
    let oi=null,oiError=null;
    try{oi=oiMetrics(await oiHistory(symbol,start),start);}
    catch(e){oiError=String(e.message).slice(0,160);}
    const cases=matchingCases(price,oi?.change,cvd.change,cfg);
    if(!oi){
     // TH2 is independent of OI. Retry for display, then alert even if unavailable.
     const retry=oiError||'Thiếu OI ở mốc đóng/mở';
     if(pass<cfg.passes||!cases.length)return {symbol,retry,price:true,cvd:true};
    }
    if(!cases.length)return {symbol,price:true,cvd:true};
    return {symbol,price:true,cvd:true,match:{symbol,start,c,price,oi,cvd,cases}};
   }catch(e){return {symbol,retry:String(e.message).slice(0,160)};}
  });
  for(const x of r)results.set(x.symbol,x);
  pending=r.filter(x=>x.retry).map(x=>x.symbol);
  if(pending.length&&pass<cfg.passes){console.log('[RETRY]',pending.length,'coin sau',cfg.retryDelay/1000,'giây');await sleep(cfg.retryDelay);}
 }
 for(const x of results.values()){
  if(x.price)stats.price++;if(x.cvd)stats.cvd++;if(x.noBaseline)stats.noBaseline++;
  if(x.match){stats.matched++;sendQueue.push(x.match);}
 }
 sendQueue.sort((a,b)=>b.price-a.price);
 for(const r of sendQueue){
  const key=cfg.chat+'|'+r.symbol+'|'+start;
  if(!cfg.dry&&wasSent(key)){stats.duplicate++;continue;}
  const msg=report(r);
  console.log(msg);
  if(cfg.dry)continue;
  try{
    await telegram(msg,buttons(r.symbol));
    // Persist only after Telegram acknowledges.
    await markSent(key,start);stats.alerts++;
  }catch(e){console.error('[SEND ERROR]',r.symbol,e.message);}
  await sleep(1100);
 }
 console.log('[DONE]',JSON.stringify({...stats,unavailable:pending.length}));
 if(pending.length)console.warn('[UNAVAILABLE]',pending.slice(0,20).map(s=>s+': '+results.get(s).retry).join(' | '));
}
