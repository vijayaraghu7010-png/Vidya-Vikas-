"use strict";
/* =====================================================================
   v87 · Phone notifications (Web Push, free: no outside account) (v89)
   Phones that turned notifications on are kept in the setting "push_subs" with the login that turned them on.
   Messages the app already writes to MSG_LOG ("Your child was marked absent", circulars, results...) become
   notifications, plus approvals, admissions, exam duty, bus changes, voice notes and a daily attendance summary.
   Each kind has an on/off switch (setting "push_auto"). The same text never reaches the same phone twice in 30 minutes.
   Sending uses the web-push package (RFC 8291 encryption, RFC 8292 VAPID signature).
   ===================================================================== */
const crypto=require("node:crypto");
const webpush=require("web-push");
const SAME_GAP=30*60e3;
/* the switches, in the order the settings page shows them */
const AUTO=[
  ["absent","Child marked absent","Parent"],
  ["homework","Homework posted","Parents and students"],
  ["exam","Exam timetable, halls and hall tickets","Parents, students and staff"],
  ["results","Results published","Parents and students"],
  ["notices","Circulars, meetings and announcements","Whoever the circular is for"],
  ["fees","Fee reminders and payments","Parent"],
  ["transport","Bus delay, route change, child handed over","Parents of that bus"],
  ["leave","Leave or request approved or rejected","The person who asked"],
  ["staffwork","Duties, work, marks deadlines, timetable changes","Staff"],
  ["voice","New voice note","The staff member it is for"],
  ["approvals","New request waiting for approval","Principal and office"],
  ["admissions","New admission enquiry or application","Principal and front office"],
  ["attsum","Daily attendance summary (10:45)","Principal and director"],
  ["version","New app version","Everyone"]];
/* push services a phone may name; anything else is refused (the server must not call arbitrary addresses) */
const PUSH_HOST=/^(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|[\w.-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com|[\w.-]+\.push\.services\.mozilla\.com)$/i;
const GO=new Set(["home","att","hw","results","examtt","notices","ptm","fees","bus","work","marks","timetable","leave","approvals","admissions","voice","getapp"]);
const clip=(s,n)=>{s=String(s==null?"":s);return s.length>n?s.slice(0,n):s;};
const b64u=s=>String(s||"").trim().replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64=s=>Buffer.from(b64u(s),"base64url");
const idOf=ep=>crypto.createHash("sha256").update(String(ep)).digest("hex").slice(0,20);
const iso=()=>new Date().toISOString();

module.exports=function makePush({D,bg,log=console.log}){
  const MEM=D.MEM,P=D.P;
  /* ---------- keys: the server's own key pair (VAPID), made once and shared by every server copy ---------- */
  async function vapid(){
    let v=null;try{v=JSON.parse(D.metaGet("push_vapid")||"null");}catch(e){}
    if(v&&v.pub&&v.priv)return v;
    const k=webpush.generateVAPIDKeys();
    const out=await D.metaUpdate("push_vapid",cur=>{try{const x=JSON.parse(cur||"null");if(x&&x.pub&&x.priv)return null;}catch(e){}return JSON.stringify({pub:k.publicKey,priv:k.privateKey});});
    try{v=JSON.parse(out);}catch(e){v={pub:k.publicKey,priv:k.privateKey};}
    D.META.set("push_vapid",JSON.stringify(v));
    return v;
  }
  /* ---------- phones ---------- */
  const parseObj=s=>{try{const x=JSON.parse(s||"{}");return x&&typeof x==="object"&&!Array.isArray(x)?x:{};}catch(e){return {};}};
  const subs=async()=>parseObj(await D.metaFetch("push_subs"));
  async function subscribe(sess,sub){
    const ep=String((sub&&sub.endpoint)||""),keys=(sub&&sub.keys)||{},k=String(keys.p256dh||""),a=String(keys.auth||"");
    let u;try{u=new URL(ep);}catch(e){throw Object.assign(new Error("This phone's notification address is not valid."),{code:400});}
    const testHost=process.env.VV_PUSH_TEST==="1"&&u.hostname==="localhost";   /* tests only */
    if(!testHost&&(u.protocol!=="https:"||!PUSH_HOST.test(u.hostname))||ep.length>1000)throw Object.assign(new Error("This phone's notification service is not supported."),{code:400});
    try{const pk=unb64(k);if(pk.length!==65||pk[0]!==4)throw 0;crypto.createPublicKey({key:{kty:"EC",crv:"P-256",x:pk.subarray(1,33).toString("base64url"),y:pk.subarray(33).toString("base64url")},format:"jwk"});if(unb64(a).length!==16)throw 0;}
    catch(e){throw Object.assign(new Error("This phone's notification keys are not valid."),{code:400});}
    await D.metaUpdate("push_subs",cur=>{const s=parseObj(cur);s[idOf(ep)]={ep,k,a,uid:sess.uid,role:sess.role,okey:sess.okey||null,parent:!!sess.parent,at:iso()};return JSON.stringify(s);});
  }
  async function unsubscribe(ep){await D.metaUpdate("push_subs",cur=>{const s=parseObj(cur),id=idOf(ep);if(!(id in s))return null;delete s[id];return JSON.stringify(s);});}
  async function drop(ids){if(!ids.length)return;await D.metaUpdate("push_subs",cur=>{const s=parseObj(cur);let ch=false;ids.forEach(i=>{if(i in s){delete s[i];ch=true;}});return ch?JSON.stringify(s):null;});}

  /* ---------- switches and history ---------- */
  function auto(){let a=null;try{a=JSON.parse(D.metaGet("push_auto")||"null");}catch(e){}const o={};AUTO.forEach(([k])=>{o[k]=!(a&&k in a)||!!a[k];});return o;}
  function setAuto(inp){const o=auto();AUTO.forEach(([k])=>{if(inp&&k in inp)o[k]=!!inp[k];});D.setMeta("push_auto",JSON.stringify(o));}
  const on=k=>auto()[k]!==false;
  const parseArr=s=>{try{const x=JSON.parse(s||"[]");return Array.isArray(x)?x:[];}catch(e){return [];}};
  const logRows=async()=>parseArr(await D.metaFetch("push_log"));
  const addLog=row=>D.metaUpdate("push_log",cur=>{const l=parseArr(cur);l.unshift(row);return JSON.stringify(l.slice(0,300));});
  const finishLog=(id,ok)=>D.metaUpdate("push_log",cur=>{const l=parseArr(cur);l.forEach(r=>{if(r.id===id){r.ok=ok;r.done=true;}});return JSON.stringify(l);});

  /* ---------- who gets it ---------- */
  const Aim=()=>({all:false,staff:false,family:false,uids:new Set(),fams:new Set(),sids:new Set()});
  const empty=a=>!a.all&&!a.staff&&!a.family&&!a.uids.size&&!a.fams.size&&!a.sids.size;
  function label(a){if(a.all)return "Everyone";const p=[];if(a.staff)p.push("All staff");if(a.family)p.push("All parents and students");
    if(a.fams.size)p.push(a.fams.size+" famil"+(a.fams.size===1?"y":"ies"));if(a.sids.size)p.push(a.sids.size+" student"+(a.sids.size===1?"":"s"));if(a.uids.size)p.push([...a.uids].join(", "));return p.join(" + ");}
  const students=()=>MEM.STUDENTS||[],teachers=()=>MEM.TEACHERS||[];
  const famKey=s=>s.fam?String(s.fam):"S:"+s.id;
  function famsOfClasses(cls,grades){const f=new Set();cls=new Set(cls);const g=[...grades].map(x=>String(x).toLowerCase());
    students().forEach(s=>{const c=String(s.cls||""),gr=c.includes("-")?c.slice(0,c.indexOf("-")):c;if(cls.has(c)||g.includes(gr.toLowerCase()))f.add(famKey(s));});return f;}
  function famOfStudent(sid){const s=students().find(x=>x.id===sid);return s?famKey(s):"S:"+sid;}
  /* turn the app's plain-words "to" ("Parents of Class 6-A", a father's name, "All teachers"...) into people */
  function resolve(to){
    const a=Aim(),t=String(to==null?"":to).trim(),low=t.toLowerCase();
    if(!t)return a;
    if(/^(everyone|all|all faculty, parents and students|all staff, parents and students|all parents and staff|all parents and students and staff)$/.test(low)){a.all=true;return a;}
    const cls=new Set(),grades=new Set();
    for(const m of t.matchAll(/\b((?:UKG|LKG|PKG|\d{1,2})-[A-Z](?: CBSE| State)?)\b/g))cls.add(m[1]);
    for(const m of t.matchAll(/\bclass\s+(UKG|LKG|\d{1,2})\b(?!-)/gi))grades.add(m[1]);
    const fam=low.includes("parent")||low.includes("student")||low.includes("famil");
    const stf=low.includes("teacher")||low.includes("faculty")||low.includes("staff");
    if(low.startsWith("class teacher")||low.startsWith("class in-charge")){teachers().forEach(x=>{if(cls.has(String(x.ct||"")))a.uids.add(x.id);});return a;}
    if(fam&&(cls.size||grades.size)){famsOfClasses(cls,grades).forEach(f=>a.fams.add(f));return a;}
    if(low.startsWith("all ")||low==="parents"||low==="staff"){if(fam)a.family=true;if(stf)a.staff=true;if(a.family||a.staff)return a;}
    if(low==="principal"){a.uids.add("role:principal");return a;}
    if(low==="director"){a.uids.add("role:director");return a;}
    if(low.includes("accountant"))a.uids.add("okey:accounts");
    if(low.includes("transport head"))a.uids.add("okey:transport");
    if(low.includes("exam cell")||low.includes("exam work"))a.uids.add("okey:exam");
    if(low.includes("front office"))a.uids.add("okey:front");
    if(a.uids.size)return a;
    teachers().forEach(x=>{if(String(x.n||"").toLowerCase()===low)a.uids.add(x.id);});
    (MEM.WORKERS||[]).forEach(x=>{if(String(x.n||"").toLowerCase()===low)a.uids.add(x.id);});
    if(a.uids.size)return a;
    students().forEach(s=>{if([s.father,s.mother,s.name].some(v=>String(v||"").toLowerCase()===low))a.fams.add(famKey(s));});
    return a;
  }
  /* a teacher may reach staff, the office and the families of their own classes; families only themselves */
  function allowedFor(who,a){
    if(!who||["principal","office","director"].includes(who.role))return a;
    const b=Aim();
    if(who.role==="student"){const mine=famOfStudent(who.uid);if(a.fams.has(mine))b.fams.add(mine);return b;}
    if(who.role==="teacher"){
      const my=new Set();teachers().filter(x=>x.id===who.uid).forEach(x=>{if(x.ct)my.add(String(x.ct));(x.sec||[]).forEach(c=>my.add(String(c)));});
      /* v91: and every class they are given in the subject allotment (a teacher added later has no "sec") */
      Object.entries((D.MEM&&D.MEM.ASSIGN)||{}).forEach(([k,v])=>{if(v===who.uid)my.add(String(k).split("|")[0]);});
      const ok=famsOfClasses(my,[]);a.fams.forEach(f=>{if(ok.has(f))b.fams.add(f);});a.uids.forEach(u=>b.uids.add(u));
    }
    return b;
  }
  function matches(sub,a,famOf){
    const role=String(sub.role||""),uid=String(sub.uid||"");
    if(a.all)return true;
    if(role==="student"){if(a.family||a.sids.has(uid))return true;return a.fams.has(famOf.get(uid)||"S:"+uid);}
    if(a.staff)return true;
    return a.uids.has(uid)||a.uids.has("role:"+role)||(!!sub.okey&&a.uids.has("okey:"+sub.okey));
  }

  /* ---------- sending ---------- */
  const SUBJECT=process.env.VV_PUSH_SUBJECT||"https://vidyaa-vikas-vercel-demo.vercel.app";
  /* send to everyone the aim covers; returns the history row (ok is filled in when delivery ends) */
  async function send(aim,title,body,go,by,isAuto,audLabel){
    title=clip(String(title).replace(/\s+/g," ").trim(),80);
    body=clip(String(body).replace(/[ \t]+/g," ").trim(),300);
    const famOf=new Map(students().map(s=>[s.id,famKey(s)]));
    const all=await subs(),to=Object.entries(all).filter(([,s])=>matches(s,aim,famOf));
    const fp=crypto.createHash("sha1").update(title+"\n"+body).digest("hex").slice(0,16);
    let fresh=[];
    if(to.length){const r=await D.kv.pipe(to.map(([id])=>["SET",P+"pushseen:"+id+":"+fp,"1","NX","PX",String(SAME_GAP)]));fresh=to.filter((_,i)=>r[i]==="OK");}
    const id=crypto.randomBytes(6).toString("hex");
    const row={id,at:iso(),by,title,body,go,aud:audLabel==null?label(aim):audLabel,auto:!!isAuto,n:fresh.length,ok:0,done:!fresh.length};
    if(isAuto&&!fresh.length)return row;      /* automatic messages nobody receives are not logged */
    await addLog(row);
    if(!fresh.length)return row;
    const payload=JSON.stringify({title,body,go,tag:"vv-"+id});
    const key=await vapid();
    bg((async()=>{
      let ok=0;const gone=[];
      const one=async([sid,s])=>{
        try{const r=await webpush.sendNotification({endpoint:s.ep,keys:{p256dh:s.k,auth:s.a}},payload,
            {vapidDetails:{subject:SUBJECT,publicKey:key.pub,privateKey:key.priv},TTL:86400,urgency:"high",contentEncoding:"aes128gcm",timeout:20000});
          if(r.statusCode>=200&&r.statusCode<300)ok++;}
        catch(e){const c=e&&e.statusCode;if(c===404||c===410)gone.push(sid);else log("[push] not delivered ("+(c?"HTTP "+c:(e&&e.code)||"error")+")");}
      };
      for(let i=0;i<fresh.length;i+=16)await Promise.all(fresh.slice(i,i+16).map(one));
      await drop(gone);
      await finishLog(id,ok);
    })());
    return row;
  }

  /* ---------- automatic ---------- */
  /* what kind of app message it is: which switch, which page, which title */
  function kindOf(kind,text){
    const low=String(text||"").toLowerCase();
    switch(kind){
      case "absent":case "attendance":return ["absent","att","📋 Attendance"];
      case "homework":return ["homework","hw","📚 Homework"];
      case "report":return ["results","results","🏆 Results"];
      case "exam":return low.includes("result")?["results","results","🏆 Results"]:low.includes("marks entry")?["staffwork","marks","✍️ Marks entry"]:["exam","examtt","📝 Exams"];
      case "notice":case "consent":case "library":case "assembly":return ["notices","notices","📢 Circular"];
      case "emergency":return ["notices","notices","🚨 Emergency"];
      case "ptm":return ["notices","ptm","📢 Parent meeting"];
      case "paid":return ["fees","fees","💳 Payment received"];
      case "feedue":return ["fees","fees","💳 Fee reminder"];
      case "bus":case "pickup":return ["transport","bus","🚌 Transport"];
      case "work":return ["staffwork","work","📌 Work"];
      case "marks":return ["staffwork","marks","✍️ Marks entry"];
      case "timetable":return ["staffwork","timetable","🔁 Timetable"];
      case "cover":case "handover":return ["staffwork","home","🔁 Substitution"];
      case "obs":return ["staffwork","obs","👀 Observation"];
      case "approval":return ["approvals","approvals","⏳ Waiting for approval"];
      case "unmarked":return ["staffwork","att","📋 Attendance"];
      default:return ["staffwork","home","Vidyaa Vikas"];
    }
  }
  const byId=a=>{const m=new Map();(Array.isArray(a)?a:[]).forEach(x=>{if(x&&typeof x==="object"&&!Array.isArray(x))m.set(String(x.id==null?"":x.id),x);});return m;};
  const s=v=>v==null?"":String(v);
  const stepRole=a=>{const ch=Array.isArray(a.chain)?a.chain:[];const i=a.step==null?0:Math.trunc(+a.step||0);return i>=0&&i<ch.length?s(ch[i]):"";};
  /* records whose changes can become phone notifications */
  const WATCH=new Set(["MSG_LOG","APPROVALS","APPLICATIONS","ENQUIRIES","ADM_REQ","EXAM_TT","TEACHERS","ROUTES","SYS"]);
  /* after a save: turn what changed into notifications (never fails the save) */
  function afterSave(who,before,after){bg(react(who,before,after).catch(e=>log("[push] "+e.message)));}
  async function react(who,before,after){
    const by=who?who.uid:"system";
    /* 1. the app's own messages */
    if("MSG_LOG" in after){
      const old=new Set((before.MSG_LOG||[]).map(m=>JSON.stringify(m)));
      for(const m of (after.MSG_LOG||[])){
        if(old.has(JSON.stringify(m)))continue;
        const text=s(m&&m.text),kind=s(m&&m.kind),k=kindOf(kind,text);
        if(!on(k[0]))continue;
        /* director approvals come from the server's own rules (no person) */
        const aim=allowedFor(kind==="approval"?null:who,resolve(m&&m.to));
        if(empty(aim))continue;
        await send(aim,k[2],text,k[1],by,true,s(m&&m.to));
      }
    }
    /* maintenance switched on or off by the admin → everyone */
    if("SYS" in after){
      const was=!!(before.SYS||{}).maint,now=!!(after.SYS||{}).maint;
      if(was!==now){const aim=Aim();aim.all=true;const msg=s((after.SYS||{}).maintMsg).trim();
        if(now)await send(aim,"🔧 ERP under maintenance",msg||"The ERP is closed for maintenance for a short while. Please try again later.","home",by,false,"Everyone");
        else await send(aim,"✅ ERP is open again","Maintenance is over. You can sign in now.","home",by,false,"Everyone");}
    }
    /* 2. requests: decided → the person who asked; waiting → the principal or that office */
    if("APPROVALS" in after){
      const was=byId(before.APPROVALS);
      for(const a of (after.APPROVALS||[])){
        if(!a||typeof a!=="object")continue;
        const b=was.get(s(a.id));
        const doneNow=s(a.status)==="done"&&(!b||s(b.status)!=="done");
        if(doneNow&&on("leave")){
          const aim=Aim(),asker=s(a.by),sid=s((a.data||{}).sid);
          if(asker&&!/^ST/i.test(asker))aim.uids.add(asker);else if(sid)aim.fams.add(famOfStudent(sid));
          if(!empty(aim)){const res=s(a.result)?s(a.result).toLowerCase():"decided";
            await send(aim,"✅ Request "+res,s(a.title)+" was "+res+".",s(a.type)==="leave"?"leave":"home",by,true,null);}
        }
        if(!s(a.status)&&on("approvals")){
          const nowAt=stepRole(a),wasAt=b?stepRole(b):"";
          if(nowAt!==wasAt&&(nowAt==="principal"||["accounts","front","exam","hr"].includes(nowAt))){
            const aim=Aim();aim.uids.add(nowAt==="principal"?"role:principal":"okey:"+nowAt);
            await send(aim,"⏳ New request","Waiting for your approval: "+s(a.title),"approvals",by,true,nowAt==="principal"?"Principal":nowAt);
          }
        }
      }
    }
    /* 3. admissions */
    if(on("admissions")){
      for(const [n,what] of [["APPLICATIONS","New admission application"],["ENQUIRIES","New admission enquiry"],["ADM_REQ","New admission waiting for approval"]]){
        if(!(n in after))continue;
        const was=byId(before[n]);
        for(const x of (after[n]||[])){
          if(!x||typeof x!=="object"||was.has(s(x.id)))continue;
          const d=x.d&&typeof x.d==="object"?x.d:x,who2=s(d.child)||s(d.name),cls=s(d.grade)||s(d.cls);
          const aim=Aim();aim.uids.add("role:principal");if(n!=="ADM_REQ")aim.uids.add("okey:front");
          await send(aim,"📝 "+what,(who2||"A new child")+(cls?" · "+cls:""),"admissions",by,true,"Principal and front office");
        }
      }
    }
    /* 4. exam duty: a timetable is published → each invigilator hears their own rows */
    if("EXAM_TT" in after&&on("staffwork")){
      const was=byId(before.EXAM_TT);
      for(const t of (after.EXAM_TT||[])){
        if(!t||typeof t!=="object")continue;
        const b=was.get(s(t.id));
        /* also when Exam work presses "Send duty list" (dutyAt changes) */
        const resend=b&&s(b.status)==="published"&&s(t.status)==="published"&&s(t.dutyAt)&&s(t.dutyAt)!==s(b.dutyAt);
        if(!resend&&(s(t.status)!=="published"||(b&&s(b.status)==="published")))continue;
        const per=new Map();
        (t.rows||[]).forEach(r=>{const inv=s(r&&r.invig);if(!inv)return;if(!per.has(inv))per.set(inv,[]);per.get(inv).push(s(r.cls)+" "+s(r.date)+" "+s(r.session)+(s(r.room)?" ("+s(r.room)+")":""));});
        for(const [uid,rows] of per){const aim=Aim();aim.uids.add(uid);
          await send(aim,"🗓️ Exam duty",s(t.exam)+": you invigilate "+rows.slice(0,4).join(", ")+(rows.length>4?" and "+(rows.length-4)+" more":""),"examtt",by,true,null);}
      }
    }
    /* 5. a new duty for a teacher */
    if("TEACHERS" in after&&on("staffwork")){
      const was=byId(before.TEACHERS);
      const names=[["tt","Timetable in-charge"],["obs","Observer"],["et","Exam timetable"],["ew","Exam work"]];
      for(const t of (after.TEACHERS||[])){
        if(!t||typeof t!=="object")continue;
        const b=was.get(s(t.id));if(!b)continue;
        const got=names.filter(([k])=>(t.duties||{})[k]&&!(b.duties||{})[k]).map(x=>x[1]);
        if(!got.length)continue;
        const aim=Aim();aim.uids.add(s(t.id));
        await send(aim,"🗓️ New duty","You have been given a new duty: "+got.join(", ")+". Open the app to see it.","home",by,true,null);
      }
    }
    /* 6. the bus: a delay or a route change → parents of that bus */
    if("ROUTES" in after&&on("transport")){
      const was=byId(before.ROUTES);
      for(const r of (after.ROUTES||[])){
        if(!r||typeof r!=="object")continue;
        const b=was.get(s(r.id));if(!b)continue;
        const st=s(r.status);
        const delay=st!==s(b.status)&&/(delay|late|break ?down|stuck|traffic|cancel)/.test(st.toLowerCase());
        const stops=JSON.stringify(r.stops===undefined?null:r.stops)!==JSON.stringify(b.stops===undefined?null:b.stops);
        if(!delay&&!stops)continue;
        const aim=Aim();students().forEach(x=>{if(s(x.route)===s(r.id)&&s(r.id))aim.fams.add(famKey(x));});
        if(empty(aim))continue;
        const bus=s(r.bus).split("·")[0].trim();
        await send(aim,"🚌 "+(delay?"Bus delay":"Route change"),delay?bus+": "+st:bus+": the stops have changed. Open the app to see the new route.","bus",by,true,"Parents of "+bus);
      }
    }
  }
  /* a voice note was sent */
  function voice(from,fromName,to){if(!on("voice"))return;const aim=Aim();aim.uids.add(to);bg(send(aim,"🎙️ New voice note","From "+fromName+". Tap to listen.","voice",from,true,null).catch(e=>log("[push] "+e.message)));}

  let ATT_DONE="";
  /* 10:45 on school days (Mon–Sat, school time): absent count per class to the principal and director */
  async function attendanceSummary(force){
    if(!on("attsum"))return "off";
    const now=new Date(),day=now.toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"});
    const hm=now.toLocaleTimeString("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hour12:false});
    const wd=now.toLocaleDateString("en-US",{timeZone:"Asia/Kolkata",weekday:"short"});
    if(!force&&(wd==="Sun"||hm<"10:45"))return "not yet";
    if(ATT_DONE===day)return "done";
    if(day===await D.metaFetch("push_attsum_day")){ATT_DONE=day;return "done";}
    const reg=MEM.TODAY_REG;if(!reg||typeof reg!=="object"||Array.isArray(reg))return "no register";
    const abs=[];let total=0,marked=0,classes=0;
    Object.entries(reg).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).forEach(([c,v])=>{classes++;if(!(v&&v.marked))return;marked++;
      const n=Object.values(v.marks||{}).filter(x=>String(x)==="A").length;if(n>0)abs.push([c,n]);total+=n;});
    if(!marked)return "nothing marked";
    /* one copy only */
    if(await D.kv.one(["SET",P+"job:attsum:"+day,"1","NX","EX","86400"])!=="OK"){ATT_DONE=day;return "done";}
    ATT_DONE=day;
    await D.metaUpdate("push_attsum_day",()=>day);
    const top=abs.sort((a,b)=>b[1]-a[1]).slice(0,6).map(([c,n])=>"Class "+c+": "+n+" absent");
    const body=total+" absent today in "+marked+" of "+classes+" classes"+(top.length?". "+top.join(" · "):".");
    const aim=Aim();aim.uids.add("role:principal");aim.uids.add("role:director");
    await send(aim,"📋 Attendance today",body,"att","system",true,"Principal and director");
    return "sent";
  }
  /* a new version of the phone app (public/app/version.json) → everyone, once */
  async function versionCheck(PUB){
    try{
      const v=JSON.parse(require("node:fs").readFileSync(require("node:path").join(PUB,"app","version.json"),"utf8"));
      const now=s(v.version),was=D.metaGet("push_appver");
      if(!now||now===was)return;
      const prev=await D.metaUpdate("push_appver",cur=>cur===now?null:now);
      D.META.set("push_appver",now);
      if(prev!==now||!was||!on("version"))return;
      const aim=Aim();aim.all=true;
      await send(aim,"⬆️ App update","A new version of the Vidyaa Vikas app ("+now+") is ready. Tap to update.","getapp","system",true,"Everyone");
    }catch(e){}
  }

  /* ---------- the routes (/api/push/...) ---------- */
  const sender=x=>x.role==="principal"||(x.role==="office"&&x.okey==="admin");
  function aimOf(b){const a=Aim(),who=s(b.who),cls=s(b.cls).trim(),grade=s(b.grade).trim();
    if(who==="everyone")a.all=true;else if(who==="parents")a.family=true;else if(who==="staff")a.staff=true;
    else if(who==="grade"){if(!grade)throw Object.assign(new Error("Choose the class."),{code:400});famsOfClasses([],[grade]).forEach(f=>a.fams.add(f));}
    else if(who==="cls"){if(!cls)throw Object.assign(new Error("Choose the section."),{code:400});famsOfClasses([cls],[]).forEach(f=>a.fams.add(f));}
    else throw Object.assign(new Error("Choose who gets it."),{code:400});
    return a;}
  const audLabel=b=>({everyone:"Everyone",parents:"All parents and students",staff:"All staff",grade:"Parents of Class "+s(b.grade)+" (all sections)",cls:"Parents of Class "+s(b.cls)})[s(b.who)]||"?";
  async function handle(route,req,res,sess,{json,body,hist,ip}){
    if(!route.startsWith("GET /api/push/")&&!route.startsWith("POST /api/push/"))return false;
    const need=()=>{if(!sender(sess)){json(res,403,{error:"Only the principal and the admin can send notifications."});return false;}return true;};
    if(route==="GET /api/push/key"){json(res,200,{key:(await vapid()).pub,sender:sender(sess)});return true;}
    if(route==="POST /api/push/subscribe"){const b=await body(req,8192);await subscribe(sess,b.sub);
      const old=s(b.old);if(old&&old!==s(b.sub&&b.sub.endpoint))await unsubscribe(old);json(res,200,{ok:true});return true;}
    if(route==="POST /api/push/unsubscribe"){const b=await body(req,4096);await unsubscribe(s(b.endpoint));json(res,200,{ok:true});return true;}
    if(route==="POST /api/push/test"){const aim=Aim();if(sess.role==="student")aim.sids.add(sess.uid);else aim.uids.add(sess.uid);
      /* v90: "later" sends it 15 s after the answer, so the person can close the app first and see that it still arrives */
      let b={};try{b=await body(req,1024);}catch(e){}
      if(b&&b.later){const n=Object.values(await subs()).filter(x=>matches(x,aim,new Map())).length;
        bg(new Promise(r=>setTimeout(r,15000)).then(()=>send(aim,"🔔 It works with the app closed","School messages will reach this phone even when the app is not open.","home",sess.uid,true,null)).catch(e=>log("[push] "+e.message)));
        json(res,200,{ok:true,n,later:true});return true;}
      const row=await send(aim,"🔔 Notifications are on","This phone will get school messages from Vidyaa Vikas.","home",sess.uid,true,null);json(res,200,{ok:true,n:row.n});return true;}
    if(route==="GET /api/push/admin"){if(!need())return true;const a=auto();let fam=0,staff=0;Object.values(await subs()).forEach(x=>{if(s(x.role)==="student")fam++;else staff++;});
      json(res,200,{rules:AUTO.map(([k,when,who])=>({k,when,who,on:a[k]!==false})),log:await logRows(),phones:{all:fam+staff,family:fam,staff}});return true;}
    if(route==="POST /api/push/auto"){if(!need())return true;const b=await body(req,4096);setAuto(b);hist(sess,"change","Notifications","Changed automatic notifications: "+JSON.stringify(b),null,ip);json(res,200,{ok:true});return true;}
    if(route==="POST /api/push/count"){if(!need())return true;const b=await body(req,4096),a=aimOf(b);const famOf=new Map(students().map(x=>[x.id,famKey(x)]));
      const n=Object.values(await subs()).filter(x=>matches(x,a,famOf)).length;json(res,200,{n,families:a.family||a.all?-1:a.fams.size});return true;}
    if(route==="POST /api/push/send"){if(!need())return true;const b=await body(req,8192);
      const title=clip(s(b.title).replace(/\s+/g," ").trim(),80),bd=clip(s(b.body).trim(),300);let go=s(b.go);
      if(!title){json(res,400,{error:"Write a title."});return true;}
      if(!bd){json(res,400,{error:"Write the message."});return true;}
      if(!GO.has(go))go="home";
      const a=aimOf(b),lab=audLabel(b);const row=await send(a,title,bd,go,sess.uid,false,lab);
      hist(sess,"change","Notifications","Sent a notification to "+lab+": "+title,null,ip);json(res,200,{ok:true,row});return true;}
    json(res,404,{error:"Unknown request."});return true;
  }
  return {WATCH,afterSave,voice,attendanceSummary,versionCheck,handle,send,resolve,auto};
};
