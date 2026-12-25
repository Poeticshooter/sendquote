'use strict';
const config=require('../lib/config');
module.exports=async function handler(req,res){
  if(req.method!=='GET')return res.status(405).json({error:'method_not_allowed'});
  return res.status(200).json({brand:config.brand,tagline:config.tagline,plans:config.plans,
    vapidPublicKey:config.vapidPublicKey||null,razorpayKeyId:config.razorpayKeyId||null,
    paymentsEnabled:config.paymentsEnabled,pushEnabled:config.pushEnabled,aiEnabled:config.aiEnabled});
};
