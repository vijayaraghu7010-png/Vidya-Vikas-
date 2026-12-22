"use strict";
/* =====================================================================
   v86 · The bridge between the Spring Boot server (backend/) and the rules (22 Dec 2026)
   The server is Java now. The permission rules (rules.js) and the sync engine (public/js/store.js) are
   shared with the browser, so they are not rewritten: they run here, inside the Java server, on GraalJS.
   The Java server keeps the real data. It sends every record here whenever it saves it, so this copy (MEM)
   is always the same as the server's; the rules read and check against it.
   Everything going in and out is JSON text, so the two sides never share objects.
   ===================================================================== */
const {sapply}=require("../public/js/store.js");
const R=require("./rules.js");
const MEM={};
let NEXT={},BEFORE={};
const J=JSON.stringify,P=s=>JSON.parse(s);
const sessOf=s=>{const x=P(s);x.parent=!!x.parent;return x;};

module.exports={
  set(n,json){MEM[n]=P(json);},
  get(n){return J(MEM[n]===undefined?null:MEM[n]);},
  /* what this login may receive: {name: value} for the names asked */
  state(namesJson,sessJson){const s=sessOf(sessJson),out={};for(const n of P(namesJson))out[n]=R.redact(n,MEM[n],s,MEM);return J(out);},
  tokens(sessJson){return J([...R.roleTokens(sessOf(sessJson),MEM)]);},
  /* one record with these changes applied (nothing is kept) */
  apply(n,opsJson){return J(sapply(P(J(MEM[n]===undefined?null:MEM[n])),P(opsJson)));},
  /* a save: begin, check each record, then commit the ones that passed */
  begin(){NEXT={};BEFORE={};},
  check(n,opsJson,sessJson,tokensJson){
    const ops=P(opsJson),cur=P(J(MEM[n])),nv=sapply(P(J(cur)),ops);
    const why=R.guard(n,{sess:sessOf(sessJson),tokens:new Set(P(tokensJson)),ops,before:cur,after:nv,MEM,next:NEXT});
    if(why)return String(why);
    BEFORE[n]=cur;NEXT[n]=nv;return "";
  },
  /* puts the checked records in place, runs what the server does by itself after a change, and returns every
     record that changed (as JSON) with a count of what was added, changed and removed in each */
  commit(sessJson,tokensJson,nowText){
    const sess=sessOf(sessJson),names=Object.keys(NEXT);
    if(!names.length)return J({names:[],extra:[],data:{},before:{},counts:{}});
    names.forEach(n=>{MEM[n]=NEXT[n];});
    const extra=R.afterWrite({sess,tokens:new Set(P(tokensJson)),before:BEFORE,MEM,now:()=>nowText,changed:names})||[];
    const all=[...new Set([...names,...extra])],data={},before={},counts={};
    all.forEach(n=>{data[n]=J(MEM[n]);});
    names.forEach(n=>{before[n]=J(BEFORE[n]);counts[n]=count(BEFORE[n],MEM[n]);});
    NEXT={};BEFORE={};
    return J({names,extra,data,before,counts});
  },
  needsDirector(apJson){return !!R.needsDirector(P(apJson),MEM);},
  winForFamily(id){const w=(MEM.WINS||[]).find(x=>x.id===id);return !!(w&&R.winForFamily(w,MEM));},
  /* may this login see this feedback note? */
  feedbackSeen(id,sessJson){return R.redact("FEEDBACK",MEM.FEEDBACK||[],sessOf(sessJson),MEM).some(e=>e.id===id);}
};
/* how many items were added, changed and removed (the history line) */
function count(b,a){
  let add=0,chg=0,del=0;
  if(Array.isArray(b)&&Array.isArray(a)&&!(a.concat(b).some(x=>x&&typeof x==="object"&&"id" in x))){
    const bs=new Map();b.forEach(x=>{const k=J(x);bs.set(k,(bs.get(k)||0)+1);});
    a.forEach(x=>{const k=J(x);if(bs.get(k))bs.set(k,bs.get(k)-1);else add++;});
    del=[...bs.values()].reduce((s,n)=>s+n,0);
  }else R.changed(b,a).forEach(c=>{if(!c.b)add++;else if(!c.a)del++;else chg++;});
  return {add,chg,del};
}
