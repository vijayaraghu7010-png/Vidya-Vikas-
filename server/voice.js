"use strict";
/* v76 · Voice notes between staff (19 Dec 2026, user's request: "voice message in all portals", staff only)
   Any staff login (director, principal, teachers, office roles) records a short voice note and sends it to
   another staff member, like WhatsApp. Parents and students have no access.
   - Kept on their own, never in the shared records, so a note is only ever sent to its sender and receiver.
     v89: in the shared store: vv:voice (id → who, when, length, heard) and vv:voiced:<id> (the sound).
   - Up to 3 minutes and 3 MB a note. Notes older than 180 days are removed.
   - "Heard" is set when the receiver first plays the note. The sender may delete a note they sent. */
const crypto=require("crypto");
const MAX_BYTES=3*1024*1024,MAX_SEC=180,KEEP_DAYS=180;
module.exports=function makeVoice({D,MEM,push}){
  const kv=D.kv,P=D.P;
  const isStaff=s=>s&&s.role!=="student";
  /* everyone who can receive a voice note: the director, the principal, every teacher and every office login still in use */
  const GONE_ROLES=new Set(["accounts","librarian","nurse","exam"]); /* no portal: they cannot hear a voice note */
  const OKEY_T={principal:"Principal",hr:"HR",gate:"Gate security",librarian:"Librarian",nurse:"Nurse / counsellor",front:"Front office",
    transport:"Transport head",exam:"Exam work",stores:"Stores",admin:"Admin",warden:"Hostel warden"};
  function people(){
    const out=[{id:"director",n:"Director",r:"Director"}];
    (MEM.OFFICE||[]).filter(o=>!GONE_ROLES.has(o.okey)&&!o.left).forEach(o=>out.push({id:o.id,n:o.n,r:OKEY_T[o.okey]||o.okey}));
    (MEM.TEACHERS||[]).filter(t=>!t.left).forEach(t=>out.push({id:t.id,n:t.n,r:"Faculty"+(t.ct?" · class in-charge "+t.ct:"")+((t.subs||[]).length?" · "+t.subs.join(", "):"")}));
    return out;
  }
  const nameOf=uid=>(people().find(p=>p.id===uid)||{}).n||uid;
  const row=r=>({id:r.id,at:r.at,from:r.from,to:r.to,dur:r.dur,heard:r.heard||null});
  async function all(){const h=kv.hash(await kv.one(["HGETALL",P+"voice"]));return Object.values(h).map(v=>{try{return JSON.parse(v);}catch(e){return null;}}).filter(Boolean);}
  const one=async id=>{const v=await kv.one(["HGET",P+"voice",id]);return v?JSON.parse(v):null;};
  const put=r=>kv.one(["HSET",P+"voice",r.id,JSON.stringify(r)]);
  /* notes older than 180 days (run by the hourly housekeeping) */
  async function clean(){
    const cut=Date.now()-KEEP_DAYS*864e5,old=(await all()).filter(r=>r.at<cut).map(r=>r.id);
    if(old.length)await kv.pipe([["HDEL",P+"voice",...old],["DEL",...old.map(id=>P+"voiced:"+id)]]);
    return old.length;
  }

  /* returns true when the request was a voice-note request */
  async function handle(route,req,res,sess,{json,body,headers,hist,ip}){
    if(!route.startsWith("GET /api/voice")&&!route.startsWith("POST /api/voice"))return false;
    if(!isStaff(sess)){json(res,403,{error:"Voice notes are for school staff only."});return true;}
    const me=sess.uid;
    if(route==="GET /api/voice"){
      const L=await all(),mine=L.filter(r=>r.from===me||r.to===me).sort((a,b)=>b.at-a.at).slice(0,600);
      json(res,200,{me,people:people().filter(p=>p.id!==me),items:mine.map(row),unread:L.filter(r=>r.to===me&&!r.heard).length});return true;
    }
    if(route==="GET /api/voice/unread"){
      const u=(await all()).filter(r=>r.to===me&&!r.heard).sort((a,b)=>b.at-a.at);
      json(res,200,{n:u.length,last:u.length?u[0].at:0,from:u.length?nameOf(u[0].from):""});return true;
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
      const r={id,at,from:me,to,dur,type,size:data.length,heard:null};
      await kv.pipe([["SET",P+"voiced:"+id,data.toString("base64")],["HSET",P+"voice",id,JSON.stringify(r)]]);
      hist(sess,"change","Voice notes","Sent a voice note to "+nameOf(to)+" ("+Math.round(dur)+" s)",null,ip);
      if(push)push.voice(me,nameOf(me),to);
      json(res,200,{item:row(r)});return true;
    }
    const am=/^GET \/api\/voice\/([a-f0-9]{18})\/audio$/.exec(route);
    if(am){
      const r=await one(am[1]);
      if(!r||(r.from!==me&&r.to!==me)){json(res,404,{error:"Voice note not found."});return true;}
      const b64=await kv.one(["GET",P+"voiced:"+r.id]);
      if(!b64){json(res,404,{error:"Voice note not found."});return true;}
      if(r.to===me&&!r.heard){r.heard=Date.now();await put(r);}
      const buf=Buffer.from(b64,"base64"),size=buf.length,rg=/^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range||""));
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
    if(hm){const r=await one(hm[1]);if(r&&r.to===me&&!r.heard){r.heard=Date.now();await put(r);}json(res,200,{ok:true});return true;}
    const dm=/^POST \/api\/voice\/([a-f0-9]{18})\/delete$/.exec(route);
    if(dm){
      const r=await one(dm[1]);
      if(!r||r.from!==me){json(res,403,{error:"You can delete only the voice notes you sent."});return true;}
      await kv.pipe([["HDEL",P+"voice",r.id],["DEL",P+"voiced:"+r.id]]);
      hist(sess,"change","Voice notes","Deleted a voice note sent to "+nameOf(r.to),null,ip);
      json(res,200,{ok:true});return true;
    }
    json(res,404,{error:"Unknown request."});return true;
  }
  return {handle,clean};
};
