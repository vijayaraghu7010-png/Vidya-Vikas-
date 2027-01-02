/* v54 · Student assessment record (cumulative record sheet) for the class in-charge
   One printable sheet per student, laid out like the school's paper record book, with the photo at the top right.
   Most of it fills itself: admission details (STUDENTS), monthly attendance, every exam's marks, sports
   achievements and teams. The class teacher adds what the admission record doesn't have, the health
   observation, activities and the remark. Their part is kept in ASSESS[sid].
   Who: the class teacher (own class), the principal and the director (any class; the director only reads). */
(function(){
const REG=window.REG_LISTS||{COMMUNITIES:[],RELIGIONS:[],LANGS:[]};
const isCT=()=>S.role==="teacher"&&!!(S.user&&S.user.ct);
const isHead=()=>S.role==="principal"||S.role==="director";
const canEdit=()=>isCT()||S.role==="principal";
const A=sid=>ASSESS[sid]||{};
const val=v=>v!=null&&String(v).trim()!==""&&!/^(—|-|not collected)$/i.test(String(v).trim());
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};

/* the record's fields: k = key, l = label, from = "adm" (admission record first, the class teacher fills only when it is empty) or "ct" (the class teacher's) */
const REGF=[["emis","EMIS number","adm"],["community","Community","adm",()=>REG.COMMUNITIES],["caste","Caste","adm"],["religion","Religion","adm",()=>REG.RELIGIONS],["lang","Mother tongue","adm",()=>REG.LANGS],
  ["fQual","Father's qualification","adm"],["fJob","Father's occupation","adm"],["mQual","Mother's qualification","adm"],["mJob","Mother's occupation","adm"],["idm1","Identification mark 1","adm"],["idm2","Identification mark 2","adm"]];
const get=(s,k)=>val(s[k])?{v:s[k],src:"adm"}:val(A(s.id)[k])?{v:A(s.id)[k],src:"ct"}:{v:"",src:""};
const NEED=["emis","community","caste","lang","fQual","mQual","idm1","height","weight","remark"];
const doneOf=s=>NEED.filter(k=>k==="height"||k==="weight"||k==="remark"?val(A(s.id)[k]):get(s,k).v).length;
const pctDone=s=>Math.round(doneOf(s)*100/NEED.length);

/* ---------- attendance by month (June to April) ---------- */
const MONTHS=[[2026,5],[2026,6],[2026,7],[2026,8],[2026,9],[2026,10],[2026,11],[2027,0],[2027,1],[2027,2],[2027,3]];
const MN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
/* the registers the school really took: past days from ATT_LOG, today from today's registers. A day without a register is left out. */
function monthDays(st,y,m){
  const ym=y+"-"+String(m+1).padStart(2,"0");if(ym>todayISO.slice(0,7))return null;
  const n=new Date(y,m+1,0).getDate(),out=[];
  for(let d=1;d<=n;d++){const iso=ym+"-"+String(d).padStart(2,"0");
    if(iso>todayISO){out.push({d,v:"f"});continue;}
    const r=iso===todayISO?todayRec(st):attDay(st.id,iso);
    if(r)out.push({d,...r});else if(new Date(y,m,d).getDay()===0)out.push({d,v:"h"});}
  return out;
}
function todayRec(st){const m=R=>{const r=R[st.cls];return r&&r.marked?(r.marks||{})[st.id]:null;},f=m(TODAY_REG),a=m(TODAY_REG_AN);if(!f&&!a)return null;
  if(f&&a&&(f==="A")!==(a==="A"))return {v:"p",half:true};const x=f||a;return {v:x==="A"?"a":x==="L"?"l":"p"};}
window.vvMonthDays=monthDays;
function attRows(st){
  return MONTHS.map(([y,m])=>{const h=monthDays(st,y,m);if(!h)return {lab:MN[m]+" "+String(y).slice(2),none:true};
    const days=h.filter(x=>x.v!=="h"&&x.v!=="f");if(!days.length)return {lab:MN[m]+" "+String(y).slice(2),none:true};const p=days.filter(x=>x.v==="p").length,l=days.filter(x=>x.v==="l").length,a=days.filter(x=>x.v==="a").length;
    return {lab:MN[m]+" "+String(y).slice(2),wd:days.length,pr:p+l,ab:a,late:l,pc:days.length?Math.round((p+l)*1000/days.length)/10:0};});
}

/* ---------- marks: every exam, every subject ---------- */
function markTable(st){
  const subs=subsOf(st)||[],M=MARKS[st.id]||{};
  const exams=EXAMS.filter(e=>subs.some(x=>(M[e.id]||{})[x]!=null));
  const cur=exams[exams.length-1];
  const cell=(e,x)=>{const v=(M[e.id]||{})[x];return v==null?"—":v;};
  const tot=e=>{const v=subs.map(x=>(M[e.id]||{})[x]).filter(x=>x!=null);return {got:v.reduce((a,b)=>a+b,0),max:v.length*e.max,pc:v.length?Math.round(v.reduce((a,b)=>a+b,0)*1000/(v.length*e.max))/10:null};};
  return {subs,exams,cur,cell,tot,M};
}

/* ---------- sports, teams and achievements already in the ERP ---------- */
function sportsAuto(st){
  const ach=(typeof ACHIEVE!=="undefined"?ACHIEVE:[]).filter(a=>a.sid===st.id).map(a=>`${a.event} · ${a.level} · ${a.pos}${a.date?" ("+a.date+")":""}`);
  const tm=(typeof TEAMS!=="undefined"?TEAMS:[]).filter(t=>(t.members||[]).includes(st.id)).map(t=>`${t.name}${t.captain===st.id?" · captain":""}`);
  return {ach,tm};
}

/* ---------- the sheet ---------- */
const row=(label,v,o={})=>`<div class="asx-f${o.wide?" w":""}${o.src==="ct"?" ct":""}"><span class="asx-l">${label}</span><span class="asx-v${val(v)?"":" blank"}">${val(v)?esc(String(v)):"&nbsp;"}</span>${o.src==="ct"?`<i class="asx-by" title="Observed by the class teacher">CT</i>`:""}</div>`;
const ctIn=(s,k,label,o={})=>`<div class="asx-f edit${o.wide?" w":""}"><label class="asx-l" for="as-${k}">${label}</label>${o.area?`<textarea id="as-${k}" name="${k}" rows="${o.rows||2}" maxlength="600">${esc(A(s.id)[k]||"")}</textarea>`:`<input id="as-${k}" name="${k}" value="${esc(A(s.id)[k]||"")}"${o.attr||""} autocomplete="off">`}</div>`;
/* fill-in control for any field: o.list = options (strings or [value,label]), o.area, o.type, o.attr, o.ph, o.wide */
const fld=(k,label,v,o={})=>{const id="as-"+k,V=v==null?"":String(v);let c;
  if(o.list){const L=o.list.map(x=>Array.isArray(x)?x:[x,x]);if(!L.some(x=>x[0]===V)&&V)L.push([V,V]);
    c=`<select id="${id}" name="${k}"${o.req?" required":""}>${[["","Choose"],...L].map(([a,b])=>`<option value="${esc(a)}"${a===V?" selected":""}>${esc(b)}</option>`).join("")}</select>`;}
  else if(o.area)c=`<textarea id="${id}" name="${k}" rows="${o.rows||2}" maxlength="${o.max||600}">${esc(V)}</textarea>`;
  else c=`<input id="${id}" name="${k}" type="${o.type||"text"}" value="${esc(V)}" maxlength="${o.max||80}"${o.ph?` placeholder="${esc(o.ph)}"`:""}${o.req?" required":""}${o.attr||""} autocomplete="off">`;
  return `<div class="asx-f edit${o.wide?" w":""}"><label class="asx-l" for="${id}">${label}${o.req?' <i class="asx-req" aria-hidden="true">*</i>':""}</label>${c}</div>`;};
const dobToIso=v=>{const m=/^(\d{2})-(\d{2})-(\d{4})$/.exec(v||"");return m?m[3]+"-"+m[2]+"-"+m[1]:"";};
const isoToDob=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||"");return m?m[3]+"-"+m[2]+"-"+m[1]:"";};
const BLOOD=["A+","A-","B+","B-","O+","O-","AB+","AB-"];
const sec=(n,t,body)=>`<section class="asx-sec"><h3><span>${n}</span>${t}</h3>${body}</section>`;

function sheet(s,edit){
  const a=A(s.id),ct=(typeof STAFF!=="undefined"?STAFF:TEACHERS).find(t=>t.ct===s.cls),board=typeof boardOf==="function"?(boardOf(s.cls)==="CBSE"?"CBSE":"State Board"):"";
  const R=(k,l)=>row(l,get(s,k).v,{src:get(s,k).src});
  const hasPhoto=!!((a.photo&&a.photo.id)||((s.docs||{}).photo||{}).id);
  const photo=`<figure class="asx-photo">${hasPhoto?`<img src="/api/stuphoto/${s.id}?v=${esc(((a.photo||{}).id||((s.docs||{}).photo||{}).id||"").slice(0,6))}" alt="Photo of ${esc(s.name)}" data-ini="${esc(ini(s.name))}" onerror="asxImgErr(this)">`:`<span class="asx-ph-i">${esc(ini(s.name))}</span><small>Affix photo</small>`}
    ${edit?`<label class="asx-ph-up">${hasPhoto?"Change photo":"Add photo"}<input type="file" accept="image/jpeg,image/png,image/webp" class="vh" data-chg="asxPhoto" data-id="${s.id}"></label>`:""}</figure>`;
  const att=attRows(s),done=att.filter(x=>!x.none),T={wd:0,pr:0,ab:0};done.forEach(x=>{T.wd+=x.wd;T.pr+=x.pr;T.ab+=x.ab;});
  const mt=markTable(s),sp=sportsAuto(s);
  const h=Number(a.height)||0,w=Number(a.weight)||0,bmi=h&&w?Math.round(w/((h/100)**2)*10)/10:null;
  return `<article class="asx-sheet" aria-label="Assessment record of ${esc(s.name)}">
    <header class="asx-head">
      <img class="asx-logo" src="${SCHOOL.logo}" alt="">
      <div class="asx-school"><b>${esc(SCHOOL.name.toUpperCase())}</b><span>${esc(SCHOOL.board)} · ${esc(SCHOOL.phone)}</span>
        <h2>Student Assessment Record</h2><em>Academic year ${esc(SCHOOL.year)} · Class ${esc(s.cls)}${board?" · "+board:""}</em></div>
      ${photo}
    </header>
    <div class="asx-idband"><div><span>Admission no.</span><b>${s.id}</b></div><div><span>Class &amp; roll</span><b>${esc(s.cls)} · ${s.roll}</b>${groupOf(s)?`<small class="asx-grp">${esc(groupOf(s).name)}</small>`:""}</div><div><span>House</span><b>${esc(s.house||"—")}</b></div><div><span>Joined</span><b>${esc(s.joined||"—")}</b></div></div>

    ${sec("I","Personal particulars",edit?`<div class="asx-grid">
      ${fld("name","Name of the student",s.name,{wide:true,req:true})}
      ${fld("dob","Date of birth",dobToIso(s.dob),{type:"date",req:true})}${fld("gender","Gender",s.gender,{list:[["M","Boy"],["F","Girl"]],req:true})}
      ${fld("community","Community",get(s,"community").v,{list:REG.COMMUNITIES})}${fld("caste","Caste",get(s,"caste").v)}
      ${fld("religion","Religion",get(s,"religion").v,{list:REG.RELIGIONS})}${fld("lang","Mother tongue",get(s,"lang").v,{list:REG.LANGS})}
      ${fld("emis","EMIS number",get(s,"emis").v,{attr:' inputmode="numeric"',max:20})}
      ${/^X/i.test(s.aadhaar||"")?fld("aadhaar","Aadhaar number","",{ph:"On file "+s.aadhaar+" · type to change",attr:' inputmode="numeric"',max:14}):fld("aadhaar","Aadhaar number",/^not/i.test(s.aadhaar||"")?"":s.aadhaar,{ph:"12 digits",attr:' inputmode="numeric"',max:14})}
      ${fld("prevSchool","Previous school",s.prevSchool,{wide:true,max:120})}
      ${groupOf(s)?row("Group (department)",groupOf(s).name+" · "+groupOf(s).subs,{wide:true}):""}
      ${fld("blood","Blood group",val(s.blood)?s.blood:"",{list:BLOOD})}${row("RTE seat",s.rte?"Yes":"No")}</div>`
      :`<div class="asx-grid">
      ${row("Name of the student",s.name,{wide:true})}
      ${row("Date of birth",s.dob)}${row("Gender",s.gender==="F"?"Girl":"Boy")}
      ${R("community","Community")}${R("caste","Caste")}
      ${R("religion","Religion")}${R("lang","Mother tongue")}
      ${R("emis","EMIS number")}${row("Aadhaar number",s.aadhaar)}
      ${row("Previous school",s.prevSchool||"",{wide:true})}
      ${groupOf(s)?row("Group (department)",groupOf(s).name+" · "+groupOf(s).subs,{wide:true}):""}
      ${row("Blood group",s.blood)}${row("RTE seat",s.rte?"Yes":"No")}</div>`)}

    ${sec("II","Parent particulars",edit?`<div class="asx-grid asx-par">
      <div class="asx-pc"><h4>Father</h4>${fld("father","Name",s.father)}${fld("fQual","Qualification",get(s,"fQual").v)}${fld("fJob","Occupation",get(s,"fJob").v)}${fld("phone","Phone",s.phone,{type:"tel",req:true,ph:"+91",max:16})}</div>
      <div class="asx-pc"><h4>Mother</h4>${fld("mother","Name",s.mother)}${fld("mQual","Qualification",get(s,"mQual").v)}${fld("mJob","Occupation",get(s,"mJob").v)}${fld("phone2","Phone",s.phone2&&s.phone2!==s.phone?s.phone2:"",{type:"tel",ph:"+91",max:16})}</div></div>`
      :`<div class="asx-grid asx-par">
      <div class="asx-pc"><h4>Father</h4>${row("Name",s.father)}${R("fQual","Qualification")}${R("fJob","Occupation")}${row("Phone",s.phone)}</div>
      <div class="asx-pc"><h4>Mother</h4>${row("Name",s.mother)}${R("mQual","Qualification")}${R("mJob","Occupation")}${row("Phone",s.phone2&&s.phone2!==s.phone?s.phone2:"")}</div></div>`)}

    ${sec("III","Identification and address",edit?`<div class="asx-grid">
      ${fld("idm1","Identification mark 1",get(s,"idm1").v,{ph:"e.g. A mole on the right cheek"})}${fld("idm2","Identification mark 2",get(s,"idm2").v)}
      ${fld("addr","Residential address",s.addr,{wide:true,area:true,max:300})}
      ${fld("email","Email",s.email,{type:"email",max:120})}${row("Transport",s.hostel?"Hostel":s.route?"School bus · "+s.route:"Bus not chosen yet")}</div>`
      :`<div class="asx-grid">
      ${R("idm1","Identification mark 1")}${R("idm2","Identification mark 2")}
      ${row("Residential address",s.addr||"",{wide:true})}${row("Email",s.email||"")}${row("Transport",s.hostel?"Hostel":s.route?"School bus · "+s.route:"Bus not chosen yet")}</div>`)}

    ${sec("IV","Attendance · month by month",`<div class="asx-tw"><table class="asx-t asx-att"><thead><tr><th>Month</th>${att.map(x=>`<th>${x.lab}</th>`).join("")}<th class="tot">Total</th></tr></thead><tbody>
      <tr><th>Working days</th>${att.map(x=>`<td>${x.none?"":x.wd}</td>`).join("")}<td class="tot">${T.wd}</td></tr>
      <tr><th>Present</th>${att.map(x=>`<td>${x.none?"":x.pr}</td>`).join("")}<td class="tot">${T.pr}</td></tr>
      <tr><th>Absent</th>${att.map(x=>`<td class="${!x.none&&x.ab>3?"lo":""}">${x.none?"":x.ab}</td>`).join("")}<td class="tot">${T.ab}</td></tr>
      <tr><th>%</th>${att.map(x=>`<td class="${!x.none&&x.pc<75?"lo":""}">${x.none?"":x.pc}</td>`).join("")}<td class="tot">${T.wd?Math.round(T.pr*1000/T.wd)/10:"—"}</td></tr></tbody></table></div>
      <p class="asx-note">Counted from the daily register. Late arrivals count as present. ${T.wd&&T.pr*100/T.wd<75?`<b class="lo">Below the 75% rule.</b>`:""}</p>`)}

    ${sec("V","Scholastic record · marks in every exam",mt.exams.length?`<div class="asx-tw"><table class="asx-t asx-mk"><thead><tr><th>Subject</th>${mt.exams.map(e=>`<th class="${e===mt.cur?"cur":""}">${esc(e.name)}<small>out of ${e.max}</small></th>`).join("")}</tr></thead><tbody>
      ${mt.subs.map(x=>`<tr><th>${esc(x)}</th>${mt.exams.map(e=>{const v=(mt.M[e.id]||{})[x];return `<td class="${e===mt.cur?"cur":""}${v!=null&&v<e.max*.35?" lo":""}">${v==null?"—":v}</td>`;}).join("")}</tr>`).join("")}
      <tr class="sum"><th>Total</th>${mt.exams.map(e=>{const t=mt.tot(e);return `<td class="${e===mt.cur?"cur":""}">${t.got} / ${t.max}</td>`;}).join("")}</tr>
      <tr class="sum"><th>Percentage · grade</th>${mt.exams.map(e=>{const t=mt.tot(e);return `<td class="${e===mt.cur?"cur":""}">${t.pc==null?"—":t.pc+"% · "+grade(t.pc)}</td>`;}).join("")}</tr></tbody></table></div>
      <p class="asx-note">Current exam: <b>${esc(mt.cur.name)}</b>${typeof term1Pct==="function"?` · Term 1 overall ${term1Pct(s)}% (grade ${grade(term1Pct(s))})`:""}${typeof classRank==="function"?` · class rank ${classRank(s)}`:""}. Marks fill in by themselves as teachers enter them.</p>`:`<p class="asx-note">No marks entered yet.</p>`)}

    ${sec("VI","Sports and co-curricular activities",`<div class="asx-grid">
      ${row("House",s.house)}${row("Teams",sp.tm.join("; "))}
      <div class="asx-f w"><span class="asx-l">Achievements (from the P.E.T)</span><span class="asx-v${sp.ach.length?"":" blank"}">${sp.ach.length?sp.ach.map(esc).join("<br>"):"&nbsp;"}</span></div>
      ${edit?ctIn(s,"sports","Games and sports played",{wide:true})+ctIn(s,"clubs","Clubs, competitions and cultural activities",{wide:true})+ctIn(s,"talents","Special talents and interests",{wide:true})
        :row("Games and sports played",a.sports,{wide:true,src:val(a.sports)?"ct":""})+row("Clubs, competitions and cultural activities",a.clubs,{wide:true,src:val(a.clubs)?"ct":""})+row("Special talents and interests",a.talents,{wide:true,src:val(a.talents)?"ct":""})}</div>`)}

    ${sec("VII","Health observation",`<div class="asx-grid asx-g4">
      ${edit?ctIn(s,"height","Height (cm)",{attr:` type="number" min="60" max="220" step="0.5" inputmode="decimal"`})+ctIn(s,"weight","Weight (kg)",{attr:` type="number" min="10" max="150" step="0.5" inputmode="decimal"`})
        :row("Height (cm)",a.height,{src:val(a.height)?"ct":""})+row("Weight (kg)",a.weight,{src:val(a.weight)?"ct":""})}
      ${row("BMI",bmi?bmi+(bmi<14?" · low":bmi>25?" · high":""):"")}${row("Blood group",s.blood)}
      ${edit?`<div class="asx-f edit"><label class="asx-l" for="as-vision">Vision</label><select id="as-vision" name="vision">${["","Normal","Wears spectacles","Needs eye check-up"].map(x=>`<option${x===(a.vision||"")?" selected":""}${x?"":` value=""`}>${x||"Choose"}</option>`).join("")}</select></div>
        <div class="asx-f edit"><label class="asx-l" for="as-hearing">Hearing</label><select id="as-hearing" name="hearing">${["","Normal","Needs check-up"].map(x=>`<option${x===(a.hearing||"")?" selected":""}${x?"":` value=""`}>${x||"Choose"}</option>`).join("")}</select></div>
        <div class="asx-f edit"><label class="asx-l" for="as-dental">Teeth</label><select id="as-dental" name="dental">${["","Healthy","Needs dental check-up"].map(x=>`<option${x===(a.dental||"")?" selected":""}${x?"":` value=""`}>${x||"Choose"}</option>`).join("")}</select></div>`
        :row("Vision",a.vision,{src:val(a.vision)?"ct":""})+row("Hearing",a.hearing,{src:val(a.hearing)?"ct":""})+row("Teeth",a.dental,{src:val(a.dental)?"ct":""})}
      ${row("Last measured",a.hAt||"")}
      ${edit?ctIn(s,"healthNote","Health observation by the class teacher",{wide:true,area:true}):row("Health observation by the class teacher",a.healthNote,{wide:true,src:val(a.healthNote)?"ct":""})}</div>`)}

    ${sec("VIII","Class teacher's remarks",edit?`<div class="asx-grid">${ctIn(s,"remark","Overall remark on the student's progress and conduct",{wide:true,area:true,rows:3})}</div>`
      :`<div class="asx-remark${val(a.remark)?"":" blank"}">${val(a.remark)?esc(a.remark):"&nbsp;"}</div>`)}

    <p class="asx-foot">${a.at?`Last updated ${esc(fmtAt(a.at))}${a.byName?" by "+esc(a.byName):""}. `:""}<span class="asx-key"><i class="asx-by">CT</i> observed by the class teacher</span></p>
  </article>`;
}
/* a new photo can be asked for before the save reaches the server: try twice more, then show the initials */
window.asxImgErr=img=>{const n=+(img.dataset.r||0);if(n<2){img.dataset.r=n+1;setTimeout(()=>{img.src=img.src.replace(/&r=\d+$/,"")+"&r="+(n+1);},1200*(n+1));return;}
  img.replaceWith(Object.assign(document.createElement("span"),{className:"asx-ph-i",textContent:img.dataset.ini||""}));};
const fmtAt=iso=>{const d=new Date(iso);return isNaN(d)?String(iso):d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});};

/* ---------- the page ---------- */
function classOf(){if(isCT())return S.user.ct;const c=S.ui.asxCls;return CLASSES.includes(c)?c:(S.user&&S.user.ct)||CLASSES[0];}
PAGES.tassess={name:"Assessment record",icon:"doc",mod:"core",
  title:()=>"Student assessment record",
  sub:()=>isCT()?"Class "+S.user.ct+" · one record per student. Most of it fills itself from admission, attendance and marks.":"One record per student. Most of it fills itself from admission, attendance and marks.",
  view(){
    const c=classOf(),studs=STUDENTS.filter(s=>s.cls===c).sort((a,b)=>a.roll-b.roll);
    if(!studs.length)return note("No students","There are no students in this class yet.","blue");
    const s=studs.find(x=>x.id===S.ui.asxSid)||studs[0],i=studs.indexOf(s),edit=canEdit()&&S.ui.asxEdit===s.id;
    const full=studs.filter(x=>pctDone(x)===100).length;
    const list=`<nav class="asx-list" aria-label="Students">
      <div class="asx-lh"><b>${esc(c)}</b><span>${full} of ${studs.length} complete</span></div>
      ${studs.map(x=>{const p=pctDone(x);return `<button type="button" data-ui="asxSid:${x.id}"${x.id===s.id?' aria-current="true"':""}><span class="asx-rn">${x.roll}</span><span class="asx-nm">${esc(x.name)}</span><span class="asx-ring" style="--p:${p}" title="${p}% filled"><i>${p===100?"✓":p}</i></span></button>`;}).join("")}</nav>`;
    const pick=`<div class="asx-pick">
      ${isCT()?"":`<div class="field"><label for="asx-c">Class</label><select id="asx-c" data-set="asxCls">${opts(CLASSES.map(x=>[x,cl(x)]),c)}</select></div>`}
      <div class="field"><label for="asx-s">Student</label><select id="asx-s" data-set="asxSid">${opts(studs.map(x=>[x.id,x.roll+". "+x.name+" · "+pctDone(x)+"%"]),s.id)}</select></div>
      <div class="asx-pn"><button type="button" class="fbx-ib" data-ui="asxSid:${(studs[i-1]||s).id}" aria-label="Previous student"${i?"":" disabled"}>‹</button><button type="button" class="fbx-ib" data-ui="asxSid:${(studs[i+1]||s).id}" aria-label="Next student"${i<studs.length-1?"":" disabled"}>›</button></div></div>`;
    const p=pctDone(s),miss=NEED.filter(k=>!(k==="height"||k==="weight"||k==="remark"?val(A(s.id)[k]):get(s,k).v));
    const NAMES={emis:"EMIS no.",community:"community",caste:"caste",lang:"mother tongue",fQual:"father's qualification",mQual:"mother's qualification",idm1:"identification mark",height:"height",weight:"weight",remark:"remark"};
    const bar=`<div class="asx-bar">
      <div class="asx-st"><span class="asx-ring lg" style="--p:${p}"><i>${p}%</i></span><div><b>${p===100?"Record complete":"Record "+p+"% filled"}</b><span>${p===100?"Ready to print.":"Still to fill: "+miss.map(k=>NAMES[k]).join(", ")}</span></div></div>
      <div class="asx-acts">${canEdit()?(edit?`<button type="button" class="btn" data-ui="asxEdit:">Cancel</button><button class="btn primary" form="asx-form">Save record</button>`:`<button type="button" class="btn primary" data-ui="asxEdit:${s.id}">Edit record</button>`):""}<button type="button" class="btn" data-act="asxPrint">Print</button></div></div>`;
    const body=edit?`<form id="asx-form" data-form="asxSave" class="asx-form" autocomplete="off"><input type="hidden" name="sid" value="${s.id}"><p class="asx-editnote">Every detail can be corrected here. It saves to the student's record, so Reception and all other pages see the change. Admission number, class, house, RTE seat and transport are changed by Reception.</p>${sheet(s,true)}</form>`:sheet(s,false);
    return `<div class="asx">${list}<div class="asx-main">${pick}${bar}${body}</div></div>`;
  }};

const KEYS=["caste","community","religion","lang","emis","fQual","fJob","mQual","mJob","idm1","idm2","height","weight","vision","hearing","dental","healthNote","sports","clubs","talents","remark"];
const STU_KEYS=["name","gender","dob","blood","aadhaar","prevSchool","father","mother","phone","phone2","email","addr","emis","community","caste","religion","lang","fQual","fJob","mQual","mJob","idm1","idm2"];
const REG_KEYS=["emis","community","caste","religion","lang","fQual","fJob","mQual","mJob","idm1","idm2"];
function checkRec(d){
  const nm=String(d.name||"").trim();if(nm.length<2)return "Enter the student's name";
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d.dob||""))return "Enter the date of birth";
  const y=+d.dob.slice(0,4);if(y<1990||y>new Date().getFullYear())return "The date of birth doesn't look right";
  if(!/^\+?[\d\s-]{10,15}$/.test(String(d.phone||"").trim()))return "Enter the father's / parent's phone number (10 digits)";
  if(d.phone2&&!/^\+?[\d\s-]{10,15}$/.test(String(d.phone2).trim()))return "The mother's phone number doesn't look right";
  if(d.email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(d.email).trim()))return "The email address doesn't look right";
  if(d.aadhaar&&!/^\d{12}$/.test(String(d.aadhaar).replace(/\s/g,"")))return "An Aadhaar number has 12 digits";
  if(d.emis&&!/^\d{8,20}$/.test(String(d.emis).replace(/\s/g,"")))return "The EMIS number should have only digits";
  const h=d.height,w=d.weight;
  if(h!==""&&h!=null&&!(+h>=60&&+h<=220))return "Height should be in centimetres, between 60 and 220";
  if(w!==""&&w!=null&&!(+w>=10&&+w<=150))return "Weight should be in kilograms, between 10 and 150";
  return null;
}
FORM.asxSave=d=>{
  if(!canEdit())return;const s=sById(d.sid);if(!s)return;
  if(isCT()&&s.cls!==S.user.ct){toast("You can edit the record only for your own class");return;}
  const err=checkRec(d);if(err){toast(err);return;}
  /* 1 · the student's own record (the same one Reception keeps) */
  const T=v=>String(v==null?"":v).trim().replace(/\s+/g," ");
  const ns={name:T(d.name).slice(0,80),gender:d.gender==="F"?"F":"M",dob:isoToDob(d.dob),blood:d.blood||"—",
    aadhaar:d.aadhaar?String(d.aadhaar).replace(/\s/g,""):/^X/i.test(s.aadhaar||"")?s.aadhaar:"Not collected",
    father:T(d.father).slice(0,80),mother:T(d.mother).slice(0,80),phone:T(d.phone),phone2:T(d.phone2)||T(d.phone)};
  ns.first=ns.name.split(" ")[0];
  ["prevSchool","email","addr",...REG_KEYS].forEach(k=>{const v=T(d[k]).slice(0,k==="addr"?300:120);ns[k]=k==="emis"?v.replace(/\s/g,""):v;});
  const changedKeys=Object.keys(ns).filter(k=>(s[k]==null?"":String(s[k]))!==ns[k]);
  changedKeys.forEach(k=>{if(ns[k]==="")delete s[k];else s[k]=ns[k];});
  /* 2 · the class teacher's observations */
  const old=A(s.id),rec={...old};REG_KEYS.forEach(k=>delete rec[k]);
  KEYS.filter(k=>!REG_KEYS.includes(k)).forEach(k=>{if(!(k in d))return;const v=String(d[k]||"").trim().slice(0,600);if(v)rec[k]=v;else delete rec[k];});
  if((rec.height!==old.height||rec.weight!==old.weight)&&(rec.height||rec.weight))rec.hAt=fmtAt(new Date().toISOString());
  rec.by=S.user.id;rec.byName=S.user.n||S.user.name;rec.at=new Date().toISOString();
  ASSESS[s.id]=rec;S.ui.asxEdit="";
  audit("Updated the record of "+s.name+" ("+s.cls+")"+(changedKeys.length?": "+changedKeys.filter(k=>k!=="first").join(", "):""),"Staff only");
  toast("Record saved for "+s.name);save();
};
ACT.asxPhoto=async(d,el)=>{const f=el.files&&el.files[0],s=sById(d.id);if(!f||!s)return;
  if(!/^image\/(jpeg|png|webp)$/.test(f.type)){toast("Choose a JPG, PNG or WebP photo");return;}
  toast("Uploading the photo…");
  try{const r=await uploadFile(f);ASSESS[s.id]=Object.assign({},A(s.id),{photo:{id:r.id,at:new Date().toISOString()}});audit("Added a photo to the record of "+s.name,"Staff only");toast("Photo added");save();}
  catch(e){toast(e.message||"The photo could not be uploaded");}};
ACT.asxPrint=()=>{const sh=document.querySelector(".asx-sheet");if(!sh)return;
  let box=document.getElementById("asxPrint");if(!box){box=document.createElement("div");box.id="asxPrint";document.body.appendChild(box);}
  box.innerHTML=sh.outerHTML;box.querySelectorAll(".asx-ph-up").forEach(x=>x.remove());
  document.body.classList.add("asx-printing");
  const done=()=>{document.body.classList.remove("asx-printing");box.innerHTML="";window.removeEventListener("afterprint",done);};
  window.addEventListener("afterprint",done);setTimeout(()=>window.print(),120);};
if(typeof READ_ACTS!=="undefined"&&READ_ACTS.add)READ_ACTS.add("asxPrint");

/* menus: class in-charge (after My class) and the principal (Students group) */
{const old=teacherMenu;teacherMenu=function(u){return old(u).map(([g,ids])=>[g,String(g).startsWith("Class in-charge")&&!ids.includes("tassess")?ids.flatMap(i=>i==="tclass"?["tclass","tassess"]:[i]):ids]);};}
if(MENUS.principal){MENUS.principal=MENUS.principal.map(([g,ids])=>[g,ids.includes("students")&&!ids.includes("tassess")?ids.flatMap(i=>i==="students"?["students","tassess"]:[i]):ids]);}
if(MENUS.director){const g=MENUS.director.find(([n])=>n==="Records");if(g&&!g[1].includes("tassess"))g[1].unshift("tassess");}
})();
