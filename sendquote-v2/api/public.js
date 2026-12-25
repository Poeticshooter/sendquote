'use strict';
/** Public quote page API. GET /api/public?token=...  POST {token,action:'view'|'accept'|'changes'|'reject',device,message,name} */
const store=require('../lib/store');
const {parseBody,defaultState}=require('../lib/auth');
const D=require('../lib/domain');
const {sendPush}=require('../lib/push');
const events=require('../lib/events');

async function findQuote(token){
  if(!token||typeof token!=='string'||token.length>80)return null;
  const users=await store.allUsers();
  for(const user of users){
    const state=user.state||{};
    const quote=(state.quotes||[]).find(q=>q.token===token);
    if(quote)return {user,state,quote};
  }
  return null;
}
function notify(state,type,title,body,quoteId){
  state.notifications=state.notifications||[];
  state.notifications.unshift({id:D.id('ntf'),type,title,body,quoteId,read:false,at:D.now()});
  state.notifications=state.notifications.slice(0,100);
}
module.exports=async function handler(req,res){
  try{
    const token=req.method==='GET'?(req.query&&req.query.token):parseBody(req).token;
    const found=await findQuote(token);
    if(!found)return res.status(404).json({error:'quote_not_found'});
    const {user,state,quote}=found;
    if(req.method==='GET')return res.status(200).json({quote:D.publicQuote(user,quote)});
    if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
    const body=parseBody(req);
    if(body.action==='view'){
      if(quote.status==='draft')return res.status(200).json({ok:true,ignored:'draft'});
      const device=D.str(body.device,120)||'unknown';
      const last=(quote.views||[])[quote.views.length-1];
      const recent=last&&last.device===device&&(Date.now()-new Date(last.at))<30*60*1000;
      if(!recent){
        await events.putEvent(token,{type:'view',at:D.now(),device});
        quote.views=quote.views||[];
        quote.views.push({at:D.now(),device,ua:D.str(req.headers&&req.headers['user-agent'],160)});
        quote.lastViewedAt=D.now();
        if(quote.status==='sent')quote.status='viewed';
        quote.events.push({type:'viewed',at:D.now(),device});
        quote.updatedAt=D.now();
        const hot=quote.views.length>=2;
        notify(state,hot?'hot':'viewed',hot?`🔥 Hot lead: ${quote.clientName} opened ${quote.number} again`:`👀 ${quote.clientName} opened ${quote.number}`,
          `View #${quote.views.length} · ₹${quote.totals.total.toLocaleString('en-IN')} · ${device}. Call while it's fresh.`,quote.id);
        await store.updateUser(user.id,{state});
        await sendPush(user,hot?'🔥 Hot lead alert':'👀 Quote opened',`${quote.clientName} opened ${quote.number} (view #${quote.views.length})`,'/app');
      }
      const evs=await events.listEvents(token);const vc=Math.max((quote.views||[]).length,evs.filter(e=>e.type==='view').length);return res.status(200).json({ok:true,views:vc});
    }
    if(['accept','changes','reject'].includes(body.action)){
      if(quote.status==='accepted')return res.status(200).json({ok:true,quote:D.publicQuote(user,quote)});
      if(quote.status==='draft')return res.status(409).json({error:'not_sent'});
      const map={accept:'accepted',changes:'changes_requested',reject:'rejected'};
      quote.status=map[body.action];quote.updatedAt=D.now();
      await events.putEvent(token,{type:quote.status,at:D.now(),message:D.str(body.message,600)});
      if(body.action==='accept')quote.acceptedAt=D.now();
      quote.events.push({type:quote.status,at:D.now(),message:D.str(body.message,600),name:D.str(body.name,80)});
      const titles={accept:`✅ ${quote.clientName} accepted ${quote.number}`,changes:`✏️ ${quote.clientName} requested changes on ${quote.number}`,reject:`❌ ${quote.clientName} declined ${quote.number}`};
      notify(state,quote.status,titles[body.action],D.str(body.message,200)||`₹${quote.totals.total.toLocaleString('en-IN')}`,quote.id);
      await store.updateUser(user.id,{state});
      await sendPush(user,titles[body.action],`₹${quote.totals.total.toLocaleString('en-IN')}`,'/app');
      return res.status(200).json({ok:true,quote:D.publicQuote(user,quote)});
    }
    return res.status(400).json({error:'invalid_action'});
  }catch(err){console.error('[sendquote] /api/public',err);return res.status(500).json({error:'server_error'});}
};
module.exports.findQuote=findQuote;
