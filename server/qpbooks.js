"use strict";
/* v81 · Books for question papers (21 Dec 2026, user's request: "upload pdf for question creation … this upload option set admin")
   The admin uploads a PDF (textbook, guide or question bank) for a board, class, subject and term (1, 2, 3 or all).
   The browser reads the PDF's text; only the text is kept. When a teacher generates a paper
   for that class, subject and term, the questions are written from this text.
   v89: kept in the shared store: vv:qpbook (id → details) and vv:qpbookt:<id> (the text). */
const crypto=require("crypto");
const MAX_TEXT=600000;
module.exports=function makeBooks({D}){
  const kv=D.kv,P=D.P;
  const S=(v,n)=>String(v==null?"":v).replace(/\s+/g," ").trim().slice(0,n);
  const TERMS=["1","2","3","all"];
  const cmp=(...ks)=>(a,b)=>{for(const k of ks){const x=a[k],y=b[k];if(x<y)return -1;if(x>y)return 1;}return 0;};
  async function list(){const h=kv.hash(await kv.one(["HGETALL",P+"qpbook"]));return Object.values(h).map(v=>{try{return JSON.parse(v);}catch(e){return null;}}).filter(Boolean);}
  const pub=({id,at,by,board,grade,sub,term,name,pages,chars})=>({id,at,by,board,grade,sub,term,name,pages,chars});
  async function listAll(){return (await list()).sort(cmp("board","grade","sub","term","at")).map(pub);}
  async function forKey(b,g,s){return (await list()).filter(r=>r.board===b&&r.grade===g&&r.sub===s).sort(cmp("term","at")).map(r=>{const {by,...x}=pub(r);return x;});}
  /* the part of the book that fits the chosen chapters: paragraphs that name a chapter, with what follows them */
  async function material(board,grade,sub,term,chapters,limit){
    const meta=(await list()).filter(r=>r.board===board&&r.grade===grade&&r.sub===sub).filter(r=>!term||term==="all"||r.term===String(term)||r.term==="all");
    if(!meta.length)return null;
    const texts=await kv.one(["MGET",...meta.map(r=>P+"qpbookt:"+r.id)]);
    const rows=meta.map((r,i)=>({name:r.name,term:r.term,text:texts[i]||""}));
    const text=rows.map(r=>r.text).join("\n\n");
    if(text.length<=limit)return {text,names:[...new Set(rows.map(r=>r.name))]};
    const low=text.toLowerCase(),hits=[];
    (chapters||[]).forEach(c=>{const w=String(c).toLowerCase().replace(/^[a-z ]+:\s*/,"").split(/[^a-z0-9\u0b80-\u0bff\u0900-\u097f]+/).filter(x=>x.length>3).slice(0,4);
      if(!w.length)return;const key=w.join(" ");let i=low.indexOf(key);if(i<0)i=low.indexOf(w[0]);if(i>=0)hits.push(i);});
    const share=Math.floor(limit/Math.max(1,hits.length));
    let out=hits.length?[...new Set(hits)].sort((a,b)=>a-b).map(i=>text.slice(i,i+share)).join("\n…\n"):"";
    if(out.length<limit/2){/* chapter names not found: an even spread through the book */
      const parts=6,each=Math.floor(limit/parts);out=Array.from({length:parts},(_,p)=>text.slice(Math.floor(p*text.length/parts),Math.floor(p*text.length/parts)+each)).join("\n…\n");}
    return {text:out.slice(0,limit),names:[...new Set(rows.map(r=>r.name))]};
  }
  async function handle(route,req,res,sess,{json,body,hist,ip}){
    const admin=sess.role==="office"&&sess.okey==="admin";
    if(route.startsWith("GET /api/qpbooks")){
      const u=new URL(req.url,"http://x"),b=u.searchParams.get("board"),g=u.searchParams.get("grade"),s=u.searchParams.get("sub");
      if(b&&g&&s){json(res,200,{books:await forKey(b,g,s)});return true;}
      if(!admin){json(res,403,{error:"Only the admin can see every book."});return true;}
      json(res,200,{books:await listAll()});return true;}
    if(route==="POST /api/qpbooks"){
      if(!admin){json(res,403,{error:"Only the admin can upload books."});return true;}
      const b=await body(req,4*1024*1024);
      const board=b.board==="CBSE"?"CBSE":"Matric",grade=S(b.grade,4),sub=S(b.sub,60),term=TERMS.includes(String(b.term))?String(b.term):"all";
      const text=String(b.text||"").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim().slice(0,MAX_TEXT);
      if(!/^(UKG|LKG|\d{1,2})$/.test(grade)||!sub){json(res,400,{error:"Choose the class and subject."});return true;}
      if(text.length<200){json(res,400,{error:"No text could be read from this PDF. It may be a scanned picture; upload a PDF with typed text."});return true;}
      const id="BK-"+crypto.randomBytes(5).toString("hex");
      const r={id,at:Date.now(),by:sess.uid,board,grade,sub,term,name:S(b.name,120)||"Book",pages:Math.max(0,parseInt(b.pages,10)||0),chars:text.length};
      await kv.pipe([["SET",P+"qpbookt:"+id,text],["HSET",P+"qpbook",id,JSON.stringify(r)]]);
      hist(sess,"change","Question paper books",`Uploaded "${S(b.name,80)}" for ${board==="CBSE"?"CBSE":"State Board"} class ${grade} ${sub}, ${term==="all"?"all terms":"term "+term}`,null,ip);
      json(res,200,{ok:true,id,books:await listAll()});return true;}
    const m=route.match(/^POST \/api\/qpbooks\/(BK-[0-9a-f]+)\/delete$/);
    if(m){if(!admin){json(res,403,{error:"Only the admin can remove books."});return true;}
      await kv.pipe([["HDEL",P+"qpbook",m[1]],["DEL",P+"qpbookt:"+m[1]]]);hist(sess,"change","Question paper books","Removed a book "+m[1],null,ip);json(res,200,{ok:true,books:await listAll()});return true;}
    return false;
  }
  return {handle,material};
};
