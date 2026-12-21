"use strict";
/* v80 · Several free writing services, switched automatically (21 Dec 2026, user's request)
   "use multiple free ai brain when one hit limit or error it switch automatically and increase output speed"

   Services (each is used only when its key is present):
     gemini     Google Gemini        GEMINI_API_KEY     or gemini.key
     groq       Groq                 GROQ_API_KEY       or groq.key
     cerebras   Cerebras             CEREBRAS_API_KEY   or cerebras.key
     openrouter OpenRouter (free)    OPENROUTER_API_KEY or openrouter.key
     mistral    Mistral              MISTRAL_API_KEY    or mistral.key
   Keys may also be typed in by the admin (kept in this computer's database, never sent to browsers).
   Key files sit in the project folder and are kept out of git (.gitignore: *.key).

   How a request is handled:
   - every service has its own limits (requests at once, requests a minute); work is spread over every working service,
     so a paper written in several parts uses several services at the same time (faster);
   - a service that answers "too many requests", fails or is too slow rests for a while; the next one takes over;
   - every request has a deadline, so the server always answers in time (Vercel stops a request after 30 seconds). */
const fs=require("node:fs"),path=require("node:path");
const ROOT=path.join(__dirname,"..");
const SVC={
  gemini:{name:"Google Gemini",kind:"gemini",env:"GEMINI_API_KEY",file:"gemini.key",rpm:12,par:4,
    models:["gemini-flash-lite-latest","gemini-flash-latest"]},
  groq:{name:"Groq",kind:"openai",env:"GROQ_API_KEY",file:"groq.key",rpm:28,par:6,base:"https://api.groq.com/openai/v1",
    prefer:[/llama-3\.3-70b-versatile/,/llama-4-maverick/,/llama-4-scout/,/qwen.*32b/,/llama.*70b/,/gpt-oss-120b/,/gpt-oss-20b/],
    guess:["llama-3.3-70b-versatile"],avoid:/whisper|tts|guard|embed|vision|audio|compound|playai|prompt/i},
  cerebras:{name:"Cerebras",kind:"openai",env:"CEREBRAS_API_KEY",file:"cerebras.key",rpm:28,par:6,base:"https://api.cerebras.ai/v1",
    prefer:[/llama-3\.3-70b/,/qwen-3.*235b.*instruct/,/llama-4-maverick/,/llama-4-scout/,/gpt-oss-120b/,/qwen-3-32b/,/llama3\.1-8b/],
    guess:["gpt-oss-120b","llama-3.3-70b"],avoid:/embed|vision|guard/i},
  openrouter:{name:"OpenRouter (free models)",kind:"openai",env:"OPENROUTER_API_KEY",file:"openrouter.key",rpm:16,par:3,base:"https://openrouter.ai/api/v1",
    prefer:[/llama-3\.3-70b.*:free$/,/deepseek-chat.*:free$/,/qwen.*(72b|235b|instruct).*:free$/,/gemma-3-27b.*:free$/,/mistral-small.*:free$/,/:free$/],
    guess:["meta-llama/llama-3.3-70b-instruct:free"],avoid:/vision|embed|-vl|image/i,freeOnly:true},
  mistral:{name:"Mistral",kind:"openai",env:"MISTRAL_API_KEY",file:"mistral.key",rpm:30,par:4,base:"https://api.mistral.ai/v1",
    prefer:[/^mistral-small-latest$/,/^open-mistral-nemo$/,/^mistral-medium-latest$/,/^ministral-8b-latest$/],
    guess:["mistral-small-latest"],avoid:/embed|moderation|ocr|codestral|pixtral|voxtral/i}};
const ORDER=["groq","cerebras","gemini","mistral","openrouter"];   /* fastest first when all are free */

let META=null;   /* {get(k),set(k,v)}: the server's own settings table, for keys typed in by the admin */
const ST={};ORDER.forEach(id=>{ST[id]={inflight:0,sent:[],restUntil:0,fails:0,ok:0,last:"",lastAt:0,ms:0,models:null,modelsAt:0,noJson:{}};});
const savedKeys=()=>{try{return JSON.parse((META&&META.get("aikeys"))||"{}");}catch(e){return {};}};
function keyOf(id){
  const s=SVC[id],e=process.env[s.env];if(e&&e.trim())return e.trim();
  const k=savedKeys()[id];if(k)return String(k).trim();
  try{return fs.readFileSync(path.join(ROOT,s.file),"utf8").trim();}catch(_){return "";}
}
const active=()=>ORDER.filter(id=>keyOf(id));

/* ---------- which model to use on each service (asked once every 6 hours; a sensible guess if that fails) ---------- */
async function modelsOf(id){
  const s=SVC[id],st=ST[id];
  if(s.kind==="gemini")return s.models;
  if(st.models&&Date.now()-st.modelsAt<6*36e5)return st.models;
  let ids=[];
  try{const r=await fetch(s.base+"/models",{headers:{Authorization:"Bearer "+keyOf(id)},signal:AbortSignal.timeout(6000)});
    const j=await r.json().catch(()=>({}));ids=(j.data||j.models||[]).map(m=>m.id||m.name).filter(Boolean);}catch(_){}
  ids=ids.filter(x=>!s.avoid.test(x)&&(!s.freeOnly||/:free$/.test(x)));
  const pick=[];s.prefer.forEach(re=>{ids.filter(x=>re.test(x)).forEach(x=>{if(!pick.includes(x))pick.push(x);});});
  st.models=(pick.length?pick:ids.length?ids:s.guess).slice(0,3);st.modelsAt=Date.now();
  return st.models;
}

/* ---------- one call to one service ---------- */
const parse=out=>{let t=String(out||"").trim().replace(/^```(?:json)?\s*|\s*```$/g,"");
  try{return JSON.parse(t);}catch(_){const m=t.match(/\{[\s\S]*\}/);if(m)return JSON.parse(m[0]);throw new Error("the answer was not JSON");}};
async function callOne(id,model,system,text,{maxTokens,timeout,temperature}){
  const s=SVC[id],key=keyOf(id),st=ST[id];
  if(s.kind==="gemini"){
    const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:"POST",
      headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:"user",parts:[{text}]}],generationConfig:{temperature,maxOutputTokens:maxTokens,responseMimeType:"application/json"}}),
      signal:AbortSignal.timeout(timeout)});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw Object.assign(new Error(r.status+" "+((j.error&&j.error.message)||"").slice(0,100)),{status:r.status,retry:r.headers.get("retry-after")});
    const c=(j.candidates||[])[0],out=c?((c.content&&c.content.parts)||[]).map(p=>p.text||"").join(""):"";
    if(!out.trim())throw new Error("empty answer");return parse(out);
  }
  const body={model,messages:[{role:"system",content:system},{role:"user",content:text}],temperature,max_tokens:maxTokens};
  if(!st.noJson[model])body.response_format={type:"json_object"};
  const hd={"Content-Type":"application/json",Authorization:"Bearer "+key};
  if(id==="openrouter"){hd["HTTP-Referer"]="https://school-erp.local";hd["X-Title"]="School ERP";}
  const r=await fetch(s.base+"/chat/completions",{method:"POST",headers:hd,body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){
    const msg=String((j.error&&(j.error.message||j.error))||j.message||"").slice(0,120);
    /* a model that does not take the JSON setting: ask once more without it */
    if(r.status===400&&body.response_format&&/response_format|json/i.test(msg)){st.noJson[model]=true;return callOne(id,model,system,text,{maxTokens,timeout,temperature});}
    throw Object.assign(new Error(r.status+" "+msg),{status:r.status,retry:r.headers.get("retry-after")});}
  const out=(((j.choices||[])[0]||{}).message||{}).content;
  if(!out||!String(out).trim())throw new Error("empty answer");
  return parse(out);
}

/* ---------- limits, rest and choosing a service ---------- */
const now=()=>Date.now();
const rpmLeft=id=>{const st=ST[id],t=now();while(st.sent.length&&t-st.sent[0]>60000)st.sent.shift();return SVC[id].rpm-st.sent.length;};
const usable=id=>keyOf(id)&&ST[id].restUntil<=now()&&ST[id].inflight<SVC[id].par&&rpmLeft(id)>0;
function rest(id,e){
  const st=ST[id],s=e&&e.status;let ms;
  if(s===429){const ra=parseFloat(e.retry);ms=isFinite(ra)&&ra>0?Math.min(ra*1000,10*60000):Math.min(60000*Math.pow(2,Math.min(st.fails,3)),8*60000);}
  else if(s===401||s===403)ms=30*60000;             /* wrong or blocked key */
  else if(s===404)ms=5*60000;
  else ms=Math.min(8000*Math.pow(2,Math.min(st.fails,3)),2*60000);  /* busy, timeout, bad answer */
  st.restUntil=now()+ms;
}
/* the best service now: working, not resting, room left; the one with the least work and fewest failures */
function pick(skip){
  const c=ORDER.filter(id=>!skip.has(id)&&usable(id));
  if(!c.length)return null;
  c.sort((a,b)=>(ST[a].inflight/SVC[a].par)-(ST[b].inflight/SVC[b].par)||ST[a].fails-ST[b].fails||ORDER.indexOf(a)-ORDER.indexOf(b));
  return c[0];
}
/* when every service is busy, wait a moment for one (but not past the deadline) */
async function waitFor(skip,deadline){for(;;){const id=pick(skip);if(id)return id;if(now()+400>deadline)return null;
  const anyLeft=ORDER.some(x=>keyOf(x)&&!skip.has(x));if(!anyLeft)return null;await new Promise(z=>setTimeout(z,300));}}

/* ask for JSON: tries services one after another until one answers or the deadline comes */
async function askJSON(system,text,{maxTokens=4000,deadline=now()+25000,temperature=0.6,tag="ai"}={}){
  if(!active().length)return {err:"nokey"};
  /* each service may be tried twice in one request (after its rest), then the next one is used */
  const tries={};const tried=new Set();let last="";
  while(now()<deadline-1500){
    const id=await waitFor(tried,deadline-1500);if(!id)break;
    tries[id]=(tries[id]||0)+1;if(tries[id]>=2)tried.add(id);
    const st=ST[id];st.inflight++;st.sent.push(now());
    const t0=now();let models=[];
    try{models=await modelsOf(id);}catch(_){models=SVC[id].guess||SVC[id].models||[];}
    let done=null;
    for(const model of models){
      const left=deadline-now()-500;if(left<2500)break;
      try{const data=await callOne(id,model,system,text,{maxTokens,timeout:Math.min(14000,left),temperature});
        done={data,svc:id,model};break;}
      catch(e){last=SVC[id].name+": "+e.message;st.last=e.message;st.lastAt=now();
        console.warn(`[${tag}] ${id} ${model} not used (${e.message})`);
        if(e.status===429||e.status===401||e.status===403||e.name==="TimeoutError"||e.name==="AbortError"){st.fails++;rest(id,e);break;}}
    }
    st.inflight--;
    if(done){st.ok++;st.fails=0;st.ms=st.ms?Math.round(st.ms*.7+(now()-t0)*.3):now()-t0;return done;}
    if(st.restUntil<=now()){st.fails++;rest(id,{});}
  }
  return {err:last||"busy"};
}
function status(){
  return ORDER.map(id=>{const s=SVC[id],st=ST[id],k=keyOf(id);
    return {id,name:s.name,hasKey:!!k,keyFrom:!k?"":process.env[s.env]?"server setting":savedKeys()[id]?"typed in":"key file",
      resting:st.restUntil>now()?Math.ceil((st.restUntil-now())/1000):0,ok:st.ok,fails:st.fails,last:st.last,lastAt:st.lastAt,ms:st.ms,models:st.models||s.models||null,rpm:s.rpm};});
}
function setKey(id,key){if(!SVC[id]||!META)return false;const all=savedKeys();if(key)all[id]=String(key).trim().slice(0,300);else delete all[id];META.set("aikeys",JSON.stringify(all));
  const st=ST[id];st.restUntil=0;st.fails=0;st.models=null;st.last="";return true;}
async function test(id){if(!keyOf(id))return {ok:false,msg:"No key"};ST[id].restUntil=0;ST[id].models=null;
  const t0=now();
  try{const ms=await modelsOf(id);const data=await callOne(id,ms[0],'Reply with JSON only: {"ok":true}','Say ok.',{maxTokens:30,timeout:15000,temperature:0});
    ST[id].ok++;return {ok:!!data,msg:"Working · "+ms[0]+" · "+(now()-t0)+" ms"};}
  catch(e){ST[id].last=e.message;return {ok:false,msg:e.message};}}
module.exports={askJSON,active,status,setKey,test,use:m=>{META=m;},SERVICES:ORDER.map(id=>({id,name:SVC[id].name,env:SVC[id].env,file:SVC[id].file}))};
