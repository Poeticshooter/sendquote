'use strict';
/** Daily cron: day 1/3/7 follow-up reminders -> in-app notification + push with ready WhatsApp text. Auth: Bearer CRON_SECRET (Vercel Cron) if set. */
const config=require('../lib/config');
const store=require('../lib/store');
const D=require('../lib/domain');
const {sendPush}=require('../lib/push');
module.exports=async function handler(req,res){
  if(config.cronSecret){
    const auth=(req.headers&&req.headers.authorization)||'';
    if(auth!==`Bearer ${config.cronSecret}`)return res.status(401).json({error:'unauthorized'});
  }
  try{
    const users=await store.allUsers();
    let reminders=0;
    for(const user of users){
      const state=user.state||{};
      if(state.settings&&state.settings.followups===false)continue;
      let changed=false;
      for(const quote of state.quotes||[]){
        const day=D.followupDue(quote);
        if(!day)continue;
        const link=`https://sendquote.in/q/${quote.token}`;
        const msg=D.followupMessage(quote,state.profile||{},day,link);
        state.notifications=state.notifications||[];
        state.notifications.unshift({id:D.id('ntf'),type:'followup',title:`⏰ Follow up ${quote.number} (day ${day})`,
          body:msg,quoteId:quote.id,read:false,at:D.now(),whatsapp:quote.clientPhone?`https://wa.me/${String(quote.clientPhone).replace(/\D/g,'')}?text=${encodeURIComponent(msg)}`:null});
        quote.followupsSent=quote.followupsSent||[];quote.followupsSent.push(day);
        quote.events.push({type:'followup_reminder_'+day,at:D.now()});
        reminders++;changed=true;
        await sendPush(user,`⏰ Follow up ${quote.number}`,`${quote.clientName} hasn't decided yet — day ${day} reminder ready.`,'/app');
      }
      // expiry sweep
      for(const quote of state.quotes||[]){
        if(['sent','viewed'].includes(quote.status)&&quote.validTill&&new Date(quote.validTill)<new Date()){
          quote.status='expired';quote.events.push({type:'expired',at:D.now()});changed=true;
        }
      }
      if(changed)await store.updateUser(user.id,{state});
    }
    return res.status(200).json({ok:true,reminders});
  }catch(err){console.error('[sendquote] cron',err);return res.status(500).json({error:'server_error'});}
};
