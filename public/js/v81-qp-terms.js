"use strict";
/* v81 · Question papers by term, written from the school's own books (21 Dec 2026, user's request)
   - Make paper: Term 1 · Term 2 · Term 3 · All terms. A term picks its share of the syllabus chapters
     (the year's chapters split into three in order); the teacher can still tick chapters on or off.
   - Admin → "Question paper books": upload a PDF (textbook, guide or question bank) for a board, class, subject
     and term. The PDF's text is read in the browser and kept on the school server; papers for that class,
     subject and term are then written from it. Teachers see which book will be used. */
(function(){
if(!PAGES.tqpaper||!window.vvQP)return;
const V=window.vvQP;
const TERMS=[["1","Term 1"],["2","Term 2"],["3","Term 3"],["all","All terms"]];
const termOf=k=>(S.ui.qpterm&&S.ui.qpterm[k])||"all";
/* which chapters a term covers: the term each chapter's book belongs to (classes 1–7 have three term books),
   or else the year's chapters split in three */
const termsOf=x=>{const b=window.SYL_BOOKS&&SYL_BOOKS[(x.b==="CBSE"?"CBSE":"Matric")+"|"+x.g+"|"+x.s];
  return b&&b.term&&b.term.length===x.i.chapters.length&&b.ch.every((c,i)=>c===x.i.chapters[i])?b.term:null;};
const share=(n,t,tm)=>t==="all"?[...Array(n).keys()]:tm?[...Array(n).keys()].filter(i=>tm[i]===+t):[...Array(n).keys()].filter(i=>Math.min(2,Math.floor(i*3/n))===+t-1);
const BK={};  /* books known for "board|grade|sub" */
async function booksFor(x){const key=x.b+"|"+x.g+"|"+x.s;if(BK[key]!==undefined)return;BK[key]=null;
  try{const j=await apiCall("GET","/api/qpbooks?board="+encodeURIComponent(x.b==="CBSE"?"CBSE":"Matric")+"&grade="+encodeURIComponent(x.g)+"&sub="+encodeURIComponent(x.s));BK[key]=j.books||[];}catch(e){BK[key]=[];}
  if(S.page==="tqpaper")render(true);}

/* ---------- the paper page: term choice above the chapters ---------- */
const base=PAGES.tqpaper.view;
PAGES.tqpaper.view=function(){
  let h=base.apply(this,arguments);
  if(S.role!=="teacher"||(S.ui.qbt&&S.ui.qbt!=="make"))return h;
  const k=V.curKey();if(!k)return h;
  const x=V.ctxOf(k),t=termOf(k),key=x.b+"|"+x.g+"|"+x.s;
  if(BK[key]===undefined)setTimeout(()=>booksFor(x),0);
  const bks=(BK[key]||[]).filter(b=>t==="all"||b.term===t||b.term==="all");
  const n=x.i.chapters.length,tm=termsOf(x),idx=share(n,t,tm);
  const blk=`<span class="flabel" style="display:block;margin-top:14px">Term</span>
    <div class="seg qt-terms" role="group" aria-label="Term">${TERMS.map(([v,l])=>`<button type="button" data-act="qpTerm" data-t="${v}" aria-pressed="${t===v}">${l}</button>`).join("")}</div>
    <p class="sub qt-note">${t==="all"?"Questions from every chapter of the year.":`${l3(t)}: ${tm?`the Term ${t} book, chapters ${idx.length?(idx[0]+1)+"–"+(idx[idx.length-1]+1):"—"}`:`chapters ${idx.length?(idx[0]+1)+"–"+(idx[idx.length-1]+1):"—"}`} of ${n}.`}
      ${bks.length?` Written from the school's book: <b>${[...new Set(bks.map(b=>b.name))].map(esc).join(", ")}</b>.`:""}</p>`;
  return h.replace(/(<span class="flabel" style="display:block;margin-top:14px">Chapters to cover)/,blk+"$1");
};
const l3=t=>"Term "+t;
ACT.qpTerm=d=>{const k=V.curKey();if(!k)return;const x=V.ctxOf(k),t=d.t;
  S.ui.qpterm=S.ui.qpterm||{};S.ui.qpterm[k]=t;
  S.ui.qbch=S.ui.qbch||{};const idx=share(x.i.chapters.length,t,termsOf(x));if(idx.length)S.ui.qbch[k]=idx;
  if(typeof qpTopics==="function"){S.ui.qpt=S.ui.qpt||{};const tp=qpTopics(x.c,x.s).map(z=>z.n),ti=share(tp.length,t);if(ti.length)S.ui.qpt[k]=ti.map(i=>tp[i]);}
  render(true);};

/* ---------- admin: Question paper books ---------- */
const ADM=()=>S.role==="office"&&S.okey==="admin";
const W={list:null,busy:false,prog:""};
async function load(){try{const j=await apiCall("GET","/api/qpbooks");W.list=j.books||[];}catch(e){W.err=e.message;W.list=[];}render(true);}
const bn=b=>b==="CBSE"?"CBSE":"State Board";
const GR=()=>GRADES.filter(g=>!/KG/.test(g));
const subsOf=g=>{const s=new Set();CLASSES.filter(c=>c.split("-")[0]===g).forEach(c=>(SUBJECTS[c]||[]).forEach(x=>s.add(x)));return [...s];};
PAGES.adbooks={name:"Question paper books",icon:"doc",mod:"core",title:"Question paper books",
  sub:"Upload a PDF of the textbook, guide or question bank for a class, subject and term. Papers that teachers generate for it are written from this book.",
  view(){
    if(!W.list){if(!W.loading){W.loading=true;setTimeout(()=>load().finally(()=>{W.loading=false;}),0);}return `<p class="sub">Loading…</p>`;}
    const g=S.ui.bkg||"10",subs=subsOf(g),sub=subs.includes(S.ui.bks)?S.ui.bks:subs[0]||"";
    const form=card(`<form data-form="bkUp" class="bk-form">
      <div class="field"><label for="bkb">Board</label><select id="bkb" name="board"><option value="Matric"${S.ui.bkb!=="CBSE"?" selected":""}>State Board</option><option value="CBSE"${S.ui.bkb==="CBSE"?" selected":""}>CBSE</option></select></div>
      <div class="field"><label for="bkg">Class</label><select id="bkg" name="grade" data-set="bkg">${GR().map(x=>`<option${x===g?" selected":""}>${x}</option>`).join("")}</select></div>
      <div class="field"><label for="bks">Subject</label><select id="bks" name="sub" data-set="bks">${subs.map(x=>`<option${x===sub?" selected":""}>${esc(x)}</option>`).join("")}</select></div>
      <div class="field"><label for="bkt">Term</label><select id="bkt" name="term">${TERMS.map(([v,l])=>`<option value="${v}"${(S.ui.bkt||"1")===v?" selected":""}>${l}</option>`).join("")}</select></div>
      <div class="field bk-file"><label for="bkf">PDF file</label><input id="bkf" type="file" name="file" accept=".pdf,application/pdf"></div>
      <div class="bk-go"><button class="btn primary"${W.busy?" disabled":""}>${W.busy?esc(W.prog||"Reading…"):"Upload book"}</button></div>
      </form><p class="sub" style="margin-top:8px">Use a PDF with typed text (not a scanned photo). Up to about 300 pages.</p>`,"sheet");
    const rows=W.list.map(b=>`<tr><td>${bn(b.board)}</td><td>Class ${esc(b.grade)}</td><td>${esc(b.sub)}</td><td>${b.term==="all"?"All terms":"Term "+esc(b.term)}</td><td><b>${esc(b.name)}</b><br><small class="sub">${b.pages?b.pages+" pages · ":""}${Math.round(b.chars/1000)}k letters</small></td>
      <td><button class="btn sm" data-act="bkDel" data-id="${b.id}">${S.ui.bkdel===b.id?"Tap again to remove":"Remove"}</button></td></tr>`);
    return form+(rows.length?table(["Board","Class","Subject","Term","Book",""],rows,640):note("No books yet","Upload the first book above. Until then, papers are written from the syllabus chapters.","amber"));
  }};
let LIB=null;
const pdfLib=()=>LIB||(LIB=import(new URL("vendor/pdf.min.mjs",document.baseURI).href).then(m=>{m.GlobalWorkerOptions.workerSrc=new URL("vendor/pdf.worker.min.mjs",document.baseURI).href;return m;}));
async function pdfText(file){
  const pdf=await pdfLib(),doc=await pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
  const out=[],n=Math.min(doc.numPages,400);
  for(let p=1;p<=n;p++){if(p%10===1){W.prog="Reading page "+p+" of "+n+"…";const b=document.querySelector('[data-form="bkUp"] .btn.primary');if(b)b.textContent=W.prog;}
    const pg=await doc.getPage(p),tc=await pg.getTextContent();let line="",lastY=null;const lines=[];
    tc.items.forEach(i=>{const y=Math.round(i.transform[5]);if(lastY!==null&&Math.abs(y-lastY)>2){lines.push(line.trim());line="";}line+=(i.str||"")+(i.hasEOL?"\n":" ");lastY=y;});
    lines.push(line.trim());out.push(lines.filter(Boolean).join("\n"));}
  return {text:out.join("\n\n"),pages:n};
}
FORM.bkUp=async(d,form)=>{
  if(!ADM())return;
  const f=(form||document.querySelector('[data-form="bkUp"]')).querySelector('input[type="file"]').files[0];
  if(!f){toast("Choose the PDF file");return;}
  if(!/\.pdf$/i.test(f.name)){toast("Choose a PDF file");return;}
  if(f.size>80*1024*1024){toast("This PDF is too big (over 80 MB)");return;}
  S.ui.bkb=d.board;S.ui.bkt=d.term;W.busy=true;W.prog="Reading…";render(true);
  try{const r=await pdfText(f);
    if(r.text.replace(/\s/g,"").length<200)throw new Error("No text could be read from this PDF. It may be a scanned picture; upload a PDF with typed text.");
    W.prog="Saving…";render(true);
    const j=await apiCall("POST","/api/qpbooks",{board:d.board,grade:d.grade,sub:d.sub,term:d.term,name:f.name.replace(/\.pdf$/i,""),pages:r.pages,text:r.text.slice(0,600000)});
    W.list=j.books;Object.keys(BK).forEach(x=>delete BK[x]);toast("Book saved · "+r.pages+" pages");}
  catch(e){toast(e.message||"The PDF could not be read");}
  W.busy=false;W.prog="";render(true);};
ACT.bkDel=async d=>{if(S.ui.bkdel!==d.id){S.ui.bkdel=d.id;render(true);setTimeout(()=>{if(S.ui.bkdel===d.id){S.ui.bkdel="";render(true);}},4000);return;}
  try{const j=await apiCall("POST","/api/qpbooks/"+d.id+"/delete",{});W.list=j.books;S.ui.bkdel="";Object.keys(BK).forEach(x=>delete BK[x]);toast("Book removed");render(true);}catch(e){toast(e.message);}};
if(OFFICE_ROLES.admin){const g=OFFICE_ROLES.admin.menu[0][1];if(!g.includes("adbooks")){const i=g.indexOf("adwriters");g.splice(i<0?g.length:i,0,"adbooks");}}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.adbooks="Books";
})();
