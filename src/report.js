import {cfg,HOUR} from './config.js';
import {deltaVolumePercent} from './metrics.js';
const fmt=(v,d=2)=>v.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
const compact=v=>{const a=Math.abs(v),[div,s]=a>=1e9?[1e9,'B']:a>=1e6?[1e6,'M']:a>=1e3?[1e3,'K']:[1,''];return (v<0?'-':v>0?'+':'')+fmt(a/div)+s;};
const pct=v=>!Number.isFinite(v)?'N/A':(v>0?'+':'')+fmt(v)+'%';
export const stamp=t=>new Intl.DateTimeFormat('en-GB',{timeZone:cfg.timezone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(t);
const escapeHtml=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function metricLine(label,value,html){
 const passed=Number.isFinite(value)&&value>10;
 const line=(passed?'✅ ':'❌ ')+label+': '+pct(value);
 return html&&passed?'<b>'+line+'</b>':line;
}
function takerShare(value,mark,html){
 if(value===null)return 'N/A';
 const share=fmt(value)+'%';
 if(value<=52)return share;
 return (html?'<b>'+share+'</b>':share)+' '+mark;
}
export function report({symbol,start,c,price,oi,cvd},{html=false}={}){
 const displaySymbol=html?escapeHtml(symbol):symbol;
 const buy=c.volume>0?c.buy/c.volume*100:null;
 const sell=buy===null?null:100-buy;
 const deltaRatio=deltaVolumePercent(c);
 const stars=deltaRatio>10?' 【⭐⭐⭐⭐⭐】':deltaRatio>5?' 【⭐】':'';
 const deltaLine='Delta / Volume: '+pct(deltaRatio)+stars;
 return ['🚀 BINANCE FUTURES H1 PUMP ALERT','━━━━━━━━━━━━━━━━━━','🪙 '+displaySymbol+'.P','🕒 '+stamp(start)+' → '+stamp(start+HOUR),'✅ Nến H1 đã đóng',
 '',
 metricLine('Price Change',price,html),metricLine('OI Change',oi?.change,html),metricLine('CVD Change',cvd?.change,html),'',
 'Giá Close: '+c.close,
 'Volume Delta H1: '+compact(c.delta).replace(/^\+/,'')+' USDT',
 'Volume H1: '+compact(c.volume).replace(/^\+/,'')+' USDT',
 '⏬⏬⏬⏬⏬⏬⏬⏬⏬⏬',
 'Taker Buy: '+takerShare(buy,'﹙🚀﹚',html)+' || Sell: '+takerShare(sell,'﹙🔻﹚',html),
 html?'<b>'+deltaLine+'</b>':deltaLine,'━━━━━━━━━━━━━━━━━━'].join('\n');
}
export const buttons=s=>({inline_keyboard:[[{text:'📋 Copy Coin',copy_text:{text:s}},{text:'📋 Copy Coin.P',copy_text:{text:s+'.P'}}]]});
