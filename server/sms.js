/* v69 · Free SMS to parents through the school's own phones (17 Dec 2026, user's request)
   Each phone (up to 20) runs the free, open-source "SMS Gateway for Android" app (Apache-2.0,
   github.com/capcom6/android-sms-gateway) in Cloud server mode, all signed in to one account.
   The ERP sends each SMS to one of the phones (POST /3rdparty/v1/messages with deviceId); the phone sends it
   from its own SIM, so the cost is only the SIM's own SMS pack.
   - The account (username and password) is kept in the meta table on this computer only, never sent to browsers.
   - Every SMS goes through the table sms_out: waiting → handed to a phone → sent / delivered / failed.
   - Each phone has a daily limit (100 by default, as most SIM packs allow); the busiest phone is used last.
   - Homework: one SMS a day per family and class, with every subject set that day, at the set time (or "send now"). */
const DEF_URL="https://api.sms-gate.app/3rdparty/v1";
module.exports=function makeSms({db,q,MEM,save}){
  db.exec(`CREATE TABLE IF NOT EXISTS sms_out(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,day TEXT NOT NULL,to_num TEXT NOT NULL,name TEXT,text TEXT NOT NULL,
    kind TEXT,ref TEXT,device TEXT,gwid TEXT,state TEXT NOT NULL,err TEXT,tries INTEGER DEFAULT 0,upd INTEGER)`);
  const Q={
    add:db.prepare("INSERT INTO sms_out(at,day,to_num,name,text,kind,ref,state) VALUES(?,?,?,?,?,?,?,'Waiting')"),
    waiting:db.prepare("SELECT * FROM sms_out WHERE state='Waiting' ORDER BY id LIMIT ?"),
    track:db.prepare("SELECT * FROM sms_out WHERE gwid IS NOT NULL AND state IN ('With the phone','Pending','Processed','Sent') AND at>? ORDER BY id LIMIT 60"),
    set:db.prepare("UPDATE sms_out SET device=?,gwid=?,state=?,err=?,tries=tries+1,upd=? WHERE id=?"),
    state:db.prepare("UPDATE sms_out SET state=?,err=?,upd=? WHERE id=?"),
    usedToday:db.prepare("SELECT device,COUNT(*) n FROM sms_out WHERE day=? AND device IS NOT NULL GROUP BY device"),
    recent:db.prepare("SELECT id,at,to_num,name,text,kind,device,state,err FROM sms_out ORDER BY id DESC LIMIT ?"),
    counts:db.prepare("SELECT state,COUNT(*) n FROM sms_out WHERE day=? GROUP BY state"),
    retry:db.prepare("UPDATE sms_out SET state='Waiting',err=NULL,device=NULL,gwid=NULL WHERE state='Failed' AND at>?")
  };
  const dayOf=(d=new Date())=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const BASE=()=>({url:DEF_URL,user:"",pass:"",phones:[],nums:[],auto:true,sendAt:"17:00",last:""});
  const cfg=()=>{try{return Object.assign(BASE(),JSON.parse((q.meta.get("sms")||{v:"{}"}).v));}catch(e){return BASE();}};
  const setCfg=c=>q.setMeta.run("sms",JSON.stringify(c));
  const ready=()=>{const c=cfg();return !!(c.user&&c.pass&&c.phones.some(p=>p.on));};
  /* Indian numbers: 10 digits → +91…; keeps + numbers as they are */
  const norm=p=>{const s=String(p||"").replace(/[^\d+]/g,"");if(/^\+\d{10,15}$/.test(s))return s;const d=s.replace(/\D/g,"");if(d.length===10)return "+91"+d;if(d.length===12&&d.startsWith("91"))return "+"+d;return null;};
  const auth=c=>"Basic "+Buffer.from(c.user+":"+c.pass).toString("base64");
  async function call(c,method,path,bodyObj){
    const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),15000);
    try{const r=await fetch(String(c.url||DEF_URL).replace(/\/+$/,"")+path,{method,headers:{Authorization:auth(c),"Content-Type":"application/json",Accept:"application/json"},body:bodyObj?JSON.stringify(bodyObj):undefined,signal:ctl.signal});
      const txt=await r.text();let j=null;try{j=txt?JSON.parse(txt):null;}catch(e){}
      if(!r.ok)throw new Error((j&&(j.message||j.error))||("The SMS server answered "+r.status));return j;}
    catch(e){throw new Error(e.name==="AbortError"?"The SMS server did not answer in time.":e.message);}
    finally{clearTimeout(t);}
  }
  /* put messages in the queue; returns how many were added */
  function enqueue(list,kind,ref){let n=0;const at=Date.now(),day=dayOf();
    for(const m of list){const to=norm(m.to);if(!to||!String(m.text||"").trim())continue;Q.add.run(at,day,to,String(m.name||"").slice(0,80),String(m.text).slice(0,640),kind||"",String(ref||"").slice(0,80));n++;}
    return n;}
  /* the phone with the most room today */
  function pickPhone(c,used){
    return c.phones.filter(p=>p.on&&(used[p.id]||0)<(+p.limit||95)).sort((a,b)=>((used[a.id]||0)/(+a.limit||95))-((used[b.id]||0)/(+b.limit||95)))[0]||null;
  }
  let BUSY=false;
  async function pump(){
    if(BUSY||!ready())return;BUSY=true;
    try{const c=cfg(),used={};Q.usedToday.all(dayOf()).forEach(r=>{used[r.device]=r.n;});
      for(const m of Q.waiting.all(30)){
        const p=pickPhone(c,used);if(!p)break;   /* every phone is at its daily limit: the rest wait for tomorrow */
        try{const body={textMessage:{text:m.text},phoneNumbers:[m.to_num],deviceId:p.id,withDeliveryReport:true,ttl:86400};if(+p.sim)body.simNumber=+p.sim;
          const r=await call(c,"POST","/messages",body);
          Q.set.run(p.id,r&&r.id?String(r.id):null,r&&r.state?String(r.state):"With the phone",null,Date.now(),m.id);used[p.id]=(used[p.id]||0)+1;}
        catch(e){const fail=m.tries>=2;Q.set.run(null,null,fail?"Failed":"Waiting",String(e.message).slice(0,160),Date.now(),m.id);if(/401|403|auth|credential/i.test(e.message))break;}
      }}
    finally{BUSY=false;}
  }
  async function track(){
    if(!ready())return;const c=cfg();
    for(const m of Q.track.all(Date.now()-2*864e5)){
      try{const r=await call(c,"GET","/messages/"+encodeURIComponent(m.gwid));if(r&&r.state&&r.state!==m.state){const rec=(r.recipients||[])[0]||{};Q.state.run(String(r.state),rec.error?String(rec.error).slice(0,160):null,Date.now(),m.id);}}
      catch(e){}
    }
  }
  /* ---------- homework: one SMS per family and class, with every subject set today ---------- */
  const clip=(s,n)=>{s=String(s||"").replace(/\s+/g," ").trim();return s.length>n?s.slice(0,n-1)+"…":s;};
  const short=s=>({"Mathematics":"Maths","Social Science":"Social","Computer Sc.":"Computer","Physical Education":"PE"})[s]||s;
  function homeworkFor(cls,day){return (MEM.HOMEWORK||[]).filter(h=>h&&h.cls===cls&&h.day===day&&h.sms!==false&&!(h.smsAt));}
  function sendHomework(cls,day,who){
    const hw=homeworkFor(cls,day);if(!hw.length)return {n:0,why:"No new homework to send for "+cls+" today."};
    const kids=(MEM.STUDENTS||[]).filter(s=>s.cls===cls);
    const lines=hw.map(h=>short(h.sub)+": "+clip(h.text,70)+(h.due?" (by "+h.due+")":""));
    const seen=new Set(),msgs=[];
    for(const s of kids){const to=norm(s.phone);if(!to)continue;const key=to;if(seen.has(key))continue;seen.add(key);
      const sibs=kids.filter(x=>norm(x.phone)===to).map(x=>x.first||String(x.name).split(" ")[0]).join(" & ");
      let text=`Vidyaa Vikas homework ${cls} for ${sibs}: `+lines.join("; ");
      if(text.length>300)text=text.slice(0,297)+"…";
      msgs.push({to,name:s.name,text});}
    const n=enqueue(msgs,"homework",cls+"|"+day);
    const at=new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});
    hw.forEach(h=>{h.smsAt=at;h.smsN=n;h.smsBy=who||"auto";});
    if(hw.length)save(["HOMEWORK"]);
    return {n,subjects:hw.length};
  }
  /* the daily homework SMS at the set time */
  function daily(){
    const c=cfg();if(!c.auto)return;const now=new Date(),day=dayOf(now),hm=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
    if(c.last===day||hm<String(c.sendAt||"17:00"))return;
    const classes=[...new Set((MEM.HOMEWORK||[]).filter(h=>h&&h.day===day&&!h.smsAt&&h.sms!==false).map(h=>h.cls))];
    classes.forEach(cls=>sendHomework(cls,day,"auto"));
    c.last=day;setCfg(c);
  }
  function status(){const c=cfg(),day=dayOf(),used={};Q.usedToday.all(day).forEach(r=>{used[r.device]=r.n;});
    const counts={};Q.counts.all(day).forEach(r=>{counts[r.state]=r.n;});
    return {demo:!!process.env.VERCEL,url:c.url,user:c.user,hasPass:!!c.pass,auto:c.auto,sendAt:c.sendAt,ready:ready(),nums:c.nums||[],
      phones:c.phones.map(p=>({...p,today:used[p.id]||0})),counts,capacity:c.phones.filter(p=>p.on).reduce((a,p)=>a+(+p.limit||95),0),
      recent:Q.recent.all(60).map(r=>({...r,text:r.text}))};}
  async function findPhones(){const c=cfg();if(!c.user||!c.pass)throw new Error("Save the SMS account first.");
    const list=await call(c,"GET","/devices");const arr=Array.isArray(list)?list:(list&&list.devices)||[];
    const old=new Map(c.phones.map(p=>[p.id,p]));
    c.phones=arr.slice(0,40).map((d,i)=>{const o=old.get(d.id)||{};return {id:String(d.id),name:o.name||d.name||("Phone "+(i+1)),model:String(d.name||d.model||""),sim:o.sim||0,limit:o.limit||95,on:o.on!=null?o.on:i<20,seen:d.lastSeen||d.updatedAt||""};});
    setCfg(c);return c.phones.length;}
  if(!process.env.VERCEL){
    setInterval(()=>{try{daily();}catch(e){console.error("sms daily:",e.message);}pump().catch(e=>console.error("sms:",e.message));},15e3).unref();
    setInterval(()=>track().catch(()=>{}),120e3).unref();
  }
  /* the school's 20 sender numbers (each SIM sits in one phone running the app) */
  function setNums(list){const c=cfg(),seen=new Set(),out=[];
    for(const x of (Array.isArray(list)?list:[]).slice(0,20)){const n=norm(x&&x.n);if(!n||seen.has(n))continue;seen.add(n);out.push({n,label:String(x.label||"").trim().slice(0,30)});}
    c.nums=out;c.phones=c.phones.map(p=>p.num&&!seen.has(p.num)?{...p,num:""}:p);setCfg(c);return out.length;}
  return {setNums,cfg,setCfg,ready,enqueue,pump,track,status,findPhones,sendHomework,norm,dayOf,retry:()=>Q.retry.run(Date.now()-2*864e5).changes,call};
};
