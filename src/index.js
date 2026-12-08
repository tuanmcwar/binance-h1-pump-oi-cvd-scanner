import {cfg,HOUR} from './config.js';
import {serverTime,sleep} from './api.js';
import {targetAt} from './metrics.js';
import {scan} from './scanner.js';
import {stamp} from './report.js';
import {init,lock} from './state.js';
const once=process.argv.includes('--once');
if(!cfg.dry&&(!/^\d+:[\w-]+$/.test(cfg.token)||!/^(-?\d+|@[A-Za-z0-9_]+)$/.test(cfg.chat)))throw Error('Điền TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID trong .env (hoặc DRY_RUN=true)');
let release,stop=false;
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{stop=true;});
async function wait(ms){while(ms>0&&!stop){const n=Math.min(ms,1000);await sleep(n);ms-=n;}}
try{
 release=await lock();await init();
 console.log('🟢 H1 Pump + OI + CVD Scanner | '+(cfg.dry?'DRY RUN':'TELEGRAM')+' | closed candles only');
 console.log('TH1: Price > '+cfg.price+'% | OI > '+cfg.oi+'% | CVD > '+cfg.cvd1+'%');
 console.log('TH2: Price > '+cfg.price+'% | OI bất kỳ | CVD > '+cfg.cvd2+'% | '+cfg.baseline+' nến baseline');
 let last=null;
 while(!stop){
  try{
   const now=await serverTime(), localNow=Date.now();
   const start=targetAt(now,cfg.delay);
   if(last===null&&!cfg.startup&&!once){last=start;}
   if(start!==last){
    await scan(start);last=start;
    if(once)break;
   }else if(once)break;
   const next=start+2*HOUR+cfg.delay;
   console.log('[NEXT]',stamp(next));
   await wait(Math.max(1000,next-now-(Date.now()-localNow)));
  }catch(e){
   console.error('[ERROR]',e.message);
   if(once){process.exitCode=1;break;}
   await wait(30000);
  }
 }
}catch(e){console.error('[FATAL]',e.message);process.exitCode=1;}
finally{if(release)await release();}
