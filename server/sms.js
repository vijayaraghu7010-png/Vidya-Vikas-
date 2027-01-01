/* v69 · Free SMS to parents through the school's own phones (17 Dec 2026, user's request)
   Each phone (up to 20) runs the free, open-source "SMS Gateway for Android" app (Apache-2.0,
   github.com/capcom6/android-sms-gateway) in Cloud server mode, all signed in to one account.
   The ERP sends each SMS to one of the phones (POST /3rdparty/v1/messages with deviceId); the phone sends it
   from its own SIM, so the cost is only the SIM's own SMS pack.
   - The account (username and password) is kept in the server's settings, never sent to browsers.
   - Every SMS goes through the outbox: waiting → handed to a phone → sent / delivered / failed.
     v89: settings in the shared settings ("sms"), the outbox in the shared store (vv:sms, id → message).
   - Each phone has a daily limit (100 by default, as most SIM packs allow); the busiest phone is used last.
   - Homework: one SMS a day per family and class, with every subject set that day, at the set time (or "send now"). */
const DEF_URL="https://api.sms-gate.app/3rdparty/v1";
module.exports=function makeSms({D,MEM,save}){
  const kv=D.kv,P=D.P;
  const dayOf=(d=new Date())=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const BASE=()=>({url:DEF_URL,user:"",pass:"",phones:[],nums:[],auto:true,sendAt:"17:00",last:""});
  const cfg=()=>{try{return Object.assign(BASE(),JSON.parse(D.metaGet("sms")||"{}"));}catch(e){return BASE();}};
  const setCfg=c=>D.setMeta("sms",JSON.stringify(c));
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
  /* the outbox */
  async function rows(){const h=kv.hash(await kv.one(["HGETALL",P+"sms"]));return Object.values(h).map(v=>{try{return JSON.parse(v);}catch(e){return null;}}).filter(Boolean).sort((a,b)=>a.id-b.id);}
  const putRows=list=>list.length?kv.one(["HSET",P+"sms",...list.flatMap(r=>[String(r.id),JSON.stringify(r)])]):null;
  /* put messages in the queue; returns how many were added */
  async function enqueue(list,kind,ref){const at=Date.now(),day=dayOf(),add=[];
    for(const m of list){const to=norm(m.to);if(!to||!String(m.text||"").trim())continue;add.push({at,day,to_num:to,name:String(m.name||"").slice(0,80),text:String(m.text).slice(0,640),kind:kind||"",ref:String(ref||"").slice(0,80),device:null,gwid:null,state:"Waiting",err:null,tries:0,upd:null});}
    if(!add.length)return 0;
    const last=await kv.one(["INCRBY",P+"smsid",String(add.length)]);
    add.forEach((r,i)=>{r.id=last-add.length+1+i;});
    await putRows(add);return add.length;}
  const usedToday=L=>{const used={},day=dayOf();L.filter(r=>r.day===day&&r.device).forEach(r=>{used[r.device]=(used[r.device]||0)+1;});return used;};
  /* the phone with the most room today */
  function pickPhone(c,used){
    return c.phones.filter(p=>p.on&&(used[p.id]||0)<(+p.limit||95)).sort((a,b)=>((used[a.id]||0)/(+a.limit||95))-((used[b.id]||0)/(+b.limit||95)))[0]||null;
  }
  let BUSY=false;
  async function pump(){
    if(BUSY||!ready())return;BUSY=true;
    try{const c=cfg(),L=await rows(),used=usedToday(L),done=[];
      for(const m of L.filter(r=>r.state==="Waiting").slice(0,30)){
        const p=pickPhone(c,used);if(!p)break;   /* every phone is at its daily limit: the rest wait for tomorrow */
        try{const body={textMessage:{text:m.text},phoneNumbers:[m.to_num],deviceId:p.id,withDeliveryReport:true,ttl:86400};if(+p.sim)body.simNumber=+p.sim;
          const r=await call(c,"POST","/messages",body);
          Object.assign(m,{device:p.id,gwid:r&&r.id?String(r.id):null,state:r&&r.state?String(r.state):"With the phone",err:null,tries:m.tries+1,upd:Date.now()});used[p.id]=(used[p.id]||0)+1;done.push(m);}
        catch(e){const fail=m.tries>=2;Object.assign(m,{device:null,gwid:null,state:fail?"Failed":"Waiting",err:String(e.message).slice(0,160),tries:m.tries+1,upd:Date.now()});done.push(m);if(/401|403|auth|credential/i.test(e.message))break;}
      }
      await putRows(done);}
    finally{BUSY=false;}
  }
  async function track(){
    if(!ready())return;const c=cfg(),cut=Date.now()-2*864e5,done=[];
    for(const m of (await rows()).filter(r=>r.gwid&&["With the phone","Pending","Processed","Sent"].includes(r.state)&&r.at>cut).slice(0,60)){
      try{const r=await call(c,"GET","/messages/"+encodeURIComponent(m.gwid));if(r&&r.state&&r.state!==m.state){const rec=(r.recipients||[])[0]||{};Object.assign(m,{state:String(r.state),err:rec.error?String(rec.error).slice(0,160):null,upd:Date.now()});done.push(m);}}
      catch(e){}
    }
    await putRows(done);
  }
  /* messages older than 60 days leave the outbox (hourly housekeeping) */
  async function clean(){const cut=Date.now()-60*864e5,old=(await rows()).filter(r=>r.at<cut).map(r=>String(r.id));if(old.length)await kv.one(["HDEL",P+"sms",...old]);return old.length;}
  /* ---------- homework: one SMS per family and class, with every subject set today ---------- */
  const clip=(s,n)=>{s=String(s||"").replace(/\s+/g," ").trim();return s.length>n?s.slice(0,n-1)+"…":s;};
  const short=s=>({"Mathematics":"Maths","Social Science":"Social","Computer Sc.":"Computer","Physical Education":"PE"})[s]||s;
  function homeworkFor(cls,day){return (MEM.HOMEWORK||[]).filter(h=>h&&h.cls===cls&&h.day===day&&h.sms!==false&&!(h.smsAt));}
  async function sendHomework(cls,day,who){
    const hw=homeworkFor(cls,day);if(!hw.length)return {n:0,why:"No new homework to send for "+cls+" today."};
    const kids=(MEM.STUDENTS||[]).filter(s=>s.cls===cls);
    const lines=hw.map(h=>short(h.sub)+": "+clip(h.text,70)+(h.due?" (by "+h.due+")":""));
    const seen=new Set(),msgs=[];
    for(const s of kids){const to=norm(s.phone);if(!to)continue;const key=to;if(seen.has(key))continue;seen.add(key);
      const sibs=kids.filter(x=>norm(x.phone)===to).map(x=>x.first||String(x.name).split(" ")[0]).join(" & ");
      let text=`Vidyaa Vikas homework ${((MEM.SECTIONS||{}).names||{})[cls]||cls} for ${sibs}: `+lines.join("; ");
      if(text.length>300)text=text.slice(0,297)+"…";
      msgs.push({to,name:s.name,text});}
    const n=await enqueue(msgs,"homework",cls+"|"+day);
    const at=new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});
    hw.forEach(h=>{h.smsAt=at;h.smsN=n;h.smsBy=who||"auto";});
    if(hw.length)await save(["HOMEWORK"]);
    return {n,subjects:hw.length};
  }
  /* the daily homework SMS at the set time */
  async function daily(){
    const c=cfg();if(!c.auto)return;const now=new Date(),day=dayOf(now),hm=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
    if(c.last===day||hm<String(c.sendAt||"17:00"))return;
    /* one server copy only */
    if(await kv.one(["SET",P+"job:smsday:"+day,"1","NX","EX","86400"])!=="OK")return;
    const classes=[...new Set((MEM.HOMEWORK||[]).filter(h=>h&&h.day===day&&!h.smsAt&&h.sms!==false).map(h=>h.cls))];
    for(const cls of classes)await sendHomework(cls,day,"auto");
    c.last=day;setCfg(c);
  }
  async function status(){const c=cfg(),day=dayOf(),L=await rows(),used=usedToday(L);
    const counts={};L.filter(r=>r.day===day).forEach(r=>{counts[r.state]=(counts[r.state]||0)+1;});
    return {demo:!!process.env.VERCEL,url:c.url,user:c.user,hasPass:!!c.pass,auto:c.auto,sendAt:c.sendAt,ready:ready(),nums:c.nums||[],
      phones:c.phones.map(p=>({...p,today:used[p.id]||0})),counts,capacity:c.phones.filter(p=>p.on).reduce((a,p)=>a+(+p.limit||95),0),
      recent:L.slice().reverse().slice(0,60).map(({id,at,to_num,name,text,kind,device,state,err})=>({id,at,to_num,name,text,kind,device,state,err}))};}
  async function findPhones(){const c=cfg();if(!c.user||!c.pass)throw new Error("Save the SMS account first.");
    const list=await call(c,"GET","/devices");const arr=Array.isArray(list)?list:(list&&list.devices)||[];
    const old=new Map(c.phones.map(p=>[p.id,p]));
    c.phones=arr.slice(0,40).map((d,i)=>{const o=old.get(d.id)||{};return {id:String(d.id),name:o.name||d.name||("Phone "+(i+1)),model:String(d.name||d.model||""),sim:o.sim||0,limit:o.limit||95,on:o.on!=null?o.on:i<20,seen:d.lastSeen||d.updatedAt||""};});
    setCfg(c);return c.phones.length;}
  /* the school's 20 sender numbers (each SIM sits in one phone running the app) */
  function setNums(list){const c=cfg(),seen=new Set(),out=[];
    for(const x of (Array.isArray(list)?list:[]).slice(0,20)){const n=norm(x&&x.n);if(!n||seen.has(n))continue;seen.add(n);out.push({n,label:String(x.label||"").trim().slice(0,30)});}
    c.nums=out;c.phones=c.phones.map(p=>p.num&&!seen.has(p.num)?{...p,num:""}:p);setCfg(c);return out.length;}
  async function retry(){const cut=Date.now()-2*864e5,L=(await rows()).filter(r=>r.state==="Failed"&&r.at>cut);
    L.forEach(r=>Object.assign(r,{state:"Waiting",err:null,device:null,gwid:null}));await putRows(L);return L.length;}
  return {setNums,cfg,setCfg,ready,enqueue,pump,track,status,findPhones,sendHomework,norm,dayOf,retry,daily,clean,call};
};
