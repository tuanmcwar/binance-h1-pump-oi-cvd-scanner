import {HOUR} from './config.js';
const numeric=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x));
export function getCandle(rows,start){
 if(!Array.isArray(rows))return null;
 const r=rows.find(x=>Array.isArray(x)&&Number(x[0])===start&&Number(x[6])===start+HOUR-1);
 if(!r||![r[1],r[4],r[7],r[10]].every(numeric))return null;
 const open=Number(r[1]),close=Number(r[4]),volume=Number(r[7]),buy=Number(r[10]);
 if(open<=0||close<=0||volume<0||buy<0||buy>volume+1e-8*Math.max(1,volume))return null;
 return {start,open,close,volume,buy:Math.min(buy,volume),delta:2*Math.min(buy,volume)-volume};
}
export function deltaVolumePercent(c){return c.volume>0?100*c.delta/c.volume:null;}
export function priceChange(c){return 100*(c.close-c.open)/c.open;}
export function cvdMetrics(rows,start,baseline){
 const current=getCandle(rows,start);
 if(!current)return null;
 let before=0,absSum=0;
 for(let i=baseline;i>=1;i--){
   const c=getCandle(rows,start-i*HOUR);if(!c)return null;
   before+=c.delta;absSum+=Math.abs(c.delta);
 }
 // Guard floating point cancellation; never divide by zero.
 if(Math.abs(before)<=Math.max(1e-9,absSum*1e-12))return {before,after:before+current.delta,delta:current.delta,change:null};
 return {before,after:before+current.delta,delta:current.delta,change:100*current.delta/Math.abs(before)};
}
export function oiMetrics(rows,start){
 if(!Array.isArray(rows))return null;
 function at(t){const x=rows.find(x=>Number(x?.timestamp)===t);return numeric(x?.sumOpenInterest)?Number(x.sumOpenInterest):null;}
 const before=at(start),after=at(start+HOUR);
 if(before===null||after===null||before<=0||after<0)return null;
 return {before,after,delta:after-before,change:100*(after-before)/before};
}
export function targetAt(now,delay){return Math.floor((now-delay)/HOUR)*HOUR-HOUR;}
