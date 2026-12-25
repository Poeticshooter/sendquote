'use strict';
const config=require('./config');
async function sendPush(user,title,body,url='/app'){
  if(!config.pushEnabled||!user||!user.push_sub)return {sent:false,reason:'not_configured'};
  try{
    const webpush=require('web-push');
    webpush.setVapidDetails(config.vapidSubject,config.vapidPublicKey,config.vapidPrivateKey);
    await webpush.sendNotification(user.push_sub,JSON.stringify({title,body,url}));
    return {sent:true};
  }catch(e){return {sent:false,reason:String(e&&e.message||e)};}
}
module.exports={sendPush};
