'use strict';
const test=require('node:test');const assert=require('node:assert');
const D=require('../lib/domain');
const {fallbackParse}=require('../api/ai');

test('GST totals with discount',()=>{
  const t=D.computeTotals([{name:'Kitchen',qty:120,unit:'sqft',rate:1850,gst:18},{name:'Paint',qty:100,unit:'sqft',rate:42,gst:18}],10);
  assert.equal(t.subtotal,226200);
  assert.equal(t.gstTotal,40716);
  assert.equal(t.discount,26691.6);
  assert.equal(t.total,240224.4);
});
test('sanitize drops empty items, clamps gst',()=>{
  const items=D.sanitizeItems([{name:'',rate:5},{name:'X',qty:-2,rate:-5,gst:99}]);
  assert.equal(items.length,1);assert.equal(items[0].qty,0);assert.equal(items[0].rate,0);assert.equal(items[0].gst,28);
});
test('templates exist for trades',()=>{
  for(const k of ['interior','solar','contractor','events','agency','modular','signage'])assert.ok(D.templateItems(k).length>=3,k);
});
test('dashboard funnel + hot leads',()=>{
  const state={quotes:[
    {id:'1',number:'SQ-0001',clientName:'A',status:'viewed',totals:{total:1000},views:[{},{}],lastViewedAt:'2026-12-26T10:00:00Z',updatedAt:'2026-12-26T10:00:00Z'},
    {id:'2',number:'SQ-0002',clientName:'B',status:'accepted',totals:{total:2000},views:[{}],updatedAt:'2026-12-26T09:00:00Z'},
    {id:'3',number:'SQ-0003',clientName:'C',status:'draft',totals:{total:500},views:[],updatedAt:'2026-12-26T08:00:00Z'}],
    invoices:[{status:'paid',totals:{total:2000}}]};
  const d=D.dashboard(state);
  assert.equal(d.sent,2);assert.equal(d.viewed,2);assert.equal(d.accepted,1);assert.equal(d.conversion,50);
  assert.equal(d.pipelineValue,1000);assert.equal(d.paidValue,2000);assert.equal(d.hot.length,1);
});
test('followup due day 1/3/7 once each',()=>{
  const q={status:'viewed',sentAt:new Date(Date.now()-3.5*86400000).toISOString(),followupsSent:[1]};
  assert.equal(D.followupDue(q),3);
  q.followupsSent=[1,3];assert.equal(D.followupDue(q),null);
  q.status='accepted';assert.equal(D.followupDue(q),null);
});
test('AI fallback parses rates',()=>{
  const items=fallbackParse('Modular kitchen 120 sqft @1850\nWardrobe x 80 @ 1450',[]);
  assert.equal(items.length,2);assert.equal(items[0].rate,1850);assert.equal(items[1].qty,80);
});
test('plan limits',()=>{
  assert.equal(D.planOf({plan:'free'}).quotesPerMonth,5);
  assert.equal(D.planOf({plan:'pro'}).monthly,499);
  assert.equal(D.planOf({}).id,'free');
  assert.equal(D.planOf({plan:'founding'}).monthly,299);
  assert.equal(D.planOf({plan:'founding'}).lockedMonths,12);
  assert.equal(D.planOf({plan:'founding'}).spotsTotal,10);
});
test('public quote hides token/internals',()=>{
  const user={plan:'free',state:{profile:{businessName:'Sharma Interiors',upiId:'x@okbank'}}};
  const quote={number:'SQ-0001',status:'sent',token:'secret',clientName:'Priya',title:'2BHK',totals:D.computeTotals([{name:'Kitchen',qty:1,rate:100,gst:18}]),advancePct:50,views:[{}]};
  const pub=D.publicQuote(user,quote);
  assert.equal(pub.token,undefined);assert.equal(pub.views,undefined);assert.equal(pub.business.name,'Sharma Interiors');
});
