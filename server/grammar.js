"use strict";
/* =====================================================================
   Grammar correction for teacher notes (student feedback), using Google Gemini.
   The API key comes from the GEMINI_API_KEY environment variable, or from the
   file gemini.key in the project folder (kept out of git). Without a key, or if
   Gemini can't be reached, a built-in fixer tidies spacing, capitals,
   punctuation and common misspellings, so the button always works.
   ===================================================================== */
const fs=require("node:fs"),path=require("node:path");
/* tried in order: the next one is used when a model is busy or unavailable */
const MODELS=(process.env.GEMINI_MODEL?[process.env.GEMINI_MODEL]:[]).concat(["gemini-flash-lite-latest","gemini-3.5-flash","gemini-flash-latest"]);
function apiKey(){
  if(process.env.GEMINI_API_KEY)return process.env.GEMINI_API_KEY.trim();
  try{return fs.readFileSync(path.join(__dirname,"..","gemini.key"),"utf8").trim();}catch(e){return "";}
}

const SYSTEM=`You correct the grammar, spelling and punctuation of short notes that a school class teacher writes about a student. The parents will read the note.
Keep the teacher's meaning, tone, facts and names exactly. Do not add praise, advice or new details, and do not remove any point.
Use simple, polite Indian English with British spelling (behaviour, colour, practise). Keep it about the same length.
Reply with only the corrected note: no title, no quotes, no explanation.`;

/* built-in fixer: always available, never changes meaning */
const WORDS={
  dont:"don't",doesnt:"doesn't",didnt:"didn't",cant:"can't",wont:"won't",isnt:"isn't",wasnt:"wasn't",arent:"aren't",werent:"weren't",
  hasnt:"hasn't",havent:"haven't",shouldnt:"shouldn't",couldnt:"couldn't",wouldnt:"wouldn't",im:"I'm",ive:"I've",
  alot:"a lot",teh:"the",recieve:"receive",recieved:"received",becuase:"because",beacuse:"because",bcoz:"because",bcz:"because",
  beleive:"believe",untill:"until",occured:"occurred",seperate:"separate",wich:"which",thier:"their",studnet:"student",
  homwork:"homework",homewrok:"homework",intrest:"interest",intrested:"interested",concentraion:"concentration",
  behavior:"behaviour",improvment:"improvement",imporve:"improve",improove:"improve",excellant:"excellent",
  regulary:"regularly",definately:"definitely",tommorow:"tomorrow",tomorow:"tomorrow",writting:"writing",freind:"friend",freinds:"friends",
  classwrok:"classwork",carefull:"careful",successfull:"successful",responsibilty:"responsibility",u:"you",ur:"your",pls:"please",plz:"please"
};
function basicFix(text){
  let t=String(text||"").replace(/\r/g,"").replace(/[ \t]+/g," ").replace(/ *\n */g,"\n").trim();
  if(!t)return "";
  t=t.replace(/\b([A-Za-z]+)\b/g,w=>{const r=WORDS[w.toLowerCase()];if(!r)return w;return w[0]===w[0].toUpperCase()&&w.length>1?r[0].toUpperCase()+r.slice(1):r;});
  t=t.replace(/\bi\b/g,"I");
  t=t.replace(/ +([,.;:!?])/g,"$1");                       // no space before punctuation
  t=t.replace(/([,;:!?])(?=[A-Za-z])/g,"$1 ");              // one space after
  t=t.replace(/([a-z]{2})([.!?])(?=[A-Za-z])/g,"$1$2 ");
  t=t.replace(/\b(he|she|it) (don't|do not)\b/gi,(m,p,d)=>p+(d.toLowerCase()==="do not"?" does not":" doesn't"));
  t=t.replace(/([.!?]){2,}/g,"$1").replace(/,{2,}/g,",");
  t=t.replace(/(^|[.!?]\s+|\n)([a-z])/g,(m,a,b)=>a+b.toUpperCase());
  if(!/[.!?]$/.test(t))t+=".";
  return t;
}

/* one Gemini call, trying each model in turn; returns "" when Gemini can't be used */
async function gemini(system,text,tag){
  const key=apiKey();if(!key)return {out:""};
  for(const MODEL of MODELS)try{
    const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,{
      method:"POST",
      headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:"user",parts:[{text}]}],generationConfig:{temperature:0.2,maxOutputTokens:4096}}),
      signal:AbortSignal.timeout(15000)
    });
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error("Gemini "+r.status+": "+((j.error&&j.error.message)||"").slice(0,120));
    const c=(j.candidates||[])[0];
    const out=c&&c.finishReason!=="SAFETY"?((c.content&&c.content.parts)||[]).map(p=>p.text||"").join("").trim():"";
    if(out)return {out:out.replace(/^["“]|["”]$/g,"").trim(),model:MODEL};
    break;
  }catch(e){console.warn("["+tag+"] "+MODEL+" not used ("+e.message+")");}
  return {out:""};
}

async function correct(text){
  const src=String(text||"").slice(0,2000).trim();
  if(!src)return {text:"",ai:false};
  const g=await gemini(SYSTEM,src,"grammar");
  if(g.out)return {text:g.out,ai:true,model:g.model};
  return {text:basicFix(src),ai:false};
}

const TAMIL=`Translate this note from a school class teacher about a student into simple, natural Tamil that parents in Tamil Nadu read easily.
Keep the meaning, tone, names and numbers exactly. Keep school words parents commonly use in English (like homework, test, marks) in Tamil script or as they are, whichever is more natural.
Reply with only the Tamil translation: no title, no quotes, no English, no explanation.`;
async function toTamil(text){
  const src=String(text||"").slice(0,2000).trim();
  if(!src)return "";
  return (await gemini(TAMIL,src,"tamil")).out;
}

/* v75: a longer Gemini call that answers in JSON (question papers) */
async function askJSON(system,text,{maxTokens=8192,timeout=50000,temperature=0.6,models:mo}={}){
  const key=apiKey();if(!key)return {err:"nokey"};
  const order=(mo||["gemini-flash-lite-latest","gemini-flash-latest","gemini-3.5-flash"]).filter((m,i,a)=>a.indexOf(m)===i);
  const models=(process.env.GEMINI_MODEL?[process.env.GEMINI_MODEL]:[]).concat(order);
  let last="";
  for(const MODEL of models)try{
    const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,{method:"POST",
      headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:"user",parts:[{text}]}],generationConfig:{temperature,maxOutputTokens:maxTokens,responseMimeType:"application/json"}}),
      signal:AbortSignal.timeout(timeout)});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error("Gemini "+r.status+": "+((j.error&&j.error.message)||"").slice(0,120));
    const c=(j.candidates||[])[0];const out=c?((c.content&&c.content.parts)||[]).map(p=>p.text||"").join("").trim():"";
    if(!out)throw new Error("empty answer ("+(c&&c.finishReason||"no candidate")+")");
    let data;try{data=JSON.parse(out);}catch(_){const m=out.match(/\{[\s\S]*\}/);data=JSON.parse(m?m[0]:out);}
    return {data,model:MODEL};
  }catch(e){last=e.message;console.warn("[qpaper] "+MODEL+" not used ("+e.message+")");}
  return {err:last||"Gemini could not be reached"};
}
module.exports={correct,basicFix,toTamil,askJSON,hasKey:()=>!!apiKey()};
