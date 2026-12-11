import {cfg,HOUR} from './config.js';
import {symbols,klines,oiHistory,telegram,sleep} from './api.js';
import {getCandle,deltaVolumePercent,priceChange,cvdMetrics,oiMetrics} from './metrics.js';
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
 const stats={price:0,matched:0,alerts:0,duplicate:0};
 let pending=all,sendQueue=[],results=new Map();
 for(let pass=1;pass<=cfg.passes&&pending.length;pass++){
  const r=await pool(pending,async symbol=>{
   try{
    const rows=await klines(symbol,start,cfg.baseline);
    const c=getCandle(rows,start);
    if(!c)return {symbol,retry:'Thiếu nến đúng giờ'};
    const price=priceChange(c);
    if(price-cfg.price<=1e-9)return {symbol};
    const deltaRatio=deltaVolumePercent(c);
    if(deltaRatio===null||Math.abs(deltaRatio)<cfg.deltaVolume)return {symbol,price:true};
    const cvd=cvdMetrics(rows,start,cfg.baseline);
    const oi=oiMetrics(await oiHistory(symbol,start).catch(()=>null),start);
    return {symbol,price:true,match:{symbol,start,c,price,oi,cvd}};
   }catch(e){return {symbol,retry:String(e.message).slice(0,160)};}
  });
  for(const x of r)results.set(x.symbol,x);
  pending=r.filter(x=>x.retry).map(x=>x.symbol);
  if(pending.length&&pass<cfg.passes){console.log('[RETRY]',pending.length,'coin sau',cfg.retryDelay/1000,'giây');await sleep(cfg.retryDelay);}
 }
 for(const x of results.values()){
  if(x.price)stats.price++;
  if(x.match){stats.matched++;sendQueue.push(x.match);}
 }
 sendQueue.sort((a,b)=>b.price-a.price);
 for(const r of sendQueue){
  const key=cfg.chat+'|'+r.symbol+'|'+start;
  if(!cfg.dry&&wasSent(key)){stats.duplicate++;continue;}
  console.log(report(r));
  if(cfg.dry)continue;
  try{
    await telegram(report(r,{html:true}),buttons(r.symbol),{parseMode:'HTML'});
    // Persist only after Telegram acknowledges.
    await markSent(key,start);stats.alerts++;
  }catch(e){console.error('[SEND ERROR]',r.symbol,e.message);}
  await sleep(1100);
 }
 console.log('[DONE]',JSON.stringify({...stats,unavailable:pending.length}));
 if(pending.length)console.warn('[UNAVAILABLE]',pending.slice(0,20).map(s=>s+': '+results.get(s).retry).join(' | '));
}
