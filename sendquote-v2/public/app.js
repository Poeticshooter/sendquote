'use strict';
/* SendQuote v2 SPA — landing, app, public quote page. English, mobile-first. */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0});
const inr2=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtDate=d=>d?new Date(d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'—';
const fmtDT=d=>d?new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'—';
let S={user:null,state:null,dashboard:null,plan:null,plans:null,templates:{},config:null,view:'home',editingQuote:null,filter:'all',search:''};
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),3400);}
async function api(path,body,method){
  const r=await fetch(path,{method:method||(body?'POST':'GET'),headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.message||data.error||'Something went wrong');
  return data;
}
const appApi=(action,extra={})=>api('/api/app',{action,...extra});
function applyState(d){if(d.state)S.state=d.state;if(d.dashboard)S.dashboard=d.dashboard;if(d.user)S.user=d.user;if(d.plan)S.plan=d.plan;if(d.plans)S.plans=d.plans;if(d.templates)S.templates=d.templates;}
function logo(size=36){return `<img src="/icon.svg" alt="SendQuote logo" width="${size}" height="${size}">`;}
function statusPill(s){
  const map={draft:['grey','Draft'],sent:['sky','Sent'],viewed:['amber','👀 Viewed'],accepted:['','✅ Accepted'],changes_requested:['amber','✏️ Changes asked'],rejected:['red','Declined'],expired:['red','Expired'],unpaid:['amber','Unpaid'],paid:['','✅ Paid'],overdue:['red','Overdue']};
  const m=map[s]||['grey',s];return `<span class="pill ${m[0]}">${m[1]}</span>`;
}
function confetti(){
  const c=document.createElement('div');c.className='confetti';
  const colors=['#22c55e','#0ea5e9','#facc15','#f472b6','#a78bfa'];
  for(let i=0;i<70;i++){const p=document.createElement('i');p.style.left=Math.random()*100+'vw';p.style.background=colors[i%5];p.style.animationDuration=(1.6+Math.random()*1.6)+'s';p.style.animationDelay=(Math.random()*.4)+'s';c.appendChild(p);}
  document.body.appendChild(c);setTimeout(()=>c.remove(),3800);
}
function modal(html){closeModal();const d=document.createElement('div');d.className='modal-bg';d.id='modal-bg';d.innerHTML=`<div class="modal">${html}</div>`;d.addEventListener('click',e=>{if(e.target===d)closeModal();});document.body.appendChild(d);}
function closeModal(){const m=$('#modal-bg');if(m)m.remove();}

/* ---------------- Landing ---------------- */
function landing(){
  const plans=S.plans||{free:{name:'Free',monthly:0,features:['5 quotes / month','WhatsApp share','Open tracking']},pro:{name:'Pro',monthly:499,features:['Unlimited quotes','Hot-lead alerts','Smart follow-ups','GST invoice + advance link']},business:{name:'Business',monthly:999,features:['Everything in Pro','Team-ready reports','Priority support']}};
  $('#root').innerHTML=`
  <div class="wrap">
    <nav class="nav"><a class="logo" href="/">${logo()} SendQuote</a>
      <div style="display:flex;gap:10px"><button class="btn ghost small" onclick="showAuth('login')">Log in</button>
      <button class="btn small" onclick="showAuth('signup')">Start free</button></div></nav>
    <header class="hero">
      <span class="pill">🇮🇳 Made for businesses that sell on WhatsApp</span>
      <h1>Send the quotation on WhatsApp.<br><em>Know the moment they open it.</em></h1>
      <p class="sub">Get accepted + advance paid in one link. SendQuote is quotation software for Indian service businesses — interiors, contractors, solar, events, agencies — who lose jobs in chat scroll and Excel files.</p>
      <div class="hero-cta"><button class="btn" onclick="showAuth('signup')">Create my first quote — free →</button>
      <a class="btn secondary" href="#how">See how it works</a></div>
      <div class="hero-note">Free plan · No card needed · Your client needs no app, no login</div>
      <div class="phone-demo">
        <div class="card"><div class="small muted bold" style="margin-bottom:12px">💬 WHAT YOUR CLIENT GETS</div>
          <div class="wa-bubble">Hi Priya 🙏 Your quotation from <b>Sharma Interiors</b> is ready.<br><br>2BHK full home interiors — <b>₹6,84,500</b><br>Valid till 5 Jan. Tap to view, accept & pay advance:<br><span class="link">sendquote.in/q/x7K2…</span></div>
          <p class="small muted" style="margin-top:12px">One link. Item-wise rates, GST, terms — beautiful on any phone.</p></div>
        <div class="card"><div class="small muted bold" style="margin-bottom:12px">🔔 WHAT YOU GET</div>
          <div class="alert-card"><span class="dot"></span><div><b>🔥 Hot lead: Priya opened SQ-0042 again</b><div class="small muted">View #3 · ₹6,84,500 · just now. Call while it's fresh.</div></div></div>
          <div class="alert-card" style="margin-top:16px"><span class="dot" style="background:var(--sky)"></span><div><b>✅ Priya accepted your quote</b><div class="small muted">Advance link sent · 50% = ₹3,42,250</div></div></div>
          <p class="small muted" style="margin-top:12px">Open alerts, smart follow-ups and a pipeline — instead of “sir, quotation dekha kya?”</p></div>
      </div>
    </header>
    <section class="section" id="how"><h2>Quote to cash in 3 steps</h2><p class="lead">From first estimate to advance in your account — without leaving WhatsApp.</p>
      <div class="steps">
        <div class="card step"><h3>Build in 60 seconds</h3><p class="muted small" style="line-height:1.65">Pick from your rate card or trade templates — interior, solar, contractor, events. GST, discount and terms handled. Or paste plain text and let AI draft it.</p></div>
        <div class="card step"><h3>Send on WhatsApp, track opens</h3><p class="muted small" style="line-height:1.65">Your client opens a beautiful quote page — no app, no login. You get an instant alert on every view. Day 1/3/7 follow-ups are written for you.</p></div>
        <div class="card step"><h3>Accept + advance in one tap</h3><p class="muted small" style="line-height:1.65">Client accepts, pays the advance by UPI or payment link, and your GST invoice is one tap away. Pipeline and revenue update themselves.</p></div>
      </div></section>
    <section class="section"><h2>Why businesses switch</h2><p class="lead">Keep Zoho or Tally for accounting. SendQuote wins the job <i>before</i> the invoice exists.</p>
      <div class="grid3">
        ${[['👀','Open tracking that sells','Know who opened, when, and how many times. A third view at 9 pm is a buying signal — call first, competitors later.'],
           ['⚡','60-second quotations','Rate card, trade templates and AI drafting from plain text. The fastest quote usually wins the job.'],
           ['✅','One-tap acceptance','No “please sign and send back”. Clients accept, request changes or decline right on the quote page.'],
           ['💸','Advance before you start','UPI or Razorpay payment link for advance/full amount, attached to the accepted quote.'],
           ['⏰','Follow-ups that write themselves','Day 1, 3 and 7 WhatsApp reminders, ready to send. No quote dies silently in a chat.'],
           ['📊','Your whole pipeline','Sent, viewed, accepted, pipeline value, conversion — a business dashboard, not a chat scroll.']]
          .map(f=>`<div class="card feature"><div class="icon">${f[0]}</div><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}
      </div></section>
    <section class="section"><h2>SendQuote vs WhatsApp + Excel</h2><p class="lead">The old way feels free. It costs you jobs.</p>
      <div class="card" style="overflow-x:auto"><table class="compare">
        <tr><th></th><th>WhatsApp + Excel/PDF</th><th>SendQuote</th></tr>
        ${[['Know when client opens','❌ Never','✅ Instant alert, every view'],['Acceptance','“Ok sir” in chat, no record','✅ One-tap accept with timestamp'],['Advance payment','Share UPI id, chase screenshot','✅ Payment link on the quote'],['Follow-ups','You remember (or forget)','✅ Day 1/3/7 ready-made'],['Revisions','Quote_final_v3_NEW.pdf','✅ One link, always latest'],['Pipeline','Scroll 40 chats','✅ Dashboard with conversion']]
          .map(r=>`<tr><td><b>${r[0]}</b></td><td class="muted">${r[1]}</td><td>${r[2]}</td></tr>`).join('')}
      </table></div></section>
    <section class="section" id="pricing"><h2>Honest pricing</h2><p class="lead">One won job pays for years of SendQuote. Start free, upgrade when quotes start closing.</p>
      <div class="grid3">
        ${Object.values(plans).map(p=>`<div class="card price-card ${p.name==='Pro'?'pop':''}">
          ${p.name==='Pro'?'<span class="pill" style="position:absolute;top:-13px;left:20px">Most popular</span>':''}
          <h3>${p.name}</h3><div class="price">${p.monthly?'₹'+p.monthly.toLocaleString('en-IN'):'₹0'}<small> /month</small></div>
          <ul>${(p.features||[]).map(f=>`<li>${esc(f)}</li>`).join('')}</ul>
          <button class="btn ${p.name==='Pro'?'':'secondary'} block" onclick="showAuth('signup')">Start with ${p.name}</button></div>`).join('')}
      </div></section>
    <section class="section faq"><h2>Questions</h2><p class="lead"></p>
      ${[['Does my client need to install an app?','No. Your client taps the WhatsApp link and sees a beautiful quote page in their browser. They can accept, request changes, or pay the advance — no app, no login, no password.'],
         ['How does open tracking work?','Every time your client opens the quote link, SendQuote records the view and alerts you instantly (in-app + push notification). Repeat views mark the lead as hot.'],
         ['Can I collect advance payment?','Yes. Add your UPI ID for free advance collection (zero gateway fee), or connect Razorpay for card/UPI payment links. The link sits right on the accepted quote.'],
         ['Is GST handled?','Yes — item-wise GST rates, discount, GSTIN on the quote and invoice, and one-tap conversion from accepted quote to GST invoice.'],
         ['Who is SendQuote for?','Service businesses that quote before they bill: interior and furniture studios, modular kitchens, contractors, solar installers, event planners, agencies, signage and freelancers.'],
         ['What does the free plan include?','5 quotes every month with WhatsApp sharing, open tracking and the public quote page. No card needed. Upgrade to Pro for unlimited quotes, hot-lead alerts and follow-ups.']]
        .map(f=>`<details><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join('')}
    </section>
    <section class="section" style="text-align:center"><h2>Your next quote could close itself.</h2>
      <p class="lead">Send it on WhatsApp. Watch it open. Get the advance.</p>
      <button class="btn" onclick="showAuth('signup')">Start free — 2 minutes →</button></section>
    <footer class="footer">${logo(28)}<div style="margin-top:10px">SendQuote · Quotation software for Indian service businesses<br>
    <a href="/features">Features</a> · <a href="/guides/quotation-format-gst">GST quotation format</a> · <a href="/guides/send-quotation-whatsapp">Send quotation on WhatsApp</a> · <a href="/guides/quotation-software-india">Quotation software in India</a></div></footer>
  </div>`;
}
function showAuth(mode){
  modal(`<div style="text-align:center">${logo(52)}<h2 style="margin:12px 0 4px">${mode==='signup'?'Create your free account':'Welcome back'}</h2>
  <p class="muted small">${mode==='signup'?'5 free quotes every month. No card needed.':'Your pipeline missed you.'}</p></div>
  ${mode==='signup'?'<label>Your name</label><input id="auth-name" autocomplete="name" placeholder="Shyam Meherkar">':''}
  <label>Email</label><input id="auth-email" type="email" autocomplete="email" placeholder="you@business.in">
  <label>Password</label><input id="auth-pass" type="password" autocomplete="${mode==='signup'?'new-password':'current-password'}" placeholder="Minimum 8 characters">
  <div style="height:18px"></div>
  <button class="btn block" id="auth-btn" onclick="doAuth('${mode}')">${mode==='signup'?'Start free →':'Log in →'}</button>
  <p class="small muted" style="text-align:center;margin-top:16px">${mode==='signup'?'Already have an account? <a href="#" onclick="showAuth(\'login\');return false">Log in</a>':'New here? <a href="#" onclick="showAuth(\'signup\');return false">Create free account</a>'}</p>`);
}
async function doAuth(mode){
  const btn=$('#auth-btn');btn.disabled=true;btn.textContent='Please wait…';
  try{
    const body={action:mode,email:$('#auth-email').value,password:$('#auth-pass').value};
    if(mode==='signup')body.name=($('#auth-name')||{}).value||'';
    const d=await api('/api/auth',body);
    S.user=d.user;closeModal();
    await loadApp();
    if(mode==='signup')toast('🎉 Welcome to SendQuote! Set up your business in Settings.');
  }catch(e){toast('⚠️ '+e.message);btn.disabled=false;btn.textContent=mode==='signup'?'Start free →':'Log in →';}
}
async function logout(){await api('/api/auth',{action:'logout'}).catch(()=>{});S.user=null;S.state=null;history.pushState({},'','/');landing();}

/* ---------------- App shell ---------------- */
async function loadApp(){
  const d=await api('/api/app');
  applyState(d);
  document.documentElement.dataset.theme=(S.state.settings&&S.state.settings.theme)||'dark';
  if(location.pathname==='/')history.pushState({},'','/app');
  renderApp();
}
function nav(view){S.view=view;renderApp();window.scrollTo(0,0);}
function unread(){return (S.state.notifications||[]).filter(n=>!n.read).length;}
function renderApp(){
  const views={home:viewHome,quotes:viewQuotes,builder:viewBuilder,clients:viewClients,catalogue:viewCatalogue,invoices:viewInvoices,alerts:viewAlerts,settings:viewSettings,pricing:viewPricing,admin:viewAdmin,quote:viewQuoteDetail};
  const biz=(S.state.profile&&S.state.profile.businessName)||S.user.name||'My Business';
  $('#root').innerHTML=`<div class="app-shell">
    <div class="topbar"><a class="logo" href="#" onclick="nav('home');return false">${logo(34)} <span>SendQuote</span></a>
      <div style="display:flex;gap:10px;align-items:center">
        <span class="pill ${S.user.plan==='free'?'grey':''}">${esc((S.plan&&S.plan.name)||'Free')}</span>
        <button class="icon-btn" onclick="nav('alerts')" aria-label="Notifications">🔔${unread()?`<span class="badge">${unread()}</span>`:''}</button>
        <button class="icon-btn" onclick="toggleTheme()" aria-label="Theme">🌓</button>
      </div></div>
    <div class="small muted" style="margin-bottom:6px">${esc(biz)} · ${esc(S.user.email)}</div>
    <main id="view"></main>
    <nav class="bottom-nav">
      ${[['home','🏠','Home'],['quotes','🧾','Quotes'],['builder','➕','New'],['clients','👥','Clients'],['catalogue','🏷️','Rate card'],['invoices','💸','Invoices'],['settings','⚙️','Settings']]
        .map(n=>`<button class="${S.view===n[0]||(n[0]==='quotes'&&S.view==='quote')?'active':''}" onclick="nav('${n[0]}')"><span class="ic">${n[1]}</span>${n[2]}</button>`).join('')}
    </nav></div>`;
  (views[S.view]||viewHome)();
}
async function toggleTheme(){
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=next;
  try{applyState(await appApi('save-settings',{settings:{theme:next,followups:S.state.settings.followups}}));}catch(e){}
}
function barChart(series,color){
  const max=Math.max(1,...series.map(s=>s.value));
  return `<div style="display:flex;align-items:flex-end;gap:4px;height:90px;margin-top:14px">${series.map(s=>`<div title="${s.date}: ${s.value}" style="flex:1;background:${color||'linear-gradient(180deg,var(--green),#059669)'};border-radius:5px 5px 0 0;height:${Math.max(4,s.value/max*100)}%;min-height:4px"></div>`).join('')}</div>
  <div class="small muted" style="display:flex;justify-content:space-between;margin-top:6px"><span>${series[0]?fmtDate(series[0].date):''}</span><span>${series.length?fmtDate(series[series.length-1].date):''}</span></div>`;
}
function viewHome(){
  const d=S.dashboard,p=S.state.profile;
  const setup=!p.businessName;
  $('#view').innerHTML=`
  <h1 style="margin:10px 0 4px;font-size:clamp(26px,5vw,38px);letter-spacing:-.02em">${d.hot.length?'🔥 A client is looking at your quote.':'Your quote pipeline'}</h1>
  <p class="muted" style="margin:0 0 8px">${d.hot.length?'Call them while it is fresh — repeat views mean buying intent.':'Send quotations on WhatsApp. Know the moment they open it.'}</p>
  ${setup?`<div class="card" style="border-color:var(--amber);margin:16px 0"><b>⚡ 2-minute setup</b><p class="small muted" style="line-height:1.6">Add your business name, phone and UPI ID so quotes look professional and clients can pay advance.</p><button class="btn small" onclick="nav('settings')">Set up my business →</button></div>`:''}
  <div class="stats">
    <div class="card stat"><div class="num">${inr(d.pipelineValue)}</div><div class="lbl">Pipeline value · ${d.sent} sent</div></div>
    <div class="card stat"><div class="num">${d.viewed}</div><div class="lbl">Opened by clients 👀</div></div>
    <div class="card stat"><div class="num">${d.accepted}</div><div class="lbl">Accepted · ${inr(d.acceptedValue)}</div></div>
    <div class="card stat"><div class="num">${d.conversion}%</div><div class="lbl">Quote → accepted conversion</div></div>
  </div>
  <div class="grid2">
    <div class="card"><div class="bold">🔥 Hot leads</div>
      ${d.hot.length?`<div class="list" style="margin-top:14px">${d.hot.map(q=>`<div class="row-card card" style="box-shadow:none;cursor:pointer" onclick="openQuote('${q.id}')"><div><b>${esc(q.clientName)}</b><div class="small muted">${q.number} · viewed ${q.views}× · ${fmtDT(q.lastViewedAt)}</div></div><b>${inr(q.total)}</b></div>`).join('')}</div>`
      :`<p class="small muted" style="line-height:1.65">When a client opens your quote 2+ times, they appear here. That is your cue to call — before a competitor does.</p>`}
      <button class="btn block" style="margin-top:14px" onclick="newQuote()">➕ New quotation</button></div>
    <div class="card"><div class="bold">💸 Money</div>
      <div class="totals" style="margin:12px 0 0;max-width:none">
        <div class="line"><span>Accepted value</span><b style="color:var(--text)">${inr(d.acceptedValue)}</b></div>
        <div class="line"><span>Invoiced</span><b style="color:var(--text)">${inr(d.invoicedValue)}</b></div>
        <div class="line"><span>Collected</span><b style="color:var(--green)">${inr(d.paidValue)}</b></div>
        <div class="line"><span>Drafts waiting</span><b style="color:var(--text)">${d.drafts}</b></div>
      </div>
      <div class="chips"><button class="chip" onclick="nav('invoices')">Invoices</button><button class="chip" onclick="nav('pricing')">Upgrade plan</button><button class="chip" onclick="nav('admin')">Owner dashboard</button></div>
    </div>
  </div>
  <h3 style="margin:26px 0 12px">Recent quotes</h3>
  ${d.recent.length?`<div class="list">${d.recent.map(q=>quoteRow(q)).join('')}</div>`
    :`<div class="card empty"><div class="big">🧾</div><h3>No quotes yet — your first one takes 60 seconds</h3><p>Pick a trade template, add rates, send on WhatsApp. We will alert you the moment it opens.</p><button class="btn" onclick="newQuote()">Create my first quote →</button></div>`}`;
}
function quoteRow(q){
  return `<div class="card row-card" style="cursor:pointer" onclick="openQuote('${q.id}')">
    <div><b>${esc(q.clientName)}</b> <span class="muted small">${q.number}</span>
    <div class="small muted" style="margin-top:3px">${q.views?`👀 ${q.views} view${q.views>1?'s':''} · `:''}${fmtDT(q.updatedAt)}</div></div>
    <div style="text-align:right"><b>${inr(q.total)}</b><div style="margin-top:5px">${statusPill(q.status)}</div></div></div>`;
}
function viewQuotes(){
  const filters=[['all','All'],['draft','Drafts'],['sent','Sent'],['viewed','Viewed'],['accepted','Accepted'],['changes_requested','Changes'],['rejected','Declined']];
  let quotes=[...(S.state.quotes||[])];
  if(S.filter!=='all')quotes=quotes.filter(q=>q.status===S.filter);
  if(S.search)quotes=quotes.filter(q=>(q.clientName+' '+q.number+' '+q.title).toLowerCase().includes(S.search.toLowerCase()));
  $('#view').innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
    <h1 style="margin:10px 0">Quotations</h1><button class="btn" onclick="newQuote()">➕ New quote</button></div>
    <input placeholder="🔍 Search client, number…" value="${esc(S.search)}" oninput="S.search=this.value;viewQuotes();const i=document.querySelector('#view input');i.focus();i.setSelectionRange(i.value.length,i.value.length)">
    <div class="chips">${filters.map(f=>`<button class="chip ${S.filter===f[0]?'active':''}" onclick="S.filter='${f[0]}';viewQuotes()">${f[1]}</button>`).join('')}</div>
    ${quotes.length?`<div class="list">${quotes.map(q=>quoteRow({id:q.id,number:q.number,clientName:q.clientName,status:q.status,total:q.totals.total,views:(q.views||[]).length,updatedAt:q.updatedAt})).join('')}</div>`
    :`<div class="card empty"><div class="big">🔍</div><h3>Nothing here yet</h3><p>Create a quote and send it on WhatsApp — tracking starts the moment they open it.</p><button class="btn" onclick="newQuote()">New quotation</button></div>`}`;
}

/* ---------------- Quote builder ---------------- */
let draft=null;
function newQuote(prefill){
  draft=prefill||{id:null,title:'',clientId:'',clientName:'',clientPhone:'',clientEmail:'',discountPct:0,advancePct:50,validTill:new Date(Date.now()+7*86400000).toISOString().slice(0,10),terms:S.state.profile.terms||'',items:[{name:'',desc:'',qty:1,unit:'nos',rate:0,gst:18}]};
  S.view='builder';renderApp();
}
function editQuote(id){
  const q=S.state.quotes.find(x=>x.id===id);if(!q)return;
  draft=JSON.parse(JSON.stringify(q));S.view='builder';renderApp();
}
function draftTotals(){
  let sub=0,gst=0;
  draft.items.forEach(it=>{const b=(+it.qty||0)*(+it.rate||0);sub+=b;gst+=b*(+it.gst||0)/100;});
  const disc=(sub+gst)*(+draft.discountPct||0)/100;
  return {sub,gst,disc,total:sub+gst-disc};
}
function viewBuilder(){
  if(!draft)newQuote();
  const clients=S.state.clients||[],cat=S.state.catalogue||[];
  $('#view').innerHTML=`<h1 style="margin:10px 0 4px">${draft.id?'Edit':'New'} quotation</h1>
  <p class="muted small">Build in 60 seconds. Send on WhatsApp. Get alerted on open.</p>
  <div class="card" style="margin-top:16px">
    <div class="chips"><span class="small muted bold" style="align-self:center">✨ AI draft:</span></div>
    <textarea id="ai-text" rows="2" placeholder="Paste plain text… e.g. Modular kitchen 120 sqft @1850, wardrobe 80 sqft @1450, painting @42"></textarea>
    <button class="btn secondary small" style="margin-top:10px" onclick="aiDraft(this)">✨ Draft items from text</button>
    <div class="form-grid">
      <div><label>Client</label><select id="q-client" onchange="pickClient(this.value)">
        <option value="">— Type new client below —</option>
        ${clients.map(c=>`<option value="${c.id}" ${draft.clientId===c.id?'selected':''}>${esc(c.name)}${c.phone?' · '+esc(c.phone):''}</option>`).join('')}</select></div>
      <div><label>Quote title</label><input id="q-title" value="${esc(draft.title)}" placeholder="2BHK full home interiors"></div>
      <div><label>Client name *</label><input id="q-cname" value="${esc(draft.clientName)}" placeholder="Priya Sharma"></div>
      <div><label>Client WhatsApp number</label><input id="q-cphone" value="${esc(draft.clientPhone)}" placeholder="9876543210" inputmode="tel"></div>
      <div><label>Client email (optional)</label><input id="q-cemail" value="${esc(draft.clientEmail)}" placeholder="priya@email.com"></div>
      <div><label>Valid till</label><input id="q-valid" type="date" value="${esc(draft.validTill||'')}"></div>
    </div>
    <label>Items</label>
    ${cat.length?`<div class="chips">${cat.slice(0,12).map(c=>`<button class="chip" onclick="addFromCatalogue('${c.id}')">+ ${esc(c.name)}</button>`).join('')}</div>`:''}
    <div id="items"></div>
    <button class="btn ghost small" onclick="addItem()">➕ Add item</button>
    <div class="form-grid">
      <div><label>Discount %</label><input id="q-disc" type="number" min="0" max="100" value="${draft.discountPct||0}" oninput="draft.discountPct=this.value;renderTotals()"></div>
      <div><label>Advance % to collect</label><input id="q-adv" type="number" min="0" max="100" value="${draft.advancePct==null?50:draft.advancePct}"></div>
    </div>
    <label>Terms</label><textarea id="q-terms" rows="2">${esc(draft.terms||'')}</textarea>
    <div id="totals" style="margin-top:16px"></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
      <button class="btn secondary" onclick="saveQuote(false,this)">Save draft</button>
      <button class="btn" style="flex:1" onclick="saveQuote(true,this)">💬 Save & send on WhatsApp</button>
    </div>
  </div>`;
  renderItems();
}
function renderItems(){
  $('#items').innerHTML=draft.items.map((it,i)=>`<div class="item-row">
    <div><label>Item</label><input value="${esc(it.name)}" placeholder="Modular kitchen" oninput="draft.items[${i}].name=this.value"></div>
    <div><label>Qty</label><input type="number" value="${it.qty}" oninput="draft.items[${i}].qty=this.value;renderTotals()"></div>
    <div><label>Unit</label><input value="${esc(it.unit)}" oninput="draft.items[${i}].unit=this.value"></div>
    <div><label>Rate ₹</label><input type="number" value="${it.rate}" oninput="draft.items[${i}].rate=this.value;renderTotals()"></div>
    <div><label>GST %</label><input type="number" value="${it.gst}" oninput="draft.items[${i}].gst=this.value;renderTotals()"></div>
    <button class="icon-btn" onclick="draft.items.splice(${i},1);renderItems()" aria-label="Remove">🗑</button>
  </div>`).join('');
  renderTotals();
}
function renderTotals(){
  const t=draftTotals();const el=$('#totals');if(!el)return;
  el.innerHTML=`<div class="totals">
    <div class="line"><span>Subtotal</span><span>${inr2(t.sub)}</span></div>
    <div class="line"><span>GST</span><span>${inr2(t.gst)}</span></div>
    ${t.disc?`<div class="line"><span>Discount</span><span>− ${inr2(t.disc)}</span></div>`:''}
    <div class="grand"><span>Total</span><span>${inr2(t.total)}</span></div></div>`;
}
function addItem(){draft.items.push({name:'',desc:'',qty:1,unit:'nos',rate:0,gst:18});renderItems();}
function addFromCatalogue(id){const c=S.state.catalogue.find(x=>x.id===id);if(!c)return;
  if(draft.items.length===1&&!draft.items[0].name)draft.items=[];
  draft.items.push({name:c.name,desc:c.desc,qty:1,unit:c.unit,rate:c.rate,gst:c.gst});renderItems();toast('Added: '+c.name);}
function pickClient(id){const c=S.state.clients.find(x=>x.id===id);if(!c)return;
  draft.clientId=id;draft.clientName=c.name;draft.clientPhone=c.phone;draft.clientEmail=c.email;
  $('#q-cname').value=c.name;$('#q-cphone').value=c.phone||'';$('#q-cemail').value=c.email||'';}
async function aiDraft(btn){
  const text=$('#ai-text').value.trim();if(!text)return toast('Paste your items first, e.g. “Kitchen 120 sqft @1850”');
  btn.disabled=true;btn.textContent='Drafting…';
  try{const d=await api('/api/ai',{text});
    if(d.items&&d.items.length){draft.items=d.items;if(d.title)$('#q-title').value=d.title;renderItems();toast('✨ Draft ready — check rates and send.');}
    else toast('Could not parse that — add items manually.');
  }catch(e){toast('⚠️ '+e.message);}
  btn.disabled=false;btn.textContent='✨ Draft items from text';
}
function collectDraft(){
  draft.title=$('#q-title').value;draft.clientName=$('#q-cname').value;draft.clientPhone=$('#q-cphone').value;
  draft.clientEmail=$('#q-cemail').value;draft.validTill=$('#q-valid').value;draft.terms=$('#q-terms').value;
  draft.discountPct=+$('#q-disc').value||0;draft.advancePct=+$('#q-adv').value||0;
  draft.items=draft.items.filter(it=>it.name&&it.name.trim());
  return draft;
}
async function saveQuote(send,btn){
  collectDraft();
  if(!draft.clientName.trim())return toast('Add the client name first.');
  if(!draft.items.length)return toast('Add at least one item with a rate.');
  btn.disabled=true;
  try{
    let d;
    if(draft.id){d=await appApi('update-quote',{quote:draft});applyState(d);
      if(send)d=await appApi('quote-status',{id:draft.id,status:'sent'}),applyState(d);
    }else{d=await appApi('create-quote',{quote:{...draft,send}});applyState(d);}
    const q=d.quote||S.state.quotes.find(x=>x.id===draft.id);
    draft=null;
    toast(send?'✅ Quote ready to send':'💾 Draft saved');
    openQuote(q.id);
    if(send)shareWhatsApp(q.id);
  }catch(e){toast('⚠️ '+e.message);btn.disabled=false;}
}
function quoteLink(q){return location.origin+'/q/'+q.token;}
function shareWhatsApp(id){
  const q=S.state.quotes.find(x=>x.id===id);if(!q)return;
  const biz=S.state.profile.businessName||'us';
  const msg=`Hi ${(q.clientName||'').split(' ')[0]} 🙏 Your quotation from ${biz} is ready.\n\n${q.title||'Quotation'} — ${inr(q.totals.total)}\nValid till ${fmtDate(q.validTill)}. Tap to view, accept & pay advance:\n${quoteLink(q)}`;
  const phone=String(q.clientPhone||'').replace(/\D/g,'');
  const url=phone?`https://wa.me/${phone.length===10?'91'+phone:phone}?text=${encodeURIComponent(msg)}`:`https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url,'_blank');
}
function openQuote(id){S.currentQuote=id;S.view='quote';renderApp();window.scrollTo(0,0);}
function viewQuoteDetail(){
  const q=S.state.quotes.find(x=>x.id===S.currentQuote);
  if(!q){$('#view').innerHTML='<div class="card empty"><h3>Quote not found</h3></div>';return;}
  const link=quoteLink(q);
  $('#view').innerHTML=`<button class="btn ghost small" onclick="nav('quotes')">← All quotes</button>
  <div class="card" style="margin-top:14px">
    <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div><h1 style="margin:0;font-size:26px">${esc(q.title||'Quotation')}</h1>
      <div class="muted small" style="margin-top:5px">${q.number} · ${esc(q.clientName)}${q.clientPhone?' · '+esc(q.clientPhone):''} · valid till ${fmtDate(q.validTill)}</div></div>
      <div style="text-align:right"><div style="font-size:26px;font-weight:900">${inr(q.totals.total)}</div>${statusPill(q.status)}</div>
    </div>
    <div class="chips" style="margin-top:16px">
      <button class="chip" onclick="shareWhatsApp('${q.id}')">💬 WhatsApp</button>
      <button class="chip" onclick="navigator.clipboard.writeText('${link}');toast('🔗 Link copied')">🔗 Copy link</button>
      <a class="chip" href="${link}" target="_blank" rel="noopener">👁 Preview</a>
      <button class="chip" onclick="window.print()">🖨 PDF / Print</button>
      ${!['accepted','rejected'].includes(q.status)?`<button class="chip" onclick="editQuote('${q.id}')">✏️ Edit</button>`:''}
      <button class="chip" onclick="dupQuote('${q.id}')">⧉ Duplicate</button>
      ${q.status==='draft'?`<button class="chip" onclick="markSent('${q.id}')">📤 Mark sent</button>`:''}
      ${q.status==='accepted'?`<button class="chip" onclick="makeInvoice('${q.id}')">🧾 Create GST invoice</button>
      <button class="chip" onclick="payLink('${q.id}',this)">💸 Advance payment link</button>`:''}
      <button class="chip" onclick="delQuote('${q.id}')">🗑 Delete</button>
    </div>
    ${q.paymentLink?`<p class="small">💸 Payment link: <a href="${esc(q.paymentLink)}" target="_blank" rel="noopener">${esc(q.paymentLink)}</a></p>`:''}
    <table class="quote-items"><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">GST</th><th class="r">Amount</th></tr>
    ${q.totals.lines.map(l=>`<tr><td><b>${esc(l.name)}</b>${l.desc?`<div class="small muted">${esc(l.desc)}</div>`:''}</td><td class="r">${l.qty} ${esc(l.unit)}</td><td class="r">${inr(l.rate)}</td><td class="r">${l.gst}%</td><td class="r"><b>${inr(l.total)}</b></td></tr>`).join('')}
    </table>
    <div class="totals"><div class="line"><span>Subtotal</span><span>${inr2(q.totals.subtotal)}</span></div>
    <div class="line"><span>GST</span><span>${inr2(q.totals.gstTotal)}</span></div>
    ${q.totals.discount?`<div class="line"><span>Discount</span><span>− ${inr2(q.totals.discount)}</span></div>`:''}
    <div class="grand"><span>Total</span><span>${inr2(q.totals.total)}</span></div>
    <div class="line"><span>Advance (${q.advancePct}%)</span><span>${inr(q.totals.total*q.advancePct/100)}</span></div></div>
    ${q.terms?`<p class="small muted" style="line-height:1.65;margin-top:16px"><b style="color:var(--text)">Terms:</b> ${esc(q.terms)}</p>`:''}
  </div>
  <div class="grid2" style="margin-top:18px">
    <div class="card"><div class="bold">👀 Tracking</div>
      ${(q.views||[]).length?`<p class="small muted">Opened ${q.views.length} time(s). Last: ${fmtDT(q.lastViewedAt)}</p>
      <div class="list">${[...q.views].reverse().slice(0,6).map(v=>`<div class="small">👀 ${fmtDT(v.at)} · ${esc(v.device)}</div>`).join('')}</div>`
      :'<p class="small muted" style="line-height:1.65">Not opened yet. The moment your client opens the link, you get an alert here and by push notification.</p>'}
      <div class="chips"><button class="chip" onclick="followup('${q.id}',1)">Day 1 follow-up</button>
      <button class="chip" onclick="followup('${q.id}',3)">Day 3</button><button class="chip" onclick="followup('${q.id}',7)">Day 7</button></div>
      <p class="small muted">Follow-ups sent: ${(q.followupsSent||[]).length?(q.followupsSent).map(d=>'Day '+d).join(', '):'none yet'}</p></div>
    <div class="card"><div class="bold">🕘 Activity</div><div class="timeline" style="margin-top:16px">
      ${[...(q.events||[])].reverse().map(e=>`<div class="ev"><b class="small">${esc(e.type.replace(/_/g,' '))}</b><div class="small muted">${fmtDT(e.at)}${e.message?' · “'+esc(e.message)+'”':''}</div></div>`).join('')}
    </div></div>
  </div>`;
}
async function markSent(id){applyState(await appApi('quote-status',{id,status:'sent'}));renderApp();toast('📤 Marked as sent');}
async function dupQuote(id){try{const d=await appApi('duplicate-quote',{id});applyState(d);openQuote(d.quote.id);toast('⧉ Duplicated as draft');}catch(e){toast('⚠️ '+e.message);}}
async function delQuote(id){if(!confirm('Delete this quote?'))return;applyState(await appApi('delete-quote',{id}));nav('quotes');toast('🗑 Deleted');}
async function makeInvoice(id){try{const d=await appApi('create-invoice',{quoteId:id});applyState(d);nav('invoices');toast('🧾 Invoice '+d.invoice.number+' created');}catch(e){toast('⚠️ '+e.message);}}
async function payLink(id,btn){btn.disabled=true;try{const d=await api('/api/razorpay',{action:'create-payment-link',quoteId:id});
  await loadApp();openQuote(id);toast('💸 Payment link ready: '+inr(d.amount));navigator.clipboard&&navigator.clipboard.writeText(d.paymentLink);
 }catch(e){toast('⚠️ '+e.message);btn.disabled=false;}}
async function followup(id,day){
  const q=S.state.quotes.find(x=>x.id===id);const biz=S.state.profile.businessName||'us';
  const name=(q.clientName||'there').split(' ')[0],link=quoteLink(q);
  const msgs={1:`Hi ${name}, just checking you received quotation ${q.number} from ${biz}. Happy to explain any line item. View here: ${link}`,
    3:`Hi ${name}, a gentle reminder on quotation ${q.number}. We can adjust scope or payment terms to fit your budget — tell me what works. ${link}`,
    7:`Hi ${name}, quotation ${q.number} is valid till ${fmtDate(q.validTill)}. Shall I block your slot this week? Accept in one tap: ${link}`};
  const phone=String(q.clientPhone||'').replace(/\D/g,'');
  window.open(phone?`https://wa.me/${phone.length===10?'91'+phone:phone}?text=${encodeURIComponent(msgs[day])}`:`https://wa.me/?text=${encodeURIComponent(msgs[day])}`,'_blank');
  applyState(await appApi('mark-followup',{id,day}));renderApp();
}

/* ---------------- Clients / catalogue / invoices ---------------- */
function viewClients(){
  const clients=S.state.clients||[];
  $('#view').innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
    <h1 style="margin:10px 0">Clients</h1><div style="display:flex;gap:8px"><button class="btn secondary small" onclick="importClients()">⬆ Import CSV</button>
    <button class="btn small" onclick="clientForm()">➕ Add client</button></div></div>
    ${clients.length?`<div class="list">${clients.map(c=>{const qs=S.state.quotes.filter(q=>q.clientId===c.id||q.clientName===c.name);
      return `<div class="card row-card"><div><b>${esc(c.name)}</b><div class="small muted">${esc(c.phone||'')}${c.city?' · '+esc(c.city):''} · ${qs.length} quote(s)</div></div>
      <div style="display:flex;gap:8px"><button class="btn ghost small" onclick="clientForm('${c.id}')">Edit</button>
      <button class="btn small" onclick="quoteForClient('${c.id}')">Quote</button></div></div>`;}).join('')}</div>`
    :`<div class="card empty"><div class="big">👥</div><h3>Your client list lives here</h3><p>Add clients once, quote them in seconds forever. Import from CSV if you have a list.</p><button class="btn" onclick="clientForm()">Add first client</button></div>`}`;
}
function quoteForClient(id){const c=S.state.clients.find(x=>x.id===id);newQuote({id:null,title:'',clientId:id,clientName:c.name,clientPhone:c.phone,clientEmail:c.email,discountPct:0,advancePct:50,validTill:new Date(Date.now()+7*86400000).toISOString().slice(0,10),terms:S.state.profile.terms||'',items:[{name:'',desc:'',qty:1,unit:'nos',rate:0,gst:18}]});}
function clientForm(id){
  const c=id?S.state.clients.find(x=>x.id===id):{name:'',phone:'',email:'',city:'',notes:''};
  modal(`<h2 style="margin-top:0">${id?'Edit':'Add'} client</h2>
  <label>Name *</label><input id="c-name" value="${esc(c.name)}">
  <div class="form-grid"><div><label>WhatsApp number</label><input id="c-phone" value="${esc(c.phone)}" inputmode="tel"></div>
  <div><label>City</label><input id="c-city" value="${esc(c.city)}"></div></div>
  <label>Email</label><input id="c-email" value="${esc(c.email)}">
  <label>Notes</label><textarea id="c-notes" rows="2">${esc(c.notes||'')}</textarea>
  <div style="display:flex;gap:10px;margin-top:20px">${id?`<button class="btn danger" onclick="delClient('${id}')">Delete</button>`:''}
  <button class="btn" style="flex:1" onclick="saveClient('${id||''}')">Save client</button></div>`);
}
async function saveClient(id){
  try{applyState(await appApi('save-client',{client:{id:id||undefined,name:$('#c-name').value,phone:$('#c-phone').value,email:$('#c-email').value,city:$('#c-city').value,notes:$('#c-notes').value}}));
  closeModal();renderApp();toast('✅ Client saved');}catch(e){toast('⚠️ '+e.message);}
}
async function delClient(id){applyState(await appApi('delete-client',{id}));closeModal();renderApp();}
function importClients(){
  modal(`<h2 style="margin-top:0">Import clients (CSV)</h2><p class="small muted" style="line-height:1.65">Paste rows: <b>name, phone, email, city</b> — one client per line. Header row is fine.</p>
  <textarea id="csv" rows="8" placeholder="Priya Sharma, 9876543210, priya@email.com, Pune"></textarea>
  <button class="btn block" style="margin-top:16px" onclick="doImport()">Import</button>`);
}
async function doImport(){
  const rows=$('#csv').value.split('\n').map(l=>l.trim()).filter(Boolean)
    .filter(l=>!/^name\s*,/i.test(l)).map(l=>{const p=l.split(',').map(s=>s.trim());return{name:p[0],phone:p[1]||'',email:p[2]||'',city:p[3]||''};});
  try{const d=await appApi('import-clients',{clients:rows});applyState(d);closeModal();renderApp();toast(`⬆ Imported ${d.added} client(s)`);}catch(e){toast('⚠️ '+e.message);}
}
function viewCatalogue(){
  const cat=S.state.catalogue||[];
  $('#view').innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
    <h1 style="margin:10px 0">Rate card</h1><button class="btn small" onclick="catForm()">➕ Add item</button></div>
    <p class="muted small">Your price list. Tap items into a quote in seconds — consistent rates, no mental maths.</p>
    <div class="chips"><span class="small muted bold" style="align-self:center">Load trade template:</span>
    ${Object.entries(S.templates).map(([k,v])=>`<button class="chip" onclick="seedTemplate('${k}')">${esc(v)}</button>`).join('')}</div>
    ${cat.length?`<div class="list">${cat.map(c=>`<div class="card row-card"><div><b>${esc(c.name)}</b><div class="small muted">${esc(c.desc||'')}</div></div>
      <div style="text-align:right"><b>${inr(c.rate)}</b><span class="muted small"> /${esc(c.unit)} · GST ${c.gst}%</span>
      <div><button class="btn ghost small" onclick="catForm('${c.id}')">Edit</button></div></div></div>`).join('')}</div>`
    :`<div class="card empty"><div class="big">🏷️</div><h3>No rate card yet</h3><p>Load your trade template above, then adjust rates to yours. Quotes become 60-second jobs.</p></div>`}`;
}
async function seedTemplate(trade){try{const d=await appApi('seed-template',{trade});applyState(d);renderApp();toast(`🏷️ Added ${d.added} template item(s) — edit rates to yours.`);}catch(e){toast('⚠️ '+e.message);}}
function catForm(id){
  const c=id?S.state.catalogue.find(x=>x.id===id):{name:'',desc:'',unit:'nos',rate:0,gst:18};
  modal(`<h2 style="margin-top:0">${id?'Edit':'Add'} rate-card item</h2>
  <label>Item name *</label><input id="k-name" value="${esc(c.name)}">
  <label>Description</label><input id="k-desc" value="${esc(c.desc||'')}">
  <div class="form-grid"><div><label>Rate ₹</label><input id="k-rate" type="number" value="${c.rate}"></div>
  <div><label>Unit</label><input id="k-unit" value="${esc(c.unit)}" placeholder="sqft / nos / month"></div>
  <div><label>GST %</label><input id="k-gst" type="number" value="${c.gst}"></div></div>
  <div style="display:flex;gap:10px;margin-top:20px">${id?`<button class="btn danger" onclick="delCat('${id}')">Delete</button>`:''}
  <button class="btn" style="flex:1" onclick="saveCat('${id||''}')">Save item</button></div>`);
}
async function saveCat(id){try{applyState(await appApi('save-catalogue',{item:{id:id||undefined,name:$('#k-name').value,desc:$('#k-desc').value,rate:+$('#k-rate').value,unit:$('#k-unit').value,gst:+$('#k-gst').value}}));closeModal();renderApp();toast('✅ Saved to rate card');}catch(e){toast('⚠️ '+e.message);}}
async function delCat(id){applyState(await appApi('delete-catalogue',{id}));closeModal();renderApp();}
function viewInvoices(){
  const invs=S.state.invoices||[];
  $('#view').innerHTML=`<h1 style="margin:10px 0">GST Invoices</h1>
  ${invs.length?`<div class="list">${invs.map(i=>`<div class="card row-card"><div><b>${i.number}</b> · ${esc(i.clientName)}
    <div class="small muted">From ${i.quoteNumber} · ${fmtDate(i.createdAt)}</div></div>
    <div style="text-align:right"><b>${inr(i.totals.total)}</b><div style="margin:5px 0">${statusPill(i.status)}</div>
    <div style="display:flex;gap:6px;justify-content:flex-end"><button class="btn ghost small" onclick="printInvoice('${i.id}')">🖨 PDF</button>
    ${i.status!=='paid'?`<button class="btn small" onclick="invPaid('${i.id}')">Mark paid</button>`:''}</div></div></div>`).join('')}</div>`
  :`<div class="card empty"><div class="big">💸</div><h3>No invoices yet</h3><p>When a client accepts a quote, convert it to a GST invoice in one tap from the quote page.</p><button class="btn" onclick="nav('quotes')">See quotes</button></div>`}`;
}
async function invPaid(id){applyState(await appApi('invoice-status',{id,status:'paid'}));renderApp();confetti();toast('✅ Marked paid. Money in!');}
function printInvoice(id){
  const i=S.state.invoices.find(x=>x.id===id),p=S.state.profile;
  modal(`<div id="print-doc"><div class="quote-head"><div><h2 style="margin:0">${esc(p.businessName||'Invoice')}</h2>
  <div class="small muted">${esc(p.address||'')} ${esc(p.city||'')}${p.gstin?'<br>GSTIN: '+esc(p.gstin):''}${p.phone?'<br>'+esc(p.phone):''}</div></div>
  <div style="text-align:right"><div class="bold">TAX INVOICE</div><div class="small muted">${i.number}<br>${fmtDate(i.createdAt)}</div></div></div>
  <p class="small"><b>Billed to:</b> ${esc(i.clientName)}</p>
  <table class="quote-items"><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">GST</th><th class="r">Amount</th></tr>
  ${i.items.map(l=>`<tr><td><b>${esc(l.name)}</b></td><td class="r">${l.qty} ${esc(l.unit)}</td><td class="r">${inr(l.rate)}</td><td class="r">${l.gst}%</td><td class="r"><b>${inr(l.total)}</b></td></tr>`).join('')}</table>
  <div class="totals"><div class="line"><span>Subtotal</span><span>${inr2(i.totals.subtotal)}</span></div>
  <div class="line"><span>GST</span><span>${inr2(i.totals.gstTotal)}</span></div>
  <div class="grand"><span>Total</span><span>${inr2(i.totals.total)}</span></div></div>
  ${p.upiId?`<p class="small">Pay by UPI: <b>${esc(p.upiId)}</b></p>`:''}${p.bankDetails?`<p class="small muted">${esc(p.bankDetails)}</p>`:''}</div>
  <button class="btn block no-print" style="margin-top:18px" onclick="window.print()">🖨 Download / Print PDF</button>`);
}
function viewAlerts(){
  const list=S.state.notifications||[];
  $('#view').innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
  <h1 style="margin:10px 0">Alerts</h1><div style="display:flex;gap:8px">
  <button class="btn secondary small" onclick="enablePush(this)">🔔 Enable push alerts</button>
  <button class="btn ghost small" onclick="markRead()">Mark all read</button></div></div>
  ${list.length?`<div class="list">${list.map(n=>`<div class="card row-card" style="${n.read?'opacity:.65':''}"><div>
    <b>${esc(n.title)}</b><div class="small muted" style="margin-top:3px;line-height:1.55">${esc(n.body)}</div>
    <div class="small muted">${fmtDT(n.at)}</div></div>
    <div style="display:flex;flex-direction:column;gap:6px">${n.whatsapp?`<a class="btn small" href="${n.whatsapp}" target="_blank" rel="noopener">💬 Send</a>`:''}
    ${n.quoteId?`<button class="btn ghost small" onclick="openQuote('${n.quoteId}')">Open quote</button>`:''}</div></div>`).join('')}</div>`
  :`<div class="card empty"><div class="big">🔔</div><h3>No alerts yet</h3><p>Quote opens, acceptances and follow-up reminders land here — and as push notifications if you enable them.</p></div>`}`;
}
async function markRead(){applyState(await appApi('mark-notifications-read'));renderApp();}
async function enablePush(btn){
  try{
    if(!('serviceWorker' in navigator)||!('PushManager' in window))return toast('Push needs the installed app (Add to Home Screen) on iPhone.');
    const cfg=S.config||await api('/api/config');S.config=cfg;
    if(!cfg.vapidPublicKey)return toast('Push is being set up on the server.');
    const reg=await navigator.serviceWorker.register('/sw.js');
    const perm=await Notification.requestPermission();
    if(perm!=='granted')return toast('Notification permission denied in browser settings.');
    const key=Uint8Array.from(atob(cfg.vapidPublicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
    await api('/api/push',{action:'subscribe',subscription:sub.toJSON()});
    await api('/api/push',{action:'test'});
    toast('🔔 Push alerts on — test sent!');
  }catch(e){toast('⚠️ '+e.message);}
}

/* ---------------- Settings / pricing / admin ---------------- */
function viewSettings(){
  const p=S.state.profile;
  $('#view').innerHTML=`<h1 style="margin:10px 0">Business settings</h1>
  <div class="card">
    <div style="display:flex;gap:16px;align-items:center">${p.logo?`<img src="${p.logo}" alt="logo" style="width:64px;height:64px;border-radius:16px;object-fit:cover">`:logo(64)}
    <div><b>Business logo</b><div class="small muted">Shown on every quote page.</div>
    <input type="file" accept="image/*" style="margin-top:8px" onchange="uploadLogo(this)"></div></div>
    <div class="form-grid">
      <div><label>Business name *</label><input id="p-biz" value="${esc(p.businessName)}" placeholder="Sharma Interiors"></div>
      <div><label>Owner name</label><input id="p-owner" value="${esc(p.ownerName)}"></div>
      <div><label>Phone / WhatsApp</label><input id="p-phone" value="${esc(p.phone)}" inputmode="tel"></div>
      <div><label>Business email</label><input id="p-email" value="${esc(p.email)}"></div>
      <div><label>GSTIN</label><input id="p-gstin" value="${esc(p.gstin)}" placeholder="27ABCDE1234F1Z5"></div>
      <div><label>City</label><input id="p-city" value="${esc(p.city)}" placeholder="Wagholi, Pune"></div>
      <div><label>Trade</label><select id="p-trade">${Object.entries(S.templates).map(([k,v])=>`<option value="${k}" ${p.trade===k?'selected':''}>${esc(v)}</option>`).join('')}</select></div>
      <div><label>UPI ID (free advance collection)</label><input id="p-upi" value="${esc(p.upiId)}" placeholder="yourname@okhdfcbank"></div>
    </div>
    <label>Address</label><input id="p-address" value="${esc(p.address)}">
    <label>Bank details (shown on invoice)</label><textarea id="p-bank" rows="2">${esc(p.bankDetails||'')}</textarea>
    <label>Default terms</label><textarea id="p-terms" rows="2">${esc(p.terms||'')}</textarea>
    <button class="btn block" style="margin-top:18px" onclick="saveProfile(this)">Save business profile</button>
  </div>
  <div class="card" style="margin-top:18px"><div class="bold">Account</div>
    <p class="small muted">${esc(S.user.name)} · ${esc(S.user.email)} · Plan: <b style="color:var(--text)">${esc((S.plan||{}).name||'Free')}</b></p>
    <div class="chips"><button class="chip" onclick="nav('pricing')">💳 Plans & upgrade</button>
    <button class="chip" onclick="nav('admin')">📊 Owner dashboard</button>
    <button class="chip" onclick="enablePush(this)">🔔 Push alerts</button>
    <button class="chip" onclick="logout()">Log out</button></div></div>`;
}
function uploadLogo(input){
  const f=input.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=async()=>{try{applyState(await appApi('save-profile',{profile:{...S.state.profile,logo:r.result}}));renderApp();toast('🖼 Logo updated');}catch(e){toast('⚠️ '+e.message);}};
  r.readAsDataURL(f);
}
async function saveProfile(btn){
  btn.disabled=true;
  try{applyState(await appApi('save-profile',{profile:{businessName:$('#p-biz').value,ownerName:$('#p-owner').value,phone:$('#p-phone').value,
    email:$('#p-email').value,gstin:$('#p-gstin').value,city:$('#p-city').value,trade:$('#p-trade').value,upiId:$('#p-upi').value,
    address:$('#p-address').value,bankDetails:$('#p-bank').value,terms:$('#p-terms').value,logo:S.state.profile.logo}}));
  toast('✅ Business profile saved');nav('home');}catch(e){toast('⚠️ '+e.message);btn.disabled=false;}
}
function viewPricing(){
  const plans=S.plans||{};
  $('#view').innerHTML=`<h1 style="margin:10px 0 4px">Plans</h1><p class="muted">One won job pays for years. Current plan: <b style="color:var(--text)">${esc((S.plan||{}).name||'Free')}</b></p>
  <div class="grid3" style="margin-top:20px">${Object.values(plans).map(p=>`<div class="card price-card ${p.name==='Pro'?'pop':''}">
    <h3>${p.name}</h3><div class="price">${p.monthly?'₹'+p.monthly.toLocaleString('en-IN'):'₹0'}<small> /month</small></div>
    ${p.yearly?`<div class="small muted">or ₹${p.yearly.toLocaleString('en-IN')}/year</div>`:''}
    <ul>${(p.features||[]).map(f=>`<li>${esc(f)}</li>`).join('')}</ul>
    ${S.user.plan===p.id?'<button class="btn secondary block" disabled>Current plan</button>'
      :p.monthly?`<button class="btn block" onclick="upgrade('${p.id}','monthly',this)">Upgrade monthly</button>
      <button class="btn ghost block" style="margin-top:8px" onclick="upgrade('${p.id}','yearly',this)">Upgrade yearly — save 17%</button>`
      :'<button class="btn secondary block" disabled>Included</button>'}
  </div>`).join('')}</div>
  <p class="small muted" style="margin-top:16px">Payments by UPI/card via Razorpay. Cancel anytime; your quotes and data stay yours.</p>`;
}
async function upgrade(plan,cycle,btn){
  btn.disabled=true;btn.textContent='Opening checkout…';
  try{
    const d=await api('/api/razorpay',{action:'create-subscription',plan,cycle});
    if(!window.Razorpay)throw new Error('Checkout loading — try again in a second.');
    const rzp=new Razorpay({key:d.keyId,subscription_id:d.subscriptionId,name:'SendQuote',
      description:plan==='pro'?'SendQuote Pro':'SendQuote Business',
      handler:async resp=>{
        try{await api('/api/razorpay',{action:'verify',plan,...resp});await loadApp();nav('pricing');confetti();toast('🎉 Upgraded! Unlimited quotes unlocked.');}
        catch(e){toast('⚠️ Payment done but verification failed — contact support.');}
      }});
    rzp.open();
  }catch(e){
    if(/being set up|not_configured/.test(e.message)){
      await appApi('join-waitlist',{plan}).catch(()=>{});
      modal(`<div style="text-align:center"><div style="font-size:44px">🚀</div><h2>You're on the ${plan} waitlist</h2>
      <p class="muted small" style="line-height:1.65">Payments are being switched on. Founding users get locked-in pricing — we will email you the moment checkout opens.</p>
      <button class="btn block" onclick="closeModal()">Done</button></div>`);
    }else toast('⚠️ '+e.message);
  }
  btn.disabled=false;renderApp();
}
async function viewAdmin(){
  $('#view').innerHTML='<div class="card empty"><div class="big">📊</div><h3>Loading owner dashboard…</h3></div>';
  try{
    const d=await api('/api/admin');const m=d.metrics;
    $('#view').innerHTML=`<h1 style="margin:10px 0 4px">📊 Owner dashboard</h1>
    <p class="muted small">SendQuote business health — only visible to admin emails.</p>
    <div class="stats">
      <div class="card stat"><div class="num">${inr(m.mrr)}</div><div class="lbl">MRR · ARR ${inr(m.arr)}</div></div>
      <div class="card stat"><div class="num">${m.users}</div><div class="lbl">Signups · ${m.active7} active (7d)</div></div>
      <div class="card stat"><div class="num">${m.quotes}</div><div class="lbl">Quotes · ${m.viewRate}% opened · ${m.acceptRate}% accepted</div></div>
      <div class="card stat"><div class="num">${inr(m.pipelineValue)}</div><div class="lbl">Platform pipeline · ${inr(m.acceptedValue)} accepted</div></div>
    </div>
    <div class="grid2">
      <div class="card"><div class="bold">Signups — last 14 days</div>${barChart(m.signupsSeries)}</div>
      <div class="card"><div class="bold">Quotes created — last 14 days</div>${barChart(m.quotesSeries,'linear-gradient(180deg,var(--sky),#0369a1)')}</div>
      <div class="card"><div class="bold">Conversion funnel</div>
        ${m.funnel.map(f=>{const max=Math.max(1,m.funnel[0].value);return `<div style="margin-top:14px"><div class="small" style="display:flex;justify-content:space-between"><span>${f.label}</span><b>${f.value}</b></div>
        <div style="height:12px;background:var(--card2);border-radius:99px;margin-top:6px"><div style="height:100%;width:${f.value/max*100}%;background:linear-gradient(90deg,var(--green),var(--sky));border-radius:99px"></div></div></div>`;}).join('')}
        <p class="small muted" style="margin-top:14px">Plan mix — Free ${m.planMix.free||0} · Pro ${m.planMix.pro||0} · Business ${m.planMix.business||0} · Waitlist ${m.waitlist}</p></div>
      <div class="card"><div class="bold">Recent activity</div><div class="list" style="margin-top:12px">
        ${m.recent.slice(0,10).map(r=>`<div class="small">${r.type==='signup'?'🆕':'🧾'} <b>${esc(r.text)}</b><div class="muted">${esc(r.business||'')} · ${fmtDT(r.at)}</div></div>`).join('')||'<p class="small muted">No activity yet.</p>'}</div></div>
    </div>
    <div class="card" style="margin-top:18px;overflow-x:auto"><div class="bold">Users</div>
      <table class="compare"><tr><th>Business</th><th>Email</th><th>Plan</th><th>Quotes</th><th>Joined</th></tr>
      ${m.userList.map(u=>`<tr><td>${esc(u.business||u.name||'—')}</td><td class="muted">${esc(u.email)}</td><td>${esc(u.plan)}</td><td>${u.quotes}</td><td class="muted">${fmtDate(u.joined)}</td></tr>`).join('')}</table></div>`;
  }catch(e){
    $('#view').innerHTML=`<div class="card empty"><div class="big">🔐</div><h3>Owner dashboard is locked</h3>
    <p style="line-height:1.65">${esc(e.message)}<br><br>Owner setup: in Vercel → Project → Settings → Environment Variables, add <b>ADMIN_EMAILS</b> = your login email, redeploy, then open this page again.</p>
    <button class="btn" onclick="nav('home')">Back to my dashboard</button></div>`;
  }
}

/* ---------------- Public quote page ---------------- */
async function publicQuotePage(token){
  $('#root').innerHTML='<div class="quote-doc"><div class="card empty"><div class="big">🧾</div><h3>Loading your quotation…</h3></div></div>';
  try{
    const d=await api('/api/public?token='+encodeURIComponent(token));
    const q=d.quote,b=q.business;
    const device=/iPhone|iPad/.test(navigator.userAgent)?'iPhone':/Android/.test(navigator.userAgent)?'Android phone':'Computer';
    api('/api/public',{token,action:'view',device}).catch(()=>{});
    const advance=Math.round(q.totals.total*(q.advancePct||50)/100);
    $('#root').innerHTML=`<div class="quote-doc">
      <div style="text-align:center;margin-bottom:18px"><a class="logo" href="/" style="justify-content:center">${logo(30)} SendQuote</a></div>
      <div class="card">
        <div class="quote-head"><div>
          ${b.logo?`<img src="${b.logo}" alt="${esc(b.name||'Business')} logo" style="width:64px;height:64px;border-radius:16px;object-fit:cover;margin-bottom:10px">`:''}
          <h1 style="margin:0;font-size:28px">${esc(b.name||'Quotation')}</h1>
          <div class="small muted" style="line-height:1.7">${b.owner?esc(b.owner)+'<br>':''}${b.city?esc(b.city)+'<br>':''}${b.phone?'📞 '+esc(b.phone)+'<br>':''}${b.gstin?'GSTIN: '+esc(b.gstin):''}</div></div>
          <div style="text-align:right"><span class="pill sky">QUOTATION ${q.number}</span>
          <div class="small muted" style="margin-top:8px">${fmtDate(q.createdAt)}<br>Valid till <b style="color:var(--text)">${fmtDate(q.validTill)}</b></div>
          <div style="margin-top:8px">${statusPill(q.status)}</div></div></div>
        <p style="margin:20px 0 4px">Prepared for <b>${esc(q.clientName)}</b></p>
        ${q.title?`<h2 style="margin:4px 0 10px;font-size:22px">${esc(q.title)}</h2>`:''}
        <table class="quote-items"><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr>
        ${q.items.map(l=>`<tr><td><b>${esc(l.name)}</b>${l.desc?`<div class="small muted">${esc(l.desc)}</div>`:''}</td>
          <td class="r">${l.qty} ${esc(l.unit)}</td><td class="r">${inr(l.rate)}</td><td class="r"><b>${inr(l.total)}</b><div class="small muted">incl. ${l.gst}% GST</div></td></tr>`).join('')}
        </table>
        <div class="totals"><div class="line"><span>Subtotal</span><span>${inr2(q.totals.subtotal)}</span></div>
        <div class="line"><span>GST</span><span>${inr2(q.totals.gstTotal)}</span></div>
        ${q.totals.discount?`<div class="line"><span>Discount</span><span>− ${inr2(q.totals.discount)}</span></div>`:''}
        <div class="grand"><span>Total</span><span>${inr2(q.totals.total)}</span></div>
        <div class="line"><span>Advance to start (${q.advancePct}%)</span><b style="color:var(--green)">${inr(advance)}</b></div></div>
        ${q.terms?`<p class="small muted" style="line-height:1.7;margin-top:18px"><b style="color:var(--text)">Terms:</b> ${esc(q.terms)}</p>`:''}
        <div class="chips no-print"><button class="chip" onclick="window.print()">🖨 Download PDF</button>
        ${b.phone?`<a class="chip" href="https://wa.me/${String(b.phone).replace(/\D/g,'').replace(/^(\d{10})$/,'91$1')}?text=${encodeURIComponent('Hi, about quotation '+q.number+'…')}" target="_blank" rel="noopener">💬 Ask a question</a>`:''}</div>
      </div>
      <div id="respond"></div>
      <p class="small muted" style="text-align:center;margin-top:22px">Powered by <a href="/">SendQuote</a> — quotations that close. ${q.plan==='free'?'Send your own free at sendquote.in':''}</p>
    </div>`;
    renderRespond(token,q,advance);
  }catch(e){
    $('#root').innerHTML=`<div class="quote-doc"><div class="card empty"><div class="big">🔍</div><h3>Quotation not found</h3>
    <p>This link may have expired or been deleted. Ask the business to resend it.</p><a class="btn" href="/">Go to SendQuote</a></div></div>`;
  }
}
function renderRespond(token,q,advance){
  const el=$('#respond');if(!el)return;
  if(q.status==='accepted'){
    el.innerHTML=`<div class="card" style="margin-top:18px;text-align:center;border-color:var(--green)">
      <div style="font-size:44px">🎉</div><h2 style="margin:8px 0">Quotation accepted</h2>
      <p class="muted small">Advance to pay: <b style="color:var(--text)">${inr(advance)}</b></p>
      ${q.paymentLink?`<a class="btn block" href="${esc(q.paymentLink)}">💸 Pay advance now</a>`
        :q.business.upiId?`<a class="btn block" href="upi://pay?pa=${encodeURIComponent(q.business.upiId)}&pn=${encodeURIComponent(q.business.name||'Business')}&am=${advance}&cu=INR&tn=${encodeURIComponent('Advance '+q.number)}">💸 Pay ${inr(advance)} by UPI</a>
        <p class="small muted">UPI ID: ${esc(q.business.upiId)}</p>`
        :'<p class="small muted">The business will share payment details on WhatsApp.</p>'}
    </div>`;return;
  }
  if(q.status==='rejected'){el.innerHTML='<div class="card empty" style="margin-top:18px"><h3>Quotation declined</h3><p>Changed your mind? Message the business on WhatsApp.</p></div>';return;}
  el.innerHTML=`<div class="accept-bar no-print">
    <button class="btn secondary" onclick="respondQuote('${token}','changes')">✏️ Request changes</button>
    <button class="btn" onclick="respondQuote('${token}','accept')">✅ Accept quotation</button></div>
    <div style="text-align:center;margin-top:10px"><a href="#" class="small muted" onclick="respondQuote('${token}','reject');return false">Not interested</a></div>`;
}
async function respondQuote(token,action){
  if(action==='changes'||action==='reject'){
    modal(`<h2 style="margin-top:0">${action==='changes'?'What should change?':'Tell them why (optional)'}</h2>
    <textarea id="resp-msg" rows="3" placeholder="${action==='changes'?'e.g. Reduce kitchen size, add wardrobe…':'e.g. Budget is lower right now'}"></textarea>
    <button class="btn block" style="margin-top:16px" onclick="sendRespond('${token}','${action}')">Send</button>`);
    return;
  }
  sendRespond(token,action);
}
async function sendRespond(token,action){
  const msg=($('#resp-msg')||{}).value||'';
  closeModal();
  try{
    const d=await api('/api/public',{token,action,message:msg});
    if(action==='accept'){confetti();toast('🎉 Accepted! The business has been notified.');}
    else toast('✅ Sent to the business.');
    publicQuotePage(token);
  }catch(e){toast('⚠️ '+e.message);}
}

/* ---------------- Boot ---------------- */
async function boot(){
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
  try{S.config=await api('/api/config');if(S.config.plans)S.plans=S.config.plans;}catch(e){}
  const m=location.pathname.match(/^\/q\/(.+)$/);
  if(m)return publicQuotePage(decodeURIComponent(m[1]));
  try{await loadApp();}
  catch(e){landing();}
}
boot();
