'use strict';
/** POST /api/app {action,...} authenticated workspace actions. GET returns state+dashboard. */
const store=require('../lib/store');
const {requireUser,parseBody,publicUser,defaultState}=require('../lib/auth');
const D=require('../lib/domain');
const config=require('../lib/config');
const events=require('../lib/events');

function ensureState(user){
  if(!user.state||typeof user.state!=='object')user.state=defaultState();
  const d=defaultState();
  for(const k of Object.keys(d)) if(user.state[k]==null)user.state[k]=d[k];
  return user.state;
}
async function save(user){await store.updateUser(user.id,{state:user.state});}
function notify(state,type,title,body,quoteId){
  state.notifications.unshift({id:D.id('ntf'),type,title,body,quoteId:quoteId||null,read:false,at:D.now()});
  state.notifications=state.notifications.slice(0,100);
}
module.exports=async function handler(req,res){
  try{
    const user=await requireUser(req);
    if(!user)return res.status(401).json({error:'unauthorized'});
    const state=ensureState(user);
    if(req.method==='GET'){
      const changed=await events.mergeIntoState(state);
      if(changed)await save(user);
      return res.status(200).json({user:publicUser(user),state,dashboard:D.dashboard(state),plan:D.planOf(user),plans:config.plans,templates:Object.fromEntries(Object.entries(D.TEMPLATES).map(([k,v])=>[k,v.label]))});
    }
    if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
    const body=parseBody(req), a=body.action, plan=D.planOf(user);
    const done=async(extra={})=>{await save(user);return res.status(200).json({ok:true,state,dashboard:D.dashboard(state),...extra});};

    if(a==='save-profile'){
      const p=body.profile||{};
      state.profile={...state.profile,
        businessName:D.str(p.businessName,120),ownerName:D.str(p.ownerName,80),phone:D.str(p.phone,20),
        email:D.str(p.email,160),gstin:D.str(p.gstin,20).toUpperCase(),address:D.str(p.address,240),
        city:D.str(p.city,80),trade:D.TEMPLATES[p.trade]?p.trade:'services',
        upiId:D.str(p.upiId,80),bankDetails:D.str(p.bankDetails,400),terms:D.str(p.terms,1000),
        logo:typeof p.logo==='string'&&p.logo.length<300000?p.logo:state.profile.logo};
      return done();
    }
    if(a==='save-client'){
      const c=D.sanitizeClient(body.client||{});
      if(!c.name)return res.status(400).json({error:'client_name_required'});
      const i=state.clients.findIndex(x=>x.id===c.id);
      if(i>=0)state.clients[i]={...state.clients[i],...c};
      else{if(state.clients.length>=plan.clients)return res.status(403).json({error:'plan_limit',message:`${plan.name} plan allows ${plan.clients} clients. Upgrade to add more.`});state.clients.unshift(c);}
      return done({client:c});
    }
    if(a==='delete-client'){state.clients=state.clients.filter(c=>c.id!==body.id);return done();}
    if(a==='import-clients'){
      const rows=Array.isArray(body.clients)?body.clients.slice(0,500):[];
      let added=0;
      for(const r of rows){const c=D.sanitizeClient(r);if(c.name&&state.clients.length<plan.clients){state.clients.unshift(c);added++;}}
      return done({added});
    }
    if(a==='save-catalogue'){
      const c=D.sanitizeCatalogueItem(body.item||{});
      if(!c.name)return res.status(400).json({error:'item_name_required'});
      const i=state.catalogue.findIndex(x=>x.id===c.id);
      if(i>=0)state.catalogue[i]={...state.catalogue[i],...c};
      else{if(state.catalogue.length>=plan.catalogue)return res.status(403).json({error:'plan_limit',message:`${plan.name} plan allows ${plan.catalogue} catalogue items.`});state.catalogue.unshift(c);}
      return done({item:c});
    }
    if(a==='delete-catalogue'){state.catalogue=state.catalogue.filter(c=>c.id!==body.id);return done();}
    if(a==='seed-template'){
      const trade=D.TEMPLATES[body.trade]?body.trade:state.profile.trade;
      const items=D.templateItems(trade).map(it=>D.sanitizeCatalogueItem(it));
      let added=0;
      for(const it of items){if(state.catalogue.length<plan.catalogue&&!state.catalogue.some(c=>c.name===it.name)){state.catalogue.push(it);added++;}}
      return done({added});
    }
    if(a==='create-quote'||a==='update-quote'){
      const q=body.quote||{};
      const items=D.sanitizeItems(q.items);
      if(!items.length)return res.status(400).json({error:'items_required',message:'Add at least one item.'});
      const client=state.clients.find(c=>c.id===q.clientId);
      const clientName=D.str(q.clientName,120)||(client&&client.name)||'';
      if(!clientName)return res.status(400).json({error:'client_required',message:'Pick or type a client name.'});
      const totals=D.computeTotals(items,q.discountPct);
      if(a==='create-quote'){
        if(D.quotesThisMonth(state)>=plan.quotesPerMonth)
          return res.status(403).json({error:'plan_limit',message:`Free plan includes ${plan.quotesPerMonth} quotes/month. Upgrade to Pro for unlimited quotes.`});
        state.counters.quote=(state.counters.quote||0)+1;
        const quote={
          id:D.id('quote'),token:D.token(),number:'SQ-'+String(state.counters.quote).padStart(4,'0'),
          title:D.str(q.title,160)||'Quotation',clientId:client?client.id:null,clientName,
          clientPhone:D.str(q.clientPhone,20)||(client&&client.phone)||'',clientEmail:D.str(q.clientEmail,160)||(client&&client.email)||'',
          items,totals,discountPct:D.num(q.discountPct),advancePct:Math.min(100,Math.max(0,D.num(q.advancePct,50))),
          terms:D.str(q.terms,1000)||state.profile.terms,validTill:D.str(q.validTill,20),
          status:q.send?'sent':'draft',views:[],events:[{type:q.send?'sent':'created',at:D.now()}],
          followupsSent:[],createdAt:D.now(),updatedAt:D.now(),sentAt:q.send?D.now():null,paymentLink:null,
        };
        state.quotes.unshift(quote);
        if(q.send)notify(state,'sent',`Quote ${quote.number} sent`,`Sent to ${clientName} — you'll be alerted when they open it.`,quote.id);
        return done({quote});
      }
      const quote=state.quotes.find(x=>x.id===q.id);
      if(!quote)return res.status(404).json({error:'quote_not_found'});
      if(['accepted','rejected'].includes(quote.status))return res.status(409).json({error:'quote_locked',message:'Accepted/rejected quotes cannot be edited. Duplicate it instead.'});
      Object.assign(quote,{title:D.str(q.title,160)||quote.title,clientName,clientPhone:D.str(q.clientPhone,20),clientEmail:D.str(q.clientEmail,160),
        items,totals,discountPct:D.num(q.discountPct),advancePct:Math.min(100,Math.max(0,D.num(q.advancePct,50))),
        terms:D.str(q.terms,1000),validTill:D.str(q.validTill,20),updatedAt:D.now()});
      quote.events.push({type:'edited',at:D.now()});
      return done({quote});
    }
    if(a==='quote-status'){
      const quote=state.quotes.find(x=>x.id===body.id);
      if(!quote)return res.status(404).json({error:'quote_not_found'});
      const to=body.status;
      if(!['draft','sent','expired'].includes(to))return res.status(400).json({error:'invalid_status'});
      quote.status=to;quote.updatedAt=D.now();
      if(to==='sent'&&!quote.sentAt)quote.sentAt=D.now();
      quote.events.push({type:to,at:D.now()});
      return done({quote});
    }
    if(a==='duplicate-quote'){
      const src=state.quotes.find(x=>x.id===body.id);
      if(!src)return res.status(404).json({error:'quote_not_found'});
      if(D.quotesThisMonth(state)>=plan.quotesPerMonth)return res.status(403).json({error:'plan_limit',message:'Monthly quote limit reached. Upgrade to Pro.'});
      state.counters.quote=(state.counters.quote||0)+1;
      const quote={...JSON.parse(JSON.stringify(src)),id:D.id('quote'),token:D.token(),number:'SQ-'+String(state.counters.quote).padStart(4,'0'),
        status:'draft',views:[],events:[{type:'created',at:D.now()}],followupsSent:[],createdAt:D.now(),updatedAt:D.now(),sentAt:null,acceptedAt:null,paymentLink:null};
      state.quotes.unshift(quote);return done({quote});
    }
    if(a==='delete-quote'){state.quotes=state.quotes.filter(q=>q.id!==body.id);return done();}
    if(a==='mark-followup'){
      const quote=state.quotes.find(x=>x.id===body.id);
      if(!quote)return res.status(404).json({error:'quote_not_found'});
      const day=D.num(body.day);
      if([1,3,7].includes(day)&&!quote.followupsSent.includes(day))quote.followupsSent.push(day);
      quote.events.push({type:'followup_'+day,at:D.now()});quote.updatedAt=D.now();
      return done({quote});
    }
    if(a==='create-invoice'){
      const quote=state.quotes.find(x=>x.id===body.quoteId);
      if(!quote)return res.status(404).json({error:'quote_not_found'});
      if(quote.status!=='accepted')return res.status(409).json({error:'quote_not_accepted',message:'Only accepted quotes can become invoices.'});
      let inv=state.invoices.find(i=>i.quoteId===quote.id);
      if(inv)return done({invoice:inv});
      state.counters.invoice=(state.counters.invoice||0)+1;
      inv={id:D.id('inv'),number:'INV-'+String(state.counters.invoice).padStart(4,'0'),quoteId:quote.id,quoteNumber:quote.number,
        clientName:quote.clientName,clientPhone:quote.clientPhone,items:quote.totals.lines,totals:quote.totals,
        status:'unpaid',createdAt:D.now(),dueDate:D.str(body.dueDate,20),paidAt:null};
      state.invoices.unshift(inv);
      notify(state,'invoice',`Invoice ${inv.number} created`,`${inv.clientName} · ₹${inv.totals.total.toLocaleString('en-IN')}`,quote.id);
      return done({invoice:inv});
    }
    if(a==='invoice-status'){
      const inv=state.invoices.find(i=>i.id===body.id);
      if(!inv)return res.status(404).json({error:'invoice_not_found'});
      if(!['unpaid','paid','overdue'].includes(body.status))return res.status(400).json({error:'invalid_status'});
      inv.status=body.status;inv.paidAt=body.status==='paid'?D.now():null;
      return done({invoice:inv});
    }
    if(a==='mark-notifications-read'){state.notifications.forEach(n=>n.read=true);return done();}
    if(a==='save-settings'){state.settings={...state.settings,theme:body.settings&&body.settings.theme==='light'?'light':'dark',followups:!(body.settings&&body.settings.followups===false)};return done();}
    if(a==='join-waitlist'){state.waitlist={plan:D.str(body.plan,20),at:D.now()};return done();}
    return res.status(400).json({error:'invalid_action'});
  }catch(err){console.error('[sendquote] /api/app',err);return res.status(500).json({error:'server_error'});}
};
module.exports.ensureState=ensureState;module.exports.notify=notify;
