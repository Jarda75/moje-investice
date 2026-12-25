// Staging only. User JWT is checked by Auth; cache RPCs use server-only credentials.
const ORIGIN="https://jarda75.github.io";
const headers={"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
function usSymbols(stocks){
 if(!Array.isArray(stocks))return [];
 return [...new Set(stocks.filter(s=>s&&!s.demo&&typeof s.ticker==="string"&&/^[A-Z][A-Z0-9-]{0,14}\.US$/i.test(s.ticker)).map(s=>s.ticker.toUpperCase().slice(0,-3)))].sort();
}
function parseQuote(body,symbol,now){
 const price=typeof body?.close==="string"&&body.close.trim()?Number(body.close):body?.close;
 const ts=typeof body?.timestamp==="number"?body.timestamp:NaN;
 const exchange=typeof body?.exchange==="string"?body.exchange.toUpperCase():"";
 if(body?.status==="error"||body?.symbol!==symbol||body?.currency!=="USD"||!["NASDAQ","NYSE","NYSE AMERICAN","NYSE ARCA"].includes(exchange)||!Number.isFinite(price)||price<=0||price>=1e9||!Number.isSafeInteger(ts)||ts<946684800||ts*1000>now+120000)throw Error("Invalid market quote");
 return {symbol,exchange,currency:"USD",price,quote_time:new Date(ts*1000).toISOString()};
}
async function requestJson(url,options){
 const r=await fetch(url,{...options,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("Upstream request failed");
 return await r.json();
}
Deno.serve(async req=>{
 const origin=req.headers.get("origin");
 if(origin&&origin!==ORIGIN)return reply(403,{error:"Origin not allowed"});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply(405,{error:"POST required"});
 const token=req.headers.get("authorization");
 if(!token||!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)||token.length>8192)return reply(401,{error:"User session required"});
 try{
 const base=Deno.env.get("SUPABASE_URL");
 const pub=JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}").default;
 const secret=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}").moje_investice_server;
 const provider=Deno.env.get("TWELVE_DATA_API_KEY");
 if(!base||!pub||!secret||!provider)return reply(503,{error:"Server configuration missing"});
 const userHeaders={apikey:pub,Authorization:token};
 let user;
 try{user=await requestJson(base+"/auth/v1/user",{headers:userHeaders})}catch{return reply(401,{error:"Invalid user session"})}
 if(!user?.id||user.is_anonymous||!user.email_confirmed_at||!/^[a-f0-9-]{36}$/i.test(user.id))return reply(403,{error:"Confirmed user required"});
 const portfolio=await requestJson(base+"/rest/v1/portfolio_state?user_id=eq."+encodeURIComponent(user.id)+"&select=payload",{headers:userHeaders});
 if(!Array.isArray(portfolio)||portfolio.length!==1)return reply(403,{error:"Portfolio not available"});
 const symbols=usSymbols(portfolio[0]?.payload?.stocks);
 if(symbols.length>500)return reply(400,{error:"Too many symbols"});
 if(!symbols.length)return reply(200,{eligible:0,reserved:0,quotes:[],failed:0});
 // Clients cannot supply arbitrary tickers or bypass quota. Do not send holdings to provider.
 const adminHeaders={apikey:secret,"Content-Type":"application/json"};
 const rpc=(name,body)=>requestJson(base+"/rest/v1/rpc/"+name,{method:"POST",headers:adminHeaders,body:JSON.stringify(body)});
 const claims=await rpc("market_quote_claim",{p_symbols:symbols});
 if(!Array.isArray(claims)||claims.length>6||claims.some(c=>!symbols.includes(c.symbol)||typeof c.claimed_at!=="string"))throw Error("Invalid reservation");
 const outcomes=await Promise.allSettled(claims.map(async c=>{
 const q=await requestJson("https://api.twelvedata.com/quote?symbol="+encodeURIComponent(c.symbol)+"&country=United%20States",{headers:{Authorization:"apikey "+provider}});
 const v=parseQuote(q,c.symbol,Date.now());
 const stored=await rpc("market_quote_store",{p_symbol:v.symbol,p_exchange:v.exchange,p_price:v.price,p_quote_time:v.quote_time,p_claimed_at:c.claimed_at});
 if(stored!==true)throw Error("Quote not stored");
 }));
 const filter=encodeURIComponent("("+symbols.join(",")+")");
 const rows=await requestJson(base+"/rest/v1/market_quote_cache?symbol=in."+filter+"&select=symbol,currency,exchange,price,quote_time,fetched_at",{headers:adminHeaders});
 if(!Array.isArray(rows))throw Error("Invalid cache response");
 return reply(200,{eligible:symbols.length,reserved:claims.length,failed:outcomes.filter(x=>x.status==="rejected").length,quotes:rows.filter(r=>symbols.includes(r.symbol)),source:"Twelve Data",scope:"explicit US ticker suffix only"});
 }catch{return reply(502,{error:"Market refresh unavailable; keep previous quotes"});}
});
