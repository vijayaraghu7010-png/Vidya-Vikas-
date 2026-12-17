/* v69 · Homework for parents by free SMS (17 Dec 2026, user's request)
   Faculty: a simple Homework page. Pick the class, write the work (quick starters), pick the due day, post.
     Every family gets ONE SMS a day per class with all subjects, at the time the admin sets (default 5 PM),
     or at once with "Send SMS now".
   Admin: "SMS phones". Up to 20 of the school's own Android phones with the free app
     "SMS Gateway for Android" send the SMS from their SIMs. The server keeps the account and the queue (server/sms.js). */
(function(){
const isT=()=>S.role==="teacher";
const ADMIN=()=>S.role==="office"&&S.okey==="admin";
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const txt=d=>d.getDate()+" "+MON[d.getMonth()];
const today=()=>iso(new Date());
const addDays=(n)=>{const d=new Date();d.setDate(d.getDate()+n);if(d.getDay()===0)d.setDate(d.getDate()+1);return d;};
const nextMon=()=>{const d=new Date();d.setDate(d.getDate()+((8-d.getDay())%7||7));return d;};
const short=s=>({"Mathematics":"Maths","Social Science":"Social","Computer Sc.":"Computer","Physical Education":"PE"})[s]||s;
const fam=c=>new Set(STUDENTS.filter(s=>s.cls===c).map(s=>String(s.phone||"").replace(/\D/g,"").slice(-10)).filter(x=>x.length===10)).size;
const STARTERS=["Exercise ","Read chapter ","Learn ","Write ","Worksheet: ","Revise ","Complete the notebook: "];

/* ---------- faculty: Homework ---------- */
const pairsOf=()=>typeof myPairs==="function"?myPairs():[];
PAGES.thw={name:"Homework",icon:"book",mod:"core",title:"Homework",sub:"Post homework in a few taps. Parents get one SMS a day with every subject.",
  view(){
    if(!isT())return note("Faculty only","This page is for teachers.","blue");
    const P=pairsOf();if(!P.length)return note("No classes yet","You can post homework once you are given classes in the timetable.","blue");
    const classes=[...new Set(P.map(p=>p[0]))];
    const c=classes.includes(S.ui.hwC)?S.ui.hwC:classes[0];
    const subs=P.filter(p=>p[0]===c).map(p=>p[1]);const sb=subs.includes(S.ui.hwS)?S.ui.hwS:subs[0];
    const dues=[["t1","Tomorrow",addDays(1)],["t2","Day after",addDays(2)],["mon","Monday",nextMon()]];
    const due=S.ui.hwD||"t1";
    const dueTxt=due==="pick"?(S.ui.hwDate?txt(new Date(S.ui.hwDate)):""):txt((dues.find(x=>x[0]===due)||dues[0])[2]);
    const sms=S.ui.hwSms!==false;
    const day=today(),todays=HOMEWORK.filter(h=>h.day===day&&classes.includes(h.cls));
    const at=(S.ui.hwCfg&&S.ui.hwCfg.sendAt)||"17:00";
    const preview=`Vidyaa Vikas homework ${c} for <child>: `+[...todays.filter(h=>h.cls===c&&!h.smsAt).map(h=>short(h.sub)+": "+h.text+(h.due?" (by "+h.due+")":"")),short(sb)+": "+"\u0001"+(dueTxt?" (by "+dueTxt+")":"")].join("; ");
    const byCls={};todays.forEach(h=>{(byCls[h.cls]=byCls[h.cls]||[]).push(h);});
    return `<div class="hw2">
      <section class="hw2-card">
        <div class="hw2-step"><span>1</span><b>Class</b></div>
        <div class="hw2-chips">${classes.map(x=>`<button type="button" data-ui="hwC:${x}" aria-pressed="${x===c}">${esc(x)}</button>`).join("")}</div>
        ${subs.length>1?`<div class="hw2-step"><span>2</span><b>Subject</b></div><div class="hw2-chips">${subs.map(x=>`<button type="button" data-ui="hwS:${esc(x)}" aria-pressed="${x===sb}">${esc(x)}</button>`).join("")}</div>`:`<p class="hw2-sub">Subject: <b>${esc(sb)}</b></p>`}
        <div class="hw2-step"><span>${subs.length>1?3:2}</span><b>Homework</b></div>
        <div class="hw2-starters">${STARTERS.map(x=>`<button type="button" data-act="hwStart" data-t="${esc(x)}">${esc(x.trim().replace(/:$/,""))}</button>`).join("")}</div>
        <textarea id="hw2-t" rows="3" maxlength="200" placeholder="e.g. Exercise 6.3, questions 1 to 12" aria-label="Homework">${esc(S.ui.hwT||"")}</textarea>
        <div class="hw2-step"><span>${subs.length>1?4:3}</span><b>Due</b></div>
        <div class="hw2-chips">${dues.map(([k,l,d])=>`<button type="button" data-ui="hwD:${k}" aria-pressed="${due===k}">${l} <small>${txt(d)}</small></button>`).join("")}
          <label class="hw2-pick"><span>Pick a date</span><input type="date" data-chg="hwPickC" value="${esc(S.ui.hwDate||"")}" min="${day}"></label></div>
        <label class="hw2-sms"><input type="checkbox" data-act="hwSmsT"${sms?" checked":""}><span><b>Send to parents by SMS</b><small>${fam(c)} families in ${esc(c)} · one SMS with every subject, at ${esc(at)} today</small></span></label>
        ${sms?`<div class="hw2-prev"><small>The SMS will read like this</small><p>${esc(preview).replace("\u0001",`<span class="hw2-live">${esc(S.ui.hwT||"…")}</span>`)}</p></div>`:""}
        <button class="btn primary hw2-post" data-act="hwPost" data-c="${c}" data-s="${esc(sb)}" data-due="${esc(dueTxt)}">Post homework</button>
      </section>
      <section class="hw2-side">
        <h2>Today's homework <small>${txt(new Date())}</small></h2>
        ${Object.keys(byCls).length?Object.entries(byCls).map(([k,L])=>{const sent=L.filter(h=>h.smsAt),wait=L.filter(h=>!h.smsAt&&h.sms!==false);
          return `<div class="hw2-cls"><div class="hw2-ch"><b>${esc(k)}</b>${wait.length?`<span class="pill warn">SMS at ${esc(at)}</span><button class="btn sm" data-act="hwNow" data-c="${k}">Send SMS now</button>`:sent.length?`<span class="pill ok">SMS sent ${esc(sent[0].smsAt)} · ${sent[0].smsN||0} families</span>`:`<span class="pill mute">No SMS</span>`}</div>
            <ul>${L.map(h=>`<li><span class="hw2-sb">${esc(short(h.sub))}</span><span>${esc(h.text)}${h.due?` <small>by ${esc(h.due)}</small>`:""}</span>${h.by===me().id&&!h.smsAt?`<button class="linkbtn" data-act="hwDel" data-id="${h.id}" aria-label="Remove">Remove</button>`:""}</li>`).join("")}</ul></div>`;}).join("")
          :`<p class="sub">Nothing posted today for your classes.</p>`}
        <p class="sub hw2-tip">Other teachers' homework for the same class goes in the same SMS, so parents get one message, not many.</p>
      </section></div>`;
  }};
ACT.hwStart=d=>{S.ui.hwT=(S.ui.hwT||"")+(S.ui.hwT&&!/\s$/.test(S.ui.hwT)?" ":"")+d.t;render(true);setTimeout(()=>{const t=document.getElementById("hw2-t");if(t){t.focus();t.selectionStart=t.selectionEnd=t.value.length;}},20);};
ACT.hwPickC=(d,el)=>{S.ui.hwDate=el.value;S.ui.hwD=el.value?"pick":"t1";render(true);};
document.addEventListener("input",e=>{if(e.target&&e.target.id==="hw2-t"){S.ui.hwT=e.target.value;const l=document.querySelector(".hw2-live");if(l)l.textContent=e.target.value||"…";}});
ACT.hwSmsT=(d,el)=>{S.ui.hwSms=el.checked;render(true);};
ACT.hwPost=d=>{if(!isT())return;const t=String(S.ui.hwT||(document.getElementById("hw2-t")||{}).value||"").trim();
  if(t.length<3){toast("Write the homework");return;}
  if(S.ui.hwD==="pick"&&!S.ui.hwDate){toast("Pick the due date");return;}
  HOMEWORK.unshift({id:"HW"+(HW_SEQ++),cls:d.c,sub:d.s,text:t.slice(0,200),due:d.due||"",by:me().id,posted:"Today",day:today(),done:{},sms:S.ui.hwSms!==false});
  audit("Posted homework for "+d.c+" "+d.s,"Staff only");
  S.ui.hwT="";toast(S.ui.hwSms!==false?"Posted · parents get it in today's SMS":"Posted");render(true);};
ACT.hwDel=d=>{const i=HOMEWORK.findIndex(h=>h.id===d.id&&h.by===me().id&&!h.smsAt);if(i<0)return;HOMEWORK.splice(i,1);toast("Removed");render(true);};
ACT.hwNow=async d=>{toast("Sending…");if(typeof queueFlush==="function")queueFlush();await new Promise(r=>setTimeout(r,600));
  try{const r=await apiCall("POST","/api/sms/homework",{cls:d.c});if(r.data&&typeof applyRemote==="function")applyRemote(r.data);
    toast(r.n+" SMS queued for "+d.c+(r.ready?"":" · they go out when the admin connects the SMS phones"));render(true);}
  catch(e){toast(e.message);}};
/* the teacher's menu: Homework right after My day */
{const old=teacherMenu;teacherMenu=function(u){const m=old(u);const g=m.find(([n])=>n==="My work");
  if(g&&!g[1].includes("thw")){const i=g[1].indexOf("tday");g[1].splice(i<0?0:i+1,0,"thw");}return m;};}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.thw="Homework";

/* ---------- admin: SMS phones ---------- */
let ST=null,LOADING=false;
async function load(){if(LOADING)return;LOADING=true;try{ST=await apiCall("GET","/api/admin/sms");}catch(e){ST={err:e.message};}LOADING=false;render(true);}
const STATE={Waiting:["Waiting","warn"],"With the phone":["With the phone","info"],Pending:["With the phone","info"],Processed:["Sending","info"],Sent:["Sent","ok"],Delivered:["Delivered","ok"],Failed:["Failed","bad"]};
PAGES.adsms={name:"SMS phones",icon:"bell",mod:"core",title:"SMS phones",sub:"The school's own phones send SMS to parents for free (homework and more).",
  view(){
    if(!ADMIN())return note("Admin only","This page is for the admin login.","red");
    if(!ST){load();return `<p class="sub">Loading…</p>`;}
    if(ST.err)return note("Could not load",esc(ST.err),"red");
    const on=ST.phones.filter(p=>p.on),c=ST.counts||{},sent=(c.Sent||0)+(c.Delivered||0);
    const nums=ST.nums||[],byNum=n=>ST.phones.find(p=>p.num===n),linked=nums.filter(x=>{const p=byNum(x.n);return p&&p.on;}).length;
    const rows=Array.from({length:20},(_,i)=>nums[i]||{n:"",label:""});
    const show=n=>String(n||"").replace(/^\+91/,"");
    const step=(n,t,h,done)=>`<li class="sm-st${done?" done":""}"><span>${done?"✓":n}</span><div><b>${t}</b><p>${h}</p></div></li>`;
    return `<div class="sm">
      ${ST.demo?note("This is the online demo","SMS settings are not kept here and nothing is sent. Add the 20 numbers and test on the school's own computer: open <b>Start Vidyaa Vikas ERP</b> there, log in as the admin and open SMS phones.","amber"):""}
      <div class="sm-kpis">${[["Numbers sending",linked+" / 20"],["SMS a day (all phones)",ST.capacity],["Sent today",sent],["With the phones",(c["With the phone"]||0)+(c.Pending||0)+(c.Processed||0)],["Waiting",c.Waiting||0],["Failed today",c.Failed||0]].map(([l,v])=>`<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
      <section class="block"><h2>Sender numbers <small>${nums.length} of 20 · the SMS go out from these numbers</small></h2>
        <div class="sm-nums">${rows.map((x,i)=>{const p=x.n&&byNum(x.n);return `<div class="sm-n"><span class="sm-ni">${i+1}</span>
          <input class="sm-nn" data-i="${i}" inputmode="tel" maxlength="16" placeholder="Mobile number" value="${esc(show(x.n))}" aria-label="Sender number ${i+1}">
          <input class="sm-nl" data-i="${i}" maxlength="30" placeholder="Name (e.g. Office 1)" value="${esc(x.label||"")}" aria-label="Name for number ${i+1}">
          ${!x.n?`<span class="sm-ns"></span>`:p?`<span class="sm-ns ok" title="${esc(p.name)}">${p.on?"Sending":"Off"} · ${p.today} today</span>`:`<span class="sm-ns no">Phone not connected</span>`}</div>`;}).join("")}</div>
        <div class="row sm-pb"><button class="btn primary" data-act="smNums">Save numbers</button><span class="sub">Each number's SIM goes in one phone with the free app (steps below). Then choose that number on the phone's card.</span></div></section>
      <section class="block"><h2>Set up <small>once · about 5 minutes for each phone</small></h2>
        <ol class="sm-steps">
          ${step(1,"Install the free app on each phone",`On each Android phone with a SIM, install <b>SMS Gateway for Android</b> (free and open source) from <a href="https://github.com/capcom6/android-sms-gateway/releases" target="_blank" rel="noopener">its download page</a>. Allow it to send SMS, and turn off battery saving for it. In the app, set <b>Settings → Messages → Delay between messages</b> to 5–15 seconds.`,ST.phones.length>0)}
          ${step(2,"On the first phone: make the account",`Open the app, switch on <b>Cloud server</b>, press <b>Start</b> and choose <b>Sign up</b>. The app shows a <b>username</b> and <b>password</b>. Type them below and press Save.`,!!(ST.user&&ST.hasPass))}
          ${step(3,"On the other phones: sign in",`Switch on <b>Cloud server</b>, press <b>Start</b>, choose <b>Sign in</b> and use the same username and password.`,ST.phones.length>1)}
          ${step(4,"Find the phones and send a test",`Press <b>Find phones</b>. Name each phone (e.g. "Office 1"), keep the daily limit a little under its SIM pack (95 for a 100-a-day pack) and send a test SMS to your own number.`,sent>0)}
        </ol>
        <form class="sm-acc" data-form="smAcc">
          <div class="field"><label for="sm-u">Username</label><input id="sm-u" name="user" value="${esc(ST.user||"")}" autocomplete="off" required></div>
          <div class="field"><label for="sm-p">Password</label><input id="sm-p" name="pass" type="password" placeholder="${ST.hasPass?"Saved · type to change":""}" autocomplete="new-password"${ST.hasPass?"":" required"}></div>
          <details class="field full sm-adv"><summary>Own SMS server (advanced)</summary><label for="sm-url">Server address</label><input id="sm-url" name="url" value="${esc(ST.url||"")}"></details>
          <div class="field sm-accb"><button class="btn primary">Save and find phones</button></div></form>
        <p class="sub">The password stays on the school's computer and is never shown again.</p></section>
      <section class="block"><h2>Phones <small>${ST.phones.length} found · up to 20 on</small></h2>
        <div class="row sm-pb"><button class="btn" data-act="smFind"${ST.user?"":" disabled"}>Find phones</button></div>
        ${ST.phones.length?`<div class="sm-ph">${ST.phones.map(p=>`<div class="sm-p${p.on?"":" off"}">
          <div class="sm-ph1"><label class="cm-tog"><input type="checkbox" data-act="smOn" data-id="${esc(p.id)}"${p.on?" checked":""}><span class="vh">Use ${esc(p.name)}</span></label>
            <input class="sm-nm" value="${esc(p.name)}" data-id="${esc(p.id)}" aria-label="Name of the phone" maxlength="40"></div>
          <small>${esc(p.model||"")}${p.seen?" · seen "+esc(String(p.seen).slice(0,16).replace("T"," ")):""}</small>
          <label class="sm-pn">Number <select data-chg="smNum" data-id="${esc(p.id)}">${opts([["","Choose its number"],...nums.map(x=>[x.n,show(x.n)+(x.label?" · "+x.label:"")])],p.num||"")}</select></label>
          <div class="sm-ph2"><label>SIM <select data-chg="smSim" data-id="${esc(p.id)}">${opts([[0,"Auto"],[1,"SIM 1"],[2,"SIM 2"]],p.sim||0)}</select></label>
            <label>A day <input type="number" min="1" max="1000" value="${+p.limit||95}" data-chg="smLim" data-id="${esc(p.id)}"></label></div>
          <div class="sm-bar"><i style="width:${Math.min(100,Math.round(p.today*100/(+p.limit||95)))}%"></i></div><small>${p.today} of ${+p.limit||95} used today</small></div>`).join("")}</div>
          <div class="row sm-pb"><button class="btn primary" data-act="smSave">Save phones</button></div>`
          :note("No phones yet","Do steps 1 to 3, then press Find phones.","blue")}</section>
      <div class="grid split">
        <section class="block"><h2>Homework SMS</h2>
          <label class="hw2-sms"><input type="checkbox" id="sm-auto"${ST.auto?" checked":""}><span><b>Send homework SMS every day</b><small>One SMS per family and class with every subject set that day</small></span></label>
          <div class="field"><label for="sm-at">Time</label><input id="sm-at" type="time" value="${esc(ST.sendAt||"17:00")}"></div>
          <button class="btn" data-act="smSet">Save</button></section>
        <section class="block"><h2>Test SMS</h2>
          <div class="field"><label for="sm-to">Mobile number</label><input id="sm-to" inputmode="tel" placeholder="10-digit number"></div>
          <button class="btn" data-act="smTest"${ST.ready?"":" disabled"}>Send a test SMS</button>${ST.ready?"":`<p class="sub">Save the account and switch on a phone first.</p>`}</section></div>
      <section class="block"><h2>Outbox <small>latest 60</small></h2>
        <div class="row sm-pb"><button class="btn sm" data-act="smLoad">Refresh</button>${c.Failed?`<button class="btn sm" data-act="smRetry">Try failed again</button>`:""}</div>
        ${ST.recent.length?`<ul class="sm-out">${ST.recent.map(m=>{const s=STATE[m.state]||[m.state,"mute"];const ph=ST.phones.find(p=>p.id===m.device);
          return `<li><div><b>${esc(m.name||m.to_num)}</b> <span class="mono">${esc(m.to_num)}</span><p>${esc(m.text)}</p><small>${new Date(m.at).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}${ph?" · from "+esc(ph.num?show(ph.num):ph.name):""}${m.err?" · "+esc(m.err):""}</small></div>${pill(s[0],s[1])}</li>`;}).join("")}</ul>`
          :`<p class="sub">No SMS yet.</p>`}</section>
      ${note("Keep it within the SIM packs","Most prepaid packs allow about 100 SMS a day per SIM, so 20 phones send about 2,000 a day. When every phone reaches its limit, the rest wait for the next day. Send only school messages to parents, so the SIMs are not blocked.","amber")}
    </div>`;
  }};
const post=async(path,b,msg)=>{try{const r=await apiCall("POST",path,b||{});if(r.status)ST=r.status;toast(msg||(r.why?r.why:"Saved"));if(r.found!=null)toast(r.found+" phone"+(r.found===1?"":"s")+" found");}catch(e){toast(e.message);}render(true);};
FORM.smAcc=d=>post("/api/admin/sms/account",{user:d.user,pass:d.pass,url:d.url},"Saved");
ACT.smFind=()=>post("/api/admin/sms/find");
const P=id=>ST.phones.find(p=>p.id===id);
ACT.smOn=(d,el)=>{const p=P(d.id);if(!p)return;if(el.checked&&ST.phones.filter(x=>x.on).length>=20){el.checked=false;toast("Use at most 20 phones");return;}p.on=el.checked;render(true);};
ACT.smName=(d,el)=>{const p=P(d.id);if(p)p.name=el.value;};
ACT.smNum=(d,el)=>{const p=P(d.id);if(p)p.num=el.value;};
ACT.smNums=()=>{const L=[...document.querySelectorAll(".sm-nn")].map(el=>({n:el.value.trim(),label:(document.querySelector(`.sm-nl[data-i="${el.dataset.i}"]`)||{}).value||""})).filter(x=>x.n);
  const bad=L.find(x=>x.n.replace(/\D/g,"").replace(/^91(?=\d{10}$)/,"").length!==10);if(bad){toast(bad.n+" is not a 10-digit mobile number");return;}
  post("/api/admin/sms/numbers",{nums:L},L.length+" numbers saved");};
ACT.smSim=(d,el)=>{const p=P(d.id);if(p)p.sim=+el.value;};
ACT.smLim=(d,el)=>{const p=P(d.id);if(p)p.limit=+el.value||95;};
ACT.smSave=()=>{document.querySelectorAll(".sm-nm").forEach(el=>{const p=P(el.dataset.id);if(p)p.name=el.value;});post("/api/admin/sms/phones",{phones:ST.phones},"Phones saved");};
ACT.smSet=()=>post("/api/admin/sms/settings",{auto:document.getElementById("sm-auto").checked,sendAt:document.getElementById("sm-at").value},"Saved");
ACT.smTest=()=>post("/api/admin/sms/test",{to:(document.getElementById("sm-to")||{}).value},"Test SMS sent to the phones");
ACT.smRetry=()=>post("/api/admin/sms/retry",{},"Trying again");
ACT.smLoad=()=>{ST=null;render(true);};
if(OFFICE_ROLES.admin){const g=OFFICE_ROLES.admin.menu[0][1];if(!g.includes("adsms")){const i=g.indexOf("adsec");g.splice(i<0?g.length:i,0,"adsms");}}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.adsms="SMS";
})();
