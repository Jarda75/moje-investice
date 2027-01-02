/* Moje investice: offline první verze zachovávající datový formát v14.
   Cloud pouze po výslovném pokynu; bez přístupu k obchodním účtům. */
'use strict';
const KEY='moje-investice-2027-prototyp-v1';
const THEME_KEY='moje-investice-2027-theme';
const SOURCE_DATE='7. 12. 2026';
const MONTHS=['Leden','Únor','Březen','Duben','Květen','Červen','Červenec','Srpen','Září','Říjen','Listopad','Prosinec'];
const COLORS=['#16a878','#5d99c5','#a992e5','#efa763','#d36a7a','#75b7ab','#8c9fa7'];
const icons={overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',portfolio:'<path d="M3 9h18M5 9V5l7-3 7 3v4M5 9v11m7-11v11m7-11v11M3 21h18"/>',dividends:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',orders:'<path d="M8 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-8"/><path d="m9 12 3 3L22 5"/>',assets:'<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 12h18M7 8V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3"/>',bench:'<path d="M3 3v18h18"/><path d="m7 16 4-5 3 2 5-7"/>',settings:'<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2 2-.06-.06A1.7 1.7 0 0 0 15.9 18.5c-.6.3-1.2.5-1.9.6V21h-4v-1.9c-.7-.1-1.3-.3-1.9-.6a1.7 1.7 0 0 0-1.84.38l-.06.06-2-2 .06-.06A1.7 1.7 0 0 0 4.6 15c-.3-.6-.5-1.2-.6-1.9H2v-4h2c.1-.7.3-1.3.6-1.9A1.7 1.7 0 0 0 4.26 5.3L4.2 5.24l2-2 .06.06A1.7 1.7 0 0 0 8.1 3.7c.6-.3 1.2-.5 1.9-.6V1h4v2.1c.7.1 1.3.3 1.9.6a1.7 1.7 0 0 0 1.84-.38l.06-.06 2 2-.06.06A1.7 1.7 0 0 0 19.4 7.2c.3.6.5 1.2.6 1.9H22v4h-2c-.1.7-.3 1.3-.6 1.9Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',moon:'<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"/>',alert:'<path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5m0 3h.01"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',upload:'<path d="M12 21V9m-5 5 5-5 5 5M4 7V3h16v4"/>'};
function ico(name){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.overview}</svg>`}
function clone(x){return JSON.parse(JSON.stringify(x))}
const seed=JSON.parse(document.getElementById('seed-data').textContent);
function readLocal(k){try{return localStorage.getItem(k)}catch{return null}}
function writeLocal(k,v){try{localStorage.setItem(k,v);return true}catch{return false}}
let data=clone(seed),dirty=false,baseRevision=null,priorCopy=null,loaded=false,draftOwner=null;

if(!data.extensions || typeof data.extensions!=='object')data.extensions={};
if(!Array.isArray(data.extensions.orders))data.extensions.orders=[];
if(!Array.isArray(data.extensions.receipts))data.extensions.receipts=[];
if(!data.extensions.snapshotDate)data.extensions.snapshotDate='2026-12-07';
const ui={view:'overview',account:'all',search:'',page:0,perPage:12,portfolioLayout:readLocal('mi-portfolio-layout')==='cards'?'cards':'compact',theme:readLocal(THEME_KEY)||'light',sort:'value',historyRange:'6M',historyMode:'investments',historyScope:'auto'};
const $=sel=>document.querySelector(sel);
const esc=(x)=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fmt(n,d=0){return new Intl.NumberFormat('cs-CZ',{minimumFractionDigits:0,maximumFractionDigits:d}).format(Number(n)||0)}
function money(n,c='CZK',d){const decimals=d??(c==='CZK'?0:2);return `${fmt(n,decimals)} ${c==='CZK'?'Kč':c}`}
function cur(accountId){return (data.accounts.find(a=>a.id===accountId)||{}).currency||'CZK'}
function broker(accountId){return (data.accounts.find(a=>a.id===accountId)||{}).broker||accountId}
function accLabel(a){return `${a.broker} · ${a.currency}`}
function fx(c){if(c!=='USD'&&c!=='EUR')return 1;const n=marketFxRates()[c];return Number.isFinite(n)&&n>0?n:(c==='USD'?23:25)}
function toCzk(n,c){return (Number(n)||0)*fx(c)}
function investment(s){return(Number(s.qty)||0)*(Number(s.purchasePrice)||0)}
// Public reference data only; no personal holdings or quantities. Regular distributions, checked 2026-12-25.
const DIV_REF_US={"PG":[1.0885,[2,5,8,11]],"MO":[1.11,[1,4,7,10]],"WPC":[0.96,[1,4,7,10]],"NEE":[0.6232,[3,6,9,12]],"PPG":[0.74,[3,6,9,12]],"FNF":[0.54,[3,6,9,12]],"ES":[0.7875,[3,6,9,12]],"MAIN":[0.27,[1,2,3,4,5,6,7,8,9,10,11,12]],"EPR":[0.31,[1,2,3,4,5,6,7,8,9,10,11,12]],"HTGC":[0.4,[3,5,8,11]],"JNJ":[1.34,[3,6,9,12]],"KO":[0.53,[4,7,10,12]],"MSFT":[0.98,[3,6,9,12]],"IBM":[1.69,[3,6,9,12]],"CVS":[0.665,[2,5,8,11]],"CVX":[1.78,[3,6,9,12]],"XOM":[1.07,[3,6,9,12]],"OHI":[0.68,[2,5,8,11]],"KMB":[1.28,[1,4,7,10]],"KMI":[0.2975,[2,5,8,11]],"T":[0.2775,[2,5,8,11]],"SO":[0.76,[3,6,9,12]],"AAPL":[0.27,[2,5,8,11]],"ABBV":[1.82,[2,5,8,11]],"AVGO":[0.72,[3,6,9,12]],"AXP":[0.95,[2,5,8,11]],"BLK":[5.73,[3,6,9,12]],"JPM":[1.65,[1,4,7,10]],"MRK":[0.88,[1,4,7,10]],"V":[0.78,[3,6,9,12]],"META":[0.525,[3,6,9,12]],"AMT":[1.79,[2,4,7,10]],"ADM":[0.52,[3,6,9,12]],"ACN":[1.71,[2,5,8,11]],"AMCR":[0.66,[3,6,9,12]],"BWXT":[0.27,[3,6,9,12]],"CB":[1.02,[1,4,7,10]],"CEG":[0.4265,[3,6,9,12]],"CLX":[1.25,[2,5,8,11]],"CME":[1.3,[3,6,9,12]],"DELL":[0.63,[1,4,7,10]],"DOC1":[0.10167,[1,2,3,4,5,6,7,8,9,10,11,12]],"ETN":[1.1,[2,5,8,11]],"FIX":[1,[3,5,8,11]],"FTAI":[0.5,[3,5,8,11]],"GOOGL":[0.22,[3,6,9,12]],"HRL":[0.295,[2,5,8,11]],"ICE":[0.52,[3,6,9,12]],"INTU":[1.38,[1,4,7,10]],"LLY":[1.99,[3,6,9,12]],"MKC":[0.51,[1,4,7,10]],"MU":[0.15,[1,4,7,10]],"NVDA":[0.25,[4,6,10,12]],"NXPI":[1.014,[1,4,7,10]],"ORCL":[0.5,[1,4,7,10]],"ORI":[0.315,[3,6,9,12]],"QCOM":[0.92,[3,6,9,12]],"RF":[0.3,[1,4,7,10]],"SAP":[2.14,[5]],"SON":[0.54,[3,6,9,12]],"SPGI":[0.97,[3,6,9,12]],"STLD":[0.53,[1,4,7,10]],"STX":[0.76,[1,4,7,10]],"TXN":[1.52,[2,5,8,11]],"UNP":[1.42,[3,6,9,12]],"VRT":[0.1,[3,6,9,12]],"WDC":[0.175,[3,6,9,12]],"WM":[0.945,[3,6,9,12]]};
const DIV_REF_ZERO={"AMZN.US":"Bez pravidelné dividendy","AMD.US":"Bez pravidelné dividendy","NFLX.US":"Bez pravidelné dividendy","PLTR.US":"Bez pravidelné dividendy","BRYN.DE":"Bez pravidelné dividendy","VWCE.DE":"Akumulační ETF","SXR8.DE":"Akumulační ETF","EUNL.DE":"Akumulační ETF","AVWS.DE":"Akumulační ETF","VGLA.DE":"Akumulační ETF","XDWS.DE":"Akumulační ETF","EGLN.UK":"Zlaté ETC bez výplaty","IGLN.L":"Zlaté ETC bez výplaty","BTC-EUR":"Kryptoměna bez dividend","ANET.US":"Bez pravidelné dividendy","CDNS.US":"Bez pravidelné dividendy","COUR.US":"Bez pravidelné dividendy","CRDO.US":"Bez pravidelné dividendy","CRWD.US":"Bez pravidelné dividendy","DECK.US":"Bez pravidelné dividendy","EFOR.US":"Bez pravidelné dividendy","FLEX.US":"Bez pravidelné dividendy","GOVX.US":"Bez pravidelné dividendy","INTC.US":"Bez pravidelné dividendy","ISRG.US":"Bez pravidelné dividendy","NOW.US":"Bez pravidelné dividendy","NU.US":"Bez pravidelné dividendy","NXT.US":"Bez pravidelné dividendy","P1.US":"Bez pravidelné dividendy","PANW.US":"Bez pravidelné dividendy","SNDK.US":"Bez pravidelné dividendy","SNOW.US":"Bez pravidelné dividendy","STRL.US":"Bez pravidelné dividendy","SYM.US":"Bez pravidelné dividendy","TTMI.US":"Bez pravidelné dividendy","UBER.US":"Bez pravidelné dividendy","SXRV.DE":"Akumulační ETF","XDWT.DE":"Akumulační ETF","XUSE.NL":"Akumulační ETF"};
const DIV_REF_DISTRIBUTIONS={"AD.NL":["EUR",{"4":0.73,"8":0.51},"Poslední roční rozložení"],"ASML.NL":["EUR",{"2":1.88,"5":1.88,"8":1.88,"11":1.88},"Model z poslední mezitímní dividendy"],"CEZ1.CZ":["CZK",{"8":42},"Schválená dividenda 2026"],"CZG.CZ":["CZK",{"7":30},"Schválená dividenda 2026"],"KOFOL.CZ":["CZK",{"8":21},"Schválená dividenda 2026"],"MBG.DE":["EUR",{"4":3.5},"Poslední schválená dividenda"],"MUV2.DE":["EUR",{"5":24},"Poslední schválená dividenda"],"SIE.DE":["EUR",{"2":5.35},"Poslední schválená dividenda"],"SU.FR":["EUR",{"5":4.2},"Poslední schválená dividenda"],"TTE.FR":["EUR",{"1":0.9,"4":0.9,"7":0.9,"10":0.9},"Model z poslední mezitímní dividendy"],"VGWD.DE":["USD",{"4":0.429,"7":0.9263,"9":0.5191,"12":0.5308},"Rozložení oznámených výplat 2026"],"RIO.US":["USD",{"4":2.52,"9":2.09},"Poslední roční rozložení"],"KSPI.US":["USD",{"4":1.77136,"6":1.74266,"9":2.14439,"12":2.1322},"Poslední roční rozložení, proměnlivá výplata"],"TSM.US":["USD",{"1":0.79542,"4":0.93897,"7":0.93933,"10":1.09625},"Poslední čtyři vyplacené ADR dividendy v roce 2026"]};
function dividendProjection(s){
 if(Number.isFinite(s.dividend)&&(s.dividend===0||(Array.isArray(s.months)&&s.months.length)))return s;
 const ticker=String(s.ticker||'').toUpperCase();
 if(Object.prototype.hasOwnProperty.call(DIV_REF_ZERO,ticker))return {...s,dividend:0,months:[],divRef:DIV_REF_ZERO[ticker]};
 const dist=Object.prototype.hasOwnProperty.call(DIV_REF_DISTRIBUTIONS,ticker)?DIV_REF_DISTRIBUTIONS[ticker]:null;
 if(dist){const [currency,values,basis]=dist,k=fx(currency)/fx(cur(s.accountId));if(!Number.isFinite(k)||k<=0)return s;const months=Object.keys(values).map(Number),divByMonth=Object.fromEntries(months.map(m=>[m,values[m]*k]));return {...s,months,dividend:Object.values(divByMonth).reduce((a,b)=>a+b,0)/months.length,divByMonth,divRef:basis+' · '+currency+' · 25. 12. 2026'};}
 const rate=ticker.endsWith('.US')?DIV_REF_US[ticker.slice(0,-3)]:null;
 if(!rate)return s;
 const rateFx=fx('USD')/fx(cur(s.accountId));
 if(!Number.isFinite(rateFx)||rateFx<=0)return s;
 return {...s,dividend:rate[0]*rateFx,months:rate[1],divRef:'Veřejná referenční sazba · 25. 12. 2026',divRefUSD:rate[0]};
}
function dividendForMonth(s,m){return Number.isFinite(s.divByMonth?.[m])?s.divByMonth[m]:s.dividend;}
function annualGross(s){if(s.dividend===0)return 0;if(!Number.isFinite(s.dividend)||s.dividend<0||!Array.isArray(s.months)||s.months.length===0)return null;return(Number(s.qty)||0)*s.months.reduce((sum,m)=>sum+dividendForMonth(s,m),0)}
function dividendCoverage(ss){const n=countKnown(ss),zero=ss.filter(s=>annualGross(s)===0).length;return {n,zero,paying:n-zero,missing:ss.length-n};}
function dividendCoverageText(ss){const c=dividendCoverage(ss);return c.paying+' se sazbou · '+c.zero+' bez výplaty · '+c.missing+' chybí';}
function dividendCoverageTag(ss){return dividendCoverage(ss).missing?'NEÚPLNÉ':'';}
function dividendMissingCard(ss){const missing=ss.filter(s=>annualGross(s)===null);if(!missing.length)return '';return '<div class="card settings-box"><div class="card-title"><div><h2>Chybějící dividendové údaje</h2><p>'+missing.length+' pozic bez ověřitelného odhadu</p></div></div>'+missing.map(s=>'<div class="rowline"><span>'+esc(s.name||s.ticker)+' · '+esc(s.ticker)+' · '+esc(cur(s.accountId))+'</span><button class="button secondary tiny" data-edit-stock="'+esc(s.id)+'">Detail</button></div>').join('')+'<p class="note">Neznámá dividenda není nulová. U nových ADR nebo proměnlivých výplat vyčkáme na dostatečně doloženou sazbu.</p></div>';}
function dividendReferenceNote(){return '<p class="note" style="padding:0 12px">Odhad z uložených sazeb a veřejných referenčních údajů k 25. 12. 2026 (<a href="https://stockanalysis.com/" target="_blank" rel="noopener noreferrer">Stock Analysis / S&amp;P Global</a>, správci fondů / justETF). Pravidelní plátci: poslední běžná sazba, bez mimořádných dividend. Proměnlivé výplaty: doložené poslední roční rozložení; termíny a částky jsou odhady. Zdroje také Fio/BCPP, ASML, Siemens, Mercedes-Benz, Munich Re, Schneider Electric, TotalEnergies, Vanguard. Přepočet referenčními kurzy do měny účtu. Čistý odhad používá zadanou daň. Referenční sazby nemění soukromá uložená data.</p>';}

function annualNet(s){const a=annualGross(s);return a===null?null:a*(1-(Number(s.tax)||0)/100)}
function stocks(){return data.stocks.filter(s=>!s.demo && (ui.account==='all'||s.accountId===ui.account)).map(dividendProjection)}
function allStocks(){return data.stocks.filter(s=>!s.demo).map(dividendProjection)}
function sortByPositionPnL(positions,mode,allAccounts,getPnl){
 const percent=mode.startsWith('pnl-pct-'),ascending=mode.endsWith('-asc');
 const value=s=>{const p=getPnl(s);if(!p)return null;
  if(percent)return Number.isFinite(p.pct)?p.pct:null;
  if(!allAccounts)return Number.isFinite(p.delta)?p.delta:null;
  if(!Number.isFinite(p.valueCzk)||!Number.isFinite(p.costCzk))return null;
  const delta=p.valueCzk-p.costCzk;return Number.isFinite(delta)?delta:null;};
 return positions.map(s=>({s,v:value(s)})).sort((a,b)=>{
  if(a.v===null&&b.v!==null)return 1;if(b.v===null&&a.v!==null)return -1;
  if(a.v!==null&&b.v!==null&&a.v!==b.v)return ascending?a.v-b.v:b.v-a.v;
  return String(a.s.ticker).localeCompare(String(b.s.ticker));
 }).map(x=>x.s);
}
function portfolioSortOptions(){
 const c=ui.account==='all'?'Kč':(cur(ui.account)==='CZK'?'Kč':cur(ui.account));
 return [['value','Nejvyšší náklad'],['ticker','Podle tickeru'],['qty','Podle počtu'],['pnl-pct-desc','Nejvyšší zisk (%)'],['pnl-pct-asc','Největší ztráta (%)'],['pnl-amount-desc','Nejvyšší zisk ('+c+')'],['pnl-amount-asc','Největší ztráta ('+c+')']].map(([v,label])=>'<option value="'+v+'" '+(ui.sort===v?'selected':'')+'>'+esc(label)+'</option>').join('');
}
function filteredStocks(){let ar=stocks();const q=ui.search.trim().toLocaleLowerCase('cs');if(q)ar=ar.filter(s=>(s.ticker+' '+s.name+' '+accLabel(data.accounts.find(a=>a.id===s.accountId)||{broker:'',currency:''})).toLocaleLowerCase('cs').includes(q));if(ui.sort==='ticker')ar.sort((a,b)=>a.ticker.localeCompare(b.ticker));else if(ui.sort==='qty')ar.sort((a,b)=>b.qty-a.qty);else if(ui.sort.startsWith('pnl-')){const rates=marketFxRates();ar=sortByPositionPnL(ar,ui.sort,ui.account==='all',s=>pnlFor(s,rates));}else ar.sort((a,b)=>toCzk(investment(b),cur(b.accountId))-toCzk(investment(a),cur(a.accountId)));return ar}
function monthlyGross(ss){let months=Array(12).fill(0);for(const s of ss){if(annualGross(s)===null)continue;for(const m of s.months)if(m>=1&&m<=12)months[m-1]+=toCzk(s.qty*dividendForMonth(s,m),cur(s.accountId))}return months}
function annualCzk(ss,net=false){return ss.reduce((sum,s)=>sum+toCzk(net?annualNet(s):annualGross(s),cur(s.accountId)),0)}
function bondCost(){return (data.bonds||[]).filter(b=>!b.demo).reduce((t,b)=>t+toCzk(Number(b.cost)||0,b.currency||'CZK'),0)}
function stockCost(ss){return ss.reduce((t,s)=>t+toCzk(investment(s),cur(s.accountId)),0)}
function selectedBonds(){return ui.account==='all'?(data.bonds||[]).filter(b=>!b.demo):[]}
function snapshotLabel(){const x=data.extensions?.snapshotDate||'2026-12-07';if(/^\d{4}-\d{2}-\d{2}$/.test(x))return new Date(x+'T00:00:00').toLocaleDateString('cs-CZ');return 'nově importovaných dat'}
function getPeriodText(){return 'Záloha '+snapshotLabel()+' · nikoli živá data'}
function save(){if(cloud.viewer)throw Error('Účet má pouze právo čtení.');data.extensions.modifiedAt=new Date().toISOString();dirty=true;}
function countKnown(ss){return ss.filter(s=>annualGross(s)!==null).length}
function accountFilterLabel(){return ui.account==='all'?'Všechny účty':accLabel(data.accounts.find(a=>a.id===ui.account)||{broker:ui.account,currency:''})}
function payoutCadence(s){const n=Array.isArray(s.months)?s.months.length:0;if(n>=12)return 'měsíční plátce';if(n===4)return 'čtvrtletní plátce';if(n===2)return 'pololetní plátce';if(n===1)return 'roční výplata';if(n>0)return `${n} výplat / rok`;return 'měsíce výplaty neuvedeny'}
function contributorsCard(ss){
  const currency=ui.account==='all'?'CZK':cur(ui.account), filterLabel=accountFilterLabel();
  const rows=ss.filter(s=>annualGross(s)>0).map(s=>{const annual=toCzk(annualGross(s),cur(s.accountId))/fx(currency);return{stock:s,annual,monthly:annual/12}}).sort((a,b)=>b.monthly-a.monthly).slice(0,19);
  const max=rows.length?rows[0].monthly:0;
  const leadLabel=currency==='CZK'?'Kč':currency;
  return `<div class="card contributors-card"><div class="card-title"><div><h2>19 největších přispěvatelů</h2><p>Pořadí podle průměrného měsíčního příspěvku k hrubým dividendám · ${filterLabel}</p></div><span class="soft-label">Průměr v ${leadLabel} za měsíc${ui.account==='all'?' · orientační přepočet':''}</span></div>${rows.length?`<div class="contributors-list">${rows.map((r,i)=>`<div class="contrib-item"><div class="contrib-head"><div class="contrib-left"><div class="contrib-rank">${i+1}.</div><div><div class="contrib-name">${esc(r.stock.name)} <span>${esc(r.stock.ticker)}</span></div><div class="contrib-meta">${esc(accLabel(data.accounts.find(a=>a.id===r.stock.accountId)||{broker:r.stock.accountId,currency:cur(r.stock.accountId)}))} · ${payoutCadence(r.stock)}</div></div></div><div class="contrib-right"><b>${money(r.monthly,currency,2)}</b><span>${money(r.annual,currency,2)} / rok</span></div></div><div class="contrib-track"><span style="width:${max>0?(r.monthly/max*100):0}%"></span></div></div>`).join('')}</div>`:`<div class="placeholder"><b>Pro zvolený filtr zatím nejsou známí přispěvatelé</b>V této části ukazujeme jen tituly, u kterých je v záloze vyplněná dividenda a měsíce výplaty.</div>`}</div>`
}

function navHTML(){const items=[['overview','Přehled','overview'],['portfolio','Portfolio','portfolio'],['dividends','Dividendy','dividends'],['orders','Limitní pokyny','orders'],['assets','Další majetek','assets'],['bench','Výkonnost','bench'],['future','Budoucnost portfolia','dividends'],['settings','Data a nastavení','settings']];return items.filter(([id])=>!cloud.viewer||id!=='settings').map(([id,label,icon])=>`<button class="nav-button ${ui.view===id?'active':''}" data-nav="${id}" aria-label="${label}" ${ui.view===id?'aria-current="page"':''}>${ico(icon)}<span class="nav-desktop-label">${label}</span><span class="nav-mobile-label" aria-hidden="true">${({overview:"Přehled",portfolio:"Portfolio",dividends:"Divid.",orders:"Limity",assets:"Majetek",bench:"Výkon",future:"Budouc.",settings:"Data"})[id]}</span></button>`).join('')}
function heading(title,desc,action){return `<div class="head"><div><div class="eyebrow">MOJE INVESTICE</div><h1>${title}</h1><p>${desc}</p></div>${action||''}</div>`}
function filters(){return `<div class="filterbar">${[['all','Všechny účty'],...data.accounts.map(a=>[a.id,`${a.broker} ${a.currency}`])].map(([id,label])=>`<button class="filterbtn ${ui.account===id?'selected':''}" data-account="${esc(id)}">${esc(label)}</button>`).join('')}</div>`}
function metric(label,value,sub,tag){return `<div class="card metric"><div class="label">${label} ${tag?`<span class="mini-tag">${tag}</span>`:''}</div><div class="number">${value}</div><div class="sub">${sub}</div></div>`}
function dividendChart(ss){
  const currency=ui.account==='all'?'CZK':cur(ui.account), v=monthlyGross(ss).map(n=>n/fx(currency)), max=Math.max(...v,0), avg=v.reduce((a,b)=>a+b,0)/12;
  const short=['Led','Úno','Bře','Dub','Kvě','Čvn','Čvc','Srp','Zář','Říj','Lis','Pro'];
  const number=n=>new Intl.NumberFormat('cs-CZ',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
  const tone=n=>max>0&&n>0&&Math.abs(n-max)<1e-8?'peak':n>0&&n>=avg?'strong':'other';
  const counts=MONTHS.map((_,i)=>ss.filter(s=>annualGross(s)!==null&&s.months.includes(i+1)).length);
  return `<div class="div-calendar"><div class="div-chart-info"><span>Hrubé dividendy · ${currency==='CZK'?'Kč':currency}${ui.account==='all'?' (orientační přepočet)':''}</span><span>${countKnown(ss)} z ${ss.length} pozic s určenou dividendou nebo bez výplaty</span></div><p class="div-chart-desc">Odhad podle obvyklých výplatních měsíců. Kliknutím na sloupec nebo kartičku zobrazíš jednotlivé tituly. Nulová částka znamená, že v modelu není evidovaná výplata, nikoli jistotu nulového příjmu.</p><div class="div-chart-scroll"><div class="div-chart" aria-label="Měsíční odhad hrubých dividend">${v.map((n,i)=>`<button type="button" class="div-col ${tone(n)}" data-month="${i+1}" aria-label="${MONTHS[i]}: ${number(n)} ${currency}, zobrazit detail"><div class="div-plot"><div class="div-bar-group" style="--bar-h:${max>0?n/max*100:0}%"><span class="div-value">${number(n)}</span><div class="div-bar${n===0?' zero':''}"></div></div></div><span class="div-month-label">${short[i]}</span></button>`).join('')}</div></div><div class="div-mobile-hint">Graf lze posunout do stran.</div><div class="div-legend"><span><i class="peak"></i>Nejsilnější měsíc</span><span><i class="strong"></i>Nadprůměrné měsíce (včetně průměru)</span><span><i class="other"></i>Ostatní měsíce</span></div><div class="div-month-grid">${v.map((n,i)=>`<button type="button" class="div-month-card ${tone(n)}" data-month="${i+1}" title="${counts[i]} titulů se známými údaji"><span>${MONTHS[i]}</span><b>${number(n)} <small>${currency==='CZK'?'Kč':currency}</small></b></button>`).join('')}</div></div>`;
}
function allocation(){const groups=[...data.accounts.map(a=>({name:`${a.broker} ${a.currency}`,value:stockCost(allStocks().filter(s=>s.accountId===a.id))})),{name:'Státní dluhopisy',value:bondCost()}].filter(g=>g.value>0);const sum=groups.reduce((t,g)=>t+g.value,0);let progress=0;let stops=[];groups.forEach((g,i)=>{const a=progress/sum*100;progress+=g.value;stops.push(`${COLORS[i%COLORS.length]} ${a}% ${(progress/sum*100)}%`)});return `<div class="allocation"><div class="donut" style="background:conic-gradient(${stops.join(',')})"><div class="donut-inner"><b>${groups.length}</b><small>skupin aktiv</small></div></div><div class="alloc-list">${groups.map((g,i)=>`<div class="alloc-item"><div class="alloc-name"><i class="colorbox" style="background:${COLORS[i%COLORS.length]}"></i><span>${esc(g.name)}</span></div><b>${fmt(g.value/sum*100,1)} %</b></div>`).join('')}</div></div>`}
function goalCard(){const fio=allStocks().filter(s=>s.accountId==='fio-czk');const m=annualCzk(fio)/12;const goal=Number(data.accounts.find(a=>a.id==='fio-czk')?.goal)||1000;const pct=goal?Math.min(m/goal*100,100):0;return `<div class="card"><div class="card-title"><div><h2>Dividendový cíl Fio</h2><p>Orientační měsíční průměr z vyplněných sazeb</p></div></div><div class="goal-card"><div class="goal-ring" style="background:conic-gradient(var(--accent) ${pct}%,var(--accent2) ${pct}% 100%)"><div><b>${fmt(m)}</b><small>Kč / měsíc</small></div></div><div class="goal-text"><h3>Cíl ${money(goal)} / měs.</h3><p>Známý odhad tvoří ${fmt(pct,1)} % cíle. Nové nákupy ani čekající limity zatím nejsou započtené.</p></div></div><div class="mini-stat"><span>Roční hrubý odhad Fio</span><b>${money(annualCzk(fio))}</b></div></div>`}
function usdGoalCard(){const ss=allStocks().filter(s=>s.accountId==='xtb-usd');const v=ss.reduce((a,s)=>a+(annualGross(s)||0),0)/12;const goal=Number(data.accounts.find(a=>a.id==='xtb-usd')?.goal)||100;const pc=goal?Math.min(100,v/goal*100):0;return `<div class="card"><div class="card-title"><div><h2>Dividendový cíl XTB USD</h2><p>Odhad měsíčního příjmu z uložených sazeb</p></div><span class="badge">${countKnown(ss)} / ${ss.length} titulů</span></div><div class="goal-card"><div class="goal-ring" style="background:conic-gradient(var(--accent) ${pc}%,var(--accent2) ${pc}% 100%)"><div><b>${fmt(v,2)}</b><small>USD / měsíc</small></div></div><div class="goal-text"><h3>Cíl ${money(goal,'USD')} / měs.</h3><p>${dividendCoverageText(ss)}. Jde o odhad, ne garantovaný příjem.</p></div></div><div class="mini-stat"><span>Roční známé hrubé dividendy</span><b>${money(v*12,'USD',2)}</b></div></div>`}
function detailsPreview(ss){const ordered=ss.slice().sort((a,b)=>toCzk(investment(b),cur(b.accountId))-toCzk(investment(a),cur(a.accountId))).slice(0,5);return `<div class="card table-card"><div class="table-top"><div><h2>Největší pozice</h2><p>Podle nákupních nákladů, nikoli tržní hodnoty</p></div><button class="button secondary tiny" data-nav="portfolio">Zobrazit portfolio</button></div><div class="table-scroll"><table><thead><tr><th>Titul</th><th>Účet</th><th class="right">Počet</th><th class="right">Pořizovací náklad</th></tr></thead><tbody>${ordered.map(s=>`<tr><td><span class="ticker">${esc(s.ticker)}<small>${esc(s.name)}</small></span></td><td><span class="badge">${esc(broker(s.accountId))} ${cur(s.accountId)}</span></td><td class="right">${fmt(s.qty,4)}</td><td class="right"><b>${money(toCzk(investment(s),cur(s.accountId)))}</b></td></tr>`).join('')}</tbody></table></div></div>`}
const HISTORY_RANGES=['1D','5D','1M','6M','YTD','1R','5R','MAX'];
function historyRows(){return (Array.isArray(data.extensions?.portfolioHistory)?data.extensions.portfolioHistory:[]).filter(r=>r&&typeof r.at==='string'&&Number.isFinite(Date.parse(r.at))&&r.values&&typeof r.values==='object');}

function investmentHistoryValid(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0;}
function investmentHistoryRows(){return (Array.isArray(data.extensions?.investmentHistory)?data.extensions.investmentHistory:[]).filter(r=>r&&typeof r.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&Number.isFinite(Date.parse(r.day+'T12:00:00Z'))&&r.values&&typeof r.values==='object');}
function snapshotHistoryRow(){
 const d=data.extensions?.snapshotDate, snaps=data.extensions?.accountSnapshots;
 if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d+'T12:00:00Z'))||d>quoteToday()||!snaps)return null;
 const values={};
 for(const a of data.accounts){const v=snaps[a.id]?.securitiesValue;if(investmentHistoryValid(v))values[a.id]=v;}
 if(!Object.keys(values).length)return null;
 const r=marketFxRates(),dated=r.date&&r.date<=d&&(Date.parse(d)-Date.parse(r.date))/86400000<=7;
 const rates=dated?{USD:r.USD,EUR:r.EUR}:{USD:Number(data.settings.usdCzk),EUR:Number(data.settings.eurCzk)};
 return {day:d,values,rates,source:'Doložený stav brokerů',fxNote:dated?'Referenční kurzy '+r.date:'Orientační uložené kurzy (historický kurz neověřen)'};
}
function investmentRowsWithBaseline(){
 const rows=investmentHistoryRows().slice(),base=snapshotHistoryRow();
 if(base&&!rows.some(r=>r.day===base.day))rows.push(base);
 return rows.sort((a,b)=>a.day.localeCompare(b.day));
}
function historyScopeEffective(){
 if(ui.account!=='all')return 'all';
 if(ui.historyScope!=='auto')return ui.historyScope;
 return investmentHistoryPoints('all').length<2&&investmentHistoryPoints('xtb').length>=2?'xtb':'all';
}
function investmentHistoryPoints(scope=historyScopeEffective()){
 const xtb=ui.account==='all'&&scope==='xtb';
 const accounts=data.accounts.filter(a=>xtb?['xtb-usd','xtb-eur','xtb-czk'].includes(a.id):ui.account==='all'||a.id===ui.account);
 if(xtb&&accounts.length!==3)return [];
 return investmentRowsWithBaseline().flatMap(r=>{
 if(!accounts.length||!accounts.every(a=>investmentHistoryValid(r.values[a.id])))return [];
 const value=ui.account==='all'?accounts.reduce((sum,a)=>{const rate=a.currency==='CZK'?1:r.rates?.[a.currency];return sum+(Number.isFinite(rate)&&rate>0?r.values[a.id]*rate:NaN)},0):r.values[accounts[0].id];
 return investmentHistoryValid(value)?[{at:Date.parse(r.day+'T12:00:00Z'),value,source:r.source,fxNote:r.fxNote}]:[];
 });
}
function captureInvestmentHistory(manual=true){
 if(cloud.viewer)return false;
 if(!loaded||!cloud.session||cloud.busy||document.hidden)return false;
 const rows=investmentHistoryRows().slice(),base=snapshotHistoryRow(),day=quoteToday();
 let changed=false,added=[];
 if(base&&!rows.some(r=>r.day===base.day)){rows.push(base);changed=true;}
 const current=rows.find(x=>x.day===day),r=marketFxRates(),positions=allStocks();
 const fresh=d=>typeof d==='string'&&d<=day&&Number.isFinite(Date.parse(d))&&Date.parse(day)-Date.parse(d)<=7*86400000;
 const validRate=n=>Number.isFinite(n)&&n>0;
 const existing=current?.values||{};
 // Only extend same-day rows produced by this process, retaining their original FX.
 // Never mix later valuations into a broker statement or other manually verified point.
 const automaticSource='Ocenění úplných účtů z dostupných kotací';
 if((!current||current.source===automaticSource)&&fresh(r.date)&&['USD','EUR'].every(k=>validRate(r[k]))&&(!current||['USD','EUR'].every(k=>validRate(current.rates?.[k])))){
  const use=current?current.rates:r,values={...existing};
  for(const a of data.accounts){
   if(investmentHistoryValid(values[a.id]))continue;
   const ss=positions.filter(p=>p.accountId===a.id);
   if(!ss.length||!ss.every(p=>{const q=quoteFor(p);return q&&fresh(q.date);}))continue;
   const v=marketValuation(ss,use,day,quoteFor),rate=a.currency==='CZK'?1:use[a.currency];
   if(v.complete&&validRate(rate)&&investmentHistoryValid(v.total/rate)){values[a.id]=v.total/rate;added.push(accLabel(a));}
  }
  if(added.length){const next={day,values,rates:{USD:use.USD,EUR:use.EUR},source:automaticSource,fxNote:current?.fxNote||'Referenční kurzy '+r.date};if(current)rows[rows.indexOf(current)]=next;else rows.push(next);changed=true;}
 }
 if(changed){data.extensions.investmentHistory=rows.sort((a,b)=>a.day.localeCompare(b.day));save();if(!$('#modal-overlay')&&!document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))render();}
 if(manual)alert(added.length?'Doplněno: '+added.join(', ')+'. Záznam je v pracovní kopii; pro synchronizaci použij Uložit do cloudu.':changed?'Doložený výchozí bod je v pracovní kopii. Pro synchronizaci použij Uložit do cloudu.':data.accounts.every(a=>investmentHistoryValid(existing[a.id]))?'Dnešní záznam už obsahuje všechny účty.':'Další účet dnes zatím nelze úplně ocenit. Již uložené body zůstávají zachovány.');
 return changed;
}
function investmentHistoryModal(){
 const today=quoteToday();
 modal(`${modalHeading('Přidat doložený stav investic')}<form id="investment-history-form"><div class="form-grid"><div class="span2"><label>Datum ocenění</label><input id="ih-day" type="date" max="${today}" required value="${today}"></div>${data.accounts.map((a,i)=>`<div><label>${esc(accLabel(a))} – tržní hodnota investic (${esc(a.currency)})</label><input id="ih-v-${i}" type="number" step="any" min="0" placeholder="Neznámá = prázdné"></div>`).join('')}<div><label>USD/CZK pro zvolený den</label><input id="ih-usd" type="number" step="any" min="0.000001" required></div><div><label>EUR/CZK pro zvolený den</label><input id="ih-eur" type="number" step="any" min="0.000001" required></div></div><p class="note">Pouze doložená tržní hodnota bez hotovosti a CFD. Kurzy z data ocenění. Neznámé účty nech prázdné; nebudou započteny jako nula. Existující hodnoty se nepřepisují.</p><div class="modal-footer"><button type="button" class="button secondary" data-action="closeModal">Zrušit</button><button type="submit" class="button">Přidat stav</button></div></form>`);
}
function saveInvestmentHistory(e){
 e.preventDefault();const day=inputValue('ih-day'),rates={USD:Number(inputValue('ih-usd')),EUR:Number(inputValue('ih-eur'))};
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T12:00:00Z'))||new Date(day+'T12:00:00Z').toISOString().slice(0,10)!==day||day>quoteToday()||!Object.values(rates).every(v=>Number.isFinite(v)&&v>0))return alert('Zkontroluj datum a historické kurzy.');
 const rows=investmentRowsWithBaseline(),old=rows.find(r=>r.day===day),values={...old?.values};
 if(old&&['USD','EUR'].some(k=>!Number.isFinite(old.rates?.[k])||Math.abs(old.rates[k]-rates[k])>0.000001))return alert('Pro tento den už jsou uloženy jiné kurzy. Použij stejné historické kurzy.');
 let count=0;
 for(let i=0;i<data.accounts.length;i++){const raw=inputValue('ih-v-'+i);if(raw==='')continue;const n=Number(raw),id=data.accounts[i].id;if(!investmentHistoryValid(n))return alert('Zkontroluj hodnoty investic.');if(investmentHistoryValid(values[id])){if(values[id]!==n)return alert('Tento účet již má pro zvolený den jinou hodnotu. Existující bod nepřepisuji.');continue;}values[id]=n;count++;}
 if(!count)return alert('Vyplň alespoň jeden nový doložený stav.');
 const next={day,values,rates:old?old.rates:rates,source:'Doložené stavy z výpisů',fxNote:old?.fxNote||'Historické kurzy zadané podle podkladu'};
 data.extensions.investmentHistory=[...rows.filter(r=>r.day!==day),next].sort((a,b)=>a.day.localeCompare(b.day));save();closeModal();render();
}

function historyPoints(){const ids=data.accounts.map(a=>a.id),selected=ui.account,valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;return historyRows().map(r=>{let value;if(selected==='all'){if(!ids.length||!ids.every(id=>valid(r.values[id])))return null;value=data.accounts.reduce((sum,a)=>{const rate=a.currency==='CZK'?1:r.rates?.[a.currency];return sum+(Number.isFinite(rate)&&rate>0?r.values[a.id]*rate:NaN)},0);}else value=r.values[selected];return valid(value)?{at:Date.parse(r.at),value}:null;}).filter(Boolean).sort((a,b)=>a.at-b.at);}
function historyWindow(points,range){if(!points.length||range==='MAX')return points;const end=points.at(-1).at,d=new Date(end);let start=end;switch(range){case'1D':start-=86400000;break;case'5D':start-=5*86400000;break;case'1M':d.setMonth(d.getMonth()-1);start=+d;break;case'6M':d.setMonth(d.getMonth()-6);start=+d;break;case'YTD':start=+new Date(d.getFullYear(),0,1);break;case'1R':d.setFullYear(d.getFullYear()-1);start=+d;break;case'5R':d.setFullYear(d.getFullYear()-5);start=+d;break;}return points.filter(p=>p.at>=start);}
function histMoney(n,c){return new Intl.NumberFormat('cs-CZ',{style:'currency',currency:c,minimumFractionDigits:2,maximumFractionDigits:2}).format(n);}
function histDate(t,short=false){if(ui.historyMode==='investments')return new Intl.DateTimeFormat('cs-CZ',{day:'numeric',month:'numeric',year:short?'2-digit':'numeric',timeZone:'UTC'}).format(new Date(t));return new Intl.DateTimeFormat('cs-CZ',short?{day:'numeric',month:'numeric',...(ui.historyRange==='1D'?{hour:'2-digit',minute:'2-digit'}:{year:'2-digit'})}:{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(t));}
function historyPlot(points,currency){const W=960,H=270,L=112,R=24,T=20,B=40,ww=W-L-R,hh=H-T-B;const vals=points.map(p=>p.value),a=Math.min(...vals),b=Math.max(...vals),pad=Math.max((b-a)*.16,Math.abs(b)*.005,1),lo=Math.max(0,a-pad),hi=b+pad,first=points[0]?.at,last=points.at(-1)?.at;const x=p=>L+(last===first?ww/2:(p.at-first)/(last-first)*ww),y=p=>T+(hi-p.value)/(hi-lo)*hh;const path=points.map((p,i)=>`${i?'L':'M'}${x(p).toFixed(2)},${y(p).toFixed(2)}`).join(' '),end=points.at(-1),up=end.value>=points[0].value;const color=up?'var(--history-up)':'var(--history-down)';let grid='';for(let i=0;i<5;i++){const yy=T+i*hh/4,v=hi-i*(hi-lo)/4;grid+=`<line x1="${L}" y1="${yy}" x2="${W-R}" y2="${yy}" class="history-gridline"/><text x="${L-12}" y="${yy+4}" text-anchor="end">${esc(fmt(v,2))}</text>`;}const ticks=last===first?[first]:[0,.25,.5,.75,1].map(f=>first+(last-first)*f);grid+=ticks.map(t=>{const xx=x({at:t});return `<line x1="${xx}" y1="${T}" x2="${xx}" y2="${H-B}" class="history-gridline"/><text x="${xx}" y="${H-12}" text-anchor="${t===last&&last!==first?'end':t===first&&last!==first?'start':'middle'}">${esc(histDate(t,true))}</text>`}).join('');return `<div class="history-scroll"><svg class="history-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Vývoj evidované hodnoty v ${currency}"><defs><linearGradient id="history-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color}" stop-opacity=".35"/><stop offset="100%" stop-color="${color}" stop-opacity=".015"/></linearGradient></defs>${grid}${points.length>1?`<path d="${path} L${x(end)},${H-B} L${x(points[0])},${H-B} Z" fill="url(#history-fill)"/><path d="${path}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`:''}${points.map((p,i)=>`<circle cx="${x(p)}" cy="${y(p)}" r="${i===points.length-1?5:3}" fill="${color}"><title>${esc(histDate(p.at))}: ${esc(histMoney(p.value,currency))}</title></circle>`).join('')}</svg></div>`;}
function portfolioHistoryCard(){const investments=ui.historyMode==='investments',xtb=investments&&ui.account==='all'&&historyScopeEffective()==='xtb',currency=ui.account==='all'?'CZK':cur(ui.account),all=investments?investmentHistoryPoints():historyPoints(),points=historyWindow(all,ui.historyRange),last=points.at(-1),start=points[0],change=last&&points.length>1?last.value-start.value:null,pct=change!==null&&start.value>0?change/start.value*100:null;return `<section class="card history-card"><div class="card-title"><div><h2>Vývoj hodnoty portfolia</h2><p>${esc(xtb?'XTB – všechny 3 účty':accountFilterLabel())} · ${currency} · ${investments?'investice bez hotovosti':'historické hodnoty účtů'}</p></div><button class="button secondary tiny" data-action="${investments?'historyCapture':'historyManage'}">${investments?'Uložit bod':'Historie hodnot'}</button></div><div class="history-ranges history-mode"><button class="history-range ${investments&&!xtb?'selected':''}" aria-pressed="${investments&&!xtb}" data-action="historyInvestments">Investice</button>${ui.account==='all'?`<button class="history-range ${xtb?'selected':''}" aria-pressed="${xtb}" data-action="historyXtb">XTB celkem</button>`:''}<button class="history-range ${!investments?'selected':''}" aria-pressed="${!investments}" data-action="historyAccounts">Účty vč. hotovosti</button></div><div class="history-summary"><div><div class="history-value">${last?esc(histMoney(last.value,currency)):'—'}</div><div class="history-asof">${last?'Poslední záznam: '+esc(investments?new Intl.DateTimeFormat('cs-CZ',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(last.at)):histDate(last.at)):'Zatím bez uložené tržní hodnoty'}</div></div>${change!==null?`<div class="history-change ${change>=0?'up':'down'}">${change>0?'+':''}${esc(histMoney(change,currency))}${pct===null?'':` (${pct>0?'+':''}${fmt(pct,2)} %)`}<small>Změna hodnoty v zvoleném období</small></div>`:''}</div>${points.length?historyPlot(points,currency):`<div class="history-empty"><div class="history-empty-inner"><b>Historie hodnot zatím není k dispozici</b><p>${investments?'Chybí společný doložený stav investic nebo směnné kurzy. Chybějící pozice nejsou nuly.':'Po načtení skutečných hodnot z výpisů nebo jejich zadání se zde vykreslí plošný graf. Nákupní ceny nejsou tržní historie.'}</p><button class="button ghost tiny" data-action="${investments?'historyCapture':'historyAdd'}">${investments?'Uložit doložený bod':'+ Přidat hodnotu'}</button></div></div>`}${points.length<2&&all.length>points.length?`<p class="note">V tomto období ${points.length===1?'je jen jeden záznam':'nejsou žádné záznamy'}. Celkem je dostupných ${all.length} historických bodů.</p><button class="button secondary tiny" data-history-range="MAX">Zobrazit celou historii</button>`:points.length===1?'<p class="note">Zatím jeden záznam. K vykreslení vývoje jsou potřeba alespoň dva.</p>':''}${investments&&!xtb&&ui.account==='all'&&all.length<2?'<p class="note">Starší výpisy nepokrývají všech šest účtů. Pro srovnatelnou historii zvol XTB celkem nebo jednotlivý účet.</p><button class="button ghost tiny" data-action="historyXtb">Zobrazit historii XTB</button>':''}${xtb?'<p class="note">Srovnatelný součet tří účtů XTB, bez Fia, eTora a Coinbase; spojnice pouze mezi doloženými body.</p>':''}<div class="rowline"><span>Doložené body v období / celkem</span><b>${points.length} / ${all.length}</b></div>${investments?'<button class="button secondary tiny" data-action="investmentHistoryAdd">+ Přidat starší doložený stav</button>':''}<div class="history-ranges" aria-label="Období grafu">${HISTORY_RANGES.map(r=>`<button class="history-range ${ui.historyRange===r?'selected':''}" aria-pressed="${ui.historyRange===r}" data-history-range="${r}">${r}</button>`).join('')}</div><p class="note history-note">${investments?`Bez hotovosti, CFD, dluhopisů a dalšího majetku. Historické body jsou doložené stavy výpisů, mezi nimi nejsou denní data. Nové body se připravují automaticky při otevřené aplikaci pro každý účet s úplným oceněním, nejvýše jeden denně na účet. Celkový graf vyžaduje všech šest účtů. Kotace mohou být z různých obchodních dnů. ${last?esc((last.source||'')+' · '+(last.fxNote||'')):''} Změna zahrnuje také nákupy a prodeje; nejde o čistou výkonnost. Nové body jsou v pracovní kopii; pro synchronizaci je ulož do cloudu.`:`Změna hodnoty zahrnuje i vklady a výběry, nejde o čistou investiční výkonnost. Období končí posledním dostupným záznamem.${ui.account==='all'?' Souhrn pouze za investiční účty s kompletním záznamem ve stejném čase; přepočet uloženými kurzy. Dluhopisy a další majetek nejsou zahrnuty.':''}`}</p></section>`;}
function historyModal(at){const r=historyRows().find(x=>x.at===at),now=new Date(),local=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,16);const date=r?new Date(Date.parse(r.at)-new Date(r.at).getTimezoneOffset()*60000).toISOString().slice(0,16):local;modal(`${modalHeading('Záznam hodnoty účtů')}<form id="history-form" data-old-at="${esc(at||'')}"><div class="form-grid"><div class="span2"><label>Datum a čas ocenění</label><input id="h-at" type="datetime-local" value="${esc(date)}" required></div>${data.accounts.map((a,i)=>`<div><label>${esc(accLabel(a))} – celková hodnota účtu</label><input type="number" id="h-value-${i}" min="0" step="any" value="${esc(r?.values?.[a.id]??'')}" placeholder="Neznámá = prázdné"></div>`).join('')}<div><label>USD/CZK v době ocenění</label><input id="h-usd" type="number" min="0.000001" step="any" value="${esc(r?.rates?.USD??fx('USD'))}" required></div><div><label>EUR/CZK v době ocenění</label><input id="h-eur" type="number" min="0.000001" step="any" value="${esc(r?.rates?.EUR??fx('EUR'))}" required></div></div><p class="note">Zadej skutečnou celkovou hodnotu účtu včetně hotovosti z výpisu. Neznámé hodnoty nech prázdné. Pro souhrnný graf vyplň všechny účty ve stejném okamžiku. Kurzy jsou předvyplněné z nastavení – ověř je pro příslušný den.</p><div class="modal-footer"><button type="button" class="button secondary" data-action="closeModal">Zrušit</button><button type="submit" class="button">Uložit hodnoty</button></div></form>`);}
function historyManage(){const rows=historyRows().slice().sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));modal(`${modalHeading('Historie hodnot portfolia')}<p class="note">Skutečné hodnoty účtů, které lze doplnit z výpisů. Ukládají se do stejné JSON zálohy jako portfolio.</p>${rows.length?rows.map(r=>`<div class="rowline"><span><b>${esc(histDate(Date.parse(r.at)))}</b><br><span class="muted">${Object.keys(r.values).length} / ${data.accounts.length} účtů</span></span><div class="tagrow"><button class="button secondary tiny" data-history-edit="${esc(r.at)}">Upravit</button><button class="button secondary tiny" data-history-delete="${esc(r.at)}">Smazat</button></div></div>`).join(''):'<div class="placeholder">Žádné hodnoty nejsou uložené.</div>'}<div class="modal-footer"><button class="button secondary" data-action="closeModal">Zavřít</button><button class="button" data-action="historyAdd">+ Přidat hodnotu</button></div>`);}
function saveHistory(e){e.preventDefault();const d=new Date(inputValue('h-at')),old=e.target.dataset.oldAt,rates={USD:Number(inputValue('h-usd')),EUR:Number(inputValue('h-eur'))},values={};if(!Number.isFinite(+d)||!Object.values(rates).every(v=>Number.isFinite(v)&&v>0))return alert('Zkontroluj datum a kurzy.');for(let i=0;i<data.accounts.length;i++){const v=inputValue('h-value-'+i);if(v==='')continue;const n=Number(v);if(!Number.isFinite(n)||n<0)return alert('Zkontroluj hodnoty účtů.');values[data.accounts[i].id]=n;}if(!Object.keys(values).length)return alert('Vyplň alespoň jeden účet.');const at=d.toISOString(),rows=historyRows(),existing=rows.find(r=>r.at===at&&r.at!==old);if(existing&&!confirm('Pro stejný čas již existuje záznam. Nahradit ho?'))return;data.extensions.portfolioHistory=[...rows.filter(r=>r.at!==old&&r.at!==at),{at,values,rates}];save();closeModal();render();}

const MARKET_QUOTES=[["SP:SPX","S&P 500","Index",7430.93,0.7113969890654487,"bodů"],["XETR:VGLA","FTSE Global All-Cap","VGLA · Vanguard",4.4,0.686498855835246,"EUR"],["XETR:EUNL","Core MSCI World","EUNL · iShares",131.24,0.7407407407407433,"EUR"],["XETR:SXR8","Core S&P 500","SXR8 · iShares",742.7,0.6968924562069663,"EUR"],["XETR:VWCE","FTSE All-World","VWCE · Vanguard",170.36,0.6736792341330899,"EUR"],["XETR:SXRV","NASDAQ 100","SXRV · iShares",1490,1.277868406742792,"EUR"],["XETR:VGWD","FTSE All-World High Dividend","VGWD · Vanguard",83.26,0.7868296816366126,"EUR"],["OANDA:XAUUSD","Zlato (spot)","XAU/USD · trojská unce",3637.035,0.3144276795650868,"USD/oz"],["OANDA:XAGUSD","Stříbro (spot)","XAG/USD · trojská unce",null,null,"USD/oz"],["NASDAQ:IXIC","Nasdaq Composite","IXIC · index",25187.1508,0.6320214057295442,"bodů"],["CBOE:VIX","VIX","CBOE · index volatility",14.82,-5.484693877551017,"bodů"],["XETR:DAX","DAX","Německo · index",26305.62,1.409757081071532,"bodů"],["PSECZ:PX","PX","Praha · index",2609.31,0.2012234694151763,"bodů"],["COINBASE:BTCUSD","Bitcoin","BTC/USD · Coinbase",49492.34,0.6058834482382863,"USD"]];
const US_SECTORS=[["AMEX:XLP","Základní spotřeba","XLP · SPDR ETF",89.01,0.7242276790766103,"USD"],["AMEX:XLU","Energetické služby","XLU · SPDR ETF",43.69,0.7843137254901875,"USD"],["AMEX:XLK","Technologie","XLK · SPDR ETF",167.56,0.44961333253402075,"USD"],["AMEX:XLY","Zbytná spotřeba","XLY · SPDR ETF",119.01,0.5236928794661749,"USD"],["AMEX:XLV","Zdravotnictví","XLV · SPDR ETF",181.48,0.9568313306631058,"USD"],["AMEX:XLE","Energie","XLE · SPDR ETF",62.08,0.8774780630484225,"USD"],["AMEX:XLF","Finance","XLF · SPDR ETF",56.1,1.0446685878962505,"USD"],["AMEX:XLC","Komunikace","XLC · SPDR ETF",118.03,1.2090550505916624,"USD"],["AMEX:XLI","Průmysl","XLI · SPDR ETF",169.66,0.6466156492851655,"USD"],["AMEX:XLB","Materiály","XLB · SPDR ETF",49.73,0.851754208071374,"USD"],["AMEX:XLRE","Nemovitosti","XLRE · SPDR ETF",45.17,1.187275985663085,"USD"]];
const EU_SECTORS=[["STOXX:SX3P","Potraviny a nápoje","SX3P · STOXX Europe 600",710.09,0.11843496651393615,"bodů"],["STOXX:SX6P","Energetické služby","SX6P · STOXX Europe 600",590.25,0.22583712558581492,"bodů"],["STOXX:SX8P","Technologie","SX8P · STOXX Europe 600",972.02,0.3209792447183002,"bodů"],["STOXX:SXAP","Automobily a díly","SXAP · STOXX Europe 600",438.16,0.16001462990902215,"bodů"],["STOXX:SXDP","Zdravotnictví","SXDP · STOXX Europe 600",1301.03,0.22494241628214784,"bodů"],["STOXX:SXEP","Ropa a plyn","SXEP · STOXX Europe 600",556.71,-0.02334602399253205,"bodů"],["STOXX:SXFP","Finanční služby","SXFP · STOXX Europe 600",974.98,0.13865636843564122,"bodů"],["STOXX:SXKP","Telekomunikace","SXKP · STOXX Europe 600",299.06,0.06357279084552303,"bodů"],["STOXX:SXNP","Průmysl","SXNP · STOXX Europe 600",1179.34,0.16732208226810652,"bodů"],["STOXX:SXPP","Základní suroviny","SXPP · STOXX Europe 600",702.54,0.3055396916048059,"bodů"]];
const MARKET_HISTORY={"CBOE:VIX":["2026-12-24",[15.6,15.61,15.65,15.59,15.59,15.56,15.55,15.58,15.58,15.56,15.42,15.43,15.4,15.26,15.12,15.02,14.97,14.9,14.97,14.82,14.82]],"SP:SPX":["2026-12-24",[7419.34,7420.75,7431.22,7429.92,7432.19,7431.32,7433.33,7434.83,7425.79,7430.35,7429.24,7434.76,7422.46,7432.9,7430.93]],"XETR:VGLA":["2026-12-23",[4.3915,4.3895,4.391,4.392,4.393,4.395,4.3975,4.3975,4.3985,4.398,4.3995,4.392,4.396,4.4105,4.4055,4.4015,4.3985,4.398]],"XETR:EUNL":["2026-12-23",[130.985,130.94,130.945,131,131.01,131.07,131.13,131.14,131.215,131.2,131.22,131.05,131.15,131.59,131.42,131.33,131.215,131.23]],"XETR:SXR8":["2026-12-23",[741.72,741.4,741.32,741.46,741.46,741.68,742.1,742.26,742.56,742.52,742.58,741.64,742.18,744.44,743.76,742.96,742.54,742.5]],"XETR:VWCE":["2026-12-23",[170.04,169.94,170,170.04,170.08,170.14,170.2,170.22,170.3,170.28,170.3,170.04,170.2,170.76,170.56,170.42,170.3,170.32]],"XETR:SXRV":["2026-12-23",[1484.2,1481.6,1482,1482.6,1482.2,1483.6,1483,1482,1483.2,1483.4,1484.4,1481.2,1482.2,1491.4,1489.4,1488.4,1489.8]],"XETR:VGWD":["2026-12-23",[82.94,82.97,82.96,83.04,83.04,83.07,83.12,83.15,83.22,83.18,83.23,83.15,83.2,83.39,83.33,83.25,83.23,83.23]],"XETR:DAX":["2026-12-23",[26137.87,26162.84,26231.83,26261.32,26290.83,26282.38,26290.09,26303.49,26336.2,26327.9,26304.76,26256.16,26307.21,26375.79,26407.96,26372.4,26328.41,26314.42]],"OANDA:XAUUSD":["2026-12-24",[3655.895,3655.34,3654.155,3646.855,3646.9,3645.45,3642.98,3638.235,3638.795,3641.555,3643.78,3637.4,3640.705,3642.7,3634.595,3634.405,3633.33,3631.315,3630.02,3638.755,3637.035]],"NASDAQ:IXIC":["2026-12-24",[25204.6246,25243.4354,25221.6127,25229.8023,25227.356,25254.349,25247.9586,25209.451,25221.5089,25207.9541,25215.5839,25158.0784,25193.6466,25187.1508]],"PSECZ:PX":["2026-12-23",[2610.19,2613.27,2620.83,2618.29,2615.88,2610.39,2610.43,2608.33,2606.86,2607.7,2608.4,2611.1,2610.55,2613.11,2611.42,2609.31]],"COINBASE:BTCUSD":["2026-12-25",[49347.79,49581.93,48332.69,48568.07,49181.35,49521.95,49340.61,49664.92,49805.55,50342.78,50311.51,49743.09,49478.38]],"AMEX:XLP":["2026-12-24",[88.62,88.71,88.73,88.78,88.76,88.795,88.765,88.79,88.73,88.79,88.825,88.905,88.895,89]],"AMEX:XLU":["2026-12-24",[43.43,43.46,43.48,43.48,43.53,43.52,43.52,43.535,43.54,43.585,43.6,43.67,43.65,43.7]],"AMEX:XLK":["2026-12-24",[167.75,168.07,168.235,168.03,168.08,168.05,168.14,168.06,167.84,167.89,167.85,167.93,167.33,167.55]],"AMEX:XLY":["2026-12-24",[118.99,118.93,119.13,119.13,119.11,119.08,119.21,119.265,119.08,119.1,119.05,119.11,118.94,119.055]],"AMEX:XLV":["2026-12-24",[180.76,180.499,180.74,181.03,181.185,181.15,181.09,181.15,181.03,181.15,181.05,181.29,181.3,181.49]],"AMEX:XLE":["2026-12-24",[61.91,61.92,62.09,62.21,62.16,62.16,62.1,62.04,62.03,62.04,62.05,62.135,62.06,62.07]],"AMEX:XLC":["2026-12-24",[117.96,117.64,117.85,117.77,117.93,117.875,118.01,118.03,117.81,117.93,117.845,117.84,117.815,117.995]],"STOXX:SX3P":["2026-12-24",[709.24,709.25,709.39,709.64,709.43,709.56,709.73,709.61,709.76,709.56,709.61,709.77,709.76,709.97,710.19,710.21,710.13,710.13,710.09]],"STOXX:SX6P":["2026-12-24",[590.03,589.58,589.73,590,589.92,589.94,590.07,590.05,590.2,590.24,590.17,590.19,590.14,590.24,590.35,590.27,590.26,590.28,590.25]],"STOXX:SX8P":["2026-12-24",[973.17,972.94,973.39,973.16,973.12,972.92,973.21,973.3,973.26,972.4,971.84,971.9,971.88,971.98,972.09,972.06,972.01,972.03,972.02]],"STOXX:SXAP":["2026-12-24",[438.11,438.12,438.22,438.2,438.21,438.24,438.33,438.23,438.26,438.3,438.16]],"STOXX:SXDP":["2026-12-24",[1299.23,1299.87,1299.9,1300.07,1299.77,1299.41,1299.48,1299.38,1299.75,1300.01,1300.07,1300.35,1300.27,1300.8,1301.34,1301.28,1301.13,1301.03]],"STOXX:SXEP":["2026-12-24",[556.98,557.31,557.48,557.47,557.39,557.47,557.37,557.61,557.83,557.1,556.57,556.63,556.62,556.67,556.74,556.74,556.71,556.7,556.71]],"STOXX:SXFP":["2026-12-24",[975.17,975.48,975.23,975.25,974.96,974.98,975.09,974.65,974.51,974.27,974.15,974.42,974.45,974.79,975.16,975.18,974.98,975.02,974.98]],"STOXX:SXKP":["2026-12-24",[299.03,298.71,298.93,298.94,298.94,298.96,299.04,299.01,299.08,298.94,298.93,298.98,298.98,299.03,299.08,299.08,299.05,299.06]],"STOXX:SXNP":["2026-12-24",[1179.64,1179.34,1179.94,1179.69,1179.73,1179.64,1179.77,1179.7,1179.84,1179.27,1178.8,1178.99,1178.97,1179.22,1179.49,1179.46,1179.32,1179.36,1179.34]],"STOXX:SXPP":["2026-12-24",[706.75,706.63,706.83,706.82,705.69,705.52,705.22,704.64,704.1,702.31,702.09,702.24,702.1,702.44,702.83,702.63,702.52,702.59,702.54]],"AMEX:XLF":["2026-12-24",[54.91,54.95,55.25,55.52,56.1],"5D"],"AMEX:XLI":["2026-12-24",[165.98,166.75,166.44,168.57,169.66],"5D"],"AMEX:XLB":["2026-12-24",[48.96,48.85,48.89,49.31,49.73],"5D"],"AMEX:XLRE":["2026-12-24",[44.3,43.94,44.24,44.64,45.17],"5D"]};

const MARKET_ONLINE_KEY='moje-investice-2027-market-online';
const marketOnline=false; // Legacy preference deliberately ignored: no embedded widgets.
const marketNumber=(n,d=2)=>new Intl.NumberFormat('cs-CZ',{minimumFractionDigits:d,maximumFractionDigits:d}).format(n);
function marketLink(symbol){return 'https://www.tradingview.com/symbols/'+symbol.replace(':','-')+'/';}
function sparkline(symbol){
  const hist=watchHistory(symbol);
  if(!hist||hist[1].length<2)return '<div class="spark-empty" title="Historická data zatím nejsou dostupná">Bez historie</div>';
  const [date,values]=hist, lo=Math.min(...values),hi=Math.max(...values),range=hi-lo||1, w=160,h=44;
  const points=values.map((v,i)=>[2+i*(w-4)/(values.length-1),4+(hi-v)/range*(h-12)]);
  const path=points.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(2)},${y.toFixed(2)}`).join(' '), last=points.at(-1), cls=values.at(-1)>=values[0]?'up':'down';
  const id='spark-'+symbol.replace(/[^a-zA-Z0-9]/g,'-');
  return `<div class="spark-wrap ${cls}" title="${esc(date)} · ${hist[2]==='CBOE5D'?'5 denních závěrů Cboe':hist[2]==='BTC24H'?'24 hodin · dokončené hodinové svíčky Coinbase':hist[2]==='5D'?'5 obchodních dnů · denní závěry · Stock Analysis / S&P Global':symbol==='COINBASE:BTCUSD'?'posledních 24 hodin':'poslední dostupná seance'} · vzorkované závěry svíček"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Vývoj ceny ${esc(date)}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop offset="0%" stop-color="currentColor" stop-opacity=".25"/><stop offset="100%" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs><path d="${path} L${last[0]},${h-4} L2,${h-4} Z" fill="url(#${id})"/><path d="M2,${h-4} H${w-2}" fill="none" stroke="currentColor" stroke-opacity=".30" stroke-dasharray="2 4"/><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="currentColor"/></svg></div>`;
}
function quoteChange(change){if(!Number.isFinite(change))return '<span class="market-change">—</span>';return `<span class="market-change ${change<0?'negative':change>0?'positive':''}">${change>0?'+':''}${marketNumber(change)} %</span>`}
function sparkDate(symbol){const h=watchHistory(symbol);return h?new Date(h[0]+'T12:00:00').toLocaleDateString('cs-CZ',{day:'numeric',month:'numeric'}):'—'}
const VIX_BANDS=[
 {max:15,range:'Pod 15',label:'Klidný trh',color:'#16a34a'},
 {max:20,range:'15–20',label:'Běžná volatilita',color:'#84cc16'},
 {max:30,range:'20–30',label:'Zvýšená nervozita',color:'#eab308'},
 {max:40,range:'30–40',label:'Vysoký strach',color:'#f97316'},
 {max:Infinity,range:'40 a více',label:'Extrémní nervozita',color:'#dc2626'}
];
function vixBand(value){return Number.isFinite(value)&&value>=0?VIX_BANDS.find(b=>value<b.max):null;}
function vixStatus(value){const band=vixBand(value);return band?`<span class="vix-status"><i class="vix-dot" style="--vix-color:${band.color}" aria-hidden="true"></i>${esc(band.label)}</span>`:'';}
function vixGuide(value){const active=vixBand(value);return `<div class="vix-guide"><div class="vix-guide-title"><b>VIX · orientace na trhu</b><span>Podle uložené kotace: ${marketNumber(value)} bodů</span></div><div class="vix-guide-grid">${VIX_BANDS.map(b=>`<div class="vix-band ${b===active?'vix-current':''}" ${b===active?'aria-current="true"':''}><i class="vix-dot" style="--vix-color:${b.color}" aria-hidden="true"></i><div><b>${esc(b.range)}</b><span>${esc(b.label)}</span>${b===active?'<small>Aktuální pásmo uložené kotace</small>':''}</div></div>`).join('')}</div><p>Orientační pásma očekávané volatility, nikoli nákupní nebo prodejní signály. Dolní hranice patří do nového pásma.</p></div>`;}


/* Native watch cards: no third-party frames. Public data only, independent of portfolio. */
const WATCH_PERIOD=30*60*1000;
const WATCH_KEYS={vix:'mi-public-vix-native-v2',btc:'mi-public-btcusd-native-v1'};
const watchState={vix:{row:null,busy:false,next:0,message:'Čeká na načtení.'},btc:{row:null,busy:false,next:0,message:'Čeká na načtení.'}};
const watchTime=t=>new Date(t).toLocaleString('cs-CZ',{timeZone:'Europe/Prague'});
function watchValid(r,k,now){
 return !!r&&Number.isFinite(r.fetchedAt)&&r.fetchedAt>0&&r.fetchedAt<=now+60000&&Number.isFinite(r.end)&&r.end>0&&r.end<=now&&typeof r.date==='string'&&r.date===new Date(r.end).toISOString().slice(0,10)&&Array.isArray(r.values)&&r.values.length===(k==='vix'?5:25)&&r.values.every(v=>Number.isFinite(v)&&v>0&&(k!=='vix'||v<1000))&&r.price===r.values.at(-1)&&Number.isFinite(r.change)&&Math.abs(r.change-(r.price/r.values[k==='vix'?3:0]-1)*100)<1e-8;
}
function watchGet(k){
 const st=watchState[k];if(!st.row){try{const r=JSON.parse(readLocal(WATCH_KEYS[k])||'null');if(watchValid(r,k,Date.now()))st.row=r;}catch{}}
 return st.row;
}
function watchParseVix(raw,now){
 const lines=raw.trim().replace(/^\uFEFF/,'').split(/\r?\n/);if(!/^DATE,OPEN,HIGH,LOW,CLOSE$/i.test(lines[0].trim()))throw Error('Neplatná hlavička VIX.');
 const rows=new Map();
 for(const l of lines.slice(1)){const [date,,,,close]=l.trim().split(',');const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);if(!m)continue;const d=m[3]+'-'+m[1]+'-'+m[2],end=Date.parse(d+'T00:00:00Z'),v=Number(close);if(Number.isFinite(end)&&end<=now&&new Date(end).toISOString().slice(0,10)===d&&v>0&&v<1000)rows.set(end,v);}
 const a=[...rows].sort((a,b)=>a[0]-b[0]).slice(-5);if(a.length!==5)throw Error('Neúplná historie VIX.');
 const values=a.map(x=>x[1]),end=a.at(-1)[0],price=values.at(-1);
 return {end,date:new Date(end).toISOString().slice(0,10),values,price,change:(price/values[3]-1)*100,fetchedAt:now};
}
function watchParseBtc(body,now){
 if(!Array.isArray(body))throw Error('Neplatné svíčky BTC.');
 const rows=new Map();for(const a of body){if(!Array.isArray(a)||a.length<5)continue;const t=a[0]*1000+3600000,v=a[4];if(Number.isSafeInteger(a[0])&&a[0]>0&&a[0]%3600===0&&t<=now&&typeof v==='number'&&Number.isFinite(v)&&v>0)rows.set(t,v);}
 const a=[...rows].sort((a,b)=>a[0]-b[0]).slice(-25);
 if(a.length!==25||a.some((x,i)=>i>0&&x[0]-a[i-1][0]!==3600000)||now-a.at(-1)[0]>2*3600000)throw Error('Neúplná nebo stará historie BTC.');
 const values=a.map(x=>x[1]),end=a.at(-1)[0],price=values.at(-1);
 return {end,date:new Date(end).toISOString().slice(0,10),values,price,change:(price/values[0]-1)*100,fetchedAt:now};
}
function watchSymbolKey(symbol){return symbol==='CBOE:VIX'?'vix':symbol==='COINBASE:BTCUSD'?'btc':null;}
function watchRow(symbol){const k=watchSymbolKey(symbol);return k?watchGet(k):null;}
function watchHistory(symbol){const r=watchRow(symbol);return r?[r.date,r.values,symbol==='CBOE:VIX'?'CBOE5D':'BTC24H']:MARKET_HISTORY[symbol];}
function watchVixGuide(){
 const v=watchDisplay(MARKET_QUOTES.find(q=>q[0]==='CBOE:VIX'));
 return '<div id="watch-vix-guide">'+vixGuide(v.price).replace('Podle uložené kotace:',esc(v.source)+':').replace('Aktuální pásmo uložené kotace','Pásmo tohoto údaje')+'<p class="note">Stupnice používá stejnou hodnotu jako dlaždice. '+esc(watchState.vix.message)+' Cboe denní závěr je doplňkový zdroj. <a href="https://www.cboe.com/tradable_products/vix/vix_historical_data" target="_blank" rel="noopener noreferrer">Zdroj Cboe</a></p></div>';
}
async function watchFetch(k,manual=false){
 const st=watchState[k],now=Date.now();if(st.busy||now<st.next)return;
 st.busy=true;st.next=now+WATCH_PERIOD;
 try{
  const url=k==='vix'?'https://cdn-api.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv':'https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600';
  const res=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Zdroj nedostupný');
  const body=k==='vix'?await res.text():await res.json(),r=k==='vix'?watchParseVix(body,Date.now()):watchParseBtc(body,Date.now()),prev=watchGet(k);
  if(!watchValid(r,k,Date.now())||(prev&&r.end<prev.end))throw Error('Neplatná nebo starší data.');
  st.row=r;writeLocal(WATCH_KEYS[k],JSON.stringify(r));st.message='Načteno '+watchTime(r.fetchedAt)+'.';
 }catch{st.message='Obnovení se nezdařilo; poslední dostupná data zachována.';}
 finally{st.busy=false;const el=$('#watch-market-card');if(loaded&&cloud.session&&ui.view==='overview'&&el)el.outerHTML=marketCard();}
}
function refreshNativeWatch(manual=false){
 if(!loaded||!cloud.session||ui.view!=='overview'||document.hidden)return;
 if(manual){for(const st of Object.values(watchState))if(!st.busy&&Date.now()+WATCH_PERIOD-st.next>=60000)st.next=0;}
 void watchFetch('vix',manual);void watchFetch('btc',manual);
}
setInterval(refreshNativeWatch,5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshNativeWatch();});


/* Compact percentage-first market board; no chart, iframe or additional portfolio API credits. */
const WATCH_SNAPSHOT_READ='2026-12-28';
const WATCH_SNAPSHOT={"SP:SPX":{"price":7430.93,"change":0.7113969890654487},"XETR:VGLA":{"price":4.417,"change":0.3863636363636241},"XETR:EUNL":{"price":132.005,"change":0.5829015544041347},"XETR:SXR8":{"price":748.06,"change":0.721691126969153},"XETR:VWCE":{"price":171.04,"change":0.39915473115753597},"XETR:SXRV":{"price":1491.4,"change":0.09395973154363027},"XETR:VGWD":{"price":83.77,"change":0.6125390343502173},"OANDA:XAUUSD":{"price":3599.88,"change":-1.0215738919201973},"NASDAQ:IXIC":{"price":25187.1508,"change":0.6320214057295442},"CBOE:VIX":{"price":17.14,"change":15.654520917678813},"XETR:DAX":{"price":26321.85,"change":0.061697842514259554},"PSECZ:PX":{"price":2624.39,"change":0.5779305640188375},"COINBASE:BTCUSD":{"price":48290.61,"change":-1.9280470869403328},"AMEX:XLP":{"price":89.01,"change":0.7242276790766103},"AMEX:XLU":{"price":43.69,"change":0.7843137254901875},"AMEX:XLK":{"price":167.56,"change":0.44961333253402075},"AMEX:XLY":{"price":119.01,"change":0.5236928794661749},"AMEX:XLV":{"price":181.48,"change":0.9568313306631058},"AMEX:XLE":{"price":62.08,"change":0.8774780630484225},"AMEX:XLF":{"price":56.1,"change":1.0446685878962505},"AMEX:XLC":{"price":118.03,"change":1.2090550505916624},"AMEX:XLI":{"price":169.66,"change":0.6466156492851655},"AMEX:XLB":{"price":49.73,"change":0.851754208071374},"AMEX:XLRE":{"price":45.17,"change":1.187275985663085}};

/* Daily sector snapshot: public market numbers only. Reading the shared file uses no quote-provider credits. */
const SECTOR_CACHE_KEY='mi-public-sector-daily-v1';
const SECTOR_SYMBOLS=new Map([...US_SECTORS,...EU_SECTORS].map(q=>[q[0],q]));
const DAILY_SYMBOLS=new Map([...US_SECTORS,...EU_SECTORS,...MARKET_QUOTES.filter(q=>q[0]!=='COINBASE:BTCUSD')].map(q=>[q[0],q]));
function sectorDate(ts){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(ts));}
function validateSectorDaily(raw,now){
 if(raw?.schema!==1||!raw.rows||typeof raw.rows!=='object'||Array.isArray(raw.rows)||!Number.isSafeInteger(raw.checkedAt)||raw.checkedAt<0||raw.checkedAt>now+120000)throw Error('Neplatná sektorová dávka.');
 const rows={};
 for(const [symbol,r] of Object.entries(raw.rows)){
  const q=DAILY_SYMBOLS.get(symbol);if(!q||!r||!Number.isFinite(r.price)||r.price<=0||r.price>=1e9||!Number.isFinite(r.change)||Math.abs(r.change)>1000||!Number.isSafeInteger(r.sessionTime)||r.sessionTime<946684800||r.sessionTime*1000>now+120000||!Number.isSafeInteger(r.fetchedAt)||r.fetchedAt<r.sessionTime*1000||r.fetchedAt>raw.checkedAt||r.currency!==(q[5]==='bodů'?null:q[5]==='USD/oz'?'USD':q[5])||typeof r.mode!=='string'||r.mode.length>80||!Number.isFinite(r.previous)||r.previous<=0||Math.abs((r.price/r.previous-1)*100-r.change)>.02)continue;
  rows[symbol]={price:r.price,change:r.change,sessionTime:r.sessionTime,fetchedAt:r.fetchedAt,currency:r.currency,mode:r.mode,previous:r.previous};
 }
 return {schema:1,checkedAt:raw.checkedAt,rows};
}
function loadSectorDaily(){try{return validateSectorDaily(JSON.parse(readLocal(SECTOR_CACHE_KEY)||'null'),Date.now())}catch{return {schema:1,checkedAt:0,rows:{}};}}
let sectorDaily=loadSectorDaily(),sectorDailyBusy=false,sectorDailyNext=0,sectorDailyMessage='';
function sectorDailyRow(symbol){return sectorDaily.rows[symbol]||null;}
function sectorSessionLabel(r){
 const exchangeZone=r.currency==='USD'?'America/New_York':'Europe/Prague';
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:exchangeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(r.sessionTime*1000));
 const delay=/delayed_streaming_(\d+)/.exec(r.mode);
 return 'Seance '+day+(delay?' · zpoždění '+Math.round(Number(delay[1])/60)+' min':' · čas kotace neověřen');
}
async function refreshSectorDaily(manual=false){
 if(manual&&!sectorDailyBusy&&Date.now()+5*60000-sectorDailyNext>=60000)sectorDailyNext=0;
 if(sectorDailyBusy||Date.now()<sectorDailyNext||!loaded||!cloud.session||ui.view!=='overview'||document.hidden)return;
 sectorDailyBusy=true;sectorDailyNext=Date.now()+5*60000;
 try{
  const res=await fetch('./sector-quotes.json',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error('Dávka nedostupná');
  const next=validateSectorDaily(await res.json(),Date.now());
  if(next.checkedAt<sectorDaily.checkedAt)throw Error('Starší dávka');
  const merged={...sectorDaily.rows};
  for(const [symbol,r] of Object.entries(next.rows)){const old=merged[symbol];if(!old||r.sessionTime>old.sessionTime||r.sessionTime===old.sessionTime&&r.fetchedAt>=old.fetchedAt)merged[symbol]=r;}
  sectorDaily={...next,rows:merged};writeLocal(SECTOR_CACHE_KEY,JSON.stringify(sectorDaily));sectorDailyMessage='';
 }catch{sectorDailyMessage='Sdílenou dávku se nepodařilo načíst; zachovány poslední dostupné údaje.';}
 finally{sectorDailyBusy=false;const el=$('#watch-sectors-card'),market=$('#watch-market-card');if(loaded&&cloud.session&&ui.view==='overview'){if(el)el.outerHTML=sectorsCard();if(market)market.outerHTML=marketCard();}}
}
setInterval(refreshSectorDaily,15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshSectorDaily();});

function watchDisplay(q){
 const [symbol,name,detail,p,c,unit]=q,k=watchSymbolKey(symbol),r=watchRow(symbol),snap=WATCH_SNAPSHOT[symbol],status=k?watchState[k].message:'',row=sectorDailyRow(symbol);
 // Shared TradingView snapshot is primary; a genuinely newer Cboe daily close can supersede VIX. BTC remains on Coinbase.
 const useDirect=r&&(k==='btc'||k==='vix'&&(!row?r.date>=WATCH_SNAPSHOT_READ:r.date>sectorDate(row.sessionTime*1000)));
 if(useDirect)return {symbol,name,detail,unit,price:r.price,change:r.change,source:k==='vix'?'Cboe · závěr '+r.date:'Coinbase · '+watchTime(r.end),basis:k==='btc'?'24 h':'denní změna',status,old:k==='vix'?r.date!==sectorDate(Date.now()):Date.now()-r.end>2*3600000};
 if(row)return {symbol,name,detail,unit,price:row.price,change:row.change,source:'TradingView · '+sectorSessionLabel(row)+' · načteno '+watchTime(row.fetchedAt),basis:'proti předchozímu závěru',status,old:sectorDate(row.sessionTime*1000)!==sectorDate(Date.now())||sectorDate(row.fetchedAt)!==sectorDate(Date.now())};
 return {symbol,name,detail,unit,price:snap?.price??p,change:snap?.change??c,source:snap?'Záloha · načteno 28. 12. · seance nepotvrzena':p===null?'Kotace zatím nedostupná':'Záloha · načteno 25. 12.',basis:'denní změna',status,old:true};
}
function watchPercentRow(q){
 const v=watchDisplay(q),symbol=v.symbol;
 return `<a class="watch-percent-row" href="${marketLink(symbol)}" target="_blank" rel="noopener noreferrer" title="Otevřít aktuální detail v TradingView"><div class="watch-percent-name"><b>${esc(v.name)}</b><small>${esc(v.detail)}</small>${symbol==='CBOE:VIX'?vixStatus(v.price):''}</div><div class="watch-percent-value">${quoteChange(v.change)}<small>${marketNumber(v.price,symbol==='XETR:VGLA'?3:2)} ${esc(v.unit)} · ${esc(v.basis)}</small><small class="${v.old?'watch-old':''}">${esc(v.source)}</small></div></a>`;
}
function watchPercentTile(q){
 const v=watchDisplay(q),symbol=v.symbol;
 return `<a class="market-tile watch-percent-tile" href="${marketLink(symbol)}" target="_blank" rel="noopener noreferrer" title="Otevřít aktuální detail v TradingView"><span class="market-label">${esc(v.name)}</span><span class="market-detail">${esc(v.detail)}</span><div class="watch-tile-percent">${quoteChange(v.change)}</div><span class="market-detail">${esc(v.basis)}</span><div class="watch-tile-price">${Number.isFinite(v.price)?marketNumber(v.price,symbol==='XETR:VGLA'?3:2):'—'} <small>${esc(v.unit)}</small></div>${symbol==='CBOE:VIX'?vixStatus(v.price):''}<small class="watch-native-source ${v.old?'watch-old':''}">${esc(v.source)}</small></a>`;
}
function marketCard(){
 return `<section class="card market-card" id="watch-market-card"><div class="card-title market-heading"><div><h2>Sledované trhy</h2><p>Procentní změny · bez grafů</p></div><button class="button secondary tiny" data-action="watchRefresh">Obnovit přehled</button></div><p class="market-notice">TradingView: společná dávka po–pá v 16:30 (Praha); čas načtení není čas kotace. Aplikace čte sdílený soubor každých 5 minut při otevřeném přehledu. BTC a doplňkový denní závěr Cboe se zkoušejí obnovit každých 30 minut. Nejde o živý přenos.</p><div class="watch-tile-grid">${MARKET_QUOTES.map(watchPercentTile).join('')}</div><p class="note">Společná kontrola: ${sectorDaily.checkedAt?esc(watchTime(sectorDaily.checkedAt)):'zatím neprovedena'} · ${esc(sectorDailyMessage)} BTC: ${esc(watchState.btc.message)}</p>${watchVixGuide()}<p class="note market-note">VIX dlaždice a stupnice používají shodnou hodnotu. Růst VIX znamená růst očekávané volatility, nikoli výnos. Procenta jsou změny cen, nikoli výkonnost portfolia.</p></section>`;
}
function sectorGroup(title,subtitle,quotes){return `<div class="sector-group"><div class="sector-title"><h3>${title}</h3><span>${subtitle}</span></div><div class="watch-percent-list">${quotes.map(watchPercentRow).join('')}</div></div>`;}
function sectorsCard(){const count=Object.keys(sectorDaily.rows).filter(s=>SECTOR_SYMBOLS.has(s)).length;return `<section id="watch-sectors-card" class="card market-card sectors-card"><div class="card-title market-heading"><div><h2>Vývoj akciových sektorů</h2><p>Procentní změny · USA a Evropa · plán po–pá 16:30 (Praha)</p></div></div><div class="sector-grid">${sectorGroup('USA','11 sektorových ETF · USD',US_SECTORS)+sectorGroup('Evropa','10 indexů STOXX Europe 600 · body',EU_SECTORS)}</div><p class="note market-note">Poslední společná kontrola: ${sectorDaily.checkedAt?esc(watchTime(sectorDaily.checkedAt)):'zatím neprovedena'} · načtené sektory ${count}/21. ${esc(sectorDailyMessage)} Jedna plánovaná dávka v pracovní dny; její načtení aplikací nespotřebovává kredity Twelve Data. Starší seance a nedostupné symboly zůstávají označené. Čas načtení není čas kotace. Klepnutím otevřeš online detail.</p></section>`;}

function validateMarketQuote(q,s,today) {
 if(!q||!s||typeof q!=='object'||String(q.positionId)!==String(s.id)||q.accountId!==s.accountId||q.ticker!==s.ticker)throw Error('Kotace neodpovídá pozici.');
 if(typeof q.price!=='number'||!Number.isFinite(q.price)||q.price<=0||!['USD','EUR','CZK'].includes(q.currency))throw Error('Neplatná cena nebo měna kotace.');
 if(typeof q.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(q.date)||!Number.isFinite(Date.parse(q.date+'T00:00:00Z'))||new Date(q.date+'T00:00:00Z').toISOString().slice(0,10)!==q.date||q.date>today)throw Error('Neplatné datum kotace.');
 if(typeof q.source!=='string'||!q.source.trim()||q.source.length>120)throw Error('Chybí zdroj kotace.');
 return {positionId:String(s.id),accountId:s.accountId,ticker:s.ticker,price:q.price,currency:q.currency,date:q.date,source:q.source.trim()};
}
function stageMarketQuotes(rows,positions,today) {
 if(!Array.isArray(rows)||!rows.length||rows.length>30000)throw Error('Soubor musí obsahovat pole kotací.');
 const byId=new Map(),seen=new Set(),out=[];
 for(const s of positions){const id=String(s.id);if(byId.has(id))throw Error('Duplicitní ID pozice.');byId.set(id,s);}
 for(const q of rows){const id=String(q?.positionId);if(seen.has(id))throw Error('Duplicitní kotace.');seen.add(id);const s=byId.get(id),v=validateMarketQuote(q,s,today);let prev=null;try{prev=validateMarketQuote(s.marketQuote,s,today)}catch{}if(prev&&prev.date>v.date)throw Error('Starší kotace nesmí nahradit novější.');out.push([s,v]);}
 return out;
}
function marketValuation(positions,rates,today,getQuote=s=>validateMarketQuote(s.marketQuote,s,today)) {
 let count=0,total=0,oldest=null;
 for(const s of positions){try{const q=getQuote(s),qty=Number(s.qty),rate=q.currency==='CZK'?1:rates[q.currency];if(!Number.isFinite(qty)||qty<0||!Number.isFinite(rate)||rate<=0)continue;const value=qty*q.price*rate;if(!Number.isFinite(value)||!Number.isFinite(total+value))continue;total+=value;count++;oldest=oldest===null||q.date<oldest?q.date:oldest;}catch{}}
 return {count,total,oldest,complete:positions.length>0&&count===positions.length};
}

const autoMarket={token:null,rows:new Map(),mappings:null,busy:false,lastAt:0,nextAt:0,round:0,eligible:null,failed:0,message:'Čeká na první načtení.'};
function explicitUsSymbol(s){return !s?.demo&&typeof s?.ticker==='string'&&/^[A-Z][A-Z0-9-]{0,14}\.US$/i.test(s.ticker)?s.ticker.toUpperCase().slice(0,-3):null}
function mappedUsSymbol(s,positions,accounts){
 const explicit=explicitUsSymbol(s);if(explicit)return explicit;
 if(!s||s.demo||typeof s.ticker!=='string'||!/^[A-Z][A-Z0-9-]{0,14}$/i.test(s.ticker)||typeof s.name!=='string'||!s.name.trim())return null;
 const acct=accounts.find(a=>a.id===s.accountId);
 if(acct?.broker!=='XTB'||acct.currency!=='USD')return null;
 const sym=s.ticker.toUpperCase(),name=s.name.trim().toLowerCase();
 const same=positions.filter(p=>explicitUsSymbol(p)===sym&&accounts.some(a=>a.id===p.accountId&&a.broker==='XTB'));
 if(!same.length||same.some(p=>typeof p.name!=='string'||p.name.trim().toLowerCase()!==name))return null;
 return sym;
}
function parseMarketMappings(result){
 if(!Array.isArray(result.mappings)||result.mappings.length>30000)throw Error('Neplatné přiřazení instrumentů.');
 const mapped=new Map(),symbols=new Set();
 for(const x of result.mappings){
  if(!x||typeof x.positionId!=='string'||!x.positionId||x.positionId.length>200||mapped.has(x.positionId)||typeof x.accountId!=='string'||typeof x.ticker!=='string'||typeof x.name!=='string'||typeof x.symbol!=='string'||!/^[A-Z][A-Z0-9-]{0,14}$/.test(x.symbol))throw Error('Neplatné přiřazení instrumentu.');
  mapped.set(x.positionId,x);symbols.add(x.symbol);
 }
 if(symbols.size!==result.eligible||result.quotes.some(q=>!symbols.has(q.symbol)))throw Error('Neshoda přiřazených kotací.');
 return mapped;
}
function mappedServerSymbol(s,mappings){
 if(!s||s.demo||!mappings)return null;
 const x=mappings.get(String(s.id));
 return x&&x.accountId===String(s.accountId)&&x.ticker===s.ticker&&x.name===s.name?x.symbol:null;
}
function usQuoteSymbol(s){
 if(cloud.session&&autoMarket.token===cloud.session.access_token&&autoMarket.mappings)return mappedServerSymbol(s,autoMarket.mappings);
 return mappedUsSymbol(s,allStocks(),data.accounts);
}
function parseServerMarket(result,now){
 if(!result||!Array.isArray(result.quotes)||result.quotes.length>500||!Number.isInteger(result.eligible)||result.eligible<0||result.eligible>500||!Number.isInteger(result.reserved)||result.reserved<0||result.reserved>6||!Number.isInteger(result.failed)||result.failed<0||result.failed>result.reserved)throw Error('Neplatná odpověď cen.');
 const rows=new Map();
 for(const r of result.quotes){
  if(typeof r?.symbol!=='string'||!/^[A-Z][A-Z0-9-]{0,14}$/.test(r.symbol)||rows.has(r.symbol)||r.currency!=='USD'||!['NASDAQ','NYSE','NYSE AMERICAN','NYSE ARCA'].includes(r.exchange)||typeof r.price!=='number'||!Number.isFinite(r.price)||r.price<=0||r.price>=1e9)throw Error('Neplatná tržní kotace.');
  const t=Date.parse(r.quote_time),f=Date.parse(r.fetched_at);
  if(!Number.isFinite(t)||!Number.isFinite(f)||t<946684800000||t>now+120000||f>now+120000||f<t-120000)throw Error('Neplatný čas kotace.');
  rows.set(r.symbol,{price:r.price,date:new Date(t).toISOString().slice(0,10),quoteTime:new Date(t).toISOString(),fetchedAt:new Date(f).toISOString(),exchange:r.exchange});
 }
 if(rows.size>result.eligible)throw Error('Neplatné pokrytí kotací.');
 return rows;
}
function resetAutoMarket(){
 Object.assign(autoMarket,{token:cloud.session?.access_token||null,rows:new Map(),mappings:null,busy:false,lastAt:0,nextAt:0,round:0,eligible:null,failed:0,message:'Čeká na první načtení.'});
}
function autoMarketPaint(){
 if(!loaded||!cloud.session||!['overview','portfolio'].includes(ui.view)||document.hidden||$('#modal-overlay')||document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))return;
 // Public widget iframes must not be reloaded every minute.
 if(marketOnline&&ui.view==='overview'){const panel=$('#auto-market-panel'),value=$('#market-valuation-panel'),watch=$('#price-watch-panel');if(panel)panel.outerHTML=marketRefreshCard();if(value)value.outerHTML=valuationCard(stocks());if(watch){const open=watch.querySelector('details')?.open;watch.outerHTML=priceWatchCard(stocks());const details=$('#price-watch-panel details');if(details&&open)details.open=true;}return;}
 render();
}
async function refreshAutoMarket(manual=false){
 if(cloud.viewer)return;
 void refreshBtcMarket(manual);
 if(!cloud.session||!loaded||cloud.busy||document.hidden)return;
 const token=cloud.session.access_token;
 if(autoMarket.token!==token)resetAutoMarket();
 const now=Date.now();
 if(autoMarket.busy||(!manual&&now<autoMarket.nextAt))return;
 if(manual&&now-autoMarket.lastAt<65000){autoMarket.message='Další ruční požadavek je možný nejdříve za '+Math.ceil((65000-now+autoMarket.lastAt)/1000)+' s.';autoMarketPaint();return;}
 if(manual||autoMarket.round===0)autoMarket.round=0;
 autoMarket.busy=true;autoMarket.lastAt=now;autoMarket.message='Načítám ceny…';
 autoMarketPaint();
 try{
  const result=await cloudRequest('/functions/v1/market-refresh-v2',{method:'POST',token,body:{},timeoutMs:25000});
  if(cloud.session?.access_token!==token||autoMarket.token!==token)return;
  const rows=parseServerMarket(result,Date.now()),mappings=parseMarketMappings(result);
  autoMarket.mappings=mappings;
  for(const [sym,row] of rows){const prev=autoMarket.rows.get(sym);if(!prev||row.quoteTime>=prev.quoteTime)autoMarket.rows.set(sym,row);}
  autoMarket.eligible=result.eligible;autoMarket.failed=result.failed;
  autoMarket.round++;
  const more=result.reserved===6&&autoMarket.round<Math.max(1,Math.min(84,Math.ceil(result.eligible/6)));
  autoMarket.nextAt=Date.now()+(more?65000:30*60*1000);
  if(!more)autoMarket.round=0;
  autoMarket.message=result.failed?'Některé kotace se nepodařilo načíst. Předchozí ceny zachovány.':more?'Další dávka přibližně za minutu.':'Načtení dokončeno; další kontrola za 30 minut.';
 }catch(e){
  if(cloud.session?.access_token!==token||autoMarket.token!==token)return;
  autoMarket.round=0;autoMarket.nextAt=Date.now()+30*60*1000;
  autoMarket.message=e.status===401?'Přihlášení vypršelo. Přihlas se znovu.':'Načtení cen se nezdařilo. Předchozí ceny zachovány.';
 }finally{
  if(autoMarket.token===token){autoMarket.busy=false;autoMarketPaint();}
 }
}
function marketRefreshCard(){
 const ss=allStocks(),syms=new Set(ss.map(usQuoteSymbol).filter(Boolean));
 const matched=ss.filter(s=>usQuoteSymbol(s));
 const active=autoMarket.token===cloud.session?.access_token;
 const rows=active?[...autoMarket.rows].filter(([s])=>syms.has(s)):[];
 const newest=rows.map(([,r])=>r.fetchedAt).sort().at(-1);
 const time=newest?new Date(newest).toLocaleString('cs-CZ',{timeZone:'Europe/Prague'}):'—';
 return '<div id="auto-market-panel" class="card settings-box"><div class="card-title"><div><h2>Automatické tržní ceny</h2><p>Twelve Data · americké kotace; Coinbase · BTC/EUR · po přihlášení</p></div><button class="button secondary tiny" data-action="refreshAutoMarket" '+(active&&autoMarket.busy?'disabled':'')+'>'+(active&&autoMarket.busy?'Načítám…':'Aktualizovat ceny')+'</button></div><div class="rowline"><span>Pokrytí americkými cenami</span><b>'+rows.length+' / '+syms.size+' titulů</b></div><div class="rowline"><span>Pokryté americké pozice napříč účty</span><b>'+matched.filter(s=>active&&autoMarket.rows.has(usQuoteSymbol(s))).length+' / '+matched.length+'</b></div><div class="rowline"><span>Poslední stažení kotace (Praha)</span><b>'+esc(time)+'</b></div><div class="rowline"><span>Limit serveru</span><b>6 / min · 700 / 24 h</b></div><div class="rowline"><span>České akcie (uložené ceny BCPP)</span><b>'+allStocks().filter(s=>pseSnapshotFor(s)||xtbPublicSnapshotFor(s)?.currency==='CZK').length+' pozic · '+PSE_SNAPSHOT_DATE+'</b></div><div class="rowline"><span>Evropské akcie / ETF / ETC (uložené ceny)</span><b>'+ss.filter(s=>europeanSnapshotFor(s)||(/\.(DE|NL|FR|UK)$/i.test(s.ticker)&&xtbPublicSnapshotFor(s))).length+' pozic · 23.–24. 12. 2026</b></div><div class="rowline"><span>Bitcoin (Coinbase)</span><b>'+esc(btcMarket.message)+'</b></div><p class="note" role="status">'+esc(active?autoMarket.message:'Čeká na přihlášení.')+' Aktualizace po dávkách, při otevřené viditelné aplikaci. Ceny nemusí být živé; datum obchodování je u každé kotace. České a evropské uložené ceny a případná náhradní kotace DOC nejsou automaticky obnovovány. Ceny nejsou zapsány do zálohy portfolia.</p></div>';
}

const btcMarket={row:null,busy:false,nextAt:0,message:'Čeká na první načtení.'};
function parseBtcSpot(body,now){
 const d=body?.data;
 if(d?.base!=='BTC'||d.currency!=='EUR'||typeof d.amount!=='string'||!/^\d+(?:\.\d+)?$/.test(d.amount))throw Error('Neplatná kotace BTC/EUR.');
 const price=Number(d.amount);
 if(!Number.isFinite(price)||price<=0||price>=1e9)throw Error('Neplatná cena BTC.');
 return {price,date:new Date(now).toISOString().slice(0,10),quoteTime:new Date(now).toISOString()};
}
function isCoinbaseBtc(s){return !!s&&!s.demo&&s.ticker==='BTC-EUR'&&broker(s.accountId)==='Coinbase'&&cur(s.accountId)==='EUR';}
async function refreshBtcMarket(manual=false){
 if(!cloud.session||!loaded||document.hidden||btcMarket.busy||!allStocks().some(isCoinbaseBtc)||Date.now()<btcMarket.nextAt)return;
 btcMarket.busy=true;btcMarket.nextAt=Date.now()+60000;
 try{
  const res=await fetch('https://api.coinbase.com/v2/prices/BTC-EUR/spot',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Zdroj není dostupný.');
  btcMarket.row=parseBtcSpot(await res.json(),Date.now());
  btcMarket.message='Načteno '+new Date(btcMarket.row.quoteTime).toLocaleString('cs-CZ',{timeZone:'Europe/Prague'});
 }catch{btcMarket.message='Obnovení se nezdařilo; poslední cena zachována, pokud existuje.';btcMarket.nextAt=Date.now()+120000;}
 finally{btcMarket.busy=false;autoMarketPaint();}
}
function btcQuoteFor(s){
 if(!cloud.session||!loaded||!isCoinbaseBtc(s)||!btcMarket.row)return null;
 return {positionId:String(s.id),accountId:s.accountId,ticker:s.ticker,...btcMarket.row,currency:'EUR',source:'Coinbase · spot (čas načtení)'};
}

// Public PSE closing-price snapshot; not a live feed. No portfolio data.
const PSE_SNAPSHOT_DATE='2026-12-23';
const PSE_SNAPSHOT=[
 {symbols:['CEZ','BAACEZ'],price:1274},
 {symbols:['COLT','COLTCZ','CZG','BAACZGCE'],price:800},
 {symbols:['DSPW','DOOSAN','BAADSPW'],price:400},
 {symbols:['MONET','MONETA','BAAGECBA'],price:182.7},
 {symbols:['KOMB','KB','BAAKOMB'],price:997.5},
 {symbols:['TABAK','PMCR','BAATABAK'],price:16640},
 {symbols:['KOFOL','KOFOLA','BABKOFOL'],price:509}
];
function pseSnapshotFor(s){
 if(!cloud.session||!loaded||!s||s.demo||broker(s.accountId)!=='Fio e-Broker'||cur(s.accountId)!=='CZK')return null;
 const ticker=String(s.ticker||'').trim().toUpperCase();
 const row=PSE_SNAPSHOT.find(x=>x.symbols.includes(ticker));
 if(!row||PSE_SNAPSHOT_DATE>quoteToday())return null;
 return {positionId:String(s.id),accountId:s.accountId,ticker:s.ticker,price:row.price,currency:'CZK',date:PSE_SNAPSHOT_DATE,source:'BCPP · uložená kotace'};
}
// Dated public exchange quotes. No private positions or account identifiers.
const EU_ETF_SNAPSHOT_DATE='2026-12-23';
const EU_ETF_SNAPSHOT={
 'SXR8.DE':{price:742.70,source:'Xetra / Stock Analysis',name:/s&p\s*500/i},
 'VWCE.DE':{price:170.36,source:'Xetra / Stock Analysis',name:/ftse\s*all[ -]?world/i},
 'EUNL.DE':{price:131.24,source:'Xetra / Stock Analysis',name:/msci\s*world/i},
 'SXRV.DE':{price:1490,source:'Xetra / Stock Analysis',name:/nasdaq\s*100/i},
 'VGWD.DE':{price:83.26,source:'Xetra / MarketScreener',name:/ftse\s*all[ -]?world.*high dividend/i},
 'VGLA.DE':{price:4.4,source:'Xetra / Yahoo Finance',name:/ftse\s*global\s*all[ -]?cap/i}
};
function europeanSnapshotFor(s){
 if(!cloud.session||!loaded||!s||s.demo||typeof s.ticker!=='string'||typeof s.name!=='string')return null;
 const ticker=s.ticker.trim().toUpperCase(),b=broker(s.accountId);
 let row,date,currency;
 if(b==='XTB'&&['EUR','CZK','USD'].includes(cur(s.accountId))){
  row=Object.hasOwn(EU_ETF_SNAPSHOT,ticker)?EU_ETF_SNAPSHOT[ticker]:null;
  if(!row&&!ticker.includes('.')){
   const explicit=ticker+'.DE';
   const candidate=Object.hasOwn(EU_ETF_SNAPSHOT,explicit)?EU_ETF_SNAPSHOT[explicit]:null;
   if(candidate&&allStocks().some(p=>!p.demo&&broker(p.accountId)==='XTB'&&String(p.ticker).toUpperCase()===explicit&&p.name.trim().toLowerCase()===s.name.trim().toLowerCase()))row=candidate;
  }
  date=EU_ETF_SNAPSHOT_DATE;currency='EUR';
 }else if(b==='eToro'&&cur(s.accountId)==='USD'&&ticker==='IGLN.L'){
  row={price:70.5475,source:'London Stock Exchange',name:/ishares.*physical.*gold/i};
  date='2026-12-24';currency='USD';
 }
 if(!row||!row.name.test(s.name)||date>quoteToday())return null;
 return {positionId:String(s.id),accountId:s.accountId,ticker:s.ticker,price:row.price,currency,date,source:row.source+' · uložená kotace'};
}
// Public closing prices, with exchange currency and date; no private position data.
const XTB_PUBLIC_QUOTE_SNAPSHOT={
 'AD.NL':{price:36.23,currency:'EUR',date:'2026-12-23',source:'Euronext Amsterdam',name:/ahold.*delhaize/i},
 'ASML.NL':{price:1271.8,currency:'EUR',date:'2026-12-24',source:'Euronext Amsterdam',name:/asml/i},
 'AVWS.DE':{price:24.99,currency:'EUR',date:'2026-12-23',source:'Xetra / Stock Analysis',name:/global.*small.*cap.*value/i},
 'BRYN.DE':{price:551,currency:'EUR',date:'2026-12-23',source:'Xetra / Stock Analysis',name:/berkshire/i},
 'MBG.DE':{price:39.78,currency:'EUR',date:'2026-12-23',source:'Xetra / Stock Analysis',name:/mercedes/i},
 'MUV2.DE':{price:595.8,currency:'EUR',date:'2026-12-23',source:'Xetra / Stock Analysis',name:/munich re|münchener rück/i},
 'SIE.DE':{price:263.55,currency:'EUR',date:'2026-12-23',source:'Xetra / Stock Analysis',name:/siemens/i},
 'SU.FR':{price:235.85,currency:'EUR',date:'2026-12-23',source:'Euronext Paris',name:/schneider/i},
 'TTE.FR':{price:78.89,currency:'EUR',date:'2026-12-24',source:'Euronext Paris / Stock Analysis',name:/totalenergies/i},
 'XDWS.DE':{price:54.68,currency:'EUR',date:'2026-12-23',source:'Xetra / Stock Analysis',name:/msci.*world.*consumer.*staples/i},
 'XDWT.DE':{price:119.88,currency:'EUR',date:'2026-12-23',source:'Xetra / Stock Analysis',name:/msci.*world.*information.*tech/i},
 'EGLN.UK':{price:65.99,currency:'EUR',date:'2026-12-24',source:'London Stock Exchange / Stock Analysis',name:/physical.*gold/i},
 'XUSE.NL':{price:6.86,currency:'USD',date:'2026-12-24',source:'Euronext Amsterdam / Stock Analysis',name:/msci.*world.*ex[- ]?usa/i},
 'DOC1.US':{price:20.99,currency:'USD',date:'2026-12-24',source:'NYSE:DOC / Healthpeak IR',name:/healthpeak.*properties/i},
 'CEZ1.CZ':{price:1274,currency:'CZK',date:'2026-12-23',source:'BCPP',name:/čez|cez/i},
 'CZG.CZ':{price:800,currency:'CZK',date:'2026-12-23',source:'BCPP',name:/colt/i},
 'KOFOL.CZ':{price:509,currency:'CZK',date:'2026-12-23',source:'BCPP',name:/kofola/i}
};
function xtbPublicSnapshotFor(s){
 if(!cloud.session||!loaded||!s||s.demo||broker(s.accountId)!=='XTB'||typeof s.ticker!=='string'||typeof s.name!=='string')return null;
 const ticker=s.ticker.trim().toUpperCase(),row=Object.hasOwn(XTB_PUBLIC_QUOTE_SNAPSHOT,ticker)?XTB_PUBLIC_QUOTE_SNAPSHOT[ticker]:null;
 if(!row||!row.name.test(s.name)||row.date>quoteToday())return null;
 return {positionId:String(s.id),accountId:s.accountId,ticker:s.ticker,price:row.price,currency:row.currency,date:row.date,source:row.source+' · uložená kotace'};
}
function cachedQuoteFor(s){
 const btc=btcQuoteFor(s);if(btc)return btc;
 const pse=pseSnapshotFor(s);if(pse)return pse;
 const eu=europeanSnapshotFor(s);if(eu)return eu;
 const fallback=xtbPublicSnapshotFor(s);
 if(!cloud.session||autoMarket.token!==cloud.session.access_token)return fallback;
 const row=autoMarket.rows.get(usQuoteSymbol(s));if(!row)return fallback;
 if(fallback&&fallback.date>row.date)return fallback;
 return {positionId:String(s.id),accountId:s.accountId,ticker:s.ticker,price:row.price,currency:'USD',date:row.date,source:'Twelve Data · '+row.exchange,quoteTime:row.quoteTime};
}

function quoteToday(){return new Date().toISOString().slice(0,10)}
function quoteFor(s){let manual=null;try{manual=validateMarketQuote(s.marketQuote,s,quoteToday())}catch{}const q=cachedQuoteFor(s);return q&&(!manual||q.date>manual.date||(q.date===manual.date&&!q.source.endsWith(' · uložená kotace')))?q:manual}

const AUTO_FX_KEY='mi-public-cnb-fx-v1';
function readAutoFxCache(){
 try{const x=JSON.parse(readLocal(AUTO_FX_KEY)||'null');if(!x||!['ČNB','ČNB / Frankfurter (přepočet)'].includes(x.source))return null;
 return {USD:checkedFxRate(x.USD),EUR:checkedFxRate(x.EUR),date:checkedFxDate(x.date,quoteToday()),source:x.source};}catch{return null;}
}
const initialAutoFx=readAutoFxCache();
const autoFx={rates:initialAutoFx,busy:false,nextAt:0,message:initialAutoFx?'Poslední ověřené kurzy z tohoto zařízení.':'Čeká na načtení referenčních kurzů.'};
function checkedFxDate(date,today){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('Neplatné datum kurzu.');
 if(Date.parse(today+'T00:00:00Z')-Date.parse(date+'T00:00:00Z')>14*86400000)throw Error('Příliš starý referenční kurz.');
 return date;
}
function checkedFxRate(n){if(typeof n!=='number'||!Number.isFinite(n)||n<1||n>1000)throw Error('Neplatný kurz.');return n}
function parseCnbRates(body,today){
 if(!Array.isArray(body?.rates))throw Error('Neplatná odpověď ČNB.');
 const result={};
 for(const symbol of ['USD','EUR']){
  const rows=body.rates.filter(r=>r?.currencyCode===symbol);
  if(rows.length!==1)throw Error('Nejednoznačný kurz.');
  const r=rows[0],date=checkedFxDate(r.validFor,today);
  if(r.amount!==1)throw Error('Neplatná jednotka.');
  if(result.date&&result.date!==date)throw Error('Rozdílná data kurzů.');
  result.date=date;result[symbol]=checkedFxRate(r.rate);
 }
 return {...result,source:'ČNB'};
}
function parseCnbFallback(rows,today){
 if(!Array.isArray(rows)||rows.length!==2)throw Error('Neplatná odpověď.');
 const result={};
 for(const symbol of ['USD','EUR']){
  const selected=rows.filter(r=>r?.base==='CZK'&&r.quote===symbol);
  if(selected.length!==1)throw Error('Nejednoznačný kurz.');
  const r=selected[0],date=checkedFxDate(r.date,today);
  if(typeof r.rate!=='number'||!Number.isFinite(r.rate)||r.rate<=0)throw Error('Neplatný kurz.');
  if(result.date&&result.date!==date)throw Error('Rozdílná data kurzů.');
  result.date=date;result[symbol]=checkedFxRate(Number((1/r.rate).toFixed(6)));
 }
 return {...result,source:'ČNB / Frankfurter (přepočet)'};
}
function marketFxRates(){
 const saved={USD:Number(data.settings.usdCzk)||23,EUR:Number(data.settings.eurCzk)||25};
 const manualDate=data.extensions?.fxReference?.date;
 if(autoFx.rates){try{checkedFxDate(autoFx.rates.date,quoteToday());return autoFx.rates;}catch{}}
 return {...saved,date:manualDate||null,source:manualDate?'Uložené záložní kurzy':'Záložní orientační kurzy (neověřené)'};
}
async function refreshAutoFx(manual=false){
 if(!cloud.session||!loaded||document.hidden||autoFx.busy||(!manual&&Date.now()<autoFx.nextAt))return;
 let changed=false;autoFx.busy=true;autoFx.nextAt=Date.now()+5*60000;autoFx.message='Načítám kurzy ČNB…';paintAutoFx();
 const today=quoteToday();
 const get=async url=>{
  const res=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Zdroj není dostupný.');
  return await res.json();
 };
 try{
  let next;
  try{next=parseCnbRates(await get('https://api.cnb.cz/cnbapi/exrates/daily?lang=EN'),today);}
  catch{next=parseCnbFallback(await get('https://api.frankfurter.dev/v2/rates?base=CZK&quotes=USD,EUR&providers=cnb'),today);}
  if(autoFx.rates&&next.date<autoFx.rates.date)throw Error('Starší kurzy.');
  changed=!autoFx.rates||['USD','EUR','date','source'].some(k=>autoFx.rates[k]!==next[k]);
  autoFx.rates=next;writeLocal(AUTO_FX_KEY,JSON.stringify(next));autoFx.nextAt=Date.now()+60*60000;autoFx.message='Referenční kurzy načteny.';
 }catch{autoFx.message='Kurzy se nepodařilo obnovit; používáme poslední dostupné nebo uložené kurzy.';}
 finally{autoFx.busy=false;paintAutoFx(changed);}
}
function paintAutoFx(changed=false){
 if(!loaded||!cloud.session||document.hidden||$('#modal-overlay'))return;
 if(ui.view==='settings'){const panel=$('#auto-fx-settings');if(panel)panel.outerHTML=fxSettingsCard();return;}
 if(document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))return;
 if(changed&&['overview','portfolio','dividends','orders','assets'].includes(ui.view)){render();return;}
 if(ui.view==='overview'){const panel=$('#market-valuation-panel');if(panel)panel.outerHTML=valuationCard(stocks());const watch=$('#price-watch-panel');if(watch){const open=watch.querySelector('details')?.open;watch.outerHTML=priceWatchCard(stocks());const details=$('#price-watch-panel details');if(details&&open)details.open=true;}}
}
function fxMarketRows(){
 const r=marketFxRates(),rate=n=>Number.isFinite(n)&&n>0?fmt(n,4)+' Kč':'—';
 return '<div class="rowline"><span>USD / CZK · EUR / CZK</span><b>'+esc(rate(r.USD)+' · '+rate(r.EUR))+'</b></div><div class="rowline"><span>Zdroj měnových kurzů</span><b>'+esc(r.source+(r.date?' · '+r.date:''))+'</b></div><div class="rowline"><span>'+esc(autoFx.message)+'</span><button class="button secondary tiny" data-action="refreshAutoFx" '+(autoFx.busy?'disabled':'')+'>'+(autoFx.busy?'Načítám…':'Obnovit kurzy')+'</button></div>';
}


function positionPnL(s,q,accountCurrency,rates){
 const num=v=>typeof v==='number'||(typeof v==='string'&&v.trim()!=='')?Number(v):NaN;
 const qty=num(s?.qty),price=num(s?.purchasePrice),market=q?.price;
 if(!s||s.demo||!q||!['USD','EUR','CZK'].includes(accountCurrency)||!['USD','EUR','CZK'].includes(q.currency)||!Number.isFinite(qty)||qty<=0||!Number.isFinite(price)||price<=0||!Number.isFinite(market)||market<=0)return null;
 const rate=k=>k==='CZK'?1:rates?.[k];
 const a=rate(accountCurrency),b=rate(q.currency);
 const valid=v=>Number.isFinite(v)&&v>0;
 if(q.currency!==accountCurrency&&(!valid(a)||!valid(b)))return null;
 const cost=qty*price,value=qty*market*(q.currency===accountCurrency?1:b/a),delta=value-cost,pct=delta/cost*100;
 if(![cost,value,delta,pct].every(Number.isFinite)||cost<=0)return null;
 return {cost,value,delta,pct,currency:accountCurrency,costCzk:valid(a)&&Number.isFinite(cost*a)?cost*a:null,valueCzk:valid(a)&&Number.isFinite(value*a)?value*a:null};
}
function pnlFor(s,rates=marketFxRates()){return positionPnL(s,quoteFor(s),data.accounts.find(a=>a.id===s.accountId)?.currency,rates)}
function summarizePnL(positions,getPnl){
 let count=0,cost=0,value=0;
 for(const s of positions){const p=getPnl(s);if(!p||!Number.isFinite(p.costCzk)||p.costCzk<=0||!Number.isFinite(p.valueCzk)||!Number.isFinite(cost+p.costCzk)||!Number.isFinite(value+p.valueCzk))continue;count++;cost+=p.costCzk;value+=p.valueCzk;}
 return {count,cost,value,delta:value-cost,pct:cost>0?(value-cost)/cost*100:null};
}
function pnlMarkup(p,currency){
 if(!p||!Number.isFinite(p.delta)||!Number.isFinite(p.pct))return '<span class="muted">—</span>';
 const sign=p.delta>0?'+':'',color=p.delta>0?'var(--accent)':p.delta<0?'var(--red)':'inherit';
 return '<b style="color:'+color+'">'+sign+money(p.delta,currency,2)+'</b><br><small style="color:'+color+'">'+sign+fmt(p.pct,2)+' %</small>';
}
function pnlCell(s){const p=pnlFor(s);return pnlMarkup(p,p?.currency)}
function pnlSummaryRows(ss){
 const rates=marketFxRates(),p=summarizePnL(ss,s=>pnlFor(s,rates));
 return '<div class="rowline"><span>Nákupní náklady porovnatelných pozic</span><b>'+(p.count?money(p.cost):'—')+'</b></div><div class="rowline"><span>Tržní hodnota porovnatelných pozic</span><b>'+(p.count?money(p.value):'—')+'</b></div><div class="rowline"><span>Orientační nerealizovaný zisk / ztráta ('+p.count+' / '+ss.length+')</span><span style="text-align:right">'+pnlMarkup(p.count?p:null,'CZK')+'</span></div>';
}

function valuationCard(ss){const v=marketValuation(ss,marketFxRates(),quoteToday(),quoteFor);return '<div id="market-valuation-panel" class="card settings-box"><div class="card-title"><div><h2>Tržní hodnota akcií a ETF</h2><p>Odděleně od nákupních nákladů · přepočet referenčními kurzy</p></div><button class="button secondary tiny" data-nav="settings">Správa cen</button></div><div class="rowline"><span>'+ (v.complete?'Hodnota evidovaných akcií a ETF':'Dílčí hodnota oceněných pozic')+'</span><b>'+(v.count?money(v.total):'—')+'</b></div><div class="rowline"><span>Pokrytí cenami</span><b>'+v.count+' / '+ss.length+'</b></div><div class="rowline"><span>Nejstarší použitá kotace</span><b>'+esc(v.oldest||'—')+'</b></div>'+pnlSummaryRows(ss)+fxMarketRows()+'<p class="note">Kurzy ČNB jsou denní referenční, nikoli živé. Zisk/ztráta je orientační: pouze porovnatelné oceněné pozice, náklad i hodnota přepočteny aktuálním referenčním kurzem z měny účtu. Bez dividend, realizovaných obchodů, daní a samostatných poplatků; nejde o historický korunový výnos. Uložené nákupní údaje se nemění. Nezahrnuje hotovost ani ostatní majetek. Chybějící ceny nejsou nuly. Údaje z různých dnů nejsou společný denní závěr.</p></div>'}
function quoteCell(s){const q=quoteFor(s);return q?'<b>'+money(q.price,q.currency,4)+'</b><br><small class="muted">'+esc((q.quoteTime?new Date(q.quoteTime).toLocaleString('cs-CZ',{timeZone:'Europe/Prague'}):q.date)+' · '+q.source)+'</small>':'<span class="muted">—</span>'}
function quoteImportCard(){return '<div class="card settings-box" style="margin-top:19px"><div class="card-title"><div><h2>Tržní ceny pozic</h2><p>Hromadné načtení ověřených kotací · testovací režim</p></div></div><div class="shortcut"><div><b>Export šablony kotací</b><small>Soukromý soubor s identifikátory a tickery; bez množství a nákupních cen.</small></div><button class="button secondary tiny" data-action="quoteTemplate">Export šablony</button></div><div class="shortcut"><div><b>Import ověřených cen</b><small>JSON s cenou, měnou, datem a zdrojem. Nemění množství ani nákupní ceny.</small></div><input id="quote-file" class="hidden" type="file" accept=".json,application/json"><button class="button secondary tiny" data-action="quoteImport">Import cen</button></div><p class="note">Změny se uloží do cloudu až na výslovný pokyn. Automatické ceny z Twelve Data jsou vedeny samostatně mimo zálohu.</p></div>'}
function quoteTemplate(){download('moje-investice-sablona-kotaci.json',JSON.stringify(allStocks().map(s=>({positionId:String(s.id),accountId:s.accountId,ticker:s.ticker,price:null,currency:null,date:null,source:null})),null,2))}
async function quoteImport(file){if(!file||!loaded||!cloud.session)return;const original=data,owner=cloud.session.user.id;try{if(file.size>5000000)throw Error('Soubor je příliš velký.');const rows=JSON.parse(await file.text());if(data!==original||cloud.session?.user.id!==owner||!loaded)return;const staged=stageMarketQuotes(rows,allStocks(),quoteToday());if(!confirm('Použít '+staged.length+' ověřených záznamů kotací? Nákupní ceny a množství se nezmění.'))return;for(const [s,q] of staged)s.marketQuote=q;save();render();}catch(e){if(data===original&&cloud.session?.user.id===owner)alert('Ceny nebyly změněny: '+e.message)}}


/* Private monthly inventories — read-only, no live market valuation added. */
const WEALTH_ACCOUNTS={'xtb-czk':'CZK','xtb-eur':'EUR','xtb-usd':'USD','fio-czk':'CZK','coinbase-eur':'EUR','etoro-usd':'USD'};
const WEALTH_COLORS=['#269b83','#4b78c0','#d3a13c','#9573c8','#6c8c9b','#d58058','#4aa9c5','#a5a9b5','#8eb95d','#c46c8e','#5e718d'];
const WEALTH_IDS=['rb-savings','xtb','physical-gold','rb-ct196','bonds','rb-realestate','fio-czk','physical-silver','portu','coinbase-eur','etoro-usd'];
const wealthUi=new WeakMap();
function wealthState(){let s=wealthUi.get(data);if(!s){s={selected:null,expanded:false};wealthUi.set(data,s);}return s;}
function wealthNumber(v){return typeof v==='number'&&Number.isFinite(v);}
function wealthDay(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;}
function wealthDate(d){return wealthDay(d)?new Date(d+'T12:00:00Z').toLocaleDateString('cs-CZ',{timeZone:'Europe/Prague'}):'—';}
function wealthModel(inv,month){
 if(!inv||!wealthDay(inv.asOf)||!inv.accounts||typeof inv.accounts!=='object'||Array.isArray(inv.accounts)||!Array.isArray(inv.externalAssets))return null;
 const rate=c=>c==='CZK'?1:inv.rates?.[c],valid=v=>wealthNumber(v)&&v>=0;
 const groups=[],missing=[],seen=new Set(),children=[];
 const add=(id,name,value,detail='',parts=[])=>{if(seen.has(id)||!valid(value)){missing.push(id);return;}seen.add(id);groups.push({id,name,value,detail,parts});};
 const account=id=>{const c=WEALTH_ACCOUNTS[id],v=inv.accounts[id],r=rate(c);if(!valid(v)||!wealthNumber(r)||r<=0){missing.push(id);return null;}return {id,name:'XTB '+c,currency:c,original:v,value:v*r};};
 for(const id of ['xtb-czk','xtb-eur','xtb-usd']){const a=account(id);if(a)children.push(a);}
 if(children.length===3)add('xtb','XTB – všechny účty',children.reduce((t,a)=>t+a.value,0),'Souhrn hodnot účtů z inventury',children);
 for(const [id,name] of [['fio-czk','Fio e-Broker'],['coinbase-eur','Coinbase'],['etoro-usd','eToro']]){const a=account(id);if(a)add(id,name,a.value,'Hodnota účtu z inventury');}
 for(const id of Object.keys(inv.accounts))if(!Object.hasOwn(WEALTH_ACCOUNTS,id))missing.push('Neznámý účet: '+id);
 for(const a of inv.externalAssets){if(!a||typeof a.id!=='string'||!a.id||typeof a.name!=='string'||Object.hasOwn(WEALTH_ACCOUNTS,a.id)||['xtb','bonds'].includes(a.id)||!['CZK','USD','EUR'].includes(a.currency)){missing.push('Neplatná nebo překrývající se položka');continue;}const r=rate(a.currency);if(!valid(a.value)||!wealthNumber(r)||r<=0){missing.push(a.id);continue;}add(a.id,a.name,a.value*r,typeof a.source==='string'?a.source:'');}
 if(valid(inv.bondsNominalCzk))add('bonds','Státní dluhopisy',inv.bondsNominalCzk,'Nominální hodnota z inventury');else missing.push('Státní dluhopisy');
 groups.sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id));
 const total=groups.reduce((t,g)=>t+g.value,0),check=wealthNumber(inv.totalCzk)?inv.totalCzk:null,complete=missing.length===0&&check!==null&&Math.abs(check-total)<=1;
 return {month,day:inv.asOf,groups,total,check,complete,missing,inv};
}
function wealthHistory(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {latest:null,points:[],previous:null,invalid:0};
 const entries=Object.entries(raw).filter(([k])=>/^\d{4}-(0[1-9]|1[0-2])$/.test(k)).sort((a,b)=>a[0].localeCompare(b[0]));
 const models=entries.map(([k,v])=>wealthModel(v,k)),latest=models.at(-1)||null,points=new Map();
 for(const m of models){if(m?.complete)points.set(m.day,{day:m.day,value:m.total,label:m.month,reference:false});}
 for(const m of models){const i=m?.inv;if(m?.complete&&wealthDay(i.previousAsOf)&&i.previousAsOf<m.day&&wealthNumber(i.previousTotalCzk)&&i.previousTotalCzk>=0&&!points.has(i.previousAsOf))points.set(i.previousAsOf,{day:i.previousAsOf,value:i.previousTotalCzk,label:'Srovnávací stav',reference:true});}
 const sorted=[...points.values()].sort((a,b)=>a.day.localeCompare(b.day));
 const previous=latest?.complete?sorted.filter(x=>x.day<latest.day).at(-1)||null:null;
 return {latest,points:sorted,previous,invalid:models.filter(x=>!x?.complete).length};
}
function wealthIncome(m){
 const i=m.inv.income||{},rate=c=>c==='CZK'?1:m.inv.rates?.[c];
 const sum=(obj,field)=>{let n=0,known=0;for(const c of ['CZK','EUR','USD']){const v=field?obj?.[c]?.[field]:obj?.[c],r=rate(c);if(wealthNumber(v)&&wealthNumber(r)&&r>0){n+=v*r;known++;}}return {value:known?n:null,known};};
 const dividends=sum(i.xtbDividends,'net'),interest=sum(i.xtbInterest),savings=wealthNumber(i.savingsNet)?i.savingsNet:null,fio=wealthNumber(i.fioDividends)?i.fioDividends:null;
 const a=[dividends.value,interest.value,savings,fio].filter(wealthNumber),total=a.length?a.reduce((t,v)=>t+v,0):null;
 return {dividends,interest,savings,fio,total,check:wealthNumber(i.netKnownCzk)?i.netKnownCzk:null};
}
function wealthExpected(m,ss){
 const rates=m.inv.rates||{},rate=c=>c==='CZK'?1:rates[c];let dividends=0,known=0;
 for(const s of ss){const gross=annualGross(s),r=rate(cur(s.accountId));if(!wealthNumber(gross)||!wealthNumber(r)||r<=0)continue;if(gross===0){known++;continue;}const tax=s.tax;if(!wealthNumber(tax)||tax<0||tax>100)continue;const net=annualNet(s);if(wealthNumber(net)){dividends+=net*r/12;known++;}}
 const actual=wealthIncome(m),proxy=[actual.savings,actual.interest.value].filter(wealthNumber),interest=proxy.length?proxy.reduce((t,v)=>t+v,0):null;
 return {dividends:known?dividends:null,known,count:ss.length,interest,total:known||proxy.length?dividends+(interest??0):null};
}
function wealthColor(id,i){const j=WEALTH_IDS.indexOf(id);return WEALTH_COLORS[(j<0?i:j)%WEALTH_COLORS.length];}
function wealthDonut(m,selected){
 let offset=0;const circles=m.groups.map((g,i)=>{const a=m.total>0?g.value/m.total*100:0,start=offset;offset+=a;return a>0?'<circle class="wealth-segment" data-wealth-segment="'+esc(g.id)+'" cx="100" cy="100" r="79" pathLength="100" fill="none" stroke="'+wealthColor(g.id,i)+'" stroke-width="'+(selected===g.id?29:24)+'" stroke-dasharray="'+a+' '+(100-a)+'" stroke-dashoffset="'+(-start)+'" opacity="'+(selected&&selected!==g.id?0.34:1)+'" transform="rotate(-90 100 100)"/>':'';}).join('');
 return '<div class="wealth-donut"><svg viewBox="0 0 200 200" role="img" aria-label="Rozložení majetku"><circle cx="100" cy="100" r="79" fill="none" stroke="var(--edge)" stroke-width="24"/>'+circles+'</svg><div class="wealth-center"><small>Celkem · inventura</small><strong>'+money(m.total)+'</strong><span>'+m.groups.length+' skupin majetku</span></div></div>';
}
function wealthGraph(points){
 if(!points.length)return '<p class="note">Historie zatím není k dispozici.</p>';
 const W=640,H=235,L=85,R=18,T=20,B=35,values=points.map(p=>p.value),min0=Math.min(...values),max0=Math.max(...values),pad=Math.max(1,(max0-min0)*.15,max0*.005),min=Math.max(0,min0-pad),max=max0+pad,ts=points.map(p=>Date.parse(p.day)),span=ts.at(-1)-ts[0],x=i=>span?L+(ts[i]-ts[0])/span*(W-L-R):(L+W-R)/2,y=v=>T+(max-v)/(max-min)*(H-T-B);
 const grid=Array.from({length:4},(_,i)=>{const v=min+(max-min)*i/3,yy=y(v);return '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" stroke="var(--edge)"/><text x="'+(L-7)+'" y="'+(yy+4)+'" text-anchor="end">'+fmt(v/1e6,2)+' mil.</text>';}).join('');
 const line=points.length>1?'<polyline points="'+points.map((p,i)=>x(i)+','+y(p.value)).join(' ')+'" fill="none" stroke="var(--accent)" stroke-width="2.7" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>':'';
 const marks=points.map((p,i)=>'<circle cx="'+x(i)+'" cy="'+y(p.value)+'" r="4.5" fill="'+(p.reference?'var(--surface)':'var(--accent)')+'" stroke="var(--accent)" stroke-width="2"><title>'+esc(wealthDate(p.day)+' · '+money(p.value))+'</title></circle>'+((i===0||i===points.length-1||i%Math.ceil(points.length/4)===0)?'<text x="'+x(i)+'" y="'+(H-9)+'" text-anchor="'+(i===0&&span?'start':i===points.length-1&&span?'end':'middle')+'">'+esc(wealthDate(p.day))+'</text>':'')).join('');
 return '<svg class="wealth-history-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Vývoj doložených stavů majetku">'+grid+line+marks+'</svg>';
}
function wealthGoal(label,value,target,subtitle){
 const ok=wealthNumber(value),valid=wealthNumber(target)&&target>0,pct=ok&&valid?Math.max(0,value/target*100):null;
 return '<div class="wealth-goal"><b>'+label+'</b><strong>'+(valid?money(target):'Nezadáno')+'</strong><small>'+esc(subtitle)+'</small>'+(pct===null?'':'<div class="wealth-track"><i style="width:'+Math.min(100,pct)+'%"></i></div><div class="rowline"><span>'+fmt(pct,1)+' % cíle</span><b>'+(value>=target?'Dosaženo':'Zbývá '+money(target-value))+'</b></div>')+'</div>';
}
function wealthCard(){
 const h=wealthHistory(data.extensions?.monthlyInventories),m=h.latest,state=wealthState(),goals=data.extensions?.wealthGoals||{};
 const title='<div class="card-title"><div><h2>Celkový finanční a investiční majetek</h2><p>Všechny účty a další majetek · měsíční inventura</p></div></div>';
 if(!m)return '<section class="card wealth-card" id="wealth-card">'+title+'<p class="note">Úplná inventura není načtená. Načti soukromá data z cloudu; nákupní ceny ani živé kotace ji nenahrazují.</p></section>';
 if(!m.complete)return '<section class="card wealth-card" id="wealth-card">'+title+'<div class="banner">Inventura '+esc(m.month)+' není úplná nebo nesouhlasí s kontrolním součtem. Celkovou hodnotu nezobrazujeme.</div><p class="note">'+esc(m.missing.join(', ')||'Nesouhlas kontrolního součtu')+'</p></section>';
 const prev=h.previous,delta=prev?m.total-prev.value:null,pct=prev&&prev.value>0?delta/prev.value*100:null,sign=delta>=0?'+':'',a=wealthIncome(m),e=wealthExpected(m,allStocks());
 const val=v=>wealthNumber(v)?money(v,'CZK',2):'Nedoloženo';
 const selected=m.groups.find(g=>g.id===state.selected),list=m.groups.map((g,i)=>'<div class="wealth-item"><button type="button" class="wealth-item-button" data-wealth-pick="'+esc(g.id)+'" aria-pressed="'+(g.id===state.selected)+'"><i style="background:'+wealthColor(g.id,i)+'"></i><span>'+esc(g.name)+'</span><b>'+money(g.value)+'</b><small>'+fmt(m.total?g.value/m.total*100:0,1)+' %</small></button>'+(g.parts.length?'<details data-wealth-xtb '+(state.expanded?'open':'')+'><summary>Rozbalit účty XTB</summary>'+g.parts.map(p=>'<div class="wealth-xtb-row"><span>'+esc(p.name)+'<small>'+money(p.original,p.currency,2)+'</small></span><b>'+money(p.value)+'</b></div>').join('')+'</details>':'')+'</div>').join('');
 const incomeCheck=a.check!==null&&a.total!==null&&Math.abs(a.check-a.total)>.02?' Kontrolní součet příjmů nesouhlasí; ověř inventuru.':'';
 return '<section class="card wealth-card" id="wealth-card">'+title+'<div class="wealth-head"><small>Hodnota k '+wealthDate(m.day)+' · období '+esc(m.month)+'</small><strong class="wealth-total">'+money(m.total)+'</strong>'+(delta===null?'<span class="note">Předchozí srovnatelný stav chybí.</span>':'<b class="'+(delta>=0?'text-good':'wealth-negative')+'">'+sign+money(delta)+' '+(pct===null?'':'('+sign+fmt(pct,2)+' %)')+'</b><small>Proti '+wealthDate(prev.day)+' · změna majetku, nikoli investiční výnos TWR</small>')+'</div><div class="wealth-allocation">'+wealthDonut(m,state.selected)+'<div class="wealth-list">'+list+'</div></div><div class="wealth-selection" aria-live="polite">'+(selected?'<b>'+esc(selected.name)+' · '+money(selected.value)+'</b><small>'+esc(selected.detail||'Hodnota podle inventury')+'</small>':'<small>Klepnutím na položku nebo výseč zvýrazníš její podíl.</small>')+'</div><p class="note">Účty obsahují souhrnné hodnoty z inventury; hotovost ani jednotlivé pozice nepřičítáme znovu. Bez nominální expozice CFD. Drahé kovy a dluhopisy podle uloženého ocenění, ne živých cen. '+esc(m.inv.fxNote||'Přepočet uloženými kurzy inventury.')+' '+(m.inv.excluded?'Nezahrnuto: '+esc(m.inv.excluded):'')+'</p><div class="wealth-goals">'+wealthGoal('Cíl celkového majetku',m.total,goals.assetCzk,'Podle poslední inventury')+wealthGoal('Cíl čistého pasivního příjmu / měsíc',e.total,goals.monthlyNetCzk,'Podle neúplného modelu níže')+'</div><div class="wealth-sub"><h3>Vývoj celkového majetku</h3>'+wealthGraph(h.points)+'<p class="note">Plný bod = měsíční inventura, prázdný bod = doložený předchozí souhrn. Spojnice pouze mezi uloženými stavy, nikoli denní ceny. '+(h.invalid?'Neúplné inventury: '+h.invalid+'.':'')+'</p><details class="wealth-history"><summary>Historie inventur · '+h.points.length+' stavů</summary>'+h.points.slice().reverse().map(p=>'<div class="rowline"><span>'+wealthDate(p.day)+' · '+esc(p.label)+'</span><b>'+money(p.value)+'</b></div>').join('')+'</details></div><div class="wealth-income"><div class="wealth-sub"><h3>Skutečně přijaté čisté příjmy</h3><small>Období '+esc(m.month)+' · doložené položky</small><strong class="wealth-income-number">'+val(a.total)+'</strong><div class="rowline"><span>Dividendy XTB</span><b>'+val(a.dividends.value)+'</b></div><div class="rowline"><span>Úroky XTB</span><b>'+val(a.interest.value)+'</b></div><div class="rowline"><span>Úroky spořicího účtu</span><b>'+val(a.savings)+'</b></div><div class="rowline"><span>Dividendy Fio</span><b>'+val(a.fio)+'</b></div><p class="note">Pouze příjmy doložené v inventuře, bez dalšího přičítání historie výplat a CFD ekvivalentů. Neznámé příjmy nejsou nula.'+incomeCheck+'</p></div><div class="wealth-sub"><h3>Očekávaný čistý pasivní příjem</h3><small>Modelový měsíční průměr · ne skutečná platba</small><strong class="wealth-income-number">'+val(e.total)+'</strong><div class="rowline"><span>Odhad dividend / měsíc</span><b>'+val(e.dividends)+'</b></div><div class="rowline"><span>Úroky / měsíc (model)</span><b>'+val(e.interest)+'</b></div><p class="note">Dividendy: aktuální evidované pozice a roční sazby po známé dani ('+e.known+' / '+e.count+'), přepočet kurzy inventury. Úrokový scénář předpokládá opakování posledních doložených čistých úroků RB a XTB; sazby se mohou změnit. Nezahrnuje neověřené výnosy dluhopisů, certifikátů, fondů ani další příjmy. Nejde o garantovaný výnos.</p></div></div></section>';
}
document.addEventListener('click',e=>{
 const target=e.target.closest?.('[data-wealth-pick],[data-wealth-segment]');if(!target||!loaded||!cloud.session||ui.view!=='overview')return;
 const id=target.dataset.wealthPick||target.dataset.wealthSegment,st=wealthState(),panel=document.getElementById('wealth-card');if(!panel)return;
 st.expanded=!!panel.querySelector('[data-wealth-xtb]')?.open;st.selected=st.selected===id?null:id;panel.outerHTML=wealthCard();
 if(target.dataset.wealthPick)for(const btn of document.querySelectorAll('[data-wealth-pick]'))if(btn.dataset.wealthPick===id){btn.focus({preventScroll:true});break;}
});
document.addEventListener('toggle',e=>{if(e.target.matches?.('[data-wealth-xtb]')&&loaded&&cloud.session&&e.target.isConnected)wealthState().expanded=e.target.open;},true);

function renderOverview(){const ss=stocks(),c=stockCost(ss),bc=ui.account==='all'?bondCost():0;return `${heading('Přehled portfolia','Vše důležité o investicích na jednom místě.',`<button class="button" data-action="addStock">+ Přidat pozici</button>`)}${wealthCard()}${warning()}${filters()}${accountSnapshotCard()}${portfolioHistoryCard()}${marketRefreshCard()}${valuationCard(ss)}${marketCard()}${sectorsCard()}${priceWatchCard(ss)}${positionGoalsCard(ss)}<div class="cards">${metric('Nákupní náklady',money(c+bc),'Akcie / ETF'+(bc?' + dluhopisy':'')+' · orientační přepočet','NIKOLI TRŽNÍ CENA')}${metric('Hrubé dividendy / rok',money(annualCzk(ss)),dividendCoverageText(ss),dividendCoverageTag(ss))}${metric('Čisté dividendy / rok',money(annualCzk(ss,true)),'Orientačně po zadané srážkové dani',dividendCoverageTag(ss))}${metric('Evidované pozice',fmt(ss.length+(ui.account==='all'?(data.bonds||[]).length:0)),`${ss.length} akcií / ETF · ${ui.account==='all'?(data.bonds||[]).length:0} dluhopisy`)}</div>${dividendReferenceNote()}<div class="section-grid"><div class="card chartcard"><div class="card-title"><div><h2>Rozložení nákupních nákladů</h2><p>Podle jednotlivých účtů a dluhopisů</p></div></div>${allocation()}</div>${goalCard()}</div><div class="card div-calendar-card"><div class="card-title"><div><h2>Stav dat a připojení</h2><p>Co je skutečně načtené a co ještě chybí</p></div></div><div class="rowline"><span>Původní záloha</span><b>${snapshotLabel()}</b></div><div class="rowline"><span>Účty v záloze</span><b>${data.accounts.length}</b></div><div class="rowline"><span>Pokrytí dividend</span><b>${countKnown(allStocks())} / ${allStocks().length}</b></div><div class="rowline"><span>Pokrytí uloženými tržními cenami</span><b>${marketValuation(allStocks(),marketFxRates(),quoteToday(),quoteFor).count} / ${allStocks().length}</b></div><div class="rowline"><span>Synchronizace PC / iPhone</span><span class="warn-text">Připravujeme</span></div></div>${detailsPreview(ss)}`}
function warning(){return `<div class="banner">${ico('alert')}<div><b>Pracovní verze se zálohou z ${snapshotLabel()}.</b> Nákupní náklady vycházejí z evidovaných nákupních cen. Tržní hodnoty zobrazujeme odděleně, pouze při dostupné kotaci. Dividendy jsou odhadem podle uložených a referenčních údajů. Osobní data portfolia se ukládají jen při výslovném uložení do nakonfigurovaného osobního cloudu; veřejné kotace jsou oddělené.</div></div>`}
function rowStock(s){const a=annualGross(s);return `<tr><td><span class="ticker">${esc(s.name||s.ticker)}<small>${esc(s.name?s.ticker:"")}</small>${positionGoalMarkup(s)}</span></td><td><span class="badge">${esc(broker(s.accountId))} ${esc(cur(s.accountId))}</span></td><td class="right">${fmt(s.qty,s.ticker==='BTC-EUR'?8:s.ticker==='IGLN.L'?6:4)}</td><td class="right">${money(s.purchasePrice,cur(s.accountId),2)}</td><td class="right">${quoteCell(s)}</td><td class="right"><b>${money(investment(s),cur(s.accountId),2)}</b></td><td class="right" style="white-space:nowrap">${pnlCell(s)}</td><td class="right">${a===null?'<span class="muted">Nezadáno</span>':a===0?'<span class="muted" title="'+esc(s.divRef||'Bez výplaty')+'">Bez výplaty</span>':`<span class="text-good" title="${esc(s.divRef||'Uložená sazba')}">${money(a,cur(s.accountId),2)}</span>`}</td><td class="right"><button class="button secondary tiny" data-edit-stock="${esc(s.id)}">Detail</button></td></tr>`}
function isPortfolioMobile(){return matchMedia('(max-width:600px), (hover:none) and (pointer:coarse) and (max-width:850px) and (orientation:portrait)').matches}
function compactStock(s){
 const currency=cur(s.accountId),q=quoteFor(s),a=annualGross(s),p=pnlFor(s);
 const field=(label,value)=>'<span class="compact-field"><small>'+label+'</small><span>'+value+'</span></span>';
 return '<button type="button" class="compact-stock" data-edit-stock="'+esc(s.id)+'" aria-label="Detail '+esc(s.ticker)+'"><span class="compact-stock-top"><span class="compact-stock-name"><b>'+esc(s.name||s.ticker)+'</b><small>'+esc(s.name?s.ticker:'')+'</small></span><span class="badge">'+esc(broker(s.accountId))+' '+esc(currency)+'</span><span class="compact-arrow" aria-hidden="true">›</span></span><span class="compact-metrics">'+field('Kusů',fmt(s.qty,s.ticker==='BTC-EUR'?8:s.ticker==='IGLN.L'?6:4))+field('Nákup / ks',money(s.purchasePrice,currency,2))+field('Kurz / ks',q?'<b>'+money(q.price,q.currency,4)+'</b>':'—')+field('Zisk / ztráta',pnlMarkup(p,p?.currency))+field('Div. / rok',a===null?'—':a===0?'Bez výplaty':'<b class="text-good">'+money(a,currency,2)+'</b>')+field('Nákup celkem',money(investment(s),currency,2))+'</span>'+positionGoalMarkup(s)+'</button>';
}
function goalMath(target,value,qty,grossCzk,tax){
 if(!Number.isFinite(target)||target<=0)return null;
 if(!Number.isFinite(value)||value<0)return {target,value:null,gap:null,pct:null,extra:null,net:null};
 const gap=Math.max(0,target-value),pct=value/target*100;
 const extra=gap===0?0:Number.isFinite(grossCzk)&&grossCzk===0?0:value>0&&qty>0&&Number.isFinite(grossCzk)&&grossCzk>=0?gap/value*grossCzk:null;
 const net=extra===0?0:extra!==null&&Number.isFinite(tax)&&tax>=0&&tax<=100?extra*(1-tax/100):null;
 return {target,value,gap,pct,extra,net};
}
function positionGoal(s){
 const target=typeof s.goalCzk==='number'?s.goalCzk:NaN;
 const p=pnlFor(s),q=quoteFor(s),rates=marketFxRates(),rate=q?.currency==='CZK'?1:rates[q?.currency];
 const value=p?.valueCzk??(q&&Number.isFinite(q.price)&&q.price>0&&Number.isFinite(rate)&&rate>0&&Number.isFinite(Number(s.qty))&&Number(s.qty)>0?q.price*rate*Number(s.qty):null);
 const gross=annualGross(s),ar=cur(s.accountId)==='CZK'?1:rates[cur(s.accountId)];
 return goalMath(target,value,Number(s.qty),gross!==null&&Number.isFinite(ar)&&ar>0?gross*ar:null,typeof s.tax==='number'?s.tax:null);
}

function watchPriceFresh(date,today=quoteToday()){
 const age=(Date.parse(today+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/86400000;
 return Number.isFinite(age)&&age>=0&&age<=7;
}
function watchBand(pct,custom=false){
 if(!Number.isFinite(pct))return null;
 if(custom&&pct<=0)return {label:'Cílová cena dosažena',rank:0,color:'var(--accent)'};
 if(custom&&pct<=3)return {label:'Blíží se cílové ceně',rank:1,color:'#b58128'};
 if(custom)return null;
 if(pct<=-10)return {label:'Výrazný pokles – prověřit',rank:4,color:'#b58128'};
 if(pct<=-5)return {label:'Pod průměrem – prověřit',rank:2,color:'var(--accent)'};
 if(pct<=0)return {label:'Na / pod průměrem',rank:2,color:'var(--accent)'};
 if(pct<=3)return {label:'Blíží se průměru',rank:3,color:'#b58128'};
 return null;
}
function priceWatch(s){
 const currency=cur(s.accountId),g=positionGoal(s),custom=Number.isFinite(s.buyWatchPrice)&&s.buyWatchPrice>0&&s.buyWatchCurrency===currency;
 if(!custom&&!g)return null;
 const q=quoteFor(s),rates=marketFxRates();
 const monitored={s,g,custom,q,currency,status:null};
 if(!q||!watchPriceFresh(q.date)||q.currency!==currency&&!watchPriceFresh(rates.date))return {...monitored,missing:true};
 const p=positionPnL(s,q,currency,rates);
 if(!p||!Number.isFinite(p.value)||!Number.isFinite(Number(s.qty))||Number(s.qty)<=0)return {...monitored,missing:true};
 const current=p.value/Number(s.qty),avg=Number(s.purchasePrice),avgPct=p.pct;
 const target=custom?s.buyWatchPrice:null,targetPct=custom?(current/target-1)*100:null;
 const flags=[];
 if(custom){const b=watchBand(targetPct,true);if(b)flags.push({...b,pct:targetPct});}
 if(g&&g.gap!==null&&g.gap>0){const b=watchBand(avgPct);if(b)flags.push({...b,pct:avgPct});}
 return {...monitored,current,avg,avgPct,target,targetPct,flags,status:flags.slice().sort((a,b)=>a.rank-b.rank)[0]||null};
}
function priceWatchMarkup(s){
 const w=priceWatch(s);
 return w?.status?'<span style="display:block;margin-top:4px;font-size:12px;font-weight:700;color:'+w.status.color+'">● '+esc(w.status.label)+'</span>':'';
}
function priceWatchCard(ss){
 const all=ss.map(priceWatch).filter(Boolean),active=all.filter(w=>w.status).sort((a,b)=>a.status.rank-b.status.rank||a.status.pct-b.status.pct),missing=all.filter(w=>w.missing).length;
 const signed=n=>(n>0?'+':'')+fmt(n,2)+' %';
 const rows=active.map(w=>'<div class="rowline" style="align-items:flex-start;gap:12px"><div style="flex:1;min-width:0"><b>'+esc(w.s.name||w.s.ticker)+'</b><br><small class="muted">'+esc(w.s.ticker)+' · '+esc(broker(w.s.accountId))+' '+esc(w.currency)+' · kotace '+esc(w.q.date)+'</small><br><small>Aktuálně '+money(w.current,w.currency,4)+' · průměr '+money(w.avg,w.currency,4)+' ('+signed(w.avgPct)+')</small>'+(w.custom?'<br><small>Vlastní cena '+money(w.target,w.currency,4)+' ('+signed(w.targetPct)+')</small>':'')+(w.g?'<br><small>Zbývá do cíle: '+goalAmount(w.g.gap)+'</small>':'')+'<br>'+w.flags.map(f=>'<small style="font-weight:700;color:'+f.color+'">● '+esc(f.label)+'</small>').join(' · ')+'</div><button class="button secondary tiny" data-goal-stock="'+esc(w.s.id)+'">Upravit</button></div>').join('');
 return '<div id="price-watch-panel" class="card settings-box" style="margin:19px 0"><div class="card-title"><div><h2>Příležitosti k dokupu</h2><p>Cenový semafor · '+active.length+' upozornění / '+all.length+' sledovaných pozic</p></div><button class="button secondary tiny" data-action="pickGoal">+ Nastavit cenu</button></div>'+(active.length?rows:'<p class="note">'+(all.length?'Žádná sledovaná pozice nyní nesplňuje cenovou podmínku.':'Nastav cíl pozice nebo vlastní cenu pro dokup.')+'</p>')+(missing?'<p class="note">Bez dostatečně čerstvé ceny nebo měnového kurzu: '+missing+' pozic. Starší než 7 kalendářních dnů se nevyhodnocují.</p>':'')+'<details><summary style="padding:10px 0;cursor:pointer">Jak semafor funguje</summary><p class="note">U nenaplněných cílů: do +3 % nad nákupním průměrem – blíží se průměru; na nebo pod průměrem – ke kontrole; od −5 % – prověřit; od −10 % – výrazný pokles. Vlastní cena: do +3 % nad cenou – blíží se; na nebo pod cenou – dosaženo. Porovnání v měně účtu, případně referenčním kurzem. Datum kotace je u každého upozornění.</p></details><p class="note">Kontrola při otevřené aplikaci a aktualizaci cen, nikoli push notifikace. Pokles proti vlastnímu průměru není důkaz podhodnocení. Před dokupem prověř výsledky, ocenění a rizika; nejde o doporučení ani obchodní pokyn.</p></div>';
}

function goalAmount(v){return v===null?'—':money(v);}
function positionGoalMarkup(s){
 const g=positionGoal(s);return (g?'<span style="display:block;margin-top:5px;font-size:12px" class="muted">Cíl '+money(g.target)+' · '+(g.pct===null?'bez ocenění':fmt(g.pct,1)+' %')+'</span>':'')+priceWatchMarkup(s);
}
function positionGoalsCard(ss){
 const goals=ss.map(s=>({s,g:positionGoal(s)})).filter(x=>x.g).sort((a,b)=>(b.g.gap??-1)-(a.g.gap??-1));
 const sum=k=>goals.reduce((t,x)=>t+(x.g[k]??0),0);
 const missing=k=>goals.filter(x=>x.g[k]===null).length;
 const summary=k=>!goals.length?'—':missing(k)===goals.length?'—':money(sum(k))+(missing(k)?' + neznámé':'');
 const rows=goals.map(({s,g})=>'<div class="rowline" style="align-items:flex-start;gap:12px"><div style="flex:1;min-width:0"><b>'+esc(s.name||s.ticker)+'</b><br><small class="muted">'+esc(s.ticker)+' · '+esc(broker(s.accountId))+' '+esc(cur(s.accountId))+'</small><div style="margin-top:7px;height:7px;border-radius:8px;background:var(--accent2);overflow:hidden"><div style="height:100%;background:var(--accent);width:'+Math.min(100,Math.max(0,g.pct??0))+'%"></div></div><small class="muted">'+(g.pct===null?'Bez ocenění':fmt(g.pct,1)+' % cíle')+' · '+goalAmount(g.value)+' / '+money(g.target)+'</small><br><small>Navíc dividendy / rok hrubé '+goalAmount(g.extra)+' · čisté '+goalAmount(g.net)+'</small></div><div style="text-align:right"><small class="muted">Zbývá</small><br><b>'+goalAmount(g.gap)+'</b><br><button class="button secondary tiny" style="margin-top:6px" data-goal-stock="'+esc(s.id)+'">Upravit cíl</button></div></div>').join('');
 return '<div class="card settings-box" style="margin:19px 0"><div class="card-title"><div><h2>Plán dokupování 2027</h2><p>Cílové velikosti jednotlivých pozic · '+goals.length+' nastaveno</p></div><button class="button secondary tiny" data-action="pickGoal">+ Nastavit cíl</button></div>'+(goals.length?'<div class="rowline"><span>Součet cílů</span><b>'+money(sum('target'))+'</b></div><div class="rowline"><span>Zbývá do cílů</span><b>'+summary('gap')+'</b></div><div class="rowline"><span>Navíc hrubé dividendy / rok</span><b class="text-good">'+summary('extra')+'</b></div><div class="rowline"><span>Navíc čisté dividendy / rok</span><b class="text-good">'+summary('net')+'</b></div><details><summary style="padding:12px 0;cursor:pointer">Zobrazit jednotlivé cíle ('+goals.length+')</summary>'+rows+'</details>':'<p class="note">Vyber společnost a nastav vlastní cílovou částku v Kč. Například 65 000 Kč. Žádné cíle nejsou předvyplněné.</p>')+'<p class="note">Cíle jsou pro jednotlivé pozice na účtech, nikoli sloučené za společnost. Zbývající částka vychází z tržní hodnoty a referenčních kurzů. Model dividend předpokládá stejnou cenu, kurz, sazbu a daň, umožňuje zlomkové kusy, bez poplatků; nezahrnuje čekající pokyny. Neznámé údaje nejsou nula. Nejde o pokyny k nákupu.</p></div>';
}

let goalSaveBusy=false;
function goalFields(stock){return {goalCzk:stock.goalCzk??null,buyWatchPrice:stock.buyWatchPrice??null,buyWatchCurrency:stock.buyWatchCurrency??null};}
function applyGoalFields(stock,values){for(const k of ['goalCzk','buyWatchPrice','buyWatchCurrency']){if(values[k]===null)delete stock[k];else stock[k]=values[k];}}
function goalIdentity(a,b){return !!a&&!!b&&String(a.id)===String(b.id)&&a.accountId===b.accountId&&a.ticker===b.ticker&&a.name===b.name&&!a.demo&&!b.demo;}
async function persistGoalFields(local,values){
 if(!loaded||!cloud.session||cloud.busy||!Number.isSafeInteger(baseRevision)||baseRevision<1)throw Error('Cloud není připraven. Zadané hodnoty zůstávají ve formuláři.');
 const token=cloud.session.access_token,owner=cloud.session.user.id,expected=baseRevision;
 const original=data;
 cloud.busy=true;
 try{
  const path=cloudPath(),rows=await cloudRequest(path+'&select=revision,updated_at,payload',{token,timeoutMs:15000});
  if(!Array.isArray(rows)||rows.length!==1||!cloudValidPayload(rows[0].payload))throw Error('Cloudovou kopii nelze ověřit.');
  const remote=rows[0];
  if(remote.revision!==expected){cloud.checked=false;throw Error('Cloud obsahuje novější revizi. Nejdřív si poznamenej zadané hodnoty; pokud máš jiné neuložené změny, exportuj zálohu. Potom načti aktuální cloud a nastav cíl znovu.');}
  const next=clone(remote.payload),matches=next.stocks.filter(x=>String(x.id)===String(local.id));
  const stock=matches[0];
  if(matches.length!==1||!goalIdentity(stock,local))throw Error('Pozice není ve stejné podobě uložena v cloudu. Nejdřív ji bezpečně ulož.');
  const acct=next.accounts.find(x=>x.id===stock.accountId);
  if(!acct||acct.currency!==cur(local.accountId)||values.buyWatchCurrency!==null&&values.buyWatchCurrency!==acct.currency)throw Error('Měna účtu se neshoduje.');
  const same=JSON.stringify(goalFields(stock))===JSON.stringify(values);
  applyGoalFields(stock,values);
  let result=remote;
  if(!same){
   const saved=await cloudRequest(path+'&revision=eq.'+expected,{method:'PATCH',token,body:{payload:next},prefer:'return=representation',timeoutMs:15000});
   if(!Array.isArray(saved)||saved.length!==1||saved[0].revision!==expected+1||!cloudValidPayload(saved[0].payload))throw Error('Uložení nebylo potvrzeno. Před novým pokusem ověř stav v cloudu.');
   result=saved[0];
  }
  const confirmed=result.payload.stocks.find(x=>String(x.id)===String(local.id));
  if(!goalIdentity(confirmed,local)||JSON.stringify(goalFields(confirmed))!==JSON.stringify(values))throw Error('Server nepotvrdil požadované hodnoty.');
  if(cloud.session?.user.id!==owner||data!==original||!data.stocks.includes(local))throw Error('Relace nebo pracovní kopie se změnila. Ověř uložený cíl po přihlášení.');
  applyGoalFields(local,values);
  // Only the three goal fields were sent from the form. Preserve unrelated local edits and the dirty flag.
  cloud.remote=result;baseRevision=result.revision;cloud.checked=true;cloud.message='✓ Cíl a cena pro dokup potvrzeny v cloudu (revize #'+baseRevision+').';
  return true;
 }catch(e){cloud.checked=false;throw e;}finally{cloud.busy=false;}
}
async function submitGoalCloud(e){
 e.preventDefault();if(goalSaveBusy)return;
 const form=e.target,s=data.stocks.find(x=>String(x.id)===inputValue('goal-stock')&&!x.demo),raw=inputValue('goal-czk').trim(),n=Number(raw),buyRaw=inputValue('goal-buy-price').trim(),buy=Number(buyRaw);
 const status=$('#goal-save-status');
 if(!s||raw!==''&&(!Number.isFinite(n)||n<1||n>1000000000)||buyRaw!==''&&(!Number.isFinite(buy)||buy<=0||buy>1000000000)){if(status)status.textContent='Zadej platnou cílovou částku a cenu.';return;}
 const values={goalCzk:raw===''?null:n,buyWatchPrice:buyRaw===''?null:buy,buyWatchCurrency:buyRaw===''?null:cur(s.accountId)};
 const fields=[...form.querySelectorAll('input,select,button')];goalSaveBusy=true;fields.forEach(x=>x.disabled=true);
 if(status){status.textContent='Ukládám do cloudu…';status.className='note';}
 let ok=false;
 try{await persistGoalFields(s,values);ok=true;}catch(err){if(status){status.textContent='Nepotvrzeno: '+(err.message||'Uložení se nezdařilo.');status.className='note warn-text';}}
 finally{goalSaveBusy=false;fields.forEach(x=>x.disabled=false);}
 if(ok){closeModal();render();alert('✓ Cíl uložen do cloudu.');}
}

function goalModal(id){
 const ss=stocks(),s=id?data.stocks.find(x=>String(x.id)===String(id)&&!x.demo):null;
 if(id&&!s)return;
 if(!s&&!ss.length)return alert('V tomto výběru nejsou pozice.');
 const choices=s?[s]:ss.slice().sort((a,b)=>String(a.name||a.ticker).localeCompare(String(b.name||b.ticker),'cs'));
 const selected=s||choices[0];
 modal(modalHeading('Cíl pozice a cena pro dokup')+'<form id="goal-form"><div class="form-grid"><div class="span2"><label for="goal-stock">Pozice / účet</label><select id="goal-stock" required>'+choices.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name||x.ticker)+' · '+esc(x.ticker)+' · '+esc(broker(x.accountId))+' '+esc(cur(x.accountId))+'</option>').join('')+'</select></div><div class="span2"><label for="goal-czk">Cílová tržní hodnota (Kč)</label><input id="goal-czk" type="number" min="1" max="1000000000" step="any" value="'+esc(Number.isFinite(selected.goalCzk)&&selected.goalCzk>0?selected.goalCzk:'')+'" placeholder="Např. 65000"></div><div class="span2"><label for="goal-buy-price">Vlastní cena pro dokup / kus (<span id="goal-buy-currency">'+esc(cur(selected.accountId))+'</span>)</label><input id="goal-buy-price" type="number" min="0.00000001" step="any" value="'+esc(Number.isFinite(selected.buyWatchPrice)&&selected.buyWatchCurrency===cur(selected.accountId)?selected.buyWatchPrice:'')+'" placeholder="Volitelné"></div></div><p class="note">Prázdné pole odstraní příslušný cíl nebo cenový limit. Cena je v měně účtu, nikoli nutně v měně burzy. Nemění se množství, nákupní ceny ani dividendové sazby. Tlačítko uloží pouze cíl a cenu pro dokup přímo do soukromého cloudu. Počkej na potvrzení.</p><p id="goal-save-status" class="note" role="status" aria-live="polite"></p><div class="modal-footer"><span></span><div class="tagrow"><button type="button" class="button secondary" data-action="closeModal">Zrušit</button><button type="submit" class="button">Uložit cíl do cloudu</button></div></div></form>');
}

function renderPortfolio(){const compact=isPortfolioMobile()&&ui.portfolioLayout==='compact',perPage=compact?48:ui.perPage,ss=filteredStocks(),pages=Math.max(1,Math.ceil(ss.length/perPage)),page=Math.min(ui.page,pages-1),slice=ss.slice(page*perPage,(page+1)*perPage);return `${heading('Portfolio','Akcie, ETF a nákupní ceny z původní aplikace v14.',`<button class="button" data-action="addStock">+ Nová pozice</button>`)}${warning()}${filters()}${priceWatchCard(stocks())}${positionGoalsCard(stocks())}<div class="card table-card"><div class="table-top"><div><h2>Seznam pozic <span class="subtle-pill">${ss.length}</span></h2><p>Klepnutím na pozici nebo Detail ji otevřeš.</p>${ui.sort.startsWith('pnl-')?`<p>Podle nerealizovaného zisku/ztráty${ui.account==='all'&&ui.sort.startsWith('pnl-amount-')?' po přepočtu na Kč':''}. Pozice bez ocenění jsou poslední.</p>`:''}</div><div class="tagrow"><input class="search" id="search-stocks" placeholder="Hledat akcii, ETF nebo účet…" value="${esc(ui.search)}" aria-label="Hledat pozice"><select id="sort-stocks" class="search" aria-label="Řazení portfolia" style="min-width:145px;max-width:100%;width:auto">${portfolioSortOptions()}</select><select id="portfolio-layout" class="search portfolio-layout-select" aria-label="Zobrazení portfolia"><option value="compact" ${ui.portfolioLayout==='compact'?'selected':''}>Řádky</option><option value="cards" ${ui.portfolioLayout==='cards'?'selected':''}>Karty</option></select></div></div>${compact?`<div class="compact-stock-list">${slice.length?slice.map(compactStock).join(''):'<p class="empty">Žádné pozice neodpovídají filtru.</p>'}</div>`:`<div class="table-scroll portfolio-scroll"><table class="portfolio-table"><thead><tr><th>Instrument</th><th>Účet</th><th class="right">Kusů</th><th class="right">Nákup / kus</th><th class="right">Tržní cena / kus</th><th class="right">Celkem (nákup)</th><th class="right">Zisk / ztráta</th><th class="right">Dividendy / rok</th><th class="right">Upravit</th></tr></thead><tbody>${slice.length?slice.map(rowStock).join(''):'<tr><td colspan="9" class="empty">Žádné pozice neodpovídají filtru.</td></tr>'}</tbody></table></div>`}<div class="pagination"><span>Zobrazeno ${ss.length?((page*perPage)+1):0}–${Math.min(ss.length,(page+1)*perPage)} z ${ss.length}</span><div class="tagrow"><button data-page="${page-1}" ${page<=0?'disabled':''}>‹ Předchozí</button><button data-page="${page+1}" ${page>=pages-1?'disabled':''}>Další ›</button></div></div></div><p class="note wide-note">Nákupní cena v tomto prototypu je interpretována jako cena za kus v měně příslušného účtu. Zisk/ztráta je orientační nerealizovaný výsledek v měně účtu, po přepočtu kotace referenčním kurzem. Bez samostatných poplatků, dividend a daní. Chybějící nebo neporovnatelné údaje = pomlčka.</p>`}
function actualReceipts2026(){
 const selected=data.accounts.filter(a=>ui.account==='all'||a.id===ui.account);
 const ids=new Set(selected.map(a=>a.id));
 const rs=(data.extensions?.receipts||[]).filter(r=>r.status==='confirmed'&&ids.has(r.accountId)&&r.currency===cur(r.accountId)&&typeof r.date==='string'&&/^2026-\d{2}-\d{2}$/.test(r.date)&&Number.isFinite(r.amount)).slice().sort((a,b)=>b.date.localeCompare(a.date)||String(a.ticker).localeCompare(String(b.ticker)));
 const rows=selected.map(a=>{const rr=rs.filter(r=>r.accountId===a.id);const sum=k=>rr.every(r=>Number.isFinite(r[k]))&&rr.length?rr.reduce((n,r)=>n+r[k],0):null;return {a,rr,gross:sum('gross'),tax:sum('withholdingTax'),net:sum('amount')};});
 const m=(n,c)=>n==null?'—':money(n,c,2);
 const cell=(n,c)=>'<td class="right">'+m(n,c)+'</td>';
 const currencies=[...new Set(rs.map(r=>r.currency))].sort();
 const monthly=Array.from({length:12},(_,i)=>'<tr><td>'+MONTHS[i]+'</td>'+currencies.map(c=>{const rr=rs.filter(r=>r.currency===c&&Number(r.date.slice(5,7))===i+1);return cell(rr.length?rr.reduce((n,r)=>n+r.amount,0):null,c)}).join('')+'</tr>').join('');
 return '<div class="card table-card" style="margin-bottom:19px"><div class="table-top"><div><h2>Skutečně vyplacené dividendy 2026</h2><p>Potvrzené platby a opravy z výpisů · '+rs.length+' záznamů · podle vybraného účtu</p></div></div><div class="table-scroll"><table><thead><tr><th>Účet</th><th class="right">Hrubé</th><th class="right">Srážková daň</th><th class="right">Čisté</th><th class="right">Záznamů</th></tr></thead><tbody>'+rows.map(({a,rr,gross,tax,net})=>'<tr><td>'+esc(accLabel(a))+'</td>'+cell(gross,a.currency)+cell(tax,a.currency)+cell(net,a.currency)+'<td class="right">'+rr.length+'</td></tr>').join('')+'</tbody></table></div><p class="note" style="padding:0 18px">Pouze doložená historie, nikoli odhad ani zaručený celoroční součet. Pomlčka znamená chybějící údaje; záporné částky zahrnují opravy. Měny nesčítáme bez historických kurzů.</p></div>'+
 (rs.length?'<div class="card table-card" style="margin-bottom:19px"><div class="table-top"><div><h2>Čisté dividendy podle měsíců</h2><p>Skutečné připsané částky, bez přepočtu měn</p></div></div><div class="table-scroll"><table><thead><tr><th>Měsíc 2026</th>'+currencies.map(c=>'<th class="right">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+monthly+'</tbody></table></div></div><div class="card table-card" style="margin-bottom:19px"><div class="table-top"><div><h2>Historie dividendových výplat</h2><p>Všechny záznamy ve výběru, včetně titulů již prodaných</p></div></div><details><summary style="cursor:pointer;padding:12px 18px">Zobrazit všech '+rs.length+' výplat</summary><div class="table-scroll"><table><thead><tr><th>Datum</th><th>Instrument</th><th>Účet</th><th class="right">Hrubé</th><th class="right">Daň</th><th class="right">Čisté</th></tr></thead><tbody>'+rs.map(r=>'<tr><td>'+esc(r.date)+'</td><td>'+esc(r.ticker||'Neznámý')+(r.correction?' <small class="muted">oprava</small>':'')+'</td><td>'+esc(broker(r.accountId)+' '+r.currency)+'</td>'+cell(r.gross,r.currency)+cell(r.withholdingTax,r.currency)+cell(r.amount,r.currency)+'</tr>').join('')+'</tbody></table></div></details></div>':'');
}
function accountSnapshotCard(){
 const all=data.extensions?.accountSnapshots||{},accounts=data.accounts.filter(a=>(ui.account==='all'||a.id===ui.account)&&all[a.id]);
 if(!accounts.length)return '';
 const m=(n,c)=>Number.isFinite(n)?money(n,c,2):'—';
 return '<div class="card table-card" style="margin-bottom:19px"><div class="table-top"><div><h2>Stavy účtů podle brokerů</h2><p>Poslední doložený snímek '+esc(data.extensions?.snapshotDate||'')+' · nikoli živé zůstatky</p></div></div><div class="table-scroll"><table><thead><tr><th>Účet</th><th class="right">Investice</th><th class="right">Hotovost celkem</th><th class="right">Hodnota účtu</th><th class="right">Nerealizovaný výsledek</th></tr></thead><tbody>'+accounts.map(a=>{const s=all[a.id],c=a.currency;return '<tr><td><b>'+esc(accLabel(a))+'</b><br><small class="muted">'+esc(s.source||'')+'</small></td><td class="right">'+m(s.securitiesValue,c)+'</td><td class="right">'+m(s.cash,c)+(Number.isFinite(s.cashReserveInferred)?'<br><small class="muted">odvozeno; volná '+m(s.cashAvailable,c)+'</small>':'')+'</td><td class="right">'+m(s.accountValue,c)+'</td><td class="right">'+m(s.unrealizedPnl,c)+'</td></tr>';}).join('')+'</tbody></table></div><p class="note" style="padding:0 18px">Hotovost XTB není doložená. U eToro je celková hotovost odvozená z hodnoty účtu; u Coinbase se jednotlivé snímky časově mírně liší. Čekající pokyny nejsou další držené investice. CFD nejsou zahrnuty do uvedených hodnot XTB.</p></div>';
}
// Public reference data only, no personal positions. Verified 2026-12-31.
const DIV_QUALITY_REF={
  "V.US": {
    "rates": [
      0.78,
      0.67,
      0.52,
      0.375,
      0.165
    ],
    "years": 17,
    "payout": 25.52,
    "history": "https://investor.visa.com/stock-information/dividends/default.aspx",
    "source": "https://stockanalysis.com/stocks/v/dividend/"
  },
  "AVGO.US": {
    "rates": [
      0.72,
      0.65,
      0.525,
      0.41,
      0.102
    ],
    "years": 15,
    "payout": 30.93,
    "history": "https://investors.broadcom.com/news-releases/news-release-details/broadcom-limited-announces-fourth-quarter-and-fiscal-year-2016",
    "source": "https://stockanalysis.com/stocks/avgo/dividend/",
    "other": "https://finance.yahoo.com/quote/AVGO/history/?frequency=1mo&period1=1606780800&period2=1767225600"
  },
  "JPM.US": {
    "rates": [
      1.65,
      1.5,
      1.05,
      1,
      0.48
    ],
    "years": 16,
    "payout": 27.72,
    "history": "https://jpmorganchaseco.gcs-web.com/ir/shareholder-information/dividend-history//",
    "source": "https://stockanalysis.com/stocks/jpm/dividend/"
  },
  "HD.US": {
    "rates": [
      2.33,
      2.3,
      2.09,
      1.65,
      0.69
    ],
    "years": 16,
    "payout": 64.71,
    "history": "https://ir.homedepot.com/stock-information/dividend-history",
    "source": "https://stockanalysis.com/stocks/hd/dividend/"
  }
};
function dividendRateCagr(current,previous,years){return Number.isFinite(current)&&current>=0&&Number.isFinite(previous)&&previous>0&&Number.isFinite(years)&&years>0?(Math.pow(current/previous,1/years)-1)*100:null;}
function dividendCostYield(gross,cost){return Number.isFinite(gross)&&gross>=0&&Number.isFinite(cost)&&cost>0?gross/cost*100:null;}
function dividendQualityCard(ss){
 const periods=[1,3,5,10],mode=ui.divQualitySort||'growth5';
 const rows=ss.filter(s=>annualGross(s)!==0).map(s=>{
  const r=DIV_QUALITY_REF[String(s.ticker||'').trim().toUpperCase()]||null;
  const growth=periods.map((n,i)=>r?dividendRateCagr(r.rates[0],r.rates[i+1],n):null);
  return {s,r,growth,yoc:dividendCostYield(annualGross(s),investment(s))};
 });
 const key=x=>mode==='yoc'?x.yoc:mode==='years'?(x.r?.years??null):mode==='payout'?(x.r?.payout??null):x.growth[2];
 rows.sort((a,b)=>{const x=key(a),y=key(b);return (x===null&&y!==null?1:y===null&&x!==null?-1:x===null?0:mode==='payout'?x-y:y-x)||String(a.s.ticker).localeCompare(String(b.s.ticker));});
 const number=x=>Number.isFinite(x)?fmt(x,2)+' %':'—';
 const covered=rows.filter(x=>x.r).length;
 return `<section class="card table-card" style="margin:19px 0"><div class="table-top"><div><h2>Růst a kvalita dividend</h2><p>Výnos z nákupní ceny a dlouhodobý růst · ${covered} z ${rows.length} pozic s ověřenou historií</p></div><label>Řazení <select id="div-quality-sort">${[['growth5','Růst 5 let'],['yoc','Výnos z nákupní ceny'],['years','Roky růstu'],['payout','Payout od nejnižšího']].map(([v,l])=>'<option value="'+v+'" '+(mode===v?'selected':'')+'>'+l+'</option>').join('')}</select></label></div><div class="table-scroll"><table><thead><tr><th>Společnost / účet</th><th class="right">Růst 1 r.</th><th class="right">Růst 3 r.</th><th class="right">Růst 5 r.</th><th class="right">Růst 10 r.</th><th class="right">Roky růstu</th><th class="right">Payout</th><th class="right">Yield on Cost</th><th>Zdroj</th></tr></thead><tbody>${rows.length?rows.map(({s,r,growth,yoc})=>'<tr><td><span class="ticker">'+esc(s.name||s.ticker)+'<small>'+esc(s.ticker+' · '+broker(s.accountId)+' '+cur(s.accountId))+'</small></span></td>'+growth.map(v=>'<td class="right">'+number(v)+'</td>').join('')+'<td class="right">'+(Number.isFinite(r?.years)?fmt(r.years):'—')+'</td><td class="right">'+number(r?.payout)+'</td><td class="right">'+number(yoc)+'</td><td>'+(r?'<a href="'+esc(r.source)+'" target="_blank" rel="noopener noreferrer">S&amp;P / SA</a><br><a href="'+esc(r.history)+'" target="_blank" rel="noopener noreferrer">Historie</a>'+(r.other?'<br><a href="'+esc(r.other)+'" target="_blank" rel="noopener noreferrer">2021</a>':'')+'<br><small class="muted">31. 12. 2026</small>':'<small class="muted">Neověřeno</small>')+'</td></tr>').join(''):'<tr><td colspan="9">Žádné dividendové pozice ve výběru.</td></tr>'}</tbody></table></div><p class="note" style="padding:0 18px">Růst = CAGR pravidelné dividendové sazby na konci let 2026 / 2025 / 2023 / 2021 / 2016, bez mimořádných výplat, po úpravě o splity. Nejde o růst tržní ceny ani celoročních přijatých plateb. Roky růstu a payout (zisk) podle Stock Analysis / S&amp;P; u REIT a BDC bude nutné zvlášť ověřit AFFO/NII. Yield on Cost = odhad hrubé roční dividendy / evidovaný pořizovací náklad ve stejné měně, bez daní. Pomlčka = údaj nedoložen nebo nepočitatelný, nikoli nula. Historické ukazatele jsou referenční snímek, ne živá data; rozšíření historie nevyžaduje změnu portfolia.</p></section>`;
}
function renderDividends(){
 const ss=stocks(),c=ui.account==='all'?'CZK':cur(ui.account),p=annualCzk(ss)/fx(c),pn=annualCzk(ss,true)/fx(c),n=countKnown(ss),value=x=>n?money(x,c,2):'—';
 return heading('Dividendy','Skutečné příjmy oddělené od budoucích odhadů.', '<button class="button" data-action="addReceipt">+ Zapsat výplatu</button>')+warning()+filters()+'<div class="cards">'+metric('Hrubý odhad / rok',value(p),'Uložené a referenční sazby')+metric('Čistý odhad / rok',value(pn),'Model po zadané srážkové dani')+metric('Průměr hrubého / měsíc',value(p/12),'Odhad, ne skutečná platba')+metric('Pokrytí dividend',n+' / '+ss.length,dividendCoverageText(ss),dividendCoverageTag(ss))+'</div>'+dividendReferenceNote()+'<div class="card div-calendar-card"><div class="card-title"><div><h2>Dividendový kalendář – odhad</h2><p>Model podle uložených sazeb a měsíců, ne potvrzené budoucí výplaty</p></div></div>'+dividendChart(ss)+'</div>'+contributorsCard(ss)+dividendQualityCard(ss)+actualReceipts2026()+dividendMissingCard(ss)+'<div class="split2">'+goalCard()+usdGoalCard()+'</div>';
}
function ordersTable(){const a=data.extensions.orders||[];return `<div class="card table-card"><div class="table-top"><div><h2>Čekající a historické pokyny</h2><p>Neprovedený limit se nikdy nepovažuje za nakoupenou akcii.</p></div></div><div class="table-scroll"><table><thead><tr><th>Instrument</th><th>Účet</th><th class="right">Množství</th><th class="right">Limitní cena</th><th>Platnost</th><th>Stav</th><th class="right">Akce</th></tr></thead><tbody>${a.length?a.map(o=>`<tr><td class="ticker">${esc(o.ticker)}</td><td>${esc(broker(o.accountId))} ${esc(cur(o.accountId))}</td><td class="right">${fmt(o.qty,4)}</td><td class="right">${money(o.price,cur(o.accountId),2)}</td><td>${esc(o.expiry||'Neuvedeno')}</td><td><span class="badge">${esc(o.status||'čeká')}</span></td><td class="right"><button class="button secondary tiny" data-edit-order="${esc(o.id)}">Upravit</button></td></tr>`).join(''):'<tr><td colspan="7" class="empty"><h3>Pokyny ještě nejsou načtené</h3><p>Původní záloha v14 neobsahovala nevyplněné limity z Fio. Přidáme je samostatně, bez ovlivnění počtu držených akcií.</p></td></tr>'}</tbody></table></div></div>`}
function renderOrders(){let pending=(data.extensions.orders||[]).filter(o=>o.status==='čeká');const sum=pending.reduce((t,o)=>t+toCzk(o.qty*o.price,cur(o.accountId)),0);return `${heading('Limitní pokyny','Oddělujeme čekající nákupy od opravdu držených akcií.',`<button class="button" data-action="addOrder">+ Přidat limit</button>`)}<div class="cards">${metric('Čekající limity',fmt(pending.length),'Dosud nepotvrzené nákupy')}${metric('Rezervovaná částka',money(sum),'Orientační součet v CZK')}${metric('Vyplněné pokyny',fmt((data.extensions.orders||[]).filter(o=>o.status==='vyplněno').length),'Jen ručně potvrzené')}${metric('Zrušené pokyny',fmt((data.extensions.orders||[]).filter(o=>o.status==='zrušeno').length),'Historie v tomto prototypu')}</div>${ordersTable()}<p class="note wide-note">Změna stavu limitu na „vyplněno“ sama nepřidá pozici do portfolia. Tím zabráníme dvojímu započtení při pozdějším importu skutečné transakce.</p>`}
function renderAssets(){const b=(data.bonds||[]).filter(x=>!x.demo);return `${heading('Další majetek','Dluhopisy, zlato a další části osobní evidence.')}<div class="cards">${metric('Státní dluhopisy',money(bondCost()),`${b.length} evidované emise · pořizovací náklady`)}${metric('Fyzické zlato','—','V aktuálním JSON není vyplněná evidence slitků')}${metric('Kryptoměny','—','Coinbase data zatím nejsou importovaná')}${metric('Další investice','—','eToro a další účty budou přidány')}</div><div class="section-grid"><div class="card"><div class="card-title"><div><h2>Státní dluhopisy</h2><p>Ze zálohy původní aplikace</p></div></div>${b.map(x=>`<div class="rowline"><span><b>${esc(x.name)}</b><br><span class="muted">ISIN ${esc(x.isin)} · splatnost ${esc(x.maturity)}</span></span><b>${money(x.cost,x.currency)}</b></div>`).join('')||'<div class="empty">Bez dat</div>'}<p class="note">Kupóny nelze odhadovat ze sazby 0 % v záloze – parametry vyžadují ověření.</p></div><div class="card"><div class="card-title"><div><h2>Další účty a aktiva</h2><p>Plánované napojení do společného přehledu</p></div></div>${[['Coinbase','BTC, kryptoměny a historie nákupů'],['eToro','Akcie, ETF, komodity a obchodní historie'],['Fyzické zlato','Gramáž, slitky, pořizovací ceny a spot'],['Bankovní účty','Přehled hotovosti, vkladů a spoření']].map(([a,b])=>`<div class="rowline"><span><b>${a}</b><br><span class="muted">${b}</span></span><span class="badge">Připravujeme</span></div>`).join('')}</div></div>`}
const BENCHMARK_SERIES=[{"id":"px","name":"PX","detail":"Praha · cenový index · CZK","color":"#12846f","source":"Investing.com","url":"https://www.investing.com/indices/px-historical-data","rows":[["2026-12-02",2613.05],["2026-12-03",2589.59],["2026-12-04",2573.81],["2026-12-07",2552.38],["2026-12-08",2552.77],["2026-12-09",2586.57],["2026-12-10",2578.72],["2026-12-11",2523.62],["2026-12-14",2553.76],["2026-12-15",2538.15],["2026-12-16",2548.92],["2026-12-17",2557.47],["2026-12-18",2563.68],["2026-12-21",2588.64],["2026-12-22",2604.07],["2026-12-23",2609.31]]},{"id":"pxtr","name":"PX-TR","detail":"Praha · hrubé dividendy zahrnuty · CZK","color":"#a168c4","source":"BCPP (předchozí závěr odvozen z absolutní změny)","url":"https://www.pse.cz/indexy/hodnoty-indexu/detail/CZ0160000019?tab=detail-history","rows":[["2026-12-22",7413.7],["2026-12-23",7428.62]]},{"id":"spx","name":"S&P 500","detail":"USA · cenový index · USD","color":"#477dbb","source":"Investing.com","url":"https://www.investing.com/indices/us-spx-500-historical-data","rows":[["2026-12-02",7401.26],["2026-12-03",7405.98],["2026-12-04",7297.07],["2026-12-07",7222.54],["2026-12-08",7257.08],["2026-12-09",7258.07],["2026-12-10",7046.57],["2026-12-11",7066.17],["2026-12-14",6984.58],["2026-12-15",6893.46],["2026-12-16",6974.08],["2026-12-17",7196.6],["2026-12-18",7301.33],["2026-12-21",7349.16],["2026-12-22",7318.07],["2026-12-23",7378.44],["2026-12-24",7430.93]]},{"id":"dax","name":"DAX","detail":"Německo · výkonnostní index · EUR","color":"#bc803d","source":"Investing.com","url":"https://www.investing.com/indices/germany-30-historical-data","rows":[["2026-12-02",25801.24],["2026-12-03",25812.68],["2026-12-04",25917.05],["2026-12-07",25799.36],["2026-12-08",25758.99],["2026-12-09",25975.26],["2026-12-10",25605.05],["2026-12-11",25315.6],["2026-12-14",25358.32],["2026-12-15",25141.77],["2026-12-16",24823.37],["2026-12-17",25175.51],["2026-12-18",25464.88],["2026-12-21",25786.97],["2026-12-22",25939.93],["2026-12-23",26305.62]]}];

function benchDate(d){return new Date(d+'T12:00:00Z').toLocaleDateString('cs-CZ',{timeZone:'UTC',day:'numeric',month:'numeric',year:'numeric'});}
function benchChange(rows){return (rows.at(-1)[1]/rows[0][1]-1)*100;}
function benchPct(n){return (n>0?'+':'')+fmt(n,2)+' %';}
function benchPlot(series,normalized=false){
 const W=640,H=220,L=72,R=15,T=17,B=30;
 const rows=series.flatMap(s=>s.rows),dates=rows.map(r=>Date.parse(r[0]+'T12:00:00Z')),start=Math.min(...dates),end=Math.max(...dates);
 const vals=rows.map(r=>r[1]),min=Math.min(...vals),max=Math.max(...vals),pad=Math.max((max-min)*.12,Math.abs(max)*.0005),lo=min-pad,hi=max+pad;
 const x=d=>L+(Date.parse(d+'T12:00:00Z')-start)/(end-start||1)*(W-L-R),y=v=>T+(hi-v)/(hi-lo)*(H-T-B);
 const grid=Array.from({length:5},(_,i)=>{const v=hi-(hi-lo)*i/4,yy=y(v);return '<line x1="'+L+'" y1="'+yy+'" x2="'+(W-R)+'" y2="'+yy+'" class="history-gridline"/><text x="'+(L-8)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(fmt(v,normalized?1:2))+'</text>';}).join('');
 const ticks=[...new Set([new Date(start).toISOString().slice(0,10),new Date(end).toISOString().slice(0,10)])].map((d,i)=>'<text x="'+x(d)+'" y="'+(H-9)+'" text-anchor="'+(i?'end':'start')+'">'+esc(benchDate(d))+'</text>').join('');
 const paths=series.map(s=>'<path d="'+s.rows.map((r,i)=>(i?'L':'M')+x(r[0]).toFixed(2)+','+y(r[1]).toFixed(2)).join(' ')+'" fill="none" stroke="'+s.color+'" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'+s.rows.map(r=>'<circle cx="'+x(r[0])+'" cy="'+y(r[1])+'" r="2.8" fill="'+s.color+'"><title>'+esc(s.name+' · '+benchDate(r[0])+': '+fmt(r[1],2)+(normalized?' %':' bodů'))+'</title></circle>').join('')).join('');
 return '<div class="history-scroll"><svg class="history-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(series.map(s=>s.name).join(', ')+' – historické závěry')+'">'+grid+ticks+paths+'</svg></div>';
}
function benchIndexCard(s){
 const r=s.rows,last=r.at(-1),delta=benchChange(r);
 return '<div class="card"><div class="card-title"><div><h2>'+esc(s.name)+'</h2><p>'+esc(s.detail)+'</p></div><span class="badge">'+r.length+' závěrů</span></div><div class="history-summary"><div><div class="history-value">'+fmt(last[1],2)+'</div><div class="history-asof">Závěr '+benchDate(last[0])+'</div></div><div class="history-change '+(delta>=0?'up':'down')+'">'+benchPct(delta)+'<small>Za zobrazené období</small></div></div>'+benchPlot([s])+'<p class="note">'+benchDate(r[0][0])+' – '+benchDate(last[0])+' · uložená historie, nikoli živá data. '+(s.id==='pxtr'?'Zatím pouze dva závěry. ':'')+'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.source)+' · další historie</a></p></div>';
}
function benchCompare(){
 const source=BENCHMARK_SERIES.filter(s=>s.id!=='pxtr'),common=source[0].rows.map(r=>r[0]).filter(d=>source.every(s=>s.rows.some(r=>r[0]===d)));
 const series=source.map(s=>{const r=common.map(d=>s.rows.find(r=>r[0]===d)),base=r[0][1];return {...s,rows:r.map(([d,v])=>[d,(v/base-1)*100])};});
 return '<section class="card history-card"><div class="card-title"><div><h2>Srovnání indexů v %</h2><p>'+benchDate(common[0])+' – '+benchDate(common.at(-1))+' · společné obchodní dny · výchozí hodnota 0 %</p></div></div>'+benchPlot(series,true)+'<div class="tagrow">'+series.map(s=>'<span style="font-weight:700;color:'+s.color+'">'+esc(s.name)+' '+benchPct(s.rows.at(-1)[1])+'</span>').join('')+'</div><p class="note">V měně každého indexu, bez měnového přepočtu. PX a S&amp;P 500 jsou cenové indexy, DAX zahrnuje reinvestované dividendy. PX-TR zatím nemá dost závěrů pro toto společné období; viz samostatná karta. Nejde o výkonnost portfolia.</p></section>';
}
function benchPortfolioStatus(){
 const rows=investmentRowsWithBaseline(),count=rows.length;
 return '<section class="card settings-box"><div class="card-title"><div><h2>Moje portfolio vs. indexy</h2><p>Skutečný výnos po oddělení vkladů a výběrů</p></div><span class="badge">Čeká na podklady</span></div><div class="rowline"><span>Doložené dny ocenění napříč účty (i neúplné)</span><b>'+count+'</b></div><p class="note">Změna hodnoty není výnos. Pro výpočet časově váženého výnosu potřebujeme úplné ocenění včetně hotovosti a doložené externí peněžní toky, ve stejné měně a za stejné období jako benchmark. Hodnoty z historie zůstávají beze změny.</p><button class="button secondary tiny" data-nav="overview">Zobrazit historii hodnot portfolia</button></section>';
}

/* Future portfolio: private model, no mutation of positions or valuation history. */
const FUTURE_PRESETS={conservative:4,medium:7,optimistic:10};
const FUTURE_GOALS={USD:[150,200,250,500,1000],EUR:[100,150,200,250,500,1000],CZK:[1000,2500,5000,10000,20000]};
const futureStates=new WeakMap();
let futureBusy=false;
function futureState(){
 let f=futureStates.get(data);
 if(!f){f={scope:data.accounts.some(a=>a.id===ui.account)?ui.account:'all',capital:'',dividends:'',deposit:'0',returnRate:'7',inflation:'2.5',years:'15',reinvest:true,preset:'medium',name:'',selectedYear:15,message:''};futureStates.set(data,f);}
 return f;
}
function futureInputs(f){
 const num=(v,min,max)=>{if(v===''||v===null||typeof v==='boolean')return null;const n=Number(v);return Number.isFinite(n)&&n>=min&&n<=max?n:null;};
 const capital=f.capital===''?null:num(f.capital,0,1e12),dividends=f.dividends===''?null:num(f.dividends,0,1e12),deposit=num(f.deposit,0,1e9),rate=num(f.returnRate,-50,50),inflation=num(f.inflation,-10,30),years=num(f.years,1,30);
 if((f.capital!==''&&capital===null)||(f.dividends!==''&&dividends===null)||[deposit,rate,inflation,years].includes(null)||!Number.isInteger(years))return null;
 return {capital,dividends,deposit,rate,inflation,years,reinvest:f.reinvest===true};
}
function futureBaseline(scope){
 const accounts=data.accounts.filter(a=>scope==='all'||a.id===scope),currency=scope==='all'?'CZK':accounts[0]?.currency||'CZK',rates=marketFxRates(),rate=c=>c==='CZK'?1:rates[c],fresh=d=>typeof d==='string'&&d<=quoteToday()&&Number.isFinite(Date.parse(d))&&Date.parse(quoteToday())-Date.parse(d)<=7*86400000;
 const positions=allStocks().filter(s=>accounts.some(a=>a.id===s.accountId)),val=marketValuation(positions,rates,quoteToday(),quoteFor);
 const group={};for(const a of accounts)group[a.currency]??={capital:0,net:0,accounts:0,known:0,positions:0,missingTax:0};
 for(const a of accounts){
  const g=group[a.currency];g.accounts++;
  const ss=positions.filter(s=>s.accountId===a.id);g.positions+=ss.length;
  for(const s of ss){const gross=annualGross(s),tax=s.tax;if(gross===null)continue;if(gross>0&&(!Number.isFinite(tax)||tax<0||tax>100)){g.missingTax++;continue;}g.known++;g.net+=gross===0?0:annualNet(s);}
 }
 let source='',date='',complete=false;
 const quotesComplete=accounts.length>0&&positions.length>0&&accounts.every(a=>positions.some(s=>s.accountId===a.id))&&val.complete&&positions.every(s=>fresh(quoteFor(s)?.date))&&(['USD','EUR'].every(c=>Number.isFinite(rate(c))&&rate(c)>0));
 if(quotesComplete){
  for(const a of accounts){const v=marketValuation(positions.filter(s=>s.accountId===a.id),rates,quoteToday(),quoteFor);group[a.currency].capital+=v.total/rate(a.currency);}
  complete=true;source='Úplné ocenění evidovaných pozic z dostupných kotací';date=val.oldest;
 }else{
  const row=investmentRowsWithBaseline().filter(r=>accounts.length&&accounts.every(a=>investmentHistoryValid(r.values[a.id]))&&r.day<=quoteToday()).at(-1);
  if(row){for(const a of accounts)group[a.currency].capital+=row.values[a.id];complete=true;source='Poslední úplný uložený stav investic · '+String(row.source||'');date=row.day;}
 }
 const convert=(v,c)=>v*rate(c)/rate(currency),sum=key=>Object.entries(group).reduce((t,[c,g])=>t+convert(g[key],c),0);
 return {accounts,currency,rates,group,capital:complete?sum('capital'):null,net:sum('net'),complete,source,date,coverage:val.count,total:positions.length,divKnown:Object.values(group).reduce((t,g)=>t+g.known,0),missingTax:Object.values(group).reduce((t,g)=>t+g.missingTax,0)};
}
function futureProject(capital,deposit,netAnnual,rate,inflation,years,reinvest){
 const yieldRate=capital>0?netAnnual/capital:0,monthlyYield=yieldRate/12,totalMonth=Math.pow(1+rate/100,1/12)-1;
 let balance=capital,added=0,priceGain=0,reinvested=0,paid=0;
 const row=month=>({month,year:month/12,balance,real:balance/Math.pow(1+inflation/100,month/12),added,priceGain,reinvested,paid,income:balance*monthlyYield,totalGain:balance+paid-capital-added});
 const rows=[row(0)];
 for(let m=1;m<=years*12;m++){
  const div=balance*monthlyYield,price=balance*(totalMonth-monthlyYield);
  priceGain+=price;if(reinvest)reinvested+=div;else paid+=div;
  balance+=price+(reinvest?div:0)+deposit;added+=deposit;rows.push(row(m));
 }
 return rows;
}
function futureModel(f,b){
 const p=futureInputs(f);if(!p)return {error:'Zkontroluj rozsah zadaných hodnot.'};
 const capital=p.capital??b.capital,net=p.dividends??b.net;
 if(capital===null||!Number.isFinite(capital)||capital<0||!Number.isFinite(net)||net<0)return {error:'Chybí úplná hodnota investic. Zadej počáteční kapitál ručně nebo doplň kotace.'};
 if((capital===0&&net>0)||(capital>0&&net/capital>1))return {error:'Roční čistá dividenda musí být nejvýše 100 % kapitálu; při nulovém kapitálu musí být nulová.'};
 const entries=Object.entries(b.group),rate=c=>c==='CZK'?1:b.rates[c],convert=(v,c)=>v*rate(c)/rate(b.currency),back=(v,c)=>v*rate(b.currency)/rate(c),parts=[];
 if(entries.length===1){const [c]=entries[0];parts.push({c,capital:back(capital,c),net:back(net,c),deposit:back(p.deposit,c)});}
 else if(b.complete&&b.capital>0){for(const [c,g] of entries){const weight=convert(g.capital,c)/b.capital,divWeight=b.net>0?convert(g.net,c)/b.net:weight;parts.push({c,capital:back(capital*weight,c),net:back(net*divWeight,c),deposit:back(p.deposit*weight,c)});}}
 const usable=parts.length&&parts.every(g=>g.capital>=0&&g.net>=0&&(g.capital>0?g.net/g.capital<=1:g.net===0)&&[g.capital,g.net,g.deposit].every(Number.isFinite));
 let groups=[],rows;
 if(usable){
  groups=parts.map(g=>({...g,rows:futureProject(g.capital,g.deposit,g.net,p.rate,p.inflation,p.years,p.reinvest)}));
  rows=groups[0].rows.map((r,i)=>{const a={month:r.month,year:r.year};for(const k of ['balance','real','added','priceGain','reinvested','paid','income','totalGain'])a[k]=groups.reduce((t,g)=>t+convert(g.rows[i][k],g.c),0);return a;});
 }else rows=futureProject(capital,p.deposit,net,p.rate,p.inflation,p.years,p.reinvest);
 return {p,capital,net,rows,groups};
}
function futureScenarioList(payload=data){
 const a=payload.extensions?.futureScenarios;
 return Array.isArray(a)?a.filter(s=>s&&typeof s.id==='string'&&typeof s.name==='string'&&s.settings&&futureInputs(s.settings)).slice(0,40):[];
}
function futureNumber(label,key,value,placeholder,min,max,step,extra=''){
 return '<div><label for="future-'+key+'">'+label+'</label><input id="future-'+key+'" data-future-field="'+key+'" type="number" inputmode="decimal" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(value)+'" placeholder="'+esc(placeholder)+'" '+extra+'></div>';
}
function futureBaselineText(b){
 return '<div class="future-source"><b>Zdroj výchozích dat</b><div class="rowline"><span>Hodnota investic</span><b>'+(b.complete?money(b.capital,b.currency,2):'Neúplná · zadej ručně')+'</b></div><div class="rowline"><span>Odhad čistých dividend / rok</span><b>'+money(b.net,b.currency,2)+'</b></div><p class="note">'+esc(b.source||'Chybí úplné ocenění vybraných účtů.')+(b.date?' · datum / nejstarší kotace '+esc(b.date):'')+'. Kotace '+b.coverage+' / '+b.total+'; čisté dividendy '+b.divKnown+' / '+b.total+' pozic. '+(b.divKnown<b.total?'Neúplné dividendové údaje; odhad nezahrnuje neznámé výplaty nebo neznámou daň. ':'')+(b.missingTax?'Chybějící daň: '+b.missingTax+' pozic. ':'')+'Bez hotovosti, CFD, čekajících limitů, státních dluhopisů, fyzického zlata a dalšího majetku mimo investiční účty. '+(b.currency==='CZK'?'Přepočet včetně zahraničních účtů: '+esc(b.rates.source||'orientační kurzy')+' '+esc(b.rates.date||'bez ověřeného data')+'. ':'')+'Zdrojem není pořizovací cena. Uložený stav nemusí odrážet pozdější obchody; i úplné kotace mohou být z různých obchodních dnů.</p></div>';
}
function futureChart(rows,year,c){
 const r=rows.filter(x=>x.month%12===0),W=840,H=300,L=78,R=22,T=18,B=36,max=Math.max(1,...r.flatMap(x=>[x.balance,x.real,rows[0].balance+x.added])),x=i=>L+i/(r.length-1)*(W-L-R),y=v=>T+(1-v/max)*(H-T-B);
 const grid=Array.from({length:5},(_,i)=>{const v=max*(1-i/4),yy=y(v);return '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" class="history-gridline"/><text x="'+(L-8)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(fmt(v,0))+'</text>';}).join('');
 const curves=[['balance','var(--accent)'],['real','#6b9fdd'],['own','var(--muted)']].map(([key,color])=>'<polyline points="'+r.map((v,i)=>x(i)+','+y(key==='own'?rows[0].balance+v.added:v[key])).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2.6" '+(key==='own'?'stroke-dasharray="6 4"':'')+' vector-effect="non-scaling-stroke" stroke-linejoin="round"/>').join('');
 const marks=r.map((v,i)=>'<rect data-future-year="'+i+'" x="'+(x(i)-Math.min(14,(W-L-R)/(r.length-1)/2))+'" y="'+T+'" width="'+Math.min(28,(W-L-R)/(r.length-1))+'" height="'+(H-T-B)+'" fill="transparent"><title>Rok '+i+' · '+esc(money(v.balance,c))+'</title></rect>').join('');
 const labels=r.map((v,i)=>i===0||i===r.length-1||i%Math.ceil((r.length-1)/6)===0?'<text x="'+x(i)+'" y="'+(H-9)+'" text-anchor="middle">'+i+'</text>':'').join('');
 const sel=r[year]||r.at(-1),xx=x(sel.year);
 return '<div class="future-plot"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Model nominální hodnoty, reálné hodnoty a vlastního kapitálu">'+grid+labels+curves+'<line x1="'+xx+'" x2="'+xx+'" y1="'+T+'" y2="'+(H-B)+'" stroke="var(--muted)" stroke-dasharray="3 4"/><circle cx="'+xx+'" cy="'+y(sel.balance)+'" r="5" fill="var(--accent)"/>'+marks+'</svg></div><div class="future-legend"><span>● Nominální hodnota</span><span>● Reálná hodnota</span><span>– Vlastní kapitál</span></div>';
}
function futureMilestones(model,b){
 if(!model.groups.length)return '<p class="note">Pro rozdělení cílů podle měn chybí spolehlivá výchozí alokace. Souhrnný model je dostupný; milníky vyžadují úplné ocenění nebo výběr jednoho účtu.</p>';
 return '<div class="future-goals">'+model.groups.map(g=>'<div class="card future-goal"><h3>'+esc(g.c)+' · čisté dividendy</h3><p class="note">Dnes '+money(g.net/12,g.c,2)+' / měsíc · vklad '+money(g.deposit,g.c,2)+' / měsíc</p>'+ (FUTURE_GOALS[g.c]||[]).map(goal=>{const hit=g.rows.find(r=>r.income+1e-8>=goal),end=g.rows.at(-1).income;return '<div class="rowline"><span>'+money(goal,g.c)+' / měs.</span><b>'+ (hit?(hit.month===0?'Již v modelu dosaženo':Math.floor(hit.month/12)+' r. '+hit.month%12+' měs.'):'Nedosaženo')+'</b></div><div class="future-progress"><i style="width:'+Math.min(100,Math.max(0,end/goal*100))+'%"></i></div>';}).join('')+'</div>').join('')+'</div>';
}
function futureResults(f,b){
 const m=futureModel(f,b),c=b.currency;if(m.error)return '<div class="banner">'+ico('alert')+'<div>'+esc(m.error)+'</div></div>';
 const r=m.rows.at(-1),y=Math.max(0,Math.min(m.p.years,Number(f.selectedYear)||0)),chosen=m.rows[y*12];
 const metrics=[['Nominální hodnota',r.balance,'Na konci horizontu'],['Reálná kupní síla',r.real,'V dnešních cenách'],['Počáteční kapitál',m.capital,'Výchozí hodnota investic'],['Nové vlastní vklady',r.added,'Za celý horizont'],['Zhodnocení cen',r.priceGain,'Bez dividend'],['Celkové zhodnocení',r.totalGain,'Včetně vyplacených dividend'],['Reinvestované dividendy',r.reinvested,'Již zahrnuty v hodnotě'],['Vyplacené dividendy',r.paid,'Mimo hodnotu portfolia'],['Pasivní příjem / měsíc',r.income,'Čistý odhad na konci horizontu'],['Pasivní příjem / rok',r.income*12,'Čistý odhad na konci horizontu']];
 return '<div class="future-metrics">'+metrics.map(([l,v,s])=>metric(l,money(v,c,2),s)).join('')+'</div><section class="card future-block"><div class="card-title"><div><h2>Budoucí hodnota portfolia</h2><p>Model v '+esc(c)+' · zvol rok dotykem v grafu nebo posuvníkem</p></div></div><div id="future-chart">'+futureChart(m.rows,y,c)+'</div><label for="future-year">Rok modelu: <b id="future-year-label">'+y+'</b></label><input id="future-year" type="range" min="0" max="'+m.p.years+'" step="1" value="'+y+'"><div id="future-year-detail" class="future-year-detail">'+futureYearDetail(chosen,c)+'</div></section><section class="card future-block"><div class="card-title"><div><h2>Dividendové milníky</h2><p>První měsíc, kdy modelovaný čistý měsíční příjem dosáhne cíle</p></div></div>'+futureMilestones(m,b)+'<p class="note">Milníky podle měn investičních účtů. U všech účtů se kapitál i nové vklady rozdělují podle výchozí tržní alokace; ruční změna dividend se rozdělí podle výchozích dividend, nebo podle kapitálu, pokud jsou nulové. Kurzy zůstávají konstantní. Při nulovém výchozím dividendovém výnosu model nepředpokládá nové dividendy.</p></section><section class="card table-card future-block"><div class="table-top"><div><h2>Vývoj po jednotlivých letech</h2><p>Částky v '+esc(c)+' · kumulativní vklady, zhodnocení a dividendy</p></div></div><div class="table-scroll"><table><thead><tr>'+['Rok','Nominálně','Reálně','Vlastní vklady','Zhodnocení cen','Reinvestováno','Vyplaceno','Čisté / měsíc'].map(t=>'<th class="right">'+t+'</th>').join('')+'</tr></thead><tbody>'+m.rows.filter(r=>r.month%12===0).map(r=>'<tr><td class="right">'+r.year+'</td>'+[r.balance,r.real,r.added,r.priceGain,r.reinvested,r.paid,r.income].map(v=>'<td class="right">'+money(v,c,2)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></section>';
}
function futureYearDetail(r,c){return '<b>Rok '+r.year+'</b><span>Nominálně <b>'+money(r.balance,c,2)+'</b></span><span>Reálně <b>'+money(r.real,c,2)+'</b></span><span>Čisté / měsíc <b>'+money(r.income,c,2)+'</b></span>';}
function renderFuture(){
 const f=futureState();if(f.scope!=='all'&&!data.accounts.some(a=>a.id===f.scope))f.scope='all';
 const b=futureBaseline(f.scope),c=b.currency,list=futureScenarioList();
 const presets=[['conservative','Konzervativní · 4 %'],['medium','Střední · 7 %'],['optimistic','Optimistický · 10 %'],['custom','Vlastní']];
 return heading('Budoucnost portfolia','Investiční kalkulačka · scénáře · dividendové cíle')+'<section class="card future-block"><div class="card-title"><div><h2>Investiční kalkulačka</h2><p>Modelové předpoklady · nikoli předpověď</p></div><button class="button secondary tiny" data-future-action="refresh">Obnovit z evidence</button></div><div class="form-grid future-form"><div><label for="future-scope">Investiční účet / rozsah</label><select id="future-scope"><option value="all" '+(f.scope==='all'?'selected':'')+'>Všechny investiční účty · CZK</option>'+data.accounts.map(a=>'<option value="'+esc(a.id)+'" '+(f.scope===a.id?'selected':'')+'>'+esc(accLabel(a))+'</option>').join('')+'</select></div><div><label for="future-preset">Investiční scénář</label><select id="future-preset">'+presets.map(([k,t])=>'<option value="'+k+'" '+(f.preset===k?'selected':'')+'>'+t+'</option>').join('')+'</select></div>'+futureNumber('Počáteční kapitál ('+c+') · prázdné = automaticky','capital',f.capital,b.capital===null?'Chybí ocenění':String(Math.round(b.capital*100)/100),0,1e12,.01)+futureNumber('Měsíční vlastní vklad ('+c+')','deposit',f.deposit,'0',0,1e9,.01)+futureNumber('Čisté dividendy / rok ('+c+') · prázdné = automaticky','dividends',f.dividends,String(Math.round(b.net*100)/100),0,1e12,.01)+futureNumber('Celkový roční výnos včetně čistých dividend (%)','returnRate',f.returnRate,'7',-50,50,.1)+futureNumber('Roční inflace (%)','inflation',f.inflation,'2,5',-10,30,.1)+futureNumber('Investiční horizont (1–30 let)','years',f.years,'15',1,30,1)+'</div><label class="future-switch"><input type="checkbox" id="future-reinvest" '+(f.reinvest?'checked':'')+'> Reinvestovat čisté dividendy</label><p class="note">Výchozí scénář 7 %, inflace 2,5 %, vklad 0. Zadaný výnos je efektivní celkový roční výnos po modelované dani z dividend; dividenda je jeho část, ne příplatek. Konstantní čistý dividendový výnos se odvozuje od počáteční hodnoty; vklady na konci měsíce. Bez dalších daní a poplatků, bez záruky výnosu.</p>'+futureBaselineText(b)+'</section><section class="card future-block"><div class="card-title"><div><h2>Moje uložené scénáře</h2><p>Soukromá záloha · PC a iPhone</p></div></div><div class="form-grid future-form"><div><label for="future-name">Název nového scénáře</label><input id="future-name" maxlength="70" value="'+esc(f.name)+'" placeholder="Např. Důchod 2040"></div><div class="future-save"><button class="button" data-future-action="save" '+(futureBusy?'disabled':'')+'>Uložit scénář do cloudu</button></div></div><p class="note" role="status">'+esc(f.message||'Ukládají se pouze parametry scénáře, nikoli změny pozic. Automatické hodnoty se při načtení scénáře znovu převezmou z evidence.')+'</p>'+list.map(s=>'<div class="rowline future-saved"><span><b>'+esc(s.name)+'</b><br><small>'+esc(s.settings.scope==='all'?'Všechny účty':accLabel(data.accounts.find(a=>a.id===s.settings.scope)||{broker:'Neznámý účet',currency:''}))+' · '+esc(s.settings.returnRate)+' % · '+esc(s.settings.years)+' let</small></span><div><button class="button secondary tiny" data-future-load="'+esc(s.id)+'">Načíst</button> <button class="button secondary tiny" data-future-delete="'+esc(s.id)+'" '+(futureBusy?'disabled':'')+'>Smazat</button></div></div>').join('')+'</section><div id="future-results">'+futureResults(f,b)+'</div>';
}
function futureRepaint(){
 if(ui.view!=='future'||!loaded||!cloud.session)return;
 const f=futureState(),el=$('#future-results');if(el)el.innerHTML=futureResults(f,futureBaseline(f.scope));
}
function futureSelectYear(value){
 const f=futureState(),b=futureBaseline(f.scope),m=futureModel(f,b);if(m.error)return;
 const y=Math.max(0,Math.min(m.p.years,Math.round(Number(value)||0)));f.selectedYear=y;
 const plot=$('#future-chart'),detail=$('#future-year-detail'),label=$('#future-year-label'),slider=$('#future-year');
 if(plot)plot.innerHTML=futureChart(m.rows,y,b.currency);if(detail)detail.innerHTML=futureYearDetail(m.rows[y*12],b.currency);if(label)label.textContent=y;if(slider)slider.value=y;
}
function futureCanonical(v){if(Array.isArray(v))return '['+v.map(futureCanonical).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+futureCanonical(v[k])).join(',')+'}';return JSON.stringify(v);}
function futureScenarioSettings(f){return {scope:f.scope,capital:f.capital,dividends:f.dividends,deposit:f.deposit,returnRate:f.returnRate,inflation:f.inflation,years:f.years,reinvest:f.reinvest,preset:f.preset};}
async function futurePersist(id,remove=false){if(cloud.viewer)return;
 const f=futureState(),original=data;
 if(futureBusy||cloud.busy)return;
 const settings=futureScenarioSettings(f),name=f.name.trim();
 if(!remove&&(!name||!futureInputs(settings)||futureModel(f,futureBaseline(f.scope)).error)){f.message='Zadej název a platné parametry scénáře.';render();return;}
 if(remove&&!confirm('Smazat uložený scénář?'))return;
 if(!loaded||!cloud.session||!Number.isSafeInteger(baseRevision)||baseRevision<1){f.message='Cloud není připraven. Přihlas se a načti data.';render();return;}
 futureBusy=true;cloud.busy=true;f.message='Ukládám pouze scénáře…';render();
 try{
  const token=cloud.session.access_token,owner=cloud.session.user.id,expected=baseRevision,path=cloudPath(),rows=await cloudRequest(path+'&select=revision,updated_at,payload',{token,timeoutMs:15000});
  if(!Array.isArray(rows)||rows.length!==1||!cloudValidPayload(rows[0].payload)||rows[0].revision!==expected)throw Error('Cloud se změnil. Před opakováním exportuj neuložené změny a načti novější revizi.');
  const next=clone(rows[0].payload);next.extensions=next.extensions&&typeof next.extensions==='object'&&!Array.isArray(next.extensions)?next.extensions:{};
  const old=next.extensions.futureScenarios;if(old!==undefined&&!Array.isArray(old))throw Error('Neplatná uložená struktura scénářů.');
  const items=Array.isArray(old)?old.slice():[];
  if(remove){if(!items.some(s=>s?.id===id))throw Error('Scénář již není v cloudu.');next.extensions.futureScenarios=items.filter(s=>s?.id!==id);}
  else{if(items.length>=40)throw Error('Nejvýše 40 uložených scénářů.');if(settings.scope!=='all'&&!next.accounts.some(a=>a.id===settings.scope&&a.currency===cur(settings.scope)))throw Error('Účet není ve stejné podobě uložený v cloudu.');next.extensions.futureScenarios=[...items,{id:uid(),name,settings}];}
  const saved=await cloudRequest(path+'&revision=eq.'+expected,{method:'PATCH',token,body:{payload:next},prefer:'return=representation',timeoutMs:15000});
  if(!Array.isArray(saved)||saved.length!==1||saved[0].revision!==expected+1||!cloudValidPayload(saved[0].payload)||futureCanonical(saved[0].payload.extensions?.futureScenarios)!==futureCanonical(next.extensions.futureScenarios))throw Error('Server nepotvrdil uložení. Ověř stav cloudu před opakováním.');
  if(cloud.session?.user.id!==owner||data!==original)throw Error('Relace se změnila. Ověř scénáře po přihlášení.');
  data.extensions.futureScenarios=clone(saved[0].payload.extensions.futureScenarios);cloud.remote=saved[0];baseRevision=saved[0].revision;cloud.checked=true;f.message='✓ Scénáře potvrzeny v cloudu · revize #'+baseRevision;cloud.message=f.message;if(!remove)f.name='';
 }catch(e){cloud.checked=false;f.message=e.message||'Uložení selhalo.';if(e.status===401)authForget('Přihlášení vypršelo. Přihlas se znovu.');}
 finally{futureBusy=false;cloud.busy=false;render();}
}
document.addEventListener('input',e=>{
 if(ui.view!=='future'||!loaded||!cloud.session)return;const t=e.target,f=futureState(),key=t.dataset.futureField;
 if(['capital','dividends','deposit','returnRate','inflation','years'].includes(key)){f[key]=t.value;if(key==='returnRate'){f.preset='custom';const p=$('#future-preset');if(p)p.value='custom';}if(key==='years'&&Number.isInteger(Number(t.value))&&Number(t.value)>=1&&Number(t.value)<=30)f.selectedYear=Number(t.value);futureRepaint();}
 else if(t.id==='future-name')f.name=t.value;
 else if(t.id==='future-year')futureSelectYear(t.value);
});
document.addEventListener('change',e=>{
 if(ui.view!=='future'||!loaded||!cloud.session)return;const t=e.target,f=futureState();
 if(t.id==='future-scope'){f.scope=t.value;f.capital='';f.dividends='';f.deposit='0';render();}
 else if(t.id==='future-preset'){f.preset=t.value;if(Object.hasOwn(FUTURE_PRESETS,t.value))f.returnRate=String(FUTURE_PRESETS[t.value]);render();}
 else if(t.id==='future-reinvest'){f.reinvest=t.checked;futureRepaint();}
});
document.addEventListener('click',e=>{
 if(ui.view!=='future'||!loaded||!cloud.session)return;
 const t=e.target.closest('[data-future-action],[data-future-load],[data-future-delete],[data-future-year]');if(!t)return;
 const f=futureState();
 if(t.dataset.futureYear!==undefined){futureSelectYear(t.dataset.futureYear);return;}
 if(t.dataset.futureAction==='refresh'){f.capital='';f.dividends='';render();}
 else if(t.dataset.futureAction==='save')void futurePersist(null);
 else if(t.dataset.futureDelete)void futurePersist(t.dataset.futureDelete,true);
 else if(t.dataset.futureLoad&&!futureBusy){const s=futureScenarioList().find(s=>s.id===t.dataset.futureLoad);if(s){const a=s.settings;if(a.scope!=='all'&&!data.accounts.some(x=>x.id===a.scope)){f.message='Účet uloženého scénáře již není dostupný.';render();return;}Object.assign(f,futureScenarioSettings(a),{name:s.name,selectedYear:Number(a.years),message:'Načten uložený scénář.'});render();}}
});

function perfDailyReturn(r){
 if(!r||!Number.isFinite(r.start)||r.start<=0||!Number.isFinite(r.end)||r.end<0||!Array.isArray(r.flows))return null;
 let base=r.start,factor=1;
 for(const f of r.flows){
  if(!f||![f.before,f.after,f.amount].every(Number.isFinite)||f.before<=0||f.after<=0||Math.abs(f.after-f.before-f.amount)>0.011||base<=0)return null;
  factor*=f.before/base;base=f.after;
 }
 factor*=r.end/base;return Number.isFinite(factor)&&factor>=0?factor-1:null;
}
function perfSeries(series,scope,currency){
 if(!series||series.scope!==scope||series.currency!==currency||series.basis!=='net'||
 series.coverage!=='complete' || !Array.isArray(series.rows)||!series.rows.length)return [];
 const rows=series.rows.slice().sort((a,b)=>String(a?.day).localeCompare(String(b?.day)));
 const result=[];let prior=null;
 for(const r of rows){
  if(!r||typeof r.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||!Number.isFinite(Date.parse(r.day+'T00:00:00Z'))||new Date(r.day+'T00:00:00Z').toISOString().slice(0,10)!==r.day)return [];
  if(prior&&(Date.parse(r.day)-Date.parse(prior.day)!==86400000||Math.abs(r.start-prior.end)>0.011))return [];
  const ret=perfDailyReturn(r);if(ret===null)return [];
  result.push({day:r.day,ret});prior=r;
 }
 return result;
}
function perfStats(rows){
 if(!rows.length)return null;
 let index=1,peak=1,drawdown=0;
 for(const r of rows){index*=1+r.ret;if(!Number.isFinite(index))return null;peak=Math.max(peak,index);drawdown=Math.min(drawdown,index/peak-1);}
 return {twr:(index-1)*100,drawdown:drawdown*100};
}
function perfPeriods(rows,mode){
 const groups=new Map();
 for(const r of rows){
  const y=Number(r.day.slice(0,4)),m=Number(r.day.slice(5,7)),q=Math.floor((m-1)/3);
  const k=mode==='month'?r.day.slice(0,7):mode==='quarter'?y+' Q'+(q+1):String(y);
  if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);
 }
 return [...groups].map(([label,rs])=>{
  const first=rs[0].day,last=rs.at(-1).day,y=Number(first.slice(0,4)),m=Number(first.slice(5,7)),a=mode==='month'?m-1:mode==='quarter'?Math.floor((m-1)/3)*3:0,n=mode==='month'?1:mode==='quarter'?3:12;
  const start=new Date(Date.UTC(y,a,1)).toISOString().slice(0,10),end=new Date(Date.UTC(y,a+n,0)).toISOString().slice(0,10);
  return {label,first,last,complete:first===start&&last===end,...perfStats(rs)};
 }).reverse();
}
function perfBenchmarkReturn(series,rows,currency,id){
 if(!rows.length||!series||series.id!==id||series.currency!==currency||series.basis!=='net-total-return'||series.coverage!=='complete'||!Array.isArray(series.rows))return null;
 const map=new Map();for(const r of series.rows){if(!r||map.has(r.day)||!Number.isFinite(r.ret)||r.ret< -1)return null;map.set(r.day,r.ret);}
 const matching=rows.map(r=>({day:r.day,ret:map.get(r.day)}));if(matching.some(r=>r.ret===undefined))return null;
 return perfStats(matching)?.twr??null;
}
function perfWeights(ss,getQuote,rates){
 const groups=new Map();let total=0,count=0,oldest=null;
 for(const s of ss){
  const q=getQuote(s),qty=Number(s.qty),rate=q?.currency==='CZK'?1:rates?.[q?.currency];
  if(!q||!Number.isFinite(q.price)||q.price<=0||!Number.isFinite(qty)||qty<=0||!Number.isFinite(rate)||rate<=0)continue;
  const value=qty*q.price*rate;if(!Number.isFinite(value)||!Number.isFinite(total+value))continue;
  const key=String(s.ticker||s.id).trim().toUpperCase(),g=groups.get(key)||{ticker:key,name:s.name||key,value:0};
  g.value+=value;groups.set(key,g);total+=value;count++;if(q.date&&(!oldest||q.date<oldest))oldest=q.date;
 }
 return {rows:[...groups.values()].sort((a,b)=>b.value-a.value),total,count,oldest};
}
function performanceWeightsCard(){
 const ss=stocks(),w=perfWeights(ss,quoteFor,marketFxRates()),top=w.rows.slice(0,10),other=w.rows.slice(10).reduce((a,b)=>a+b.value,0);
 const parts=other>0?[...top,{ticker:'Ostatní',name:'Ostatní oceněné instrumenty',value:other}]:top;
 const colors=['#12846f','#477dbb','#a168c4','#bc803d','#3a929f','#bd5971','#7e9c47','#6575bb','#c79059','#85776f','#9da8af'];
 let offset=0;const circles=parts.map((p,i)=>{const share=p.value/w.total*100,old=offset;offset+=share;return '<circle cx="60" cy="60" r="44" pathLength="100" fill="none" stroke="'+colors[i]+'" stroke-width="21" stroke-dasharray="'+share+' '+(100-share)+'" stroke-dashoffset="'+(-old)+'" transform="rotate(-90 60 60)"/>';}).join('');
 return '<section class="card settings-box" style="margin:19px 0"><div class="card-title"><div><h2>Složení podle tržní hodnoty</h2><p>'+esc(accountFilterLabel())+' · oceněno '+w.count+' / '+ss.length+' pozic</p></div></div>'+(w.total>0?'<div style="max-width:230px;margin:12px auto"><svg viewBox="0 0 120 120" role="img" aria-label="Podíly oceněných instrumentů">'+circles+'<text x="60" y="58" text-anchor="middle" fill="currentColor" font-size="12" font-weight="700">TOP 10</text><text x="60" y="71" text-anchor="middle" fill="currentColor" font-size="9">'+fmt(top.reduce((a,b)=>a+b.value,0)/w.total*100,1)+' %</text></svg></div>'+parts.map((p,i)=>'<div class="rowline"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:'+colors[i]+';margin-right:8px"></i>'+esc(p.ticker)+' · '+esc(p.name)+'</span><b style="text-align:right">'+fmt(p.value/w.total*100,2)+' % · '+money(p.value)+'</b></div>').join(''):'<p class="note">Nejsou dostupné použitelné kotace.</p>')+'<p class="note">Podíly pouze z oceněných kladných pozic, přepočtené referenčními kurzy do Kč; stejný ticker napříč účty sloučen. Bez hotovosti, CFD a ostatního majetku. '+(w.count!==ss.length?'Neúplné ocenění — nejde o váhy celého portfolia. ':'')+'Nejstarší kotace: '+esc(w.oldest||'—')+'. Kotace nemusí být ze stejného dne.</p></section>';
}
function performanceReturnCard(){
 const scope=ui.account,currency=scope==='all'?'CZK':cur(scope),ext=data.extensions?.performanceV1;
 const series=Array.isArray(ext?.series)?ext.series.find(s=>s?.scope===scope&&s.currency===currency):null;
 const rows=perfSeries(series,scope,currency),stats=perfStats(rows),year2026=perfPeriods(rows,'year').find(r=>r.label==='2026'&&r.complete);
 const percent=n=>Number.isFinite(n)?(n>0?'+':'')+fmt(n,2)+' %':'—';
 const mode=ui.perfMode||'year',periods=perfPeriods(rows,mode);
 const bench=[['sp500','S&P 500'],['ndx100','Nasdaq 100'],['msciworld','MSCI World']];
 const bs=Array.isArray(ext?.benchmarks)?ext.benchmarks:[];
 return '<section class="card settings-box" style="margin:19px 0"><div class="card-title"><div><h2>Skutečná výkonnost (TWR)</h2><p>'+esc(accountFilterLabel())+' · '+esc(currency)+' · včetně dividend po srážkách</p></div></div><div class="cards">'+metric('Rok 2026',percent(year2026?.twr),'Pouze při úplném pokrytí roku')+metric('TWR dostupného období',percent(stats?.twr),rows.length?esc(rows[0].day+' – '+rows.at(-1).day):'Čeká na úplné hodnoty a peněžní toky')+metric('Maximální propad',percent(stats?.drawdown),'Z řetězeného denního indexu, nikoli intradenní')+metric('Úplné denní záznamy',fmt(rows.length),'Historické body investic: '+investmentRowsWithBaseline().length+' (samostatná evidence)')+'</div><p class="note">'+(rows.length?'Výpočet z doložené souvislé řady ocenění včetně hotovosti a externích toků.':'Zatím chybí ověřená souvislá historie úplných hodnot účtů a vkladů/výběrů. Dílčí hodnoty akcií a přijaté dividendy samy nestačí. Žádné procento nedopočítáváme odhadem.')+'</p><div class="rowline"><span>Období</span><select id="perf-period" aria-label="Období výkonnosti">'+[['month','Měsíční'],['quarter','Čtvrtletní'],['year','Roční']].map(([v,l])=>'<option value="'+v+'" '+(mode===v?'selected':'')+'>'+l+'</option>').join('')+'</select></div><div class="table-scroll"><table><thead><tr><th>Období</th><th>TWR</th><th>Max. propad</th></tr></thead><tbody>'+(periods.length?periods.map(p=>'<tr><td>'+esc(p.label)+(p.complete?'':' · neúplné období')+'</td><td>'+percent(p.twr)+'</td><td>'+percent(p.drawdown)+'</td></tr>').join(''):'<tr><td colspan="3">Čeká na historická data.</td></tr>')+'</tbody></table></div><h2 style="margin-top:20px">Portfolio vs. indexy</h2>'+bench.map(([id,n])=>'<div class="rowline"><span>'+esc(n)+' · Net Total Return</span><b>'+percent(perfBenchmarkReturn(bs.find(b=>b?.id===id&&b.currency===currency),rows,currency,id))+'</b></div>').join('')+'<p class="note">Srovnáváme stejné dny, měnu a čistou dividendovou bázi. Cenové indexy níže jsou oddělené a nepoužívají se místo total return. Vklady/výběry jsou externí, přesuny uvnitř zvoleného souhrnu nikoli. Dividendy, poplatky a daně jsou součástí hodnoty, ne externí tok.</p><div class="rowline"><span>Příspěvek jednotlivých titulů k výkonnosti</span><b>Čeká na historii obchodů a ocenění</b></div><p class="note">Samotný aktuální nerealizovaný zisk není historický příspěvek k TWR.</p></section>';
}
function renderBench(){return heading('Výkonnost portfolia','Časově vážený výnos, složení a srovnání s indexy')+filters()+performanceReturnCard()+performanceWeightsCard()+benchCompare()+'<div class="split2">'+BENCHMARK_SERIES.map(benchIndexCard).join('')+'</div>'+benchPortfolioStatus();}
/* Cloud pilot: dedicated personal project only; no privileged key. */
const CLOUD_CONFIG=Object.freeze({url:'https://afhkvwhnvibmuxbjxldd.supabase.co',publishableKey:'sb_publishable_caExAq4zrujZCupNTIY1ng__eY39CB7'});
const CLOUD_BACKUP_KEY='moje-investice-2027-before-cloud-pull';
const cloud={session:null,remote:null,busy:false,message:'',checked:false,localAtCheck:null,viewer:false};

const AUTH_KEY='moje-investice:afhkvwhnvibmuxbjxldd:session-v1';
const AUTH_DAY=24*60*60*1000;
let authDeadline=0,authMarker=null,authRefreshAt=0,authRetryAt=0,authRestoring=false,authStorageNote='';
function authRecord(raw,now=Date.now()){
 try{const x=JSON.parse(raw);return x&&typeof x.refresh==='string'&&x.refresh.length>0&&x.refresh.length<8192&&typeof x.owner==='string'&&typeof x.marker==='string'&&Number.isSafeInteger(x.until)&&x.until>now&&x.until<=now+AUTH_DAY?x:null}catch{return null}
}
function authRead(){return authRecord(readLocal(AUTH_KEY))}
function authStatus(){const x=authRead();return cloud.session&&authMarker&&x?.marker===authMarker?'Přihlášení uloženo do '+new Date(x.until).toLocaleString('cs-CZ',{timeZone:'Europe/Prague'}):authStorageNote||'Přihlášení není zapamatováno.';}
function authRemove(){try{localStorage.removeItem(AUTH_KEY)}catch{}}
function authLock(fn){return navigator.locks?.request?navigator.locks.request(AUTH_KEY,fn):Promise.resolve().then(fn)}
function authInstall(j,until,marker){
 if(!j?.access_token||!j?.user?.id||!Number.isFinite(Number(j.expires_in))||Number(j.expires_in)<=0)throw Error('Neplatná přihlašovací relace.');
 authDeadline=until;authMarker=marker;authRefreshAt=Date.now()+Math.max(1000,Number(j.expires_in)*1000-90000);authRetryAt=0;
 const old=cloud.session?.access_token;
 cloud.session={access_token:j.access_token,user:{id:j.user.id,email:j.user.email}};
 if(old&&autoMarket.token===old&&!autoMarket.busy)autoMarket.token=j.access_token;
}
function authPersist(j,until,marker){
 if(!navigator.locks?.request){authStorageNote='Prohlížeč nepodporuje bezpečnou synchronizaci relací.';return false;}
 if(typeof j.refresh_token!=='string'||!j.refresh_token||j.refresh_token.length>=8192){authStorageNote='Server neposkytl použitelný obnovovací token.';return false;}
 const raw=JSON.stringify({refresh:j.refresh_token,owner:j.user.id,until,marker});
 if(!writeLocal(AUTH_KEY,raw)||readLocal(AUTH_KEY)!==raw||!authRead()){authStorageNote='Prohlížeč nepovolil trvalé uložení relace.';return false;}
 authStorageNote='';return true;
}
function authForget(message){
 const x=authRead();if(x&&x.marker===authMarker)authRemove();
 cloud.session=null;cloud.remote=null;cloud.checked=false;cloud.viewer=false;authDeadline=0;authMarker=null;authRefreshAt=0;resetAutoMarket();
 if(!dirty){data=clone(seed);loaded=false;baseRevision=null;priorCopy=null;draftOwner=null;}
 closeModal();cloud.message=message;
}
async function authRestore(){
 if(!navigator.locks?.request){authStorageNote='Prohlížeč nepodporuje bezpečnou synchronizaci relací.';return;}
 await authLock(async()=>{
  const x=authRead();if(!x){authRemove();return}
  if(dirty&&draftOwner&&draftOwner!==x.owner)return;
  try{
   const j=await cloudRequest('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:x.refresh},timeoutMs:15000});
   if(j?.user?.id!==x.owner||Date.now()>=x.until)throw Object.assign(Error('Relace vypršela.'),{status:401});
   if(!authPersist(j,x.until,x.marker))throw Error('Relaci nelze bezpečně uložit.');
   if(draftOwner!==j.user.id){data=clone(seed);loaded=false;dirty=false;baseRevision=null;priorCopy=null;}
   draftOwner=j.user.id;authInstall(j,x.until,x.marker);cloud.checked=false;cloud.remote=null;
   if(dirty&&loaded)await cloudCheck();else await hostedLoad();
  }catch(e){if(e.status===400||e.status===401||e.status===403){authRemove();authForget('Přihlášení vypršelo. Přihlas se znovu.');}else{authRetryAt=Date.now()+60000;cloud.message='Obnovení přihlášení se nezdařilo. Zkus znovu nebo se přihlas ručně.';}}
 });
}
async function authMaintain(){
 if(cloud.busy)return;
 if(cloud.session&&Date.now()>=authDeadline){const raw=readLocal(AUTH_KEY);try{if(JSON.parse(raw)?.marker===authMarker)authRemove()}catch{}authForget('Uplynulo 24 hodin. Přihlas se znovu.');render();return}
 if(cloud.session&&authMarker){const x=authRead();if(!x||x.marker!==authMarker){authForget('Relace byla ukončena v jiném okně.');render();return}}
 if(!cloud.session||Date.now()<authRefreshAt||Date.now()<authRetryAt)return;
 if(!authMarker){authForget('Přihlášení vypršelo. Přihlas se znovu.');render();return}
 cloud.busy=true;
 try{await authLock(async()=>{
  const x=authRead();if(!x||x.marker!==authMarker){authForget('Přihlášení vypršelo.');return}
  try{
   const j=await cloudRequest('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:x.refresh},timeoutMs:15000});
   if(j?.user?.id!==x.owner||Date.now()>=x.until)throw Object.assign(Error('Relace vypršela.'),{status:401});
   if(!authPersist(j,x.until,x.marker))throw Error('Relaci nelze bezpečně uložit.');
   authInstall(j,x.until,x.marker);
  }catch(e){if([400,401,403].includes(e.status))authForget('Přihlášení vypršelo. Přihlas se znovu.');else{authRetryAt=Date.now()+60000;cloud.message='Obnovení relace se nezdařilo; další pokus za minutu.';}}
 });}finally{cloud.busy=false;if(!cloud.session){render();}else if(autoMarket.token!==cloud.session.access_token){resetAutoMarket();}}
}

function cloudReady(){return CLOUD_CONFIG.url==='https://afhkvwhnvibmuxbjxldd.supabase.co'&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(CLOUD_CONFIG.publishableKey);}
function cloudValidPayload(p){return !!p&&typeof p==='object'&&Array.isArray(p.accounts)&&Array.isArray(p.stocks)&&p.stocks.length<=30000&&p.settings&&typeof p.settings==='object'&&!Array.isArray(p.settings);}
function cloudCard(){return `<div class="card settings-box cloud-card"><div class="card-title"><div><h2>Soukromá cloudová synchronizace</h2><p>PC a iPhone · samostatný Supabase projekt · testovací režim</p></div><span class="badge">${cloudReady()?(cloud.session?'Přihlášeno':'Odpojeno'):'Čeká na konfiguraci'}</span></div>${!cloudReady()?`<div class="placeholder"><b>Připraveno k připojení</b>V této verzi se osobní data nikam neposílají. Po založení samostatného projektu zpřístupníme přihlášení a synchronizaci.</div>`:!cloud.session?`<p class="note">Použij účet vytvořený v Authentication → Users projektu moje-investice, nikoli heslo k administraci Supabase. Přihlášení si tento prohlížeč pamatuje nejvýše 24 hodin. Samotné přihlášení nic neodesílá.</p><form id="cloud-login" class="form-grid"><div><label>E-mail</label><input id="cloud-email" type="email" autocomplete="username" required></div><div><label>Heslo</label><input id="cloud-password" type="password" autocomplete="current-password" required></div><div class="span2"><button class="button" type="submit" ${cloud.busy?'disabled':''}>Přihlásit se</button></div></form>`:`<div class="rowline"><span>Přihlášený účet</span><b>${esc(cloud.session.user.email||'')}</b></div><div class="rowline"><span>Cloudová revize</span><b>${cloud.checked?(cloud.remote?'#'+cloud.remote.revision:'Zatím prázdná'):'Neověřeno'}</b></div><div class="tagrow" style="margin-top:14px"><button class="button secondary" data-action="cloudCheck" ${cloud.busy?'disabled':''}>Zkontrolovat cloud</button><button class="button secondary" data-action="cloudPull" ${cloud.busy||!cloud.checked||!cloud.remote?'disabled':''}>Načíst do zařízení</button><button class="button" data-action="cloudPush" ${cloud.busy||!cloud.checked||!loaded||baseRevision!==(cloud.remote?.revision||0)?'disabled':''}>Uložit do cloudu</button><button class="button secondary" data-action="cloudLogout" ${cloud.busy?'disabled':''}>Odhlásit</button></div>`}${cloud.message?`<p class="note" role="status">${esc(cloud.message)}</p>`:''}<p class="note">Ukládání portfolia je ruční. Portfolio zůstává v paměti, obnovovací token přihlášení se ukládá v tomto prohlížeči nejvýše na 24 hodin od zadání hesla. Používej pouze na vlastním zařízení. Před zavřením ulož změny do cloudu nebo exportuj JSON.</p><button class="button secondary tiny" data-action="cloudBackup" ${priorCopy?'':'disabled'}>Export kopie před posledním načtením z cloudu</button></div>`;}
async function cloudRequest(path,{method='GET',body,token,prefer,timeoutMs}={}){if(cloud.viewer&&method!=='GET'&&!path.startsWith('/auth/v1/'))throw Error('Účet má pouze právo čtení.');if(!cloudReady())throw new Error('Samostatný projekt zatím není nakonfigurován.');if(token&&authDeadline&&Date.now()>=authDeadline)throw Object.assign(Error('Uplynulo 24 hodin. Přihlas se znovu.'),{status:401});const headers={apikey:CLOUD_CONFIG.publishableKey,'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;if(prefer)headers.Prefer=prefer;const r=await fetch(CLOUD_CONFIG.url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',...(timeoutMs?{signal:AbortSignal.timeout(timeoutMs)}:{})});let j=null;const txt=await r.text();if(txt)try{j=JSON.parse(txt)}catch{throw new Error('Neplatná odpověď serveru.');}if(!r.ok){const e=new Error(path.includes('/token?grant_type=password')&&(r.status===400||r.status===401)?'Přihlášení se nezdařilo. Ověř e-mail a heslo uživatele aplikace v Authentication → Users.':r.status===401?'Přihlášení je neplatné nebo vypršelo. Přihlas se znovu.':r.status===409?'Konflikt revizí. Zkontroluj cloud.':`Cloud vrátil chybu ${r.status}.`);e.status=r.status;throw e;}return j;}
async function cloudLogin(email,password){const j=await cloudRequest('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});if(!j?.access_token||!j?.user?.id)throw new Error('Přihlášení se nepodařilo.');if(dirty&&draftOwner&&draftOwner!==j.user.id)throw new Error('Neuložené změny patří jinému účtu. Obnov stránku, pokud je chceš zahodit.');if(draftOwner!==j.user.id){data=clone(seed);loaded=false;dirty=false;baseRevision=null;priorCopy=null;}draftOwner=j.user.id;const until=Date.now()+AUTH_DAY;await authLock(async()=>{const marker=crypto.randomUUID();const stored=authPersist(j,until,marker);if(!stored)authRemove();authInstall(j,until,stored?marker:null);});cloud.checked=false;cloud.remote=null;cloud.message='Přihlášeno. Načítám portfolio…';if(dirty&&loaded){await cloudCheck();cloud.message='Přihlášení obnoveno. Místní změny zachovány.';}else await hostedLoad();}
async function hostedLoad(){await cloudCheck();if(!cloud.remote){cloud.message='K účtu zatím není přiřazeno portfolio. Kontaktuj správce aplikace.';return;}if(dirty){cloud.message='Neuložené změny zůstávají v paměti. Exportuj je před novým načtením.';return;}const next=clone(cloud.remote.payload);next.extensions=next.extensions&&typeof next.extensions==='object'&&!Array.isArray(next.extensions)?next.extensions:{};for(const k of ['orders','receipts'])if(!Array.isArray(next.extensions[k]))next.extensions[k]=[];data=next;loaded=true;baseRevision=cloud.remote.revision;dirty=false;ui.view='overview';ui.account='all';ui.page=0;cloud.message=`Načtena revize #${baseRevision}.`;}
function cloudPath(){if(!cloud.session)throw new Error('Přihlas se.');return '/rest/v1/portfolio_state?user_id=eq.'+encodeURIComponent(cloud.remote?.user_id||cloud.session.user.id);}
async function cloudCheck(){
 cloud.checked=false;
 const token=cloud.session.access_token,uid=cloud.session.user.id;
 const rows=await cloudRequest('/rest/v1/portfolio_state?select=user_id,revision,updated_at,payload',{token});
 if(cloud.session?.user.id!==uid)throw Error('Přihlášení se změnilo.');
 if(!Array.isArray(rows)||rows.length>1)throw Error('Neočekávaná odpověď databáze; kontaktuj správce.');
 const r=rows[0]||null;
 if(r&&(!/^[0-9a-f-]{36}$/i.test(r.user_id)||!Number.isSafeInteger(r.revision)||r.revision<1||!cloudValidPayload(r.payload)))throw Error('Neplatná cloudová záloha.');
 if(!r&&cloud.viewer){data=clone(seed);loaded=false;baseRevision=null;dirty=false;priorCopy=null;closeModal();}
 cloud.remote=r;cloud.checked=true;cloud.viewer=!!r&&r.user_id!==uid;cloud.localAtCheck=JSON.stringify(data);
 cloud.message=r?(cloud.viewer?'Sdílené portfolio · pouze čtení · revize #':'Cloudová revize #')+r.revision:'K tomuto účtu není přiřazeno portfolio.';
}
async function cloudPush(){if(cloud.viewer)throw Error('Účet má pouze právo čtení.');if(!cloud.checked)throw new Error('Nejdřív zkontroluj cloud.');if(!cloudValidPayload(data))throw new Error('Neplatná místní data.');const snapshot=clone(data),expected=cloud.remote?.revision||0;if(!loaded||baseRevision!==expected)throw new Error('Novější cloudová revize. Exportuj své změny, potom načti cloud.');if(!confirm(expected?`Nahradit cloudovou revizi #${expected} místní kopií (${snapshot.stocks.length} pozic)?`:`Odeslat první soukromou kopii (${snapshot.stocks.length} pozic) do nastaveného projektu?`))return;const token=cloud.session.access_token;let rows;try{rows=expected?await cloudRequest(cloudPath()+'&revision=eq.'+expected,{method:'PATCH',token,body:{payload:snapshot},prefer:'return=representation'}):await cloudRequest('/rest/v1/portfolio_state',{method:'POST',token,body:{user_id:cloud.session.user.id,payload:snapshot},prefer:'return=representation'});}catch(e){cloud.checked=false;throw e;}if(!Array.isArray(rows)||rows.length!==1||rows[0].revision!==expected+1){cloud.checked=false;throw new Error('Cloud se mezitím změnil nebo odpověď nebyla potvrzena. Nic nepřepisuj bez nové kontroly.');}cloud.remote=rows[0];baseRevision=rows[0].revision;dirty=JSON.stringify(data)!==JSON.stringify(snapshot);cloud.checked=true;cloud.message=`Uložena revize #${rows[0].revision}.`+(JSON.stringify(data)===JSON.stringify(snapshot)?'':' Místní data se mezitím změnila; je nutné další uložení.');}
async function cloudPull(){if(cloud.viewer){await hostedLoad();return;}if(!cloud.checked||!cloud.remote)throw new Error('Nejdřív načti existující revizi.');const checkedRevision=cloud.remote.revision,localBefore=JSON.stringify(data);const rows=await cloudRequest(cloudPath()+'&select=user_id,revision,updated_at,payload',{token:cloud.session.access_token});if(!Array.isArray(rows)||rows.length!==1||rows[0].revision!==checkedRevision||!cloudValidPayload(rows[0].payload)){cloud.checked=false;throw new Error('Cloud se mezitím změnil. Zkontroluj jej znovu.');}if(JSON.stringify(data)!==localBefore)throw new Error('Místní data se mezitím změnila. Opakuj načtení.');if(!confirm(`Načíst cloudovou revizi #${checkedRevision} (${rows[0].payload.stocks.length} pozic) a nahradit místní data? Předchozí kopie bude dostupná k exportu do zavření aplikace.`))return;const next=clone(rows[0].payload);next.extensions=next.extensions&&typeof next.extensions==='object'&&!Array.isArray(next.extensions)?next.extensions:{};for(const k of ['orders','receipts'])if(!Array.isArray(next.extensions[k]))next.extensions[k]=[];priorCopy=localBefore;data=next;loaded=true;dirty=false;baseRevision=checkedRevision;ui.account='all';ui.page=0;cloud.remote=rows[0];cloud.message=`Načtena revize #${checkedRevision}. Předchozí kopie je dostupná k exportu do zavření aplikace.`;}
async function cloudLogout(){if(dirty&&!confirm('Neuložené změny budou ztraceny. Opravdu se odhlásit?'))return;await authLock(async()=>{const x=authRead();if(x?.marker===authMarker||!x)authRemove();try{if(cloud.session)await cloudRequest('/auth/v1/logout?scope=local',{method:'POST',token:cloud.session.access_token,timeoutMs:15000});}finally{dirty=false;authForget('Odhlášeno. Portfolio odstraněno z paměti aplikace.');}});}
async function cloudRun(fn){if(cloud.busy)return;cloud.busy=true;try{await fn();}catch(e){cloud.message=e.message||'Operace se nezdařila.';if(e.status===401){authForget('Přihlášení vypršelo. Přihlas se znovu.');}}finally{cloud.busy=false;if(autoMarket.token!==(cloud.session?.access_token||null))resetAutoMarket();render();if(cloud.session&&loaded){void refreshAutoMarket();void refreshAutoFx();}}}


let fxBusy=false;
function parseEcbRates(rows, today) {
  if(!Array.isArray(rows)) throw new Error('Neplatná odpověď zdroje kurzů.');
  const find=q=>rows.filter(r=>r&&r.base==='EUR'&&r.quote===q);
  const c=find('CZK'),u=find('USD');
  if(c.length!==1||u.length!==1)throw new Error('Chybí jednoznačný kurz USD nebo CZK.');
  const [czk]=c,[usd]=u;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(czk.date)||czk.date!==usd.date||czk.date>today||!Number.isFinite(Date.parse(czk.date+'T00:00:00Z'))||new Date(czk.date+'T00:00:00Z').toISOString().slice(0,10)!==czk.date)throw new Error('Kurzy nemají stejné platné datum.');
  if(![czk.rate,usd.rate].every(x=>typeof x==='number'&&Number.isFinite(x)&&x>0))throw new Error('Neplatné hodnoty kurzů.');
  const eurCzk=czk.rate,usdCzk=Number((czk.rate/usd.rate).toFixed(6));
  if(!Number.isFinite(usdCzk)||usdCzk<=0)throw new Error('Neplatný přepočet USD.');
  return {eurCzk,usdCzk,date:czk.date,source:'ECB / Frankfurter'};
}
async function fetchEcbRates(){
 if(fxBusy||!cloud.session||!loaded)return;
 const owner=cloud.session.user.id, original=data, oldUsd=data.settings.usdCzk,oldEur=data.settings.eurCzk;
 fxBusy=true;render();
 try{
  const response=await fetch('https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD,CZK&providers=ecb',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error('Zdroj kurzů není dostupný (HTTP '+response.status+').');
  const next=parseEcbRates(await response.json(),new Date().toISOString().slice(0,10));
  if(!cloud.session||cloud.session.user.id!==owner||data!==original||!loaded||data.settings.usdCzk!==oldUsd||data.settings.eurCzk!==oldEur)return;
  if(!confirm('Referenční kurzy ECB ze dne '+next.date+'\nUSD/CZK: '+next.usdCzk+'\nEUR/CZK: '+next.eurCzk+'\nPoužít pro orientační přepočet portfolia? Historie obchodů se nemění.'))return;
  data.settings.usdCzk=next.usdCzk;data.settings.eurCzk=next.eurCzk;
  data.extensions.fxReference={date:next.date,source:next.source,loadedAt:new Date().toISOString()};
  save();
 }catch(e){if(cloud.session?.user.id===owner&&data===original)alert('Kurzy se nezměnily. '+(e.message||'Načtení se nezdařilo.'));}
 finally{fxBusy=false;render();}
}

function fxSettingsCard(){
 const r=marketFxRates(),rate=n=>Number.isFinite(n)&&n>0?fmt(n,6)+' Kč':'—';
 return `<div id="auto-fx-settings" class="card settings-box" style="margin-top:19px"><div class="card-title"><div><h2>Orientační přepočet měn</h2><p>${esc(r.source)} · ${esc(r.date||'datum neověřeno')} · denní referenční kurzy</p></div></div><div class="rowline"><span>USD / CZK</span><b>${rate(r.USD)}</b></div><div class="rowline"><span>EUR / CZK</span><b>${rate(r.EUR)}</b></div><div class="rowline"><span role="status">${esc(autoFx.message)}</span><button class="button secondary tiny" data-action="refreshAutoFx" ${autoFx.busy?'disabled':''}>${autoFx.busy?'Načítám…':'Obnovit kurzy'}</button></div><p class="note">Automaticky po otevření a každých 60 minut při otevřené aplikaci. Poslední ověřené veřejné kurzy jsou uloženy na tomto zařízení. Historické kurzy obchodů ani uložené body grafu se nemění. Nejde o živý kurz.</p></div>`;
}
function renderSettings(){return `${heading('Data a nastavení','Zálohy, import původní v14, orientační kurzy a ochrana dat.')}
${cloudCard()}
${quoteImportCard()}
<div class="card settings-box"><div class="card-title"><div><h2>Práce s daty</h2><p>Import a export probíhá lokálně v tomto prohlížeči</p></div></div><div class="shortcut"><div><b>Importovat JSON zálohu</b><small>Přijímá původní strukturu „Moje investice v14“, přepíše aktuální pracovní data.</small></div><div><input id="file-input" type="file" accept=".json,application/json" class="hidden"><button class="button secondary tiny" data-action="import">${ico('upload')} Import</button></div></div><div class="shortcut"><div><b>Stáhnout aktuální zálohu</b><small>Včetně původních údajů i nově zapsaných limitů a výplat.</small></div><button class="button ghost tiny" data-action="export">${ico('download')} Export JSON</button></div></div>
 ${fxSettingsCard()}
<div class="card settings-box" style="margin-top:19px"><div class="card-title"><div><h2>Bezpečnost a připravovaná synchronizace</h2><p>Co platí v této první verzi</p></div></div><div class="rowline"><span>Veřejné tržní kotace</span><b>Volitelné online · bez přístupu k účtům</b></div><div class="rowline"><span>Způsob ukládání úprav</span><b>Paměť otevřené aplikace; ruční uložení do cloudu</b></div><div class="rowline"><span>Osobní údaje ve veřejném HTML</span><span class="warn-text">Nejsou obsaženy</span></div><div class="rowline"><span>Nový osobní Supabase projekt</span><span class="badge">${cloudReady()?"Konfigurován":"Čeká na založení"}</span></div><div class="rowline"><span>Automatické nákupy / prodeje</span><b>Nepovoleny</b></div><p class="note">Doporučení: staženou aplikaci a zálohu neumisťuj do veřejného webového adresáře a neposílej dalším lidem. Před zavřením ulož změny do cloudu nebo exportuj JSON.</p></div>`}
function render(){document.body.classList.toggle('dark',ui.theme==='dark');document.body.classList.toggle('reader-mode',!!(loaded&&cloud.session&&cloud.viewer));if(cloud.viewer&&ui.view==='settings')ui.view='overview';if(authRestoring&&!cloud.session){$('#app').innerHTML='<main class="login-page"><section class="card login-panel"><h1>Moje investice</h1><p role="status">Obnovuji uložené přihlášení…</p><p class="note">TEST 0.17m</p></section></main>';return;}if(!cloud.session||!loaded){$('#app').innerHTML=`<main class="login-page"><section class="card login-panel"><img src="./icon-192.png" width="72" height="72" alt=""><h1>Moje investice</h1><p class="muted">Soukromé portfolio · zabezpečené přihlášení</p>${cloud.session?`<p role="status">${esc(cloud.message||'Načítám portfolio…')}</p><button class="button" data-action="hostedRetry" ${cloud.busy?'disabled':''}>Načíst portfolio</button> <button class="button secondary" data-action="cloudLogout">Odhlásit</button>`:`<form id="cloud-login" class="login-form"><label for="cloud-email">E-mail</label><input id="cloud-email" type="email" autocomplete="username" required><label for="cloud-password">Heslo</label><input id="cloud-password" type="password" autocomplete="current-password" required><button type="submit" class="button" ${cloud.busy?'disabled':''}>Přihlásit se</button></form><p class="note" role="status">${esc(cloud.message||'Použij svůj účet pro aplikaci, nikoli administraci Supabase. Přihlášení se na tomto zařízení zapamatuje na 24 hodin.')}</p>${authRead()?'<button class="button secondary" data-action="authRetry">Obnovit uložené přihlášení</button>':''}${authStorageNote?'<p class="note">'+esc(authStorageNote)+'</p>':''}`}${dirty?'<p class="note">Neuložené změny jsou stále v paměti této karty. Přihlas se znovu pod stejným účtem, než ji zavřeš.</p>':''}<p class="note">v0.17m test · ceny, kurzy a orientační výsledek · bez osobních dat ve veřejných souborech</p></section></main>`;return;}const pages={overview:renderOverview,portfolio:renderPortfolio,dividends:renderDividends,orders:renderOrders,assets:renderAssets,bench:renderBench,future:renderFuture,settings:renderSettings};const name={overview:'Přehled',portfolio:'Portfolio',dividends:'Dividendy',orders:'Limitní pokyny',assets:'Další majetek',bench:'Výkonnost',future:'Budoucnost portfolia',settings:'Data a nastavení'}[ui.view];$('#app').innerHTML=`<div class="app-shell"><aside class="sidebar"><div class="brand"><div class="mark"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19 13 11 18 16 28 5"/><path d="M7 25v3m5-9v9m6-7v7m5-10v10m5-15v15"/></svg></div><div><b>Moje investice</b><small>Osobní dashboard</small></div></div><div class="nav-section">PORTFOLIO</div>${navHTML()}<div class="nav-bottom"><div class="connection"><strong><i class="online-dot"></i> ${cloud.session?'Cloud · přihlášeno':'Offline prototyp'}</strong>${esc(authStatus())}<br>${cloud.viewer?'Sdílené portfolio · pouze čtení.':'Cíle ukládáme přímo do cloudu; ostatní úpravy na výslovný pokyn.'}</div></div></aside><main class="main"><div class="topbar"><div class="breadcrumb"><span>Moje investice <span class="muted">/ ${name}</span></span><span class="test-build-label">TEST 0.17m</span></div><div class="header-actions">${cloud.viewer?'<span class="reader-label">Pouze čtení</span><button class="button secondary tiny" data-action="readerReload">Obnovit portfolio</button>':''}<span class="status-pill">${dirty?'Neuložené změny':esc(getPeriodText())}</span><button class="button secondary tiny" data-action="cloudPush" ${cloud.busy||!cloud.checked||baseRevision!==(cloud.remote?.revision||0)?'disabled':''}>Uložit do cloudu</button><button class="button secondary tiny" data-action="cloudLogout" ${cloud.busy?'disabled':''}>Odhlásit</button><button class="icon-button" data-action="theme" aria-label="Přepnout světlý a tmavý režim" title="Změnit vzhled">${ico(ui.theme==='light'?'moon':'sun')}</button><button class="icon-button" data-action="export" aria-label="Exportovat JSON" title="Exportovat JSON">${ico('download')}</button><span class="avatar">MI</span></div></div>${pages[ui.view]()}<div class="footer">Moje investice · webová verze 0.17m test · oddělený od JKL Elektro · údaje nejsou investičním doporučením</div></main></div>`}
function inputValue(id){return document.getElementById(id)?.value??''}
function modal(markup){const div=document.createElement('div');div.className='modal-backdrop';div.id='modal-overlay';div.innerHTML=`<div class="modal" role="dialog" aria-modal="true">${markup}</div>`;document.body.appendChild(div);div.addEventListener('click',e=>{if(e.target===div&&!(goalSaveBusy&&div.querySelector('#goal-form')))div.remove()})}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()})
function closeModal(){if(goalSaveBusy&&$('#goal-form'))return;document.getElementById('modal-overlay')?.remove()}
function modalHeading(title){return `<div class="modal-head"><h2>${title}</h2><button class="icon-button" data-action="closeModal" aria-label="Zavřít">×</button></div>`}
function selectAccounts(selected){return `<select id="f-account" required>${data.accounts.map(a=>`<option value="${esc(a.id)}" ${a.id===selected?'selected':''}>${esc(accLabel(a))}</option>`).join('')}</select>`}
function stockModal(id){const s=data.stocks.find(x=>x.id===id),r=s?dividendProjection(s):null;if(cloud.viewer){if(!s)return;const c=cur(s.accountId),q=quoteFor(s);modal(modalHeading(esc(s.name||s.ticker))+'<p class="note">'+esc(s.ticker)+' · '+esc(c)+' · pouze čtení</p>'+[['Počet kusů',fmt(s.qty,8)],['Nákup / kus',money(s.purchasePrice,c,2)],['Nákup celkem',money(investment(s),c,2)],['Tržní cena',q?money(q.price,q.currency,4):'Nedoloženo'],['Hrubé dividendy / rok',annualGross(s)===null?'Nezadáno':money(annualGross(s),c,2)]].map(([a,b])=>'<div class="rowline"><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>').join('')+'<div class="modal-footer"><button class="button secondary" data-action="closeModal">Zavřít</button></div>');return;}modal(`${modalHeading(s?'Upravit pozici':'Nová akciová / ETF pozice')}<form id="stock-form" data-id="${esc(id||'')}"><div class="form-grid"><div class="span2"><label>Investiční účet</label>${selectAccounts(s?.accountId||'xtb-usd')}</div><div><label>Ticker</label><input id="f-ticker" value="${esc(s?.ticker||'')}" required maxlength="30" placeholder="Např. MSFT"></div><div><label>Název společnosti / ETF</label><input id="f-name" value="${esc(s?.name||'')}" required maxlength="120" placeholder="Např. Microsoft"></div><div><label>Počet kusů</label><input id="f-qty" type="number" min="0" step="any" value="${s?.qty??''}" required></div><div><label>Průměrná nákupní cena / kus</label><input id="f-price" type="number" min="0" step="any" value="${s?.purchasePrice??''}" required></div><div><label>Dividenda na 1 kus a jednu výplatu</label><input id="f-div" type="number" min="0" step="any" value="${s?.dividend??''}" placeholder="Ponech prázdné, pokud nevíme"></div><div><label>Měsíce výplaty (např. 3, 6, 9, 12)</label><input id="f-months" type="text" value="${(s?.months||[]).join(', ')}" placeholder="Neznámé = prázdné"></div><div><label>Srážková daň (%)</label><input id="f-tax" type="number" min="0" max="100" step="any" value="${s?.tax??15}"></div></div>${r?.divRef?`<p class="note">${esc(r.divRef)}${r.divRefUSD!==undefined?' · '+fmt(r.divRefUSD,4)+' USD / výplata · měsíce '+r.months.join(', '):''}. Vlastní sazbu zadávej v měně účtu; prázdné pole ponechá referenční hodnotu.</p>`:''}<p class="note">Nový údaj zapíšeme pouze do lokálního prototypu. Skutečné transakce a poplatky budou mít později vlastní evidenci.</p><div class="modal-footer"><div>${s?`<button class="button secondary tiny" type="button" data-goal-stock="${esc(s.id)}">Cíl pozice</button> <button class="button danger tiny" type="button" data-delete-stock="${esc(s.id)}">Odstranit</button>`:''}</div><div class="tagrow"><button class="button secondary" data-action="closeModal" type="button">Zrušit</button><button class="button" type="submit">Uložit pozici</button></div></div></form>`)}
function orderModal(id){const o=(data.extensions.orders||[]).find(x=>x.id===id);modal(`${modalHeading(o?'Upravit limitní pokyn':'Nový limitní pokyn')}<form id="order-form" data-id="${esc(id||'')}"><div class="form-grid"><div class="span2"><label>Investiční účet</label>${selectAccounts(o?.accountId||'fio-czk')}</div><div><label>Ticker</label><input id="f-ticker" value="${esc(o?.ticker||'')}" required maxlength="30"></div><div><label>Počet kusů</label><input id="f-qty" type="number" min="0.00000001" step="any" value="${o?.qty??''}" required></div><div><label>Limitní cena v měně účtu</label><input id="f-price" type="number" min="0.00000001" step="any" value="${o?.price??''}" required></div><div><label>Platnost příkazu</label><input id="f-expiry" type="date" value="${esc(o?.expiry||'')}"></div><div><label>Stav pokynu</label><select id="f-status">${['čeká','vyplněno','zrušeno','expirovalo'].map(st=>`<option value="${st}" ${o?.status===st?'selected':''}>${st}</option>`).join('')}</select></div></div><p class="note">Označení „vyplněno“ nezmění počet kusů v portfoliu. Pro připsání nákupu se musí ověřit skutečná transakce.</p><div class="modal-footer"><div>${o?`<button class="button danger tiny" type="button" data-delete-order="${esc(o.id)}">Smazat</button>`:''}</div><div class="tagrow"><button class="button secondary" data-action="closeModal" type="button">Zrušit</button><button class="button" type="submit">Uložit pokyn</button></div></div></form>`)}
function monthModal(month){const ss=stocks().filter(s=>s.months.includes(month)&&annualGross(s)!==null).sort((a,b)=>toCzk(b.qty*dividendForMonth(b,month),cur(b.accountId))-toCzk(a.qty*dividendForMonth(a,month),cur(a.accountId)));modal(`${modalHeading(MONTHS[month-1]+' – model dividend')}<p class="note">Odhad vyplácených částek podle zadaného měsíce. Skutečné ex-dividend a platební termíny v záloze nejsou ověřené.</p>${ss.length?ss.map(s=>`<div class="rowline"><span><b>${esc(s.ticker)}</b> · ${esc(s.name)}<br><span class="muted">${esc(broker(s.accountId))} · ${fmt(s.qty,4)} kusů</span></span><b>${money(s.qty*dividendForMonth(s,month),cur(s.accountId),2)}</b></div>`).join(''):'<div class="empty">Pro tento měsíc nejsou potvrzené dividendové sazby.</div>'}<div class="modal-footer"><span></span><button class="button secondary" data-action="closeModal">Zavřít</button></div>`)}
function receiptModal(){modal(`${modalHeading('Skutečná dividendová výplata')}<form id="receipt-form"><div class="form-grid"><div class="span2"><label>Investiční účet</label>${selectAccounts('fio-czk')}</div><div><label>Ticker</label><input id="f-ticker" required maxlength="30"></div><div><label>Datum připsání</label><input id="f-date" type="date" required value="${new Date().toISOString().slice(0,10)}"></div><div><label>Čistá částka v měně účtu</label><input id="f-amount" type="number" step="any" min="0.0000001" required></div><div><label>Typ příjmu</label><input value="Potvrzená výplata" disabled></div></div><p class="note">Výplatu zapíšeme samostatně. Na odhadované dividendy a množství držených akcií nemá vliv.</p><div class="modal-footer"><div></div><div class="tagrow"><button type="button" class="button secondary" data-action="closeModal">Zrušit</button><button class="button" type="submit">Zapsat výplatu</button></div></div></form>`)}
function uid(){return (typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function')?crypto.randomUUID():`local-${Date.now()}-${Math.random().toString(36).slice(2,10)}`}
function mustPos(v){return Number.isFinite(v)&&v>0}
function handleSubmit(e){if(cloud.viewer&&e.target.id!=='cloud-login'){e.preventDefault();return;}if(e.target.id==='goal-form'){void submitGoalCloud(e);return;}if(e.target.id==='cloud-login'){e.preventDefault();const email=inputValue('cloud-email').trim(),password=inputValue('cloud-password');e.target.reset();cloudRun(()=>cloudLogin(email,password));return;}if(e.target.id==='history-form'){saveHistory(e);return;}if(e.target.id==='investment-history-form'){saveInvestmentHistory(e);return;}if(e.target.id==='stock-form'){e.preventDefault();const f=e.target,id=f.dataset.id,qty=Number(inputValue('f-qty')),price=Number(inputValue('f-price')),tax=Number(inputValue('f-tax')),d=inputValue('f-div');if(!mustPos(qty)||!Number.isFinite(price)||price<0||tax<0||tax>100)return alert('Zkontroluj množství, cenu a daň.');let months=(inputValue('f-months')||'').split(/[;,\s]+/).filter(Boolean).map(Number);if(months.some(n=>!Number.isInteger(n)||n<1||n>12))return alert('Měsíce výplaty zadávej číslem 1–12.');months=[...new Set(months)].sort((a,b)=>a-b);let s=data.stocks.find(x=>x.id===id);if(!s){s={id:uid(),demo:false};data.stocks.push(s)}Object.assign(s,{accountId:inputValue('f-account'),ticker:inputValue('f-ticker').trim().toUpperCase(),name:inputValue('f-name').trim(),qty,purchasePrice:price,dividend:d===''?null:Number(d),months,tax});save();closeModal();render();}
else if(e.target.id==='order-form'){e.preventDefault();const f=e.target,id=f.dataset.id,qty=Number(inputValue('f-qty')),price=Number(inputValue('f-price'));if(!mustPos(qty)||!mustPos(price))return alert('Množství i cena musí být větší než nula.');let o=data.extensions.orders.find(x=>x.id===id);if(!o){o={id:uid()};data.extensions.orders.push(o)}Object.assign(o,{accountId:inputValue('f-account'),ticker:inputValue('f-ticker').trim().toUpperCase(),qty,price,expiry:inputValue('f-expiry'),status:inputValue('f-status')});save();closeModal();render();}
else if(e.target.id==='receipt-form'){e.preventDefault();const a=inputValue('f-account'),amount=Number(inputValue('f-amount'));if(!mustPos(amount))return alert('Částka musí být větší než nula.');data.extensions.receipts.push({id:uid(),accountId:a,currency:cur(a),ticker:inputValue('f-ticker').trim().toUpperCase(),amount,date:inputValue('f-date'),status:'confirmed'});save();closeModal();render()}}
function download(name,contents,type){const blob=new Blob([contents],{type:type||'application/json;charset=utf-8'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),3000)}
function doAction(a){if(cloud.viewer&&!readerActions.has(a))return;switch(a){case'readerReload':cloudRun(hostedLoad);break;case'pickGoal':goalModal();break;case'authRetry':void startAuthRestore();break;case'refreshAutoFx':void refreshAutoFx(true);break;case'refreshAutoMarket':refreshAutoMarket(true);break;case'hostedRetry':cloudRun(hostedLoad);break;case'cloudCheck':cloudRun(cloudCheck);break;case'cloudPush':cloudRun(cloudPush);break;case'cloudPull':cloudRun(cloudPull);break;case'cloudLogout':cloudRun(cloudLogout);break;case'cloudBackup':{const b=priorCopy;if(b)download('pred-cloud-sync-zaloha.json',b);break;}case'watchRefresh':refreshNativeWatch(true);void refreshSectorDaily(true);break;case'historyInvestments':ui.historyMode='investments';ui.historyScope='all';render();break;case'historyXtb':ui.historyMode='investments';ui.historyScope='xtb';ui.historyRange='6M';render();break;case'historyAccounts':ui.historyMode='accounts';ui.historyScope='all';render();break;case'historyCapture':captureInvestmentHistory();break;case'investmentHistoryAdd':investmentHistoryModal();break;case'historyManage':closeModal();historyManage();break;case'historyAdd':closeModal();historyModal();break;case'theme':ui.theme=ui.theme==='light'?'dark':'light';writeLocal(THEME_KEY,ui.theme);render();break;case'addStock':stockModal();break;case'addOrder':orderModal();break;case'addReceipt':receiptModal();break;case'closeModal':closeModal();break;case'export':download('moje-investice-zaloha-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(data,null,2));break;case'import':$('#file-input')?.click();break;case'reset':break;case'legacyResetDisabled':if(confirm('Opravdu obnovit starou zálohu ze 7. 12. 2026? Lokální úpravy po jejím načtení budou ztraceny.')){data=clone(seed);data.extensions={orders:[],receipts:[],snapshotDate:'2026-12-07'};save();ui.account='all';ui.page=0;render()}break;case'quoteTemplate':quoteTemplate();break;case'quoteImport':$('#quote-file')?.click();break;case'fetchEcbRates':fetchEcbRates();break;case'saveRates':{const usd=Number(inputValue('rate-usd')),eur=Number(inputValue('rate-eur'));if(!mustPos(usd)||!mustPos(eur))return alert('Zadej kladné směnné kurzy.');data.settings.usdCzk=usd;data.settings.eurCzk=eur;delete data.extensions.fxReference;save();render();break}}}
const readerActions=new Set(['readerReload','cloudLogout','theme','closeModal','historyAccounts','historyInvestments','historyXtb','watchRefresh','refreshAutoFx','historyManage']);
function readerBlocked(t){
 if(t.dataset.action!==undefined)return !readerActions.has(t.dataset.action);
 if(t.dataset.nav==='settings'||t.dataset.futureAction==='save')return true;
 return ['historyEdit','historyDelete','goalStock','editOrder','deleteStock','deleteOrder','futureDelete'].some(k=>t.dataset[k]!==undefined);
}
document.addEventListener('click',e=>{
 if(!cloud.viewer)return;
 const t=e.target.closest?.('[data-action],[data-nav],[data-history-edit],[data-history-delete],[data-goal-stock],[data-edit-order],[data-delete-stock],[data-delete-order],[data-future-action],[data-future-delete]');
 if(t&&readerBlocked(t)){e.preventDefault();e.stopImmediatePropagation();}
},true);
document.addEventListener('change',e=>{if(cloud.viewer&&['file-input','quote-file'].includes(e.target.id)){e.preventDefault();e.stopImmediatePropagation();}},true);
document.addEventListener('click',e=>{const btn=e.target.closest('button');if(!btn)return;if(btn.dataset.nav){ui.view=btn.dataset.nav;ui.page=0;ui.search='';render();window.scrollTo(0,0)}else if(btn.dataset.account){ui.account=btn.dataset.account;ui.page=0;render()}else if(btn.dataset.historyRange){ui.historyRange=btn.dataset.historyRange;render()}else if(btn.dataset.historyEdit){closeModal();historyModal(btn.dataset.historyEdit)}else if(btn.dataset.historyDelete){if(confirm('Smazat tento záznam historie?')){data.extensions.portfolioHistory=historyRows().filter(r=>r.at!==btn.dataset.historyDelete);save();closeModal();render();historyManage()}}else if(btn.dataset.action){doAction(btn.dataset.action)}else if(btn.dataset.month)monthModal(Number(btn.dataset.month));else if(btn.dataset.goalStock){closeModal();goalModal(btn.dataset.goalStock);}else if(btn.dataset.editStock)stockModal(btn.dataset.editStock);else if(btn.dataset.editOrder)orderModal(btn.dataset.editOrder);else if(btn.dataset.page!==undefined){ui.page=Math.max(0,Number(btn.dataset.page));render()}else if(btn.dataset.deleteStock){if(confirm('Odstranit tuto pozici z pracovní kopie?')){data.stocks=data.stocks.filter(s=>s.id!==btn.dataset.deleteStock);save();closeModal();render()}}else if(btn.dataset.deleteOrder){if(confirm('Smazat tento pokyn?')){data.extensions.orders=data.extensions.orders.filter(o=>o.id!==btn.dataset.deleteOrder);save();closeModal();render()}}});
document.addEventListener('submit',handleSubmit);
document.addEventListener('input',e=>{if(e.target.id==='search-stocks'){ui.search=e.target.value;ui.page=0;const start=e.target.selectionStart;render();const i=$('#search-stocks');if(i){i.focus();i.setSelectionRange(start,start)}}});
document.addEventListener('change',async e=>{if(e.target.id==='div-quality-sort'){ui.divQualitySort=e.target.value;const scroll=window.scrollY;render();window.scrollTo(0,scroll);return;}if(e.target.id==='goal-stock'){const s=data.stocks.find(x=>String(x.id)===e.target.value&&!x.demo),field=$('#goal-czk');if(field)field.value=Number.isFinite(s?.goalCzk)&&s.goalCzk>0?s.goalCzk:'';const bf=$('#goal-buy-price'),bc=$('#goal-buy-currency');if(bf)bf.value=Number.isFinite(s?.buyWatchPrice)&&s.buyWatchCurrency===cur(s.accountId)?s.buyWatchPrice:'';if(bc)bc.textContent=s?cur(s.accountId):'';return;}if(e.target.id==='quote-file'){const file=e.target.files?.[0];e.target.value='';await quoteImport(file);return;}if(e.target.id==='portfolio-layout'){ui.portfolioLayout=e.target.value==='cards'?'cards':'compact';writeLocal('mi-portfolio-layout',ui.portfolioLayout);ui.page=0;render();}if(e.target.id==='sort-stocks'){ui.sort=e.target.value;ui.page=0;render();}if(e.target.id==='file-input'){const file=e.target.files?.[0];if(!file)return;try{const obj=JSON.parse(await file.text());if(!obj||!Array.isArray(obj.accounts)||!Array.isArray(obj.stocks)||!obj.settings||obj.stocks.length>30000)throw new Error('Neplatná nebo nepodporovaná struktura.');if(!confirm(`Importovat ${obj.stocks.length} pozic a nahradit pracovní data? Předchozí pracovní změny exportuj zvlášť.`))return;data=obj;data.extensions=data.extensions&&typeof data.extensions==='object'?data.extensions:{};data.extensions.orders=Array.isArray(data.extensions.orders)?data.extensions.orders:[];data.extensions.receipts=Array.isArray(data.extensions.receipts)?data.extensions.receipts:[];if(!data.extensions.snapshotDate)data.extensions.snapshotDate='importováno';save();ui.view='overview';ui.account='all';ui.page=0;render();alert('Záloha načtena. Změny je třeba uložit do cloudu.')}catch(err){alert('Import se nezdařil: '+err.message)}}});
async function startAuthRestore(){
 if(cloud.busy)return;
 authRestoring=true;render();
 try{await cloudRun(authRestore);}finally{authRestoring=false;render();}
}
if(authRead())void startAuthRestore();else{authRemove();render();}
setInterval(async()=>{await authMaintain();if(!document.hidden){void refreshAutoMarket();void refreshAutoFx();}},5000);
// Prepare at most one valuation per account and day in memory, never push personal data automatically.
setInterval(()=>{if(loaded&&cloud.session&&!cloud.busy&&!document.hidden&&!$('#modal-overlay')&&!document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))captureInvestmentHistory(false);},60000);
document.addEventListener('visibilitychange',async()=>{if(!document.hidden){await authMaintain();void refreshAutoMarket();void refreshAutoFx();}});
window.addEventListener('storage',e=>{if(e.key===AUTH_KEY||e.key===null)void authMaintain();});

window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
if('serviceWorker' in navigator&&window.isSecureContext){navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('PWA',e));}

const portfolioMobileQuery=matchMedia('(max-width:600px), (hover:none) and (pointer:coarse) and (max-width:850px) and (orientation:portrait)');
portfolioMobileQuery.addEventListener?.('change',()=>{if(ui.view==='portfolio'){ui.page=0;render()}});

document.addEventListener('change',e=>{if(e.target.id==='perf-period'&&ui.view==='bench'&&['month','quarter','year'].includes(e.target.value)){ui.perfMode=e.target.value;const scroll=window.scrollY;render();window.scrollTo(0,scroll);}});
