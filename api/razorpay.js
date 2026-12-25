'use strict';
/** Razorpay: create-subscription (Pro/Business), verify, create-payment-link (quote advance). Env-gated; honest 503 until keys added. */
const crypto=require('crypto');
const config=require('../lib/config');
const store=require('../lib/store');
const {requireUser,parseBody}=require('../lib/auth');
const D=require('../lib/domain');
function eq(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y);}
async function rzp(path,body){
  const basic=Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
  const r=await fetch('https://api.razorpay.com/v1'+path,{method:'POST',headers:{Authorization:`Basic ${basic}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await r.json().catch(()=>null);
  if(!r.ok||!data)throw new Error('razorpay_error_'+r.status);
  return data;
}
module.exports=async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
  try{
    const user=await requireUser(req);
    if(!user)return res.status(401).json({error:'unauthorized'});
    const body=parseBody(req);
    if(body.action==='create-subscription'){
      const plan=['business','founding'].includes(body.plan)?body.plan:'pro';
      const yearly=plan!=='founding'&&body.cycle==='yearly';
      let foundingClaim=null;
      if(plan==='founding'){
        foundingClaim=await store.claimFounding(user);
        if(!foundingClaim)
          return res.status(409).json({error:'founding_full',message:'All 10 Founding Studio spots are taken. Pro at ₹499/month is open.'});
      }
      const planId=plan==='founding'?config.razorpayPlanFoundingMonthly
        :plan==='pro'?(yearly?config.razorpayPlanProYearly:config.razorpayPlanProMonthly)
        :(yearly?config.razorpayPlanBusinessYearly:config.razorpayPlanBusinessMonthly);
      if(!config.razorpayKeyId||!config.razorpayKeySecret||!planId)
        return res.status(503).json({error:'payments_not_configured',foundingClaim,
          message:plan==='founding'
            ?`Founding spot #${foundingClaim.slot} of 10 is reserved for you at ₹299/month locked for 12 months. Payments are being switched on — we will email you the moment checkout opens.`
            :'Payments are being set up. Join the waitlist and we will notify you.'});
      const sub=await rzp('/subscriptions',{plan_id:planId,total_count:yearly?5:12,customer_notify:1,notes:{userId:user.id,plan}});
      await store.updateUser(user.id,{razorpay_sub:sub.id});
      return res.status(200).json({subscriptionId:sub.id,keyId:config.razorpayKeyId,plan,foundingClaim});
    }
    if(body.action==='verify'){
      const {razorpay_payment_id,razorpay_subscription_id,razorpay_signature,plan}=body;
      if(!razorpay_payment_id||!razorpay_subscription_id||!razorpay_signature)return res.status(400).json({error:'missing_payment_fields'});
      if(!config.razorpayKeySecret)return res.status(503).json({error:'payments_not_configured'});
      if(user.razorpay_sub&&user.razorpay_sub!==razorpay_subscription_id)return res.status(400).json({error:'subscription_mismatch'});
      const expected=crypto.createHmac('sha256',config.razorpayKeySecret).update(`${razorpay_payment_id}|${razorpay_subscription_id}`).digest('hex');
      if(!eq(expected,razorpay_signature))return res.status(400).json({error:'invalid_signature'});
      const newPlan=['business','founding'].includes(plan)?plan:'pro';
      if(newPlan==='founding'){
        const claim=await store.claimFounding(user);
        if(!claim)return res.status(409).json({error:'founding_full',message:'All 10 Founding Studio spots are taken.'});
      }
      await store.updateUser(user.id,{plan:newPlan,razorpay_sub:razorpay_subscription_id});
      return res.status(200).json({ok:true,plan:newPlan});
    }
    if(body.action==='create-payment-link'){
      const state=user.state||{};
      const quote=(state.quotes||[]).find(q=>q.id===body.quoteId);
      if(!quote)return res.status(404).json({error:'quote_not_found'});
      const pct=body.full?100:(quote.advancePct||50);
      const amount=Math.round(quote.totals.total*pct/100*100); // paise
      if(!config.razorpayKeyId||!config.razorpayKeySecret){
        // Honest fallback: UPI deep link if seller set UPI id (zero gateway fee).
        const upi=state.profile&&state.profile.upiId;
        if(upi){
          const amt=(amount/100).toFixed(2);
          const link=`upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(state.profile.businessName||'SendQuote')}&am=${amt}&cu=INR&tn=${encodeURIComponent('Advance '+quote.number)}`;
          quote.paymentLink=link;quote.updatedAt=D.now();
          await store.updateUser(user.id,{state});
          return res.status(200).json({ok:true,paymentLink:link,kind:'upi',amount:amount/100});
        }
        return res.status(503).json({error:'payments_not_configured',message:'Add your UPI ID in Settings for free advance collection, or Razorpay keys for card/UPI payment links.'});
      }
      const link=await rzp('/payment_links',{amount,currency:'INR',accept_partial:false,
        description:`${body.full?'Full payment':'Advance'} for ${quote.number}`,
        customer:{name:quote.clientName,contact:quote.clientPhone||undefined,email:quote.clientEmail||undefined},
        notify:{sms:false,email:false},reminder_enable:true,notes:{quoteId:quote.id,userId:user.id}});
      quote.paymentLink=link.short_url;quote.updatedAt=D.now();
      await store.updateUser(user.id,{state});
      return res.status(200).json({ok:true,paymentLink:link.short_url,kind:'razorpay',amount:amount/100});
    }
    return res.status(400).json({error:'invalid_action'});
  }catch(err){console.error('[sendquote] /api/razorpay',err);return res.status(502).json({error:'razorpay_error'});}
};
