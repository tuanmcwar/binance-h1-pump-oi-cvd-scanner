import test from 'node:test';
import assert from 'node:assert/strict';
process.env.DRY_RUN='true';
process.env.CVD_BASELINE_CANDLES='2';
process.env.REQUESTS_PER_SECOND='10';
process.env.RETRY_PASSES='1';
const {scan}=await import('../src/scanner.js');
const {report}=await import('../src/report.js');
const {HOUR}=await import('../src/config.js');

test('scan requires price above 10% and absolute delta at least 5%',async()=>{
 const t=Date.UTC(2026,11,8,6),calls=[],logs=[];
 const originalFetch=globalThis.fetch,originalLog=console.log;
 const row=(time,delta,close=100)=>[time,'100','120','99',String(close),'10',time+HOUR-1,'1000',50,'5',String((1000+delta)/2),'0'];
 const scenarios={
  MATCHUSDT:[60,112],
  MISSINGUSDT:[51,112],
  EDGEDELTAUSDT:[50,112],
  NEGATIVEUSDT:[-51,112],
  NEGEDGEUSDT:[-50,112],
  NEGBELOWUSDT:[-49,112],
  EDGEPRICEUSDT:[150,110],
  BELOWUSDT:[49,112]
 };
 globalThis.fetch=async url=>{
  const u=new URL(url);
  calls.push(u);
  const symbol=u.searchParams.get('symbol');
  let data;
  if(u.pathname==='/fapi/v1/exchangeInfo'){
   data={symbols:Object.keys(scenarios).map(symbol=>({symbol,status:'TRADING',contractType:'PERPETUAL',quoteAsset:'USDT',marginAsset:'USDT'}))};
  }else if(u.pathname==='/fapi/v1/klines'){
   const [delta,close]=scenarios[symbol];
   data=[row(t,delta,close),row(t+HOUR,900,130)];
   if(symbol!=='MISSINGUSDT')data.unshift(row(t-2*HOUR,10),row(t-HOUR,10));
  }else if(u.pathname==='/futures/data/openInterestHist'){
   data=symbol==='MISSINGUSDT'?[]:[{timestamp:t,sumOpenInterest:'100'},{timestamp:t+HOUR,sumOpenInterest:'90'}];
  }else throw Error('Unexpected call '+u.pathname);
  return new Response(JSON.stringify(data));
 };
 console.log=(...args)=>logs.push(args.join(' '));
 try{await scan(t);}finally{globalThis.fetch=originalFetch;console.log=originalLog;}
 const alerts=logs.filter(x=>x.startsWith('🚀'));
 assert.equal(alerts.length,5);
 const by=s=>alerts.find(x=>x.includes(s+'.P'));
 assert.match(by('MATCHUSDT'),/❌ OI Change: -10.00%/);
 assert.match(by('MATCHUSDT'),/Delta \/ Volume: \+6.00% 【⭐】\n/);
 assert.ok(by('NEGATIVEUSDT').includes('Delta / Volume: -5.10%'));
 assert.ok(by('NEGEDGEUSDT').includes('Delta / Volume: -5.00%'));
 assert.ok(!by('NEGBELOWUSDT'));
 assert.match(by('MISSINGUSDT'),/❌ OI Change: N\/A/);
 assert.match(by('MISSINGUSDT'),/❌ CVD Change: N\/A/);
 assert.deepEqual(calls.filter(u=>u.pathname.includes('openInterestHist')).map(u=>u.searchParams.get('symbol')).sort(),['EDGEDELTAUSDT','MATCHUSDT','MISSINGUSDT','NEGATIVEUSDT','NEGEDGEUSDT']);
 assert.ok(!calls.some(u=>u.hostname==='api.telegram.org'));
});

test('Telegram bolds only metrics strictly above 10%',()=>{
 const alert={
  symbol:'TEST&USDT',start:Date.UTC(2026,11,8,6),
  c:{close:112,volume:1000,buy:530,delta:60},
  price:12,oi:{change:10},cvd:{change:11.18}
 };
 const html=report(alert,{html:true});
 assert.ok(html.includes('TEST&amp;USDT.P'));
 assert.ok(html.includes('<b>✅ Price Change: +12.00%</b>'));
 assert.ok(html.includes('\n❌ OI Change: +10.00%\n'));
 assert.ok(html.includes('<b>✅ CVD Change: +11.18%</b>'));
 assert.ok(!report(alert).includes('<b>'));
});

test('report formats taker dominance, delta stars and separator',()=>{
 const data={symbol:'TESTUSDT',start:Date.UTC(2026,11,8,6),price:12};
 const scenarios=[
  [520,'52.00% || Sell: 48.00%','+4.00%'],
  [525,'<b>52.50%</b> ﹙🚀﹚ || Sell: 47.50%','+5.00%'],
  [550,'<b>55.00%</b> ﹙🚀﹚ || Sell: 45.00%','+10.00% 【⭐】'],
  [560,'<b>56.00%</b> ﹙🚀﹚ || Sell: 44.00%','+12.00% 【⭐⭐⭐⭐⭐】'],
  [480,'48.00% || Sell: 52.00%','-4.00%'],
  [470,'47.00% || Sell: <b>53.00%</b> ﹙🔻﹚','-6.00%']
 ];
 for(const [buy,taker,delta] of scenarios){
  const html=report({...data,c:{close:112,volume:1000,buy,delta:2*buy-1000}},{html:true});
  assert.ok(html.includes('Volume H1: 1.00K USDT\n⏬⏬⏬⏬⏬⏬⏬⏬⏬⏬\nTaker Buy: '+taker+'\n<b>Delta / Volume: '+delta+'</b>'));
 }
});
