"use strict";
/* =====================================================================
   Sync: talks to the server.
   - login and logout use the server (passwords are checked there)
   - after login the data this login may see is loaded from the server
   - after every action, what changed is sent as a small patch; the server
     checks the rules, saves it, and sends back the saved version
   - every few seconds, changes made by other people are fetched
   ===================================================================== */
const SYNC={rev:0,snap:{},busy:false,again:false,extra:{},offline:false,timer:null,poll:null,ready:false};

async function apiCall(method,url,body){
  let r;
  /* say which login this tab belongs to: one browser keeps only one login, so another tab may have replaced it */
  const who=S.role?(S.role==="director"?"director":S.role+":"+((S.user&&S.user.id)||"")+(S.role==="student"&&S.parent?":p":"")):"";
  const hd={"Content-Type":"application/json","X-Requested-With":"vv","X-VV-Portal":/^\/admin\/?$/.test(location.pathname)?"admin":"main"};if(who&&!/^\/api\/(login|logout|me)$/.test(url))hd["X-VV-Who"]=who;
  /* v78: never wait forever on a weak signal: give up after a time limit and treat it as "no connection" (it is tried again) */
  const big=/^\/api\/(upload|voice$|ai\/)/.test(url)&&method!=="GET",ac=typeof AbortController==="function"?new AbortController():null;
  const tm=ac?setTimeout(()=>ac.abort(),big?120000:method==="GET"?20000:45000):null;
  try{r=await fetch(url,{method,headers:hd,body:body?JSON.stringify(body):undefined,credentials:"same-origin",cache:"no-store",signal:ac?ac.signal:undefined});}
  catch(e){clearTimeout(tm);throw Object.assign(new Error(e&&e.name==="AbortError"?"The school server is taking too long. Check the internet and try again.":"No connection to the school server."),{status:0});}
  clearTimeout(tm);
  let j={};try{j=await r.json();}catch(e){}
  if(r.status===401&&url!=="/api/login"&&S.role){sessionLost();}
  if(r.status===409&&j.otherLogin){otherLogin(j.otherLogin);throw Object.assign(new Error("Signed in as "+j.otherLogin+" in another tab."),{status:409});}
  if(!r.ok)throw Object.assign(new Error(j.error||("Server error "+r.status)),{status:r.status});
  return j;
}
function snapAll(names){names.forEach(n=>{SYNC.snap[n]=JSON.stringify(storeGet(n));});}
/* write server data into the page; derived lists are rebuilt afterwards */
function applyRemote(data){
  const names=Object.keys(data||{}).filter(n=>STORE_REF[n]);
  names.forEach(n=>storeSet(n,data[n]));
  deriveAll();
  snapAll([...new Set([...names,"TEACHERS","OFFICE","STUDENTS"])]);
  if(S.user&&S.role){const fresh=userRecord(S.role,S.user.id);if(fresh&&fresh!==S.user)S.user=fresh;}
  return names;
}
function dirtyNames(){return STORE_NAMES.filter(n=>SYNC.snap[n]!==undefined&&JSON.stringify(storeGet(n))!==SYNC.snap[n]);}
/* another tab of this browser logged in as someone else: this tab must not save as that person */
function otherLogin(name){
  try{stopPolling();}catch(e){}
  if(document.getElementById("vv-other"))return;
  const d=document.createElement("div");d.id="vv-other";d.className="vv-other";d.setAttribute("role","alertdialog");d.setAttribute("aria-modal","true");
  d.innerHTML=`<div class="vv-other-box"><b>Signed in as someone else</b><p>This browser is now logged in as <b></b> in another tab. One browser keeps only one login at a time, so nothing from this tab was saved.</p><p class="sub">To use two logins together, open the second one in a private (incognito) window or another browser.</p><button class="btn primary" type="button">Reload this tab</button></div>`;
  d.querySelector("p b").textContent=name;d.querySelector("button").onclick=()=>location.reload();document.body.appendChild(d);d.querySelector("button").focus();
}
function userRecord(role,uid){
  if(role==="director"){const d=OFFICE.find(o=>o.okey==="director");return d?{...DIRECTOR,n:d.n}:DIRECTOR;}
  if(role==="principal"||role==="office")return OFFICE.find(o=>o.id===uid);
  if(role==="teacher")return TEACHERS.find(t=>t.id===uid);
  return STUDENTS.find(s=>s.id===uid);
}

/* ---------- login ---------- */
async function serverLogin(tab,user,password){
  const r=await apiCall("POST","/api/login",{tab,user,password});
  await loadState();
  return r.me;
}
async function loadState(){
  const st=await apiCall("GET","/api/state");
  SYNC.extra=st.extra||{};
  applyRemote(st.data);
  SYNC.rev=st.rev;SYNC.ready=true;SYNC.offline=false;
  startPolling();
  return st.me;
}
function meToRes(me){
  const user=userRecord(me.role,me.uid);
  return{role:me.role,user,parent:me.parent,loginName:me.loginName||null,mustPw:!!me.mustPw};
}
async function resumeSession(){
  try{const r=await apiCall("GET","/api/me");if(!r.me){render();return;}const me=await loadState();signIn(meToRes(me||r.me),true);}
  catch(e){render();}
}
function sessionLost(){
  if(!S.role)return;
  stopPolling();
  Object.assign(S,{role:null,user:null,overlay:null,ui:{}});
  render();
  setTimeout(()=>loginError("Your session ended. Please log in again."),0);
}
async function serverLogout(){
  try{await syncFlush(true);}catch(e){}
  try{await apiCall("POST","/api/logout");}catch(e){}
  stopPolling();
  /* reload so nothing from this login stays in the page */
  location.reload();
}

/* ---------- saving changes ---------- */
function queueFlush(){clearTimeout(SYNC.timer);SYNC.timer=setTimeout(()=>syncFlush(),120);}
async function syncFlush(force){
  if(!S.role||!SYNC.ready)return;
  if(SYNC.busy){SYNC.again=true;return;}
  if(typeof qpReconcile==="function")qpReconcile();
  const changes={},sent={};
  for(const n of STORE_NAMES){
    if(SYNC.snap[n]===undefined)continue;
    const cur=JSON.stringify(storeGet(n));
    if(cur===SYNC.snap[n])continue;
    const ops=sdiff(JSON.parse(SYNC.snap[n]),JSON.parse(cur));
    if(ops.length){changes[n]=ops;sent[n]=cur;}
    else SYNC.snap[n]=cur;
  }
  if(!Object.keys(changes).length)return;
  SYNC.busy=true;
  try{
    const r=await apiCall("POST","/api/sync",{changes});
    SYNC.saved=(SYNC.saved||0)+1;
    Object.entries(sent).forEach(([n,v])=>{SYNC.snap[n]=v;});
    const before={};Object.keys(r.data||{}).forEach(n=>{before[n]=JSON.stringify(storeGet(n));});
    if(r.extra)SYNC.extra=r.extra;
    applyRemote(r.data);
    SYNC.rev=Math.max(SYNC.rev,r.rev||0);
    const why=Object.values(r.rejected||{});
    if(SYNC.offline){SYNC.offline=false;toast("Back online · changes saved");}
    const differs=Object.keys(r.data||{}).some(n=>JSON.stringify(storeGet(n))!==before[n]);
    if(why.length){toast("Not saved: "+why[0]);render(true);}
    else if(differs&&!force)softRender();
  }catch(e){
    if(e.status===0||e.status>=500){if(!SYNC.offline){SYNC.offline=true;toast(e.status?"The school server is starting · your change is kept and saved in a moment":"No connection · your change will be saved when the server is back");render(true);}}
    else if(e.status!==401)toast("Not saved: "+e.message);
  }finally{
    SYNC.busy=false;
    if(SYNC.again){SYNC.again=false;queueFlush();}
  }
}

/* v88: wait until every change is on the server (true), or give up after a time (false: it is still kept and retried) */
async function saveNow(ms){const end=Date.now()+(ms||60000);
  while(Date.now()<end){await syncFlush();if(!SYNC.busy&&!dirtyNames().length)return true;await new Promise(r=>setTimeout(r,SYNC.offline?2500:300));}
  return !dirtyNames().length;}
/* v88: a change not yet on the server: warn before the page is closed or reloaded */
addEventListener("beforeunload",e=>{if(S.role&&SYNC.ready&&dirtyNames().length){e.preventDefault();e.returnValue="";}});

/* ---------- other people's changes ---------- */
function softRender(){
  const a=document.activeElement;
  if(a&&a.matches&&a.matches("input,textarea,select")&&a.closest("#root,#overlay")&&a.type!=="checkbox"){SYNC.pendingRender=true;return;}
  render(true);
}
document.addEventListener("focusout",()=>{if(SYNC.pendingRender){SYNC.pendingRender=false;setTimeout(()=>{const a=document.activeElement;if(!(a&&a.matches&&a.matches("input,textarea,select")))render(true);},50);}});
async function pollOnce(){
  if(!S.role||SYNC.busy||SYNC.polling||document.hidden)return;
  SYNC.polling=true;
  /* v90: online several server copies answer; an answer that started before one of this page's saves ended,
     or that is older than what the page has, could bring back what was just changed (e.g. an approval). Drop it. */
  const seq=SYNC.saved||0,asked=SYNC.rev;
  try{
    const r=await apiCall("GET","/api/changes?since="+SYNC.rev);
    if(SYNC.busy||(SYNC.saved||0)!==seq||(+r.rev||0)<asked)return;
    if(SYNC.offline){SYNC.offline=false;queueFlush();render(true);}
    const dirty=new Set(dirtyNames());
    const data={};Object.entries(r.data||{}).forEach(([n,v])=>{if(!dirty.has(n))data[n]=v;});
    if(r.extra)SYNC.extra=r.extra;
    const names=Object.keys(data);
    if(names.length){
      const changed=names.some(n=>JSON.stringify(storeGet(n))!==JSON.stringify(data[n]));
      applyRemote(data);
      if(changed)softRender();
    }
    if(!dirty.size)SYNC.rev=Math.max(SYNC.rev,+r.rev||0);
  }catch(e){if((e.status===0||e.status>=500)&&!SYNC.offline){SYNC.offline=true;render(true);}}
  finally{SYNC.polling=false;}
}
/* a page left open overnight still shows yesterday: open it again once the date has changed (never while someone types or something is unsaved) */
function dayWatch(){
  if(document.hidden||realISO()===todayISO)return;
  const a=document.activeElement;if(a&&a.matches&&a.matches("input,textarea,select")&&a.type!=="checkbox")return;
  if(SYNC.offline||SYNC.busy||navigator.onLine===false)return;
  if(S.role&&(S.overlay||dirtyNames().length))return;
  location.reload();
}
setInterval(dayWatch,30000);
document.addEventListener("visibilitychange",()=>setTimeout(dayWatch,1500));
/* v78: back online, or the app/tab is opened again: reconnect at once instead of waiting for the timer */
function reconnectNow(){if(S.role&&!document.hidden){pollOnce();syncFlush();}}
addEventListener("online",reconnectNow);
document.addEventListener("visibilitychange",reconnectNow);
addEventListener("offline",()=>{if(S.role&&!SYNC.offline){SYNC.offline=true;render(true);}});
function startPolling(){stopPolling();SYNC.poll=setInterval(()=>{pollOnce();syncFlush();},4000);}
function stopPolling(){if(SYNC.poll)clearInterval(SYNC.poll);SYNC.poll=null;}

/* ---------- files (other-works reports) ---------- */
function uploadFile(file){
  return new Promise((ok,no)=>{
    if(file.size>5*1024*1024){no(new Error("Choose a file up to 5 MB."));return;}
    const fr=new FileReader();
    /* v89: the online server takes at most about 4 MB in one request, so a bigger file goes in parts of 3 MB */
    fr.onload=async()=>{try{const b64=String(fr.result).split(",")[1]||"",CH=3000000;
      if(b64.length<=CH){ok(await apiCall("POST","/api/upload",{name:file.name,type:file.type,data:b64}));return;}
      const up=[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,"0")).join(""),parts=Math.ceil(b64.length/CH);
      let r=null;for(let i=0;i<parts;i++)r=await apiCall("POST","/api/upload",{name:file.name,type:file.type,up,part:i,parts,data:b64.slice(i*CH,(i+1)*CH)});
      ok(r);}catch(e){no(e);}};
    fr.onerror=()=>no(new Error("Couldn't read the file."));
    fr.readAsDataURL(file);
  });
}
