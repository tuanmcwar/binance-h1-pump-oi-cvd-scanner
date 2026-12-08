import test from 'node:test';
import assert from 'node:assert/strict';
import {HOUR} from '../src/config.js';
import {getCandle,priceChange,cvdMetrics,oiMetrics,matchingCases,isCvdCandidate,targetAt} from '../src/metrics.js';
const t=Date.UTC(2026,11,8,6);
const row=(time,delta=100,open=100,close=112,volume=1000)=>[time,String(open),'120','99',String(close),'10',time+HOUR-1,String(volume),50,'5',String((volume+delta)/2),'0'];
const config={price:10,oi:10,cvd1:50,cvd2:100};
test('only exact closed H1 candle, price',()=>{
 assert.equal(priceChange(getCandle([row(t-HOUR),row(t),row(t+HOUR)],t)),12);
 assert.equal(getCandle([row(t+HOUR)],t),null);
 const bad=row(t);bad[6]--;assert.equal(getCandle([bad],t),null);
});
test('anchored CVD same 20 candles, not rolling shift',()=>{
 const rows=Array.from({length:20},(_,i)=>row(t-(20-i)*HOUR));
 rows.push(row(t,400),row(t+HOUR,900));
 assert.deepEqual(cvdMetrics(rows,t,20),{before:2000,after:2400,delta:400,change:20});
 assert.equal(cvdMetrics(rows.slice(1),t,20),null);
});
test('negative CVD baseline and zero',()=>{
 assert.deepEqual(cvdMetrics([row(t-HOUR,-100),row(t,20)],t,1),{before:-100,after:-80,delta:20,change:20});
 assert.equal(cvdMetrics([row(t-HOUR,0),row(t,100)],t,1).change,null);
 assert.equal(cvdMetrics([row(t-HOUR,100),row(t,-20)],t,1).change,-20);
});
test('OI quantity exact open & close boundary, not USDT value',()=>{
 const data=[{timestamp:t,sumOpenInterest:'1000',sumOpenInterestValue:'9000'},{timestamp:t+HOUR,sumOpenInterest:'1150',sumOpenInterestValue:'30000'},{timestamp:t+2*HOUR,sumOpenInterest:'999'}];
 assert.deepEqual(oiMetrics(data,t),{before:1000,after:1150,delta:150,change:15});
 assert.equal(oiMetrics([data[0],{...data[1],timestamp:t+HOUR-1}],t),null);
});
test('strict thresholds and two independent cases (including OI N/A)',()=>{
 const scenarios=[
  [10,20,200,[]],[11,10,50,[]],[11,11,50,[]],[11,10,100,[]],
  [11,11,50.01,[1]],[11,11,100,[1]],[11,11,100.01,[1,2]],
  [11,-15,100.01,[2]],[11,0,150,[2]],[11,null,150,[2]],
  [11,null,75,[]],[11,11,null,[]],[11,11,-200,[]]
 ];
 for(const [price,oi,cvd,want] of scenarios)assert.deepEqual(matchingCases(price,oi,cvd,config),want);
 assert.equal(isCvdCandidate(50,config),false);
 assert.equal(isCvdCandidate(50.01,config),true);
});
test('hour schedule with 30 second delay',()=>{
 assert.equal(targetAt(t+HOUR+29999,30000),t-HOUR);
 assert.equal(targetAt(t+HOUR+30000,30000),t);
});

test('100 prior closed candles plus target, default config supports 100',()=>{
 const rows=Array.from({length:100},(_,i)=>row(t-(100-i)*HOUR));
 rows.push(row(t,1000),row(t+HOUR,900));
 assert.deepEqual(cvdMetrics(rows,t,100),{before:10000,after:11000,delta:1000,change:10});
 assert.equal(cvdMetrics(rows.slice(1),t,100),null);
});
