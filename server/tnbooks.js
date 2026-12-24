"use strict";
/* v94 · The school's own textbooks, built in (23 Dec 2026, user's request: "these are the complete syllabus, use this
   for the syllabus-based work: paper generation, syllabus tracker").
   server/books/<board>-<grade>-<subject>.json.gz = {book, chapters:[{name, subs:[...], text}]}, made from the PDFs by
   tools/build-books.cjs. The paper writer gets the text of the chosen chapters only (or, for a chapter still being
   taught, the parts around the subtopics already done). Kept out of git; deployed with the server. */
const fs=require("fs"),path=require("path"),zlib=require("zlib");
const DIR=path.join(__dirname,"books"),cache=new Map();
const norm=s=>String(s||"").toLowerCase().normalize("NFC").replace(/^(history|geography|civics|economics|science|social science)\s*:\s*/,"").replace(/[^a-z0-9\u0b80-\u0bff]+/g," ").trim();
const file=(b,g,s)=>path.join(DIR,`${b}-${g}-${s}`.toLowerCase().replace(/[^a-z0-9-]+/g,"_")+".json.gz");
function load(b,g,s){const f=file(b,g,s);if(cache.has(f))return cache.get(f);
  let v=null;try{v=JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString("utf8"));v.chapters.forEach(c=>{c.key=norm(c.name);});}catch(e){v=null;}
  cache.set(f,v);return v;}
/* "Algebra (only: Matrices, Quadratic graphs)" → {name:"Algebra", only:["Matrices","Quadratic graphs"]} */
const parse=c=>{const m=/^(.*?)\s*\(only:\s*(.*?)\)?\s*$/.exec(String(c));return m?{name:m[1],only:m[2].split(/\s*,\s*/).filter(Boolean)}:{name:String(c),only:[]};};
function find(bk,name){const n=norm(name);if(!n)return null;
  let c=bk.chapters.find(x=>x.key===n)||bk.chapters.find(x=>x.key.includes(n)||n.includes(x.key));
  if(c)return c;const w=n.split(" ").filter(x=>x.length>3);if(!w.length)return null;
  let best=null,score=0;bk.chapters.forEach(x=>{const s=w.filter(t=>x.key.includes(t)).length/w.length;if(s>score){score=s;best=x;}});return score>=.6?best:null;}
/* windows through a chapter: half on the worked examples, exercises and end-of-lesson questions (what papers are made of),
   half spread through the lesson; the opening page (quote, history box) is skipped */
const MARK=/(Example\s+\d+\.\d+|Exercise\s+\d+\.\d+|Unit Exercise|Choose the (correct|best) answer|Fill in the blanks|Answer (briefly|in detail|the following)|Match the following|Assertion and reason|EVALUATION|Multiple choice|Comprehension|மதிப்பீடு|பலவுள் தெரிக|குறு வினா|சிறு வினா|நெடு வினா)/gi;
const spread=(t,n,len)=>{if(t.length<=n*len)return t;const s0=Math.floor(t.length*.04),body=t.slice(s0);
  const marks=[];let m;MARK.lastIndex=0;while((m=MARK.exec(body)))marks.push(m.index);
  const nq=marks.length?Math.ceil(n/2):0,ne=n-nq,at=[];
  for(let i=0;i<nq;i++)at.push(marks[Math.floor((i+.5)*marks.length/nq)]);
  for(let i=0;i<ne;i++)at.push(Math.floor((i+.5)*(body.length-len)/ne));
  return [...new Set(at.sort((x,y)=>x-y))].map(i=>body.slice(Math.max(0,i-40),i-40+len)).join("\n…\n");};
function material(board,grade,sub,chapters,limit){
  const bk=load(board,grade,sub);if(!bk)return null;
  const want=(chapters||[]).map(parse).map(p=>({...p,c:find(bk,p.name)})).filter(p=>p.c);
  if(!want.length)return null;
  const share=Math.floor(limit/want.length);
  const parts=want.map(({c,only})=>{let t="";
    if(only.length){const low=c.text.toLowerCase(),each=Math.floor(share/only.length);
      t=only.map(o=>{const k=String(o).toLowerCase().slice(0,40);let i=low.indexOf(k,Math.floor(low.length*.03));if(i<0)i=low.indexOf(k);return i<0?"":c.text.slice(Math.max(0,i-100),i-100+each);}).filter(Boolean).join("\n…\n");}
    if(t.length<share/3)t=spread(c.text,Math.max(3,Math.min(8,Math.round(share/1200))),Math.floor(share/Math.max(3,Math.min(8,Math.round(share/1200)))));
    return `### ${c.name}\n${t.slice(0,share)}`;});
  return {text:parts.join("\n\n"),names:[bk.book],builtin:true};}
function list(){try{return fs.readdirSync(DIR).filter(f=>f.endsWith(".json.gz"));}catch(e){return [];}}
module.exports={material,load,list};
