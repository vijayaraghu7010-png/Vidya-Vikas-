"use strict";
/* v81 · Books for question papers (21 Dec 2026, user's request: "upload pdf for question creation … this upload option set admin")
   The admin uploads a PDF (textbook, guide or question bank) for a board, class, subject and term (1, 2, 3 or all).
   The browser reads the PDF's text; only the text is kept here, in its own table. When a teacher generates a paper
   for that class, subject and term, the questions are written from this text. */
const crypto=require("crypto");
const MAX_TEXT=600000;
module.exports=function makeBooks({db}){
  db.exec(`CREATE TABLE IF NOT EXISTS qpbook(id TEXT PRIMARY KEY,at INTEGER,by TEXT,board TEXT,grade TEXT,sub TEXT,term TEXT,name TEXT,pages INTEGER,chars INTEGER,text TEXT);
    CREATE INDEX IF NOT EXISTS qpbook_k ON qpbook(board,grade,sub);`);
  const Q={
    add:db.prepare("INSERT INTO qpbook(id,at,by,board,grade,sub,term,name,pages,chars,text) VALUES(?,?,?,?,?,?,?,?,?,?,?)"),
    list:db.prepare("SELECT id,at,by,board,grade,sub,term,name,pages,chars FROM qpbook ORDER BY board,grade,sub,term,at"),
    forKey:db.prepare("SELECT id,at,board,grade,sub,term,name,pages,chars FROM qpbook WHERE board=? AND grade=? AND sub=? ORDER BY term,at"),
    text:db.prepare("SELECT name,term,text FROM qpbook WHERE board=? AND grade=? AND sub=?"),
    del:db.prepare("DELETE FROM qpbook WHERE id=?")};
  const S=(v,n)=>String(v==null?"":v).replace(/\s+/g," ").trim().slice(0,n);
  const TERMS=["1","2","3","all"];
  /* the part of the book that fits the chosen chapters: paragraphs that name a chapter, with what follows them */
  function material(board,grade,sub,term,chapters,limit){
    const rows=Q.text.all(board,grade,sub).filter(r=>!term||term==="all"||r.term===String(term)||r.term==="all");
    if(!rows.length)return null;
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
      if(b&&g&&s){json(res,200,{books:Q.forKey.all(b,g,s)});return true;}
      if(!admin){json(res,403,{error:"Only the admin can see every book."});return true;}
      json(res,200,{books:Q.list.all()});return true;}
    if(route==="POST /api/qpbooks"){
      if(!admin){json(res,403,{error:"Only the admin can upload books."});return true;}
      const b=await body(req,4*1024*1024);
      const board=b.board==="CBSE"?"CBSE":"Matric",grade=S(b.grade,4),sub=S(b.sub,60),term=TERMS.includes(String(b.term))?String(b.term):"all";
      const text=String(b.text||"").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim().slice(0,MAX_TEXT);
      if(!/^(UKG|LKG|\d{1,2})$/.test(grade)||!sub){json(res,400,{error:"Choose the class and subject."});return true;}
      if(text.length<200){json(res,400,{error:"No text could be read from this PDF. It may be a scanned picture; upload a PDF with typed text."});return true;}
      const id="BK-"+crypto.randomBytes(5).toString("hex");
      Q.add.run(id,Date.now(),sess.uid,board,grade,sub,term,S(b.name,120)||"Book",Math.max(0,parseInt(b.pages,10)||0),text.length,text);
      hist(sess,"change","Question paper books",`Uploaded "${S(b.name,80)}" for ${board==="CBSE"?"CBSE":"State Board"} class ${grade} ${sub}, ${term==="all"?"all terms":"term "+term}`,null,ip);
      json(res,200,{ok:true,id,books:Q.list.all()});return true;}
    const m=route.match(/^POST \/api\/qpbooks\/(BK-[0-9a-f]+)\/delete$/);
    if(m){if(!admin){json(res,403,{error:"Only the admin can remove books."});return true;}
      Q.del.run(m[1]);hist(sess,"change","Question paper books","Removed a book "+m[1],null,ip);json(res,200,{ok:true,books:Q.list.all()});return true;}
    return false;
  }
  return {handle,material};
};
