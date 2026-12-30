/* v23 · Enter marks: upload an Excel, CSV or PDF sheet. Each row is matched to a student by
   student ID, then name, then roll number, so the order of rows in the file does not matter.
   Readers (SheetJS, pdf.js) are in /vendor and load only when a file is chosen. */
(function(){
const IMP={};               // the file being imported: {name,sheets:[{name,grid}],sheet,col,k,ex}
const LOADED={};
const asset=p=>new URL(p,document.baseURI).href;
async function loadXLSX(){if(!window.XLSX){if(!LOADED.x)LOADED.x=loadScript("vendor/xlsx.full.min.js");await LOADED.x;}return window.XLSX;}
async function loadPDF(){if(!LOADED.p)LOADED.p=import(asset("vendor/pdf.min.mjs")).then(m=>{m.GlobalWorkerOptions.workerSrc=asset("vendor/pdf.worker.min.mjs");return m;});return LOADED.p;}

/* ---------- reading files into rows of cells ---------- */
async function readSheets(file){
  const ext=(file.name.split(".").pop()||"").toLowerCase(),buf=await file.arrayBuffer();
  if(ext==="pdf")return [{name:"PDF",grid:await pdfGrid(buf)}];
  const X=await loadXLSX();
  const wb=X.read(buf,{type:"array",cellDates:false,dense:true});
  return wb.SheetNames.map(n=>({name:n,grid:X.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:"",blankrows:false}).map(r=>r.map(c=>String(c??"").trim()))}));
}
window.vvReadSheets=f=>readSheets(f);
async function pdfGrid(buf){
  const pdfjs=await loadPDF();
  const doc=await pdfjs.getDocument({data:new Uint8Array(buf),isEvalSupported:false}).promise;
  const lines=[];
  for(let pn=1;pn<=doc.numPages;pn++){
    const pg=await doc.getPage(pn),tc=await pg.getTextContent();
    const items=tc.items.filter(i=>i.str&&i.str.trim()).map(i=>({s:i.str.trim(),x:i.transform[4],y:i.transform[5],w:i.width||0,h:Math.abs(i.transform[3])||10}));
    items.sort((a,b)=>b.y-a.y||a.x-b.x);
    const pl=[];
    for(const it of items){const L=pl.find(l=>Math.abs(l.y-it.y)<=Math.max(2,it.h*.45));if(L)L.items.push(it);else pl.push({y:it.y,items:[it]});}
    pl.sort((a,b)=>b.y-a.y);
    for(const L of pl){
      L.items.sort((a,b)=>a.x-b.x);
      const cells=[];
      for(const it of L.items){const c=cells[cells.length-1];if(c&&it.x-c.x1<it.h*.42){c.s+=(it.x-c.x1>it.h*.12?" ":"")+it.s;c.x1=Math.max(c.x1,it.x+it.w);}else cells.push({s:it.s,x0:it.x,x1:it.x+it.w});}
      lines.push(cells);
    }
  }
  if(!lines.length)return [];
  /* line the cells up under the header row, if there is one */
  const hi=lines.findIndex(l=>l.filter(c=>HR.test(norm(c.s))).length>=2);
  if(hi<0)return lines.map(l=>l.map(c=>c.s));
  const H=lines[hi];
  return lines.map((l,i)=>{if(i===hi)return H.map(c=>c.s);const row=H.map(()=>"");
    for(const c of l){let best=0,bd=1e9;H.forEach((h,j)=>{const ov=Math.min(c.x1,h.x1)-Math.max(c.x0,h.x0);const d=ov>0?-ov:Math.abs((c.x0+c.x1)/2-(h.x0+h.x1)/2);if(d<bd){bd=d;best=j;}});row[best]=row[best]?row[best]+" "+c.s:c.s;}
    return row;});
}

/* ---------- matching rows to students ---------- */
const ALIAS={sst:"social",ss:"social",evs:"environmental",cs:"computer",comp:"computer",it:"computer",phy:"physics",chem:"chemistry",bio:"biology",eco:"economics",acc:"accountancy",accts:"accountancy",bst:"business",pe:"physical",tam:"tamil",hin:"hindi",eng:"english",mat:"mathematics",math:"mathematics",maths:"mathematics",sci:"science"};
function subjHit(h,sub){const ht=norm(h).split(" ").filter(Boolean).map(x=>ALIAS[x]||x),st=norm(sub).split(" ").filter(x=>x.length>1);
  return st.some(y=>ht.some(x=>x.length>=3&&(x===y||y.startsWith(x)||x.startsWith(y)||(x.length>=4&&y.slice(0,4)===x.slice(0,4)))));}
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const HR=/\b(name|student|roll|r no|rno|id|adm|admission|mark|marks|score|total|obtained|s no|sl no|sno)\b/;
const NA=/^([-—–]+|na|n ?\/? ?a)$/i; /* a dash / N.A. = this subject is not in the student's group (e.g. 12th streams) — skip it, do NOT mark absent */
const ABS=/^(ab|abs|absent|a)$/i;
function nameMatch(cell,st){
  const a=norm(cell),b=norm(st.name);if(!a)return false;if(a===b)return true;
  const ta=a.split(" "),tb=b.split(" ");if(ta.length<2&&tb.length>1&&ta[0].length<3)return false;
  const tokOk=(x,y)=>x===y||(x.length===1&&y.startsWith(x))||(y.length===1&&x.startsWith(y));
  const [s,l]=ta.length<=tb.length?[ta,tb]:[tb,ta];
  return s.length>=Math.min(2,l.length)&&s.every(x=>l.some(y=>tokOk(x,y)))&&s.some(x=>x.length>1);
}
function findByName(cell,list){const m=list.filter(st=>nameMatch(cell,st));
  if(m.length===1)return m[0];
  if(m.length>1){const n=norm(cell),ex=m.filter(st=>norm(st.name)===n);if(ex.length===1)return ex[0];} /* fuzzy ambiguity (e.g. single-letter initials) → a unique exact name wins */
  return null;}
function parseMark(cell,max){
  const t=String(cell??"").trim();if(!t)return {empty:true};
  if(NA.test(t))return {na:true};
  if(ABS.test(t))return {absent:true};
  const m=t.replace(/,/g,".").match(/^-?\d+(\.\d+)?/);if(!m)return {bad:true};
  const v=parseFloat(m[0]);if(v<0||v>max)return {over:true,raw:v};
  const r=Math.round(v);return {v:r,rounded:r!==v?v:null};
}
function analyse(grid,list,E,sub,colPick){
  const max=E.max,rows=grid.filter(r=>r.some(c=>c!==""));
  const width=Math.max(0,...rows.map(r=>r.length));
  let hi=rows.slice(0,15).findIndex(r=>r.filter(c=>HR.test(norm(c))||(c&&subjHit(c,sub))).length>=2);
  const head=hi>=0?rows[hi]:[],data=hi>=0?rows.slice(hi+1):rows;
  const ids=new Map(list.map(s=>[s.id.toLowerCase(),s]));
  const stat=[...Array(width)].map((_,c)=>{let id=0,nm=0,num=0,fill=0,seq=0,prev=null;
    for(const r of data){const v=(r[c]??"").trim();if(!v||NA.test(v))continue;fill++;
      if(ids.has(v.toLowerCase()))id++;else if(/[a-z]{2}/i.test(v)&&findByName(v,list))nm++;
      const pm=parseMark(v,1e9);if(pm.v!=null||pm.absent)num++;
      const n=parseInt(v,10);if(prev!=null&&n===prev+1)seq++;prev=isNaN(n)?null:n;}
    return {c,id,nm,num,fill,seq,h:norm(head[c]||"")};});
  const best=k=>{const s=stat.filter(x=>x[k]>0).sort((a,b)=>b[k]-a[k])[0];return s?s.c:-1;};
  const idCol=best("id"),nameCol=best("nm");
  const rollCol=(stat.find(x=>/\b(roll|r no|rno)\b/.test(x.h))||stat.filter(x=>x.c!==idCol&&x.c!==nameCol&&x.fill>2&&x.seq>=x.fill*.7).sort((a,b)=>b.seq-a.seq)[0]||{c:-1}).c;
  const cands=stat.filter(x=>x.c!==idCol&&x.c!==nameCol&&x.fill&&x.num>=x.fill*.5).map(x=>{let sc=x.num;
    if(x.h&&subjHit(x.h,sub))sc+=100;
    if(/\b(mark|marks|score|obtained)\b/.test(x.h))sc+=30;
    if(x.h&&(x.h.includes(norm(E.name))||x.h.includes(norm(E.id))))sc+=30;
    if(/\btotal\b/.test(x.h))sc+=5;
    if(/\b(roll|r no|rno|s no|sno|sl|id|adm|admission|phone|year|class|section|max|out of)\b/.test(x.h))sc-=100;
    if(x.c===rollCol)sc-=60;
    return {c:x.c,sc,label:(head[x.c]||"Column "+String.fromCharCode(65+(x.c%26)))};}).sort((a,b)=>b.sc-a.sc);
  const markCol=colPick!=null&&+colPick>=0?+colPick:(cands[0]?cands[0].c:-1);
  const got=new Map(),stray=[];
  for(const r of data){
    if(markCol<0)break;
    const txt=r.filter(Boolean).join(" · ");if(!txt)continue;
    let st=null,how="";
    if(idCol>=0&&ids.has((r[idCol]||"").toLowerCase())){st=ids.get(r[idCol].toLowerCase());how="Student ID";}
    if(!st)for(const c of r){if(ids.has(String(c).toLowerCase())){st=ids.get(String(c).toLowerCase());how="Student ID";break;}}
    if(!st&&nameCol>=0){st=findByName(r[nameCol],list);if(st)how="Name";}
    if(!st)for(const c of r){if(/[a-z]{2}/i.test(c)){st=findByName(c,list);if(st){how="Name";break;}}}
    if(!st&&rollCol>=0){const n=parseInt(r[rollCol],10);const m=list.filter(s=>+s.roll===n);if(m.length===1){st=m[0];how="Roll number";}}
    const pm=parseMark(r[markCol],max);
    if(!st){if(!pm.empty&&!/^(max|out of|average|class average|total)\b/i.test(norm(txt)))stray.push(txt);continue;}
    if(got.has(st.id)){got.get(st.id).dup=true;continue;}
    got.set(st.id,{...pm,how});
  }
  return {cands,markCol,got,stray,hi,idCol,nameCol,rollCol};
}

/* ---------- page parts ---------- */
window.marksImportCard=(key,ex,E)=>card(`<div class="mimp" data-k="${key}" data-ex="${ex}">
    <div class="mimp-ic" aria-hidden="true">${svg("doc")}</div>
    <div class="mimp-tx"><b>Upload marks from a file</b><span class="sub">Excel (.xlsx, .xls), CSV or PDF. Each row is matched to the student by ID, name or roll number, so the order in the file does not matter. You check them before anything is filled.</span></div>
    <div class="mimp-bt"><label class="btn primary">Choose file<input type="file" class="vh" accept=".xlsx,.xls,.csv,.ods,.pdf,application/pdf,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-chg="marksFile" data-k="${key}" data-ex="${ex}"></label>
      <button class="btn" data-act="marksTemplate" data-k="${key}" data-ex="${ex}">Download class sheet</button></div>
  </div>`,"sheet");

async function openFile(file,k,ex){
  if(!file)return;
  if(file.size>15*1024*1024){toast("That file is over 15 MB");return;}
  toast("Reading "+file.name+"…");
  try{
    const sheets=await readSheets(file);
    const [c,s]=k.split("|"),E=EXAMS.find(e=>e.id===ex),list=STUDENTS.filter(x=>x.cls===c&&takes(x,s));
    if(!sheets.some(sh=>sh.grid.length)){toast(/\.pdf$/i.test(file.name)?"No text found. This PDF looks like a scanned picture. Upload the Excel file, or a PDF saved from Excel.":"The file is empty");return;}
    let bi=0,bn=-1;sheets.forEach((sh,i)=>{const n=analyse(sh.grid,list,E,s).got.size;if(n>bn){bn=n;bi=i;}});
    Object.assign(IMP,{name:file.name,sheets,sheet:bi,col:null,k,ex});
    openModal(importModal,{wide:true});
  }catch(e){console.error(e);toast("Could not read that file. Save it as .xlsx, .csv or PDF and try again.");}
}
function importModal(){
  const [c,s]=IMP.k.split("|"),E=EXAMS.find(e=>e.id===IMP.ex),list=STUDENTS.filter(x=>x.cls===c&&takes(x,s));
  const sh=IMP.sheets[IMP.sheet],A=analyse(sh.grid,list,E,s,IMP.col);
  const hasCol=A.markCol>=0; /* a real marks column was found */
  const absN=hasCol?list.filter(st=>!A.got.has(st.id)).length:0; /* not listed in the sheet = absent */
  const fill=[...A.got.values()].filter(g=>g.v!=null||g.absent).length+absN,miss=absN;
  const issues=[...A.got.values()].filter(g=>g.over||g.bad||g.dup).length;
  const rows=list.map(st=>{const g=A.got.get(st.id),cur=MARKS[st.id][IMP.ex][s];
    let val=hasCol?"AB":"—",tag=hasCol?pill("Not in sheet → AB","mute"):pill("Not in file","warn"),how="";
    if(g){how=g.how;
      if(g.na){val="—";tag=pill("Not their subject","mute");}
      else if(g.v!=null){val=`<b>${g.v}</b>`;tag=g.rounded!=null?pill(g.rounded+" rounded to "+g.v,"info"):cur!=null&&cur!==g.v?pill("Replaces "+cur,"info"):pill("Ready","ok");}
      else if(g.absent){val="AB";tag=pill(cur!=null&&cur!=="AB"?"Absent → AB (was "+cur+")":"Absent → AB","mute");}
      else if(g.over){val=`<b>${esc(String(g.raw))}</b>`;tag=pill("Above "+E.max+" · skipped","bad");}
      else if(g.empty){tag=pill("Blank in file","mute");}
      else tag=pill("Not a number · skipped","bad");
      if(g.dup)tag+=" "+pill("Listed twice · first kept","warn");}
    return `<tr><td class="num">${st.roll}</td><td><b>${esc(st.name)}</b> <span class="sub">${st.id}</span></td><td class="num">${val}</td><td>${tag}</td><td class="sub">${how}</td></tr>`;});
  const body=`<div class="mimp-meta">
      ${IMP.sheets.length>1?`<div class="field"><label for="impSheet">Sheet</label><select id="impSheet" data-chg="impSheet">${IMP.sheets.map((x,i)=>`<option value="${i}"${i===IMP.sheet?" selected":""}>${esc(x.name)}</option>`).join("")}</select></div>`:""}
      <div class="field"><label for="impCol">Marks column</label><select id="impCol" data-chg="impCol">${A.cands.length?A.cands.map(x=>`<option value="${x.c}"${x.c===A.markCol?" selected":""}>${esc(x.label)}</option>`).join(""):`<option>No number column found</option>`}</select></div>
    </div>
    <div class="grid g3">${stat("Marks found",fill+" / "+list.length,cl(c)+" · "+esc(s))}${stat("Absent → AB",miss,miss?"not in the sheet":"every student listed")}${stat("Need a look",issues,issues?"skipped, see below":"none")}</div>
    ${table(["#Roll","Student","#Mark","Check","Matched by"],rows,560)}
    ${A.stray.length?note("Rows in the file that match no student in "+cl(c),`<ul class="mimp-stray">${A.stray.slice(0,12).map(t=>`<li>${esc(t)}</li>`).join("")}${A.stray.length>12?`<li>and ${A.stray.length-12} more</li>`:""}</ul>`,"amber"):""}`;
  return modalFrame("Check marks from "+esc(IMP.name),body,{sub:`${esc(E.name)} · out of ${E.max}. Nothing changes until you press Fill.`,
    actions:`<button class="btn primary" data-act="impApply"${fill?"":" disabled"}>Fill ${fill} mark${fill===1?"":"s"}</button><button class="btn" data-act="closeModal">Cancel</button>`});
}

ACT.marksFile=(d,el)=>{const f=el.files&&el.files[0];el.value="";openFile(f,d.k,d.ex);};
ACT.impSheet=(d,el)=>{IMP.sheet=+el.value;IMP.col=null;render(true);};
ACT.impCol=(d,el)=>{IMP.col=+el.value;render(true);};
ACT.impApply=()=>{
  const [c,s]=IMP.k.split("|"),E=EXAMS.find(e=>e.id===IMP.ex),list=STUDENTS.filter(x=>x.cls===c&&takes(x,s));
  const A=analyse(IMP.sheets[IMP.sheet].grid,list,E,s,IMP.col),hasCol=A.markCol>=0;let n=0;
  for(const st of list){const g=A.got.get(st.id);
    if(g&&g.v!=null){MARKS[st.id][IMP.ex][s]=g.v;n++;}
    else if(g&&g.absent){MARKS[st.id][IMP.ex][s]="AB";n++;}
    else if(!g&&hasCol){MARKS[st.id][IMP.ex][s]="AB";n++;} /* not listed in the sheet = absent */
  }
  audit(`Filled ${n} ${IMP.ex} marks for ${c} ${s} from ${IMP.name}`);
  closeModal();toast(n+" marks filled. Check them, then press Save marks");
  if(typeof queueFlush==="function")queueFlush();
};
ACT.marksTemplate=async d=>{
  const [c,s]=d.k.split("|"),E=EXAMS.find(e=>e.id===d.ex),list=STUDENTS.filter(x=>x.cls===c&&takes(x,s));
  const aoa=[["Roll","Student ID","Name",`${s} ${E.name} (out of ${E.max})`],...list.map(x=>[x.roll,x.id,x.name,MARKS[x.id][d.ex][s]??""])];
  try{const X=await loadXLSX();const wb=X.utils.book_new(),ws=X.utils.aoa_to_sheet(aoa);ws["!cols"]=[{wch:6},{wch:11},{wch:24},{wch:26}];
    X.utils.book_append_sheet(wb,ws,"Marks");X.writeFile(wb,`${c} ${s} ${E.id} marks.xlsx`.replace(/[\\/:*?"<>|]/g,"-"));}
  catch(e){toast("Could not make the sheet");}
};
/* drop a file on the upload card */
document.addEventListener("dragover",e=>{const z=e.target.closest&&e.target.closest(".mimp");if(z){e.preventDefault();z.classList.add("drag");}});
document.addEventListener("dragleave",e=>{const z=e.target.closest&&e.target.closest(".mimp");if(z)z.classList.remove("drag");});
document.addEventListener("drop",e=>{const z=e.target.closest&&e.target.closest(".mimp");if(!z)return;e.preventDefault();z.classList.remove("drag");openFile(e.dataTransfer.files[0],z.dataset.k,z.dataset.ex);});
window.__marksImport={analyse,readSheets,IMP,loadXLSX,loadPDF,subjHit};
})();
