/* v115 · Class teacher: import marks for ALL subjects of their own class from one sheet.
   One file with a column per subject (plus a Name/Roll/ID column). Each subject column is
   matched automatically, and the preview lets the teacher correct the column for any subject
   the matcher got wrong or missed (sheets come in all shapes). Marks are read with the shared
   engine (__marksImport.analyse). Locked subjects are skipped. The server now lets the class
   in-charge write marks for any subject of their own class (rules.js MARKS).
   28 Dec 2026, user's request. */
(function(){
"use strict";
if(typeof ACT==="undefined"||!window.__marksImport)return;
const MI=window.__marksImport;
const IA={cols:{}}; // {name, sheets, sheet, cls, ex, cols:{sub->colIndex, -1 = none}}
const subsOf=c=>(SUBJECTS[c]||[]).slice();
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const colLetter=c=>"Column "+String.fromCharCode(65+(c%26))+(c>=26?Math.floor(c/26):"");

/* how well a header cell names a subject. The subject's FIRST word matching counts far more than
   a later word, so "Sci" wins Science (first word) over Social Science (its 2nd word "science"),
   and "SOCI" wins Social Science (first word "social"). */
function matchScore(cell,sub){
  if(!cell||typeof MI.subjHit!=="function"||!MI.subjHit(cell,sub))return 0;
  const h=norm(cell),s=norm(sub);
  if(h===s)return 1000;
  const ht=h.split(" ").filter(Boolean),st=s.split(" ").filter(Boolean);
  let score=0;
  const touch=(x,t)=>x===t||x.startsWith(t)||t.startsWith(x)||(x.length>=4&&t.length>=4&&x.slice(0,4)===t.slice(0,4));
  st.forEach((t,ti)=>{const hit=ht.some(x=>touch(x,t));if(hit)score+=(ti===0?60:25);});
  return score;
}

/* detect header row + assign each subject a distinct column (overrides win), then read it */
function analyseAll(grid,cls,E,overrides){
  overrides=overrides||{};
  const subs=subsOf(cls);
  const rows=grid.filter(r=>r.some(c=>c!==""));
  const width=Math.max(0,...rows.map(r=>r.length));
  let hi=-1,hsc=-1;
  rows.slice(0,15).forEach((r,i)=>{let sc=0;for(let c=0;c<width;c++){const cell=r[c];if(!cell)continue;
    if(subs.some(sub=>MI.subjHit(cell,sub)))sc+=2;else if(/\b(name|student|roll|r no|rno|id|adm)\b/.test(norm(cell)))sc+=1;}
    if(sc>hsc){hsc=sc;hi=i;}});
  const head=hi>=0?rows[hi]:[];
  const colUsed=new Set(),subCol={};
  /* 1 · honour the teacher's manual choices first */
  subs.forEach(sub=>{const o=overrides[sub];if(o!=null&&o>=0){subCol[sub]=o;colUsed.add(o);}});
  /* 2 · auto-assign the rest, best match first, each column once */
  const pairs=[];
  subs.forEach(sub=>{if(overrides[sub]!=null)return;for(let c=0;c<width;c++){const sc=matchScore(head[c],sub);if(sc>0)pairs.push({sub,c,sc});}});
  pairs.sort((a,b)=>b.sc-a.sc);
  pairs.forEach(p=>{if(colUsed.has(p.c)||subCol[p.sub]!=null)return;subCol[p.sub]=p.c;colUsed.add(p.c);});
  /* last resort: exactly one subject still unset and exactly one spare marks-like column → use it
     (covers a second-language column headed "LAN"/"L2" that no matcher can tie to Hindi) */
  const unset=subs.filter(s=>subCol[s]==null&&overrides[s]!==-1);
  if(unset.length===1){
    const data=rows.slice((hi>=0?hi:-1)+1);
    const bad=/\b(name|student|roll|r ?no|s ?no|sno|sl|id|adm|admission|phone|mobile|total|rank|grade|class|sec|section|h ?d|hd|max|out of|year|dob|gender)\b/;
    const spare=[];
    for(let c=0;c<width;c++){if(colUsed.has(c)||bad.test(norm(head[c]||"")))continue;
      let num=0,fill=0;for(const r of data){const v=String(r[c]??"").trim();if(!v)continue;fill++;if(/^-?\d+(\.\d+)?$/.test(v.replace(/,/g,"")))num++;}
      if(fill>=2&&num>=fill*0.5)spare.push(c);}
    if(spare.length===1){subCol[unset[0]]=spare[0];colUsed.add(spare[0]);}
  }
  const per={};
  subs.forEach(sub=>{const list=STUDENTS.filter(x=>x.cls===cls&&takes(x,sub));
    const col=(overrides[sub]===-1)?-1:(subCol[sub]!=null?subCol[sub]:-1);
    if(col<0){per[sub]={A:null,list,col:-1,matched:false,found:0};return;}
    const A=MI.analyse(grid,list,E,sub,col);
    per[sub]={A,list,col,matched:true,found:[...A.got.values()].filter(g=>g.v!=null||g.absent).length};});
  return {subs,per,head,width};
}

window.marksImportAllCard=(cls,ex,E)=>card(`<div class="mimp" data-k="${cls}" data-ex="${ex}">
    <div class="mimp-ic" aria-hidden="true">${svg("doc")}</div>
    <div class="mimp-tx"><b>Upload one sheet for all subjects</b><span class="sub">Excel (.xlsx, .xls), CSV or PDF with a column per subject and a Name, Roll or ID column. Each subject column is matched automatically; you can fix any column by hand and check everything before anything is filled.</span></div>
    <div class="mimp-bt"><label class="btn primary">Choose file<input type="file" class="vh" accept=".xlsx,.xls,.csv,.ods,.pdf,application/pdf,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-chg="marksFileAll" data-k="${cls}" data-ex="${ex}"></label>
      <button class="btn" data-act="marksTemplateAll" data-k="${cls}" data-ex="${ex}">Download class sheet</button></div>
  </div>`,"sheet");

async function openFileAll(file,cls,ex){
  if(!file)return;
  if(file.size>15*1024*1024){toast("That file is over 15 MB");return;}
  toast("Reading "+file.name+"…");
  try{
    const sheets=await MI.readSheets(file);
    if(!sheets.some(sh=>sh.grid.length)){toast(/\.pdf$/i.test(file.name)?"No text found. This PDF looks like a scanned picture. Upload the Excel file, or a PDF saved from Excel.":"The file is empty");return;}
    const E=EXAMS.find(e=>e.id===ex);
    let bi=0,bn=-1;sheets.forEach((sh,i)=>{const {subs,per}=analyseAll(sh.grid,cls,E);let tot=0;subs.forEach(sub=>{if(per[sub].matched)tot+=per[sub].found;});if(tot>bn){bn=tot;bi=i;}});
    Object.assign(IA,{name:file.name,sheets,sheet:bi,cls,ex,cols:{}});
    openModal(importAllModal,{wide:true});
  }catch(e){console.error(e);toast("Could not read that file. Save it as .xlsx, .csv or PDF and try again.");}
}

function colOptions(head,width){
  const o=[`<option value="">— none —</option>`];
  for(let c=0;c<width;c++){const L=(head[c]!=null&&String(head[c]).trim())?String(head[c]).trim():colLetter(c);o.push(`<option value="${c}">${esc(L)}</option>`);}
  return o.join("");
}

/* every student id that appears anywhere in the uploaded sheet */
function foundIds(per,subs){const s=new Set();subs.forEach(sub=>{const R=per[sub];if(R&&R.A)for(const id of R.A.got.keys())s.add(id);});return s;}
/* what will be written per subject: number, or "AB". A class student who takes the subject but is
   NOT listed anywhere in the sheet is taken as absent (AB) — the school omits absent pupils. */
function applyPlan(per,subs,cls,Lx,list,inFile){
  const out={};
  subs.forEach(sub=>{const R=per[sub],m=new Map();
    if(R.matched&&!Lx[cls+"|"+sub]){for(const st of list){if(!takes(st,sub))continue;
      const g=R.A.got.get(st.id);
      if(g&&g.v!=null)m.set(st.id,g.v);
      else if(g&&g.absent)m.set(st.id,"AB");
      else if(!inFile.has(st.id))m.set(st.id,"AB");}}
    out[sub]=m;});
  return out;
}
function importAllModal(){
  const E=EXAMS.find(e=>e.id===IA.ex),cls=IA.cls,sh=IA.sheets[IA.sheet];
  const {subs,per,head,width}=analyseAll(sh.grid,cls,E,IA.cols);
  const Lx=LOCK[IA.ex]||{};
  const list=STUDENTS.filter(x=>x.cls===cls).sort((a,b)=>a.roll-b.roll);
  const inFile=foundIds(per,subs),plan=applyPlan(per,subs,cls,Lx,list,inFile);
  const absentStu=list.filter(st=>!inFile.has(st.id)&&subs.some(sub=>per[sub].matched&&takes(st,sub)));
  let totalFill=0,totalAB=0;
  const subMeta=subs.map(sub=>{const R=per[sub],locked=!!Lx[cls+"|"+sub],m=plan[sub];
    let ab=0,num=0;m.forEach(v=>{if(v==="AB")ab++;else num++;});
    totalFill+=m.size;totalAB+=ab;
    return {sub,R,locked,num,ab,fill:m.size};});
  /* subject → column mapping, editable */
  const mapRows=subMeta.map(m=>{const sel=`<select data-chg="iaCol" data-sub="${esc(m.sub)}"${m.locked?" disabled":""}>${colOptions(head,width).replace(`value="${m.R.col}"`,`value="${m.R.col}" selected`)}</select>`;
    const tag=m.locked?pill("locked","lock"):m.R.matched?pill(m.num+" marks"+(m.ab?" · "+m.ab+" AB":""),"ok"):pill("not set","warn");
    return `<tr><td><b>${esc(m.sub)}</b></td><td>${sel}</td><td>${tag}</td></tr>`;});
  /* preview matrix */
  const head2=["#Roll","Student",...subs.map(s=>"#"+s)];
  const rows=list.map(st=>{const absent=!inFile.has(st.id);const cells=subs.map(sub=>{const R=per[sub],locked=!!Lx[cls+"|"+sub];
      if(!takes(st,sub))return '<td></td>'; /* not this student's stream subject: empty cell is hidden on the stacked (phone) view */
      if(locked)return '<td class="sub">lock</td>';
      if(!R.matched)return '<td class="sub">·</td>';
      const g=R.A&&R.A.got.get(st.id);
      const v=plan[sub].get(st.id);
      if(v==null)return (g&&g.na)?'<td class="sub">—</td>':'<td class="sub">·</td>';
      if(v==="AB")return '<td class="sub">AB</td>';
      return `<td class="num"><b>${v}</b></td>`;});
    return `<tr><td class="num">${st.roll}</td><td><b>${esc(st.name)}</b>${absent?' <span class="sub">· absent</span>':''}</td>${cells.join("")}</tr>`;});
  const body=`<p class="sub">Each subject column is matched automatically — fix any that is wrong or "not set". A student not listed in your sheet is taken as <b>absent (AB)</b>. Nothing changes until you press Fill.</p>
    <div class="row">${IA.sheets.length>1?`<div class="field"><label for="iaSheet">Sheet</label><select id="iaSheet" data-chg="iaSheet">${IA.sheets.map((x,i)=>`<option value="${i}"${i===IA.sheet?" selected":""}>${esc(x.name)}</option>`).join("")}</select></div>`:""}</div>
    ${table(["Subject","Column in your sheet","Marks found"],mapRows,520)}
    <div class="grid g3">${stat("Marks to fill",totalFill,cl(cls)+" · "+esc(E.name))}${stat("Absent → AB",totalAB,absentStu.length?absentStu.length+" not in sheet":"none")}${stat("Locked · skipped",subMeta.filter(m=>m.locked).length,"changed via Exam work")}</div>
    ${absentStu.length?note("Taken as absent",`Not listed in the sheet, so marked <b>AB</b> for every subject: ${absentStu.map(st=>esc(st.name)+" ("+st.roll+")").join(", ")}. If any of them was present, add their row to the sheet and upload again.`,"amber"):""}
    ${table(head2,rows,900)}`;
  return modalFrame("Check marks from "+esc(IA.name),body,{sub:`${esc(E.name)} · all subjects of ${cl(cls)}. Nothing changes until you press Fill.`,
    actions:`<button class="btn primary" data-act="impApplyAll"${totalFill?"":" disabled"}>Fill ${totalFill} mark${totalFill===1?"":"s"}</button><button class="btn" data-act="closeModal">Cancel</button>`});
}

ACT.marksFileAll=(d,el)=>{const f=el.files&&el.files[0];el.value="";openFileAll(f,d.k,d.ex);};
ACT.iaSheet=(d,el)=>{IA.sheet=+el.value;IA.cols={};render(true);};
ACT.iaCol=(d,el)=>{IA.cols=IA.cols||{};IA.cols[d.sub]=el.value===""?-1:+el.value;render(true);};
ACT.impApplyAll=()=>{
  const E=EXAMS.find(e=>e.id===IA.ex),cls=IA.cls,sh=IA.sheets[IA.sheet];
  const {subs,per}=analyseAll(sh.grid,cls,E,IA.cols),Lx=LOCK[IA.ex]||{};
  const list=STUDENTS.filter(x=>x.cls===cls);
  const inFile=foundIds(per,subs),plan=applyPlan(per,subs,cls,Lx,list,inFile);
  let n=0,ab=0;const done=[];
  subs.forEach(sub=>{const m=plan[sub];if(!m.size)return;for(const [id,v] of m){MARKS[id][IA.ex][sub]=v;n++;if(v==="AB")ab++;}done.push(sub);});
  if(typeof audit==="function")audit(`Imported ${n} marks (${ab} AB) for ${cls} · ${E.name} · ${done.join(", ")||"nothing"} (from ${IA.name})`,"Staff only");
  closeModal();
  toast(n?`${n} marks filled${ab?" ("+ab+" absent)":""} across ${done.length} subject${done.length===1?"":"s"} · saving…`:"No marks were filled");
  if(typeof deriveAll==="function")deriveAll();
  if(typeof queueFlush==="function")queueFlush();
  render(true);
};

ACT.marksTemplateAll=async d=>{
  const cls=d.k,E=EXAMS.find(e=>e.id===d.ex),subs=subsOf(cls),list=STUDENTS.filter(x=>x.cls===cls).sort((a,b)=>a.roll-b.roll);
  const head=["Roll","Student ID","Name",...subs.map(s=>`${s} (out of ${E.max})`)];
  const aoa=[head,...list.map(x=>[x.roll,x.id,x.name,...subs.map(sub=>{const m=MARKS[x.id];return takes(x,sub)?(m&&m[d.ex]?(m[d.ex][sub]??""):""):"";})])];
  try{const X=await MI.loadXLSX();const wb=X.utils.book_new(),ws=X.utils.aoa_to_sheet(aoa);
    ws["!cols"]=[{wch:6},{wch:12},{wch:24},...subs.map(()=>({wch:16}))];
    X.utils.book_append_sheet(wb,ws,"Marks");X.writeFile(wb,`${cls} all subjects ${E.id} marks.xlsx`.replace(/[\\/:*?"<>|]/g,"-"));}
  catch(e){toast("Could not make the sheet");}
};

/* debug hook so a mismatched sheet can be inspected */
window.__miaDebug={analyseAll,get IA(){return IA;}};
})();
