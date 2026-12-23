/* v75 · Question paper: "Write with AI", class and subject wise (18 Dec 2026, user's request)
   Sends the teacher's class, subject, board, chosen syllabus chapters, exam, difficulty, pattern and note
   to the school server (POST /api/ai/qpaper). The answer becomes a normal paper (QP[k]):
   every question can still be replaced, edited or removed, then downloaded or forwarded to the HR office.
   Difficulty (the same words, different questions by board):
     State Board: Easy = book back · Hard = interior and tricky · Mixed = book back, interior and tricky
     CBSE:        Easy = NCERT textbook · Hard = HOTS and tricky · Mixed = NCERT, HOTS and tricky
   No brand or "AI" wording on screen (user's request). */
(function(){
if(!PAGES.tqpaper||!window.vvQP)return;
const V=window.vvQP;
const TYPEOF=(s)=>s.type==="mcq"?"mcq":s.type==="case"?"case":s.m>=4?"long":"short";
const DIFF={
  Matric:{Easy:["Easy","Book back","Questions like the exercises at the end of each lesson"],
          Mixed:["Mixed","Book back + interior + tricky","About 40% book back, 40% interior, 20% tricky"],
          Hard:["Hard","Interior and tricky","From inside the lesson, plus tricky thinking questions"]},
  CBSE:  {Easy:["Easy","NCERT textbook","Like the NCERT in-text and exercise questions"],
          Mixed:["Mixed","NCERT + HOTS + tricky","About 50% NCERT, 30% HOTS, 20% tricky"],
          Hard:["Hard","HOTS and tricky","Competency-based, application and tricky questions"]}};
const dOf=b=>DIFF[b==="CBSE"?"CBSE":"Matric"];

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
const diffNow=()=>["Easy","Mixed","Hard"].includes(S.ui.qpd)?S.ui.qpd:"Mixed";

/* the page: "Write with AI" is the main button; the older ways stay beside it */
const base=PAGES.tqpaper.view;
PAGES.tqpaper.view=function(){
  let h=base.apply(this,arguments);
  if(S.role!=="teacher"||(S.ui.qbt&&S.ui.qbt!=="make"))return h;
  const k=V.curKey();if(!k)return h; /* v90: a new teacher with no classes yet */
  const busy=QP_BUSY[k]==="ai",x=V.ctxOf(k),D=dOf(x.b),cur=diffNow();
  /* drafts made with the earlier version: relabel without the AI's name */
  {const P0=QP[k];if(P0&&P0.qs)P0.qs.forEach(q=>{if(q.src&&/gemini/i.test(q.src))q.src=q.src.replace(/\s*·?\s*written by gemini\s*·?\s*/i," · ").replace(/gemini|\bAI written\b|\bAI\b/ig,"").replace(/^\s*·\s*|\s*·\s*$/g,"").trim()||"Check it";});
   if(P0&&P0.patName&&/gemini/i.test(P0.patName))P0.patName=P0.patName.replace(/\s*·\s*written by gemini/i,"");}
  h=h.replace(/(<button class="btn primary" data-act="(?:qpGen|qbGen)"([^>]*)>)([^<]*)(<\/button>)/,(m,open,attrs)=>
    `<span class="qg-btns"><button class="btn" data-act="${/qbGen/.test(open)?"qbGen":"qpGen"}"${attrs}>${/qbGen/.test(open)?"From previous papers":"From the sample bank"}</button><button class="btn primary qg-go" data-act="qgGen"${busy?" disabled":""}>✦ Generate paper</button></span>`);
  /* one difficulty choice for both patterns, with what it means for this class's board */
  h=h.replace(/<span class="flabel" style="display:block;margin-top:14px">Difficulty<\/span>\s*<div class="seg" role="group" aria-label="Difficulty">[\s\S]*?<\/div>/,"");
  const dblock=`<span class="flabel" style="display:block;margin-top:14px">Difficulty · ${x.b==="CBSE"?"CBSE":"State Board"}</span>
    <div class="qg-diff" role="group" aria-label="Difficulty">${["Easy","Mixed","Hard"].map(kk=>{const [l,t,dd]=D[kk];return `<button type="button" data-ui="qpd:${kk}" aria-pressed="${cur===kk}"><b>${l}</b><span>${t}</span><small>${dd}</small></button>`;}).join("")}</div>`;
  h=h.replace(/(<div class="field" style="margin-top:14px"><label for="qpnote">)/,dblock+"$1");
  h=h.replace(/Read every question before you forward the paper\./,"<b>Generate paper</b> writes new questions from the chosen chapters at the chosen difficulty. Read every question before you forward the paper.");
  h=h.replace(/<b>How the paper is made<\/b>Questions are chosen[\s\S]*?<\/div>/,"<b>How the paper is made</b><b>Generate paper</b> writes new questions for this class and subject from the chosen chapters, at the chosen difficulty. <b>From the sample bank</b> uses the school's built-in questions. Read every question before you forward the paper.</div>");
  if(busy)h=h.replace(/<b>(Writing your paper…|Making the paper from previous years…)<\/b>/,"<b>Writing your paper…</b>");
  return h;
};
const srcOf=k=>(k?k+" · ":"")+"check it";
ACT.qgGen=async()=>{
  const k=V.curKey();if(!k)return;
  const st=QPAPERS[k];if(st&&st.status==="forwarded"){toast("This paper is with the HR office. Take it back first to change it.");return;}
  const p=plan(k);
  if(!p.chapters.length){toast("Choose at least one chapter");return;}
  if(!p.sections.length){toast("Add at least one question");return;}
  const noteEl=document.getElementById("qpnote");S.ui.qpnote=noteEl?noteEl.value.trim():"";
  const exam=tab("qpx","Unit test"),diff=diffNow();
  QP_BUSY[k]="ai";render(true);
  try{
    /* v80: the server answers within its time limit; what is still missing is asked for again (up to 2 more times) */
    const term=(S.ui.qpterm&&S.ui.qpterm[k])||"all";
    const body={cls:p.x.c,sub:p.x.s,grade:p.x.g,board:p.x.b,exam,diff,term,chapters:p.chapters,sections:p.sections,note:S.ui.qpnote};
    /* v92: when the free limit for this minute is used up, wait the few seconds the server says and try once more */
    let r;try{r=await apiCall("POST","/api/ai/qpaper",body);}
    catch(e){const w=e.status===429&&+((/about (\d+) seconds/.exec(e.message)||[])[1]);if(!(w&&w<=30))throw e;
      toast(`Paper writing is busy · trying again in ${w} seconds`);await new Promise(z=>setTimeout(z,w*1000+300));r=await apiCall("POST","/api/ai/qpaper",body);}
    for(let round=0;round<2&&r.short&&r.short.length;round++){
      const want=r.short.filter(x=>x.n>0);if(!want.length)break;
      const secs=want.map(x=>({...p.sections[x.i],n:x.n}));
      let more;try{more=await apiCall("POST","/api/ai/qpaper",{...body,sections:secs,note:(S.ui.qpnote?S.ui.qpnote+" ":"")+"Do not repeat: "+r.questions.slice(-12).map(q=>q.q.slice(0,60)).join(" | ")});}catch(e){break;}
      const have=new Set(r.questions.map(q=>q.q.toLowerCase()));
      (more.questions||[]).forEach(q=>{const real=want[q.sec];if(!real)return;if(have.has(q.q.toLowerCase()))return;have.add(q.q.toLowerCase());r.questions.push({...q,sec:real.i});});
      r.short=p.sections.map((s,i)=>({i,n:s.n-r.questions.filter(q=>q.sec===i).length})).filter(x=>x.n>0);
    }
    const qs=[],used=new Set();let filled=0;
    p.sections.forEach((s,si)=>{
      const got=r.questions.filter(q=>q.sec===si);
      got.forEach(q=>{used.add(q.q);qs.push({type:s.type==="case"?"long":s.type,marks:s.m,q:q.q,...(q.opts?{opts:q.opts}:{}),a:q.a||"—",sec:p.pat?si:undefined,chName:q.chName||"",kind:q.kind||"",src:srcOf(q.kind),ai:1});});
      for(let n=got.length;n<s.n;n++){const P0={c:p.x.c,s:p.x.s,topics:qpTopics(p.x.c,p.x.s).map(t=>t.n),diff};
        const t=s.type==="case"?"long":s.type,z=qpOne(P0,["mcq","fib","short","long"].includes(t)?t:"short",used)||{q:"Write a question on "+(p.chapters[n%p.chapters.length]||p.x.s)+".",a:"—"};
        used.add(z.q);filled++;qs.push({...z,type:t,marks:s.m,sec:p.pat?si:undefined,chName:p.chapters[n%p.chapters.length]||"",ai:1,src:"Sample question · press ↻ for a new one"});}
    });
    if(p.pat&&p.pat.secs.some(s=>s.either))p.pat.secs.forEach((s,si)=>{if(s.either)qs.filter(q=>q.sec===si).forEach((q,ix)=>{if(ix%2===0)q.orNext=true;});});
    const P=p.pat?{c:p.x.c,s:p.x.s,exam,diff,term,topics:p.chapters,counts:{},note:S.ui.qpnote,qs,sections:p.sections.map(s=>({t:s.t,d:s.d,m:s.m,ask:s.ask,either:s.either})),total:p.pat.total,time:p.pat.time,inst:p.pat.inst,patName:p.pat.name+" · "+V.bname(p.x.b),made:now()}
      :{c:p.x.c,s:p.x.s,exam,diff,term,topics:p.chapters,counts:Object.fromEntries(p.sections.map(s=>[s.type,s.n])),note:S.ui.qpnote,qs,made:now()};
    QP[k]=P;delete QP_BUSY[k];
    audit(`Generated a ${exam.toLowerCase()} paper for ${p.x.c} ${p.x.s} (${diff}, ${qs.length} questions)`,"Staff only");
    if(S.page==="tqpaper")render(true);
    toast(filled?`Paper ready · ${filled} of ${qs.length} are sample questions (the server was busy). Press ↻ on them for new ones.`:`Paper ready · ${qs.length} questions (${diff}). Check every question.`);
    if(typeof queueFlush==="function")queueFlush();
  }catch(e){delete QP_BUSY[k];render(true);toast(e.message||"The paper could not be written. Please try again.");}
};
/* ↻ on an AI question: one new question of the same kind and difficulty */
const baseRe=ACT.qpRe;
ACT.qpRe=async function(d,el,e){
  const k=V.curKey(),P=QP[k],q=P&&P.qs[+d.i];
  if(!q||!q.ai)return baseRe.call(this,d,el,e);
  const st=QPAPERS[k];if(st&&st.status==="forwarded"){toast("This paper is with the HR office. Take it back first to change it.");return;}
  const x=V.ctxOf(k);toast("Writing another question…");
  try{const r=await apiCall("POST","/api/ai/qpaper",{cls:x.c,sub:x.s,grade:x.g,board:x.b,exam:P.exam,term:P.term||"all",diff:["Easy","Mixed","Hard"].includes(P.diff)?P.diff:"Mixed",chapters:q.chName?[q.chName]:P.topics,
      sections:[{t:"One question",n:1,m:q.marks,type:q.opts?"mcq":q.type}],note:"Write a different question from: "+q.q.slice(0,300)});
    const z=r.questions[0];if(!z){toast("No new question came back; please try again");return;}
    P.qs[+d.i]={...q,kind:z.kind||q.kind,src:srcOf(z.kind||q.kind),q:z.q,opts:q.opts?(z.opts||q.opts):undefined,a:z.a||"—",chName:z.chName||q.chName};render(true);toast("Question replaced");}
  catch(err){toast(err.message);}
};
})();
