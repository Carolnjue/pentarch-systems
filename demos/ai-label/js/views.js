/* Pentarch Label — screens */
(function(){
const esc=PL.esc,V=PL.views,S=()=>PL.S(),M=PLMetrics;
const DAY=86400000;

function projStats(p){
  const ts=S().tasks.filter(t=>t.projectId===p.id); const c={'Not started':0,'In progress':0,'Needs review':0,'Complete':0};
  ts.forEach(t=>c[PL.taskStatus(t,p)]++);
  const anns=ts.flatMap(t=>t.annotations); const acc=anns.filter(a=>a.status==='accepted').length,rej=anns.filter(a=>a.status==='rejected').length;
  const ag=M.projectAgreement(p,ts); const gold=[];ts.forEach(t=>t.annotations.forEach(a=>{const g=M.goldScore(p.type,a.answer,t.gold);if(g!=null&&a.status!=='rejected')gold.push(g)}));
  const doneDays=anns.filter(a=>a.submittedAt>Date.now()-14*DAY).length/14;
  const remaining=ts.length*p.overlap-anns.filter(a=>a.status!=='rejected').length;
  return {ts,c,total:ts.length,anns,acceptRate:acc+rej?acc/(acc+rej):null,agreement:ag.kappa!=null?ag.kappa:ag.mean,ag,gold:gold.length?gold.reduce((a,b)=>a+b,0)/gold.length:null,billed:c['Complete']*p.pricePerTask,eta:doneDays?Math.ceil(Math.max(0,remaining)/doneDays):null,remaining};
}
PL.projStats=projStats;
function progressBar(st){const t=st.total||1;return `<div class="bar multi" title="${st.c['Complete']} complete, ${st.c['Needs review']} in review, ${st.c['In progress']} in progress"><i style="width:${st.c['Complete']/t*100}%;background:var(--good)"></i><i style="width:${st.c['Needs review']/t*100}%;background:var(--warn)"></i><i style="width:${st.c['In progress']/t*100}%;background:var(--info)"></i></div>`}

/* ---------- Overview ---------- */
V.overview=function(el,args){
  const me=PL.me(); PL.crumb(me.role==='client'?me.name+' · Projects':'Overview');
  const projects=PL.visibleProjects(); const sel=args[0]&&projects.find(p=>p.id===args[0]);
  const list=sel?[sel]:projects; const stats=list.map(p=>({p,st:projStats(p)}));
  const tot=stats.reduce((o,{st})=>{o.total+=st.total;o.done+=st.c['Complete'];o.billed+=st.billed;o.anns+=st.anns.length;o.acc+=st.anns.filter(a=>a.status==='accepted').length;o.rej+=st.anns.filter(a=>a.status==='rejected').length;return o},{total:0,done:0,billed:0,anns:0,acc:0,rej:0});
  const agVals=stats.map(x=>x.st.agreement).filter(v=>v!=null); const ag=agVals.length?agVals.reduce((a,b)=>a+b,0)/agVals.length:null;
  const etas=stats.map(x=>x.st.eta).filter(v=>v!=null);
  // throughput chart
  const days=[...Array(14)].map((_,i)=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime()-(13-i)*DAY});
  const series=list.map((p,i)=>({p,i,vals:days.map(d=>S().tasks.filter(t=>t.projectId===p.id).flatMap(t=>t.annotations).filter(a=>a.submittedAt>=d&&a.submittedAt<d+DAY).length)}));
  const maxV=Math.max(1,...days.map((_,di)=>series.reduce((s,x)=>s+x.vals[di],0)));
  const W=700,H=200,pad=28,bw=(W-pad-8)/14;
  let bars='';days.forEach((d,di)=>{let y=H-22;series.forEach(sr=>{const v=sr.vals[di];if(!v)return;const h=v/maxV*(H-44);y-=h;bars+=`<rect x="${pad+di*bw+4}" y="${y}" width="${bw-8}" height="${h}" fill="var(--c${(S().projects.indexOf(sr.p)%6)+1})"><title>${esc(sr.p.name)}: ${v}</title></rect>`});bars+=`<text x="${pad+di*bw+bw/2}" y="${H-6}" text-anchor="middle">${new Date(d).getDate()}</text>`});
  const grid=[0,0.5,1].map(f=>{const y=H-22-f*(H-44);return `<line x1="${pad}" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${pad-6}" y="${y+4}" text-anchor="end">${Math.round(f*maxV)}</text>`}).join('');
  const recent=list.flatMap(p=>S().tasks.filter(t=>t.projectId===p.id).flatMap(t=>t.annotations.filter(a=>a.reviewedAt).map(a=>({a,t,p})))).sort((x,y)=>y.a.reviewedAt-x.a.reviewedAt).slice(0,6);
  el.innerHTML=`<div class="page-h"><div class="t"><h1>${me.role==='client'?'Your projects':'Overview'}</h1><p>${me.role==='client'?'Progress, quality and cost for the work your labelling team is doing for you.':'All active labelling and evaluation work across clients.'}</p></div>
   <select id="pf" aria-label="Project"><option value="">All projects (${projects.length})</option>${projects.map(p=>`<option value="${p.id}" ${sel===p?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>
  ${projects.length?`<div class="kpis" id="kpis">
   <div class="kpi"><div class="k">Tasks complete</div><div class="v">${PL.pct(tot.total?tot.done/tot.total:0)}</div><div class="d">${tot.done} of ${tot.total} tasks</div></div>
   <div class="kpi"><div class="k">Labels submitted</div><div class="v">${PL.num(tot.anns)}</div><div class="d">Including overlap for agreement</div></div>
   <div class="kpi"><div class="k">Review acceptance</div><div class="v">${PL.pct(tot.acc+tot.rej?tot.acc/(tot.acc+tot.rej):null)}</div><div class="d">${tot.rej} returned for rework</div></div>
   <div class="kpi"><div class="k">Agreement</div><div class="v">${PL.dec(ag)}</div><div class="d">κ or overlap score, 0–1</div></div>
   <div class="kpi"><div class="k">${me.role==='client'?'Invoiced to date':'Billable to date'}</div><div class="v">${PL.kes(tot.billed)}</div><div class="d">${etas.length?'Finishes in about '+Math.max(...etas)+' days':'No throughput yet'}</div></div>
  </div>
  <div class="grid2 wl" style="margin-top:16px">
   <div class="panel"><div class="panel-h"><h3>Labels submitted per day</h3><span class="small muted">Last 14 days</span></div><div class="panel-b"><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Labels per day">${grid}${bars}</svg>
    <div class="legend" style="margin-top:8px">${list.map(p=>`<span><i class="dot" style="background:var(--c${(S().projects.indexOf(p)%6)+1})"></i>${esc(p.name)}</span>`).join('')}</div></div></div>
   <div class="panel"><div class="panel-h"><h3>Latest QA decisions</h3></div><div class="panel-b" style="padding:0">${recent.length?`<table class="tbl"><tbody>${recent.map(({a,t,p})=>`<tr>${PL.td('Task',`<span class="mono">${t.id}</span> <span class="muted small">${esc(p.name)}</span>`,'first')}${PL.td('Decision',PL.statusPill(a.status))}${PL.td('When',`<span class="small muted">${PL.ago(a.reviewedAt)}</span>`)}</tr>`).join('')}</tbody></table>`:'<div class="empty">No reviews yet.</div>'}</div></div>
  </div>
  <div class="panel" style="margin-top:16px"><div class="panel-h"><h3>Project progress</h3><div class="legend"><span><i class="dot" style="background:var(--good)"></i>Complete</span><span><i class="dot" style="background:var(--warn)"></i>In review</span><span><i class="dot" style="background:var(--info)"></i>In progress</span></div></div>
   <table class="tbl"><thead><tr><th>Project</th><th>Type</th><th style="width:200px">Progress</th><th class="num">Agreement</th><th class="num">Accuracy vs gold</th><th class="num">Billable</th><th>Due</th></tr></thead><tbody>
   ${stats.map(({p,st})=>`<tr>${PL.td('Project',`<a class="rowlink" href="#/project/${p.id}">${esc(p.name)}</a><div class="small muted">${esc(PL.user(p.client).name)}</div>`,'first')}${PL.td('Type',PL.typeName[p.type])}${PL.td('Progress',`${progressBar(st)}<div class="small muted" style="margin-top:3px">${st.c['Complete']}/${st.total} complete</div>`)}${PL.td('Agreement',PL.dec(st.agreement),'num')}${PL.td('Accuracy vs gold',PL.pct(st.gold),'num')}${PL.td('Billable',PL.kes(st.billed),'num')}${PL.td('Due',PL.date(p.due))}</tr>`).join('')}
   </tbody></table></div>`:`<div class="panel"><div class="empty"><h3>No projects yet</h3><p>${me.role==='client'?'Your projects will appear here once work starts.':'Create a project to start labelling.'}</p>${me.role==='admin'?'<a class="btn primary" href="#/projects">Go to projects</a>':''}</div></div>`}`;
  const pf=PL.$('#pf');pf&&(pf.onchange=()=>location.hash='#/overview'+(pf.value?'/'+pf.value:''));
};

/* ---------- Projects ---------- */
V.projects=function(el){
  PL.crumb('Projects'); const admin=PL.role()==='admin';
  let q='',type='',status='';
  el.innerHTML=`<div class="page-h"><div class="t"><h1>Projects</h1><p>Each project has its own task type, labels, guidelines, overlap for agreement and pay rate.</p></div>${admin?`<button class="btn primary" id="newP">${PL.icon('plus')}New project</button>`:''}</div>
  <div class="panel"><div class="filters"><input type="search" id="q" placeholder="Search projects or clients" aria-label="Search"><select id="ft" aria-label="Type"><option value="">All types</option>${Object.entries(PL.typeName).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><select id="fs" aria-label="Status"><option value="">Any status</option><option value="active">Active</option><option value="paused">Paused</option><option value="complete">Complete</option></select></div><div id="plist"></div></div>`;
  const draw=()=>{
    const list=PL.visibleProjects().filter(p=>(!type||p.type===type)&&(!status||p.status===status)&&(!q||(p.name+' '+PL.user(p.client).name).toLowerCase().includes(q)));
    PL.$('#plist').innerHTML=list.length?`<table class="tbl"><thead><tr><th>Project</th><th>Type</th><th>Status</th><th class="num">Tasks</th><th style="width:170px">Progress</th><th class="num">Pay per task</th><th>Due</th></tr></thead><tbody>${list.map(p=>{const st=projStats(p);return `<tr>${PL.td('Project',`<a class="rowlink" href="#/project/${p.id}">${esc(p.name)}</a><div class="small muted">${esc(PL.user(p.client).name)} · ${esc(p.language)}</div>`,'first')}${PL.td('Type',PL.typeName[p.type])}${PL.td('Status',PL.statusPill(p.status))}${PL.td('Tasks',st.total,'num')}${PL.td('Progress',progressBar(st))}${PL.td('Pay per task',PL.kes(p.payPerTask),'num')}${PL.td('Due',PL.date(p.due))}</tr>`}).join('')}</tbody></table>`:`<div class="empty"><h3>No matching projects</h3><p>Change the filters${admin?' or create a project':''}.</p></div>`;
  };
  PL.$('#q').oninput=e=>{q=e.target.value.toLowerCase();draw()};PL.$('#ft').onchange=e=>{type=e.target.value;draw()};PL.$('#fs').onchange=e=>{status=e.target.value;draw()};
  const n=PL.$('#newP');n&&(n.onclick=()=>projectForm());
  draw();
};
function projectForm(p){
  const edit=!!p; p=p||{name:'',client:'',type:'classify',labels:[],overlap:2,payPerTask:7,pricePerTask:14,avgSec:60,due:Date.now()+14*DAY,language:'Swahili',guidelines:'',status:'active'};
  const clients=S().users.filter(u=>u.role==='client');
  const defaults={classify:'Positive, Negative, Neutral',ner:'PER, ORG, LOC, MONEY, DATE',bbox:'Bottle, Packet, Tin',transcribe:'[noise], [unclear], [laughter], [en]',preference:'A, B, Tie, Both bad'};
  PL.modal({title:edit?'Edit project':'New project',wide:true,body:`
   <div class="grid2"><label class="f">Project name<input type="text" id="fName" value="${esc(p.name)}" placeholder="e.g. Sheng tweet sentiment"></label>
   <label class="f">Client<select id="fClient">${clients.map(c=>`<option value="${c.id}" ${p.client===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}<option value="__new">+ New client…</option></select></label></div>
   <label class="f" id="newClientWrap" style="display:none">New client name<input type="text" id="fNewClient" placeholder="Organisation name"></label>
   <div class="grid2"><label class="f">Task type<select id="fType" ${edit?'disabled':''}>${Object.entries(PL.typeName).map(([k,v])=>`<option value="${k}" ${p.type===k?'selected':''}>${v}</option>`).join('')}</select></label>
   <label class="f">Language<input type="text" id="fLang" value="${esc(p.language)}"></label></div>
   <label class="f">Labels <small>Comma-separated. For preference ranking keep A, B, Tie, Both bad.</small><input type="text" id="fLabels" value="${esc(p.labels.join(', ')||defaults[p.type])}"></label>
   <div class="grid3"><label class="f">Annotators per task<select id="fOverlap">${[1,2,3].map(n=>`<option ${p.overlap===n?'selected':''}>${n}</option>`).join('')}</select><small>2 or more lets you measure agreement</small></label>
   <label class="f">Pay per task (KES)<input type="number" id="fPay" min="1" value="${p.payPerTask}"></label>
   <label class="f">Client price per task (KES)<input type="number" id="fPrice" min="1" value="${p.pricePerTask}"></label></div>
   <div class="grid3"><label class="f">Expected minutes per task<input type="number" id="fAvg" min="0.2" step="0.1" value="${(p.avgSec/60).toFixed(1)}"></label><label class="f">Due date<input type="date" id="fDue" value="${new Date(p.due).toISOString().slice(0,10)}"></label><label class="f">Status<select id="fStatus">${['active','paused','complete'].map(s=>`<option value="${s}" ${p.status===s?'selected':''}>${s[0].toUpperCase()+s.slice(1)}</option>`).join('')}</select></label></div>
   <div id="payCheck"></div>
   <label class="f">Guidelines <small>Shown beside every task.</small><textarea id="fGuide" rows="4">${esc(p.guidelines)}</textarea></label>`,
   foot:`<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">${edit?'Save changes':'Create project'}</button>`,
   onMount:m=>{
     const chk=()=>{const pay=+m.querySelector('#fPay').value,mins=+m.querySelector('#fAvg').value;const hr=mins?pay/mins*60:0;const fl=S().settings.hourlyFloor;m.querySelector('#payCheck').innerHTML=`<div class="notice ${hr<fl?'warn':''}">At this pace a worker earns about ${PL.kes(hr)} an hour from piece rates. ${hr<fl?`That is below the ${PL.kes(fl)} hourly floor, so the floor top-up will apply. Consider a higher rate.`:`That is above the ${PL.kes(fl)} hourly floor.`}</div>`};
     ['#fPay','#fAvg'].forEach(s=>m.querySelector(s).oninput=chk);chk();
     m.querySelector('#fClient').onchange=e=>m.querySelector('#newClientWrap').style.display=e.target.value==='__new'?'flex':'none';
     m.querySelector('#fType').onchange=e=>m.querySelector('#fLabels').value=defaults[e.target.value];
     m.querySelector('#save').onclick=()=>{
       const name=m.querySelector('#fName').value.trim(); if(!name){PL.toast('Give the project a name.');return}
       let client=m.querySelector('#fClient').value;
       if(client==='__new'){const cn=m.querySelector('#fNewClient').value.trim();if(!cn){PL.toast('Enter the new client name.');return}const c={id:PL.uid('c'),name:cn,role:'client',org:true};S().users.push(c);client=c.id}
       const labels=m.querySelector('#fLabels').value.split(',').map(s=>s.trim()).filter(Boolean); if(!labels.length){PL.toast('Add at least one label.');return}
       Object.assign(p,{name,client,labels,language:m.querySelector('#fLang').value.trim(),overlap:+m.querySelector('#fOverlap').value,payPerTask:+m.querySelector('#fPay').value,pricePerTask:+m.querySelector('#fPrice').value,avgSec:Math.round(+m.querySelector('#fAvg').value*60),due:new Date(m.querySelector('#fDue').value).getTime()||p.due,status:m.querySelector('#fStatus').value,guidelines:m.querySelector('#fGuide').value.trim()});
       if(!edit){p.type=m.querySelector('#fType').value;p.id=PL.uid('p');p.created=Date.now();S().projects.push(p)}
       PL.save();PL.closeModal();PL.toast(edit?'Project saved.':'Project created. Import tasks to start labelling.');location.hash='#/project/'+p.id;PL.route();
     };
   }});
}

/* ---------- Project detail ---------- */
V.project=function(el,args){
  const p=PL.project(args[0]); if(!p||!PL.visibleProjects().includes(p)){location.hash='#/projects';return}
  PL.crumb(p.name); const admin=PL.role()==='admin',client=PL.role()==='client';
  let tab=args[1]||'tasks',fs='',q='';
  const st=projStats(p);
  el.innerHTML=`<div class="page-h"><div class="t"><div class="small muted"><a href="#/projects">Projects</a> / ${esc(PL.user(p.client).name)}</div><h1 style="margin-top:4px">${esc(p.name)}</h1><p>${PL.typeName[p.type]} · ${esc(p.language)} · ${p.overlap} annotator${p.overlap>1?'s':''} per task · ${PL.statusPill(p.status)}</p></div>
   <div class="row">${!client?`<a class="btn primary" href="#/annotate/${p.id}">${PL.icon('annotate')}Label tasks</a>`:''}${admin?`<button class="btn" id="imp">${PL.icon('upload')}Import tasks</button><button class="btn" id="edP">${PL.icon('edit')}Edit</button><button class="btn danger" id="delP">${PL.icon('trash')}Delete</button>`:''}<a class="btn" href="#/exports/${p.id}">${PL.icon('export')}Export</a></div></div>
  <div class="kpis"><div class="kpi"><div class="k">Complete</div><div class="v">${st.c['Complete']}/${st.total}</div><div class="d">${st.c['Needs review']} waiting for review</div></div>
   <div class="kpi"><div class="k">${M.metricName(p.type)}</div><div class="v">${PL.dec(st.agreement)}</div><div class="d">${st.ag.n} overlapping pairs</div></div>
   <div class="kpi"><div class="k">Accuracy vs gold</div><div class="v">${PL.pct(st.gold)}</div><div class="d">Against reference answers</div></div>
   <div class="kpi"><div class="k">Review acceptance</div><div class="v">${PL.pct(st.acceptRate)}</div><div class="d">Accepted ÷ reviewed</div></div>
   <div class="kpi"><div class="k">${client?'Price per task':'Pay / price per task'}</div><div class="v">${client?PL.kes(p.pricePerTask):PL.kes(p.payPerTask)}</div><div class="d">${client?'Billed when complete':'Client price '+PL.kes(p.pricePerTask)}</div></div></div>
  <div class="seg" style="margin:16px 0 12px"><button data-tab="tasks" class="${tab==='tasks'?'on':''}">Tasks</button><button data-tab="guide" class="${tab==='guide'?'on':''}">Guidelines and settings</button></div>
  <div id="tabBody"></div>`;
  PL.$$('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;PL.$$('[data-tab]').forEach(x=>x.classList.toggle('on',x===b));drawTab()});
  const drawTab=()=>{
    const body=PL.$('#tabBody');
    if(tab==='guide'){const tg=p.targets||{agree:0.8,accept:0.95,tat:48};const rv=st.anns.filter(a=>a.reviewedAt).map(a=>(a.reviewedAt-a.submittedAt)/3600000).sort((a,b)=>a-b);const tat=rv.length?rv[Math.floor(rv.length/2)]:null;const sec=st.anns.map(a=>a.seconds).sort((a,b)=>a-b);const med=sec.length?sec[Math.floor(sec.length/2)]:null;
      const rowT=(l,act,tgt,ok,fmt)=>`<tr>${PL.td('Measure',l,'first')}${PL.td('Target',fmt(tgt),'num')}${PL.td('Actual',act==null?'—':fmt(act),'num')}${PL.td('Status',act==null?'<span class="pill">No data</span>':ok?'<span class="pill good">On target</span>':'<span class="pill warn">Below target</span>')}</tr>`;
      body.innerHTML=`<div class="panel" style="margin-bottom:16px"><div class="panel-h"><h3>Quality and delivery against the agreed service level</h3><span class="small muted">What a client's vendor manager checks</span></div><table class="tbl"><thead><tr><th>Measure</th><th class="num">Target</th><th class="num">Actual</th><th>Status</th></tr></thead><tbody>
       ${rowT('Inter-annotator agreement',st.agreement,tg.agree,st.agreement>=tg.agree,x=>PL.dec(x))}
       ${rowT('Review acceptance rate',st.acceptRate,tg.accept,st.acceptRate>=tg.accept,x=>PL.pct(x))}
       ${rowT('Median time from submission to QA decision',tat,tg.tat,tat<=tg.tat,x=>Math.round(x)+' h')}
       ${rowT('Median handling time per task',med,p.avgSec*1.5,med<=p.avgSec*1.5,x=>(x/60).toFixed(1)+' min')}
       </tbody></table><div class="panel-b small muted" style="border-top:1px solid var(--line)">Access: annotators see only their own queue and never client names or other workers' labels. Every label, review and correction is stored with the person and time, and exports replace names with IDs by default.</div></div><div class="grid2"><div class="panel"><div class="panel-h"><h3>Guidelines</h3></div><div class="panel-b guide">${esc(p.guidelines)||'<span class="muted">No guidelines yet.</span>'}</div></div><div class="panel"><div class="panel-h"><h3>Settings</h3></div><div class="panel-b"><dl class="kv"><dt>Labels</dt><dd>${p.labels.map(l=>`<span class="pill" style="margin:0 4px 4px 0"><span class="dot" style="background:${PL.labelColour(p,l)}"></span>${esc(l)}</span>`).join('')}</dd><dt>Overlap</dt><dd>${p.overlap} per task</dd>${client?'':`<dt>Pay per task</dt><dd>${PL.kes(p.payPerTask)}</dd>`}<dt>Client price</dt><dd>${PL.kes(p.pricePerTask)}</dd><dt>Expected time</dt><dd>${(p.avgSec/60).toFixed(1)} min per task</dd><dt>Created</dt><dd>${PL.date(p.created)}</dd><dt>Due</dt><dd>${PL.date(p.due)}</dd></dl></div></div></div>`;return}
    body.innerHTML=`<div class="panel"><div class="filters"><input type="search" id="tq" placeholder="Search task text or ID" value="${esc(q)}" aria-label="Search tasks"><div class="seg" id="tfs">${['','Not started','In progress','Needs review','Complete'].map(s=>`<button data-s="${s}" class="${fs===s?'on':''}">${s||'All'} <span class="muted small">${s?st.c[s]:st.total}</span></button>`).join('')}</div></div><div id="tlist"></div></div>`;
    const drawList=()=>{
      const ts=S().tasks.filter(t=>t.projectId===p.id).filter(t=>(!fs||PL.taskStatus(t,p)===fs)&&(!q||(t.id+' '+JSON.stringify(t.data)).toLowerCase().includes(q)));
      PL.$('#tlist').innerHTML=ts.length?`<table class="tbl"><thead><tr><th>Task</th><th>Item</th><th>Status</th><th>Labels</th><th class="num">Agreement</th></tr></thead><tbody>${ts.map(t=>{const v=t.annotations.filter(a=>a.status!=='rejected');const s=v.length>1?M.pairScore(p.type,v[0].answer,v[1].answer):null;return `<tr data-t="${t.id}" style="cursor:pointer">${PL.td('Task',`<span class="mono">${t.id}</span>`,'first')}${PL.td('Item',`<span class="clip" style="display:block">${PL.taskPreview(p,t)}</span>`)}${PL.td('Status',PL.statusPill(PL.taskStatus(t,p)))}${PL.td('Labels',`${t.annotations.length} <span class="muted small">by ${t.annotations.map(a=>PL.initials(PL.user(a.userId).name)).join(', ')||'—'}</span>`)}${PL.td('Agreement',s==null?'—':PL.dec(s),'num')}</tr>`}).join('')}</tbody></table>`:`<div class="empty"><h3>No tasks here</h3><p>${admin&&!S().tasks.some(t=>t.projectId===p.id)?'Import data to create tasks.':'Try another filter.'}</p></div>`;
      PL.$$('#tlist [data-t]').forEach(r=>r.onclick=()=>taskModal(p,S().tasks.find(t=>t.id===r.dataset.t)));
    };
    PL.$('#tq').oninput=e=>{q=e.target.value.toLowerCase();drawList()};
    PL.$$('#tfs [data-s]').forEach(b=>b.onclick=()=>{fs=b.dataset.s;PL.$$('#tfs button').forEach(x=>x.classList.toggle('on',x===b));drawList()});
    drawList();
  };
  drawTab();
  if(admin){PL.$('#edP').onclick=()=>projectForm(p);PL.$('#imp').onclick=()=>importForm(p);
    PL.$('#delP').onclick=()=>PL.confirm('Delete project',`Delete <b>${esc(p.name)}</b> and its ${st.total} tasks and labels? This cannot be undone.`,'Delete project',()=>{S().projects=S().projects.filter(x=>x!==p);S().tasks=S().tasks.filter(t=>t.projectId!==p.id);PL.save();PL.toast('Project deleted.');location.hash='#/projects'},true)}
};
function taskModal(p,t){
  const canReview=['admin','reviewer'].includes(PL.role());
  PL.modal({title:`Task ${t.id}`,wide:true,body:`<div class="small muted">${PL.typeName[p.type]} · ${PL.statusPill(PL.taskStatus(t,p))}</div><div id="tEd"></div>
   <h3>Labels (${t.annotations.length})</h3>${t.annotations.length?`<table class="tbl"><thead><tr><th>Annotator</th><th>Answer</th><th>Status</th><th class="num">vs gold</th><th class="num">Time</th></tr></thead><tbody>${t.annotations.map(a=>`<tr>${PL.td('Annotator',esc(PL.user(a.userId).name),'first')}${PL.td('Answer',PL.answerSummary(p,t,a))}${PL.td('Status',PL.statusPill(a.status)+(a.comment?`<div class="small muted">${esc(a.comment)}</div>`:''))}${PL.td('vs gold',PL.pct(M.goldScore(p.type,a.answer,t.gold)),'num')}${PL.td('Time',Math.round(a.seconds/60*10)/10+' min','num')}</tr>`).join('')}</tbody></table>`:'<div class="muted">Nobody has labelled this task yet.</div>'}`,
   foot:`${canReview&&t.annotations.some(a=>a.status==='submitted')?`<a class="btn" href="#/review/${t.id}">Review this task</a>`:''}<button class="btn primary" data-close>Close</button>`,
   onMount:m=>{const first=t.annotations.find(a=>a.status!=='rejected');PL.editor(m.querySelector('#tEd'),p,t,first?first.answer:null,true,{showGold:false})}});
}
function importForm(p){
  const body={
    classify:`<label class="f">Paste one text per line, or upload a .txt/.csv file (first column used)<textarea id="iText" rows="8" placeholder="Nimetuma pesa lakini haijafika&#10;Naomba statement ya mwezi uliopita"></textarea></label><input type="file" id="iFile" accept=".txt,.csv">`,
    ner:`<label class="f">Paste one sentence per line, or upload a .txt/.csv file<textarea id="iText" rows="8" placeholder="Benki Kuu ya Kenya ilitoa ripoti jana."></textarea></label><input type="file" id="iFile" accept=".txt,.csv">`,
    preference:`<label class="f">One item per line: question | answer A | answer B<textarea id="iText" rows="8" placeholder="Bei ya mbolea ni ngapi? | Inategemea duka… | Shilingi 100"></textarea></label><input type="file" id="iFile" accept=".txt,.csv"><div class="small muted">CSV files: columns prompt, response_a, response_b.</div>`,
    bbox:`<label class="f">Upload images (JPG or PNG). They are resized in your browser and stored only on this device.<input type="file" id="iImg" accept="image/*" multiple></label><div class="row"><span class="small muted">Or add generated shelf images for practice</span><input type="number" id="iGen" min="0" max="20" value="0" style="width:80px"></div>`,
    transcribe:`<label class="f">Upload audio clips (MP3, WAV or OGG, up to 1.5 MB each). Stored only on this device.<input type="file" id="iAud" accept="audio/*" multiple></label><div class="row"><span class="small muted">Or re-add the sample Swahili clips</span><input type="number" id="iGen" min="0" max="8" value="0" style="width:80px"></div>`
  }[p.type];
  PL.modal({title:'Import tasks',body:body+`<div class="notice">New tasks join the queue straight away. ${p.overlap} annotator${p.overlap>1?'s':''} will label each one.</div>`,foot:`<button class="btn" data-close>Cancel</button><button class="btn primary" id="go">Import</button>`,onMount:m=>{
    const f=m.querySelector('#iFile'); f&&(f.onchange=async()=>{const txt=await f.files[0].text();m.querySelector('#iText').value=txt});
    m.querySelector('#go').onclick=async()=>{
      let added=0; const push=(data,gold)=>{S().tasks.push({id:PL.uid('t'),projectId:p.id,data,gold:gold==null?null:gold,created:Date.now(),annotations:[]});added++};
      if(p.type==='classify'||p.type==='ner'){m.querySelector('#iText').value.split(/\r?\n/).map(l=>l.split(',')[0].replace(/^"|"$/g,'').trim()).filter(l=>l&&!/^text$/i.test(l)).forEach(l=>push({text:l},p.type==='ner'?null:null))}
      if(p.type==='preference'){m.querySelector('#iText').value.split(/\r?\n/).forEach(l=>{if(/^prompt\s*,/i.test(l))return;const parts=l.includes('|')?l.split('|'):l.split(',');if(parts.length>=3)push({prompt:parts[0].trim(),a:parts[1].trim(),b:parts.slice(2).join(',').trim()})})}
      if(p.type==='bbox'){const files=[...(m.querySelector('#iImg').files||[])];for(const file of files){const d=await resizeImage(file);push({image:d.url,w:d.w,h:d.h,name:file.name})}const n=+m.querySelector('#iGen').value;for(let i=0;i<n;i++){const sc=20+Math.floor(Math.random()*900);push({scene:sc},PLData.shelfScene(sc).boxes)}}
      if(p.type==='transcribe'){const files=[...(m.querySelector('#iAud').files||[])];for(const file of files){if(file.size>1.5e6){PL.toast(file.name+' is over 1.5 MB and was skipped.');continue}const url=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(file)});push({audio:url,name:file.name})}const n=+m.querySelector('#iGen').value;const G=['Habari ya asubuhi, naomba kujua bei ya mfuko wa saruji leo.','Nimetuma pesa kwa M-Pesa lakini sijapokea ujumbe wa uthibitisho.','Duka letu linafunguliwa saa mbili asubuhi hadi saa moja jioni.','Mtoto ana homa tangu jana usiku, nifanye nini kabla ya kufika kliniki?','Tafadhali niletee lita kumi za maziwa kesho mapema.','Mvua imenyesha sana Kisumu wiki hii na barabara zimeharibika.','Bei ya mbolea imepanda kwa shilingi mia tano kwa gunia.','Naomba kuzungumza na mhudumu, sitaki kuongea na mashine.'];for(let i=0;i<n;i++)push({audio:'audio/clip'+String(i+1).padStart(2,'0')+'.mp3'},G[i])}
      if(!added){PL.toast('Nothing to import. Add some data first.');return}
      PL.save();PL.closeModal();PL.toast(added+' task'+(added>1?'s':'')+' added.');PL.route();
    };
  }});
}
function resizeImage(file){return new Promise(res=>{const img=new Image();img.onload=()=>{const sc=Math.min(1,800/img.width);const c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext('2d').drawImage(img,0,0,c.width,c.height);res({url:c.toDataURL('image/jpeg',0.78),w:c.width,h:c.height})};img.src=URL.createObjectURL(file)})}

/* ---------- Annotate ---------- */
function nextTask(p,uid,skipped){
  const ts=S().tasks.filter(t=>t.projectId===p.id&&!skipped.includes(t.id)&&!t.annotations.some(a=>a.userId===uid)&&t.annotations.filter(a=>a.status!=='rejected').length<p.overlap);
  ts.sort((a,b)=>b.annotations.length-a.annotations.length||a.created-b.created); return ts[0];
}
PL.session={skipped:{},done:0,earned:0};
V.annotate=function(el,args){
  const uid=PL.S().currentUser; const me=PL.me();
  if(!args[0]){
    PL.crumb('Label tasks');
    const ps=S().projects.filter(p=>p.status==='active');
    const returned=S().tasks.flatMap(t=>t.annotations.filter(a=>a.userId===uid&&a.status==='rejected').map(a=>({a,t,p:PL.project(t.projectId)}))).filter(x=>x.p);
    el.innerHTML=`<div class="page-h"><div class="t"><h1>Label tasks</h1><p>Hello ${esc(me.name.split(' ')[0])}. Pick a project. You are paid per task, and never less than ${PL.kes(S().settings.hourlyFloor)} for each hour you work.</p></div></div>
    ${returned.length?`<div class="panel" style="margin-bottom:16px"><div class="panel-h"><h3>Returned to you for rework</h3><span class="pill bad">${returned.length}</span></div><table class="tbl"><tbody>${returned.map(({a,t,p})=>`<tr>${PL.td('Task',`<span class="mono">${t.id}</span> <span class="small muted">${esc(p.name)}</span>`,'first')}${PL.td('Note',`<span class="small">${esc(a.comment||'See guidelines')}</span>`)}${PL.td('',`<a class="btn sm" href="#/annotate/${p.id}/${t.id}">Redo</a>`,'num')}</tr>`).join('')}</tbody></table></div>`:''}
    <div class="panel"><table class="tbl"><thead><tr><th>Project</th><th>Type</th><th class="num">Available to you</th><th class="num">Pay per task</th><th></th></tr></thead><tbody>${ps.map(p=>{const n=S().tasks.filter(t=>t.projectId===p.id&&!t.annotations.some(a=>a.userId===uid)&&t.annotations.filter(a=>a.status!=='rejected').length<p.overlap).length;return `<tr>${PL.td('Project',`<b>${esc(p.name)}</b><div class="small muted">${esc(p.language)}</div>`,'first')}${PL.td('Type',PL.typeName[p.type])}${PL.td('Available to you',n,'num')}${PL.td('Pay per task',PL.kes(p.payPerTask),'num')}${PL.td('',n?`<a class="btn sm primary" href="#/annotate/${p.id}">Start</a>`:'<span class="small muted">All done</span>','num')}</tr>`}).join('')}</tbody></table></div>`;
    return;
  }
  const p=PL.project(args[0]); if(!p){location.hash='#/annotate';return}
  const skipped=PL.session.skipped[p.id]=PL.session.skipped[p.id]||[];
  let t,redo=null;
  if(args[1]){t=S().tasks.find(x=>x.id===args[1]);redo=t&&t.annotations.find(a=>a.userId===uid&&a.status==='rejected')}
  if(!t)t=nextTask(p,uid,skipped);
  PL.crumb(p.name);
  if(!t){el.innerHTML=`<div class="panel"><div class="empty"><h3>No more tasks for you in this project</h3><p>Every task has its ${p.overlap} labels, or you have labelled the rest already.</p><div class="row" style="justify-content:center"><a class="btn" href="#/annotate">Choose another project</a>${skipped.length?'<button class="btn" id="unskip">Show skipped tasks again</button>':''}</div></div></div>`;const u=PL.$('#unskip');u&&(u.onclick=()=>{skipped.length=0;PL.route()});return}
  const start=Date.now();
  el.innerHTML=`<div class="work"><div class="work-main panel"><div class="taskbar"><a class="btn sm ghost" href="#/annotate">${PL.icon('back')}Projects</a><b>${esc(p.name)}</b><span class="mono muted">${t.id}</span>${redo?'<span class="pill bad">Rework</span>':''}<span class="spacer"></span><span class="timer" id="timer" title="Time on this task">0:00</span><button class="btn sm" id="skip">${PL.icon('skip')}Skip</button><button class="btn sm primary" id="submit">${PL.icon('check')}Submit <span class="kbd" style="color:inherit;border-color:rgba(255,255,255,.4);background:transparent">Ctrl ↵</span></button></div>
    ${redo?`<div class="notice warn" style="margin:12px 14px 0">Reviewer note: ${esc(redo.comment)}</div>`:''}<div class="panel-b" id="ed"></div></div>
   <aside class="stack"><div class="panel"><div class="panel-h"><h3>Guidelines</h3></div><div class="panel-b guide">${esc(p.guidelines)}</div></div>
    <div class="panel"><div class="panel-h"><h3>This session</h3></div><div class="panel-b"><dl class="kv"><dt>Tasks done</dt><dd id="sDone">${PL.session.done}</dd><dt>Piece earnings</dt><dd id="sEarn">${PL.kes(PL.session.earned)}</dd><dt>Pay per task</dt><dd>${PL.kes(p.payPerTask)}</dd><dt>Hourly floor</dt><dd>${PL.kes(S().settings.hourlyFloor)}</dd></dl></div></div></aside></div>`;
  const ed=PL.editor(PL.$('#ed'),p,t,redo?redo.answer:null,false);
  PL._timer=setInterval(()=>{const s=Math.floor((Date.now()-start)/1000);const tm=PL.$('#timer');tm&&(tm.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0'))},1000);
  const cleanup=()=>{ed.destroy&&ed.destroy();document.removeEventListener('keydown',kd);window.removeEventListener('hashchange',cleanup)};
  const submit=()=>{const err=ed.validate();if(err){PL.toast(err);return}
    const sec=Math.max(5,Math.round((Date.now()-start)/1000));
    if(redo){Object.assign(redo,{answer:ed.get(),status:'submitted',comment:'',reviewerId:null,reviewedAt:null,seconds:redo.seconds+sec,submittedAt:Date.now()})}
    else t.annotations.push({id:PL.uid('a'),userId:uid,answer:ed.get(),seconds:sec,startedAt:start,submittedAt:Date.now(),status:'submitted',reviewerId:null,comment:'',reviewedAt:null,paid:false});
    PL.session.done++;PL.session.earned+=p.payPerTask;PL.save();cleanup();PL.toast('Submitted. Loading the next task.');
    if(args[1]){location.hash='#/annotate/'+p.id}else PL.route();};
  const kd=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();submit()}};
  document.addEventListener('keydown',kd); window.addEventListener('hashchange',cleanup);
  PL.$('#submit').onclick=submit;
  PL.$('#skip').onclick=()=>{skipped.push(t.id);cleanup();if(args[1])location.hash='#/annotate/'+p.id;else PL.route()};
};

/* ---------- Review ---------- */
V.review=function(el,args){
  PL.crumb('Review');
  if(args[0]&&args[0].startsWith('t')){const t=S().tasks.find(x=>x.id===args[0]);if(t){const a=t.annotations.find(x=>x.status==='submitted')||t.annotations[0];return reviewItem(el,PL.project(t.projectId),t,a)}}
  const st=PL.reviewFilter=PL.reviewFilter||{pid:'',uid:'',status:'submitted',sort:'agree'};
  const draw=()=>{
    let rows=S().tasks.flatMap(t=>{const p=PL.project(t.projectId);if(!p)return [];const v=t.annotations.filter(a=>a.status!=='rejected');const s=v.length>1?M.pairScore(p.type,v[0].answer,v[1].answer):null;return t.annotations.map(a=>({a,t,p,s}))});
    rows=rows.filter(r=>(!st.pid||r.p.id===st.pid)&&(!st.uid||r.a.userId===st.uid)&&(!st.status||r.a.status===st.status));
    rows.sort(st.sort==='agree'?(x,y)=>(x.s==null?2:x.s)-(y.s==null?2:y.s):(x,y)=>y.a.submittedAt-x.a.submittedAt);
    const high=rows.filter(r=>r.a.status==='submitted'&&r.s!=null&&r.s>=0.9);
    PL.$('#rbody').innerHTML=`<div class="filters"><select id="rp" aria-label="Project"><option value="">All projects</option>${S().projects.map(p=>`<option value="${p.id}" ${st.pid===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
      <select id="ru" aria-label="Annotator"><option value="">All annotators</option>${S().users.filter(u=>u.role==='annotator').map(u=>`<option value="${u.id}" ${st.uid===u.id?'selected':''}>${esc(u.name)}</option>`).join('')}</select>
      <div class="seg">${[['submitted','Awaiting review'],['accepted','Accepted'],['rejected','Returned'],['','All']].map(([v,l])=>`<button data-st="${v}" class="${st.status===v?'on':''}">${l}</button>`).join('')}</div>
      <select id="rs" aria-label="Sort"><option value="agree" ${st.sort==='agree'?'selected':''}>Lowest agreement first</option><option value="new" ${st.sort==='new'?'selected':''}>Newest first</option></select><span class="spacer"></span>
      ${st.status==='submitted'?`<button class="btn sm good" id="bulk" ${high.length?'':'disabled'}>Accept ${high.length} with agreement ≥ 0.90</button>`:''}</div>
     ${rows.length?`<table class="tbl"><thead><tr><th>Task</th><th>Project</th><th>Annotator</th><th>Answer</th><th class="num">Agreement</th><th>Status</th><th>Submitted</th></tr></thead><tbody>${rows.slice(0,150).map(r=>`<tr data-a="${r.a.id}" data-t="${r.t.id}" style="cursor:pointer">${PL.td('Task',`<span class="mono">${r.t.id}</span>`,'first')}${PL.td('Project',esc(r.p.name))}${PL.td('Annotator',esc(PL.user(r.a.userId).name))}${PL.td('Answer',PL.answerSummary(r.p,r.t,r.a))}${PL.td('Agreement',r.s==null?'<span class="muted">single</span>':`<span style="color:${r.s<0.7?'var(--bad)':r.s<0.9?'var(--warn)':'var(--good)'}">${PL.dec(r.s)}</span>`,'num')}${PL.td('Status',PL.statusPill(r.a.status))}${PL.td('Submitted',`<span class="small muted">${PL.ago(r.a.submittedAt)}</span>`)}</tr>`).join('')}</tbody></table>`:'<div class="empty"><h3>Nothing to review</h3><p>All caught up for these filters.</p></div>'}`;
    PL.$('#rp').onchange=e=>{st.pid=e.target.value;draw()};PL.$('#ru').onchange=e=>{st.uid=e.target.value;draw()};PL.$('#rs').onchange=e=>{st.sort=e.target.value;draw()};
    PL.$$('#rbody [data-st]').forEach(b=>b.onclick=()=>{st.status=b.dataset.st;draw()});
    const bk=PL.$('#bulk');bk&&(bk.onclick=()=>PL.confirm('Bulk accept',`Accept ${high.length} submissions where both annotators agree at 0.90 or higher?`,'Accept all',()=>{high.forEach(r=>Object.assign(r.a,{status:'accepted',reviewerId:S().currentUser,reviewedAt:Date.now()}));PL.save();PL.toast(high.length+' accepted.');PL.renderNav();draw()}));
    PL.$$('#rbody [data-a]').forEach(tr=>tr.onclick=()=>{const t=S().tasks.find(x=>x.id===tr.dataset.t);reviewItem(el,PL.project(t.projectId),t,t.annotations.find(a=>a.id===tr.dataset.a))});
  };
  el.innerHTML=`<div class="page-h"><div class="t"><h1>Review</h1><p>Check each submission against the guidelines. Items where annotators disagree come first.</p></div></div><div class="panel" id="rbody"></div>`;
  draw();
};
function reviewItem(el,p,t,a){
  PL.crumb('Review '+t.id);
  const other=t.annotations.find(x=>x!==a&&x.status!=='rejected');
  const s=other?M.pairScore(p.type,a.answer,other.answer):null; const g=M.goldScore(p.type,a.answer,t.gold);
  el.innerHTML=`<div class="page-h"><div class="t"><div class="small muted"><a href="#/review">Review</a> / ${esc(p.name)}</div><h1 style="margin-top:4px">Task <span class="mono" style="font-size:18px">${t.id}</span></h1><p>${PL.typeName[p.type]} · labelled by ${esc(PL.user(a.userId).name)} in ${Math.round(a.seconds/6)/10} min · ${PL.statusPill(a.status)}</p></div>
   <div class="row"><button class="btn danger" id="rej">Return with note</button><button class="btn" id="cor">${PL.icon('edit')}Correct and accept</button><button class="btn primary" id="acc">${PL.icon('check')}Accept</button></div></div>
  <div class="kpis k3" style="margin-bottom:16px"><div class="kpi"><div class="k">Agreement with second label</div><div class="v">${s==null?'—':PL.dec(s)}</div><div class="d">${other?esc(PL.user(other.userId).name):'No second label yet'}</div></div><div class="kpi"><div class="k">Score against gold answer</div><div class="v">${PL.pct(g)}</div><div class="d">${t.gold!=null?'Reference answer on file':'No gold answer for this item'}</div></div><div class="kpi"><div class="k">Annotator acceptance rate</div><div class="v">${PL.pct(acceptRate(a.userId))}</div><div class="d">All projects</div></div></div>
  <div class="${other?'cmp':''}"><div class="panel" style="padding:0"><div class="panel-h"><h3>This submission</h3></div><div class="panel-b" id="edA"></div></div>${other?`<div class="panel" style="padding:0"><div class="panel-h"><h3>Second label · ${esc(PL.user(other.userId).name)}</h3>${PL.statusPill(other.status)}</div><div class="panel-b" id="edB"></div></div>`:''}</div>
  ${a.comment?`<div class="notice warn" style="margin-top:12px">Earlier note: ${esc(a.comment)}</div>`:''}`;
  PL.editor(PL.$('#edA'),p,t,a.answer,true,{showGold:true}); other&&PL.editor(PL.$('#edB'),p,t,other.answer,true);
  const done=msg=>{PL.save();PL.toast(msg);PL.renderNav();const next=S().tasks.flatMap(x=>x.annotations.filter(y=>y.status==='submitted').map(y=>x))[0];location.hash=next?'#/review':'#/review';PL.route()};
  PL.$('#acc').onclick=()=>{Object.assign(a,{status:'accepted',reviewerId:S().currentUser,reviewedAt:Date.now(),comment:''});done('Accepted.')};
  PL.$('#rej').onclick=()=>PL.modal({title:'Return with note',body:`<label class="f">What should the annotator fix? <small>They see this note when they redo the task. Time already spent still counts towards the hourly floor.</small><textarea id="note" rows="3"></textarea></label>`,foot:`<button class="btn" data-close>Cancel</button><button class="btn danger" id="ok">Return task</button>`,onMount:m=>m.querySelector('#ok').onclick=()=>{const n=m.querySelector('#note').value.trim();if(n.length<5){PL.toast('Write a short note for the annotator.');return}Object.assign(a,{status:'rejected',reviewerId:S().currentUser,reviewedAt:Date.now(),comment:n});PL.closeModal();done('Returned to '+PL.user(a.userId).name+'.')}});
  PL.$('#cor').onclick=()=>{PL.modal({title:'Correct and accept',wide:true,body:'<div id="edC"></div><div class="small muted">Your correction replaces the answer and is marked as reviewer-corrected in exports.</div>',foot:`<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Save correction</button>`,onMount:m=>{const ed=PL.editor(m.querySelector('#edC'),p,t,a.answer,false);m.querySelector('#ok').onclick=()=>{const err=ed.validate();if(err){PL.toast(err);return}ed.destroy&&ed.destroy();Object.assign(a,{answer:ed.get(),status:'accepted',corrected:true,reviewerId:S().currentUser,reviewedAt:Date.now()});PL.closeModal();done('Corrected and accepted.')}}})};
}
function acceptRate(uid){const as=S().tasks.flatMap(t=>t.annotations).filter(a=>a.userId===uid&&a.status!=='submitted');return as.length?as.filter(a=>a.status==='accepted').length/as.length:null}
PL.acceptRate=acceptRate;

/* ---------- Agreement ---------- */
V.agreement=function(el,args){
  PL.crumb('Agreement');
  const ps=PL.visibleProjects(); const p=ps.find(x=>x.id===args[0])||ps[0];
  if(!p){el.innerHTML='<div class="panel"><div class="empty"><h3>No projects</h3></div></div>';return}
  const ts=S().tasks.filter(t=>t.projectId===p.id); const ag=M.projectAgreement(p,ts);
  const ids=[...new Set(ts.flatMap(t=>t.annotations.map(a=>a.userId)))]; const client=PL.role()==='client';
  const nm=id=>client?'Annotator '+(ids.indexOf(id)+1):PL.user(id).name;
  const hist=[0,0,0,0,0];ag.perTask.forEach(x=>hist[Math.min(4,Math.floor(x.score*5))]++); const hm=Math.max(1,...hist);
  let conf='';
  if(p.type==='classify'||p.type==='preference'){const L=p.labels;const mtx=L.map(()=>L.map(()=>0));ag.catPairs.forEach(([x,y])=>{const i=L.indexOf(x),j=L.indexOf(y);if(i>=0&&j>=0)mtx[i][j]++});conf=`<div class="panel"><div class="panel-h"><h3>Where annotators disagree</h3><span class="small muted">First label (rows) vs second label (columns)</span></div><div class="panel-b"><table class="matrix"><tr><th></th>${L.map((l,i)=>`<th title="${esc(l)}">${i+1}</th>`).join('')}</tr>${L.map((l,i)=>`<tr><th style="text-align:left">${i+1}. ${esc(l)}</th>${mtx[i].map((v,j)=>`<td style="background:${v?(i===j?'color-mix(in srgb,var(--good) '+Math.min(60,v*12)+'%,transparent)':'color-mix(in srgb,var(--bad) '+Math.min(60,v*20)+'%,transparent)'):''}">${v||''}</td>`).join('')}</tr>`).join('')}</table></div></div>`}
  const perAnn=ids.map(id=>{const sc=[];ts.forEach(t=>t.annotations.forEach(a=>{if(a.userId===id){const g=M.goldScore(p.type,a.answer,t.gold);if(g!=null)sc.push(g)}}));return {id,n:ts.filter(t=>t.annotations.some(a=>a.userId===id)).length,gold:sc.length?sc.reduce((a,b)=>a+b,0)/sc.length:null}}).sort((a,b)=>(b.gold||0)-(a.gold||0));
  const pairs=Object.entries(ag.perPair).map(([k,v])=>({a:k.split('|')[0],b:k.split('|')[1],n:v.length,m:v.reduce((x,y)=>x+y,0)/v.length})).sort((x,y)=>x.m-y.m);
  const val=ag.kappa!=null?ag.kappa:ag.mean; const band=val==null?'':val>=0.8?'Strong':val>=0.6?'Acceptable':'Weak: tighten the guidelines';
  el.innerHTML=`<div class="page-h"><div class="t"><h1>Inter-annotator agreement</h1><p>How often two independent annotators give the same answer. Buyers usually expect 0.80 or above.</p></div><select id="ap" aria-label="Project">${ps.map(x=>`<option value="${x.id}" ${x===p?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div>
  <div class="kpis k4"><div class="kpi"><div class="k">${M.metricName(p.type)}</div><div class="v">${PL.dec(val)}</div><div class="d">${band}</div></div>
   <div class="kpi"><div class="k">Raw agreement</div><div class="v">${PL.pct(ag.mean)}</div><div class="d">Mean pair score</div></div>
   <div class="kpi"><div class="k">Overlapping pairs</div><div class="v">${ag.n}</div><div class="d">Tasks with 2+ labels</div></div>
   <div class="kpi"><div class="k">Below 0.70</div><div class="v">${ag.perTask.filter(x=>x.score<0.7).length}</div><div class="d">Sent to review first</div></div></div>
  <div class="grid2" style="margin-top:16px"><div class="panel"><div class="panel-h"><h3>Spread of pair scores</h3></div><div class="panel-b"><svg class="chart" viewBox="0 0 400 150">${hist.map((v,i)=>`<rect x="${20+i*76}" y="${125-v/hm*105}" width="60" height="${v/hm*105}" fill="${i<3?'var(--warn)':'var(--accent)'}"/><text x="${50+i*76}" y="142" text-anchor="middle">${(i/5).toFixed(1)}–${((i+1)/5).toFixed(1)}</text><text x="${50+i*76}" y="${120-v/hm*105}" text-anchor="middle">${v}</text>`).join('')}</svg></div></div>
   ${conf||`<div class="panel"><div class="panel-h"><h3>How the score works</h3></div><div class="panel-b guide">${{ner:'Two annotators agree on an entity only when the start, end and label all match. Span F1 = 2 × matches ÷ (entities from A + entities from B).',bbox:'Boxes are matched one to one by label, using the best overlap. Each match scores its intersection over union (IoU); unmatched boxes score 0.',transcribe:'Word error rate counts the substitutions, insertions and deletions needed to turn one transcript into the other, divided by the number of words. Tags such as [noise] are ignored.'}[p.type]}</div></div>`}</div>
  <div class="grid2" style="margin-top:16px"><div class="panel"><div class="panel-h"><h3>Annotator pairs</h3></div>${pairs.length?`<table class="tbl"><thead><tr><th>Pair</th><th class="num">Shared tasks</th><th class="num">Mean score</th></tr></thead><tbody>${pairs.map(x=>`<tr>${PL.td('Pair',esc(nm(x.a))+' · '+esc(nm(x.b)),'first')}${PL.td('Shared tasks',x.n,'num')}${PL.td('Mean score',PL.dec(x.m),'num')}</tr>`).join('')}</tbody></table>`:'<div class="empty">No overlapping labels yet.</div>'}</div>
   <div class="panel"><div class="panel-h"><h3>Accuracy against gold answers</h3></div>${perAnn.length?`<table class="tbl"><thead><tr><th>Annotator</th><th class="num">Tasks</th><th class="num">Score</th></tr></thead><tbody>${perAnn.map(x=>`<tr>${PL.td('Annotator',esc(nm(x.id)),'first')}${PL.td('Tasks',x.n,'num')}${PL.td('Score',PL.pct(x.gold),'num')}</tr>`).join('')}</tbody></table>`:'<div class="empty">No labels yet.</div>'}</div></div>
  <div class="panel" style="margin-top:16px"><div class="panel-h"><h3>Lowest-agreement tasks</h3></div>${ag.perTask.length?`<table class="tbl"><thead><tr><th>Task</th><th>Item</th><th>First label</th><th>Second label</th><th class="num">Score</th></tr></thead><tbody>${ag.perTask.sort((a,b)=>a.score-b.score).slice(0,8).map(x=>`<tr>${PL.td('Task',client?`<span class="mono">${x.task.id}</span>`:`<a class="mono" href="#/review/${x.task.id}">${x.task.id}</a>`,'first')}${PL.td('Item',`<span class="clip" style="display:block;max-width:300px">${PL.taskPreview(p,x.task)}</span>`)}${PL.td('First label',PL.answerSummary(p,x.task,x.a))}${PL.td('Second label',PL.answerSummary(p,x.task,x.b))}${PL.td('Score',PL.dec(x.score),'num')}</tr>`).join('')}</tbody></table>`:'<div class="empty">No overlapping labels yet.</div>'}</div>`;
  PL.$('#ap').onchange=e=>location.hash='#/agreement/'+e.target.value;
};
})();
