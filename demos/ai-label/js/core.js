/* Pentarch Label — core: state, helpers, shell, router, tour */
(function(){
const KEY='pentarch-label-v3';
const PL=window.PL={};
let S=null;
/* Older saved demo data may hold seeded numbers from before masking: mask them on load. */ const SCRUB_OK = /^(0712936685|0729455912|0709455100|0709811400|0700000\d{3})$/; const scrubPhones = (t) => (t == null ? t : String(t).replace(/(^|[^\w.])(\+?254[\s-]?|0)([17])(\d{2})[\s-]?(\d{3})[\s-]?(\d{3})(?![\w]|[\s-]\d)/g, (m, a, p, d1, d2, d3, d4) => (SCRUB_OK.test('0' + d1 + d2 + d3 + d4) ? m : a + '0' + d1 + '\u2022\u2022 \u2022\u2022\u2022 ' + d4)));
PL.load=function(){try{const raw=localStorage.getItem(KEY);if(raw){const s=JSON.parse(scrubPhones(raw));if(s&&s.version===3){S=s;return}}}catch(e){}S=PLData.build();PL.save()};
PL.save=function(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){PL.toast('Browser storage is full. Remove some uploaded files.')}};
PL.reset=function(empty){S=PLData.build();if(empty){S.projects=[];S.tasks=[];S.payouts=[];S.users=S.users.filter(u=>u.role==='admin'||u.role==='reviewer')}S.settings.tourDone=true;PL.save()};
PL.S=()=>S;

/* helpers */
const esc=PL.esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
PL.$=(s,r=document)=>r.querySelector(s);
PL.$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
PL.kes=n=>'KES '+Math.round(n||0).toLocaleString('en-KE');
PL.num=n=>Math.round(n||0).toLocaleString('en-KE');
PL.pct=(n,d=0)=>n==null||isNaN(n)?'—':(n*100).toFixed(d)+'%';
PL.dec=(n,d=2)=>n==null||isNaN(n)?'—':(+n).toFixed(d);
PL.date=t=>t?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'—';
PL.dt=t=>t?new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'—';
PL.ago=t=>{const s=(Date.now()-t)/1000;if(s<60)return 'just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';return Math.floor(s/86400)+' d ago'};
PL.uid=p=>p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
PL.user=id=>S.users.find(u=>u.id===id)||{name:'Unknown',role:'—'};
PL.project=id=>S.projects.find(p=>p.id===id);
PL.me=()=>PL.user(S.currentUser);
PL.role=()=>PL.me().role;
PL.mask=p=>{let d=String(p||'').replace(/\D/g,'');if(d.startsWith('254'))d='0'+d.slice(3);return d.length===10?d.slice(0,2)+'•• ••• '+d.slice(-3):p};
PL.initials=n=>n.split(' ').map(x=>x[0]).slice(0,2).join('');
PL.typeName={classify:'Text classification',ner:'Named entities',bbox:'Image boxes',transcribe:'Audio transcription',preference:'Preference ranking'};
PL.labelColour=(p,label)=>{const i=Math.max(0,p.labels.indexOf(label));return `var(--c${(i%6)+1})`};
PL.visibleProjects=()=>{const me=PL.me();return me.role==='client'?S.projects.filter(p=>p.client===me.id):S.projects};
PL.taskStatus=(t,p)=>{const v=t.annotations.filter(a=>a.status!=='rejected');if(!v.length)return 'Not started';if(v.length<p.overlap)return 'In progress';if(v.some(a=>a.status==='submitted'))return 'Needs review';return 'Complete'};
PL.statusPill=s=>{const m={'Not started':'','In progress':'info','Needs review':'warn','Complete':'good',submitted:'warn',accepted:'good',rejected:'bad',active:'acc',paused:'warn',complete:'good'};const lab={submitted:'Awaiting review',accepted:'Accepted',rejected:'Returned',active:'Active',paused:'Paused',complete:'Complete'}[s]||s;return `<span class="pill ${m[s]||''}">${esc(lab)}</span>`};

const IC={
 overview:'<path d="M3 13h7V3H3zM14 21h7V11h-7zM3 21h7v-5H3zM14 8h7V3h-7z"/>',
 projects:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 annotate:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
 review:'<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
 agree:'<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
 pay:'<rect x="2" y="6" width="20" height="13" rx="2"/><path d="M2 10h20M6 15h4"/>',
 export:'<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>', x:'<path d="M18 6 6 18M6 6l12 12"/>', menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 play:'<path d="M6 4l14 8-14 8z"/>', back:'<path d="M15 18l-6-6 6-6"/>', skip:'<path d="M5 4l10 8-10 8zM19 5v14"/>',
 trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>', edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>', help:'<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
 upload:'<path d="M12 21V9M7 14l5-5 5 5"/><path d="M5 3h14"/>', check:'<path d="M5 12l5 5L20 7"/>', replay:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'
};
PL.icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]||''}</svg>`;

/* toast & modal */
PL.toast=msg=>{let w=PL.$('.toast-wrap');if(!w){w=document.createElement('div');w.className='toast-wrap';document.body.appendChild(w)}const t=document.createElement('div');t.className='toast';t.textContent=msg;w.appendChild(t);setTimeout(()=>t.remove(),3400)};
PL.modal=function({title,body,foot,wide,onMount}){
  PL.closeModal();
  const s=document.createElement('div');s.className='scrim';s.id='modal';
  s.innerHTML=`<div class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-h"><h2>${esc(title)}</h2><button class="btn ghost icon-btn" data-close aria-label="Close">${PL.icon('x')}</button></div><div class="modal-b">${body}</div>${foot?`<div class="modal-f">${foot}</div>`:''}</div>`;
  s.addEventListener('click',e=>{if(e.target===s||e.target.closest('[data-close]'))PL.closeModal()});
  document.body.appendChild(s); onMount&&onMount(s); const f=s.querySelector('input,select,textarea'); f&&f.focus(); return s;
};
PL.closeModal=()=>{const m=PL.$('#modal');m&&m.remove()};
PL.confirm=(title,text,okLabel,fn,danger)=>PL.modal({title,body:`<p style="margin:0">${text}</p>`,foot:`<button class="btn" data-close>Cancel</button><button class="btn ${danger?'danger':'primary'}" id="ok">${esc(okLabel)}</button>`,onMount:m=>m.querySelector('#ok').onclick=()=>{PL.closeModal();fn()}});
PL.download=(name,content,type)=>{const b=content instanceof Blob?content:new Blob([content],{type:type||'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
PL.td=(label,html,cls)=>`<td data-l="${esc(label)}" class="${cls||''}"><div class="tdv">${html}</div></td>`;

/* shell */
const NAV=[
 {id:'overview',label:'Overview',icon:'overview',roles:['admin','reviewer','client']},
 {id:'projects',label:'Projects',icon:'projects',roles:['admin','reviewer','client']},
 {id:'annotate',label:'Label tasks',icon:'annotate',roles:['admin','reviewer','annotator']},
 {id:'review',label:'Review',icon:'review',roles:['admin','reviewer'],count:()=>S.tasks.reduce((n,t)=>n+t.annotations.filter(a=>a.status==='submitted').length,0)},
 {id:'agreement',label:'Agreement',icon:'agree',roles:['admin','reviewer','client']},
 {id:'workforce',label:'Workforce & pay',icon:'pay',roles:['admin']},
 {id:'earnings',label:'My earnings',icon:'pay',roles:['annotator','reviewer']},
 {id:'exports',label:'Exports',icon:'export',roles:['admin','client']},
 {id:'settings',label:'Help & settings',icon:'settings',roles:['admin','reviewer','annotator','client']}
];
PL.shell=function(){
  document.documentElement.dataset.theme=S.settings.theme||'light';
  const opts=g=>S.users.filter(u=>u.role===g&&!u.inactive).map(u=>`<option value="${u.id}" ${u.id===S.currentUser?'selected':''}>${esc(u.name)}</option>`).join('');
  document.body.innerHTML=`<div class="app">
   <aside class="side" id="side"><div class="brand"><div class="wordmark"><span class="mk">P</span><b>Pentarch</b><span class="l">Label</span></div><div class="byline">by Pentarch Systems</div></div>
    <nav class="nav" id="nav"></nav>
    <div class="side-foot">Demo workspace · sample data is fictional<br>Runs in your browser</div></aside>
   <div class="side-scrim" id="sideScrim"></div>
   <div class="main"><header class="top"><button class="btn icon-btn menu-btn" id="menuBtn" aria-label="Menu">${PL.icon('menu')}</button><div class="crumb" id="crumb"></div><div class="grow"></div>
    <div class="role" id="roleBox"><span>Viewing as</span><select id="roleSel" aria-label="Viewing as">
     <optgroup label="Operations">${opts('admin')}</optgroup><optgroup label="Reviewers">${opts('reviewer')}</optgroup><optgroup label="Annotators">${opts('annotator')}</optgroup><optgroup label="Clients">${opts('client')}</optgroup></select></div>
    <button class="btn icon-btn" id="themeBtn" aria-label="Toggle dark mode" title="Dark mode">${PL.icon(S.settings.theme==='dark'?'sun':'moon')}</button></header>
   <main class="content" id="view"></main></div></div>`;
  PL.$('#roleSel').onchange=e=>{S.currentUser=e.target.value;PL.save();const r=PL.role();const def={admin:'overview',reviewer:'review',annotator:'annotate',client:'overview'}[r];location.hash='#/'+def;PL.renderNav();PL.route()};
  PL.$('#themeBtn').onclick=()=>{S.settings.theme=S.settings.theme==='dark'?'light':'dark';PL.save();document.documentElement.dataset.theme=S.settings.theme;PL.$('#themeBtn').innerHTML=PL.icon(S.settings.theme==='dark'?'sun':'moon')};
  const side=PL.$('#side'),sc=PL.$('#sideScrim');
  PL.$('#menuBtn').onclick=()=>{side.classList.add('open');sc.classList.add('on')};
  sc.onclick=()=>{side.classList.remove('open');sc.classList.remove('on')};
  PL.renderNav();
};
PL.renderNav=function(){
  const r=PL.role(); const cur=(location.hash.split('/')[1]||'');
  PL.$('#nav').innerHTML=NAV.filter(n=>n.roles.includes(r)).map(n=>{const c=n.count?n.count():0;return `<a href="#/${n.id}" data-nav="${n.id}" class="${cur===n.id||(cur==='project'&&n.id==='projects')?'on':''}">${PL.icon(n.icon)}<span>${n.label}</span>${c?`<span class="count">${c}</span>`:''}</a>`}).join('');
  PL.$$('#nav a').forEach(a=>a.onclick=()=>{PL.$('#side').classList.remove('open');PL.$('#sideScrim').classList.remove('on')});
};
PL.views={};
PL.route=function(){
  if(PL._timer){clearInterval(PL._timer);PL._timer=null}
  const parts=location.hash.replace(/^#\/?/,'').split('/'); let v=parts[0];
  const r=PL.role(); const allowed=NAV.filter(n=>n.roles.includes(r)).map(n=>n.id).concat(r==='annotator'?[]:['project']);
  if(!v||!PL.views[v]||!allowed.includes(v)){v={admin:'overview',reviewer:'review',annotator:'annotate',client:'overview'}[r];history.replaceState(null,'','#/'+v)}
  PL.renderNav(); window.scrollTo(0,0);
  PL.views[v](PL.$('#view'),parts.slice(1));
};
PL.crumb=t=>{PL.$('#crumb').textContent=t;document.title=t+' · Pentarch Label'};

/* tour */
const TOUR=[
 {sel:'#roleBox',t:'Switch who you are',p:'Pentarch Label has four roles: operations lead, reviewer, annotator and client. Switch here to see each one\'s screens. Each role only sees what it needs.'},
 {sel:'[data-nav=overview]',t:'Client dashboard',p:'Progress, quality and cost for every project, the same view a client gets for their own work.'},
 {sel:'[data-nav=projects]',t:'Projects and task queues',p:'Five task types: text classification, named entities, image boxes, Swahili audio transcription and preference ranking for RLHF. Create projects and import data here.'},
 {sel:'[data-nav=annotate]',t:'Label tasks',p:'Annotators get the next task automatically, with the guidelines beside it and a timer that feeds the pay floor.'},
 {sel:'[data-nav=review]',t:'Reviewer QA',p:'Every submission is checked: accept, return with a note, or correct. Disagreements between annotators come first.'},
 {sel:'[data-nav=agreement]',t:'Inter-annotator agreement',p:'Cohen\'s κ, span F1, box IoU and transcription WER, per project and per annotator pair.'},
 {sel:'[data-nav=workforce]',t:'Fair pay in KES',p:'Piece rates with a guaranteed hourly floor, fortnightly M-Pesa payouts (simulated in this demo) and payroll export to Excel.'}
];
PL.tour=function(i=0){
  PL.endTour(); if(i>=TOUR.length){S.settings.tourDone=true;PL.save();return}
  const st=TOUR[i]; let el=PL.$(st.sel);
  if(!el||!el.offsetParent){ if(window.innerWidth<=820&&st.sel.startsWith('[data-nav')){PL.$('#side').classList.add('open');el=PL.$(st.sel)} }
  if(!el){return PL.tour(i+1)}
  setTimeout(()=>{
    const r=el.getBoundingClientRect(); const ring=document.createElement('div');ring.className='tour-ring';Object.assign(ring.style,{left:r.left-4+'px',top:r.top-4+'px',width:r.width+8+'px',height:r.height+8+'px'});
    const pop=document.createElement('div');pop.className='tour-pop';pop.setAttribute('role','dialog');
    pop.innerHTML=`<div class="small muted" style="margin-bottom:4px">Step ${i+1} of ${TOUR.length}</div><h3>${st.t}</h3><p>${st.p}</p><div class="row"><button class="btn sm ghost" id="tSkip">Skip tour</button><span class="spacer"></span>${i?'<button class="btn sm" id="tBack">Back</button>':''}<button class="btn sm primary" id="tNext">${i===TOUR.length-1?'Finish':'Next'}</button></div>`;
    document.body.append(ring,pop);
    const pw=pop.offsetWidth,ph=pop.offsetHeight; let left=r.right+14,top=r.top;
    if(left+pw>window.innerWidth-10){left=Math.max(10,Math.min(r.left,window.innerWidth-pw-10));top=r.bottom+12}
    if(top+ph>window.innerHeight-10)top=Math.max(10,r.top-ph-12);
    Object.assign(pop.style,{left:left+'px',top:top+'px'});
    pop.querySelector('#tSkip').onclick=()=>{PL.endTour();S.settings.tourDone=true;PL.save();PL.$('#side').classList.remove('open')};
    pop.querySelector('#tNext').onclick=()=>PL.tour(i+1);
    const b=pop.querySelector('#tBack');b&&(b.onclick=()=>PL.tour(i-1));
  },window.innerWidth<=820?230:10);
};
PL.endTour=()=>{PL.$$('.tour-ring,.tour-pop').forEach(e=>e.remove())};

/* boot */
PL.boot=function(){
  PL.load(); PL.shell(); window.addEventListener('hashchange',PL.route); PL.route();
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){PL.closeModal();PL.endTour()}});
  if(!S.settings.tourDone&&!/notour/.test(location.search))setTimeout(()=>PL.tour(0),500);
};
})();
