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
Multiple choice questions have exactly 4 options and one correct answer. Give a short correct answer (or answer points) for every question.
Use simple Indian English with British spelling unless another language is asked for.
Write maths as plain text that prints well: use √, ², ³, π, ×, ÷, ½ and fractions like 3/4. Never use LaTeX or backslashes.
Follow the difficulty rule exactly and label every question with its kind.
Reply with JSON only: {"questions":[{"section":0,"type":"mcq","marks":1,"kind":"...","question":"...","options":["...","...","...","..."],"answer":"...","chapter":"..."}]}`;
/* any LaTeX that slips through becomes plain symbols */
const clean=t=>String(t).replace(/\\sqrt\{([^}]*)\}/g,"√($1)").replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g,"$1/$2").replace(/\^\{?2\}?/g,"²").replace(/\^\{?3\}?/g,"³").replace(/\\pi/g,"π").replace(/\\times/g,"×").replace(/\\div/g,"÷").replace(/\\le(q)?/g,"≤").replace(/\\ge(q)?/g,"≥").replace(/\\neq/g,"≠").replace(/\$+/g,"").replace(/\\[a-zA-Z]+/g,"").replace(/[{}]/g,"");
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
  /* one Gemini request per section, all at once: smaller answers come back much faster */
  const one=async x=>{
    const prompt=head+`\n\nWrite only this part of the paper (use "section": ${x.i} for every question):\n${x.t}${x.d?" ("+x.d+")":""}: exactly ${x.n} question${x.n>1?"s":""} of ${x.m} mark${x.m>1?"s":""} each, ${TYPE[x.type]}.`+(tail?"\n\n"+tail:"");
    const opt={maxTokens:Math.min(12000,800+x.n*(x.m>=4?420:200)),timeout:25000,models:["gemini-flash-lite-latest","gemini-flash-latest"]};
    let r=await grammar.askJSON(SYSTEM,prompt,opt);
    for(const wait of [1500,4000]){if(!r.err||r.err==="nokey")break;await new Promise(z=>setTimeout(z,wait));r=await grammar.askJSON(SYSTEM,prompt,opt);}
    return r;};
  const res=await Promise.all(sections.map(one));
  const bad=res.find(r=>r.err);
  if(bad&&res.every(r=>r.err))return {err:bad.err==="nokey"?"The AI is not set up on the school server yet.":"The AI could not write the paper right now. Please try again in a minute."};
  const r={model:(res.find(x=>x.model)||{}).model,data:{questions:res.flatMap((x,i)=>x.data&&Array.isArray(x.data.questions)?x.data.questions.map(q=>({...q,section:sections[i].i})):[])}};
  const list=r.data.questions.map(q=>{
    const sec=sections.find(x=>x.i===+q.section)||sections.find(x=>x.m===+q.marks)||sections[0];
    const opts=Array.isArray(q.options)?q.options.map(o=>clean(S(o,200))).filter(Boolean).slice(0,4):null;
    const kind=D.kinds.find(k=>k.toLowerCase()===String(q.kind||"").toLowerCase())||D.kinds[0];
    return {kind,sec:sec.i,type:sec.type,marks:sec.m,q:clean(S(q.question,1200)),opts:sec.type==="mcq"&&opts&&opts.length>=2?opts:undefined,a:clean(S(q.answer,600))||"—",chName:S(q.chapter,120)};
  }).filter(q=>q.q.length>3);
  /* keep exactly the asked number per section */
  const out=[];sections.forEach(x=>{out.push(...list.filter(q=>q.sec===x.i).slice(0,x.n));});
  return {questions:out,model:r.model,asked:want};
}
module.exports={write,ready:()=>grammar.hasKey()};
