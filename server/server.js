"use strict";
/* school time everywhere (Vercel runs in UTC): dates, "Today hh:mm" stamps, the salary month */
if(!process.env.TZ)process.env.TZ="Asia/Kolkata";
/* =====================================================================
   Vidyaa Vikas ERP · backend server
   Plain Node.js (v22.5 or newer), no npm packages:
     node:http   web server and JSON API
     node:sqlite database file in ../data/erp.db
     node:crypto password hashing (scrypt) and session tokens
     node:vm     runs the demo-data scripts once to create the first data
   Run:  node server/server.js            (this computer only, port 8090)
         node server/server.js --lan      (also phones on the same Wi-Fi)
         node server/server.js --reset    (delete all data and start again)
         node server/server.js --data=DIR (keep the data file in another folder, e.g. for tests)
   ===================================================================== */
process.removeAllListeners("warning");process.on("warning",w=>{if(w.name!=="ExperimentalWarning")console.warn(w);});
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),vm=require("node:vm"),os=require("node:os");
const {DatabaseSync}=require("node:sqlite");
const ROOT=path.resolve(__dirname,".."),PUB=path.join(ROOT,"public");
const DATA=path.resolve((process.argv.find(x=>/^--data=/.test(x))||"").slice(7)||process.env.VV_DATA||path.join(ROOT,"data"));
const {sapply,sdiff}=require(path.join(PUB,"js","store.js"));
const {redact,guard,afterWrite,roleTokens,changed,needsDirector,winForFamily}=require("./rules.js");
const {sendMail,okAddr}=require("./mail.js");
const grammar=require("./grammar.js");

const args=process.argv.slice(2);
const PORT=+(process.env.PORT||(args.find(a=>/^--port=/.test(a))||"").split("=")[1]||8090);
const LAN=args.includes("--lan");
const HOST=LAN?"0.0.0.0":"127.0.0.1";
fs.mkdirSync(DATA,{recursive:true});
const DBFILE=path.join(DATA,"erp.db");
if(args.includes("--reset")){for(const f of [DBFILE,DBFILE+"-wal",DBFILE+"-shm"])try{fs.unlinkSync(f);}catch(e){}console.log("Data reset.");}

/* ---------------- database ---------------- */
const db=new DatabaseSync(DBFILE);
db.exec(`PRAGMA journal_mode=WAL;PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS store(name TEXT PRIMARY KEY,json TEXT NOT NULL,rev INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT);
CREATE TABLE IF NOT EXISTS passwords(uid TEXT PRIMARY KEY,salt TEXT NOT NULL,hash TEXT NOT NULL,changed TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT NOT NULL,role TEXT NOT NULL,okey TEXT,parent INTEGER,created INTEGER,seen INTEGER);
CREATE TABLE IF NOT EXISTS uploads(id TEXT PRIMARY KEY,name TEXT,type TEXT,size INTEGER,data BLOB,uid TEXT,at TEXT);
CREATE TABLE IF NOT EXISTS bin(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,coll TEXT NOT NULL,k TEXT,label TEXT,item TEXT NOT NULL,uid TEXT,name TEXT);
CREATE TABLE IF NOT EXISTS gate_reports(month TEXT PRIMARY KEY,made TEXT,count INTEGER,rows TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,uid TEXT,name TEXT,role TEXT,kind TEXT,area TEXT,text TEXT,detail TEXT,ip TEXT);`);
const q={
  all:db.prepare("SELECT name,json,rev FROM store"),
  get:db.prepare("SELECT json,rev FROM store WHERE name=?"),
  put:db.prepare("INSERT INTO store(name,json,rev) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET json=excluded.json,rev=excluded.rev"),
  meta:db.prepare("SELECT v FROM meta WHERE k=?"),
  setMeta:db.prepare("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v"),
  pw:db.prepare("SELECT salt,hash FROM passwords WHERE uid=?"),
  allPw:db.prepare("SELECT uid,salt,hash,changed FROM passwords"),
  setPw:db.prepare("INSERT INTO passwords(uid,salt,hash,changed) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET salt=excluded.salt,hash=excluded.hash,changed=excluded.changed"),
  sess:db.prepare("SELECT * FROM sessions WHERE token=?"),
  newSess:db.prepare("INSERT INTO sessions(token,uid,role,okey,parent,created,seen) VALUES(?,?,?,?,?,?,?)"),
  touch:db.prepare("UPDATE sessions SET seen=? WHERE token=?"),
  delSess:db.prepare("DELETE FROM sessions WHERE token=?"),
  oldSess:db.prepare("DELETE FROM sessions WHERE seen<?"),
  putFile:db.prepare("INSERT INTO uploads(id,name,type,size,data,uid,at) VALUES(?,?,?,?,?,?,?)"),
  getFile:db.prepare("SELECT * FROM uploads WHERE id=?"),
  addHist:db.prepare("INSERT INTO history(at,uid,name,role,kind,area,text,detail,ip) VALUES(?,?,?,?,?,?,?,?,?)"),
  hist:db.prepare("SELECT * FROM history WHERE id<? ORDER BY id DESC LIMIT ?")
};

/* the whole store is small (about 250 KB), so it is also kept in memory */
const MEM={},REV={};
let REVNO=0;
let SHARED=null;   /* v84: shared data for the online version (shared.js) */
function seed(){
  const code=["data.js","data2.js","store.js"].map(f=>fs.readFileSync(path.join(PUB,"js",f),"utf8")).join("\n;\n")+"\n;globalThis.__dump=storeDump();";
  const ctx=vm.createContext({console});vm.runInContext(code,ctx,{filename:"seed.js"});
  const dump=JSON.parse(JSON.stringify(ctx.__dump));
  db.exec("BEGIN");
  try{for(const [n,v] of Object.entries(dump))q.put.run(n,JSON.stringify(v),1);q.setMeta.run("rev","1");q.setMeta.run("seeded",new Date().toISOString());db.exec("COMMIT");}
  catch(e){db.exec("ROLLBACK");throw e;}
  console.log("Created the first data ("+Object.keys(dump).length+" records).");
}
function load(){
  if(!q.all.all().length)seed();
  for(const r of q.all.all()){MEM[r.name]=JSON.parse(r.json);REV[r.name]=r.rev;}
  REVNO=+(q.meta.get("rev")||{v:1}).v;
  /* records added by later versions of data2.js are created on start */
  const code=["data.js","data2.js","store.js"].map(f=>fs.readFileSync(path.join(PUB,"js",f),"utf8")).join("\n;\n")+"\n;globalThis.__names=STORE_NAMES;";
  const ctx=vm.createContext({console});vm.runInContext(code,ctx);
  const missing=ctx.__names.filter(n=>!(n in MEM));
  if(missing.length){const code2=code.replace("globalThis.__names=STORE_NAMES;","globalThis.__dump=storeDump();");const c2=vm.createContext({console});vm.runInContext(code2,c2);
    missing.forEach(n=>{MEM[n]=JSON.parse(JSON.stringify(c2.__dump[n]));REV[n]=++REVNO;q.put.run(n,JSON.stringify(MEM[n]),REV[n]);});q.setMeta.run("rev",String(REVNO));
    console.log("Added new records:",missing.join(", "));}
}
load();
/* version 2.2: the director gives the final approval on big requests */
function migrateDirector(){
  if(q.meta.get("mig_director"))return;
  const names=new Set(["APPROVALS"]);
  MEM.APPROVALS.forEach(a=>{if(a.status!=="done"&&needsDirector(a,MEM)&&!a.chain.includes("director"))a.chain.push("director");});
  const P=MEM.OFFICE.find(o=>o.okey==="principal");
  if(!MEM.APPROVALS.some(a=>a.type==="hire")){
    MEM.APPROVALS.unshift({id:"AP-"+(MEM.SEQ.AP++),type:"hire",title:"New faculty: R. Karthik (Physics)",by:P.id,chain:["principal","director"],step:1,sla:"3 working days",raised:"Today 09:30",
      data:{kind:"teacher",n:"R. Karthik",subs:["Physics"],qual:"M.Sc, B.Ed",exp:6,basic:46000,joined:"Jan 2027",tet:"CTET",tetTill:"Jun 2030",phone:"",email:"",reason:"Physics load for Classes 9 to 12 is above 32 periods a week"}});
    names.add("SEQ");
  }
  if(!MEM.APPROVALS.some(a=>a.type==="expense")){
    MEM.APPROVALS.unshift({id:"AP-"+(MEM.SEQ.AP++),type:"expense",title:"Smart boards for 4 classrooms · ₹1,20,000",by:(MEM.OFFICE.find(o=>o.okey==="accounts")||P).id,chain:["accounts","principal","director"],step:2,sla:"3 working days",raised:"Yesterday 15:20",
      data:{head:"Smart boards, 4 classrooms",vendor:"EduTech Systems",amount:120000,reason:"Classes 9-A, 10-A, 10-B and 12-A"}});
    names.add("SEQ");
  }
  save([...names]);q.setMeta.run("mig_director",new Date().toISOString());
  console.log("Director approvals set up.");
}
function save(names){
  if(SHARED)SHARED.mark(names);
  db.exec("BEGIN");
  try{REVNO++;names.forEach(n=>{REV[n]=REVNO;q.put.run(n,JSON.stringify(MEM[n]),REVNO);});q.setMeta.run("rev",String(REVNO));db.exec("COMMIT");}
  catch(e){db.exec("ROLLBACK");throw e;}
}

/* ---------------- deleted items (the bin) ---------------- */
/* anything removed from a record is kept here for SYS.binDays days (30 by default), so the admin can put it back */
const NO_BIN=new Set(["SEQ","READ_BY","CERT_SEQ","AUDIT","MSG_LOG","EMAILS","SATT","TODAY_REG","TODAY_REG_AN","STAFF_TODAY","SUBS","SYS","CONSENT","HOMEWORK_DONE"]);
const binQ={add:db.prepare("INSERT INTO bin(at,coll,k,label,item,uid,name) VALUES(?,?,?,?,?,?,?)"),
  list:db.prepare("SELECT id,at,coll,k,label,uid,name,length(item) AS size FROM bin ORDER BY id DESC LIMIT 1000"),
  get:db.prepare("SELECT * FROM bin WHERE id=?"),del:db.prepare("DELETE FROM bin WHERE id=?"),old:db.prepare("DELETE FROM bin WHERE at<?")};
const labelOf=(x,k)=>{if(x&&typeof x==="object"&&!Array.isArray(x)){const nm=x.name||x.n||x.title||x.subject||x.sub||x.note||x.text||"";const id=x.id||x.rc||x.acc||"";return String([id,nm].filter(Boolean).join(" · ")||k||"item").slice(0,160);}return String(k!=null?k+": ":"")+String(JSON.stringify(x)).slice(0,120);};
function toBin(sess,name,a,b){
  if(NO_BIN.has(name)||a==null)return;
  const t=Date.now(),who=sess?whoAmI(sess).name:"server",uid=sess?sess.uid:"";
  const put=(k,x)=>{try{binQ.add.run(t,name,k==null?null:String(k),labelOf(x,k),JSON.stringify(x),uid,who);}catch(e){}};
  if(Array.isArray(a)&&Array.isArray(b)){
    const key=x=>x&&typeof x==="object"?(x.id!=null?"id:"+x.id:x.rc!=null?"rc:"+x.rc:x.acc!=null?"acc:"+x.acc:null):null;
    const keyed=a.some(x=>key(x));
    if(keyed){const have=new Set(b.map(key));a.forEach(x=>{const k=key(x);if(k&&!have.has(k))put(null,x);});return;}
    if(b.length>=a.length)return;
    const left=new Map();b.forEach(x=>{const j=JSON.stringify(x);left.set(j,(left.get(j)||0)+1);});
    let n=a.length-b.length;for(const x of a){if(!n)break;const j=JSON.stringify(x);if(left.get(j)){left.set(j,left.get(j)-1);continue;}put(null,x);n--;}
    return;
  }
  if(a&&typeof a==="object"&&b&&typeof b==="object"&&!Array.isArray(a))
    Object.keys(a).forEach(k=>{if(k in b)return;const x=a[k];if(x==null||x===""||(typeof x==="object"&&!Object.keys(x).length))return;put(k,x);});
}

/* ---------------- passwords and sessions ---------------- */
const DEFAULT_PW={director:"director123",principal:"principal123",teacher:"teacher123",office:"office123",parent:"parent123",student:"student123"};
const hashPw=(pw,salt)=>crypto.scryptSync(String(pw),salt,32).toString("hex");
function checkPw(uid,kind,pw){
  const row=q.pw.get(uid);
  if(row){const h=hashPw(pw,row.salt);return crypto.timingSafeEqual(Buffer.from(h,"hex"),Buffer.from(row.hash,"hex"));}
  const def=DEFAULT_PW[kind]||"";
  return pw.length===def.length&&crypto.timingSafeEqual(Buffer.from(pw),Buffer.from(def));
}
function setPw(uid,pw){const salt=crypto.randomBytes(16).toString("hex"),h=hashPw(pw,salt),at=new Date().toISOString();q.setPw.run(uid,salt,h,at);if(SHARED)SHARED.markPw(uid,salt,h,at);}
const IDLE=24*3600e3; /* longest allowed; the real limit comes from System settings */
const SYSV=()=>MEM.SYS||{};
const famSess=s=>s.role==="student";
const idleOf=s=>Math.min(IDLE,Math.max(5,+(famSess(s)?SYSV().famMins:SYSV().staffMins)||60)*60e3);
/* who may still use the ERP while the admin has it closed for maintenance */
const maintOk=s=>s.role==="principal"||s.role==="director"||(s.role==="office"&&s.okey==="admin");
const NO_PORTAL=["librarian","nurse","accounts"]; /* portals removed: these staff stay on record but have no login */
function findUser(tab,user){
  const u=String(user||"").trim().toUpperCase();
  if(tab==="director")return u==="DIRECTOR"?{role:"director",uid:"director",kind:"director"}:null;
  if(tab==="principal"){const p=MEM.OFFICE.find(o=>o.okey==="principal");return (u==="PRINCIPAL"||u===p.id)?{role:"principal",uid:p.id,kind:"principal"}:null;}
  if(tab==="teacher"){const t=MEM.TEACHERS.find(x=>x.id===u);return t?{role:"teacher",uid:t.id,kind:"teacher"}:null;}
  if(tab==="admin"){const o=MEM.OFFICE.find(x=>x.id===u&&x.okey==="admin");return o?{role:"office",uid:o.id,okey:o.okey,kind:"office"}:null;}
  /* v67: the exam cell login is closed; exam work is a faculty duty now */
  if(tab==="examcell")return MEM.OFFICE.some(x=>x.id===u&&x.okey==="exam")?{noPortal:true}:null;
  if(tab==="office"&&MEM.OFFICE.some(x=>x.id===u&&(NO_PORTAL.includes(x.okey)||x.okey==="exam")))return {noPortal:true};
  if(tab==="office"){const o=MEM.OFFICE.find(x=>x.id===u&&x.okey!=="principal"&&x.okey!=="exam"&&x.okey!=="admin");return o?{role:"office",uid:o.id,okey:o.okey,kind:"office"}:null;}
  if(tab==="family"){const s=MEM.STUDENTS.find(x=>x.id===u);return s?{role:"student",uid:s.id,kind:"family"}:null;}
  return null;
}
/* On Vercel several copies of the server run, each with its own session list. The login cookie also carries a signed
   copy of the login, so a copy that has not seen it yet can recognise it. On a single server (the school's) this is never used. */
const MULTI=!!(process.env.VERCEL||process.env.VV_MULTI);
const SESS_KEY=process.env.VV_SECRET||(MULTI?"vv-demo-"+String(process.env.VERCEL_PROJECT_ID||"vidyaa-vikas")+"-sessions":crypto.randomBytes(32).toString("hex"));
const signLogin=x=>{const b=Buffer.from(JSON.stringify(x)).toString("base64url");return b+"."+crypto.createHmac("sha256",SESS_KEY).update(b).digest("base64url");};
function readSigned(v){const i=String(v||"").lastIndexOf(".");if(i<1)return null;const b=v.slice(0,i),sig=v.slice(i+1);
  const ok=crypto.createHmac("sha256",SESS_KEY).update(b).digest("base64url");
  if(sig.length!==ok.length||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(ok)))return null;
  try{return JSON.parse(Buffer.from(b,"base64url").toString());}catch(e){return null;}}
function sessionOf(req){
  const m=/(?:^|;\s*)vv_sid=([a-f0-9]{64})(?:~([A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+))?/.exec(req.headers.cookie||"");
  if(!m)return null;
  let s=q.sess.get(m[1]);
  if(!s&&MULTI&&m[2]){const x=readSigned(m[2]);
    if(x&&x.t===m[1]&&Date.now()-x.c<IDLE&&!LOCKS.has(x.r==="student"?x.u+(x.p?":parent":":student"):x.u)){
      const t=Date.now();q.newSess.run(m[1],x.u,x.r,x.o||null,x.p?1:0,x.c,t);s=q.sess.get(m[1]);}}
  if(!s)return null;
  const t=Date.now();
  if(t-s.seen>idleOf(s)){q.delSess.run(m[1]);return null;}
  if(SYSV().maint&&!maintOk(s)){q.delSess.run(m[1]);return null;}
  if(s.role==="office"&&NO_PORTAL.includes(s.okey)){q.delSess.run(m[1]);return null;}
  if(t-s.seen>60e3)q.touch.run(t,m[1]);
  s.parent=!!s.parent;
  return s;
}
setInterval(()=>q.oldSess.run(Date.now()-IDLE),3600e3).unref();
migrateDirector();
/* v67: the exam cell login is closed; someone must hold the Exam work duty. Once: give it to the exam timetable in-charge. */
(function migrateExamWork(){
  if(q.meta.get("mig_examwork"))return;
  const T=MEM.TEACHERS||[];
  if(!T.some(t=>(t.duties||{}).ew)){const t=T.find(x=>!x.left&&(x.duties||{}).et)||T.find(x=>!x.left&&!x.ct);
    if(t){t.duties={...(t.duties||{}),ew:true};save(["TEACHERS"]);console.log("Exam work duty given to "+t.id+" "+t.n);}}
  q.setMeta.run("mig_examwork",new Date().toISOString());
})();
/* v69: free SMS to parents through the school's own phones */
const SMS=require("./sms.js")({db,q,MEM,save});
const QPAI=require("./qpai.js");
SHARED=require("./shared.js")({MEM,REV,getRevno:()=>REVNO,setRevno:v=>{REVNO=v;},q});
if(SHARED)console.log("Shared data store: on");
const BRAIN=require("./aibrain.js");BRAIN.use({get:k=>(q.meta.get(k)||{}).v,set:(k,v)=>{q.setMeta.run(k,v);if(SHARED)SHARED.markMeta(k,v);}});
const VOICE=require("./voice.js")({db,MEM});
const BOOKS=require("./qpbooks.js")({db});
/* the admin login: one office record with okey "admin" (data entry, data security, corrections) */
(function migrateAdmin(){
  if(MEM.OFFICE.some(o=>o.okey==="admin"))return;
  const ids=new Set([...MEM.TEACHERS,...MEM.OFFICE].map(x=>x.id));let id="EMP-200";for(let n=200;ids.has(id);n++)id="EMP-"+String(n+1).padStart(3,"0");
  MEM.OFFICE.push({id,n:"Vijay Kumar",okey:"admin",qual:"B.Sc Computer Science",joined:"Jun 2021",basic:32000,police:"Jun 2021",phone:"+91 98450 10200",email:"admin@school.edu.in"});
  save(["OFFICE"]);console.log("Admin login added: "+id);
})();
/* hostel: a warden login, rooms in a boys' and a girls' block, and some students from classes 6 to 12 who stay there */
(function migrateHostel(){
  const H=MEM.HSTL;if(!H)return;let changed=[];
  if(!MEM.OFFICE.some(o=>o.okey==="warden")){
    const ids=new Set([...MEM.TEACHERS,...MEM.OFFICE,...(MEM.WORKERS||[])].map(x=>x.id));let n=260;while(ids.has("EMP-"+n))n++;
    MEM.OFFICE.push({id:"EMP-"+n,n:"Kavitha Raman",okey:"warden",qual:"M.A, B.Ed",joined:"Jun 2019",basic:30000,police:"Jun 2023",phone:"+91 98450 10260",email:"warden@school.edu.in"});
    if(MEM.LEAVE_BAL)MEM.LEAVE_BAL["EMP-"+n]={CL:12,SL:12,EL:0};changed.push("OFFICE");
  }
  if(!H.rooms.length){
    ["B","G"].forEach(b=>{for(let i=1;i<=8;i++)H.rooms.push({id:b+"-"+(100+i),block:b,beds:4});});
    const pick=MEM.STUDENTS.filter(s=>{const g=parseInt(s.cls,10);return g>=6&&!s.rte;}).filter((s,i)=>i%6===0).slice(0,40);
    const free={B:H.rooms.filter(r=>r.block==="B").flatMap(r=>[...Array(r.beds)].map((_,b)=>[r.id,b])),G:H.rooms.filter(r=>r.block==="G").flatMap(r=>[...Array(r.beds)].map((_,b)=>[r.id,b]))};
    pick.forEach((s,i)=>{s.hostel=true;s.route=null;s.stop=null;if(i%9===8)return; /* a few wait for a room */
      const spot=free[s.gender==="F"?"G":"B"].shift();if(spot)H.stay[s.id]={room:spot[0],bed:spot[1],since:"Jun 2026"};});
    const w=MEM.OFFICE.find(o=>o.okey==="warden");H.phone=w?w.phone:"";
    changed.push("HSTL","STUDENTS");
  }
  if(MEM.FEE_PLAN&&MEM.FEE_PLAN.hostel==null){MEM.FEE_PLAN.hostel=24000;changed.push("FEE_PLAN");}
  if(changed.length){save([...new Set(changed)]);console.log("Hostel set up: warden login, rooms and hostel students.");}
})();
/* the principal's signature: start with the one the school gave (public/img/principal-sign.png) */
(function migrateSign(){if(!MEM.SIGNS||MEM.SIGNS.principal)return;const f=path.join(PUB,"img","principal-sign.png");
  if(!fs.existsSync(f))return;MEM.SIGNS.principal="data:image/png;base64,"+fs.readFileSync(f).toString("base64");MEM.SIGNS.at=new Date().toISOString();MEM.SIGNS.by="School";save(["SIGNS"]);console.log("Principal's signature added.");})();
/* the default session timer is now 1 hour for everyone (the admin can change it in System settings) */
(function migrateSession(){if(q.meta.get("sess60")||!MEM.SYS)return;
  if(+MEM.SYS.staffMins===480){MEM.SYS.staffMins=60;save(["SYS"]);console.log("Session timer: staff now signed out after 1 hour without use.");}
  q.setMeta.run("sess60",new Date().toISOString());})();
/* P.E.T: two physical education teachers who take the Games periods */
(function migratePET(){
  const PE="Physical Education";if(MEM.TEACHERS.some(t=>(t.subs||[]).includes(PE)))return;
  const nums=[...MEM.TEACHERS,...MEM.OFFICE].map(x=>+String(x.id).split("-")[1]||0).filter(x=>x<400);let n=Math.max(0,...nums);
  const mk=(name,qual,exp,phone)=>({id:"EMP-"+String(++n).padStart(3,"0"),n:name,subs:[PE],ct:null,exp,qual,tet:"—",tetTill:"—",joined:"Jun 2018",basic:36000,police:"Jun 2024",train:20,kind:"teacher",sec:[],duties:{tt:false,et:false,obs:false},phone,email:"",addr:"",emName:"",emPhone:""});
  const pets=[mk("K. Murugan","B.P.Ed",9,"+91 98450 10301"),mk("Revathi Shankar","M.P.Ed",6,"+91 98450 10302")];
  MEM.TEACHERS.push(...pets);pets.forEach(t=>{MEM.LEAVE_BAL[t.id]={CL:12,SL:12,EL:0};});
  const G=MEM.GRID,cls=Object.keys(G).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const younger=c=>c.startsWith("UKG")||parseInt(c,10)<=6;
  const busy=(t,d,p)=>cls.some(o=>G[o][d]&&G[o][d][p]&&G[o][d][p].t===t);
  cls.forEach(c=>{const mine=younger(c)?pets[0]:pets[1],other=younger(c)?pets[1]:pets[0];MEM.ASSIGN[c+"|"+PE]=mine.id;
    Object.entries(G[c]).forEach(([d,day])=>Object.entries(day).forEach(([p,cell])=>{if(cell&&cell.sub==="Games"){cell.t=!busy(mine.id,d,p)?mine.id:!busy(other.id,d,p)?other.id:null;}}));});
  pets.forEach(t=>{t.sec=cls.filter(c=>MEM.ASSIGN[c+"|"+PE]===t.id);});
  save(["TEACHERS","LEAVE_BAL","ASSIGN","GRID"]);console.log("P.E.T added: "+pets.map(t=>t.id+" "+t.n).join(", "));
})();
/* account locks, kept beside the passwords (not in the shared records) */
const LOCKS=new Set(JSON.parse((q.meta.get("locks")||{v:"[]"}).v));
const saveLocks=()=>q.setMeta.run("locks",JSON.stringify([...LOCKS]));
const BACKUPS=path.join(DATA,"backups");
function accounts(){
  const pwRows=new Map(db.prepare("SELECT uid,changed FROM passwords").all().map(r=>[r.uid,r.changed]));
  const live=new Map();db.prepare("SELECT uid,role,parent,seen FROM sessions").all().forEach(r=>{const k=r.role==="student"?r.uid+(r.parent?":parent":":student"):r.uid;const x=live.get(k)||{n:0,seen:0};x.n++;x.seen=Math.max(x.seen,r.seen);live.set(k,x);});
  const row=(key,uid,name,kind,who,extra)=>({key,uid,name,kind,who,pw:pwRows.has(key)?"changed "+String(pwRows.get(key)||"").slice(0,10):"demo password",locked:LOCKS.has(key),sessions:(live.get(key)||{}).n||0,seen:(live.get(key)||{}).seen||0,...extra});
  const out=[];
  out.push(row("director","director","Director","director","Director",{protect:true}));
  MEM.OFFICE.filter(o=>!NO_PORTAL.includes(o.okey)).forEach(o=>out.push(row(o.id,o.id,o.n,o.okey==="principal"?"principal":"office",o.okey==="principal"?"Principal":(OFFICE_TITLE[o.okey]||"Office"),{protect:o.okey==="admin"})));
  MEM.TEACHERS.forEach(t=>out.push(row(t.id,t.id,t.n,"teacher","Faculty",{})));
  MEM.STUDENTS.forEach(st=>{out.push(row(st.id+":parent",st.id,st.father||st.name+"'s parent","parent","Parent of "+st.name+" · "+st.cls,{}));out.push(row(st.id+":student",st.id,st.name,"student","Student · "+st.cls,{}));});
  return out;
}
function accountOf(key){return accounts().find(a=>a.key===key);}
const FAILS=new Map();
function tooMany(ip){const f=FAILS.get(ip);if(!f)return false;if(Date.now()-f.t>10*60e3){FAILS.delete(ip);return false;}return f.n>=8;}
function failed(ip){const f=FAILS.get(ip)||{n:0,t:Date.now()};f.n++;FAILS.set(ip,f);}

/* ---------------- http helpers ---------------- */
const TYPES={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".webp":"image/webp",".jpg":"image/jpeg",".svg":"image/svg+xml",".ico":"image/x-icon",".json":"application/json",".webmanifest":"application/manifest+json",".mjs":"text/javascript; charset=utf-8"};
const CSP="default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
function headers(extra){return Object.assign({"X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin","X-Frame-Options":"DENY","Content-Security-Policy":CSP,"Cache-Control":"no-store"},extra);}
function json(res,code,obj,extra){const b=JSON.stringify(obj);res.writeHead(code,headers(Object.assign({"Content-Type":"application/json; charset=utf-8"},extra)));res.end(b);}
function body(req,limit){
  return new Promise((ok,no)=>{let n=0;const parts=[];
    req.on("data",c=>{n+=c.length;if(n>limit){no(Object.assign(new Error("Too large"),{code:413}));req.destroy();return;}parts.push(c);});
    req.on("end",()=>{try{ok(n?JSON.parse(Buffer.concat(parts).toString("utf8")):{});}catch(e){no(Object.assign(new Error("Bad JSON"),{code:400}));}});
    req.on("error",no);});
}
function serveStatic(req,res,url){
  let p=decodeURIComponent(url.pathname);
  if(p==="/examcell/"||p==="/admin/"){res.writeHead(302,headers({Location:p.slice(0,-1)}));res.end();return;}
  if(p==="/"||p==="/examcell"||p==="/admin")p="/index.html";
  const file=path.normalize(path.join(PUB,p));
  if(!file.startsWith(PUB+path.sep)){res.writeHead(403,headers());res.end();return;}
  fs.stat(file,(err,st)=>{
    if(err||!st.isFile()){res.writeHead(404,headers({"Content-Type":"text/plain"}));res.end("Not found");return;}
    res.writeHead(200,headers({"Content-Type":TYPES[path.extname(file).toLowerCase()]||"application/octet-stream","Content-Length":st.size,"Cache-Control":"no-cache"}));
    if(req.method==="HEAD"){res.end();return;}
    fs.createReadStream(file).pipe(res);
  });
}
const nowText=()=>{const d=new Date();return d.toLocaleDateString("en-IN",{day:"numeric",month:"short"})+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");};

/* state for one session: every record, cut down to what this login may see */
function stateFor(sess,names){
  const out={};
  for(const n of names)out[n]=redact(n,MEM[n],sess,MEM);
  return out;
}
function extrasFor(sess){
  if(sess.role!=="student")return {};
  /* class rank is worked out here, so a family never receives other children's marks */
  const me=MEM.STUDENTS.find(s=>s.id===sess.uid);if(!me)return {};
  const fam=MEM.STUDENTS.filter(s=>s.fam===me.fam),ranks={},sizes={};
  const t1=s=>{const subs=Object.keys((MEM.MARKS[s.id]||{}).UT1||{});if(!subs.length)return 0;return subs.reduce((a,x)=>a+((MEM.MARKS[s.id].UT1[x]||0)+(MEM.MARKS[s.id].HY[x]||0)),0)/subs.length;};
  fam.forEach(k=>{const cls=MEM.STUDENTS.filter(s=>s.cls===k.cls).sort((a,b)=>t1(b)-t1(a));ranks[k.id]=cls.findIndex(s=>s.id===k.id)+1;sizes[k.id]=cls.length;});
  return {ranks,sizes};
}
function whoAmI(sess){
  let user=null;
  if(sess.role==="director")user={id:"director",n:"Director",okey:"director"};
  else if(sess.role==="principal"||sess.role==="office")user=MEM.OFFICE.find(o=>o.id===sess.uid);
  else if(sess.role==="teacher")user=MEM.TEACHERS.find(t=>t.id===sess.uid);
  else user=MEM.STUDENTS.find(s=>s.id===sess.uid);
  return {role:sess.role,uid:sess.uid,okey:sess.okey||null,parent:!!sess.parent,name:user?(user.n||user.name):sess.uid};
}

/* ---------------- history: who did what, and when ----------------
   Written by the server only, so it can't be edited from a browser.
   The director reads it in History. */
const OFFICE_TITLE={front:"Reception",accounts:"Accountant",exam:"Exam coordinator",hr:"HR",librarian:"Librarian",transport:"Transport head",gate:"Gate security",nurse:"Nurse",stores:"Stores",warden:"Hostel warden",admin:"Admin"};
function roleOf(sess){if(!sess)return "";if(sess.role==="director")return "Director";if(sess.role==="principal")return "Principal";if(sess.role==="office")return OFFICE_TITLE[sess.okey]||"Office";if(sess.role==="teacher")return "Faculty";return sess.parent?"Parent":"Student";}
const AREA={TEACHERS:"Staff",OFFICE:"Staff",STUDENTS:"Students",BOARDS:"Boards",GRID:"Timetable",ASSIGN:"Subject allotment",SUBS:"Substitution",SUBS_AUTO:"Substitution",STAFF_TODAY:"Staff attendance",
  TODAY_REG:"Attendance FN",TODAY_REG_AN:"Attendance AN",HOMEWORK:"Homework",DIARY:"Class diary",SYLLABUS:"Syllabus",EXAMS:"Exams",MARKS:"Marks",LOCK:"Marks lock",REMARKS:"Report card remarks",PUBLISHED:"Results",
  CONCESSIONS:"Fee concessions",PAYMENTS:"Fee payments",PREV_DUES:"Arrears",REMINDERS:"Fee reminders",AUTOPAY:"Autopay",EXPENSES:"Expenses",FUNNEL:"Admissions",SEATS:"Admissions",ENQUIRIES:"Enquiries",APPLICATIONS:"Applications",
  CERTS:"Certificates",WINS:"Victory posts",ACHIEVE:"Sports achievements",FEEDBACK:"Student feedback",ASSESS:"Student records",SECTIONS:"Classes and sections",PROMO:"Year-end promotion",PTM_ATT:"Parent meeting attendance",ALUMNI:"Alumni",OD_FORMS:"On-duty forms",TC_REQ:"Transfer certificates",NOTICES:"Circulars",AUTO_RULES:"Auto messages",EVENTS:"Events",CONSENT:"Consent forms",PTM:"Parent meetings",PTM_MEET:"Parent meetings",CHATS:"Parent chat",
  ROUTES:"Transport",BOARDED:"Bus boarding",VISITORS:"Gate visitors",EARLY:"Early leave",HANDOVERS:"Child pickup",HEALTH:"Health",INCIDENTS:"Incidents",COUNSEL:"Counselling",LEAVE_BAL:"Leave",LEAVE_HISTORY:"Leave",
  ROSTER:"Duty roster",BOOKS:"Library",ISSUES:"Library",STOCK:"Stores",PURCHASES:"Purchases",TICKETS:"Help desk",BOOKINGS:"Room booking",HOSTEL:"Hostel",APPROVALS:"Approvals",MODULES:"Settings",CHECKLIST:"Checklist",
  ASSEMBLY:"Assembly",CAL:"Calendar",QP:"Question papers",QPAPERS:"Question papers",QEXAMS:"Exam names",MEETINGS:"Meetings",DATAREQ:"Data requests",EXAM_TT:"Exam timetable",WORK_HANDOVERS:"Work handover",OTHER_WORKS:"Other works",OBSERVATIONS:"Observation",
  WORKERS:"Support staff",SATT:"Staff attendance",SATT_MONTH:"Staff attendance",PAYRUNS:"Salary",PAYPLAN:"Salary plan",DIR_TASKS:"Director tasks",TBILLS:"Transport bills",FEE_PLAN:"Fee structure",SYS:"System settings",OLDDATA:"Old records",HSTL:"Hostel",GATELOG:"Gate register",GATE_REPORTS:"Gate register",TEAMS:"Teams",SPORT_ITEMS:"Sports items",SIGNS:"Principal's signature",SBILLS:"Sports bills",
  BUS_PAPERS:"Bus papers",VOUCHERS:"Transport vouchers",MESS:"Mess",FEE_REMIND_LOG:"Fee reminders",MAIL_SETUP:"Settings",MSG_LOG:"Messages",EMAILS:"Email"};
const QUIET=new Set(["SEQ","READ_BY","CERT_SEQ","AUDIT","MSG_LOG","EMAILS"]);
function hist(sess,kind,area,text,detail,ip,nameOverride){
  try{q.addHist.run(Date.now(),sess?sess.uid:"",nameOverride||(sess?whoAmI(sess).name:""),roleOf(sess),kind,area||"",String(text||"").slice(0,600),detail?JSON.stringify(detail).slice(0,4000):"",ip||"");}
  catch(e){console.error("history:",e.message);}
}
function describe(name,b,a){
  const area=AREA[name]||name.toLowerCase().replace(/_/g," ");
  let add=0,chg=0,del=0;
  if(Array.isArray(b)&&Array.isArray(a)&&!(a.concat(b).some(x=>x&&typeof x==="object"&&"id" in x))){
    const bs=new Map();b.forEach(x=>{const k=JSON.stringify(x);bs.set(k,(bs.get(k)||0)+1);});
    a.forEach(x=>{const k=JSON.stringify(x);if(bs.get(k))bs.set(k,bs.get(k)-1);else add++;});
    del=[...bs.values()].reduce((s,n)=>s+n,0);
  }else changed(b,a).forEach(c=>{if(!c.b)add++;else if(!c.a)del++;else chg++;});
  const bits=[add?add+" added":"",chg?chg+" changed":"",del?del+" removed":""].filter(Boolean);
  return {area,text:area+(bits.length?": "+bits.join(", "):" updated")};
}

/* ---------------- email: the school's mail account ----------------
   The account (with its password) is kept in the meta table on this computer only. MAIL_SETUP, which every
   staff browser receives, holds no password. Emails waiting in the outbox are sent every 30 seconds. */
const mailCfg=()=>{try{return JSON.parse((q.meta.get("smtp")||{v:"null"}).v);}catch(e){return null;}};
const mailReady=()=>{const c=mailCfg();return !!(c&&c.host&&c.from&&(c.pass||!c.user));};
const stamp=()=>"Sent "+nowText();
let OUTBOX_BUSY=false;
async function flushOutbox(){
  if(OUTBOX_BUSY||!mailReady())return;
  if(!(MEM.EMAILS||[]).some(e=>e.status==="Ready to send"))return;
  OUTBOX_BUSY=true;const cfg=mailCfg();
  try{
    /* oldest first; up to 300 in one go, the rest on the next round */
    for(let round=0;round<15;round++){
      const todo=(MEM.EMAILS||[]).filter(e=>e.status==="Ready to send").reverse().slice(0,20);
      if(!todo.length)break;
      for(const e of todo){
        try{if(!okAddr(String(e.addr||"")))throw new Error("no email address on record");await sendMail(cfg,{to:e.addr,toName:e.toName,subject:e.subject,text:e.body});e.status=stamp();}
        catch(err){e.status="Not sent: "+String(err.message||err).slice(0,140);}
      }
      save(["EMAILS"]);
    }
  }finally{OUTBOX_BUSY=false;}
}
if(!process.env.VERCEL)setInterval(()=>flushOutbox().catch(e=>console.error("outbox:",e.message)),30e3).unref();
/* housekeeping every hour: empty the bin and old backups after the set days, and make the daily backup */
function makeBackup(){fs.mkdirSync(BACKUPS,{recursive:true});const d=new Date(),pad=n=>String(n).padStart(2,"0");
  const f="erp-"+d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"-"+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds())+".db";
  db.exec("VACUUM INTO '"+path.join(BACKUPS,f).replace(/'/g,"''")+"'");return f;}
/* ---------------- gate register: a month's register is kept and sent to HR, then entries older than 30 days are deleted ---------------- */
const GR_COLS=[["date","Date"],["kind","Type"],["name","Visitor"],["count","People"],["meet","To meet"],["vno","Vehicle no."],["vtype","Vehicle type"],["driver","Driver"],["phone","Phone"],["purpose","Purpose"],["kids","Students on bus"],["in","In"],["out","Out"],["by","Entered by"],["outBy","Out by"]];
const KIND_T={visitor:"Visitor",vehicle:"Vehicle",bus:"School bus"};
const grQ={get:db.prepare("SELECT * FROM gate_reports WHERE month=?"),put:db.prepare("INSERT OR REPLACE INTO gate_reports(month,made,count,rows) VALUES(?,?,?,?)")};
const monthName=ym=>{const [y,m]=ym.split("-").map(Number);return new Date(y,m-1,1).toLocaleDateString("en-IN",{month:"long",year:"numeric"});};
const ymOf=d=>{const x=new Date(d);return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0");};
function gateArchive(now=Date.now()){
  const L=MEM.GATELOG||[];if(!MEM.GATE_REPORTS)return;const cur=ymOf(now),changed=new Set();
  const months=[...new Set(L.map(x=>String(x.date||"").slice(0,7)).filter(m=>/^\d{4}-\d{2}$/.test(m)&&m<cur))];
  for(const m of months){
    if(grQ.get.get(m))continue;
    const rows=L.filter(x=>String(x.date).startsWith(m)).sort((a,b)=>(a.date+a.in).localeCompare(b.date+b.in));
    const made=new Date(now).toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
    grQ.put.run(m,made,rows.length,JSON.stringify(rows));
    MEM.GATE_REPORTS=MEM.GATE_REPORTS.filter(r=>r.month!==m);MEM.GATE_REPORTS.push({month:m,name:monthName(m),count:rows.length,made,visitors:rows.filter(x=>x.kind==="visitor").length,vehicles:rows.filter(x=>x.kind==="vehicle").length,buses:rows.filter(x=>x.kind==="bus").length});
    MEM.GATE_REPORTS.sort((a,b)=>b.month.localeCompare(a.month));changed.add("GATE_REPORTS");
    /* tell HR (and the principal) that the month's register is ready to print */
    const seq=MEM.SEQ;[...MEM.OFFICE.filter(o=>o.okey==="hr"),MEM.OFFICE.find(o=>o.okey==="principal")].filter(Boolean).forEach(o=>{seq.GEN=(seq.GEN||1)+1;
      MEM.EMAILS.unshift({id:"EM-"+seq.GEN,to:o.id,toName:o.n,addr:o.email||"",subject:"Gate register for "+monthName(m)+" is ready",body:`The gate register for ${monthName(m)} (${rows.length} entries) is ready. Open Gate registers in the ERP to download or print it.`,at:made,from:"ERP",status:mailReady()&&o.email?"Ready to send":"In outbox"});});
    changed.add("EMAILS");changed.add("SEQ");
    hist(null,"security","Gate register","Kept the gate register for "+monthName(m)+" ("+rows.length+" entries) and sent it to HR",null,"server","Server");
  }
  /* delete entries older than 30 days, but only once their month has been kept */
  const cut=new Date(now-30*864e5).toISOString().slice(0,10);
  const old=L.filter(x=>String(x.date)<cut&&grQ.get.get(String(x.date).slice(0,7)));
  if(old.length){MEM.GATELOG=L.filter(x=>!old.includes(x));changed.add("GATELOG");hist(null,"security","Gate register","Deleted "+old.length+" gate entries older than 30 days (kept in the monthly register)",null,"server","Server");}
  if(changed.size)save([...changed]);
  return {kept:months.length,deleted:old.length};
}
/* ---------------- salary on autopilot (v49) ----------------
   Every hour: work out last month's salary from the attendance and the salary plan, keep it up to date while it is open,
   and on the set day send it to the director when every check passes. The accountant is told only when something needs a person. */
const PAYX=require("../public/js/payroll.js");
function staffMail(o,subject,body,made){const seq=MEM.SEQ;seq.GEN=(seq.GEN||1)+1;
  MEM.EMAILS.unshift({id:"EM-"+seq.GEN,to:o.id,toName:o.n,addr:o.email||"",subject,body,at:made,from:"ERP",status:mailReady()&&o.email?"Ready to send":"In outbox"});}
function autoPayroll(now=Date.now()){
  if(!MEM.PAYRUNS||!MEM.PAYPLAN)return null;
  const set=PAYX.paySet(MEM.PAYPLAN),d=new Date(now),ym=ymOf(new Date(d.getFullYear(),d.getMonth()-1,15).getTime());
  const made=d.toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
  const inr=n=>"₹"+Math.round(n).toLocaleString("en-IN"),changed=new Set(),accs=MEM.OFFICE.filter(o=>o.okey==="accounts"&&!o.left);
  let R=MEM.PAYRUNS[ym];const did=[];
  if(!R){
    if(!set.autoPrep)return null;
    const rows=PAYX.buildPayRows(ym,MEM);if(!rows.length)return null;
    R=MEM.PAYRUNS[ym]={ym,days:PAYX.daysIn(ym),status:"draft",rows,by:"ERP",at:made,auto:true,autoAt:made};changed.add("PAYRUNS");
    const net=rows.reduce((n,r)=>n+r.net,0);did.push("prepared");
    accs.forEach(o=>staffMail(o,"Salary for "+monthName(ym)+" is worked out",`The ERP worked out the salary for ${monthName(ym)} from the staff attendance: ${rows.length} staff, net pay ${inr(net)}. Advances and monthly deductions from the salary plan are already in.\n\n`+(set.autoSend?`If every check passes it goes to the director on day ${set.sendDay} by itself. Open Salary in the ERP to look at it or send it now.`:"Open Salary in the ERP and send it to the director."),made));
    changed.add("EMAILS");changed.add("SEQ");
    hist(null,"money","Salary","Worked out the salary for "+monthName(ym)+" automatically ("+rows.length+" staff)",null,"server","ERP");
  }else if(R.status==="draft"||R.status==="sent"){
    const rows=PAYX.buildPayRows(ym,MEM);
    if(JSON.stringify(rows)!==JSON.stringify(R.rows)){R.rows=rows;R.autoAt=made;changed.add("PAYRUNS");did.push("updated");}
  }
  if(R&&(R.status==="draft"||R.status==="sent")&&set.autoSend&&!R.hold&&d.getDate()>=+set.sendDay&&!(R.note&&/^Director/.test(R.note))
     &&!(MEM.APPROVALS||[]).some(a=>a.type==="payroll"&&a.status!=="done"&&(a.data||{}).ym===ym)){
    const cs=PAYX.payChecks(ym,R.rows,MEM.PAYRUNS),stop=PAYX.payStops(cs);
    if(!stop.length&&R.rows.length){
      const p=PAYX.lastReleased(ym,MEM.PAYRUNS),pn=p?(MEM.PAYRUNS[p].rows||[]).reduce((n,r)=>n+(+r.net||0),0):0,net=R.rows.reduce((n,r)=>n+r.net,0);
      const seq=MEM.SEQ;seq.AP=(seq.AP||300)+1;const id="AP-"+(seq.AP-1);
      const info=cs.filter(c=>c.tone==="info").map(c=>c.title+": "+c.list.slice(0,5).map(x=>x.n).join(", ")+(c.list.length>5?" and "+(c.list.length-5)+" more":""));
      MEM.APPROVALS.unshift({id,type:"payroll",title:"Salary for "+monthName(ym),by:(accs[0]||{}).id||"ERP",chain:["director"],step:0,sla:"2 working days",raised:"Today "+d.toTimeString().slice(0,5),auto:true,
        data:{ym,n:R.rows.length,net,gross:R.rows.reduce((n,r)=>n+r.gross,0),lop:R.rows.reduce((n,r)=>n+(+r.lop||0),0),prev:p||"",prevNet:pn,auto:true,notes:info}});
      R.status="approval";R.reqAt=made;R.reqBy="ERP (automatic, all checks passed)";R.note="";
      ["PAYRUNS","APPROVALS","SEQ"].forEach(n=>changed.add(n));did.push("sent");
      const dir=MEM.OFFICE.find(o=>o.okey==="director")||{id:"director",n:"Director"};
      staffMail(dir,"Salary for "+monthName(ym)+" is waiting for your approval",`${R.rows.length} staff, net pay ${inr(net)}${p?" ("+monthName(p)+": "+inr(pn)+")":""}. Every check passed. Open Decisions in the ERP to approve it.`,made);
      accs.forEach(o=>staffMail(o,"Salary for "+monthName(ym)+" sent to the director",`Every check passed, so the ERP sent the ${monthName(ym)} salary (${inr(net)}) to the director. When it is approved, pay the staff and tap Mark as paid.`,made));
      changed.add("EMAILS");
      hist(null,"money","Salary","Sent the "+monthName(ym)+" salary to the director automatically (all checks passed)",null,"server","ERP");
    }else{
      const sig=stop.map(c=>c.id+":"+c.list.map(x=>x.id).join(",")).join("|");
      if(R.warnSig!==sig){R.warnSig=sig;changed.add("PAYRUNS");
        accs.forEach(o=>staffMail(o,"Salary for "+monthName(ym)+" needs a look",`The ERP did not send the ${monthName(ym)} salary to the director because:\n`+stop.map(c=>"• "+c.title+": "+c.list.slice(0,6).map(x=>x.n).join(", ")).join("\n")+`\n\nOpen Salary in the ERP, fix it, and send it.`,made));
        changed.add("EMAILS");changed.add("SEQ");did.push("held");}
    }
  }
  if(changed.size)save([...changed]);
  return {ym,did};
}
let AUTO_PAY_AT=0;
function autoPayrollSoon(){if(Date.now()-AUTO_PAY_AT<10*60e3)return;AUTO_PAY_AT=Date.now();try{autoPayroll();}catch(e){console.error("salary autopilot:",e.message);}}
function grCsv(rows){const q=v=>{const s=String(v==null?"":v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  return "\ufeff"+[GR_COLS.map(c=>c[1]).join(","),...rows.map(r=>GR_COLS.map(([k])=>q(k==="kind"?KIND_T[r.kind]||r.kind:r[k])).join(","))].join("\r\n");}
function housekeep(){
  try{gateArchive();}catch(e){console.error("gate register:",e.message);}
  /* salary autopilot off: money features removed (16 Dec 2026) */
  const S=SYSV(),day=864e5,now=Date.now();
  try{const n=binQ.old.run(now-Math.max(1,+S.binDays||30)*day).changes;if(n)hist(null,"security","Deleted items","Emptied "+n+" item(s) older than "+(+S.binDays||30)+" days from the bin",null,"server","Server");}catch(e){}
  let files=[];try{files=fs.readdirSync(BACKUPS).filter(f=>/^erp-[\d-]+\.db$/.test(f)).map(f=>({f,at:fs.statSync(path.join(BACKUPS,f)).mtimeMs})).sort((a,b)=>b.at-a.at);}catch(e){}
  if(S.autoBak!==false&&(!files.length||now-files[0].at>day)){try{const f=makeBackup();files.unshift({f,at:now});hist(null,"security","Backup","Made the daily backup "+f,null,"server","Server");}catch(e){console.error("backup:",e.message);}}
  const old=files.slice(3).filter(x=>now-x.at>Math.max(1,+S.bakDays||30)*day);
  old.forEach(x=>{try{fs.unlinkSync(path.join(BACKUPS,x.f));}catch(e){}});
  if(old.length)hist(null,"security","Backup","Deleted "+old.length+" backup(s) older than "+(+S.bakDays||30)+" days (the newest 3 are always kept)",null,"server","Server");
}
if(!process.env.VERCEL){setTimeout(housekeep,20e3).unref();setInterval(housekeep,3600e3).unref();}
const loginWhere=s=>{
  if(MEM.TEACHERS.some(t=>t.id===s.id))return {page:"/",tab:"Faculty"};
  if(s.okey==="exam")return {page:"/examcell",tab:"Exam work"};
  if(s.okey==="admin")return {page:"/admin",tab:"Admin"};
  if(s.okey==="principal")return {page:"/",tab:"Principal"};
  return {page:"/",tab:"Office staff"};
};
const newPassword=()=>{const abc="abcdefghjkmnpqrstuvwxyz",dig="23456789";let pw="";for(let i=0;i<5;i++)pw+=abc[crypto.randomInt(abc.length)];for(let i=0;i<3;i++)pw+=dig[crypto.randomInt(dig.length)];return pw;};

/* ---------------- API ---------------- */
async function api(req,res,url){
  const ip=req.socket.remoteAddress||"?";
  const route=req.method+" "+url.pathname;
  if(req.method==="POST"&&req.headers["x-requested-with"]!=="vv"){json(res,403,{error:"Missing request header."});return;}

  if(route==="POST /api/login"){
    if(tooMany(ip)){json(res,429,{error:"Too many wrong tries. Wait 10 minutes and try again."});return;}
    const b=await body(req,4096);
    const u0=findUser(b.tab,b.user),pw=String(b.password||"");
    if(u0&&u0.noPortal){json(res,403,{error:"This portal has been removed. Ask the admin."});return;}
    const u=u0;
    let ok=false,parent=false;
    if(u){
      if(u.kind==="family"){
        if(checkPw(u.uid+":parent","parent",pw)){ok=true;parent=true;}
        else if(checkPw(u.uid+":student","student",pw))ok=true;
      }else ok=checkPw(u.uid,u.kind,pw);
    }
    const lockKey=u?(u.kind==="family"?u.uid+(parent?":parent":":student"):u.uid):"";
    if(ok&&SYSV().maint&&!maintOk(u)){json(res,503,{error:SYSV().maintMsg||"The ERP is closed for maintenance for a short while. Please try again later."});return;}
    if(ok&&u.kind==="family"&&(parent?SYSV().parentLogin===false:SYSV().studentLogin===false)){json(res,403,{error:(parent?"Parent":"Student")+" logins are switched off by the school for now."});return;}
    if(ok&&LOCKS.has(lockKey)){hist(null,"blocked","Login","Login refused: account is locked ("+lockKey+")",null,ip,String(b.user||"?").slice(0,40));json(res,403,{error:"This login is locked. Ask the school office."});return;}
    if(!ok){failed(ip);hist(null,"failed","Login","Wrong ID or password for "+String(b.user||"").slice(0,40)+" ("+String(b.tab||"")+" tab)",null,ip,String(b.user||"?").slice(0,40));json(res,401,{error:"wrong"});return;}
    FAILS.delete(ip);
    const token=crypto.randomBytes(32).toString("hex"),t=Date.now();
    q.newSess.run(token,u.uid,u.role,u.okey||null,parent?1:0,t,t);
    const sess={token,uid:u.uid,role:u.role,okey:u.okey||null,parent};
    hist(sess,"login","Login","Logged in",null,ip);
    const ck=MULTI?token+"~"+signLogin({t:token,u:u.uid,r:u.role,o:u.okey||null,p:parent?1:0,c:t}):token;
    json(res,200,{me:whoAmI(sess)},{"Set-Cookie":`vv_sid=${ck}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${IDLE/1000}${MULTI?"; Secure":""}`});
    return;
  }
  const sess=sessionOf(req);
  if(!sess&&route==="GET /api/me"){json(res,200,{me:null});return;}
  if(!sess){json(res,401,{error:"Please log in again."});return;}
  /* a tab that belongs to a different login than the one this browser now holds (logged in again in another tab) */
  {const want=String(req.headers["x-vv-who"]||"");
    if(want){const have=sess.role==="director"?"director":sess.role+":"+sess.uid+(sess.role==="student"&&sess.parent?":p":"");
      if(want!==have){json(res,409,{error:"This browser is now signed in as someone else.",otherLogin:whoAmI(sess).name||sess.uid});return;}}}

  /* v76: staff voice notes (server/voice.js) */
  if(route.startsWith("GET /api/qpbooks")||route.startsWith("POST /api/qpbooks")){if(sess.role==="student"){json(res,403,{error:"Not for this login."});return;}if(await BOOKS.handle(route,req,res,sess,{json,body,hist,ip}))return;}
  if(route.startsWith("GET /api/voice")||route.startsWith("POST /api/voice")){if(await VOICE.handle(route,req,res,sess,{json,body,headers,hist,ip}))return;}
  if(route==="POST /api/logout"){hist(sess,"login","Login","Logged out",null,ip);q.delSess.run(sess.token);json(res,200,{ok:true},{"Set-Cookie":"vv_sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"});return;}
  if(route==="GET /api/me"){json(res,200,{me:whoAmI(sess)});return;}
  if(route==="GET /api/state"){json(res,200,{rev:REVNO,data:stateFor(sess,Object.keys(MEM)),extra:extrasFor(sess),me:whoAmI(sess)});return;}
  if(route==="GET /api/changes"){
    const since=+(url.searchParams.get("since")||0);
    const names=Object.keys(REV).filter(n=>REV[n]>since);
    json(res,200,{rev:REVNO,data:stateFor(sess,names),extra:names.includes("MARKS")||names.includes("STUDENTS")?extrasFor(sess):undefined});return;
  }
  if(route==="POST /api/password"){
    const b=await body(req,4096),nw=String(b.next||"");
    const uid=sess.role==="student"?sess.uid+(sess.parent?":parent":":student"):sess.uid;
    const kind=sess.role==="student"?(sess.parent?"parent":"student"):sess.role;
    if(!checkPw(uid,kind,String(b.current||""))){json(res,400,{error:"Your current password is not right."});return;}
    if(nw.length<8){json(res,400,{error:"Use at least 8 characters for the new password."});return;}
    setPw(uid,nw);hist(sess,"login","Password","Changed own password",null,ip);json(res,200,{ok:true});return;
  }
  if(route==="GET /api/history"){
    if(sess.role!=="director"&&sess.okey!=="admin"){json(res,403,{error:"History is for the director's and admin's logins."});return;}
    const before=+(url.searchParams.get("before")||0)||Number.MAX_SAFE_INTEGER,limit=Math.min(2000,Math.max(1,+(url.searchParams.get("limit")||800)));
    const rows=q.hist.all(before,limit+1);
    json(res,200,{rows:rows.slice(0,limit).map(r=>({...r,detail:r.detail?JSON.parse(r.detail):null})),more:rows.length>limit});return;
  }
  if(url.pathname.startsWith("/api/mail/")){
    if(!(sess.role==="principal"||(sess.role==="office"&&sess.okey==="admin"))){json(res,403,{error:"Only the principal and the admin set up the school's email."});return;}
    if(route==="GET /api/mail/setup"){const c=mailCfg()||{};json(res,200,{host:c.host||"",port:c.port||587,user:c.user||"",from:c.from||"",fromName:c.fromName||"",hasPass:!!c.pass,ready:mailReady()});return;}
    if(route==="POST /api/mail/setup"){
      const b=await body(req,8192),old=mailCfg()||{};
      const c={host:String(b.host||"").trim().slice(0,120),port:Math.max(1,Math.min(65535,+b.port||587)),user:String(b.user||"").trim().slice(0,120),from:String(b.from||"").trim().slice(0,120),fromName:String(b.fromName||"").trim().slice(0,80),pass:b.pass?String(b.pass).replace(/\s+/g,"").slice(0,200):(b.clearPass?"":old.pass||"")};
      if(c.from&&!okAddr(c.from)){json(res,400,{error:"The school email address doesn't look right."});return;}
      q.setMeta.run("smtp",JSON.stringify(c));
      Object.assign(MEM.MAIL_SETUP,{configured:mailReady(),from:c.from,host:c.host,port:c.port,user:c.user,note:mailReady()?"Emails are sent from "+c.from+".":"Emails are kept in this outbox until the school's mail account is set up."});
      /* emails written before the account was set up stay in the outbox as they are (they may be out of date); new ones are sent */
      save(["MAIL_SETUP","EMAILS"]);hist(sess,"security","Email","Set up the school's mail account ("+(c.from||"none")+")",null,ip);
      flushOutbox().catch(()=>{});
      json(res,200,{ok:true,ready:mailReady(),data:stateFor(sess,["MAIL_SETUP","EMAILS"])});return;}
    if(route==="POST /api/mail/test"){
      const b=await body(req,4096),to=String(b.to||"").trim();
      if(!mailReady()){json(res,400,{error:"Save the mail account (with its password) first."});return;}
      try{await sendMail(mailCfg(),{to,subject:"Test email from the school ERP",text:"This is a test email from the Vidyaa Vikas ERP. If you can read it, the school's mail account works."});
        hist(sess,"change","Email","Sent a test email to "+to,null,ip);json(res,200,{ok:true});}
      catch(e){json(res,400,{error:e.message});}
      return;}
    json(res,404,{error:"Unknown email request."});return;
  }
  /* v75: Gemini writes a question paper for the teacher's own class and subject */
  if(route==="GET /api/ai/qpaper"){json(res,200,{ready:QPAI.ready()});return;}
  if(route==="POST /api/ai/qpaper"){
    const b=await body(req,32768),cls=String(b.cls||""),sub=String(b.sub||"");
    const me=(MEM.TEACHERS||[]).find(t=>t.id===sess.uid)||{},as=(MEM.ASSIGN||{})[cls+"|"+sub];
    const mine=sess.role==="principal"||(sess.role==="teacher"&&(as?as===sess.uid:((me.subs||[]).includes(sub)&&(me.sec||[]).includes(cls))));
    if(!mine){json(res,403,{error:"You can make papers only for the classes and subjects you teach."});return;}
    const bk=BOOKS.material(b.board==="CBSE"?"CBSE":"Matric",String(b.grade||cls.split("-")[0]),sub,String(b.term||"all"),Array.isArray(b.chapters)?b.chapters:[],9000);
    const r=await QPAI.write(b,bk);
    if(r.err){json(res,r.err.startsWith("Paper writing is not set up")?503:400,{error:r.err});return;}
    hist(sess,"change","Question paper","Generated "+r.questions.length+" questions for "+cls+" "+sub+" ("+(b.diff||"Mixed")+")",null,ip);
    json(res,200,{questions:r.questions,asked:r.asked,short:r.short,book:bk?bk.names:null});return;
  }
  /* v80: the admin sees and sets the paper-writing services (keys are never sent back) */
  if(route==="GET /api/admin/writers"||route==="POST /api/admin/writers"){
    if(!(sess.role==="office"&&sess.okey==="admin")){json(res,403,{error:"Only the admin can change this."});return;}
    if(req.method==="POST"){const b=await body(req,4096),id=String(b.id||"");
      if(!BRAIN.SERVICES.some(x=>x.id===id)){json(res,400,{error:"Unknown service."});return;}
      if(b.test){json(res,200,{test:await BRAIN.test(id),list:BRAIN.status()});return;}
      const key=String(b.key||"").trim();if(key&&(key.length<10||/\s/.test(key))){json(res,400,{error:"That key does not look right. Copy it again."});return;}
      BRAIN.setKey(id,key);hist(sess,"change","Paper writing",(key?"Added a key for ":"Removed the key for ")+id,null,ip);
      json(res,200,{list:BRAIN.status(),test:key?await BRAIN.test(id):null});return;}
    json(res,200,{list:BRAIN.status(),services:BRAIN.SERVICES,host:process.env.VERCEL?"vercel":"school"});return;
  }
  /* v69: a teacher sends today's homework SMS for a class now (otherwise it goes at the set time) */
  if(route==="POST /api/sms/homework"){
    const b=await body(req,2048),cls=String(b.cls||"");
    const me=(MEM.TEACHERS||[]).find(t=>t.id===sess.uid)||{};
    const teaches=me.ct===cls||Object.entries(MEM.ASSIGN||{}).some(([k,t])=>t===sess.uid&&k.split("|")[0]===cls)||(MEM.HOMEWORK||[]).some(h=>h.cls===cls&&h.by===sess.uid);
    if(!(sess.role==="principal"||(sess.role==="teacher"&&teaches))){json(res,403,{error:"You can send homework SMS only for your own classes."});return;}
    const r=SMS.sendHomework(cls,SMS.dayOf(),sess.uid);
    if(!r.n&&r.why){json(res,400,{error:r.why});return;}
    hist(sess,"change","Homework","Sent today's homework SMS for "+cls+" to "+r.n+" parents",null,ip);
    SMS.pump().catch(()=>{});
    json(res,200,{ok:true,n:r.n,ready:SMS.ready(),data:stateFor(sess,["HOMEWORK"])});return;
  }
  if(url.pathname.startsWith("/api/admin/")){
    if(sess.role!=="office"||sess.okey!=="admin"){json(res,403,{error:"Only the admin login can do this."});return;}
    if(route==="GET /api/admin/accounts"){json(res,200,{rows:accounts()});return;}
    if(route==="POST /api/admin/reset"||route==="POST /api/admin/lock"||route==="POST /api/admin/signout"){
      const b=await body(req,4096),a=accountOf(String(b.key||""));
      if(!a){json(res,404,{error:"No such login."});return;}
      if(a.protect){json(res,403,{error:a.kind==="director"?"The director's login is changed only by the director.":"The admin's own login is changed from My account."});return;}
      if(route==="POST /api/admin/reset"){
        const abc="abcdefghjkmnpqrstuvwxyz",dig="23456789";let pw="";for(let i=0;i<5;i++)pw+=abc[crypto.randomInt(abc.length)];for(let i=0;i<3;i++)pw+=dig[crypto.randomInt(dig.length)];
        setPw(a.key,pw);db.prepare("DELETE FROM sessions WHERE uid=? AND (role<>'student' OR parent=?)").run(a.uid,a.kind==="parent"?1:0);
        hist(sess,"security","Security","Reset the password of "+a.name+" ("+a.key+")",null,ip);json(res,200,{ok:true,password:pw});return;}
      if(route==="POST /api/admin/lock"){
        const on=!!b.on;if(on){LOCKS.add(a.key);db.prepare("DELETE FROM sessions WHERE uid=? AND (role<>'student' OR parent=?)").run(a.uid,a.kind==="parent"?1:0);}else LOCKS.delete(a.key);saveLocks();
        hist(sess,"security","Security",(on?"Locked":"Unlocked")+" the login of "+a.name+" ("+a.key+")",null,ip);json(res,200,{ok:true});return;}
      const n=db.prepare("DELETE FROM sessions WHERE uid=? AND (role<>'student' OR parent=?)").run(a.uid,a.kind==="parent"?1:0).changes;
      hist(sess,"security","Security","Signed out "+a.name+" ("+a.key+") on "+n+" device(s)",null,ip);json(res,200,{ok:true,n});return;
    }
    /* new staff: make a login password for each and email it with their username */
    if(route==="POST /api/admin/welcome"){
      const b=await body(req,65536),ids=[...new Set((Array.isArray(b.ids)?b.ids:[]).map(String))].slice(0,500);
      const origin=(String(req.headers["x-forwarded-proto"]||"").split(",")[0]||"http")+"://"+String(req.headers.host||"localhost").replace(/[^\w.:-]/g,"");
      const ready=mailReady(),cfg=mailCfg(),out=[];
      for(const id of ids){
        const s=[...MEM.TEACHERS,...MEM.OFFICE].find(x=>x.id===id);
        if(!s){out.push({id,ok:false,why:"Not a staff login (support staff don't log in)."});continue;}
        if(s.okey==="admin"&&s.id===sess.uid){out.push({id,n:s.n,ok:false,why:"Your own login is changed from My account."});continue;}
        const pw=newPassword(),w=loginWhere(s);
        setPw(s.id,pw);db.prepare("DELETE FROM sessions WHERE uid=?").run(s.id);
        const text=`Dear ${s.n},\n\nYour login for the ${"Vidyaa Vikas"} school ERP is ready.\n\nWebsite: ${origin}${w.page}\nLogin tab: ${w.tab}\nUsername (staff ID): ${s.id}\nPassword: ${pw}\n\nPlease change the password after you log in (My profile → Password). Do not share it with anyone.\n\nSchool office`;
        let sent=false,why="";
        if(!s.email||!okAddr(s.email))why="No email address on record.";
        else if(!ready)why="The school's mail account is not set up yet.";
        else{try{await sendMail(cfg,{to:s.email,toName:s.n,subject:"Your school ERP login",text});sent=true;}catch(e){why=e.message;}}
        const seq=MEM.SEQ;seq.GEN=(seq.GEN||1)+1;
        MEM.EMAILS.unshift({id:"EM-"+seq.GEN,to:s.id,toName:s.n,addr:s.email||"",subject:"Your school ERP login",body:text.replace(pw,"•••••••• (not kept)"),at:nowText(),from:whoAmI(sess).name,secret:true,status:sent?stamp():"Not sent: "+why});
        out.push({id:s.id,n:s.n,email:s.email||"",login:w.tab+" · "+origin+w.page,ok:true,sent,why,password:sent?undefined:pw});
      }
      save(["EMAILS","SEQ"]);
      hist(sess,"security","Security","Made new logins for "+out.filter(x=>x.ok).length+" staff ("+out.filter(x=>x.sent).length+" emailed)",null,ip);
      json(res,200,{rows:out,ready,data:stateFor(sess,["EMAILS"])});return;}
    if(route==="GET /api/admin/bin"){json(res,200,{rows:binQ.list.all().map(r=>({...r,area:AREA[r.coll]||r.coll.toLowerCase().replace(/_/g," ")})),days:+SYSV().binDays||30});return;}
    if(route==="POST /api/admin/bin/restore"||route==="POST /api/admin/bin/forget"){
      const b=await body(req,4096),row=binQ.get.get(+b.id||0);
      if(!row){json(res,404,{error:"That item is no longer in the bin."});return;}
      if(route==="POST /api/admin/bin/forget"){binQ.del.run(row.id);hist(sess,"security","Deleted items","Removed for good from the bin: "+row.label+" ("+(AREA[row.coll]||row.coll)+")",null,ip);json(res,200,{ok:true});return;}
      const cur=MEM[row.coll],x=JSON.parse(row.item);
      if(cur==null){json(res,400,{error:"That record no longer exists."});return;}
      if(Array.isArray(cur)){
        const same=y=>y&&x&&typeof x==="object"&&((x.id!=null&&y.id===x.id)||(x.rc!=null&&y.rc===x.rc)||(x.acc!=null&&y.acc===x.acc));
        if(cur.some(same)){json(res,409,{error:"Something with the same number is already back in the list."});return;}
        cur.push(x);
      }else{
        if(row.k==null){json(res,400,{error:"This item can't be put back."});return;}
        if(row.k in cur){json(res,409,{error:"There is already an entry for "+row.k+". Remove it first if you want the old one back."});return;}
        cur[row.k]=x;
      }
      binQ.del.run(row.id);save([row.coll]);
      hist(sess,"change",AREA[row.coll]||row.coll,"Put back from the bin: "+row.label,null,ip);
      json(res,200,{ok:true,data:stateFor(sess,[row.coll])});return;}
    if(route==="GET /api/admin/backups"){
      let rows=[];try{rows=fs.readdirSync(BACKUPS).filter(f=>/^erp-[\d-]+\.db$/.test(f)).map(f=>{const st=fs.statSync(path.join(BACKUPS,f));return {file:f,size:st.size,at:st.mtimeMs};}).sort((a,b)=>b.at-a.at);}catch(e){}
      json(res,200,{rows,folder:BACKUPS});return;}
    if(route==="POST /api/admin/backup"){
      const f=makeBackup();
      hist(sess,"security","Backup","Made a backup "+f,null,ip);json(res,200,{ok:true,file:f});return;}
    if(route==="GET /api/admin/backup"){
      const f=String(url.searchParams.get("f")||"");if(!/^erp-[\d-]+\.db$/.test(f)){json(res,400,{error:"Bad file name."});return;}
      const full=path.join(BACKUPS,f);if(!fs.existsSync(full)){json(res,404,{error:"Not found."});return;}
      hist(sess,"security","Backup","Downloaded backup "+f,null,ip);
      res.writeHead(200,headers({"Content-Type":"application/octet-stream","Content-Disposition":'attachment; filename="'+f+'"',"Content-Length":fs.statSync(full).size}));fs.createReadStream(full).pipe(res);return;}
    if(route==="GET /api/admin/export"){
      const keep=["STUDENTS","TEACHERS","OFFICE","BOARDS","ASSIGN","EXAMS","MARKS","PAYMENTS","CONCESSIONS","ROUTES","BOOKS","EXAM_TT"];const o={exported:new Date().toISOString()};keep.forEach(n=>{if(n in MEM)o[n]=MEM[n];});
      hist(sess,"security","Backup","Exported the main records as a file",null,ip);
      res.writeHead(200,headers({"Content-Type":"application/json; charset=utf-8","Content-Disposition":'attachment; filename="vidyaa-vikas-records.json"'}));res.end(JSON.stringify(o,null,1));return;}
    /* v66: a faculty member the director approved: the admin adds the details, the employee ID and the password */
    if(route==="POST /api/admin/hire"){
      const b=await body(req,16384),ap=(MEM.APPROVALS||[]).find(x=>x.id===String(b.ap||""));
      if(!ap||ap.type!=="hire"||ap.status!=="done"||ap.result!=="Approved"||!(ap.data||{}).short){json(res,400,{error:"This request is not an approved new faculty."});return;}
      if(ap.data.empId){json(res,409,{error:"This faculty member already has the ID "+ap.data.empId+"."});return;}
      const id=String(b.id||"").trim().toUpperCase(),pw=String(b.password||"");
      if(!/^EMP-\d{3,4}$/.test(id)){json(res,400,{error:"The employee ID must look like EMP-261."});return;}
      if([...MEM.TEACHERS,...MEM.OFFICE,...(MEM.WORKERS||[])].some(s=>String(s.id).toUpperCase()===id)){json(res,409,{error:id+" is already used. Choose another ID."});return;}
      if(pw.length<8||pw.length>64){json(res,400,{error:"Use a password of at least 8 characters."});return;}
      const S2=v=>String(v==null?"":v).trim().slice(0,200),d=ap.data;
      const subs=(Array.isArray(b.subs)?b.subs:String(b.subs||"").split(",")).map(x=>S2(x)).filter(Boolean).slice(0,8);
      if(!subs.length){json(res,400,{error:"Choose at least one subject."});return;}
      const board=["both","CBSE","Matric"].includes(b.board)?b.board:"both";
      const t={id,n:S2(d.n),qual:S2(d.qual)||"—",basic:+d.basic||0,subs,board,exp:Math.max(0,Math.min(50,parseInt(b.exp,10)||0)),joined:S2(b.joined)||"—",
        phone:S2(b.phone),email:S2(b.email),addr:S2(b.addr),gender:b.gender==="F"?"F":b.gender==="M"?"M":"",dob:S2(b.dob),emName:S2(b.emName),emPhone:S2(b.emPhone),
        tet:S2(b.tet)||"—",tetTill:S2(b.tetTill)||"—",police:"Pending",train:0,duties:{tt:false,et:false,obs:false},hireAp:ap.id};
      MEM.TEACHERS.push(t);MEM.LEAVE_BAL[id]={CL:12,SL:12,EL:0};
      ap.data={...ap.data,empId:id,setupAt:new Date().toISOString(),setupBy:sess.uid};
      setPw(id,pw);
      save(["TEACHERS","LEAVE_BAL","APPROVALS"]);
      hist(sess,"security","Staff","Added the new faculty "+t.n+" as "+id+" (approved by the director in "+ap.id+") and set the login",null,ip);
      json(res,200,{ok:true,id,data:stateFor(sess,["TEACHERS","LEAVE_BAL","APPROVALS"])});return;}
    /* v69: SMS phones */
    if(route==="GET /api/admin/sms"){json(res,200,SMS.status());return;}
    if(route==="POST /api/admin/sms/account"){const b=await body(req,4096),c=SMS.cfg();
      const user=String(b.user||"").trim().slice(0,120),pass=String(b.pass||""),url2=String(b.url||"").trim()||c.url;
      if(!user){json(res,400,{error:"Enter the username the app shows."});return;}
      if(!/^https:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(url2)&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[\w./-]*)?$/.test(url2)){json(res,400,{error:"The server address must start with https://"});return;}
      c.user=user;if(pass)c.pass=pass;c.url=url2.replace(/\/+$/,"");SMS.setCfg(c);
      hist(sess,"security","SMS","Saved the SMS phones account ("+user+")",null,ip);
      let found=null,why="";try{found=await SMS.findPhones();}catch(e){why=e.message;}
      json(res,200,{ok:true,found,why,status:SMS.status()});return;}
    if(route==="POST /api/admin/sms/find"){try{const n=await SMS.findPhones();hist(sess,"change","SMS","Found "+n+" SMS phones",null,ip);json(res,200,{ok:true,found:n,status:SMS.status()});}catch(e){json(res,400,{error:e.message});}return;}
    if(route==="POST /api/admin/sms/phones"){const b=await body(req,16384),c=SMS.cfg(),m=new Map((Array.isArray(b.phones)?b.phones:[]).map(p=>[String(p.id),p]));
      const NUMS=new Set((c.nums||[]).map(x=>x.n));
      c.phones=c.phones.map(p=>{const x=m.get(p.id);if(!x)return p;return {...p,num:NUMS.has(String(x.num||""))?String(x.num):"",name:String(x.name||p.name).slice(0,40),sim:[0,1,2].includes(+x.sim)?+x.sim:0,limit:Math.max(1,Math.min(1000,parseInt(x.limit,10)||95)),on:!!x.on};});
      if(c.phones.filter(p=>p.on).length>20){json(res,400,{error:"Use at most 20 phones at a time."});return;}
      {const u=c.phones.filter(p=>p.num).map(p=>p.num);if(new Set(u).size!==u.length){json(res,400,{error:"Two phones have the same number. Each number's SIM is in one phone."});return;}}
      SMS.setCfg(c);hist(sess,"change","SMS","Updated the SMS phones ("+c.phones.filter(p=>p.on).length+" on)",null,ip);json(res,200,{ok:true,status:SMS.status()});return;}
    if(route==="POST /api/admin/sms/settings"){const b=await body(req,2048),c=SMS.cfg();c.auto=!!b.auto;if(/^\d{2}:\d{2}$/.test(String(b.sendAt||"")))c.sendAt=b.sendAt;SMS.setCfg(c);
      hist(sess,"change","SMS","Homework SMS "+(c.auto?"every day at "+c.sendAt:"turned off"),null,ip);json(res,200,{ok:true,status:SMS.status()});return;}
    if(route==="POST /api/admin/sms/test"){const b=await body(req,2048),to=SMS.norm(b.to);
      if(!to){json(res,400,{error:"Enter a 10-digit mobile number."});return;}
      if(!SMS.ready()){json(res,400,{error:"Save the account and switch on at least one phone first."});return;}
      SMS.enqueue([{to,name:"Test",text:"Test SMS from the Vidyaa Vikas school ERP. If you got this, the school's SMS phones work."}],"test","admin");await SMS.pump();
      hist(sess,"change","SMS","Sent a test SMS to "+to,null,ip);json(res,200,{ok:true,status:SMS.status()});return;}
    if(route==="POST /api/admin/sms/numbers"){const b=await body(req,8192),n=SMS.setNums(b.nums);
      hist(sess,"change","SMS","Saved "+n+" SMS sender numbers",null,ip);json(res,200,{ok:true,n,status:SMS.status()});return;}
    if(route==="POST /api/admin/sms/retry"){const n=SMS.retry();SMS.pump().catch(()=>{});json(res,200,{ok:true,n,status:SMS.status()});return;}
    json(res,404,{error:"Unknown admin request."});return;
  }
  if(route==="POST /api/sync"){
    /* salary autopilot off: money features removed */   /* no hourly timer on Vercel: run the salary autopilot at most every 10 minutes */
    const b=await body(req,3*1024*1024);
    const changes=b.changes||{},touched=[],rejected={};
    const tokens=roleTokens(sess,MEM);
    /* v82: the admin runs the year-end promotion too. In the save that records a new promotion, the lists the
       promotion moves (students, alumni, marks, exams, registers) are checked as the principal's would be */
    const PROMO_SET=new Set(["STUDENTS","ALUMNI","MARKS","PROMO","EXAMS","LOCK","PUBLISHED","REMARKS","TODAY_REG","TODAY_REG_AN"]);
    let promoRun=false;
    if(tokens.has("admin")&&Array.isArray(changes.PROMO))try{const a=sapply(JSON.parse(JSON.stringify(MEM.PROMO||{})),changes.PROMO);
      promoRun=a&&Array.isArray(a.done)&&a.done.length===((MEM.PROMO&&MEM.PROMO.done)||[]).length+1;}catch(e){}
    const promoTokens=promoRun?new Set([...tokens].filter(t=>t!=="admin").concat(["principal","staff"])):null;
    const before={};
    /* first apply everything to copies and check it, then save in one go */
    const next={};
    /* question papers first, approvals last (they look at purchases made in the same save) */
    const rank=n=>n==="SECTIONS"?-2:n==="QPAPERS"?-1:n==="APPROVALS"?1:n==="TODAY_REG_AN"?0.5:0;
    const order=Object.entries(changes).sort((a,b)=>rank(a[0])-rank(b[0]));
    for(const [name,ops] of order){
      if(!(name in MEM)||name==="EMAILS"){rejected[name]="This record can't be changed here.";continue;}
      if(!Array.isArray(ops)||!ops.length)continue;
      const cur=JSON.parse(JSON.stringify(MEM[name]));
      const nv=sapply(JSON.parse(JSON.stringify(cur)),ops);
      const why=guard(name,{sess,tokens:promoRun&&PROMO_SET.has(name)?promoTokens:tokens,ops,before:cur,after:nv,MEM,next});
      if(why){rejected[name]=why;continue;}
      before[name]=cur;next[name]=nv;
    }
    if(promoRun&&Object.keys(rejected).some(n=>PROMO_SET.has(n))){json(res,409,{error:"The promotion could not be saved: "+Object.values(rejected)[0]});return;}
    if(promoRun)hist(sess,"change","Promotion","The admin ran the year-end promotion",null,ip);
    const names=Object.keys(next);
    if(names.length){
      names.forEach(n=>{toBin(sess,n,before[n],next[n]);MEM[n]=next[n];});
      const extra=afterWrite({sess,tokens,before,MEM,now:nowText,changed:names})||[];
      const all=[...new Set([...names,...extra])];
      save(all);touched.push(...all);
      if(all.includes("EMAILS"))flushOutbox().catch(()=>{});
      /* history line: what this person said they did (audit lines), and what changed */
      const said=[];(changes.AUDIT||[]).forEach(o=>{if(o.o==="arradd")[...(o.front||[]),...(o.back||[])].forEach(x=>{if(x&&x.action&&!/^(Logged in|Logged out|Signed in|Signed out)\b/i.test(x.action))said.push(String(x.action));});});
      const real=names.filter(n=>!QUIET.has(n));
      const famQuiet=sess.role==="student"&&real.every(n=>["NOTICES","EXAM_TT"].includes(n));
      if((said.length||real.length)&&!(famQuiet&&!said.length)){
        const det=real.map(n=>describe(n,before[n],MEM[n]));
        const ex=extra.filter(n=>!QUIET.has(n)&&!names.includes(n)).map(n=>AREA[n]||n);
        const area=[...new Set(det.map(d=>d.area))].join(", ")||"Activity";
        hist(sess,"change",area,said.length?said.join(" · "):det.map(d=>d.text).join(" · "),{changes:det.map(d=>d.text),server:ex.length?"The server then updated: "+[...new Set(ex)].join(", "):undefined},ip);
      }
    }
    Object.entries(rejected).forEach(([n,why])=>hist(sess,"blocked",AREA[n]||n,"Blocked: "+why,null,ip));
    const back=[...new Set([...touched,...Object.keys(rejected).filter(n=>n in MEM)])];
    json(res,200,{rev:REVNO,rejected,data:stateFor(sess,back),extra:back.includes("MARKS")?extrasFor(sess):undefined});
    return;
  }
  if(route==="POST /api/upload"){
    if(sess.role==="director"){json(res,403,{error:"The director's login is view only."});return;}
    const b=await body(req,8*1024*1024);
    const data=Buffer.from(String(b.data||""),"base64");
    if(!data.length||data.length>5*1024*1024){json(res,400,{error:"Choose a file up to 5 MB."});return;}
    const id=crypto.randomBytes(9).toString("hex"),name=String(b.name||"file").replace(/[^\w .()-]/g,"_").slice(0,120);
    q.putFile.run(id,name,String(b.type||"application/octet-stream").slice(0,80),data.length,data,sess.uid,new Date().toISOString());
    hist(sess,"change","Files","Uploaded file "+name,null,ip);
    json(res,200,{id,name,size:data.length});return;
  }
  /* grammar correction for a teacher's student feedback note (Gemini when a key is set, else the built-in fixer) */
  if(route==="POST /api/grammar"){
    const tok=roleTokens(sess,MEM);
    if(!(tok.has("ci")||tok.has("principal"))){json(res,403,{error:"Only class teachers and the principal can use this."});return;}
    const b=await body(req,8192);
    json(res,200,await grammar.correct(String(b.text||"")));return;
  }
  /* Tamil version of a feedback note, made once by Gemini and kept with the note.
     Anyone who can see the note may ask (the parent, the class teacher, the principal). */
  if(route==="POST /api/feedback/tamil"){
    const b=await body(req,4096),id=String(b.id||"");
    const seen=redact("FEEDBACK",MEM.FEEDBACK||[],sess,MEM).some(e=>e.id===id);
    const e=seen&&(MEM.FEEDBACK||[]).find(x=>x.id===id);
    if(!e){json(res,404,{error:"This feedback is no longer there."});return;}
    if(e.text&&(e.textTaSrc!==e.text||!e.textTa)){
      const ta=await grammar.toTamil(e.text);
      if(!ta){json(res,503,{error:"Tamil translation is not available right now."});return;}
      const cur=(MEM.FEEDBACK||[]).find(x=>x.id===id);
      if(cur&&cur.text===e.text){cur.textTa=ta;cur.textTaSrc=cur.text;save(["FEEDBACK"]);}
    }
    json(res,200,{data:stateFor(sess,["FEEDBACK"])});return;
  }
  /* congratulate a victory post (tap again to take it back). Everyone who can see the post may do this, the director too. */
  if(route==="POST /api/cheer"){
    const b=await body(req,4096),w=(MEM.WINS||[]).find(x=>x.id===String(b.id||""));
    const fam=sess.role==="student",may=w&&(fam?winForFamily(w,MEM):!w.hidden);
    if(!may){json(res,404,{error:"This post is no longer there."});return;}
    const key=fam?sess.uid+(sess.parent?":parent":":student"):sess.uid,who=whoAmI(sess);
    const n=fam?(sess.parent?"Parent of "+who.name:who.name):who.name,r=fam?(sess.parent?"parent":"student"):(sess.role==="office"&&sess.okey==="principal"?"principal":sess.role);
    MEM.CHEERS=MEM.CHEERS||{};const c=MEM.CHEERS[w.id]=MEM.CHEERS[w.id]||{};
    if(c[key])delete c[key];else c[key]={n,r,at:new Date().toISOString()};
    save(["CHEERS"]);
    json(res,200,{on:!!c[key],data:stateFor(sess,["CHEERS"])});return;
  }
  /* photos of victory posts: shown inside the page to everyone who may see the post */
  const pm=/^GET \/api\/photo\/([a-f0-9]{18})$/.exec(route);
  if(pm){
    const w=(MEM.WINS||[]).find(x=>x.photo===pm[1]);
    const may=w&&(sess.role==="student"?winForFamily(w,MEM):(!w.hidden||sess.role==="principal"||w.by===sess.uid));
    const f=may&&q.getFile.get(pm[1]);
    if(!f||!/^image\/(jpeg|png|webp)$/.test(f.type)){json(res,404,{error:"Photo not found."});return;}
    res.writeHead(200,headers({"Content-Type":f.type,"Content-Length":f.size,"Cache-Control":"private, max-age=86400"}));
    res.end(Buffer.from(f.data));return;
  }
  /* HR: every record of the school, to download (passwords, sessions and confidential health and counselling notes are never included) */
  if(route==="GET /api/hr/data"){
    const ok=sess.role==="principal"||(sess.role==="office"&&sess.okey==="hr");
    if(!ok){json(res,403,{error:"Only HR and the principal can download all the data."});return;}
    /* no salary data: no pay lists, and no pay on staff records */
    const NOT=new Set(["HEALTH","COUNSEL","EMAILS","SEQ","CERT_SEQ","READ_BY","MSG_LOG","AUDIT","SYS","MAIL_SETUP","CHECKLIST","MODULES","PAYRUNS","PAYPLAN"]);
    const out={};Object.keys(MEM).forEach(n=>{if(!NOT.has(n))out[n]=MEM[n];});
    ["TEACHERS","OFFICE","WORKERS"].forEach(n=>{if(out[n])out[n]=out[n].map(s=>({...s,basic:undefined,pay:undefined}));});
    hist(sess,"view","All data","Downloaded the school's data ("+String(url.searchParams.get("what")||"everything").slice(0,60)+")",null,ip);
    json(res,200,{at:new Date().toISOString(),data:out});return;
  }
  /* monthly gate registers: HR, principal, director, admin and security only */
  const gm=/^GET \/api\/gate-report\/(\d{4}-\d{2}|current)$/.exec(route);
  if(gm){
    const ok=sess.role==="principal"||sess.role==="director"||(sess.role==="office"&&["hr","admin","gate"].includes(sess.okey));
    if(!ok){json(res,403,{error:"Only HR, the principal and security can open gate registers."});return;}
    let m=gm[1],rows;
    if(m==="current"){m=String(url.searchParams.get("m")||"");if(!/^\d{4}-\d{2}$/.test(m))m=ymOf(Date.now());rows=(MEM.GATELOG||[]).filter(x=>String(x.date).startsWith(m));}
    else{const r=grQ.get.get(m);if(!r){json(res,404,{error:"No register for that month."});return;}rows=JSON.parse(r.rows);}
    rows=rows.slice().sort((a,b)=>(a.date+a.in).localeCompare(b.date+b.in));
    if(url.searchParams.get("fmt")==="json"){json(res,200,{month:m,name:monthName(m),rows});return;}
    hist(sess,"view","Gate register","Downloaded the gate register for "+monthName(m),null,ip);
    const body=Buffer.from(grCsv(rows),"utf8");
    res.writeHead(200,headers({"Content-Type":"text/csv; charset=utf-8","Content-Disposition":`attachment; filename="gate-register-${m}.csv"`,"Content-Length":body.length}));res.end(body);return;
  }
  /* a student's photo, shown on the record sheet: from the admission documents, or the one the class teacher added */
  const sp=/^GET \/api\/stuphoto\/(ST\d+)$/.exec(route);
  if(sp){
    if(sess.role==="student"){json(res,403,{error:"Not allowed."});return;}
    const st=(MEM.STUDENTS||[]).find(x=>x.id===sp[1]),tok=roleTokens(sess,MEM);
    const me=sess.role==="teacher"?(MEM.TEACHERS.find(t=>t.id===sess.uid)||{}):{};
    const may=st&&(sess.role!=="teacher"||me.ct===st.cls||tok.has("principal"));
    const pid=may&&((((MEM.ASSESS||{})[st.id]||{}).photo||{}).id||((st.docs||{}).photo||{}).id);
    const f=pid&&q.getFile.get(pid);
    if(!f||!/^image\/(jpeg|png|webp)$/.test(f.type)){json(res,404,{error:"No photo."});return;}
    res.writeHead(200,headers({"Content-Type":f.type,"Content-Length":f.size,"Cache-Control":"private, max-age=300"}));
    res.end(Buffer.from(f.data));return;
  }
  const fm=/^GET \/api\/file\/([a-f0-9]{18})$/.exec(route);
  if(fm){
    if(sess.role==="student"){json(res,403,{error:"Not allowed."});return;}
    const f=q.getFile.get(fm[1]);
    if(!f){json(res,404,{error:"File not found."});return;}
    res.writeHead(200,headers({"Content-Type":"application/octet-stream","Content-Disposition":`attachment; filename="${f.name.replace(/"/g,"")}"`,"Content-Length":f.size}));
    res.end(Buffer.from(f.data));return;
  }
  json(res,404,{error:"Unknown request."});
}

const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,"http://localhost");
  try{
    if(url.pathname.startsWith("/api/")){if(SHARED){SHARED.hold(res);await SHARED.pull();}await api(req,res,url);}
    else if(req.method==="GET"||req.method==="HEAD")serveStatic(req,res,url);
    else{res.writeHead(405,headers());res.end();}
  }catch(e){
    if(!res.headersSent)json(res,e.code===413?413:e.code===400?400:500,{error:e.code===413?"That is too large.":e.code===400?"Bad request.":"Something went wrong on the server."});
    if(!e.code)console.error(e);
  }
});
server.on("error",e=>{
  if(e.code==="EADDRINUSE"){console.log(`The ERP is already running on port ${PORT}. Open http://localhost:${PORT} in the browser.\nTo run a second copy, use another port: node server/server.js --port=8092`);process.exit(0);}
  throw e;
});
if(!process.env.VERCEL)server.listen(PORT,HOST,()=>{
  console.log(`Vidyaa Vikas ERP is running: http://localhost:${PORT}`);
  if(LAN){const ips=Object.values(os.networkInterfaces()).flat().filter(i=>i&&i.family==="IPv4"&&!i.internal).map(i=>i.address);ips.forEach(ip=>console.log(`  on this Wi-Fi: http://${ip}:${PORT}`));}
  console.log("Data file: "+DBFILE);
});
module.exports={server};
