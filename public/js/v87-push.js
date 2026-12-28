"use strict";
/* v87 · phone notifications and the school app (22 Dec 2026)
   - after login the phone is asked to allow notifications; inside the installed app this is required
     (a full-screen card until it is on); in a browser it is a small banner
   - a tapped notification opens the right page (?go=att, results, notices… mapped per login)
   - logging out stops this phone getting that person's messages
   - principal and admin: "Send notification" page (who gets it, which page opens, phone preview, history,
     automatic switches)
   - "Get the app" for everyone (/get-app.html: Android app download, iPhone steps, QR code for the notice board)
   - the Android app opens the site with ?apk=<version>; when a newer app is out it shows "Update available" */
(function(){
const supported=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window&&(location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1");
const standalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true||/^android-app:/.test(document.referrer||"")||!!sessionStorage.getItem("vv-apk");
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);

/* ---------- which page a notification opens, for each kind of login ---------- */
const GO={
  parent:{home:"phome",att:"patt",hw:"phw",results:"presult",examtt:"pexamtt",notices:"pnotices",ptm:"pnotices",fees:"pfees",bus:"pbus",leave:"phome"},
  student:{home:"shome",att:"shome",hw:"shw",results:"sresult",examtt:"sexamtt",notices:"snotices",timetable:"stime"},
  teacher:{home:"tday",att:"tattend",hw:"thomework",marks:"tmarks",examtt:"texamtt",work:"tworks",timetable:"ttimetable",leave:"tleave",notices:"tcirc",voice:"voice",obs:"tobs",approvals:"tleave",ptm:["tptm","tday"]},
  principal:{home:"dash",att:"attendance",approvals:"approvals",admissions:"admissions",work:"otherworks",notices:"circulars",voice:"voice",examtt:["exams","dash"],results:["exams","pana"],timetable:"timetable",leave:"approvals",ptm:"pmeet",obs:"obsall"},
  director:{home:"dirdash",att:["dattend","dirdash"],approvals:["dirapprovals","dirdash"],admissions:["dadmit","dirdash"],notices:"circulars",results:["dresults","examresults"],voice:"voice"},
  office:{home:["addash","hrec","acnew"],approvals:["approvals","addash"],admissions:["admissions","acnew"],voice:"voice",examtt:"ectt",results:"ecresults",notices:"eccirc"}
};
/* v90: a place may list several pages; the first one this login's menu has is opened */
function pageFor(key){
  if(!S.role)return null;
  const rk=S.role==="student"?(S.parent?"parent":"student"):S.role;
  const ids=menu().flatMap(([,x])=>x).concat(["profile"]);
  const want=(GO[rk]||{})[key]||key;
  return [].concat(want).find(id=>id&&ids.includes(id))||null;
}
let pending=null;
function openKey(key){
  if(key==="getapp"){showGetApp();return;}
  const id=pageFor(key);if(id&&id!==S.page)go(id);
}
try{const q=new URLSearchParams(location.search);
  if(q.get("go"))pending=q.get("go").slice(0,20);
  if(q.get("apk")){sessionStorage.setItem("vv-apk",q.get("apk").slice(0,20));}
  if(q.get("go")||q.get("apk")){q.delete("go");q.delete("apk");history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash);}
}catch(e){}
if("serviceWorker" in navigator)navigator.serviceWorker.addEventListener("message",e=>{
  const k=e.data&&e.data.vvgo;if(!k)return;
  if(S.role)openKey(String(k));else pending=String(k);
});

/* ---------- turning notifications on for this phone ---------- */
const b64u=s=>{const p="=".repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(b,c=>c.charCodeAt(0));};
/* one sign-up at a time (two at once make two registrations for one phone) */
let busy=null;
function subscribe(){if(!busy)busy=doSubscribe().finally(()=>{busy=null;});return busy;}
async function doSubscribe(){
  const reg=await navigator.serviceWorker.ready;
  const {key}=await apiCall("GET","/api/push/key");
  let sub=await reg.pushManager.getSubscription();
  let had="";try{had=localStorage.getItem("vv-push-key")||"";}catch(e){}
  if(sub&&had&&had!==key){try{await sub.unsubscribe();}catch(e){}sub=null;}
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(key)});
  let old="";try{old=localStorage.getItem("vv-push-ep")||"";}catch(e){}
  await apiCall("POST","/api/push/subscribe",{sub:sub.toJSON(),old:old&&old!==sub.endpoint?old:""});
  try{localStorage.setItem("vv-push-key",key);localStorage.setItem("vv-push-ep",sub.endpoint);}catch(e){}
  return sub;
}
window.VVPUSH={
  state(){if(!supported())return ios&&!standalone()?"ios-browser":"unsupported";return Notification.permission;},
  async enable(){
    if(!supported())return VVPUSH.state();
    let p=Notification.permission;
    /* the phone's prompt; some phones never answer, so give up after 25 s instead of waiting for ever */
    if(p==="default")p=await Promise.race([Notification.requestPermission(),new Promise(ok=>setTimeout(()=>ok("timeout"),25000))]);
    if(p!=="granted")return p;
    await Promise.race([subscribe(),new Promise((ok,no)=>setTimeout(()=>no(new Error("The phone did not finish turning on notifications. Check the internet and try again.")),30000))]);
    return "granted";
  }
};
/* every login on this phone: if allowed, the phone now belongs to this login; if not yet asked, ask */
async function afterLogin(){
  if(pending){const k=pending;pending=null;setTimeout(()=>openKey(k),50);}
  checkAppVersion();
  if(!supported()){if(ios&&!standalone()&&S.role)banner("ios");return;}
  const p=Notification.permission;
  if(p==="granted"){try{await subscribe();}catch(e){}return;}
  if(standalone())sheet(p);else banner(p);
}
{const old=signIn;signIn=function(){const r=old.apply(this,arguments);setTimeout(afterLogin,400);return r;};}
/* logging out: this phone stops getting that person's messages */
{const old=ACT.logout;ACT.logout=function(){
  try{if(supported()&&Notification.permission==="granted")navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(s=>{
    if(s)fetch("/api/push/unsubscribe",{method:"POST",keepalive:true,credentials:"same-origin",headers:{"Content-Type":"application/json","X-Requested-With":"vv"},body:JSON.stringify({endpoint:s.endpoint})}).catch(()=>{});}).catch(()=>{});}catch(e){}
  return old.apply(this,arguments);
};}

/* every "Turn on" button: shows it is working, then says what happened */
async function turnOn(btn){
  const label=btn?btn.textContent:"";
  if(btn){btn.disabled=true;btn.textContent="Turning on…";}
  let r;
  try{r=await VVPUSH.enable();}catch(e){r="error";toast(e.message||"Could not turn on notifications");}
  if(btn){btn.disabled=false;btn.textContent=label;}
  if(r==="granted")toast("Notifications are on for this phone");
  else if(r==="denied")toast("Notifications are blocked. Allow them in the phone's Settings for this app.");
  else if(r==="default")toast("Notifications were not allowed. Tap the button again and choose Allow.");
  else if(r==="timeout")toast("The phone did not show the question. Open Settings → Apps → Vidyaa Vikas → Notifications and turn them on.");
  else if(r==="unsupported")toast("This browser cannot show notifications. Use the Vidyaa Vikas app or Chrome.");
  return r;
}
function el(html){const d=document.createElement("div");d.innerHTML=html.trim();return d.firstChild;}
function banner(p){
  if(document.getElementById("vv-pn"))return;
  try{if(localStorage.getItem("vv-pn-later")===new Date().toDateString())return;}catch(e){}
  const txt=p==="ios"?"On iPhone, add the app to your home screen first, then turn on notifications."
    :p==="denied"?"Notifications are blocked for this site. Allow them in the browser's site settings."
    :"Get attendance, homework, results and circulars on this phone, even when the app is closed.";
  /* a slim one-line banner; the longer note is kept only when there is a step to explain (iPhone, blocked) */
  const b=el(`<div id="vv-pn" class="vv-pn${p==="default"?" slim":""}" role="region" aria-label="Notifications" title="${txt}"><div><b>${p==="default"?"Get school notifications":"Turn on school notifications"}</b>${p==="default"?"":`<small>${txt}</small>`}</div>
    ${p==="default"?`<button type="button" class="btn primary sm" id="vv-pn-on">Turn on</button>`:p==="ios"?`<button type="button" class="btn sm" id="vv-pn-how">How</button>`:""}<button type="button" class="x" aria-label="Later" id="vv-pn-x">×</button></div>`);
  document.body.appendChild(b);
  b.querySelector("#vv-pn-x").onclick=()=>{try{localStorage.setItem("vv-pn-later",new Date().toDateString());}catch(e){}b.remove();};
  const on=b.querySelector("#vv-pn-on");if(on)on.onclick=async()=>{const r=await turnOn(on);if(r==="granted")b.remove();else if(r==="denied"){b.remove();banner("denied");}};
  const how=b.querySelector("#vv-pn-how");if(how)how.onclick=()=>{b.remove();showGetApp();};
}
/* inside the installed app notifications are required: a full-screen card until they are on */
function sheet(p){
  if(document.getElementById("vv-pn-sheet"))return;
  const blocked=p==="denied";
  const d=el(`<div id="vv-pn-sheet" class="vv-pn-sheet" role="dialog" aria-modal="true" aria-labelledby="vv-pn-h"><div class="vv-pn-box">
    <img src="/img/app-192.png" alt="" width="64" height="64">
    <h2 id="vv-pn-h">Turn on notifications</h2>
    <p>The school sends attendance, homework, results, circulars and approvals as notifications. They are needed to use the app.</p>
    ${blocked?`<ol class="vv-pn-steps"><li>Open your phone's <b>Settings</b> → <b>Apps</b> → <b>Vidyaa Vikas</b> (or the browser) → <b>Notifications</b>.</li><li>Turn notifications <b>on</b>, then come back and tap <b>Check again</b>.</li></ol>`:""}
    <button type="button" class="btn primary" id="vv-pn-go">${blocked?"Check again":"Turn on notifications"}</button>
    ${blocked?`<button type="button" class="linkbtn" id="vv-pn-skip">Continue for now</button>`:""}
  </div></div>`);
  document.body.appendChild(d);
  const goBtn=d.querySelector("#vv-pn-go");
  goBtn.onclick=async()=>{
    const r=await turnOn(goBtn);
    if(r==="granted")d.remove();
    else if(r==="denied"&&!blocked){d.remove();sheet("denied");}
    else if(r==="timeout"||r==="error"||r==="unsupported"){if(!d.querySelector("#vv-pn-skip")){const sk=el(`<button type="button" class="linkbtn" id="vv-pn-skip">Continue for now</button>`);d.querySelector(".vv-pn-box").appendChild(sk);sk.onclick=()=>d.remove();}}
  };
  const sk=d.querySelector("#vv-pn-skip");if(sk)sk.onclick=()=>d.remove();
}

/* ---------- the Android app: "Update available" ---------- */
let verChecked=false;
async function checkAppVersion(){
  if(verChecked)return;verChecked=true;
  let mine="";try{mine=sessionStorage.getItem("vv-apk")||"";}catch(e){}
  if(!mine)return;
  try{
    const v=await (await fetch("/app/version.json?t="+Date.now(),{cache:"no-store"})).json();
    const n=s=>String(s).split(".").map(x=>+x||0),a=n(v.version),b=n(mine);
    const newer=a[0]>b[0]||(a[0]===b[0]&&(a[1]>b[1]||(a[1]===b[1]&&a[2]>b[2])));
    if(!newer)return;
    const d=el(`<div class="vv-pn-sheet" role="dialog" aria-modal="true" aria-labelledby="vv-up-h"><div class="vv-pn-box">
      <img src="/img/app-192.png" alt="" width="64" height="64"><h2 id="vv-up-h">Update available</h2>
      <p>Version ${esc(v.version)} of the Vidyaa Vikas app is ready${v.notes?": "+esc(v.notes):"."} Your data stays as it is.</p>
      <a class="btn primary" href="${esc(v.apk||"/app/vidyaa-vikas.apk")}" download>Update now</a>
      <button type="button" class="linkbtn" id="vv-up-later">Later</button></div></div>`);
    document.body.appendChild(d);d.querySelector("#vv-up-later").onclick=()=>d.remove();
  }catch(e){}
}

/* ---------- Get the app ---------- */
function showGetApp(){location.href="/get-app.html";}
window.showGetApp=showGetApp;
PAGES.getapp={name:"Get the app",icon:"user",mod:"core",title:"Get the app",sub:"Install the Vidyaa Vikas app on a phone.",view:()=>{setTimeout(showGetApp,0);return `<p class="sub">Opening…</p>`;}};

/* ---------- principal and admin: Send notification ---------- */
const PS={data:null,loading:false,err:"",count:null};
const sender=()=>S.role==="principal"||(S.role==="office"&&S.okey==="admin");
async function load(){
  PS.loading=true;
  try{PS.data=await apiCall("GET","/api/push/admin");PS.err="";}catch(e){PS.err=e.message||"Could not load";}
  PS.loading=false;if(S.page==="pushsend")render(true);
}
const PAGES_OPEN=[["home","Home page"],["notices","Circulars and notices"],["att","Attendance"],["hw","Homework"],["results","Results"],["examtt","Exam timetable"],["fees","Fees"],["bus","Bus"],["ptm","Parent meeting"],["approvals","Approvals (staff)"],["voice","Voice notes (staff)"],["getapp","Get the app / update"]];
const WHO=[["everyone","Everyone (parents, students and staff)"],["parents","All parents and students"],["staff","All staff"],["grade","One class, all sections"],["cls","One section"]];
function classes(){const set=new Set((typeof STUDENTS!=="undefined"?STUDENTS:[]).map(s=>s.cls).filter(Boolean));return [...set].sort((a,b)=>{const g=x=>{const h=x.split("-")[0];return /^\d+$/.test(h)?+h:-1;};return g(a)-g(b)||a.localeCompare(b);});}
const grades=()=>[...new Set(classes().map(c=>c.split("-")[0]))];
const ago=iso=>{const d=new Date(iso);return isNaN(d)?"":d.toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});};
PAGES.pushsend={name:"Send notification",icon:"bell",mod:"core",title:"Phone notifications",sub:"Send a message to phones, and choose which school events send one by themselves.",view(){
  if(!PS.data){if(!PS.loading)setTimeout(load,0);return PS.err?note("Could not load",esc(PS.err),"amber"):`<p class="sub">Loading…</p>`;}
  const t=S.ui.pstab||"send",D=PS.data,f=S.ui.psf||(S.ui.psf={who:"parents",cls:"",grade:"",go:"notices",title:"",body:""});
  const tabs=`<div class="seg ps-tabs" role="group" aria-label="Notifications">${[["send","Send"],["auto","Automatic"],["log","History"]].map(([k,n])=>`<button type="button" aria-pressed="${t===k}" data-act="psTab" data-t="${k}">${n}</button>`).join("")}</div>`;
  const phones=`<p class="sub">${D.phones.all} phone${D.phones.all===1?"":"s"} have notifications on: ${D.phones.family} family, ${D.phones.staff} staff.</p>`;
  if(t==="auto")return tabs+phones+block("Automatic notifications",`<div class="ps-rules">${D.rules.map(r=>`<label class="ps-rule"><span><b>${esc(r.when)}</b><small>${esc(r.who)}</small></span><input type="checkbox" data-act="psAuto" data-k="${r.k}"${r.on?" checked":""}></label>`).join("")}</div><p class="sub">The same message never goes to the same phone twice within 30 minutes.</p>`);
  if(t==="log")return tabs+phones+block("Sent",D.log.length?table(["When","To","Message","Phones"],D.log.map(l=>`<tr><td class="mono">${esc(ago(l.at))}</td><td>${esc(l.aud||"")}${l.auto?` <small class="sub">· automatic</small>`:""}</td><td class="wrap"><b>${esc(l.title)}</b><br><small>${esc(l.body)}</small></td><td>${l.done?`${l.ok} of ${l.n}`:`sending to ${l.n}…`}</td></tr>`)):`<p class="sub">Nothing sent yet.</p>`);
  const sel=(n,opts,v)=>`<select name="${n}" data-ps="${n}">${opts.map(([k,l])=>`<option value="${esc(k)}"${k===v?" selected":""}>${esc(l)}</option>`).join("")}</select>`;
  const form=`<form data-form="psSend" class="ps-form" id="ps-form">
    <label>Who gets it ${sel("who",WHO,f.who)}</label>
    ${f.who==="grade"?`<label>Class ${sel("grade",[["","Choose…"]].concat(grades().map(g=>[g,"Class "+g])),f.grade)}</label>`:""}
    ${f.who==="cls"?`<label>Section ${sel("cls",[["","Choose…"]].concat(classes().map(c=>[c,"Class "+c])),f.cls)}</label>`:""}
    <label>Opens this page when tapped ${sel("go",PAGES_OPEN,f.go)}</label>
    <label>Title <input name="title" data-ps="title" maxlength="80" value="${esc(f.title)}" placeholder="e.g. Holiday on Friday" required></label>
    <label>Message <textarea name="body" data-ps="body" maxlength="300" rows="4" placeholder="What should they know?" required>${esc(f.body)}</textarea></label>
    <p class="sub" id="ps-count">${PS.count===null?"":`Reaches <b>${PS.count}</b> phone${PS.count===1?"":"s"} now.`}</p>
    <button class="btn primary" type="submit">Send notification</button></form>`;
  const prev=`<div class="ps-phone" aria-label="Preview on a phone"><div class="ps-bar"><span>${new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})}</span><span>▮▮▮ ◔</span></div>
    <div class="ps-note"><img src="/img/app-192.png" alt="" width="22" height="22"><div><small>Vidyaa Vikas · now</small><b id="ps-pt">${esc(f.title||"Title")}</b><span id="ps-pb">${esc(f.body||"Your message appears here.")}</span></div></div></div>`;
  if(PS.count===null)setTimeout(count,0);
  return tabs+phones+`<div class="ps-grid">${card(form)}${prev}</div>`;
}};
let ct=null;
function count(){clearTimeout(ct);ct=setTimeout(async()=>{const f=S.ui.psf;if(!f)return;
  if((f.who==="grade"&&!f.grade)||(f.who==="cls"&&!f.cls)){PS.count=null;const e=document.getElementById("ps-count");if(e)e.textContent="";return;}
  try{const r=await apiCall("POST","/api/push/count",{who:f.who,cls:f.cls,grade:f.grade});PS.count=r.n;const e=document.getElementById("ps-count");if(e)e.innerHTML=`Reaches <b>${r.n}</b> phone${r.n===1?"":"s"} now.`;}catch(e){}
},300);}
document.addEventListener("input",e=>{const k=e.target&&e.target.dataset&&e.target.dataset.ps;if(!k||!S.ui.psf)return;
  S.ui.psf[k]=e.target.value;
  if(k==="title"){const x=document.getElementById("ps-pt");if(x)x.textContent=e.target.value||"Title";}
  if(k==="body"){const x=document.getElementById("ps-pb");if(x)x.textContent=e.target.value||"Your message appears here.";}
});
document.addEventListener("change",e=>{const k=e.target&&e.target.dataset&&e.target.dataset.ps;if(!k||!S.ui.psf)return;
  S.ui.psf[k]=e.target.value;if(k==="who"||k==="cls"||k==="grade"){PS.count=null;render(true);}
});
ACT.psTab=d=>{S.ui.pstab=d.t;if(d.t!=="send")load();render(true);};
ACT.psAuto=async(d,el)=>{try{await apiCall("POST","/api/push/auto",{[d.k]:el.checked});const r=PS.data.rules.find(x=>x.k===d.k);if(r)r.on=el.checked;toast((el.checked?"On: ":"Off: ")+(r?r.when:d.k));}catch(e){el.checked=!el.checked;toast(e.message||"Not saved");}};
FORM.psSend=async d=>{
  const f=S.ui.psf;Object.assign(f,{title:d.title,body:d.body,go:d.go,who:d.who||f.who,cls:d.cls||f.cls,grade:d.grade||f.grade});
  if(!confirm(`Send "${f.title}" to ${(WHO.find(w=>w[0]===f.who)||[])[1]}${f.who==="cls"?" "+f.cls:f.who==="grade"?" "+f.grade:""}?`))return;
  try{const r=await apiCall("POST","/api/push/send",{who:f.who,cls:f.cls,grade:f.grade,go:f.go,title:f.title,body:f.body});
    toast(`Sending to ${r.row.n} phone${r.row.n===1?"":"s"}`);S.ui.psf={...f,title:"",body:""};S.ui.pstab="log";setTimeout(load,2500);load();
  }catch(e){toast(e.message||"Not sent");}
};
["psTab","psAuto"].forEach(a=>READ_ACTS.add(a));
{const old=menu;menu=function(){const m=old.apply(this,arguments);
  if(sender()&&!m.some(([,ids])=>ids.includes("pushsend"))){const g=m.find(([n])=>n==="Communication");if(g)g[1].push("pushsend");else m.push(["Phones",["pushsend"]]);}
  return m;};}
/* "Get the app" inside My profile for everyone */
{const ov=PAGES.profile.view;PAGES.profile.view=function(){
  const st=VVPUSH.state(),txt=st==="granted"?"On for this phone":st==="denied"?"Blocked in this phone's settings":st==="unsupported"?"Not supported on this browser":st==="ios-browser"?"Add the app to the home screen first":"Off";
  return ov.apply(this,arguments)+block("App and notifications",card(`<div class="rows"><div><span>Notifications</span><b>${txt}</b></div></div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">${st==="default"||st==="denied"?`<button type="button" class="btn primary sm" data-act="pnOn">Turn on notifications</button>`:""}${st==="granted"?`<button type="button" class="btn sm" data-act="pnTest">Send me a test</button>`:""}<a class="btn sm" href="/get-app.html">Get the app</a></div>${st==="granted"?closedHelp():""}`));
};}
/* v90 · notifications with the app closed: the phone must let Chrome (or Edge) work in the background */
function closedHelp(){
  const ua=navigator.userAgent,and=/Android/i.test(ua),ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),
    edge=/Edg\//.test(ua),win=/Windows/i.test(ua),app=(document.referrer||"").startsWith("android-app://")||matchMedia("(display-mode: standalone)").matches;
  const steps=and?[
      `Open the phone's <b>Settings → Apps → ${app?"Vidyaa Vikas":"Chrome"}</b> → <b>Notifications</b>: allow them.`,
      `In the same place open <b>Battery</b> (or <b>App battery usage</b>) and choose <b>Unrestricted</b>${app?". Do the same for <b>Chrome</b>, because Chrome delivers the app's notifications":""}.`,
      `On Xiaomi, Redmi, Vivo, Oppo, Realme and OnePlus phones also turn on <b>Autostart</b> (or <b>Allow background activity</b>) for ${app?"Vidyaa Vikas and Chrome":"Chrome"}.`,
      `If the phone's cleaner or battery saver closes apps, keep ${app?"Vidyaa Vikas and Chrome":"Chrome"} out of it (lock ${app?"them":"it"} in the recent-apps list).`]
    :ios?[`Notifications on iPhone work only from the app on the home screen (Share → <b>Add to Home Screen</b>), not from Safari.`,
      `In <b>Settings → Notifications → Vidyaa Vikas</b> allow notifications and turn off Focus for it if needed.`]
    :win?[`${edge?"Edge":"Chrome"} shows school notifications only while it is running. In ${edge?"Edge: <b>Settings → System and performance → Continue running background extensions and apps when Microsoft Edge is closed</b>":"Chrome: <b>Settings → System → Continue running background apps when Google Chrome is closed</b>"}: turn it on.`,
      `In Windows <b>Settings → System → Notifications</b> allow ${edge?"Microsoft Edge":"Google Chrome"}, and turn off Do not disturb.`]
    :[`Keep the browser allowed to run in the background, and allow its notifications in the computer's settings.`];
  return `<details class="pn-closed"><summary>Not getting notifications when the app is closed?</summary>
    <ol>${steps.map(x=>`<li>${x}</li>`).join("")}</ol>
    <p class="sub">Then check it: press the button, close the app at once, and wait about 15 seconds. The school's server sends every message straight away; when the phone blocks the browser in the background, the message waits until the app is opened.</p>
    <button type="button" class="btn sm" data-act="pnTestLater">Test with the app closed</button></details>`;}
ACT.pnTestLater=async()=>{try{await subscribe();const r=await apiCall("POST","/api/push/test",{later:true});
  toast(r.n?"Now close the app. The test arrives in about 15 seconds.":"This phone is not registered yet. Press Turn on notifications first");}catch(e){toast(e.message||"Not sent");}};
READ_ACTS.add("pnTestLater");
ACT.pnOn=async(d,btn)=>{await turnOn(btn&&btn.tagName==="BUTTON"?btn:null);render(true);};
ACT.pnTest=async()=>{try{await subscribe();const r=await apiCall("POST","/api/push/test");toast(r.n?"Test sent. It arrives in a few seconds.":"This phone is not registered yet");}catch(e){toast(e.message||"Not sent");}};
["pnOn","pnTest"].forEach(a=>READ_ACTS.add(a));
})();
