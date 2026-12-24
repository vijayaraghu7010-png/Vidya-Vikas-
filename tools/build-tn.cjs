"use strict";
/* v96 · Builds the school's State Board books from the Tamil Nadu textbooks (tntextbooks.in, English medium).
   Input: docs/books-src/spec.cjs (which book is which class and subject, with the chapter titles from each contents page)
          docs/books-src/raw/<file>.txt (made by `pdftotext` in reading order from the PDFs in docs/books-src/pdf)
   Output: server/books/matric-<grade>-<subject>.json.gz  {book, chapters:[{name, subs, text, term}]}  (the paper writer)
           public/js/v96-tn-syllabus.js  chapters and subtopics for the syllabus tracker (the State Board lists)
   Run: node tools/build-tn.cjs [--only=Matric|12|Physics] [--check] */
const fs=require("fs"),path=require("path"),zlib=require("zlib");
const ROOT=path.join(__dirname,".."),SRC=path.join(ROOT,"docs","books-src"),OUT=path.join(ROOT,"server","books");
const args=process.argv.slice(2),only=(args.find(a=>a.startsWith("--only="))||"").slice(7),CHECK=args.includes("--check");
const SPEC=require(path.join(SRC,"spec.cjs"));
const norm=s=>String(s||"").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const words=s=>norm(s).split(" ").filter(w=>w.length>2&&!["and","the","for","with","its","from","into"].includes(w));
const JUNK=/\.indd|www\.tntextbooks\.in|^\s*\d{2}[-/]\d{2}[-/]\d{4}\s+\d{1,2}:\d{2}/;
const CUE=/learning\s+objectives?|learning\s+outcomes?|chapter\s+outline|warm\s*up|\bunit\b|\bchapter\b|\blesson\b|introduction/i;
const ENDS=/practical|glossary|answers?\b|appendix|annexure|references?\b|acknowledg|competitive/i;
/* a scanned book, or a Tamil book whose text layer is unreadable, is read from its OCR text (docs/books-src/ocr) */
function pagesOf(file){const o=path.join(SRC,"ocr",file+".txt"),f=fs.existsSync(o)?o:path.join(SRC,"raw",file+".txt");if(!fs.existsSync(f))throw new Error("missing "+f);return fs.readFileSync(f,"utf8").split("\f");}
const tocOf=P=>{const n=Math.min(25,P.length);
  for(let i=0;i<n;i++)if(/^\s*(C\s*O\s*N\s*T\s*E\s*N\s*T\s*S?|Table of Contents)\s*$/im.test(P[i]))return i;
  for(let i=0;i<n;i++)if(/C\s*O\s*N\s*T\s*E\s*N\s*T\s*S|\bContents\b|Table of Contents/i.test(P[i]))return i;return -1;};
const footer=p=>(p.match(/[^\s]*\.indd/)||[""])[0];
/* subtopics read from OCR text: drop the noise around them ("Odd and Even numbers oii ae [", "(2)") and single stray words */
const isOcr=file=>fs.existsSync(path.join(SRC,"ocr",file+".txt"));
function ocrClean(list,file){if(!isOcr(file))return list;
  return list.map(x=>x.replace(/\s*[\(\[]\d+[\)\]]/g,"").replace(/(\s+([^\sA-Za-z]+|[a-z]{1,3}))+\s*$/,"").replace(/[^A-Za-z)!?.]+$/,"").trim())
    .filter(x=>x.split(/\s+/).length>=2&&!/[|\[\]{}<>@#%]/.test(x));}
/* books whose lesson titles cannot be found in the OCR text (Tamil): printed start pages from the contents page (pg),
   and the gap between printed and PDF page numbers found by matching the titles on the candidate pages */
const ltoks=t=>(t.normalize("NFC").match(/[\p{L}\p{M}]{3,}/gu)||[]).map(w=>w.toLowerCase());
function pgStarts(P,part){
  const toc=P.findIndex((p,i)=>i<20&&/பொருளடக்கம்|contents?\b/i.test(p)),o0=toc>=0?toc:4;let best=null;
  for(let off=part.off!=null?part.off:o0;off<=(part.off!=null?part.off:o0+12);off++){let sc=0;
    part.pg.forEach((g,i)=>{const pi=g-1+off;if(pi>=P.length)return sc-=9;const head=new Set(ltoks(P[pi].split("\n").slice(0,18).join(" ")));
      const T=ltoks(part.ch[i]);if(T.length)sc+=T.filter(w=>head.has(w)).length/T.length;});
    if(!best||sc>best.sc+1e-9)best={off,sc};}
  const st=part.pg.map(g=>g-1+best.off);if(part.end)st.lastEnd=part.end-1+best.off;
  if(part.off==null&&best.sc<part.pg.length*0.25)report.push(`  ? ${part.file} · page offset ${best.off} matched few titles (${best.sc.toFixed(1)}/${part.pg.length})`);
  return st;}
/* OCR chapter text: drop print footers and lines that are mostly picture noise (fewer than 60% letters, or under 4 letters) */
function ocrText(t,file){if(!isOcr(file))return t;
  return t.split("\n").filter(l=>{if(/indd\b/i.test(l))return false;const L=(l.match(/[\p{L}\p{M}]/gu)||[]).length,n=l.replace(/\s/g,"").length;
    return n===0||(L>=4&&L/n>=0.6);}).join("\n").replace(/\n{3,}/g,"\n\n");}
/* primary books: the unit number in each page's .indd footer ("1st Std_English_Unit 3_Term 3.indd") */
const unitOf=p=>{const m=/([^\n]*(?:indd|\.ndd)\b[^\n]*)/i.exec(p);if(!m)return null;m[1]=m[1].replace(/((?:unit|chap)[\s_\-.]*)0?[lLI|]{1,2}\.?(?=indd)/i,"$11.");
  const u=/(?:unit|lesson|chapter|chap|ch|U|L)[\s_\-.]*0?(\d{1,2})(?!\d)/i.exec(m[1].replace(/Term[\s_\-]*\d/ig,"").replace(/\d+(st|nd|rd|th)\s*Std/ig,""));return u?+u[1]:null;};
function unitStarts(P,n){
  /* runs of pages with the same unit number; each unit is its longest run (a stray footer on the preface is ignored) */
  const runs=[];P.forEach((p,i)=>{const u=unitOf(p);if(u==null||u>n)return;const r=runs[runs.length-1];if(r&&r.u===u&&i-r.e<=3)r.e=i;else runs.push({u,s:i,e:i});});
  const best={};runs.forEach(r=>{if(!best[r.u]||r.e-r.s>best[r.u].e-best[r.u].s)best[r.u]=r;});
  const t0=tocOf(P)+1;
  if(!best[1]&&Object.keys(best).length===n-1&&best[2]){   /* unit 1 printed without a footer: it opens at the first "Learning objectives" page */
    let s1=-1;for(let i=Math.max(0,t0);i<best[2].s;i++)if(/learning\s+(objectives|outcomes)/i.test(P[i])){s1=i;break;}
    if(s1<0&&t0>0)s1=t0;if(s1>=0)best[1]={u:1,s:s1,e:s1};}
  const g=Object.values(best).sort((a,b)=>a.u-b.u);if(g.length!==n)return null;
  g.forEach(x=>{if(t0>0&&x.s<t0)x.s=t0;});
  for(let i=1;i<g.length;i++)if(g[i].s<=g[i-1].s)return null;
  const st=g.map(x=>x.s),L=g[g.length-1];st.lastEnd=Math.max(...runs.filter(r=>r.u===L.u&&r.s>=L.s).map(r=>r.e))+1;return st;}
/* where each chapter starts: the first page after the previous one whose top has the title and an opening cue */
const STRONG=/learning\s+objectives?|learning\s+outcomes?|chapter\s+outline|warm\s*up|after\s+(studying|the\s+completion\s+of|learning)\s+this|will\s+be\s+able\s+to|lesson\s+outline|in\s+this\s+(unit|chapter|lesson),?\s+(the\s+)?students/i;
const toks=s=>norm(s).split(" ").filter(w=>w.length>1&&!["and","the","of","in","to","for","with","its","from","into","an"].includes(w));
/* where each chapter starts. Every page gets a score for each chapter: how much of the title is at the top of the page,
   and whether the page looks like a chapter opening (Learning objectives …). The best in-order choice wins. */
function locate(P,titles,opt={}){
  const t0=tocOf(P)+1,n=titles.length,N=tailOf(P,t0);
  const top=P.map(p=>new Set(toks(p.split("\n").filter(l=>l.trim()&&!JUNK.test(l)).slice(0,16).join(" ").slice(0,1000))));
  const cue=P.map(p=>{const h=p.split("\n").map(l=>l.trim()).filter(Boolean).slice(0,4).join(" ");
    if(/^(ict\s+corner|activity|evaluation|exercise|answers?)\b/i.test(h))return -1;
    return /^(unit|chapter|lesson)\s*[-–:]?\s*([0-9]{1,2}|[ivx]{1,4})\b/i.test(h)||STRONG.test(p.slice(0,3500))?1:CUE.test(p.slice(0,600))?.3:0;});
  const T=titles.map(r=>toks(r.replace(/^(prose|poem|supplementary|botany|zoology|play|history|geography|civics|economics|science|social science)\s*:\s*/i,"")));
  /* a picture opening whose only text at the top is the chapter number ("2 / Al-Khwarizmi") */
  const lone=P.map(p=>{const l=p.split("\n").map(x=>x.trim()).filter(Boolean);return /^\d{1,2}$/.test(l[0]||"")&&!/^\d/.test(l[1]||"")&&p.replace(/\s+/g," ").length<2500&&!/Example|Exercise|Solution|Answer/i.test(l.slice(0,8).join(" "))?+l[0]:0;});
  const sc=(i,p)=>{if(p<t0||p>=N)return -1e9;const w=T[i],f=w.length?w.filter(x=>top[p].has(x)).length/w.length:0;
    if(lone[p]===i+1+(opt.num0||0))return Math.max(2.6,f>=.5?2*f+cue[p]:0);
    return f>=.5?2*f+cue[p]:cue[p]*.5-.2;};
  /* dp[i][p]: best total with chapter i starting at page p */
  const NEG=-1e18,dp=[...Array(n)].map(()=>new Float64Array(N).fill(NEG)),from=[...Array(n)].map(()=>new Int32Array(N).fill(-1));
  for(let p=0;p<N;p++)dp[0][p]=sc(0,p);
  for(let i=1;i<n;i++){let best=NEG,bi=-1;
    for(let p=0;p<N;p++){const q=p-2;if(q>=0&&dp[i-1][q]>best){best=dp[i-1][q];bi=q;}
      if(bi>=0){dp[i][p]=best+sc(i,p);from[i][p]=bi;}}}
  let p=-1,b=NEG;for(let x=0;x<N;x++)if(dp[n-1][x]>b){b=dp[n-1][x];p=x;}
  const st=Array(n).fill(-1);for(let i=n-1;i>=0&&p>=0;i--){st[i]=p;p=from[i][p];}
  /* a start that matched neither the title nor an opening is reported */
  return st.map((s,i)=>s>=0&&sc(i,s)>0?s:(s>=0?-(s+2):-1));}
/* the back matter at the end of the book (practicals, glossary, answers …): no chapter starts there */
const isEnd=p=>{const f=footer(p),head=p.split("\n").map(l=>l.trim()).filter(Boolean).slice(0,3).join(" ");return (f&&ENDS.test(f))||/^(practicals?|glossary|answers|appendix|annexure|references|acknowledg)/i.test(head)||p.replace(/\s/g,"").length<40;};
function tailOf(P,t0){let N=P.length;while(N-1>t0+5&&isEnd(P[N-1]))N--;return N;}
function endOf(P,from){for(let p=from+1;p<P.length;p++){const f=footer(P[p]);if(f&&ENDS.test(f))return p;
    const head=P[p].split("\n").map(l=>l.trim()).filter(Boolean).slice(0,3).join(" ");if(/^(practicals?|glossary|answers|appendix|annexure)\b/i.test(head))return p;}
  return P.length;}
const clean=t=>t.split("\n").filter(l=>!JUNK.test(l)).join("\n").replace(/[\u0000-\u0008\u000b\u000e-\u001f]/g,"").replace(/\uFFFD/g,"-").replace(/[ \t]{3,}/g,"  ").replace(/\n{3,}/g,"\n\n").trim();
/* the numbered headings of a chapter (1.1, 1.2 …): its subtopics */
const okSub=s=>{const letters=(s.match(/[A-Za-z]/g)||[]).length;
  return /^[A-Z(]/.test(s)&&s.length>=3&&s.length<=70&&!/[=<>\ufffd]|\bcm\b|\bkg\b|\d{3,}|[:;,]$|\.\s+[A-Z]|^\(?[a-z]\)|^(Example|Table|Fig|Figure|Solution|Note)\b/i.test(s)&&letters>=s.replace(/\s/g,"").length*.7;};
function seqOf(c){
  if(!c.length)return [];
  const mode=Object.entries(c.reduce((o,x)=>(o[x.n]=(o[x.n]||0)+1,o),{})).sort((a,b)=>b[1]-a[1])[0][0];
  const out=[];let last=0;
  for(const x of c.filter(x=>x.n==mode)){if(x.k>last&&x.k<=last+3){out.push(x.s.replace(/\s+/g," ").replace(/^(\w) (\w)/,"$1$2"));last=x.k;}}
  return out;}
/* subtopics: the numbered headings "3.1 Introduction" (also "3.1Introduction", "3.01 Industry", or the number on its own line),
   or else the chapter outline at the opening, "1.1 Attributes … 1.2 Viruses …" */
function subsOf(text){
  const L=text.split("\n"),c=[];
  for(let i=0;i<L.length;i++){const m=/^(\d{1,2})\.(\d{1,2})(?![.\d])\s{0,4}([^\n]{2,160})?\s*$/.exec(L[i].trim());if(!m)continue;
    let s=m[3];if(!s){const nx=(L[i+1]||"").trim();if(!nx||nx.length>70)continue;s=nx;}
    s=s.split(/\s\d{1,2}\.\d{1,2}(\.\d+)?\s/)[0].replace(/\s+\d{1,3}$/,"").trim().replace(/\s*[.:]$/,"");
    if(okSub(s))c.push({n:+m[1],k:+m[2],s});}
  const a=seqOf(c);
  const head=text.slice(0,12000).replace(/\s+/g," "),d=[];let m;
  const re=/(?:^|\s)(\d{1,2})\.(\d{1,2})(?![.\d])\s{0,3}([A-Z][A-Za-z ,'&()\/-]{2,70}?)(?=\s*\d{1,2}\.\d{1,2}(?![.\d])|\s{2}|$)/g;
  while((m=re.exec(head))){const t=m[3].trim().replace(/\s*[.:]$/,"");if(okSub(t))d.push({n:+m[1],k:+m[2],s:t});}
  const b=seqOf(d);
  const best=b.length>a.length+1?b:a;
  return best.length>=2?best.slice(0,30):[];}
const titleCase=s=>s===s.toUpperCase()?s.toLowerCase().replace(/(^|\s)\S/g,x=>x.toUpperCase()):s;
const fileFor=key=>{const [b,g,s]=key.split("|");return path.join(OUT,`${b}-${g}-${s}`.toLowerCase().replace(/[^a-z0-9-]+/g,"_")+".json.gz");};
const index={},report=[];
for(const bk of SPEC){if(only&&!bk.key.startsWith(only))continue;
  const chapters=[];let bad=0,unit=0;
  let pi=-1;for(const part of bk.parts){pi++;const P=pagesOf(part.file),uu=part.units?unitStarts(P,part.ch.length):null,us=uu||(part.pg?pgStarts(P,part):null),st=us||(part.units&&report.push(`  ✗ ${bk.key} · footer units do not match ${part.file}`),locate(P,part.ch,part)),chapters0=chapters,mine=[];{const chapters=mine;
    const pos=st.map(x=>x<-1?-x-2:x);
    part.ch.forEach((name,i)=>{let s=pos[i];if(st[i]<-1)report.push(`  ? ${bk.key} · weak start for ${name} (page ${s+1})`);
      if(s<0){bad++;report.push(`  ✗ ${bk.key} · not found: ${name}`);chapters.push({name:(part.prefix||"")+name,subs:[],text:"",term:part.term});return;}
      const nx=pos.slice(i+1).find(x=>x>=0),e=nx!=null?nx:(st.lastEnd||endOf(P,s)),text=clean(ocrText(P.slice(s,e).join("\n"),part.file));
      chapters.push({name:(part.prefix||"")+name,subs:(part.subs&&part.subs[i])||ocrClean(subsOf(text).map(titleCase),part.file),text,term:part.term,pages:[s+1,e]});});}
    /* English: the prose, poem and supplementary of a unit make one lesson, as in the book's units (and in the Class 10 list) */
    if(part.group){for(let j=0;j<mine.length;j+=part.group){const g=mine.slice(j,j+part.group),bare=x=>x.name.replace(/^[A-Za-z]+\s*:\s*/,"");
        chapters0.push({name:`Unit ${++unit}: `+g.map(bare).join(" · "),subs:g.map(x=>x.name),text:g.map(x=>"### "+x.name+"\n"+x.text).join("\n\n"),term:part.term,pages:[(g[0].pages||[0])[0],(g[g.length-1].pages||[0,0])[1]]});}}
    else chapters0.push(...mine);
    chapters0.forEach(c=>{if(c.part==null)c.part=pi;});}
  /* the same name in two term books ("Geometry"): add the term */
  const cnt={};chapters.forEach(c=>{cnt[c.name]=(cnt[c.name]||0)+1;});chapters.forEach(c=>{if(cnt[c.name]>1&&c.term)c.name+=` (Term ${c.term})`;});
  const chars=chapters.reduce((a,c)=>a+c.text.length,0);
  report.push(`${bad?"!":"✓"} ${bk.key}: ${chapters.length} chapters, ${Math.round(chars/1000)}k chars`+(CHECK?"\n"+chapters.map(c=>`     ${c.pages?String(c.pages[0]).padStart(3)+"-"+String(c.pages[1]).padEnd(3):"  ?    "} ${c.name} · ${c.subs.length} subtopics${c.subs.length?": "+c.subs.slice(0,4).join(" | "):""}`).join("\n"):""));
  /* a book in parts (Volume 1 and 2; Bio-Botany and Bio-Zoology): which part each chapter is in, for the paper page */
  const parts=bk.parts.length>1&&!bk.parts.some(x=>x.term)?bk.parts.map((x,i)=>x.prefix?"Bio-"+x.prefix.replace(/:\s*$/,""):"Volume "+(i+1)):null;
  index[bk.key]={...(parts?{parts,part:chapters.map(c=>c.part)}:{}),book:"Samacheer Kalvi · "+bk.title,ch:chapters.map(c=>c.name),sub:Object.fromEntries(chapters.map((c,i)=>[i,c.subs]).filter(x=>x[1].length)),term:chapters.some(c=>c.term)?chapters.map(c=>c.term||0):undefined};
  if(!CHECK){fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(fileFor(bk.key),zlib.gzipSync(JSON.stringify({book:"Tamil Nadu "+bk.title,chapters:chapters.map(({name,subs,text,term})=>({name,subs,text,term}))}),{level:9}));}}
console.log(report.join("\n"));
if(!CHECK&&!only){
  const js=`/* v96 · State Board chapters and subtopics from the Tamil Nadu textbooks (built by tools/build-tn.cjs; do not edit by hand).
   These replace the starter lists of v57 for the State Board; a school's own saved list still comes first. */
(function(){const B=window.SYL_BOOKS=window.SYL_BOOKS||{};const T=${JSON.stringify(index)};
Object.entries(T).forEach(([k,v])=>{const o=B[k]||{},ex0=o.ex&&o.ex[0];B[k]=Object.assign(o,{book:v.book,ch:v.ch,sub:v.sub});if(v.term)B[k].term=v.term;if(v.parts){B[k].parts=v.parts;B[k].part=v.part;}
  if(ex0){B[k].ex={};v.ch.forEach((_,n)=>{B[k].ex[n]=ex0.slice();});}});})();\n`;
  fs.writeFileSync(path.join(ROOT,"public","js","v96-tn-syllabus.js"),js);console.log("wrote v96-tn-syllabus.js",Math.round(js.length/1024)+"KB");}
