/* v76 · Voice notes between staff (19 Dec 2026, user's request: "voice message in all portals", staff only)
   Any staff login (director, principal, teachers, office roles) records a short voice note and sends it to
   another staff member, like WhatsApp. Parents and students have no access.
   - Kept in its own table, never in the shared data, so a note is only ever sent to its sender and receiver.
   - Up to 3 minutes and 3 MB a note. Notes older than 180 days are removed.
   - "Heard" is set when the receiver first plays the note. The sender may delete a note they sent. */
const crypto=require("crypto");
const MAX_BYTES=3*1024*1024,MAX_SEC=180,KEEP_DAYS=180;
module.exports=function makeVoice({db,MEM}){
  db.exec(`CREATE TABLE IF NOT EXISTS voice(id TEXT PRIMARY KEY,at INTEGER NOT NULL,from_uid TEXT NOT NULL,to_uid TEXT NOT NULL,
    dur REAL,type TEXT,size INTEGER,data BLOB,heard INTEGER);
    CREATE INDEX IF NOT EXISTS voice_to ON voice(to_uid,heard);CREATE INDEX IF NOT EXISTS voice_from ON voice(from_uid);`);
  const Q={
    add:db.prepare("INSERT INTO voice(id,at,from_uid,to_uid,dur,type,size,data,heard) VALUES(?,?,?,?,?,?,?,?,NULL)"),
    mine:db.prepare("SELECT id,at,from_uid,to_uid,dur,heard FROM voice WHERE from_uid=? OR to_uid=? ORDER BY at DESC LIMIT 600"),
    unread:db.prepare("SELECT COUNT(*) n,MAX(at) last FROM voice WHERE to_uid=? AND heard IS NULL"),
    lastFrom:db.prepare("SELECT from_uid FROM voice WHERE to_uid=? AND heard IS NULL ORDER BY at DESC LIMIT 1"),
    one:db.prepare("SELECT * FROM voice WHERE id=?"),
    heard:db.prepare("UPDATE voice SET heard=? WHERE id=? AND heard IS NULL"),
    heardAll:db.prepare("UPDATE voice SET heard=? WHERE to_uid=? AND from_uid=? AND heard IS NULL"),
    del:db.prepare("DELETE FROM voice WHERE id=?"),
    old:db.prepare("DELETE FROM voice WHERE at<?")
  };
  const isStaff=s=>s&&s.role!=="student";
  /* everyone who can receive a voice note: the director, the principal, every teacher and every office login still in use */
  const GONE_ROLES=new Set(["accounts"]);
  const OKEY_T={principal:"Principal",hr:"HR",gate:"Gate security",librarian:"Librarian",nurse:"Nurse / counsellor",front:"Front office",
    transport:"Transport head",exam:"Exam work",stores:"Stores",admin:"Admin",warden:"Hostel warden"};
  function people(){
    const out=[{id:"director",n:"Director",r:"Director"}];
    (MEM.OFFICE||[]).filter(o=>!GONE_ROLES.has(o.okey)&&!o.left).forEach(o=>out.push({id:o.id,n:o.n,r:OKEY_T[o.okey]||o.okey}));
    (MEM.TEACHERS||[]).filter(t=>!t.left).forEach(t=>out.push({id:t.id,n:t.n,r:"Faculty"+(t.ct?" · class in-charge "+t.ct:"")+((t.subs||[]).length?" · "+t.subs.join(", "):"")}));
    return out;
  }
  const nameOf=uid=>(people().find(p=>p.id===uid)||{}).n||uid;
  const row=r=>({id:r.id,at:r.at,from:r.from_uid,to:r.to_uid,dur:r.dur,heard:r.heard||null});
  let lastClean=0;
  function clean(){const t=Date.now();if(t-lastClean<36e5)return;lastClean=t;Q.old.run(t-KEEP_DAYS*864e5);}

  /* returns true when the request was a voice-note request */
  async function handle(route,req,res,sess,{json,body,headers,hist,ip}){
    if(!route.startsWith("GET /api/voice")&&!route.startsWith("POST /api/voice"))return false;
    if(!isStaff(sess)){json(res,403,{error:"Voice notes are for school staff only."});return true;}
    const me=sess.uid;
    if(route==="GET /api/voice"){
      clean();
      json(res,200,{me,people:people().filter(p=>p.id!==me),items:Q.mine.all(me,me).map(row),unread:Q.unread.get(me).n});return true;
    }
    if(route==="GET /api/voice/unread"){
      const u=Q.unread.get(me),lf=u.n?Q.lastFrom.get(me):null;
      json(res,200,{n:u.n,last:u.last||0,from:lf?nameOf(lf.from_uid):""});return true;
    }
    if(route==="POST /api/voice"){
      const b=await body(req,MAX_BYTES*1.4+4096),to=String(b.to||"");
      if(to===me){json(res,400,{error:"Choose someone else to send it to."});return true;}
      if(!people().some(p=>p.id===to)){json(res,400,{error:"That person is not on the staff list."});return true;}
      const type=String(b.type||"").split(";")[0];
      if(!/^audio\/(webm|ogg|mp4|mpeg|aac|x-m4a|wav)$/.test(type)){json(res,400,{error:"This recording type is not supported."});return true;}
      const data=Buffer.from(String(b.data||""),"base64");
      if(data.length<200){json(res,400,{error:"The recording is empty. Please record again."});return true;}
      if(data.length>MAX_BYTES){json(res,400,{error:"The voice note is too long. Keep it under 3 minutes."});return true;}
      const dur=Math.max(0,Math.min(MAX_SEC+5,+b.dur||0));
      const id=crypto.randomBytes(9).toString("hex"),at=Date.now();
      Q.add.run(id,at,me,to,dur,type,data.length,data);
      hist(sess,"change","Voice notes","Sent a voice note to "+nameOf(to)+" ("+Math.round(dur)+" s)",null,ip);
      json(res,200,{item:row({id,at,from_uid:me,to_uid:to,dur,heard:null})});return true;
    }
    const am=/^GET \/api\/voice\/([a-f0-9]{18})\/audio$/.exec(route);
    if(am){
      const r=Q.one.get(am[1]);
      if(!r||(r.from_uid!==me&&r.to_uid!==me)){json(res,404,{error:"Voice note not found."});return true;}
      if(r.to_uid===me&&!r.heard)Q.heard.run(Date.now(),r.id);
      const buf=Buffer.from(r.data),size=buf.length,rg=/^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range||""));
      const base={"Content-Type":r.type,"Accept-Ranges":"bytes","Cache-Control":"private, max-age=3600"};
      if(rg&&(rg[1]||rg[2])){
        let s=rg[1]?+rg[1]:size-+rg[2],e=rg[1]&&rg[2]?+rg[2]:size-1;
        if(s<0)s=0;if(e>=size)e=size-1;
        if(s>e){res.writeHead(416,headers({...base,"Content-Range":"bytes */"+size}));res.end();return true;}
        res.writeHead(206,headers({...base,"Content-Range":`bytes ${s}-${e}/${size}`,"Content-Length":e-s+1}));res.end(buf.subarray(s,e+1));return true;
      }
      res.writeHead(200,headers({...base,"Content-Length":size}));res.end(buf);return true;
    }
    const hm=/^POST \/api\/voice\/([a-f0-9]{18})\/heard$/.exec(route);
    if(hm){const r=Q.one.get(hm[1]);if(r&&r.to_uid===me)Q.heard.run(Date.now(),r.id);json(res,200,{ok:true});return true;}
    const dm=/^POST \/api\/voice\/([a-f0-9]{18})\/delete$/.exec(route);
    if(dm){
      const r=Q.one.get(dm[1]);
      if(!r||r.from_uid!==me){json(res,403,{error:"You can delete only the voice notes you sent."});return true;}
      Q.del.run(r.id);hist(sess,"change","Voice notes","Deleted a voice note sent to "+nameOf(r.to_uid),null,ip);
      json(res,200,{ok:true});return true;
    }
    json(res,404,{error:"Unknown request."});return true;
  }
  return {handle};
};
