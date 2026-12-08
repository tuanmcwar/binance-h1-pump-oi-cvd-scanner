const e=process.env;
function n(k,d,min,max,int=false){
 const v=e[k]?.trim()?Number(e[k]):d;
 if(!Number.isFinite(v)||v<min||v>max||(int&&!Number.isInteger(v)))throw Error('Cấu hình không hợp lệ: '+k);
 return v;
}
function b(k,d){const v=(e[k]??String(d)).trim().toLowerCase();if(!['true','false'].includes(v))throw Error('Cấu hình không hợp lệ: '+k);return v==='true';}
const url=new URL(e.BINANCE_BASE_URL||'https://fapi.binance.com');
if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('BINANCE_BASE_URL không hợp lệ');
export const cfg={
 base:url.origin,token:(e.TELEGRAM_BOT_TOKEN||'').trim(),chat:(e.TELEGRAM_CHAT_ID||'').trim(),
 timezone:e.TIMEZONE||'Asia/Ho_Chi_Minh',
 price:n('PRICE_CHANGE_PERCENT',10,0,10000),oi:n('OI_CHANGE_PERCENT',10,0,10000),
 cvd1:n('CVD_CASE1_PERCENT',50,0,1000000),cvd2:n('CVD_CASE2_PERCENT',100,0,1000000),
 baseline:n('CVD_BASELINE_CANDLES',100,1,100,true),
 delay:n('SCAN_DELAY_SECONDS',30,0,3599,true)*1000,
 startup:b('SCAN_ON_START',true),concurrency:n('CONCURRENCY',8,1,20,true),
 rps:n('REQUESTS_PER_SECOND',8,1,10,true),timeout:n('HTTP_TIMEOUT_MS',15000,1000,60000,true),
 passes:n('RETRY_PASSES',3,1,5,true),retryDelay:n('RETRY_DELAY_SECONDS',20,1,120,true)*1000,
 dry:b('DRY_RUN',false)
};
new Intl.DateTimeFormat('en-GB',{timeZone:cfg.timezone});
export const HOUR=3600000;
