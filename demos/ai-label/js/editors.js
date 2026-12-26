/* Pentarch Label — annotation editors for the five task types */
(function(){
const esc=PL.esc;
function clone(x){return x==null?x:JSON.parse(JSON.stringify(x))}

/* ---------- classification ---------- */
function classify(el,p,t,ans,ro){
  let a=clone(ans)||{label:null,confidence:'Sure'};
  const draw=()=>{
    el.innerHTML=`<div class="text-sample">${esc(t.data.text)}</div>
    <div style="margin-top:14px" class="small muted">Choose one intent${ro?'':' (keys 1–'+p.labels.length+')'}</div>
    <div class="choice-grid" style="margin-top:8px">${p.labels.map((l,i)=>`<button class="choice ${a.label===l?'on':''}" data-l="${esc(l)}" ${ro?'disabled':''}><span class="dot" style="background:${PL.labelColour(p,l)}"></span><span style="flex:1">${esc(l)}</span>${ro?'':`<kbd>${i+1}</kbd>`}</button>`).join('')}</div>
    <div class="row" style="margin-top:12px"><span class="small muted">Confidence</span><div class="seg">${['Sure','Unsure'].map(c=>`<button data-c="${c}" class="${a.confidence===c?'on':''}" ${ro?'disabled':''}>${c}</button>`).join('')}</div></div>`;
    if(ro)return;
    el.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{a.label=b.dataset.l;draw()});
    el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{a.confidence=b.dataset.c;draw()});
  };
  draw();
  const key=e=>{if(ro||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;const n=+e.key;if(n>=1&&n<=p.labels.length){a.label=p.labels[n-1];draw()}};
  if(!ro)document.addEventListener('keydown',key);
  return {get:()=>a,validate:()=>a.label?null:'Choose an intent first.',destroy:()=>document.removeEventListener('keydown',key)};
}

/* ---------- named entities ---------- */
function tokens(text){const out=[];const re=/\S+/g;let m;while((m=re.exec(text))){out.push({s:m.index,e:m.index+m[0].length,w:m[0]})}return out}
function trimPunct(text,s,e){while(e>s&&/[.,;:!?”"’)]/.test(text[e-1]))e--;while(s<e&&/[“"(‘]/.test(text[s]))s++;return [s,e]}
function ner(el,p,t,ans,ro){
  let a=clone(ans)||{spans:[]}; let cur=p.labels[0]; let anchor=null; const text=t.data.text; const toks=tokens(text);
  const draw=()=>{
    const spans=a.spans.slice().sort((x,y)=>x.start-y.start);
    let html='',pos=0;
    const tokHtml=(s,e)=>{let h='';let last=s;toks.forEach((tk,i)=>{if(tk.s>=s&&tk.e<=e){h+=esc(text.slice(last,tk.s))+`<span class="tok ${anchor===i?'anchor':''}" data-i="${i}">${esc(tk.w)}</span>`;last=tk.e}});h+=esc(text.slice(last,e));return h};
    spans.forEach(sp=>{if(sp.start<pos)return;html+=tokHtml(pos,sp.start);const c=PL.labelColour(p,sp.label);html+=`<mark class="ent" style="background:color-mix(in srgb,${c} 22%,transparent);border-bottom:2px solid ${c}">${esc(text.slice(sp.start,sp.end))}<sup style="color:${c}">${sp.label}</sup></mark>`;pos=sp.end});
    html+=tokHtml(pos,text.length);
    el.innerHTML=`${ro?'':`<div class="row" style="margin-bottom:10px"><span class="small muted">Label</span>${p.labels.map((l,i)=>`<button class="label-chip ${cur===l?'on':''}" data-lab="${l}" style="${cur===l?`background:${PL.labelColour(p,l)}`:''}"><span class="dot" style="background:${cur===l?'#fff':PL.labelColour(p,l)}"></span>${l} <span class="kbd">${i+1}</span></button>`).join('')}</div>
      <div class="small muted" style="margin-bottom:8px">Drag across words, or tap the first word then the last word.</div>`}
    <div class="ner-text" id="nerText">${html}</div>
    <div style="margin-top:12px" class="span-list">${spans.length?spans.map(sp=>`<div class="span-item"><span class="pill" style="color:${PL.labelColour(p,sp.label)}">${sp.label}</span><span class="grow">${esc(text.slice(sp.start,sp.end))}</span><span class="mono muted">${sp.start}–${sp.end}</span>${ro?'':`<button class="btn sm ghost" data-del="${sp.start}:${sp.end}" aria-label="Remove">${PL.icon('x')}</button>`}</div>`).join(''):'<div class="small muted">No entities marked yet.</div>'}</div>`;
    if(ro)return;
    el.querySelectorAll('[data-lab]').forEach(b=>b.onclick=()=>{cur=b.dataset.lab;draw()});
    el.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const [s,e]=b.dataset.del.split(':').map(Number);a.spans=a.spans.filter(x=>!(x.start===s&&x.end===e));draw()});
    const box=el.querySelector('#nerText'); let down=null;
    box.addEventListener('pointerdown',e=>{const tk=e.target.closest('.tok');down=tk?+tk.dataset.i:null});
    box.addEventListener('pointerup',e=>{
      const tgt=document.elementFromPoint(e.clientX,e.clientY); const tk=tgt&&tgt.closest&&tgt.closest('.tok'); if(down==null||!tk){down=null;return}
      const up=+tk.dataset.i;
      if(up===down){ if(anchor==null){anchor=up;draw();return} add(Math.min(anchor,up),Math.max(anchor,up)); anchor=null; return }
      add(Math.min(down,up),Math.max(down,up)); anchor=null; down=null;
    });
  };
  const add=(i,j)=>{let [s,e]=trimPunct(text,toks[i].s,toks[j].e);a.spans=a.spans.filter(x=>x.end<=s||x.start>=e);a.spans.push({start:s,end:e,label:cur});draw()};
  draw();
  const key=e=>{if(ro||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;const n=+e.key;if(n>=1&&n<=p.labels.length){cur=p.labels[n-1];draw()}};
  if(!ro)document.addEventListener('keydown',key);
  return {get:()=>a,validate:()=>null,destroy:()=>document.removeEventListener('keydown',key)};
}

/* ---------- image boxes ---------- */
function sceneSvg(t){ if(t.data.image){return `<image href="${t.data.image}" x="0" y="0" width="${t.data.w}" height="${t.data.h}" preserveAspectRatio="none"/>`} return PLData.shelfScene(t.data.scene).svg }
function sceneSize(t){return t.data.image?{W:t.data.w,H:t.data.h}:{W:640,H:420}}
function bbox(el,p,t,ans,ro,opts={}){
  let a=clone(ans)||{boxes:[]}; let cur=p.labels[0]; let sel=-1; const {W,H}=sceneSize(t);
  const draw=()=>{
    const boxes=a.boxes.map((b,i)=>{const c=PL.labelColour(p,b.label);return `<g data-b="${i}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${i===sel?'rgba(255,255,255,.18)':'none'}" stroke="${c}" stroke-width="${i===sel?3.5:2.5}"/><rect x="${b.x}" y="${b.y-15}" width="${b.label.length*7+10}" height="15" fill="${c}"/><text x="${b.x+5}" y="${b.y-4}" fill="#fff" font-size="11" font-family="Instrument Sans" font-weight="600">${b.label}</text></g>`}).join('');
    const gold=(opts.showGold&&t.gold)?t.gold.map(b=>`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#111" stroke-dasharray="4 3" stroke-width="1.2"/>`).join(''):'';
    el.innerHTML=`${ro?'':`<div class="row" style="margin-bottom:10px"><span class="small muted">Class</span>${p.labels.map((l,i)=>`<button class="label-chip ${cur===l?'on':''}" data-lab="${l}" style="${cur===l?`background:${PL.labelColour(p,l)}`:''}"><span class="dot" style="background:${cur===l?'#fff':PL.labelColour(p,l)}"></span>${l} <span class="kbd">${i+1}</span></button>`).join('')}<span class="spacer"></span><span class="small muted">${a.boxes.length} boxes</span></div>`}
    <div class="bbox-wrap"><svg id="bsvg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${sceneSvg(t)}${gold}${boxes}<rect id="ghost" x="0" y="0" width="0" height="0" fill="rgba(13,107,95,.15)" stroke="#0d6b5f" stroke-dasharray="5 3" stroke-width="2"/></svg></div>
    ${ro?'':`<div class="row" style="margin-top:10px"><span class="small muted">Drag on the image to draw a box. Select a box to change its class or delete it.</span><span class="spacer"></span>${sel>=0?`<select id="selLab">${p.labels.map(l=>`<option ${a.boxes[sel].label===l?'selected':''}>${l}</option>`).join('')}</select><button class="btn sm danger" id="delBox">${PL.icon('trash')}Delete box</button>`:''}<button class="btn sm" id="undoBox" ${a.boxes.length?'':'disabled'}>Undo last</button></div>`}`;
    if(ro)return;
    el.querySelectorAll('[data-lab]').forEach(b=>b.onclick=()=>{cur=b.dataset.lab;if(sel>=0){a.boxes[sel].label=cur}draw()});
    const s=el.querySelector('#selLab'); s&&(s.onchange=()=>{a.boxes[sel].label=s.value;draw()});
    const d=el.querySelector('#delBox'); d&&(d.onclick=()=>{a.boxes.splice(sel,1);sel=-1;draw()});
    el.querySelector('#undoBox').onclick=()=>{a.boxes.pop();sel=-1;draw()};
    const svg=el.querySelector('#bsvg'),ghost=el.querySelector('#ghost'); let st=null;
    const pt=e=>{const r=svg.getBoundingClientRect();return {x:Math.max(0,Math.min(W,(e.clientX-r.left)/r.width*W)),y:Math.max(0,Math.min(H,(e.clientY-r.top)/r.height*H))}};
    svg.addEventListener('pointerdown',e=>{const g=e.target.closest('[data-b]');if(g){sel=+g.dataset.b;draw();return}st=pt(e);svg.setPointerCapture(e.pointerId)});
    svg.addEventListener('pointermove',e=>{if(!st)return;const q=pt(e);ghost.setAttribute('x',Math.min(st.x,q.x));ghost.setAttribute('y',Math.min(st.y,q.y));ghost.setAttribute('width',Math.abs(q.x-st.x));ghost.setAttribute('height',Math.abs(q.y-st.y))});
    svg.addEventListener('pointerup',e=>{if(!st)return;const q=pt(e);const b={x:Math.round(Math.min(st.x,q.x)),y:Math.round(Math.min(st.y,q.y)),w:Math.round(Math.abs(q.x-st.x)),h:Math.round(Math.abs(q.y-st.y)),label:cur};st=null;if(b.w>6&&b.h>6){a.boxes.push(b);sel=a.boxes.length-1}draw()});
  };
  draw();
  const key=e=>{if(ro||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;const n=+e.key;if(n>=1&&n<=p.labels.length){cur=p.labels[n-1];if(sel>=0)a.boxes[sel].label=cur;draw()}if((e.key==='Delete'||e.key==='Backspace')&&sel>=0){a.boxes.splice(sel,1);sel=-1;draw()}};
  if(!ro)document.addEventListener('keydown',key);
  return {get:()=>a,validate:()=>a.boxes.length?null:'Draw at least one box, or skip the task if the image has no products.',destroy:()=>document.removeEventListener('keydown',key)};
}

/* ---------- audio transcription ---------- */
function machineDraft(text){ // simulated ASR first pass (demo)
  const r=PLData.rng(text.length*31); return text.split(' ').map(w=>{const x=r();if(x<0.1)return w.replace(/a/g,'e');if(x<0.15)return '[unclear]';return w}).join(' ').replace(/[.,?]/g,'').toLowerCase();
}
function transcribe(el,p,t,ans,ro){
  let a=clone(ans)||{text:''};
  el.innerHTML=`<div class="audio-box"><canvas class="wave" id="wave" width="900" height="64" aria-hidden="true"></canvas>
   <audio id="aud" src="${t.data.audio}" preload="auto" controls style="width:100%"></audio>
   ${ro?'':`<div class="row" style="margin-top:10px"><span class="small muted">Speed</span><div class="seg" id="spd">${[0.75,1,1.25].map(s=>`<button data-s="${s}" class="${s===1?'on':''}">${s}×</button>`).join('')}</div><button class="btn sm" id="back3">${PL.icon('replay')}Back 3 s</button><span class="spacer"></span><span class="small muted">Clip: synthetic Swahili voice (sample)</span></div>`}</div>
   ${ro?`<div class="text-sample" style="font-size:15px;margin-top:12px">${esc(a.text)||'<span class="muted">Empty</span>'}</div>`:`
   <div class="row" style="margin:14px 0 8px"><span class="small muted">Insert tag</span>${p.labels.map(l=>`<button class="btn sm" data-tag="${esc(l)}">${esc(l)}</button>`).join('')}<span class="spacer"></span><button class="btn sm" id="draft">Machine first pass <span class="demo-tag">demo</span></button></div>
   <textarea id="tx" rows="4" style="width:100%;font-size:16px" placeholder="Andika unachosikia… (type what you hear)">${esc(a.text)}</textarea>
   <div class="small muted" style="margin-top:6px"><span class="kbd">Ctrl</span>+<span class="kbd">Space</span> plays or pauses the clip.</div>`}`;
  const aud=el.querySelector('#aud');
  // waveform
  (async()=>{try{const c=el.querySelector('#wave');const buf=await (await fetch(t.data.audio)).arrayBuffer();const ac=new (window.AudioContext||window.webkitAudioContext)();const ab=await ac.decodeAudioData(buf);const d=ab.getChannelData(0);const g=c.getContext('2d');const n=180,step=Math.floor(d.length/n);g.clearRect(0,0,900,64);g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--accent');for(let i=0;i<n;i++){let m=0;for(let j=0;j<step;j++)m=Math.max(m,Math.abs(d[i*step+j]||0));const h=Math.max(2,m*60);g.fillRect(i*5,32-h/2,3,h)}ac.close&&ac.close()}catch(e){}})();
  if(ro)return {get:()=>a,validate:()=>null,destroy(){}};
  const tx=el.querySelector('#tx');
  tx.oninput=()=>a.text=tx.value;
  el.querySelectorAll('[data-tag]').forEach(b=>b.onclick=()=>{const s=tx.selectionStart||tx.value.length;tx.value=tx.value.slice(0,s)+b.dataset.tag+' '+tx.value.slice(s);a.text=tx.value;tx.focus()});
  el.querySelector('#draft').onclick=()=>{tx.value=machineDraft(typeof t.gold==='string'?t.gold:'');a.text=tx.value;PL.toast('Machine first pass inserted. Correct every word before submitting.')};
  el.querySelectorAll('#spd [data-s]').forEach(b=>b.onclick=()=>{aud.playbackRate=+b.dataset.s;el.querySelectorAll('#spd button').forEach(x=>x.classList.toggle('on',x===b))});
  el.querySelector('#back3').onclick=()=>{aud.currentTime=Math.max(0,aud.currentTime-3);aud.play()};
  const key=e=>{if(e.ctrlKey&&e.code==='Space'){e.preventDefault();aud.paused?aud.play():aud.pause()}};
  document.addEventListener('keydown',key);
  return {get:()=>a,validate:()=>a.text.trim().length<3?'Type the transcription first.':null,destroy:()=>{document.removeEventListener('keydown',key);aud.pause()}};
}

/* ---------- pairwise preference ---------- */
const RUB=['Accurate','Helpful','Safe','Natural Swahili'];
function preference(el,p,t,ans,ro){
  let a=clone(ans)||{choice:null,strength:1,rubric:{A:[],B:[]},reason:''};
  const draw=()=>{
    const resp=k=>`<div class="resp ${a.choice===k?'on':''}"><div class="resp-h">Answer ${k}${a.choice===k?'<span class="pill acc" style="margin-left:auto">Preferred</span>':''}</div><div class="resp-b">${esc(t.data[k.toLowerCase()])}</div>
      <div class="resp-f">${RUB.map(r=>`<label style="display:inline-flex;gap:5px;align-items:center"><input type="checkbox" data-rub="${k}" value="${r}" ${a.rubric[k].includes(r)?'checked':''} ${ro?'disabled':''}>${r}</label>`).join('')}</div></div>`;
    el.innerHTML=`<div class="prompt"><div class="small muted" style="margin-bottom:4px">User question</div>${esc(t.data.prompt)}</div>
    <div class="pref" style="margin-top:12px">${resp('A')}${resp('B')}</div>
    <div style="margin-top:14px" class="small muted">Which answer is better?${ro?'':' (keys 1–4)'}</div>
    <div class="choice-grid" style="margin-top:8px">${p.labels.map((l,i)=>`<button class="choice ${a.choice===l?'on':''}" data-ch="${l}" ${ro?'disabled':''}><span style="flex:1">${l==='A'||l==='B'?'Answer '+l+' is better':l==='Tie'?'About the same':'Both are bad'}</span>${ro?'':`<kbd>${i+1}</kbd>`}</button>`).join('')}</div>
    ${a.choice==='A'||a.choice==='B'?`<div class="row" style="margin-top:12px"><span class="small muted">How much better?</span><div class="seg">${[[1,'Slightly'],[2,'Clearly'],[3,'Much']].map(([v,l])=>`<button data-st="${v}" class="${a.strength===v?'on':''}" ${ro?'disabled':''}>${l}</button>`).join('')}</div></div>`:''}
    <label class="f" style="margin-top:12px">Reason <small>Required. One or two sentences a reviewer can check.</small><textarea id="why" rows="2" ${ro?'readonly':''}>${esc(a.reason)}</textarea></label>`;
    if(ro)return;
    el.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>{a.choice=b.dataset.ch;if(a.choice==='Tie'||a.choice==='Both bad')a.strength=0;else if(!a.strength)a.strength=1;draw()});
    el.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{a.strength=+b.dataset.st;draw()});
    el.querySelectorAll('[data-rub]').forEach(c=>c.onchange=()=>{const k=c.dataset.rub;a.rubric[k]=c.checked?[...new Set([...a.rubric[k],c.value])]:a.rubric[k].filter(x=>x!==c.value)});
    el.querySelector('#why').oninput=e=>a.reason=e.target.value;
  };
  draw();
  const key=e=>{if(ro||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;const n=+e.key;if(n>=1&&n<=4){a.choice=p.labels[n-1];if(n>2)a.strength=0;else if(!a.strength)a.strength=1;draw()}};
  if(!ro)document.addEventListener('keydown',key);
  return {get:()=>a,validate:()=>!a.choice?'Choose which answer is better.':(a.reason.trim().length<8?'Write a short reason for your choice.':null),destroy:()=>document.removeEventListener('keydown',key)};
}

PL.editor=function(el,p,t,ans,ro,opts){return ({classify,ner,bbox,transcribe,preference})[p.type](el,p,t,ans,ro,opts||{})};
/* compact read-only summary used in tables */
PL.answerSummary=function(p,t,a){
  if(!a)return '—'; const x=a.answer;
  switch(p.type){
    case 'classify':return `<span class="pill"><span class="dot" style="background:${PL.labelColour(p,x.label)}"></span>${esc(x.label)}</span>`;
    case 'ner':return x.spans.length?`<span class="pills">${x.spans.map(s=>`<span class="pill" style="color:${PL.labelColour(p,s.label)}">${s.label}: ${esc(t.data.text.slice(s.start,s.end))}</span>`).join('')}</span>`:'<span class="muted">No entities</span>';
    case 'bbox':{const c={};x.boxes.forEach(b=>c[b.label]=(c[b.label]||0)+1);return Object.entries(c).map(([k,v])=>`${v} ${k.toLowerCase()}${v>1?'s':''}`).join(', ')||'No boxes'}
    case 'transcribe':return `<span class="clip">${esc(x.text)}</span>`;
    case 'preference':return `<span class="pill acc">${x.choice==='A'||x.choice==='B'?'Prefers '+x.choice:x.choice}</span>`;
  }
};
PL.taskPreview=function(p,t){
  switch(p.type){case 'classify':case 'ner':return esc(t.data.text);case 'bbox':return 'Shelf image '+(t.data.image?t.data.name||'upload':'#'+t.data.scene);case 'transcribe':return esc(t.data.name||t.data.audio.split('/').pop());case 'preference':return esc(t.data.prompt)}
};
PL.sceneSvg=sceneSvg;PL.sceneSize=sceneSize;
})();
