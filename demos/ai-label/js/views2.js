/* Pentarch Label — workforce & pay, exports, settings */
(function(){
const esc=PL.esc,V=PL.views,S=()=>PL.S(),M=PLMetrics;

function payFor(uid){
  const fl=S().settings.hourlyFloor; let piece=0,sec=0,tasks=0,acc=0,rej=0,pend=0; const items=[];
  S().tasks.forEach(t=>{const p=PL.project(t.projectId);if(!p)return;t.annotations.forEach(a=>{if(a.userId!==uid||a.paid)return;tasks++;sec+=a.seconds;const pc=a.status==='rejected'?0:p.payPerTask;piece+=pc;a.status==='accepted'?acc++:a.status==='rejected'?rej++:pend++;items.push({a,t,p,pc})})});
  const hours=sec/3600,floor=hours*fl,payable=Math.max(piece,floor);
  return {piece,hours,floor,payable,topup:payable-piece,tasks,acc,rej,pend,items};
}
PL.payFor=payFor;
function goldScoreOf(uid){const sc=[];S().tasks.forEach(t=>{const p=PL.project(t.projectId);if(!p)return;t.annotations.forEach(a=>{if(a.userId!==uid)return;const g=M.goldScore(p.type,a.answer,t.gold);if(g!=null)sc.push(g)})});return sc.length?sc.reduce((a,b)=>a+b,0)/sc.length:null}
function excelLib(){return window.ExcelJS}
async function payrollXlsx(){
  const wb=new (excelLib().Workbook)(); wb.creator='Pentarch Label';
  const ws=wb.addWorksheet('Payroll',{views:[{state:'frozen',ySplit:4}]});
  ws.getCell('A1').value='Pentarch Label · payroll for unpaid work';ws.getCell('A1').font={bold:true,size:14};
  ws.getCell('A2').value='Hourly floor (KES)';ws.getCell('B2').value=S().settings.hourlyFloor;ws.getCell('B2').font={bold:true};
  const head=['Worker','Phone (M-Pesa)','County','Tasks','Hours logged','Piece earnings (KES)','Floor amount (KES)','Payable (KES)','Floor top-up (KES)','Accepted','Returned','Acceptance rate'];
  ws.addRow([]);const hr=ws.getRow(4);hr.values=head;hr.font={bold:true};hr.eachCell(c=>{c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFE1F0EC'}};c.border={bottom:{style:'thin'}}});
  let r=5; const ws2=S().users.filter(u=>u.role==='annotator'||u.role==='reviewer');
  ws2.forEach(u=>{const x=payFor(u.id);if(!x.tasks)return;const row=ws.getRow(r);
    row.values=[u.name,u.phone,u.county,x.tasks,+x.hours.toFixed(3),x.piece];
    row.getCell(7).value={formula:`E${r}*$B$2`};row.getCell(8).value={formula:`MAX(F${r},G${r})`};row.getCell(9).value={formula:`H${r}-F${r}`};
    row.getCell(10).value=x.acc;row.getCell(11).value=x.rej;row.getCell(12).value={formula:`IF(J${r}+K${r}=0,"",J${r}/(J${r}+K${r}))`};r++});
  const last=r-1; const tr=ws.getRow(r); tr.getCell(1).value='Total';tr.font={bold:true};
  ['D','E','F','G','H','I','J','K'].forEach(c=>tr.getCell(c).value={formula:`SUM(${c}5:${c}${last})`});
  ws.columns.forEach((c,i)=>c.width=[22,18,14,8,13,18,18,15,16,10,10,15][i]);
  ['F','G','H','I'].forEach(c=>ws.getColumn(c).numFmt='#,##0');ws.getColumn('E').numFmt='0.00';ws.getColumn('L').numFmt='0%';
  const ws3=wb.addWorksheet('Payout history');ws3.addRow(['Date','Worker','Period','Tasks','Hours','Piece (KES)','Floor (KES)','Paid (KES)','M-Pesa ref','Status']).font={bold:true};
  S().payouts.forEach(p=>ws3.addRow([new Date(p.date),PL.user(p.userId).name,p.period,p.tasks,p.hours,p.piece,Math.round(p.floor),p.amount,p.ref,p.status]));
  const n=S().payouts.length+1; ws3.addRow(['Total','','',{formula:`SUM(D2:D${n})`},{formula:`SUM(E2:E${n})`},{formula:`SUM(F2:F${n})`},{formula:`SUM(G2:G${n})`},{formula:`SUM(H2:H${n})`}]).font={bold:true};
  ws3.getColumn(1).numFmt='dd mmm yyyy';ws3.columns.forEach((c,i)=>c.width=[13,22,26,8,8,12,12,12,14,10][i]);
  const buf=await wb.xlsx.writeBuffer(); PL.download('pentarch-label-payroll.xlsx',new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
}

/* ---------- Workforce & pay (admin) ---------- */
V.workforce=function(el){
  PL.crumb('Workforce & pay'); const fl=S().settings.hourlyFloor;
  const people=S().users.filter(u=>u.role==='annotator'||u.role==='reviewer');
  const rows=people.map(u=>({u,x:payFor(u.id)})).filter(r=>r.u.role==='annotator'||r.x.tasks>0);
  const tot=rows.reduce((o,{x})=>{o.pay+=x.payable;o.top+=x.topup;o.h+=x.hours;return o},{pay:0,top:0,h:0});
  const paidTotal=S().payouts.reduce((s,p)=>s+p.amount,0);
  el.innerHTML=`<div class="page-h"><div class="t"><h1>Workforce and pay</h1><p>Piece rates with a guaranteed floor of ${PL.kes(fl)} for every hour worked, paid ${esc(S().settings.payoutDay.charAt(0).toLowerCase()+S().settings.payoutDay.slice(1))} by M-Pesa.</p></div>
   <div class="row"><button class="btn" id="addW">${PL.icon('plus')}Add worker</button><button class="btn" id="xls">${PL.icon('export')}Payroll to Excel</button><button class="btn primary" id="run" ${tot.pay?'':'disabled'}>Run payout <span class="demo-tag" style="background:rgba(255,255,255,.2);color:inherit;border-color:transparent">demo</span></button></div></div>
  <div class="kpis k4"><div class="kpi"><div class="k">Payable now</div><div class="v">${PL.kes(tot.pay)}</div><div class="d">Unpaid work since last payout</div></div>
   <div class="kpi"><div class="k">Floor top-ups</div><div class="v">${PL.kes(tot.top)}</div><div class="d">Paid where piece rates fall short</div></div>
   <div class="kpi"><div class="k">Effective hourly pay</div><div class="v">${PL.kes(tot.h?tot.pay/tot.h:0)}</div><div class="d">${(tot.pay&&tot.h?tot.pay/tot.h/fl:0).toFixed(1)}× the floor</div></div>
   <div class="kpi"><div class="k">Paid out to date</div><div class="v">${PL.kes(paidTotal)}</div><div class="d">${S().payouts.length} M-Pesa payments</div></div></div>
  <div class="panel" style="margin-top:16px"><div class="panel-h"><h3>Unpaid work by person</h3><span class="small muted">Rejected tasks earn no piece rate, but their time still counts towards the floor.</span></div>
  <table class="tbl"><thead><tr><th>Worker</th><th class="num">Tasks</th><th class="num">Hours</th><th class="num">Piece</th><th class="num">Floor</th><th class="num">Payable</th><th class="num">Acceptance</th><th class="num">Gold score</th><th class="num">Tasks / hour</th><th></th></tr></thead><tbody>
  ${rows.map(({u,x})=>`<tr class="${u.inactive?'muted':''}">${PL.td('Worker',`<b>${esc(u.name)}</b>${u.inactive?' <span class="pill">Inactive</span>':''}<div class="small muted">${u.role==='reviewer'?'Reviewer':'Annotator'} · ${esc(u.county)} · <span class="mono" style="white-space:nowrap">${esc(PL.mask(u.phone))}</span></div><div class="small muted">${esc((u.langs||[]).join(', '))}</div>`,'first')}${PL.td('Tasks',x.tasks,'num')}${PL.td('Hours',x.hours.toFixed(1),'num')}${PL.td('Piece',PL.kes(x.piece),'num')}${PL.td('Floor',PL.kes(x.floor),'num')}${PL.td('Payable',`<b>${PL.kes(x.payable)}</b>${x.topup>0.5?`<div class="small" style="color:var(--warn)">incl. ${PL.kes(x.topup)} top-up</div>`:''}`,'num')}${PL.td('Acceptance',PL.pct(PL.acceptRate(u.id)),'num')}${PL.td('Gold score',PL.pct(goldScoreOf(u.id)),'num')}${PL.td('Tasks / hour',x.hours?(x.tasks/x.hours).toFixed(0):'—','num')}${PL.td('',`<div class="row" style="justify-content:flex-end;gap:6px;flex-wrap:nowrap"><button class="btn sm" data-stmt="${u.id}">Statement</button><button class="btn sm ghost" data-edit="${u.id}" aria-label="Edit">${PL.icon('edit')}</button></div>`,'num')}</tr>`).join('')}
  </tbody></table></div>
  <div class="panel" style="margin-top:16px"><div class="panel-h"><h3>Payout history</h3></div>${S().payouts.length?`<table class="tbl"><thead><tr><th>Date</th><th>Worker</th><th>Period</th><th class="num">Hours</th><th class="num">Amount</th><th>M-Pesa ref</th><th>Status</th></tr></thead><tbody>${S().payouts.slice().sort((a,b)=>b.date-a.date).map(p=>`<tr>${PL.td('Date',PL.date(p.date),'first')}${PL.td('Worker',esc(PL.user(p.userId).name))}${PL.td('Period',esc(p.period))}${PL.td('Hours',p.hours,'num')}${PL.td('Amount',PL.kes(p.amount),'num')}${PL.td('M-Pesa ref',`<span class="mono">${p.ref}</span>`)}${PL.td('Status','<span class="pill good">Paid</span> <span class="demo-tag">demo</span>')}</tr>`).join('')}</tbody></table>`:'<div class="empty">No payouts yet.</div>'}</div>`;
  PL.$('#xls').onclick=()=>payrollXlsx().then(()=>PL.toast('Payroll workbook downloaded.'));
  PL.$('#addW').onclick=()=>workerForm();
  PL.$$('[data-edit]').forEach(b=>b.onclick=()=>workerForm(PL.user(b.dataset.edit)));
  PL.$$('[data-stmt]').forEach(b=>b.onclick=()=>statement(b.dataset.stmt));
  PL.$('#run').onclick=()=>runPayout(rows.filter(r=>r.x.payable>0&&!r.u.inactive));
};
function runPayout(rows){
  const total=rows.reduce((s,r)=>s+Math.round(r.x.payable),0);
  PL.modal({title:'Run payout',body:`<div class="notice warn">Demo: this simulates an M-Pesa B2C bulk payment. No money moves.</div>
   <table class="tbl"><thead><tr><th>Worker</th><th>Phone</th><th class="num">Amount</th></tr></thead><tbody>${rows.map(r=>`<tr>${PL.td('Worker',esc(r.u.name),'first')}${PL.td('Phone',`<span class="mono">${esc(PL.mask(r.u.phone))}</span>`)}${PL.td('Amount',PL.kes(r.x.payable),'num')}</tr>`).join('')}<tr>${PL.td('Total','<b>Total</b>','first')}${PL.td('','')}${PL.td('Amount',`<b>${PL.kes(total)}</b>`,'num')}</tr></tbody></table><div id="prog"></div>`,
   foot:`<button class="btn" data-close>Cancel</button><button class="btn primary" id="go">Send ${PL.kes(total)}</button>`,onMount:m=>{
    m.querySelector('#go').onclick=()=>{const go=m.querySelector('#go');go.disabled=true;go.textContent='Sending…';let i=0;const prog=m.querySelector('#prog');
      const tick=()=>{if(i>=rows.length){PL.save();PL.closeModal();PL.toast(`Paid ${rows.length} people, ${PL.kes(total)} in total (demo).`);PL.route();return}
        const r=rows[i++];const ref='SL'+Math.random().toString(36).slice(2,10).toUpperCase();
        S().payouts.push({id:PL.uid('po'),userId:r.u.id,amount:Math.round(r.x.payable),piece:r.x.piece,floor:r.x.floor,hours:+r.x.hours.toFixed(2),tasks:r.x.tasks,date:Date.now(),ref,status:'Paid',period:'Fortnight ending '+new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short'})});
        r.x.items.forEach(it=>it.a.paid=true);
        prog.insertAdjacentHTML('beforeend',`<div class="small">${PL.icon('check')} ${esc(r.u.name)}: ${PL.kes(r.x.payable)} sent. Ref <span class="mono">${ref}</span></div>`);setTimeout(tick,380)};
      tick()};
  }});
}
function statement(uid){
  const u=PL.user(uid),x=payFor(uid); const fl=S().settings.hourlyFloor;
  const html=`<dl class="kv"><dt>Worker</dt><dd>${esc(u.name)}</dd><dt>M-Pesa number</dt><dd class="mono">${esc(PL.mask(u.phone))}</dd><dt>Tasks</dt><dd>${x.tasks} (${x.acc} accepted, ${x.pend} awaiting review, ${x.rej} returned)</dd><dt>Hours logged</dt><dd>${x.hours.toFixed(2)}</dd><dt>Piece earnings</dt><dd>${PL.kes(x.piece)}</dd><dt>Floor (${x.hours.toFixed(2)} h × ${PL.kes(fl)})</dt><dd>${PL.kes(x.floor)}</dd><dt>Payable</dt><dd><b>${PL.kes(x.payable)}</b></dd></dl>
   <table class="tbl" style="margin-top:8px"><thead><tr><th>Task</th><th>Project</th><th>Status</th><th class="num">Minutes</th><th class="num">Piece</th></tr></thead><tbody>${x.items.slice(0,60).map(it=>`<tr>${PL.td('Task',`<span class="mono">${it.t.id}</span>`,'first')}${PL.td('Project',esc(it.p.name))}${PL.td('Status',PL.statusPill(it.a.status))}${PL.td('Minutes',(it.a.seconds/60).toFixed(1),'num')}${PL.td('Piece',PL.kes(it.pc),'num')}</tr>`).join('')}</tbody></table>`;
  PL.modal({title:'Pay statement',wide:true,body:html,foot:`<button class="btn" id="csv">Download CSV</button><button class="btn primary" data-close>Close</button>`,onMount:m=>m.querySelector('#csv').onclick=()=>{const lines=[['task','project','status','minutes','piece_kes']].concat(x.items.map(it=>[it.t.id,it.p.name,it.a.status,(it.a.seconds/60).toFixed(1),it.pc]));PL.download('statement-'+u.name.replace(/\s+/g,'-').toLowerCase()+'.csv',lines.map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv')}});
}
function workerForm(u){
  const edit=!!u; u=u||{name:'',role:'annotator',phone:'+254 7',county:'',langs:['Swahili','English']};
  PL.modal({title:edit?'Edit worker':'Add worker',body:`<div class="grid2"><label class="f">Full name<input type="text" id="wN" value="${esc(u.name)}"></label><label class="f">Role<select id="wR"><option value="annotator" ${u.role==='annotator'?'selected':''}>Annotator</option><option value="reviewer" ${u.role==='reviewer'?'selected':''}>Reviewer</option></select></label></div>
   <div class="grid2"><label class="f">M-Pesa number<input type="tel" id="wP" value="${esc(u.phone)}"></label><label class="f">County<input type="text" id="wC" value="${esc(u.county)}"></label></div>
   <label class="f">Languages <small>Comma-separated</small><input type="text" id="wL" value="${esc((u.langs||[]).join(', '))}"></label>
   <div class="notice">Every worker signs a written contract with Pentarch Systems Solutions, an NDA and a data-protection notice before their first task.</div>`,
   foot:`${edit?`<button class="btn danger" id="deact">${u.inactive?'Reactivate':'Deactivate'}</button><span class="spacer"></span>`:''}<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${edit?'Save':'Add worker'}</button>`,onMount:m=>{
    m.querySelector('#ok').onclick=()=>{const name=m.querySelector('#wN').value.trim(),phone=m.querySelector('#wP').value.trim();if(name.length<3){PL.toast('Enter the worker\'s full name.');return}const dg=phone.replace(/\D/g,'');if(!(edit&&phone===u.phone)&&!/^(254[71]\d{8}|0[71]\d{8})$/.test(dg)){PL.toast('Enter a Kenyan mobile number, e.g. +254 700 000 678.');return}
      Object.assign(u,{name,phone:(edit&&phone===u.phone)?phone:PL.mask(phone),role:m.querySelector('#wR').value,county:m.querySelector('#wC').value.trim(),langs:m.querySelector('#wL').value.split(',').map(s=>s.trim()).filter(Boolean)});
      if(!edit){u.id=PL.uid('u');S().users.push(u)}PL.save();PL.closeModal();PL.toast(edit?'Saved.':'Worker added.');PL.shell();PL.route()};
    const d=m.querySelector('#deact');d&&(d.onclick=()=>{u.inactive=!u.inactive;PL.save();PL.closeModal();PL.toast(u.inactive?'Deactivated. Their history and pay are kept.':'Reactivated.');PL.shell();PL.route()});
  }});
}

/* ---------- My earnings (annotator / reviewer) ---------- */
V.earnings=function(el){
  const u=PL.me(); PL.crumb('My earnings'); const x=payFor(u.id); const fl=S().settings.hourlyFloor;
  const mine=S().payouts.filter(p=>p.userId===u.id).sort((a,b)=>b.date-a.date);
  el.innerHTML=`<div class="page-h"><div class="t"><h1>My earnings</h1><p>You earn the piece rate for each task, and never less than ${PL.kes(fl)} for each hour you work. Pay goes to ${esc(PL.mask(u.phone))} by M-Pesa ${esc(S().settings.payoutDay.charAt(0).toLowerCase()+S().settings.payoutDay.slice(1))}.</p></div><button class="btn" id="st">View statement</button></div>
  <div class="kpis k4"><div class="kpi"><div class="k">Due at next payout</div><div class="v">${PL.kes(x.payable)}</div><div class="d">${x.topup>0.5?'Includes '+PL.kes(x.topup)+' floor top-up':'From piece rates'}</div></div>
  <div class="kpi"><div class="k">Hours this period</div><div class="v">${x.hours.toFixed(1)}</div><div class="d">${x.tasks} tasks</div></div>
  <div class="kpi"><div class="k">Acceptance rate</div><div class="v">${PL.pct(PL.acceptRate(u.id))}</div><div class="d">${x.rej} returned this period</div></div>
  <div class="kpi"><div class="k">Paid to date</div><div class="v">${PL.kes(mine.reduce((s,p)=>s+p.amount,0))}</div><div class="d">${mine.length} payments</div></div></div>
  <div class="panel" style="margin-top:16px"><div class="panel-h"><h3>Payments</h3></div>${mine.length?`<table class="tbl"><thead><tr><th>Date</th><th>Period</th><th class="num">Tasks</th><th class="num">Amount</th><th>M-Pesa ref</th></tr></thead><tbody>${mine.map(p=>`<tr>${PL.td('Date',PL.date(p.date),'first')}${PL.td('Period',esc(p.period))}${PL.td('Tasks',p.tasks,'num')}${PL.td('Amount',PL.kes(p.amount),'num')}${PL.td('M-Pesa ref',`<span class="mono">${p.ref}</span> <span class="demo-tag">demo</span>`)}</tr>`).join('')}</tbody></table>`:'<div class="empty">No payments yet.</div>'}</div>
  <div class="panel" style="margin-top:16px"><div class="panel-b guide"><b>Your rights on Pentarch projects.</b><ul><li>A written contract before any work, and pay in full every two weeks.</li><li>No graphic or violent content. If a task upsets you, skip it and tell your lead; skipping never affects your pay or rating.</li><li>You can see why any task was returned, and ask for a second review.</li></ul></div></div>`;
  PL.$('#st').onclick=()=>statement(u.id);
};

/* ---------- Exports ---------- */
function csvCell(v){v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function consensus(p,t){
  const v=t.annotations.filter(a=>a.status==='accepted');const pool=v.length?v:t.annotations.filter(a=>a.status!=='rejected'); if(!pool.length)return null;
  if(p.type==='classify'||p.type==='preference'){const c={};pool.forEach(a=>{const k=p.type==='classify'?a.answer.label:a.answer.choice;c[k]=(c[k]||0)+1});const best=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];return {value:best[0],votes:best[1],of:pool.length}}
  const cor=pool.find(a=>a.corrected)||pool[0]; return {value:cor.answer,from:cor.corrected?'reviewer-corrected':'first accepted'};
}
function records(p,opts){
  const ids={};let n=0; const anon=u=>opts.anon?(ids[u]=ids[u]||('ann_'+String(++n).padStart(3,'0'))):PL.user(u).name;
  return S().tasks.filter(t=>t.projectId===p.id).filter(t=>!opts.complete||PL.taskStatus(t,p)==='Complete').map(t=>{
    const c=consensus(p,t); const base={id:t.id,project:p.name,status:PL.taskStatus(t,p)};
    const data=Object.assign({},t.data); if(data.image)data.image='(uploaded image)'; if(data.audio&&data.audio.startsWith('data:'))data.audio='(uploaded audio)';
    if(p.type==='preference'&&opts.rlhf&&c){const w=c.value; if(w==='A'||w==='B')return {prompt:t.data.prompt,chosen:t.data[w.toLowerCase()],rejected:t.data[w==='A'?'b':'a'],votes:c.votes,of:c.of,task_id:t.id}; }
    const rec=Object.assign(base,{data,annotations:t.annotations.filter(a=>opts.rejected||a.status!=='rejected').map(a=>({annotator:anon(a.userId),status:a.status,corrected:!!a.corrected,seconds:a.seconds,answer:a.answer})),consensus:c?c.value:null});
    if(opts.gold)rec.gold=t.gold; return rec;
  }).filter(Boolean);
}
async function qaXlsx(p,opts){
  const wb=new (window.ExcelJS.Workbook)();
  const ws=wb.addWorksheet('Annotations');ws.addRow(['Task','Annotator','Status','Minutes','Pay (KES)','Price (KES)','Score vs gold']).font={bold:true};
  const ids={};let n=0;const anon=u=>opts.anon?(ids[u]=ids[u]||('ann_'+String(++n).padStart(3,'0'))):PL.user(u).name;
  S().tasks.filter(t=>t.projectId===p.id).forEach(t=>t.annotations.forEach(a=>{const g=M.goldScore(p.type,a.answer,t.gold);ws.addRow([t.id,anon(a.userId),a.status,+(a.seconds/60).toFixed(2),a.status==='rejected'?0:p.payPerTask,p.pricePerTask,g==null?'':+g.toFixed(3)])}));
  const last=ws.rowCount; ws.columns.forEach((c,i)=>c.width=[14,22,12,10,11,11,13][i]); ws.getColumn(7).numFmt='0%';
  const sm=wb.addWorksheet('Summary');sm.addRow(['Pentarch Label QA report: '+p.name]).font={bold:true,size:13};sm.addRow(['Generated',new Date()]);sm.getCell('B2').numFmt='dd mmm yyyy hh:mm';sm.addRow([]);
  sm.addRow(['Annotator','Labels','Accepted','Returned','Acceptance rate','Minutes','Pay (KES)','Mean score vs gold']).font={bold:true};
  const people=[...new Set(S().tasks.filter(t=>t.projectId===p.id).flatMap(t=>t.annotations.map(a=>anon(a.userId))))];
  people.forEach((name,i)=>{const r=5+i;sm.addRow([name,{formula:`COUNTIFS(Annotations!B2:B${last},A${r})`},{formula:`COUNTIFS(Annotations!B2:B${last},A${r},Annotations!C2:C${last},"accepted")`},{formula:`COUNTIFS(Annotations!B2:B${last},A${r},Annotations!C2:C${last},"rejected")`},{formula:`IF(C${r}+D${r}=0,"",C${r}/(C${r}+D${r}))`},{formula:`SUMIFS(Annotations!D2:D${last},Annotations!B2:B${last},A${r})`},{formula:`SUMIFS(Annotations!E2:E${last},Annotations!B2:B${last},A${r})`},{formula:`IFERROR(AVERAGEIFS(Annotations!G2:G${last},Annotations!B2:B${last},A${r}),"")`}])});
  const e=4+people.length; sm.addRow(['Total',{formula:`SUM(B5:B${e})`},{formula:`SUM(C5:C${e})`},{formula:`SUM(D5:D${e})`},{formula:`IF(C${e+1}+D${e+1}=0,"",C${e+1}/(C${e+1}+D${e+1}))`},{formula:`SUM(F5:F${e})`},{formula:`SUM(G5:G${e})`},{formula:`IFERROR(AVERAGE(Annotations!G2:G${last}),"")`}]).font={bold:true};
  sm.getColumn(5).numFmt='0%';sm.getColumn(8).numFmt='0%';sm.getColumn(7).numFmt='#,##0';sm.columns.forEach((c,i)=>c.width=[24,9,10,10,15,10,12,18][i]);
  const ag=M.projectAgreement(p,S().tasks.filter(t=>t.projectId===p.id));sm.addRow([]);sm.addRow([M.metricName(p.type),ag.kappa!=null?+ag.kappa.toFixed(3):(ag.mean!=null?+ag.mean.toFixed(3):'')]).font={bold:true};sm.addRow(['Overlapping pairs',ag.n]);
  const buf=await wb.xlsx.writeBuffer();PL.download(slug(p.name)+'-qa-report.xlsx',new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
}
function slug(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
function flatCsv(p,recs){
  if(p.type==='preference'&&recs[0]&&recs[0].chosen!==undefined)return [['task_id','prompt','chosen','rejected','votes','of']].concat(recs.map(r=>[r.task_id,r.prompt,r.chosen,r.rejected,r.votes,r.of]));
  const rows=[['task_id','status','item','annotator','annotation_status','answer','consensus']];
  recs.forEach(r=>{const item=r.data.text||r.data.prompt||r.data.audio||('scene '+(r.data.scene||''));const cons=typeof r.consensus==='string'?r.consensus:JSON.stringify(r.consensus);if(!r.annotations.length)rows.push([r.id,r.status,item,'','','',cons]);r.annotations.forEach(a=>rows.push([r.id,r.status,item,a.annotator,a.status,p.type==='classify'?a.answer.label:p.type==='preference'?a.answer.choice:p.type==='transcribe'?a.answer.text:JSON.stringify(a.answer),cons]))});
  return rows;
}
V.exports=function(el,args){
  PL.crumb('Exports'); const ps=PL.visibleProjects(); const p=ps.find(x=>x.id===args[0])||ps[0];
  if(!p){el.innerHTML='<div class="panel"><div class="empty"><h3>No projects to export</h3></div></div>';return}
  const o=PL.expOpts=PL.expOpts||{fmt:'jsonl',complete:false,gold:false,anon:true,rlhf:true,rejected:false};
  el.innerHTML=`<div class="page-h"><div class="t"><h1>Exports</h1><p>Download labelled data in the formats training teams use. Annotator names are replaced with IDs by default.</p></div></div>
  <div class="grid2 sl"><div class="panel"><div class="panel-h"><h3>Export settings</h3></div><div class="panel-b stack">
   <label class="f">Project<select id="ep">${ps.map(x=>`<option value="${x.id}" ${x===p?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
   <label class="f">Format<div class="seg" id="ef">${[['jsonl','JSONL'],['csv','CSV'],['xlsx','Excel QA report']].map(([v,l])=>`<button data-f="${v}" class="${o.fmt===v?'on':''}">${l}</button>`).join('')}</div></label>
   <label class="row chk"><input type="checkbox" id="oc" ${o.complete?'checked':''}> Only complete tasks (all labels accepted)</label>
   <label class="row chk"><input type="checkbox" id="oa" ${o.anon?'checked':''}> Replace annotator names with IDs</label>
   ${PL.role()==='client'?'':`<label class="row chk"><input type="checkbox" id="og" ${o.gold?'checked':''}> Include gold answers</label>`}
   <label class="row chk"><input type="checkbox" id="or" ${o.rejected?'checked':''}> Include returned labels</label>
   ${p.type==='preference'?`<label class="row chk"><input type="checkbox" id="ol" ${o.rlhf?'checked':''}> RLHF pairs (prompt, chosen, rejected)</label>`:''}
   <button class="btn primary" id="dl">${PL.icon('export')}Download</button><div class="small muted" id="cnt"></div></div></div>
   <div class="panel"><div class="panel-h"><h3>Preview</h3><span class="small muted">First 3 records</span></div><pre class="mono" id="pv" style="margin:0;padding:16px;white-space:pre-wrap;word-break:break-word;max-height:520px;overflow:auto;font-size:12px"></pre></div></div>`;
  const draw=()=>{const recs=records(p,o);PL.$('#cnt').textContent=recs.length+' records';
    PL.$('#pv').textContent=o.fmt==='jsonl'?recs.slice(0,3).map(r=>JSON.stringify(r)).join('\n'):o.fmt==='csv'?flatCsv(p,recs).slice(0,6).map(r=>r.map(csvCell).join(',')).join('\n'):'Workbook with two sheets:\n\nAnnotations: one row per label (task, annotator, status, minutes, pay, price, score vs gold)\nSummary: per-annotator counts and totals built with COUNTIFS, SUMIFS, AVERAGEIFS and IF formulas, plus the project agreement score.'};
  PL.$('#ep').onchange=e=>location.hash='#/exports/'+e.target.value;
  PL.$$('#ef [data-f]').forEach(b=>b.onclick=()=>{o.fmt=b.dataset.f;PL.$$('#ef button').forEach(x=>x.classList.toggle('on',x===b));draw()});
  [['#oc','complete'],['#oa','anon'],['#og','gold'],['#or','rejected'],['#ol','rlhf']].forEach(([s,k])=>{const c=PL.$(s);c&&(c.onchange=()=>{o[k]=c.checked;draw()})});
  PL.$('#dl').onclick=()=>{const recs=records(p,o);if(o.fmt==='xlsx'){qaXlsx(p,o).then(()=>PL.toast('QA report downloaded.'));return}if(!recs.length){PL.toast('No records match these settings.');return}
    if(o.fmt==='jsonl')PL.download(slug(p.name)+'.jsonl',recs.map(r=>JSON.stringify(r)).join('\n')+'\n','application/x-ndjson');
    else PL.download(slug(p.name)+'.csv','\ufeff'+flatCsv(p,recs).map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv');
    PL.toast(recs.length+' records exported.')};
  draw();
};

/* ---------- Settings & help ---------- */
V.settings=function(el){
  PL.crumb('Help & settings'); const admin=PL.role()==='admin'; const st=S().settings;
  el.innerHTML=`<div class="page-h"><div class="t"><h1>Help and settings</h1><p>Pentarch Label by Pentarch Systems: an annotation and evaluation workbench for Kenyan-language data.</p></div></div>
  <div class="grid2"><div class="panel"><div class="panel-h"><h3>Getting started</h3></div><div class="panel-b guide">
   <ul><li><b>Switch roles</b> at the top to see the operations lead, reviewer, annotator and client screens.</li><li><b>Label tasks</b> gives each annotator the next task automatically. Use number keys to pick labels and Ctrl + Enter to submit.</li><li><b>Named entities</b>: pick a label, then drag across words (or tap the first and last word).</li><li><b>Image boxes</b>: drag on the image; select a box to relabel or delete it.</li><li><b>Review</b> lists disagreements first. Accept, correct, or return with a note.</li><li><b>Exports</b> give JSONL, CSV or an Excel QA report with live formulas.</li></ul>
   <div class="row" style="margin-top:10px"><button class="btn" id="tour">${PL.icon('help')}Restart the tour</button></div></div></div>
   <div class="panel"><div class="panel-h"><h3>Preferences</h3></div><div class="panel-b stack">
   <div class="row"><span style="flex:1">Theme</span><div class="seg" id="th"><button data-t="light" class="${st.theme!=='dark'?'on':''}">Light</button><button data-t="dark" class="${st.theme==='dark'?'on':''}">Dark</button></div></div>
   ${admin?`<label class="f">Hourly pay floor (KES)<input type="number" id="sF" min="100" value="${st.hourlyFloor}"><small>Applied to every hour logged, whatever the piece rate.</small></label>
   <label class="f">Payout schedule<select id="sP">${['Every second Friday','Every Friday','Monthly, on the 28th'].map(x=>`<option ${st.payoutDay===x?'selected':''}>${x}</option>`).join('')}</select></label><button class="btn primary" id="sv">Save</button>`:''}</div></div></div>
  <div class="panel" style="margin-top:16px"><div class="panel-h"><h3>Demo data</h3></div><div class="panel-b stack"><p style="margin:0" class="guide">This demo runs entirely in your browser and saves to this device only. Clients, workers, texts and payouts are fictional samples. Audio clips are synthetic voices. M-Pesa payouts are simulated.</p>
   <div class="row"><button class="btn" id="rs">Reset demo data</button>${admin?'<button class="btn danger" id="em">Start with an empty workspace</button>':''}</div></div></div>`;
  PL.$('#tour').onclick=()=>{location.hash='#/overview';setTimeout(()=>PL.tour(0),300)};
  PL.$$('#th [data-t]').forEach(b=>b.onclick=()=>{st.theme=b.dataset.t;PL.save();PL.shell();PL.route()});
  const sv=PL.$('#sv');sv&&(sv.onclick=()=>{const f=+PL.$('#sF').value;if(f<100){PL.toast('The floor must be at least KES 100.');return}st.hourlyFloor=f;st.payoutDay=PL.$('#sP').value;PL.save();PL.toast('Settings saved.')});
  PL.$('#rs').onclick=()=>PL.confirm('Reset demo data','Restore the original sample projects, tasks and workers? Your changes will be lost.','Reset',()=>{PL.reset(false);PL.shell();location.hash='#/overview';PL.route();PL.toast('Demo data restored.')});
  const em=PL.$('#em');em&&(em.onclick=()=>PL.confirm('Empty workspace','Remove all sample projects, tasks, annotators and payouts?','Remove sample data',()=>{PL.reset(true);PL.shell();location.hash='#/projects';PL.route();PL.toast('Workspace emptied. Create your first project.')},true));
};
})();
