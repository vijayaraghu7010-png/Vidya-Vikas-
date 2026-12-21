"use strict";
/* v84 · One shared copy of the school's data for the online (Vercel) version (22 Dec 2026)
   Why: Vercel runs several copies of the server at once, each with its own temporary data. A change saved on one
   copy (e.g. the admin giving a teacher a duty) was not seen by a login served by another copy.
   How: when a Redis database is connected (Upstash, free plan; env KV_REST_API_URL + KV_REST_API_TOKEN or
   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN), every copy
   - before answering a request, reads which records changed (one small call) and loads only those;
   - after a save, writes the changed records with one shared change number, in one atomic step, before replying.
   Passwords and settings (keys typed by the admin) are shared the same way.
   The school's own computer does not use this: it has one copy and keeps everything in its own database file. */
module.exports=function makeShared({MEM,REV,getRevno,setRevno,q}){
  const URL_=(process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL||"").replace(/\/$/,"");
  const TOKEN=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN||"";
  if(!URL_||!TOKEN)return null;
  const P="vv:";
  async function pipe(cmds){
    const r=await fetch(URL_+"/pipeline",{method:"POST",headers:{Authorization:"Bearer "+TOKEN,"Content-Type":"application/json"},body:JSON.stringify(cmds),signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw new Error("shared store "+r.status);
    const j=await r.json();const bad=j.find(x=>x&&x.error);if(bad)throw new Error("shared store: "+bad.error);
    return j.map(x=>x.result);
  }
  /* write records and give them one new change number, all at once */
  const SAVE=`local r=redis.call('INCR',KEYS[1]) for i=2,#KEYS do redis.call('SET',KEYS[i],ARGV[i-1]) redis.call('HSET',KEYS[1]..':revs',string.sub(KEYS[i],${P.length+3}),r) end return r`;
  const pending=new Set();let pwDirty=new Map(),metaDirty=new Map();
  let lastPull=0,pulling=null,ready=false,pwRev=-1,metaRev=-1;
  const hashToObj=a=>{const o={};if(Array.isArray(a))for(let i=0;i<a.length;i+=2)o[a[i]]=a[i+1];else if(a)Object.assign(o,a);return o;};
  async function pullNow(){
    const [revs,pr,mr]=await pipe([["HGETALL",P+"rev:revs"],["GET",P+"pwrev"],["GET",P+"metarev"]]);
    const R=hashToObj(revs),names=Object.keys(R);
    if(!names.length){/* the shared store is empty: this copy puts its data there first */
      const ok=await pipe([["SET",P+"init","1","NX","EX","60"]]);
      /* change numbers start from the time (milliseconds), above any number a copy used on its own */
      if(ok[0]==="OK"){await pipe([["SET",P+"rev",String(Math.max(Date.now(),getRevno()))]]);Object.keys(MEM).forEach(n=>pending.add(n));
        const pws=q.allPw?q.allPw.all():[];pws.forEach(p=>pwDirty.set(p.uid,{salt:p.salt,hash:p.hash,changed:p.changed}));await flush();}
      ready=true;return;}
    const need=names.filter(n=>+R[n]!==REV[n]&&!pending.has(n));
    if(need.length){const vals=await pipe([["MGET",...need.map(n=>P+"c:"+n)]]);
      need.forEach((n,i)=>{const v=vals[0][i];if(v==null)return;try{MEM[n]=JSON.parse(v);REV[n]=+R[n];q.put.run(n,v,+R[n]);}catch(e){}});}
    const top=Math.max(getRevno(),...names.map(n=>+R[n]||0));setRevno(top);
    if(pr!=null&&+pr!==pwRev){const all=hashToObj((await pipe([["HGETALL",P+"pw"]]))[0]);
      Object.entries(all).forEach(([uid,v])=>{try{const x=JSON.parse(v);q.setPw.run(uid,x.salt,x.hash,x.changed||"");}catch(e){}});pwRev=+pr;}
    if(mr!=null&&+mr!==metaRev){const all=hashToObj((await pipe([["HGETALL",P+"meta"]]))[0]);
      Object.entries(all).forEach(([k,v])=>q.setMeta.run(k,v));metaRev=+mr;}
    ready=true;
  }
  /* at most every 1.5 seconds per copy; requests arriving meanwhile share one read */
  async function pull(){
    if(pending.size||pwDirty.size||metaDirty.size)await flush().catch(e=>console.warn("[shared] "+e.message));
    if(Date.now()-lastPull<1500&&ready)return;
    if(!pulling)pulling=pullNow().catch(e=>console.warn("[shared] "+e.message)).finally(()=>{lastPull=Date.now();pulling=null;});
    return pulling;
  }
  async function flush(){
    const cmds=[];
    if(pending.size){const names=[...pending];pending.clear();
      cmds.push(["EVAL",SAVE,String(names.length+1),P+"rev",...names.map(n=>P+"c:"+n),...names.map(n=>JSON.stringify(MEM[n]))]);
      cmds.__names=names;}
    if(pwDirty.size){const m=pwDirty;pwDirty=new Map();cmds.push(["HSET",P+"pw",...[...m].flatMap(([u,v])=>[u,JSON.stringify(v)])],["INCR",P+"pwrev"]);}
    if(metaDirty.size){const m=metaDirty;metaDirty=new Map();cmds.push(["HSET",P+"meta",...[...m].flat()],["INCR",P+"metarev"]);}
    if(!cmds.length)return;
    const out=await pipe(cmds);
    if(cmds.__names){const r=+out[0];cmds.__names.forEach(n=>{REV[n]=r;});setRevno(Math.max(getRevno(),r));}
    const pi=cmds.findIndex(c=>c[1]===P+"pwrev");if(pi>=0)pwRev=+out[pi];
    const mi=cmds.findIndex(c=>c[1]===P+"metarev");if(mi>=0)metaRev=+out[mi];
  }
  return {
    pull,flush,
    mark:names=>names.forEach(n=>pending.add(n)),
    markPw:(uid,salt,hash,changed)=>pwDirty.set(uid,{salt,hash,changed}),
    markMeta:(k,v)=>metaDirty.set(k,String(v)),
    /* hold the reply until the save is in the shared store (Vercel may pause the copy right after replying) */
    hold(res){const end=res.end;res.end=function(...a){if(!(pending.size||pwDirty.size||metaDirty.size))return end.apply(res,a);
      flush().catch(e=>console.warn("[shared] "+e.message)).finally(()=>end.apply(res,a));return res;};}
  };
};
