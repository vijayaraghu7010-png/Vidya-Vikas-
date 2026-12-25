"use strict";
/* =====================================================================
   v89 · Where everything is kept (22 Dec 2026)
   Online (Vercel) the server keeps NOTHING on its own disk: Vercel stops idle copies and wipes /tmp.
   Every record, password, setting, login, upload, history line, deleted item, voice note, book, SMS,
   backup and phone registration lives in the Upstash Redis store (env KV_REST_API_URL + KV_REST_API_TOKEN,
   or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN), under keys that start with "vv:".
   On a school computer or in tests (no Upstash set) the same commands run on a small local copy that is
   kept in one SQLite file (DATA/kv.db), so the server code is exactly the same in both places.
   Only the commands below are used. Scripts (EVAL) are registered with a JavaScript twin for the local copy.
   ===================================================================== */
const URL_=(process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL||"").replace(/\/$/,"");
const TOKEN=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN||"";
const P=process.env.VV_KV_PREFIX||"vv:";
const SCRIPTS=new Map(); /* lua text → js twin (for the local copy) */
const script=(lua,js)=>{SCRIPTS.set(lua,js);return lua;};

/* ---------------- Upstash ---------------- */
function upstash(){
  /* tests point a copy at the real store under another prefix; never let a test write the live keys */
  if(process.env.VV_TEST_PREFIX_ONLY&&P==="vv:")throw new Error("refusing to use the live keys in a test");
  async function pipe(cmds){
    if(!cmds.length)return [];
    let last;
    for(let i=0;i<3;i++){
      try{
        const r=await fetch(URL_+"/pipeline",{method:"POST",headers:{Authorization:"Bearer "+TOKEN,"Content-Type":"application/json"},body:JSON.stringify(cmds),signal:AbortSignal.timeout(15000)});
        if(r.status>=500){last=new Error("shared store "+r.status);await new Promise(ok=>setTimeout(ok,200*(i+1)));continue;}
        if(!r.ok)throw new Error("shared store "+r.status+": "+(await r.text()).slice(0,200));
        const j=await r.json();const bad=j.find(x=>x&&x.error);if(bad)throw new Error("shared store: "+bad.error);
        return j.map(x=>x.result);
      }catch(e){last=e;if(/shared store [1-4]\d\d|shared store:/.test(e.message))throw e;await new Promise(ok=>setTimeout(ok,200*(i+1)));}
    }
    throw last;
  }
  return {pipe,kind:"upstash"};
}

/* ---------------- local copy (one SQLite file) ---------------- */
function local(dir){
  const fs=require("node:fs"),path=require("node:path");
  process.removeAllListeners("warning");process.on("warning",w=>{if(w.name!=="ExperimentalWarning")console.warn(w);});
  const {DatabaseSync}=require("node:sqlite");
  fs.mkdirSync(dir,{recursive:true});
  const db=new DatabaseSync(path.join(dir,"kv.db"));
  db.exec(`PRAGMA journal_mode=WAL;PRAGMA busy_timeout=3000;PRAGMA synchronous=NORMAL;CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT NOT NULL,exp INTEGER)`);
  const Q={get:db.prepare("SELECT v,exp FROM kv WHERE k=?"),put:db.prepare("INSERT INTO kv(k,v,exp) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,exp=excluded.exp"),
    del:db.prepare("DELETE FROM kv WHERE k=?"),keys:db.prepare("SELECT k FROM kv")};
  /* values: {t:"s",v:string} | {t:"h",v:{f:v}} | {t:"z",v:[[score,member],...]} */
  const cache=new Map();
  function read(k){
    if(cache.has(k)){const c=cache.get(k);if(c&&c.exp&&c.exp<Date.now()){cache.delete(k);Q.del.run(k);return null;}return c;}
    const r=Q.get.get(k);if(!r){cache.set(k,null);return null;}
    const x={...JSON.parse(r.v),exp:r.exp||0};if(x.exp&&x.exp<Date.now()){Q.del.run(k);cache.set(k,null);return null;}
    cache.set(k,x);return x;}
  function write(k,x){if(x==null||(x.t==="h"&&!Object.keys(x.v).length)||(x.t==="z"&&!x.v.length)){cache.set(k,null);Q.del.run(k);return;}
    cache.set(k,x);Q.put.run(k,JSON.stringify({t:x.t,v:x.v}),x.exp||null);}
  const str=v=>v==null?null:String(v);
  const H=k=>{const x=read(k);if(x&&x.t!=="h")throw new Error("WRONGTYPE "+k);return x||{t:"h",v:{}};};
  const Z=k=>{const x=read(k);if(x&&x.t!=="z")throw new Error("WRONGTYPE "+k);return x||{t:"z",v:[]};};
  const S=k=>{const x=read(k);if(x&&x.t!=="s")throw new Error("WRONGTYPE "+k);return x;};
  const zsort=z=>z.v.sort((a,b)=>a[0]-b[0]||(a[1]<b[1]?-1:a[1]>b[1]?1:0));
  const num=(s,inf)=>s==="+inf"?Infinity:s==="-inf"?-Infinity:String(s).startsWith("(")?{ex:+String(s).slice(1)}:+s;
  const inRange=(v,lo,hi)=>(typeof lo==="object"?v>lo.ex:v>=lo)&&(typeof hi==="object"?v<hi.ex:v<=hi);
  const C={
    GET:k=>{const x=S(k);return x?x.v:null;},
    SET:(k,v,...o)=>{const up=o.map(x=>String(x).toUpperCase());let exp=0;
      if(up.includes("NX")&&read(k))return null;if(up.includes("XX")&&!read(k))return null;
      const i=up.indexOf("EX"),j=up.indexOf("PX");if(i>=0)exp=Date.now()+o[i+1]*1000;if(j>=0)exp=Date.now()+ +o[j+1];
      write(k,{t:"s",v:String(v),exp});return "OK";},
    DEL:(...ks)=>{let n=0;ks.forEach(k=>{if(read(k)){write(k,null);n++;}});return n;},
    EXISTS:(...ks)=>ks.filter(k=>read(k)).length,
    MGET:(...ks)=>ks.map(k=>{const x=read(k);return x&&x.t==="s"?x.v:null;}),
    STRLEN:k=>{const x=S(k);return x?x.v.length:0;},
    INCR:k=>C.INCRBY(k,1),
    INCRBY:(k,n)=>{const x=S(k),v=(x?+x.v:0)+ +n;write(k,{t:"s",v:String(v),exp:x?x.exp:0});return v;},
    EXPIRE:(k,s,mode)=>{const x=read(k);if(!x)return 0;if(String(mode||"").toUpperCase()==="NX"&&x.exp)return 0;x.exp=Date.now()+s*1000;write(k,x);return 1;},
    PEXPIRE:(k,ms)=>{const x=read(k);if(!x)return 0;x.exp=Date.now()+ +ms;write(k,x);return 1;},
    HGET:(k,f)=>{const v=H(k).v[f];return v==null?null:v;},
    HMGET:(k,...fs)=>{const h=H(k).v;return fs.map(f=>h[f]==null?null:h[f]);},
    HSET:(k,...fv)=>{const x=H(k);let n=0;for(let i=0;i<fv.length;i+=2){if(!(fv[i] in x.v))n++;x.v[fv[i]]=str(fv[i+1]);}write(k,x);return n;},
    HSETNX:(k,f,v)=>{const x=H(k);if(f in x.v)return 0;x.v[f]=str(v);write(k,x);return 1;},
    HDEL:(k,...fs)=>{const x=H(k);let n=0;fs.forEach(f=>{if(f in x.v){delete x.v[f];n++;}});write(k,x);return n;},
    HGETALL:k=>Object.entries(H(k).v).flat(),
    HKEYS:k=>Object.keys(H(k).v),
    HLEN:k=>Object.keys(H(k).v).length,
    HINCRBY:(k,f,n)=>{const x=H(k),v=(+x.v[f]||0)+ +n;x.v[f]=String(v);write(k,x);return v;},
    ZADD:(k,...sm)=>{const z=Z(k);let n=0;for(let i=0;i<sm.length;i+=2){const s=+sm[i],m=String(sm[i+1]);const j=z.v.findIndex(e=>e[1]===m);if(j>=0)z.v[j][0]=s;else{z.v.push([s,m]);n++;}}zsort(z);write(k,z);return n;},
    ZCARD:k=>Z(k).v.length,
    ZREVRANGEBYSCORE:(k,max,min,...o)=>{const hi=num(max),lo=num(min);let out=Z(k).v.filter(e=>inRange(e[0],lo,hi)).reverse();const i=o.map(x=>String(x).toUpperCase()).indexOf("LIMIT");if(i>=0)out=out.slice(+o[i+1],+o[i+1]+ +o[i+2]);return out.map(e=>e[1]);},
    ZRANGEBYSCORE:(k,min,max,...o)=>{const hi=num(max),lo=num(min);let out=Z(k).v.filter(e=>inRange(e[0],lo,hi));const i=o.map(x=>String(x).toUpperCase()).indexOf("LIMIT");if(i>=0)out=out.slice(+o[i+1],+o[i+1]+ +o[i+2]);return out.map(e=>e[1]);},
    ZREMRANGEBYRANK:(k,a,b)=>{const z=Z(k),n=z.v.length;let s=+a<0?n+ +a:+a,e=+b<0?n+ +b:+b;s=Math.max(0,s);e=Math.min(n-1,e);if(s>e)return 0;z.v.splice(s,e-s+1);write(k,z);return e-s+1;},
    ZREMRANGEBYSCORE:(k,min,max)=>{const z=Z(k),lo=num(min),hi=num(max),before=z.v.length;z.v=z.v.filter(e=>!inRange(e[0],lo,hi));write(k,z);return before-z.v.length;},
    ZREM:(k,...ms)=>{const z=Z(k),before=z.v.length;z.v=z.v.filter(e=>!ms.map(String).includes(e[1]));write(k,z);return before-z.v.length;},
    DBSIZE:()=>Q.keys.all().filter(r=>read(r.k)).length,
    KEYSALL:()=>Q.keys.all().map(r=>r.k).filter(k=>read(k)),
    EVAL:(lua,nk,...rest)=>{const js=SCRIPTS.get(lua);if(!js)throw new Error("unknown script");const n=+nk;return js(C,rest.slice(0,n),rest.slice(n).map(String));}
  };
  async function pipe(cmds){
    const out=[];
    db.exec("BEGIN");
    try{for(const c of cmds){const f=C[String(c[0]).toUpperCase()];if(!f)throw new Error("local store: unknown command "+c[0]);out.push(f(...c.slice(1).map(x=>typeof x==="number"?String(x):x)));}db.exec("COMMIT");}
    catch(e){db.exec("ROLLBACK");cache.clear();throw e;}
    return JSON.parse(JSON.stringify(out));
  }
  return {pipe,kind:"local",dir,close:()=>db.close()};
}

let backend=null;
function open(dir){
  if(backend)return backend;
  backend=URL_&&TOKEN&&!process.env.VV_LOCAL?upstash():local(dir);
  return backend;
}
const pipe=cmds=>{if(!backend)throw new Error("store not opened");return backend.pipe(cmds);};
const one=async cmd=>(await pipe([cmd]))[0];
/* an Upstash hash comes back as [f,v,f,v,…] */
const hash=a=>{const o={};if(Array.isArray(a))for(let i=0;i<a.length;i+=2)o[a[i]]=a[i+1];else if(a)Object.assign(o,a);return o;};
module.exports={open,pipe,one,hash,script,P,get kind(){return backend&&backend.kind;},get backend(){return backend;}};
