const $=id=>document.getElementById(id);
const API='https://liraty.com/api/v1';
const REFRESH_MS=5*60*1000;
const OLD_FACTOR=100;
const names={USD:'الدولار الأمريكي',EUR:'اليورو',TRY:'الليرة التركية',SAR:'الريال السعودي',AED:'الدرهم الإماراتي',GBP:'الجنيه الإسترليني',EGP:'الجنيه المصري',JOD:'الدينار الأردني',KWD:'الدينار الكويتي',QAR:'الريال القطري',BHD:'الدينار البحريني',OMR:'الريال العُماني',IQD:'الدينار العراقي',LBP:'الليرة اللبنانية',CNY:'اليوان الصيني',CHF:'الفرنك السويسري',CAD:'الدولار الكندي',AUD:'الدولار الأسترالي',JPY:'الين الياباني'};
let latest=null,gold=null,lastFetch=0,nextTick=null,marketTrend={usd:null,gold:null};
const fmt=n=>Number(n).toLocaleString('ar',{maximumFractionDigits:2});
const safeNum=n=>Number.isFinite(Number(n))?Number(n):0;
function percentMove(oldValue,newValue){
 const a=Number(oldValue),b=Number(newValue);
 if(!Number.isFinite(a)||!Number.isFinite(b)||a===0)return null;
 return ((b-a)/a)*100;
}
function trendMarkup(value){
 if(value===null||value===undefined||!Number.isFinite(Number(value)))return '<span class="trend unavailable">بانتظار مقارنة تحديثين</span>';
 const n=Number(value);
 if(n>0)return '<span class="trend up">▲ ارتفاع '+fmt(Math.abs(n))+'%</span>';
 if(n<0)return '<span class="trend down">▼ انخفاض '+fmt(Math.abs(n))+'%</span>';
 return '<span class="trend flat">● ثابت 0.00%</span>';
}
function setStatus(message,error=false){$('updatedAt').textContent=message;$('liveStatus').classList.toggle('error',error)}
function city(){return $('citySelect').value}
async function getJSON(url){const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw new Error('HTTP '+res.status);return res.json()}
function saveSnapshot(){try{localStorage.setItem('muhawilLiveSnapshot',JSON.stringify({latest,gold,lastFetch,city:city(),marketTrend}))}catch(e){}}
function loadSnapshot(){try{const x=JSON.parse(localStorage.getItem('muhawilLiveSnapshot')||'null');if(x&&x.latest){latest=x.latest;gold=x.gold;lastFetch=x.lastFetch||0;marketTrend=x.marketTrend||{usd:null,gold:null};renderAll();setStatus('آخر بيانات محفوظة: '+new Date(lastFetch).toLocaleString('ar')+' — قد لا تكون حديثة',true)}}catch(e){}}
async function refreshPrices(){
  $('refreshBtn').disabled=true;$('refreshBtn').classList.add('spinning');setStatus('جارٍ تحديث الأسعار...');
  try{
    const c=encodeURIComponent(city());
    const [ratesData,goldData]=await Promise.all([getJSON(`${API}/latest?city=${c}`),getJSON(`${API}/gold?city=${c}`)]);
    if(!Array.isArray(ratesData.rates)||!Array.isArray(goldData.items))throw new Error('صيغة البيانات غير متوقعة');
    const oldUsd=latest?.rates?.find(x=>x.code==='USD');
    const newUsd=ratesData.rates.find(x=>x.code==='USD');
    const oldGold=gold?.items?.find(x=>x.code==='G21');
    const newGold=goldData.items.find(x=>x.code==='G21');
    if(oldUsd&&newUsd)marketTrend.usd=percentMove((Number(oldUsd.buy)+Number(oldUsd.sell))/2,(Number(newUsd.buy)+Number(newUsd.sell))/2);
    if(oldGold&&newGold)marketTrend.gold=percentMove((Number(oldGold.buy)+Number(oldGold.sell))/2,(Number(newGold.buy)+Number(newGold.sell))/2);
    latest=ratesData;gold=goldData;lastFetch=Date.now();saveSnapshot();renderAll();
    const sourceTime=ratesData.updated_at||goldData.updated_at;
    setStatus('آخر تحديث من المصدر: '+(sourceTime?new Date(sourceTime).toLocaleString('ar'):'الآن'));
  }catch(err){
    if(!latest)loadSnapshot();
    setStatus('تعذّر الاتصال بمصدر الأسعار؛ نعرض آخر بيانات محفوظة إن وجدت',true);
  }finally{$('refreshBtn').disabled=false;$('refreshBtn').classList.remove('spinning')}
}
function rate(code){return latest?.rates?.find(x=>x.code===code)}
function goldItem(code){return gold?.items?.find(x=>x.code===code)}
function renderHome(){
 const usd=rate('USD'),eur=rate('EUR'),tryr=rate('TRY'),sar=rate('SAR'),aed=rate('AED');
 $('usdBuy').textContent=usd?fmt(usd.buy):'—';
 $('usdBuyOld').textContent=usd?'قديم: '+fmt(usd.buy*OLD_FACTOR):'قديم: —';
 $('usdSellSmall').textContent=usd?fmt(usd.sell):'—';
 $('usdSellOld').textContent=usd?'قديم: '+fmt(usd.sell*OLD_FACTOR):'قديم: —';
 $('usdTrend').innerHTML=trendMarkup(marketTrend.usd);
 $('goldTrend').innerHTML=trendMarkup(marketTrend.gold);
 $('eurSell').textContent=eur?fmt(eur.sell):'—';$('trySell').textContent=tryr?fmt(tryr.sell):'—';$('sarSell').textContent=sar?fmt(sar.sell):'—';$('aedSell').textContent=aed?fmt(aed.sell):'—';
}
function renderRates(){
 const list=$('ratesList');if(!latest?.rates?.length){list.innerHTML='<p class="muted">لا توجد أسعار متاحة حالياً.</p>';return}
 list.innerHTML=latest.rates.map(r=>`<div class="rate-item"><span>${names[r.code]||r.name_ar||r.code}<small>${r.code}</small></span><span>شراء <b>${fmt(r.buy)}</b><br>مبيع <b>${fmt(r.sell)}</b></span></div>`).join('');
}
function renderGold(){
 const ounce=safeNum(gold?.ounce_usd),gram=ounce/31.1034768;
 $('ounceUsd').textContent=ounce?fmt(ounce):'—';$('worldGram').textContent=ounce?fmt(gram):'—';
 for(const k of ['24','21','18']){const g=goldItem('G'+k);$('g'+k+'buy').textContent=g?fmt(g.buy):'—';$('g'+k+'sell').textContent=g?fmt(g.sell):'—'}
 $('goldTrendDetail').innerHTML=trendMarkup(marketTrend.gold);
}
function populateCurrencySelects(){
 const currencies=latest?.rates||[];
 for(const id of ['fromCurrency','toCurrency']){
  const select=$(id),current=select.value;
  const fixed=[['USD','دولار أمريكي'],['SYP_NEW','ليرة سورية جديدة'],['SYP_OLD','ليرة سورية قديمة']];
  const extra=currencies.filter(r=>!['USD'].includes(r.code)).map(r=>[r.code,names[r.code]||r.name_ar||r.code]);
  const all=[...fixed,...extra.filter(x=>!fixed.some(y=>y[0]===x[0]))];
  select.innerHTML=all.map(([v,n])=>`<option value="${v}">${n}</option>`).join('');
  if(all.some(x=>x[0]===current))select.value=current;
 }
}
function renderAll(){renderHome();renderRates();renderGold();populateCurrencySelects();updateConversion()}
function toSypRate(code){if(code==='SYP_NEW')return 1;if(code==='SYP_OLD')return 1/OLD_FACTOR;const r=rate(code);return r?safeNum(r.mid||((safeNum(r.buy)+safeNum(r.sell))/2)):NaN}
function updateConversion(){
 const rawAmount=$('amount').value.trim();
 const from=$('fromCurrency').value,to=$('toCurrency').value;
 if(!rawAmount){$('conversionResult').textContent='—';$('conversionNote').textContent='أدخل المبلغ لحساب التحويل';return}
 const amount=Number(rawAmount);
 const a=toSypRate(from),b=toSypRate(to);
 if(!(amount>=0)||!Number.isFinite(a)||!Number.isFinite(b)||b===0){$('conversionResult').textContent='—';return}
 $('conversionResult').textContent=fmt(amount*a/b);
 $('conversionNote').textContent=`1 ${from} = ${fmt(a/b)} ${to} • سعر وسطي استرشادي`;
}
document.querySelectorAll('.tab').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('.tab,.panel').forEach(x=>x.classList.remove('active'));btn.classList.add('active');$(btn.dataset.tab).classList.add('active')}));
$('refreshBtn').addEventListener('click',refreshPrices);
$('citySelect').addEventListener('change',()=>{latest=null;gold=null;marketTrend={usd:null,gold:null};refreshPrices()});
$('convertBtn').addEventListener('click',updateConversion);$('amount').addEventListener('input',()=>{const field=$('amount');let value=field.value.replace(/[^0-9.]/g,'');const dot=value.indexOf('.');if(dot!==-1)value=value.slice(0,dot+1)+value.slice(dot+1).replace(/\./g,'');field.value=value;updateConversion()});$('fromCurrency').addEventListener('change',updateConversion);$('toCurrency').addEventListener('change',updateConversion);
$('swapBtn').addEventListener('click',()=>{const a=$('fromCurrency').value;$('fromCurrency').value=$('toCurrency').value;$('toCurrency').value=a;updateConversion()});
$('goldCalc').addEventListener('click',()=>{const g=goldItem('G'+$('goldKarat').value),w=Number($('goldWeight').value);$('goldResult').textContent=g&&w>=0?fmt(w*safeNum(g.sell))+' ليرة سورية جديدة':'سعر هذا العيار غير متاح حالياً'});
let expression='';const display=$('calcDisplay');document.querySelectorAll('[data-key]').forEach(btn=>btn.addEventListener('click',()=>{const k=btn.dataset.key;if(k==='C')expression='';else if(k==='='){try{if(!/^[0-9+*/(). -]+$/.test(expression))throw Error();const v=Function('"use strict";return ('+expression+')')();expression=Number.isFinite(v)?String(v):'خطأ'}catch{expression='خطأ'}}else expression+=k;display.value=expression}));
function updateCountdown(){if(!lastFetch){$('countdown').textContent='';return}const left=Math.max(0,REFRESH_MS-(Date.now()-lastFetch));$('countdown').textContent=' • التحديث التالي خلال '+Math.ceil(left/60000)+' د'}
loadSnapshot();refreshPrices();setInterval(()=>{if(document.visibilityState==='visible')refreshPrices()},REFRESH_MS);setInterval(updateCountdown,15000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastFetch>REFRESH_MS)refreshPrices()});
