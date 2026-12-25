'use strict';
/** Append-only quote events as individual private blobs.
 * Blob whole-document reads can be briefly stale across regions; an event
 * per view/accept can never be overwritten, so tracking is never lost.
 * No-op when Blob is not configured (local file store is consistent). */
const crypto=require('crypto');
const config=require('./config');
function supaOn(){return Boolean(config.supabaseUrl&&config.supabaseServiceKey);}
function enabled(){return supaOn()||Boolean(process.env.BLOB_READ_WRITE_TOKEN);}
async function supaEvents(method,path,body){
  const r=await fetch(`${config.supabaseUrl}/rest/v1/${path}`,{method,headers:{apikey:config.supabaseServiceKey,Authorization:`Bearer ${config.supabaseServiceKey}`,'Content-Type':'application/json',Prefer:'return=representation'},body:body?JSON.stringify(body):undefined});
  const t=await r.text();let d=null;try{d=t?JSON.parse(t):null;}catch{}
  if(!r.ok)throw new Error('supabase_events_'+r.status);
  return d;
}
async function putEvent(token,event){
  if(supaOn()){
    try{await supaEvents('POST','sendquote_v2_events',{token,quote_id:event.quoteId||null,type:event.type,device:event.device||null,message:event.message||null,at:event.at||new Date().toISOString()});return true;}
    catch(err){console.error('[sendquote] putEvent supabase',err.message);return false;}
  }
  if(!enabled())return false;
  try{
    const {put}=require('@vercel/blob');
    const name=`sq-events/${token}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.json`;
    await put(name,JSON.stringify(event),{access:'private',addRandomSuffix:false,contentType:'application/json',cacheControlMaxAge:0});
    return true;
  }catch(e){console.error('[sendquote] putEvent',e.message);return false;}
}
async function listEvents(token){
  if(supaOn()){
    try{const rows=await supaEvents('GET',`sendquote_v2_events?token=eq.${encodeURIComponent(token)}&select=*&order=at.asc&limit=500`);
      return (rows||[]).map(r=>({type:r.type,at:r.at,device:r.device,message:r.message}));}
    catch(err){console.error('[sendquote] listEvents supabase',err.message);return [];}
  }
  if(!enabled())return [];
  try{
    const {list,get}=require('@vercel/blob');
    const {blobs}=await list({prefix:`sq-events/${token}/`,limit:200});
    const out=await Promise.all(blobs.map(async b=>{
      try{const r=await get(b.pathname,{access:'private',useCache:false});if(!r||!r.stream)return null;
        return JSON.parse(await new Response(r.stream).text());}catch{return null;}
    }));
    return out.filter(Boolean).sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  }catch(e){console.error('[sendquote] listEvents',e.message);return [];}
}
/** Merge event blobs into a user's state (views, status, notifications). Returns true if changed. */
async function mergeIntoState(state){
  if(!enabled()||!state||!(state.quotes||[]).length)return false;
  let changed=false;
  state.seenEvents=state.seenEvents||[];
  for(const quote of state.quotes){
    const events=await listEvents(quote.token);
    for(const ev of events){
      const key=ev.at+'|'+ev.type+'|'+(ev.device||'');
      if(ev.type==='view'){
        quote.views=quote.views||[];
        if(!quote.views.some(v=>v.device===ev.device&&Math.abs(new Date(v.at)-new Date(ev.at))<10000)){
          quote.views.push({at:ev.at,device:ev.device});changed=true;
        }
        if(!quote.lastViewedAt||ev.at>quote.lastViewedAt)quote.lastViewedAt=ev.at;
        if(quote.status==='sent'){quote.status='viewed';changed=true;}
      }
      if(['accepted','changes_requested','rejected'].includes(ev.type)){
        if(quote.status!==ev.type){quote.status=ev.type;changed=true;}
        if(ev.type==='accepted'&&!quote.acceptedAt)quote.acceptedAt=ev.at;
      }
      if(!state.seenEvents.includes(key)){
        state.seenEvents.push(key);changed=true;
        const titles={view:`👀 ${quote.clientName} opened ${quote.number}`,
          accepted:`✅ ${quote.clientName} accepted ${quote.number}`,
          changes_requested:`✏️ ${quote.clientName} requested changes on ${quote.number}`,
          rejected:`❌ ${quote.clientName} declined ${quote.number}`};
        if(titles[ev.type]){
          state.notifications=state.notifications||[];
          state.notifications.unshift({id:'ntf_'+key.replace(/[^a-z0-9]/gi,''),type:ev.type,title:titles[ev.type],
            body:ev.message||`₹${Number(quote.totals.total).toLocaleString('en-IN')}`,quoteId:quote.id,read:false,at:ev.at});
        }
      }
    }
    if(quote.views)quote.views.sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  }
  state.seenEvents=state.seenEvents.slice(-500);
  if(state.notifications)state.notifications=state.notifications.slice(0,100);
  return changed;
}
module.exports={enabled,putEvent,listEvents,mergeIntoState};
