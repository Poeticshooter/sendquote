'use strict';
/** AI quote drafting from plain text. Env-gated (AI_API_KEY, OpenAI-compatible). Graceful rule-based fallback. */
const config=require('../lib/config');
const {requireUser,parseBody}=require('../lib/auth');
const D=require('../lib/domain');

function fallbackParse(text,catalogue){
  const items=[];
  const parts=String(text).split(/[\n;]+/).map(s=>s.trim()).filter(Boolean);
  for(const part of parts.slice(0,20)){
    const m=part.match(/^(.*?)(?:\s*[x×]\s*(\d+(?:\.\d+)?))?\s*(?:@|rs\.?|₹)\s*([\d,]+(?:\.\d+)?)\s*(?:\/?\s*(sqft|rft|nos|kg|plate|month|project|visit|year))?/i);
    if(m&&m[1]){
      items.push({id:D.id('item'),name:D.str(m[1],160),desc:'',qty:D.num(m[2],1)||1,unit:(m[4]||'nos').toLowerCase(),rate:D.num(String(m[3]).replace(/,/g,'')),gst:18});
    }else{
      const hit=(catalogue||[]).find(c=>part.toLowerCase().includes(c.name.toLowerCase().slice(0,12)));
      if(hit)items.push({id:D.id('item'),name:hit.name,desc:hit.desc,qty:1,unit:hit.unit,rate:hit.rate,gst:hit.gst});
      else if(part.length>2)items.push({id:D.id('item'),name:D.str(part,160),desc:'',qty:1,unit:'nos',rate:0,gst:18});
    }
  }
  return items;
}
module.exports=async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
  try{
    const user=await requireUser(req);
    if(!user)return res.status(401).json({error:'unauthorized'});
    const body=parseBody(req);
    const text=D.str(body.text,4000);
    if(!text)return res.status(400).json({error:'text_required'});
    const catalogue=(user.state&&user.state.catalogue)||[];
    if(config.aiEnabled){
      try{
        const r=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',
          headers:{Authorization:`Bearer ${config.aiApiKey}`,'Content-Type':'application/json'},
          body:JSON.stringify({model:config.aiModel,temperature:0.2,response_format:{type:'json_object'},
            messages:[{role:'system',content:'Convert the Indian service business note into quotation line items. Reply JSON {"title":string,"items":[{"name","desc","qty","unit","rate","gst"}]}. Rates in INR, GST % (usually 18). Use catalogue rates when matching: '+JSON.stringify(catalogue.slice(0,50))},
            {role:'user',content:text}]})});
        const data=await r.json().catch(()=>null);
        const content=data&&data.choices&&data.choices[0]&&data.choices[0].message&&data.choices[0].message.content;
        if(r.ok&&content){
          const parsed=JSON.parse(content);
          const items=D.sanitizeItems(parsed.items);
          if(items.length)return res.status(200).json({ok:true,source:'ai',title:D.str(parsed.title,160),items});
        }
      }catch(e){console.error('[sendquote] ai fallback',e.message);}
    }
    return res.status(200).json({ok:true,source:'smart-parse',title:'',items:fallbackParse(text,catalogue)});
  }catch(err){console.error('[sendquote] /api/ai',err);return res.status(500).json({error:'server_error'});}
};
module.exports.fallbackParse=fallbackParse;
