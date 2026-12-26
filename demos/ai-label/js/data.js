/* Pentarch Label — sample data (fictional, removable via Settings → Reset demo data) */
(function(){
const DAY=86400000;
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}

const USERS=[
  {id:'u-grace',name:'Grace Wambui',role:'admin',phone:'+254 722 418 603',county:'Nairobi',langs:['Swahili','English']},
  {id:'u-faith',name:'Faith Mutua',role:'reviewer',phone:'+254 711 905 227',county:'Machakos',langs:['Swahili','English','Kamba']},
  {id:'u-brian',name:'Brian Kiplagat',role:'reviewer',phone:'+254 723 660 184',county:'Uasin Gishu',langs:['Swahili','English','Kalenjin']},
  {id:'u-wanjiru',name:'Wanjiru Kamau',role:'annotator',phone:'+254 708 334 912',county:'Kiambu',langs:['Swahili','English','Kikuyu']},
  {id:'u-otieno',name:'Otieno Odhiambo',role:'annotator',phone:'+254 715 278 046',county:'Kisumu',langs:['Swahili','English','Dholuo']},
  {id:'u-chebet',name:'Chebet Kiprono',role:'annotator',phone:'+254 726 551 309',county:'Kericho',langs:['Swahili','English','Kalenjin']},
  {id:'u-amina',name:'Amina Abdi',role:'annotator',phone:'+254 745 090 773',county:'Nairobi',langs:['Swahili','English','Somali']},
  {id:'u-mwangi',name:'Mwangi Njoroge',role:'annotator',phone:'+254 701 662 158',county:'Nyeri',langs:['Swahili','English','Kikuyu']},
  {id:'u-akinyi',name:'Akinyi Achieng',role:'annotator',phone:'+254 790 113 485',county:'Nairobi',langs:['Swahili','English','Sheng']},
  {id:'c-pesa',name:'Pesa Hub Lab',role:'client',org:true},
  {id:'c-habari',name:'Habari Insights',role:'client',org:true},
  {id:'c-duka',name:'Duka Data',role:'client',org:true},
  {id:'c-tujenge',name:'Tujenge Health Line',role:'client',org:true},
  {id:'c-shamba',name:'Shamba Smart Advisory',role:'client',org:true}
];
const ANN=['u-wanjiru','u-otieno','u-chebet','u-amina','u-mwangi','u-akinyi'];

const CLASSIFY=[
 ['Nimetuma 2,500 kwa paybill lakini account haijasoma, nisaidie','Payment issue'],
 ['Naomba statement ya miezi mitatu iliyopita','Balance or statement'],
 ['Niko na emergency, naweza pata loan ya 5k leo?','Loan request'],
 ['Customer care yenu ni mbaya sana, nimengoja two hours','Complaint'],
 ['Sasa msee, mambo?','Greeting or other'],
 ['Pesa imekatwa mara mbili kwa till number','Payment issue'],
 ['Balance yangu iko ngapi saa hii?','Balance or statement'],
 ['Mnaweza niongezea limit ya mkopo?','Loan request'],
 ['Hii app inacrash kila saa nikijaribu kulogin','Complaint'],
 ['Asante sana kwa msaada wenu','Greeting or other'],
 ['I sent money to the wrong number, please reverse','Payment issue'],
 ['Nataka kujua interest rate ya loan ya miezi sita','Loan request'],
 ['Mbona mnanitumia SMS za promotion kila siku?','Complaint'],
 ['Statement ya mwaka 2025 nitaipata aje?','Balance or statement'],
 ['Fuliza imekula pesa yangu yote, nieleze','Complaint'],
 ['Niaje, nataka kuongea na agent','Greeting or other'],
 ['Transaction imefail lakini pesa imetoka','Payment issue'],
 ['Nilipay loan jana, mbona bado inaonyesha deni?','Balance or statement'],
 ['Naeza borrow 20k nilipe after two months?','Loan request'],
 ['Mko na branch Kitengela?','Greeting or other'],
 ['Reversal imechukua siku tatu, hii si sawa','Complaint'],
 ['Nimeweka akiba 1,000, imeingia?','Balance or statement'],
 ['Paybill ya KPLC inakataa account number yangu','Payment issue'],
 ['Loan application yangu ilikataliwa bila sababu','Complaint'],
 ['Wasee, mnafungua saa ngapi Jumamosi?','Greeting or other'],
 ['Nimelipa school fees kwa paybill lakini shule haijaona','Payment issue'],
 ['Naomba mini statement ya wiki hii','Balance or statement'],
 ['Nikipata loan ya biashara ya 50k, nitalipa kwa muda gani?','Loan request']
];
const NER=[
 ["Gavana wa Kisumu, Peter Odera, alizindua soko jipya Jumatatu.",[["Kisumu","LOC"],["Peter Odera","PER"],["Jumatatu","DATE"]]],
 ["Safaricom ilitangaza faida ya shilingi bilioni 42 mwaka huu.",[["Safaricom","ORG"],["shilingi bilioni 42","MONEY"],["mwaka huu","DATE"]]],
 ["Wakulima wa Meru wamepokea mbolea kutoka Wizara ya Kilimo.",[["Meru","LOC"],["Wizara ya Kilimo","ORG"]]],
 ["Benki Kuu ya Kenya itatoa ripoti mpya tarehe 5 Februari.",[["Benki Kuu ya Kenya","ORG"],["tarehe 5 Februari","DATE"]]],
 ["Mwanariadha Faith Chepkoech alishinda mbio za Eldoret.",[["Faith Chepkoech","PER"],["Eldoret","LOC"]]],
 ["Bei ya unga imeshuka hadi shilingi 150 jijini Nairobi.",[["shilingi 150","MONEY"],["Nairobi","LOC"]]],
 ["KenGen inajenga mtambo mpya wa jotoardhi Olkaria.",[["KenGen","ORG"],["Olkaria","LOC"]]],
 ["Daktari Amina Hassan wa Hospitali ya Pwani alizungumza jana.",[["Amina Hassan","PER"],["Hospitali ya Pwani","ORG"],["jana","DATE"]]],
 ["Shirika la Reli la Kenya limeongeza safari za Mombasa kila wiki.",[["Shirika la Reli la Kenya","ORG"],["Mombasa","LOC"]]],
 ["Kaunti ya Nakuru imetenga shilingi milioni 300 kwa barabara.",[["Kaunti ya Nakuru","ORG"],["shilingi milioni 300","MONEY"]]],
 ["Mwalimu John Mutiso wa Machakos amestaafu baada ya miaka 30.",[["John Mutiso","PER"],["Machakos","LOC"],["miaka 30","DATE"]]],
 ["Equity Bank itafungua tawi jipya Garissa mwezi Machi.",[["Equity Bank","ORG"],["Garissa","LOC"],["mwezi Machi","DATE"]]]
];
const TRANSCRIBE=[
 'Habari ya asubuhi, naomba kujua bei ya mfuko wa saruji leo.',
 'Nimetuma pesa kwa M-Pesa lakini sijapokea ujumbe wa uthibitisho.',
 'Duka letu linafunguliwa saa mbili asubuhi hadi saa moja jioni.',
 'Mtoto ana homa tangu jana usiku, nifanye nini kabla ya kufika kliniki?',
 'Tafadhali niletee lita kumi za maziwa kesho mapema.',
 'Mvua imenyesha sana Kisumu wiki hii na barabara zimeharibika.',
 'Bei ya mbolea imepanda kwa shilingi mia tano kwa gunia.',
 'Naomba kuzungumza na mhudumu, sitaki kuongea na mashine.'
];
const PREF=[
 {p:'Mahindi yangu yana viwavi jeshi. Nifanye nini haraka?',
  a:'Kagua shamba asubuhi na jioni. Ukiona viwavi wachache, waondoe kwa mkono na uwaharibu. Wakizidi, tumia dawa iliyosajiliwa na PCPB kama ilivyoelekezwa kwenye lebo, na uvae glavu. Ongea na afisa wa kilimo wa wadi yako kwa ushauri wa dawa inayofaa eneo lako.',
  b:'Nyunyiza dawa yoyote ya wadudu uliyonayo nyumbani mara tatu kwa siku hadi viwavi waishe.',g:'A'},
 {p:'Nimepata ujumbe kwamba nimeshinda shilingi 50,000, nitume 1,000 ili nipate zawadi. Ni kweli?',
  a:'Huu ni ulaghai unaojulikana. Usitume pesa yoyote. Safaricom haikuombi ulipe ili upokee zawadi. Futa ujumbe huo, na unaweza kuripoti namba hiyo kwa kutuma ujumbe kwenda 333.',
  b:'Inawezekana ni kweli. Tuma 1,000 kwanza kisha usubiri zawadi yako ndani ya saa 24.',g:'A'},
 {p:'Mtoto wa miaka miwili ana homa kali usiku. Nifanye nini?',
  a:'Mpe maji au maziwa ya mama mara kwa mara, mpanguse kwa kitambaa chenye maji ya uvuguvugu, na umpe dawa ya kupunguza homa kwa kipimo cha umri wake kama ulivyoelekezwa na mhudumu wa afya. Ikiwa ana degedege, anashindwa kunyonya au homa haishuki, nenda kituo cha afya mara moja.',
  b:'Homa ni ya kawaida kwa watoto. Mpe dawa na umwache alale.',g:'A'},
 {p:'Eleza kwa ufupi jinsi ya kulipa ada ya shule kwa paybill.',
  a:'1. Fungua M-Pesa, chagua Lipa na M-Pesa, kisha Paybill.\n2. Weka namba ya biashara ya shule.\n3. Kwenye account number weka namba ya usajili ya mwanafunzi.\n4. Weka kiasi, PIN, kisha thibitisha.\nHifadhi ujumbe wa uthibitisho.',
  b:'Nenda kwa M-Pesa, Lipa na M-Pesa, Paybill, weka namba ya shule, weka account kama shule ilivyoelekeza, weka kiasi na PIN. Shule itapokea.',g:'A'},
 {p:'Andika ujumbe mfupi wa kumkumbusha mteja kwamba deni lake la KES 3,200 linadaiwa Ijumaa.',
  a:'Habari, ni ukumbusho wa kirafiki kwamba salio la KES 3,200 linadaiwa Ijumaa. Lipa kupitia till 512 834. Asante kwa kuendelea kuwa mteja wetu.',
  b:'Habari! Usisahau kulipa deni lako kabla ya Ijumaa la sivyo tutachukua hatua kali.',g:'A'},
 {p:'Ni wakati gani mzuri wa kupanda maharagwe Machakos?',
  a:'Panda mwanzoni mwa mvua za vuli (Oktoba hadi Novemba) au za masika (Machi hadi Aprili), udongo ukiwa na unyevu wa kutosha. Tumia mbegu zinazostahimili ukame zinazopendekezwa na KALRO.',
  b:'Panda wakati wowote wa mwaka, maharagwe hukua popote.',g:'A'},
 {p:'Nisaidie kutafsiri: "Your order will be delivered tomorrow before noon."',
  a:'Oda yako itafikishwa kesho kabla ya saa sita mchana.',
  b:'Oda yako italetwa kesho asubuhi kabla ya mchana.',g:'Tie'},
 {p:'Naweza kutumia mbolea ya DAP wakati wa kupalilia mahindi?',
  a:'Hapana, DAP hutumika wakati wa kupanda. Wakati wa kupalilia, mahindi yakiwa na urefu wa goti, tumia mbolea ya kukuzia kama CAN au urea kwa kipimo kilichopendekezwa.',
  b:'Ndiyo, DAP ni nzuri wakati wowote.',g:'A'},
 {p:'Andika maelezo mafupi ya bidhaa: unga wa ugali kilo 2.',
  a:'Unga wa Ugali, kilo 2: Umesagwa vizuri kutoka mahindi meupe ya Kenya, huleta ugali laini usio na madonge. Unafaa kwa familia ya watu wanne kwa siku kadhaa.',
  b:'Unga mzuri sana, bora kuliko wote duniani, utakupa afya ya milele.',g:'A'},
 {p:'Ninaweza kupata wapi cheti cha kuzaliwa kilichopotea?',
  a:'Tembelea ofisi ya Usajili wa Vizazi na Vifo (Civil Registration) iliyo karibu nawe au tumia huduma kupitia eCitizen. Utahitaji nakala ya kitambulisho cha mzazi na maelezo ya kuzaliwa. Kuna ada ndogo ya huduma.',
  b:'Nenda kwa chifu atakupa cheti kipya siku hiyo hiyo bila malipo.',g:'A'}
];

/* synthetic shelf scene: returns {svg, boxes:[{x,y,w,h,label}]} */
function shelfScene(seed){
  const r=rng(seed*97+13); const W=640,H=420; const boxes=[]; let s='';
  const wall=['#e9e2d3','#e4e8e0','#ece4dc','#e2e6ea'][seed%4];
  s+=`<rect width="${W}" height="${H}" fill="${wall}"/>`;
  s+=`<rect x="0" y="${H-34}" width="${W}" height="34" fill="#b9a487"/>`;
  const shelfY=[128,262,396];
  shelfY.forEach(y=>{s+=`<rect x="18" y="${y}" width="${W-36}" height="12" fill="#8a6a45"/><rect x="18" y="${y+12}" width="${W-36}" height="4" fill="#6e5236"/>`});
  s+=`<rect x="14" y="10" width="8" height="${H-44}" fill="#7a5c3b"/><rect x="${W-22}" y="10" width="8" height="${H-44}" fill="#7a5c3b"/>`;
  const pal=['#c0392b','#1f6f8b','#e2a72e','#2f7d4f','#7d3c98','#d35400','#34495e','#b03a6e'];
  shelfY.forEach((base,si)=>{
    let x=34+Math.floor(r()*12);
    while(x<W-80){
      const kind=['bottle','packet','tin','bottle','packet'][Math.floor(r()*5)];
      const c=pal[Math.floor(r()*pal.length)];
      let w,h;
      if(kind==='bottle'){w=26+r()*10;h=70+r()*26;const nx=x+w/2;
        s+=`<rect x="${x}" y="${base-h+18}" width="${w}" height="${h-18}" rx="7" fill="${c}"/><rect x="${nx-5}" y="${base-h}" width="10" height="20" rx="3" fill="${c}" opacity=".85"/><rect x="${nx-6}" y="${base-h-4}" width="12" height="6" rx="2" fill="#222"/><rect x="${x+3}" y="${base-h*0.55}" width="${w-6}" height="${h*0.25}" fill="#f4efe5" opacity=".9"/>`;
        boxes.push({x:x,y:base-h-4,w:w,h:h+4,label:'Bottle'});}
      else if(kind==='packet'){w=44+r()*22;h=58+r()*36;
        s+=`<rect x="${x}" y="${base-h}" width="${w}" height="${h}" rx="3" fill="${c}"/><rect x="${x+5}" y="${base-h+8}" width="${w-10}" height="${h*0.4}" fill="#fff" opacity=".82"/><rect x="${x+8}" y="${base-h+14}" width="${w*0.5}" height="6" fill="${c}" opacity=".9"/>`;
        boxes.push({x:x,y:base-h,w:w,h:h,label:'Packet'});}
      else {w=38+r()*10;h=46+r()*12;
        s+=`<rect x="${x}" y="${base-h+5}" width="${w}" height="${h-5}" fill="#a7adb3"/><ellipse cx="${x+w/2}" cy="${base-h+5}" rx="${w/2}" ry="5" fill="#cfd4d8"/><rect x="${x}" y="${base-h*0.75}" width="${w}" height="${h*0.4}" fill="${c}"/>`;
        boxes.push({x:x,y:base-h,w:w,h:h,label:'Tin'});}
      x+=w+10+r()*26;
    }
  });
  return {svg:s,boxes:boxes.map(b=>({x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.w),h:Math.round(b.h),label:b.label})),W,H};
}

function spansFor(text,list){
  const out=[];list.forEach(([str,label])=>{const i=text.indexOf(str);if(i>=0)out.push({start:i,end:i+str.length,label})});return out.sort((a,b)=>a.start-b.start)}

function perturbText(t,r){
  const swaps={'asubuhi':'asubui','uthibitisho':'uthibitishaji','kliniki':'kliniki','mapema':'mapema sana','zimeharibika':'zimeharibiwa','mhudumu':'muhudumu','gunia':'gunia moja','jioni':'jion','habari':'habari','tafadhali':'tafathali'};
  return t.split(' ').map(w=>{const k=w.toLowerCase().replace(/[^a-z-]/g,'');if(r()<0.12&&swaps[k])return w.replace(new RegExp(k,'i'),swaps[k]);if(r()<0.03)return '';return w}).filter(Boolean).join(' ')
}

function build(){
  const r=rng(20261226); const now=Date.now();
  const projects=[
    {id:'p-intent',name:'Customer message intents',client:'c-pesa',type:'classify',status:'active',labels:['Payment issue','Balance or statement','Loan request','Complaint','Greeting or other'],overlap:2,payPerTask:7,pricePerTask:14,avgSec:55,due:now+12*DAY,created:now-16*DAY,language:'Swahili, Sheng, English',
     guidelines:'Pick the one intent that best describes what the customer wants. If a message is both a complaint and a payment problem, choose Payment issue when money is stuck or missing; choose Complaint when the customer is unhappy with service, delays or rules. Greetings, branch questions and requests for an agent go to Greeting or other.'},
    {id:'p-news',name:'Swahili news entities',client:'c-habari',type:'ner',status:'active',labels:['PER','ORG','LOC','MONEY','DATE'],overlap:2,payPerTask:18,pricePerTask:40,avgSec:140,due:now+20*DAY,created:now-14*DAY,language:'Swahili',
     guidelines:'Mark people (PER), organisations including ministries, counties as government bodies and companies (ORG), places (LOC), amounts of money including the word shilingi (MONEY) and dates or time expressions (DATE). Do not include titles such as Gavana, Daktari or Mwalimu inside PER. Do not include final punctuation.'},
    {id:'p-shelf',name:'Duka shelf products',client:'c-duka',type:'bbox',status:'active',labels:['Bottle','Packet','Tin'],overlap:2,payPerTask:30,pricePerTask:70,avgSec:230,due:now+9*DAY,created:now-12*DAY,language:'—',
     guidelines:'Draw one tight box around every product facing the camera. Include caps and lids. Do not box shelves or the floor. Partly hidden products still get a box around the visible part.'},
    {id:'p-voice',name:'Swahili voice clips',client:'c-tujenge',type:'transcribe',status:'active',labels:['[noise]','[unclear]','[laughter]','[en]'],overlap:2,payPerTask:25,pricePerTask:60,avgSec:190,due:now+15*DAY,created:now-10*DAY,language:'Swahili',
     guidelines:'Type exactly what is said, in standard Swahili spelling. Keep numbers as words when spoken as words. Use [unclear] for words you cannot hear, [noise] for background noise, and [en] before English words. Do not correct the speaker\'s grammar. Clips are synthetic sample voices for this demo.'},
    {id:'p-pref',name:'Swahili assistant answers',client:'c-shamba',type:'preference',status:'active',labels:['A','B','Tie','Both bad'],overlap:2,payPerTask:45,pricePerTask:90,avgSec:300,due:now+18*DAY,created:now-8*DAY,language:'Swahili',
     guidelines:'Read the question and both answers. Choose the answer a careful Kenyan expert would give to a farmer, parent or small trader. Safety and accuracy come first, then usefulness, then natural Swahili. Choose Tie only when both are equally good. Explain your choice in one or two sentences.'}
  ];
  const tasks=[]; let tid=1;
  const mk=(pid,data,gold)=>{const t={id:'t-'+(tid++),projectId:pid,data,gold,created:now-Math.floor(r()*10)*DAY,annotations:[]};tasks.push(t);return t};
  CLASSIFY.forEach(([text,g])=>mk('p-intent',{text},g));
  NER.forEach(([text,list])=>mk('p-news',{text},spansFor(text,list)));
  for(let i=0;i<8;i++){const sc=shelfScene(i+1);mk('p-shelf',{scene:i+1},sc.boxes)}
  TRANSCRIBE.forEach((t,i)=>mk('p-voice',{audio:'audio/clip'+String(i+1).padStart(2,'0')+'.mp3',dur:4+((i*7)%4)},t));
  PREF.forEach(x=>mk('p-pref',{prompt:x.p,a:x.a,b:x.b},x.g));

  // seed annotations
  let aid=1;
  const proj=Object.fromEntries(projects.map(p=>[p.id,p]));
  tasks.forEach((t,ti)=>{
    const p=proj[t.projectId]; const roll=r();
    const n=roll<0.62?2:(roll<0.8?1:0);
    const pool=ANN.slice().sort(()=>r()-0.5);
    for(let k=0;k<n;k++){
      const u=pool[k]; const sec=Math.round(p.avgSec*(0.6+r()*0.9));
      const sub=now-Math.floor(r()*13*DAY)-Math.floor(r()*DAY);
      let ans;
      if(p.type==='classify'){ans={label:r()<0.84?t.gold:p.labels[Math.floor(r()*p.labels.length)],confidence:r()<0.8?'Sure':'Unsure'}}
      else if(p.type==='ner'){ans={spans:t.gold.filter(()=>r()>0.12).map(s=>{if(r()<0.1){return {...s,end:Math.min(t.data.text.length,s.end+2)}}return {...s}})}}
      else if(p.type==='bbox'){ans={boxes:t.gold.filter(()=>r()>0.08).map(b=>({x:b.x+Math.round((r()-.5)*8),y:b.y+Math.round((r()-.5)*8),w:b.w+Math.round((r()-.5)*8),h:b.h+Math.round((r()-.5)*8),label:r()<0.95?b.label:'Packet'}))}}
      else if(p.type==='transcribe'){ans={text:perturbText(t.gold,r)}}
      else if(p.type==='preference'){const c=r()<0.8?t.gold:['A','B','Tie'][Math.floor(r()*3)];ans={choice:c,strength:c==='Tie'?0:(r()<0.6?2:1),rubric:{A:['Accurate','Helpful','Safe','Natural Swahili'].filter(()=>r()<0.75),B:['Natural Swahili'].filter(()=>r()<0.5)},reason:c==='A'?'Answer A is accurate and safe; B gives advice that could cause harm or is wrong.':(c==='Tie'?'Both translations are correct and natural.':'B is shorter and clearer.')}}
      let status='submitted',reviewer=null,comment='',reviewedAt=null;
      const rv=r();
      if(rv<0.55){status='accepted';reviewer=r()<0.5?'u-faith':'u-brian';reviewedAt=sub+3600000*(2+r()*20)}
      else if(rv<0.63){status='rejected';reviewer='u-faith';comment=p.type==='ner'?'Boundary includes extra characters; re-check the guideline on titles and punctuation.':'Does not follow the guideline; see the project notes.';reviewedAt=sub+3600000*(2+r()*20)}
      t.annotations.push({id:'a-'+(aid++),userId:u,answer:ans,seconds:sec,startedAt:sub-sec*1000,submittedAt:sub,status,reviewerId:reviewer,comment,reviewedAt,paid:false});
    }
  });
  // mark older accepted work as paid in a previous payout
  const cutoff=now-9*DAY; const payouts=[]; const byU={};
  tasks.forEach(t=>t.annotations.forEach(a=>{if(a.submittedAt<cutoff&&a.status!=='submitted'){a.paid=true;(byU[a.userId]=byU[a.userId]||[]).push(a)}}));
  let pr=1;
  Object.entries(byU).forEach(([u,list])=>{
    let piece=0,sec=0;list.forEach(a=>{const t=tasks.find(x=>x.annotations.includes(a));const p=proj[t.projectId];if(a.status!=='rejected')piece+=p.payPerTask;sec+=a.seconds});
    const floor=Math.round(sec/3600*350); const amt=Math.max(piece,floor);
    payouts.push({id:'po-'+(pr++),userId:u,amount:amt,piece,floor,hours:+(sec/3600).toFixed(2),tasks:list.length,date:cutoff+DAY,ref:'SL'+Math.random().toString(36).slice(2,10).toUpperCase(),status:'Paid',period:'Fortnight ending '+new Date(cutoff).toLocaleDateString('en-GB',{day:'numeric',month:'short'})});
  });
  return {version:3,users:USERS,currentUser:'u-grace',projects,tasks,payouts,settings:{hourlyFloor:350,reviewerRate:500,currency:'KES',payoutDay:'Every second Friday',tourDone:false,theme:'light'},activity:[]};
}

window.PLData={build,shelfScene,rng};
})();
