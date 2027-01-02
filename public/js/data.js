"use strict";
/* =====================================================================
   School ERP prototype · demo data
   Everything here is made up. It is generated in the browser from fixed
   seeds, so the same names and numbers appear on every load. Nothing is
   saved or sent anywhere: every change lives in memory until you reload.
   ===================================================================== */
function rng(seed){let s=0;for(const c of String(seed))s=(s*31+c.charCodeAt(0))%2147483647;s=s||7;return()=>{s=(s*48271)%2147483647;return s/2147483647;};}
const pick=(r,a)=>a[Math.floor(r()*a.length)];
const range=n=>[...Array(n).keys()];
const round1=n=>Math.round(n*10)/10;

const SCHOOL={name:"Vidyaa Vikas Educational Institution",short:"Vidyaa Vikas",board:"Matriculation and CBSE",year:"2026-27",phone:"+91 80 4000 1234",web:"www.vidyaavikasmatriculation.org",logo:"img/logo.webp?v=2"};
/* the school day: the real date in India, worked out when the page opens (sync.js opens the page again when the date changes) */
const realISO=()=>{const p={};new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).forEach(x=>{p[x.type]=x.value;});return p.year+"-"+p.month+"-"+p.day;};
const TODAY=(iso=>{const [y,m,d]=iso.split("-").map(Number),w=new Date(y,m-1,d,12).getDay(),
    M=["January","February","March","April","May","June","July","August","September","October","November","December"][m-1],
    W=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][w];
  /* terms: June–September, October–December, January–May. On a Sunday day is "Sun", which has no periods in the timetable. */
  return {iso,y,m,d,day:W.slice(0,3),long:W+" "+d+" "+M+" "+y,short:d+" "+M.slice(0,3),month:M,term:m>=6&&m<=9?"Term 1":m>=10?"Term 2":"Term 3"};})(realISO());

/* ---------------- classes and subjects ---------------- */
/* every class from UKG to 12 has an A and a B section; one section follows CBSE, the other the State Board.
   OLD_CLASSES keeps the first twelve sections in their original order so their students keep the same admission numbers. */
const OLD_CLASSES=["UKG-A","1-A","2-A","3-A","5-B","6-A","7-A","8-A","9-A","10-A","10-B","12-A"];
const GRADES=["UKG","1","2","3","4","5","6","7","8","9","10","11","12"];
const CLASSES=GRADES.flatMap(g=>[g+"-A",g+"-B"]);
const NEW_CLASSES=CLASSES.filter(c=>!OLD_CLASSES.includes(c));
const SENIOR=c=>/^1[12]-/.test(c);
const LEVEL=c=>c.startsWith("UKG")?"pre":parseInt(c,10)<=5?"primary":parseInt(c,10)<=8?"middle":"secondary";
const SUBJECTS={};
CLASSES.forEach(c=>{
  const lv=LEVEL(c);
  SUBJECTS[c]=SENIOR(c)?["English","Physics","Chemistry","Mathematics","Computer Sc."]
    :lv==="pre"?["English","Numbers","EVS","Art & Craft"]
    :lv==="primary"?["English","Hindi","Mathematics","EVS","Computer Sc."]
    :["English","Hindi","Mathematics","Science","Social Science"];
});
const ROOM={"UKG-A":"Rm 2","1-A":"Rm 4","2-A":"Rm 5","3-A":"Rm 6","5-B":"Rm 9","6-A":"Rm 11","7-A":"Rm 12","8-A":"Rm 14","9-A":"Rm 17","10-A":"Rm 18","10-B":"Rm 19","12-A":"Rm 21"};
NEW_CLASSES.forEach((c,i)=>{ROOM[c]="Rm "+(22+i);});

/* ---------------- staff ---------------- */
const TEACHERS=[
  {id:"EMP-104",n:"S. Venkataraman",subs:["Mathematics"],ct:"10-B",exp:18,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"Mar 2028",joined:"Jun 2008",basic:64000,police:"Jan 2025",train:46},
  {id:"EMP-109",n:"Lakshmi Iyer",subs:["Mathematics"],ct:"5-B",exp:11,qual:"B.Sc, B.Ed",tet:"CTET",tetTill:"Jan 2027",joined:"Jun 2015",basic:48000,police:"Mar 2024",train:31},
  {id:"EMP-118",n:"Fatima Qureshi",subs:["Physics"],ct:"12-A",exp:11,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"Aug 2029",joined:"Jul 2015",basic:52000,police:"Feb 2025",train:52},
  {id:"EMP-122",n:"Joseph Kurian",subs:["Chemistry"],ct:null,exp:4,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"Dec 2026",joined:"Jun 2022",basic:41000,police:"Jun 2022",train:18},
  {id:"EMP-131",n:"Deepa Menon",subs:["English"],ct:"10-A",exp:9,qual:"M.A, B.Ed",tet:"CTET",tetTill:"Jun 2028",joined:"Jun 2017",basic:47000,police:"Apr 2024",train:50},
  {id:"EMP-135",n:"Nisha Thomas",subs:["English"],ct:"1-A",exp:6,qual:"B.A, B.Ed",tet:"State TET",tetTill:"Mar 2029",joined:"Jun 2020",basic:39000,police:"Jun 2020",train:28},
  {id:"EMP-147",n:"Harpreet Singh",subs:["Social Science"],ct:"9-A",exp:6,qual:"M.A, B.Ed",tet:"CTET",tetTill:"Nov 2027",joined:"Jul 2020",basic:42000,police:"Jul 2023",train:35},
  {id:"EMP-152",n:"Anand Pillai",subs:["Computer Sc."],ct:"6-A",exp:7,qual:"MCA, B.Ed",tet:"CTET",tetTill:"Feb 2028",joined:"Jun 2019",basic:45000,police:"Jun 2019",train:40},
  {id:"EMP-160",n:"Rukmini Das",subs:["Hindi"],ct:"7-A",exp:14,qual:"M.A, B.Ed",tet:"CTET",tetTill:"Oct 2028",joined:"Jun 2012",basic:51000,police:"Sep 2024",train:44},
  {id:"EMP-181",n:"Shalini Rao",subs:["Science"],ct:"8-A",exp:12,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"Jul 2027",joined:"Jun 2014",basic:50000,police:"May 2024",train:38},
  {id:"EMP-188",n:"Meenakshi Sundaram",subs:["Numbers","EVS"],ct:"UKG-A",exp:15,qual:"B.A, NTT",tet:"State TET",tetTill:"Jan 2030",joined:"Jun 2011",basic:38000,police:"Aug 2023",train:26},
  {id:"EMP-192",n:"Kavitha Nair",subs:["EVS","Art & Craft"],ct:"2-A",exp:8,qual:"B.Sc, B.Ed",tet:"State TET",tetTill:"May 2028",joined:"Jun 2018",basic:40000,police:"Jun 2018",train:33},
  {id:"EMP-196",n:"Farhan Ali",subs:["Hindi","Social Science"],ct:"3-A",exp:5,qual:"M.A, B.Ed",tet:"CTET",tetTill:"Sep 2027",joined:"Jun 2021",basic:38500,police:"Jun 2021",train:22},
  {id:"EMP-201",n:"Priya Banerjee",subs:["English"],ct:null,exp:5,qual:"M.A, B.Ed",tet:"CTET",tetTill:"Apr 2029",joined:"Jun 2021",basic:39500,police:"Jun 2021",train:30},
  {id:"EMP-205",n:"Mohan Reddy",subs:["Mathematics"],ct:null,exp:10,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"Feb 2027",joined:"Jun 2016",basic:47500,police:"Jan 2024",train:41},
  {id:"EMP-209",n:"Sunita Joshi",subs:["Science"],ct:null,exp:8,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"Oct 2028",joined:"Jun 2018",basic:44000,police:"Jun 2018",train:36},
  {id:"EMP-213",n:"Ravi Kumar",subs:["Hindi"],ct:null,exp:3,qual:"M.A, B.Ed",tet:"State TET",tetTill:"Jul 2029",joined:"Jun 2023",basic:36000,police:"Jun 2023",train:20},
  {id:"EMP-261",n:"Anitha Raman",subs:["English"],ct:"1-B",exp:7,qual:"M.A, B.Ed",tet:"State TET",tetTill:"Jun 2029",joined:"Jun 2019",basic:40000,police:"Jun 2023",train:27},
  {id:"EMP-262",n:"Gopal Krishnan",subs:["Mathematics"],ct:"11-A",exp:16,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"Aug 2028",joined:"Jun 2010",basic:58000,police:"Jul 2024",train:42},
  {id:"EMP-263",n:"Sarah Mathew",subs:["English"],ct:"4-A",exp:9,qual:"M.A, B.Ed",tet:"CTET",tetTill:"Feb 2029",joined:"Jun 2017",basic:44000,police:"Jun 2023",train:34},
  {id:"EMP-264",n:"Vinod Shastri",subs:["Hindi"],ct:"6-B",exp:12,qual:"M.A, B.Ed",tet:"CTET",tetTill:"Nov 2028",joined:"Jun 2014",basic:47000,police:"Mar 2024",train:30},
  {id:"EMP-265",n:"Pooja Kulkarni",subs:["Mathematics"],ct:"4-B",exp:6,qual:"B.Sc, B.Ed",tet:"State TET",tetTill:"Apr 2029",joined:"Jun 2020",basic:39000,police:"Jun 2020",train:25},
  {id:"EMP-266",n:"Nandini Hegde",subs:["EVS","Numbers","Art & Craft"],ct:"UKG-B",exp:10,qual:"B.A, NTT",tet:"State TET",tetTill:"Dec 2029",joined:"Jun 2016",basic:37000,police:"Aug 2023",train:29},
  {id:"EMP-267",n:"Arjun Prasad",subs:["Science"],ct:"9-B",exp:8,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"Sep 2028",joined:"Jun 2018",basic:45000,police:"Jun 2023",train:33},
  {id:"EMP-268",n:"Rekha Varma",subs:["Social Science"],ct:"8-B",exp:11,qual:"M.A, B.Ed",tet:"CTET",tetTill:"Jan 2029",joined:"Jun 2015",basic:46000,police:"May 2024",train:37},
  {id:"EMP-269",n:"Imran Sheikh",subs:["Computer Sc."],ct:"11-B",exp:5,qual:"MCA, B.Ed",tet:"CTET",tetTill:"Oct 2029",joined:"Jun 2021",basic:41000,police:"Jun 2021",train:24},
  {id:"EMP-270",n:"Latha Krishnamurthy",subs:["EVS"],ct:"2-B",exp:13,qual:"B.Sc, B.Ed",tet:"State TET",tetTill:"Mar 2028",joined:"Jun 2013",basic:43000,police:"Feb 2024",train:31},
  {id:"EMP-271",n:"Bhavana Rao",subs:["English"],ct:"3-B",exp:4,qual:"B.A, B.Ed",tet:"State TET",tetTill:"Jul 2030",joined:"Jun 2022",basic:36500,police:"Jun 2022",train:19},
  {id:"EMP-272",n:"Kiran Desai",subs:["Mathematics"],ct:"7-B",exp:9,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"May 2028",joined:"Jun 2017",basic:46000,police:"Jun 2023",train:35},
  {id:"EMP-273",n:"Usha Pandey",subs:["Hindi"],ct:"5-A",exp:15,qual:"M.A, B.Ed",tet:"CTET",tetTill:"Dec 2027",joined:"Jun 2011",basic:50000,police:"Apr 2024",train:40},
  {id:"EMP-274",n:"Vikram Joshi",subs:["Physics","Chemistry","Mathematics"],ct:"12-B",exp:10,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"Jun 2028",joined:"Jun 2016",basic:52000,police:"Jun 2024",train:36},
  {id:"EMP-275",n:"Shreya Ghosh",subs:["English","Social Science"],ct:"7-B",exp:6,qual:"M.A, B.Ed",tet:"CTET",tetTill:"Aug 2029",joined:"Jun 2020",basic:40500,police:"Jun 2020",train:26},
  {id:"EMP-276",n:"Manjunath Gowda",subs:["Mathematics","Science"],ct:"9-B",exp:7,qual:"M.Sc, B.Ed",tet:"CTET",tetTill:"Nov 2029",joined:"Jun 2019",basic:42500,police:"Jun 2023",train:28},
  {id:"EMP-277",n:"Divya Prakash",subs:["Hindi","EVS"],ct:"3-B",exp:5,qual:"B.A, B.Ed",tet:"State TET",tetTill:"Jan 2030",joined:"Jun 2021",basic:37500,police:"Jun 2021",train:21},
  {id:"EMP-278",n:"Thomas Varghese",subs:["Computer Sc.","Mathematics"],ct:null,exp:8,qual:"MCA, B.Ed",tet:"CTET",tetTill:"Mar 2029",joined:"Jun 2018",basic:43500,police:"Jun 2018",train:30}
];
/* class teachers of the new sections: every new section gets one, never two sections for one teacher */
(()=>{const taken=new Set();TEACHERS.forEach(t=>{if(t.ct&&taken.has(t.ct))t.ct=null;else if(t.ct)taken.add(t.ct);});
  const free=TEACHERS.filter(t=>!t.ct);NEW_CLASSES.filter(c=>!taken.has(c)).forEach(c=>{const t=free.shift();if(t)t.ct=c;});})();
TEACHERS.forEach(t=>{t.kind="teacher";});
const OFFICE=[
  {id:"EMP-001",n:"Dr. Anjali Deshpande",okey:"principal",basic:98000,joined:"Apr 2016",qual:"Ph.D, M.Ed",police:"Apr 2024"},
  {id:"EMP-210",n:"Priya Shah",okey:"front",basic:30000,joined:"Jan 2019",qual:"B.Com",police:"Jan 2019"},
  {id:"EMP-215",n:"Mohan Agarwal",okey:"accounts",basic:42000,joined:"Jun 2013",qual:"M.Com",police:"Jun 2023"},
  {id:"EMP-220",n:"Sunita Verma",okey:"exam",basic:49000,joined:"Jun 2012",qual:"M.Sc, B.Ed",police:"Jul 2024"},
  {id:"EMP-225",n:"Arvind Kulkarni",okey:"hr",basic:40000,joined:"Mar 2017",qual:"MBA (HR)",police:"Mar 2023"},
  {id:"EMP-230",n:"Geeta Bhat",okey:"librarian",basic:33000,joined:"Jun 2016",qual:"M.Lib.Sc",police:"Jun 2022"},
  {id:"EMP-235",n:"Rajesh Yadav",okey:"transport",basic:31000,joined:"Aug 2018",qual:"Diploma",police:"Aug 2024"},
  {id:"EMP-240",n:"Balwant Singh",okey:"gate",basic:21000,joined:"Feb 2020",qual:"Ex-servicemen",police:"Feb 2025"},
  {id:"EMP-245",n:"Mary Joseph",okey:"nurse",basic:32000,joined:"Jun 2019",qual:"B.Sc Nursing",police:"Jun 2023"},
  {id:"EMP-250",n:"Ritu Malhotra",okey:"nurse",basic:39000,joined:"Jun 2021",qual:"M.A Psychology",police:"Jun 2021",counsellor:true},
  {id:"EMP-255",n:"Suresh Patil",okey:"stores",basic:28000,joined:"Jun 2015",qual:"B.Com",police:"Jun 2023"}
];
OFFICE.forEach(o=>{o.kind="office";});
const PRINCIPAL=OFFICE[0];
const STAFF=[...TEACHERS,...OFFICE];

/* who teaches which subject in which class: one teacher per class-subject, at most 32 periods a week */
const TT_TARGET={
  pre:{English:8,Numbers:8,EVS:6,"Art & Craft":6},
  primary:{English:7,Hindi:6,Mathematics:8,EVS:6,"Computer Sc.":3},
  middle:{English:7,Hindi:6,Mathematics:8,Science:7,"Social Science":6},
  secondary:{English:7,Hindi:6,Mathematics:8,Science:7,"Social Science":6}
};
const TTQ={};CLASSES.forEach(c=>{TTQ[c]=SENIOR(c)?{English:6,Physics:7,Chemistry:7,Mathematics:8,"Computer Sc.":5}:{...TT_TARGET[LEVEL(c)]};});
function preferredTeacher(c,s){
  /* 2 Jan 2027: the built-in choice is a demo teacher; it counts only while that teacher is on the staff list */
  const id=preferredTeacher0(c,s);return id&&TEACHERS.some(t=>t.id===id)?id:null;}
function preferredTeacher0(c,s){
  const lv=LEVEL(c),up=lv==="secondary";
  return {Mathematics:up?"EMP-104":"EMP-109",English:up?"EMP-131":"EMP-135",Hindi:up||lv==="middle"?"EMP-160":"EMP-196",
    "Social Science":up?"EMP-147":"EMP-196",Science:"EMP-181",Physics:"EMP-118",Chemistry:"EMP-122","Computer Sc.":"EMP-152",
    EVS:lv==="pre"?"EMP-188":"EMP-192",Numbers:"EMP-188","Art & Craft":"EMP-192"}[s];
}
const ASSIGN={};
(()=>{const load={},order=["secondary","middle","primary","pre"];
  const cls=[...CLASSES].sort((a,b)=>(SENIOR(a)?1.5:order.indexOf(LEVEL(a)))-(SENIOR(b)?1.5:order.indexOf(LEVEL(b))));
  cls.forEach(c=>SUBJECTS[c].forEach(s=>{const need=TTQ[c][s]||0,pref=preferredTeacher(c,s);
    let t=pref;if((load[t]||0)+need>32){const q=TEACHERS.filter(x=>x.subs.includes(s)).sort((a,b)=>(load[a.id]||0)-(load[b.id]||0));const fit=q.find(x=>(load[x.id]||0)+need<=32);if(fit||q.length)t=(fit||q[0]).id;}
    ASSIGN[c+"|"+s]=t;load[t]=(load[t]||0)+need;}));})();
function teacherFor(c,s){return ASSIGN[c+"|"+s]||preferredTeacher(c,s);}
TEACHERS.forEach(t=>{t.sec=CLASSES.filter(c=>SUBJECTS[c].some(s=>teacherFor(c,s)===t.id));});

/* ---------------- students ---------------- */
const BOYS=["Aarav","Ishaan","Kabir","Rohan","Vihaan","Arjun","Dev","Yash","Siddharth","Nikhil","Rehan","Aryan","Veer","Om","Harsh","Imran","Girish","Pranav","Karan","Advait","Reyansh","Dhruv"];
const GIRLS=["Ananya","Diya","Meera","Sanya","Aditi","Nitya","Tara","Pari","Ira","Kavya","Saanvi","Myra","Anika","Riya","Zoya","Neha","Sneha","Tanvi","Aisha","Kiara","Navya","Avni"];
const LAST=["Sharma","Iyer","Patel","Reddy","Nair","Khan","Mehta","Das","Bose","Pillai","Joshi","Rao","Gupta","Shetty","Kaur","Menon","Hegde","Verma"];
const MEN=["Rakesh","Suresh","Anil","Vikram","Prakash","Sanjay","Manoj","Arun","Farooq","Ramesh","Deepak","Gautam"];
const WOMEN=["Sunita","Kavita","Rekha","Pooja","Shabana","Lakshmi","Priya","Asha","Divya","Meena","Nandini","Farah"];
const HOUSES=["Neem","Peepal","Banyan","Ashoka"];
const BLOOD=["A+","B+","O+","AB+","O-","B-"];

const STUDENTS=[];
let ADM_SEQ=24001;
[...OLD_CLASSES,...NEW_CLASSES].forEach((cls,ci)=>{
  for(let i=0;i<9;i++){
    const r=rng(cls+"#"+i);
    const girl=i%2===1;
    const last=LAST[(ci*3+i*2)%LAST.length];
    const first=(girl?GIRLS:BOYS)[(ci*5+i*3)%22];
    const age=cls.startsWith("UKG")?5:parseInt(cls,10)+5;
    const month=1+Math.floor(r()*12),dayN=1+Math.floor(r()*27);
    const routeNo=r()<.58?1+Math.floor(r()*6):0;
    STUDENTS.push({
      id:"ST"+(ADM_SEQ++),cls,roll:i+1,name:first+" "+last,first,gender:girl?"F":"M",
      dob:`${String(dayN).padStart(2,"0")}-${String(month).padStart(2,"0")}-${2026-age-1}`,
      father:pick(r,MEN)+" "+last,mother:pick(r,WOMEN)+" "+last,
      phone:"+91 9"+String(Math.floor(100000000+r()*899999999)).slice(0,9),
      phone2:"+91 8"+String(Math.floor(100000000+r()*899999999)).slice(0,9),
      house:HOUSES[i%4],blood:pick(r,BLOOD),
      route:routeNo?"R"+routeNo:null,stop:routeNo?Math.floor(r()*5):null,
      att:round1(72+r()*27),
      rte:["1-A","2-A","3-A","5-B"].includes(cls)&&i===8,
      aadhaar:"XXXX-XXXX-"+String(1000+Math.floor(r()*8999)),
      fam:null,ability:r(),
      joined:age-5>0?"Apr "+(2026-Math.floor(r()*(age-4))):"Apr 2025",
      photoConsent:r()<.86,
      pickup:[]
    });
  }
});
STUDENTS.forEach(s=>{s.fam="FAM-"+s.id.slice(2);});
/* brothers and sisters: the younger child joins the older child's family */
[["5-B","2-A",4],["10-A","3-A",3],["8-A","1-A",3]].forEach(([older,younger,n])=>{
  const O=STUDENTS.filter(s=>s.cls===older),Y=STUDENTS.filter(s=>s.cls===younger);
  range(n).forEach(i=>{
    const o=O[i],y=Y[i];
    const last=o.name.split(" ").slice(-1)[0];
    Object.assign(y,{name:y.first+" "+last,father:o.father,mother:o.mother,phone:o.phone,phone2:o.phone2,fam:o.fam,route:o.route,stop:o.stop});
  });
});
/* roll numbers go in alphabetical order within each class */
STUDENTS.sort((a,b)=>CLASSES.indexOf(a.cls)-CLASSES.indexOf(b.cls)||a.name.localeCompare(b.name));
CLASSES.forEach(c=>STUDENTS.filter(s=>s.cls===c).forEach((s,i)=>{s.roll=i+1;}));
/* register details from the admission form (v54): sample values for the demo, with their own random stream */
(()=>{const COM=[["BC","Vanniyar"],["BC","Mudaliar"],["MBC","Vanniyakula Kshatriya"],["OC","Brahmin"],["BC","Naidu"],["SC","Adi Dravidar"],["BCM","Labbai"],["BC","Chettiar"],["MBC","Maravar"],["BC","Nadar"],["OC","Pillai"],["ST","Malayali"]];
  const LG=["Tamil","Tamil","Tamil","Tamil","Telugu","Tamil","Malayalam","Tamil","Kannada","Tamil","Urdu","Hindi"];
  const QF=["B.Com","B.E.","M.A.","Diploma","B.Sc.","12th Std","M.B.A.","B.A.","10th Std","M.Sc.","B.Ed.","ITI"],JF=["Business","Engineer","Bank officer","Farmer","Teacher","Driver","Shop owner","IT professional","Electrician","Govt. employee"],JM=["Home maker","Teacher","Nurse","Home maker","Tailor","Bank clerk","Home maker","Software engineer","Home maker","Doctor"];
  const IDM=["A mole on the right cheek","A mole on the left hand","A scar on the forehead","A scar on the right knee","A black mole on the neck","A birthmark on the left arm","A scar near the left eyebrow","A mole on the chin"];
  const STR=["12, Gandhi Street","45, Anna Nagar 2nd Street","7, Kamarajar Salai","19/3, Bharathi Street","88, Nehru Nagar","3, Periyar Road","56, Vivekananda Street","21, Temple Street"],AREA=["Tambaram","Chromepet","Pallavaram","Guduvanchery","Urapakkam","Vandalur","Perungalathur"];
  const PREV=["St. Mary's Matric School","Govt. Primary School, Tambaram","Little Flower Nursery","Sri Vidya Mandir","Holy Cross Matric School","Kendriya Vidyalaya"];
  STUDENTS.forEach((s,i)=>{const r=rng(s.id+"rec"),p=a=>a[Math.floor(r()*a.length)];const c=COM[i%COM.length];
    Object.assign(s,{emis:"3"+String(Math.floor(1e15+r()*8.9e15)).slice(0,15),community:c[0],caste:c[1],religion:c[0]==="BCM"?"Muslim":r()<.12?"Christian":"Hindu",lang:LG[i%LG.length],
      idm1:IDM[i%IDM.length],idm2:IDM[(i+3)%IDM.length]});
    /* brothers and sisters share parents and home */
    const f=rng(s.fam+"par"),q=a=>a[Math.floor(f()*a.length)];
    Object.assign(s,{fQual:q(QF),fJob:q(JF),mQual:q(QF),mJob:q(JM),addr:q(STR)+", "+q(AREA)+", Chennai 6000"+(40+Math.floor(f()*60))});
    if(!s.prevSchool&&!s.cls.startsWith("UKG")&&!s.cls.startsWith("1-"))s.prevSchool=p(PREV);});})();
const byName=(a,b)=>a.name.localeCompare(b.name);
STUDENTS.forEach(s=>{
  const r=rng(s.id+"pk");
  s.pickup=[
    {name:s.father,rel:"Father",phone:s.phone,code:String(1000+Math.floor(r()*8999)),ok:true},
    {name:s.mother,rel:"Mother",phone:s.phone2,code:String(1000+Math.floor(r()*8999)),ok:true}
  ];
  if(r()<.35)s.pickup.push({name:pick(r,MEN)+" "+s.name.split(" ").slice(-1)[0],rel:"Grandfather",phone:"+91 9"+String(Math.floor(100000000+r()*899999999)).slice(0,9),code:String(1000+Math.floor(r()*8999)),ok:true});
});
const famOf=fam=>STUDENTS.filter(s=>s.fam===fam);

/* ---------------- timetable (clash-free) ---------------- */
const DAYS=["Mon","Tue","Wed","Thu","Fri","Sat"];
const PERIODS=[["I","08:00"],["II","08:45"],["III","09:30"],["Break","10:15"],["IV","10:35"],["V","11:20"],["VI","12:05"],["VII","12:50"]];
const PIDS=PERIODS.map(p=>p[0]).filter(p=>p!=="Break");
const PTIME=Object.fromEntries(PERIODS);
const EXTRA=["Games","Library","Music"];
const GRID={};
CLASSES.forEach(c=>{GRID[c]={};DAYS.forEach(d=>{GRID[c][d]={};});});
(()=>{
  const left={},placed={},act={},R=rng("timetable");
  CLASSES.forEach(c=>{left[c]={...TTQ[c]};placed[c]=0;});
  const slots=DAYS.length*PIDS.length;let n=0;
  DAYS.forEach((d,di)=>PIDS.forEach((p,pi)=>{
    const busy=new Set(),off=(di*7+pi)%CLASSES.length;
    const dayLoad=t=>PIDS.filter(q=>q!==p&&CLASSES.some(o=>GRID[o][d][q]&&GRID[o][d][q].t===t)).length;
    const inRun=t=>{let r=0;for(let k=pi-1;k>=0&&PIDS[k]!=="III";k--){if(CLASSES.some(o=>GRID[o][d][PIDS[k]].t===t))r++;else break;}if(pi<=2){r=0;for(let k=pi-1;k>=0;k--){if(CLASSES.some(o=>GRID[o][d][PIDS[k]].t===t))r++;else break;}}return r;};
    const order=CLASSES.map((_,i)=>CLASSES[(i+off)%CLASSES.length]);
    order.forEach((c,ci)=>{
      const remain=slots-n,need=Object.values(left[c]).reduce((x,y)=>x+y,0),slack=remain-need;
      let cell=null;
      if(!(slack>0&&R()<slack/remain)){
        const today=s=>PIDS.filter(q=>GRID[c][d][q]&&GRID[c][d][q].sub===s).length;
        const ok=t=>!busy.has(t)&&dayLoad(t)<6&&inRun(t)<3;
        const opts=SUBJECTS[c].filter(s=>left[c][s]>0&&today(s)<2&&ok(teacherFor(c,s))).sort((a,b)=>left[c][b]-left[c][a]||((a.length+pi+ci)%3)-((b.length+pi+ci)%3));
        if(opts.length){const s=opts[0];cell={sub:s,t:teacherFor(c,s)};busy.add(cell.t);left[c][s]--;}
      }
      GRID[c][d][p]=cell||{sub:EXTRA[(act[c]=(act[c]||0)+1)%3],t:null,extra:true};
    });
    n++;
  }));
  // repair: put any subject still short into an activity period where its teacher is free
  CLASSES.forEach(c=>SUBJECTS[c].forEach(s=>{const t=teacherFor(c,s);
    for(const lim of [2,3])for(const d of DAYS)for(const p of PIDS){if(left[c][s]<=0)return;const x=GRID[c][d][p];
      if(!x.extra||CLASSES.some(o=>GRID[o][d][p].t===t))continue;if(PIDS.filter(q=>GRID[c][d][q].sub===s).length>=lim)continue;
      GRID[c][d][p]={sub:s,t};left[c][s]--;}
  }));
})();
function teacherSlots(tid){
  const out={};
  DAYS.forEach(d=>{out[d]={};PIDS.forEach(p=>{for(const c of CLASSES){const x=GRID[c][d][p];if(x.t===tid){out[d][p]={sub:x.sub,cls:c};break;}}});});
  if(!out[TODAY.day])out[TODAY.day]={};
  return out;
}

/* ---------------- staff today, substitution ---------------- */
const STAFF_TODAY={"EMP-147":{state:"On leave",why:"Casual leave (approved)"},"EMP-152":{state:"Absent",why:"Sick, called in at 07:10"},"EMP-122":{state:"Late",why:"Arrived 08:20"}};
const SUBS={}; // "cls|period" -> teacher id
const SUBS_AUTO=new Set();

/* ---------------- attendance ---------------- */
const TODAY_REG={};
CLASSES.forEach((c,ci)=>{
  const list=STUDENTS.filter(s=>s.cls===c);
  if(c==="7-A"||c==="3-A"){TODAY_REG[c]={marked:false,marks:{}};return;}
  const marks={};
  list.forEach(s=>{const r=rng(s.id+"today")();marks[s.id]=r<(1-s.att/100)*0.9?"A":r>0.975?"L":"P";});
  const by=STAFF.find(t=>t.ct===c);
  TODAY_REG[c]={marked:true,at:"08:"+String(5+ci).padStart(2,"0"),by:by?by.n:"Class teacher",marks};
});
const ATT_HISTORY=[]; /* [["28 Dec",96.1],...] the last school days, worked out from ATT_LOG (data2.js) */

/* ---------------- homework, diary, syllabus ---------------- */
const HW_TEXT={English:["Write a letter to the editor (150 words)","Read chapter 6 and list new words","Grammar worksheet: reported speech"],Hindi:["कविता का सार लिखिए","पाठ 5 के प्रश्न-उत्तर","Essay: मेरा विद्यालय"],Mathematics:["Exercise 6.3, questions 1-12","Fractions worksheet","Practice: linear equations, set B"],Science:["Lab record: reflection of light","Draw and label the human heart","Revise chapter 8 for the quiz"],"Social Science":["Map work: major rivers of India","Timeline of the freedom movement","Project: local government"],EVS:["Collect five different leaves","Draw your family tree","Water cycle chart"],"Computer Sc.":["Type a short paragraph in a word processor","Python: loops practice 1-5","Draw a flowchart for making tea"],Physics:["Numericals on current electricity","Ray diagrams 1-6"],Chemistry:["Balance the 10 equations","Periodic table quiz prep"],Numbers:["Count and colour 1 to 20","Trace numbers 11 to 20"],"Art & Craft":["Paper boat craft","Colour the festival page"]};
const HOMEWORK=[];
let HW_SEQ=1;
CLASSES.forEach((c,ci)=>SUBJECTS[c].forEach((s,si)=>{
  if((ci+si)%2)return;
  const r=rng(c+s+"hw");
  const due=["4 Dec","5 Dec","7 Dec","3 Dec"][Math.floor(r()*4)];
  const done={};STUDENTS.filter(x=>x.cls===c).forEach(x=>{if(r()<.55)done[x.id]=true;});
  HOMEWORK.push({id:"HW"+(HW_SEQ++),cls:c,sub:s,text:pick(r,HW_TEXT[s]),due,by:teacherFor(c,s),posted:["1 Dec","2 Dec","Today"][Math.floor(r()*3)],done});
}));
const DIARY=[
  {cls:"10-A",date:"Today",by:"EMP-131",text:"Unit test 2 answer scripts will be shown in class on Friday."},
  {cls:"5-B",date:"Today",by:"EMP-109",text:"Fractions quiz in period IV. Bring a ruler and coloured pencils."},
  {cls:"2-A",date:"Yesterday",by:"EMP-192",text:"Please send an old newspaper for tomorrow's craft activity."}
];
const SYLLABUS={};
CLASSES.forEach(c=>SUBJECTS[c].forEach(s=>{
  const r=rng(c+s+"syl");const total=10+Math.floor(r()*7);
  SYLLABUS[c+"|"+s]={total,done:Math.max(2,Math.round(total*(0.48+r()*0.3)))};
}));
const SYL_EXPECTED=0.62; // share of the syllabus planned to be finished by today

/* ---------------- exams and marks ---------------- */
const EXAMS=[
  {id:"UT1",name:"Unit Test 1",max:20,from:"15 Jul",to:"19 Jul",state:"Locked"},
  {id:"HY",name:"Half-yearly",max:80,from:"16 Sep",to:"27 Sep",state:"Locked"},
  {id:"UT2",name:"Unit Test 2",max:20,from:"24 Nov",to:"28 Nov",state:"Marks entry",deadline:"5 Dec"},
  {id:"ANN",name:"Annual exam",max:80,from:"2 Mar",to:"18 Mar",state:"Scheduled"}
];
const MARKS={};
const LOCK={UT1:{},HY:{},UT2:{},ANN:{}};
STUDENTS.forEach(st=>{
  const r=rng(st.id+"mk");MARKS[st.id]={UT1:{},HY:{},UT2:{},ANN:{}};
  SUBJECTS[st.cls].forEach((s,si)=>{
    const base=0.38+st.ability*0.55+(si%2?0.03:-0.02);
    const m=v=>Math.max(0.12,Math.min(0.99,v+(r()-0.5)*0.18));
    MARKS[st.id].UT1[s]=Math.round(m(base)*20);
    MARKS[st.id].HY[s]=Math.round(m(base)*80);
    MARKS[st.id].UT2[s]=Math.round(m(base+0.02)*20);
  });
});
CLASSES.forEach((c,ci)=>SUBJECTS[c].forEach((s,si)=>{
  LOCK.UT1[c+"|"+s]=true;LOCK.HY[c+"|"+s]=true;
  if((ci+si)%4===0)STUDENTS.filter(x=>x.cls===c).forEach(x=>{MARKS[x.id].UT2[s]=null;}); // not entered yet
  else if((ci+si)%3===0)LOCK.UT2[c+"|"+s]=true;
}));
const SKILLS=["Collaboration","Creativity","Critical thinking","Communication","Self-management","Sports & fitness"];
const REMARKS={};
const PUBLISHED={UT1:true,HY:true,UT2:false};

/* ---------------- fees ---------------- */
/* each class follows one board; CBSE classes pay a little more tuition each term */
const BOARDS={};
OLD_CLASSES.forEach(c=>{BOARDS[c]=["2-A","5-B","7-A","9-A","10-B","12-A"].includes(c)?"CBSE":"Matric";});
/* a new section follows the other board from its sister section, so every class has one CBSE and one State Board section */
NEW_CLASSES.forEach(c=>{const g=c.split("-")[0],sis=OLD_CLASSES.find(o=>o.split("-")[0]===g);BOARDS[c]=sis?(BOARDS[sis]==="CBSE"?"Matric":"CBSE"):(c.endsWith("-A")?"Matric":"CBSE");});
const BOARD_FEE={Matric:0,CBSE:1800};
/* Class 11 and 12 groups (departments), by board: [code, name]. GROUP_SUBS gives each group's subjects. */
const GROUP_SUBS={
  BM:["Tamil","English","Physics","Chemistry","Mathematics","Biology"],CSM:["Tamil","English","Physics","Chemistry","Mathematics","Computer Sc."],
  PS:["Tamil","English","Physics","Chemistry","Botany","Zoology"],COM:["Tamil","English","Commerce","Accountancy","Economics","Computer Applications"],
  PCM:["English","Physics","Chemistry","Mathematics","Computer Sc."],PCB:["English","Physics","Chemistry","Biology","Psychology"],
  PCMB:["English","Physics","Chemistry","Mathematics","Biology"],COMM:["English","Accountancy","Business Studies","Economics","Mathematics"],
  HUM:["English","History","Political Science","Geography","Economics"],
  /* 12th CBSE streams used by this school (named BIO-CS and COMM-with-CS): */
  BIOCS:["English","Physics","Chemistry","Biology","Computer Sc."],COMMCS:["English","Accountancy","Business Studies","Economics","Computer Sc."]};
const SUB_ORDER=["Tamil","English","Physics","Chemistry","Mathematics","Biology","Botany","Zoology","Computer Sc.","Computer Applications","Commerce","Accountancy","Business Studies","Economics","History","Political Science","Geography","Psychology"];
const GROUPS={
  Matric:[["BM","Bio-Maths"],["CSM","Computer Science-Maths"],["PS","Pure Science"],["COM","Commerce"]].map(([k,n])=>[k,n,GROUP_SUBS[k].join(", ")]),
  CBSE:[["PCMB","BIO-MAT"],["PCM","MAT-CS"],["BIOCS","BIO-CS"],["COMM","COMM (Maths)"],["COMMCS","COMM (CS)"]].map(([k,n])=>[k,n,GROUP_SUBS[k].join(", ")])};
const GROUP_LANG={Matric:"Part I Tamil and Part II English",CBSE:"English core"};
const groupsFor=c=>SENIOR(c)?GROUPS[boardOf(c)==="CBSE"?"CBSE":"Matric"]:[];
/* the group of a student: {code,name,subs} or null */
const groupOf=s=>{if(!s||!SENIOR(s.cls)||!s.group)return null;const g=Object.values(GROUPS).flat().find(x=>x[0]===s.group);return g?{code:g[0],name:g[1],subs:g[2]}:null;};
/* the subjects a student studies: their group's subjects in 11 and 12, otherwise the class's */
function subsOf(st){if(!st)return [];const g=SENIOR(st.cls)&&GROUP_SUBS[st.group];return g||SUBJECTS[st.cls]||[];}
const takes=(st,s)=>subsOf(st).includes(s);
/* a Class 11 or 12 section teaches every subject of the groups its students are in */
function refreshSeniorSubjects(){CLASSES.filter(SENIOR).forEach(c=>{const set=new Set();STUDENTS.forEach(x=>{if(x.cls===c)subsOf(x).forEach(y=>set.add(y));});
  if(!set.size)return;const L=SUB_ORDER.filter(y=>set.has(y));SUBJECTS[c].length=0;SUBJECTS[c].push(...L);
  if(typeof TTQ!=="undefined"){TTQ[c]=TTQ[c]||{};L.forEach(y=>{if(TTQ[c][y]==null)TTQ[c][y]=y==="Tamil"||y==="English"?5:6;});Object.keys(TTQ[c]).forEach(y=>{if(!set.has(y))delete TTQ[c][y];});}});}
/* sample groups for the demo students in 11 and 12 */
STUDENTS.forEach((s,i)=>{if(SENIOR(s.cls)&&!s.group){const L=GROUPS[BOARDS[s.cls]==="CBSE"?"CBSE":"Matric"];s.group=L[i%L.length][0];}});
/* marks in the previous class (total and out of) for every demo student, used to place students in sections */
STUDENTS.forEach(s=>{if(s.prevMarks==null&&!s.cls.startsWith("UKG")){const r=rng(s.id+"prev"),mx=500;s.prevMax=mx;s.prevMarks=Math.round(mx*Math.min(.99,Math.max(.38,(s.att||80)/100-.15+r()*.3)));}});
/* demo marks and teachers for the group subjects that the class list didn't have */
const GROUP_TEACHER={Tamil:"EMP-160",Biology:"EMP-181",Botany:"EMP-181",Zoology:"EMP-209","Computer Applications":"EMP-152",Commerce:"EMP-147",Accountancy:"EMP-147",
  Economics:"EMP-268","Business Studies":"EMP-268",History:"EMP-275","Political Science":"EMP-275",Geography:"EMP-268",Psychology:"EMP-275"};
STUDENTS.filter(s=>SENIOR(s.cls)).forEach(st=>{const M=MARKS[st.id];if(!M)return;
  subsOf(st).forEach((sb,si)=>{if(!ASSIGN[st.cls+"|"+sb]&&GROUP_TEACHER[sb])ASSIGN[st.cls+"|"+sb]=GROUP_TEACHER[sb];
    const r=rng(st.id+sb);EXAMS.forEach(E=>{M[E.id]=M[E.id]||{};if(sb in M[E.id])return;const any=Object.values(M[E.id]).find(v=>v!=null);
      M[E.id][sb]=any==null?null:Math.max(0,Math.min(E.max,Math.round(E.max*(.45+r()*.45))));});});});
refreshSeniorSubjects();
/* sections Reception added, and the rules it uses to place students:
   added:[{id:"11-C",board:"Matric",by,at}], rules:{"11|Matric":{type,basis,cuts:[{sec,min}],groups:{BM:"11-A"},alpha}} */
const SECTIONS={added:[],rules:{},set:{}};
const PTM_ATT={};
const QEXAMS=[];
const MEETINGS=[]; /* v60: staff and parent meetings the principal schedules */
const DATAREQ=[];  /* v60: data the principal asks the HR office for */ /* v59: exam names added by teachers for question papers {id,name,by,at} */
const PROMO={year:"",dec:{},board:{},done:[]};
const ALUMNI=[];
const FEE_STRUCT={pre:{tuition:9000,books:2800,activity:1200},primary:{tuition:11500,books:3400,activity:1500},middle:{tuition:13500,books:4200,activity:1800},secondary:{tuition:16000,books:4800,activity:2200}};
const TRANSPORT_TERM=4500;
const SIBLING_DISCOUNT=0.10;
const TERMS=[{id:"T1",name:"Term 1",window:"Apr – Jul",due:"10 Apr 2026",past:true},{id:"T2",name:"Term 2",window:"Aug – Nov",due:"10 Aug 2026",past:true},{id:"T3",name:"Term 3",window:"Dec – Mar",due:"10 Dec 2026",past:false}];
const CONCESSIONS={}; // student id -> {amount, reason}
const MODES=["UPI","Card / net banking","Bank transfer","Counter cash / cheque"];
const PAYMENTS=[];
let RECEIPT_SEQ=5101;
function isYoungerSibling(st){const f=famOf(st.fam);return f.length>1&&f.some(x=>x.id<st.id);}
function billsOf(st){
  const fs=FEE_STRUCT[LEVEL(st.cls)],out=[];
  TERMS.forEach(t=>{
    let tu=st.rte?0:fs.tuition+(BOARD_FEE[BOARDS[st.cls]]||0);
    out.push({term:t.id,item:"Tuition",amount:tu});
    if(!st.rte&&isYoungerSibling(st))out.push({term:t.id,item:"Sibling discount",amount:-Math.round(tu*SIBLING_DISCOUNT)});
    if(st.route)out.push({term:t.id,item:"Transport",amount:st.rte?0:TRANSPORT_TERM});
    if(t.id==="T1"&&!st.rte){out.push({term:t.id,item:"Books",amount:fs.books});out.push({term:t.id,item:"Activity",amount:fs.activity});}
    if(t.id==="T3"&&CONCESSIONS[st.id])out.push({term:t.id,item:"Concession",amount:-CONCESSIONS[st.id].amount});
  });
  return out.filter(b=>b.amount!==0);
}
const termBill=(st,tid)=>billsOf(st).filter(b=>b.term===tid).reduce((a,b)=>a+b.amount,0);
const termPaid=(st,tid)=>PAYMENTS.filter(p=>p.sid===st.id&&p.term===tid).reduce((a,p)=>a+p.amount,0);
STUDENTS.forEach(st=>{
  const r=rng(st.id+"fee");
  const pay=(term,amount,date)=>{if(amount<=0)return;const x=r();PAYMENTS.push({rc:"R-"+(RECEIPT_SEQ++),sid:st.id,fam:st.fam,term,amount,date,mode:x<.52?MODES[0]:x<.69?MODES[1]:x<.9?MODES[2]:MODES[3]});};
  pay("T1",termBill(st,"T1"),["4 Apr","6 Apr","9 Apr"][Math.floor(r()*3)]);
  const t2=termBill(st,"T2"),x=r();
  if(x<.84)pay("T2",t2,["3 Aug","7 Aug","9 Aug","14 Aug"][Math.floor(r()*4)]);else if(x<.93)pay("T2",Math.round(t2/2/100)*100,"12 Aug");
  if(r()<.2)pay("T3",termBill(st,"T3"),["28 Nov","1 Dec","2 Dec","Today"][Math.floor(r()*4)]);
});
function feeOf(st){
  const bills=billsOf(st);
  const total=bills.reduce((a,b)=>a+b.amount,0);
  const paid=PAYMENTS.filter(p=>p.sid===st.id).reduce((a,p)=>a+p.amount,0);
  const overdue=TERMS.filter(t=>t.past).reduce((a,t)=>a+Math.max(0,termBill(st,t.id)-termPaid(st,t.id)),0);
  const upcoming=Math.max(0,termBill(st,"T3")-termPaid(st,"T3"));
  return{bills,total,paid,overdue,upcoming,bal:total-paid,status:overdue?"Overdue":upcoming?"Term 3 due 10 Dec":"Paid up"};
}
const REMINDERS={sent:412,log:[]};
const AUTOPAY={};
const EXPENSES=[
  {date:"Today",head:"Electricity bill · Nov",vendor:"BESCOM",amount:48200,mode:"Bank transfer"},
  {date:"Today",head:"Diesel · buses",vendor:"City Fuels",amount:31600,mode:"Card"},
  {date:"2 Dec",head:"Lab chemicals",vendor:"Sai Scientific",amount:12850,mode:"Cheque"},
  {date:"1 Dec",head:"Housekeeping contract",vendor:"CleanPro Services",amount:56000,mode:"Bank transfer"}
];

/* ---------------- admissions ---------------- */
const FUNNEL=[["Enquiries",1240],["Tours booked",640],["Applications",410],["Offers",238],["Admitted",186]];
const SEATS=[
  {grade:"LKG",cap:80,filled:62,rte:20,rteFilled:15,wait:9},{grade:"Grade 1",cap:180,filled:172,rte:45,rteFilled:44,wait:23},
  {grade:"Grade 2",cap:10,filled:7,rte:2,rteFilled:2,wait:4},{grade:"Grade 6",cap:20,filled:20,rte:5,rteFilled:5,wait:11},
  {grade:"Grade 9",cap:15,filled:11,rte:0,rteFilled:0,wait:2},{grade:"Grade 11",cap:40,filled:28,rte:0,rteFilled:0,wait:0}
];
const ENQUIRIES=[
  {id:"ENQ-1318",child:"Aditya Rao",parent:"Mr. Venkat Rao",phone:"+91 98450 11872",grade:"Grade 1",source:"Referral",date:"2 Dec",follow:"5 Dec",status:"Tour booked"},
  {id:"ENQ-1317",child:"Mira Kapoor",parent:"Mrs. Neha Kapoor",phone:"+91 99001 23456",grade:"LKG",source:"Website",date:"2 Dec",follow:"4 Dec",status:"New"},
  {id:"ENQ-1316",child:"Zaid Hussain",parent:"Mr. Imtiaz Hussain",phone:"+91 97411 55210",grade:"Grade 6",source:"Walk-in",date:"1 Dec",follow:"3 Dec",status:"Follow-up"},
  {id:"ENQ-1315",child:"Tanya Gill",parent:"Mrs. Simran Gill",phone:"+91 98860 44120",grade:"Grade 9",source:"Phone",date:"30 Nov",follow:"3 Dec",status:"Follow-up"},
  {id:"ENQ-1314",child:"Rudra Joshi",parent:"Mr. Kunal Joshi",phone:"+91 90080 77213",grade:"Grade 1",source:"Referral",date:"29 Nov",follow:"6 Dec",status:"Applied"},
  {id:"ENQ-1313",child:"Ahana Sen",parent:"Mrs. Ritu Sen",phone:"+91 95380 66001",grade:"Grade 2",source:"Website",date:"28 Nov",follow:"—",status:"Closed"}
];
const APP_STAGES=["Applied","Documents checked","Offer sent","Seat confirmed","Admitted"];
const DOCS=[["birth","Birth certificate"],["photo","Photographs"],["address","Address proof"],["prev","Previous school record"]];
const APPLICATIONS=[
  {id:"APP-0412",child:"Rudra Joshi",dob:"14-06-2021",grade:"Grade 1",cls:"1-A",parent:"Mr. Kunal Joshi",phone:"+91 90080 77213",stage:0,docs:{birth:true,photo:true,address:true,prev:false},rte:false,age:"5 y 5 m · fits Grade 1"},
  {id:"APP-0411",child:"Ira Malhotra",dob:"02-03-2021",grade:"Grade 1",cls:"1-A",parent:"Mrs. Pooja Malhotra",phone:"+91 98451 22345",stage:1,docs:{birth:true,photo:true,address:true,prev:true},rte:false,age:"5 y 9 m · fits Grade 1"},
  {id:"APP-0409",child:"Samar Qadri",dob:"21-11-2021",grade:"Grade 1",cls:"1-A",parent:"Mr. Arif Qadri",phone:"+91 99640 18820",stage:2,docs:{birth:true,photo:true,address:true,prev:true},rte:true,age:"5 y 0 m · fits Grade 1",offerBy:"8 Dec"},
  {id:"APP-0405",child:"Prisha Nanda",dob:"09-08-2016",grade:"Grade 6",cls:"6-A",parent:"Mrs. Anu Nanda",phone:"+91 97390 00451",stage:3,docs:{birth:true,photo:true,address:true,prev:true},rte:false,age:"10 y 3 m · fits Grade 6"},
  {id:"APP-0402",child:"Kian D'Souza",dob:"30-01-2023",grade:"LKG",cls:"UKG-A",parent:"Mr. Neil D'Souza",phone:"+91 98800 31009",stage:0,docs:{birth:true,photo:false,address:false,prev:true},rte:false,age:"3 y 10 m · fits LKG"}
];

/* ---------------- certificates ---------------- */
let CERT_SEQ={Bonafide:212,Conduct:87,TC:146};
const CERTS=[
  {no:"BON/2026/211",type:"Bonafide",sid:"ST24046",date:"2 Dec",by:"Priya Shah"},
  {no:"TC/2026/145",type:"TC",sid:null,name:"Arnav Sinha · 8-A",date:"28 Nov",by:"Dr. Anjali Deshpande"},
  {no:"CON/2026/087",type:"Conduct",sid:"ST24099",date:"25 Nov",by:"Priya Shah"}
];
const TC_STEPS=[["Parent asks","for TC"],["Dues checked","fees, library, bus"],["Class teacher","approves"],["Principal","signs"],["TC printed","with QR code"]];
const TC_REQ=[
  {id:"TCR-031",sid:"ST24069",reason:"Family moving to Pune",asked:"1 Dec",step:1},
  {id:"TCR-030",sid:"ST24027",reason:"Father transferred to Delhi",asked:"27 Nov",step:3}
];

/* ---------------- parents and messages ---------------- */
const NOTICES=[
  {id:"N-87",title:"Annual sports day on 12 December",body:"Students report in house T-shirts by 07:45. Parents are welcome from 09:00. Please give consent for the off-campus relay in the app.",tag:"Events",aud:"Everyone",ch:["App","WhatsApp"],date:"Yesterday",by:"Principal",read:301,total:330},
  {id:"N-86",title:"Unit test 2 answer scripts shown on Friday",body:"Class 10-A students will see their marked answer scripts in the English period.",tag:"Exams",aud:"Class 10-A",ch:["App"],date:"Yesterday",by:"Deepa Menon",read:7,total:9},
  {id:"N-85",title:"Route 4 pickup moves to 07:05",body:"Because of road work near Station Road, Bus 4 will reach Gandhi Nagar at 07:05 until 15 December.",tag:"Transport",aud:"Route R4",ch:["App","SMS"],date:"1 Dec",by:"Transport",read:16,total:18},
  {id:"N-84",title:"Staff meeting on Saturday at 13:30",body:"Agenda: annual exam plan, report card template, fire drill on 11 December.",tag:"Staff",aud:"All staff",ch:["App","Email"],date:"30 Nov",by:"Principal",read:22,total:25},
  {id:"N-83",title:"Winter uniform from 1 December",body:"Students may wear the school sweater and full sleeves from 1 December.",tag:"General",aud:"All parents",ch:["App"],date:"28 Nov",by:"Principal",read:240,total:268}
];
const READ_BY={}; // notice id -> {family id:true}
const AUTO_RULES=[
  {k:"absent",when:"Child absent",who:"Parent",how:"App and SMS",on:true},
  {k:"bus",when:"Bus about to arrive, child boarded or dropped",who:"Parent",how:"App",on:true},
  {k:"homework",when:"Homework posted",who:"Parent and student",how:"App",on:true},
  {k:"report",when:"Report card ready",who:"Parent",how:"App and e-mail",on:true},
  {k:"feedue",when:"Fee due or overdue",who:"Parent",how:"WhatsApp, SMS, app",on:true},
  {k:"paid",when:"Payment received",who:"Parent",how:"App and e-mail",on:true},
  {k:"unmarked",when:"Attendance not marked",who:"Class in-charge and principal",how:"App",on:true},
  {k:"cover",when:"Teacher on leave, cover needed",who:"Free teachers",how:"App",on:true},
  {k:"expiry",when:"Vehicle or staff paper about to expire",who:"In-charge",how:"App and e-mail",on:true},
  {k:"emergency",when:"Emergency",who:"All parents and staff",how:"All channels",on:true}
];
const QUIET={from:"21:00",to:"07:00"};
const MSG_LOG=[];
const EVENTS=[
  {id:"EV-12",title:"Sports day relay at the city stadium",date:"12 Dec",cls:"all",consent:true},
  {id:"EV-11",title:"Science centre field trip",date:"9 Dec",cls:["8-A","9-A","10-A","10-B"],consent:true},
  {id:"EV-10",title:"Class photo day",date:"8 Dec",cls:"all",consent:true}
];
const CONSENT={}; // event id -> {student id: true/false}
EVENTS.forEach(e=>{CONSENT[e.id]={};STUDENTS.forEach(s=>{if(e.cls!=="all"&&!e.cls.includes(s.cls))return;const x=rng(e.id+s.id)();if(x<.62)CONSENT[e.id][s.id]=true;else if(x<.68)CONSENT[e.id][s.id]=false;});});
const PTM={date:"Saturday 5 December",slots:["09:00","09:10","09:20","09:30","09:40","09:50","10:00","10:10","10:20","10:30"],booked:{},notes:{}};
CLASSES.forEach((c,ci)=>{const t=STAFF.find(x=>x.ct===c);if(!t)return;STUDENTS.filter(s=>s.cls===c).slice(1,4).forEach((s,i)=>{PTM.booked[t.id+"|"+PTM.slots[i*2+(ci%2)]]=s.id;});});
const CHATS={}; // student id -> [{from:"parent"|"teacher",text,at}]

/* ---------------- safety and transport ---------------- */
const ROUTES=[
  {id:"R1",bus:"Bus 1 · KA-01-F-2231",driver:"Manjunath K",attendant:"Lalitha",phone:"+91 98440 10001",stops:["Jayanagar 4th Block","South End Circle","Lalbagh West Gate","KR Road","Basavanagudi"],status:"Reached school",eta:0,papers:{fitness:"14 Mar 2027",insurance:"2 Feb 2027",permit:"30 Jun 2027",licence:"11 Sep 2028"}},
  {id:"R2",bus:"Bus 2 · KA-01-F-2232",driver:"Shivakumar R",attendant:"Gowramma",phone:"+91 98440 10002",stops:["BTM Layout","Silk Board","HSR Sector 2","Agara","Koramangala"],status:"Reached school",eta:0,papers:{fitness:"20 Dec 2026",insurance:"5 Jan 2027",permit:"12 Aug 2027",licence:"3 Mar 2027"}},
  {id:"R3",bus:"Bus 3 · KA-01-F-2233",driver:"Abdul Rahim",attendant:"Fathima",phone:"+91 98440 10003",stops:["Indiranagar","Domlur","HAL Road","Ejipura","Viveknagar"],status:"Reached school",eta:0,papers:{fitness:"9 Sep 2027",insurance:"28 Nov 2026",permit:"1 Jan 2028",licence:"17 May 2029"}},
  {id:"R4",bus:"Bus 4 · KA-01-F-2234",driver:"Venkatesh P",attendant:"Saroja",phone:"+91 98440 10004",stops:["Gandhi Nagar","Station Road","Majestic","Seshadripuram","Malleswaram"],status:"Delayed 6 min",eta:6,papers:{fitness:"1 Feb 2027",insurance:"15 Apr 2027",permit:"22 Oct 2027",licence:"8 Jan 2027"}},
  {id:"R5",bus:"Bus 5 · KA-01-F-2235",driver:"Ravi Gowda",attendant:"Kamala",phone:"+91 98440 10005",stops:["Whitefield","Kundalahalli","Marathahalli","Kadubeesanahalli","Bellandur"],status:"Reached school",eta:0,papers:{fitness:"30 Jul 2027",insurance:"19 Jun 2027",permit:"4 Apr 2027",licence:"25 Dec 2026"}},
  {id:"R6",bus:"Bus 6 · KA-01-F-2236",driver:"Prakash N",attendant:"Yashoda",phone:"+91 98440 10006",stops:["Yelahanka","Hebbal","RT Nagar","Mekhri Circle","Sadashivnagar"],status:"Reached school",eta:0,papers:{fitness:"6 Nov 2027",insurance:"11 Oct 2027",permit:"16 Feb 2028",licence:"30 Sep 2029"}}
];
const BOARDED={}; // student id -> "07:42"
STUDENTS.forEach(s=>{if(!s.route)return;const reg=TODAY_REG[s.cls];if(reg.marked&&reg.marks[s.id]==="A")return;const r=rng(s.id+"bd")();BOARDED[s.id]="07:"+String(18+Math.floor(r*35)).padStart(2,"0");});
const VISITORS=[
  {badge:"V-0412",name:"Sanjay Kulkarni",phone:"+91 98450 22001",idType:"Driving licence",purpose:"Parent meeting",meet:"EMP-131",in:"08:52",out:null},
  {badge:"V-0411",name:"Ramesh (AC repair)",phone:"+91 99020 11400",idType:"Aadhaar (masked)",purpose:"Repair · Computer lab AC",meet:"EMP-255",in:"08:31",out:"09:40"},
  {badge:"V-0410",name:"Nalini Iyer",phone:"+91 97310 55660",idType:"Voter ID",purpose:"Admission enquiry",meet:"EMP-210",in:"08:15",out:"08:50"}
];
let VISITOR_SEQ=413;
const EARLY=[
  {id:"EL-77",sid:"ST24040",time:"12:30",reason:"Dentist appointment",who:"Mother",step:3,raised:"07:55"},
  {id:"EL-76",sid:"ST24083",time:"11:00",reason:"Fever since morning",who:"Father",step:1,raised:"09:05"}
];
/* step = index of the step now waiting; 4 means handed over */
const EARLY_STEPS=[["Parent requested","in the app"],["Class teacher","approves"],["Front office","releases"],["Gate","checks code, hands over"]];
const HANDOVERS=[];
const HEALTH=[
  {time:"09:10",sid:"ST24083",what:"Fever 100.4°F",action:"Rested, parent called",home:true,by:"Mary Joseph"},
  {time:"08:40",sid:"ST24051",what:"Scraped knee in the ground",action:"Cleaned and dressed",home:false,by:"Mary Joseph"},
  {time:"08:25",sid:"ST24012",what:"Headache",action:"Water, rested 20 min",home:false,by:"Mary Joseph"},
  {time:"08:05",sid:"ST24097",what:"Nausea after bus ride",action:"Rested, back to class",home:false,by:"Mary Joseph"}
];
const INCIDENTS=[
  {id:"INC-019",date:"2 Dec",type:"Minor injury",place:"Main ground",summary:"Class 6-A student fell during football and sprained an ankle.",sev:"Minor",status:"In review",timeline:[["11:42","Fall reported by PE teacher"],["11:45","Nurse applied ice, ankle strapped"],["11:55","Parent called and informed"],["12:30","Parent collected the child"]]},
  {id:"INC-018",date:"26 Nov",type:"Property damage",place:"Chemistry lab",summary:"A burette broke during a practical. No one was hurt.",sev:"Minor",status:"Closed",timeline:[["10:05","Breakage reported by lab assistant"],["10:20","Area cleaned"],["14:00","Replacement added to purchase request"]]}
];
const COUNSEL=[
  {sid:"ST24064",date:"1 Dec",by:"Ritu Malhotra",note:"Exam anxiety before unit test 2. Breathing exercises shared; follow-up next week."},
  {sid:"ST24031",date:"25 Nov",by:"Ritu Malhotra",note:"Adjusting after a change of section. Settling in well; parents informed."}
];

/* ---------------- staff: leave, payroll, duties ---------------- */
const LEAVE_BAL={};
STAFF.forEach(s=>{const r=rng(s.id+"lv");LEAVE_BAL[s.id]={CL:Math.floor(3+r()*6),SL:Math.floor(4+r()*6),EL:Math.floor(6+r()*12)};});
const LEAVE_HISTORY=[
  {staff:"EMP-147",type:"CL",from:"3 Dec",to:"3 Dec",days:1,reason:"Family function",state:"Approved"},
  {staff:"EMP-181",type:"SL",from:"20 Nov",to:"21 Nov",days:2,reason:"Viral fever",state:"Approved"},
  {staff:"EMP-160",type:"CL",from:"14 Nov",to:"14 Nov",days:1,reason:"Personal work",state:"Approved"}
];
const STAFF_ATT={};
STAFF.forEach(s=>{STAFF_ATT[s.id]=round1(88+rng(s.id+"sa")()*12);});
function payOf(s){
  const basic=s.basic,hra=Math.round(basic*0.2),da=Math.round(basic*0.12),gross=basic+hra+da;
  const pf=Math.min(1800,Math.round(basic*0.12)),esi=gross<=21000?Math.round(gross*0.0075):0,pt=200;
  const tds=Math.max(0,Math.round(((gross*12)-1200000)*0.1/12));
  return{basic,hra,da,gross,pf,esi,pt,tds,net:gross-pf-esi-pt-tds};
}
const DUTIES=["Exam invigilation","Bus duty","Gate duty","Assembly / events"];
const ROSTER={};
DAYS.forEach((d,di)=>DUTIES.forEach((u,ui)=>{ROSTER[d+"|"+u]=TEACHERS[(di*4+ui*3)%TEACHERS.length].id;}));
const TRAINING_TARGET=50;

/* ---------------- library and services ---------------- */
const BOOKS=[
  ["Stories from the Panchatantra","Retold edition","Stories",6],["My First Book of Planets","Science for Kids","Science",4],["Learning Python, Step by Step","Computer Studies Dept","Computers",5],
  ["A Short History of India","Social Studies Dept","History",3],["Wonders of the Human Body","Science for Kids","Science",4],["Hindi Kahaniyan","Bal Sahitya","Hindi",8],
  ["Mathematics Olympiad Practice","Olympiad Series","Maths",5],["The Monsoon Garden","Indian Nature Writers","Nature",2],["Basic Chemistry Lab Manual","Science Dept","Science",6],
  ["Folk Tales of Karnataka","Regional Classics","Stories",4],["Atlas of the World","School Atlas","Reference",10],["English Grammar in Use, Junior","Grammar Series","English",7],
  ["Great Indian Scientists","Biographies","Biography",3],["Fun with Origami","Craft Corner","Art",4],["Physics: Problems and Solutions","Science Dept","Science",5],
  ["Animal Friends","Picture Books","Stories",6]
].map(([title,author,cat,copies],i)=>({acc:"ACC-"+(1001+i),title,author,cat,copies}));
const ISSUES=[];
STUDENTS.forEach((s,i)=>{if(i%5!==0)return;const r=rng(s.id+"lib");const b=BOOKS[Math.floor(r()*BOOKS.length)];const daysAgo=3+Math.floor(r()*22);ISSUES.push({acc:b.acc,sid:s.id,issued:daysAgo,ret:null});});
const LIB_DAYS=14,FINE_PER_DAY=2;
const STOCK=[
  {item:"A4 paper (ream)",cat:"Stationery",qty:38,min:50,unit:"reams"},{item:"Whiteboard markers",cat:"Stationery",qty:140,min:60,unit:"pcs"},
  {item:"Chalk boxes",cat:"Stationery",qty:22,min:30,unit:"boxes"},{item:"Test tubes",cat:"Lab",qty:210,min:100,unit:"pcs"},
  {item:"Burettes",cat:"Lab",qty:6,min:12,unit:"pcs"},{item:"Footballs",cat:"Sports",qty:9,min:6,unit:"pcs"},
  {item:"Cricket kits",cat:"Sports",qty:3,min:4,unit:"sets"},{item:"Uniform shirts (size 28)",cat:"Uniform",qty:64,min:40,unit:"pcs"},
  {item:"School diaries",cat:"Uniform",qty:15,min:50,unit:"pcs"},{item:"First-aid kits",cat:"Health",qty:8,min:6,unit:"kits"}
];
const PURCHASE_STEPS=[["Request raised","by teacher"],["Approved","by head"],["Ordered","from vendor"],["Received","and checked"],["Paid","bill matched"]];
const PURCHASES=[
  {id:"PR-241",item:"Burettes and pipettes",qty:"12 + 12",amount:18400,by:"EMP-122",step:1,dept:"Chemistry lab"},
  {id:"PR-240",item:"Football goal nets",qty:"2 pairs",amount:6200,by:"EMP-240",step:2,dept:"Sports"},
  {id:"PR-238",item:"Projector lamp, Room 18",qty:"1",amount:9800,by:"EMP-131",step:3,dept:"IT"},
  {id:"PR-236",item:"A4 paper",qty:"40 reams",amount:9600,by:"EMP-255",step:4,dept:"Office"}
];
let PR_SEQ=242;
const TICKETS=[
  {id:"HD-118",title:"Projector in Room 18 flickers",cat:"IT",by:"EMP-131",room:"Rm 18",status:"In progress",opened:"1 Dec"},
  {id:"HD-117",title:"Ceiling fan noisy",cat:"Repair",by:"EMP-109",room:"Rm 9",status:"Open",opened:"2 Dec"},
  {id:"HD-116",title:"Wi-Fi drops in staff room",cat:"IT",by:"EMP-160",room:"Staff room",status:"Open",opened:"2 Dec"},
  {id:"HD-114",title:"Broken tap, 2nd floor washroom",cat:"Repair",by:"EMP-245",room:"Block B",status:"Closed",opened:"27 Nov"}
];
let HD_SEQ=119;
const ROOMS=["Physics lab","Chemistry lab","Computer lab","Auditorium","Playground"];
const BOOKINGS=[
  {room:"Physics lab",day:"Thu",p:"III",by:"EMP-118",what:"12-A practical"},{room:"Computer lab",day:"Thu",p:"II",by:"EMP-152",what:"6-A typing practice"},
  {room:"Chemistry lab",day:"Fri",p:"IV",by:"EMP-122",what:"12-A titration"},{room:"Auditorium",day:"Sat",p:"I",by:"EMP-001",what:"Sports day rehearsal"},
  {room:"Playground",day:"Thu",p:"VI",by:"EMP-147",what:"House practice"}
];
const HOSTEL={rooms:24,beds:96,occupied:71,outpass:[{name:"Arjun Rao · 10-B",to:"Home, Mysuru",from:"5 Dec",back:"7 Dec",state:"Pending"}],rollcall:"21:00 · 71 of 71 present"};

/* ---------------- approvals (chapter 18 time limits) ---------------- */
const ROLE_NAME={principal:"Principal",front:"Front office",accounts:"Accountant",exam:"Exam coordinator",hr:"HR",stores:"Stores head",librarian:"Librarian",teacher:"Class in-charge",parent:"Parent",director:"Director"};
const APPROVAL_RULES=[
  ["Staff leave and early leave of staff","Principal (no coordinator step)","1 working day"],
  ["Early leave for a student","Parent request, class in-charge, front office","30 minutes"],
  ["Fee concession","Accountant, then principal","2 working days"],
  ["Marks change after lock","Teacher with reason, exam coordinator","1 working day"],
  ["Transfer certificate","Class in-charge, accounts, library, principal","3 working days"],["Question paper","Faculty forwards, principal approves or returns","2 working days"],["Exam timetable","Exam timetable in-charge, principal approves and publishes","2 working days"],["Work handover","Timetable in-charge, principal approves, then forwarded","1 working day"],["Other-works report","Faculty uploads, principal accepts or returns","2 working days"],
  ["Purchase request","Head, accounts, principal by amount","3 working days"]
];
const APPROVALS=[
  {id:"AP-301",type:"leave",title:"Casual leave, 7 to 9 December (3 days)",by:"EMP-181",chain:["principal"],step:0,sla:"1 working day",raised:"Yesterday 16:10",late:true,data:{staff:"EMP-181",type:"CL",from:"7 Dec",to:"9 Dec",days:3,reason:"Sister's wedding"}},
  {id:"AP-302",type:"leave",title:"Sick leave, 4 December (1 day)",by:"EMP-196",chain:["principal"],step:0,sla:"1 working day",raised:"Today 07:40",data:{staff:"EMP-196",type:"SL",from:"4 Dec",to:"4 Dec",days:1,reason:"Medical check-up"}},
  {id:"AP-303",type:"concession",title:"Fee concession ₹8,000 on Term 3 tuition",by:"EMP-215",chain:["accounts","principal"],step:1,sla:"2 working days",raised:"1 Dec",data:{sid:"ST24058",amount:8000,reason:"Ward of staff (above the ₹5,000 limit)"}},
  {id:"AP-304",type:"concession",title:"Fee concession ₹3,000 on Term 3 tuition",by:"EMP-210",chain:["accounts","principal"],step:0,sla:"2 working days",raised:"Today 08:50",data:{sid:"ST24015",amount:3000,reason:"Financial hardship after job loss"}},
  {id:"AP-305",type:"marks",title:"Marks change after lock · Half-yearly Mathematics",by:"EMP-104",chain:["exam"],step:0,sla:"1 working day",raised:"Today 09:12",data:{sid:"ST24074",exam:"HY",sub:"Mathematics",to:58,reason:"Totalling error on page 3"}},
  {id:"AP-306",type:"purchase",title:"Burettes and pipettes · ₹18,400",by:"EMP-122",chain:["stores","accounts","principal"],step:1,sla:"3 working days",raised:"30 Nov",data:{pr:"PR-241"}},
  {id:"AP-307",type:"early",title:"Early leave at 11:00 · fever",by:"parent",chain:["teacher","front"],step:0,sla:"30 minutes",raised:"Today 09:05",data:{el:"EL-76"}}
];
APPROVALS.find(a=>a.id==="AP-305").data.from=MARKS["ST24074"]?MARKS["ST24074"].HY.Mathematics:52;
let AP_SEQ=308;
let GEN_SEQ=1; // running number for records added in v2.1 (question papers, vouchers, works...)

/* ---------------- data safety, audit, modules, rollout ---------------- */
const AUDIT=[
  {t:"09:14",who:"Mary Joseph",role:"Nurse",action:"Viewed health record of ST24083",level:"Locked"},
  {t:"09:12",who:"S. Venkataraman",role:"Teacher",action:"Requested marks change after lock (AP-305)",level:"Private"},
  {t:"08:50",who:"Priya Shah",role:"Front office",action:"Raised fee concession request AP-304",level:"Private"},
  {t:"08:40",who:"System",role:"Automatic",action:"Reminded 7-A and 3-A to mark attendance",level:"Staff only"},
  {t:"08:25",who:"Mohan Agarwal",role:"Accountant",action:"Sent notice N-88 to all parents",level:"Open"},
  {t:"02:00",who:"System",role:"Automatic",action:"Daily backup completed (1.8 GB, encrypted)",level:"Staff only"}
];
const MODULES={admissions:true,teaching:true,exams:true,fees:true,parents:true,safety:true,staff:true,services:true,hostel:false};
const MODULE_INFO=[
  ["admissions","Admissions & records","Enquiries, online application, seats and waitlist, student profile, certificates (TC)","teal"],
  ["teaching","Teaching","Timetable, attendance, syllabus tracker, homework and diary, substitution","blue"],
  ["exams","Exams","Exam schedule, marks entry, report cards, result analysis","purple"],
  ["fees","Fees & accounts","Fee structure, online payment, receipts, dues and reminders, expenses","green"],
  ["parents","Parents & messages","Notices, SMS / WhatsApp / app, parent chat, parent meetings, events and consent","pink"],
  ["safety","Safety & transport","Gate and visitors, pickup control, bus routes and GPS, health room, incidents","red"],
  ["staff","Staff","Staff records, attendance and leave, payroll, duty roster","orange"],
  ["services","Services & reports","Library, stores and stock, helpdesk, rooms and labs","teal"],
  ["hostel","Hostel (optional)","Rooms, roll-call and outpass approval. Only for schools with a hostel","mute"]
];
const ROLLOUT=[
  ["Prepare: collect data, plan",1,3,"teal"],["Set up and load school data",3,8,"teal"],["Admissions, records, attendance, fees",7,12,"blue"],
  ["Parent notices and apps",8,12,"blue"],["Exams and report cards",10,15,"purple"],["Safety, gate and transport",12,18,"red"],
  ["Staff, library and stores",16,21,"orange"],["Training for all staff",2,24,"mute"],["Support after go-live",12,24,"mute"]
];
const CHECKLIST=[
  ["Roles and permissions approved by the principal and tested by real users",true],["Student, staff, fee and timetable data loaded and checked",true],
  ["SMS and WhatsApp templates approved (DLT) and tested",true],["At least 90% of parents can log in to the app",false],
  ["Backup restored once as a test",true],["Gate pickup and emergency message tested in a drill",false],
  ["Every role trained. A helper named for each department",true],["Parent consent and data protection notice ready",true]
];
const PROTECTIONS=[
  ["Own login for everyone","Every person has a personal login. OTP second step is on for principal, accounts and HR.","On"],
  ["Right access for each role","Teachers see own classes, parents see own children. Health and salary are locked.","On"],
  ["Backups every day","Last backup today at 02:00. Restore last tested on 15 Nov.","On"],
  ["Record of who did what","Changes and views of locked information are written to the audit log.","On"],
  ["Parent consent","Photo and data consent recorded for each family.","On"],
  ["Keep only what you need","Records of students who left more than 5 years ago are removed each April.","Scheduled"]
];

/* ---------------- morning assembly (prayer) and school calendar ---------------- */
const ASSEMBLY_ROLES=["Anchor (compere)","Morning prayer","Pledge","Thought for the day","News headlines","Word of the day","Birthday wishes","Song / bhajan","National anthem lead"];
const ASSEMBLY_ROTA={Mon:"6-A",Tue:"7-A",Wed:"8-A",Thu:"9-A",Fri:"10-A",Sat:"5-B"};
const ASSEMBLY={time:"07:50 – 08:05",place:"Main ground",theme:"Kindness in small things",done:false,
  cls:ASSEMBLY_ROTA[TODAY.day]||"",overrides:{}};
function assemblyList(cls){
  const list=STUDENTS.filter(s=>s.cls===cls);
  return ASSEMBLY_ROLES.map((r,i)=>[r,(ASSEMBLY.overrides[cls]&&ASSEMBLY.overrides[cls][i])||(list[i%list.length]||{}).id]);
}
const CAL_TYPES={Exam:"purple",Event:"orange",Holiday:"red",Meeting:"blue",PTM:"pink",Assembly:"teal",Fees:"green"};
const CAL=[
  {d:1,title:"Unit Test 2 begins",type:"Exam"},{d:2,title:"Unit Test 2: Science",type:"Exam"},
  {d:3,title:"Inter-house quiz, round 1",type:"Event"},{d:4,title:"Staff meeting 14:30",type:"Meeting"},
  {d:5,title:"UT-2 marks entry closes",type:"Exam"},{d:5,title:"Parent-teacher meeting",type:"PTM"},
  {d:7,title:"Fire drill",type:"Event"},{d:8,title:"Class photo day",type:"Event"},
  {d:9,title:"Science centre field trip (8–10)",type:"Event"},
  {d:11,title:"Heads of department meeting",type:"Meeting"},{d:12,title:"Annual sports day",type:"Event"},
  {d:15,title:"UT-2 results published",type:"Exam"},{d:18,title:"Annual day rehearsal",type:"Event"},
  {d:19,title:"Annual day",type:"Event"},{d:23,title:"Christmas celebration",type:"Event"},
  {d:24,title:"Winter break begins",type:"Holiday"},{d:25,title:"Christmas",type:"Holiday"},
  {d:31,title:"Winter break",type:"Holiday"}
];

/* every list of people shows in alphabetical order ("Dr." is ignored) */
const nameKey=n=>String(n||"").replace(/^(dr|mr|mrs|ms)\.\s*/i,"").toLowerCase();
const alpha=(a,b)=>nameKey(a.n||a.name).localeCompare(nameKey(b.n||b.name));
[TEACHERS,OFFICE,STAFF,STUDENTS].forEach(l=>l.sort(alpha));
