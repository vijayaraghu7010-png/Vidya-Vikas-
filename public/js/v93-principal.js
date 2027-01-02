"use strict";
/* v93 · principal requests (23 Dec 2026)
   1. "Absent list" opens a pop-up with the class's absent students (the card under the table is gone).
   2. New admissions: a name list; "Details" opens the complete record in a pop-up.
   3. Teaching plans: the principal makes a week's plan for a class and subject in one screen.
   4. Training hours removed everywhere. (Board filter and no semester: v60/v61.) */
(function(){
const bName=c=>boardOf(c)==="CBSE"?"CBSE":"State board";
const val=v=>v==null||v===""||v==="—"?"":String(v);
const telA=p=>p?`<a href="tel:${esc(String(p).replace(/[^\d+]/g,""))}">${esc(p)}</a>`:"—";

/* ===================== 1 · absent list as a pop-up ===================== */
function absentModal(c){
  const a=typeof classAtt==="function"?classAtt(c):null;const L=(a&&a.abs||[]).map(id=>sById(id)).filter(Boolean).sort((x,y)=>(x.roll||0)-(y.roll||0));
  return modalFrame(`Absent today · ${esc(cl(c))}`,L.length?`<p class="sub" style="margin:0 0 8px">${L.length} of ${a.tot} students absent${a.at?" · marked "+esc(a.at):""}</p>
    <div class="ab-list">${L.map(s=>`<div class="ab-row"><span class="ab-roll">${esc(s.roll)}</span><div class="grow"><b>${esc(s.name)}</b><div class="sub">${esc(s.id)} · parent ${esc(s.father||s.mother||"—")}</div></div><div class="ab-tel">${telA(s.phone)}</div></div>`).join("")}</div>`
    :`<p class="sub">No one is absent in ${esc(cl(c))} today.</p>`,{actions:`<button class="btn primary" data-act="closeModal">Close</button>`});}
ACT.absPop=d=>{S.ui.datc="";openModal(()=>absentModal(d.c));};
READ_ACTS.add("absPop");
/* every "Absent list" button (Attendance and the principal's home) opens the pop-up instead of the card */
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest('[data-ui^="datc:"]');if(!b)return;
  const c=b.dataset.ui.slice(5);if(!c)return;e.preventDefault();e.stopImmediatePropagation();ACT.absPop({c});},true);

/* ===================== 2 · new admissions: list + details ===================== */
const SECTIONS_OF=s=>{
  const bd=bName(s.cls);
  const doc=s.docs||{},need=(typeof SENIOR==="function"&&SENIOR(s.cls)?[["aadhaar","Aadhaar"],["birth","Birth certificate"],["mark10","Class 10 mark sheet"]]:[["aadhaar","Aadhaar"],["birth","Birth certificate"]]);
  const aad=val(s.aadhaar)?"XXXX-XXXX-"+String(s.aadhaar).replace(/\D/g,"").slice(-4):"";
  return [
    ["Student",[["Name",s.name],["Admission no.",s.id],["Class",cl(s.cls)+" · roll "+s.roll],["Board",bd],["Group",s.group],["Gender",s.gender==="M"?"Boy":s.gender==="F"?"Girl":s.gender],["Date of birth",s.dob],["Blood group",s.blood],["Aadhaar",aad],["EMIS no.",s.emis],["Mother tongue",s.lang],["Religion",s.religion],["Community",s.community],["Caste",s.caste],["House",s.house],["Joined",s.joined],["RTE seat",s.rte?"Yes":""],["Identification marks",[s.idm1,s.idm2].filter(val).join("; ")]]],
    ["Parents",[["Father",s.father],["Father's qualification",s.fQual],["Father's work",s.fJob],["Mother",s.mother],["Mother's qualification",s.mQual],["Mother's work",s.mJob],["Phone",telA(s.phone)],["Second phone",s.phone2&&s.phone2!==s.phone?telA(s.phone2):""],["Email",s.email],["Address",s.addr]]],
    ["School travel and stay",[["Bus",s.route?("Bus "+s.route+(s.stop?" · "+s.stop:"")):"Bus not chosen yet"],["Hostel",s.hostel?"Yes":"No"],["Pick-up persons",(s.pickup||[]).map(p=>`${esc(p.name)} (${esc(p.rel)})${p.phone?" · "+esc(p.phone):""}`).join("<br>")]]],
    ["Earlier school",[["School",s.prevSchool],["Marks",s.prevMax?`${s.prevMarks} / ${s.prevMax}`:""]]],
    ["Documents",need.map(([k,l])=>[l,doc[k]?"✓ Received":"Missing"])]
  ];};
const HTML_KEYS=new Set(["Phone","Second phone","Pick-up persons"]);
function stuModal(id){const s=sById(id);if(!s)return "";
  const secs=SECTIONS_OF(s).map(([h,rows])=>{const r=rows.filter(Boolean).filter(([,v])=>val(v));if(!r.length)return "";
    return `<section class="sd-sec"><h3>${h}</h3><dl>${r.map(([k,v])=>`<div><dt>${k}</dt><dd>${HTML_KEYS.has(k)?v:esc(v)}</dd></div>`).join("")}</dl></section>`;}).join("");
  return modalFrame(esc(s.name),`<div class="sd">${secs}</div>`,{actions:`<button class="btn primary" data-act="closeModal">Close</button>`});}
ACT.stuPop=d=>openModal(()=>stuModal(d.id));
READ_ACTS.add("stuPop");
if(PAGES.admissions){const v=PAGES.admissions.view;PAGES.admissions.view=function(){let h=v.apply(this,arguments);if(S.role!=="principal")return h;
  /* the cards become one line each with a Details button */
  const ids=[...h.matchAll(/<article class="v62-stu" data-student="([^"]+)"/g)].map(m=>m[1]);if(!ids.length)return h;
  const rows=ids.map((id,i)=>{const s=sById(id);if(!s)return "";return `<div class="na-row"><span class="na-n">${i+1}</span><div class="grow"><b>${esc(s.name)}</b><div class="sub">${esc(s.id)} · ${esc(cl(s.cls))} · roll ${esc(s.roll)} · ${bName(s.cls)}${s.joined?" · joined "+esc(s.joined):""}</div></div><button type="button" class="btn sm" data-act="stuPop" data-id="${esc(s.id)}">Details</button></div>`;}).join("");
  return h.replace(/<div class="v62-stus">[\s\S]*<\/article><\/div>/,`<div class="na-list">${rows}</div>`).replace("open a card for the full record","tap Details for the full record");};}

/* ===================== 3 · teaching plans made by the principal ===================== */
if(PAGES.syllabus){
  const v=PAGES.syllabus.view;
  const weekRows=(c,s)=>{const out=[];DAYS.forEach(d=>PIDS.forEach(p=>{const x=GRID[c]&&GRID[c][d]&&GRID[c][d][p];if(x&&x.sub===s)out.push({d,p,t:x.t||teacherFor(c,s)});}));return out;};
  const keyOf=(t,d,p)=>t+"|"+DAY_DATE[d]+"|"+p;
  function maker(){
    const cls=CLASSES.slice().sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
    const c=cls.includes(S.ui.lpC)?S.ui.lpC:cls[0],subs=(SUBJECTS[c]||[]),s=subs.includes(S.ui.lpS)?S.ui.lpS:subs[0];
    const i=sylInfo(c,s),rows=weekRows(c,s),tid=(rows.find(r=>r.t)||{}).t||teacherFor(c,s);
    const chOpts=n=>i.chapters.map((x,ix)=>`<option value="${ix}"${ix===n?" selected":""}>${ix+1}. ${esc(x)}${ix<i.done?" (finished)":""}</option>`).join("");
    const next=Math.min(i.done,Math.max(0,i.total-1));
    const list=rows.length?`<div class="lpm-rows">${rows.map(r=>{const t=r.t||tid,P=LESSON_PLANS[keyOf(t,r.d,r.p)],done=P&&P.status&&P.status!=="planned";
        return `<div class="lpm-row${done?" done":""}" data-k="${esc(keyOf(t,r.d,r.p))}" data-t="${esc(t)}" data-d="${r.d}" data-p="${r.p}">
          <div class="lpm-when"><b>${r.d} ${isoShort(DAY_DATE[r.d])}</b><small>Period ${esc(r.p)}${r.d===TODAY.day?" · today":""}</small></div>
          ${done?`<div class="grow sub">${esc(P.chName||"")} · ${P.status==="taught"?"taught":P.status==="partly"?"half done":"not taught"} (marked by the teacher)</div>`
          :`<select class="lpm-ch" aria-label="Chapter for ${r.d} period ${esc(r.p)}">${chOpts(P&&P.ch!=null?P.ch:next)}</select>
            <input class="lpm-topic" type="text" maxlength="120" placeholder="Topic (optional)" value="${esc(P&&P.topic||"")}" aria-label="Topic for ${r.d} period ${esc(r.p)}">`}</div>`;}).join("")}</div>`
      :`<p class="sub">${esc(s)} has no period for ${esc(cl(c))} in this week's timetable.</p>`;
    return block("Make a teaching plan",card(`<div class="formgrid lpm-pick">
        <div class="field"><label for="lpm-c">Class</label><select id="lpm-c" data-set="lpC">${opts(cls.map(x=>[x,cl(x)]),c)}</select></div>
        <div class="field"><label for="lpm-s">Subject</label><select id="lpm-s" data-set="lpS">${opts(subs.map(x=>[x,x]),s)}</select></div>
        <div class="field"><span class="flabel">Teacher</span><b class="lpm-t">${tid?esc(nameOf(tid)):"—"}</b></div></div>
      <p class="sub" style="margin:6px 0 10px">${i.total?`Syllabus: ${i.done} of ${i.total} chapters finished. Each period starts at the next chapter; change any you like.`:"No chapter list for this subject yet (Chapter lists tab)."}</p>
      ${list}
      ${rows.length&&i.total?`<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn" data-act="lpmSpread">Spread over the chapters</button><button type="button" class="btn primary" data-act="lpmSave" data-c="${esc(c)}" data-s="${esc(s)}">Save plan for the week</button></div>`:""}`),"the teacher sees it in their day schedule");}
  PAGES.syllabus.view=function(){let h=v.apply(this,arguments);if(S.role!=="principal"||tab("syt","track")!=="plans"||!CLASSES.length)return h;
    /* the maker goes above the day's summary */
    const i=h.indexOf('<div class="row">');return i<0?h+maker():h.slice(0,i)+maker()+h.slice(i);};
  /* one chapter after another: two periods each, from the next unfinished chapter */
  ACT.lpmSpread=()=>{const sel=[...document.querySelectorAll(".lpm-ch")];if(!sel.length)return;const max=sel[0].options.length-1;let ch=+sel[0].value;
    sel.forEach((x,i)=>{x.value=String(Math.min(max,ch+Math.floor(i/2)));});toast("Two periods for each chapter · change any you like");};
  ACT.lpmSave=d=>{const rows=[...document.querySelectorAll(".lpm-row:not(.done)")];if(!rows.length)return;
    const i=sylInfo(d.c,d.s);let n=0;
    rows.forEach(r=>{const ch=+r.querySelector(".lpm-ch").value,topic=r.querySelector(".lpm-topic").value.trim(),k=r.dataset.k,old=LESSON_PLANS[k]||{};
      LESSON_PLANS[k]={...old,by:r.dataset.t,date:DAY_DATE[r.dataset.d],day:r.dataset.d,p:r.dataset.p,cls:d.c,sub:d.s,ch,chName:i.chapters[ch]||"",topic,
        obj:old.obj||"",method:old.method||"",how:old.how||"",aids:old.aids||"",hw:old.hw||"",status:"planned",finish:false,note:old.note||"",auto:false,setBy:"principal",at:"Today "+now()};n++;});
    audit(`Teaching plan for ${d.c} ${d.s}: ${n} period${n>1?"s":""} this week`,"Staff only");
    const t=(rows[0]&&rows[0].dataset.t)||teacherFor(d.c,d.s);if(t&&typeof message==="function")message(tname(t),`The principal set your teaching plan for ${d.c} ${d.s} this week (${n} period${n>1?"s":""}). See it in your day schedule.`,"App","staffwork");
    toast(`Saved · ${n} period${n>1?"s":""} planned for ${d.c} ${d.s}`);render(true);};
}

/* ===================== 4 · no training hours ===================== */
if(PAGES.staff){const v=PAGES.staff.view;PAGES.staff.view=function(){if(S.ui.sftab==="training")S.ui.sftab="records";
  return v.apply(this,arguments).replace(/<button[^>]*data-ui="sftab:training"[^>]*>[^<]*<\/button>/g,"");};}
})();
