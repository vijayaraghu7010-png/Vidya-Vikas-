/* v75 · Question paper: "Write with Gemini", class and subject wise (18 Dec 2026, user's request)
   Sends the teacher's class, subject, board, chosen syllabus chapters, exam, difficulty, pattern and note
   to the school server (POST /api/ai/qpaper), which asks Gemini. The answer becomes a normal paper (QP[k]):
   every question can still be replaced, edited or removed, then downloaded or forwarded to the HR office.
   If Gemini returns too few, the rest are filled from the sample bank and marked "check it". */
(function(){
if(!PAGES.tqpaper||!window.vvQP)return;
const V=window.vvQP;
const TYPEOF=(s)=>s.type==="mcq"?"mcq":s.type==="case"?"case":s.m>=4?"long":"short";

/* the paper the teacher set up: board pattern (sections) or school pattern (counts) */
function plan(k){
  const x=V.ctxOf(k),A=V.analyse(x.b,x.g,x.s,x.i.chapters),pats=V.patternsFor(x,A);
  const mode=pats.some(p=>p[0]===S.ui.qbm)||S.ui.qbm==="school"?S.ui.qbm:(pats.length?pats[0][0]:"school");
  const chIdx=(S.ui.qbch&&S.ui.qbch[k])||x.i.chapters.map((_,i)=>i);
  const chapters=chIdx.map(i=>x.i.chapters[i]).filter(Boolean);
  if(mode!=="school"){const pat=pats.find(p=>p[0]===mode)[1];
    return {x,chapters,pat,sections:pat.secs.map(s=>({t:s.t,d:s.d,n:s.n,m:s.m,type:TYPEOF(s),ask:s.ask||0,either:!!s.either}))};}
  const counts=(S.ui.qpc&&S.ui.qpc[k])||qpDefaults(x.c);
  return {x,chapters:chapters.length?chapters:((S.ui.qpt&&S.ui.qpt[k])||[]),pat:null,
    sections:QP_TYPES.map(([t,,title])=>({t:title,d:"",n:counts[t]||0,m:qpMarks(x.c,t),type:t})).filter(s=>s.n>0)};
}

/* the page: Gemini is the main button; the older way stays beside it */
const base=PAGES.tqpaper.view;
PAGES.tqpaper.view=function(){
  let h=base.apply(this,arguments);
  if(S.role!=="teacher"||(S.ui.qbt&&S.ui.qbt!=="make"))return h;
  const k=V.curKey(),busy=QP_BUSY[k]==="gemini";
  h=h.replace(/(<button class="btn primary" data-act="(?:qpGen|qbGen)"([^>]*)>)([^<]*)(<\/button>)/,(m,open,attrs,label,close)=>
    `<span class="qg-btns"><button class="btn" data-act="${/qbGen/.test(open)?"qbGen":"qpGen"}"${attrs}>${/qbGen/.test(open)?"From previous papers":"From the sample bank"}</button><button class="btn primary qg-go" data-act="qgGen"${busy?" disabled":""}>✦ Write with Gemini</button></span>`);
  if(busy)h=h.replace(/<b>(The AI is writing your paper…|Making the paper from previous years…)<\/b>/,"<b>Gemini is writing your paper…</b>");
  h=h.replace(/(AI assisted · demo|From previous papers)<\/span>/,"$1 · Gemini ready</span>");
  return h;
};
ACT.qgGen=async()=>{
  const k=V.curKey();
  const st=QPAPERS[k];if(st&&st.status==="forwarded"){toast("This paper is with the HR office. Take it back first to change it.");return;}
  const p=plan(k);
  if(!p.chapters.length){toast("Choose at least one chapter");return;}
  if(!p.sections.length){toast("Add at least one question");return;}
  const noteEl=document.getElementById("qpnote");S.ui.qpnote=noteEl?noteEl.value.trim():"";
  const exam=tab("qpx","Unit test"),diff=tab("qpd","Mixed");
  QP_BUSY[k]="gemini";render(true);
  try{
    const r=await apiCall("POST","/api/ai/qpaper",{cls:p.x.c,sub:p.x.s,grade:p.x.g,board:p.x.b,exam,diff,chapters:p.chapters,sections:p.sections,note:S.ui.qpnote});
    const qs=[],used=new Set();let filled=0;
    p.sections.forEach((s,si)=>{
      const got=r.questions.filter(q=>q.sec===si);
      got.forEach(q=>{used.add(q.q);qs.push({type:s.type==="case"?"long":s.type,marks:s.m,q:q.q,...(q.opts?{opts:q.opts}:{}),a:q.a||"—",sec:p.pat?si:undefined,chName:q.chName||"",src:"Written by Gemini · check it",ai:1});});
      for(let n=got.length;n<s.n;n++){const P0={c:p.x.c,s:p.x.s,topics:qpTopics(p.x.c,p.x.s).map(t=>t.n),diff};
        const t=s.type==="case"?"long":s.type,z=qpOne(P0,["mcq","fib","short","long"].includes(t)?t:"short",used)||{q:"Write a question on "+(p.chapters[n%p.chapters.length]||p.x.s)+".",a:"—"};
        used.add(z.q);filled++;qs.push({...z,type:t,marks:s.m,sec:p.pat?si:undefined,chName:p.chapters[n%p.chapters.length]||"",ai:1,src:"Sample question (Gemini was busy) · press ↻ for a Gemini question"});}
    });
    if(p.pat&&p.pat.secs.some(s=>s.either))p.pat.secs.forEach((s,si)=>{if(s.either)qs.filter(q=>q.sec===si).forEach((q,ix)=>{if(ix%2===0)q.orNext=true;});});
    const P=p.pat?{c:p.x.c,s:p.x.s,exam,diff,topics:p.chapters,counts:{},note:S.ui.qpnote,qs,sections:p.sections.map(s=>({t:s.t,d:s.d,m:s.m,ask:s.ask,either:s.either})),total:p.pat.total,time:p.pat.time,inst:p.pat.inst,patName:p.pat.name+" · "+V.bname(p.x.b)+" · written by Gemini",made:now()}
      :{c:p.x.c,s:p.x.s,exam,diff,topics:p.chapters,counts:Object.fromEntries(p.sections.map(s=>[s.type,s.n])),note:S.ui.qpnote,qs,patName:"School pattern · written by Gemini",made:now()};
    QP[k]=P;delete QP_BUSY[k];
    audit(`Gemini wrote a ${exam.toLowerCase()} paper for ${p.x.c} ${p.x.s} (${qs.length-filled} of ${qs.length} questions)`,"Staff only");
    if(S.page==="tqpaper")render(true);
    toast(filled?`Paper ready · Gemini was busy, so ${filled} of ${qs.length} are sample questions. Press ↻ on those for a Gemini question.`:`Paper ready · ${qs.length} questions written by Gemini. Check every question.`);
    if(typeof queueFlush==="function")queueFlush();
  }catch(e){delete QP_BUSY[k];render(true);toast(e.message||"Gemini could not write the paper");}
};
/* ↻ on a Gemini question: ask Gemini for one new question of the same kind */
const baseRe=ACT.qpRe;
ACT.qpRe=async function(d,el,e){
  const k=V.curKey(),P=QP[k],q=P&&P.qs[+d.i];
  if(!q||!q.ai)return baseRe.call(this,d,el,e);
  const st=QPAPERS[k];if(st&&st.status==="forwarded"){toast("This paper is with the HR office. Take it back first to change it.");return;}
  const x=V.ctxOf(k);toast("Asking Gemini for another question…");
  try{const r=await apiCall("POST","/api/ai/qpaper",{cls:x.c,sub:x.s,grade:x.g,board:x.b,exam:P.exam,diff:P.diff,chapters:q.chName?[q.chName]:P.topics,
      sections:[{t:"One question",n:1,m:q.marks,type:q.opts?"mcq":q.type}],note:"Write a different question from: "+q.q.slice(0,300)});
    const z=r.questions[0];if(!z){toast("Gemini gave no question; try again");return;}
    P.qs[+d.i]={...q,src:"Written by Gemini · check it",q:z.q,opts:q.opts?(z.opts||q.opts):undefined,a:z.a||"—",chName:z.chName||q.chName};render(true);toast("Question replaced by Gemini");}
  catch(err){toast(err.message);}
};
})();
