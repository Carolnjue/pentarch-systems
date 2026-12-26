/* Pentarch Assist — sample businesses and the local, rule-based conversation engine used by the demo.
   The live product uses a language model restricted to the business's own approved content;
   this demo uses deterministic matching so it runs offline in the browser. */
(function(){
const DAY=86400000;
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}

const BUSINESSES=[
 {id:'b-kilele',name:'Kilele Hardware',type:'shop',town:'Ruiru',prefix:'KH',staff:'Peter',phone:'+254 700 000 338',till:'512834',
  location:'Opposite Ruiru Stage, along Thika Road, next to Equity Bank',hours:{wk:'7:30 am – 6:30 pm',sat:'8:00 am – 5:00 pm',sun:'Closed'},
  greeting:'Karibu Kilele Hardware, Ruiru. Naweza kukusaidia na bei, kuagiza na delivery.',
  zones:[{name:'Ruiru',fee:300},{name:'Juja',fee:500},{name:'Kahawa',fee:600},{name:'Kiambu Road',fee:800}],defaultFee:700,
  handover:{keywords:['mtu','agent','human','person','mhudumu','customer care','complaint','shida','refund','rudisha','manager','binadamu','ongea na mtu'],maxFallbacks:2,threshold:0.34},
  catalogue:[
   {id:'pr1',name:'Simba cement 50 kg',price:780,unit:'bag',stock:240,aliases:['cement','saruji','simba']},
   {id:'pr2',name:'Mabati gauge 30, 3 m',price:850,unit:'sheet',stock:180,aliases:['mabati','bati','iron sheet','iron sheets','roofing']},
   {id:'pr3',name:'Wire nails 3 inch',price:220,unit:'kg',stock:95,aliases:['nails','misumari','msumari']},
   {id:'pr4',name:'Crown emulsion white 4 L',price:2650,unit:'tin',stock:34,aliases:['paint','rangi','emulsion','crown']},
   {id:'pr5',name:'Binding wire',price:260,unit:'kg',stock:60,aliases:['binding wire','waya']},
   {id:'pr6',name:'Steel bar Y12, 12 m',price:1050,unit:'piece',stock:120,aliases:['y12','steel','nondo','bar']},
   {id:'pr7',name:'PVC pipe ½ inch, 6 m',price:380,unit:'length',stock:75,aliases:['pipe','paipu','pvc']},
   {id:'pr8',name:'Padlock, brass 50 mm',price:450,unit:'piece',stock:40,aliases:['padlock','kufuli']}],
  faqs:[
   {id:'f1',q:['saa ngapi mnafungua','mnafunga saa ngapi','opening hours','mko open','saa za kazi','what time do you open','mnafungua jumapili','are you open sunday'],sw:'Tunafungua Jumatatu hadi Ijumaa saa 1:30 asubuhi hadi saa 12:30 jioni, Jumamosi saa 2 asubuhi hadi saa 11 jioni. Jumapili tumefunga.',en:'We are open Monday to Friday 7:30 am to 6:30 pm, and Saturday 8:00 am to 5:00 pm. Closed on Sunday.'},
   {id:'f2',q:['mko wapi','location','where are you','duka liko wapi','directions','mahali'],sw:'Tuko Ruiru, mkabala na Ruiru Stage kando ya Thika Road, karibu na Equity Bank.',en:'We are in Ruiru, opposite Ruiru Stage along Thika Road, next to Equity Bank.'},
   {id:'f3',q:['mnafanya delivery','delivery','mnaleta','do you deliver','delivery fee','gharama ya kuleta','transport'],sw:'Ndiyo, tunaleta. Ruiru ni KES 300, Juja KES 500, Kahawa KES 600 na Kiambu Road KES 800. Mizigo inafika siku hiyo hiyo ukiagiza kabla ya saa 8 mchana.',en:'Yes, we deliver. Ruiru KES 300, Juja KES 500, Kahawa KES 600 and Kiambu Road KES 800. Same-day delivery for orders before 2 pm.'},
   {id:'f4',q:['mnakubali mpesa','payment','lipa aje','till number','how do i pay','mpesa','lipa na mpesa'],sw:'Unaweza kulipa kwa M-Pesa till 512 834 (Kilele Hardware). Ukiagiza hapa, tutakutumia ombi la malipo kwenye simu yako.',en:'You can pay by M-Pesa till 512 834 (Kilele Hardware). If you order here, we send a payment request straight to your phone.'},
   {id:'f5',q:['mnatoa receipt ya etims','etims','kra receipt','tax invoice','risiti'],sw:'Ndiyo, kila malipo yanapata risiti ya KRA eTIMS. Tutumie PIN yako ya KRA tukuwekee kwenye risiti.',en:'Yes, every payment gets a KRA eTIMS receipt. Send us your KRA PIN and we will add it to the invoice.'},
   {id:'f6',q:['bei ya jumla','wholesale','discount','punguzo','bulk price','contractor'],sw:'Kwa oda za mifuko 50 ya cement au mabati 100 na zaidi, tunapunguza bei. Tuambie kiasi, mhudumu atakupa bei.',en:'For orders of 50 bags of cement or 100 sheets and above we give a bulk price. Tell us the quantity and a team member will quote.'},
   {id:'f7',q:['mnauza tiles','tiles','vigae'],sw:'Kwa sasa hatuuzi tiles. Tunauza cement, mabati, nondo, misumari, rangi, paipu na vifaa vingine vya ujenzi.',en:'We do not stock tiles at the moment. We sell cement, roofing sheets, steel bars, nails, paint, pipes and other building materials.'},
   {id:'f8',q:['naweza kurudisha','return policy','exchange','badilisha bidhaa'],sw:'Bidhaa ambazo hazijatumika zinaweza kurudishwa ndani ya siku 7 ukiwa na risiti.',en:'Unused items can be returned within 7 days with the receipt.'}]},
 {id:'b-zuri',name:'Zuri Salon & Spa',type:'salon',town:'Kilimani',prefix:'ZS',staff:'Wanjiku',phone:'+254 700 000 120',till:'884 210',
  location:'Argwings Kodhek Road, Kilimani, first floor above Java',hours:{wk:'8:00 am – 8:00 pm',sat:'8:00 am – 8:00 pm',sun:'10:00 am – 5:00 pm'},
  greeting:'Karibu Zuri Salon & Spa, Kilimani. Naweza kukusaidia kupanga appointment au kujibu maswali.',
  zones:[],defaultFee:0,
  handover:{keywords:['mtu','agent','human','person','manager','complaint','shida','refund','stylist','ongea na mtu'],maxFallbacks:2,threshold:0.34},
  catalogue:[
   {id:'s1',name:'Knotless braids, medium',price:4500,unit:'session',stock:99,aliases:['braids','knotless','kusuka','rasta']},
   {id:'s2',name:'Wash and blow-dry',price:1200,unit:'session',stock:99,aliases:['blow dry','blowdry','wash','kuosha']},
   {id:'s3',name:'Manicure',price:900,unit:'session',stock:99,aliases:['manicure','kucha za mkono']},
   {id:'s4',name:'Pedicure',price:1200,unit:'session',stock:99,aliases:['pedicure','kucha za mguu']},
   {id:'s5',name:'Gel polish',price:1500,unit:'session',stock:99,aliases:['gel','gel polish']},
   {id:'s6',name:'Shea butter hair cream 250 ml',price:650,unit:'jar',stock:22,aliases:['cream','shea','hair cream']}],
  faqs:[
   {id:'z1',q:['saa ngapi mnafungua','opening hours','mko open','mnafungua jumapili','what time do you close'],sw:'Tunafungua kila siku saa 2 asubuhi hadi saa 2 usiku, na Jumapili saa 4 asubuhi hadi saa 11 jioni.',en:'We are open daily 8 am to 8 pm, and on Sunday 10 am to 5 pm.'},
   {id:'z2',q:['mko wapi','location','where are you','parking'],sw:'Tuko Argwings Kodhek Road, Kilimani, ghorofa ya kwanza juu ya Java. Kuna parking ya bure.',en:'We are on Argwings Kodhek Road, Kilimani, first floor above Java. Free parking is available.'},
   {id:'z3',q:['braids inachukua muda gani','how long','muda gani','duration'],sw:'Knotless braids za kati huchukua kama saa 5 hadi 6. Tunapendekeza ufike asubuhi.',en:'Medium knotless braids take about 5 to 6 hours. We suggest a morning appointment.'},
   {id:'z4',q:['deposit','nilipe kwanza','do i pay before','booking fee'],sw:'Kwa braids tunaomba deposit ya KES 1,000 kupitia M-Pesa ili kuthibitisha appointment. Huduma zingine unalipa ukifika.',en:'For braids we ask a KES 1,000 M-Pesa deposit to confirm the booking. Other services are paid on arrival.'},
   {id:'z5',q:['nywele mnatoa','do you provide hair','extensions','nywele za kusuka'],sw:'Ndiyo, bei ya braids inajumuisha nywele za kawaida. Unaweza pia kuleta zako.',en:'Yes, the braids price includes standard extensions. You are welcome to bring your own.'},
   {id:'z6',q:['cancel','badilisha appointment','reschedule','sitaweza kufika'],sw:'Unaweza kubadilisha appointment hadi saa 6 kabla bila malipo. Tuandikie hapa tu.',en:'You can reschedule up to 6 hours before at no charge. Just message us here.'}]}
];

const NAMES=['Joseph Kamau','Mercy Wairimu','Kevin Otieno','Faith Njeri','Daniel Mutua','Lucy Achieng','Samuel Kiptoo','Esther Wambui','Brian Omondi','Grace Mumbua','James Mwangi','Ann Chebet','Peter Njoroge','Mary Atieno','David Kibet','Ruth Nyambura','Collins Wekesa','Beatrice Moraa','Hassan Ali','Naomi Jeptoo'];
const SW_NUM={moja:1,mbili:2,tatu:3,nne:4,tano:5,sita:6,saba:7,nane:8,tisa:9,kumi:10,ishirini:20,thelathini:30,hamsini:50,mia:100};
const SW_MARK=['nataka','naomba','bei','ngapi','habari','mko','saa','je','kwa','ya','na','leta','tafadhali','asante','sasa','niaje','poa','mambo','wapi','gani','ni','hii','hiyo','mnafungua','nipe','nina','sijui','sawa','ndio','ndiyo','hapana','kesho','leo','naeza','mnaleta'];
const ORDER_W=['nataka','naomba','nipe','order','agiza','buy','want','need','niletee','leta','ningependa','book','booking','appointment','nitachukua','add','ongeza','i\'d like','nunua'];
const GREET=['habari','hi','hello','hey','niaje','sasa','mambo','jambo','hujambo','good morning','good afternoon','salaam','vipi','sema'];
const DONE_W=['checkout','maliza','hiyo tu','hizo tu','that\'s all','thats all','done','finish','ni hayo','tuma bill','nimemaliza','maliza order','checkout / maliza'];
const YES_W=['ndio','ndiyo','yes','sawa','lipa','pay','confirm','thibitisha','ok','okay','poa','lipa sasa'];
const NO_W=['badilisha','change','cancel','hapana','no','futa','anza upya'];
const CAT_W=['bei','prices','price list','catalogue','menu','list','mnauza nini','what do you sell','bidhaa','huduma','services','bei / prices'];

function norm(t){return (' '+(t||'').toLowerCase().replace(/[’']/g,"'").replace(/[^a-z0-9'½ ]+/g,' ').replace(/\s+/g,' ')+' ')}
function has(n,list){return list.some(w=>n.includes(' '+w+' '))}
function toks(n){return n.trim().split(' ').filter(w=>w.length>1&&!['ya','na','kwa','ni','the','a','is','do','you','i','je','za','wa','la','to','of','in','are'].includes(w))}
function lang(t){const n=norm(t);return SW_MARK.some(w=>n.includes(' '+w+' '))?'sw':'en'}
function qtyOf(n){const m=n.match(/\b(\d{1,4})\b/);if(m)return +m[1];for(const [w,v] of Object.entries(SW_NUM))if(n.includes(' '+w+' '))return v;return null}
function productsIn(biz,n){return biz.catalogue.filter(p=>p.aliases.some(a=>n.includes(' '+a+' ')||n.includes(' '+a+'s ')))}
function faqMatch(biz,n){
  const mt=new Set(toks(n)); let best=null,score=0;
  biz.faqs.forEach(f=>f.q.forEach(q=>{const qt=toks(norm(q));if(!qt.length)return;let inter=0;qt.forEach(w=>{if(mt.has(w))inter++});const s=inter/Math.sqrt(qt.length*Math.max(mt.size,1));if(s>score){score=s;best=f}}));
  return {faq:best,score};
}
const kes=n=>'KES '+Math.round(n).toLocaleString('en-KE');
const maskP=p=>{let d=String(p||'').replace(/\D/g,'');if(d.startsWith('254'))d='0'+d.slice(3);return d.length===10?d.slice(0,2)+'•• ••• '+d.slice(-3):p};
function cartText(biz,cart,L){
  const lines=cart.map(c=>{const p=biz.catalogue.find(x=>x.id===c.pid);return `• ${c.qty} × ${p.name}: ${kes(p.price*c.qty)}`});
  const sub=cart.reduce((s,c)=>s+biz.catalogue.find(x=>x.id===c.pid).price*c.qty,0);
  return {text:lines.join('\n')+`\n${L==='sw'?'Jumla ndogo':'Subtotal'}: ${kes(sub)}`,sub};
}
function menu(L,biz){return biz.type==='salon'?(L==='sw'?['Bei za huduma','Panga appointment','Saa na mahali','Ongea na mtu']:['Service prices','Book an appointment','Hours and location','Talk to a person']):(L==='sw'?['Bei / Prices','Agiza / Order','Saa na mahali','Ongea na mtu']:['Prices','Place an order','Hours and location','Talk to a person'])}

/* process one customer message; returns bot replies and mutates conv */
function reply(biz,conv,text){
  const n=norm(text); const L=conv.lang=lang(text)==='sw'||conv.lang==='sw'&&text.length<14?'sw':'en';
  const st=conv.state=conv.state||{stage:'idle',cart:[],fallbacks:0};
  const out=[]; const say=(t,extra)=>out.push(Object.assign({text:t},extra||{}));
  if(/^\s*(jiunge|join|subscribe)\s*$/i.test(text)){say(L==='sw'?`Asante! Umejiunga na ujumbe wa ofa kutoka ${biz.name}. Tuma STOP wakati wowote kuacha.`:`Thanks! You're on the ${biz.name} offers list. Send STOP any time to leave.`);return {replies:out,intent:'optin'}}
  if(/^\s*(stop|acha|unsubscribe)\s*$/i.test(text)){say(L==='sw'?'Sawa, hutapokea ujumbe wa ofa tena. Bado unaweza kutuandikia hapa wakati wowote.':'Done. You will not get offer messages again. You can still message us here any time.');return {replies:out,intent:'optout'}}
  if(conv.status==='human'){return {replies:[],intent:'with-agent'}}
  // handover
  if(has(n,biz.handover.keywords)||n.includes('talk to a person')||n.includes('ongea na mtu')){
    conv.status='human'; conv.handoverAt=Date.now(); conv.handoverReason='Customer asked for a person';
    say(L==='sw'?`Sawa. Nimemwarifu ${biz.staff} kutoka timu yetu, atakujibu hapa hivi punde. Saa za kazi ni ${biz.hours.wk}.`:`Sure. I've passed this to ${biz.staff} from our team, who will reply here shortly. Our hours are ${biz.hours.wk}.`);
    return {replies:out,intent:'handover'};
  }
  // stage machine
  if(st.stage==='location'){
    st.location=text.trim();
    let fee=0; if(biz.type==='shop'){const z=biz.zones.find(z=>n.includes(' '+z.name.toLowerCase()+' '));fee=z?z.fee:biz.defaultFee;st.zone=z?z.name:'Other area'}
    st.fee=fee; const c=cartText(biz,st.cart,L); st.total=c.sub+fee; st.stage='confirm';
    const lab=biz.type==='salon'?(L==='sw'?'Muda':'Time'):(L==='sw'?'Delivery':'Delivery');
    const pay=biz.type==='salon'?Math.min(1000,st.total):st.total; st.pay=pay;
    say((biz.type==='salon'?(L==='sw'?'Hii ndiyo appointment yako:\n':'Here is your booking:\n'):(L==='sw'?'Hii ndiyo order yako:\n':'Here is your order:\n'))+c.text+(biz.type==='shop'?`\n${lab} (${st.zone}): ${kes(fee)}\n${L==='sw'?'Jumla':'Total'}: ${kes(st.total)}`:`\n${lab}: ${st.location}\n${L==='sw'?'Deposit ya kuthibitisha':'Deposit to confirm'}: ${kes(pay)}`),{quick:L==='sw'?['Lipa sasa (M-Pesa)','Badilisha']:['Pay now (M-Pesa)','Change order']});
    return {replies:out,intent:'order-confirm'};
  }
  if(st.stage==='confirm'){
    if(has(n,YES_W)||n.includes('pay now')||n.includes('lipa sasa')){st.stage='paying';say(L==='sw'?`Nimekutumia ombi la M-Pesa la ${kes(st.pay)} kwenye ${maskP(conv.phone)}. Weka PIN yako kukamilisha.`:`I've sent an M-Pesa request for ${kes(st.pay)} to ${maskP(conv.phone)}. Enter your PIN to complete it.`,{pay:{amount:st.pay,phone:conv.phone,till:biz.till}});return {replies:out,intent:'payment',startPayment:true}}
    if(has(n,NO_W)||n.includes('change order')){st.stage='idle';st.cart=[];say(L==='sw'?'Sawa, nimefuta order hiyo. Andika unachotaka upya, mfano "nataka cement 5".':'No problem, I have cleared that order. Tell me what you would like, for example "5 bags of cement".');return {replies:out,intent:'order-cancel'}}
  }
  if(st.stage==='cart'&&(has(n,DONE_W)||n.includes('checkout'))){
    st.stage='location';
    say(biz.type==='salon'?(L==='sw'?'Ungependa kuja siku gani na saa ngapi? Mfano: "Jumamosi saa 3 asubuhi".':'Which day and time would suit you? For example "Saturday 9 am".'):(L==='sw'?'Tukuletee wapi? Andika eneo, mfano "Ruiru, Kimbo" au "Juja Farm".':'Where should we deliver? Type the area, for example "Ruiru, Kimbo" or "Juja Farm".'));
    return {replies:out,intent:'order-location'};
  }
  // greeting
  const tk=toks(n);
  if(has(n,GREET)&&tk.length<=3&&!productsIn(biz,n).length){st.fallbacks=0;say((L==='sw'?(n.includes(' niaje ')||n.includes(' sasa ')?'Poa sana! ':'Habari! '):'Hello! ')+(L==='sw'?biz.greeting:biz.greeting.replace(/^Karibu ([^.]+)\..*$/,'Welcome to $1. I can help with prices, orders and delivery.')),{quick:menu(L,biz)});return {replies:out,intent:'greeting'}}
  // order intent quick replies
  if(n.includes(' agiza ')||n.includes('place an order')||n.includes('panga appointment')||n.includes('book an appointment')){say(biz.type==='salon'?(L==='sw'?'Sawa! Ungependa huduma gani? Mfano "nataka braids" au "manicure na pedicure".':'Great! Which service would you like? For example "knotless braids" or "manicure and pedicure".'):(L==='sw'?'Sawa! Andika bidhaa na kiasi, mfano "nataka cement 10 na mabati 20".':'Great! Type the items and quantities, for example "10 bags of cement and 20 iron sheets".'));return {replies:out,intent:'order-start'}}
  // products
  const prods=productsIn(biz,n);
  if(prods.length){
    const q=qtyOf(n); const orderish=has(n,ORDER_W)||st.stage==='cart'||q!=null;
    if(orderish){
      // assign quantities: if several products, look for number right after each alias
      prods.forEach(p=>{let qq=null;const NUM='(\\d{1,4}|'+Object.keys(SW_NUM).join('|')+')';const UNIT='(?:(?:kg|bags?|sheets?|pieces?|tins?|lengths?|mifuko|mfuko|vipande|kilo|of)\\s+)*';
        for(const a of p.aliases){const ar=a.replace(/ /g,'\\s');let m=n.match(new RegExp(' '+ar+'s?\\s+'+NUM+' '));if(!m)m=n.match(new RegExp(' '+NUM+'\\s+'+UNIT+ar+'s? '));if(m){const v=m[1];qq=isNaN(+v)?SW_NUM[v]:+v;break}}
        qq=qq||(prods.length===1?q:null)||1; const ex=st.cart.find(c=>c.pid===p.id); if(ex)ex.qty+=qq; else st.cart.push({pid:p.id,qty:qq})});
      st.stage='cart'; st.fallbacks=0;
      const low=prods.filter(p=>{const c=st.cart.find(x=>x.pid===p.id);return c&&c.qty>p.stock});
      const c=cartText(biz,st.cart,L);
      say((biz.type==='salon'?(L==='sw'?'Nimeongeza kwenye appointment:\n':'Added to your booking:\n'):(L==='sw'?'Nimeongeza kwenye order:\n':'Added to your order:\n'))+c.text+(low.length?`\n${L==='sw'?'Tahadhari: tuna':'Note: we have'} ${low.map(p=>p.stock+' '+p.unit+(L==='en'&&p.stock>1?'s':'')+' '+p.name).join(', ')} ${L==='sw'?'pekee kwa sasa.':'in stock right now.'}`:''),{quick:L==='sw'?['Maliza order','Ongeza kitu']:['Checkout','Add something else']});
      return {replies:out,intent:'order-add',products:prods.map(p=>p.id)};
    }
    st.fallbacks=0;
    say(prods.map(p=>`${p.name}: ${kes(p.price)} ${L==='sw'?'kwa':'per'} ${p.unit}${p.stock<10?(L==='sw'?' (zimebaki chache)':' (low stock)'):''}`).join('\n')+'\n'+(L==='sw'?'Ungependa ngapi?':'How many would you like?'),{quick:L==='sw'?['Nataka moja','Bei zingine']:['I want one','Other prices']});
    conv.lastProducts=prods.map(p=>p.id);
    return {replies:out,intent:'price',products:prods.map(p=>p.id)};
  }
  if((n.includes('nataka moja')||n.includes('i want one'))&&conv.lastProducts){conv.lastProducts.forEach(pid=>st.cart.push({pid,qty:1}));st.stage='cart';const c=cartText(biz,st.cart,L);say((L==='sw'?'Nimeongeza:\n':'Added:\n')+c.text,{quick:L==='sw'?['Maliza order','Ongeza kitu']:['Checkout','Add something else']});return {replies:out,intent:'order-add'}}
  if(n.includes('ongeza kitu')||n.includes('add something')){say(L==='sw'?'Sawa, andika bidhaa nyingine na kiasi.':'Sure, type the next item and quantity.');return {replies:out,intent:'order-start'}}
  // faq
  const fm=faqMatch(biz,n);
  if(n.includes('saa na mahali')||n.includes('hours and location')){const a=biz.faqs[0],b=biz.faqs[1];say((L==='sw'?a.sw+'\n\n'+b.sw:a.en+'\n\n'+b.en));return {replies:out,intent:'faq:'+a.id}}
  if((has(n,CAT_W)&&!n.includes('jumla')&&!n.includes('wholesale'))||n.includes('bei zingine')||n.includes('other prices')||n.includes('service prices')||n.includes('bei za huduma')){say((L==='sw'?(biz.type==='salon'?'Bei zetu:\n':'Bei za leo:\n'):(biz.type==='salon'?'Our prices:\n':'Today\'s prices:\n'))+biz.catalogue.map(p=>`• ${p.name}: ${kes(p.price)}`).join('\n'),{quick:menu(L,biz).slice(1)});return {replies:out,intent:'catalogue'}}
  if(fm.faq&&fm.score>=biz.handover.threshold){st.fallbacks=0;say(L==='sw'?fm.faq.sw:fm.faq.en);return {replies:out,intent:'faq:'+fm.faq.id,confidence:fm.score}}
  if(st.stage==='paying'){say(L==='sw'?'Tunasubiri malipo yako ya M-Pesa.':'We are waiting for your M-Pesa payment.');return {replies:out,intent:'payment-wait'}}
  if(has(n,['asante','thanks','thank you','shukran'])){say(L==='sw'?'Karibu sana! Tuko hapa ukihitaji chochote.':'You are welcome! We are here if you need anything else.');return {replies:out,intent:'thanks'}}
  // fallback
  st.fallbacks=(st.fallbacks||0)+1;
  if(st.fallbacks>=biz.handover.maxFallbacks){conv.status='human';conv.handoverAt=Date.now();conv.handoverReason='Assistant could not answer';say(L==='sw'?`Samahani, sina uhakika na jibu. Nimempa ${biz.staff} ujumbe wako, atakujibu hapa hivi punde.`:`Sorry, I'm not sure about that. I've passed your message to ${biz.staff}, who will reply here shortly.`);return {replies:out,intent:'handover-fallback',unanswered:true}}
  say(L==='sw'?'Samahani, sijaelewa vizuri. Naweza kukusaidia na bei, kuagiza, delivery, saa za kazi au mahali tulipo.':'Sorry, I didn\'t quite get that. I can help with prices, orders, delivery, opening hours or our location.',{quick:menu(L,biz)});
  return {replies:out,intent:'fallback',unanswered:true};
}

/* finalise a simulated M-Pesa payment and create the order */
function completePayment(S,biz,conv,when){
  const st=conv.state; const n=(S.orderSeq[biz.id]=(S.orderSeq[biz.id]||1040)+1); const id=biz.prefix+'-'+n;
  const ref=('Q'+Math.random().toString(36).slice(2,11)).toUpperCase().slice(0,10);
  const items=st.cart.map(c=>{const p=biz.catalogue.find(x=>x.id===c.pid);return {pid:p.id,name:p.name,qty:c.qty,price:p.price}});
  items.forEach(it=>{const p=biz.catalogue.find(x=>x.id===it.pid);if(biz.type==='shop')p.stock=Math.max(0,p.stock-it.qty)});
  const order={id,bizId:biz.id,convId:conv.id,customer:conv.name,phone:conv.phone,items,fee:st.fee||0,total:st.total,paid:st.pay,location:st.location,status:biz.type==='salon'?'Booked':'Paid',mpesa:ref,created:when||Date.now()};
  S.orders.push(order); conv.orders=(conv.orders||[]).concat(id); conv.state={stage:'idle',cart:[],fallbacks:0};
  const L=conv.lang;
  return {order,messages:[{from:'sys',text:`M-Pesa payment received: ${kes(order.paid)} · ref ${ref}`},{from:'bot',text:biz.type==='salon'?(L==='sw'?`Asante! Appointment ${id} imethibitishwa kwa ${order.location}. Tutakukumbusha siku moja kabla.`:`Thank you! Booking ${id} is confirmed for ${order.location}. We will remind you a day before.`):(L==='sw'?`Asante! Order ${id} imelipwa. Mzigo utafika ${order.location} leo. Risiti ya eTIMS itatumwa hapa.`:`Thank you! Order ${id} is paid. Delivery to ${order.location} is on its way today. Your eTIMS receipt will follow here.`)}]};
}

const SCRIPTS={shop:[
 ['Habari','Bei ya cement ni ngapi?','Nataka cement 10','Maliza order','Ruiru Kimbo','Lipa sasa (M-Pesa)','asante'],
 ['Niaje','mko wapi','saa ngapi mnafungua jumamosi'],
 ['Hello','How much are iron sheets?','I want 20 mabati and 5 kg nails','Checkout','Juja Farm','Pay now (M-Pesa)'],
 ['Mnafanya delivery Kahawa?','Nataka paint 2','Maliza order','Kahawa Sukari','Lipa sasa (M-Pesa)'],
 ['mnakubali mpesa?','asante'],
 ['Do you sell tiles?','ok thanks'],
 ['Nataka kuongea na mtu kuhusu bei ya jumla'],
 ['Habari','Mnauza solar panels?','Na water tank je?'],
 ['bei ya nondo','nataka nondo 30','Maliza order','Ruiru','Badilisha'],
 ['Mnatoa receipt ya eTIMS?','sawa asante'],
 ['nimepata cement iliyoganda, nataka refund'],
 ['Hi','Prices','I want 4 padlock','Checkout','Kiambu Road','Pay now (M-Pesa)']],
 salon:[
 ['Habari','Bei za huduma','nataka braids','Maliza order','Jumamosi saa 3 asubuhi','Lipa sasa (M-Pesa)'],
 ['Hi','How long do braids take?','Do you provide hair?','thanks'],
 ['mko wapi','parking iko?'],
 ['Nataka manicure na pedicure','Maliza order','Leo saa 10 jioni','Lipa sasa (M-Pesa)'],
 ['Can I reschedule my appointment?'],
 ['Nataka kuongea na stylist'],
 ['Hello','Do you do dreadlocks retouch?','and men haircut?']]};

function build(){
  const S={version:2,currentBiz:'b-kilele',businesses:JSON.parse(JSON.stringify(BUSINESSES)),conversations:[],orders:[],orderSeq:{},unanswered:[],settings:{theme:'light',tourDone:false}};
  const r=rng(77); let cid=1; const now=Date.now();
  S.businesses.forEach(biz=>{
    const scripts=SCRIPTS[biz.type]; const count=biz.type==='shop'?34:16;
    for(let i=0;i<count;i++){
      const sc=scripts[Math.floor(r()*scripts.length)]; const name=NAMES[Math.floor(r()*NAMES.length)];
      let t=now-Math.floor(r()*13.5*DAY)-Math.floor(r()*8*3600000);
      const conv={id:'cv-'+(cid++),bizId:biz.id,name,phone:'07\u2022\u2022 \u2022\u2022\u2022 '+(r(),String((cid*7919+421)%1000).padStart(3,'0')),status:'bot',messages:[],created:t,state:null,lang:null,tags:[]};
      sc.forEach(m=>{t+=20000+Math.floor(r()*70000);conv.messages.push({from:'cust',text:m,t});const res=reply(biz,conv,m);if(conv.handoverAt&&conv.handoverAt>t)conv.handoverAt=t;res.replies.forEach(x=>{t+=2000;conv.messages.push(Object.assign({from:'bot',t,intent:res.intent},x))});if(res.unanswered)S.unanswered.push({bizId:biz.id,text:m,t,convId:conv.id});
        if(res.startPayment){const done=completePayment(S,biz,conv,t+30000);done.messages.forEach(x=>{t+=15000;conv.messages.push(Object.assign({t},x))})}});
      if(conv.status==='human'&&r()<0.6){t+=600000;conv.messages.push({from:'agent',text:biz.type==='shop'?'Habari, ni Peter. Nimeona ujumbe wako, nakupigia sasa hivi.':'Hi, Wanjiku here. Let me check with the stylist and get back to you.',t,agent:biz.staff});conv.status=r()<0.5?'closed':'human';conv.agentReplyAt=t}
      else if(conv.status==='bot'&&r()<0.7)conv.status='closed';
      conv.updated=t; S.conversations.push(conv);
    }
  });
  // older orders move along the pipeline
  S.orders.forEach(o=>{if(o.status==='Paid'&&o.created<now-2*DAY)o.status='Delivered';else if(o.status==='Paid'&&o.created<now-DAY)o.status='Out for delivery'});
  return S;
}
window.PAEngine={build,reply,completePayment,kes,lang,BUSINESSES};
})();
