'use strict';
/** SendQuote v2 config. Brand/pricing single source. Secrets from env only. */
function env(name){const v=process.env[name];return v&&String(v).trim()?String(v).trim():null;}
const config={
  brand:'SendQuote',
  tagline:'Send a quotation on WhatsApp. Know the moment they open it. Get accepted + advance paid in one link.',
  plans:{
    free:{id:'free',name:'Free',monthly:0,yearly:0,quotesPerMonth:5,clients:25,catalogue:25,features:['5 quotes / month','WhatsApp share','Open tracking','Public quote page']},
    founding:{id:'founding',name:'Founding Studio',monthly:299,yearly:0,quotesPerMonth:100000,clients:500,catalogue:500,founding:true,spotsTotal:10,lockedMonths:12,features:['Everything in Pro','₹299/month locked for 12 months','First 10 studios only','Founder onboarding + rate-card setup help']},
    pro:{id:'pro',name:'Pro',monthly:499,yearly:4990,quotesPerMonth:100000,clients:500,catalogue:500,features:['100 quotes / month','Hot-lead alerts','Smart follow-ups','GST invoices + advance payment links','No SendQuote branding']},
    business:{id:'business',name:'Business',monthly:999,yearly:9990,quotesPerMonth:100000,clients:100000,catalogue:100000,features:['Unlimited quotes','Everything in Pro','Priority support','Team-ready reports']}
  },
  cookieName:'sq_token',
  tokenMaxAgeSeconds:30*24*60*60,
  maxStateBytes:1024*1024,
};
let warned=false;
Object.defineProperties(config,{
  authSecret:{enumerable:true,get(){const s=env('AUTH_SECRET');if(s)return s;if(!warned){warned=true;console.warn('[sendquote] WARNING AUTH_SECRET not set; dev fallback. Set it in production.');}return 'sendquote-dev-only-insecure-secret-change-me';}},
  databaseUrl:{enumerable:true,get:()=>env('DATABASE_URL')},
  supabaseUrl:{enumerable:true,get:()=>env('SUPABASE_URL')||env('NEXT_PUBLIC_SUPABASE_URL')},
  supabaseServiceKey:{enumerable:true,get:()=>env('SUPABASE_SERVICE_ROLE_KEY')},
  razorpayKeyId:{enumerable:true,get:()=>env('RAZORPAY_KEY_ID')},
  razorpayKeySecret:{enumerable:true,get:()=>env('RAZORPAY_KEY_SECRET')},
  razorpayWebhookSecret:{enumerable:true,get:()=>env('RAZORPAY_WEBHOOK_SECRET')},
  razorpayPlanFoundingMonthly:{enumerable:true,get:()=>env('RAZORPAY_PLAN_FOUNDING_MONTHLY')},
  razorpayPlanProMonthly:{enumerable:true,get:()=>env('RAZORPAY_PLAN_PRO_MONTHLY')},
  razorpayPlanProYearly:{enumerable:true,get:()=>env('RAZORPAY_PLAN_PRO_YEARLY')},
  razorpayPlanBusinessMonthly:{enumerable:true,get:()=>env('RAZORPAY_PLAN_BUSINESS_MONTHLY')},
  razorpayPlanBusinessYearly:{enumerable:true,get:()=>env('RAZORPAY_PLAN_BUSINESS_YEARLY')},
  vapidPublicKey:{enumerable:true,get:()=>env('VAPID_PUBLIC_KEY')},
  vapidPrivateKey:{enumerable:true,get:()=>env('VAPID_PRIVATE_KEY')},
  vapidSubject:{enumerable:true,get:()=>env('VAPID_SUBJECT')||'mailto:hello@sendquote.in'},
  cronSecret:{enumerable:true,get:()=>env('CRON_SECRET')},
  aiApiKey:{enumerable:true,get:()=>env('AI_API_KEY')},
  aiModel:{enumerable:true,get:()=>env('AI_MODEL')||'gpt-4o-mini'},
  whatsappToken:{enumerable:true,get:()=>env('WHATSAPP_CLOUD_TOKEN')},
  whatsappPhoneId:{enumerable:true,get:()=>env('WHATSAPP_PHONE_NUMBER_ID')},
  paymentsEnabled:{enumerable:true,get(){return Boolean(config.razorpayKeyId&&config.razorpayKeySecret&&(config.razorpayPlanFoundingMonthly||config.razorpayPlanProMonthly||config.razorpayPlanProYearly));}},
  pushEnabled:{enumerable:true,get(){return Boolean(config.vapidPublicKey&&config.vapidPrivateKey);}},
  aiEnabled:{enumerable:true,get(){return Boolean(config.aiApiKey);}},
});
module.exports=config;
