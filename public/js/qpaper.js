"use strict";
/* =====================================================================
   Question paper builder for teachers, "AI" assisted.
   MOCK ONLY: the "AI" picks and fills questions from the sample bank
   below with a little randomness. A real version would call an AI model.
   Teachers can only build papers for subjects and classes they teach.
   ===================================================================== */

/* ---------- sample bank: topics and key terms per subject ---------- */
const T=(n,terms)=>({n,terms:terms.map(x=>x.split(" :: "))});
const QBANK={
  English:[
    T("Parts of speech",["noun :: a word that names a person, place, thing or idea","pronoun :: a word used in place of a noun","verb :: a word that shows an action or a state of being","adjective :: a word that describes a noun","adverb :: a word that tells how, when or where an action happens"]),
    T("Figures of speech",["simile :: a comparison that uses 'like' or 'as'","metaphor :: a comparison that says one thing is another, without 'like' or 'as'","personification :: giving human qualities to an animal, object or idea","alliteration :: the repetition of the same first sound in nearby words"]),
    T("Tenses",["simple present tense :: the tense used for habits and general truths","past continuous tense :: the tense used for an action that was going on at a time in the past","simple future tense :: the tense used for an action that will happen later","present perfect tense :: the tense used for a finished action that is linked to now"]),
    T("Writing skills",["formal letter :: a letter to an official, with a fixed layout and a polite tone","notice :: a short written message put up to inform a group of people","paragraph :: a group of sentences about one main idea","summary :: a short version of a text that keeps only the main points"])
  ],
  Hindi:[
    T("संज्ञा, सर्वनाम और क्रिया",["संज्ञा :: किसी व्यक्ति, वस्तु, स्थान या भाव के नाम","सर्वनाम :: संज्ञा के स्थान पर प्रयोग होने वाले शब्द","विशेषण :: संज्ञा या सर्वनाम की विशेषता बताने वाले शब्द","क्रिया :: काम के करने या होने का बोध कराने वाले शब्द"]),
    T("संधि, समास, उपसर्ग और प्रत्यय",["संधि :: दो वर्णों के मेल से होने वाले परिवर्तन","समास :: दो या अधिक शब्दों को मिलाकर नया शब्द बनाने की प्रक्रिया","उपसर्ग :: शब्द के आरंभ में जुड़कर अर्थ बदलने वाले शब्दांश","प्रत्यय :: शब्द के अंत में जुड़कर अर्थ बदलने वाले शब्दांश"]),
    T("अलंकार",["अनुप्रास :: एक ही वर्ण की बार-बार आवृत्ति वाले अलंकार","उपमा :: एक वस्तु की तुलना दूसरी वस्तु से करने वाले अलंकार","रूपक :: उपमेय और उपमान को एक मान लेने वाले अलंकार","यमक :: एक शब्द के बार-बार आने पर हर बार अलग अर्थ देने वाले अलंकार"])
  ],
  Science:[
    T("Light",["reflection :: the bouncing back of light from a smooth surface","refraction :: the bending of light when it passes from one medium to another","concave mirror :: a mirror whose reflecting surface curves inwards","focal length :: the distance between the pole and the principal focus of a mirror or lens"]),
    T("The cell",["cell :: the basic structural and functional unit of life","nucleus :: the part of a cell that controls its activities and holds genetic material","mitochondria :: the cell parts that release energy from food","cell membrane :: the thin layer around a cell that controls what enters and leaves"]),
    T("Acids, bases and salts",["acid :: a substance that turns blue litmus red and tastes sour","base :: a substance that turns red litmus blue and feels soapy","neutralisation :: the reaction of an acid with a base to form salt and water","indicator :: a substance that changes colour to show whether a solution is acidic or basic"]),
    T("Force and motion",["force :: a push or a pull on an object","friction :: the force that opposes motion between two surfaces in contact","speed :: the distance travelled by an object per unit time","inertia :: the tendency of an object to resist a change in its state of rest or motion"])
  ],
  "Social Science":[
    T("The Constitution",["Constitution :: the set of basic rules by which a country is governed","Preamble :: the introduction to the Constitution that states its aims","Fundamental Rights :: the basic rights the Constitution guarantees to every citizen","Parliament :: the national law-making body of India"]),
    T("Resources and development",["renewable resource :: a resource that nature can replace in a short time","non-renewable resource :: a resource that cannot be replaced once it is used up","conservation :: the careful use and protection of resources","sustainable development :: development that meets present needs without harming the future"]),
    T("Nationalism in India",["Non-Cooperation Movement :: the 1920 movement in which Indians refused to work with British institutions","Salt March :: the 1930 walk led by Gandhiji to Dandi to break the salt law","swaraj :: self-rule","boycott :: refusing to buy or use something as a protest"]),
    T("Climate",["weather :: the state of the atmosphere at a place for a short time","climate :: the average weather of a place over many years","monsoon :: the seasonal change in winds that brings rain to India","humidity :: the amount of water vapour in the air"])
  ],
  Physics:[
    T("Electrostatics",["electric field :: the region around a charge in which another charge feels a force","capacitance :: the ability of a conductor to store charge, equal to charge per unit potential","electric potential :: the work done per unit charge to bring a charge from infinity to a point","dielectric :: an insulating material that reduces the electric field between capacitor plates"]),
    T("Current electricity",["resistance :: the opposition a conductor offers to the flow of current","Ohm's law :: the law that current is proportional to potential difference at constant temperature","drift velocity :: the average velocity of free electrons in a conductor under an electric field","Kirchhoff's current law :: the rule that the total current entering a junction equals the total current leaving it"]),
    T("Ray optics",["total internal reflection :: the complete reflection of light inside a denser medium beyond the critical angle","critical angle :: the angle of incidence in the denser medium for which the angle of refraction is 90°","power of a lens :: the reciprocal of focal length in metres","dispersion :: the splitting of white light into its colours"])
  ],
  Chemistry:[
    T("Solutions",["molarity :: the number of moles of solute per litre of solution","molality :: the number of moles of solute per kilogram of solvent","osmosis :: the flow of solvent through a semi-permeable membrane into a more concentrated solution","Raoult's law :: the law that a component's partial vapour pressure equals its mole fraction times its pure vapour pressure"]),
    T("Electrochemistry",["electrolysis :: the breaking down of a compound by passing an electric current","cell potential :: the difference between the electrode potentials of the cathode and the anode","anode :: the electrode at which oxidation takes place","conductivity :: the ability of a solution to conduct electricity"]),
    T("Chemical kinetics",["rate of reaction :: the change in concentration of a reactant or product per unit time","activation energy :: the minimum extra energy reactants need to form products","catalyst :: a substance that speeds up a reaction without being used up","half-life :: the time taken for the concentration of a reactant to fall to half"])
  ],
  "Computer Sc.":[
    T("Python basics",["variable :: a name that refers to a value stored in memory","list :: an ordered, changeable collection of items in square brackets","function :: a named block of code that runs when it is called","loop :: a statement that repeats a block of code"]),
    T("Databases and SQL",["primary key :: a column that uniquely identifies each row of a table","foreign key :: a column that refers to the primary key of another table","SELECT :: the SQL command used to fetch data from a table","tuple :: a single row of a relation"]),
    T("Computer networks",["IP address :: a unique number that identifies a device on a network","router :: a device that forwards data between networks","bandwidth :: the maximum amount of data that can be sent per second","protocol :: a set of rules for communication between devices"]),
    T("Parts of a computer",["CPU :: the brain of the computer that processes instructions","monitor :: the output device that shows text and pictures","keyboard :: the input device used to type letters and numbers","mouse :: the pointing device used to click and select"]),
    T("Using the internet safely",["password :: a secret word that protects your account","browser :: a program used to open websites","cyberbullying :: hurting or teasing someone using phones or the internet","email :: a message sent from one computer to another over the internet"])
  ],
  EVS:[
    T("Plants",["roots :: the part of a plant that holds it in the soil and takes in water","leaves :: the part of a plant that makes food using sunlight","seed :: the part from which a new plant grows","photosynthesis :: the way plants make food using sunlight, water and air"]),
    T("Our body",["heart :: the organ that pumps blood around the body","lungs :: the organs we use to breathe","teeth :: the hard parts in the mouth that cut and chew food","skin :: the outer covering of the body"]),
    T("Water",["evaporation :: the change of water into water vapour when it is heated","rain :: water that falls from clouds","pollution :: making air, water or land dirty and harmful","well :: a deep hole dug in the ground to get water"])
  ],
  "Art & Craft":[
    T("Colours",["red :: the colour of a ripe tomato","yellow :: the colour of a sunflower","green :: the colour of fresh leaves","blue :: the colour of a clear sky"]),
    T("Shapes",["circle :: a round shape with no corners","triangle :: a shape with three sides","square :: a shape with four equal sides","star :: a shape with five points"])
  ],
  Mathematics:[
    T("Matrices",["matrix :: a rectangular arrangement of numbers in rows and columns","determinant :: a number worked out from a square matrix","identity matrix :: a square matrix with 1s on the diagonal and 0s elsewhere","transpose :: the matrix formed by turning rows into columns"]),
    T("Calculus",["derivative :: the rate of change of a function with respect to its variable","integral :: the reverse of differentiation, which also gives the area under a curve","maximum value :: the highest value a function takes in a region","continuity :: the property of a function having no break at a point"]),
    T("Probability",["probability :: a number from 0 to 1 that shows how likely an event is","sample space :: the set of all possible outcomes of an experiment","independent events :: events where one happening does not change the chance of the other","conditional probability :: the probability of an event given that another event has happened"])
  ]
};
/* Mathematics below class 12 and pre-primary Numbers use number generators instead of key terms */
const NUM_TOPICS={pre:["Counting","Adding small numbers"],primary:["Addition and subtraction","Multiplication","Fractions","Area and perimeter"],
  middle:["Linear equations","Percentages","Fractions","Area and perimeter"],secondary:["Linear equations","Percentages","Fractions","Area and perimeter"]};

function qpTopics(c,s){
  if((s==="Mathematics"&&!SENIOR(c))||s==="Numbers")return NUM_TOPICS[LEVEL(c)].map(n=>({n,num:true}));
  let list=QBANK[s]||[];
  if(s==="Computer Sc.")list=SENIOR(c)?list.slice(0,3):list.slice(3);
  return list;
}

/* ---------- tiny random helpers ---------- */
const qR=n=>Math.floor(Math.random()*n),qPick=a=>a[qR(a.length)];
const qShuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=qR(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
const qGcd=(a,b)=>b?qGcd(b,a%b):a;
const qCap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const qFrac=(n,d)=>{const g=qGcd(n,d);return d/g===1?String(n/g):(n/g)+"/"+(d/g);};
function qNumOpts(ans,unit=""){const set=new Set([ans]);const step=Math.max(1,Math.round(Math.abs(ans)/10));let k=1;
  while(set.size<4){const v=ans+(qR(2)?1:-1)*step*k;if(v>=0)set.add(v);k++;}return{opts:qShuffle([...set]).map(v=>v+unit),a:ans+unit};}

/* ---------- number questions ---------- */
function numQ(topic,type,c){
  const big=LEVEL(c)!=="primary";
  switch(topic){
    case "Counting":{const n=1+qR(15);
      if(type==="mcq")return{q:`Which number comes just after ${n}?`,...qNumOpts(n+1)};
      if(type==="fib")return{q:`${n}, ${n+1}, ________, ${n+3}`,a:String(n+2)};
      if(type==="short"){const k=3+qR(6);return{q:`Count the stars and write the number: ${"★".repeat(k)}`,a:String(k)};}
      return{q:`Draw ${3+qR(5)} balloons and colour them.`,a:"Check the number of balloons drawn."};}
    case "Adding small numbers":{const a=1+qR(5),b=1+qR(4);
      if(type==="mcq")return{q:`${a} + ${b} = ?`,...qNumOpts(a+b)};
      if(type==="fib")return{q:`${a} + ${b} = ________`,a:String(a+b)};
      if(type==="short")return{q:`Meena has ${a} apples. She gets ${b} more. How many apples does she have now?`,a:`${a+b} apples`};
      return{q:`Draw ${a} flowers in one pot and ${b} flowers in another. How many flowers are there in all?`,a:`${a+b} flowers`};}
    case "Addition and subtraction":{const a=120+qR(700),b=40+qR(110),c2=30+qR(90);
      if(type==="mcq")return{q:`What is ${a} + ${b}?`,...qNumOpts(a+b)};
      if(type==="fib")return{q:`${a} − ${b} = ________`,a:String(a-b)};
      if(type==="short")return{q:`A library has ${a} books. ${b} books are given out. How many books are left?`,a:`${a-b} books`};
      return{q:`A shop sold ${a} pencils on Monday, ${b} on Tuesday and ${c2} on Wednesday. (i) How many pencils were sold in all? (ii) How many more were sold on Monday than on Wednesday?`,a:`(i) ${a+b+c2} pencils (ii) ${a-c2} more`};}
    case "Multiplication":{const a=3+qR(10),b=4+qR(9);
      if(type==="mcq")return{q:`What is ${a} × ${b}?`,...qNumOpts(a*b)};
      if(type==="fib")return{q:`${a} × ________ = ${a*b}`,a:String(b)};
      if(type==="short")return{q:`One box holds ${a} crayons. How many crayons are there in ${b} boxes?`,a:`${a*b} crayons`};
      return{q:`A school bus carries ${a*4} children on each trip and makes ${b%4+2} trips a day. How many children does it carry in 5 days? Show your working.`,a:`${a*4} × ${b%4+2} × 5 = ${a*4*(b%4+2)*5} children`};}
    case "Fractions":{const d=pick2([4,5,6,8,10,12]),x=1+qR(d-2),y=1+qR(d-1-x);
      if(type==="mcq"){const ans=qFrac(x+y,d);const wrong=qShuffle([`${x+y}/${2*d}`,`${x*y}/${d}`,qFrac(Math.max(1,x+y-1),d),`${x+y+1}/${d}`].filter(v=>v!==ans));return{q:`${x}/${d} + ${y}/${d} = ?`,opts:qShuffle([ans,...[...new Set(wrong)].slice(0,3)]),a:ans};}
      if(type==="fib"){const m=2+qR(4);return{q:`Write ${x*m}/${d*m} in its simplest form: ________`,a:qFrac(x,d)};}
      if(type==="short")return{q:`Which is greater: ${x}/${d} or ${x+1}/${d+1}? Give a reason.`,a:x/d>(x+1)/(d+1)?`${x}/${d}`:`${x+1}/${d+1}`};
      return{q:`Ravi ate ${x}/${d} of a pizza and Mira ate ${y}/${d} of it. (i) What fraction did they eat together? (ii) What fraction is left?`,a:`(i) ${qFrac(x+y,d)} (ii) ${qFrac(d-x-y,d)}`};}
    case "Percentages":{const p=qPick([10,20,25,50]),n=(2+qR(18))*20;
      if(type==="mcq")return{q:`What is ${p}% of ${n}?`,...qNumOpts(p*n/100)};
      if(type==="fib"){const f=qPick([["1/2",50],["1/4",25],["3/4",75],["1/5",20],["2/5",40]]);return{q:`${f[0]} written as a percentage is ________%`,a:String(f[1])};}
      if(type==="short")return{q:`A shirt costs ₹${n*5}. It is sold at a ${p}% discount. Find the selling price.`,a:`₹${n*5*(100-p)/100}`};
      {const tot=qPick([50,80,100]),got=Math.round(tot*(.3+Math.random()*.6));return{q:`Asha scored ${got} out of ${tot} in a test. (i) Find her percentage. (ii) The pass mark is 33%. Did she pass? (iii) How many more marks would she need for 90%?`,a:`(i) ${Math.round(got/tot*1000)/10}% (ii) ${got/tot>=.33?"Yes":"No"} (iii) ${Math.max(0,Math.ceil(tot*.9)-got)} marks`};}}
    case "Area and perimeter":{const l=big?6+qR(20):3+qR(9),w=big?4+qR(12):2+qR(6),r=qPick([15,20,25,40]);
      if(type==="mcq")return{q:`What is the area of a rectangle ${l} cm long and ${w} cm wide?`,...qNumOpts(l*w," cm²")};
      if(type==="fib")return{q:`The perimeter of a square of side ${w} cm is ________ cm.`,a:String(4*w)};
      if(type==="short")return{q:`Find the area and the perimeter of a rectangle ${l} cm by ${w} cm.`,a:`Area ${l*w} cm², perimeter ${2*(l+w)} cm`};
      return{q:`A garden is ${l} m long and ${w} m wide. (i) Find its perimeter. (ii) Find its area. (iii) Find the cost of fencing it at ₹${r} per metre.`,a:`(i) ${2*(l+w)} m (ii) ${l*w} m² (iii) ₹${2*(l+w)*r}`};}
    case "Linear equations":{const a=2+qR(7),x=2+qR(12),b=1+qR(20);
      if(type==="mcq")return{q:`Solve: ${a}x + ${b} = ${a*x+b}`,...qNumOpts(x)};
      if(type==="fib")return{q:`If ${a}x = ${a*x}, then x = ________`,a:String(x)};
      if(type==="short"){const xx=b+1+qR(9);return{q:`Solve ${a}(x − ${b}) = ${a*(xx-b)} and check your answer.`,a:`x = ${xx}`};}
      {const d=2+qR(10),small=10+qR(30);return{q:`The sum of two numbers is ${2*small+d}. One number is ${d} more than the other. Form an equation and find both numbers.`,a:`x + (x + ${d}) = ${2*small+d}, so the numbers are ${small} and ${small+d}`};}}
  }
  return{q:"Question",a:"—"};
}
const pick2=a=>a[qR(a.length)];

/* ---------- key-term questions ---------- */
function termQ(topics,allTerms,type,diff,hindi){
  const topic=qPick(topics),[t,def]=qPick(topic.terms);
  const others=topic.terms.filter(x=>x[0]!==t);
  const hard=diff==="Hard"||(diff==="Mixed"&&qR(2));
  if(type==="mcq"){
    const pool=(hard?others:allTerms.filter(x=>x[0]!==t&&!topic.terms.some(y=>y[0]===x[0])));
    const wrong=qShuffle((pool.length>=3?pool:allTerms.filter(x=>x[0]!==t))).slice(0,3).map(x=>x[0]);
    return{q:hindi?`${def} को क्या कहते हैं?`:`Which term means ${def}?`,opts:qShuffle([t,...wrong]),a:t};
  }
  if(type==="fib")return{q:hindi?`${def} को ________ कहते हैं।`:`${qCap(def)} is called ________.`,a:t};
  if(type==="short"){
    if(hard&&others.length){const [t2,d2]=qPick(others);return{q:hindi?`${t} और ${t2} में अंतर स्पष्ट कीजिए।`:`Differentiate between ${t} and ${t2}.`,a:`${t}: ${def}. ${t2}: ${d2}.`};}
    return{q:hindi?`${t} की परिभाषा लिखिए और एक उदाहरण दीजिए।`:qPick([`Define ${t} and give one example.`,`What do you mean by ${t}? Explain in two or three sentences.`]),a:`${qCap(t)}: ${def}.`};
  }
  const three=qShuffle(topic.terms).slice(0,3);
  const ans=three.map(([x,dx])=>`${qCap(x)}: ${dx}.`).join(" ");
  if(hindi)return{q:`'${topic.n}' पर विस्तार से लिखिए। ${three.map(x=>x[0]).join(", ")} को उदाहरण सहित समझाइए।`,a:ans};
  return{q:hard?`Explain how ${three[0][0]} and ${three[1][0]} are connected. Use examples from the chapter "${topic.n}" and a diagram where it helps.`
    :`Explain the chapter "${topic.n}" in detail, covering ${three[0][0]}, ${three[1][0]} and ${three[2][0]}. Give examples.`,a:ans};
}

/* ---------- making a paper ---------- */
const QP_TYPES=[["mcq","Multiple choice","Section A · Multiple choice questions"],["fib","Fill in the blanks","Section B · Fill in the blanks"],["short","Short answer","Section C · Short answer questions"],["long","Long answer","Section D · Long answer questions"]];
const qpMarks=(c,type)=>({mcq:1,fib:1,short:SENIOR(c)?3:2,long:LEVEL(c)==="pre"?2:5})[type];
const qpDefaults=c=>({pre:{mcq:4,fib:4,short:3,long:1},primary:{mcq:5,fib:5,short:4,long:2}}[LEVEL(c)]||{mcq:6,fib:5,short:5,long:3});
const qpTime=m=>m<=15?"30 minutes":m<=25?"45 minutes":m<=40?"1 hour":m<=60?"1½ hours":m<=80?"2 hours":"3 hours";
const QP_BUSY={};

function qpOne(P,type,avoid){
  const topics=qpTopics(P.c,P.s).filter(t=>P.topics.includes(t.n));
  for(let k=0;k<12;k++){
    let r;
    if(topics[0]&&topics[0].num)r=numQ(qPick(topics).n,type,P.c);
    else{const all=qpTopics(P.c,P.s).flatMap(t=>t.terms);r=termQ(topics,all,type,P.diff,P.s==="Hindi");}
    if(!avoid.has(r.q)||k===11)return{type,marks:qpMarks(P.c,type),...r};
  }
}
function qpMake(meta){
  const P={...meta,qs:[]},seen=new Set();
  QP_TYPES.forEach(([type])=>{for(let i=0;i<(meta.counts[type]||0);i++){const q=qpOne(P,type,seen);seen.add(q.q);P.qs.push(q);}});
  return P;
}
const qpTotal=P=>P.total||P.qs.reduce((a,q)=>a+q.marks,0);

/* ---------- paper layout (screen, PDF and Word share it) ---------- */
function qpPaperHTML(P,{tools=false,key=false}={}){
  let n=0;const total=qpTotal(P);
  const qRow=(q,i)=>{n++;return `<div class="qp-q"><b class="qp-n">${n}.</b><div class="qp-body"><div>${esc(q.q)}</div>
        ${q.opts?`<ol class="qp-opts" type="a">${q.opts.map(o=>`<li>${esc(String(o))}</li>`).join("")}</ol>`:""}
        ${key?`<div class="qp-ans">Answer: ${esc(String(q.a))}</div>`:""}${tools&&q.src?`<div class="qp-src noprint">${esc(q.src)}${q.chName?" · "+esc(q.chName):""}</div>`:""}</div>
        <span class="qp-m">[${q.marks}]</span>
        ${tools?`<span class="qp-tools noprint"><button class="btn sm" data-act="qpRe" data-i="${i}" title="Another question" aria-label="Replace question ${n}">↻</button><button class="btn sm" data-act="qpEdit" data-i="${i}" aria-label="Edit question ${n}">✎</button><button class="btn sm" data-act="qpDel" data-i="${i}" aria-label="Remove question ${n}">✕</button></span>`:""}</div>${q.orNext?`<div class="qp-or">OR</div>`:""}`;};
  const secs=P.sections?P.sections.map((sec,si)=>{const list=P.qs.map((q,i)=>[q,i]).filter(([q])=>q.sec===si);if(!list.length)return "";
      return `<section class="qp-sec"><h4>${esc(sec.t)}${sec.d?" · "+esc(sec.d):""} <small>(${sec.ask&&sec.ask<list.length?(sec.either?`${sec.ask} questions with internal choice`:`Answer any ${sec.ask} of ${list.length}`)+" · "+sec.ask+" × "+sec.m+" = "+sec.ask*sec.m:list.length+" × "+sec.m+" = "+list.length*sec.m})</small></h4>${list.map(([q,i])=>qRow(q,i)).join("")}</section>`;}).join("")
   :QP_TYPES.map(([type,,title])=>{
    const list=P.qs.map((q,i)=>[q,i]).filter(([q])=>q.type===type);if(!list.length)return "";
    return `<section class="qp-sec"><h4>${title} <small>(${list.length} × ${list[0][0].marks} mark${list[0][0].marks>1?"s":""})</small></h4>
      ${list.map(([q,i])=>{n++;return `<div class="qp-q"><b class="qp-n">${n}.</b><div class="qp-body"><div>${esc(q.q)}</div>
        ${q.opts?`<ol class="qp-opts" type="a">${q.opts.map(o=>`<li>${esc(String(o))}</li>`).join("")}</ol>`:""}
        ${key?`<div class="qp-ans">Answer: ${esc(String(q.a))}</div>`:""}</div>
        <span class="qp-m">[${q.marks}]</span>
        ${tools?`<span class="qp-tools noprint"><button class="btn sm" data-act="qpRe" data-i="${i}" title="New question from the AI" aria-label="Replace question ${n}">↻</button><button class="btn sm" data-act="qpEdit" data-i="${i}" aria-label="Edit question ${n}">✎</button><button class="btn sm" data-act="qpDel" data-i="${i}" aria-label="Remove question ${n}">✕</button></span>`:""}</div>`;}).join("")}</section>`;
  }).join("");
  return `<article class="qpaper">
    <header class="qp-hd">${logoImg("qp-logo")}<b>${esc(SCHOOL.name)}</b><span>${esc(P.exam)} · ${SCHOOL.year}</span><h3>${esc(cl(P.c))} · ${esc(P.s)}</h3>${P.patName?`<span class="qp-pat">${esc(P.patName)}</span>`:""}
      <div class="qp-meta"><span>Time: ${P.time||qpTime(total)}</span><span>Maximum marks: ${total}</span></div></header>
    <div class="qp-name"><span>Name: ______________________</span><span>Roll no: ______</span></div>
    <div class="qp-inst"><b>General instructions</b><ol>${P.inst?P.inst.map(t=>`<li>${esc(t)}</li>`).join(""):"<li>All questions are compulsory.</li>"}${P.inst?"":`<li>Marks for each question are shown in brackets.</li>${P.qs.some(q=>q.type==="long")?"<li>Answer long questions in points and draw diagrams where they help.</li>":""}`}${P.note?`<li>${esc(P.note)}</li>`:""}</ol></div>
    ${secs||`<p class="sub">No questions yet.</p>`}
  </article>`;
}

/* ---------- the page ---------- */
PAGES.tqpaper={name:"Question paper",icon:"doc",mod:"exams",title:"Question paper",sub:"Build a paper for your own subjects with AI help, check every question, then download it.",
  view(){
    const pairs=myPairs();
    if(!pairs.length)return note("No subjects to set papers for","Question papers can be made only for the subjects and classes you teach.","blue");
    const keys=pairs.map(p=>p.join("|"));
    if(!keys.includes(S.ui.qpk))S.ui.qpk=keys[0];
    const k=S.ui.qpk,[c,s]=k.split("|"),topics=qpTopics(c,s);
    S.ui.qpt=S.ui.qpt||{};S.ui.qpc=S.ui.qpc||{};
    const chosen=S.ui.qpt[k]||(S.ui.qpt[k]=topics.map(t=>t.n));
    const counts=S.ui.qpc[k]||(S.ui.qpc[k]=qpDefaults(c));
    const diff=tab("qpd","Mixed"),exam=tab("qpx","Unit test");
    const est=QP_TYPES.reduce((a,[t])=>a+(counts[t]||0)*qpMarks(c,t),0);
    const P=QP[k],busy=QP_BUSY[k];
    const setup=card(`<div class="row c" style="justify-content:space-between"><b style="font-family:var(--display);font-size:16px">1 · Set up the paper</b>${pill("AI assisted · demo","acc")}</div>
      <div class="formgrid" style="margin-top:12px">
        ${selectUI("qpk","Class and subject",pairs.map(([c2,s2])=>[c2+"|"+s2,cl(c2)+" · "+s2]),k)}
        ${selectUI("qpx","Exam / type of paper",typeof qpExamList==="function"?qpExamList():["Class test","Unit test","Half-yearly exam","Annual exam","Worksheet","Practice paper"],"Unit test")}
        ${typeof qpExamList==="function"&&S.role==="teacher"?`<div class="field qx-new"><span class="flabel">Not in the list?</span><button type="button" class="btn sm" data-act="qexNew">＋ Add a new exam name</button></div>`:""}
      </div>
      <span class="flabel" style="display:block;margin-top:14px">Chapters to cover</span>
      <div class="qp-chips">${topics.map(t=>`<button class="qpchip" data-act="qpTopic" data-t="${esc(t.n)}" aria-pressed="${chosen.includes(t.n)}">${esc(t.n)}</button>`).join("")}</div>
      <span class="flabel" style="display:block;margin-top:14px">Difficulty</span>
      <div class="seg" role="group" aria-label="Difficulty">${["Easy","Mixed","Hard"].map(x=>`<button data-ui="qpd:${x}" aria-pressed="${diff===x}">${x}</button>`).join("")}</div>
      <span class="flabel" style="display:block;margin-top:14px">Number of questions</span>
      <div class="qp-counts">${QP_TYPES.map(([t,label])=>`<label class="qp-count"><span>${label}<small>${qpMarks(c,t)} mark${qpMarks(c,t)>1?"s":""} each</small></span>
        <input type="number" min="0" max="20" inputmode="numeric" value="${counts[t]||0}" data-chg="qpCount" data-t="${t}" aria-label="${label} questions"></label>`).join("")}</div>
      <div class="field" style="margin-top:14px"><label for="qpnote">Note for the AI (optional)</label><textarea id="qpnote" rows="2" placeholder="e.g. Include one diagram question. Keep language simple.">${esc(S.ui.qpnote||"")}</textarea></div>
      <div class="row c" style="justify-content:space-between;margin-top:14px"><span class="sub">About <b>${est} marks</b> · ${qpTime(est)}</span>
        <button class="btn primary" data-act="qpGen"${busy?" disabled":""}>✦ ${P?"Make a new paper":"Generate with AI"}</button></div>`);
    let paper="";
    if(busy)paper=card(`<div class="qp-busy" role="status"><div class="spin" aria-hidden="true"></div><div><b>The AI is writing your paper…</b>
      <ul class="sub"><li>Reading the ${esc(s)} syllabus for ${esc(cl(c))}</li><li>Writing questions on ${esc(chosen.join(", "))}</li><li>Checking marks add up</li></ul></div></div>`);
    else if(P){
      const keyOn=!!S.ui.qpa;
      paper=`<div class="row c qp-bar" style="justify-content:space-between">
          <div><b style="font-family:var(--display);font-size:16px">2 · Check and download</b><span class="sub" style="display:block">${P.qs.length} questions · ${qpTotal(P)} marks · made ${P.made}. Replace (↻), edit (✎) or remove (✕) any question.</span></div>
          <label class="checks"><input type="checkbox" data-chg="qpKeyToggle"${keyOn?" checked":""}> Show answers</label></div>
        <div class="row qp-dl">
          <button class="btn primary" data-act="qpDoc">⬇ Download Word</button>
          <button class="btn" data-act="qpPdf">⬇ Download PDF</button>
          <button class="btn" data-act="qpDoc" data-key="1">⬇ Answer key</button>
        </div>
        ${qpPaperHTML(P,{tools:true,key:keyOn})}
        ${card(`<b>Add your own question</b><form data-form="qpAdd" class="formgrid" style="margin-top:10px">
          <div class="field"><label for="qa1">Type</label><select id="qa1" name="type">${opts(QP_TYPES.map(([t,l])=>[t,l]),"short")}</select></div>
          <div class="field full"><label for="qa2">Question</label><textarea id="qa2" name="q" rows="2" required></textarea></div>
          <div class="field full"><label for="qa3">Choices (multiple choice only, one per line)</label><textarea id="qa3" name="opts" rows="2" placeholder="Leave empty for other types"></textarea></div>
          <div class="field"><label for="qa4">Answer</label><input id="qa4" name="a"></div>
          <div class="field"><button class="btn">＋ Add question</button></div></form>`,"sheet")}`;
    }
    else paper=card(`<div class="empty" style="padding:28px 10px">Choose the chapters and question counts, then press <b>Generate with AI</b>. You can change every question before downloading.</div>`,"sheet");
    return `<div class="grid qp-grid">${setup}<div class="grid" style="gap:12px">${paper}</div></div>
      ${note("About the AI in this prototype","This is a mock: questions come from a small built-in sample bank, filled in with random numbers and key terms. A real version would use an AI model, and a teacher would still check every question before use.","teal")}`;
  }};

/* ---------- actions ---------- */
const qpKey=()=>S.ui.qpk;
const qpMine=k=>myPairs().some(p=>p.join("|")===k);
ACT.qpTopic=d=>{const k=qpKey(),l=S.ui.qpt[k];const i=l.indexOf(d.t);if(i>=0){if(l.length===1){toast("Keep at least one chapter");return;}l.splice(i,1);}else l.push(d.t);render(true);};
ACT.qpCount=(d,el)=>{const v=Math.max(0,Math.min(20,parseInt(el.value,10)||0));S.ui.qpc[qpKey()][d.t]=v;render(true);};
ACT.qpKeyToggle=(d,el)=>{S.ui.qpa=el.checked;render(true);};
ACT.qpGen=()=>{
  const k=qpKey();if(!qpMine(k)){toast("You can only make papers for your own subjects");return;}
  const [c,s]=k.split("|"),counts={...S.ui.qpc[k]},n=QP_TYPES.reduce((a,[t])=>a+(counts[t]||0),0);
  if(!n){toast("Add at least one question");return;}
  const noteEl=document.getElementById("qpnote");S.ui.qpnote=noteEl?noteEl.value.trim():"";
  const meta={c,s,exam:tab("qpx","Unit test"),diff:tab("qpd","Mixed"),topics:[...S.ui.qpt[k]],counts,note:S.ui.qpnote};
  QP_BUSY[k]=true;render(true);
  setTimeout(()=>{const P=qpMake(meta);P.made=now();QP[k]=P;delete QP_BUSY[k];audit(`Made a ${meta.exam.toLowerCase()} paper for ${c} ${s} (${P.qs.length} questions)`,"Staff only");if(S.page==="tqpaper")render(true);toast(`Paper ready · ${P.qs.length} questions, ${qpTotal(P)} marks`);},1400);
};
ACT.qpRe=d=>{const P=QP[qpKey()],q=P.qs[+d.i];const nq=qpOne(P,q.type,new Set(P.qs.map(x=>x.q)));P.qs[+d.i]=nq;render(true);toast("Question replaced");};
ACT.qpDel=d=>{QP[qpKey()].qs.splice(+d.i,1);render(true);toast("Question removed");};
ACT.qpEdit=d=>{const q=QP[qpKey()].qs[+d.i];openModal(()=>modalFrame("Edit question",`<form data-form="qpSave" class="formgrid"><input type="hidden" name="i" value="${d.i}">
  <div class="field full"><label for="qe1">Question</label><textarea id="qe1" name="q" rows="3" required>${esc(q.q)}</textarea></div>
  ${q.opts?`<div class="field full"><label for="qe2">Choices, one per line</label><textarea id="qe2" name="opts" rows="4">${esc(q.opts.join("\n"))}</textarea></div>`:""}
  <div class="field full"><label for="qe3">Answer</label><input id="qe3" name="a" value="${esc(String(q.a))}"></div>
  <div class="field"><label for="qe4">Marks</label><input id="qe4" name="marks" type="number" min="1" max="20" value="${q.marks}"></div>
  <div class="field full"><div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Save</button></div></div></form>`));};
FORM.qpSave=d=>{const q=QP[qpKey()].qs[+d.i];if(!d.q.trim()){toast("The question can't be empty");return;}
  q.q=d.q.trim();q.a=(d.a||"").trim()||"—";q.marks=Math.max(1,Math.min(20,parseInt(d.marks,10)||q.marks));
  if(q.opts){const o=(d.opts||"").split("\n").map(x=>x.trim()).filter(Boolean);if(o.length<2){toast("Give at least two choices");return;}q.opts=o;}
  S.overlay=null;render(true);toast("Question updated");};
FORM.qpAdd=d=>{const P=QP[qpKey()];if(!d.q||!d.q.trim()){toast("Type the question first");return;}
  const o=(d.opts||"").split("\n").map(x=>x.trim()).filter(Boolean);
  if(d.type==="mcq"&&o.length<2){toast("Multiple choice needs at least two choices");return;}
  P.qs.push({type:d.type,q:d.q.trim(),opts:d.type==="mcq"?o:undefined,a:(d.a||"").trim()||"—",marks:qpMarks(P.c,d.type)});render(true);toast("Question added");};

/* ---------- downloads ---------- */
const qpFile=(P,key)=>`${P.c}-${P.s}-${P.exam}${key?"-answer-key":""}`.replace(/[^\wऀ-ॿ-]+/g,"-").replace(/-+/g,"-");
function qpDocParas(P,key){
  const total=qpTotal(P),L=[];
  if(key){
    L.push({t:"Answer key",b:1,size:16,center:1,after:40},{t:`${cl(P.c)} · ${P.s} · ${P.exam} · ${SCHOOL.year}`,center:1,after:240});
    P.qs.forEach((q,i)=>L.push({t:`${i+1}.	${q.a}	[${q.marks}]`,tabRight:1,indent:426,hang:426}));
    return L;
  }
  L.push({t:SCHOOL.name,b:1,size:18,center:1,after:20},{t:`${P.exam} · ${SCHOOL.year}`,center:1,after:20},{t:`${cl(P.c)} · ${P.s}`,b:1,size:13,center:1,after:160},
    ...(P.patName?[{t:P.patName,center:1,after:120}]:[]),{t:`Time: ${P.time||qpTime(total)}	Maximum marks: ${total}`,tabRight:1,after:120},{t:"Name: ______________________________	Roll no: ________",tabRight:1,after:200},
    {t:"General instructions",b:1,keep:1,after:40});
  const inst=P.inst?[...P.inst]:["All questions are compulsory.","Marks for each question are shown in brackets."];
  if(!P.inst&&P.qs.some(q=>q.type==="long"))inst.push("Answer long questions in points and draw diagrams where they help.");
  if(P.note)inst.push(P.note);
  inst.forEach((t,i)=>L.push({t:`${i+1}. ${t}`,indent:360,after:20}));
  let n=0;
  const addQ=q=>{n++;
      L.push({t:`${n}.	${q.q}	[${q.marks}]`,tabRight:1,indent:426,hang:426,after:q.opts?20:(q.orNext?40:120),keep:!!q.opts});
      if(q.opts)q.opts.forEach((o,j)=>L.push({t:`(${"abcd"[j]||j+1}) ${o}`,indent:850,after:j===q.opts.length-1?(q.orNext?40:120):10}));
      if(q.orNext)L.push({t:"OR",b:1,center:1,after:40});};
  if(P.sections){P.sections.forEach((sec,si)=>{const list=P.qs.filter(q=>q.sec===si);if(!list.length)return;
    const head=sec.ask&&sec.ask<list.length?(sec.either?`${sec.ask} questions with internal choice`:`Answer any ${sec.ask} of ${list.length}`)+` · ${sec.ask} × ${sec.m} = ${sec.ask*sec.m}`:`${list.length} × ${sec.m} = ${list.length*sec.m}`;
    L.push({t:[[sec.t+(sec.d?" · "+sec.d:""),{b:1}],[`  (${head})`,{}]],shade:"DBDBDB",before:240,after:100,keep:1});list.forEach(addQ);});return L;}
  QP_TYPES.forEach(([type,,title])=>{
    const list=P.qs.filter(q=>q.type===type);if(!list.length)return;
    L.push({t:[[title,{b:1}],[`  (${list.length} × ${list[0].marks} mark${list[0].marks>1?"s":""})`,{}]],shade:"DBDBDB",before:240,after:100,keep:1});
    list.forEach(q=>{n++;
      L.push({t:`${n}.	${q.q}	[${q.marks}]`,tabRight:1,indent:426,hang:426,after:q.opts?20:120,keep:!!q.opts});
      if(q.opts)q.opts.forEach((o,j)=>L.push({t:`(${"abcd"[j]||j+1}) ${o}`,indent:850,after:j===q.opts.length-1?120:10}));
    });
  });
  return L;
}
ACT.qpDoc=d=>{
  const P=QP[qpKey()];if(!P)return;const key=!!d.key;
  saveFile(qpFile(P,key)+".docx",makeDocx(qpDocParas(P,key)));
  audit(`Downloaded ${key?"answer key":"question paper"} for ${P.c} ${P.s}`,"Staff only");
};
ACT.qpPdf=()=>{
  const P=QP[qpKey()];if(!P)return;
  if(inArtifact()){const el=document.querySelector(".qpaper");if(el)savePdf(el,qpFile(P,false)+".pdf");return;}
  openModal(()=>modalFrame("Question paper",qpPaperHTML(P,{key:!!S.ui.qpa}),{sub:"In the print window, choose “Save as PDF” as the printer.",actions:`<button class="btn primary" data-act="print">Save as PDF or print</button>`}),{wide:true});
  setTimeout(()=>{try{window.print();}catch(e){}},350);
};
