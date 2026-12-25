'use strict';
const crypto=require('crypto');
const config=require('./config');
const id=(p)=>p+'_'+crypto.randomBytes(9).toString('base64url');
const token=()=>crypto.randomBytes(18).toString('base64url');
const now=()=>new Date().toISOString();
const num=(v,d=0)=>{const n=Number(v);return Number.isFinite(n)?n:d;};
const round2=(n)=>Math.round((n+Number.EPSILON)*100)/100;
const str=(v,max=500)=>String(v==null?'':v).slice(0,max).trim();

function computeTotals(items,discountPct=0){
  const lines=(items||[]).map(it=>{
    const qty=Math.max(0,num(it.qty,1)), rate=Math.max(0,num(it.rate)), gst=Math.min(28,Math.max(0,num(it.gst,18)));
    const base=round2(qty*rate), tax=round2(base*gst/100);
    return {...it,qty,rate,gst,base,tax,total:round2(base+tax)};
  });
  const subtotal=round2(lines.reduce((s,l)=>s+l.base,0));
  const gstTotal=round2(lines.reduce((s,l)=>s+l.tax,0));
  const discount=round2((subtotal+gstTotal)*Math.min(100,Math.max(0,num(discountPct)))/100);
  const total=round2(subtotal+gstTotal-discount);
  return {lines,subtotal,gstTotal,discount,total};
}
function sanitizeItems(items){
  if(!Array.isArray(items))return[];
  return items.slice(0,100).map(it=>({
    id:str(it.id,60)||id('item'), name:str(it.name,160), desc:str(it.desc,400),
    qty:Math.max(0,num(it.qty,1)), unit:str(it.unit,24)||'nos',
    rate:Math.max(0,num(it.rate)), gst:Math.min(28,Math.max(0,num(it.gst,18)))
  })).filter(it=>it.name);
}
function sanitizeClient(c){
  return {id:str(c.id,60)||id('client'),name:str(c.name,120),phone:str(c.phone,20).replace(/[^\d+]/g,''),email:str(c.email,160),city:str(c.city,80),notes:str(c.notes,400),createdAt:c.createdAt||now()};
}
function sanitizeCatalogueItem(c){
  return {id:str(c.id,60)||id('cat'),name:str(c.name,160),desc:str(c.desc,400),unit:str(c.unit,24)||'nos',rate:Math.max(0,num(c.rate)),gst:Math.min(28,Math.max(0,num(c.gst,18))),createdAt:c.createdAt||now()};
}
const TEMPLATES={
  interior:{label:'Interior / Furniture',items:[
    ['Modular kitchen (laminate finish)','Base + wall units, soft-close hardware','sqft',1850,18],
    ['Wardrobe with loft','Sliding shutters, internal drawers','sqft',1450,18],
    ['TV unit with paneling','Laminate + profile lighting','sqft',1200,18],
    ['False ceiling (POP/gypsum)','With cove provision','sqft',95,18],
    ['Painting (premium emulsion)','Putty + primer + 2 coats','sqft',42,18]]},
  modular:{label:'Modular Kitchen',items:[
    ['Kitchen base units','BWP ply, laminate finish','rft',4200,18],
    ['Kitchen wall units','Hydraulic lift-up shutters','rft',3600,18],
    ['Quartz countertop','20mm, polished edge','sqft',650,18],
    ['Tall unit / pantry','Pull-out organisers','nos',28000,18]]},
  contractor:{label:'Contractor / Civil',items:[
    ['RCC slab casting','M20 concrete incl. steel & shuttering','sqft',1450,18],
    ['Brick masonry 9 inch','With plaster both sides','sqft',285,18],
    ['Flooring (vitrified tiles)','Tiles + laying + skirting','sqft',145,18],
    ['Waterproofing (terrace)','Chemical coating, 5-yr warranty','sqft',85,18]]},
  solar:{label:'Solar Rooftop',items:[
    ['3 kW rooftop solar system','Mono PERC panels, inverter, structure, net-metering assistance','nos',185000,12],
    ['5 kW rooftop solar system','Mono PERC panels, inverter, structure, net-metering assistance','nos',285000,12],
    ['Annual maintenance (AMC)','Cleaning + health check, 4 visits','year',6000,18]]},
  events:{label:'Event Planner',items:[
    ['Stage + backdrop decor','Floral + drapes + name board','nos',45000,18],
    ['Sound + DJ (4 hours)','Line array, lights, operator','nos',25000,18],
    ['Catering per plate','3 starters, mains, dessert, live counter','plate',850,5],
    ['Photography + candid video','Full-day, edited album + teaser','nos',55000,18]]},
  agency:{label:'Agency / Freelancer',items:[
    ['Brand identity design','Logo, palette, typography, brand sheet','project',35000,18],
    ['Website design + build','5 pages, mobile-first, CMS','project',60000,18],
    ['Social media retainer','12 posts + 4 reels / month','month',25000,18],
    ['Ad campaign management','Meta + Google, reporting weekly','month',20000,18]]},
  signage:{label:'Signage / Printing',items:[
    ['ACP board with 3D letters','LED backlit, installation included','sqft',950,18],
    ['Glow sign board','Flex + LED modules','sqft',650,18],
    ['Vinyl branding','Print + paste, matte lamination','sqft',120,18]]},
  services:{label:'General Services',items:[
    ['Service visit + inspection','Diagnosis and estimate','visit',499,18],
    ['Annual maintenance contract','Quarterly service included','year',9999,18],
    ['Installation charges','Standard installation','nos',1499,18]]},
};
function templateItems(trade){
  const t=TEMPLATES[trade]||TEMPLATES.services;
  return t.items.map(([name,desc,unit,rate,gst])=>({id:id('item'),name,desc,qty:1,unit,rate,gst}));
}
function planOf(user){return config.plans[user&&user.plan]||config.plans.free;}
function quotesThisMonth(state){
  const m=new Date().toISOString().slice(0,7);
  return (state.quotes||[]).filter(q=>String(q.createdAt||'').slice(0,7)===m).length;
}
function dashboard(state){
  const quotes=state.quotes||[], invoices=state.invoices||[];
  const by=s=>quotes.filter(q=>q.status===s);
  const sum=arr=>round2(arr.reduce((a,q)=>a+num(q.totals&&q.totals.total),0));
  const sent=quotes.filter(q=>q.status!=='draft');
  const viewed=quotes.filter(q=>(q.views||[]).length>0);
  const accepted=by('accepted');
  const pipeline=quotes.filter(q=>['sent','viewed','changes_requested'].includes(q.status));
  const hot=quotes.filter(q=>q.status==='viewed'&&(q.views||[]).length>=2)
    .sort((a,b)=>String(b.lastViewedAt).localeCompare(String(a.lastViewedAt))).slice(0,5)
    .map(q=>({id:q.id,number:q.number,clientName:q.clientName,total:q.totals.total,views:q.views.length,lastViewedAt:q.lastViewedAt}));
  return {
    totalQuotes:quotes.length,sent:sent.length,viewed:viewed.length,accepted:accepted.length,
    rejected:by('rejected').length,drafts:by('draft').length,
    conversion:sent.length?Math.round(accepted.length/sent.length*100):0,
    pipelineValue:sum(pipeline),acceptedValue:sum(accepted),
    invoicedValue:round2(invoices.reduce((a,i)=>a+num(i.totals&&i.totals.total),0)),
    paidValue:round2(invoices.filter(i=>i.status==='paid').reduce((a,i)=>a+num(i.totals&&i.totals.total),0)),
    hot,
    recent:[...quotes].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,8)
      .map(q=>({id:q.id,number:q.number,clientName:q.clientName,status:q.status,total:q.totals.total,views:(q.views||[]).length,updatedAt:q.updatedAt})),
  };
}
function followupDue(quote,at=new Date()){
  if(!['sent','viewed'].includes(quote.status)||!quote.sentAt)return null;
  const days=Math.floor((at-new Date(quote.sentAt))/86400000);
  const sent=quote.followupsSent||[];
  for(const d of [1,3,7]) if(days>=d&&!sent.includes(d)) return d;
  return null;
}
function followupMessage(quote,profile,day,link){
  const name=(quote.clientName||'there').split(' ')[0];
  const biz=profile.businessName||'us';
  if(day===1)return `Hi ${name}, just checking you received quotation ${quote.number} from ${biz}. Happy to explain any line item. View here: ${link}`;
  if(day===3)return `Hi ${name}, a gentle reminder on quotation ${quote.number}. We can adjust scope or payment terms to fit your budget — tell me what works. ${link}`;
  return `Hi ${name}, quotation ${quote.number} is valid till ${quote.validTill||'soon'}. Shall I block your slot this week? You can accept in one tap: ${link}`;
}
function publicQuote(user,quote){
  const p=(user.state&&user.state.profile)||{};
  return {
    number:quote.number,status:quote.status,createdAt:quote.createdAt,validTill:quote.validTill,
    clientName:quote.clientName,title:quote.title,items:quote.totals.lines,totals:{subtotal:quote.totals.subtotal,gstTotal:quote.totals.gstTotal,discount:quote.totals.discount,total:quote.totals.total},
    discountPct:quote.discountPct,terms:quote.terms,advancePct:quote.advancePct,
    business:{name:p.businessName,owner:p.ownerName,phone:p.phone,email:p.email,gstin:p.gstin,city:p.city,address:p.address,logo:p.logo,upiId:p.upiId},
    plan:user.plan||'free',acceptedAt:quote.acceptedAt||null,
    paymentLink:quote.paymentLink||null,
  };
}
module.exports={id,token,now,num,round2,str,computeTotals,sanitizeItems,sanitizeClient,sanitizeCatalogueItem,TEMPLATES,templateItems,planOf,quotesThisMonth,dashboard,followupDue,followupMessage,publicQuote};
