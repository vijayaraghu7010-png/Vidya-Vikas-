"use strict";
/* Builds server/books/*.json.gz from the school's Class 10 State Board textbooks (v94).
   Input folder (argument): chapters.json (made by splitting `pdftotext -layout` output by the contents-page numbers)
   and tam1.txt … tam7.txt (the Tamil book, which has no text layer: transcribed per இயல்).
   Run: node tools/build-books.cjs <folder> */
const fs=require("fs"),path=require("path"),zlib=require("zlib");
const IN=process.argv[2],OUT=path.join(__dirname,"..","server","books");fs.mkdirSync(OUT,{recursive:true});
const R=JSON.parse(fs.readFileSync(path.join(IN,"chapters.json"),"utf8"));
/* the syllabus index (public/js/v57-syllabus-index.js) gives the names the tracker uses */
global.window={SYL_BOOKS:{}};global.render=()=>{};global.PAGES={};global.ACT={};global.FORM={};global.S={ui:{}};
const src=fs.readFileSync(path.join(__dirname,"..","public","js","v57-syllabus-index.js"),"utf8");
const ADD=Function(src.match(/const TN=[\s\S]*?\n\};/)[0]+";return ADD;")();
const clean=t=>t.replace(/[ \t]{2,}/g,"  ").replace(/\n{3,}/g,"\n\n");
const out=[];
const put=(sub,book,chs)=>{const f=path.join(OUT,("matric-10-"+sub).toLowerCase().replace(/[^a-z0-9-]+/g,"_")+".json.gz");
  fs.writeFileSync(f,zlib.gzipSync(JSON.stringify({book,chapters:chs}),{level:9}));out.push([sub,chs.length,chs.reduce((a,c)=>a+c.text.length,0),fs.statSync(f).size]);};
const fromIdx=(key,rk)=>{const A=ADD[key];return A.ch.map((n,i)=>({name:n,subs:(A.sub||{})[i]||[],text:clean(R[rk][i].text)}));};
put("Mathematics","Tamil Nadu Mathematics, Standard 10 (2025)",fromIdx("Matric|10|Mathematics","maths"));
put("Science","Tamil Nadu Science, Standard 10 (2024)",fromIdx("Matric|10|Science","science"));
put("Social Science","Tamil Nadu Social Science, Standard 10 (2025)",fromIdx("Matric|10|Social Science","social"));
put("English","Tamil Nadu English, Standard 10 (2024)",fromIdx("Matric|10|English","english"));
const tam=[1,2,3,4,5,6,7].map(n=>path.join(IN,"tam"+n+".txt")).filter(f=>fs.existsSync(f)&&fs.statSync(f).size>500);
if(tam.length){const T=ADD["Matric|10|Tamil"];
  put("Tamil","தமிழ், பத்தாம் வகுப்பு (2025)",tam.map((f,i)=>({name:T?T.ch[i]:"இயல் "+(i+1),subs:T?(T.sub||{})[i]||[]:[],text:clean(fs.readFileSync(f,"utf8"))})));}
out.forEach(r=>console.log(r[0],r[1],"chapters,",r[2],"chars →",Math.round(r[3]/1024),"KB"));
