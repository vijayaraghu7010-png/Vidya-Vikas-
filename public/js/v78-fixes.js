"use strict";
/* v78 · fixes asked for on 21 Dec 2026
   1. Take attendance: see a past day (view only), from a date box.
   2. After a leave is approved or rejected, go back to the dashboard (the next request no longer slides under the finger).
   3. Principal dashboard: every card is live (numbers count up when they change, refresh every 30 s, every card opens its page).
   4. No date box anywhere accepts a 5- or 6-digit year.
   5. My class: no "Student feedback" tab.
   6. Faculty "Exam timetable" becomes "Exam hall duty" (only the halls Exam work gives them). */
(function(){
const isP=()=>S.role==="principal";
const pad=n=>String(n).padStart(2,"0");
const iso=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const appToday=()=>{try{const m=/(\d{1,2}) ([A-Za-z]+) (\d{4})/.exec((typeof TODAY==="object"&&TODAY.long)||"");if(m){const d=new Date(m[1]+" "+m[2]+" "+m[3]);if(!isNaN(d))return d;}}catch(e){}return new Date();};
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];

/* ---------- 1 · attendance of a past day, view only ---------- */
if(PAGES.tattend){
  const ov=PAGES.tattend.view;
  PAGES.tattend.view=function(){
    const mine=typeof attClasses==="function"?attClasses():[];
    const c=mine.includes(S.ui.tac)?S.ui.tac:mine[0];
    const t=appToday(),y=new Date(t);y.setDate(t.getDate()-1);
    const max=iso(y),min="2026-06-01",pick=S.ui.attPast&&S.ui.attPast>=min&&S.ui.attPast<=max?S.ui.attPast:"";
    const bar=c?`<div class="at-past"><div><b>${pick?"Past day · view only":"See a past day"}</b><span>${pick?"Registers of past days can't be changed here.":"Pick a date to see who was present. It is view only."}</span></div>
      <label class="at-past-d"><span class="vh">Date</span><input type="date" id="at-past" min="${min}" max="${max}" value="${pick}" data-chg="attPastSet" aria-label="See attendance of a past day"></label>
      ${pick?`<button type="button" class="btn" data-act="attPastClear">Back to today</button>`:""}</div>`:"";
    if(!pick||!c)return bar+ov.apply(this,arguments);
    return bar+pastView(c,pick);
  };
}
function pastView(c,day){
  const d=new Date(day+"T00:00:00"),Y=d.getFullYear(),M=d.getMonth(),D=d.getDate();
  const list=STUDENTS.filter(s=>s.cls===c).sort((a,b)=>(a.roll||0)-(b.roll||0));
  const W={p:"Present",a:"Absent",l:"Late"};
  let hol=list.length>0&&d.getDay()===0;const rows=list.map(s=>{const m=(typeof window.vvMonthDays==="function"&&window.vvMonthDays(s,Y,M))||[];const x=(m.find(q=>q.d===D)||{}).v;if(x!=="h")hol=false;return {s,v:x,half:(m.find(q=>q.d===D)||{}).half};});
  const label=`${D} ${MONTHS[M]} ${Y}`;
  if(!list.length)return note("No students",`${esc(cl(c))} has no students.`,"blue");
  if(hol)return note("School holiday",`${esc(label)} was a holiday for ${esc(cl(c))}. No register was taken.`,"blue");
  const n=k=>rows.filter(r=>r.v===k).length,p=n("p"),a=n("a"),l=n("l"),tot=p+a+l;
  if(!tot)return note("No register for this day",`No attendance was recorded for ${esc(cl(c))} on ${esc(label)}.`,"amber");
  return `<div class="at-past-sum"><div><b>${esc(cl(c))}</b><span>${esc(label)}</span></div>
      <div class="at-k"><b>${p}</b><span>Present</span></div><div class="at-k bad"><b>${a}</b><span>Absent</span></div><div class="at-k"><b>${l}</b><span>Late</span></div><div class="at-k"><b>${Math.round((p+l)*1000/tot)/10}%</b><span>Attendance</span></div></div>
    ${table(["Roll","Student","Attendance"],rows.map(r=>`<tr><td class="num">${r.s.roll||""}</td><td><b>${esc(r.s.name)}</b></td><td class="at-v ${r.v||""}">${r.half?"Half day":W[r.v]||"Not recorded"}</td></tr>`),520)}`;
}
ACT.attPastSet=(d,el)=>{const v=String(el.value||"");if(v&&!/^\d{4}-\d{2}-\d{2}$/.test(v)){toast("Choose a date from the calendar");return;}
  if(v&&(v<el.min||v>el.max)){toast("Choose a day from "+el.min.split("-").reverse().join("-")+" to yesterday");el.value=S.ui.attPast||"";return;}
  S.ui.attPast=v;render(true);};
ACT.attPastClear=()=>{S.ui.attPast="";render(true);};
READ_ACTS.add("attPastSet");READ_ACTS.add("attPastClear");

/* ---------- 2 · a leave decided: back to the dashboard ---------- */
const LEAVEY=a=>a&&(a.type==="leave"||a.type==="handover"||/leave/i.test(String(a.title||""))||/leave/i.test(String(a.type||"")));
let guardUntil=0;
{const od=decide;decide=function(id,ok){
  if(Date.now()<guardUntil)return;   /* a second tap right after a decision lands on nothing */
  const a=APPROVALS.find(x=>x.id===id),before=a?a.status+"|"+a.step:"";
  const r=od.apply(this,arguments);
  if(a&&a.status+"|"+a.step!==before){
    guardUntil=Date.now()+700;
    if(LEAVEY(a)&&isP()){S.ui.pcv="";if(S.overlay)S.overlay=null;go("dash");const w=document.getElementById("work");if(w)w.scrollTop=0;scrollTo(0,0);}
  }
  return r;};}

/* ---------- 3 · principal dashboard: live cards ---------- */
const prev={};
function liveDash(){
  if(!isP()||S.page!=="dash")return;
  const pc=document.querySelector(".pad .pc");if(!pc)return;
  /* numbers: count up when they change */
  pc.querySelectorAll(".pc-hstats b,.pc-count,.pc-ringv b").forEach((el,i)=>{
    const txt=el.firstChild&&el.firstChild.nodeType===3?el.firstChild.nodeValue:el.textContent;
    const m=/^(\d+(?:\.\d+)?)(%?)$/.exec(String(txt).trim());const key=(el.closest("[data-go],[id],section")||{}).id+"|"+i;
    if(!m){prev[key]=txt;return;}
    const to=+m[1],from=prev[key]!=null&&/^\d/.test(prev[key])?parseFloat(prev[key]):null;prev[key]=txt;
    if(from===null||from===to)return;
    const host=el.closest("button,section,.pc-ringw");if(host){host.classList.remove("pc-bump");void host.offsetWidth;host.classList.add("pc-bump");}
    const dec=m[1].includes(".")?1:0,t0=performance.now(),node=el.firstChild&&el.firstChild.nodeType===3?el.firstChild:el;
    const step=now=>{const k=Math.min(1,(now-t0)/600),v=from+(to-from)*(1-Math.pow(1-k,3));const s=v.toFixed(dec)+m[2];if(node.nodeType===3)node.nodeValue=s;else node.textContent=s;if(k<1)requestAnimationFrame(step);};
    requestAnimationFrame(step);
  });
  /* every card opens its page */
  const LINK={"pc-ch":["attendance","Attendance"],"pc-th":["attendance","Attendance"],"pc-sh":["staff","Staff"],"pc-uh":[PAGES.pmeet?"pmeet":"circulars","Open"]};
  Object.entries(LINK).forEach(([id,[pg,lab]])=>{const h=document.getElementById(id);if(!h||!PAGES[pg])return;const sec=h.closest(".pc-card");if(!sec||sec.querySelector(".pc-open"))return;
    sec.classList.add("pc-live");const b=document.createElement("button");b.type="button";b.className="btn sm pc-open";b.dataset.go=pg;b.textContent=lab+" ›";
    const hd=h.parentElement;hd.appendChild(b);});
  pc.querySelectorAll(".pc-card").forEach(s=>s.classList.add("pc-live"));
  const st=document.querySelector(".pc-hero .pc-eyebrow");if(st&&!st.querySelector(".pc-livedot"))st.insertAdjacentHTML("afterbegin",'<i class="pc-livedot" aria-hidden="true"></i>');
}
{const or=render;render=function(){const r=or.apply(this,arguments);try{liveDash();}catch(e){}try{dateLimits();}catch(e){}return r;};}
/* refresh the dashboard every 30 seconds (clock, periods, counts), unless the principal is typing or a window is open */
setInterval(()=>{if(!isP()||S.page!=="dash"||S.overlay||document.hidden)return;const a=document.activeElement;if(a&&a.matches&&a.matches("input,textarea,select"))return;render(true);},30000);

/* ---------- 4 · date boxes: a year has 4 digits ---------- */
function dateLimits(){
  document.querySelectorAll('input[type="date"]').forEach(el=>{
    if(!el.max)el.max="2099-12-31";if(!el.min)el.min="2000-01-01";
    if(!el.dataset.vvd){el.dataset.vvd="1";el.addEventListener("input",()=>{const v=el.value;if(v&&!/^\d{4}-/.test(v)){el.value="";toast("Use a 4-digit year");}});}
  });
}
document.addEventListener("submit",e=>{const f=e.target;if(!f||!f.querySelectorAll)return;
  for(const el of f.querySelectorAll('input[type="date"]')){const v=el.value;if(!v)continue;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||(el.min&&v<el.min)||(el.max&&v>el.max)){e.preventDefault();e.stopImmediatePropagation();el.focus();
      toast("Check the date: "+(el.min&&el.max?"choose one from "+el.min.split("-").reverse().join("-")+" to "+el.max.split("-").reverse().join("-"):"use the calendar"));return;}}},true);

/* ---------- 5 · My class: no student feedback tab ---------- */
if(PAGES.tclass){const ov=PAGES.tclass.view;PAGES.tclass.view=function(){if(S.ui.tctab==="feedback")S.ui.tctab="list";return ov.apply(this,arguments).replace(/<button[^>]*data-ui="tctab:feedback"[^>]*>[\s\S]*?<\/button>/g,"");};}
if(ACT.fbEdit)ACT.fbEdit=()=>{};

/* ---------- 6 · faculty: exam hall duty (from Exam work) ---------- */
if(PAGES.texamtt){PAGES.texamtt.name="Exam hall duty";PAGES.texamtt.title="Exam hall duty";PAGES.texamtt.sub="The exam halls Exam work has given you to watch.";}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.texamtt="Hall duty";
})();
