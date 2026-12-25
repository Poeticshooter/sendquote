'use strict';
const config=require('../lib/config');
const store=require('../lib/store');
module.exports=async function handler(req,res){
  if(req.method!=='GET')return res.status(405).json({error:'method_not_allowed'});
  let founding={spotsTotal:10,claimed:null,spotsLeft:null,monthly:299,lockedMonths:12};
  try{founding={...founding,...await store.foundingStatus()};}catch(e){console.error('[sendquote] foundingStatus',e.message);}
  return res.status(200).json({brand:config.brand,tagline:config.tagline,plans:config.plans,founding,
    vapidPublicKey:config.vapidPublicKey||null,razorpayKeyId:config.razorpayKeyId||null,
    paymentsEnabled:config.paymentsEnabled,pushEnabled:config.pushEnabled,aiEnabled:config.aiEnabled});
};
