"use strict";
/* school time everywhere (Vercel runs in UTC): dates, "Today hh:mm" stamps, the salary month */
if(!process.env.TZ)process.env.TZ="Asia/Kolkata";
/* =====================================================================
   Vidyaa Vikas ERP · backend (v89: Node.js again, on Vercel; 22 Dec 2026)
   One handler for every /api/... request. It runs
     on Vercel        as the function api/index.js (data in the shared Upstash store, see server/kv.js)
     on a computer    through server/server.js (data in DATA/kv.db), for the school's own PC and the tests
   The permission rules (server/rules.js) and the sync engine (public/js/store.js) are shared with the browser.
   Nothing is kept only in this copy's memory or disk: every copy reads and writes the shared store.
   ===================================================================== */
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const ROOT=path.resolve(__dirname,".."),PUB=path.join(ROOT,"public");
const {sapply}=require(path.join(PUB,"js","store.js"));
const {redact,guard,afterWrite,roleTokens,changed,needsDirector,winForFamily}=require("./rules.js");
const {sendMail,okAddr}=require("./mail.js");
const grammar=require("./grammar.js");
const TA_CACHE=new Map();/* v107: circular text → Tamil, kept while the server runs */
const kv=require("./kv.js");
const PAYX=require("../public/js/payroll.js");

module.exports=function makeApp({dataDir,bg:bgIn,log=console}={}){
  kv.open(dataDir||path.join(ROOT,"data"));
  const D=require("./db.js")({PUB});
  const MEM=D.MEM,P=D.P;
  /* work that goes on after the answer (notifications, emails, SMS); on Vercel it is kept alive with waitUntil */
  const bg=p=>{const q=Promise.resolve(p).catch(e=>log.error("[background] "+(e&&e.message||e)));if(bgIn)bgIn(q);return q;};
  /* one request at a time in this copy (other copies are kept in step by the shared store) */
  let LOCK=Promise.resolve();
  /* one change at a time in this copy; a holder that takes over 20 s is reported (it would hold up every request) */
  let HOLD=null;
  const locked=(fn,what)=>{const run=async()=>{HOLD={what:what||(new Error().stack.split("\n")[3]||"").trim(),at:Date.now()};try{return await fn();}finally{HOLD=null;}};
    const p=LOCK.then(run,run);LOCK=p.then(()=>{},()=>{});return p;};
  if(process.env.VV_DEBUG_LOCK)setInterval(()=>{if(HOLD&&Date.now()-HOLD.at>20000)log.error("[lock] held "+Math.round((Date.now()-HOLD.at)/1000)+"s by "+HOLD.what);},10000).unref();
  const save=names=>D.save(names);
  const push=require("./push.js")({D,bg,log:m=>log.log(m)});
  const SMS=require("./sms.js")({D,MEM,save});
  const QPAI=require("./qpai.js");
  const BRAIN=require("./aibrain.js");BRAIN.use({get:k=>D.metaGet(k),set:(k,v)=>D.setMeta(k,v)});
  setTimeout(()=>{Promise.resolve(D.ready&&D.ready()).catch(()=>{}).then(()=>BRAIN.warm()).catch(()=>{});},0);
  const VOICE=require("./voice.js")({D,MEM,push});
  const BOOKS=require("./qpbooks.js")({D});
  const TNBOOKS=require("./tnbooks.js");
  const SYSV=()=>MEM.SYS||{};
  const BAK_SECS=30*24*3600; /* history backups are kept one month */

  /* ---------------- one-time changes to the data (run once per store, marked in the shared settings) ---------------- */
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  async function migrate(){
    if(await kv.one(["SET",P+"job:mig","1","NX","EX","60"])!=="OK")return;
    try{
      /* 2 Jan 2027, once (user's request): every saved password is cleared, so every account signs in with the
         first password (vvm123) and then chooses its own. The old rows are kept in vv:pw:backup-2027-01-02, and
         everyone is signed out. */
      /* the SET NX marker makes sure it runs exactly once, even with several server copies starting together */
      if(!D.metaGet("mig_pw_vvm123")&&await kv.one(["SET",P+"once:pw-vvm123",new Date().toISOString(),"NX"])==="OK"){
        const old=kv.hash(await kv.one(["HGETALL",P+"pw"]));const ids=Object.keys(old);
        if(ids.length)await kv.pipe([["HSET",P+"pw:backup-2027-01-02",...ids.flatMap(k=>[k,old[k]])]]);
        await kv.pipe([["DEL",P+"pw"],["INCR",P+"pwrev"],["DEL",P+"sess"],["INCR",P+"sessrev"]]);
        D.PW.clear();D.setMeta("mig_pw_vvm123",new Date().toISOString()+" · "+ids.length+" cleared");
        log.log("Passwords reset to the first password: "+ids.length+" saved passwords cleared (backup kept)");
      }
      /* 2 Jan 2027, once (user's request): the admin signs in as ADMINVVM with the password VVM123 (kept, not forced to change) */
      {const A=MEM.OFFICE.find(x=>x.okey==="admin");
        if(A&&await kv.one(["SET",P+"once:admin-adminvvm",new Date().toISOString(),"NX"])==="OK"){
          await D.metaUpdate("loginNames",cur=>{let o={};try{o=JSON.parse(cur||"{}")||{};}catch(e){o={};}
            for(const k in o)if(o[k]&&String(o[k].name).toLowerCase()==="adminvvm")delete o[k];
            o[A.id]={name:"ADMINVVM",tab:"admin",loginId:A.id};return JSON.stringify(o);});
          await setPw(A.id,"VVM123",true);
          log.log("Admin login set: ADMINVVM ("+A.id+")");}}
      /* version 2.2: the director gives the final approval on big requests */
      const DEMO_OFF=!process.env.VV_DEMO; /* 2 Jan 2027: no demo data; VV_DEMO=1 (tests) keeps the demo school */
      if(!D.metaGet("mig_director")&&!DEMO_OFF){
        const was=JSON.stringify(MEM.APPROVALS),wasSeq=JSON.stringify(MEM.SEQ);
        MEM.APPROVALS.forEach(a=>{if(a.status!=="done"&&needsDirector(a,MEM)&&!a.chain.includes("director"))a.chain.push("director");});
        const Pr=MEM.OFFICE.find(o=>o.okey==="principal");
        if(!MEM.APPROVALS.some(a=>a.type==="hire"))
          MEM.APPROVALS.unshift({id:"AP-"+(MEM.SEQ.AP++),type:"hire",title:"New faculty: R. Karthik (Physics)",by:Pr.id,chain:["principal","director"],step:1,sla:"3 working days",raised:"Today 09:30",
            data:{kind:"teacher",n:"R. Karthik",subs:["Physics"],qual:"M.Sc, B.Ed",exp:6,basic:46000,joined:"Jan 2027",tet:"CTET",tetTill:"Jun 2030",phone:"",email:"",reason:"Physics load for Classes 9 to 12 is above 32 periods a week"}});
        if(!MEM.APPROVALS.some(a=>a.type==="expense"))
          MEM.APPROVALS.unshift({id:"AP-"+(MEM.SEQ.AP++),type:"expense",title:"Smart boards for 4 classrooms · ₹1,20,000",by:(MEM.OFFICE.find(o=>o.okey==="accounts")||Pr).id,chain:["accounts","principal","director"],step:2,sla:"3 working days",raised:"Yesterday 15:20",
            data:{head:"Smart boards, 4 classrooms",vendor:"EduTech Systems",amount:120000,reason:"Classes 9-A, 10-A, 10-B and 12-A"}});
        const ch=[JSON.stringify(MEM.APPROVALS)!==was&&"APPROVALS",JSON.stringify(MEM.SEQ)!==wasSeq&&"SEQ"].filter(Boolean);
        if(ch.length)await save(ch);
        D.setMeta("mig_director",new Date().toISOString());
      }
      /* v67's one-time "give the Exam work duty to someone" step is gone (22 Dec 2026): roles change only when the admin changes them. */
      /* the admin login: one office record with okey "admin" (data entry, data security, corrections) */
      if(!MEM.OFFICE.some(o=>o.okey==="admin")){
        const ids=new Set([...MEM.TEACHERS,...MEM.OFFICE].map(x=>x.id));let id="EMP-200";for(let n=200;ids.has(id);n++)id="EMP-"+String(n+1).padStart(3,"0");
        MEM.OFFICE.push({id,n:"Vijay Kumar",okey:"admin",qual:"B.Sc Computer Science",joined:"Jun 2021",basic:32000,police:"Jun 2021",phone:"+91 98450 10200",email:"admin@school.edu.in"});
        await save(["OFFICE"]);log.log("Admin login added: "+id);
      }
      /* hostel: a warden login, rooms in a boys' and a girls' block, and some students from classes 6 to 12 who stay there */
      if(MEM.HSTL){const H=MEM.HSTL,ch=[];
        if(!DEMO_OFF&&!MEM.OFFICE.some(o=>o.okey==="warden")){
          const ids=new Set([...MEM.TEACHERS,...MEM.OFFICE,...(MEM.WORKERS||[])].map(x=>x.id));let n=260;while(ids.has("EMP-"+n))n++;
          MEM.OFFICE.push({id:"EMP-"+n,n:"Kavitha Raman",okey:"warden",qual:"M.A, B.Ed",joined:"Jun 2019",basic:30000,police:"Jun 2023",phone:"+91 98450 10260",email:"warden@school.edu.in"});
          if(MEM.LEAVE_BAL){MEM.LEAVE_BAL["EMP-"+n]={CL:12,SL:12,EL:0};ch.push("LEAVE_BAL");}ch.push("OFFICE");
        }
        if(!H.rooms.length){
          ["B","G"].forEach(b=>{for(let i=1;i<=8;i++)H.rooms.push({id:b+"-"+(100+i),block:b,beds:4});});
          const pick=DEMO_OFF?[]:MEM.STUDENTS.filter(s=>{const g=parseInt(s.cls,10);return g>=6&&!s.rte;}).filter((s,i)=>i%6===0).slice(0,40);
          const free={B:H.rooms.filter(r=>r.block==="B").flatMap(r=>[...Array(r.beds)].map((_,b)=>[r.id,b])),G:H.rooms.filter(r=>r.block==="G").flatMap(r=>[...Array(r.beds)].map((_,b)=>[r.id,b]))};
          pick.forEach((s,i)=>{s.hostel=true;s.route=null;s.stop=null;if(i%9===8)return;
            const spot=free[s.gender==="F"?"G":"B"].shift();if(spot)H.stay[s.id]={room:spot[0],bed:spot[1],since:"Jun 2026"};});
          const w=MEM.OFFICE.find(o=>o.okey==="warden");H.phone=w?w.phone:"";
          ch.push("HSTL","STUDENTS");
        }
        if(MEM.FEE_PLAN&&MEM.FEE_PLAN.hostel==null){MEM.FEE_PLAN.hostel=24000;ch.push("FEE_PLAN");}
        if(ch.length){await save([...new Set(ch)]);log.log("Hostel set up.");}
      }
      /* the principal's signature: start with the one the school gave (public/img/principal-sign.png, never put online) */
      if(MEM.SIGNS&&!MEM.SIGNS.principal){const f=path.join(PUB,"img","principal-sign.png");
        if(fs.existsSync(f)){MEM.SIGNS.principal="data:image/png;base64,"+fs.readFileSync(f).toString("base64");MEM.SIGNS.at=new Date().toISOString();MEM.SIGNS.by="School";await save(["SIGNS"]);}}
      /* P.E.T: two physical education teachers who take the Games periods */
      const PE="Physical Education";
      if(!DEMO_OFF&&!MEM.TEACHERS.some(t=>(t.subs||[]).includes(PE))){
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
        await save(["TEACHERS","LEAVE_BAL","ASSIGN","GRID"]);log.log("P.E.T added: "+pets.map(t=>t.id+" "+t.n).join(", "));
      }
      /* 2 Jan 2027, once (user's request): remove the built-in demo data (server/demo-clean.js). A copy of every record
         is kept first in vv:demo-backup-2027-01-02. VV_DEMO=1 (the tests) keeps the demo school. */
      if(DEMO_OFF&&!D.metaGet("demoCleared")&&await kv.one(["SET",P+"once:demo-clean",new Date().toISOString(),"NX"])==="OK"){
        await D.flush();
        const names=Object.keys(MEM);
        await kv.pipe([["HSET",P+"demo-backup-2027-01-02",...names.flatMap(n=>[n,JSON.stringify(MEM[n])])]]);
        const ch=require("./demo-clean.js").clean(MEM,D.seedDump().dump);
        if(ch.length)await save(ch);
        await D.metaUpdate("demoCleared",()=>new Date().toISOString()+" · "+ch.length+" records changed");
        log.log("Demo data removed: "+ch.length+" records changed ("+ch.join(", ")+")");
      }
      /* 2 Jan 2027, once (user's request): the school's staff list (server/staff-import-2027-01-02.json, kept out of git)
         is added as faculty; the employee code is the ID and the login username. The admin then gives each person their role. Existing IDs are skipped. */
      {const f=path.join(__dirname,"staff-import-2027-01-02.json");
        if(DEMO_OFF&&fs.existsSync(f)&&!D.metaGet("staffImport20270102")&&await kv.one(["SET",P+"once:staff-import-2027-01-02",new Date().toISOString(),"NX"])==="OK"){
          let rows=[];try{rows=JSON.parse(fs.readFileSync(f,"utf8"));}catch(e){log.error("staff list: "+e.message);}
          const have=new Set([...MEM.TEACHERS,...MEM.OFFICE,...(MEM.WORKERS||[])].map(x=>String(x.id).toUpperCase()));let n=0;
          rows.forEach(r=>{const id=String(r.code||"").trim(),nm=String(r.n||"").trim();if(!/^\d{3,6}$/.test(id)||!nm||have.has(id))return;have.add(id);
            MEM.TEACHERS.push({id,n:nm,qual:"—",joined:"—",basic:0,police:"Pending",phone:"",email:"",addr:"",emName:"",emPhone:"",
              subs:[],exp:0,tet:"—",tetTill:"—",train:0,duties:{tt:false,et:false,obs:false},ct:null});
            if(MEM.LEAVE_BAL&&!MEM.LEAVE_BAL[id])MEM.LEAVE_BAL[id]={CL:12,SL:12,EL:0};n++;});
          if(n)await save(["TEACHERS","LEAVE_BAL"]);
          await D.metaUpdate("staffImport20270102",()=>new Date().toISOString()+" · "+n+" added");
          log.log("Staff list added: "+n+" staff");}}
      /* 2 Jan 2027, once: staff from the list who got an "EMP-" ID get their plain employee code as the ID (it is the
         username too). Every record, password and username that names the old ID moves to the new one. */
      if(DEMO_OFF&&!D.metaGet("staffPlainIds")&&await kv.one(["SET",P+"once:staff-plain-ids",new Date().toISOString(),"NX"])==="OK"){
        const f=path.join(__dirname,"staff-import-2027-01-02.json");let rows=[];try{rows=JSON.parse(fs.readFileSync(f,"utf8"));}catch(e){}
        const all=()=>[...MEM.TEACHERS,...MEM.OFFICE,...(MEM.WORKERS||[])];const map={};
        rows.forEach(r=>{const code=String(r.code||"").trim(),old="EMP-"+code;if(/^\d{3,6}$/.test(code)&&all().some(x=>x.id===old)&&!all().some(x=>x.id===code))map[old]=code;});
        const olds=Object.keys(map);
        if(olds.length){
          const move=v=>{if(typeof v==="string"&&map[v])return map[v];if(Array.isArray(v))return v.map(move);
            if(v&&typeof v==="object")return Object.fromEntries(Object.entries(v).map(([k,x])=>[map[k]||k,move(x)]));return v;};
          const ch=Object.keys(MEM).filter(n=>olds.some(o=>(JSON.stringify(MEM[n])||"").includes(JSON.stringify(o))));
          ch.forEach(n=>{MEM[n]=move(MEM[n]);});if(ch.length)await save(ch);
          const pw=kv.hash(await kv.one(["HGETALL",P+"pw"]));const cmds=[];
          olds.forEach(o=>{if(pw[o])cmds.push(["HSET",P+"pw",map[o],pw[o]],["HDEL",P+"pw",o]);});
          if(cmds.length){cmds.push(["INCR",P+"pwrev"]);await kv.pipe(cmds);}
          for(const o of olds)await dropAll(o);}
        await D.metaUpdate("staffPlainIds",()=>new Date().toISOString()+" · "+olds.length+" moved");
        log.log("Staff IDs set to the employee code: "+olds.length);
      }
      /* 2 Jan 2027, once (user's request): the demo principal (EMP-001) is removed. The admin gives the principal role
         to a real staff member from Staff and roles. */
      if(DEMO_OFF&&!D.metaGet("noDemoPrincipal")&&await kv.one(["SET",P+"once:no-demo-principal",new Date().toISOString(),"NX"])==="OK"){
        const demo=x=>x.id==="EMP-001"&&["Principal","Dr. Anjali Deshpande"].includes(x.n);
        const had=[...MEM.OFFICE,...MEM.TEACHERS].filter(demo).length;
        if(had){MEM.OFFICE=MEM.OFFICE.filter(x=>!demo(x));MEM.TEACHERS=MEM.TEACHERS.filter(x=>!demo(x));
          const ch=["OFFICE","TEACHERS"];if(MEM.LEAVE_BAL&&MEM.LEAVE_BAL["EMP-001"]){delete MEM.LEAVE_BAL["EMP-001"];ch.push("LEAVE_BAL");}
          await save(ch);await kv.pipe([["HDEL",P+"pw","EMP-001"],["INCR",P+"pwrev"]]);D.PW.delete("EMP-001");await dropAll("EMP-001");
          await D.metaUpdate("loginNames",cur=>{let o={};try{o=JSON.parse(cur||"{}")||{};}catch(e){return cur;}if(!o["EMP-001"])return cur;delete o["EMP-001"];return JSON.stringify(o);});}
        await D.metaUpdate("noDemoPrincipal",()=>new Date().toISOString()+" · "+had+" removed");
        log.log("Demo principal removed: "+had);
      }
      /* 2 Jan 2027, once (user's request): the first password is vvm1234 for everyone. Every saved password is cleared
         again except the admin's (ADMINVVM keeps VVM123); old rows kept in vv:pw:backup-2027-01-02b; everyone signed out. */
      if(!D.metaGet("mig_pw_vvm1234")&&await kv.one(["SET",P+"once:pw-vvm1234",new Date().toISOString(),"NX"])==="OK"){
        const admins=new Set(MEM.OFFICE.filter(o=>o.okey==="admin").map(o=>o.id));
        const old=kv.hash(await kv.one(["HGETALL",P+"pw"]));const ids=Object.keys(old).filter(k=>!admins.has(k));
        if(ids.length){await kv.pipe([["HSET",P+"pw:backup-2027-01-02b",...ids.flatMap(k=>[k,old[k]])]]);
          await kv.pipe([["HDEL",P+"pw",...ids],["INCR",P+"pwrev"]]);ids.forEach(k=>D.PW.delete(k));}
        const keep=(await D.sessAll()).filter(r=>!(r.role==="office"&&admins.has(r.uid))).map(r=>r.token);
        if(keep.length)await D.sessDel(keep);
        await D.metaUpdate("mig_pw_vvm1234",()=>new Date().toISOString()+" · "+ids.length+" cleared");
        log.log("Passwords reset to vvm1234: "+ids.length+" cleared (admin kept)");
      }
      /* 2 Jan 2027, once (user's request): the demo director login is removed: its password, open logins, photo and
         username. Skipped if a staff member is already the director (their director password is kept). */
      if(DEMO_OFF&&!D.metaGet("noDemoDirector")&&await kv.one(["SET",P+"once:no-demo-director",new Date().toISOString(),"NX"])==="OK"){
        let what="kept (a staff member is director)";
        if(!MEM.OFFICE.some(o=>o.okey==="director")){
          await kv.pipe([["HDEL",P+"pw","director"],["INCR",P+"pwrev"],["HDEL",P+"avatars","director"]]);D.PW.delete("director");
          const n=await dropAll("director");
          await D.metaUpdate("loginNames",cur=>{let o={};try{o=JSON.parse(cur||"{}")||{};}catch(e){return cur;}if(!o.director)return cur;delete o.director;return JSON.stringify(o);});
          what="removed · "+n+" open login(s) signed out";}
        await D.metaUpdate("noDemoDirector",()=>new Date().toISOString()+" · "+what);log.log("Demo director login: "+what);}
      /* 2 Jan 2027, once: backups made before the one-month rule (this computer only) also go after 30 days */
      if(await kv.one(["SET",P+"once:histbak-expire",new Date().toISOString(),"NX"])==="OK"){
        await kv.pipe(["histbak","auditbak","pushlogbak"].map(k=>["EXPIRE",P+k,String(BAK_SECS)]));}
      /* 2 Jan 2027, once (user's request): every backup made so far is removed: the full backups and the history backups.
         The daily backup then starts again from today's records. */
      if(DEMO_OFF&&!D.metaGet("baksWiped")&&await kv.one(["SET",P+"once:baks-wiped-2027-01-02",new Date().toISOString(),"NX"])==="OK"){
        const files=(await bakList()).map(x=>x.file);
        const extra=[...await keysLike(P+"bak:"),...await keysLike(P+"histbak"),...await keysLike(P+"auditbak"),...await keysLike(P+"pushlogbak")];
        const del=[...new Set([...files.map(f=>P+"bak:"+f),...extra])];
        for(let i=0;i<del.length;i+=50)await kv.one(["DEL",...del.slice(i,i+50)]);
        await kv.one(["DEL",P+"baks"]);
        await D.metaUpdate("baksWiped",()=>new Date().toISOString()+" · "+del.length+" keys");log.log("All backups removed: "+files.length+" full backups, "+(del.length-files.length)+" other backup keys");}
      /* 2 Jan 2027, once (user's request): all old history is cleared (History page, Activity monitor, notifications sent) */
      if(DEMO_OFF&&!D.metaGet("histCleared")&&await kv.one(["SET",P+"once:hist-cleared-2027-01-02",new Date().toISOString(),"NX"])==="OK"){
        const r=await clearHistory();await D.metaUpdate("histCleared",()=>new Date().toISOString()+" · "+JSON.stringify(r));log.log("Old history cleared: "+JSON.stringify(r));}
      /* 2 Jan 2027, once (user's request): parents and students stay signed in (session timer "Never"). The admin can
         change it in System settings → Logins and sessions, for staff too. */
      if(DEMO_OFF&&!D.metaGet("famNever")&&await kv.one(["SET",P+"once:fam-never",new Date().toISOString(),"NX"])==="OK"){
        MEM.SYS=MEM.SYS&&typeof MEM.SYS==="object"?MEM.SYS:{};MEM.SYS.famMins=0;await save(["SYS"]);
        await D.metaUpdate("famNever",()=>new Date().toISOString());log.log("Parents and students: stay signed in");}
      /* 2 Jan 2027, once (user's request): syllabus progress left from the demo and from testing (lessons marked finished,
         their dates, ticked subtopics, examples and exercises) is cleared. Chapter lists, subtopic lists and textbooks
         stay. The old values are kept in vv:syl-backup-2027-01-02. */
      if(DEMO_OFF&&!D.metaGet("sylProgressReset")&&await kv.one(["SET",P+"once:syl-progress-reset",new Date().toISOString(),"NX"])==="OK"){
        const Y=MEM.SYLLABUS||{};let n=0;
        await kv.one(["SET",P+"syl-backup-2027-01-02",JSON.stringify(Y)]);
        Object.keys(Y).forEach(k=>{const y=Y[k];if(!y||typeof y!=="object")return;
          const had=(+y.done>0)||["dates","subDone","exDone","exmDone"].some(f=>y[f]&&Object.keys(y[f]).length);
          if(!had)return;y.done=0;["dates","subDone","exDone","exmDone"].forEach(f=>delete y[f]);n++;});
        if(n)await save(["SYLLABUS"]);
        await D.metaUpdate("sylProgressReset",()=>new Date().toISOString()+" · "+n+" cleared");
        log.log("Syllabus progress cleared: "+n);
      }
      /* 2 Jan 2027, once (user's request): 27087 VR joins the staff list; any code in the list file that is not on the
         staff yet is added as faculty, the same way as the first import */
      {const f=path.join(__dirname,"staff-import-2027-01-02.json");
        if(DEMO_OFF&&fs.existsSync(f)&&!D.metaGet("staffAdd27087")&&await kv.one(["SET",P+"once:staff-add-27087",new Date().toISOString(),"NX"])==="OK"){
          let rows=[];try{rows=JSON.parse(fs.readFileSync(f,"utf8"));}catch(e){log.error("staff list: "+e.message);}
          const have=new Set([...MEM.TEACHERS,...MEM.OFFICE,...(MEM.WORKERS||[])].flatMap(x=>[String(x.id).toUpperCase(),String(x.id).replace(/^EMP-/,"")]));let n=0;
          rows.forEach(r=>{const id=String(r.code||"").trim(),nm=String(r.n||"").trim();if(!/^\d{3,6}$/.test(id)||!nm||have.has(id))return;have.add(id);
            MEM.TEACHERS.push({id,n:nm,qual:"—",joined:"—",basic:0,police:"Pending",phone:"",email:"",addr:"",emName:"",emPhone:"",
              subs:[],exp:0,tet:"—",tetTill:"—",train:0,duties:{tt:false,et:false,obs:false},ct:null});
            if(MEM.LEAVE_BAL&&!MEM.LEAVE_BAL[id])MEM.LEAVE_BAL[id]={CL:12,SL:12,EL:0};n++;});
          if(n)await save(["TEACHERS","LEAVE_BAL"]);
          await D.metaUpdate("staffAdd27087",()=>new Date().toISOString()+" · "+n+" added");
          log.log("Staff added from the list: "+n);}}
      /* 2 Jan 2027, once (user's request): the local test login "vr" was removed; its test people go too */
      if(!D.metaGet("vrRemoved")&&await kv.one(["SET",P+"once:vr-removed",new Date().toISOString(),"NX"])==="OK"){
        const isT=x=>x&&x.test===true&&/^VR(-[A-Z]+)?$/.test(String(x.id));const ids=new Set();const ch=[];
        ["TEACHERS","OFFICE","STUDENTS"].forEach(n=>{const L=MEM[n]||[],keep=L.filter(x=>{if(isT(x)){ids.add(x.id);return false;}return true;});if(keep.length!==L.length){MEM[n]=keep;ch.push(n);}});
        if(MEM.LEAVE_BAL&&[...ids].some(i=>MEM.LEAVE_BAL[i])){ids.forEach(i=>delete MEM.LEAVE_BAL[i]);ch.push("LEAVE_BAL");}
        if(ch.length)await save(ch);
        const tk=(await D.sessAll()).filter(r=>r.test||ids.has(r.uid)).map(r=>r.token);if(tk.length)await D.sessDel(tk);
        await D.metaUpdate("vrRemoved",()=>new Date().toISOString()+" · "+ids.size+" removed");
        if(ids.size)log.log("Test login people removed: "+[...ids].join(", "));
      }
      /* 2 Jan 2027, once (user's request): staff member EMP-281 (Anand Pillaij) removed completely: the staff record,
         subject allotments, leave balance, timetable cells, login, sessions, photo and login name. Sent emails stay (they
         also record other staff's changes). Everything removed is copied first to vv:staff-backup-EMP-281. */
      /* removes one staff member completely (used for EMP-281 and 27087); everything removed is backed up first */
      async function removeStaff(id,metaKey,onceKey){
        if(D.metaGet(metaKey)||await kv.one(["SET",P+onceKey,new Date().toISOString(),"NX"])!=="OK")return;
        await D.flush();const wasDir=(MEM.OFFICE||[]).some(o=>o&&o.id===id&&o.okey==="director");const bak={},ch=[];const keep=n=>{if(!(n in bak))bak[n]=JSON.stringify(MEM[n]);if(!ch.includes(n))ch.push(n);};
        ["TEACHERS","OFFICE","WORKERS"].forEach(n=>{const L=MEM[n];if(Array.isArray(L)&&L.some(x=>x&&x.id===id)){keep(n);MEM[n]=L.filter(x=>!(x&&x.id===id));}});
        ["SUBS","ASSIGN"].forEach(n=>{const o=MEM[n];if(o&&typeof o==="object"&&!Array.isArray(o))for(const k of Object.keys(o))if(o[k]===id){keep(n);delete o[k];}});
        ["LEAVE_BAL","SATT_MONTH","PAYPLAN"].forEach(n=>{const o=MEM[n];if(o&&typeof o==="object"&&!Array.isArray(o)&&id in o){keep(n);delete o[id];}});
        if(MEM.GRID)Object.values(MEM.GRID).forEach(days=>Object.values(days||{}).forEach(ps=>Object.values(ps||{}).forEach(c=>{if(c&&c.t===id){keep("GRID");c.t=null;}})));
        if(Object.keys(bak).length)await kv.pipe([["HSET",P+"staff-backup-"+id,...Object.entries(bak).flat()]]);
        if(ch.length)await save(ch);
        /* the director signs in under the key "director": a new director must not inherit this password or photo */
        const keys=wasDir?[id,"director"]:[id];
        await kv.pipe([["HDEL",P+"pw",...keys],["HDEL",P+"avatars",...keys],["INCR",P+"pwrev"]]);keys.forEach(k=>D.PW.delete(k));
        await D.metaUpdate("loginNames",cur=>{let o={};try{o=JSON.parse(cur||"{}")||{};}catch(e){return cur;}let hit=false;keys.forEach(k=>{if(o[k]){delete o[k];hit=true;}});return hit?JSON.stringify(o):cur;});
        const tk=(await D.sessAll()).filter(r=>r.uid===id||(wasDir&&r.role==="director")).map(r=>r.token);if(tk.length)await D.sessDel(tk);
        await D.metaUpdate(metaKey,()=>new Date().toISOString()+" · "+(ch.join(", ")||"not found"));
        log.log("Staff "+id+" removed: "+(ch.join(", ")||"not found"));
      }
      await removeStaff("EMP-281","rmEmp281","once:rm-emp-281");
      /* 2 Jan 2027, once (user's request): 27087 VR removed from the staff list (was the director; the school then has no
         director until the admin gives the role to someone). Also taken out of staff-import-2027-01-02.json. */
      await removeStaff("27087","rm27087","once:rm-27087");
      /* 2 Jan 2027, once (user's request): no classes, the syllabus stays (server/demo-clean.js cleanClasses) */
      if(DEMO_OFF&&!D.metaGet("classesCleared")&&await kv.one(["SET",P+"once:class-clean",new Date().toISOString(),"NX"])==="OK"){
        await D.flush();
        await kv.pipe([["HSET",P+"class-backup-2027-01-02",...["SECTIONS","GRID","ASSIGN"].flatMap(n=>[n,JSON.stringify(MEM[n])])]]);
        const ch=require("./demo-clean.js").cleanClasses(MEM,D.seedDump().dump);
        if(ch.length)await save(ch);
        await D.metaUpdate("classesCleared",()=>new Date().toISOString()+" · "+ch.join(", "));
        log.log("Classes removed: "+(ch.join(", ")||"nothing to change"));
      }
      await D.flush();
    }catch(e){log.error("migration: "+e.message);await D.reload(Object.keys(MEM));}
  }
  let STARTED=null;
  const start=()=>STARTED||(STARTED=(async()=>{await D.ready();await locked(migrate);bg(push.versionCheck(PUB));})().catch(e=>{STARTED=null;throw e;}));

  /* ---------------- deleted items (the bin): vv:binx (id → details), vv:bini (id → the item) ---------------- */
  /* anything removed from a record is kept here for SYS.binDays days (30 by default), so the admin can put it back */
  const BINADD=kv.script(`local last=0 for i=1,#ARGV,2 do last=redis.call('INCR',KEYS[1]) redis.call('HSET',KEYS[2],last,'{"id":'..last..','..string.sub(ARGV[i],2)) redis.call('HSET',KEYS[3],last,ARGV[i+1]) end return last`,
    (C,K,A)=>{let last=0;for(let i=0;i<A.length;i+=2){last=C.INCR(K[0]);C.HSET(K[1],String(last),'{"id":'+last+","+A[i].slice(1));C.HSET(K[2],String(last),A[i+1]);}return last;});
  const NO_BIN=new Set(["SEQ","READ_BY","CERT_SEQ","AUDIT","MSG_LOG","EMAILS","SATT","TODAY_REG","TODAY_REG_AN","ATT_LOG","STAFF_TODAY","SUBS","SYS","CONSENT","HOMEWORK_DONE"]);
  const labelOf=(x,k)=>{if(x&&typeof x==="object"&&!Array.isArray(x)){const nm=x.name||x.n||x.title||x.subject||x.sub||x.note||x.text||"";const id=x.id||x.rc||x.acc||"";return String([id,nm].filter(Boolean).join(" · ")||k||"item").slice(0,160);}return String(k!=null?k+": ":"")+String(JSON.stringify(x)).slice(0,120);};
  function toBin(sess,name,a,b,out){
    if(NO_BIN.has(name)||a==null)return;
    const t=Date.now(),who=sess?whoAmI(sess).name:"server",uid=sess?sess.uid:"";
    const put=(k,x)=>{try{const item=JSON.stringify(x);out.push(JSON.stringify({at:t,coll:name,k:k==null?null:String(k),label:labelOf(x,k),uid,name:who,size:item.length}),item);}catch(e){}};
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
  async function binList(){const h=kv.hash(await kv.one(["HGETALL",P+"binx"]));return Object.values(h).map(v=>{try{return JSON.parse(v);}catch(e){return null;}}).filter(Boolean).sort((a,b)=>b.id-a.id);}

  /* ---------------- passwords and logins ---------------- */
  /* 2 Jan 2027 (user's request): one first password for every account that has none saved (now vvm1234).
     It is temporary: whoever signs in with it must choose their own password at once. */
  const FIRST_PW="vvm1234";
  /* 2 Jan 2027 (user's request): parents have their own common first password, vvmp; students keep vvm1234 */
  const PARENT_FIRST_PW="vvmp";
  const DEFAULT_PW={director:FIRST_PW,principal:FIRST_PW,teacher:FIRST_PW,office:FIRST_PW,parent:PARENT_FIRST_PW,student:FIRST_PW};
  /* async scrypt: hashing runs on libuv's thread pool, so it never blocks the single event-loop thread
     (raise UV_THREADPOOL_SIZE to use more cores under a login burst). Same cost per hash, but parallel. */
  const hashPw=(pw,salt)=>new Promise((res,rej)=>crypto.scrypt(String(pw),salt,32,(e,dk)=>e?rej(e):res(dk.toString("hex"))));
  const PROD=!!process.env.VV_PROD; /* VV_PROD: no first password at all, only saved passwords work */
  async function checkPw(uid,kind,pw){
    const row=D.PW.get(uid);
    if(row){const h=await hashPw(pw,row.salt);return crypto.timingSafeEqual(Buffer.from(h,"hex"),Buffer.from(row.hash,"hex"));}
    if(PROD)return false;
    const def=DEFAULT_PW[kind]||"";
    return pw.length===def.length&&crypto.timingSafeEqual(Buffer.from(pw),Buffer.from(def));
  }
  async function setPw(uid,pw,personal){const salt=crypto.randomBytes(16).toString("hex"),h=await hashPw(pw,salt),at=new Date().toISOString();await D.setPw(uid,salt,h,at,!!personal);}
  /* a password the user chose themselves is "personal"; one set by admin/import/onboarding/reset is temporary and must be changed on next login */
  const mustChangePw=key=>{const row=D.PW.get(key);return !row||row.personal!==true;};
  const IDLE=24*3600e3; /* longest allowed; the real limit comes from System settings */
  const famSess=s=>s.role==="student";
  /* 2 Jan 2027: 0 = "Never (stay signed in)": the login is not signed out for not being used */
  const idleOf=s=>{const v=SYSV()[famSess(s)?"famMins":"staffMins"];if(v===0||v==="0")return Infinity;return Math.min(IDLE,Math.max(5,+v||60)*60e3);};
  const COOKIE_AGE=400*24*3600; /* the cookie can live long; the server still signs a login out by the session timer */
  /* who may still use the ERP while the admin has it closed for maintenance */
  /* 2 Jan 2027 (user's request): only the admin stays during maintenance; the principal and director are signed out too */
  const maintOk=s=>s.role==="office"&&s.okey==="admin";
  const NO_PORTAL=["librarian","nurse","accounts"]; /* portals removed: these staff stay on record but have no login */
  function resolveLogin(tab,user){
    const u=String(user||"").trim().toUpperCase();
    /* 2 Jan 2027: staff sign in with their employee code only. The director is the staff member the admin made
       director; the word "director" works only while nobody is. */
    /* 2 Jan 2027 (user's request): the demo director login is gone; the director is the staff member the admin made
       director and signs in with their employee code. The word "director" works only in the tests (VV_DEMO). */
    if(tab==="director"){const d=MEM.OFFICE.find(o=>o.okey==="director");
      return (d?u===String(d.id).toUpperCase():(!!process.env.VV_DEMO&&u==="DIRECTOR"))?{role:"director",uid:"director",kind:"director"}:null;}
    if(tab==="principal"){const m=MEM.OFFICE.find(o=>o.okey==="principal"&&(String(o.id).toUpperCase()===u||(!!process.env.VV_DEMO&&u==="PRINCIPAL")));return m?{role:"principal",uid:m.id,kind:"principal"}:null;}
    if(tab==="teacher"){const t=MEM.TEACHERS.find(x=>x.id===u);return t?{role:"teacher",uid:t.id,kind:"teacher"}:null;}
    if(tab==="admin"){const o=MEM.OFFICE.find(x=>x.id===u&&x.okey==="admin");return o?{role:"office",uid:o.id,okey:o.okey,kind:"office"}:null;}
    /* v67: the exam cell login is closed; exam work is a faculty duty now */
    if(tab==="examcell")return MEM.OFFICE.some(x=>x.id===u&&x.okey==="exam")?{noPortal:true}:null;
    if(tab==="office"&&MEM.OFFICE.some(x=>x.id===u&&(NO_PORTAL.includes(x.okey)||x.okey==="exam")))return {noPortal:true};
    if(tab==="office"){const o=MEM.OFFICE.find(x=>x.id===u&&x.okey!=="principal"&&x.okey!=="exam"&&x.okey!=="admin"&&x.okey!=="director");return o?{role:"office",uid:o.id,okey:o.okey,kind:"office"}:null;}
    if(tab==="family"){
      /* 2 Jan 2027 (user's request): parents sign in as "vvm" + the last four digits of the admission number
         (ST24037 -> vvm4037). That name is for the parent only. Two children of one family may share it; two
         different families sharing the same four digits must use the full admission number. */
      const m=/^VVM(\d{4})$/.exec(u);
      if(m){const hit=MEM.STUDENTS.filter(x=>String(x.id).replace(/\D/g,"").slice(-4)===m[1]);
        if(!hit.length)return null;
        if(new Set(hit.map(x=>x.fam||x.id)).size>1)return {ambiguous:true};
        return {role:"student",uid:hit[0].id,kind:"family",parentOnly:true};}
      const s=MEM.STUDENTS.find(x=>x.id===u);return s?{role:"student",uid:s.id,kind:"family"}:null;}
    return null;
  }
  /* custom login names ("usernames"): a name the user picks to log in with instead of their ID. The internal
     ID never changes; it is only mapped. Setting one disables the ID for login. Stored in the setting
     "loginNames" as { <lockKey>: {name, tab, loginId} }. Admin can clear one (My account → Logins). */
  let _aliasSrc=null,_aliasMaps=null;
  function aliasMaps(){
    const src=D.metaGet("loginNames")||"";
    if(src===_aliasSrc&&_aliasMaps)return _aliasMaps;
    let obj={};try{obj=JSON.parse(src||"{}")||{};}catch(e){obj={};}
    const nameToId=new Map(),disabled=new Set();
    for(const k in obj){const e=obj[k];if(!e||!e.name||!e.tab)continue;
      nameToId.set(e.tab+"|"+String(e.name).toLowerCase(),String(e.loginId||""));
      disabled.add(e.tab+"|"+String(e.loginId||"").toUpperCase());}
    _aliasSrc=src;_aliasMaps={nameToId,disabled,byKey:obj};return _aliasMaps;
  }
  function loginIdentity(sess){
    if(sess.role==="director")return {tab:"director",loginId:"DIRECTOR"};
    if(sess.role==="principal")return {tab:"principal",loginId:sess.uid};
    if(sess.role==="office")return {tab:sess.okey==="admin"?"admin":"office",loginId:sess.uid};
    if(sess.role==="teacher")return {tab:"teacher",loginId:sess.uid};
    return {tab:"family",loginId:sess.uid};
  }
  function findUser(tab,user){
    const AL=aliasMaps();
    const viaAlias=AL.nameToId.get(tab+"|"+String(user||"").trim().toLowerCase());
    const u=resolveLogin(tab,viaAlias!==undefined?viaAlias:user);
    if(!u||u.noPortal||u.ambiguous)return u;
    /* the ID stops working once a custom name is set (the chosen name must be used instead) */
    if(viaAlias===undefined&&AL.disabled.has(tab+"|"+String(u.uid).toUpperCase()))return null;
    return u;
  }
  const MULTI=!!(process.env.VERCEL||process.env.VV_MULTI);
  const lockKeyOf=s=>s.role==="student"?s.uid+(s.parent?":parent":":student"):s.uid;
  /* 2 Jan 2027 (user's request): the admin page (/admin) has its own sign-in cookie, so the admin and a main-page
     login (principal, teacher, parent...) can be open together in one browser. The page says which portal it is
     (X-VV-Portal); links and pictures are told apart by the page they came from (Referer). */
  const portalOf=req=>{const h=String(req.headers["x-vv-portal"]||"");if(h==="admin"||h==="main")return h;
    const r=String(req.headers.referer||"");return /^https?:\/\/[^/]+\/admin(?:[/?#]|$)/.test(r)?"admin":"main";};
  const cookieOf=req=>portalOf(req)==="admin"?"vv_asid":"vv_sid";
  const isAdminSess=s=>s&&s.role==="office"&&s.okey==="admin";
  async function sessionOf(req){
    const m=new RegExp("(?:^|;\\s*)"+cookieOf(req)+"=([a-f0-9]{64})").exec(req.headers.cookie||"");
    if(!m)return null;
    let s=await D.sessGet(m[1]);
    if(!s)return null;
    /* each page shows only its own kind of login: the admin only on /admin, everyone else only on the main page */
    if((portalOf(req)==="admin")!==isAdminSess(s))return null;
    const t=Date.now();
    if(t-s.seen>idleOf(s)){
      /* another server copy may have seen this login more recently: ask the store before signing out */
      const v=await kv.one(["HGET",P+"sess",m[1]]);s=v?JSON.parse(v):null;
      if(!s||t-s.seen>idleOf(s)){await D.sessDel([m[1]]);return null;}
    }
    if(SYSV().maint&&!maintOk(s)){await D.sessDel([m[1]]);return null;}
    if(s.role==="office"&&NO_PORTAL.includes(s.okey)){await D.sessDel([m[1]]);return null;}
    if(t-s.seen>Math.max(60e3,Math.min(5*60e3,idleOf(s)/4))){s={...s,seen:t};D.sessTouch(m[1],s);}
    return {token:m[1],uid:s.uid,role:s.role,okey:s.okey||null,parent:!!s.parent};
  }
  /* sign out every device of a login */
  async function dropAll(uid,parent,family){
    const all=await D.sessAll();
    const mine=all.filter(r=>r.uid===uid&&(family===false?true:(r.role!=="student"||!!r.parent===!!parent)));
    return D.sessDel(mine.map(r=>r.token));
  }
  /* account locks: a shared setting */
  const LOCKS=()=>{try{return new Set(JSON.parse(D.metaGet("locks")||"[]"));}catch(e){return new Set();}};
  const saveLocks=L=>D.setMeta("locks",JSON.stringify([...L]));
  async function accounts(){
    const pwRows=new Map([...D.PW].map(([u,r])=>[u,r.changed]));
    const live=new Map();(await D.sessAll()).forEach(r=>{const k=r.role==="student"?r.uid+(r.parent?":parent":":student"):r.uid;const x=live.get(k)||{n:0,seen:0};x.n++;x.seen=Math.max(x.seen,r.seen);live.set(k,x);});
    const L=LOCKS();
    const row=(key,uid,name,kind,who,extra)=>({key,uid,name,kind,who,pw:pwRows.has(key)?"changed "+String(pwRows.get(key)||"").slice(0,10):"demo password",locked:L.has(key),sessions:(live.get(key)||{}).n||0,seen:(live.get(key)||{}).seen||0,...extra});
    const out=[];
    {const d=MEM.OFFICE.find(o=>o.okey==="director");if(d||process.env.VV_DEMO)out.push(row("director","director",d?d.n+" ("+d.id+")":"Director","director","Director",{protect:true}));}
    MEM.OFFICE.filter(o=>!NO_PORTAL.includes(o.okey)).forEach(o=>out.push(row(o.id,o.id,o.n,o.okey==="principal"?"principal":"office",o.okey==="principal"?"Principal":(OFFICE_TITLE[o.okey]||"Office"),{protect:o.okey==="admin"})));
    MEM.TEACHERS.forEach(t=>out.push(row(t.id,t.id,t.n,"teacher","Faculty",{})));
    MEM.STUDENTS.forEach(st=>{out.push(row(st.id+":parent",st.id,st.father||st.name+"'s parent","parent","Parent of "+st.name+" · "+st.cls,{}));out.push(row(st.id+":student",st.id,st.name,"student","Student · "+st.cls,{}));});
    const AL=aliasMaps().byKey;out.forEach(r=>{const e=AL[r.key];if(e&&e.name)r.loginName=e.name;});
    return out;
  }
  /* wrong tries: counted per address AND tab+login name (behind a proxy many people share one address); 8 in 10 minutes */
  const failKeyOf=k=>P+"fail:"+crypto.createHash("sha1").update(k).digest("hex");
  const tooMany=async k=>+(await kv.one(["GET",failKeyOf(k)])||0)>=8;
  const failed=k=>kv.pipe([["SET",failKeyOf(k),"0","NX","EX","600"],["INCR",failKeyOf(k)]]);
  const clearFails=k=>kv.one(["DEL",failKeyOf(k)]);
  /* the visitor's address; in the cloud (behind the proxy) the last X-Forwarded-For entry, which the proxy itself adds */
  function ipOf(req){
    if(MULTI){const f=String(req.headers["x-forwarded-for"]||"");if(f.trim()){const p=f.split(",");const last=p[p.length-1].trim();if(last)return last.slice(0,64);}}
    return (req.socket&&req.socket.remoteAddress)||"?";
  }

  /* ---------------- http helpers ---------------- */
  const CSP="default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
  function headers(extra){return Object.assign({"X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin","X-Frame-Options":"DENY","Content-Security-Policy":CSP,"Cache-Control":"no-store"},extra);}
  function json(res,code,obj,extra){const b=JSON.stringify(obj);res.writeHead(code,headers(Object.assign({"Content-Type":"application/json; charset=utf-8"},extra)));res.end(b);}
  function body(req,limit){
    if(req.body!==undefined&&!(req.body&&typeof req.body.pipe==="function")){ /* a host that already read the body */
      const raw=Buffer.isBuffer(req.body)?req.body.toString("utf8"):typeof req.body==="string"?req.body:JSON.stringify(req.body||{});
      if(Buffer.byteLength(raw)>limit)return Promise.reject(Object.assign(new Error("Too large"),{code:413}));
      try{return Promise.resolve(raw?JSON.parse(raw):{});}catch(e){return Promise.reject(Object.assign(new Error("Bad JSON"),{code:400}));}
    }
    return new Promise((ok,no)=>{let n=0;const parts=[];
      req.on("data",c=>{n+=c.length;if(n>limit){no(Object.assign(new Error("Too large"),{code:413}));req.destroy();return;}parts.push(c);});
      req.on("end",()=>{try{ok(n?JSON.parse(Buffer.concat(parts).toString("utf8")):{});}catch(e){no(Object.assign(new Error("Bad JSON"),{code:400}));}});
      req.on("error",no);});
  }
  const nowText=()=>{const d=new Date();return d.toLocaleDateString("en-IN",{day:"numeric",month:"short"})+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");};

  /* state for one session: every record, cut down to what this login may see */
  function stateFor(sess,names){const out={};for(const n of names)out[n]=redact(n,MEM[n],sess,MEM);return out;}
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
    if(sess.role==="director"){const d=MEM.OFFICE.find(o=>o.okey==="director");user={id:"director",n:d?d.n:"Director",okey:"director"};}
    else if(sess.role==="principal"||sess.role==="office")user=MEM.OFFICE.find(o=>o.id===sess.uid);
    else if(sess.role==="teacher")user=MEM.TEACHERS.find(t=>t.id===sess.uid);
    else user=MEM.STUDENTS.find(s=>s.id===sess.uid);
    const an=aliasMaps().byKey[lockKeyOf(sess)];
    return {role:sess.role,uid:sess.uid,okey:sess.okey||null,parent:!!sess.parent,name:user?(user.n||user.name):sess.uid,loginName:(an&&an.name)||null,mustPw:mustChangePw(lockKeyOf(sess))};
  }

  /* ---------------- history: who did what, and when (written by the server only) ---------------- */
  const OFFICE_TITLE={front:"Reception",accounts:"Accountant",exam:"Exam coordinator",hr:"HR",librarian:"Librarian",transport:"Transport head",gate:"Gate security",nurse:"Nurse",stores:"Stores",warden:"Hostel warden",admin:"Admin"};
  function roleOf(sess){if(!sess)return "";if(sess.role==="director")return "Director";if(sess.role==="principal")return "Principal";if(sess.role==="office")return OFFICE_TITLE[sess.okey]||"Office";if(sess.role==="teacher")return "Faculty";return sess.parent?"Parent":"Student";}
  const AREA={TEACHERS:"Staff",OFFICE:"Staff",STUDENTS:"Students",BOARDS:"Boards",GRID:"Timetable",ASSIGN:"Subject allotment",SUBS:"Substitution",SUBS_AUTO:"Substitution",STAFF_TODAY:"Staff attendance",
    TODAY_REG:"Attendance FN",TODAY_REG_AN:"Attendance AN",ATT_LOG:"Attendance of past days",HOMEWORK:"Homework",DIARY:"Class diary",SYLLABUS:"Syllabus",EXAMS:"Exams",MARKS:"Marks",LOCK:"Marks lock",REMARKS:"Report card remarks",PUBLISHED:"Results",
    CONCESSIONS:"Fee concessions",PAYMENTS:"Fee payments",PREV_DUES:"Arrears",REMINDERS:"Fee reminders",AUTOPAY:"Autopay",EXPENSES:"Expenses",FUNNEL:"Admissions",SEATS:"Admissions",ENQUIRIES:"Enquiries",APPLICATIONS:"Applications",
    CERTS:"Certificates",WINS:"Victory posts",ACHIEVE:"Sports achievements",FEEDBACK:"Student feedback",ASSESS:"Student records",SECTIONS:"Classes and sections",PROMO:"Year-end promotion",PTM_ATT:"Parent meeting attendance",ALUMNI:"Alumni",OD_FORMS:"On-duty forms",TC_REQ:"Transfer certificates",NOTICES:"Circulars",AUTO_RULES:"Auto messages",EVENTS:"Events",CONSENT:"Consent forms",PTM:"Parent meetings",PTM_MEET:"Parent meetings",CHATS:"Parent chat",
    ROUTES:"Transport",BOARDED:"Bus boarding",VISITORS:"Gate visitors",EARLY:"Early leave",HANDOVERS:"Child pickup",HEALTH:"Health",INCIDENTS:"Incidents",COUNSEL:"Counselling",LEAVE_BAL:"Leave",LEAVE_HISTORY:"Leave",
    ROSTER:"Duty roster",BOOKS:"Library",ISSUES:"Library",STOCK:"Stores",PURCHASES:"Purchases",TICKETS:"Help desk",BOOKINGS:"Room booking",HOSTEL:"Hostel",APPROVALS:"Approvals",MODULES:"Settings",CHECKLIST:"Checklist",
    ASSEMBLY:"Assembly",CAL:"Calendar",QP:"Question papers",QPAPERS:"Question papers",QEXAMS:"Exam names",MEETINGS:"Meetings",DATAREQ:"Data requests",EXAM_TT:"Exam timetable",WORK_HANDOVERS:"Work handover",OTHER_WORKS:"Other works",OBSERVATIONS:"Observation",
    WORKERS:"Support staff",SATT:"Staff attendance",SATT_MONTH:"Staff attendance",PAYRUNS:"Salary",PAYPLAN:"Salary plan",DIR_TASKS:"Director tasks",TBILLS:"Transport bills",FEE_PLAN:"Fee structure",SYS:"System settings",OLDDATA:"Old records",HSTL:"Hostel",GATELOG:"Gate register",GATE_REPORTS:"Gate register",TEAMS:"Teams",SPORT_ITEMS:"Sports items",SIGNS:"Principal's signature",SBILLS:"Sports bills",
    BUS_PAPERS:"Bus papers",CTESTS:"Class tests",VOUCHERS:"Transport vouchers",MESS:"Mess",FEE_REMIND_LOG:"Fee reminders",MAIL_SETUP:"Settings",MSG_LOG:"Messages",EMAILS:"Email"};
  const QUIET=new Set(["SEQ","READ_BY","CERT_SEQ","AUDIT","MSG_LOG","EMAILS"]);
  function hist(sess,kind,area,text,detail,ip,nameOverride){
    D.hist({at:Date.now(),uid:sess?sess.uid:"",name:nameOverride||(sess?whoAmI(sess).name:""),role:roleOf(sess),kind,area:area||"",text:String(text||"").slice(0,600),detail:detail?(JSON.stringify(detail).length<=4000?detail:JSON.stringify(detail).slice(0,4000)):null,ip:ip||""});
  }
  /* 2 Jan 2027 (user's request): the admin clears all history in one go: the History page (logins and changes, seen by
     the admin and director), the AUDIT list behind the Activity monitor (principal and director) and the list of
     phone notifications sent. A backup of each is kept first, for one month: vv:histbak:<time>, vv:auditbak:<time> and
     vv:pushlogbak:<time>. The database deletes them by itself after 30 days (EXPIRE); each clear has its own. */
  async function clearHistory(){
    await D.flush();
    const stamp=new Date().toISOString().slice(0,19).replace(/[-:]/g,"").replace("T","-"),HB=P+"histbak:"+stamp;
    let after=-Infinity,n=0,top=0;
    for(;;){const page=await kv.one(["ZRANGEBYSCORE",P+"hist",after===-Infinity?"-inf":"("+after,"+inf","LIMIT","0","2000"]);
      if(!page||!page.length)break;const args=[];
      page.forEach(r=>{let id=0;try{id=+JSON.parse(r).id||0;}catch(e){}args.push(String(id),r);if(id>top)top=id;});
      await kv.one(["ZADD",HB,...args]);n+=page.length;after=top;if(page.length<2000)break;}
    if(n){await kv.one(["EXPIRE",HB,String(BAK_SECS)]);await kv.one(["ZREMRANGEBYSCORE",P+"hist","-inf",String(top)]);}
    const au=Array.isArray(MEM.AUDIT)?MEM.AUDIT.length:0;
    await kv.one(["SET",P+"auditbak:"+stamp,JSON.stringify(MEM.AUDIT||[]),"EX",String(BAK_SECS)]);MEM.AUDIT=[];await save(["AUDIT"]);
    const pl=await D.metaFetch("push_log");let pn=0;try{pn=(JSON.parse(pl||"[]")||[]).length;}catch(e){}
    await kv.one(["SET",P+"pushlogbak:"+stamp,pl||"[]","EX",String(BAK_SECS)]);await D.metaUpdate("push_log",()=>"[]");
    return {history:n,activity:au,notifications:pn};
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

  /* ---------------- email: the school's mail account (a shared setting, never sent to browsers) ---------------- */
  const mailCfg=()=>{try{return JSON.parse(D.metaGet("smtp")||"null");}catch(e){return null;}};
  const mailReady=()=>{const c=mailCfg();return !!(c&&c.host&&c.from&&(c.pass||!c.user));};
  const stamp=()=>"Sent "+nowText();
  let OUTBOX_BUSY=false;
  /* oldest first, up to 300 in one go: pick under the lock, send without it, write the results under the lock */
  async function flushOutbox(){
    if(OUTBOX_BUSY||!mailReady())return;
    OUTBOX_BUSY=true;
    try{
      for(let round=0;round<15;round++){
        const todo=await locked(async()=>{await D.pull(true);return (MEM.EMAILS||[]).filter(e=>e.status==="Ready to send").reverse().slice(0,20).map(e=>({...e}));});
        if(!todo.length)break;
        const cfg=mailCfg(),done=new Map();
        for(const e of todo){
          try{if(!okAddr(String(e.addr||"")))throw new Error("no email address on record");await sendMail(cfg,{to:e.addr,toName:e.toName,subject:e.subject,text:e.body});done.set(e.id,stamp());}
          catch(err){done.set(e.id,"Not sent: "+String(err.message||err).slice(0,140));}
        }
        await locked(async()=>{for(let i=0;i<4;i++){await D.pull(true);(MEM.EMAILS||[]).forEach(e=>{if(done.has(e.id)&&e.status==="Ready to send")e.status=done.get(e.id);});
          if(await D.commit(["EMAILS"])!=null)break;await D.reload(["EMAILS"]);}await D.flush();});
      }
    }finally{OUTBOX_BUSY=false;}
  }
  /* ---------------- backups: a copy of every record and password, kept in the shared store (gzip) ---------------- */
  const BAK_RE=/^erp-[\d-]+\.json$/;
  async function bakList(){const h=kv.hash(await kv.one(["HGETALL",P+"baks"]));return Object.entries(h).map(([file,v])=>{try{return {file,...JSON.parse(v)};}catch(e){return null;}}).filter(Boolean).sort((a,b)=>b.at-a.at);}
  async function makeBackup(){
    const d=new Date(),pad=n=>String(n).padStart(2,"0");
    const f="erp-"+d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"-"+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds())+".json";
    const snap={made:d.toISOString(),rev:D.REVNO,records:MEM,passwords:Object.fromEntries(D.PW)};
    const raw=JSON.stringify(snap),gz=require("node:zlib").gzipSync(raw).toString("base64");
    await kv.pipe([["SET",P+"bak:"+f,gz],["HSET",P+"baks",f,JSON.stringify({size:raw.length,at:Date.now()})]]);
    return f;
  }
  /* 2 Jan 2027 (user's request): a backup can be read as a sheet (and saved as PDF in the browser) instead of a raw file.
     Only what people read: no passwords, no Aadhaar numbers. */
  function sheetOf(R,made){
    const A=x=>Array.isArray(x)?x:[],O=x=>x&&typeof x==="object"?x:{};
    const stu=A(R.STUDENTS),tch=A(R.TEACHERS),off=A(R.OFFICE),boards=O(R.BOARDS),rooms=O(O(R.SECTIONS).rooms);
    const TITLE={principal:"Principal",director:"Director",admin:"Admin",front:"Reception",accounts:"Accounts",hr:"HR",transport:"Transport",gate:"Gate",stores:"Stores",warden:"Warden",exam:"Exam cell"};
    /* the same classes the ERP shows: the built-in A and B sections (UKG to 12) less the ones the admin removed, plus added ones */
    const SEC=O(R.SECTIONS),hid=new Set(A(SEC.off)),base=["UKG",...Array.from({length:12},(_,i)=>String(i+1))].flatMap(g=>[g+"-A",g+"-B"]);
    const cls=[...new Set([...base,...A(SEC.added).map(x=>x&&x.id),...stu.map(x=>x.cls)].filter(Boolean))].filter(c=>!hid.has(c)||stu.some(x=>x.cls===c));
    const g=c=>{const k=String(c).split("-")[0];return k==="UKG"?0:k==="LKG"?-1:+k||99;};cls.sort((a,b)=>g(a)-g(b)||String(a).localeCompare(String(b)));
    return {made,counts:{students:stu.length,staff:tch.length+off.length,faculty:tch.length,office:off.length,classes:cls.length},
      students:stu.map(x=>({id:x.id,name:x.name,cls:x.cls,roll:x.roll,gender:x.gender||"",dob:x.dob||"",father:x.father||"",mother:x.mother||"",phone:x.phone||""})),
      staff:[...off.map(x=>({id:x.id,name:x.n,role:TITLE[x.okey]||x.okey||"Office",subs:"",phone:x.phone||"",email:x.email||""})),
             ...tch.map(x=>({id:x.id,name:x.n,role:"Faculty",subs:A(x.subs).join(", "),phone:x.phone||"",email:x.email||""}))],
      classes:cls.map(c=>{const ct=tch.find(x=>x.ct===c);return {cls:c,board:boards[c]==="CBSE"?"CBSE":"State Board",ct:ct?ct.n+" ("+ct.id+")":"",room:rooms[c]||"",students:stu.filter(x=>x.cls===c).length};})};
  }
  async function keysLike(prefix){
    try{const r=await kv.one(["KEYS",prefix+"*"]);if(Array.isArray(r))return r;}catch(e){}
    try{const r=await kv.one(["KEYSALL"]);if(Array.isArray(r))return r.filter(k=>k.startsWith(prefix));}catch(e){}
    return [];
  }
  /* ---------------- gate register: a month's register is kept and sent to HR, then entries older than 30 days are deleted ---------------- */
  const GR_COLS=[["date","Date"],["kind","Type"],["name","Visitor"],["count","People"],["meet","To meet"],["vno","Vehicle no."],["vtype","Vehicle type"],["driver","Driver"],["phone","Phone"],["purpose","Purpose"],["kids","Students on bus"],["in","In"],["out","Out"],["by","Entered by"],["outBy","Out by"]];
  const KIND_T={visitor:"Visitor",vehicle:"Vehicle",bus:"School bus"};
  const monthName=ym=>{const [y,m]=ym.split("-").map(Number);return new Date(y,m-1,1).toLocaleDateString("en-IN",{month:"long",year:"numeric"});};
  const ymOf=d=>{const x=new Date(d);return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0");};
  /* v99: trips per school bus kept for the month (a trip = the bus went out through the gate), so the vehicle history survives the 30-day clean-up */
  /* a trip = the bus leaves (OUT of one gate row) and comes back (IN of its next row); it counts on the day it came back */
  const tmin=s=>{const m=String(s||"").match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);if(!m)return 0;let h=+m[1];const ap=(m[3]||"").toLowerCase();if(ap==="pm"&&h<12)h+=12;if(ap==="am"&&h===12)h=0;return h*60+(+m[2]);};
  const busTrips=rows=>{const t={},B=rows.filter(x=>x.kind==="bus"&&x.route).slice().sort((a,b)=>String(a.route).localeCompare(String(b.route))||String(a.date).localeCompare(String(b.date))||tmin(a.in)-tmin(b.in));
    for(let i=1;i<B.length;i++){const p=B[i-1],c=B[i];if(p.route!==c.route||!p.out)continue;const o=t[c.route]||(t[c.route]={n:0,d:new Set()});o.n++;o.d.add(c.date);}
    return Object.fromEntries(Object.entries(t).map(([k,v])=>[k,{n:v.n,days:v.d.size}]));};
  async function gateArchive(now=Date.now()){
    const L=MEM.GATELOG||[];if(!MEM.GATE_REPORTS)return;const cur=ymOf(now),ch=new Set();
    const kept=new Set(await kv.one(["HKEYS",P+"gate"]));
    const months=[...new Set(L.map(x=>String(x.date||"").slice(0,7)).filter(m=>/^\d{4}-\d{2}$/.test(m)&&m<cur))];
    for(const m of months){
      if(kept.has(m))continue;
      const rows=L.filter(x=>String(x.date).startsWith(m)).sort((a,b)=>(a.date+a.in).localeCompare(b.date+b.in));
      const made=new Date(now).toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
      await kv.one(["HSET",P+"gate",m,JSON.stringify({made,count:rows.length,rows})]);kept.add(m);
      MEM.GATE_REPORTS=MEM.GATE_REPORTS.filter(r=>r.month!==m);MEM.GATE_REPORTS.push({month:m,name:monthName(m),count:rows.length,made,visitors:rows.filter(x=>x.kind==="visitor").length,vehicles:rows.filter(x=>x.kind==="vehicle").length,buses:Object.values(busTrips(rows)).reduce((a,v)=>a+v.n,0),trips:busTrips(rows)});
      MEM.GATE_REPORTS.sort((a,b)=>b.month.localeCompare(a.month));ch.add("GATE_REPORTS");
      const seq=MEM.SEQ;[...MEM.OFFICE.filter(o=>o.okey==="hr"),MEM.OFFICE.find(o=>o.okey==="principal")].filter(Boolean).forEach(o=>{seq.GEN=(seq.GEN||1)+1;
        MEM.EMAILS.unshift({id:"EM-"+seq.GEN,to:o.id,toName:o.n,addr:o.email||"",subject:"Gate register for "+monthName(m)+" is ready",body:`The gate register for ${monthName(m)} (${rows.length} entries) is ready. Open Gate registers in the ERP to download or print it.`,at:made,from:"ERP",status:mailReady()&&o.email?"Ready to send":"In outbox"});});
      ch.add("EMAILS");ch.add("SEQ");
      hist(null,"security","Gate register","Kept the gate register for "+monthName(m)+" ("+rows.length+" entries) and sent it to HR",null,"server","Server");
    }
    const cut=new Date(now-30*864e5).toISOString().slice(0,10);
    const old=L.filter(x=>String(x.date)<cut&&kept.has(String(x.date).slice(0,7)));
    if(old.length){MEM.GATELOG=L.filter(x=>!old.includes(x));ch.add("GATELOG");hist(null,"security","Gate register","Deleted "+old.length+" gate entries older than 30 days (kept in the monthly register)",null,"server","Server");}
    if(ch.size)await save([...ch]);
    return {kept:months.length,deleted:old.length};
  }
  function grCsv(rows){const q=v=>{const s=String(v==null?"":v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
    return "\ufeff"+[GR_COLS.map(c=>c[1]).join(","),...rows.map(r=>GR_COLS.map(([k])=>q(k==="kind"?KIND_T[r.kind]||r.kind:r[k])).join(","))].join("\r\n");}
  const DAY=require("./day.js")({D,hist,log});
  /* ---------------- housekeeping (hourly, any copy, one at a time): gate register, bin, backups, old logins, voice notes, SMS ---------------- */
  async function housekeep(){
    const out={};
    await locked(async()=>{
      await D.pull(true);
      try{out.gate=await gateArchive();}catch(e){log.error("gate register: "+e.message);if(e.code===409)await D.pull(true);}
      const S=SYSV(),day=864e5,now=Date.now();
      try{const cut=now-Math.max(1,+S.binDays||30)*day,old=(await binList()).filter(r=>r.at<cut).map(r=>String(r.id));
        if(old.length){await kv.pipe([["HDEL",P+"binx",...old],["HDEL",P+"bini",...old]]);hist(null,"security","Deleted items","Emptied "+old.length+" item(s) older than "+(+S.binDays||30)+" days from the bin",null,"server","Server");}
        out.bin=old.length;}catch(e){log.error("bin: "+e.message);}
      let files=[];try{files=await bakList();}catch(e){}
      if(S.autoBak!==false&&(!files.length||now-files[0].at>day)){try{const f=await makeBackup();files.unshift({file:f,at:now});out.backup=f;hist(null,"security","Backup","Made the daily backup "+f,null,"server","Server");}catch(e){log.error("backup: "+e.message);}}
      const old=files.slice(3).filter(x=>now-x.at>Math.max(1,+S.bakDays||30)*day);
      if(old.length){await kv.pipe([["HDEL",P+"baks",...old.map(x=>x.file)],["DEL",...old.map(x=>P+"bak:"+x.file)]]);hist(null,"security","Backup","Deleted "+old.length+" backup(s) older than "+(+S.bakDays||30)+" days (the newest 3 are always kept)",null,"server","Server");}
      try{const gone=(await D.sessAll()).filter(r=>now-r.seen>Math.max(IDLE,idleOf(r))).map(r=>r.token);if(gone.length)await D.sessDel(gone);out.sessions=gone.length;}catch(e){}
      try{await kv.one(["ZREMRANGEBYRANK",P+"hist","0","-60001"]);}catch(e){}
      await D.flush();
    });
    try{out.voice=await VOICE.clean();}catch(e){}
    try{out.sms=await SMS.clean();}catch(e){}
    return out;
  }
  /* timed jobs: run by Vercel Cron (vercel.json) and, between those, by ordinary requests (at most once per period, one copy) */
  /* "is it due?" is asked of the shared store only when this copy's own timer says it may be (to spend few store commands) */
  const LAST={};const every=(k,ms)=>{if(Date.now()-(LAST[k]||0)<ms)return false;LAST[k]=Date.now();return true;};
  async function due(name,secs){return await kv.one(["SET",P+"job:"+name,"1","NX","EX",String(secs)])==="OK";}
  async function jobs(force){
    const did={};
    if((force||every("hk",10*60e3))&&(force||await due("hk",3600)))did.housekeeping=await housekeep();
    if(force||every("attsum",3*60e3))did.attsum=await locked(async()=>{await DAY.roll();return push.attendanceSummary(false);});
    if((MEM.EMAILS||[]).some(e=>e.status==="Ready to send")&&mailReady()&&(force||every("mail",30e3))&&(force||await due("mail",30))){await flushOutbox();did.mail=true;}
    if(SMS.ready()&&(force||every("sms",15e3))&&(force||await due("sms",15))){await locked(async()=>{await D.pull(true);await SMS.daily();await D.flush();});await SMS.pump();did.sms=true;}
    if(SMS.ready()&&(force||every("smstrack",120e3))&&(force||await due("smstrack",120)))await SMS.track();
    return did;
  }

  const loginWhere=s=>{
    if(MEM.TEACHERS.some(t=>t.id===s.id))return {page:"/",tab:"Faculty"};
    if(s.okey==="exam")return {page:"/examcell",tab:"Exam work"};
    if(s.okey==="admin")return {page:"/admin",tab:"Admin"};
    if(s.okey==="principal")return {page:"/",tab:"Principal"};
    return {page:"/",tab:"Office staff"};
  };
  const newPassword=()=>{const abc="abcdefghjkmnpqrstuvwxyz",dig="23456789";let pw="";for(let i=0;i<5;i++)pw+=abc[crypto.randomInt(abc.length)];for(let i=0;i<3;i++)pw+=dig[crypto.randomInt(dig.length)];return pw;};
  /* bigger answers go out in 1 MB pieces (streamed) */
  function sendBuf(res,code,hdrs,buf){res.writeHead(code,headers({...hdrs,"Content-Length":buf.length}));if(buf.length<=1048576){res.end(buf);return;}
    for(let i=0;i<buf.length;i+=1048576){const c=buf.subarray(i,i+1048576);if(i+1048576>=buf.length)res.end(c);else res.write(c);}}
  const getFile=async id=>{const v=await kv.one(["GET",P+"up:"+id]);return v?JSON.parse(v):null;};

  /* ---------------- API ---------------- */
  async function api(req,res,url){
    const ip=ipOf(req);
    const route=req.method+" "+url.pathname;
    /* open to everyone: is the ERP closed for maintenance? (the login page shows only the maintenance screen then) */
    if(route==="GET /api/status"){json(res,200,{maint:!!SYSV().maint,msg:String(SYSV().maintMsg||"")});return;}
    /* /api/cron is answered in handle(), outside the lock: its jobs take the lock themselves */
    if(req.method==="POST"&&req.headers["x-requested-with"]!=="vv"){json(res,403,{error:"Missing request header."});return;}

    if(route==="POST /api/login"){
      const b=await body(req,4096);
      const failKey=ip+"|"+String(b.tab||"")+":"+String(b.user||"").trim().toLowerCase().slice(0,40);
      if(await tooMany(failKey)){json(res,429,{error:"Too many wrong tries. Wait 10 minutes and try again."});return;}
      const u=findUser(b.tab,b.user),pw=String(b.password||"");
      if(u&&u.noPortal){json(res,403,{error:"This portal has been removed. Ask the admin."});return;}
      if((portalOf(req)==="admin")!==(String(b.tab||"")==="admin")){json(res,400,{error:portalOf(req)==="admin"?"This page is only for the admin login.":"The admin signs in on the admin page."});return;}
      if(u&&u.ambiguous){json(res,400,{error:"Two families share these four digits. Please sign in with the full admission number (for example ST24037)."});return;}
      let ok=false,parent=false;
      if(u){
        if(u.kind==="family"){
          if(await checkPw(u.uid+":parent","parent",pw)){ok=true;parent=true;}
          else if(!u.parentOnly&&await checkPw(u.uid+":student","student",pw))ok=true;
        }else ok=await checkPw(u.uid,u.kind,pw);
      }
      const lockKey=u?(u.kind==="family"?u.uid+(parent?":parent":":student"):u.uid):"";
      if(ok&&SYSV().maint&&!maintOk(u)){json(res,503,{error:SYSV().maintMsg||"The ERP is closed for maintenance for a short while. Please try again later."});return;}
      if(ok&&u.kind==="family"&&(parent?SYSV().parentLogin===false:SYSV().studentLogin===false)){json(res,403,{error:(parent?"Parent":"Student")+" logins are switched off by the school for now."});return;}
      if(ok&&LOCKS().has(lockKey)){hist(null,"blocked","Login","Login refused: account is locked ("+lockKey+")",null,ip,String(b.user||"?").slice(0,40));json(res,403,{error:"This login is locked. Ask the admin."});return;}
      if(!ok){await failed(failKey);hist(null,"failed","Login","Wrong ID or password for "+String(b.user||"").slice(0,40)+" ("+String(b.tab||"")+" tab)",null,ip,String(b.user||"?").slice(0,40));json(res,401,{error:"wrong"});return;}
      await clearFails(failKey);
      const token=crypto.randomBytes(32).toString("hex"),t=Date.now();
      await D.sessPut(token,{uid:u.uid,role:u.role,okey:u.okey||null,parent,created:t,seen:t});
      const sess={token,uid:u.uid,role:u.role,okey:u.okey||null,parent};
      hist(sess,"login","Login","Logged in",null,ip);
      json(res,200,{me:whoAmI(sess)},{"Set-Cookie":`${cookieOf(req)}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${COOKIE_AGE}${(MULTI||process.env.VV_TLS_CERT)?"; Secure":""}`});
      return;
    }
    const sess=await sessionOf(req);
    if(!sess&&route==="GET /api/me"){json(res,200,{me:null});return;}
    if(!sess){json(res,401,{error:"Please log in again."});return;}
    /* a tab that belongs to a different login than the one this browser now holds (logged in again in another tab) */
    {const want=String(req.headers["x-vv-who"]||"");
      if(want){const have=sess.role==="director"?"director":sess.role+":"+sess.uid+(sess.role==="student"&&sess.parent?":p":"");
        if(want!==have){json(res,409,{error:"This browser is now signed in as someone else.",otherLogin:whoAmI(sess).name||sess.uid});return;}}}

    if(route.startsWith("GET /api/qpbooks")||route.startsWith("POST /api/qpbooks")){if(sess.role==="student"){json(res,403,{error:"Not for this login."});return;}if(await BOOKS.handle(route,req,res,sess,{json,body,hist,ip}))return;}
    if(route.startsWith("GET /api/voice")||route.startsWith("POST /api/voice")){if(await VOICE.handle(route,req,res,sess,{json,body,headers,hist,ip}))return;}
    if(await push.handle(route,req,res,sess,{json,body,hist,ip}))return;
    /* v88: each login's own profile photo, in the shared store so it shows on every device */
    if(route==="GET /api/avatar"){const v=await kv.one(["HGET",P+"avatars",lockKeyOf(sess)]);let j=null;try{j=v?JSON.parse(v):null;}catch(e){}json(res,200,j&&typeof j==="object"&&!Array.isArray(j)?j:{data:null});return;}
    if(route==="POST /api/avatar"){const b=await body(req,256*1024),data=String(b.data||"");
      if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data)||data.length>120000){json(res,400,{error:"Choose a photo (JPG or PNG)."});return;}
      const o={data,at:new Date().toISOString()};await kv.one(["HSET",P+"avatars",lockKeyOf(sess),JSON.stringify(o)]);
      hist(sess,"change","Profile","Changed own profile photo",null,ip);json(res,200,o);return;}
    if(route==="POST /api/avatar/remove"){await kv.one(["HDEL",P+"avatars",lockKeyOf(sess)]);hist(sess,"change","Profile","Removed own profile photo",null,ip);json(res,200,{data:null});return;}
    if(route==="POST /api/logout"){hist(sess,"login","Login","Logged out",null,ip);await D.sessDel([sess.token]);json(res,200,{ok:true},{"Set-Cookie":cookieOf(req)+"=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"});return;}
    if(route==="GET /api/me"){json(res,200,{me:whoAmI(sess)});return;}
    /* v90: online there are several server copies; a page load always reads the newest records first */
    if(route==="GET /api/state"){await D.pull(true);json(res,200,{rev:D.REVNO,data:stateFor(sess,Object.keys(MEM)),extra:extrasFor(sess),me:whoAmI(sess)});return;}
    if(route==="GET /api/changes"){
      const since=+(url.searchParams.get("since")||0);
      /* the page already has a newer change than this copy knows (it was saved through another copy): read it first */
      if(since>D.REVNO)await D.pull(true);
      const names=Object.keys(D.REV).filter(n=>D.REV[n]>since);
      json(res,200,{rev:D.REVNO,data:stateFor(sess,names),extra:names.includes("MARKS")||names.includes("STUDENTS")?extrasFor(sess):undefined});return;
    }
    if(route==="POST /api/password"){
      const b=await body(req,4096),nw=String(b.next||"");
      const uid=lockKeyOf(sess),kind=sess.role==="student"?(sess.parent?"parent":"student"):sess.role;
      if(!(await checkPw(uid,kind,String(b.current||"")))){json(res,400,{error:"Your current password is not right."});return;}
      if(nw.length<8){json(res,400,{error:"Use at least 8 characters for the new password."});return;}
      await setPw(uid,nw,true);hist(sess,"login","Password","Changed own password",null,ip);json(res,200,{ok:true});return;
    }
    if(route==="POST /api/username"){
      const b=await body(req,1024),raw=String(b.name||"").trim();
      if(!/^[A-Za-z0-9][A-Za-z0-9._-]{2,39}$/.test(raw)){json(res,400,{error:"Use 3\u201340 letters, numbers, dot, underscore or hyphen (no spaces)."});return;}
      const up=raw.toUpperCase(),low=raw.toLowerCase();
      const clashId=up==="DIRECTOR"||up==="PRINCIPAL"||MEM.OFFICE.some(o=>String(o.id).toUpperCase()===up)||MEM.TEACHERS.some(t=>String(t.id).toUpperCase()===up)||MEM.STUDENTS.some(s=>String(s.id).toUpperCase()===up)||/^VVM\d{4}$/.test(up);
      if(clashId){json(res,400,{error:"That name is already an ID in the system. Please choose another."});return;}
      const myKey=lockKeyOf(sess),ident=loginIdentity(sess),AL=aliasMaps();
      for(const k in AL.byKey){if(k!==myKey&&AL.byKey[k]&&String(AL.byKey[k].name).toLowerCase()===low){json(res,400,{error:"Someone already uses that username. Please choose another."});return;}}
      await D.metaUpdate("loginNames",cur=>{let o={};try{o=JSON.parse(cur||"{}")||{};}catch(e){o={};}o[myKey]={name:raw,tab:ident.tab,loginId:ident.loginId};return JSON.stringify(o);});
      hist(sess,"login","Login","Changed own login username to "+raw,null,ip);json(res,200,{ok:true,name:raw});return;
    }
    if(route==="GET /api/history"){
      if(sess.role!=="director"&&sess.okey!=="admin"){json(res,403,{error:"History is for the director's and admin's logins."});return;}
      await D.flush();
      const before=+(url.searchParams.get("before")||0)||Number.MAX_SAFE_INTEGER,limit=Math.min(2000,Math.max(1,+(url.searchParams.get("limit")||800)));
      const rows=await D.histPage(before,limit);
      json(res,200,{rows:rows.slice(0,limit),more:rows.length>limit});return;
    }
    if(url.pathname.startsWith("/api/mail/")){
      if(!(sess.role==="principal"||(sess.role==="office"&&sess.okey==="admin"))){json(res,403,{error:"Only the principal and the admin set up the school's email."});return;}
      if(route==="GET /api/mail/setup"){const c=mailCfg()||{};json(res,200,{host:c.host||"",port:c.port||587,user:c.user||"",from:c.from||"",fromName:c.fromName||"",hasPass:!!c.pass,ready:mailReady()});return;}
      if(route==="POST /api/mail/setup"){
        const b=await body(req,8192),old=mailCfg()||{};
        const c={host:String(b.host||"").trim().slice(0,120),port:Math.max(1,Math.min(65535,+b.port||587)),user:String(b.user||"").trim().slice(0,120),from:String(b.from||"").trim().slice(0,120),fromName:String(b.fromName||"").trim().slice(0,80),pass:b.pass?String(b.pass).replace(/\s+/g,"").slice(0,200):(b.clearPass?"":old.pass||"")};
        if(c.from&&!okAddr(c.from)){json(res,400,{error:"The school email address doesn't look right."});return;}
        D.setMeta("smtp",JSON.stringify(c));
        Object.assign(MEM.MAIL_SETUP,{configured:mailReady(),from:c.from,host:c.host,port:c.port,user:c.user,note:mailReady()?"Emails are sent from "+c.from+".":"Emails are kept in this outbox until the school's mail account is set up."});
        await save(["MAIL_SETUP","EMAILS"]);hist(sess,"security","Email","Set up the school's mail account ("+(c.from||"none")+")",null,ip);
        bg(Promise.resolve().then(flushOutbox));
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
    /* v75: a question paper for the teacher's own class and subject */
    if(route==="GET /api/ai/qpaper"){json(res,200,{ready:QPAI.ready()});return;}
    if(route==="POST /api/ai/qpaper"){
      const b=await body(req,32768),cls=String(b.cls||""),sub=String(b.sub||"");
      const me=(MEM.TEACHERS||[]).find(t=>t.id===sess.uid)||{},as=(MEM.ASSIGN||{})[cls+"|"+sub];
      const mine=sess.role==="principal"||(sess.role==="teacher"&&(as?as===sess.uid:((me.subs||[]).includes(sub)&&(me.sec||[]).includes(cls))));
      if(!mine){json(res,403,{error:"You can make papers only for the classes and subjects you teach."});return;}
      const bdk=b.board==="CBSE"?"CBSE":"Matric",grk=String(b.grade||cls.split("-")[0]),chs=Array.isArray(b.chapters)?b.chapters:[];
      /* v94: a book the admin uploaded comes first; otherwise the school's own textbook built into the server */
      const bk=await BOOKS.material(bdk,grk,sub,String(b.term||"all"),chs,9000)||TNBOOKS.material(bdk,grk,sub,chs,10000);
      /* v92: writing takes seconds; it runs after the lock is let go, so nobody else waits for it */
      req._after=async()=>{
        const r=await QPAI.write(b,bk);
        if(r.err){json(res,r.err.startsWith("Paper writing is not set up")?503:r.wait?429:400,{error:r.err,wait:r.wait||undefined});return;}
        hist(sess,"change","Question paper","Generated "+r.questions.length+" questions for "+cls+" "+sub+" ("+(b.diff||"Mixed")+")",null,ip);
        json(res,200,{questions:r.questions,asked:r.asked,short:r.short,book:bk?bk.names:null});};
      return;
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
      const r=await SMS.sendHomework(cls,SMS.dayOf(),sess.uid);
      if(!r.n&&r.why){json(res,400,{error:r.why});return;}
      hist(sess,"change","Homework","Sent today's homework SMS for "+cls+" to "+r.n+" parents",null,ip);
      bg(SMS.pump());
      json(res,200,{ok:true,n:r.n,ready:SMS.ready(),data:stateFor(sess,["HOMEWORK"])});return;
    }
    if(url.pathname.startsWith("/api/admin/")){
      if(sess.role!=="office"||sess.okey!=="admin"){json(res,403,{error:"Only the admin login can do this."});return;}
      if(route==="GET /api/admin/accounts"){json(res,200,{rows:await accounts()});return;}
      if(route==="POST /api/admin/history/clear"){const b=await body(req,1024);if(b.sure!=="CLEAR"){json(res,400,{error:"Confirm first."});return;}
        const r=await clearHistory();hist(sess,"security","History","Cleared all history ("+r.history+" history rows, "+r.activity+" activity rows, "+r.notifications+" notifications sent)",null,ip);
        await D.flush();json(res,200,{ok:true,...r,data:stateFor(sess,["AUDIT"])});return;}
      if(route==="POST /api/admin/reset"||route==="POST /api/admin/lock"||route==="POST /api/admin/signout"){
        const b=await body(req,4096),a=(await accounts()).find(x=>x.key===String(b.key||""));
        if(!a){json(res,404,{error:"No such login."});return;}
        if(a.protect){json(res,403,{error:a.kind==="director"?"The director's login is changed only by the director.":"The admin's own login is changed from My account."});return;}
        if(route==="POST /api/admin/reset"){
          const pw=newPassword();
          await setPw(a.key,pw);await dropAll(a.uid,a.kind==="parent");
          hist(sess,"security","Security","Reset the password of "+a.name+" ("+a.key+")",null,ip);json(res,200,{ok:true,password:pw});return;}
        if(route==="POST /api/admin/lock"){
          const on=!!b.on,L=LOCKS();if(on){L.add(a.key);await dropAll(a.uid,a.kind==="parent");}else L.delete(a.key);saveLocks(L);
          hist(sess,"security","Security",(on?"Locked":"Unlocked")+" the login of "+a.name+" ("+a.key+")",null,ip);json(res,200,{ok:true});return;}
        const n=await dropAll(a.uid,a.kind==="parent");
        hist(sess,"security","Security","Signed out "+a.name+" ("+a.key+") on "+n+" device(s)",null,ip);json(res,200,{ok:true,n});return;
      }
      if(route==="POST /api/admin/username"){ /* clear a login's custom username so their ID works again */
        const b=await body(req,4096),a=(await accounts()).find(x=>x.key===String(b.key||""));
        if(!a){json(res,404,{error:"No such login."});return;}
        await D.metaUpdate("loginNames",cur=>{let o={};try{o=JSON.parse(cur||"{}")||{};}catch(e){o={};}if(!o[a.key])return cur;delete o[a.key];return JSON.stringify(o);});
        hist(sess,"security","Security","Cleared the custom username of "+a.name+" ("+a.key+")",null,ip);json(res,200,{ok:true});return;
      }
      /* 2 Jan 2027 (user's request): the admin gives any staff member any role: faculty, principal, admin or an office
         role. The record moves between the faculty and office lists in one step. There is always one principal and at
         least one admin; a new principal's predecessor becomes faculty. The person is signed out so the new role applies. */
      if(route==="POST /api/admin/role"){
        const b=await body(req,1024),id=String(b.id||"").trim(),role=String(b.role||"");
        const ROLES=["teacher","principal","director","admin","front","hr","transport","gate","stores","warden"];/* no "accounts": that portal was removed */
        if(!ROLES.includes(role)){json(res,400,{error:"Choose a role from the list."});return;}
        await D.pull(true);
        const inT=MEM.TEACHERS.findIndex(x=>x.id===id),inO=MEM.OFFICE.findIndex(x=>x.id===id);
        if(inT<0&&inO<0){json(res,404,{error:"No staff member with that ID."});return;}
        const rec=inT>=0?MEM.TEACHERS[inT]:MEM.OFFICE[inO],was=inT>=0?"teacher":rec.okey;
        if(was===role){json(res,200,{ok:true,same:true});return;}
        if(id===sess.uid){json(res,400,{error:"You can't change your own role. Ask another admin."});return;}
        if(was==="principal"){json(res,400,{error:"Give the principal role to someone else first. The current principal then becomes faculty."});return;}
        if(was==="director"){json(res,400,{error:"Give the director role to someone else first. The current director then becomes faculty."});return;}
        if(was==="admin"&&MEM.OFFICE.filter(o=>o.okey==="admin").length<2){json(res,400,{error:"The school needs at least one admin."});return;}
        if(rec.left){json(res,400,{error:rec.n+" has left the school."});return;}
        const TEACHER_ONLY=["subs","exp","tet","tetTill","train","duties","ct","sec","board","kind"];
        const toTeacher=r=>{const o={...r};delete o.okey;return {subs:[],exp:0,tet:"—",tetTill:"—",train:0,duties:{tt:false,et:false,obs:false},ct:null,...o};};
        const toOffice=(r,k)=>{const o={...r};TEACHER_ONLY.forEach(f=>delete o[f]);o.okey=k;return o;};
        const ch=new Set(["TEACHERS","OFFICE"]),moved=[];
        const leaveTeaching=tid=>{Object.keys(MEM.ASSIGN||{}).forEach(k=>{if(MEM.ASSIGN[k]===tid){delete MEM.ASSIGN[k];ch.add("ASSIGN");}});
          Object.values(MEM.GRID||{}).forEach(days=>Object.values(days||{}).forEach(day=>Object.values(day||{}).forEach(c=>{if(c&&c.t===tid){c.t=null;ch.add("GRID");}})));};
        /* a new principal: the old one becomes faculty */
        if(role==="principal"){const old=MEM.OFFICE.find(o=>o.okey==="principal");
          if(old){MEM.OFFICE=MEM.OFFICE.filter(o=>o!==old);MEM.TEACHERS.push(toTeacher(old));moved.push(old.n+" (was principal) is now faculty");await dropAll(old.id);}}
        /* a new director: the old one becomes faculty; the director's password starts again from the first password */
        if(role==="director"){const old=MEM.OFFICE.find(o=>o.okey==="director");
          if(old){MEM.OFFICE=MEM.OFFICE.filter(o=>o!==old);MEM.TEACHERS.push(toTeacher(old));moved.push(old.n+" (was director) is now faculty");}
          await kv.pipe([["HDEL",P+"pw","director"],["INCR",P+"pwrev"]]);D.PW.delete("director");await dropAll("director");}
        if(inT>=0&&role!=="teacher"){leaveTeaching(id);MEM.TEACHERS=MEM.TEACHERS.filter(x=>x.id!==id);MEM.OFFICE.push(toOffice(rec,role));}
        else if(inO>=0&&role==="teacher"){MEM.OFFICE=MEM.OFFICE.filter(x=>x.id!==id);MEM.TEACHERS.push(toTeacher(rec));}
        else{const o=MEM.OFFICE.find(x=>x.id===id);o.okey=role;}
        await save([...ch]);await dropAll(id);
        const label={teacher:"Faculty",principal:"Principal",director:"Director",admin:"Admin",front:"Front office",accounts:"Accountant",hr:"HR / office admin",transport:"Transport head",gate:"Gate security",stores:"Stores & admin",warden:"Hostel warden"};
        hist(sess,"security","Staff","Changed the role of "+rec.n+" ("+id+") from "+(label[was]||was)+" to "+label[role]+(moved.length?"; "+moved.join("; "):""),null,ip);
        json(res,200,{ok:true,moved});return;
      }
      /* the admin changes their own employee ID. It is also the login ID, so the password, photo, username,
         phone notifications, open logins and every record that names the old ID move to the new one. */
      if(route==="POST /api/admin/my-id"){
        const b=await body(req,1024),id=String(b.id||"").trim().toUpperCase(),old=sess.uid;
        if(!/^[A-Z0-9][A-Z0-9-]{2,19}$/.test(id)){json(res,400,{error:"Use 3\u201320 letters, numbers or hyphens for the employee ID, e.g. EMP-200."});return;}
        if(id===old){json(res,200,{ok:true,id});return;}
        await D.pull(true);
        const names=aliasMaps().byKey;
        if(id==="DIRECTOR"||id==="PRINCIPAL"||[...MEM.TEACHERS,...MEM.OFFICE,...(MEM.WORKERS||[]),...MEM.STUDENTS].some(x=>String(x.id).toUpperCase()===id)||D.PW.has(id)
          ||Object.keys(names).some(k=>names[k]&&String(names[k].name).toUpperCase()===id)){json(res,409,{error:id+" is already used. Choose another ID."});return;}
        const move=v=>{if(v===old)return id;if(Array.isArray(v))return v.map(move);
          if(v&&typeof v==="object")return Object.fromEntries(Object.entries(v).map(([k,x])=>[k===old?id:k,move(x)]));return v;};
        const q=JSON.stringify(old),ch=Object.keys(MEM).filter(n=>(JSON.stringify(MEM[n])||"").includes(q));
        const pw=D.PW.get(old);
        /* the password goes first, so the login works the moment the record has its new ID */
        if(pw){await kv.pipe([["HSET",P+"pw",id,JSON.stringify(pw)],["INCR",P+"pwrev"]]);D.PW.set(id,pw);}
        try{ch.forEach(n=>{MEM[n]=move(MEM[n]);});await save(ch);}
        catch(e){D.PW.delete(id);
          try{await D.reload(ch);await kv.pipe([["HDEL",P+"pw",id],["INCR",P+"pwrev"]]);}catch(e2){console.error("my-id undo:",e2);}
          throw e;}
        const mine=(await D.sessAll()).filter(r=>r.uid===old&&r.role==="office");
        for(const {token,...s} of mine){const n={...s,uid:id};D.sessTouch(token,n);await D.sessPut(token,n);}
        await kv.one(["INCR",P+"sessrev"]);
        const av=await kv.one(["HGET",P+"avatars",old]);
        if(av)await kv.pipe([["HSET",P+"avatars",id,av],["HDEL",P+"avatars",old]]);
        await D.metaUpdate("loginNames",cur=>{let o={};try{o=JSON.parse(cur||"{}")||{};}catch(e){return cur;}if(!o[old])return cur;o[id]={...o[old],loginId:id};delete o[old];return JSON.stringify(o);});
        await D.metaUpdate("push_subs",cur=>{let o={};try{o=JSON.parse(cur||"{}")||{};}catch(e){return cur;}let hit=false;Object.values(o).forEach(x=>{if(x&&x.uid===old){x.uid=id;hit=true;}});return hit?JSON.stringify(o):cur;});
        if(pw){await kv.pipe([["HDEL",P+"pw",old],["INCR",P+"pwrev"]]);D.PW.delete(old);}
        hist({...sess,uid:id},"security","Profile","Changed own employee ID from "+old+" to "+id,null,ip);
        json(res,200,{ok:true,id});return;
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
          await setPw(s.id,pw);await dropAll(s.id,false,false);
          const text=`Dear ${s.n},\n\nYour login for the ${"Vidyaa Vikas"} school ERP is ready.\n\nWebsite: ${origin}${w.page}\nLogin tab: ${w.tab}\nUsername (staff ID): ${s.id}\nPassword: ${pw}\n\nPlease change the password after you log in (My profile → Password). Do not share it with anyone.\n\nSchool office`;
          let sent=false,why="";
          if(!s.email||!okAddr(s.email))why="No email address on record.";
          else if(!ready)why="The school's mail account is not set up yet.";
          else{try{await sendMail(cfg,{to:s.email,toName:s.n,subject:"Your school ERP login",text});sent=true;}catch(e){why=e.message;}}
          const seq=MEM.SEQ;seq.GEN=(seq.GEN||1)+1;
          MEM.EMAILS.unshift({id:"EM-"+seq.GEN,to:s.id,toName:s.n,addr:s.email||"",subject:"Your school ERP login",body:text.replace(pw,"•••••••• (not kept)"),at:nowText(),from:whoAmI(sess).name,secret:true,status:sent?stamp():"Not sent: "+why});
          out.push({id:s.id,n:s.n,email:s.email||"",login:w.tab+" · "+origin+w.page,ok:true,sent,why,password:sent?undefined:pw});
        }
        await save(["EMAILS","SEQ"]);
        hist(sess,"security","Security","Made new logins for "+out.filter(x=>x.ok).length+" staff ("+out.filter(x=>x.sent).length+" emailed)",null,ip);
        json(res,200,{rows:out,ready,data:stateFor(sess,["EMAILS"])});return;}
      if(route==="GET /api/admin/bin"){json(res,200,{rows:(await binList()).slice(0,1000).map(r=>({...r,area:AREA[r.coll]||r.coll.toLowerCase().replace(/_/g," ")})),days:+SYSV().binDays||30});return;}
      if(route==="POST /api/admin/bin/restore"||route==="POST /api/admin/bin/forget"){
        const b=await body(req,4096),id=String(+b.id||0);
        const [mv,item]=await kv.pipe([["HGET",P+"binx",id],["HGET",P+"bini",id]]);
        if(!mv){json(res,404,{error:"That item is no longer in the bin."});return;}
        const row=JSON.parse(mv);
        if(route==="POST /api/admin/bin/forget"){await kv.pipe([["HDEL",P+"binx",id],["HDEL",P+"bini",id]]);hist(sess,"security","Deleted items","Removed for good from the bin: "+row.label+" ("+(AREA[row.coll]||row.coll)+")",null,ip);json(res,200,{ok:true});return;}
        const cur=MEM[row.coll],x=JSON.parse(item);
        if(cur==null){json(res,400,{error:"That record no longer exists."});return;}
        if(Array.isArray(cur)){
          const sameAs=y=>y&&x&&typeof x==="object"&&((x.id!=null&&y.id===x.id)||(x.rc!=null&&y.rc===x.rc)||(x.acc!=null&&y.acc===x.acc));
          if(cur.some(sameAs)){json(res,409,{error:"Something with the same number is already back in the list."});return;}
          cur.push(x);
        }else{
          if(row.k==null){json(res,400,{error:"This item can't be put back."});return;}
          if(row.k in cur){json(res,409,{error:"There is already an entry for "+row.k+". Remove it first if you want the old one back."});return;}
          cur[row.k]=x;
        }
        await save([row.coll]);await kv.pipe([["HDEL",P+"binx",id],["HDEL",P+"bini",id]]);
        hist(sess,"change",AREA[row.coll]||row.coll,"Put back from the bin: "+row.label,null,ip);
        json(res,200,{ok:true,data:stateFor(sess,[row.coll])});return;}
      if(route==="GET /api/admin/backups"){json(res,200,{rows:(await bakList()).map(({file,size,at})=>({file,size,at})),folder:"the shared data store (online)"});return;}
      if(route==="POST /api/admin/backup"){const f=await makeBackup();hist(sess,"security","Backup","Made a backup "+f,null,ip);json(res,200,{ok:true,file:f});return;}
      if(route==="GET /api/admin/backup"){
        const f=String(url.searchParams.get("f")||"");if(!BAK_RE.test(f)){json(res,400,{error:"Bad file name."});return;}
        const gz=await kv.one(["GET",P+"bak:"+f]);if(!gz){json(res,404,{error:"Not found."});return;}
        const raw=require("node:zlib").gunzipSync(Buffer.from(gz,"base64"));
        hist(sess,"security","Backup","Downloaded backup "+f,null,ip);
        sendBuf(res,200,{"Content-Type":"application/json; charset=utf-8","Content-Disposition":'attachment; filename="'+f+'"'},raw);return;}
      if(route==="GET /api/admin/backup/sheet"){
        const f=String(url.searchParams.get("f")||"");let R=MEM,made=new Date().toISOString();
        if(f){if(!BAK_RE.test(f)){json(res,400,{error:"Bad file name."});return;}
          const gz=await kv.one(["GET",P+"bak:"+f]);if(!gz){json(res,404,{error:"That backup is no longer there."});return;}
          try{const snap=JSON.parse(require("node:zlib").gunzipSync(Buffer.from(gz,"base64")).toString("utf8"));R=snap.records||{};made=snap.made||made;}catch(e){json(res,500,{error:"That backup can't be read."});return;}}
        hist(sess,"security","Backup","Opened "+(f?"backup "+f:"the current records")+" as a sheet",null,ip);
        json(res,200,{file:f||null,...sheetOf(R,made)});return;}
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
        if(!/^(?:EMP-\d{3,5}|\d{3,6})$/.test(id)){json(res,400,{error:"The employee code must be digits, e.g. 27001."});return;}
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
        await save(["TEACHERS","LEAVE_BAL","APPROVALS"]);
        await setPw(id,pw);
        hist(sess,"security","Staff","Added the new faculty "+t.n+" as "+id+" (approved by the director in "+ap.id+") and set the login",null,ip);
        json(res,200,{ok:true,id,data:stateFor(sess,["TEACHERS","LEAVE_BAL","APPROVALS"])});return;}
      /* v69: SMS phones */
      if(route==="GET /api/admin/sms"){json(res,200,await SMS.status());return;}
      if(route==="POST /api/admin/sms/account"){const b=await body(req,4096),c=SMS.cfg();
        const user=String(b.user||"").trim().slice(0,120),pass=String(b.pass||""),url2=String(b.url||"").trim()||c.url;
        if(!user){json(res,400,{error:"Enter the username the app shows."});return;}
        if(!/^https:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(url2)&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[\w./-]*)?$/.test(url2)){json(res,400,{error:"The server address must start with https://"});return;}
        c.user=user;if(pass)c.pass=pass;c.url=url2.replace(/\/+$/,"");SMS.setCfg(c);
        hist(sess,"security","SMS","Saved the SMS phones account ("+user+")",null,ip);
        let found=null,why="";try{found=await SMS.findPhones();}catch(e){why=e.message;}
        json(res,200,{ok:true,found,why,status:await SMS.status()});return;}
      if(route==="POST /api/admin/sms/find"){try{const n=await SMS.findPhones();hist(sess,"change","SMS","Found "+n+" SMS phones",null,ip);json(res,200,{ok:true,found:n,status:await SMS.status()});}catch(e){json(res,400,{error:e.message});}return;}
      if(route==="POST /api/admin/sms/phones"){const b=await body(req,16384),c=SMS.cfg(),m=new Map((Array.isArray(b.phones)?b.phones:[]).map(p=>[String(p.id),p]));
        const NUMS=new Set((c.nums||[]).map(x=>x.n));
        c.phones=c.phones.map(p=>{const x=m.get(p.id);if(!x)return p;return {...p,num:NUMS.has(String(x.num||""))?String(x.num):"",name:String(x.name||p.name).slice(0,40),sim:[0,1,2].includes(+x.sim)?+x.sim:0,limit:Math.max(1,Math.min(1000,parseInt(x.limit,10)||95)),on:!!x.on};});
        if(c.phones.filter(p=>p.on).length>20){json(res,400,{error:"Use at most 20 phones at a time."});return;}
        {const u=c.phones.filter(p=>p.num).map(p=>p.num);if(new Set(u).size!==u.length){json(res,400,{error:"Two phones have the same number. Each number's SIM is in one phone."});return;}}
        SMS.setCfg(c);hist(sess,"change","SMS","Updated the SMS phones ("+c.phones.filter(p=>p.on).length+" on)",null,ip);json(res,200,{ok:true,status:await SMS.status()});return;}
      if(route==="POST /api/admin/sms/settings"){const b=await body(req,2048),c=SMS.cfg();c.auto=!!b.auto;if(/^\d{2}:\d{2}$/.test(String(b.sendAt||"")))c.sendAt=b.sendAt;SMS.setCfg(c);
        hist(sess,"change","SMS","Homework SMS "+(c.auto?"every day at "+c.sendAt:"turned off"),null,ip);json(res,200,{ok:true,status:await SMS.status()});return;}
      if(route==="POST /api/admin/sms/test"){const b=await body(req,2048),to=SMS.norm(b.to);
        if(!to){json(res,400,{error:"Enter a 10-digit mobile number."});return;}
        if(!SMS.ready()){json(res,400,{error:"Save the account and switch on at least one phone first."});return;}
        await SMS.enqueue([{to,name:"Test",text:"Test SMS from the Vidyaa Vikas school ERP. If you got this, the school's SMS phones work."}],"test","admin");await SMS.pump();
        hist(sess,"change","SMS","Sent a test SMS to "+to,null,ip);json(res,200,{ok:true,status:await SMS.status()});return;}
      if(route==="POST /api/admin/sms/numbers"){const b=await body(req,8192),n=SMS.setNums(b.nums);
        hist(sess,"change","SMS","Saved "+n+" SMS sender numbers",null,ip);json(res,200,{ok:true,n,status:await SMS.status()});return;}
      if(route==="POST /api/admin/sms/retry"){const n=await SMS.retry();bg(SMS.pump());json(res,200,{ok:true,n,status:await SMS.status()});return;}
      json(res,404,{error:"Unknown admin request."});return;
    }
    if(route==="POST /api/sync"){
      const b=await body(req,3*1024*1024);
      const changes=b.changes||{};
      for(let attempt=0;;attempt++){
        const touched=[],rejected={};
        const tokens=roleTokens(sess,MEM);
        const before={},next={};
        /* question papers first, approvals last (they look at purchases made in the same save) */
        /* v90: staff before the subject allotment and timetable (a teacher added in the same save is checked first) */
        const rank=n=>n==="SECTIONS"?-2:n==="TEACHERS"?-1.5:n==="QPAPERS"?-1:n==="APPROVALS"?1:n==="TODAY_REG_AN"?0.5:0;
        const order=Object.entries(changes).sort((a,b)=>rank(a[0])-rank(b[0]));
        for(const [name,ops] of order){
          if(!(name in MEM)||name==="EMAILS"){rejected[name]="This record can't be changed here.";continue;}
          if(!Array.isArray(ops)||!ops.length)continue;
          const cur=JSON.parse(JSON.stringify(MEM[name]));
          const nv=sapply(JSON.parse(JSON.stringify(cur)),ops);
          const why=guard(name,{sess,tokens,ops,before:cur,after:nv,MEM,next});
          if(why){rejected[name]=why;continue;}
          before[name]=cur;next[name]=nv;
        }
        const names=Object.keys(next);
        let extra=[];
        if(names.length){
          /* what notifications may need to compare (the server's own extra changes included) */
          const pushBefore={};push.WATCH.forEach(n=>{if(n in MEM)pushBefore[n]=JSON.parse(JSON.stringify(MEM[n]));});
          names.forEach(n=>{MEM[n]=next[n];});
          /* notifications must never lose the save itself */
          try{extra=afterWrite({sess,tokens,before,MEM,now:nowText,changed:names})||[];}catch(e){console.error("afterWrite:",e);extra=[];}
          const all=[...new Set([...names,...extra])];
          if(await D.commit(all)==null){
            /* another server copy saved some of these first: read them again and check the save again */
            await D.reload(all);
            if(attempt<7){await new Promise(r=>setTimeout(r,20+Math.random()*80*(attempt+1)));await D.pull(true);continue;}
            json(res,409,{error:"Someone else saved a change at the same moment. Please try again."});return;
          }
          touched.push(...all);
          const binRows=[];names.forEach(n=>toBin(sess,n,before[n],next[n],binRows));
          if(binRows.length)D.later(["EVAL",BINADD,"3",P+"binid",P+"binx",P+"bini",...binRows]);
          const pushAfter={};all.forEach(n=>{if(push.WATCH.has(n))pushAfter[n]=MEM[n];});
          if(Object.keys(pushAfter).length)push.afterSave(sess,pushBefore,JSON.parse(JSON.stringify(pushAfter)));
          if(all.includes("EMAILS")&&mailReady())bg(Promise.resolve().then(flushOutbox));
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
        json(res,200,{rev:D.REVNO,rejected,data:stateFor(sess,back),extra:back.includes("MARKS")?extrasFor(sess):undefined});
        return;
      }
    }
    if(route==="POST /api/upload"){
      if(sess.role==="director"){json(res,403,{error:"The director's login is view only."});return;}
      const b=await body(req,8*1024*1024);
      /* a file sent in parts (the online server takes about 4 MB per request): keep each part for 15 minutes, join at the last */
      let b64=String(b.data||"");
      if(b.parts!=null){
        const up=String(b.up||""),part=+b.part,parts=+b.parts;
        if(!/^[a-f0-9]{16}$/.test(up)||!(parts>=2&&parts<=4)||!(part>=0&&part<parts)||!Number.isInteger(part)){json(res,400,{error:"Bad request."});return;}
        const key=i=>P+"upc:"+sess.uid+":"+up+":"+i;
        if(part<parts-1){await kv.one(["SET",key(part),b64,"EX","900"]);json(res,200,{ok:true,part});return;}
        const prev=await kv.one(["MGET",...Array.from({length:parts-1},(_,i)=>key(i))]);
        if(prev.some(x=>x==null)){json(res,400,{error:"The upload was interrupted. Please choose the file again."});return;}
        b64=prev.join("")+b64;await kv.one(["DEL",...Array.from({length:parts-1},(_,i)=>key(i))]);
      }
      const data=Buffer.from(b64,"base64");
      if(!data.length||data.length>5*1024*1024){json(res,400,{error:"Choose a file up to 5 MB."});return;}
      const id=crypto.randomBytes(9).toString("hex"),name=String(b.name||"file").replace(/[^\w .()-]/g,"_").slice(0,120);
      await kv.one(["SET",P+"up:"+id,JSON.stringify({name,type:String(b.type||"application/octet-stream").slice(0,80),size:data.length,uid:sess.uid,at:new Date().toISOString(),data:data.toString("base64")})]);
      hist(sess,"change","Files","Uploaded file "+name,null,ip);
      json(res,200,{id,name,size:data.length});return;
    }
    /* grammar correction for a teacher's student feedback note */
    if(route==="POST /api/grammar"){
      const tok=roleTokens(sess,MEM);
      if(!(tok.has("ci")||tok.has("principal"))){json(res,403,{error:"Only class teachers and the principal can use this."});return;}
      const b=await body(req,8192);
      json(res,200,await grammar.correct(String(b.text||"")));return;
    }
    /* Tamil version of a feedback note, made once and kept with the note */
    /* v107: Tamil for the parent portal's circulars. Only text of circulars this login can see; translations are remembered. */
    if(route==="POST /api/tamil"){
      const b=await body(req,16384);
      if(!(sess.role==="student"&&sess.parent)){json(res,403,{error:"Only for the parent portal."});return;}
      const seen=new Set();(redact("NOTICES",MEM.NOTICES||[],sess,MEM)||[]).forEach(n=>{[n.title,n.body,...String(n.body||"").split(/\n+/)].forEach(t=>{t=String(t||"").trim();if(t)seen.add(t);});});
      const want=[...new Set((Array.isArray(b.texts)?b.texts:[]).map(t=>String(t||"").trim()).filter(t=>t&&seen.has(t)))].slice(0,12);
      const out={};
      for(const t of want){if(TA_CACHE.has(t)){out[t]=TA_CACHE.get(t);continue;}
        const ta=await grammar.toTamil(t).catch(()=>"");if(ta){if(TA_CACHE.size>3000)TA_CACHE.clear();TA_CACHE.set(t,ta);out[t]=ta;}}
      json(res,200,{ta:out});return;
    }
    if(route==="POST /api/feedback/tamil"){
      const b=await body(req,4096),id=String(b.id||"");
      const seen=redact("FEEDBACK",MEM.FEEDBACK||[],sess,MEM).some(e=>e.id===id);
      const e=seen&&(MEM.FEEDBACK||[]).find(x=>x.id===id);
      if(!e){json(res,404,{error:"This feedback is no longer there."});return;}
      if(e.text&&(e.textTaSrc!==e.text||!e.textTa)){
        const ta=await grammar.toTamil(e.text);
        if(!ta){json(res,503,{error:"Tamil translation is not available right now."});return;}
        await D.pull(true);
        const cur=(MEM.FEEDBACK||[]).find(x=>x.id===id);
        if(cur&&cur.text===e.text){cur.textTa=ta;cur.textTaSrc=cur.text;await save(["FEEDBACK"]);}
      }
      json(res,200,{data:stateFor(sess,["FEEDBACK"])});return;
    }
    /* congratulate a victory post (tap again to take it back) */
    if(route==="POST /api/cheer"){
      const b=await body(req,4096),w=(MEM.WINS||[]).find(x=>x.id===String(b.id||""));
      const fam=sess.role==="student",may=w&&(fam?winForFamily(w,MEM):!w.hidden);
      if(!may){json(res,404,{error:"This post is no longer there."});return;}
      const key=lockKeyOf(sess),who=whoAmI(sess);
      const n=fam?(sess.parent?"Parent of "+who.name:who.name):who.name,r=fam?(sess.parent?"parent":"student"):(sess.role==="office"&&sess.okey==="principal"?"principal":sess.role);
      MEM.CHEERS=MEM.CHEERS||{};const c=MEM.CHEERS[w.id]=MEM.CHEERS[w.id]||{};
      if(c[key])delete c[key];else c[key]={n,r,at:new Date().toISOString()};
      await save(["CHEERS"]);
      json(res,200,{on:!!c[key],data:stateFor(sess,["CHEERS"])});return;
    }
    /* photos of victory posts: shown inside the page to everyone who may see the post */
    const pm=/^GET \/api\/photo\/([a-f0-9]{18})$/.exec(route);
    if(pm){
      const w=(MEM.WINS||[]).find(x=>x.photo===pm[1]);
      const may=w&&(sess.role==="student"?winForFamily(w,MEM):(!w.hidden||sess.role==="principal"||w.by===sess.uid));
      const f=may&&await getFile(pm[1]);
      if(!f||!/^image\/(jpeg|png|webp)$/.test(f.type)){json(res,404,{error:"Photo not found."});return;}
      const buf=Buffer.from(f.data,"base64");
      res.writeHead(200,headers({"Content-Type":f.type,"Content-Length":buf.length,"Cache-Control":"private, max-age=86400"}));res.end(buf);return;
    }
    /* HR: every record of the school, to download (no passwords, logins, health or counselling notes, no pay) */
    if(route==="GET /api/hr/data"){
      const ok=sess.role==="principal"||(sess.role==="office"&&sess.okey==="hr");
      if(!ok){json(res,403,{error:"Only HR and the principal can download all the data."});return;}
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
      else{const r=await kv.one(["HGET",P+"gate",m]);if(!r){json(res,404,{error:"No register for that month."});return;}rows=JSON.parse(r).rows;}
      rows=rows.slice().sort((a,b)=>(a.date+a.in).localeCompare(b.date+b.in));
      if(url.searchParams.get("fmt")==="json"){json(res,200,{month:m,name:monthName(m),rows});return;}
      hist(sess,"view","Gate register","Downloaded the gate register for "+monthName(m),null,ip);
      const out=Buffer.from(grCsv(rows),"utf8");
      res.writeHead(200,headers({"Content-Type":"text/csv; charset=utf-8","Content-Disposition":`attachment; filename="gate-register-${m}.csv"`,"Content-Length":out.length}));res.end(out);return;
    }
    /* a student's photo, shown on the record sheet: from the admission documents, or the one the class teacher added */
    const sp=/^GET \/api\/stuphoto\/(ST\d+)$/.exec(route);
    if(sp){
      if(sess.role==="student"){json(res,403,{error:"Not allowed."});return;}
      const st=(MEM.STUDENTS||[]).find(x=>x.id===sp[1]),tok=roleTokens(sess,MEM);
      const me=sess.role==="teacher"?(MEM.TEACHERS.find(t=>t.id===sess.uid)||{}):{};
      const may=st&&(sess.role!=="teacher"||me.ct===st.cls||tok.has("principal"));
      const pid=may&&((((MEM.ASSESS||{})[st.id]||{}).photo||{}).id||((st.docs||{}).photo||{}).id);
      const f=pid&&await getFile(pid);
      if(!f||!/^image\/(jpeg|png|webp)$/.test(f.type)){json(res,404,{error:"No photo."});return;}
      const buf=Buffer.from(f.data,"base64");
      res.writeHead(200,headers({"Content-Type":f.type,"Content-Length":buf.length,"Cache-Control":"private, max-age=300"}));res.end(buf);return;
    }
    const fm=/^GET \/api\/file\/([a-f0-9]{18})$/.exec(route);
    if(fm){
      if(sess.role==="student"){json(res,403,{error:"Not allowed."});return;}
      const f=await getFile(fm[1]);
      if(!f){json(res,404,{error:"File not found."});return;}
      sendBuf(res,200,{"Content-Type":"application/octet-stream","Content-Disposition":`attachment; filename="${f.name.replace(/"/g,"")}"`},Buffer.from(f.data,"base64"));return;
    }
    json(res,404,{error:"Unknown request."});
  }

  /* every /api request: read what other copies changed, answer, write what is queued, then start timed work if due */
  async function handle(req,res){
    const url=new URL(req.url,"http://localhost");
    const end=res.end;let done=null;
    /* hold the answer until queued writes (history, settings, login times) are in the store */
    res.end=function(...a){if(done)return res;done=D.flush().catch(e=>log.error("[store] "+e.message)).finally(()=>end.apply(res,a));return res;};
    try{
      await start();
      /* Vercel Cron (and the computer's own timer): timed jobs. Not inside the lock, because each job takes it */
      if(url.pathname==="/api/cron"){
        const secret=process.env.CRON_SECRET;
        if(secret&&req.headers.authorization!=="Bearer "+secret){json(res,401,{error:"Not allowed."});}
        else{await locked(()=>D.pull(true),"cron pull");json(res,200,{ok:true,did:await jobs(url.searchParams.get("force")==="1"&&!!secret)});}
        if(done)await done;return;
      }
      await locked(async()=>{
        await D.pull(req.method==="POST");
        await DAY.roll();
        await api(req,res,url);
      },req.method+" "+url.pathname);
      if(req._after)await req._after();
    }catch(e){
      if(e.code===409){await D.pull(true).catch(()=>{});}
      if(!res.headersSent)json(res,e.code===413?413:e.code===400?400:e.code===409?409:500,{error:e.code===413?"That is too large.":e.code===400?(e.message&&e.message!=="Bad JSON"?e.message:"Bad request."):e.code===409?e.message:"Something went wrong on the server."});
      if(!e.code)log.error(e);
    }
    if(done)await done;
    if(url.pathname!=="/api/cron"&&url.pathname!=="/api/status")bg(jobs(false));
  }
  return {handle,jobs,housekeep,D,PUB,ROOT};
};
