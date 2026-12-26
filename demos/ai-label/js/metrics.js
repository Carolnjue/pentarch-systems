/* Agreement and quality metrics used by Pentarch Label */
(function(){
function kappa(pairs){ // pairs: [[a,b],...] categorical
  const n=pairs.length; if(!n) return null;
  let agree=0; const ca={},cb={};
  pairs.forEach(([a,b])=>{if(a===b)agree++;ca[a]=(ca[a]||0)+1;cb[b]=(cb[b]||0)+1});
  const po=agree/n; let pe=0; new Set([...Object.keys(ca),...Object.keys(cb)]).forEach(k=>{pe+=((ca[k]||0)/n)*((cb[k]||0)/n)});
  if(pe===1) return po===1?1:0;
  return (po-pe)/(1-pe);
}
function spanKey(s){return s.start+':'+s.end+':'+s.label}
function spanF1(a,b){
  const A=new Set((a||[]).map(spanKey)),B=new Set((b||[]).map(spanKey));
  if(!A.size&&!B.size) return 1;
  let inter=0;A.forEach(k=>{if(B.has(k))inter++});
  return 2*inter/(A.size+B.size);
}
function iou(p,q){
  const x1=Math.max(p.x,q.x),y1=Math.max(p.y,q.y),x2=Math.min(p.x+p.w,q.x+q.w),y2=Math.min(p.y+p.h,q.y+q.h);
  const inter=Math.max(0,x2-x1)*Math.max(0,y2-y1); const u=p.w*p.h+q.w*q.h-inter; return u>0?inter/u:0;
}
function boxAgreement(a,b){ // greedy match, same label; unmatched count as 0
  a=a||[];b=b||[]; if(!a.length&&!b.length) return 1;
  const used=new Set(); let sum=0,matched=0;
  a.forEach(p=>{let best=-1,bi=-1;b.forEach((q,i)=>{if(used.has(i)||q.label!==p.label)return;const v=iou(p,q);if(v>best){best=v;bi=i}});if(bi>=0&&best>0){used.add(bi);sum+=best;matched++}});
  const total=a.length+b.length-matched; return total?sum/total:1;
}
function norm(t){return (t||'').toLowerCase().replace(/\[[^\]]*\]/g,' ').replace(/[^\p{L}\p{N}\s'-]/gu,' ').split(/\s+/).filter(Boolean)}
function wer(ref,hyp){
  const r=norm(ref),h=norm(hyp); if(!r.length) return h.length?1:0;
  const d=Array.from({length:r.length+1},(_,i)=>{const row=new Array(h.length+1).fill(0);row[0]=i;return row});
  for(let j=0;j<=h.length;j++)d[0][j]=j;
  for(let i=1;i<=r.length;i++)for(let j=1;j<=h.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(r[i-1]===h[j-1]?0:1))}
  return d[r.length][h.length]/r.length;
}
/* pair score in [0,1] for two answers of a given type */
function pairScore(type,a,b){
  if(!a||!b) return null;
  switch(type){
    case 'classify': return a.label===b.label?1:0;
    case 'ner': return spanF1(a.spans,b.spans);
    case 'bbox': return boxAgreement(a.boxes,b.boxes);
    case 'transcribe': return Math.max(0,1-wer(a.text,b.text));
    case 'preference': return a.choice===b.choice?1:0;
  }
  return null;
}
function goldScore(type,ans,gold){
  if(gold==null||!ans) return null;
  switch(type){
    case 'classify': return ans.label===gold?1:0;
    case 'ner': return spanF1(ans.spans,gold);
    case 'bbox': return boxAgreement(ans.boxes,gold);
    case 'transcribe': return Math.max(0,1-wer(gold,ans.text));
    case 'preference': return ans.choice===gold?1:0;
  }
}
function categoryOf(type,ans){
  if(!ans) return null;
  if(type==='classify') return ans.label;
  if(type==='preference') return ans.choice;
  return null;
}
/* project-level agreement report */
function projectAgreement(project,tasks){
  const type=project.type; const scores=[]; const catPairs=[]; const perPair={}; const perTask=[];
  tasks.forEach(t=>{
    const anns=t.annotations.filter(a=>a.status!=='rejected');
    if(anns.length<2) return;
    const a=anns[0],b=anns[1]; const s=pairScore(type,a.answer,b.answer);
    if(s==null) return;
    scores.push(s); perTask.push({task:t,score:s,a,b});
    const key=[a.userId,b.userId].sort().join('|'); (perPair[key]=perPair[key]||[]).push(s);
    const ca=categoryOf(type,a.answer),cb=categoryOf(type,b.answer); if(ca!=null) catPairs.push([ca,cb]);
  });
  const mean=scores.length?scores.reduce((x,y)=>x+y,0)/scores.length:null;
  const k=catPairs.length?kappa(catPairs):null;
  return {mean,kappa:k,n:scores.length,perPair,perTask,catPairs};
}
function metricName(type){
  return {classify:"Cohen's κ (label agreement)",ner:'Span F1 between annotators',bbox:'Mean IoU of matched boxes',transcribe:'1 − WER between transcribers',preference:"Cohen's κ (preference choice)"}[type];
}
window.PLMetrics={kappa,spanF1,iou,boxAgreement,wer,pairScore,goldScore,projectAgreement,metricName};
})();
