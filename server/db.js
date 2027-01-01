"use strict";
/* =====================================================================
   v89 · The school's data, kept in the shared store (server/kv.js)
   Records (STUDENTS, TEACHERS, …)  vv:c:<NAME> (JSON) and their change numbers in vv:rev:revs, vv:rev
   Passwords                         vv:pw   (uid → {salt,hash,changed}), vv:pwrev
   Settings                          vv:meta (key → text), vv:metarev
   Logins                            vv:sess (token → login), vv:sessrev
   History                           vv:hist (sorted by number), vv:histid
   Each server copy keeps the records in memory (MEM) and, before answering, checks four change numbers
   with ONE command; only what changed is read again. A save writes the records only if nobody else
   changed them since this copy read them (else it reads them again and the save is tried again), so two
   copies can never overwrite each other's work.
   The same key names as the Java and the older Node versions, so the data carries over as it is.
   ===================================================================== */
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const kv=require("./kv.js");
const P=kv.P,PLEN=P.length;

/* ---------- scripts (each runs in one step in the store) ---------- */
/* save records: each must still have the change number this copy read ("*" = don't check, "-" = must be new) */
const SAVE=kv.script(`local n=#KEYS-1 for i=1,n do local e=ARGV[i] if e~='*' then local cur=redis.call('HGET',KEYS[1]..':revs',string.sub(KEYS[i+1],${PLEN+3})) if e=='-' then if cur then return -1 end elseif tostring(cur)~=e then return -1 end end end local r=redis.call('INCR',KEYS[1]) for i=1,n do redis.call('SET',KEYS[i+1],ARGV[n+i]) redis.call('HSET',KEYS[1]..':revs',string.sub(KEYS[i+1],${PLEN+3}),r) end return r`,
  (C,K,A)=>{const n=K.length-1;for(let i=0;i<n;i++){const e=A[i];if(e==="*")continue;const cur=C.HGET(K[0]+":revs",K[i+1].slice(PLEN+2));if(e==="-"){if(cur!=null)return -1;}else if(String(cur)!==e)return -1;}
    const r=C.INCR(K[0]);for(let i=0;i<n;i++){C.SET(K[i+1],A[n+i]);C.HSET(K[0]+":revs",K[i+1].slice(PLEN+2),r);}return r;});
/* add rows to a list kept in number order: each row (JSON text starting with "{") gets the next number as its "id" */
const ADDROWS=kv.script(`local last=0 for i=1,#ARGV do last=redis.call('INCR',KEYS[1]) redis.call('ZADD',KEYS[2],last,'{"id":'..last..','..string.sub(ARGV[i],2)) end return last`,
  (C,K,A)=>{let last=0;for(const row of A){last=C.INCR(K[0]);C.ZADD(K[1],last,'{"id":'+last+","+row.slice(1));}return last;});

module.exports=function makeDb({PUB}){
  const MEM={},REV={};
  let REVNO=0,READY=null,lastPull=0,pulling=null;
  const KNOW={rev:null,pwrev:null,metarev:null,sessrev:null};
  const PW=new Map(),META=new Map();
  const queue=[],metaDirty=new Map(),touches=new Map(),histRows=[];
  let sessDrop=false;

  /* ---------- the first data, from the demo scripts (public/js/data.js, data2.js) ---------- */
  let SEED=null;
  function seedDump(){
    if(SEED)return SEED;
    const code=["data.js","data2.js","store.js"].map(f=>fs.readFileSync(path.join(PUB,"js",f),"utf8")).join("\n;\n")+"\n;globalThis.__dump=storeDump();globalThis.__names=STORE_NAMES;";
    const ctx=vm.createContext({console});vm.runInContext(code,ctx,{filename:"seed.js"});
    SEED={dump:JSON.parse(JSON.stringify(ctx.__dump)),names:[...ctx.__names]};
    return SEED;
  }

  /* ---------- records ---------- */
  async function commit(names,expect){
    names=[...new Set(names)];if(!names.length)return REVNO;
    const exp=names.map(n=>expect==="-"?"-":REV[n]==null?"-":String(REV[n]));
    const r=await kv.one(["EVAL",SAVE,String(names.length+1),P+"rev",...names.map(n=>P+"c:"+n),...exp,...names.map(n=>JSON.stringify(MEM[n]===undefined?null:MEM[n]))]);
    if(+r<0)return null;
    names.forEach(n=>{REV[n]=+r;});REVNO=Math.max(REVNO,+r);KNOW.rev=String(Math.max(+KNOW.rev||0,+r));
    return +r;
  }
  /* read these records again from the store (after a clash) */
  async function reload(names){
    names=[...new Set(names)];if(!names.length)return;
    const [revs,vals]=await kv.pipe([["HMGET",P+"rev:revs",...names],["MGET",...names.map(n=>P+"c:"+n)]]);
    names.forEach((n,i)=>{if(vals[i]==null)return;MEM[n]=JSON.parse(vals[i]);REV[n]=+revs[i]||0;});
  }
  /* save records this copy changed in MEM. A clash (another copy saved them first) is an error the caller shows. */
  async function save(names){
    const r=await commit(names);
    if(r==null){await reload(names);throw Object.assign(new Error("Someone else saved a change at the same moment. Please try again."),{code:409});}
    return r;
  }

  async function ready(){
    if(READY)return READY;
    READY=(async()=>{
      for(let tries=0;;tries++){
        const [revs,rev,pwrev,metarev,sessrev]=await kv.pipe([["HGETALL",P+"rev:revs"],["GET",P+"rev"],["GET",P+"pwrev"],["GET",P+"metarev"],["GET",P+"sessrev"]]);
        const R=kv.hash(revs),names=Object.keys(R);
        if(!names.length){
          /* a brand new store: one copy puts the first data in */
          const ok=await kv.one(["SET",P+"init","1","NX","EX","60"]);
          if(ok!=="OK"){if(tries>20)throw new Error("the store is being set up by another copy");await new Promise(r=>setTimeout(r,1000));continue;}
          const {dump}=seedDump();Object.entries(dump).forEach(([n,v])=>{MEM[n]=v;});
          const r=await commit(Object.keys(dump),"-");
          if(r==null)throw new Error("could not put the first data in");
          console.log("Created the first data ("+Object.keys(dump).length+" records).");
        }else{
          const vals=await kv.one(["MGET",...names.map(n=>P+"c:"+n)]);
          names.forEach((n,i)=>{if(vals[i]==null)return;MEM[n]=JSON.parse(vals[i]);REV[n]=+R[n];});
          REVNO=Math.max(+rev||0,...names.map(n=>+R[n]||0));
          /* records added by later versions of data2.js (never changed yet, so not in the store) */
          const {dump,names:all}=seedDump();
          const missing=all.filter(n=>!(n in MEM));
          if(missing.length){missing.forEach(n=>{MEM[n]=JSON.parse(JSON.stringify(dump[n]));});
            const r=await commit(missing,"-");
            if(r==null)await reload(missing);else console.log("Added new records:",missing.join(", "));}
        }
        KNOW.rev=String(REVNO);
        await loadPw();await loadMeta();
        KNOW.pwrev=pwrev==null?null:String(pwrev);KNOW.metarev=metarev==null?null:String(metarev);KNOW.sessrev=sessrev==null?null:String(sessrev);
        lastPull=Date.now();
        return true;
      }
    })().catch(e=>{READY=null;throw e;});
    return READY;
  }
  async function loadPw(){const all=kv.hash(await kv.one(["HGETALL",P+"pw"]));PW.clear();Object.entries(all).forEach(([u,v])=>{try{PW.set(u,JSON.parse(v));}catch(e){}});}
  /* settings this copy keeps in memory (small ones); the rest (phones, notification history, photos) are read when needed */
  const CACHED=k=>!/^(avatar:|push_subs$|push_log$|push_attsum)/.test(k);
  async function loadMeta(){
    const keys=(await kv.one(["HKEYS",P+"meta"])).filter(CACHED);
    META.clear();if(!keys.length)return;
    const vals=await kv.one(["HMGET",P+"meta",...keys]);keys.forEach((k,i)=>{if(vals[i]!=null)META.set(k,vals[i]);});
  }

  /* before answering: has anything changed? (one command; at most every 1.5 s per copy unless forced) */
  async function pull(force){
    await ready();
    if(!force&&Date.now()-lastPull<1500)return;
    if(pulling&&!force)return pulling;
    const run=(async()=>{
      const [rev,pwrev,metarev,sessrev]=await kv.one(["MGET",P+"rev",P+"pwrev",P+"metarev",P+"sessrev"]);
      lastPull=Date.now();
      if(String(rev)!==KNOW.rev){
        const R=kv.hash(await kv.one(["HGETALL",P+"rev:revs"]));
        const need=Object.keys(R).filter(n=>+R[n]!==REV[n]);
        if(need.length){const vals=await kv.one(["MGET",...need.map(n=>P+"c:"+n)]);
          need.forEach((n,i)=>{if(vals[i]==null)return;try{MEM[n]=JSON.parse(vals[i]);REV[n]=+R[n];}catch(e){}});}
        REVNO=Math.max(REVNO,+rev||0,...Object.values(R).map(Number));KNOW.rev=String(rev);
      }
      if(String(pwrev)!==String(KNOW.pwrev)){await loadPw();KNOW.pwrev=String(pwrev);}
      if(String(metarev)!==String(KNOW.metarev)){await loadMeta();KNOW.metarev=String(metarev);}
      if(String(sessrev)!==String(KNOW.sessrev)){SESS_CACHE.clear();KNOW.sessrev=String(sessrev);}
    })();
    pulling=run.finally(()=>{pulling=null;});
    return pulling;
  }

  /* ---------- passwords ---------- */
  async function setPw(uid,salt,hash,changed,personal){
    const row=personal?{salt,hash,changed,personal:true}:{salt,hash,changed};
    PW.set(uid,row);
    const out=await kv.pipe([["HSET",P+"pw",uid,JSON.stringify(row)],["INCR",P+"pwrev"]]);
    KNOW.pwrev=String(out[1]);
  }

  /* ---------- settings ---------- */
  const metaGet=k=>META.has(k)?META.get(k):null;
  function setMeta(k,v){v=String(v);if(CACHED(k))META.set(k,v);metaDirty.set(k,v);}
  const metaFetch=k=>kv.one(["HGET",P+"meta",k]);
  /* read, change and write one setting at once (for lists several copies add to) */
  async function metaUpdate(k,fn){
    const cur=await metaFetch(k),nv=fn(cur);if(nv==null||nv===cur)return cur;
    const out=await kv.pipe([["HSET",P+"meta",k,String(nv)],["INCR",P+"metarev"]]);
    KNOW.metarev=String(out[1]);if(CACHED(k))META.set(k,String(nv));
    return nv;
  }

  /* ---------- logins ---------- */
  const SESS_CACHE=new Map();
  async function sessGet(token){
    const c=SESS_CACHE.get(token);
    if(c&&Date.now()-c.at<5*60e3)return c.s;
    const v=await kv.one(["HGET",P+"sess",token]);
    const s=v?JSON.parse(v):null;SESS_CACHE.set(token,{s,at:Date.now()});
    if(SESS_CACHE.size>5000)SESS_CACHE.clear();
    return s;
  }
  async function sessPut(token,s){SESS_CACHE.set(token,{s,at:Date.now()});await kv.one(["HSET",P+"sess",token,JSON.stringify(s)]);}
  function sessTouch(token,s){SESS_CACHE.set(token,{s,at:Date.now()});touches.set(token,JSON.stringify(s));}
  async function sessAll(){const all=kv.hash(await kv.one(["HGETALL",P+"sess"]));return Object.entries(all).map(([token,v])=>{try{return {token,...JSON.parse(v)};}catch(e){return null;}}).filter(Boolean);}
  /* sign out: these logins stop working on every server copy */
  async function sessDel(tokens){
    tokens=tokens.filter(Boolean);if(!tokens.length)return 0;
    tokens.forEach(t=>{SESS_CACHE.delete(t);touches.delete(t);});
    const out=await kv.pipe([["HDEL",P+"sess",...tokens],["INCR",P+"sessrev"]]);
    KNOW.sessrev=String(out[1]);return out[0];
  }

  /* ---------- history ---------- */
  function hist(row){histRows.push(JSON.stringify(row));}
  async function histPage(before,limit){
    const rows=await kv.one(["ZREVRANGEBYSCORE",P+"hist","("+before,"-inf","LIMIT","0",String(limit+1)]);
    return rows.map(r=>JSON.parse(r));
  }

  /* ---------- anything queued: written in one go before the answer is sent ---------- */
  function later(cmd){queue.push(cmd);}
  async function flush(){
    const cmds=[];
    if(metaDirty.size){cmds.push(["HSET",P+"meta",...[...metaDirty].flat()],["INCR",P+"metarev"]);metaDirty.clear();}
    if(touches.size){cmds.push(["HSET",P+"sess",...[...touches].flat()]);touches.clear();}
    if(histRows.length){cmds.push(["EVAL",ADDROWS,"2",P+"histid",P+"hist",...histRows.splice(0)]);}
    cmds.push(...queue.splice(0));
    if(!cmds.length)return;
    const out=await kv.pipe(cmds);
    const mi=cmds.findIndex(c=>c[0]==="INCR"&&c[1]===P+"metarev");if(mi>=0)KNOW.metarev=String(out[mi]);
  }

  return {MEM,REV,get REVNO(){return REVNO;},ready,pull,commit,save,reload,seedDump,
    PW,setPw,META,metaGet,setMeta,metaFetch,metaUpdate,
    sessGet,sessPut,sessTouch,sessAll,sessDel,
    hist,histPage,later,flush,ADDROWS,kv,P};
};
