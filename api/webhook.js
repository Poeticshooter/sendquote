'use strict';
/** Razorpay webhook: subscription activated/charged -> plan; cancelled/halted -> free. Raw-body HMAC. */
const crypto=require('crypto');
const config=require('../lib/config');
const store=require('../lib/store');
module.exports.config={api:{bodyParser:false}};
function readRaw(req){
  if(req.rawBody)return Promise.resolve(Buffer.isBuffer(req.rawBody)?req.rawBody:Buffer.from(String(req.rawBody)));
  return new Promise((resolve,reject)=>{const c=[];req.on('data',d=>c.push(d));req.on('end',()=>resolve(Buffer.concat(c)));req.on('error',reject);});
}
module.exports=async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
  try{
    const raw=await readRaw(req);
    if(config.razorpayWebhookSecret){
      const sig=req.headers['x-razorpay-signature']||'';
      const expected=crypto.createHmac('sha256',config.razorpayWebhookSecret).update(raw).digest('hex');
      const a=Buffer.from(String(sig)),b=Buffer.from(expected);
      if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(400).json({error:'invalid_signature'});
    }
    const event=JSON.parse(raw.toString('utf8')||'{}');
    const sub=event.payload&&event.payload.subscription&&event.payload.subscription.entity;
    if(sub&&sub.id){
      const user=await store.findByRazorpaySub(sub.id);
      if(user){
        if(['subscription.activated','subscription.charged','subscription.resumed'].includes(event.event)){
          const plan=['business','founding'].includes(sub.notes&&sub.notes.plan)?sub.notes.plan:'pro';
          await store.updateUser(user.id,{plan});
        }else if(['subscription.cancelled','subscription.halted','subscription.completed'].includes(event.event)){
          await store.updateUser(user.id,{plan:'free'});
        }
      }
    }
    return res.status(200).json({ok:true});
  }catch(err){console.error('[sendquote] webhook',err);return res.status(500).json({error:'server_error'});}
};
