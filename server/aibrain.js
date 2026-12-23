"use strict";
/* v80 · Several free writing services, switched automatically (21 Dec 2026, user's request)
   "use multiple free ai brain when one hit limit or error it switch automatically and increase output speed"

   Services (each is used only when its key is present):
     gemini     Google Gemini        GEMINI_API_KEY     or gemini.key
     groq       Groq                 GROQ_API_KEY       or groq.key
     cerebras   Cerebras             CEREBRAS_API_KEY   or cerebras.key
     openrouter OpenRouter (free)    OPENROUTER_API_KEY or openrouter.key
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
  /* v92: Gemini's free limits are per model, so several models together give more requests a minute */
  gemini:{name:"Google Gemini",kind:"gemini",env:"GEMINI_API_KEY",file:"gemini.key",rpm:40,par:10,modelRpm:14,
    prefer:[/^gemini-\d+(\.\d+)?-flash-lite$/,/^gemini-flash-lite-latest$/,/^gemini-flash-latest$/,/^gemini-\d+(\.\d+)?-flash$/,/^gemma-\d+-\d+b-it$/,/^gemma-\d+-.*-it$/],
    guess:["gemini-3.1-flash-lite","gemini-flash-lite-latest","gemini-flash-latest"],avoid:/image|tts|audio|live|embed|preview|exp|omni|robotics|computer|learnlm|thinking/i,
    models:["gemini-3.1-flash-lite","gemini-flash-lite-latest","gemini-flash-latest"]},
  groq:{name:"Groq",kind:"openai",env:"GROQ_API_KEY",file:"groq.key",rpm:28,par:6,base:"https://api.groq.com/openai/v1",
    prefer:[/llama-3\.3-70b-versatile/,/llama-4-maverick/,/llama-4-scout/,/qwen.*32b/,/llama.*70b/,/gpt-oss-120b/,/gpt-oss-20b/],
    guess:["llama-3.3-70b-versatile"],avoid:/whisper|tts|guard|embed|vision|audio|compound|playai|prompt/i},
  cerebras:{name:"Cerebras",kind:"openai",env:"CEREBRAS_API_KEY",file:"cerebras.key",rpm:28,par:6,base:"https://api.cerebras.ai/v1",
    prefer:[/llama-3\.3-70b/,/qwen-3.*235b.*instruct/,/llama-4-maverick/,/llama-4-scout/,/gpt-oss-120b/,/qwen-3-32b/,/llama3\.1-8b/],
    guess:["gpt-oss-120b","llama-3.3-70b"],avoid:/embed|vision|guard/i},
  openrouter:{name:"OpenRouter (free models)",kind:"openai",env:"OPENROUTER_API_KEY",file:"openrouter.key",rpm:16,par:3,base:"https://openrouter.ai/api/v1",
    prefer:[/llama-3\.3-70b.*:free$/,/deepseek-chat.*:free$/,/qwen.*(72b|235b|instruct).*:free$/,/gemma-3-27b.*:free$/,/mistral-small.*:free$/,/:free$/],
    guess:["meta-llama/llama-3.3-70b-instruct:free"],avoid:/vision|embed|-vl|image/i,freeOnly:true}};
/* Free services only (22 Dec 2026, user: "remove the paid ai api, make only free ones"): Mistral removed,
   because its models are paid outside a trial plan. Every service left has a free plan that needs no card. */
const ORDER=["groq","cerebras","gemini","openrouter"];   /* fastest first when all are free */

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
  if(st.models&&Date.now()-st.modelsAt<6*36e5)return st.models;
  let ids=[];
  try{const r=s.kind==="gemini"
      ?await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200",{headers:{"x-goog-api-key":keyOf(id)},signal:AbortSignal.timeout(6000)})
      :await fetch(s.base+"/models",{headers:{Authorization:"Bearer "+keyOf(id)},signal:AbortSignal.timeout(6000)});
    const j=await r.json().catch(()=>({}));
    ids=(j.data||j.models||[]).filter(m=>s.kind!=="gemini"||(m.supportedGenerationMethods||[]).includes("generateContent")).map(m=>String(m.id||m.name||"").replace(/^models\//,"")).filter(Boolean);}catch(_){}
  ids=ids.filter(x=>!s.avoid.test(x)&&(!s.freeOnly||/:free$/.test(x)));
  const pick=[];s.prefer.forEach(re=>{ids.filter(x=>re.test(x)).forEach(x=>{if(!pick.includes(x))pick.push(x);});});
  /* newest version first inside each kind (gemini-3.8-flash before gemini-3.1-flash) */
  const ver=x=>{const m=/(\d+(?:\.\d+)?)/.exec(x);return m?parseFloat(m[1]):0;};
  const ranked=[];s.prefer.forEach(re=>{pick.filter(x=>re.test(x)&&!ranked.includes(x)).sort((a,b)=>ver(b)-ver(a)).forEach(x=>ranked.push(x));});
  st.models=(ranked.length?ranked:pick.length?pick:ids.length?ids:s.guess).slice(0,s.kind==="gemini"?8:3);st.modelsAt=Date.now();
  return st.models;
}

/* ---------- one call to one service ---------- */
const parse=out=>{let t=String(out||"").trim().replace(/^```(?:json)?\s*|\s*```$/g,"");
  try{return JSON.parse(t);}catch(_){const m=t.match(/\{[\s\S]*\}/);if(m)return JSON.parse(m[0]);throw new Error("the answer was not JSON");}};
/* v92: how to switch off "thinking" differs by model (it makes answers several times slower); found once and kept */
const THINK=["budget","minimal","none"];
const thinkCfg=m=>m==="budget"?{thinkingBudget:0}:m==="minimal"?{thinkingLevel:"minimal"}:null;
const sig=(timeout,stop)=>stop?AbortSignal.any([AbortSignal.timeout(timeout),stop]):AbortSignal.timeout(timeout);
async function callOne(id,model,system,text,{maxTokens,timeout,temperature,stop}){
  const s=SVC[id],key=keyOf(id),st=ST[id];
  if(s.kind==="gemini"){
    const M=mst(id,model),mode=M.think||(/gemma/i.test(model)?"none":"budget"),tc=thinkCfg(mode);
    const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:"POST",
      headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:"user",parts:[{text}]}],generationConfig:{temperature,maxOutputTokens:maxTokens,responseMimeType:"application/json",...(tc?{thinkingConfig:tc}:{})}}),
      signal:sig(timeout,stop)});
    const j=await r.json().catch(()=>({}));
    if(!r.ok){const msg=((j.error&&j.error.message)||"").slice(0,100);
      /* this model takes another thinking setting: try the next one at once */
      if(r.status===400&&/thinking|invalid argument/i.test(msg)&&THINK.indexOf(mode)<THINK.length-1){M.think=THINK[THINK.indexOf(mode)+1];return callOne(id,model,system,text,{maxTokens,timeout,temperature,stop});}
      /* Google says when the minute's free requests come back ("retryDelay": "51s") */
      const rd=((j.error&&j.error.details)||[]).map(x=>x&&x.retryDelay).find(Boolean);
      throw Object.assign(new Error(r.status+" "+msg),{status:r.status,retry:r.headers.get("retry-after")||(rd?parseFloat(rd):null)});}
    M.think=mode;
    const c=(j.candidates||[])[0],out=c?((c.content&&c.content.parts)||[]).map(p=>p.text||"").join(""):"";
    if(!out.trim())throw new Error("empty answer");return parse(out);
  }
  const body={model,messages:[{role:"system",content:system},{role:"user",content:text}],temperature,max_tokens:maxTokens};
  if(!st.noJson[model])body.response_format={type:"json_object"};
  const hd={"Content-Type":"application/json",Authorization:"Bearer "+key};
  if(id==="openrouter"){hd["HTTP-Referer"]="https://school-erp.local";hd["X-Title"]="School ERP";}
  if(/gpt-oss|qwen-?3/i.test(model)&&!SVC[id].noReason)body.reasoning_effort="low";   /* v92: less thinking, faster answers */
  const r=await fetch(s.base+"/chat/completions",{method:"POST",headers:hd,body:JSON.stringify(body),signal:sig(timeout,stop)});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){
    const msg=String((j.error&&(j.error.message||j.error))||j.message||"").slice(0,120);
    /* a model that does not take the JSON setting: ask once more without it */
    if(r.status===400&&body.reasoning_effort&&/reasoning/i.test(msg)){SVC[id].noReason=true;return callOne(id,model,system,text,{maxTokens,timeout,temperature,stop});}
    if(r.status===400&&body.response_format&&/response_format|json/i.test(msg)){st.noJson[model]=true;return callOne(id,model,system,text,{maxTokens,timeout,temperature,stop});}
    throw Object.assign(new Error(r.status+" "+msg),{status:r.status,retry:r.headers.get("retry-after")});}
  const out=(((j.choices||[])[0]||{}).message||{}).content;
  if(!out||!String(out).trim())throw new Error("empty answer");
  return parse(out);
}

/* ---------- limits, rest and choosing a model ---------- */
const now=()=>Date.now();
/* v92 · every model keeps its own record: how fast it answers, when it may be used again, its requests this minute */
const MS={};
const mst=(id,model)=>{const k=id+"|"+model;if(MS[k])return MS[k];const sv=SPEED[k]||{};
  return MS[k]={restUntil:sv.gone?now()+24*36e5:0,gone:!!sv.gone,ok:0,fail:0,ms:sv.ms||0,sent:[],busy:0,think:sv.think||null,last:""};};
/* speeds are kept in the school's settings, so a new server copy starts with the fastest model, not with guesses */
let SPEED={},speedLoaded=false,speedSaved=0;
function loadSpeed(){if(speedLoaded||!META)return;speedLoaded=true;try{SPEED=JSON.parse(META.get("aispeed")||"{}")||{};}catch(_){SPEED={};}}
function saveSpeed(){if(!META||now()-speedSaved<5*60000)return;speedSaved=now();const o={};
  Object.entries(MS).forEach(([k,M])=>{if(M.ms||M.gone)o[k]={ms:M.ms||undefined,think:M.think||undefined,gone:M.gone||undefined};});
  try{Promise.resolve(META.set("aispeed",JSON.stringify(o))).catch(()=>{});}catch(_){}}
const rpmLeft=id=>{const st=ST[id],t=now();while(st.sent.length&&t-st.sent[0]>60000)st.sent.shift();return SVC[id].rpm-st.sent.length;};
const mRpmLeft=(id,M)=>{const t=now();while(M.sent.length&&t-M.sent[0]>60000)M.sent.shift();return (SVC[id].modelRpm||SVC[id].rpm)-M.sent.length;};
const svcOk=id=>keyOf(id)&&ST[id].restUntil<=now()&&ST[id].inflight<SVC[id].par&&rpmLeft(id)>0;
function restSvc(id,e){
  const st=ST[id],s=e&&e.status;let ms;
  if(s===429){const ra=parseFloat(e.retry);ms=isFinite(ra)&&ra>0?Math.min(ra*1000,10*60000):Math.min(60000*Math.pow(2,Math.min(st.fails,3)),8*60000);}
  else if(s===401||s===403)ms=30*60000;
  else ms=Math.min(8000*Math.pow(2,Math.min(st.fails,3)),2*60000);
  st.restUntil=now()+ms;}
/* a model that is busy or slow rests; the others go on working */
function restModel(id,M,e){
  const s=e&&e.status;M.fail++;let ms;
  if(s===404){ms=24*36e5;M.gone=true;speedSaved=0;}          /* not offered to this key: remembered */
  else if(s===429){const ra=parseFloat(e.retry);ms=isFinite(ra)&&ra>0?Math.min(ra*1000,5*60000):20000;}
  else if(s===503||s===500||s===502)ms=Math.min(3000*Math.pow(2,Math.min(M.fail-1,3)),20000);  /* "high demand" passes in seconds */
  else if(e&&(e.name==="TimeoutError"))ms=8000;
  else ms=4000;                                          /* a bad or short answer */
  M.restUntil=now()+ms;}
/* when every model rests: the moment the first one may be used again */
function soonest(){let t=Infinity;Object.entries(MS).forEach(([k,M])=>{const id=k.split("|")[0];if(M.gone||!keyOf(id)||ST[id].restUntil>now()+60000)return;
  const rpm=mRpmLeft(id,M)>0?0:M.sent[0]+60000;t=Math.min(t,Math.max(M.restUntil,ST[id].restUntil,rpm));});return t;}
/* seconds until a model can write again (for the message when the free minute is used up) */
const waitHint=()=>{const t=soonest();return isFinite(t)?Math.max(1,Math.ceil((t-now())/1000)):60;};
/* expected answer time: what it took before, or a guess from its place in the list */
/* a model never timed yet: "lite" models are usually quick, the full ones slower */
const prior=(model,i)=>4000+i*800+(/lite/i.test(model)?0:/gemma/i.test(model)?9000:6000);
const expect=(id,model,i)=>{const M=mst(id,model);return (M.ms||prior(model,i))+M.fail*1500;};
/* every usable model of every working service, the fastest first */
async function ranked(skip){
  loadSpeed();const out=[];
  for(const id of ORDER){if(!svcOk(id))continue;let ms=[];try{ms=await modelsOf(id);}catch(_){ms=SVC[id].guess||SVC[id].models||[];}
    ms.forEach((m,i)=>{const M=mst(id,m);if(skip.has(id+"|"+m)||M.restUntil>now()||mRpmLeft(id,M)<=0||M.busy>=6)return;out.push({id,model:m,e:expect(id,m,i)+M.busy*800});});}
  return out.sort((a,b)=>a.e-b.e);
}
/* ask for JSON. One model starts; if it has not answered in a few seconds (or fails), the next fastest model starts
   on the same request, up to 3 at a time. The first good answer wins and the others are stopped. */
async function askJSON(system,text,{maxTokens=4000,deadline=now()+25000,temperature=0.6,tag="ai",check}={}){
  if(!active().length)return {err:"nokey"};
  const stop=new AbortController(),tried=new Set();let last="",running=0,won=null,starts=0;
  return await new Promise(resolve=>{
    let timer=null,finished=false;
    const finish=v=>{if(finished)return;finished=true;clearTimeout(timer);won=v;stop.abort();resolve(v);};
    const launch=async()=>{
      if(finished||starts>=8)return false;const left=deadline-now()-500;if(left<2500)return false;
      /* the next model, unless it is expected to be much slower than another copy on the fastest one */
      let c=(await ranked(tried))[0];const dup=running?(await ranked(new Set()))[0]:null;
      if(dup&&(!c||c.e>dup.e*2))c=dup;
      /* nothing free: a model tried before may go again, or wait for the first one out of its rest */
      /* a request can hang while its model is fine: the same model may take a second copy of it */
      if(!c){c=(await ranked(new Set()))[0];
        if(!c){const t=soonest();if(t<deadline-3500){await new Promise(z=>setTimeout(z,Math.max(200,t-now()+50)));if(finished)return false;c=(await ranked(new Set()))[0];}}}
      if(!c||finished)return false;
      tried.add(c.id+"|"+c.model);starts++;running++;
      const st=ST[c.id],M=mst(c.id,c.model);st.inflight++;st.sent.push(now());M.sent.push(now());M.busy++;
      const t0=now();
      /* if this one is slow, start a second one beside it */
      clearTimeout(timer);const hedge=M.ms?Math.max(3500,Math.min(9000,M.ms*1.8)):6000;timer=setTimeout(()=>{if(!finished&&running<3)launch().then(ok=>{if(!ok&&!running&&!finished)finish({err:last||"busy"});});},hedge);
      (async()=>{
        /* a known model gets about three times its usual time before it counts as stuck */
        const tmo=Math.min(M.ms?Math.max(6000,M.ms*3):15000,15000,deadline-now()-300);
        try{const data=await callOne(c.id,c.model,system,text,{maxTokens,timeout:tmo,temperature,stop:stop.signal});
          if(check&&!check(data))throw Object.assign(new Error("the answer was too short"),{name:"Short"});
          const ms=now()-t0;M.ok++;M.fail=0;M.ms=M.ms?Math.round(M.ms*.6+ms*.4):ms;st.ok++;st.fails=0;st.ms=st.ms?Math.round(st.ms*.7+ms*.3):ms;
          finish({data,svc:c.id,model:c.model,ms});saveSpeed();}
        catch(e){
          if(e.name==="TimeoutError"&&!finished)M.ms=M.ms?Math.round(M.ms*.5+tmo*.5):tmo;   /* slow: it goes to the back of the list */
          if(!finished||!stop.signal.aborted){last=SVC[c.id].name+": "+e.message;st.last=e.message;st.lastAt=now();M.last=e.message;
            if(e.name!=="AbortError"||!finished){console.warn(`[${tag}] ${c.id} ${c.model} not used (${e.message})`);
              if(e.status===401||e.status===403){st.fails++;restSvc(c.id,e);}else restModel(c.id,M,e);}}}
        finally{st.inflight--;M.busy--;running--;}
        if(!finished){const ok=await launch();if(!ok&&!running)finish({err:last||"busy"});}
      })();
      return true;};
    launch().then(ok=>{if(!ok&&!running)finish({err:last||"busy"});});
    /* never past the deadline */
    setTimeout(()=>finish({err:last||"timeout"}),Math.max(0,deadline-now()));
  });
}
function status(){
  return ORDER.map(id=>{const s=SVC[id],st=ST[id],k=keyOf(id);
    return {id,name:s.name,hasKey:!!k,keyFrom:!k?"":process.env[s.env]?"server setting":savedKeys()[id]?"typed in":"key file",
      resting:st.restUntil>now()?Math.ceil((st.restUntil-now())/1000):0,ok:st.ok,fails:st.fails,last:st.last,lastAt:st.lastAt,ms:st.ms,models:st.models||s.models||null,rpm:s.rpm,
      speed:(st.models||s.models||[]).map(m=>{const M=MS[id+"|"+m];return {model:m,ms:M?M.ms:0,ok:M?M.ok:0,resting:M&&M.restUntil>now()?Math.ceil((M.restUntil-now())/1000):0};})};});
}
function setKey(id,key){if(!SVC[id]||!META)return false;const all=savedKeys();if(key)all[id]=String(key).trim().slice(0,300);else delete all[id];META.set("aikeys",JSON.stringify(all));
  const st=ST[id];st.restUntil=0;st.fails=0;st.models=null;st.last="";Object.keys(MS).forEach(k=>{if(k.startsWith(id+"|"))delete MS[k];});return true;}
async function test(id){if(!keyOf(id))return {ok:false,msg:"No key"};ST[id].restUntil=0;ST[id].models=null;Object.keys(MS).forEach(k=>{if(k.startsWith(id+"|"))MS[k].restUntil=0;});
  const t0=now();
  try{const ms=await modelsOf(id);const data=await callOne(id,ms[0],'Reply with JSON only: {"ok":true}','Say ok.',{maxTokens:30,timeout:15000,temperature:0});
    ST[id].ok++;return {ok:!!data,msg:"Working · "+ms[0]+" · "+(now()-t0)+" ms"};}
  catch(e){ST[id].last=e.message;return {ok:false,msg:e.message};}}
/* fetched when the server starts, so the first paper doesn't wait for the model lists */
async function warm(){loadSpeed();await Promise.all(active().map(id=>modelsOf(id).catch(()=>null)));}
module.exports={warm,waitHint,askJSON,active,status,setKey,test,use:m=>{META=m;},SERVICES:ORDER.map(id=>({id,name:SVC[id].name,env:SVC[id].env,file:SVC[id].file}))};
