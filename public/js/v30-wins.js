/* v30 · Victory posts. A P.E.T posts a team or individual photo the moment a match is won;
   it is shown at once, large, at the top of the faculty, principal, director, parent and student home pages.
   - Photos go to the server's file store (/api/upload) and are shown through /api/photo/<id>,
     which serves only photos that belong to a post the person may see.
   - Families see a post only when every student in it has photo consent (rules.js winForFamily);
     the P.E.T is told before posting when someone in the photo has no consent.
   - The principal can hide a post from everyone. */
(function(){
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const clsSort=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const LEVELS=["School","Zone","District","State","National","International"];
const POS=["Winner","Runner-up","Third place","Participation"];
const MEDAL={"Winner":"🏆","Runner-up":"🥈","Third place":"🥉","Participation":"🎖️"};
const isPET=()=>S.role==="teacher"&&(me().subs||[]).includes("Physical Education");
const P=()=>S.role==="principal";
const photoUrl=w=>"/api/photo/"+w.photo;
const fmtD=iso=>{if(!iso)return "";const d=new Date(iso);return isNaN(d)?String(iso):d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});};
const ago=iso=>{const t=new Date(iso).getTime();if(!t)return "";const m=Math.round((Date.now()-t)/60000);if(m<1)return "just now";if(m<60)return m+" min ago";const h=Math.round(m/60);if(h<24)return h+" hour"+(h>1?"s":"")+" ago";const d=Math.round(h/24);return d<7?d+" day"+(d>1?"s":"")+" ago":fmtD(iso);};
const visible=()=>WINS.filter(w=>!w.hidden).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
const noConsent=ids=>ids.map(sById).filter(s=>s&&s.photoConsent===false);

/* ---------- the banner on home pages ---------- */
function hero(w,big){
  const names=(w.names||[]).slice(0,big?14:6),more=(w.names||[]).length-names.length;
  return `<article class="win-hero${big?" big":""}">
    <button type="button" class="win-ph" data-act="winView" data-id="${w.id}" aria-label="Open the photo"><img src="${photoUrl(w)}" alt="${esc(w.title)}" loading="lazy"><span class="win-badge">${MEDAL[w.pos]||"🏅"} ${esc(w.pos)} · ${esc(w.level)}</span></button>
    <div class="win-body">
      <small class="win-kick">${w.kind==="team"?"Team victory":"Star performer"} · ${ago(w.at)}</small>
      <h2>${esc(w.title)}</h2>
      <p class="win-ev">${esc(w.event)}${w.date?" · "+fmtD(w.date):""}</p>
      ${w.caption?`<p class="win-cap">${esc(w.caption)}</p>`:""}
      ${names.length?`<div class="win-names">${names.map(n=>`<span>${esc(n)}</span>`).join("")}${more>0?`<span>+${more} more</span>`:""}</div>`:""}
      <small class="win-by">${w.byName?"Posted by "+esc(w.byName)+", Physical Education":""}</small>
      ${cheerBar(w)}
      ${P()?`<div class="row" style="margin-top:10px"><button class="btn sm" data-act="winHide" data-id="${w.id}">Hide this post</button></div>`:""}
    </div></article>`;
}
/* ---------- congratulations ---------- */
const myKey=()=>S.role==="student"?S.user.id+(S.parent?":parent":":student"):(S.user&&S.user.id);
const cheersOf=w=>Object.entries((typeof CHEERS!=="undefined"&&CHEERS[w.id])||{});
function cheerWords(w){
  const all=cheersOf(w),k=myKey(),mine=all.some(([x])=>x===k);if(!all.length)return "Be the first to congratulate";
  const named=all.filter(([x,c])=>x!==k&&c.n&&c.r!=="family"&&c.r!=="parent"&&c.r!=="student").sort((a,b)=>String(a[1].at).localeCompare(String(b[1].at))).map(([,c])=>c.n);
  const show=[...(mine?["You"]:[]),...named].slice(0,2),others=all.length-show.length;
  return show.length?(others>0?show.join(", "):show.join(" and "))+(others>0?` and ${others} other${others>1?"s":""}`:"")+" congratulated":`${all.length} ${all.length>1?"people":"person"} congratulated`;
}
function cheerBar(w){
  const all=cheersOf(w),on=all.some(([x])=>x===myKey());
  return `<div class="win-cheer"><button type="button" class="win-cbtn${on?" on":""}" data-act="winCheer" data-id="${w.id}" aria-pressed="${on}">👏 <span>${on?"Congratulated":"Congratulate"}</span>${all.length?`<b>${all.length}</b>`:""}</button>
    ${all.length?`<button type="button" class="win-cwho" data-act="winCheers" data-id="${w.id}">${esc(cheerWords(w))}</button>`:`<span class="win-cwho">${esc(cheerWords(w))}</span>`}</div>`;
}
ACT.winCheer=async(d,el)=>{if(S.ui.cheerBusy)return;S.ui.cheerBusy=true;
  const was=el&&el.classList.contains("on");if(el&&!was)burst(el);
  try{const r=await apiCall("POST","/api/cheer",{id:d.id});applyRemote(r.data);
    if(r.on)toast("👏 Congratulations sent");render(true);}
  catch(e){toast(e.message||"Not sent. Check the connection.");}
  finally{S.ui.cheerBusy=false;}};
ACT.winCheers=d=>{const w=WINS.find(x=>x.id===d.id);if(!w)return;const all=cheersOf(w).sort((a,b)=>String(b[1].at).localeCompare(String(a[1].at))),k=myKey();
  const staff=all.filter(([x,c])=>!["family","parent","student"].includes(c.r)||x===k),fam=all.filter(([x,c])=>["family","parent","student"].includes(c.r)&&x!==k);
  const ROLE={principal:"Principal",director:"Director",teacher:"Teacher",office:"Office",parent:"Parent",student:"Student"};
  const famNamed=fam.filter(([,c])=>c.n);
  openModal(()=>modalFrame("👏 Congratulations",`<p class="sub">${all.length} congratulation${all.length===1?"":"s"} for “${esc(w.title)}”</p>
    <div class="ec-mlist">${[...staff,...famNamed].map(([x,c])=>`<div class="ec-mrow"><div><b>${x===k?"You":esc(c.n||"")}</b><span>${ROLE[c.r]||""} · ${esc(ago(c.at))}</span></div></div>`).join("")}</div>
    ${fam.length-famNamed.length>0?`<p class="sub" style="margin-top:10px">and ${fam.length-famNamed.length} parent${fam.length-famNamed.length>1?"s":""} and students</p>`:""}`,{sub:esc(w.event)}));};
/* a short burst of claps and confetti from the button */
function burst(el){if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;const r=el.getBoundingClientRect();
  const box=document.createElement("div");box.className="win-burst";box.style.left=(r.left+r.width/2)+"px";box.style.top=(r.top+r.height/2)+"px";
  const bits=["👏","🎉","⭐","👏","🏆","✨","👏","🎉","⭐","✨","👏","🎊"];
  box.innerHTML=bits.map((b,i)=>{const a=(i/bits.length)*Math.PI*2,dist=60+((i*37)%50);return `<i style="--x:${Math.round(Math.cos(a)*dist)}px;--y:${Math.round(Math.sin(a)*dist-30)}px;animation-delay:${(i%4)*25}ms">${b}</i>`;}).join("");
  document.body.appendChild(box);setTimeout(()=>box.remove(),1100);}

/* the banner is a sideways slider: one victory at a time, arrows, dots, swipe, and a slow auto-advance */
const MAXS=10;
window.winsBanner=function(){
  const list=visible().slice(0,MAXS);if(!list.length)return "";
  const n=list.length,ix=Math.min(S.ui.winIx||0,n-1);
  setTimeout(()=>{const t=document.querySelector(".win-track");if(t)t.scrollLeft=ix*t.clientWidth;},0);
  return `<section class="win-wall" aria-label="Sports victories" aria-roledescription="carousel">
    <div class="win-top"><b>🎉 Proud moments</b><span class="win-tools">${n>1?`<span class="win-count">${ix+1} of ${n}</span>`:""}${visible().length>1?`<button class="btn sm" data-act="winAll">See all ${visible().length}</button>`:""}</span></div>
    <div class="win-slider">
      ${n>1?`<button type="button" class="win-arrow prev" data-act="winGo" data-d="-1" aria-label="Previous victory">‹</button>`:""}
      <div class="win-track" tabindex="0" aria-live="polite">${list.map((w,i)=>`<div class="win-slide" role="group" aria-roledescription="slide" aria-label="${i+1} of ${n}">${hero(w,true)}</div>`).join("")}</div>
      ${n>1?`<button type="button" class="win-arrow next" data-act="winGo" data-d="1" aria-label="Next victory">›</button>`:""}
    </div>
    ${n>1?`<div class="win-dots">${list.map((w,i)=>`<button type="button" class="win-dot${i===ix?" on":""}" data-act="winDot" data-i="${i}" aria-label="Show ${esc(w.title)}"${i===ix?' aria-current="true"':""}></button>`).join("")}</div>`:""}
  </section>`;
};
const track=()=>document.querySelector(".win-track");
function winTo(i,smooth=true){const t=track();if(!t)return;const n=t.children.length;i=((i%n)+n)%n;S.ui.winIx=i;t.scrollTo({left:i*t.clientWidth,behavior:smooth&&!matchMedia("(prefers-reduced-motion: reduce)").matches?"smooth":"auto"});mark(i);}
function mark(i){document.querySelectorAll(".win-dot").forEach((d,k)=>{d.classList.toggle("on",k===i);if(k===i)d.setAttribute("aria-current","true");else d.removeAttribute("aria-current");});
  const c=document.querySelector(".win-count"),t=track();if(c&&t)c.textContent=(i+1)+" of "+t.children.length;}
const pause=()=>{S.ui.winPauseTill=Date.now()+15000;};
ACT.winGo=d=>{pause();winTo((S.ui.winIx||0)+(+d.d));};
ACT.winDot=d=>{pause();winTo(+d.i);};
/* swiping or scrolling the track by hand keeps the dots in step */
document.addEventListener("scroll",e=>{const t=e.target;if(!t||!t.classList||!t.classList.contains("win-track"))return;const i=Math.round(t.scrollLeft/Math.max(1,t.clientWidth));if(i!==S.ui.winIx){S.ui.winIx=i;mark(i);}},true);
["pointerdown","touchstart","wheel"].forEach(ev=>document.addEventListener(ev,e=>{if(e.target&&e.target.closest&&e.target.closest(".win-slider"))pause();},{passive:true,capture:true}));
document.addEventListener("keydown",e=>{if(document.activeElement===track()&&(e.key==="ArrowLeft"||e.key==="ArrowRight")){e.preventDefault();pause();winTo((S.ui.winIx||0)+(e.key==="ArrowRight"?1:-1));}});
/* auto-advance every 7 seconds, unless someone is using it, a window is open, or motion is turned down */
setInterval(()=>{const t=track();if(!t||t.children.length<2||document.hidden||S.overlay||Date.now()<(S.ui.winPauseTill||0))return;
  if(t.closest(".win-wall").matches(":hover")||matchMedia("(prefers-reduced-motion: reduce)").matches)return;winTo((S.ui.winIx||0)+1);},7000);
ACT.winView=d=>{const w=WINS.find(x=>x.id===d.id);if(!w)return;openModal(()=>modalFrame(esc(w.title),`<div class="win-full">${hero(w,true)}</div>`,{sub:esc(w.event)}),{wide:true});};
ACT.winAll=()=>openModal(()=>modalFrame("Proud moments",`<div class="win-grid">${visible().map(w=>`<button type="button" class="win-mini" data-act="winView" data-id="${w.id}"><img src="${photoUrl(w)}" alt="" loading="lazy"><span><b>${esc(w.title)}</b><small>${MEDAL[w.pos]||""} ${esc(w.pos)} · ${esc(w.level)} · ${fmtD(w.date)||ago(w.at)}</small></span></button>`).join("")}</div>`,{sub:"Every victory posted by the physical education department"}),{wide:true});
ACT.winHide=d=>{if(!P())return;const w=WINS.find(x=>x.id===d.id);if(!w)return;
  if(S.ui.winHideAsk!==w.id){S.ui.winHideAsk=w.id;toast("Press Hide again to hide this post from everyone");return;}
  w.hidden=true;S.ui.winHideAsk=null;closeModal();audit("Hid the victory post: "+w.title,"Staff only");toast("Hidden");save();};
/* put the banner on top of each portal's home page */
["tday","dash","dirdash","phome","shome","petdash"].forEach(id=>{const pg=PAGES[id];if(!pg||pg.__wins)return;const base=pg.view;pg.__wins=true;
  pg.view=function(){return winsBanner()+base.apply(this,arguments);};});

/* ---------- the P.E.T's posting page ---------- */
PAGES.petwin={name:"Victory posts",icon:"heart",mod:"core",title:"Victory posts",sub:"Post the team or winner's photo now. It shows at once on every portal: faculty, principal, director, parents and students.",
  view(){
    const mine=WINS.filter(w=>w.by===me().id||P()).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
    return `<div class="ec-page">${builder()}
      <section class="block"><h2>Posted <small>${mine.length}</small></h2>${mine.length?`<div class="win-grid">${mine.map(w=>`<div class="win-mini"><img src="${photoUrl(w)}" alt="" loading="lazy"><span><b>${esc(w.title)}</b><small>${w.hidden?"Hidden by the principal":ago(w.at)}${noConsent(w.sids).length?" · staff only (photo consent)":""}</small></span><button class="btn sm" data-act="winDel" data-id="${w.id}">Remove</button></div>`).join("")}</div>`:`<p class="sub">Nothing posted yet.</p>`}</section></div>`;
  }};
function builder(){
  const f=S.ui.wnF||{},sel=S.ui.wnSel||[],img=S.ui.wnImg,kind=f.kind||"team";
  const chosen=sel.map(sById).filter(Boolean).sort((a,b)=>clsSort(a.cls,b.cls)||a.roll-b.roll);
  const nc=noConsent(sel);
  const q=S.ui.wnQ||"",hits=q.trim().length>=2?STUDENTS.filter(s=>[s.name,s.id,s.cls,s.house].join(" ").toLowerCase().includes(q.toLowerCase().trim())&&!sel.includes(s.id)).slice(0,8):[];
  return `<section class="block win-new"><h2>New victory post</h2>
    <div class="win-pick">${img?`<div class="win-prev"><img src="${img.url}" alt="Chosen photo"><label class="btn sm">Change photo<input type="file" accept="image/*" data-chg="winFile" class="vh"></label></div>`
      :`<label class="win-drop">${svg("cap")}<b>Add the photo</b><small>Take a photo or choose one from the gallery</small><input type="file" accept="image/*" data-chg="winFile" class="vh"></label>`}</div>
    <form id="wnForm" class="formgrid" onsubmit="return false">
      <div class="field full"><span class="flabel">This is a</span><div class="seg ad-kind">${[["team","Team photo"],["individual","Individual photo"]].map(([v,l])=>`<button type="button" class="segbtn${kind===v?" on":""}" data-act="wnKind" data-v="${v}" aria-pressed="${kind===v}">${l}</button>`).join("")}</div></div>
      <div class="field full"><label for="wn-event">Event</label><input id="wn-event" name="event" value="${esc(f.event||"")}" placeholder="e.g. Zonal Handball tournament (under-17 boys)"></div>
      <div class="field"><label for="wn-level">Level</label><select id="wn-level" name="level">${opts(LEVELS,f.level||"Zone")}</select></div>
      <div class="field"><label for="wn-pos">Result</label><select id="wn-pos" name="pos">${opts(POS,f.pos||"Winner")}</select></div>
      <div class="field"><label for="wn-date">Date</label><input id="wn-date" name="date" type="date" value="${esc(f.date||new Date(DEMO_NOW).toISOString().slice(0,10))}"></div>
      <div class="field full"><label for="wn-title">Headline</label><input id="wn-title" name="title" value="${esc(f.title||"")}" placeholder="${esc(autoTitle(f,kind,chosen))}"><small class="sub">Leave empty to use: ${esc(autoTitle(f,kind,chosen))}</small></div>
      <div class="field full"><label for="wn-cap">A few words (optional)</label><textarea id="wn-cap" name="caption" rows="2" placeholder="e.g. Beat St. Joseph's 18–12 in the final. Proud of you, team!">${esc(f.caption||"")}</textarea></div>
    </form>
    <div class="field full"><span class="flabel">${kind==="team"?"Players in the team":"The student"} <small class="sub">${sel.length} chosen</small></span>
      ${chosen.length?`<div class="pet-chips">${chosen.map(s=>`<button type="button" class="pet-chip${s.photoConsent===false?" warn":""}" data-act="wnTog" data-id="${s.id}" aria-label="Remove ${esc(s.name)}">${esc(s.name)} <small>${s.cls}</small> ✕</button>`).join("")}</div>`:""}
      <input id="wn-q" type="search" autocomplete="off" value="${esc(q)}" placeholder="Add a player: name, adm. no. or class" style="margin-top:8px">
      <div class="pet-hits" id="wn-hits">${hitsHTML(hits,q)}</div></div>
    ${nc.length?note("No photo consent",`${nc.map(s=>esc(s.name)).join(", ")} ${nc.length>1?"have":"has"} no photo consent from the parents. The post will show to staff only, not to parents and students. Remove them from the photo to show it to families.`,"red"):""}
    <label class="ec-opt ec-opt-in"><input type="checkbox" data-act="wnAch"${f.noAch?"":" checked"}><span><b>Also add to each student's achievements</b></span></label>
    <div class="row win-postbar"><button class="btn primary win-go" data-act="wnPost"${S.ui.wnBusy?" disabled":""}>${S.ui.wnBusy?"Posting…":"🎉 Post now"}</button>${img||sel.length?`<button class="btn" data-act="wnClear">Clear</button>`:""}</div>
  </section>`;
}
const hitsHTML=(hits,q)=>hits.map(x=>`<button type="button" class="pet-hit" data-act="wnTog" data-id="${x.id}"><b>${esc(x.name)}</b><span>${x.cls} · ${x.id}</span></button>`).join("")+(q.trim().length>=2&&!hits.length?`<p class="sub">No student found.</p>`:"");
function autoTitle(f,kind,chosen){
  const ev=String(f.event||"").trim()||"the "+(f.level||"Zone").toLowerCase()+" meet",pos=f.pos||"Winner";
  const who=kind==="team"?(chosen.length?"Our team":"Our team"):(chosen[0]?chosen[0].name:"Our student");
  return pos==="Winner"?`${who} ${kind==="team"?"wins":"wins"} ${ev}!`:pos==="Participation"?`${who} at ${ev}`:`${who}: ${pos} at ${ev}!`;
}
const keep=()=>{const fm=document.getElementById("wnForm");if(!fm)return;const f=S.ui.wnF||{};["event","level","pos","date","title","caption"].forEach(k=>{f[k]=fm[k].value;});S.ui.wnF=f;};
document.addEventListener("input",e=>{const el=e.target;if(!el)return;
  if(el.form&&el.form.id==="wnForm")keep();
  if(el.id==="wn-q"){S.ui.wnQ=el.value;const sel=S.ui.wnSel||[],q=el.value,hits=q.trim().length>=2?STUDENTS.filter(s=>[s.name,s.id,s.cls,s.house].join(" ").toLowerCase().includes(q.toLowerCase().trim())&&!sel.includes(s.id)).slice(0,8):[];
    const box=document.getElementById("wn-hits");if(box)box.innerHTML=hitsHTML(hits,q);}
},true);
ACT.wnKind=d=>{keep();S.ui.wnF=Object.assign(S.ui.wnF||{},{kind:d.v});render(true);};
ACT.wnAch=()=>{keep();const f=S.ui.wnF||{};f.noAch=!f.noAch;S.ui.wnF=f;};
ACT.wnTog=(d,el)=>{keep();const fromSearch=!!(el&&el.closest&&el.closest("#wn-hits"));const y=(document.getElementById("work")||{}).scrollTop;
  const st=new Set(S.ui.wnSel||[]);if(st.has(d.id))st.delete(d.id);else{st.add(d.id);if(fromSearch)S.ui.wnQ="";}S.ui.wnSel=[...st];render(true);
  const w=document.getElementById("work");if(w&&y!=null)w.scrollTop=y;
  if(fromSearch){const q=document.getElementById("wn-q");if(q)q.focus({preventScroll:true});}};
ACT.wnClear=()=>{S.ui.wnF={};S.ui.wnSel=[];S.ui.wnQ="";if(S.ui.wnImg)URL.revokeObjectURL(S.ui.wnImg.url);S.ui.wnImg=null;render(true);};
/* the photo is made smaller on the phone (longest side 1600 px) so it uploads fast on mobile data */
ACT.winFile=(d,el)=>{keep();const file=el.files&&el.files[0];if(!file)return;if(!/^image\//.test(file.type)){toast("Choose a photo");return;}if(file.size>25e6){toast("The photo is too big");return;}
  const url=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement("canvas");c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);
    c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);
    c.toBlob(b=>{if(!b){toast("Couldn't read the photo");return;}if(S.ui.wnImg)URL.revokeObjectURL(S.ui.wnImg.url);S.ui.wnImg={blob:b,url:URL.createObjectURL(b),w:c.width,h:c.height};render(true);},"image/jpeg",.85);};
  im.onerror=()=>{URL.revokeObjectURL(url);toast("Couldn't read the photo. Try a JPG or PNG.");};im.src=url;};
ACT.wnPost=async()=>{keep();const f=S.ui.wnF||{},sel=S.ui.wnSel||[],img=S.ui.wnImg,kind=f.kind||"team";
  if(!img){toast("Add the photo");return;}if(!String(f.event||"").trim()){toast("Enter the event");return;}
  if(!sel.length){toast(kind==="team"?"Add the players in the photo":"Add the student");return;}
  if(S.ui.wnBusy)return;S.ui.wnBusy=true;render(true);
  try{
    const r=await uploadFile(new File([img.blob],"victory.jpg",{type:"image/jpeg"}));
    const chosen=sel.map(sById).filter(Boolean).sort((a,b)=>clsSort(a.cls,b.cls)||a.roll-b.roll);
    const n=Math.max(0,...WINS.map(x=>+String(x.id).split("-")[1]||0))+1;
    const w={id:"WIN-"+n,kind,title:String(f.title||"").trim()||autoTitle(f,kind,chosen),event:String(f.event).trim(),level:f.level||"Zone",pos:f.pos||"Winner",date:f.date||"",caption:String(f.caption||"").trim(),
      sids:chosen.map(s=>s.id),names:chosen.map(s=>s.name+" ("+s.cls+")"),photo:r.id,w:img.w,h:img.h,by:me().id,byName:me().n,at:new Date().toISOString(),hidden:false};
    WINS.unshift(w);
    if(!f.noAch){let k=Math.max(0,...ACHIEVE.map(x=>+String(x.id).split("-").pop()||0))+1;
      chosen.forEach(s=>{if(!ACHIEVE.some(a=>a.sid===s.id&&a.event===w.event))ACHIEVE.unshift({id:"ACH-"+(k++),sid:s.id,event:w.event,level:w.level,pos:w.pos,date:fmtD(w.date),venue:"",by:me().id,at:now()});});}
    audit(`Posted a victory photo: ${w.title} (${chosen.length} student${chosen.length>1?"s":""})`,"Staff only");
    const staffOnly=noConsent(w.sids).length;
    S.ui.wnF={};S.ui.wnSel=[];S.ui.wnQ="";URL.revokeObjectURL(img.url);S.ui.wnImg=null;S.ui.wnBusy=false;save();
    toast(staffOnly?"Posted · showing to staff only (photo consent)":"🎉 Posted · everyone can see it now");
  }catch(e){S.ui.wnBusy=false;render(true);toast("Not posted: "+(e.message||"no connection"));}
};
ACT.winDel=d=>{const i=WINS.findIndex(x=>x.id===d.id);if(i<0)return;const w=WINS[i];if(!(P()||w.by===me().id))return;
  if(S.ui.winDelAsk!==w.id){S.ui.winDelAsk=w.id;toast("Press Remove again to take this post down");return;}
  WINS.splice(i,1);S.ui.winDelAsk=null;audit("Removed the victory post: "+w.title,"Staff only");toast("Removed");save();};
/* quick button on the P.E.T home */
if(PAGES.petdash&&!PAGES.petdash.__winq){const b=PAGES.petdash.view;PAGES.petdash.__winq=true;PAGES.petdash.view=function(){return b.apply(this,arguments).replace('<div class="pet-quick">',`<div class="pet-quick"><button class="pet-q win-q" data-go="petwin">${svg("cap")}<b>Post a victory photo</b><small>Team or winner · shows on every portal at once</small></button>`);};}
})();
/* opening a photo only looks, so the view-only director may do it */
if(typeof READ_ACTS!=="undefined"){READ_ACTS.add("winView");READ_ACTS.add("winAll");READ_ACTS.add("winGo");READ_ACTS.add("winDot");READ_ACTS.add("winCheer");READ_ACTS.add("winCheers");}
