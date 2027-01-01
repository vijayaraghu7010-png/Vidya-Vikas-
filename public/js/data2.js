"use strict";
/* =====================================================================
   Version 2.1 data (components sheet of 9 Dec 2026):
   director, duties, Matric / CBSE boards, FN / AN registers, arrears,
   transport accounts, mess, question-paper route, exam timetables,
   work handover, other works, faculty observation, PTM minimum 3,
   email outbox. Like data.js this is made-up demo data, created once
   by the server on first start and then saved in the database.
   ===================================================================== */

const DIRECTOR={id:"director",n:"Director",okey:"director",kind:"director"};

/* ---------- duties given to faculty by the principal ---------- */
const DUTY_INFO={
  ct:["Class in-charge","FN / AN attendance, fee reminders, class circular, parent meetings"],
  tt:["Timetable in-charge","Edits the timetable, arranges substitution and work handover"],
  ttj:["Timetable in-charge · UKG–8","Edits the timetable of UKG to Class 8, arranges substitution there"],
  tts:["Timetable in-charge · 9–12","Edits the timetable of Classes 9 to 12, arranges substitution there"],
  et:["Exam timetable in-charge","Prepares the exam timetable and sends it to the principal"],
  obs:["Observer","Chooses a staff member, scores a classroom observation and sends it to the principal"]
};
TEACHERS.forEach(t=>{t.duties={tt:t.id==="EMP-104",et:t.id==="EMP-109",obs:t.id==="EMP-181"||t.id==="EMP-118"};});

/* boards (BOARDS, BOARD_FEE) are set in data.js, before fees are billed */

/* ---------- afternoon (AN) registers; TODAY_REG is the forenoon (FN) register ---------- */
const TODAY_REG_AN={};
CLASSES.forEach((c,ci)=>{
  const fn=TODAY_REG[c];
  if(!fn.marked||["1-A","12-A","6-A"].includes(c)){TODAY_REG_AN[c]={marked:false,marks:{}};return;}
  const marks={};
  Object.entries(fn.marks).forEach(([id,v])=>{const r=rng(id+"an")();marks[id]=v==="A"?"A":r<0.035?"A":"P";});
  const by=STAFF.find(t=>t.ct===c);
  TODAY_REG_AN[c]={marked:true,at:"13:"+String(35+ci).padStart(2,"0"),by:by?by.n:"Class in-charge",marks};
});
["ST24083"].forEach(id=>{const s=STUDENTS.find(x=>x.id===id);if(s&&TODAY_REG_AN[s.cls].marked)TODAY_REG_AN[s.cls].marks[id]="A";});

/* ---------- arrears from the previous year (2025-26) ---------- */
const PREV_DUES={};
STUDENTS.forEach((s,i)=>{if(s.rte)return;const r=rng(s.id+"prev")();if(r<0.085)PREV_DUES[s.id]={year:"2025-26",term:"Term 3",amount:[4500,6200,8000,3800,11500][i%5],due:"10 Dec 2025"};});

/* ---------- transport accounts: bus papers and vouchers ---------- */
const BUS_PAPERS=ROUTES.map((r,i)=>({id:r.id,fc:r.papers.fitness,ins:r.papers.insurance,tax:["31 Mar 2027","31 Dec 2026","30 Sep 2026","31 Mar 2027","15 Jan 2027","31 Mar 2027"][i],permit:r.papers.permit,licence:r.papers.licence}));
const VOUCHER_TYPES=["Fuel","Repair","Tyre","Other"];
const VOUCHERS=[];
(()=>{let n=101;const days=["2026-11-04","2026-11-09","2026-11-13","2026-11-18","2026-11-21","2026-11-26","2026-11-28","2026-12-01","2026-12-02","2026-12-03"];
  days.forEach((d,di)=>ROUTES.forEach((r,ri)=>{const x=rng(d+r.id)();
    if(x<.55)VOUCHERS.push({id:"VCH-"+(n++),date:d,bus:r.id,type:"Fuel",amount:Math.round((3800+x*2600)/10)*10,by:"Mohan Agarwal",approvedBy:"Principal",note:"Diesel, "+Math.round(38+x*30)+" litres"});
    else if(x>.93)VOUCHERS.push({id:"VCH-"+(n++),date:d,bus:r.id,type:ri%2?"Repair":"Tyre",amount:ri%2?6400:14800,by:"Rajesh Yadav",approvedBy:"Principal",note:ri%2?"Brake pads and labour":"2 rear tyres"});
  }));
  VOUCHERS.push({id:"VCH-"+(n++),date:"2026-11-20",bus:"R4",type:"Other",amount:2350,by:"Rajesh Yadav",approvedBy:"Principal",note:"Seat covers stitched"});
  VOUCHERS.sort((a,b)=>b.date.localeCompare(a.date));
})();

/* ---------- mess account: one account with a daily allotted amount ---------- */
const MESS={allot:6500,opening:1850,days:[]};
(()=>{const items=[["Rice 25 kg",1450],["Vegetables",980],["Milk 40 L",2080],["Dal 10 kg",1320],["Cooking oil 5 L",820],["Eggs 180",1080],["Wheat flour 10 kg",460],["Gas cylinder",1180],["Fruits",740],["Spices",390],["Curd 15 L",675]];
  ["2026-11-26","2026-11-27","2026-11-28","2026-11-30","2026-12-01","2026-12-02","2026-12-03"].forEach((d,i)=>{
    const r=rng("mess"+d),list=[];let left=i===6?2:4+Math.floor(r()*2);
    const pool=[...items];while(left-->0&&pool.length){const k=Math.floor(r()*pool.length);const [it,amt]=pool.splice(k,1)[0];list.push({item:it,amt:Math.round(amt*(0.85+r()*0.3)/5)*5,bill:"B-"+(310+i*6+list.length)});}
    MESS.days.push({date:d,allotted:6500,items:list});
  });
})();

/* ---------- question papers: forwarded to the principal ---------- */
const QP={};
QP["10-A|English"]={c:"10-A",s:"English",exam:"Unit test",diff:"Mixed",topics:["Grammar","Reading"],counts:{mcq:3,fib:2,short:2,long:1},note:"",made:"08:40",qs:[
  {type:"mcq",marks:1,q:"Choose the correct reported speech: He said, \"I am tired.\"",opts:["He said that he was tired.","He said that I am tired.","He says he was tired.","He said he is tired."],a:"He said that he was tired."},
  {type:"mcq",marks:1,q:"Which word is a synonym of 'abundant'?",opts:["Scarce","Plentiful","Narrow","Silent"],a:"Plentiful"},
  {type:"mcq",marks:1,q:"Identify the tense: 'She has finished her homework.'",opts:["Simple past","Present perfect","Past perfect","Present continuous"],a:"Present perfect"},
  {type:"fib",marks:1,q:"Neither the teacher nor the students ______ (was / were) present.",a:"were"},
  {type:"fib",marks:1,q:"The opposite of 'ancient' is ______.",a:"modern"},
  {type:"short",marks:2,q:"Write two lines on why the author calls the monsoon 'a festival of the earth'.",a:"Rain renews the land; people and nature celebrate together."},
  {type:"short",marks:2,q:"Change into passive voice: 'The committee approved the plan.'",a:"The plan was approved by the committee."},
  {type:"long",marks:5,q:"Write a letter to the editor (120–150 words) about the need for cleaner bus stops in your town.",a:"Format, issue, suggestions, closing."}
]};
QP["12-A|Chemistry"]={c:"12-A",s:"Chemistry",exam:"Unit test",diff:"Mixed",topics:["Solutions","Electrochemistry"],counts:{mcq:2,fib:1,short:2,long:1},note:"",made:"Yesterday",qs:[
  {type:"mcq",marks:1,q:"Molality is expressed in",opts:["mol/L","mol/kg","g/L","mol/m³"],a:"mol/kg"},
  {type:"mcq",marks:1,q:"The unit of molar conductivity is",opts:["S cm² mol⁻¹","S cm⁻¹","Ω cm","mol S⁻¹"],a:"S cm² mol⁻¹"},
  {type:"fib",marks:1,q:"Raoult's law applies to ______ solutions.",a:"ideal"},
  {type:"short",marks:3,q:"State Kohlrausch's law and give one use of it.",a:"Limiting molar conductivity is the sum of ionic contributions; used to find Λ° of weak electrolytes."},
  {type:"short",marks:3,q:"Why does a solution of NaCl boil above 100 °C?",a:"Elevation of boiling point due to lowering of vapour pressure."},
  {type:"long",marks:5,q:"Describe the construction and working of a Daniell cell with its cell reaction.",a:"Zn anode, Cu cathode, salt bridge; Zn + Cu²⁺ → Zn²⁺ + Cu."}
]};
QP["5-B|Mathematics"]={c:"5-B",s:"Mathematics",exam:"Class test",diff:"Easy",topics:["Fractions"],counts:{mcq:2,fib:2,short:2,long:0},note:"",made:"1 Dec",qs:[
  {type:"mcq",marks:1,q:"Which fraction is equal to 1/2?",opts:["2/3","3/6","1/3","4/6"],a:"3/6"},
  {type:"mcq",marks:1,q:"3/4 + 1/4 = ?",opts:["1","4/8","2","3/8"],a:"1"},
  {type:"fib",marks:1,q:"The fraction for 'three out of eight' is ______.",a:"3/8"},
  {type:"fib",marks:1,q:"5/10 in its lowest terms is ______.",a:"1/2"},
  {type:"short",marks:2,q:"Arrange in ascending order: 2/5, 1/5, 4/5.",a:"1/5, 2/5, 4/5"},
  {type:"short",marks:2,q:"Riya ate 2/8 of a cake and Tara ate 3/8. How much did they eat together?",a:"5/8"}
]};
const QPAPERS={
  "10-A|English":{key:"10-A|English",by:"EMP-131",exam:"Unit test",status:"forwarded",at:"Today 08:52",comments:"",history:[["Today 08:52","Deepa Menon","Forwarded to the principal"]]},
  "12-A|Chemistry":{key:"12-A|Chemistry",by:"EMP-122",exam:"Unit test",status:"returned",at:"Yesterday 15:10",comments:"Question 5 repeats last year's paper. Please add one numerical on Raoult's law.",history:[["2 Dec 11:20","Joseph Kurian","Forwarded to the principal"],["Yesterday 15:10","Dr. Anjali Deshpande","Returned with comments"]]},
  "5-B|Mathematics":{key:"5-B|Mathematics",by:"EMP-109",exam:"Class test",status:"approved",at:"2 Dec 10:05",comments:"Good, simple language.",history:[["1 Dec 16:40","Lakshmi Iyer","Forwarded to the principal"],["2 Dec 10:05","Dr. Anjali Deshpande","Approved"]]}
};

/* ---------- exam timetables: in-charge → principal → published ---------- */
const EXAM_TT=[];
(()=>{
  const mk=(exam,dates,sess)=>CLASSES.filter(c=>!c.startsWith("UKG")).flatMap((c,ci)=>SUBJECTS[c].map((s,i)=>({cls:c,date:dates[i],sub:s,session:sess(c,i),room:ROOM[c],invig:TEACHERS[(ci*3+i*5)%TEACHERS.length].id})));
  EXAM_TT.push({id:"ETT-1",exam:"Unit Test 2",from:"24 Nov",to:"28 Nov",status:"published",by:"EMP-109",at:"10 Nov",comments:"",history:[["6 Nov","Lakshmi Iyer","Sent to the principal"],["8 Nov","Dr. Anjali Deshpande","Approved"],["10 Nov","Dr. Anjali Deshpande","Published to all faculty and students"]],
    rows:mk("UT2",["24 Nov","25 Nov","26 Nov","27 Nov","28 Nov"],()=>"FN"),seen:{}});
  EXAM_TT.push({id:"ETT-2",exam:"Annual exam",from:"2 Mar",to:"16 Mar",status:"sent",by:"EMP-109",at:"Today 08:15",comments:"",history:[["Today 08:15","Lakshmi Iyer","Sent to the principal"]],
    rows:mk("ANN",["2 Mar","5 Mar","9 Mar","12 Mar","16 Mar"],c=>LEVEL(c)==="primary"?"AN":"FN"),seen:{}});
  ["ST24037","ST24082","EMP-131","EMP-122"].forEach(id=>{EXAM_TT[0].seen[id]="2 Dec";});
})();

/* ---------- work handover: approved by the principal before it reaches the new faculty ---------- */
const WORK_HANDOVERS=[
  {id:"WH-1",cls:"9-A",sub:"Social Science",from:"EMP-147",to:"EMP-196",reason:"Harpreet Singh on leave till 9 Dec",raised:"Today 08:05",by:"EMP-104",status:"pending",
    pack:{syl:"6 of 14 chapters",last:"Chapter 6 · The age of industrialisation, section 3",hw:"Map work: major rivers of India (due 4 Dec)",marks:"UT-2: 3 students not entered",notes:"Revise the timeline before starting chapter 7."}},
  {id:"WH-0",cls:"8-A",sub:"Science",from:"EMP-181",to:"EMP-209",reason:"Re-allotment of periods",raised:"28 Nov",by:"EMP-104",status:"approved",decided:"29 Nov",
    pack:{syl:"9 of 15 chapters",last:"Chapter 9 · Friction, page 112",hw:"Lab record: reflection of light",marks:"All entered",notes:"Group B needs extra help with numericals."}}
];

/* ---------- other works allotted by the principal ---------- */
const OTHER_WORKS=[
  {id:"OW-4",to:"EMP-131",title:"Compering script for Annual day",details:"Bilingual script, 6 minutes, with the order of events.",due:"12 Dec",allotted:"1 Dec",status:"in progress",report:null,comments:""},
  {id:"OW-3",to:"EMP-160",title:"Library stock verification report",details:"Count Hindi and Tamil sections against the register and list missing books.",due:"5 Dec",allotted:"24 Nov",status:"submitted",report:{name:"stock-verification-hindi-tamil.pdf",size:184320,notes:"14 books missing, 3 damaged. List attached.",at:"2 Dec 16:20",file:null},comments:""},
  {id:"OW-2",to:"EMP-152",title:"Computer lab UPS check",details:"Check backup time of all 4 UPS units and report.",due:"28 Nov",allotted:"20 Nov",status:"closed",report:{name:"ups-check.xlsx",size:22528,notes:"Two units below 10 minutes; replacement quote attached.",at:"27 Nov 12:05",file:null},comments:"Accepted. Forwarded to stores."},
  {id:"OW-1",to:"EMP-192",title:"Science fair stall layout",details:"Plan for 24 stalls in the main hall.",due:"30 Nov",allotted:"18 Nov",status:"returned",report:{name:"stall-layout.jpg",size:96256,notes:"Draft layout.",at:"29 Nov 10:10",file:null},comments:"Please add the power points and fire exits."}
];

/* ---------- faculty observation ---------- */
const OBS_AREAS=[["plan","Lesson planning"],["delivery","Delivery"],["mgmt","Classroom management"],["engage","Student engagement"],["aids","Use of teaching aids"],["assess","Assessment"]];
const OBSERVATIONS=[];
(()=>{
  const done=[["EMP-131","EMP-181","10-A","II","2026-09-18"],["EMP-109","EMP-118","5-B","III","2026-09-25"],["EMP-160","EMP-181","7-A","IV","2026-10-09"],["EMP-122","EMP-118","12-A","V","2026-10-16"],
    ["EMP-135","EMP-181","1-A","I","2026-10-30"],["EMP-152","EMP-118","6-A","VI","2026-11-06"],["EMP-192","EMP-181","2-A","II","2026-11-13"],["EMP-205","EMP-118","9-A","III","2026-11-20"],["EMP-147","EMP-181","9-A","IV","2026-11-27"]];
  done.forEach(([f,o,c,p,d],i)=>{const r=rng(f+d),sc={};OBS_AREAS.forEach(([k])=>{sc[k]=Math.min(5,Math.max(2,Math.round(2.6+r()*2.6)));});
    OBSERVATIONS.push({id:"OB-"+(i+1),faculty:f,observer:o,cls:c,period:p,date:d,status:"submitted",scores:sc,remarks:["Clear objectives; good use of the board.","Engaging start; wrap-up was rushed.","Strong subject knowledge; involve the back rows more.","Good questioning; try more group work."][i%4],ack:i%3!==0,assignedBy:"EMP-001"});});
})();

/* ---------- parent meetings: confirmed only with 3 or more bookings ---------- */
const PTM_MIN=3;
(()=>{["5-B","1-A"].forEach(c=>{const t=STAFF.find(x=>x.ct===c);if(!t)return;let n=0;Object.keys(PTM.booked).forEach(k=>{if(k.startsWith(t.id+"|")&&n++>=1)delete PTM.booked[k];});});})();
const PTM_MEET={};
TEACHERS.filter(t=>t.ct).forEach(t=>{PTM_MEET[t.id]={status:["EMP-104","EMP-118"].includes(t.id)?"confirmed":"draft",invited:0,at:""};});

/* ---------- fee reminders by class in-charges ---------- */
const FEE_REMIND_LOG=[{id:"FR-1",sid:"ST24097",by:"EMP-131",at:"1 Dec 17:05",ch:"App + SMS",amount:16000}];

/* ---------- email outbox (the school mail account is not set up yet) ---------- */
const EMAILS=[];
const MAIL_SETUP={configured:false,from:"",host:"",port:587,user:"",note:"Emails are kept in this outbox until the school's mail account is set up."};

/* ---------- circulars: NOTICES carry who sent them and to whom ---------- */
NOTICES.forEach(n=>{n.kind=n.by==="Principal"||n.by==="Dr. Anjali Deshpande"?"principal":n.aud.startsWith("Class ")?"class":"office";});
NOTICES.unshift({id:"N-89",title:"Board exam registration · Class 10 and 12",body:"Class in-charges will collect the registration forms by 9 December. Check the spelling of names against the birth certificate.",tag:"Circular",aud:"Faculty and parents",kind:"principal",ch:["App","Email"],date:"Today 08:30",by:"Dr. Anjali Deshpande",read:41,total:122});

/* ---------- staff contact details ---------- */
[...TEACHERS,...OFFICE].forEach(u=>{if(u.email!==undefined)return;const dg=u.id.replace(/\D/g,"").padStart(3,"0");Object.assign(u,{phone:"+91 98450 10"+dg,email:u.n.toLowerCase().replace(/^(dr|mr|mrs|ms)\.\s*/,"").replace(/[^a-z]+/g,".").replace(/^\.|\.$/g,"")+"@school.edu.in",addr:"",emName:"",emPhone:""});});

/* ---------- small helpers for the version 2.1 screens ---------- */
const boardOf=c=>BOARDS[c]||"Matric";
const regOf=ses=>ses==="AN"?TODAY_REG_AN:TODAY_REG;
const termName=id=>id==="PREV"?"Previous year (2025-26)":((TERMS.find(t=>t.id===id)||{}).name||id);
const nid=p=>p+"-"+(++GEN_SEQ);
const MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DEMO_NOW=new Date(TODAY.y,TODAY.m-1,TODAY.d,12); /* today at noon (the real date; the name is from the demo) */
/* "10 Aug 2026", "2026-11-04" or "10 Dec" (this school year) -> Date */
function toDate(s){
  if(!s)return null;s=String(s).trim();
  if(s==="Today")return new Date(DEMO_NOW);
  if(/^\d{4}-\d{2}-\d{2}/.test(s)){const [y,m,d]=s.slice(0,10).split("-").map(Number);return new Date(y,m-1,d,12);}
  const m=/^(\d{1,2}) ([A-Za-z]{3})[a-z]*(?: (\d{4}))?/.exec(s);
  if(!m)return null;const mi=MONTHS.indexOf(m[2].slice(0,1).toUpperCase()+m[2].slice(1,3).toLowerCase());if(mi<0)return null;
  return new Date(m[3]?+m[3]:(mi>=5?2026:2027),mi,+m[1],12);
}
const daysFrom=(s,base=DEMO_NOW)=>{const d=toDate(s);return d?Math.round((d-base)/864e5):null;};
const isoShort=s=>{const d=toDate(s);return d?d.getDate()+" "+MONTHS[d.getMonth()]:s;};
const isoLong=s=>{const d=toDate(s);return d?d.getDate()+" "+MONTHS[d.getMonth()]+" "+d.getFullYear():s;};
const monthOf=s=>{const d=toDate(s);return d?MONTHS[d.getMonth()]+" "+d.getFullYear():"";};
const todayISO=TODAY.iso;
const pickDay=()=>DAYS.includes(TODAY.day)?TODAY.day:DAYS[0]; /* the weekday a timetable opens on: today, or Monday on a Sunday */
/* school calendar entries: a date, or (first version) only a day of December 2026 */
const calISO=e=>e.date||"2026-12-"+String(e.d).padStart(2,"0");
const calNext=n=>CAL.filter(e=>calISO(e)>=todayISO).sort((a,b)=>calISO(a).localeCompare(calISO(b))).slice(0,n);
/* attendance of past days. The server files the day's registers here when a new day starts (server/day.js) and nobody else writes it.
   m["2026-12"][student id] = 62 letters: 31 for the forenoon, 31 for the afternoon; P, A, L, O (on duty) or "." (no register) */
const ATT_LOG={day:"",m:{}};
function attDay(sid,iso){const r=(ATT_LOG.m[iso.slice(0,7)]||{})[sid];if(!r)return null;const d=+iso.slice(8)-1,f=r[d],a=r[31+d],F=f&&f!==".",A=a&&a!==".";
  if(!F&&!A)return null;if(F&&A&&(f==="A")!==(a==="A"))return {v:"p",half:true};const x=F?f:a;return {v:x==="A"?"a":x==="L"?"l":"p"};}
function fillAttHistory(){const out=[];
  Object.keys(ATT_LOG.m||{}).sort().slice(-3).forEach(ym=>{const R=Object.values(ATT_LOG.m[ym]);
    for(let i=0;i<31;i++){let t=0,p=0;R.forEach(r=>{const x=r[i]!=="."?r[i]:r[31+i];if(!x||x===".")return;t++;if(x!=="A")p++;});
      if(t)out.push([(i+1)+" "+MONTHS[+ym.slice(5)-1],Math.round(p*1000/t)/10]);}});
  ATT_HISTORY.length=0;ATT_HISTORY.push(...out.slice(-10));}
const isoPlus=n=>{const d=new Date(DEMO_NOW);d.setDate(d.getDate()+n);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
/* the next n school days after today (no Sundays), as "30 Dec" */
const nextSchoolDays=n=>{const out=[];for(let i=1;out.length<n;i++){const x=isoPlus(i);if(toDate(x).getDay())out.push(isoShort(x));}return out;};
/* arrears: unpaid earlier terms of this year plus last year's balance */
function prevDue(st){const p=PREV_DUES[st.id];if(!p)return 0;return Math.max(0,p.amount-PAYMENTS.filter(x=>x.sid===st.id&&x.term==="PREV").reduce((a,x)=>a+x.amount,0));}
function arrearsOf(st){
  const out=[];
  const pv=prevDue(st);if(pv)out.push({term:"PREV",name:"2025-26 · "+PREV_DUES[st.id].term,amount:pv,due:PREV_DUES[st.id].due,days:-daysFrom(PREV_DUES[st.id].due)});
  TERMS.filter(t=>t.past).forEach(t=>{const b=Math.max(0,termBill(st,t.id)-termPaid(st,t.id));if(b)out.push({term:t.id,name:t.name+" 2026-27",amount:b,due:t.due,days:-daysFrom(t.due)});});
  return out;
}
const arrearsTotal=st=>arrearsOf(st).reduce((a,x)=>a+x.amount,0);

/* ---------- derived lists, rebuilt after every load ---------- */
function deriveAll(){
  fillAttHistory();
  STAFF.length=0;STAFF.push(...TEACHERS,...OFFICE);
  TEACHERS.forEach(t=>{t.kind="teacher";if(!t.duties)t.duties={tt:false,et:false,obs:false};t.sec=CLASSES.filter(c=>SUBJECTS[c].some(s=>teacherFor(c,s)===t.id));});
  OFFICE.forEach(o=>{o.kind="office";});
  [TEACHERS,OFFICE,STAFF,STUDENTS].forEach(l=>l.sort(alpha));
}
deriveAll();

/* teaching plans: "teacher|date|period" -> {by,date,day,p,cls,sub,ch,chName,topic,obj,method,how,aids,hw,status,note,at} */
const LESSON_PLANS={};

/* previous years' question papers, uploaded by teachers: id -> {id,board,grade,sub,year,exam,file,by,at,demo,qs:[{q,marks,type,ch,opts}]}
   The three demo papers below are written for the demo only. Replace them with the school's real papers. */
const PREV_PAPERS={};
(function(){
  const mk=(id,board,grade,sub,year,exam,rows)=>{PREV_PAPERS[id]={id,board,grade,sub,year,exam,file:"Demo sample",by:"EMP-104",at:"Demo",demo:true,
    qs:rows.map(([q,marks,type,ch,opts])=>({q,marks,type,ch,...(opts?{opts}:{})}))};};
  mk("PP-DEMO-1","CBSE","10","Mathematics",2024,"Board exam (demo sample)",[
    ["The HCF of 96 and 404 is",1,"mcq",0,["4","12","16","8"]],
    ["If one zero of the quadratic polynomial x² + 3x + k is 2, then the value of k is",1,"mcq",1,["10","−10","5","−5"]],
    ["The common difference of the AP 3, 1, −1, −3, … is",1,"mcq",4,["2","−2","1","−1"]],
    ["The distance of the point (−6, 8) from the origin is",1,"mcq",6,["6","8","10","12"]],
    ["If sin A = 3/5, then cos A is",1,"mcq",7,["4/5","3/4","5/4","5/3"]],
    ["A die is thrown once. The probability of getting an even number is",1,"mcq",13,["1/2","1/3","1/6","2/3"]],
    ["Assertion (A): The point (0, 4) lies on the y-axis. Reason (R): The x-coordinate of every point on the y-axis is zero.",1,"ar",6],
    ["Find the roots of the quadratic equation 2x² − 5x + 3 = 0.",2,"short",3],
    ["Find the 10th term of the AP 2, 7, 12, …",2,"short",4],
    ["Find the area of the sector of a circle of radius 6 cm with central angle 60°.",2,"short",10],
    ["Prove that √5 is irrational.",3,"short",0],
    ["Find the ratio in which the line segment joining A(1, −5) and B(−4, 5) is divided by the x-axis.",3,"short",6],
    ["Prove that the tangents drawn from an external point to a circle are equal in length.",3,"short",9],
    ["Solve 2x + 3y = 11 and 2x − 4y = −24, and hence find m for which y = mx + 3.",3,"short",2],
    ["A tower stands vertically on the ground. From a point 15 m away from its foot, the angle of elevation of the top is 60°. Find the height of the tower.",3,"short",8],
    ["Find the mean of the given frequency distribution using the step-deviation method.",5,"long",12],
    ["A solid toy is a hemisphere surmounted by a right circular cone of the same radius 3.5 cm. The total height of the toy is 15.5 cm. Find its total surface area.",5,"long",11],
    ["State and prove the Basic Proportionality Theorem.",5,"long",5],
    ["Case study: The length of a rectangular school garden is 3 m more than its breadth and its area is 180 m². (i) Form the quadratic equation. (ii) Find the breadth. (iii) Find the perimeter.",4,"case",3],
    ["Case study: Students arrange flower pots so that the rows have 2, 5, 8, … pots. (i) How many pots are in the 10th row? (ii) How many pots are there in the first 10 rows?",4,"case",4]]);
  mk("PP-DEMO-2","CBSE","10","Mathematics",2025,"Board exam (demo sample)",[
    ["The HCF of 135 and 225 is",1,"mcq",0,["15","25","45","75"]],
    ["The zeroes of the polynomial x² − 3x − 4 are",1,"mcq",1,["4, −1","−4, 1","4, 1","−4, −1"]],
    ["The 11th term of the AP −3, −1/2, 2, … is",1,"mcq",4,["22","28","−38","−48"]],
    ["The distance between the points (2, 3) and (4, 1) is",1,"mcq",6,["2√2","2","4","√2"]],
    ["If tan A = 1, then the value of A is",1,"mcq",7,["30°","45°","60°","90°"]],
    ["A card is drawn from a well-shuffled deck of 52 cards. The probability of getting a king is",1,"mcq",13,["1/13","1/4","1/26","1/52"]],
    ["Assertion (A): sin 60° = 2 sin 30°. Reason (R): sin 2A = 2 sin A for all A.",1,"ar",7],
    ["Find the roots of the quadratic equation 3x² − 2x − 1 = 0.",2,"short",3],
    ["Find the 20th term of the AP 4, 9, 14, …",2,"short",4],
    ["Solve the pair of equations x + y = 14 and x − y = 4 by the substitution method.",2,"short",2],
    ["Prove that √3 is irrational.",3,"short",0],
    ["Prove that the tangents drawn from an external point to a circle are equal in length.",3,"short",9],
    ["Find the coordinates of the point which divides the join of (−1, 7) and (4, −3) in the ratio 2 : 3.",3,"short",6],
    ["Find the area of the minor segment of a circle of radius 14 cm when the angle of the sector is 60°.",3,"short",10],
    ["From the top of a 7 m high building, the angle of elevation of the top of a cable tower is 60° and the angle of depression of its foot is 45°. Find the height of the tower.",5,"long",8],
    ["Find the median of the given frequency distribution.",5,"long",12],
    ["State and prove the Basic Proportionality Theorem.",5,"long",5],
    ["A vessel is a hollow hemisphere mounted by a hollow cylinder. The diameter of the hemisphere is 14 cm and the total height of the vessel is 13 cm. Find its inner surface area.",5,"long",11],
    ["Case study: A ball is thrown and its path is the curve of the polynomial p(x) = −x² + 4x. (i) Find the zeroes. (ii) Find the maximum height reached.",4,"case",1],
    ["Case study: Two dice are thrown at the same time. (i) Find the probability that the sum is 8. (ii) Find the probability of getting a doublet.",4,"case",13]]);
  mk("PP-DEMO-3","Matric","10","Mathematics",2025,"Public exam (demo sample)",[
    ["If n(A × B) = 6 and A = {1, 3}, then n(B) is",1,"mcq",0,["1","2","3","6"]],
    ["Euclid's division lemma states that a = bq + r, where r must satisfy",1,"mcq",1,["1 < r < b","0 < r < b","0 ≤ r < b","0 < r ≤ b"]],
    ["The value of sin²θ + 1/(1 + tan²θ) is",1,"mcq",5,["tan²θ","1","cot²θ","0"]],
    ["The slope of the line joining (12, 3) and (4, a) is 1/8. The value of a is",1,"mcq",4,["1","4","−5","2"]],
    ["A relation R is given by {(x, y) : y = x + 3, x ∈ {0, 1, 2, 3, 4, 5}}. Find its domain and range.",2,"short",0],
    ["Find the sum of 1 + 3 + 5 + … to 40 terms.",2,"short",1],
    ["Find the angle of elevation of the top of a tower of height 10√3 m from a point on the ground 30 m away from its foot.",2,"short",5],
    ["Find the volume of a cylinder whose height is 2 m and whose base area is 250 m².",2,"short",6],
    ["Find the range and the coefficient of range of 63, 89, 98, 125, 79, 108, 117, 68.",2,"short",7],
    ["Find the area of the triangle formed by the points (−3, 5), (5, 6) and (5, −2).",5,"long",4],
    ["Solve: x + 2y − z = 5; x − y + z = −2; −5x − 4y + z = −11.",5,"long",2],
    ["State and prove the Basic Proportionality Theorem (Thales theorem).",5,"long",3],
    ["Find the standard deviation of the first 10 natural numbers.",5,"long",7],
    ["Draw the graph of y = x² + 2x − 3 and hence find the roots of x² + x − 6 = 0.",8,"long",2],
    ["Construct a triangle similar to a given triangle PQR with its sides equal to 7/3 of the corresponding sides of triangle PQR.",8,"long",3]]);
})();


/* exam work: exam halls and the seating for each exam session
   HALLS: [{id,name,cap,cols}]   HALL_ALLOC: "ettId|date|session" -> {ett,date,session,by,at,halls:[{hall,invig,seats:[{sid,seat}]}]} */
const HALLS=[{id:"H-1",name:"Hall A",cap:48,cols:6},{id:"H-2",name:"Hall B",cap:48,cols:6},
  ...[...new Set(Object.values(ROOM))].filter(r=>r!=="Rm 2").map((r,i)=>({id:"H-R"+(i+1),name:r,cap:30,cols:5}))];
const HALL_ALLOC={};

/* ---------- P.E.T: sports achievements and on-duty forms ----------
   ACHIEVE : [{id,sid,event,level,pos,date,venue,by,at}]
   OD_FORMS: [{id,no,event,venue,from,to,time,purpose,sids:[],by,at}] */
const ACHIEVE=(()=>{const pick=(cls,i)=>(STUDENTS.filter(s=>s.cls===cls)[i]||{}).id;
  return [["10-A",0,"Kabaddi (boys)","Zone","Winner","12 Sep 2026","Govt. Hr. Sec. School ground"],["10-A",1,"100 m sprint (girls)","District","Runner-up","20 Sep 2026","District stadium"],
    ["9-B",2,"Chess (under-17)","Zone","Third place","5 Aug 2026","Vidyaa Vikas hall"],["7-A",3,"Yoga","State","Participation","18 Oct 2026","Chennai"],["12-A",4,"Volleyball (boys)","District","Winner","2 Nov 2026","District stadium"]]
    .map(([c,i,event,level,pos,date,venue],n)=>({id:"ACH-"+(n+1),sid:pick(c,i),event,level,pos,date,venue,by:null,at:date})).filter(a=>a.sid);})();
const OD_FORMS=[];
/* v91 · class tests a teacher conducts: CTESTS = [{id,by,cls,sub,title,date,max,marks:{sid:number|"AB"},status:"draft"|"published",pubAt,at}] */
const CTESTS=[];

/* the class teacher's part of the student record sheet (v54): details the admission record doesn't have yet,
   health observation, sports and activities, and remarks. ASSESS[sid] = {caste,community,religion,lang,emis,fQual,mQual,
   fJob,mJob,idm1,idm2,height,weight,vision,dental,hearing,healthNote,sports,clubs,talents,remark,photo:{id},by,at} */
const ASSESS={};

/* student feedback from the class teacher, shown on the student and to the parents
   FEEDBACK: [{id,sid,cls,by,byName,date:"YYYY-MM-DD",at,rating:"excellent"|"good"|"improve"|"concern",tags:[],text}] */
const FEEDBACK=(()=>{const pick=(cls,i)=>STUDENTS.filter(s=>s.cls===cls)[i],ct=cls=>TEACHERS.find(t=>t.ct===cls)||{};
  return [["10-A",0,"2026-12-11","excellent",["Attentive","Helpful to classmates","Takes part in class"],"Leads the group work in science very well and helps slower classmates without being asked. Keep it up."],
    ["10-A",1,"2026-12-12","improve",["Homework not done","Distracted in class"],"Homework was not submitted three times this week. Please check the diary every evening and make sure the work is finished."],
    ["10-A",0,"2026-11-27","good",["Punctual","Neat work"],"Comes on time every day and keeps the notebooks neat."]]
    .map(([c,i,date,rating,tags,text],n)=>{const s=pick(c,i),t=ct(c);return s&&t.id?{id:"FB-"+(n+1),sid:s.id,cls:c,by:t.id,byName:t.n,date,at:date+"T10:00:00.000Z",rating,tags,text}:null;}).filter(Boolean);})();

/* victory posts by the P.E.T: a team or individual photo shown on every portal's home page
   WINS: [{id,kind:"team"|"individual",title,event,level,pos,date,caption,sids:[],names:[],photo:fileId,by,byName,at,hidden}] */
const WINS=[];

/* congratulations on victory posts: CHEERS[postId][key] = {n:name shown, r:role, at}
   key is the staff ID, or "ST…:parent" / "ST…:student" for families. Changed only through /api/cheer. */
const CHEERS={};

/* ---------- v31 · salary, staff attendance, support staff, transport bills, fee structure ---------- */
/* support staff who are paid but don't log in: drivers, bus attendants, ayahs, gardeners, cleaners, watchmen.
   kind: driver | attendant | ayah | gardener | cleaner | watchman | cook | helper | other */
const WORKERS=[];
ROUTES.forEach((r,i)=>{
  const d={id:"EMP-"+(401+i),n:r.driver,kind:"driver",desig:"Driver",phone:r.phone,email:"",joined:"Jun 2019",route:r.id,licence:"TN-"+(10+i)+"-2016-00"+(4100+i),licTill:r.papers.licence,pay:{con:16000,cash:0,epf:true,esi:true,other:10,dept:"TRANSPORT"}};
  const a={id:"EMP-"+(421+i),n:r.attendant,kind:"attendant",desig:"Bus attendant",phone:"",email:"",joined:"Jun 2020",route:r.id,pay:{con:10500,cash:0,epf:true,esi:true,other:10,dept:"TRANSPORT"}};
  r.driverId=d.id;r.attendantId=a.id;WORKERS.push(d,a);
});
[["Anbumani S","ayah"],["Chitra","ayah"],["Manimehalai","ayah"],["Muthukaruppan","gardener"],["Chinnadurai V","gardener"]].forEach(([n,k],i)=>WORKERS.push({id:"EMP-"+(441+i),n,kind:k,desig:k==="ayah"?"Ayah":"Gardener",phone:"",email:"",joined:"Jun 2021",pay:{con:k==="ayah"?9000:9500,cash:0,epf:true,esi:true,other:10,dept:"CLEANING"}}));
/* staff attendance, one day at a time: SATT["2026-11-05"]["EMP-123"] = "A" absent · "H" half day · "L" leave with pay. Present is not stored. */
const SATT={};
[["2026-11-06","EMP-147","A"],["2026-11-07","EMP-147","A"],["2026-11-13","EMP-160","H"],["2026-11-20","EMP-404","A"],["2026-11-21","EMP-441","A"],["2026-11-27","EMP-443","H"],["2026-12-01","EMP-402","A"]]
  .forEach(([d,id,c])=>{(SATT[d]=SATT[d]||{})[id]=c;});
/* a month's attendance uploaded from a sheet: SATT_MONTH["2026-11"]["EMP-1833"] = {work:28, lop:2, file} (it wins over the daily register) */
const SATT_MONTH={};
/* salary lists, one per month: PAYRUNS["2026-11"] = {ym, days, status: draft | sent | released, rows:[payRow…], by, at, sentAt, relAt, note} */
const PAYRUNS={};
/* bills raised by the transport head and paid by the accountant: {id,date,bus,type,amount,note,file,by,at,status: pending | paid | rejected,decidedBy,decidedAt,reason,voucher} */
const TBILLS=[
  {id:"TB-1",date:"2026-12-02",bus:"R4",type:"Repair",amount:6850,note:"Clutch plate and labour, Sri Murugan Motors",by:"EMP-235",at:"2 Dec 16:10",status:"pending"},
  {id:"TB-2",date:"2026-12-01",bus:"R2",type:"Fuel",amount:5400,note:"Diesel 58 litres",by:"EMP-235",at:"1 Dec 18:02",status:"pending"}
];
/* fee structure, kept by Reception. levels: tuition per term, books and activity once a year (Term 1) */
const FEE_PLAN={levels:JSON.parse(JSON.stringify(FEE_STRUCT)),board:{...BOARD_FEE},transport:TRANSPORT_TERM,sibling:10,admission:5000,by:"",at:""};

/* ---- v34 · system settings (set by the admin) and old records brought in from earlier software ---- */
const SYS={off:{},staffMins:30,famMins:30,warnMins:1,binDays:30,bakDays:30,autoBak:true,parentLogin:true,studentLogin:true,maint:false,maintMsg:"",by:"",at:""};
const OLDDATA=[];

/* ---- v36 · hostel: rooms, who stays where, roll call, outpasses (run by the warden) ---- */
const HSTL={blocks:[{id:"B",name:"Boys hostel"},{id:"G",name:"Girls hostel"}],rooms:[],stay:{},roll:{},outpass:[],seq:1,phone:""};

/* ---- v37 · gate entry register (visitors and vehicles), kept by security ---- */
const GATELOG=[];
/* monthly gate registers made by the server before old entries are deleted (only the list; the rows stay on the server) */
const GATE_REPORTS=[];

/* ---- v41 · P.E.T: teams and the sports equipment register ----
   TEAMS: [{id,name,sport,age,gender,members:[sid],captain,by,at}]
   SPORT_ITEMS: [{id,name,sport,qty,damaged,place,issues:[{id,to,toName,qty,on,due,back}]}] */
const TEAMS=[];
const SPORT_ITEMS=[["Football","Football",12,"Store room"],["Football goal net","Football",2,"Ground shed"],["Cricket bat","Cricket",8,"Store room"],["Cricket ball (leather)","Cricket",24,"Store room"],["Stumps set","Cricket",4,"Store room"],
  ["Volleyball","Volleyball",8,"Store room"],["Volleyball net","Volleyball",2,"Ground shed"],["Basketball","Basketball",6,"Store room"],["Badminton racket","Badminton",16,"Store room"],["Shuttlecock (box of 10)","Badminton",10,"Store room"],
  ["Table tennis bat","Table tennis",8,"Indoor hall"],["Kabaddi mat","Kabaddi",1,"Indoor hall"],["Throwball","Throwball",6,"Store room"],["Relay baton","Athletics",12,"Store room"],["Shot put (4 kg)","Athletics",4,"Store room"],["Chess board set","Chess",10,"Indoor hall"],["First-aid kit","General",3,"P.E.T room"],["Stopwatch","General",4,"P.E.T room"]]
  .map(([name,sport,qty,place],i)=>({id:"SI-"+(i+1),name,sport,qty,damaged:0,place,issues:[]}));

/* ---- v42 · the principal's digital signature (a cleaned PNG), printed on approved letters ---- */
const SIGNS={principal:"",at:"",by:"",director:"",dAt:"",dBy:""};
/* v43 · sports bills sent by the P.E.T to the accountant */
const SBILLS=[];
/* salary automation (v49): settings, advances recovered monthly, monthly deductions */
const PAYPLAN={set:{autoPrep:true,autoSend:true,sendDay:2},adv:[],ded:[]};
/* v50: work the director gives the principal */
const DIR_TASKS=[];
/* v65: new admissions wait here for the principal's approval */
const ADM_REQ=[];
