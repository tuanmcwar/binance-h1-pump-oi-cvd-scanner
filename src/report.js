import {cfg,HOUR} from './config.js';
const fmt=(v,d=2)=>v.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
const compact=v=>{const a=Math.abs(v),[div,s]=a>=1e9?[1e9,'B']:a>=1e6?[1e6,'M']:a>=1e3?[1e3,'K']:[1,''];return (v<0?'-':v>0?'+':'')+fmt(a/div)+s;};
const pct=v=>!Number.isFinite(v)?'N/A':(v>0?'+':'')+fmt(v)+'%';
export const stamp=t=>new Intl.DateTimeFormat('en-GB',{timeZone:cfg.timezone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(t);
export function report({symbol,start,c,price,oi,cvd,cases}){
 const buy=c.volume>0?c.buy/c.volume*100:null;
 const deltaRatio=c.volume>0?c.delta/c.volume*100:null;
 return ['🚀 BINANCE FUTURES H1 PUMP ALERT','━━━━━━━━━━━━━━━━━━','🪙 '+symbol+'.P','🕒 '+stamp(start)+' → '+stamp(start+HOUR),'✅ Nến H1 đã đóng',
 '✅ '+(cases.length===2?'Trường hợp 1 + 2':'Trường hợp '+cases[0]),'',
 '📈 Price Change: '+pct(price),'📊 OI Change: '+pct(oi?.change),'💰 CVD Change: '+pct(cvd.change),'',
 'Giá Close: '+c.close,
 'Volume Delta H1: '+compact(c.delta).replace(/^\+/,'')+' USDT',
 'Volume H1: '+compact(c.volume).replace(/^\+/,'')+' USDT',
 'Taker Buy: '+(buy===null?'N/A':fmt(buy)+'%')+' || Sell: '+(buy===null?'N/A':fmt(100-buy)+'%'),
 'Delta / Volume: '+pct(deltaRatio),'━━━━━━━━━━━━━━━━━━'].join('\n');
}
export const buttons=s=>({inline_keyboard:[[{text:'📋 Copy Coin',copy_text:{text:s}},{text:'📋 Copy Coin.P',copy_text:{text:s+'.P'}}]]});
