/* v97 · Question paper page shaped around the teacher who is logged in (25 Dec 2026, user's request:
   "make the question paper ui and ux relate to each staff")
   - A header with the teacher's name, subjects, classes and where their papers stand.
   - Their own classes as tiles (board, how much of the syllabus is taught, the paper's status) in place of the dropdown,
     on both "Make paper" and "Previous papers".
   - Classes with term books open on the current term.
   - Before a paper is made, the right side shows what the paper will be made from and the teacher's other papers. */
(function(){
if(!PAGES.tqpaper||!window.vvQP)return;
const V=window.vvQP;
const pairsK=()=>myPairs().map(p=>p.join("|"));
const bdName=b=>b==="CBSE"?"CBSE":"State Board";
/* school terms: June–September, October–December, January–May */
const termNow=()=>{const m=new Date().getMonth();return m>=5&&m<=8?"1":m>=9?"2":"3";};
const termBook=x=>{const b=window.SYL_BOOKS&&SYL_BOOKS[(x.b==="CBSE"?"CBSE":"Matric")+"|"+x.g+"|"+x.s];
  return b&&b.term&&b.term.length===x.i.chapters.length&&b.ch.every((c,i)=>c===x.i.chapters[i])?b.term:null;};
function statusOf(k){const P=QP[k],q=QPAPERS[k];
  if(q&&q.status==="forwarded")return q.hr&&q.hr.printed?["Printed by HR office","ok"]:["With HR office","info"];
  if(P)return ["Draft · "+(P.exam||"paper"),"warn"];
  return ["No paper yet","mute"];}
const initials=n=>String(n||"").replace(/\./g," ").split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase()||"?";

function header(){
  const m=me(),ks=pairsK(),xs=ks.map(V.ctxOf),subs=[...new Set(xs.map(x=>x.s))],bds=[...new Set(xs.map(x=>bdName(x.b)))];
  const drafts=ks.filter(k=>QP[k]&&!(QPAPERS[k]&&QPAPERS[k].status==="forwarded")).length,fw=ks.filter(k=>QPAPERS[k]&&QPAPERS[k].status==="forwarded").length;
  return `<section class="qx-me"><span class="sfx-av" aria-hidden="true">${esc(initials(m.n))}</span>
    <div class="qx-mt"><b>${esc(m.n)}</b><span>${esc(subs.join(", "))} · ${ks.length} class${ks.length>1?"es":""} · ${esc(bds.join(" and "))}</span></div>
    <div class="qx-sum"><span><b>${drafts}</b> draft${drafts===1?"":"s"}</span><span><b>${fw}</b> with HR office</span><span><b>${ks.length-drafts-fw}</b> not started</span></div></section>`;}

function tiles(cur){
  const ks=pairsK(),many=new Set(ks.map(k=>k.split("|")[1])).size>1;
  return `<div class="qx-cls" role="group" aria-label="Your classes">${ks.map(k=>{const x=V.ctxOf(k),[st,tone]=statusOf(k),p=x.i.total?Math.round(x.i.done/x.i.total*100):0;
    return `<button type="button" class="qx-tile" data-act="qxPick" data-k="${esc(k)}" aria-pressed="${k===cur}">
      <span class="qx-th"><b>${esc(cl(x.c))}</b>${pill(bdName(x.b),x.b==="CBSE"?"info":"acc")}</span>
      ${many?`<span class="qx-sub">${esc(x.s)}</span>`:""}
      <span class="qx-bar" aria-hidden="true"><i style="width:${p}%"></i></span>
      <span class="qx-tx">${x.i.done} of ${x.i.total} chapters taught</span>
      <span class="qx-st t-${tone}">${esc(st)}</span></button>`;}).join("")}</div>`;}

/* before a paper is made: what it will be made from, and the teacher's other papers */
function readyPanel(k){
  const x=V.ctxOf(k),done=x.i.chapters.slice(0,x.i.done),t=(S.ui.qpterm&&S.ui.qpterm[k])||"all",tm=termBook(x);
  const others=pairsK().filter(o=>o!==k&&(QP[o]||QPAPERS[o]));
  return `<div class="card sheet qx-ready"><span class="flabel">Ready to make</span>
    <h3>${esc(cl(x.c))} · ${esc(x.s)}</h3>
    <p class="sub">${esc(x.i.book||bdName(x.b)+" syllabus")}${tm&&t!=="all"?` · Term ${t} book`:""}</p>
    <div class="qx-facts"><div><b>${x.i.done}</b><span>chapters taught</span></div><div><b>${x.i.total-x.i.done}</b><span>still to teach</span></div><div><b>${esc(bdName(x.b))}</b><span>paper pattern</span></div></div>
    ${done.length?`<span class="flabel">Questions can come from</span><ol class="qx-done">${done.map(c=>`<li>${esc(c)}</li>`).join("")}</ol>`
      :`<p class="qx-hint">No chapter is marked finished in Syllabus yet, so there is nothing to set a paper from.</p>`}
    <p class="sub">Pick the chapters and counts on the left, then press <b>Generate paper</b>. You can change every question before you download it.</p>
    ${others.length?`<span class="flabel">Your other papers</span><div class="qx-oth">${others.map(o=>{const y=V.ctxOf(o),[st,tone]=statusOf(o);
      return `<button type="button" data-act="qxPick" data-k="${esc(o)}"><b>${esc(cl(y.c))} · ${esc(y.s)}</b><span class="qx-st t-${tone}">${esc(st)}</span></button>`;}).join("")}</div>`:""}</div>`;}

/* terms are only for classes 1–7 (UKG too); from class 8 the paper follows the book */
const termClass=x=>/^(UKG|LKG|[1-7])$/.test(String(x.g));
const partsOf=x=>{const b=window.SYL_BOOKS&&SYL_BOOKS[(x.b==="CBSE"?"CBSE":"Matric")+"|"+x.g+"|"+x.s];
  return b&&b.parts&&b.part&&b.part.length===x.i.chapters.length&&b.ch.every((c,i)=>c===x.i.chapters[i])?b:null;};
const partNow=k=>(S.ui.qxPart&&S.ui.qxPart[k])||"all";
function bookBlock(k,x){
  const pb=partsOf(x),n=x.i.chapters.length,pn=partNow(k);
  const idx=pb&&pn!=="all"?pb.part.map((v,i)=>v===+pn?i:-1).filter(i=>i>=0):[...Array(n).keys()];
  const rng=idx.length?(idx[0]+1)+"–"+(idx[idx.length-1]+1):"—";
  return `<span class="flabel" style="display:block;margin-top:14px">Book</span>
    <div class="qx-book"><b>${x.i.book?esc(x.i.book):"Book not named yet"}</b><span>${n} chapters · ${bdName(x.b)}${x.i.book?"":" · add the book and its chapters in Syllabus"}</span></div>
    ${pb?`<div class="seg qt-terms" role="group" aria-label="Part of the book">${pb.parts.map((l,i)=>`<button type="button" data-act="qxPart" data-p="${i}" aria-pressed="${pn===String(i)}">${esc(l)}</button>`).join("")}<button type="button" data-act="qxPart" data-p="all" aria-pressed="${pn==="all"}">Whole book</button></div>`:""}
    <p class="sub qt-note">${pb&&pn!=="all"?`${esc(pb.parts[+pn])}: chapters ${rng} of ${n}.`:`Questions from the whole book, chapters 1–${n}.`}</p>`;}
const base=PAGES.tqpaper.view;
PAGES.tqpaper.sub="Your classes and papers: pick a class, choose what to ask, then check every question and download.";
PAGES.tqpaper.view=function(){
  if(S.role!=="teacher")return base.apply(this,arguments);
  const ks=pairsK();if(!ks.length)return base.apply(this,arguments);
  const k=V.curKey(),x=V.ctxOf(k);
  /* classes with term books open on the current term, once */
  S.ui.qpterm=S.ui.qpterm||{};S.ui.qxTermSet=S.ui.qxTermSet||{};
  if(!S.ui.qxTermSet[k]){S.ui.qxTermSet[k]=1;const tm=termClass(x)&&termBook(x);
    if(tm&&!S.ui.qpterm[k]){const t=termNow(),idx=tm.map((v,i)=>v===+t?i:-1).filter(i=>i>=0);
      if(idx.length){S.ui.qpterm[k]=t;S.ui.qbch=S.ui.qbch||{};S.ui.qbch[k]=idx;}}}
  if(!termClass(x))S.ui.qpterm[k]="all";
  let h=base.apply(this,arguments);
  if(!termClass(x))h=h.replace(/<span class="flabel" style="display:block;margin-top:14px">Term<\/span>[\s\S]*?<p class="sub qt-note">[\s\S]*?<\/p>/,bookBlock(k,x));
  /* the tiles replace the class dropdowns */
  h=h.replace(/<div class="field"><label for="ui-qpk">[\s\S]*?<\/select><\/div>/,"");
  h=h.replace(/<div class="row"><div class="field"><label for="ui-qpk">[\s\S]*?<\/select><\/div><\/div>/,"");
  h=h.replace(/<div class="card sheet">\s*<div class="empty" style="padding:28px 10px">Choose the chapters[\s\S]*?<\/div>\s*<\/div>/,readyPanel(k));
  /* header and tiles go just under the Make paper / Previous papers tabs */
  const top=header()+tiles(k);
  return /<div class="subtabs" role="tablist">[\s\S]*?<\/div>/.test(h)?h.replace(/(<div class="subtabs" role="tablist">[\s\S]*?<\/div>)/,top+"$1"):top+h;
};
ACT.qxPick=d=>{if(!pairsK().includes(d.k))return;S.ui.qpk=d.k;render(true);
  const el=document.querySelector('.qx-tile[aria-pressed="true"]');if(el&&el.scrollIntoView)el.scrollIntoView({block:"nearest",inline:"nearest"});};
ACT.qxPart=d=>{const k=V.curKey(),x=V.ctxOf(k),pb=partsOf(x);if(!pb&&d.p!=="all")return;
  S.ui.qxPart=S.ui.qxPart||{};S.ui.qxPart[k]=d.p;S.ui.qbch=S.ui.qbch||{};
  S.ui.qbch[k]=d.p==="all"?x.i.chapters.map((_,i)=>i):pb.part.map((v,i)=>v===+d.p?i:-1).filter(i=>i>=0);render(true);};
READ_ACTS.add("qxPick");READ_ACTS.add("qxPart");
})();
