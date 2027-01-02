/* v112 · Class in-charge: "Import students" — upload a student list in ANY layout
   (Excel .xlsx/.xls, CSV, ODS or PDF) and the student's details are picked out of
   the columns automatically: name (required), roll, gender, father, mother, phone,
   date of birth. Rows are previewed and de-duplicated before anything is added.
   Reuses the file reader from the marks import (window.vvReadSheets).
   Added alongside the existing Add / Remove-move controls (user's request, 28 Dec 2026). */
(function(){
"use strict";
if(typeof PAGES==="undefined"||!PAGES.tclass)return;

/* ---------- small helpers ---------- */
const norm=s=>String(s==null?"":s).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const cleanName=s=>String(s==null?"":s).replace(/\s*\([^)]*\)\s*$/,"").replace(/\s+/g," ").trim();
/* a row that is a results-analysis / summary line, not a pupil */
const JUNK=/^(total|grand\s*total|centum|rank|rankers|failure|failures|absent|absentee|absentees|no\.?\s*of|below|above|average|avg|class\s*average|boys|girls|strength|present|pass|fail|percentage|%|sl\.?\s*no|s\.?\s*no|roll|name)\b/i;
const looksName=v=>{const t=String(v==null?"":v).trim();return /[a-z]{2}/i.test(t)&&!/^\d/.test(t)&&!JUNK.test(t);};
const looksPhone=v=>{const d=String(v==null?"":v).replace(/\D/g,"");return d.length>=10&&d.length<=13;};
const looksDate=v=>{const t=String(v==null?"":v);return /\b\d{1,2}[-\/.]\d{1,2}[-\/.]\d{2,4}\b/.test(t)||/\b\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}\b/.test(t);};
const parseGender=v=>{const t=norm(v);if(/^(f|fe|female|girl|g)$/.test(t))return "F";if(/^(m|male|boy|b)$/.test(t))return "M";return "";};
const myClass=()=>(typeof me==="function"&&me()&&me().ct)||(S.role==="principal"&&S.user&&S.user.ct)||"";

const IMP={cls:"",name:"",rows:null,cols:null};

/* ---------- column detection: works on any layout ---------- */
function detect(grid,cls){
  const rows=(grid||[]).filter(r=>r.some(c=>String(c==null?"":c).trim()!==""));
  if(!rows.length)return {rows:[],cols:{}};
  const width=Math.max.apply(null,rows.map(r=>r.length));
  const HK=/\b(name|student|roll|sl|s no|sno|r no|rno|father|mother|guardian|parent|phone|mobile|contact|gender|sex|dob|birth|date|admission|adm|emis)\b/;
  let hi=-1;
  for(let i=0;i<Math.min(rows.length,12);i++){if(rows[i].filter(c=>HK.test(norm(c))).length>=1){hi=i;break;}}
  const head=hi>=0?rows[hi]:[],data=hi>=0?rows.slice(hi+1):rows;
  const H=c=>norm(head[c]||"");
  const col=[];
  for(let c=0;c<width;c++){let fill=0,nm=0,num=0,ph=0,dt=0,gen=0,seq=0,prev=null;
    for(const r of data){const v=String(r[c]==null?"":r[c]).trim();if(!v){prev=null;continue;}fill++;
      if(looksName(v))nm++;
      if(/^\d+$/.test(v)){num++;const n=+v;if(prev!=null&&n===prev+1)seq++;prev=n;}else prev=null;
      if(looksPhone(v))ph++;
      if(looksDate(v))dt++;
      if(parseGender(v))gen++;
    }
    col.push({c,fill,nm,num,ph,dt,gen,seq,h:H(c)});
  }
  const used=new Set();
  const mark=c=>{if(c!=null&&c>=0)used.add(c);return c==null?-1:c;};
  const byHead=re=>{const x=col.find(y=>re.test(y.h)&&!used.has(y.c));return x?x.c:-1;};
  const byStat=(key,frac)=>{const x=col.filter(y=>!used.has(y.c)&&y.fill>1&&y[key]>=y.fill*frac).sort((a,b)=>b[key]-a[key])[0];return x?x.c:-1;};
  /* name is required: header first, else the column with the most name-like cells */
  let nameCol=byHead(/\b(name|student)\b/);
  if(nameCol<0){const x=col.filter(y=>!used.has(y.c)&&y.nm>0).sort((a,b)=>b.nm-a.nm)[0];nameCol=x?x.c:-1;}
  mark(nameCol);
  let rollCol=byHead(/\b(roll|sl|s no|sno|r no|rno)\b/);if(rollCol<0)rollCol=byStat("seq",0.6);mark(rollCol);
  let genderCol=byHead(/\b(gender|sex)\b/);if(genderCol<0)genderCol=byStat("gen",0.7);mark(genderCol);
  let fatherCol=byHead(/\b(father|guardian)\b/);mark(fatherCol);
  let motherCol=byHead(/\bmother\b/);mark(motherCol);
  if(fatherCol<0){fatherCol=byHead(/\bparent\b/);mark(fatherCol);}
  let phoneCol=byHead(/\b(phone|mobile|contact)\b/);if(phoneCol<0)phoneCol=byStat("ph",0.6);mark(phoneCol);
  let dobCol=byHead(/\b(dob|birth|date)\b/);if(dobCol<0)dobCol=byStat("dt",0.6);mark(dobCol);
  const cols={name:nameCol,roll:rollCol,gender:genderCol,father:fatherCol,mother:motherCol,phone:phoneCol,dob:dobCol};

  const inClass=new Set((typeof STUDENTS!=="undefined"?STUDENTS:[]).filter(s=>s.cls===cls).map(s=>norm(s.name)));
  const seen=new Set(),out=[];
  for(const r of data){
    const raw=nameCol>=0?String(r[nameCol]==null?"":r[nameCol]).trim():"";
    const name=cleanName(raw);
    if(!name||!looksName(name))continue; /* skip blank / summary / stats rows */
    const rollRaw=rollCol>=0?String(r[rollCol]==null?"":r[rollCol]).trim():"";
    const v={name,first:name.split(" ")[0],
      roll:/^\d+$/.test(rollRaw)?+rollRaw:null,
      gender:genderCol>=0?parseGender(r[genderCol]):"",
      father:fatherCol>=0?cleanName(r[fatherCol]):"",
      mother:motherCol>=0?cleanName(r[motherCol]):"",
      phone:phoneCol>=0?String(r[phoneCol]==null?"":r[phoneCol]).trim():"",
      dob:dobCol>=0?String(r[dobCol]==null?"":r[dobCol]).trim():""};
    const key=norm(name);let err="";
    if(seen.has(key))err="repeated in the file";
    else if(inClass.has(key))err="already in "+cls;
    seen.add(key);
    out.push({v,err});
  }
  return {rows:out,cols};
}

/* ---------- open / read / preview ---------- */
ACT.ctImport=()=>{
  const c=myClass();
  if(!c){toast("Only a class in-charge can import students.");return;}
  IMP.cls=c;IMP.name="";IMP.rows=null;IMP.cols=null;
  openModal(ctImpModal,{wide:true});
};
ACT.ctImpCancel=()=>{IMP.rows=null;IMP.cols=null;IMP.name="";closeModal();};
ACT.ctImpFile=async(d,el)=>{
  const f=el.files&&el.files[0];el.value="";
  if(!f)return;
  if(f.size>15*1024*1024){toast("That file is over 15 MB");return;}
  if(typeof window.vvReadSheets!=="function"){toast("The file reader is not ready. Reload and try again.");return;}
  toast("Reading "+f.name+"…");
  try{
    const sheets=await window.vvReadSheets(f);
    if(!sheets.some(sh=>sh.grid&&sh.grid.length)){toast(/\.pdf$/i.test(f.name)?"No text found — this PDF may be a scanned picture. Upload the Excel file instead.":"The file looks empty.");return;}
    let best=null,bn=-1;
    for(const sh of sheets){const res=detect(sh.grid,IMP.cls);const n=res.rows.filter(r=>!r.err).length;if(n>bn){bn=n;best=res;}}
    IMP.name=f.name;IMP.rows=best?best.rows:[];IMP.cols=best?best.cols:{};
    if(!IMP.rows.length)toast("No student names were found in that file.");
    render(true);
  }catch(e){console.error(e);toast("Could not read that file. Save it as .xlsx, .csv or PDF and try again.");}
};
ACT.ctImpGo=()=>{
  if(!IMP.rows)return;
  const c=IMP.cls;
  if(!c){toast("No class selected.");return;}
  const ok=IMP.rows.filter(r=>!r.err);
  if(!ok.length){toast("Nothing to add.");return;}
  const nums=(typeof STUDENTS!=="undefined"?STUDENTS:[]).map(s=>+String(s.id).replace(/\D/g,"")||0);
  let base=Math.max.apply(null,[24000].concat(nums));
  let maxRoll=Math.max.apply(null,[0].concat(STUDENTS.filter(s=>s.cls===c).map(s=>+s.roll||0)));
  const houses=(typeof HOUSES!=="undefined"&&HOUSES.length)?HOUSES:["Neem","Banyan","Peepal","Mango"];
  const joined=(()=>{try{return (typeof DEMO_NOW!=="undefined"?new Date(DEMO_NOW):new Date()).toLocaleDateString("en-IN",{month:"short",year:"numeric"});}catch(e){return "";}})();
  const made=[];
  /* 2 Jan 2027 (user's request): brothers and sisters are linked by the parent's phone number, the same way the
     admission desk does it: a child whose phone matches a student already in the school (or one earlier in this
     sheet) joins that child's family. Only real 10-digit numbers count (not 0000000000 or 9999999999). */
  const ph10=p=>{const d=String(p||"").replace(/\D/g,"").slice(-10);return d.length===10&&!/^(\d)\1+$/.test(d)?d:"";};
  const famByPhone=new Map();
  STUDENTS.forEach(s=>{const d=ph10(s.phone);if(d&&s.fam&&!famByPhone.has(d))famByPhone.set(d,s);});
  let linked=0;
  ok.forEach((r,i)=>{
    const id="ST"+(base+1+i),num=id.slice(2),v=r.v;
    const roll=(v.roll&&!STUDENTS.some(s=>s.cls===c&&+s.roll===v.roll))?v.roll:(++maxRoll);
    const st={id,cls:c,roll,name:v.name,first:v.first,gender:v.gender||"",dob:v.dob||"",
      father:v.father||"",mother:v.mother||"",phone:v.phone||"",phone2:"",
      house:houses[STUDENTS.length%houses.length]||"",blood:"—",route:null,stop:null,
      att:100,rte:false,aadhaar:"Not collected",fam:"FAM-"+num,ability:.6,
      joined,photoConsent:true,admBy:(S.user&&S.user.id)||"",docs:{},
      pickup:v.father?[{name:v.father,rel:"Father",phone:v.phone||"",code:String(1000+Math.floor(Math.random()*9000)),ok:true}]:[]};
    const d=ph10(v.phone),sib=d&&famByPhone.get(d);
    if(sib){st.fam=sib.fam;linked++;if(Array.isArray(sib.pickup)&&sib.pickup.length)st.pickup=JSON.parse(JSON.stringify(sib.pickup));}
    else if(d)famByPhone.set(d,st);
    STUDENTS.push(st);
    /* an empty mark sheet locally so the class page renders; the server makes the real sheets */
    const initMarks=()=>{MARKS[id]={};(typeof EXAMS!=="undefined"?EXAMS:[]).forEach(e=>{MARKS[id][e.id]={};});};
    if(typeof quiet==="function")quiet(["MARKS"],initMarks);else initMarks();
    made.push(st);
  });
  /* keep the admission counter ahead of the ids we used */
  try{if(typeof ADM_SEQ!=="undefined"&&ADM_SEQ<=base+ok.length)ADM_SEQ=base+ok.length+1;}catch(e){}
  if(typeof deriveAll==="function")deriveAll();
  if(typeof audit==="function")audit(`Class in-charge imported ${made.length} students into ${c} from ${IMP.name}`,"Staff only");
  IMP.rows=null;IMP.cols=null;closeModal();
  toast(`Added ${made.length} student${made.length===1?"":"s"} to ${c}${linked?` · ${linked} linked to a brother or sister by phone`:""}`);
  if(typeof save==="function")save();
};

function ctImpModal(){
  const c=IMP.cls,label=(typeof cl==="function"?cl(c):c);
  const accept=".xlsx,.xls,.csv,.ods,.pdf,application/pdf,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if(!IMP.rows){
    const icon=(typeof svg==="function"?svg("doc"):"");
    return modalFrame("Import students into "+label,
      card(`<div class="mimp"><div class="mimp-ic" aria-hidden="true">${icon}</div>
        <div class="mimp-tx"><b>Upload a student list</b><span class="sub">Excel (.xlsx, .xls), CSV, ODS or PDF — any layout. The name, roll, gender, parents, phone and date of birth are picked out of the columns for you. Nothing is added until you check it.</span></div>
        <div class="mimp-bt"><label class="btn primary">Choose file<input type="file" class="vh" accept="${accept}" data-chg="ctImpFile"></label></div></div>`,"sheet"),
      {wide:true,sub:"Students are added to your class — "+label+"."});
  }
  const ok=IMP.rows.filter(r=>!r.err),bad=IMP.rows.filter(r=>r.err),cols=IMP.cols||{};
  const names=[["Name",cols.name],["Roll",cols.roll],["Gender",cols.gender],["Father",cols.father],["Mother",cols.mother],["Phone",cols.phone],["Date of birth",cols.dob]]
    .filter(x=>x[1]!=null&&x[1]>=0).map(x=>x[0]);
  const rowHtml=IMP.rows.slice(0,300).map((r,i)=>`<tr${r.err?' style="opacity:.55"':""}><td class="num">${i+1}</td><td><b>${esc(r.v.name||"")}</b></td><td class="num">${r.v.roll||"—"}</td><td>${r.v.gender==="F"?"Girl":r.v.gender==="M"?"Boy":"—"}</td><td>${esc(r.v.father||"—")}</td><td class="nowrap">${esc(r.v.phone||"—")}</td><td class="nowrap">${esc(r.v.dob||"—")}</td><td>${r.err?pill("Skip","bad"):pill("Ready","ok")}</td></tr>`);
  const body=block(`${esc(IMP.name)} · ${ok.length} ready${bad.length?" · "+bad.length+" skipped":""}`,
    `<p class="sub">Columns picked up: ${names.length?names.join(", "):"Name"}. Roll numbers are filled in automatically where the file has none.</p>`+
    (bad.length?note("These rows will be skipped",bad.slice(0,8).map(r=>esc(r.v.name||"(no name)")+" — "+esc(r.err)).join("<br>")+(bad.length>8?"<br>…":""),"amber"):"")+
    table(["#","Name","Roll","Gender","Father","Phone","DOB",""],rowHtml,760));
  return modalFrame("Import students into "+label,body,{wide:true,
    actions:`<button class="btn primary" data-act="ctImpGo"${ok.length?"":" disabled"}>Add ${ok.length} student${ok.length===1?"":"s"}</button><button class="btn" data-act="ctImpCancel">Cancel</button>`});
}

/* ---------- add the "Import students" button next to the existing controls ---------- */
const ov=PAGES.tclass.view;
if(ov)PAGES.tclass.view=function(){
  let h=ov.apply(this,arguments);
  if(typeof h==="string"&&/data-act="ctAdd"/.test(h)){
    const btn=`<button type="button" class="btn" data-act="ctImport">Import students</button>`;
    h=h.replace('<button type="button" class="btn primary" data-act="ctAdd">+ Add a student</button>',
      btn+'<button type="button" class="btn primary" data-act="ctAdd">+ Add a student</button>');
  }
  return h;
};
})();
