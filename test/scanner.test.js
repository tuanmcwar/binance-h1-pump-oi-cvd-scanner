import test from 'node:test';
import assert from 'node:assert/strict';
process.env.DRY_RUN='true';process.env.CVD_BASELINE_CANDLES='2';
process.env.REQUESTS_PER_SECOND='10';process.env.RETRY_PASSES='1';
const {scan}=await import('../src/scanner.js');
const {HOUR}=await import('../src/config.js');
test('mock API full scan: price, CVD then OI, no Telegram in dry run',async()=>{
 const t=Date.UTC(2026,11,8,6),calls=[],logs=[];
 const originalFetch=globalThis.fetch,originalLog=console.log;
 const row=(time,delta,close=100)=>[time,'100','120','99',String(close),'10',time+HOUR-1,'1000',50,'5',String((1000+delta)/2),'0'];
 globalThis.fetch=async url=>{
  const u=new URL(url);calls.push(u);const symbol=u.searchParams.get('symbol');
  let data;
  if(u.pathname==='/fapi/v1/exchangeInfo')data={symbols:['TH1USDT','TH2USDT','BOTHUSDT','MISSINGUSDT','LOWUSDT','OIUSDT','CVDUSDT'].map(symbol=>({symbol,status:'TRADING',contractType:'PERPETUAL',quoteAsset:'USDT',marginAsset:'USDT'}))};
  else if(u.pathname==='/fapi/v1/klines')data=[row(t-2*HOUR,100),row(t-HOUR,100),row(t,symbol==='CVDUSDT'?100:['TH2USDT','BOTHUSDT','MISSINGUSDT'].includes(symbol)?240:150,symbol==='LOWUSDT'?105:112),row(t+HOUR,100,130)];
  else if(u.pathname==='/futures/data/openInterestHist')data=symbol==='MISSINGUSDT'?[]:[{timestamp:t,sumOpenInterest:'100'},{timestamp:t+HOUR,sumOpenInterest:symbol==='OIUSDT'?'105':symbol==='TH2USDT'?'90':'120'}];
  else throw Error('Unexpected call '+u.pathname);
  return new Response(JSON.stringify(data));
 };
 console.log=(...args)=>logs.push(args.join(' '));
 try{await scan(t);}finally{globalThis.fetch=originalFetch;console.log=originalLog;}
 const alerts=logs.filter(x=>x.startsWith('🚀'));
 assert.equal(alerts.length,4);
 const by=s=>alerts.find(x=>x.includes(s+'.P'));
 assert.match(by('TH1USDT'),/Trường hợp 1\n/);
 assert.match(by('TH2USDT'),/Trường hợp 2\n/);
 assert.match(by('TH2USDT'),/OI Change: -10.00%/);
 assert.match(by('BOTHUSDT'),/Trường hợp 1 \+ 2/);
 assert.match(by('MISSINGUSDT'),/OI Change: N\/A/);
 assert.match(by('TH1USDT'),/Taker Buy: 57.50% \|\| Sell: 42.50%/);
 assert.match(by('TH1USDT'),/Delta \/ Volume: \+15.00%/);
 assert.doesNotMatch(by('TH1USDT'),/Giá Open|OI Delta|CVD trước|CVD sau/);
 assert.deepEqual(calls.filter(u=>u.pathname.includes('openInterestHist')).map(u=>u.searchParams.get('symbol')).sort(),['BOTHUSDT','MISSINGUSDT','OIUSDT','TH1USDT','TH2USDT']);
 assert.ok(!calls.some(u=>u.hostname==='api.telegram.org'));
});
