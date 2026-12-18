"use strict";
/* v75 · Question papers written by the AI (Gemini on the server), class and subject wise (18 Dec 2026).
   The teacher's class, subject, board, chosen syllabus chapters, exam, difficulty and pattern go to Gemini;
   it answers in JSON. The key stays on the server (grammar.js: GEMINI_API_KEY or gemini.key). */
const grammar=require("./grammar.js");
const BOARD={CBSE:"CBSE (NCERT syllabus)",Matric:"Tamil Nadu State Board (Samacheer Kalvi syllabus)"};
const LANG={Hindi:"Write every question, option and answer in Hindi (Devanagari script).",Tamil:"Write every question, option and answer in Tamil (Tamil script)."};
/* what each difficulty means: the State Board and CBSE use different kinds of questions */
const DIFF={
  Matric:{
    Easy:{say:"EASY = BOOK BACK questions only: questions like the exercise questions printed at the end of each lesson in the Tamil Nadu State Board (Samacheer Kalvi) textbook. Direct, straight from the lesson, the kind students practise most.",kinds:["Book back"]},
    Hard:{say:"HARD = INTERIOR and TRICKY questions only. Interior questions come from inside the lesson text (definitions, facts, examples, diagrams and activities in the lesson), not from the book back exercises. Tricky questions test real understanding: application, reasoning, 'why' and 'what if', small twists on familiar ideas.",kinds:["Interior","Tricky"]},
    Mixed:{say:"MIXED = BOOK BACK, INTERIOR and TRICKY together: about 40% book back, 40% interior and 20% tricky, spread through the paper.",kinds:["Book back","Interior","Tricky"]}},
  CBSE:{
    Easy:{say:"EASY = NCERT TEXTBOOK questions only: questions like the NCERT in-text questions and the end-of-chapter exercises. Direct and straightforward.",kinds:["NCERT"]},
    Hard:{say:"HARD = HOTS and TRICKY questions only: competency-based questions that apply the concept to a new situation, analysis and reasoning, assertion–reason where the pattern asks for it, NCERT Exemplar level, and tricky questions that test real understanding.",kinds:["HOTS","Tricky"]},
    Mixed:{say:"MIXED = NCERT, HOTS and TRICKY together: about 50% NCERT textbook style, 30% HOTS / competency-based and 20% tricky, spread through the paper.",kinds:["NCERT","HOTS","Tricky"]}}};
const TYPE={mcq:"multiple choice with exactly 4 options",fib:"fill in the blank (use ______ for the blank)",short:"short answer",long:"long answer",case:"case-based / source-based question with a short passage and sub-parts"};
const SYSTEM=`You are an experienced Indian school teacher who sets exam question papers.
Write original, clear, age-appropriate questions that match the class level and the board's syllabus exactly.
Use only the chapters given. Spread questions fairly across those chapters. Never repeat a question.
Follow the pattern exactly: the number of questions and the marks in each section.
Multiple choice questions have exactly 4 options and one correct answer.
Keep answers short: for multiple choice and fill in the blank, only the correct answer; for short answers, one or two lines; for long answers, 3 to 5 key points in one line separated by semicolons.
Use simple Indian English with British spelling unless another language is asked for.
Write maths as plain text that prints well: use √, ², ³, π, ×, ÷, ½ and fractions like 3/4. Never use LaTeX or backslashes.
Follow the difficulty rule exactly and label every question with its kind.
Reply with JSON only: {"questions":[{"section":0,"type":"mcq","marks":1,"kind":"...","question":"...","options":["...","...","...","..."],"answer":"...","chapter":"..."}]}`;
/* any LaTeX that slips through becomes plain symbols */
const clean=t=>String(t).replace(/\\sqrt\{([^}]*)\}/g,"√($1)").replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g,"$1/$2").replace(/\^\{?2\}?/g,"²").replace(/\^\{?3\}?/g,"³").replace(/\\pi/g,"π").replace(/\\times/g,"×").replace(/\\div/g,"÷").replace(/\\le(q)?/g,"≤").replace(/\\ge(q)?/g,"≥").replace(/\\neq/g,"≠").replace(/\$+/g,"").replace(/\\[a-zA-Z]+/g,"").replace(/[{}]/g,"");
/* at most 5 requests at a time for the whole school, so many teachers at once stay within the per-minute limit */
/* fastest first; each model has its own free allowance, so a busy or used-up one is skipped */
const MODELS=["gemini-flash-lite-latest","gemini-flash-latest"];
let RUNNING=0;const WAITING=[];
/* and no more than QP_RPM requests in any minute (the free plan's per-minute limit): later ones wait their turn */
const RPM=Math.max(4,+process.env.QP_RPM||12),SENT=[];
async function paced(){for(;;){const now=Date.now();while(SENT.length&&now-SENT[0]>60000)SENT.shift();if(SENT.length<RPM){SENT.push(now);return;}await new Promise(z=>setTimeout(z,60000-(now-SENT[0])+50));}}
function gate(fn){return new Promise(ok=>{const go=async()=>{RUNNING++;try{await paced();ok(await fn());}finally{RUNNING--;const n=WAITING.shift();if(n)n();}};RUNNING<5?go():WAITING.push(go);});}
const S=(v,n)=>String(v==null?"":v).replace(/\s+/g," ").trim().slice(0,n);
async function write(b){
  const cls=S(b.cls,20),sub=S(b.sub,60),grade=S(b.grade,10)||cls.split("-")[0],board=BOARD[b.board]||BOARD.Matric;
  const chapters=(Array.isArray(b.chapters)?b.chapters:[]).map(x=>S(x,120)).filter(Boolean).slice(0,40);
  const sections=(Array.isArray(b.sections)?b.sections:[]).slice(0,10).map((x,i)=>({i,t:S(x.t,40)||("Section "+(i+1)),n:Math.max(0,Math.min(40,parseInt(x.n,10)||0)),m:Math.max(1,Math.min(20,parseInt(x.m,10)||1)),type:TYPE[x.type]?x.type:"short",d:S(x.d,80)})).filter(x=>x.n>0);
  const want=sections.reduce((a,x)=>a+x.n,0);
  if(!sub||!chapters.length||!want)return {err:"Choose the chapters and the questions first."};
  if(want>80)return {err:"That is too many questions for one paper."};
  const bd=b.board==="CBSE"?"CBSE":"Matric",dk=["Easy","Hard","Mixed"].includes(b.diff)?b.diff:"Mixed",D=DIFF[bd][dk];
  const head=[`Class: ${grade==="UKG"?"UKG":"Class "+grade} (section ${cls})`,`Subject: ${sub}`,`Board: ${board}`,`Exam: ${S(b.exam,60)||"Unit test"}`,`Difficulty rule: ${D.say}\nLabel each question's "kind" as one of: ${D.kinds.join(", ")}.`,
    `Chapters to cover:\n${chapters.map((c,i)=>(i+1)+". "+c).join("\n")}`].join("\n\n");
  const tail=[LANG[sub]||"",b.note?`Teacher's note: ${S(b.note,400)}`:""].filter(Boolean).join("\n\n");
  /* small batches of about 6 questions, all written at the same time: each comes back in a few seconds.
     Batches of one section look at different chapters so they don't repeat each other. */
  const jobs=[];sections.forEach(x=>{const parts=Math.max(1,Math.ceil(x.n/8));let left=x.n;
    for(let j=0;j<parts;j++){const n=Math.ceil(left/(parts-j));left-=n;
      const focus=parts>1&&chapters.length>1?chapters.filter((_,ci)=>ci%parts===j%parts):chapters;
      jobs.push({x,n,ask:x.m<=2?n+1:n,focus:focus.length?focus:chapters,part:j,parts});}});
  const one=async job=>{const x=job.x;
    const prompt=head+(job.parts>1?`\n\nFor this batch use mainly these chapters: ${job.focus.join("; ")}.`:"")+`\n\nWrite only this part of the paper (use "section": ${x.i} for every question):\n${x.t}${x.d?" ("+x.d+")":""}: exactly ${job.ask} question${job.ask>1?"s":""} of ${x.m} mark${x.m>1?"s":""} each, ${TYPE[x.type]}.`+(tail?"\n\n"+tail:"");
    const opt={maxTokens:Math.min(6000,500+job.ask*(x.m>=4?300:130)),timeout:20000,models:MODELS};
    let r=await gate(()=>grammar.askJSON(SYSTEM,prompt,opt));
    for(const wait of [1500,6000]){if(!r.err||r.err==="nokey")break;await new Promise(z=>setTimeout(z,wait));r=await gate(()=>grammar.askJSON(SYSTEM,prompt,opt));}
    return {...r,sec:x.i,want:job.ask};};
  const res=await Promise.all(jobs.map(one));
  /* one top-up round: ask again only for what is still missing in each section */
  const have={};res.forEach(x=>{const n=x.data&&Array.isArray(x.data.questions)?Math.min(x.want,x.data.questions.length):0;have[x.sec]=(have[x.sec]||0)+n;});
  const miss=sections.filter(x=>(have[x.i]||0)<x.n).map(x=>({x,n:x.n-(have[x.i]||0),ask:x.n-(have[x.i]||0)+1,focus:chapters,part:0,parts:1}));
  if(miss.length&&!res.every(x=>x.err==="nokey")){await new Promise(z=>setTimeout(z,1200));res.push(...await Promise.all(miss.map(one)));}
  const bad=res.find(r=>r.err);
  if(bad&&res.every(r=>r.err))return {err:bad.err==="nokey"?"Paper writing is not set up on the school server yet.":"The paper could not be written right now. Please try again in a minute."};
  const r={model:(res.find(x=>x.model)||{}).model,data:{questions:res.flatMap(x=>x.data&&Array.isArray(x.data.questions)?x.data.questions.slice(0,x.want).map(q=>({...q,section:x.sec})):[])}};
  const list=r.data.questions.map(q=>{
    const sec=sections.find(x=>x.i===+q.section)||sections.find(x=>x.m===+q.marks)||sections[0];
    const opts=Array.isArray(q.options)?q.options.map(o=>clean(S(o,200))).filter(Boolean).slice(0,4):null;
    const kind=D.kinds.find(k=>k.toLowerCase()===String(q.kind||"").toLowerCase())||D.kinds[0];
    return {kind,sec:sec.i,type:sec.type,marks:sec.m,q:clean(S(q.question,1200)),opts:sec.type==="mcq"&&opts&&opts.length>=2?opts:undefined,a:clean(S(q.answer,600))||"—",chName:S(q.chapter,120)};
  }).filter(q=>q.q.length>3);
  /* no repeated question, then exactly the asked number per section (the spares fill any gap) */
  const seen=new Set(),uniq=list.filter(q=>{const k=q.q.toLowerCase().replace(/[^a-z0-9\u0900-\u0bff]+/g," ").trim();if(seen.has(k))return false;seen.add(k);return true;});
  const out=[];sections.forEach(x=>{out.push(...uniq.filter(q=>q.sec===x.i).slice(0,x.n));});
  return {questions:out,model:r.model,asked:want};
}
module.exports={write,ready:()=>grammar.hasKey()};
