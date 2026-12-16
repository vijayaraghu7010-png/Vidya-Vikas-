/* v53 · Student feedback by the class teacher
   The class teacher picks a student, chooses how the student behaved (one overall rating and any number of
   behaviour points), writes a note and can fix its grammar (Gemini on the server, or the built-in fixer).
   Saved feedback shows in the student's drawer (tap the student) and on the parent's "Teacher feedback" page.
   Records: FEEDBACK [{id,sid,cls,by,byName,date,at,rating,tags:[],text}] */
(function(){
const RATINGS=[["excellent","Excellent","ok"],["good","Good","ok"],["improve","Needs to improve","warn"],["concern","Concern","bad"]];
const GOOD=["Attentive","Punctual","Helpful to classmates","Respectful","Takes part in class","Completes homework","Neat work","Good leader"];
const WORK=["Talkative in class","Distracted in class","Late to school","Homework not done","Untidy work","Disrespectful","Fights with classmates"];
const TAGS=[...GOOD,...WORK];
/* Tamil for parents: fixed labels here; the teacher's note is translated by Gemini on the server and kept with the note */
const TA_R={excellent:"மிகச் சிறப்பு",good:"நன்று",improve:"முன்னேற்றம் தேவை",concern:"கவனம் தேவை"};
const TA_T={"Attentive":"கவனமாக இருக்கிறார்","Punctual":"நேரம் தவறாமை","Helpful to classmates":"சக மாணவர்களுக்கு உதவுகிறார்","Respectful":"மரியாதையுடன் நடந்துகொள்கிறார்",
  "Takes part in class":"வகுப்பில் பங்கேற்கிறார்","Completes homework":"வீட்டுப்பாடத்தை முடிக்கிறார்","Neat work":"நேர்த்தியான எழுத்து வேலை","Good leader":"நல்ல தலைமைப் பண்பு",
  "Talkative in class":"வகுப்பில் அதிகம் பேசுகிறார்","Distracted in class":"வகுப்பில் கவனச் சிதறல்","Late to school":"பள்ளிக்குத் தாமதமாக வருகிறார்","Homework not done":"வீட்டுப்பாடம் செய்யவில்லை",
  "Untidy work":"நேர்த்தியற்ற வேலை","Disrespectful":"மரியாதைக் குறைவு","Fights with classmates":"சக மாணவர்களுடன் சண்டையிடுகிறார்"};
const LKEY="vv_fb_lang";
const fbLang=()=>{try{return localStorage.getItem(LKEY)==="en"?"en":"ta";}catch(e){return "ta";}};
const rLabel=(r,l)=>l==="ta"&&TA_R[r]?TA_R[r]:(RATINGS.find(x=>x[0]===r)||[,""])[1],rTone=r=>(RATINGS.find(x=>x[0]===r)||[,,"mute"])[2];
const tLabel=(t,l)=>l==="ta"&&TA_T[t]?TA_T[t]:t;
const fmt=(iso,l)=>{const d=new Date(String(iso||"")+(String(iso).length===10?"T00:00:00":""));return isNaN(d)?String(iso||""):d.toLocaleDateString(l==="ta"?"ta-IN":"en-IN",{day:"numeric",month:"short",year:"numeric"});};
const taFresh=e=>!!(e.textTa&&e.textTaSrc===e.text);
const taTried=new Set();
const todayISO=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
/* an ID that can't clash: each teacher sees only their own class, so a running number taken from the visible list would repeat */
const seq=()=>{let id;do{id="FB-"+String(myId()||"X").replace(/[^A-Za-z0-9]/g,"")+"-"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);}while(FEEDBACK.some(x=>x.id===id));return id;};
const list=sid=>FEEDBACK.filter(e=>e.sid===sid).sort((a,b)=>String(b.date+b.at).localeCompare(String(a.date+a.at)));
const myId=()=>S.user&&S.user.id;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};

/* one feedback entry, as the teacher, principal and parent see it */
function entry(e,o={}){
  const mine=o.edit&&e.by===myId();
  const L=o.lang||"en";
  const tags=(e.tags||[]).map(t=>`<span class="fb-tag${WORK.includes(t)?" w":""}">${esc(tLabel(t,L))}</span>`).join("");
  let body=e.text?`<p>${esc(e.text)}</p>`:"";
  if(e.text&&L==="ta"){
    if(taFresh(e))body=`<p lang="ta">${esc(e.textTa)}</p>`;
    else if(!taTried.has(e.id+"|"+e.text))body=`<p lang="ta" class="fb-wait"><span class="fb-dot" aria-hidden="true"></span>தமிழில் மொழிபெயர்க்கப்படுகிறது…</p><p class="fb-orig">${esc(e.text)}</p>`;
    else body=`<p>${esc(e.text)}</p><p class="sub fb-orig" lang="ta">தமிழ் மொழிபெயர்ப்பு இப்போது கிடைக்கவில்லை. சிறிது நேரம் கழித்து பார்க்கவும்.</p>`;
  }
  return `<article class="fb-item r-${esc(e.rating||"none")}">
    <header>${o.name?`<b>${esc(sname(e.sid))}</b> `:""}${e.rating?pill(rLabel(e.rating,L),rTone(e.rating)):""}<span class="sub">${fmt(e.date,L)} · ${esc(e.byName||(L==="ta"?"வகுப்பு ஆசிரியர்":"Class teacher"))}</span>
      ${mine?`<span class="fb-acts"><button class="btn sm" data-act="fbEdit" data-id="${e.id}">Edit</button><button class="btn sm" data-act="fbDel" data-id="${e.id}">Delete</button></span>`:""}</header>
    ${tags?`<div class="fb-tags">${tags}</div>`:""}
    ${body}
  </article>`;
}

/* the list of a student's feedback (student drawer and parent page) */
window.fbListHTML=(sid,o={})=>{
  const l=list(sid);
  if(!l.length)return `<p class="sub">${o.lang==="ta"?"வகுப்பு ஆசிரியரிடமிருந்து இன்னும் கருத்து எதுவும் இல்லை.":"No feedback from the class teacher yet."}</p>`;
  const n={};l.forEach(e=>{if(e.rating)n[e.rating]=(n[e.rating]||0)+1;});
  const sum=RATINGS.filter(r=>n[r[0]]).map(r=>pill(n[r[0]]+" × "+r[1],r[2])).join(" ");
  return `<div class="fb-list">${o.drawer&&sum?`<div class="fb-sum">${sum}</div>`:""}${l.map(e=>entry(e,{edit:o.edit,lang:o.lang})).join("")}</div>`;
};
/* the Feedback tab in the student drawer: for the principal, director, HR and the class teacher of the student */
window.fbTabOK=()=>S.role==="principal"||S.role==="director"||(S.role==="office"&&S.okey==="hr")||(S.role==="teacher"&&!!(S.user&&S.user.ct));

/* class teacher: write and see feedback for the class */
const RHINT={excellent:"Well above what we expect",good:"Doing what we expect",improve:"Needs some support",concern:"Needs a talk with the parents"};
const TICK='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SPARK='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5l1.6 4.4 4.4 1.6-4.4 1.6L10 14.5l-1.6-4.4L4 8.5l4.4-1.6zM15.5 13l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="currentColor"/></svg>';
const step=(n,title,hint,body,extra="")=>`<section class="fbx-step"><header class="fbx-sh"><span class="fbx-n" aria-hidden="true">${n}</span><div><h4>${title}</h4>${hint?`<p>${hint}</p>`:""}</div>${extra}</header>${body}</section>`;
window.fbTeacherHTML=(c,studs)=>{
  const ed=S.ui.fbEdit&&FEEDBACK.find(e=>e.id===S.ui.fbEdit&&e.by===myId());
  const sid=ed?ed.sid:(studs.some(s=>s.id===S.ui.fbSid)?S.ui.fbSid:studs[0]&&studs[0].id);
  if(!sid)return `<p class="sub">No students in this class.</p>`;
  const st=sById(sid),idx=studs.findIndex(x=>x.id===sid),mine=list(sid);
  const rating=ed?ed.rating:"good",tags=new Set(ed?ed.tags:[]);
  const chip=t=>`<label class="fbx-chip${WORK.includes(t)?" w":""}"><input type="checkbox" name="t_${esc(t)}"${tags.has(t)?" checked":""}><span>${TICK}${esc(t)}</span></label>`;
  const group=(title,cls,items)=>`<div class="fbx-grp ${cls}"><div class="fbx-gh"><b>${title}</b><span class="fbx-cnt" data-cnt="${cls}">0</span></div><div class="fbx-chips">${items.map(chip).join("")}</div></div>`;
  const form=`<form data-form="fbSave" class="fbx" autocomplete="off">
    ${ed?`<input type="hidden" name="id" value="${ed.id}">`:""}
    <div class="fbx-stu">
      <span class="fbx-av" aria-hidden="true">${ini(st.name)}</span>
      <div class="fbx-who"><b>${esc(st.name)}</b><span>Roll ${st.roll} · ${st.id} · ${mine.length?mine.length+" earlier "+(mine.length===1?"note":"notes"):"no notes yet"}</span></div>
      ${ed?`<span class="fbx-tag">Editing</span>`:`<div class="fbx-nav"><button type="button" class="fbx-ib" data-act="fbStep" data-dir="-1" aria-label="Previous student"${idx<=0?" disabled":""}>‹</button><span>${idx+1} / ${studs.length}</span><button type="button" class="fbx-ib" data-act="fbStep" data-dir="1" aria-label="Next student"${idx>=studs.length-1?" disabled":""}>›</button></div>`}
    </div>
    <div class="fbx-meta">
      <div class="field"><label for="fb-s">Student</label><select id="fb-s" name="sid"${ed?" disabled":""}>${opts(studs.map(s=>[s.id,s.roll+". "+s.name+(list(s.id).length?"  ·  "+list(s.id).length+" ✓":"")]),sid)}</select></div>
      <div class="field"><label for="fb-d">Date</label><input id="fb-d" name="date" type="date" value="${ed?ed.date:todayISO()}" max="${todayISO()}" required></div>
    </div>
    ${step(1,"Overall behaviour","Choose one",`<div class="fbx-rates" role="radiogroup" aria-label="Overall behaviour">${RATINGS.map(([k,t])=>`<label class="fbx-rate r-${k}"><input type="radio" name="rating" value="${k}"${k===rating?" checked":""}><span><i aria-hidden="true"></i><b>${t}</b><small>${RHINT[k]}</small></span></label>`).join("")}</div>`)}
    ${step(2,"What you noticed","Tap all that apply",`<div class="fbx-groups">${group("Strengths","g",GOOD)}${group("To work on","w",WORK)}</div>`)}
    ${step(3,"Note for the parents","Optional, but parents value a line or two",`<div class="fbx-note">
        <label for="fb-t" class="sr">Note for the parents</label>
        <textarea id="fb-t" name="text" rows="5" maxlength="2000" placeholder="What did you see? For example: Answers well in science and helps classmates, but often talks during lessons.">${ed?esc(ed.text):""}</textarea>
        <div class="fbx-tools"><span class="fbx-len" id="fb-len">0 / 2000</span><span class="fbx-msg" id="fb-fixed" aria-live="polite"></span>
          <button type="button" class="fbx-fix" data-act="fbFix">${SPARK}<span>Fix grammar</span></button></div>
      </div>`)}
    <div class="fbx-bar">
      <div class="fbx-sum" id="fb-sum" aria-live="polite"></div>
      ${ed?`<button type="button" class="btn" data-act="fbCancel">Cancel</button>`:""}
      <button class="btn primary fbx-save">${ed?"Save changes":"Save feedback"}</button>
    </div>
  </form>`;
  const cls=FEEDBACK.filter(e=>e.cls===c).sort((a,b)=>String(b.date+b.at).localeCompare(String(a.date+a.at)));
  const have=new Set(cls.map(e=>e.sid)),todo=studs.filter(s=>!have.has(s.id)),pc=Math.round(have.size*100/Math.max(1,studs.length));
  const prog=`<div class="fbx-prog card"><div class="fbx-ph"><b>${have.size} of ${studs.length}</b><span>students have feedback</span></div>
    <div class="fbx-pbar" role="progressbar" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100" aria-label="Students with feedback"><i style="width:${pc}%"></i></div>
    ${todo.length?`<p class="sub">Still to write</p><div class="fbx-todo">${todo.map(s=>`<button type="button" data-act="fbPick" data-sid="${s.id}"${s.id===sid?' aria-current="true"':""}>${esc(s.first||s.name.split(" ")[0])}</button>`).join("")}</div>`:`<p class="sub">Every student has feedback. Well done.</p>`}</div>`;
  return `<div class="fbx-wrap"><div class="fbx-main">${card(form,"fbx-card")}</div>
    <aside class="fbx-side">${prog}
      ${block("Earlier notes",fbListHTML(sid,{edit:true}),esc(st.first||st.name))}
      ${block("Recent in the class",cls.length?`<div class="fb-list">${cls.slice(0,6).map(e=>entry(e,{name:true,edit:true})).join("")}</div>`:`<p class="sub">Nothing written yet.</p>`)}</aside></div>`;
};
/* keep the counts, the summary line and the length in step with what the teacher picks and types */
const dirty=f=>!!(f&&(f.querySelector("#fb-t").value.trim()||f.querySelector(".fbx-chip input:checked")));
function syncForm(){
  const f=document.querySelector("form.fbx");if(!f)return;
  const g=f.querySelectorAll(".fbx-grp.g input:checked").length,w=f.querySelectorAll(".fbx-grp.w input:checked").length;
  const cg=f.querySelector('[data-cnt="g"]'),cw=f.querySelector('[data-cnt="w"]');if(cg){cg.textContent=g;cg.classList.toggle("on",g>0);}if(cw){cw.textContent=w;cw.classList.toggle("on",w>0);}
  const ta=f.querySelector("#fb-t"),len=f.querySelector("#fb-len");if(ta&&len)len.textContent=ta.value.length+" / 2000";
  const r=f.querySelector('input[name="rating"]:checked'),sum=f.querySelector("#fb-sum");
  if(sum){const parts=[];if(g)parts.push(g+" strength"+(g>1?"s":""));if(w)parts.push(w+" to work on");if(ta&&ta.value.trim())parts.push("note");
    sum.innerHTML=`<b>${r?esc(rLabel(r.value)):""}</b><span>${parts.length?parts.join(" · "):"Pick points or write a note"}</span>`;}
}
document.addEventListener("input",e=>{if(e.target.closest&&e.target.closest("form.fbx"))syncForm();});
document.addEventListener("change",e=>{
  if(e.target.id==="fb-s"&&e.target.closest("form.fbx")){const f=e.target.form;
    if(dirty(f)){const prev=S.ui.fbSid||e.target.querySelector("option[selected]")?.value;toast("Save this feedback first, or clear it, before changing the student");if(prev)e.target.value=prev;return;}
    S.ui.fbSid=e.target.value;render(true);return;}
  if(e.target.closest&&e.target.closest("form.fbx"))syncForm();});
new MutationObserver(()=>{const f=document.querySelector("form.fbx");if(f&&!f.dataset.synced){f.dataset.synced="1";syncForm();}}).observe(document.documentElement,{childList:true,subtree:true});
const pickStudent=id=>{const f=document.querySelector("form.fbx");if(dirty(f)){toast("Save this feedback first, or clear it, before changing the student");return;}S.ui.fbSid=id;render(true);document.querySelector(".fbx-card")?.scrollIntoView({block:"start",behavior:"smooth"});};
ACT.fbStep=d=>{const c=S.user&&S.user.ct,studs=STUDENTS.filter(s=>s.cls===c);const cur=document.getElementById("fb-s");const i=studs.findIndex(s=>s.id===(cur&&cur.value));const n=studs[i+(+d.dir)];if(n)pickStudent(n.id);};
ACT.fbPick=d=>pickStudent(d.sid);

ACT.fbFix=async(d,el)=>{
  const ta=document.getElementById("fb-t"),out=document.getElementById("fb-fixed");if(!ta)return;
  const txt=ta.value.trim();if(!txt){toast("Write the note first");ta.focus();return;}
  if(el){el.disabled=true;el.classList.add("busy");el.querySelector("span").textContent="Fixing…";}
  try{const r=await apiCall("POST","/api/grammar",{text:txt});
    if(r&&r.text){const same=r.text===txt;ta.value=r.text;
      if(out){out.textContent=same?"No mistakes found":"Grammar corrected · read it once";out.className="fbx-msg ok";}}}
  catch(e){toast(e.message||"Could not fix now. Check the connection.");}
  finally{if(el){el.disabled=false;el.classList.remove("busy");el.querySelector("span").textContent="Fix grammar";}syncForm();}
};
FORM.fbSave=d=>{
  const ed=d.id&&FEEDBACK.find(e=>e.id===d.id&&e.by===myId());
  const s=sById(ed?ed.sid:d.sid);if(!s){toast("Choose the student");return;}
  const tags=TAGS.filter(t=>d["t_"+t]);const text=String(d.text||"").trim();
  if(!text&&!tags.length){toast("Choose a behaviour point or write a note");return;}
  if(!d.date||d.date>todayISO()){toast("Choose a date, today or earlier");return;}
  const rec={sid:s.id,cls:s.cls,by:myId(),byName:S.user.n,date:d.date,rating:RATINGS.some(r=>r[0]===d.rating)?d.rating:"good",tags,text};
  if(ed){Object.assign(ed,rec,{edited:new Date().toISOString()});S.ui.fbEdit=null;audit("Edited feedback for "+s.name+" ("+s.cls+")","Staff only");toast("Updated for "+s.name+". The parents see the new version.");}
  else{FEEDBACK.unshift({id:seq(),...rec,at:new Date().toISOString()});{const id=FEEDBACK[0].id,ask=n=>{const e=FEEDBACK.find(x=>x.id===id);if(!e||!e.text||taFresh(e))return;apiCall("POST","/api/feedback/tamil",{id}).then(r=>{if(r&&r.data)applyRemote(r.data);}).catch(()=>{if(n<3)setTimeout(()=>ask(n+1),5000);});};setTimeout(()=>ask(1),2500);}S.ui.fbSid=s.id;audit("Wrote feedback for "+s.name+" ("+s.cls+")","Staff only");toast("Saved for "+s.name+". The parents can see it now.");}
  save();
};
ACT.fbEdit=d=>{if(S.page!=="tclass"){closeModal&&closeModal();go("tclass");}S.ui.tctab="feedback";S.ui.fbEdit=d.id;render(true);const t=document.getElementById("fb-t");if(t)t.focus();};
ACT.fbCancel=()=>{S.ui.fbEdit=null;render(true);};
ACT.fbDel=d=>{const i=FEEDBACK.findIndex(e=>e.id===d.id&&e.by===myId());if(i<0)return;
  openModal(()=>modalFrame("Delete this feedback?",`<p>The parents will no longer see it.</p><div class="row"><button class="btn primary" data-act="fbDelYes" data-id="${d.id}">Delete</button><button class="btn" data-act="closeModal">Keep</button></div>`));};
ACT.fbDelYes=d=>{const i=FEEDBACK.findIndex(e=>e.id===d.id&&e.by===myId());if(i<0)return;const e=FEEDBACK[i];FEEDBACK.splice(i,1);closeModal();if(S.ui.fbEdit===d.id)S.ui.fbEdit=null;audit("Deleted feedback for "+sname(e.sid),"Staff only");toast("Deleted");save();};

/* parent: Teacher feedback page */
/* ask the server for Tamil versions of notes that don't have one yet, one at a time */
let taBusy=false;
async function fillTamil(items){
  if(taBusy)return;const need=items.filter(e=>e.text&&!taFresh(e)&&!taTried.has(e.id+"|"+e.text));if(!need.length)return;
  taBusy=true;
  try{for(const e of need){
    try{const r=await apiCall("POST","/api/feedback/tamil",{id:e.id});if(r&&r.data)applyRemote(r.data);}catch(err){}
    taTried.add(e.id+"|"+e.text);
    if(S.page==="pfeedback")render(true);}}
  finally{taBusy=false;}
}
ACT.fbLang=d=>{try{localStorage.setItem(LKEY,d.l==="en"?"en":"ta");}catch(e){}render(true);};
PAGES.pfeedback={name:"Teacher feedback",icon:"heart",mod:"parents",
  title:()=>fbLang()==="ta"?"வகுப்பு ஆசிரியரின் கருத்து":"Feedback from the class teacher",
  sub:()=>fbLang()==="ta"?"வகுப்பில் உங்கள் குழந்தையின் நடத்தை மற்றும் ஆசிரியரின் குறிப்புகள்.":"How your child is doing in class: behaviour and notes from the teacher.",
  view(){const k=kid();if(!k)return "";
    const L=fbLang(),l=list(k.id),last=l[0];
    if(L==="ta")setTimeout(()=>fillTamil(l),0);
    const sw=`<div class="fb-lang" role="group" aria-label="Language / மொழி"><button type="button" data-act="fbLang" data-l="ta" aria-pressed="${L==="ta"}" lang="ta">தமிழ்</button><button type="button" data-act="fbLang" data-l="en" aria-pressed="${L==="en"}">English</button></div>`;
    const n=l.length,nm=esc(k.first||k.name);
    const head=last?`<div class="fb-hero r-${esc(last.rating||"none")}"><span class="sub">${L==="ta"?"சமீபத்தியது":"Latest"} · ${fmt(last.date,L)}</span><b>${esc(rLabel(last.rating,L)||(L==="ta"?"குறிப்பு":"Note"))}</b><span>${nm} · ${esc(k.cls)} · ${L==="ta"?"இந்த ஆண்டு "+n+" குறிப்புகள்":n+" "+(n===1?"note":"notes")+" this year"}</span></div>`:"";
    const foot=L==="ta"?`ஒரு குறிப்பைப் பற்றிப் பேச <a href="#" data-go="pchat">ஆசிரியருடன் அரட்டை</a> பயன்படுத்தவும் அல்லது பெற்றோர் சந்திப்புக்கு நேரம் பதிவு செய்யவும்.`:`To talk about a note, use <a href="#" data-go="pchat">Chat with teacher</a> or book a parent meeting.`;
    return kidsBar()+`<div class="fb-ptop">${sw}<span class="sub">${L==="ta"?"ஆசிரியர் ஆங்கிலத்தில் எழுதுகிறார்; தமிழ் தானாக மொழிபெயர்க்கப்படுகிறது.":"The teacher writes in English; Tamil is translated automatically."}</span></div>`+head+fbListHTML(k.id,{lang:L})+`<p class="sub" style="margin-top:14px">${foot}</p>`;}};
/* parents: count notes not opened yet (kept on this phone), shown on the menu and on Home */
const SEEN="vv_fb_seen";
const seenSet=()=>{try{return new Set(JSON.parse(localStorage.getItem(SEEN)||"[]"));}catch(e){return new Set();}};
const famIds=()=>{try{return new Set(kids().map(c=>c.id));}catch(e){return new Set();}};
const unseen=()=>{if(!(S.role==="student"&&S.parent))return [];const k=famIds(),sn=seenSet();return FEEDBACK.filter(e=>k.has(e.sid)&&!sn.has(e.id));};
const markSeen=sid=>{try{const sn=seenSet();FEEDBACK.filter(e=>e.sid===sid).forEach(e=>sn.add(e.id));localStorage.setItem(SEEN,JSON.stringify([...sn].slice(-500)));}catch(e){}};
if(typeof badge==="function"){const oldB=badge;badge=function(id){if(id==="pfeedback"){const n=unseen().length;return n?`<span class="cnt">${n}</span>`:"";}return oldB(id);};}
{const pv=PAGES.pfeedback.view;PAGES.pfeedback.view=function(){const k=kid(),h=pv.call(this);if(k&&unseen().some(e=>e.sid===k.id))setTimeout(()=>{markSeen(k.id);render(true);},1500);return h;};}
if(PAGES.phome){const hv=PAGES.phome.view;PAGES.phome.view=function(){const h=hv.call(this),u=unseen();if(!u.length)return h;
  const L=fbLang(),e=u.sort((a,b)=>String(b.date+b.at).localeCompare(String(a.date+a.at)))[0],who=sname(e.sid);
  const card=`<button type="button" class="fb-new r-${esc(e.rating||"none")}" data-act="fbOpen" data-sid="${e.sid}"><span class="fb-new-dot" aria-hidden="true"></span><span class="fb-new-t"><b>${L==="ta"?"வகுப்பு ஆசிரியரிடமிருந்து புதிய கருத்து":"New feedback from the class teacher"}${u.length>1?" · "+u.length:""}</b><span>${esc(who)} · ${esc(rLabel(e.rating,L))} · ${fmt(e.date,L)}</span></span><span class="fb-new-go" aria-hidden="true">›</span></button>`;
  return card+h;};}
ACT.fbOpen=d=>{if(d.sid&&S.parent)S.child=d.sid;go("pfeedback");};
MENUS.parent=MENUS.parent.map(([g,ids])=>[g,ids.includes("pfeedback")?ids:ids.flatMap(i=>i==="presult"?["presult","pfeedback"]:[i])]);
})();
