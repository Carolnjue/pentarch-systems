/* Pentarch Assist — application */
(function(){
const KEY='pentarch-assist-v2'; const E=window.PAEngine; const DAY=86400000;
let S; const A=window.PA={};
const load=()=>{try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.version===2){S=s;return}}catch(e){}S=E.build();save()};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
A.S=()=>S;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const kes=E.kes; const biz=()=>S.businesses.find(b=>b.id===S.currentBiz);
const convs=()=>S.conversations.filter(c=>c.bizId===S.currentBiz);
const orders=()=>S.orders.filter(o=>o.bizId===S.currentBiz);
const uid=p=>p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const tm=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const dt=t=>new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const ago=t=>{const s=(Date.now()-t)/1000;if(s<60)return 'now';if(s<3600)return Math.floor(s/60)+' min';if(s<86400)return Math.floor(s/3600)+' h';return Math.floor(s/86400)+' d'};
const td=(l,h,c)=>`<td data-l="${esc(l)}" class="${c||''}"><div class="tdv">${h}</div></td>`;
const IC={assist:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',kb:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',cat:'<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>',ord:'<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',an:'<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',set:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',send:'<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',dl:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',back:'<path d="M15 18l-6-6 6-6"/>',reset:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const toast=m=>{let w=$('.toast-wrap');if(!w){w=document.createElement('div');w.className='toast-wrap';document.body.appendChild(w)}const t=document.createElement('div');t.className='toast';t.textContent=m;w.appendChild(t);setTimeout(()=>t.remove(),3000)};
const modal=({title,body,foot,onMount})=>{closeModal();const s=document.createElement('div');s.className='scrim';s.id='modal';s.innerHTML=`<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-h"><h2>${esc(title)}</h2><button class="btn ghost icon" data-close aria-label="Close">${ic('x')}</button></div><div class="modal-b">${body}</div><div class="modal-f">${foot||''}</div></div>`;s.onclick=e=>{if(e.target===s||e.target.closest('[data-close]'))closeModal()};document.body.appendChild(s);onMount&&onMount(s);const f=s.querySelector('input,textarea,select');f&&f.focus()};
const closeModal=()=>{const m=$('#modal');m&&m.remove()};
const confirmBox=(title,text,ok,fn)=>modal({title,body:`<p style="margin:0">${text}</p>`,foot:`<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${esc(ok)}</button>`,onMount:m=>m.querySelector('#ok').onclick=()=>{closeModal();fn()}});
const download=(name,content,type)=>{const b=content instanceof Blob?content:new Blob([content],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},400)};
const csvCell=v=>{v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};

/* shell */
const NAV=[['assistant','Assistant','assist'],['inbox','Inbox','inbox'],['knowledge','Knowledge base','kb'],['catalogue','Catalogue','cat'],['orders','Orders','ord'],['analytics','Analytics','an'],['settings','Settings & help','set']];
function shell(){
  document.documentElement.dataset.theme=S.settings.theme||'light';
  document.body.innerHTML=`<div class="app"><aside class="side" id="side"><div class="brand"><div class="wordmark">Pentarch <span>Assist</span></div><div class="byline">by Pentarch Systems</div></div>
   <div class="biz" id="bizBox"><div class="small muted">Business</div><select id="bizSel" aria-label="Business">${S.businesses.map(b=>`<option value="${b.id}" ${b.id===S.currentBiz?'selected':''}>${esc(b.name)}, ${esc(b.town)}</option>`).join('')}</select></div>
   <nav class="nav" id="nav"></nav><div class="side-foot">Demo: replies come from local simulated logic. No WhatsApp messages or M-Pesa payments are sent.</div></aside><div class="side-scrim" id="ss"></div>
   <div class="main"><header class="top"><button class="btn icon menu-btn" id="mb" aria-label="Menu">${ic('menu')}</button><div class="crumb" id="crumb"></div><span class="demo-tag">Demo</span><button class="btn icon" id="th" aria-label="Toggle dark mode">${ic(S.settings.theme==='dark'?'sun':'moon')}</button></header><main class="content" id="view"></main></div></div>`;
  $('#bizSel').onchange=e=>{S.currentBiz=e.target.value;save();shell();route()};
  $('#th').onclick=()=>{S.settings.theme=S.settings.theme==='dark'?'light':'dark';save();shell();route()};
  $('#mb').onclick=()=>{$('#side').classList.add('open');$('#ss').classList.add('on')};
  $('#ss').onclick=()=>{$('#side').classList.remove('open');$('#ss').classList.remove('on')};
}
function nav(cur){const need=convs().filter(c=>c.status==='human').length;$('#nav').innerHTML=NAV.map(([id,l,i])=>`<a href="#/${id}" data-nav="${id}" class="${cur===id?'on':''}">${ic(i)}<span>${l}</span>${id==='inbox'&&need?`<span class="count">${need}</span>`:''}</a>`).join('');$$('#nav a').forEach(a=>a.onclick=()=>{$('#side').classList.remove('open');$('#ss').classList.remove('on')})}
const V={};
function route(){const p=location.hash.replace(/^#\/?/,'').split('/');let v=p[0];if(!V[v]){v='assistant';history.replaceState(null,'','#/assistant')}nav(v);const t=NAV.find(n=>n[0]===v)[1];$('#crumb').textContent=t+' · '+biz().name;document.title=t+' · Pentarch Assist';window.scrollTo(0,0);V[v]($('#view'),p.slice(1))}

/* chat rendering */
function bubbles(ms,b){let lc=-1;ms.forEach((m,i)=>{if(m.from==='cust')lc=i});let lb=-1;ms.forEach((m,i)=>{if(m.from==='bot'&&i>lc)lb=i});return ms.map((m,i)=>bubble(m,b,i===lb)).join('')}
function bubble(m,b,live){
  if(m.from==='sys')return `<div class="msg sys">${esc(m.text)}</div>`;
  const cls={cust:'cust',bot:'bot',agent:'agent'}[m.from];
  const who=m.from==='agent'?`<span class="who">${esc(m.agent||b.staff)} · team</span>`:'';
  const pay=m.pay?`<div class="pay"><b>M-Pesa request</b> <span class="demo-tag">demo</span><br>${kes(m.pay.amount)} to till ${esc(m.pay.till)} (${esc(b.name)})<br><span class="muted small">Sent to ${esc(m.pay.phone)}</span></div>`:'';
  return `<div class="msg ${cls}">${who}${esc(m.text)}${pay}<span class="tm">${tm(m.t)}</span></div>`+(m.quick&&m.from==='bot'&&live?`<div class="quick">${m.quick.map(q=>`<button data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>`:'');
}
function sendCustomer(conv,text,onUpdate){
  const b=biz(); conv.messages.push({from:'cust',text,t:Date.now()}); conv.updated=Date.now(); if(conv.status==='closed')conv.status='bot';
  const res=E.reply(b,conv,text);
  if(res.unanswered)S.unanswered.push({bizId:b.id,text,t:Date.now(),convId:conv.id});
  save(); onUpdate(true);
  setTimeout(()=>{res.replies.forEach(x=>conv.messages.push(Object.assign({from:'bot',t:Date.now(),intent:res.intent},x)));
    if(conv.status==='human'&&!res.replies.length&&!conv.messages.slice(-2).some(m=>m.from==='sys'))conv.messages.push({from:'sys',t:Date.now(),text:'Waiting for a team member to reply'});
    save();onUpdate(false);nav(location.hash.split('/')[1]);
    if(res.startPayment)setTimeout(()=>{const d=E.completePayment(S,b,conv);d.messages.forEach(x=>conv.messages.push(Object.assign({t:Date.now()},x)));save();onUpdate(false);toast('Simulated M-Pesa payment received: '+d.order.id)},2600);
  },650);
}

/* ---------- Assistant (builder + test) ---------- */
V.assistant=function(el){
  const b=biz(); let test=S.conversations.find(c=>c.bizId===b.id&&c.test);
  if(!test){test={id:uid('cv'),bizId:b.id,name:'Test customer',phone:'0712 345 678',status:'bot',messages:[],created:Date.now(),test:true,tags:['test']};S.conversations.push(test);save()}
  const C=convs().filter(c=>!c.test),O=orders(); const week=C.filter(c=>c.created>Date.now()-7*DAY);
  const contained=C.filter(c=>!c.handoverAt).length;
  const tries=b.type==='shop'?['Habari','Bei ya cement ni ngapi?','Nataka cement 5 na mabati 12','Mnaleta Juja?','saa ngapi mnafungua jumapili','Do you sell tiles?','Nataka kuongea na mtu']:['Habari','Bei za huduma','Nataka braids','Braids inachukua muda gani?','Mko wapi?','Can I reschedule?','Nataka kuongea na stylist'];
  el.innerHTML=`<div class="page-h"><div class="t"><h1>${esc(b.name)} assistant</h1><p>Answers customers on WhatsApp from your own knowledge base and catalogue, takes orders with M-Pesa, and hands over to your team when needed.</p></div></div>
  <div class="builder"><div class="stack">
   <div class="kpis k4" id="kp"><div class="kpi"><div class="k">Chats this week</div><div class="v">${week.length}</div><div class="d">${C.length} in the last 14 days</div></div><div class="kpi"><div class="k">Handled without staff</div><div class="v">${C.length?Math.round(contained/C.length*100):0}%</div><div class="d">No handover needed</div></div><div class="kpi"><div class="k">${b.type==='salon'?'Bookings':'Orders'} via chat</div><div class="v">${O.length}</div><div class="d">${kes(O.reduce((s,o)=>s+o.paid,0))} collected</div></div><div class="kpi"><div class="k">Waiting for staff</div><div class="v">${C.filter(c=>c.status==='human').length}</div><div class="d"><a href="#/inbox">Open inbox</a></div></div></div>
   <div class="panel" id="setup"><div class="panel-h"><h3>Set-up</h3><span class="small muted">Each part feeds the assistant's answers</span></div>
    <table class="tbl"><tbody>
     <tr>${td('Part','<b>Business profile</b><div class="small muted">'+esc(b.location)+'</div>','first')}${td('Status','<span class="pill good">Complete</span>')}${td('','<a class="btn sm" href="#/settings">Edit</a>','num')}</tr>
     <tr>${td('Part',`<b>Knowledge base</b><div class="small muted">${b.faqs.length} answers in English and Swahili</div>`,'first')}${td('Status',S.unanswered.filter(u=>u.bizId===b.id).length?`<span class="pill warn">${S.unanswered.filter(u=>u.bizId===b.id).length} unanswered questions</span>`:'<span class="pill good">Up to date</span>')}${td('','<a class="btn sm" href="#/knowledge">Open</a>','num')}</tr>
     <tr>${td('Part',`<b>${b.type==='salon'?'Services':'Catalogue'}</b><div class="small muted">${b.catalogue.length} items with prices${b.type==='shop'?' and stock':''}</div>`,'first')}${td('Status',b.catalogue.some(p=>b.type==='shop'&&p.stock<10)?'<span class="pill warn">Low stock items</span>':'<span class="pill good">Complete</span>')}${td('','<a class="btn sm" href="#/catalogue">Open</a>','num')}</tr>
     <tr>${td('Part',`<b>Handover to a person</b><div class="small muted">${b.handover.keywords.length} trigger words · after ${b.handover.maxFallbacks} unclear messages</div>`,'first')}${td('Status','<span class="pill good">On</span>')}${td('','<a class="btn sm" href="#/settings">Edit</a>','num')}</tr>
     <tr>${td('Part',`<b>M-Pesa payments</b><div class="small muted">Till ${esc(b.till)} · payment request in chat</div>`,'first')}${td('Status','<span class="pill acc">Demo connection</span>')}${td('','<a class="btn sm" href="#/settings">Edit</a>','num')}</tr>
     <tr>${td('Part',`<b>WhatsApp number</b><div class="small muted">${esc(b.phone)} on the WhatsApp Business Platform</div>`,'first')}${td('Status','<span class="pill acc">Demo connection</span>')}${td('','<a class="btn sm" href="#/settings">Edit</a>','num')}</tr>
    </tbody></table></div>
   <div class="notice">The chat preview runs on local simulated logic in your browser: it matches your knowledge base and catalogue, and simulates the M-Pesa request. No message leaves this page.</div>
  </div>
  <div class="phone" id="phone"><div class="phone-h"><div class="av">${esc(b.name[0])}</div><div style="flex:1"><div class="nm">${esc(b.name)}</div><div class="st">Assistant · replies instantly</div></div><button class="btn sm ghost" id="rt" style="color:inherit" title="Clear test chat">${ic('reset')}Clear</button></div>
   <div class="chat" id="chat" aria-live="polite"></div>
   <div class="tries"><span class="small muted" style="width:100%">Try as a customer:</span>${tries.map(t=>`<button data-try="${esc(t)}">${esc(t)}</button>`).join('')}</div>
   <form class="composer" id="cf"><input type="text" id="ci" placeholder="Type a message as the customer" aria-label="Customer message" autocomplete="off"><button class="btn primary" aria-label="Send">${ic('send')}</button></form></div></div>`;
  const draw=(typing)=>{const ch=$('#chat');if(!ch)return;ch.innerHTML=(test.messages.length?'':`<div class="msg sys">Send a message to test the assistant</div>`)+bubbles(test.messages,b)+(typing?'<div class="typing">typing…</div>':'');ch.scrollTop=ch.scrollHeight;$$('#chat [data-q]').forEach(x=>x.onclick=()=>sendCustomer(test,x.dataset.q,draw))};
  draw();
  $('#cf').onsubmit=e=>{e.preventDefault();const v=$('#ci').value.trim();if(!v)return;$('#ci').value='';sendCustomer(test,v,draw)};
  $$('[data-try]').forEach(x=>x.onclick=()=>sendCustomer(test,x.dataset.try,draw));
  $('#rt').onclick=()=>{test.messages=[];test.state=null;test.status='bot';test.handoverAt=null;save();draw()};
};

/* ---------- Inbox ---------- */
V.inbox=function(el,args){
  const b=biz(); A.inboxF=A.inboxF||'human'; let q='';
  el.innerHTML=`<div class="page-h"><div class="t"><h1>Inbox</h1><p>Every WhatsApp conversation. Chats the assistant handed over wait here for your team.</p></div></div><div class="inbox ${args[0]?'open':''}" id="ib"><div class="list"><div class="filters"><input type="search" id="iq" placeholder="Search name, number or message" aria-label="Search"><div class="seg" id="if">${[['human','Needs a person'],['bot','Assistant'],['closed','Closed'],['all','All']].map(([v,l])=>`<button data-f="${v}" class="${A.inboxF===v?'on':''}">${l}</button>`).join('')}</div></div><div class="items" id="items"></div></div><div class="thread" id="thread"></div><div class="info" id="info"></div></div>`;
  const list=()=>{const cs=convs().filter(c=>(A.inboxF==='all'||c.status===A.inboxF)&&(!q||(c.name+' '+c.phone+' '+c.messages.map(m=>m.text).join(' ')).toLowerCase().includes(q))).sort((x,y)=>(y.updated||y.created)-(x.updated||x.created));
    $('#items').innerHTML=cs.length?cs.map(c=>{const last=c.messages[c.messages.length-1];return `<button class="conv ${args[0]===c.id?'on':''}" data-c="${c.id}"><div class="r1"><span class="nm">${esc(c.name)}</span>${c.status==='human'?'<span class="pill bad">Needs a person</span>':c.status==='bot'?'<span class="pill acc">Assistant</span>':'<span class="pill">Closed</span>'}<span class="small muted">${ago(c.updated||c.created)}</span></div><div class="pv">${last?esc((last.from==='cust'?'':last.from==='agent'?'You: ':'Assistant: ')+last.text):''}</div></button>`}).join(''):'<div class="empty">No conversations here.</div>';
    $$('#items [data-c]').forEach(x=>x.onclick=()=>location.hash='#/inbox/'+x.dataset.c)};
  $('#iq').oninput=e=>{q=e.target.value.toLowerCase();list()};
  $$('#if [data-f]').forEach(x=>x.onclick=()=>{A.inboxF=x.dataset.f;$$('#if button').forEach(y=>y.classList.toggle('on',y===x));list()});
  list();
  const c=args[0]&&S.conversations.find(x=>x.id===args[0]);
  if(!c){$('#thread').innerHTML='<div class="empty" style="margin:auto"><h3>Select a conversation</h3><p>Chats waiting for a person are listed first.</p></div>';$('#info').innerHTML='';return}
  const draw=()=>{
    $('#thread').innerHTML=`<div class="panel-h"><button class="btn sm ghost" id="bk">${ic('back')}</button><h3>${esc(c.name)} <span class="small muted mono">${esc(c.phone)}</span></h3>${c.status==='human'?`<button class="btn sm" id="hb">Hand back to assistant</button>`:c.status==='bot'?`<button class="btn sm" id="tk">Take over</button>`:''}${c.status!=='closed'?`<button class="btn sm" id="cl">Close</button>`:`<button class="btn sm" id="ro">Reopen</button>`}</div>
     ${c.handoverReason&&c.status==='human'?`<div class="notice warn" style="margin:10px 12px 0">Handed over: ${esc(c.handoverReason)} · ${dt(c.handoverAt)}</div>`:''}
     <div class="chat" id="tchat">${bubbles(c.messages,b)}</div>
     <form class="composer" id="af"><input type="text" id="ai" placeholder="${c.status==='human'?'Reply as '+esc(b.staff):'Take over to reply as your team'}" aria-label="Reply" ${c.status==='human'?'':'disabled'} autocomplete="off"><button class="btn primary" ${c.status==='human'?'':'disabled'} aria-label="Send">${ic('send')}</button></form>`;
    const ch=$('#tchat');ch.scrollTop=ch.scrollHeight;$$('#tchat [data-q]').forEach(x=>x.disabled=true);
    const os=orders().filter(o=>o.convId===c.id);
    $('#info').innerHTML=`<h3 style="margin-bottom:10px">Customer</h3><dl class="kv"><dt>Name</dt><dd>${esc(c.name)}</dd><dt>Phone</dt><dd class="mono">${esc(c.phone)}</dd><dt>Language</dt><dd>${c.lang==='sw'?'Swahili / Sheng':'English'}</dd><dt>First contact</dt><dd>${dt(c.created)}</dd><dt>Messages</dt><dd>${c.messages.length}</dd></dl>
      <h3 style="margin:16px 0 8px">${b.type==='salon'?'Bookings':'Orders'}</h3>${os.length?os.map(o=>`<div style="border:1px solid var(--line);border-radius:6px;padding:8px;margin-bottom:6px"><b class="mono">${o.id}</b> <span class="pill good">${o.status}</span><div class="small">${kes(o.total)} · ${esc(o.location)}</div></div>`).join(''):'<div class="small muted">None yet</div>'}`;
    $('#bk').onclick=()=>location.hash='#/inbox';
    const tk=$('#tk');tk&&(tk.onclick=()=>{c.status='human';c.handoverAt=Date.now();c.handoverReason='Taken over by team';c.messages.push({from:'sys',t:Date.now(),text:b.staff+' joined the chat'});save();draw();list();nav('inbox')});
    const hb=$('#hb');hb&&(hb.onclick=()=>{c.status='bot';c.state=null;c.messages.push({from:'sys',t:Date.now(),text:'Assistant is answering again'});save();draw();list();nav('inbox')});
    const cl=$('#cl');cl&&(cl.onclick=()=>{c.status='closed';save();draw();list();nav('inbox');toast('Conversation closed.')});
    const ro=$('#ro');ro&&(ro.onclick=()=>{c.status='bot';save();draw();list()});
    $('#af').onsubmit=e=>{e.preventDefault();const v=$('#ai').value.trim();if(!v)return;c.messages.push({from:'agent',text:v,t:Date.now(),agent:b.staff});c.updated=Date.now();c.agentReplyAt=c.agentReplyAt||Date.now();save();draw();list()};
  };
  draw();
};

/* ---------- Knowledge base ---------- */
V.knowledge=function(el){
  const b=biz(); let q='';
  const un=S.unanswered.filter(u=>u.bizId===b.id).sort((x,y)=>y.t-x.t);
  el.innerHTML=`<div class="page-h"><div class="t"><h1>Knowledge base</h1><p>The assistant only answers from what is here. Add the ways customers really ask, in Swahili, Sheng and English.</p></div><button class="btn primary" id="nf">${ic('plus')}New answer</button></div>
  ${un.length?`<div class="panel" style="margin-bottom:16px"><div class="panel-h"><h3>Questions the assistant could not answer</h3><span class="pill warn">${un.length}</span></div><table class="tbl"><tbody>${un.slice(0,8).map((u,i)=>`<tr>${td('Question',`“${esc(u.text)}”`,'first')}${td('When',`<span class="small muted">${dt(u.t)}</span>`)}${td('',`<div class="row" style="justify-content:flex-end;gap:6px"><button class="btn sm" data-add="${i}">Add as answer</button><button class="btn sm ghost" data-dis="${i}">Dismiss</button></div>`,'num')}</tr>`).join('')}</tbody></table></div>`:''}
  <div class="panel"><div class="filters"><input type="search" id="kq" placeholder="Search answers" aria-label="Search"><span class="spacer"></span><span class="small muted">${b.faqs.length} answers</span></div><div id="kl"></div></div>
  <div class="panel" style="margin-top:16px"><div class="panel-h"><h3>Test a question</h3></div><div class="panel-b"><form class="row" id="tf"><input type="text" id="tq" placeholder="e.g. mnafungua saa ngapi Jumapili?" style="flex:1;min-width:200px" aria-label="Test question"><button class="btn">Check match</button></form><div id="tr" style="margin-top:10px"></div></div></div>`;
  const draw=()=>{const fs=b.faqs.filter(f=>!q||(f.q.join(' ')+f.sw+f.en).toLowerCase().includes(q));
    $('#kl').innerHTML=fs.length?`<table class="tbl"><thead><tr><th>Customers ask</th><th>Answer (English)</th><th>Jibu (Kiswahili)</th><th></th></tr></thead><tbody>${fs.map(f=>`<tr>${td('Customers ask',`<b>${esc(f.q[0])}</b><div class="small muted">+${f.q.length-1} other ways</div>`,'first')}${td('English',`<span class="small">${esc(f.en)}</span>`)}${td('Kiswahili',`<span class="small">${esc(f.sw)}</span>`)}${td('',`<div class="row" style="justify-content:flex-end;gap:6px;flex-wrap:nowrap"><button class="btn sm" data-e="${f.id}">${ic('edit')}</button><button class="btn sm danger" data-d="${f.id}" aria-label="Delete">${ic('trash')}</button></div>`,'num')}</tr>`).join('')}</tbody></table>`:'<div class="empty">No answers match.</div>';
    $$('[data-e]').forEach(x=>x.onclick=()=>faqForm(b.faqs.find(f=>f.id===x.dataset.e)));
    $$('[data-d]').forEach(x=>x.onclick=()=>confirmBox('Delete answer','The assistant will stop using this answer.','Delete',()=>{b.faqs=b.faqs.filter(f=>f.id!==x.dataset.d);save();route()}))};
  draw(); $('#kq').oninput=e=>{q=e.target.value.toLowerCase();draw()};
  $('#nf').onclick=()=>faqForm();
  $$('[data-add]').forEach(x=>x.onclick=()=>faqForm(null,un[+x.dataset.add]));
  $$('[data-dis]').forEach(x=>x.onclick=()=>{const u=un[+x.dataset.dis];S.unanswered=S.unanswered.filter(y=>y!==u);save();route()});
  $('#tf').onsubmit=e=>{e.preventDefault();const v=$('#tq').value.trim();if(!v)return;const fake={id:'x',status:'bot',messages:[],phone:'07'};const r=E.reply(b,fake,v);$('#tr').innerHTML=`<div class="small muted">Detected: <b>${esc(r.intent)}</b>${r.confidence?' · match score '+r.confidence.toFixed(2):''}</div><div class="msg bot" style="margin-top:6px;max-width:100%">${esc(r.replies.map(x=>x.text).join('\n\n'))||'(handed to a person)'}</div>`};
};
function faqForm(f,fromUn){
  const b=biz(); const edit=!!f; f=f||{id:uid('f'),q:fromUn?[fromUn.text]:[],en:'',sw:''};
  modal({title:edit?'Edit answer':'New answer',body:`<label class="f">Ways customers ask <small>One per line. Add Swahili, Sheng and English versions.</small><textarea id="fq" rows="4">${esc(f.q.join('\n'))}</textarea></label><label class="f">Answer in English<textarea id="fe" rows="3">${esc(f.en)}</textarea></label><label class="f">Jibu kwa Kiswahili<textarea id="fs" rows="3">${esc(f.sw)}</textarea></label>`,foot:`<button class="btn" data-close>Cancel</button><button class="btn primary" id="sv">Save answer</button>`,onMount:m=>m.querySelector('#sv').onclick=()=>{const qs=m.querySelector('#fq').value.split('\n').map(s=>s.trim()).filter(Boolean),en=m.querySelector('#fe').value.trim(),sw=m.querySelector('#fs').value.trim();if(!qs.length||(!en&&!sw)){toast('Add at least one question and one answer.');return}Object.assign(f,{q:qs,en:en||sw,sw:sw||en});if(!edit)b.faqs.push(f);if(fromUn)S.unanswered=S.unanswered.filter(u=>u!==fromUn);save();closeModal();toast('Answer saved. The assistant uses it straight away.');route()}});
}

/* ---------- Catalogue ---------- */
V.catalogue=function(el){
  const b=biz(); const shop=b.type==='shop';
  el.innerHTML=`<div class="page-h"><div class="t"><h1>${shop?'Catalogue':'Services'}</h1><p>Prices and ${shop?'stock':'durations'} the assistant quotes. Add the words customers use, like "bati" for iron sheets.</p></div><button class="btn primary" id="np">${ic('plus')}Add ${shop?'product':'service'}</button></div>
  <div class="panel"><table class="tbl"><thead><tr><th>Name</th><th>Customers also say</th><th class="num">Price</th>${shop?'<th class="num">Stock</th>':''}<th></th></tr></thead><tbody>${b.catalogue.map(p=>`<tr>${td('Name',`<b>${esc(p.name)}</b><div class="small muted">per ${esc(p.unit)}</div>`,'first')}${td('Also',`<span class="small">${esc(p.aliases.join(', '))}</span>`)}${td('Price',kes(p.price),'num')}${shop?td('Stock',p.stock<10?`<span class="pill warn">${p.stock} left</span>`:p.stock,'num'):''}${td('',`<div class="row" style="justify-content:flex-end;gap:6px;flex-wrap:nowrap"><button class="btn sm" data-e="${p.id}" aria-label="Edit">${ic('edit')}</button><button class="btn sm danger" data-d="${p.id}" aria-label="Delete">${ic('trash')}</button></div>`,'num')}</tr>`).join('')}</tbody></table></div>`;
  const form=p=>{const edit=!!p;p=p||{id:uid('pr'),name:'',price:0,unit:shop?'piece':'session',stock:shop?0:99,aliases:[]};
    modal({title:edit?'Edit':'Add',body:`<label class="f">Name<input type="text" id="pn" value="${esc(p.name)}"></label><div class="grid2"><label class="f">Price (KES)<input type="number" id="pp" min="0" value="${p.price}"></label><label class="f">Unit<input type="text" id="pu" value="${esc(p.unit)}"></label></div>${shop?`<label class="f">Stock<input type="number" id="pst" min="0" value="${p.stock}"></label>`:''}<label class="f">Words customers use <small>Comma-separated, e.g. bati, mabati, iron sheet</small><input type="text" id="pa" value="${esc(p.aliases.join(', '))}"></label>`,foot:`<button class="btn" data-close>Cancel</button><button class="btn primary" id="sv">Save</button>`,onMount:m=>m.querySelector('#sv').onclick=()=>{const name=m.querySelector('#pn').value.trim(),price=+m.querySelector('#pp').value;const al=m.querySelector('#pa').value.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);if(!name||price<=0||!al.length){toast('Add a name, a price and at least one word customers use.');return}Object.assign(p,{name,price,unit:m.querySelector('#pu').value.trim()||'piece',aliases:al});if(shop)p.stock=+m.querySelector('#pst').value;if(!edit)b.catalogue.push(p);save();closeModal();toast('Saved.');route()}})};
  $('#np').onclick=()=>form();
  $$('[data-e]').forEach(x=>x.onclick=()=>form(b.catalogue.find(p=>p.id===x.dataset.e)));
  $$('[data-d]').forEach(x=>x.onclick=()=>confirmBox('Delete item','Remove this item from the catalogue?','Delete',()=>{b.catalogue=b.catalogue.filter(p=>p.id!==x.dataset.d);save();route()}));
};

/* ---------- Orders ---------- */
const STAT={shop:['Paid','Out for delivery','Delivered','Cancelled'],salon:['Booked','Completed','No-show','Cancelled']};
V.orders=function(el){
  const b=biz(); A.of=A.of||''; let q='';
  el.innerHTML=`<div class="page-h"><div class="t"><h1>${b.type==='salon'?'Bookings':'Orders'}</h1><p>Every ${b.type==='salon'?'booking':'order'} the assistant took, with its M-Pesa reference.</p></div><div class="row"><button class="btn" id="csv">${ic('dl')}CSV</button><button class="btn" id="xl">${ic('dl')}Excel</button></div></div>
  <div class="panel"><div class="filters"><input type="search" id="oq" placeholder="Search order, customer or area" aria-label="Search"><div class="seg" id="os">${['',...STAT[b.type]].map(s=>`<button data-s="${s}" class="${A.of===s?'on':''}">${s||'All'}</button>`).join('')}</div></div><div id="ol"></div></div>`;
  const draw=()=>{const os=orders().filter(o=>(!A.of||o.status===A.of)&&(!q||(o.id+o.customer+o.location).toLowerCase().includes(q))).sort((x,y)=>y.created-x.created);
    $('#ol').innerHTML=os.length?`<table class="tbl"><thead><tr><th>${b.type==='salon'?'Booking':'Order'}</th><th>Customer</th><th>Items</th><th>${b.type==='salon'?'Time':'Deliver to'}</th><th class="num">Total</th><th>M-Pesa</th><th>Status</th></tr></thead><tbody>${os.map(o=>`<tr>${td('Order',`<b class="mono">${o.id}</b><div class="small muted">${dt(o.created)}</div>`,'first')}${td('Customer',`${esc(o.customer)}<div class="small muted mono">${esc(o.phone)}</div>`)}${td('Items',`<span class="small">${o.items.map(i=>i.qty+' × '+esc(i.name)).join('<br>')}</span>`)}${td(b.type==='salon'?'Time':'Deliver to',esc(o.location))}${td('Total',kes(o.total)+(o.paid<o.total?`<div class="small muted">${kes(o.paid)} deposit</div>`:''),'num')}${td('M-Pesa',`<span class="mono small">${o.mpesa}</span> <span class="demo-tag">demo</span>`)}${td('Status',`<select data-o="${o.id}" aria-label="Status">${STAT[b.type].map(s=>`<option ${o.status===s?'selected':''}>${s}</option>`).join('')}</select>`)}</tr>`).join('')}</tbody></table>`:'<div class="empty"><h3>No orders here</h3><p>Orders appear when customers pay in chat.</p></div>';
    $$('[data-o]').forEach(s=>s.onchange=()=>{const o=S.orders.find(x=>x.id===s.dataset.o);o.status=s.value;save();toast(o.id+': '+o.status)})};
  draw(); $('#oq').oninput=e=>{q=e.target.value.toLowerCase();draw()};
  $$('#os [data-s]').forEach(x=>x.onclick=()=>{A.of=x.dataset.s;$$('#os button').forEach(y=>y.classList.toggle('on',y===x));draw()});
  $('#csv').onclick=()=>{const rows=[['order','date','customer','phone','items','location','delivery_fee','total','paid','mpesa_ref','status']].concat(orders().map(o=>[o.id,new Date(o.created).toISOString(),o.customer,o.phone,o.items.map(i=>i.qty+' x '+i.name).join('; '),o.location,o.fee,o.total,o.paid,o.mpesa,o.status]));download(b.prefix.toLowerCase()+'-orders.csv','\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv');toast('CSV downloaded.')};
  $('#xl').onclick=async()=>{const wb=new ExcelJS.Workbook();const ws=wb.addWorksheet('Order lines');ws.addRow(['Order','Date','Customer','Item','Qty','Unit price (KES)','Line total (KES)','Status']).font={bold:true};
    let r=2;orders().forEach(o=>o.items.forEach(i=>{ws.addRow([o.id,new Date(o.created),o.customer,i.name,i.qty,i.price,{formula:`E${r}*F${r}`},o.status]);r++}));
    const last=r-1;ws.addRow(['Total','','','',{formula:`SUM(E2:E${last})`},'',{formula:`SUM(G2:G${last})`},'']).font={bold:true};
    ws.getColumn(2).numFmt='dd mmm yyyy hh:mm';ws.getColumn(6).numFmt='#,##0';ws.getColumn(7).numFmt='#,##0';ws.columns.forEach((c,i)=>c.width=[11,17,20,30,7,15,16,16][i]);
    const sm=wb.addWorksheet('By status');sm.addRow(['Status','Line items','Value (KES)','Share of value']).font={bold:true};
    STAT[b.type].forEach((s,i)=>{const k=i+2;sm.addRow([s,{formula:`COUNTIF('Order lines'!H2:H${last},A${k})`},{formula:`SUMIFS('Order lines'!G2:G${last},'Order lines'!H2:H${last},A${k})`},{formula:`IF(SUM($C$2:$C$${STAT[b.type].length+1})=0,0,C${k}/SUM($C$2:$C$${STAT[b.type].length+1}))`}])});
    sm.getColumn(3).numFmt='#,##0';sm.getColumn(4).numFmt='0%';sm.columns.forEach(c=>c.width=18);
    const buf=await wb.xlsx.writeBuffer();download(b.prefix.toLowerCase()+'-orders.xlsx',new Blob([buf]),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');toast('Excel downloaded.')};
};

/* ---------- Analytics ---------- */
V.analytics=function(el){
  const b=biz(); const C=convs().filter(c=>!c.test); const O=orders();
  const days=[...Array(14)].map((_,i)=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime()-(13-i)*DAY});
  const per=days.map(d=>({d,bot:C.filter(c=>c.created>=d&&c.created<d+DAY&&!c.handoverAt).length,hum:C.filter(c=>c.created>=d&&c.created<d+DAY&&c.handoverAt).length}));
  const mx=Math.max(1,...per.map(p=>p.bot+p.hum));const W=700,H=200,pad=26,bw=(W-pad)/14;
  const bars=per.map((p,i)=>{const hb=p.bot/mx*(H-44),hh=p.hum/mx*(H-44);return `<rect x="${pad+i*bw+5}" y="${H-22-hb}" width="${bw-10}" height="${hb}" fill="var(--c1)"><title>${p.bot} handled by assistant</title></rect><rect x="${pad+i*bw+5}" y="${H-22-hb-hh}" width="${bw-10}" height="${hh}" fill="var(--c2)"><title>${p.hum} handed over</title></rect><text x="${pad+i*bw+bw/2}" y="${H-6}" text-anchor="middle">${new Date(p.d).getDate()}</text>`}).join('');
  const grid=[0,.5,1].map(f=>`<line x1="${pad}" x2="${W}" y1="${H-22-f*(H-44)}" y2="${H-22-f*(H-44)}" stroke="var(--line)"/><text x="${pad-6}" y="${H-18-f*(H-44)}" text-anchor="end">${Math.round(f*mx)}</text>`).join('');
  const intents={};C.forEach(c=>c.messages.forEach(m=>{if(m.from==='bot'&&m.intent){let k=m.intent;if(k.startsWith('faq:')){const f=b.faqs.find(x=>x.id===k.slice(4));k=f?'FAQ: '+f.q[0]:'FAQ'};const lab={greeting:'Greeting',price:'Price question','order-add':'Adding to order','order-location':'Order: location','order-confirm':'Order: confirm',payment:'M-Pesa request',catalogue:'Price list',fallback:'Not understood',handover:'Asked for a person','handover-fallback':'Handed over after confusion',thanks:'Thanks','order-start':'Started an order','order-cancel':'Changed order'}[k]||k;intents[lab]=(intents[lab]||0)+1}}));
  const top=Object.entries(intents).sort((a,b)=>b[1]-a[1]).slice(0,8);const tm=Math.max(1,...top.map(t=>t[1]));
  const hand=C.filter(c=>c.handoverAt);const replies=C.reduce((s,c)=>s+c.messages.filter(m=>m.from==='bot').length,0);
  const sw=C.filter(c=>c.lang==='sw').length;
  const agentTimes=hand.filter(c=>c.agentReplyAt).map(c=>(c.agentReplyAt-c.handoverAt)/60000);
  el.innerHTML=`<div class="page-h"><div class="t"><h1>Analytics</h1><p>Last 14 days of customer conversations for ${esc(b.name)}.</p></div></div>
  <div class="kpis k6"><div class="kpi"><div class="k">Conversations</div><div class="v">${C.length}</div><div class="d">${sw} in Swahili or Sheng</div></div><div class="kpi"><div class="k">Resolved by assistant</div><div class="v">${C.length?Math.round((C.length-hand.length)/C.length*100):0}%</div><div class="d">${hand.length} handed to staff</div></div><div class="kpi"><div class="k">${b.type==='salon'?'Bookings':'Orders'} from chat</div><div class="v">${O.length}</div><div class="d">${C.length?Math.round(O.length/C.length*100):0}% of conversations</div></div><div class="kpi"><div class="k">Collected by M-Pesa</div><div class="v">${kes(O.reduce((s,o)=>s+o.paid,0))}</div><div class="d">Simulated payments</div></div><div class="kpi"><div class="k">Staff time saved</div><div class="v">${Math.round(replies*1.5/60)} h</div><div class="d">${replies} replies × about 1.5 min each</div></div><div class="kpi"><div class="k">WhatsApp reply charges</div><div class="v">${kes(replies*0.52)}</div><div class="d">${replies} replies × KES 0.52 (est.)</div></div></div>
  <div class="grid2" style="margin-top:16px"><div class="panel"><div class="panel-h"><h3>Conversations per day</h3><div class="legend"><span><i class="dot" style="background:var(--c1)"></i>Assistant only</span><span><i class="dot" style="background:var(--c2)"></i>Handed over</span></div></div><div class="panel-b"><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Conversations per day">${grid}${bars}</svg></div></div>
   <div class="panel"><div class="panel-h"><h3>What customers ask</h3></div><div class="panel-b">${top.map(([k,v])=>`<div class="hbar"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(k)}">${esc(k)}</span><span class="b"><i style="width:${v/tm*100}%"></i></span><span class="num small">${v}</span></div>`).join('')}</div></div></div>
  <div class="grid2" style="margin-top:16px"><div class="panel"><div class="panel-h"><h3>Handovers</h3></div><div class="panel-b"><dl class="kv"><dt>Asked for a person</dt><dd>${hand.filter(c=>c.handoverReason==='Customer asked for a person').length}</dd><dt>Assistant unsure</dt><dd>${hand.filter(c=>c.handoverReason==='Assistant could not answer').length}</dd><dt>Taken over by team</dt><dd>${hand.filter(c=>c.handoverReason==='Taken over by team').length}</dd><dt>Median staff reply time</dt><dd>${agentTimes.length?Math.round(agentTimes.sort((a,b)=>a-b)[Math.floor(agentTimes.length/2)])+' min':'—'}</dd><dt>Still waiting</dt><dd>${C.filter(c=>c.status==='human').length} <a href="#/inbox">open inbox</a></dd></dl></div></div>
   <div class="panel"><div class="panel-h"><h3>Gaps to fill</h3></div><div class="panel-b">${S.unanswered.filter(u=>u.bizId===b.id).slice(0,5).map(u=>`<div class="small" style="padding:6px 0;border-bottom:1px solid var(--line)">“${esc(u.text)}”</div>`).join('')||'<div class="small muted">No unanswered questions.</div>'}<a class="btn sm" style="margin-top:10px" href="#/knowledge">Add answers</a></div></div></div>`;
};

/* ---------- Settings & help ---------- */
V.settings=function(el){
  const b=biz();
  el.innerHTML=`<div class="page-h"><div class="t"><h1>Settings and help</h1><p>Business details, handover rules, channels and plan.</p></div></div>
  <div class="grid2"><div class="panel"><div class="panel-h"><h3>Business profile</h3></div><div class="panel-b stack">
   <label class="f">Business name<input type="text" id="bn" value="${esc(b.name)}"></label>
   <label class="f">Location shown to customers<input type="text" id="bl" value="${esc(b.location)}"></label>
   <div class="grid3"><label class="f">Mon–Fri<input type="text" id="h1" value="${esc(b.hours.wk)}"></label><label class="f">Saturday<input type="text" id="h2" value="${esc(b.hours.sat)}"></label><label class="f">Sunday<input type="text" id="h3" value="${esc(b.hours.sun)}"></label></div>
   <label class="f">Greeting<textarea id="bg" rows="2">${esc(b.greeting)}</textarea></label>
   <div class="grid2"><label class="f">Staff name for handover<input type="text" id="bs" value="${esc(b.staff)}"></label><label class="f">M-Pesa till<input type="text" id="bt" value="${esc(b.till)}"></label></div>
   ${b.type==='shop'?`<label class="f">Delivery zones <small>One per line: area, fee</small><textarea id="bz" rows="4">${esc(b.zones.map(z=>z.name+', '+z.fee).join('\n'))}</textarea></label>`:''}
  </div></div>
  <div class="stack"><div class="panel"><div class="panel-h"><h3>Handover to a person</h3></div><div class="panel-b stack">
   <label class="f">Trigger words <small>Comma-separated. Any of these hands the chat to your team.</small><textarea id="hk" rows="3">${esc(b.handover.keywords.join(', '))}</textarea></label>
   <div class="grid2"><label class="f">Hand over after unclear messages<select id="hm">${[1,2,3].map(n=>`<option ${b.handover.maxFallbacks===n?'selected':''}>${n}</option>`).join('')}</select></label><label class="f">Answer only when match is at least<select id="ht">${[[0.25,'Loose (0.25)'],[0.34,'Balanced (0.34)'],[0.45,'Strict (0.45)']].map(([v,l])=>`<option value="${v}" ${b.handover.threshold===v?'selected':''}>${l}</option>`).join('')}</select></label></div></div></div>
   <div class="panel"><div class="panel-h"><h3>Channels</h3></div><div class="panel-b"><dl class="kv"><dt>WhatsApp</dt><dd>${esc(b.phone)} <span class="demo-tag">demo</span></dd><dt>M-Pesa</dt><dd>Daraja payment request to till ${esc(b.till)} <span class="demo-tag">demo</span></dd><dt>SMS fallback</dt><dd>Order confirmations by SMS <span class="demo-tag">demo</span></dd></dl><p class="small muted" style="margin:10px 0 0">From October 2026 Meta bills each business reply (reported at about KES 0.52). Pentarch passes it through at cost.</p></div></div>
   <div class="panel"><div class="panel-h"><h3>Plan</h3></div><div class="panel-b"><dl class="kv"><dt>Plan</dt><dd>Biashara · KES 8,500 per month</dd><dt>Includes</dt><dd>3,000 replies, orders and M-Pesa, 3 staff seats</dd><dt>Trial</dt><dd>One month free</dd></dl></div></div></div></div>
  <div class="row" style="margin-top:16px"><button class="btn primary" id="sv">Save settings</button><span class="spacer"></span><button class="btn" id="tour">Restart tour</button><button class="btn" id="th">${S.settings.theme==='dark'?'Light mode':'Dark mode'}</button><button class="btn" id="rs">${ic('reset')}Reset demo data</button><button class="btn danger" id="em">Clear sample conversations</button></div>`;
  $('#sv').onclick=()=>{const name=$('#bn').value.trim();if(!name){toast('Business name is required.');return}
    Object.assign(b,{name,location:$('#bl').value.trim(),greeting:$('#bg').value.trim(),staff:$('#bs').value.trim()||'our team',till:$('#bt').value.trim(),hours:{wk:$('#h1').value,sat:$('#h2').value,sun:$('#h3').value}});
    if(b.type==='shop'){b.zones=$('#bz').value.split('\n').map(l=>{const [n,f]=l.split(',');return {name:(n||'').trim(),fee:+f||0}}).filter(z=>z.name)}
    b.handover.keywords=$('#hk').value.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);b.handover.maxFallbacks=+$('#hm').value;b.handover.threshold=+$('#ht').value;
    save();shell();route();toast('Settings saved.')};
  $('#tour').onclick=()=>{location.hash='#/assistant';setTimeout(()=>tour(0),300)};
  $('#th').onclick=()=>{S.settings.theme=S.settings.theme==='dark'?'light':'dark';save();shell();route()};
  $('#rs').onclick=()=>confirmBox('Reset demo data','Restore both sample businesses, conversations and orders?','Reset',()=>{S=E.build();S.settings.tourDone=true;save();shell();location.hash='#/assistant';route();toast('Demo data restored.')});
  $('#em').onclick=()=>confirmBox('Clear sample conversations','Remove all sample conversations, orders and unanswered questions for every business? Your knowledge base and catalogue stay.','Clear',()=>{S.conversations=[];S.orders=[];S.unanswered=[];save();shell();route();toast('Sample conversations cleared.')});
};

/* tour */
const TOUR=[['#bizBox','Pick a business','The demo has a hardware shop in Ruiru and a salon in Kilimani. Each has its own assistant, answers and catalogue.'],['#phone','Test the assistant','Chat as a customer in Swahili, Sheng or English. Try ordering cement, then pay with the simulated M-Pesa request.'],['#setup','What it answers from','The assistant only uses your knowledge base and catalogue, so it never invents prices.'],['[data-nav=inbox]','Handover to your team','When a customer asks for a person, or the assistant is unsure, the chat waits in the inbox for your staff.'],['[data-nav=orders]','Orders and payments','Every order taken in chat, with its M-Pesa reference. Export to Excel or CSV.'],['[data-nav=analytics]','See what customers ask','Top questions, handovers, revenue and the gaps to fill in your knowledge base.']];
function tour(i){$$('.tour-ring,.tour-pop').forEach(e=>e.remove());if(i>=TOUR.length){S.settings.tourDone=true;save();$('#side').classList.remove('open');return}
  const [sel,t,p]=TOUR[i];const mobileNav=window.innerWidth<=820&&(sel.startsWith('[data-nav')||sel==='#bizBox');if(mobileNav)$('#side').classList.add('open');else $('#side').classList.remove('open');
  setTimeout(()=>{const el=$(sel);if(!el)return tour(i+1);el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();const ring=document.createElement('div');ring.className='tour-ring';Object.assign(ring.style,{left:r.left-4+'px',top:Math.max(2,r.top-4)+'px',width:r.width+8+'px',height:Math.min(r.height+8,innerHeight-8)+'px'});
    const pop=document.createElement('div');pop.className='tour-pop';pop.innerHTML=`<div class="small muted" style="margin-bottom:4px">Step ${i+1} of ${TOUR.length}</div><h3>${t}</h3><p>${p}</p><div class="row"><button class="btn sm ghost" id="tS">Skip tour</button><span class="spacer"></span>${i?'<button class="btn sm" id="tB">Back</button>':''}<button class="btn sm primary" id="tN">${i===TOUR.length-1?'Finish':'Next'}</button></div>`;document.body.append(ring,pop);
    const pw=pop.offsetWidth,ph=pop.offsetHeight;let left=r.right+14,top=r.top;if(left+pw>innerWidth-10){left=Math.max(10,Math.min(r.left,innerWidth-pw-10));top=r.bottom+12}if(top+ph>innerHeight-10)top=Math.max(10,Math.min(r.top-ph-12,innerHeight-ph-10));Object.assign(pop.style,{left:left+'px',top:top+'px'});
    $('#tS').onclick=()=>{$$('.tour-ring,.tour-pop').forEach(e=>e.remove());S.settings.tourDone=true;save();$('#side').classList.remove('open')};$('#tN').onclick=()=>tour(i+1);const bk=$('#tB');bk&&(bk.onclick=()=>tour(i-1))},mobileNav?250:30)}
A.tour=tour;

addEventListener('DOMContentLoaded',()=>{load();shell();addEventListener('hashchange',route);route();addEventListener('keydown',e=>{if(e.key==='Escape'){closeModal();$$('.tour-ring,.tour-pop').forEach(x=>x.remove())}});if(!S.settings.tourDone&&!/notour/.test(location.search))setTimeout(()=>tour(0),500)});
})();
