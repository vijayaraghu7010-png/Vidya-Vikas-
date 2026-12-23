"use strict";
/* v75 · Question papers written by the AI (Gemini on the server), class and subject wise (18 Dec 2026).
   The teacher's class, subject, board, chosen syllabus chapters, exam, difficulty and pattern go to Gemini;
   it answers in JSON. The key stays on the server (grammar.js: GEMINI_API_KEY or gemini.key). */
const brain=require("./aibrain.js");
/* v80: several free services, switched automatically (aibrain.js); every paper has a time budget so the
   server answers before Vercel's 30-second limit (504) — what is missing is asked for in a second request */
const BUDGET=+process.env.QP_BUDGET||(process.env.VERCEL?23000:50000);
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
const S=(v,n)=>String(v==null?"":v).replace(/\s+/g," ").trim().slice(0,n);
async function write(b,book){
  const t0=Date.now(),deadline=t0+BUDGET;
  const cls=S(b.cls,20),sub=S(b.sub,60),grade=S(b.grade,10)||cls.split("-")[0],board=BOARD[b.board]||BOARD.Matric;
  const chapters=(Array.isArray(b.chapters)?b.chapters:[]).map(x=>S(x,120)).filter(Boolean).slice(0,40);
  const sections=(Array.isArray(b.sections)?b.sections:[]).slice(0,10).map((x,i)=>({i,t:S(x.t,40)||("Section "+(i+1)),n:Math.max(0,Math.min(40,parseInt(x.n,10)||0)),m:Math.max(1,Math.min(20,parseInt(x.m,10)||1)),type:TYPE[x.type]?x.type:"short",d:S(x.d,80)})).filter(x=>x.n>0);
  const want=sections.reduce((a,x)=>a+x.n,0);
  if(!sub||!chapters.length||!want)return {err:"Choose the chapters and the questions first."};
  if(want>80)return {err:"That is too many questions for one paper."};
  const bd=b.board==="CBSE"?"CBSE":"Matric",dk=["Easy","Hard","Mixed"].includes(b.diff)?b.diff:"Mixed",D=DIFF[bd][dk];
  const head=[`Class: ${grade==="UKG"?"UKG":"Class "+grade} (section ${cls})`,`Subject: ${sub}`,`Board: ${board}`,`Exam: ${S(b.exam,60)||"Unit test"}`,`Difficulty rule: ${D.say}\nLabel each question's "kind" as one of: ${D.kinds.join(", ")}.`,
    `Chapters to cover:\n${chapters.map((c,i)=>(i+1)+". "+c).join("\n")}`,
    ...(b.term&&b.term!=="all"?[`Term: Term ${S(b.term,3)} only.`]:[]),
    ...(book&&book.text?[`The school's own book for this subject (use it as the source: questions must come from this text, in its words and facts):\n"""\n${book.text}\n"""`]:[])].join("\n\n");
  const tail=[LANG[sub]||"",b.note?`Teacher's note: ${S(b.note,400)}`:""].filter(Boolean).join("\n\n");
  /* small batches of about 6 questions, all written at the same time: each comes back in a few seconds.
     Batches of one section look at different chapters so they don't repeat each other. */
  /* v92: smaller parts (long answers take longer to write), all sent at once; a slow part is raced by a second model */
  const per=x=>x.m>=5?2:x.m>=3?4:x.m>=2?8:10;   /* fewer requests: the free plan allows 15 a minute for each model */
  const jobs=[];sections.forEach(x=>{const parts=Math.max(1,Math.ceil(x.n/per(x)));let left=x.n;
    for(let j=0;j<parts;j++){const n=Math.ceil(left/(parts-j));left-=n;
      const focus=parts>1&&chapters.length>1?chapters.filter((_,ci)=>ci%parts===j%parts):chapters;
      jobs.push({x,n,ask:x.m<=2?n+1:n,focus:focus.length?focus:chapters,part:j,parts});}});
  const one=async job=>{const x=job.x;
    const prompt=head+(job.parts>1?`\n\nFor this batch use mainly these chapters: ${job.focus.join("; ")}.`:"")+`\n\nWrite only this part of the paper (use "section": ${x.i} for every question):\n${x.t}${x.d?" ("+x.d+")":""}: exactly ${job.ask} question${job.ask>1?"s":""} of ${x.m} mark${x.m>1?"s":""} each, ${TYPE[x.type]}.`+(tail?"\n\n"+tail:"");
    const need=Math.max(1,Math.ceil(job.n*0.6));
    const r=await brain.askJSON(SYSTEM,prompt,{maxTokens:Math.min(6000,400+job.ask*(x.m>=5?320:x.m>=3?200:130)),deadline,tag:"qpaper",
      check:d=>d&&Array.isArray(d.questions)&&d.questions.filter(q=>q&&String(q.question||"").trim().length>3).length>=need});
    if(process.env.QP_DEBUG)console.log(`[qp] sec ${x.i} ×${job.ask} (${x.m}m) → ${r.err?"ERR "+r.err:(r.data.questions||[]).length+" q"} via ${r.model||"-"} in ${r.ms||"-"} ms (at ${Date.now()-t0} ms)`);
    return {...r,sec:x.i,want:job.ask};};
  const res=await Promise.all(jobs.map(one));
  /* one top-up round: ask again only for what is still missing in each section */
  const have={};res.forEach(x=>{const n=x.data&&Array.isArray(x.data.questions)?Math.min(x.want,x.data.questions.length):0;have[x.sec]=(have[x.sec]||0)+n;});
  const miss=sections.filter(x=>(have[x.i]||0)<x.n).map(x=>({x,n:x.n-(have[x.i]||0),ask:x.n-(have[x.i]||0)+1,focus:chapters,part:0,parts:1}));
  if(miss.length&&!res.every(x=>x.err==="nokey")&&deadline-Date.now()>6000){res.push(...await Promise.all(miss.map(one)));}
  const bad=res.find(r=>r.err);
  if(bad&&res.every(r=>r.err)){if(bad.err==="nokey")return {err:"Paper writing is not set up on the school server yet."};
    const busy=res.every(r=>/429|quota|busy|503|demand/i.test(String(r.err)));const w=brain.waitHint();
    return {err:busy?`Paper writing is busy right now (the free limit for this minute is used up). Please try again in about ${w<60?w+" seconds":"a minute"}.`:"The paper could not be written right now. Please try again in a minute.",wait:busy?w:null};}
  const words=t=>String(t||"").toLowerCase().replace(/\(.*?\)/g," ").split(/[^a-z0-9\u0900-\u0bff]+/).filter(w=>w.length>2&&!/^(the|and|of|for|with|chapter|lesson|unit|part)$/.test(w));
  const chW=chapters.map(words);
  const onSyllabus=q=>{const w=words(q.chName);if(!w.length||/^\d+$/.test(String(q.chName).trim()))return true;
    const i=chW.findIndex(cw=>cw.some(x=>w.includes(x)));if(i<0)return false;q.chName=chapters[i].replace(/\s*\(only:.*$/,"");return true;};
  const r={model:(res.find(x=>x.svc)||{}).svc,data:{questions:res.flatMap(x=>x.data&&Array.isArray(x.data.questions)?x.data.questions.slice(0,x.want).map(q=>({...q,section:x.sec})):[])}};
  const list=r.data.questions.map(q=>{
    const sec=sections.find(x=>x.i===+q.section)||sections.find(x=>x.m===+q.marks)||sections[0];
    const opts=Array.isArray(q.options)?q.options.map(o=>clean(S(o,200))).filter(Boolean).slice(0,4):null;
    const kind=D.kinds.find(k=>k.toLowerCase()===String(q.kind||"").toLowerCase())||D.kinds[0];
    return {kind,sec:sec.i,type:sec.type,marks:sec.m,q:clean(S(q.question,1200)),opts:sec.type==="mcq"&&opts&&opts.length>=2?opts:undefined,a:clean(S(q.answer,600))||"—",chName:S(q.chapter,120)};
  }).filter(q=>q.q.length>3&&onSyllabus(q));
  /* no repeated question, then exactly the asked number per section (the spares fill any gap) */
  const seen=new Set(),uniq=list.filter(q=>{const k=q.q.toLowerCase().replace(/[^a-z0-9\u0900-\u0bff]+/g," ").trim();if(seen.has(k))return false;seen.add(k);return true;});
  const out=[];sections.forEach(x=>{out.push(...uniq.filter(q=>q.sec===x.i).slice(0,x.n));});
  const short=sections.filter(x=>out.filter(q=>q.sec===x.i).length<x.n).map(x=>({i:x.i,n:x.n-out.filter(q=>q.sec===x.i).length}));
  return {questions:out,model:r.model,asked:want,short,ms:Date.now()-t0};
}
module.exports={write,ready:()=>brain.active().length>0};
