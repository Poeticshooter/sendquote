'use strict';
/** Owner/admin metrics. Gated by ADMIN_EMAILS env (comma-separated). If unset, only OWNER_EMAIL; if both unset, disabled (403) — never open by default. */
const store=require('../lib/store');
const {requireUser}=require('../lib/auth');
const D=require('../lib/domain');
function admins(){return String(process.env.ADMIN_EMAILS||process.env.OWNER_EMAIL||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);}
module.exports=async function handler(req,res){
  try{
    const user=await requireUser(req);
    if(!user)return res.status(401).json({error:'unauthorized'});
    const list=admins();
    if(!list.length)return res.status(403).json({error:'admin_not_configured',message:'Set ADMIN_EMAILS in Vercel env to your email to unlock the owner dashboard.'});
    if(!list.includes(String(user.email).toLowerCase()))return res.status(403).json({error:'forbidden'});
    const users=await store.allUsers();
    const now=Date.now(), day=86400000;
    const planMix={free:0,founding:0,pro:0,business:0};
    let quotes=0,sent=0,viewed=0,accepted=0,rejected=0,pipeline=0,acceptedValue=0,invoiced=0,paid=0,waitlist=0;
    const signupsByDay={},quotesByDay={},recent=[];
    for(const u of users){
      planMix[u.plan||'free']=(planMix[u.plan||'free']||0)+1;
      const s=u.state||{};
      if(s.waitlist)waitlist++;
      const d=String(u.created_at||'').slice(0,10); if(d)signupsByDay[d]=(signupsByDay[d]||0)+1;
      for(const q of s.quotes||[]){
        quotes++; const qd=String(q.createdAt||'').slice(0,10); if(qd)quotesByDay[qd]=(quotesByDay[qd]||0)+1;
        if(q.status!=='draft')sent++;
        if((q.views||[]).length)viewed++;
        if(q.status==='accepted'){accepted++;acceptedValue+=D.num(q.totals&&q.totals.total);}
        if(q.status==='rejected')rejected++;
        if(['sent','viewed','changes_requested'].includes(q.status))pipeline+=D.num(q.totals&&q.totals.total);
        recent.push({type:'quote',at:q.updatedAt||q.createdAt,text:`${q.number} · ${q.clientName} · ${q.status}`,business:(s.profile&&s.profile.businessName)||u.email});
      }
      for(const i of s.invoices||[]){invoiced+=D.num(i.totals&&i.totals.total);if(i.status==='paid')paid+=D.num(i.totals&&i.totals.total);}
      recent.push({type:'signup',at:u.created_at,text:`New signup · ${u.email} · ${u.plan||'free'}`,business:(s.profile&&s.profile.businessName)||''});
    }
    const price={founding:299,pro:499,business:999};
    const mrr=planMix.founding*price.founding+planMix.pro*price.pro+planMix.business*price.business;
    let founding=null; try{founding=await store.foundingStatus();}catch(e){}
    const series=(obj)=>{const out=[];for(let i=13;i>=0;i--){const d=new Date(now-i*day).toISOString().slice(0,10);out.push({date:d,value:obj[d]||0});}return out;};
    const active7=users.filter(u=>{const s=u.state||{};return (s.quotes||[]).some(q=>now-new Date(q.updatedAt||q.createdAt)<7*day);}).length;
    return res.status(200).json({ok:true,metrics:{
      users:users.length,active7,planMix,mrr,arr:mrr*12,waitlist,founding,
      quotes,sent,viewed,accepted,rejected,
      viewRate:sent?Math.round(viewed/sent*100):0,acceptRate:sent?Math.round(accepted/sent*100):0,
      pipelineValue:Math.round(pipeline),acceptedValue:Math.round(acceptedValue),invoicedValue:Math.round(invoiced),paidValue:Math.round(paid),
      signupsSeries:series(signupsByDay),quotesSeries:series(quotesByDay),
      funnel:[{label:'Quotes created',value:quotes},{label:'Sent',value:sent},{label:'Opened by client',value:viewed},{label:'Accepted',value:accepted}],
      recent:recent.sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,20),
      userList:users.map(u=>({email:u.email,name:u.name,plan:u.plan||'free',business:(u.state&&u.state.profile&&u.state.profile.businessName)||'',quotes:((u.state&&u.state.quotes)||[]).length,joined:u.created_at})).sort((a,b)=>String(b.joined).localeCompare(String(a.joined))).slice(0,50),
    }});
  }catch(err){console.error('[sendquote] admin',err);return res.status(500).json({error:'server_error'});}
};
