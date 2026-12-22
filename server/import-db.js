"use strict";
/* =====================================================================
   Copy an older data file (data/erp.db, used by the Java and the older Node versions) into the new store.
     node server/import-db.js <erp.db> --data=DIR      into DIR/kv.db (a computer, or tests)
   Records, passwords, settings, uploads, the bin, gate registers, history, voice notes, books and the SMS outbox.
   Logins (sessions) are not copied: everyone signs in again once.
   It never writes to the online store: it refuses when KV_REST_API_URL is set, unless VV_IMPORT_ONLINE=1.
   ===================================================================== */
const path=require("node:path");
const src=process.argv[2],dir=path.resolve((process.argv.find(x=>/^--data=/.test(x))||"").slice(7)||"");
if(!src||!dir){console.log("Use: node server/import-db.js <erp.db> --data=DIR");process.exit(1);}
if((process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL)&&process.env.VV_IMPORT_ONLINE!=="1")process.env.VV_LOCAL="1";
process.removeAllListeners("warning");process.on("warning",w=>{if(w.name!=="ExperimentalWarning")console.warn(w);});
const {DatabaseSync}=require("node:sqlite");
const kv=require("./kv.js");
(async()=>{
  kv.open(dir);const P=kv.P;
  const db=new DatabaseSync(src,{readOnly:true});
  const has=t=>!!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(t);
  const cmds=[];
  const store=db.prepare("SELECT name,json FROM store").all();
  let rev=0;const revs=[];store.forEach(r=>{rev++;cmds.push(["SET",P+"c:"+r.name,r.json]);revs.push(r.name,String(rev));});
  cmds.push(["HSET",P+"rev:revs",...revs],["SET",P+"rev",String(rev)]);
  const pw=db.prepare("SELECT uid,salt,hash,changed FROM passwords").all();
  if(pw.length)cmds.push(["HSET",P+"pw",...pw.flatMap(r=>[r.uid,JSON.stringify({salt:r.salt,hash:r.hash,changed:r.changed||""})])],["SET",P+"pwrev","1"]);
  const SKIP=new Set(["rev","seeded","mig_examwork"]);
  const meta=db.prepare("SELECT k,v FROM meta").all().filter(r=>!SKIP.has(r.k)&&r.v!=null);
  const av=meta.filter(r=>r.k.startsWith("avatar:")&&r.v),rest=meta.filter(r=>!r.k.startsWith("avatar:"));
  if(rest.length)cmds.push(["HSET",P+"meta",...rest.flatMap(r=>[r.k,r.v])],["SET",P+"metarev","1"]);
  if(av.length)cmds.push(["HSET",P+"avatars",...av.flatMap(r=>[r.k.slice(7),r.v])]);
  let n={records:store.length,passwords:pw.length,settings:rest.length};
  if(has("uploads")){const u=db.prepare("SELECT * FROM uploads").all();u.forEach(f=>cmds.push(["SET",P+"up:"+f.id,JSON.stringify({name:f.name,type:f.type,size:f.size,uid:f.uid,at:f.at,data:Buffer.from(f.data).toString("base64")})]));n.uploads=u.length;}
  if(has("bin")){const b=db.prepare("SELECT * FROM bin").all();let top=0;
    b.forEach(r=>{top=Math.max(top,r.id);cmds.push(["HSET",P+"binx",String(r.id),JSON.stringify({id:r.id,at:r.at,coll:r.coll,k:r.k,label:r.label,uid:r.uid,name:r.name,size:r.item.length})],["HSET",P+"bini",String(r.id),r.item]);});
    if(top)cmds.push(["SET",P+"binid",String(top)]);n.bin=b.length;}
  if(has("gate_reports")){const g=db.prepare("SELECT * FROM gate_reports").all();g.forEach(r=>cmds.push(["HSET",P+"gate",r.month,JSON.stringify({made:r.made,count:r.count,rows:JSON.parse(r.rows)})]));n.gate=g.length;}
  if(has("history")){const h=db.prepare("SELECT * FROM history ORDER BY id").all();let top=0;
    for(let i=0;i<h.length;i+=500){const part=h.slice(i,i+500);cmds.push(["ZADD",P+"hist",...part.flatMap(r=>{top=Math.max(top,r.id);let d=null;try{d=r.detail?JSON.parse(r.detail):null;}catch(e){d=r.detail;}
      return [String(r.id),JSON.stringify({id:r.id,at:r.at,uid:r.uid,name:r.name,role:r.role,kind:r.kind,area:r.area,text:r.text,detail:d,ip:r.ip})];})]);}
    if(top)cmds.push(["SET",P+"histid",String(top)]);n.history=h.length;}
  if(has("voice")){const v=db.prepare("SELECT * FROM voice").all();v.forEach(r=>{cmds.push(["SET",P+"voiced:"+r.id,Buffer.from(r.data).toString("base64")],["HSET",P+"voice",r.id,JSON.stringify({id:r.id,at:r.at,from:r.from_uid,to:r.to_uid,dur:r.dur,type:r.type,size:r.size,heard:r.heard||null})]);});n.voice=v.length;}
  if(has("qpbook")){const q=db.prepare("SELECT * FROM qpbook").all();q.forEach(r=>{cmds.push(["SET",P+"qpbookt:"+r.id,r.text],["HSET",P+"qpbook",r.id,JSON.stringify({id:r.id,at:r.at,by:r.by,board:r.board,grade:r.grade,sub:r.sub,term:r.term,name:r.name,pages:r.pages,chars:r.chars})]);});n.books=q.length;}
  if(has("sms_out")){const s=db.prepare("SELECT * FROM sms_out").all();let top=0;s.forEach(r=>{top=Math.max(top,r.id);cmds.push(["HSET",P+"sms",String(r.id),JSON.stringify(r)]);});if(top)cmds.push(["SET",P+"smsid",String(top)]);n.sms=s.length;}
  for(let i=0;i<cmds.length;i+=200)await kv.pipe(cmds.slice(i,i+200));
  console.log("Copied into "+(kv.kind==="local"?path.join(dir,"kv.db"):"the online store")+": "+Object.entries(n).map(([k,v])=>v+" "+k).join(", "));
})().catch(e=>{console.error(e);process.exit(1);});
