/* v47 · Vidyaa Command: one box to find any page, student or staff member and get quick answers.
   Open with Ctrl+K (⌘K on a Mac), the "/" key, or the search button in the top bar.
   It only reads what this login already has, and only opens pages: it never changes a record. */
(()=>{
const RK=()=>S.role==="office"?S.okey:S.role;
const LEAD=()=>["principal","director"].includes(S.role);
const CAN={
  students:()=>["principal","director","teacher"].includes(S.role)||["hr","front","accounts","exam","pet","warden","transport","admin"].includes(S.okey),
  staff:()=>LEAD()||["hr","admin"].includes(S.okey),
  fees:()=>LEAD()||S.okey==="accounts",
  att:()=>LEAD()||S.role==="teacher"||S.okey==="hr",
  absNames:c=>LEAD()||(S.role==="teacher"&&S.user&&S.user.ct===c)};
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const menuIds=()=>{let m=[];try{m=S.role==="director"?MENUS.director:S.role==="principal"?MENUS.principal:S.role==="office"?OFFICE_ROLES[S.okey].menu:S.role==="teacher"?teacherMenu(S.user):S.parent?MENUS.parent:MENUS.student;}catch(e){}
  return [...new Set((m||[]).flatMap(([,ids])=>ids))].filter(id=>PAGES[id]);};
const txt=v=>typeof v==="function"?(()=>{try{return v();}catch(e){return "";}})():v||"";
const score=(hay,q)=>{hay=norm(hay);if(!q)return 0;if(hay===q)return 100;if(hay.startsWith(q))return 80;if(hay.includes(" "+q))return 60;if(hay.includes(q))return 40;
  const w=q.split(" ");return w.every(x=>hay.includes(x))?30:0;};
const RECENT_KEY="vv-cmd-recent";
const recent=()=>{try{return JSON.parse(localStorage.getItem(RECENT_KEY)||"[]");}catch(e){return [];}};
const remember=q=>{q=String(q||"").trim();if(!q)return;const r=[q,...recent().filter(x=>x!==q)].slice(0,5);try{localStorage.setItem(RECENT_KEY,JSON.stringify(r));}catch(e){}};

/* ---------- quick answers ---------- */
const clsOf=q=>{const m=q.match(/\b(ukg|lkg|1[0-2]|[1-9])[\s-]*([a-d])\b/i);if(!m)return null;const c=(m[1].toUpperCase())+"-"+m[2].toUpperCase();return CLASSES.includes(c)?c:null;};
function answers(raw){
  const q=norm(raw),out=[];if(!q)return out;
  const c=clsOf(raw);
  if(c&&CAN.att()&&typeof classAtt==="function"&&TODAY_REG[c]){const a=classAtt(c),ct=STAFF.find(x=>x.ct===c);
    const names=a.abs.map(id=>{const s=sById(id);return s?s.name:id;});
    out.push({t:`${cl(c)} today`,big:a.marked?a.p+"%":"Not marked",
      lines:[a.marked?`${a.pres} of ${a.tot} present · ${a.abs.length} absent${a.late?" · "+a.late+" late":""}`:"The register isn't marked yet",
        ct?"Class teacher: "+ct.n:"",a.marked&&a.abs.length&&CAN.absNames(c)?"Absent: "+names.join(", "):""].filter(Boolean),
      go:menuIds().includes("attendance")?"attendance":menuIds().includes("dash")?"dash":null});}
  if(/\b(absent|absentees|absence)\b/.test(q)&&!c&&LEAD()&&typeof todayStats==="function"){const t=todayStats();
    const worst=CLASSES.filter(x=>TODAY_REG[x]&&TODAY_REG[x].marked).map(x=>({x,a:classAtt(x)})).sort((p,r)=>r.a.abs.length-p.a.abs.length).slice(0,4).filter(z=>z.a.abs.length);
    out.push({t:"Absent today",big:String(t.abs),lines:[`${t.p}% present in marked classes · parents told`,worst.length?"Most absent: "+worst.map(z=>`${z.x} (${z.a.abs.length})`).join(", "):"",t.unmarked.length?"Not marked: "+t.unmarked.join(", "):""].filter(Boolean),go:"dash"});}
  if(/\b(away|leave|late|staff absent|teachers? absent|who is out)\b/.test(q)&&(LEAD()||S.okey==="hr")){const L=Object.entries(STAFF_TODAY||{}).map(([id,x])=>{const s=stf(id);return s?`${s.n}: ${x.state.toLowerCase()}${x.why?" ("+x.why+")":""}`:"";}).filter(Boolean);
    out.push({t:"Staff away or late today",big:String(L.length),lines:L.length?L:["Everyone is in"],go:menuIds().includes("staff")?"staff":null});}
  if(/\b(approv|pending|waiting|decide|decision)/.test(q)){const mine=APPROVALS.filter(a=>typeof canAct==="function"&&canAct(a));
    if(mine.length||LEAD())out.push({t:"Waiting for you",big:String(mine.length),lines:mine.slice(0,4).map(a=>a.title).concat(mine.length>4?["and "+(mine.length-4)+" more"]:[]),go:S.role==="director"?"dirapprovals":menuIds().includes("approvals")?"approvals":null});}
  if(/\b(fee|fees|due|dues|balance|paid)\b/.test(q)&&CAN.fees()){const rest=q.replace(/\b(fee|fees|due|dues|balance|paid|of|for)\b/g," ").trim();
    const hits=rest.length>=2?STUDENTS.filter(s=>norm(s.name+" "+s.id).includes(rest)).slice(0,3):[];
    hits.forEach(s=>{const f=feeOf(s),bal=Math.max(0,(f.total||0)-(f.paid||0)),arr=typeof arrearsTotal==="function"?arrearsTotal(s):0;
      out.push({t:`Fees · ${s.name} (${s.cls})`,big:bal?inr(bal)+" due":"Paid up",lines:[`Paid ${inr(f.paid||0)} of ${inr(f.total||0)} this year`,arr?"Arrears: "+inr(arr):""].filter(Boolean),stu:s.id});});
    if(!hits.length&&!rest&&LEAD()){const st=STUDENTS,b=sum(st.map(s=>feeOf(s).total||0)),p=sum(st.map(s=>feeOf(s).paid||0));out.push({t:"Fees this year",big:pct(p,b)+"%",lines:[`${lakh(p)} collected of ${lakh(b)}`,`${lakh(b-p)} still to come in`],go:"fees"});}}
  if(/\b(strength|how many students|students count|total students)\b/.test(q)&&(LEAD()||S.okey==="hr"||S.okey==="front"))
    out.push({t:"Students",big:String(STUDENTS.length),lines:[`${CLASSES.length} classes`,`${STUDENTS.filter(s=>s.gender==="M").length} boys · ${STUDENTS.filter(s=>s.gender==="F").length} girls`]});
  return out;
}

/* ---------- search ---------- */
function search(raw){
  const q=norm(raw),R=[];
  const ids=menuIds();
  ids.forEach(id=>{const p=PAGES[id],sc=Math.max(score(p.name,q),score(txt(p.title),q)*.8,score(txt(p.sub),q)*.5);if(!q||sc>0)R.push({k:"page",id,t:p.name,s:txt(p.title)!==p.name?txt(p.title):"",icon:p.icon,sc:q?sc:0});});
  if(q.length>=2&&CAN.students())STUDENTS.forEach(s=>{const sc=Math.max(score(s.name,q),score(s.id,q),score(s.father||"",q)*.6,score(s.cls,q)*.5);if(sc>0)R.push({k:"stu",id:s.id,t:s.name,s:`${s.cls} · roll ${s.roll} · ${s.id}`,sc:sc+5});});
  if(q.length>=2&&CAN.staff())[...TEACHERS,...(OFFICE||[])].forEach(s=>{const sc=Math.max(score(s.n,q),score(s.id,q),score((s.subs||[]).join(" "),q)*.6);if(sc>0)R.push({k:"staff",id:s.id,t:s.n,s:`${s.id} · ${(s.subs||[]).join(", ")||(OFFICE_ROLES[s.okey]||{}).t||"Staff"}${s.ct?" · class teacher "+s.ct:""}`,sc:sc+4});});
  R.sort((a,b)=>b.sc-a.sc);
  const by=k=>R.filter(r=>r.k===k);
  return {pages:q?by("page").slice(0,6):by("page").slice(0,8),stu:by("stu").slice(0,6),staff:by("staff").slice(0,5)};
}
const EXAMPLES=()=>[LEAD()||S.role==="teacher"?"6-A attendance":"",LEAD()?"who is absent today":"",LEAD()||S.okey==="hr"?"staff away":"",CAN.fees()?"fees Karan":"","approvals",CAN.students()?"find a student by name":""].filter(Boolean);

/* ---------- the box ---------- */
let box=null,items=[],ix=0;
function open(){if(!S.user||box)return;
  box=document.createElement("div");box.className="vc-back";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label","Vidyaa Command");
  box.innerHTML=`<div class="vc"><div class="vc-in"><span class="vc-logo" aria-hidden="true">⌕</span><input id="vc-q" type="text" autocomplete="off" spellcheck="false" placeholder="Search pages, students, staff… or ask “6-A attendance”" aria-label="Search or ask" aria-controls="vc-list" aria-autocomplete="list"><kbd>Esc</kbd></div><div class="vc-list" id="vc-list" role="listbox"></div><div class="vc-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Ctrl</kbd><kbd>K</kbd> anytime</span><b>Vidyaa Command</b></div></div>`;
  document.body.appendChild(box);
  box.addEventListener("mousedown",e=>{if(e.target===box)close();});
  const inp=box.querySelector("#vc-q");inp.addEventListener("input",()=>draw(inp.value));
  inp.addEventListener("keydown",e=>{
    if(e.key==="ArrowDown"){e.preventDefault();move(1);}else if(e.key==="ArrowUp"){e.preventDefault();move(-1);}
    else if(e.key==="Enter"){e.preventDefault();const it=items[ix];if(it)pick(it,inp.value);}
    else if(e.key==="Escape"){e.preventDefault();close();}});
  box.addEventListener("click",e=>{const b=e.target.closest("[data-vc]");if(!b)return;const it=items[+b.dataset.vc];if(it)pick(it,inp.value);const ex=e.target.closest("[data-ex]");if(ex){inp.value=ex.dataset.ex;draw(inp.value);inp.focus();}});
  draw("");setTimeout(()=>inp.focus(),10);}
function close(){if(box){box.remove();box=null;}}
function move(d){if(!items.length)return;ix=(ix+d+items.length)%items.length;mark();}
function mark(){box.querySelectorAll("[data-vc]").forEach(el=>{const on=+el.dataset.vc===ix;el.classList.toggle("on",on);el.setAttribute("aria-selected",on);if(on)el.scrollIntoView({block:"nearest"});});}
function draw(raw){
  const A=answers(raw),F=search(raw),list=box.querySelector("#vc-list");items=[];ix=0;
  const row=(it,inner)=>{items.push(it);return `<button type="button" class="vc-row" role="option" data-vc="${items.length-1}">${inner}</button>`;};
  let h="";
  if(A.length)h+=`<div class="vc-g">Answer</div>`+A.map(a=>{const it={k:"ans",go:a.go,stu:a.stu};
    const inner=`<span class="vc-ans"><span class="vc-at">${esc(a.t)}</span><span class="vc-big">${esc(a.big)}</span>${a.lines.map(l=>`<span class="vc-al">${esc(l)}</span>`).join("")}${a.go||a.stu?`<span class="vc-hint">Enter to open ›</span>`:""}</span>`;
    return a.go||a.stu?row(it,inner):`<div class="vc-row static">${inner}</div>`;}).join("");
  if(F.stu.length)h+=`<div class="vc-g">Students</div>`+F.stu.map(r=>row(r,`<span class="vc-av">${esc(ini(r.t))}</span><span class="vc-tx"><b>${esc(r.t)}</b><small>${esc(r.s)}</small></span>`)).join("");
  if(F.staff.length)h+=`<div class="vc-g">Staff</div>`+F.staff.map(r=>row(r,`<span class="vc-av st">${esc(ini(r.t))}</span><span class="vc-tx"><b>${esc(r.t)}</b><small>${esc(r.s)}</small></span>`)).join("");
  if(F.pages.length)h+=`<div class="vc-g">${raw.trim()?"Pages":"Go to"}</div>`+F.pages.map(r=>row(r,`<span class="vc-ic">${typeof svg==="function"?svg(r.icon):""}</span><span class="vc-tx"><b>${esc(r.t)}</b>${r.s?`<small>${esc(r.s)}</small>`:""}</span>${r.id===S.page?`<span class="vc-here">here</span>`:""}`)).join("");
  if(!raw.trim()){const rc=recent();h=`${rc.length?`<div class="vc-g">Recent</div><div class="vc-chips">${rc.map(x=>`<button type="button" class="vc-chip" data-ex="${esc(x)}">${esc(x)}</button>`).join("")}</div>`:""}<div class="vc-g">Try</div><div class="vc-chips">${EXAMPLES().map(x=>`<button type="button" class="vc-chip" data-ex="${esc(x)}">${esc(x)}</button>`).join("")}</div>`+h;}
  if(!h||(!items.length&&raw.trim()&&!A.length))h+=`<div class="vc-empty">No match for “${esc(raw)}”. Try a page name, a student's name, or “6-A attendance”.</div>`;
  list.innerHTML=h;mark();}
function pick(it,raw){remember(raw);close();
  if(it.k==="page"||(it.k==="ans"&&it.go&&!it.stu)){go(it.id||it.go);render();return;}
  if(it.k==="stu"||it.stu){const id=it.id||it.stu;if(typeof openStudent==="function"&&CAN.students())openStudent(id);return;}
  if(it.k==="staff"){if(menuIds().includes("staff")){S.ui.sfq=it.t;go("staff");render();}toast(it.t+" · "+it.s);}}
window.vvCommand=open;

/* keys: Ctrl+K / ⌘K anywhere, "/" when not typing */
document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==="k"){if(!S.user)return;e.preventDefault();box?close():open();return;}
  if(e.key==="/"&&!box&&S.user&&!S.overlay){const t=e.target;if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;e.preventDefault();open();}});

/* the button in the top bar (laptop) and the phone header */
const btnHTML=`<button type="button" class="vc-btn" data-act="vcOpen" aria-label="Search or ask (Ctrl+K)"><span aria-hidden="true">⌕</span><span class="vc-bt">Search or ask…</span><kbd>Ctrl K</kbd></button>`;
ACT.vcOpen=()=>open();if(typeof READ_ACTS!=="undefined")READ_ACTS.add("vcOpen");
const r0=render;render=function(){const out=r0.apply(this,arguments);try{
  if(S.user){const tb=document.querySelector(".topbar");if(tb&&!tb.querySelector(".vc-btn")){const sp=tb.querySelector(".sp");if(sp)sp.insertAdjacentHTML("afterend",btnHTML);}
    const mt=document.querySelector(".mtheme");if(mt&&!mt.parentNode.querySelector(".vc-btn"))mt.insertAdjacentHTML("beforebegin",btnHTML.replace('class="vc-btn"','class="vc-btn m"'));}}catch(e){}
  return out;};
})();
