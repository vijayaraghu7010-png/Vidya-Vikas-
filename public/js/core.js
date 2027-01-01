"use strict";
/* =====================================================================
   Core: helpers, shared components, state, login, shell and events.
   Pages register themselves in PAGES from the other script files.
   ===================================================================== */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const inr=n=>(n<0?"−":"")+"₹"+Math.abs(Math.round(n)).toLocaleString("en-IN");
const lakh=n=>n>=100000?"₹"+(n/100000).toFixed(1)+" L":inr(n);
const ini=n=>String(n).replace(/^(Dr|Mr|Mrs|Ms)\.?\s/,"").replace(/[^A-Za-z ]/g,"").trim().split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase();
const grade=p=>p>=91?"A1":p>=81?"A2":p>=71?"B1":p>=61?"B2":p>=51?"C1":p>=41?"C2":p>=33?"D":"E";
const level=p=>p>=86?"Advanced":p>=71?"Proficient":p>=51?"Developing":"Beginning";
const pct=(a,b)=>b?Math.round(a/b*1000)/10:0;
const cl=c=>c.startsWith("UKG")?c:"Class "+c;
const sById=id=>STUDENTS.find(s=>s.id===id);
const stf=id=>STAFF.find(s=>s.id===id);
const sname=id=>{const s=sById(id);return s?s.name:id;};
const tname=id=>{const s=stf(id);return s?s.n:"—";};
const now=()=>{const d=new Date();return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");};
const sum=a=>a.reduce((x,y)=>x+y,0);
const avgOf=a=>a.length?round1(sum(a)/a.length):0;
/* a mark may be the string "AB" (absent, from an imported sheet); it counts as 0 in any total or average, but still shows as "AB" */
const mNum=v=>typeof v==="number"?v:0;

/* ---------- marks helpers ---------- */
function examPct(st,exam){
  const ex=EXAMS.find(e=>e.id===exam),mm=MARKS[st.id],m=mm&&mm[exam];
  if(!ex||!m)return null;
  const v=subsOf(st).map(s=>m[s]).filter(x=>x!=null).map(mNum);
  return v.length?round1(sum(v)/(v.length*ex.max)*100):null;
}
function term1(st,sub){const m=MARKS[st.id];if(!m)return 0;return mNum((m.UT1||{})[sub])+mNum((m.HY||{})[sub]);} // out of 100 (legacy UT1+HY scheme; 0 when those exams are absent/AB)
function term1Pct(st){return avgOf(subsOf(st).map(s=>term1(st,s)));}
function skillsOf(st){const r=rng(st.id+"sk");return SKILLS.map(k=>[k,Math.round(55+r()*40)]);}
function classRank(st){if(S.role==="student"&&SYNC.extra.ranks&&SYNC.extra.ranks[st.id])return SYNC.extra.ranks[st.id];return STUDENTS.filter(x=>x.cls===st.cls).sort((a,b)=>term1Pct(b)-term1Pct(a)).findIndex(x=>x.id===st.id)+1;}
function suggestRemark(st){
  const subs=subsOf(st).map(s=>[s,term1(st,s)]).sort((a,b)=>b[1]-a[1]);
  const best=subs[0][0],weak=subs[subs.length-1][0],p=term1Pct(st);
  const lead=p>=80?"works with real confidence and helps classmates during group work.":p>=60?"is steady and takes part well in class discussions.":"is trying hard and responds well to one-to-one help.";
  return `${st.first} ${lead} Strongest in ${best}. Next term: ten minutes of daily practice in ${weak} will help.`;
}

/* ---------- shared components ---------- */
function pill(t,tone="mute"){return `<span class="pill ${tone}">${esc(t)}</span>`;}
function stat(k,v,d,o={}){
  return `<div class="stat${o.tone?" kpi t-"+o.tone:""}"><div class="k">${k}</div><div class="v">${v}</div>
    ${o.bar!=null?`<div class="meter t-${o.bar<75?"red":o.bar<90?"amber":"green"}"><i style="width:${Math.max(2,Math.min(100,o.bar))}%"></i></div>`:""}
    ${d?`<div class="d">${d}</div>`:""}</div>`;
}
function table(head,rows,min){
  return `<div class="tablewrap"><table${min?` style="min-width:${min}px"`:""}><thead><tr>${head.map(h=>`<th${/^#/.test(h)?' class="num"':""}>${h.replace(/^#/,"")}</th>`).join("")}</tr></thead>
    <tbody>${rows.length?rows.join(""):`<tr><td colspan="${head.length}"><div class="empty">Nothing to show here.</div></td></tr>`}</tbody></table></div>`;
}
const block=(title,html,small)=>`<section class="block"><h2>${title}${small?` <small>${small}</small>`:""}</h2>${html}</section>`;
const card=(html,cls="")=>`<div class="card ${cls}">${html}</div>`;
const note=(title,html,tone="teal")=>`<div class="note t-${tone}">${title?`<b>${title}</b>`:""}${html}</div>`;
function flow(steps,at,tone="teal",mini){
  return `<ol class="flow t-${tone}${mini?" mini":""}">${steps.map(([t,s],i)=>`<li class="${i<at?"done":i===at?"now":""}"><b><i>${i<at?"✓":i+1}</i>${t}</b>${s?`<small>${s}</small>`:""}</li>`).join("")}</ol>`;
}
function subtabs(key,opts){
  const cur=tab(key,opts[0][0]);
  return `<div class="subtabs" role="tablist">${opts.map(([k,t])=>`<button type="button" role="tab" data-ui="${key}:${k}" aria-selected="${cur===k}">${t}</button>`).join("")}</div>`;
}
const tab=(key,def)=>S.ui[key]!=null?S.ui[key]:def;
function bars(data,{target,min=0,max=100,tone="teal",fmt=v=>v,hi}={}){
  const H=110,sc=v=>Math.max(4,Math.round((v-min)/(max-min)*H));
  hi=hi==null?data.length-1:hi;
  return `<div class="bars t-${tone}">${target!=null?`<div class="target" style="bottom:${sc(target)+20}px"><span>target ${fmt(target)}</span></div>`:""}
    ${data.map(([l,v],i)=>`<div class="col${i===hi?" hi":""}"><div class="val">${fmt(v)}</div><div class="bar" style="height:${sc(v)}px"></div><div class="lbl">${esc(l)}</div></div>`).join("")}</div>`;
}
function hbars(rows,thin){
  return `<div class="hbars">${rows.map(r=>`<div class="hb t-${r.tone||"teal"}"><span>${esc(r.label)}</span><div class="track${thin?" thin":""}"><i style="width:${Math.max(1,Math.min(100,r.value/(r.max||100)*100))}%"></i></div><b>${r.show!=null?r.show:r.value}</b></div>`).join("")}</div>`;
}
function donut(segs,center,sub,legend=true){
  let acc=0;const stops=segs.map(s=>{const a=acc;acc+=s.v;return `var(--${s.c}) ${a}% ${acc}%`;}).join(",");
  return `<div class="donut"><div class="ring" style="background:conic-gradient(${stops},var(--line-soft) ${acc}% 100%)"><div><div><b>${center}</b><small>${sub}</small></div></div></div>
    ${legend?`<div class="legend">${segs.map(s=>`<span><i style="background:var(--${s.c})"></i>${esc(s.l)}<b>${s.show!=null?s.show:s.v+"%"}</b></span>`).join("")}</div>`:""}</div>`;
}
/* A made-up QR-style pattern for the demo. It is not a real, scannable QR code. */
function qr(text,size=92){
  const r=rng(text),n=21,c=size/n;let cells="";
  const finder=(x,y)=>`<rect x="${x*c}" y="${y*c}" width="${7*c}" height="${7*c}" fill="#4F5E34"/><rect x="${(x+1)*c}" y="${(y+1)*c}" width="${5*c}" height="${5*c}" fill="#F6F7F6"/><rect x="${(x+2)*c}" y="${(y+2)*c}" width="${3*c}" height="${3*c}" fill="#4F5E34"/>`;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    if((x<8&&y<8)||(x>12&&y<8)||(x<8&&y>12))continue;
    if(r()<.5)cells+=`<rect x="${x*c}" y="${y*c}" width="${c}" height="${c}" fill="#4F5E34"/>`;
  }
  return `<div class="qr"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="Verification code">${finder(0,0)}${finder(14,0)}${finder(0,14)}${cells}</svg><span>Scan to verify · sample</span></div>`;
}
function feed(list){
  return card(`<div class="feed">${list.length?list.map(n=>`<div class="item"><div style="min-width:0"><span class="tag">${esc(n.tag)}</span><strong>${esc(n.title)}</strong><p>${esc(n.body)}</p></div><div class="when">${esc(n.date)}${n.aud?`<br><span class="sub">${esc(n.aud)}</span>`:""}</div></div>`).join(""):`<div class="empty">No notices.</div>`}</div>`);
}
function opts(list,sel){return list.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}"${String(v)===String(sel)?" selected":""}>${esc(t)}</option>`;}).join("");}
function selectUI(key,label,list,def){return `<div class="field"><label for="ui-${key}">${label}</label><select id="ui-${key}" data-set="${key}">${opts(list,tab(key,def))}</select></div>`;}
function classPicker(key,def,list=CLASSES,label="Class"){return selectUI(key,label,list.map(c=>[c,cl(c)]),def);}
function studentOptions(list=STUDENTS,sel){return opts(list.map(s=>[s.id,`${s.name} · ${s.cls} · ${s.id}`]),sel);}
function attPill(a){return pill(a+"%",a>=90?"ok":a>=75?"warn":"bad");}
function lockedBox(title,why,act,data=""){
  return `<div class="locked"><span class="ic">${svg("lock")}</span><div style="flex:1;min-width:0"><b>${title}</b>${why}</div>${act?`<button class="btn sm" data-act="${act}" ${data}>Open · this view is recorded</button>`:""}</div>`;
}
function svg(id){
  const p={
    home:'<path d="M3 8.5 10 3l7 5.5V16a1 1 0 0 1-1 1h-3.5v-5h-5v5H4a1 1 0 0 1-1-1z"/>',
    students:'<circle cx="7.5" cy="6.5" r="3"/><path d="M2 17c0-3 2.5-5.2 5.5-5.2S13 14 13 17"/><circle cx="15" cy="8" r="2"/><path d="M14 17c0-2.2 1-3.6 2.5-3.6"/>',
    check:'<rect x="3" y="4" width="14" height="13" rx="2.5"/><path d="M7 2v3M13 2v3M3 8h14M7.6 12.4l1.8 1.8 3.2-3.5"/>',
    doc:'<path d="M4.5 3h8l3 3v11a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M7 9.5h6M7 13h6M7 6.2h2.5"/>',
    grid:'<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><path d="M2.5 8h15M7.5 8v8.5M12.5 8v8.5"/>',
    money:'<rect x="2" y="5" width="16" height="10" rx="2.5"/><circle cx="10" cy="10" r="2.4"/>',
    staff:'<circle cx="10" cy="6.2" r="3.2"/><path d="M3.8 17.5c0-3.4 2.8-6 6.2-6s6.2 2.6 6.2 6"/>',
    bell:'<path d="M5.2 8a4.8 4.8 0 0 1 9.6 0c0 4 1.4 5 1.4 5H3.8S5.2 12 5.2 8z"/><path d="M8 16a2 2 0 0 0 4 0"/>',
    cap:'<path d="M2.5 7.5 10 4l7.5 3.5L10 11z"/><path d="M5.5 9.3V14c0 .9 2 2 4.5 2s4.5-1.1 4.5-2V9.3"/>',
    book:'<path d="M3.5 4.5c2.5-1 4.5-1 6.5.5 2-1.5 4-1.5 6.5-.5v10c-2.5-1-4.5-1-6.5.5-2-1.5-4-1.5-6.5-.5z"/><path d="M10 5v10.5"/>',
    bus:'<rect x="3.5" y="3" width="13" height="11.5" rx="2.5"/><path d="M3.5 9h13M6.5 17v-2.5M13.5 17v-2.5"/><circle cx="7" cy="12" r=".8"/><circle cx="13" cy="12" r=".8"/>',
    shield:'<path d="M10 2.5 16 5v4.5c0 4-2.6 6.9-6 8-3.4-1.1-6-4-6-8V5z"/><path d="m7.4 10 1.9 1.9 3.4-3.7"/>',
    heart:'<path d="M10 16.5s-6.5-3.9-6.5-8.4A3.6 3.6 0 0 1 10 6a3.6 3.6 0 0 1 6.5 2.1c0 4.5-6.5 8.4-6.5 8.4z"/>',
    gate:'<path d="M3 17V7l7-4 7 4v10M7 17v-6h6v6"/>',
    chat:'<path d="M3.5 4.5h13v9h-7l-4 3v-3h-2z"/>',
    chart:'<path d="M3 17h14M5.5 14V9M9.5 14V5M13.5 14v-3"/>',
    gear:'<circle cx="10" cy="10" r="2.6"/><path d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M4.7 15.3l1.6-1.6M13.7 6.3l1.6-1.6"/>',
    tick:'<path d="M3.5 10.5 8 15l8.5-9.5"/>',
    box:'<path d="M3 6.5 10 3l7 3.5v7L10 17l-7-3.5z"/><path d="M3 6.5 10 10l7-3.5M10 10v7"/>',
    lock:'<rect x="4" y="9" width="12" height="8.5" rx="2"/><path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9"/>',
    leave:'<rect x="3" y="4" width="14" height="13" rx="2.5"/><path d="M7 2v3M13 2v3M3 8h14M8 12.5h4"/>',
    swap:'<path d="M4 7h11l-3-3M16 13H5l3 3"/>',
    clip:'<rect x="5" y="3.5" width="10" height="14" rx="2"/><path d="M8 3.5V2.5h4v1M7.5 8h5M7.5 11h5M7.5 14h3"/>',
    user:'<circle cx="10" cy="7" r="3.2"/><path d="M4 17c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/>'
  };
  return `<svg class="ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p[id]||p.home}</svg>`;
}

/* ---------- toast, audit, csv ---------- */
function toast(m){document.querySelectorAll(".toast").forEach(t=>t.remove());const t=document.createElement("div");t.className="toast";t.setAttribute("role","status");t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2600);}
function audit(action,lvl="Private"){AUDIT.unshift({t:now(),who:S.user?(S.user.n||S.user.name):"System",role:roleLabel(),action,level:lvl});}
function csvDownload(name,head,rows){
  const q=v=>{const s=String(v==null?"":v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  const text="\ufeff"+[head,...rows].map(r=>r.map(q).join(",")).join("\r\n");
  saveFile(name,text,"text/csv;charset=utf-8");
}
function message(to,text,ch,kind){MSG_LOG.unshift({at:now(),to,text,ch,kind});}
const rule=k=>AUTO_RULES.find(r=>r.k===k).on;

/* =========================== state =========================== */
const S={role:null,user:null,okey:null,page:null,ui:{},child:null,parent:false,loginTab:"principal",overlay:null,board:"both"};
const PAGES={};
const ACT={};   // click actions:  data-act="name"
const FORM={};  // form submits:   data-form="name"

const MENUS={
  director:[["Overview",["dirdash","reports"]],["Accounts",["fees","transacc","mess"]],["Transport",["transport"]],["Academics",["attendance","timetable","examresults"]],["Faculty",["obsall","staffview"]],["Communication",["circulars"]]],
  principal:[["Overview",["dash","approvals","reports"]],["Admissions & records",["admissions","students","certificates"]],["Academics",["attendance","timetable","syllabus","exams","qpapers"]],["Faculty",["staff","obsall","otherworks"]],["Accounts",["fees","transacc","mess"]],["Communication",["circulars","messages"]],["Safety & transport",["gate","transport","health"]],["Services",["library","services"]],["Settings",["settings"]]],
  parent:[["",["phome","patt","phw","presult","pexamtt","pfees","pbus","pnotices","ppickup","pchat"]]],
  student:[["",["shome","stime","sexamtt","shw","sresult","slib","snotices"]]]
};
/* timetable in-charge comes in two kinds: UKG to 8 (ttj) and 9 to 12 (tts); the old single "tt" means both */
const ttSenior=c=>{const g=String(c||"").split("-")[0];return g!=="UKG"&&+g>=9;};
const ttScopeOf=u=>{const d=(u&&u.duties)||{};return {j:!!(d.tt||d.ttj),s:!!(d.tt||d.tts)};};
const ttHas=u=>{const x=ttScopeOf(u);return x.j||x.s;};
const ttOK=(u,c)=>{const x=ttScopeOf(u);return ttSenior(c)?x.s:x.j;};
const ttLabel=u=>{const x=ttScopeOf(u);return x.j&&x.s?"Timetable in-charge · UKG–12":x.j?"Timetable in-charge · UKG–8":x.s?"Timetable in-charge · 9–12":"";};
/* every faculty gets the base menu; duties given by the principal add screens */
function teacherMenu(u){
  /* a P.E.T sees only the P.E. tools (and their class, if they are a class teacher) */
  if((u.subs||[]).length&&u.subs.every(s=>s==="Physical Education")){const m=[["P.E.T",["petdash","petwin","petach","petod"]]];if(u.ct)m.push(["Class in-charge · "+u.ct,["tattend","tclass","tfees","tccirc","tptm"]]);return m;}
  const d=u.duties||{},m=[["My work",["tday","tsched","thomework","tmarks","tqpaper","tsyllabus","ttimetable","texamtt","tobs","tworks","tcirc","tleave","thelp"]]];
  if(u.ct)m.push(["Class in-charge · "+u.ct,["tattend","tclass","tfees","tccirc","tptm"]]);
  if(ttHas(u))m.push([ttLabel(u),["timetable","substitution"]]);
  if(d.obs)m.push(["Observer",["tobserve"]]);
  return m;
}
const OFFICE_ROLES={
  front:{t:"Front office",menu:[["Front office",["admissions","approvals","students","certificates","gate"]]]},
  accounts:{t:"Accountant",menu:[["Accounts",["fees","transacc","mess","approvals","reports"]]]},
  exam:{t:"Exam work",menu:[["Exam work",["ecdash","ectt","echall","ecinvig","ecresults","eccirc","ecset"]]]},
  hr:{t:"HR / office admin",menu:[["HR",["staff","reports"]]]},
  librarian:{t:"Librarian",menu:[["Library",["library"]]]},
  transport:{t:"Transport head",menu:[["Transport",["transport"]]]},
  gate:{t:"Gate security",menu:[["Gate",["gate"]]]},
  nurse:{t:"Nurse / counsellor",menu:[["Health",["health"]]]},
  stores:{t:"Stores & admin",menu:[["Services",["services","approvals"]]]},
  admin:{t:"Admin",menu:[["Admin",["addash","adstu","adstaff","adallot","adsec","history","adbak"]]]}
};
function roleKey(){return S.role==="office"?S.okey:S.role;}
const isDirector=()=>S.role==="director";
const duty=k=>S.role==="teacher"&&(k==="tt"?ttHas(S.user):!!(S.user.duties||{})[k]);
function roleLabel(){
  if(!S.role)return "";
  if(S.role==="director")return "Director";
  if(S.role==="teacher"){const d=S.user.duties||{},x=[S.user.ct?"Class in-charge":"",ttLabel(S.user),d.obs?"Observer":""].filter(Boolean);return "Faculty"+(x.length?" · "+x.join(", "):"");}
  if(S.role==="office")return OFFICE_ROLES[S.okey].t;
  if(S.role==="student")return S.parent?"Parent":"Student";
  return "Principal";
}
function menu(){
  const m=S.role==="director"?MENUS.director:S.role==="principal"?MENUS.principal:S.role==="office"?OFFICE_ROLES[S.okey].menu:S.role==="teacher"?teacherMenu(S.user):S.parent?MENUS.parent:MENUS.student;
  return m.map(([g,ids])=>[g,ids.filter(id=>PAGES[id]&&(PAGES[id].mod==="core"||MODULES[PAGES[id].mod]!==false)&&(id!=="tattend"||attClasses().length))]).filter(([,ids])=>ids.length);
}
const isAdminSide=()=>["principal","office","director"].includes(S.role);
const can=what=>{
  const k=roleKey();
  return {health:["principal","director","nurse"],salary:["principal","director","hr","accounts"],
    student:["principal","director","front","accounts","exam","nurse","teacher","librarian","transport","gate","hr","stores"]}[what].includes(k);
};
/* director: everything is view only. Only these actions are allowed. */
/* forms the director may submit (v50: tasks for the principal) */
const DIR_FORMS=new Set();
const READ_ACTS=new Set(["theme","logout","mnav","closeModal","print","noop","csv","pdf","receipt","openReport","certShow","payslip","pickKid","boardSet","obsView","qpView","ettView","whView","owView","mailView","csvVouchers","csvMess","dirCsv","circView","pwOpen","unameOpen","openPay","photoRemove"]);

/* =========================== login =========================== */
/* Passwords are checked on the server. These demo values are only shown as hints on the login screen. */
const PASS={director:"director123",principal:"principal123",teacher:"teacher123",student:"student123",parent:"parent123",office:"office123"};
const LOGIN={
  director:{t:"Director",ic:"chart",user:"Username",ph:"Enter username"},
  principal:{t:"Principal",ic:"home",user:"Username",ph:"Enter username"},
  teacher:{t:"Faculty",ic:"staff",user:"Employee ID",ph:"e.g. EMP-131"},
  family:{t:"Parent / Student",ic:"cap",user:"Admission number",ph:"e.g. ST24037"},
  office:{t:"Office staff",ic:"clip",user:"Employee ID",ph:"e.g. EMP-215"},
  examcell:{t:"Exam work",ic:"cap",user:"Employee ID",ph:"e.g. EMP-220"},
  admin:{t:"Admin",ic:"lock",user:"Employee ID",ph:"e.g. EMP-200"}
};
/* Exam work has its own login page at /examcell; the main page does not show it */
/* Exam work (/examcell) and the admin (/admin) have their own login pages; the main page shows neither */
const PORTAL=/^\/examcell\/?$/.test(location.pathname)?"examcell":/^\/admin\/?$/.test(location.pathname)?"admin":"";
const EXAM_PAGE=!!PORTAL;
const PORTAL_TXT={examcell:["Exam work login","For exam work staff only. Enter your employee ID and password."],admin:["Admin login","For the school's data admin only. Every change is recorded with your name."]};
const loginTabs=()=>Object.entries(LOGIN).filter(([k])=>PORTAL?k===PORTAL:!["examcell","admin"].includes(k));
const logoImg=(cls="")=>`<img class="logo-img ${cls}" src="${SCHOOL.logo}" alt="${esc(SCHOOL.name)} logo">`;
function gate(){
  if(PORTAL)S.loginTab=PORTAL;else if(["examcell","admin"].includes(S.loginTab))S.loginTab="principal";
  const k=S.loginTab,L=LOGIN[k];
  const dutyTxt=t=>[t.ct?"class in-charge "+t.ct:"",ttLabel(t).toLowerCase(),t.duties&&t.duties.obs?"observer":""].filter(Boolean).join(", ");
  const demo=k==="director"
    ?`<div>Username <code>director</code> · password <code>${PASS.director}</code>. Sees everything and gives the final approval.</div><div class="row"><button type="button" class="btn sm" data-fill="director">Fill in</button></div>`
    :k==="principal"
    ?`<div>Username <code>principal</code> · password <code>${PASS.principal}</code></div><div class="row"><button type="button" class="btn sm" data-fill="principal">Fill in</button></div>`
    :k==="teacher"
    ?`<div>Any faculty · password <code>${PASS.teacher}</code>. Duties given by the principal add screens to the same login.</div><div class="row"><select id="demoPick" aria-label="Demo faculty">${opts(TEACHERS.map(t=>[t.id,`${t.id} · ${t.n} · ${t.subs.join(", ")}${dutyTxt(t)?" · "+dutyTxt(t):""}`]),"EMP-131")}</select><button type="button" class="btn sm" data-fill="teacher">Fill in</button></div>${(()=>{const pe=TEACHERS.find(t=>(t.subs||[]).length&&t.subs.every(x=>x==="Physical Education"))||{id:"EMP-279",n:"K. Murugan"};return `<div class="demo-pet"><span><b>P.E.T (sports)</b> · username <code>${pe.id}</code> · password <code>${PASS.teacher}</code> · ${esc(pe.n)}</span><button type="button" class="btn sm" onclick="document.getElementById('lu').value='${pe.id}';document.getElementById('lp').value='${PASS.teacher}';document.getElementById('lu').dispatchEvent(new Event('input',{bubbles:true}))">Fill in P.E.T</button></div>`;})()}`
    :k==="office"
    ?`<div>Each office role sees only its own screens · password <code>${PASS.office}</code></div><div class="row"><select id="demoPick" aria-label="Demo office staff">${opts(OFFICE.filter(o=>o.okey!=="principal"&&o.okey!=="exam"&&o.okey!=="admin"&&o.okey!=="librarian"&&o.okey!=="nurse"&&o.okey!=="accounts").map(o=>[o.id,`${o.id} · ${o.n} · ${o.counsellor?"Counsellor":OFFICE_ROLES[o.okey].t}`]),"EMP-225")}</select><button type="button" class="btn sm" data-fill="office">Fill in</button></div>${(()=>{const wd=OFFICE.find(o=>o.okey==="warden")||{id:"EMP-260",n:"Kavitha Raman"};return wd?`<div class="demo-pet"><span><b>Hostel warden</b> · username <code>${wd.id}</code> · password <code>${PASS.office}</code> · ${esc(wd.n)}</span><button type="button" class="btn sm" data-fill="office" data-u="${wd.id}">Fill in warden</button></div>`:"";})()}`
    :k==="admin"
    ?`<div>Keeps student and staff records, logins and backups · password <code>${PASS.office}</code></div><div class="row"><select id="demoPick" aria-label="Demo admin">${opts(OFFICE.filter(o=>o.okey==="admin").map(o=>[o.id,`${o.id} · ${o.n} · Admin`]))}</select><button type="button" class="btn sm" data-fill="office">Fill in</button></div>`
    :k==="examcell"
    ?`<div>Exam work runs exams for the whole school: timetable, halls, results and exam circulars · password <code>${PASS.office}</code></div><div class="row"><select id="demoPick" aria-label="Demo exam work staff">${opts(OFFICE.filter(o=>o.okey==="exam").map(o=>[o.id,`${o.id} · ${o.n} · Exam work`]))}</select><button type="button" class="btn sm" data-fill="office">Fill in</button></div>`
    :`<div>Admission number · <code>${PASS.parent}</code> for the parent, <code>${PASS.student}</code> for the student. ST24037 has a younger sibling, so the parent sees two children.</div><div class="row"><select id="demoPick" aria-label="Demo student">${studentOptions(STUDENTS,"ST24037")}</select><button type="button" class="btn sm" data-fill="parent">Parent</button><button type="button" class="btn sm" data-fill="student">Student</button></div>`;
  return `<div class="gate"><div class="gate-photo" role="img" aria-label="Vidyaa Vikas campus"><figure class="gate-quote" aria-live="off">
      <div class="gq-mark">“</div>
      <div class="gq-list">
        <blockquote class="gq"><p>The end of education is perfection in humanity.</p><cite>Our school motto</cite></blockquote>
        <blockquote class="gq"><p>Lokāḥ samastāḥ sukhino bhavantu. May all the worlds be happy.</p><cite>Our school prayer</cite></blockquote>
        <blockquote class="gq"><p>Education is the manifestation of the perfection already in man.</p><cite>Swami Vivekananda</cite></blockquote>
      </div>
      <div class="gq-school">${esc(SCHOOL.name)} · Gandarvakottai</div>
    </figure></div><div class="gate-side"><div class="gate-in">
    <div class="gate-brand">
      <div class="mark">${logoImg("lg")}<div><b>${esc(SCHOOL.name)}</b><span class="gate-yr">School ERP · ${SCHOOL.year}</span></div></div>
      <div><h1>One record for the whole school</h1>
        <p class="lede">Admissions, attendance, exams, fees, transport, mess and parents in one place. Every person sees only the screens for their own job.</p></div>
      <div class="chips-row"><span>Matriculation</span><span>CBSE</span><span>FN and AN attendance</span></div>
      <div class="gate-stats"><div><b>5</b><span>login types</span></div><div><b>4</b><span>faculty duties</span></div><div><b>1</b><span>shared record</span></div><div><b>0</b><span>retyping</span></div></div>
    </div>
    <div class="gate-card">
      <div class="hdr"><div><h2>${PORTAL?PORTAL_TXT[PORTAL][0]:"Log in"}</h2><p class="sub">${PORTAL?PORTAL_TXT[PORTAL][1]:"Choose who you are, then enter your ID and password."}</p></div></div>
      ${EXAM_PAGE?"":`<div class="ltabs" role="tablist" aria-label="Portal">${loginTabs().map(([key,x])=>`<button type="button" role="tab" data-tab="${key}" aria-selected="${key===k}">${svg(x.ic)}<span class="lt-full">${x.t}</span><span class="lt-short">${({family:"Parent",office:"Office"})[key]||x.t}</span></button>`).join("")}</div>`}
      <form class="login" id="loginForm" autocomplete="off" novalidate>
        <div class="field"><label for="lu">${L.user}</label><input id="lu" placeholder="${L.ph}" autocapitalize="off" spellcheck="false"></div>
        <div class="field"><label for="lp">Password</label><div class="pw"><input id="lp" type="password" placeholder="Password"><button type="button" id="showPw" aria-label="Show password">Show</button></div></div>
        <div class="err" id="loginErr" role="alert" hidden></div>
        <button class="btn primary" type="submit" id="loginBtn">Log in</button>
      </form>
      <p class="sub gate-foot">Passwords are checked by the school server.</p>
    </div>
  </div></div></div>`;
}

/* =========================== shell =========================== */
function badge(id){
  if(id==="approvals"){const n=APPROVALS.filter(a=>a.status!=="done"&&canAct(a)).length;return n?`<span class="cnt">${n}</span>`:"";}
  return "";
}
function shell(){
  const m=menu(),all=m.flatMap(([,ids])=>ids);
  if(!all.includes(S.page)&&S.page!=="profile")S.page=all[0];
  const page=PAGES[S.page];
  const u=S.user;
  const who=S.role==="student"
    ?(S.parent?{n:u.father,r:"Parent · "+famOf(u.fam).map(c=>c.first+" ("+c.cls+")").join(", ")}:{n:u.name,r:cl(u.cls)+" · roll "+u.roll})
    :{n:u.n,r:roleLabel()+(S.role==="teacher"?" · "+u.subs.join(", "):"")};
  const title=typeof page.title==="function"?page.title():page.title;
  const subt=typeof page.sub==="function"?page.sub():page.sub;
  /* on an Exam work screen the phone's bottom bar carries the exam screens (My day and the rest stay in More) */
  const EXQ=["ecdash","ectt","echall","ecinvig"],exq=EXQ.includes(S.page)||["ecresults","eccirc","ecset","ecexams","ecboard"].includes(S.page)?EXQ.filter(id=>all.includes(id)):[];
  const quick=exq.length===4?exq:all.slice(0,4),inQuick=quick.includes(S.page);
  return `<div class="app${S.navOpen?" navopen":""}">
    <aside class="rail">
      <div class="mark">${logoImg()}<div><b>${esc(SCHOOL.short)}</b><span>${esc(roleLabel())}</span></div></div>
      <button class="mmenu" data-act="mnav" aria-expanded="${!!S.navOpen}" aria-label="${S.navOpen?"Close menu":"Open menu"}">${S.navOpen?"✕":"☰"}</button>
      <div class="who" data-go="profile" role="button" tabindex="0" title="My profile">${meAv(who.n,"av")}<div style="min-width:0"><b>${esc(who.n)}</b><small>${esc(who.r)}</small></div></div>
      <span class="mtheme">${themeBtn()}</span>
      <button class="mprof" data-go="profile" aria-label="My profile"${S.page==="profile"?' aria-current="page"':""}>${meAv(who.n,"mpi")}</button>
      <div class="mnavhd"><b>All pages</b><span class="sub">${all.length} pages for ${esc(roleLabel().toLowerCase())}</span></div>
      <nav class="nav" aria-label="Pages">${m.map(([g,ids])=>`${g?`<div class="grp">${g}</div>`:""}${ids.map(id=>`<button data-go="${id}"${id===S.page?' aria-current="page"':""}>${svg(PAGES[id].icon)}<span>${PAGES[id].name}</span>${badge(id)}</button>`).join("")}`).join("")}</nav>
      <div class="railfoot"><span class="sub">${esc(SCHOOL.name)}</span></div>
    </aside>
    ${S.navOpen?`<div class="mscrim" data-act="mnav" aria-hidden="true"></div>`:""}
    <div class="work" id="work">
      <header class="topbar">
        <div style="min-width:0"><h1>${esc(title)}</h1><p>${esc(subt)}</p></div>
        <div class="sp"></div>
        ${S.parent?pill("Parent view","acc"):""}
        ${isDirector()?pill("Final approver","lock"):""}
        <span class="demo" title="${SYNC.offline?"Not connected to the school server":"Saved on the school server"}">${SYNC.offline?"Offline":"Saved"}</span>
        ${themeBtn()}
      </header>
      <div class="pad">${page.view()}</div>
    </div>
    <nav class="mtabs" aria-label="Quick pages">${quick.map(id=>`<button data-go="${id}"${id===S.page?' aria-current="page"':""}>${svg(PAGES[id].icon)}<span>${esc(shortName(id))}</span>${badge(id)}</button>`).join("")}
      <button data-act="mnav"${(!inQuick&&S.page!=="profile")||S.navOpen?' aria-current="page"':""}>${svg("grid")}<span>${S.navOpen?"Close":"More"}</span></button></nav>
  </div>`;
}

/* =========================== overlay: modal / drawer =========================== */
function openModal(fn,opt={}){S.overlay={fn,opt};render(true);}
function closeModal(){S.overlay=null;render(true);}
function modalFrame(title,body,{sub,actions}={}){
  return `<div class="mhd"><div style="min-width:0"><h2>${title}</h2>${sub?`<p class="sub">${sub}</p>`:""}</div><button class="x noprint" data-act="closeModal" aria-label="Close">✕</button></div>${body}${actions?`<div class="row noprint">${actions}</div>`:""}`;
}
function overlayHTML(){
  if(!S.overlay)return "";
  const {fn,opt}=S.overlay;
  const inner=fn();
  return opt.drawer
    ?`<div class="scrim drawer-scrim" data-scrim><div class="drawer" role="dialog" aria-modal="true">${inner}</div></div>`
    :`<div class="scrim" data-scrim><div class="modal${opt.wide?" wide":""}" role="dialog" aria-modal="true">${inner}</div></div>`;
}

/* =========================== theme =========================== */
const isDark=()=>document.documentElement.getAttribute("data-theme")==="dark";
function setTheme(t){document.documentElement.setAttribute("data-theme",t);try{localStorage.setItem("school-erp-theme",t);}catch(e){}}
const SUN_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg>';
const MOON_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1z"/></svg>';
function themeBtn(){const d=isDark();return `<button type="button" class="tswitch" role="switch" aria-checked="${d}" data-act="theme" aria-label="Dark mode" title="${d?"Dark mode: on":"Dark mode: off"}"><span class="knob">${d?MOON_SVG:SUN_SVG}</span></button>`;}

/* =========================== render =========================== */
function render(keep){
  const w=$("#work"),top=keep&&w?w.scrollTop:0;
  const ov=$(".modal,.drawer"),otop=keep&&ov?ov.scrollTop:0;
  const act=document.activeElement,fid=act&&act.id&&act.matches("input,textarea")?act.id:null,pos=fid?act.selectionStart:null;
  const nv=$(".rail .nav"),rl=$(".rail"),navTop=nv?nv.scrollTop:0,railTop=rl?rl.scrollTop:0;
  $("#root").innerHTML=S.role?(S.mustPw?pwGate():shell()):gate();
  if(isDirector())document.querySelectorAll("#root .pad [data-act],#overlay [data-act]").forEach(el=>{if(!READ_ACTS.has(el.dataset.act))el.remove();});
  const nv2=$(".rail .nav"),rl2=$(".rail");if(nv2)nv2.scrollTop=navTop;if(rl2)rl2.scrollTop=railTop;
  $("#overlay").innerHTML=overlayHTML();
  if(isDirector())document.querySelectorAll("#root .pad form[data-form],#overlay form[data-form],#root .pad [data-chg],#overlay [data-chg]").forEach(el=>{if(el.tagName==="FORM"){if(!DIR_FORMS.has(el.dataset.form))el.remove();}else if(el.dataset.chg&&READ_ACTS.has(el.dataset.chg))return;else if(!el.closest("form[data-form]")||!DIR_FORMS.has(el.closest("form[data-form]").dataset.form))el.disabled=true;});
  stackTables();
  const w2=$("#work");if(w2)w2.scrollTop=top;
  const o2=$(".modal,.drawer");if(o2)o2.scrollTop=otop;
  if(fid){const el=document.getElementById(fid);if(el){el.focus();try{el.setSelectionRange(pos,pos);}catch(e){}}}
}
function go(id){S.page=id;S.overlay=null;S.navOpen=false;render();const w=$("#work");if(w)w.scrollTop=0;}
function signIn(res,quiet){
  Object.assign(S,{role:res.role,user:res.user,parent:!!res.parent,loginName:res.loginName||null,mustPw:!!res.mustPw,ui:{},overlay:null,okey:res.role==="office"?res.user.okey:null,board:"both"});
  if(res.role==="student")S.child=res.user.id;
  S.page=menu()[0][1][0];
  if(!quiet)audit("Logged in","Staff only");
  render();queueFlush();loadAvatar();
  if(!quiet)toast("Welcome, "+(S.parent?res.user.father:res.user.n||res.user.name));
}
function loginError(m){const el=$("#loginErr");if(el){el.textContent=m;el.hidden=!m;}}

/* ---------- force a new password on first login (shared/demo passwords are temporary) ---------- */
function pwGate(){
  const who=S.parent?(S.user.father||S.user.name||""):(S.user.n||S.user.name||"");
  return `<div class="gate"><div class="gate-side" style="width:100%"><div class="gate-in">
    <div class="gate-brand"><div class="mark">${logoImg("lg")}<div><b>${esc(SCHOOL.name)}</b><span class="gate-yr">School ERP · ${SCHOOL.year}</span></div></div></div>
    <div class="gate-card">
      <div class="hdr"><div><h2>Set your own password</h2><p class="sub">Welcome${who?", "+esc(who):""}. You logged in with a temporary password. For your security, please set your own password before you continue.</p></div></div>
      <form data-form="pwForce" class="login" autocomplete="off" novalidate>
        <div class="field"><label for="pf-c">Current (temporary) password</label><input id="pf-c" name="current" type="password" autocomplete="current-password" required></div>
        <div class="field"><label for="pf-n">New password</label><input id="pf-n" name="next" type="password" autocomplete="new-password" minlength="8" required><small class="sub">At least 8 characters</small></div>
        <div class="field"><label for="pf-r">New password again</label><input id="pf-r" name="again" type="password" autocomplete="new-password" minlength="8" required></div>
        <div class="err" id="loginErr" role="alert" hidden></div>
        <button class="btn primary" type="submit">Save and continue</button>
      </form>
      <p class="sub gate-foot"><a href="#" data-act="logout">Log out instead</a></p>
    </div>
  </div></div></div>`;
}
FORM.pwForce=async d=>{const n=String(d.next||"");
  if(n.length<8){loginError("Use at least 8 characters for the new password.");return;}
  if(n!==String(d.again||"")){loginError("The two new passwords are not the same.");return;}
  if(n===String(d.current||"")){loginError("Choose a password different from the temporary one.");return;}
  try{await apiCall("POST","/api/password",{current:String(d.current||""),next:n});S.mustPw=false;render();toast("Password set. Welcome!");}
  catch(e){loginError(e.message||"Couldn't set the password.");}};
DIR_FORMS.add("pwForce");

/* =========================== events =========================== */
ACT.theme=()=>{setTheme(isDark()?"light":"dark");render(true);};
ACT.logout=()=>{audit("Logged out","Staff only");try{sessionStorage.setItem("vv-tab",S.role==="student"?"family":S.role==="office"&&S.okey==="exam"?"examcell":S.role==="office"&&S.okey==="admin"?"admin":S.role);}catch(e){}toast("Logging out…");serverLogout();};
ACT.closeModal=()=>closeModal();
ACT.print=()=>{if(inArtifact()){const m=document.querySelector(".modal,.drawer");if(m){const h=m.querySelector("h2");savePdf(m,pdfName(h&&h.textContent));}return;}window.print();};

document.addEventListener("click",e=>{
  const t=e.target;
  if(t.matches("[data-scrim]")){closeModal();return;}
  const a=t.closest("[data-act]");
  if(a){const f=ACT[a.dataset.act];if(f){e.preventDefault();if(isDirector()&&!READ_ACTS.has(a.dataset.act)){toast("The director's login is view only");return;}f(a.dataset,a,e);queueFlush();}return;}
  const ui=t.closest("[data-ui]");
  if(ui){const i=ui.dataset.ui.indexOf(":");S.ui[ui.dataset.ui.slice(0,i)]=ui.dataset.ui.slice(i+1);render(true);return;}
  const g=t.closest("[data-go]");
  if(g&&S.role){go(g.dataset.go);return;}
  const st=t.closest("[data-student]");
  if(st&&S.role&&!t.closest("input,select,button,textarea")){openStudent(st.dataset.student);return;}
  /* login screen */
  const tb=t.closest("[data-tab]");
  if(tb){S.loginTab=tb.dataset.tab;render();$("#lu")?.focus();return;}
  const fill=t.closest("[data-fill]");
  if(fill){const k=fill.dataset.fill,p=$("#demoPick");$("#lu").value=fill.dataset.u||(k==="principal"||k==="director"?k:p.value);$("#lp").value=PASS[k];loginError("");$("#lp").focus();return;}
  if(t.closest("#showPw")){const p=$("#lp"),b=t.closest("#showPw"),show=p.type==="password";p.type=show?"text":"password";b.textContent=show?"Hide":"Show";b.setAttribute("aria-label",show?"Hide password":"Show password");}
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&S.overlay){closeModal();return;}
  if(e.key==="Enter"){const r=e.target.closest&&e.target.closest("tr[data-student]");if(r&&e.target===r){e.preventDefault();openStudent(r.dataset.student);}}
});
document.addEventListener("change",e=>{
  const el=e.target;
  if(el.dataset.set!=null&&el.type!=="search"&&el.type!=="text"){S.ui[el.dataset.set]=el.type==="checkbox"?el.checked:el.value;
    /* a dropdown inside a form redraws the page: keep what was already typed in that form */
    const f=el.closest("form[data-form]"),name=f&&f.dataset.form,keep={};
    if(f)[...f.elements].forEach(x=>{if(x.name&&x!==el&&x.type!=="file"&&x.type!=="hidden"&&x.type!=="checkbox"&&x.type!=="radio"&&x.tagName!=="SELECT"&&x.value)keep[x.name]=x.value;});
    render(true);
    if(name){const g=document.querySelector(`form[data-form="${name}"]`);if(g)Object.entries(keep).forEach(([k,v])=>{const x=g.elements[k];if(x&&x.tagName&&!x.value)x.value=v;});}
    return;}
  if(el.dataset.chg){const f=ACT[el.dataset.chg];if(f){if(isDirector()&&!READ_ACTS.has(el.dataset.chg))return;f(el.dataset,el,e);queueFlush();}}
});
document.addEventListener("input",e=>{
  const el=e.target;
  if(el.dataset.set!=null&&(el.type==="search"||el.type==="text")){S.ui[el.dataset.set]=el.value;render(true);}
});
document.addEventListener("submit",e=>{
  const f=e.target;
  if(f.id==="loginForm"){
    e.preventDefault();
    const u=$("#lu").value,p=$("#lp").value,L=LOGIN[S.loginTab];
    if(!u.trim()||!p){loginError("Enter your "+L.user.toLowerCase()+" and password.");return;}
    const btn=$("#loginBtn");if(btn){btn.disabled=true;btn.textContent="Checking…";}
    serverLogin(S.loginTab,u,p).then(me=>signIn(meToRes(me))).catch(err=>{
      if(btn){btn.disabled=false;btn.textContent="Log in";}
      loginError(err.status===401&&S.loginTab==="office"&&OFFICE.some(o=>o.okey==="exam"&&o.id.toUpperCase()===u.trim().toUpperCase())?"Exam work staff have their own login page. Ask the office for the link.":err.status===401?"That "+L.user.toLowerCase()+" and password don't match. Use a demo login below.":err.message);$("#lp").value="";$("#lp").focus();});
    return;
  }
  if(f.dataset.form){e.preventDefault();if(isDirector()&&!DIR_FORMS.has(f.dataset.form)){toast("The director's login is view only");return;}const h=FORM[f.dataset.form];if(h){const d={};new FormData(f).forEach((v,k)=>{d[k]=typeof v==="string"?v.trim():v;});f.querySelectorAll("input[type=checkbox][name]").forEach(c=>{d[c.name]=c.checked;});h(d,f);queueFlush();}}
});

function boot(){
  if(PORTAL)document.title=(PORTAL==="admin"?"Admin":"Exam work")+" · Vidyaa Vikas ERP";
  let t="light";try{t=localStorage.getItem("school-erp-theme")||"light";}catch(e){}
  document.documentElement.setAttribute("data-theme",t);
  try{const lt=sessionStorage.getItem("vv-tab");if(lt&&LOGIN[lt]&&!["examcell","admin"].includes(lt))S.loginTab=lt;}catch(e){}
  resumeSession();
}

/* ---------- phones: menu toggle and tables as cards ---------- */
ACT.mnav=()=>{S.navOpen=!S.navOpen;render(true);if(S.navOpen){const r=$(".rail"),a=$(".rail .nav [aria-current=\"page\"]");if(r&&a){r.scrollTop=0;r.scrollTop=Math.max(0,a.getBoundingClientRect().top-r.getBoundingClientRect().top-r.clientHeight/2);}}};
function stackTables(){
  document.querySelectorAll("#root table, #overlay table").forEach(t=>{
    if(t.closest(".tt,.ttm,.rc,.cert,.nostack"))return;
    const heads=[...t.querySelectorAll("thead th")].map(th=>th.textContent.trim());
    if(!heads.length)return;
    t.classList.add("stack");
    t.querySelectorAll("tbody tr").forEach(tr=>{let i=0;[...tr.children].forEach(td=>{if(!td.hasAttribute("data-label"))td.setAttribute("data-label",heads[i]||"");i+=+(td.getAttribute("colspan")||1);});});
  });
}
const SHORT_NAMES={ecdash:"Exam home",ectt:"Timetable",echall:"Halls",ecinvig:"Invigilators",tqpaper:"Papers",tday:"My day",shome:"My day",tattend:"Attendance",tmarks:"Marks",thomework:"Homework",tsyllabus:"Syllabus",ttimetable:"Timetable",tclass:"My class",tptm:"Meetings",tleave:"Leave",thelp:"Helpdesk",
  phw:"Homework",patt:"Attendance",presult:"Results",pfees:"Fees",pbus:"Bus",pnotices:"Notices",pptm:"Meeting",ppickup:"Pickup",pchat:"Chat",
  gate:"Gate",health:"Health",services:"Stores",substitution:"Cover",syllabus:"Syllabus",certificates:"Certificates",settings:"Settings"};
function shortName(id){const n=PAGES[id].name;return SHORT_NAMES[id]||(n.length<=12?n:n.split(" ")[0]);}

/* ---------- my profile (every login) ---------- */
PAGES.profile={name:"My profile",icon:"user",title:"My profile",sub:"Your details and app settings.",view:()=>{
  const u=S.user,kid=S.role==="student",rows=r=>`<div class="rows">${r.filter(x=>x[1]!==undefined&&x[1]!==null&&x[1]!==""&&x[1]!==false).map(([k,v])=>`<div><span>${k}</span><b>${esc(String(v))}</b></div>`).join("")}</div>`;
  let name,role,idl,det;
  if(kid&&S.parent){name=u.father;role="Parent";idl="Family account";
    det=block("My children",famOf(u.fam).map(c=>card(`<div class="row c" style="gap:12px;flex-wrap:nowrap"><div class="av">${ini(c.name)}</div><div style="min-width:0"><b>${esc(c.name)}</b><small style="display:block;color:var(--muted)">${cl(c.cls)} · roll ${c.roll} · ${c.id}</small></div></div>`)).join(""))
      +block("Contact",card(rows([["Father",u.father],["Mother",u.mother],["Phone",u.phone],["Other phone",u.phone2],["Email",u.email||"Not added"],["Home address",u.addr||"Not added"],["School bus",u.route||"Own transport"]])));}
  else if(kid){name=u.name;role="Student";idl=u.id;
    det=block("School",card(rows([["Class",cl(u.cls)],["Roll number",u.roll],["Admission number",u.id],["School bus",u.route||"Own transport"]])))
      +block("Parents",card(rows([["Father",u.father],["Mother",u.mother],["Phone",u.phone]])));}
  else{name=u.n;role=roleLabel();idl=u.id;staffContact(u);
    det=block("Contact",card(rows([["Phone",u.phone],["Email",u.email],["Home address",u.addr||"Not added"],["Emergency contact",u.emName?u.emName+(u.emPhone?" · "+u.emPhone:""):"Not added"]])))+block("Work",card(rows([["Employee ID",u.id],["Role",role],["Subjects",u.subs&&u.subs.join(", ")],["Class teacher of",u.ct&&cl(u.ct)],["Experience",u.exp&&u.exp+" years"],["Joined",u.joined]])))
      +block("Qualifications",card(rows([["Qualification",u.qual],["Police check",u.police]])));}
  return `<div class="profhero card">${photoBlock(name)}<div style="min-width:0"><h2>${esc(name)}</h2><p class="sub">${esc(role)} · ${esc(idl)}</p>
      ${canPhoto()&&myPhoto()?`<button type="button" class="linkbtn prof-rm" data-act="photoRemove">Remove photo</button>`:""}</div>${kid&&!S.parent?"":`<button class="btn primary profedit" data-act="profEdit">✎ Edit profile</button>`}</div>
    ${kid&&!S.parent?`<p class="sub" style="margin-top:10px">To change these details, ask your parent to log in and edit the family profile.</p>`:""}
    <div class="grid split" style="margin-top:16px;align-items:start"><div class="grid" style="gap:16px">${det}</div>
    ${block("Settings",card(`<div class="list">
      <div><span class="grow"><b>Dark mode</b><small>${isDark()?"On":"Off"}</small></span>${themeBtn()}</div>
      <div><span class="grow"><b>Username</b><small>${S.loginName?"You log in as "+esc(S.loginName):"Log in with a name you choose, instead of your ID"}</small></span><button class="btn sm" data-act="unameOpen">Change</button></div>
      <div><span class="grow"><b>Password</b><small>Kept safely on the school server</small></span><button class="btn sm" data-act="pwOpen">Change</button></div>
    </div>`)+`<button class="btn danger" style="width:100%;margin-top:4px;justify-content:center" data-act="logout">Log out</button>`)}</div>`;
}};

/* ---------- edit my profile ---------- */
function staffContact(u){
  if(u.email===undefined){const dg=u.id.replace(/\D/g,"").padStart(3,"0");
    Object.assign(u,{phone:"+91 98450 10"+dg,email:u.n.toLowerCase().replace(/^(dr|mr|mrs|ms)\.\s*/,"").replace(/[^a-z]+/g,".").replace(/^\.|\.$/g,"")+"@school.edu.in",addr:"",emName:"",emPhone:""});}
  return u;
}
const normPhone=v=>{const d=String(v||"").replace(/\D/g,"").replace(/^(91|0)(?=\d{10}$)/,"");return d.length===10&&/^[6-9]/.test(d)?"+91 "+d.slice(0,5)+" "+d.slice(5):null;};
/* the admin keeps the staff records, so the admin's own profile is fully editable; other staff ask HR */
const fullProfile=()=>S.role==="office"&&!!S.user&&S.user.okey==="admin";
function profileForm(){
  const u=S.user,kid=S.role==="student",all=fullProfile();
  const f=(id,label,name,val,type="text",extra="")=>`<div class="field${extra.includes("full")?" full":""}"><label for="${id}">${label}</label><input id="${id}" name="${name}" type="${type}" value="${esc(val||"")}"${type==="tel"?' inputmode="tel" autocomplete="tel"':""}${type==="email"?' autocomplete="email"':""}${extra.includes("req")?" required":""}></div>`;
  const ro=(label,val)=>`<div class="field"><label>${label}</label><input value="${esc(val||"—")}" readonly tabindex="-1"></div>`;
  let body;
  if(kid&&S.parent){body=`${f("pf1","Father's name","father",u.father,"text","req")}${f("pf2","Mother's name","mother",u.mother,"text","req")}
    ${f("pf3","Phone (used for SMS and app login alerts)","phone",u.phone,"tel","req")}${f("pf4","Other phone","phone2",u.phone2,"tel")}
    ${f("pf5","Email","email",u.email,"email")}${f("pf6","Home address","addr",u.addr,"text","full")}`;}
  else{staffContact(u);body=`${all?f("pf1","Name","n",u.n,"text","req")+f("pf2","Employee ID","empId",u.id,"text","req"):ro("Name",u.n)+ro("Employee ID",u.id)}
    ${f("pf3","Phone","phone",u.phone,"tel","req")}${f("pf5","Email","email",u.email,"email","req")}
    ${f("pf6","Home address","addr",u.addr,"text","full")}
    ${f("pf7","Emergency contact name","emName",u.emName)}${f("pf8","Emergency contact phone","emPhone",u.emPhone,"tel")}
    ${all?f("pf9","Qualification","qual",u.qual)+f("pf10","Experience (years)","exp",u.exp,"number")+f("pf11","Joined (month year)","joined",u.joined)+f("pf12","Police check (month year)","police",u.police):""}`;}
  return modalFrame("Edit profile",`<form data-form="profSave" id="profForm" class="formgrid" novalidate>${body}
    <p class="sub full" style="grid-column:1/-1">${kid?"These details are shared with the class teacher and the front office.":all?(S.loginName?"You log in as "+esc(S.loginName)+". Changing the employee ID does not change your username or password.":"Your employee ID is also your login ID. If you change it, log in with the new one from then on. Your password stays the same."):"Name, role, subjects and qualifications are kept by HR. Ask the HR office to change them."}</p>
    <div class="field full" style="grid-column:1/-1"><div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Save changes</button></div></div></form>`,
    {sub:kid?"Contact details for your family account":all?"Your details":"Your contact details"});
}
ACT.profEdit=()=>openModal(profileForm);
FORM.profSave=async d=>{
  const u=S.user,kid=S.role==="student",all=fullProfile(),bad=m=>{toast(m);return;};
  const empId=all?String(d.empId||"").trim().toUpperCase():"";
  if(all){
    if(!String(d.n||"").trim())return bad("Enter your name");
    if(empId!==u.id&&!/^[A-Z0-9][A-Z0-9-]{2,19}$/.test(empId))return bad("Use 3–20 letters, numbers or hyphens for the employee ID, e.g. EMP-200");
    if(String(d.exp||"").trim()&&!(+d.exp>=0&&+d.exp<=60))return bad("Enter the experience in years, 0 to 60");
  }
  const ph=normPhone(d.phone);if(!ph)return bad("Enter a 10-digit mobile number, e.g. 98450 12345");
  let ph2="";if(d.phone2&&d.phone2.trim()){ph2=normPhone(d.phone2);if(!ph2)return bad("The other phone number doesn't look right");}
  let em="";if(d.emPhone&&d.emPhone.trim()){em=normPhone(d.emPhone);if(!em)return bad("The emergency phone number doesn't look right");}
  if(d.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()))return bad("Enter a valid email address");
  if(!kid&&!(d.email||"").trim())return bad("Email is needed for payslips and notices");
  if(kid&&S.parent){if(!d.father.trim()||!d.mother.trim())return bad("Enter both parents' names");
    const upd={father:d.father.trim(),mother:d.mother.trim(),phone:ph,phone2:ph2,email:(d.email||"").trim(),addr:(d.addr||"").trim()};
    famOf(u.fam).forEach(c=>Object.assign(c,upd));Object.assign(u,upd);}
  else Object.assign(u,{phone:ph,email:d.email.trim(),addr:(d.addr||"").trim(),emName:(d.emName||"").trim(),emPhone:em});
  if(all){const t=k=>String(d[k]||"").trim();Object.assign(u,{n:t("n"),qual:t("qual"),joined:t("joined"),police:t("police")});if(t("exp"))u.exp=+t("exp");else delete u.exp;}
  audit("Updated own profile",kid?"Family":"Staff only");
  if(all&&empId!==u.id){ /* the ID is also the login: the server moves everything, then the page opens again */
    if(!(await saveNow(20000)))return bad("No connection to the school server. The employee ID was not changed.");
    try{await apiCall("POST","/api/admin/my-id",{id:empId});}catch(e){return bad("Employee ID not changed: "+e.message);}
    stopPolling();location.reload();return;
  }
  S.overlay=null;render(true);toast("Profile saved");
};

/* ---------- profile photo ---------- */
const photoKey=()=>S.role==="student"?(S.parent?"school-erp-photo-fam-"+S.user.fam:"school-erp-photo-"+S.user.id):"school-erp-photo-"+S.user.id;
function myPhoto(){
  if(!S.user)return null;
  const k=photoKey();
  if(!(k in PHOTOS)){try{PHOTOS[k]=localStorage.getItem(k)||null;}catch(e){PHOTOS[k]=null;}}
  return PHOTOS[k];
}
const PHOTOS={};
/* 22 Dec 2026: profile photo is back, kept on the server (/api/avatar) so it shows on every device; this browser keeps a copy */
const canPhoto=()=>!!S.user;
async function loadAvatar(){if(!S.user)return;const k=photoKey();
  try{const r=await apiCall("GET","/api/avatar");if(!S.user||photoKey()!==k)return;const v=r&&r.data||null;
    if(v!==myPhoto()){PHOTOS[k]=v;try{v?localStorage.setItem(k,v):localStorage.removeItem(k);}catch(e){}render(true);}}catch(e){}}
function meAv(name,cls){const p=myPhoto();return p?`<img class="${cls} hasimg" src="${p}" alt="">`:`<span class="${cls}">${ini(name)}</span>`;}
ACT.photoPick=(d,el)=>{
  const f=el.files&&el.files[0];el.value="";
  if(!f)return;
  if(!/^image\//.test(f.type)){toast("Choose a photo (JPG, PNG or HEIC from the gallery)");return;}
  if(f.size>15*1024*1024){toast("That photo is over 15 MB. Choose a smaller one.");return;}
  const url=URL.createObjectURL(f),img=new Image();
  img.onload=()=>{
    const s=Math.min(img.naturalWidth,img.naturalHeight),c=document.createElement("canvas");c.width=c.height=256;
    const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,256,256);g.drawImage(img,(img.naturalWidth-s)/2,(img.naturalHeight-s)/2,s,s,0,0,256,256);
    URL.revokeObjectURL(url);
    let data=c.toDataURL("image/jpeg",.82);if(data.length>110000)data=c.toDataURL("image/jpeg",.6);
    const k=photoKey();toast("Uploading photo…");
    apiCall("POST","/api/avatar",{data}).then(()=>{PHOTOS[k]=data;try{localStorage.setItem(k,data);}catch(e){}render(true);toast("Photo updated · it shows on all your devices");})
      .catch(e=>toast((e&&e.message)||"Couldn't upload the photo. Check the connection and try again."));
  };
  img.onerror=()=>{URL.revokeObjectURL(url);toast("Couldn't read that photo. Try a JPG or PNG.");};
  img.src=url;
};
ACT.photoRemove=()=>{const k=photoKey();apiCall("POST","/api/avatar/remove",{}).then(()=>{PHOTOS[k]=null;try{localStorage.removeItem(k);}catch(e){}render(true);toast("Photo removed");}).catch(e=>toast((e&&e.message)||"Couldn't remove the photo. Try again."));};
function photoBlock(name){
  const p=myPhoto();
  if(!canPhoto())return `<div class="bigav-wrap">${meAv(name,"bigav")}</div>`;
  return `<label class="bigav-wrap" title="Change photo">${meAv(name,"bigav")}<span class="cam" aria-hidden="true">${CAM_SVG}</span>
    <input type="file" accept="image/*" data-chg="photoPick" class="vh" aria-label="${p?"Change":"Upload"} profile photo"></label>`;
}
const CAM_SVG='<svg class="ic-cam" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.6-2.4A1.5 1.5 0 0 1 9.9 5h4.2a1.5 1.5 0 0 1 1.3.6L17 8h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8z"/><circle cx="12" cy="13" r="3.3"/></svg>';

/* =========================== saving files ===========================
   In a normal browser: a plain download. Inside a Claude artifact the
   viewer blocks that, so files go through its "downloads" capability. */
let DL=null;
const inArtifact=()=>!!(window.claude&&typeof window.claude.use==="function");
if(inArtifact()){try{window.claude.use("downloads").then(d=>{DL=d;}).catch(()=>{});}catch(e){}}
async function saveFile(name,data,mime){
  if(DL){
    try{await DL.save({filename:name,data});toast("Saved "+name);}
    catch(e){const c=e&&e.code;toast(c==="declined"?"Download cancelled":c==="rate_limited"?"A save is already open. Try again in a moment.":c==="host_unavailable"?"This app can't save files. Open the page in a browser to download.":"Couldn't save "+name+" here");}
    return;
  }
  if(inArtifact()){toast("Downloads aren't available in this view");return;}
  const blob=data instanceof Blob?data:new Blob([data],{type:mime||"application/octet-stream"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);
  toast("Downloaded "+name);
}

/* ---------- a tiny .zip writer (stored, no compression), used for .docx ---------- */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
function zipStore(files){
  const enc=new TextEncoder(),parts=[],central=[];let off=0;
  const u16=v=>[v&255,(v>>>8)&255],u32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
  files.forEach(f=>{
    const name=enc.encode(f.name),data=typeof f.data==="string"?enc.encode(f.data):f.data,crc=crc32(data);
    const head=[...u32(0x04034b50),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0)];
    parts.push(new Uint8Array(head),name,data);
    central.push(new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),name);
    off+=head.length+name.length+data.length;
  });
  const cdLen=central.reduce((a,p)=>a+p.length,0);
  const end=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(cdLen),...u32(off),...u16(0)]);
  return new Blob([...parts,...central,end],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}

/* ---------- a real Word .docx from simple paragraphs ----------
   paragraph: {t:text or [[text,{b,i}],...], b, i, size, center, indent, shade, color, tabRight, keep} ; "\t" becomes a tab */
function makeDocx(paras){
  const x=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const run=(text,o)=>{const rp=`<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Nirmala UI"/>${o.b?"<w:b/><w:bCs/>":""}${o.i?"<w:i/>":""}${o.color?`<w:color w:val="${o.color}"/>`:""}${o.size?`<w:sz w:val="${o.size*2}"/><w:szCs w:val="${o.size*2}"/>`:""}</w:rPr>`;
    return String(text).split("\t").map((seg,i)=>(i?`<w:r>${rp}<w:tab/></w:r>`:"")+(seg?`<w:r>${rp}<w:t xml:space="preserve">${x(seg)}</w:t></w:r>`:"")).join("");};
  const body=paras.map(p=>{
    const pp=`<w:pPr>${p.keep?"<w:keepNext/>":""}${p.shade?`<w:shd w:val="clear" w:color="auto" w:fill="${p.shade}"/>`:""}${p.tabRight?`<w:tabs><w:tab w:val="right" w:pos="9638"/></w:tabs>`:""}<w:spacing w:before="${p.before||0}" w:after="${p.after==null?80:p.after}"/>${p.indent?`<w:ind w:left="${p.indent}" w:hanging="${p.hang||0}"/>`:""}${p.center?'<w:jc w:val="center"/>':""}</w:pPr>`;
    const runs=Array.isArray(p.t)?p.t.map(([t,o])=>run(t,{...p,...o})).join(""):run(p.t,p);
    return `<w:p>${pp}${runs}</w:p>`;}).join("");
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zipStore([
    {name:"[Content_Types].xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`},
    {name:"_rels/.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`},
    {name:"word/document.xml",data:doc}
  ]);
}

/* ---------- PDF of an on-screen element (used where printing is blocked) ---------- */
const loadScript=src=>new Promise((ok,no)=>{if(document.querySelector(`script[src="${src}"]`)){ok();return;}const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>no(new Error("load"));document.head.appendChild(s);});
async function savePdf(el,name){
  toast("Making the PDF…");
  try{
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
  }catch(e){toast("Couldn't load the PDF maker. Check the internet connection.");return;}
  const box=document.createElement("div");
  box.style.cssText="position:fixed;left:-10000px;top:0;width:760px;background:#fff;color:#4F5E34;padding:24px";
  box.setAttribute("data-theme","light");
  const copy=el.cloneNode(true);copy.querySelectorAll(".noprint,.qp-tools,button").forEach(n=>n.remove());
  box.appendChild(copy);document.body.appendChild(box);
  try{
    const canvas=await window.html2canvas(box,{scale:2,backgroundColor:"#FFFFFF",useCORS:true});
    const {jsPDF}=window.jspdf,pdf=new jsPDF({unit:"pt",format:"a4"});
    const pw=pdf.internal.pageSize.getWidth(),ph=pdf.internal.pageSize.getHeight(),m=28,iw=pw-2*m,ih=ph-2*m;
    const pxPerPt=canvas.width/iw,slice=Math.floor(ih*pxPerPt);
    for(let y=0,first=true;y<canvas.height;y+=slice,first=false){
      const h=Math.min(slice,canvas.height-y),c=document.createElement("canvas");c.width=canvas.width;c.height=h;
      c.getContext("2d").drawImage(canvas,0,y,canvas.width,h,0,0,canvas.width,h);
      if(!first)pdf.addPage();pdf.addImage(c.toDataURL("image/jpeg",.92),"JPEG",m,m,iw,h/pxPerPt);
    }
    await saveFile(name,pdf.output("blob"),"application/pdf");
  }catch(e){toast("Couldn't make the PDF");}
  finally{box.remove();}
}
const pdfName=t=>(String(t||"document").replace(/[^\wऀ-ॿ]+/g,"-").replace(/^-|-$/g,"")||"document")+".pdf";
