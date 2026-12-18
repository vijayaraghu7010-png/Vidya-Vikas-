/* v26 · Question paper from previous years, in the CBSE or State Board pattern.
   1. Previous papers: upload a PDF, Word (.docx), Excel or text file, or paste the paper. It is split into
      questions; marks, type and chapter are found and the teacher checks them before saving (PREV_PAPERS).
   2. Analysis: marks per chapter across the years, most asked chapters, repeated questions, marks pattern.
   3. Make paper: choose the board pattern; questions are drawn from the previous papers, weighted by how
      often each chapter is asked. Gaps are filled with sample questions that the teacher must check.
   Board patterns are built in below. Check them against the board's latest sample paper each year. */
(function(){
const STATE="Matric";
const gradeOf=c=>String(c).split("-")[0];
const bname=b=>b==="CBSE"?"CBSE":"State Board";
const ckey=(b,g,s)=>b+"|"+g+"|"+s;

/* ---------- board patterns ---------- */
const CB_INST=["The paper has the sections shown. All questions are compulsory.","Internal choice is given in some questions, as marked with OR.","Draw neat diagrams wherever they are needed."];
const TN_INST=["Check that the paper is complete; tell the hall supervisor at once if it is not.","Answer the questions as directed in each part.","Draw diagrams and graphs wherever they are needed."];
const sec=(t,d,n,m,type,o={})=>({t,d,n,m,type,...o});
const PAT={
  "CBSE|10|Mathematics":{name:"CBSE Class 10 board pattern · 80 marks",time:"3 hours",total:80,inst:CB_INST,secs:[sec("Section A","Multiple choice (last two: assertion–reason)",20,1,"mcq"),sec("Section B","Very short answer",5,2,"short"),sec("Section C","Short answer",6,3,"short"),sec("Section D","Long answer",4,5,"long"),sec("Section E","Case-based questions",3,4,"case")]},
  "CBSE|10|Science":{name:"CBSE Class 10 board pattern · 80 marks",time:"3 hours",total:80,inst:CB_INST,secs:[sec("Section A","Multiple choice (last four: assertion–reason)",20,1,"mcq"),sec("Section B","Very short answer",6,2,"short"),sec("Section C","Short answer",7,3,"short"),sec("Section D","Long answer",3,5,"long"),sec("Section E","Case-based questions",3,4,"case")]},
  "CBSE|10|Social Science":{name:"CBSE Class 10 board pattern · 80 marks",time:"3 hours",total:80,inst:CB_INST,secs:[sec("Section A","Multiple choice",20,1,"mcq"),sec("Section B","Very short answer",4,2,"short"),sec("Section C","Short answer",5,3,"short"),sec("Section D","Long answer",4,5,"long"),sec("Section E","Case-based questions",3,4,"case"),sec("Section F","Map work",1,5,"long")]},
  "CBSE|12|Physics":{name:"CBSE Class 12 board pattern · 70 marks",time:"3 hours",total:70,inst:CB_INST,secs:[sec("Section A","Multiple choice (last four: assertion–reason)",16,1,"mcq"),sec("Section B","Very short answer",5,2,"short"),sec("Section C","Short answer",7,3,"short"),sec("Section D","Case-based questions",2,4,"case"),sec("Section E","Long answer",3,5,"long")]},
  "CBSE|12|Mathematics":{name:"CBSE Class 12 board pattern · 80 marks",time:"3 hours",total:80,inst:CB_INST,secs:[sec("Section A","Multiple choice (last two: assertion–reason)",20,1,"mcq"),sec("Section B","Very short answer",5,2,"short"),sec("Section C","Short answer",6,3,"short"),sec("Section D","Long answer",4,5,"long"),sec("Section E","Case-based questions",3,4,"case")]},
  "CBSE|12|Computer Sc.":{name:"CBSE Class 12 board pattern · 70 marks",time:"3 hours",total:70,inst:CB_INST,secs:[sec("Section A","One mark questions",21,1,"mcq"),sec("Section B","Very short answer",7,2,"short"),sec("Section C","Short answer",3,3,"short"),sec("Section D","Four mark questions",4,4,"case"),sec("Section E","Long answer",2,5,"long")]},
  "Matric|10|Mathematics":{name:"State Board SSLC pattern · 100 marks",time:"3 hours",total:100,inst:TN_INST,secs:[sec("Part I","Choose the correct answer",14,1,"mcq"),sec("Part II","Answer any 10 (question 28 is compulsory)",14,2,"short",{ask:10}),sec("Part III","Answer any 10 (question 42 is compulsory)",14,5,"long",{ask:10}),sec("Part IV","Answer both questions",4,8,"long",{ask:2,either:true})]},
  "Matric|10|Science":{name:"State Board SSLC pattern · 75 marks",time:"3 hours",total:75,inst:TN_INST,secs:[sec("Part I","Choose the correct answer",12,1,"mcq"),sec("Part II","Answer any 7 (question 22 is compulsory)",10,2,"short",{ask:7}),sec("Part III","Answer any 7 (question 32 is compulsory)",10,4,"short",{ask:7}),sec("Part IV","Answer all three questions",6,7,"long",{ask:3,either:true})]},
  "Matric|10|Social Science":{name:"State Board SSLC pattern · 100 marks",time:"3 hours",total:100,inst:TN_INST,secs:[sec("Part I","Choose the correct answer",14,1,"mcq"),sec("Part II","Answer any 10 (question 28 is compulsory)",14,2,"short",{ask:10}),sec("Part III","Answer any 10 (question 42 is compulsory)",14,5,"long",{ask:10}),sec("Part IV","Answer both questions",2,8,"long",{ask:2})]}
};
PAT["CBSE|9|Mathematics"]={...PAT["CBSE|10|Mathematics"],name:"CBSE Class 9 pattern (as Class 10) · 80 marks"};
PAT["CBSE|9|Science"]={...PAT["CBSE|10|Science"],name:"CBSE Class 9 pattern (as Class 10) · 80 marks"};
PAT["CBSE|9|Social Science"]={...PAT["CBSE|10|Social Science"],name:"CBSE Class 9 pattern (as Class 10) · 80 marks"};
PAT["CBSE|12|Chemistry"]={...PAT["CBSE|12|Physics"]};

/* ---------- the bank ---------- */
const papersFor=(b,g,s)=>Object.values(PREV_PAPERS).filter(p=>p.board===b&&String(p.grade)===String(g)&&p.sub===s).sort((a,b2)=>a.year-b2.year);
const normQ=t=>String(t||"").toLowerCase().replace(/[^a-z஀-௿ऀ-ॿ ]+/g," ").split(/\s+/).filter(w=>w.length>2&&!STOP.has(w));
const STOP=new Set(["the","and","for","are","with","that","this","from","find","value","which","what","following","given","then","its","than","into","has","have","will","each","also","show","write","state","their","them","one","two","three"]);
const jac=(a,b)=>{const A=new Set(a),B=new Set(b);if(!A.size||!B.size)return 0;let n=0;A.forEach(x=>{if(B.has(x))n++;});return n/(A.size+B.size-n);};

/* ---------- reading a file into text ---------- */
async function fileText(file){
  const ext=(file.name.split(".").pop()||"").toLowerCase(),buf=await file.arrayBuffer();
  if(ext==="txt")return new TextDecoder().decode(buf);
  if(ext==="docx"){const X=await __marksImport.loadXLSX();const z=X.CFB.read(new Uint8Array(buf),{type:"array"});const f=X.CFB.find(z,"word/document.xml");if(!f)throw new Error("no doc");
    const xml=new TextDecoder().decode(f.content);
    return xml.replace(/<w:tab\/>/g," ").replace(/<w:br[^>]*\/>/g,"\n").split(/<\/w:p>/).map(p=>p.replace(/<[^>]+>/g,"")).map(t=>t.replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'")).join("\n");}
  if(ext==="doc")throw new Error("old word");
  const sheets=await __marksImport.readSheets(file);
  return sheets.map(sh=>sh.grid.map(r=>r.filter(Boolean).join(" ")).join("\n")).join("\n");
}

/* ---------- splitting a paper into questions ---------- */
const QSTART=/^(?:q(?:uestion)?\s*\.?\s*)?(\d{1,2})\s*[.)\]:]\s+(.*)$/i;
const SECHEAD=/^(section|part)\s*[-–:]?\s*([a-f]|[ivx]{1,4}|\d)\b(.*)$/i;
function marksOf(t){let m=t.match(/[\(\[]\s*(\d{1,2})\s*(?:marks?|m)?\s*[\)\]]\s*$/i);if(m)return [+m[1],t.slice(0,m.index).trim()];
  m=t.match(/\s(\d{1,2})\s*marks?\s*$/i);if(m)return [+m[1],t.slice(0,m.index).trim()];return [0,t];}
function splitOpts(t){const m=t.match(/\(\s*a\s*\)|(?:^|\s)a\)\s|\(\s*A\s*\)/);if(!m)return [t,null];
  const head=t.slice(0,m.index).trim(),rest=t.slice(m.index);const parts=rest.split(/\(\s*[a-dA-D]\s*\)|(?:^|\s)[a-dA-D]\)\s/).map(x=>x.trim()).filter(Boolean);
  return parts.length>=2&&parts.length<=5?[head,parts]:[t,null];}
function parsePaper(text){
  const lines=String(text).replace(/\r/g,"").split("\n").map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean);
  const qs=[];let cur=null,secM=0,last=0,orNext=false;
  const close=()=>{if(!cur)return;let [mk,t]=marksOf(cur.raw);if(!mk)mk=secM;const [q,opts]=splitOpts(t);
    let type=opts?"mcq":/assertion/i.test(q)?"ar":/case\s*study|case[- ]based|source[- ]based|read the (following|passage)|passage/i.test(q)&&mk>=3?"case":mk>=4?"long":mk===1?"mcq":"short";
    qs.push({q,marks:mk||1,type,...(opts?{opts}:{}),...(cur.or?{alt:true}:{})});cur=null;};
  for(const ln of lines){
    const sh=ln.match(SECHEAD);
    if(sh&&ln.length<120){close();secM=0;const mm=ln.match(/(\d{1,2})\s*[x×*]\s*(\d{1,2})\s*=\s*\d+/)||[];const me=ln.match(/(\d{1,2})\s*marks?\s*each/i);secM=me?+me[1]:mm[2]?+mm[2]:0;continue;}
    if(!cur&&!qs.length&&!QSTART.test(ln)){const me=ln.match(/(\d{1,2})\s*marks?\s*each/i);if(me)secM=+me[1];continue;}
    if(/^or$/i.test(ln)){close();orNext=true;continue;}
    const m=ln.match(QSTART);
    if(m&&(+m[1]===last+1||+m[1]===1||(+m[1]>last&&+m[1]<=last+3))){close();last=+m[1];cur={raw:m[2],or:orNext};orNext=false;continue;}
    if(cur){const me=ln.match(/^(\d{1,2})\s*marks?\s*each/i);if(me){secM=+me[1];continue;}cur.raw+=" "+ln;}
    else{const me=ln.match(/(\d{1,2})\s*marks?\s*each/i)||ln.match(/(\d{1,2})\s*[x×*]\s*(\d{1,2})\s*=\s*\d+/);if(me)secM=+(me[2]||me[1]);}
  }
  close();
  return qs.filter(q=>q.q.length>=8);
}

/* ---------- finding the chapter ---------- */
const KW={
  "CBSE|10|Mathematics":[["hcf","lcm","irrational","prime factor","euclid"],["zero","zeroes","polynomial"],["pair of","linear equation","substitution","elimination"],["quadratic","roots","discriminant"],["ap ","arithmetic progression","common difference","th term","nth term"],["similar","proportionality","thales","bpt"],["distance","section formula","coordinates","ratio in which","midpoint","origin"],["sin","cos","tan","cosec","sec ","cot","trigonometric"],["elevation","depression","height of the tower","tower"],["tangent","circle"],["sector","segment","arc","minor"],["cone","conical","cylinder","cylindrical","sphere","spherical","hemisphere","hemispherical","cuboid","surface area","volume","bucket","frustum"],["mean","median","mode","frequency","ogive"],["probability","dice","die","coin","cards","deck"]],
  "Matric|10|Mathematics":[["relation","function","domain","range","a × b","cartesian"],["euclid","sequence","series","ap","gp","sum of","terms"],["polynomial","equation","matrix","matrices","quadratic","solve","graph of y"],["similar","thales","proportionality","triangle","construct","tangent","circle"],["slope","area of the triangle","points","line","coordinates","straight line"],["sin","cos","tan","elevation","depression","trigonometric"],["volume","surface area","cylinder","cone","sphere","hemisphere","frustum"],["mean","standard deviation","variance","range","probability","coefficient"]],
  "CBSE|10|Science":[["reaction","balanced","equation","oxidation","reduction","precipitate","decomposition"],["acid","base","salt","ph","indicator","neutralisation"],["metal","non-metal","alloy","corrosion","ionic"],["carbon","covalent","hydrocarbon","ethanol","ethanoic","homologous"],["nutrition","respiration","transport","excretion","digestion"],["nervous","hormone","reflex","brain","coordination"],["reproduction","pollination","fertilisation","binary fission"],["heredity","gene","trait","mendel","inheritance"],["mirror","lens","refraction","reflection","focal","magnification"],["eye","dispersion","prism","scattering","myopia","hypermetropia"],["current","resistance","ohm","potential difference","circuit","resistor"],["magnetic","solenoid","field lines","electromagnet","fleming"],["ecosystem","food chain","ozone","environment","trophic"]]
};
/* a clue word counts only as a whole word: "tan" in "tan 45°", not in "distance" */
function wordHit(t,k){const w=k.trim();let at=t.indexOf(w);
  while(at>=0){const a=t[at-1]||" ",z=t[at+w.length]||" ";if(!/[a-z]/.test(a)&&!/[a-z]/.test(z))return true;at=t.indexOf(w,at+1);}
  return false;}
function guessCh(q,b,g,s,chapters){
  const t=" "+q.toLowerCase()+" ";let best=-1,bs=0;
  const kw=KW[ckey(b,g,s)];
  chapters.forEach((ch,i)=>{let sc=0;
    normQ(ch.replace(/^[a-z]+:\s*/i,"")).forEach(w=>{if(w.length>3&&t.includes(w.slice(0,Math.max(4,w.length-2))))sc+=2;});
    if(kw&&kw[i])kw[i].forEach(k=>{if(wordHit(t,k))sc+=2;});
    if(sc>bs){bs=sc;best=i;}});
  return bs>=2?best:-1;
}

/* ---------- page parts ---------- */
const myKeys=()=>myPairs().map(p=>p.join("|"));
const curKey=()=>{const ks=myKeys();if(!ks.includes(S.ui.qpk))S.ui.qpk=ks[0];return S.ui.qpk;};
const ctxOf=k=>{const [c,s]=k.split("|");return {c,s,b:boardOf(c),g:gradeOf(c),i:sylInfo(c,s)};};

function analyse(b,g,s,chapters){
  const ps=papersFor(b,g,s),n=ps.length;
  const ch=chapters.map((t,i)=>({i,t,marks:0,qs:0,papers:new Set()}));const none={marks:0,qs:0};
  const byM={};ps.forEach(p=>p.qs.forEach(q=>{const c=ch[q.ch];if(c){c.marks+=q.marks;c.qs++;c.papers.add(p.year+p.id);}else{none.marks+=q.marks;none.qs++;}
    const k=(q.type==="mcq"||q.type==="ar")?"1 mark (objective)":q.type==="case"?q.marks+" marks (case-based)":q.marks+" mark"+(q.marks>1?"s":"");(byM[k]=byM[k]||{k,m:q.marks,cnt:0,per:{}}).cnt++;byM[k].per[p.id]=(byM[k].per[p.id]||0)+1;}));
  const totalMarks=ch.reduce((a,c)=>a+c.marks,0)+none.marks;
  ch.forEach(c=>{c.avg=n?c.marks/n:0;c.share=totalMarks?c.marks/totalMarks:0;c.seen=c.papers.size;});
  // repeated questions: alike across different papers
  const all=ps.flatMap(p=>p.qs.map(q=>({...q,year:p.year,pid:p.id,tok:normQ(q.q)})));const reps=[];const used=new Set();
  all.forEach((a,ai)=>{if(used.has(ai))return;const grp=[a];all.forEach((b2,bi)=>{if(bi<=ai||used.has(bi)||b2.pid===a.pid)return;if(jac(a.tok,b2.tok)>=0.6){grp.push(b2);used.add(bi);}});if(grp.length>1){used.add(ai);reps.push(grp);}});
  return {ps,n,ch,none,byM:Object.values(byM).sort((a,b2)=>a.m-b2.m),reps,totalMarks};
}

function tabsHTML(cur){return `<div class="subtabs" role="tablist">${[["make","Make paper"],["prev","Previous papers"],["ana","Analysis"]].map(([k,t])=>`<button type="button" role="tab" data-ui="qbt:${k}" aria-selected="${cur===k}">${t}</button>`).join("")}</div>`;}
function pairSelect(k){return `<div class="row">${selectUI("qpk","Class and subject",myPairs().map(([c2,s2])=>[c2+"|"+s2,cl(c2)+" · "+s2+" · "+bname(boardOf(c2))]),k)}</div>`;}

function prevView(){
  const k=curKey(),x=ctxOf(k),ps=papersFor(x.b,x.g,x.s);
  return pairSelect(k)+`
    ${card(`<div class="qb-up"><div class="mimp-ic" aria-hidden="true">${svg("doc")}</div>
      <div class="mimp-tx"><b>Upload a previous year's question paper</b><span class="sub">${bname(x.b)} · Class ${x.g} · ${esc(x.s)}. PDF, Word (.docx), Excel or text. Each question is found with its marks and chapter, and you check them before saving. Papers are shared with every ${esc(x.s)} teacher of this board and class.</span></div>
      <div class="mimp-bt"><label class="btn primary">Upload paper<input type="file" class="vh" accept=".pdf,.docx,.txt,.xlsx,.xls,.csv" data-chg="qbFile"></label><button class="btn" data-act="qbPaste">Paste text</button></div></div>`,"sheet")}
    ${ps.length?table(["Year","Exam","#Questions","#Marks","Uploaded by",""],ps.slice().reverse().map(p=>`<tr><td><b>${p.year}</b></td><td>${esc(p.exam)} ${p.demo?pill("Demo","mute"):""}</td><td class="num">${p.qs.length}</td><td class="num">${p.qs.reduce((a,q)=>a+q.marks,0)}</td><td>${esc(p.demo?"Demo data":nameOf(p.by))}</td>
        <td><button class="btn sm" data-act="qbOpen" data-id="${p.id}">View</button>${(p.by===me().id&&!p.demo)?` <button class="btn sm" data-act="qbDel" data-id="${p.id}">Remove</button>`:""}</td></tr>`),640)
      :note("No previous papers yet","Upload the last 3 to 5 years' papers. The more papers, the better the analysis and the generated paper.","amber")}`;
}
function anaView(){
  const k=curKey(),x=ctxOf(k),A=analyse(x.b,x.g,x.s,x.i.chapters);
  if(!A.n)return pairSelect(k)+note("Nothing to analyse yet","Upload previous papers in the “Previous papers” tab first.","amber");
  const rows=[...A.ch].sort((a,b)=>b.marks-a.marks),max=Math.max(1,...rows.map(r=>r.avg));
  const top=rows.filter(r=>r.marks).slice(0,3).map(r=>r.t);
  return pairSelect(k)+`<div class="grid g3">${stat("Papers analysed",A.n,A.ps.map(p=>p.year).join(", "))}${stat("Questions",A.ps.reduce((a,p)=>a+p.qs.length,0),"about "+Math.round(A.totalMarks/A.n)+" marks a paper")}${stat("Repeated questions",A.reps.length,"asked in more than one year",{tone:A.reps.length?"amber":undefined})}</div>
    ${top.length?note("Most asked",esc(top.join(" · "))+(A.none.qs?` <span class="sub">· ${A.none.qs} questions not matched to a chapter</span>`:""),"green"):""}
    <div class="grid split">${block("Marks per chapter · average in a paper",card(`<div class="qb-bars">${rows.map(r=>`<div class="qb-bar"><span class="qb-l">${r.i+1}. ${esc(r.t)}</span><span class="qb-m"><i style="width:${Math.round(r.avg/max*100)}%"></i></span><b>${r.avg?Math.round(r.avg*10)/10:"—"}</b><small>${r.seen}/${A.n} papers</small></div>`).join("")}</div>`))}
      ${block("Pattern of marks",card(table(["Question type","#Total","#Per paper"],A.byM.map(m=>`<tr><td>${esc(m.k)}</td><td class="num">${m.cnt}</td><td class="num">${Math.round(m.cnt/A.n*10)/10}</td></tr>`))))}</div>
    ${block("Questions asked again",A.reps.length?card(`<div class="list">${A.reps.map(g=>`<div><span class="dot"></span><div class="grow"><b>${esc(g[0].q)}</b><div class="sub">${g.map(q=>q.year).join(", ")} · ${q0(g[0],x.i)} · ${g[0].marks} mark${g[0].marks>1?"s":""}</div></div>${pill("×"+g.length,"warn")}</div>`).join("")}</div>`):`<p class="sub">No question was repeated in the papers uploaded.</p>`)}`;
}
const q0=(q,i)=>q.ch>=0&&i.chapters[q.ch]?"Ch "+(q.ch+1)+" "+esc(i.chapters[q.ch]):"chapter not set";

/* ---------- upload: review before saving ---------- */
const DRAFT={};
async function readUpload(file){
  if(!file)return;if(file.size>20*1024*1024){toast("That file is over 20 MB");return;}
  toast("Reading "+file.name+"…");
  try{const text=await fileText(file);openReview(text,file.name);}
  catch(e){console.error(e);toast(/old word/.test(e.message)?"Save the Word file as .docx (Word: File → Save as) and upload again":"Could not read that file. Try PDF, .docx or paste the text");}
}
function openReview(text,name){
  const k=curKey(),x=ctxOf(k),qs=parsePaper(text);
  if(!qs.length){toast(/\.pdf$/i.test(name)&&!String(text).trim()?"No text in this PDF. It looks like a scanned picture: upload the Word file or paste the text":"No numbered questions found. Questions should start with 1. 2. 3. …");return;}
  qs.forEach(q=>q.ch=guessCh(q.q,x.b,x.g,x.s,x.i.chapters));
  const yr=(String(name).match(/20\d\d/)||String(text).match(/20[0-3]\d/)||[new Date().getFullYear()-1])[0];
  Object.assign(DRAFT,{k,name,qs,year:+yr});
  openModal(reviewModal,{wide:true});
}
function reviewModal(){
  const x=ctxOf(DRAFT.k),qs=DRAFT.qs,unk=qs.filter(q=>q.ch<0).length,total=qs.reduce((a,q)=>a+q.marks,0);
  const chOpts=sel=>`<option value="-1"${sel<0?" selected":""}>— choose —</option>`+x.i.chapters.map((t,n)=>`<option value="${n}"${n===sel?" selected":""}>${n+1}. ${esc(t)}</option>`).join("");
  const tOpts=sel=>[["mcq","Objective"],["ar","Assertion–reason"],["short","Short answer"],["long","Long answer"],["case","Case-based"]].map(([v,l])=>`<option value="${v}"${v===sel?" selected":""}>${l}</option>`).join("");
  return modalFrame("Check the questions · "+esc(DRAFT.name),`<form data-form="qbSave" class="formgrid">
    <div class="field"><label for="qbY">Year</label><input id="qbY" name="year" type="number" min="2000" max="2099" style="min-width:110px" value="${DRAFT.year}"></div>
    <div class="field"><label for="qbE">Exam</label><select id="qbE" name="exam">${["Board / public exam","Half-yearly exam","Annual exam","Model exam","Unit test","Sample paper"].map(e=>`<option>${e}</option>`).join("")}</select></div>
    <div class="field full"><p class="sub qb-sum">${bname(x.b)} · Class ${x.g} · ${esc(x.s)} · <b>${qs.length} questions</b> · ${total} marks found${unk?` · <b>${unk}</b> need a chapter`:""}. Fix anything that is wrong, then save.</p></div>
    <div class="field full"><div class="tablewrap"><table class="qb-rev"><thead><tr><th>#</th><th>Question</th><th>Type</th><th>Marks</th><th>Chapter</th><th>Drop</th></tr></thead><tbody>
    ${qs.map((q,i)=>`<tr${q.ch<0?' class="qb-need"':""}><td class="num">${i+1}</td><td class="wrap"><textarea name="q_${i}" rows="2">${esc(q.q)}</textarea>${q.opts?`<div class="sub">Choices: ${q.opts.map(esc).join(" · ")}</div>`:""}</td>
      <td><select name="t_${i}" aria-label="Type of question ${i+1}">${tOpts(q.type)}</select></td><td><input name="m_${i}" type="number" min="1" max="20" value="${q.marks}" aria-label="Marks for question ${i+1}" style="width:64px"></td>
      <td><select name="c_${i}" aria-label="Chapter of question ${i+1}">${chOpts(q.ch)}</select></td><td class="c"><input type="checkbox" name="x_${i}" aria-label="Drop question ${i+1}"></td></tr>`).join("")}
    </tbody></table></div></div>
    <div class="field full row" style="gap:8px"><button class="btn primary">Save to previous papers</button><button type="button" class="btn" data-act="closeModal">Cancel</button></div></form>`);
}
FORM.qbSave=d=>{
  const x=ctxOf(DRAFT.k),qs=[];
  DRAFT.qs.forEach((q,i)=>{if(d["x_"+i])return;const t=String(d["q_"+i]||"").trim();if(!t)return;
    qs.push({q:t,marks:Math.max(1,Math.min(20,parseInt(d["m_"+i],10)||q.marks)),type:d["t_"+i]||q.type,ch:parseInt(d["c_"+i],10),...(q.opts?{opts:q.opts}:{})});});
  if(!qs.length){toast("No questions left to save");return;}
  const id="PP-"+Date.now().toString(36).toUpperCase();
  PREV_PAPERS[id]={id,board:x.b,grade:x.g,sub:x.s,year:parseInt(d.year,10)||DRAFT.year,exam:d.exam||"Board / public exam",file:DRAFT.name,by:me().id,at:"Today "+now(),qs};
  audit(`Uploaded previous paper ${x.s} ${bname(x.b)} Class ${x.g} ${PREV_PAPERS[id].year} (${qs.length} questions)`,"Staff only");
  closeModal();S.ui.qbt="ana";toast("Saved · "+qs.length+" questions added. Here is the analysis");render(true);
};
ACT.qbFile=(d,el)=>{const f=el.files&&el.files[0];el.value="";readUpload(f);};
ACT.qbPaste=()=>openModal(()=>modalFrame("Paste a question paper",`<form data-form="qbPasteGo" class="formgrid"><div class="field full"><label for="qbTxt">Paste the whole paper. Questions should start with 1. 2. 3. … and marks can be written as (2) or [2 marks].</label><textarea id="qbTxt" name="text" rows="14" required placeholder="SECTION A&#10;1. The HCF of 96 and 404 is (a) 4 (b) 12 (c) 16 (d) 8 [1]&#10;2. …"></textarea></div><div class="field full row" style="gap:8px"><button class="btn primary">Find the questions</button><button type="button" class="btn" data-act="closeModal">Cancel</button></div></form>`));
FORM.qbPasteGo=d=>{const t=d.text||"";S.overlay=null;openReview(t,"Pasted paper");};
ACT.qbOpen=d=>{const p=PREV_PAPERS[d.id];if(!p)return;const x=ctxOf(curKey());
  openModal(()=>modalFrame(`${esc(p.sub)} · ${p.year} · ${esc(p.exam)}`,`<p class="sub">${bname(p.board)} · Class ${p.grade} · ${p.qs.length} questions · ${p.qs.reduce((a,q)=>a+q.marks,0)} marks${p.demo?" · demo sample, not a real board paper":""}</p>
    <ol class="qb-list">${p.qs.map(q=>`<li><div>${esc(q.q)}${q.opts?`<div class="sub">${q.opts.map((o,j)=>"("+"abcd"[j]+") "+esc(o)).join("  ")}</div>`:""}</div><small>[${q.marks}] · ${q0(q,x.i)}</small></li>`).join("")}</ol>`,{actions:`<button class="btn" data-act="closeModal">Close</button>`}),{wide:true});};
ACT.qbDel=d=>{const p=PREV_PAPERS[d.id];if(!p||p.by!==me().id){toast("You can remove only papers you uploaded");return;}delete PREV_PAPERS[d.id];audit(`Removed previous paper ${p.sub} ${p.year}`,"Staff only");toast("Paper removed");render(true);};
document.addEventListener("dragover",e=>{const z=e.target.closest&&e.target.closest(".qb-up");if(z){e.preventDefault();z.classList.add("drag");}});
document.addEventListener("dragleave",e=>{const z=e.target.closest&&e.target.closest(".qb-up");if(z)z.classList.remove("drag");});
document.addEventListener("drop",e=>{const z=e.target.closest&&e.target.closest(".qb-up");if(!z)return;e.preventDefault();z.classList.remove("drag");readUpload(e.dataTransfer.files[0]);});

/* ---------- making a paper in the board pattern ---------- */
function derivedPattern(A,x){
  if(!A.n)return null;
  const secs=A.byM.map((m,i)=>{const n=Math.max(1,Math.round(m.cnt/A.n));return sec(x.b==="CBSE"?"Section "+"ABCDEFG"[i]:"Part "+["I","II","III","IV","V","VI","VII"][i],m.k,n,m.m,/objective/.test(m.k)?"mcq":/case/.test(m.k)?"case":m.m>=4?"long":"short");});
  const total=secs.reduce((a,s)=>a+s.n*s.m,0);
  return {name:`Same as previous papers (${A.ps.map(p=>p.year).join(", ")}) · ${total} marks`,time:total>=60?"3 hours":total>=40?"2 hours":"1½ hours",total,inst:x.b==="CBSE"?CB_INST:TN_INST,secs};
}
function patternsFor(x,A){const o=[];const p=PAT[ckey(x.b,x.g,x.s)];if(p)o.push(["board",p]);const dp=derivedPattern(A,x);if(dp)o.push(["prev",dp]);return o;}
const typeOk=(q,s)=>s.type==="mcq"?(q.type==="mcq"||q.type==="ar"):s.type==="case"?q.type==="case":(q.type!=="mcq"&&q.type!=="ar"&&q.type!=="case");
function generate(k,pat,opt){
  const x=ctxOf(k),A=analyse(x.b,x.g,x.s,x.i.chapters),chosen=opt.chs;
  const lastYear=A.ps.length?Math.max(...A.ps.map(p=>p.year)):0;
  const bank=A.ps.flatMap(p=>p.qs.map(q=>({...q,year:p.year,pid:p.id}))).filter(q=>(q.ch<0||chosen.includes(q.ch))&&!(opt.avoid&&q.year===lastYear&&A.ps.length>1));
  const repeated=new Set(A.reps.flat().map(q=>normQ(q.q).join(" ")));
  // chapter weights: what the board asks most, plus a fair share for every chosen chapter
  const w={};chosen.forEach(i=>{const c=A.ch[i];w[i]=0.35/chosen.length+0.65*(c&&A.totalMarks?c.share:1/chosen.length);});
  const marksUsed={};const pickCh=()=>{let best=chosen[0],bs=-1e9;chosen.forEach(i=>{const s=w[i]*100-(marksUsed[i]||0)+Math.random()*3;if(s>bs){bs=s;best=i;}});return best;};
  const used=new Set(),qs=[];
  pat.secs.forEach((s,si)=>{
    for(let n=0;n<s.n;n++){
      const ch=pickCh();marksUsed[ch]=(marksUsed[ch]||0)+s.m*(100/Math.max(1,pat.total))*1.2;
      let pool=bank.filter(q=>!used.has(q.q)&&typeOk(q,s)&&Math.abs(q.marks-s.m)<=(s.type==="mcq"?0:1));
      let pick=null;
      const inCh=pool.filter(q=>q.ch===ch);
      if(opt.usePrev&&inCh.length){const rep=inCh.filter(q=>repeated.has(normQ(q.q).join(" ")));pick=(rep.length&&Math.random()<0.6?rep:inCh)[Math.floor(Math.random()*(rep.length&&Math.random()<0.6?rep.length:inCh.length))]||inCh[0];}
      else if(opt.usePrev&&pool.length&&Math.random()<0.5){pick=pool[Math.floor(Math.random()*pool.length)];}
      if(pick){used.add(pick.q);qs.push({bank:1,type:s.type==="mcq"?"mcq":s.m>=4?"long":"short",marks:s.m,q:pick.q,...(pick.opts?{opts:pick.opts}:{}),a:pick.a||"—",sec:si,ch:pick.ch,chName:x.i.chapters[pick.ch]||"",src:(A.ps.find(p=>p.id===pick.pid)||{}).demo?"Demo paper "+pick.year:"From "+pick.year+" paper"});continue;}
      // nothing suitable in the bank: a sample question to check and edit
      const P0={c:x.c,s:x.s,topics:qpTopics(x.c,x.s).map(t=>t.n),diff:"Mixed"};
      const mt=s.type==="mcq"?"mcq":s.m>=4?"long":"short";
      const r=qpOne(P0,mt,used)||{q:"Write a question on "+(x.i.chapters[ch]||x.s)+".",a:"—"};used.add(r.q);
      qs.push({...r,type:mt,marks:s.m,sec:si,ch,chName:"",src:"Sample question, not from a previous paper · check it"+(x.i.chapters[ch]?", or write one on "+x.i.chapters[ch]:"")});
    }
    if(s.either){for(let j=si;j<=si;j++){const list=qs.filter(q=>q.sec===si);list.forEach((q,ix)=>{if(ix%2===0)q.orNext=true;});}}
  });
  return {c:x.c,s:x.s,exam:opt.exam,diff:"Board pattern",topics:chosen.map(i=>x.i.chapters[i]),counts:{},note:opt.note,qs,sections:pat.secs.map(s=>({t:s.t,d:s.d,m:s.m,ask:s.ask||0,either:!!s.either})),
    total:pat.total,time:pat.time,inst:pat.inst,patName:pat.name+" · "+bname(x.b),made:now()};
}

/* ---------- the Question paper page ---------- */
const baseView=PAGES.tqpaper.view;
PAGES.tqpaper.sub="Analyse previous years' papers and make a new one in the CBSE or State Board pattern, then check every question and download.";
PAGES.tqpaper.view=function(){
  if(!myPairs().length)return baseView.call(this);
  const t=tab("qbt","make");
  if(t==="prev")return tabsHTML(t)+prevView();
  if(t==="ana")return tabsHTML(t)+anaView();
  const k=curKey(),x=ctxOf(k),A=analyse(x.b,x.g,x.s,x.i.chapters),pats=patternsFor(x,A);
  const mode=pats.some(p=>p[0]===S.ui.qbm)||S.ui.qbm==="school"?S.ui.qbm:(pats.length?pats[0][0]:"school");
  let html=baseView.call(this);
  const patSel=`<div class="field"><label for="qbm">Paper pattern</label><select id="qbm" data-set="qbm">${pats.map(([id,p])=>`<option value="${id}"${mode===id?" selected":""}>${esc(p.name)}</option>`).join("")}<option value="school"${mode==="school"?" selected":""}>School pattern · choose the counts</option></select></div>`;
  html=html.replace(/(<div class="formgrid" style="margin-top:12px">)/,`$1${patSel}`);
  if(mode!=="school"){
    const pat=pats.find(p=>p[0]===mode)[1];
    S.ui.qbch=S.ui.qbch||{};const chs=S.ui.qbch[k]||(S.ui.qbch[k]=x.i.chapters.map((_,i)=>i));
    const opt=[["qbUse","Use previous years' questions",S.ui.qbUse!==false],["qbAvoid","Avoid last year's questions",S.ui.qbAvoid!==false]];
    const block2=`<span class="flabel" style="display:block;margin-top:14px">Chapters to cover · ${bname(x.b)} syllabus</span>
      <div class="qp-chips">${x.i.chapters.map((t2,i)=>{const c=A.ch[i];return `<button class="qpchip" data-act="qbCh" data-i="${i}" aria-pressed="${chs.includes(i)}">${i+1}. ${esc(t2)}${c&&c.marks?` <small>· ${Math.round(c.avg*10)/10} m</small>`:""}</button>`;}).join("")}</div>
      <div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" data-act="qbChAll">All chapters</button><button class="btn sm" data-act="qbChDone">Only chapters taught (${x.i.done})</button></div>
      <span class="flabel" style="display:block;margin-top:14px">Pattern</span>
      <div class="qb-pat">${pat.secs.map(s=>`<div><b>${esc(s.t)}</b><span>${esc(s.d)}</span><em>${s.ask?(s.either?s.ask+" with OR":s.ask+" of "+s.n):s.n} × ${s.m}</em></div>`).join("")}<div class="qb-tot"><b>Total</b><span>${esc(pat.time)}</span><em>${pat.total} marks</em></div></div>
      <div class="row" style="gap:14px;margin-top:12px;flex-wrap:wrap">${opt.map(([id,l,v])=>`<label class="checks"><input type="checkbox" data-chg="qbOpt" data-o="${id}"${v?" checked":""}> ${l}</label>`).join("")}</div>
      <p class="sub" style="margin-top:8px">${A.n?`${A.n} previous paper${A.n>1?"s":""} (${A.ps.map(p=>p.year).join(", ")}): chapters asked more often get more questions.`:"No previous papers yet: upload some in “Previous papers” so questions come from real papers."} Check the pattern against the board's latest sample paper.</p>`;
    html=html.replace(/<span class="flabel" style="display:block;margin-top:14px">Chapters to cover<\/span>[\s\S]*?(?=<div class="field" style="margin-top:14px"><label for="qpnote">)/,block2);
    html=html.replace(/<span class="sub">About <b>\d+ marks<\/b> · [^<]*<\/span>/,`<span class="sub"><b>${pat.total} marks</b> · ${esc(pat.time)}</span>`);
    html=html.replace(/data-act="qpGen"([^>]*)>✦ ([^<]*)</,(m0,a,b2)=>`data-act="qbGen"${a}>✦ ${QP[k]?"Make a new paper":"Make the paper"}<`);
    html=html.replace(/<b>The AI is writing your paper…<\/b>/,"<b>Making the paper from previous years…</b>").replace(/Label to replace/,"");
    html=html.replace(/About the AI in this prototype<\/b>[\s\S]*?<\/div>/,`How the paper is made</b>Questions come from the previous papers you uploaded, chosen by how often each chapter is asked. Where none fit, a sample question is added and marked “Sample question, not from a previous paper”. Read every question before you forward the paper.</div>`);
    html=html.replace(/AI assisted · demo/,"From previous papers");
  }
  return tabsHTML("make")+html;
};
ACT.qbCh=d=>{const k=curKey(),l=S.ui.qbch[k],i=+d.i,at=l.indexOf(i);if(at>=0){if(l.length===1){toast("Keep at least one chapter");return;}l.splice(at,1);}else{l.push(i);l.sort((a,b)=>a-b);}render(true);};
ACT.qbChAll=()=>{const k=curKey();S.ui.qbch[k]=ctxOf(k).i.chapters.map((_,i)=>i);render(true);};
ACT.qbChDone=()=>{const k=curKey(),x=ctxOf(k);if(!x.i.done){toast("No chapter is marked finished yet");return;}S.ui.qbch[k]=[...Array(x.i.done).keys()];render(true);};
ACT.qbOpt=(d,el)=>{S.ui[d.o]=el.checked;render(true);};
ACT.qbGen=()=>{
  const k=curKey();if(!myKeys().includes(k)){toast("You can only make papers for your own subjects");return;}
  const q=QPAPERS[k];if(q&&q.status==="forwarded"){toast("This paper is with the HR office. Take it back first to change it.");return;}
  const x=ctxOf(k),A=analyse(x.b,x.g,x.s,x.i.chapters),pats=patternsFor(x,A),pat=(pats.find(p=>p[0]===S.ui.qbm)||pats[0]||[])[1];if(!pat)return;
  const noteEl=document.getElementById("qpnote");S.ui.qpnote=noteEl?noteEl.value.trim():"";
  const opt={chs:[...(S.ui.qbch[k]||x.i.chapters.map((_,i)=>i))],usePrev:S.ui.qbUse!==false,avoid:S.ui.qbAvoid!==false,exam:tab("qpx","Unit test"),note:S.ui.qpnote};
  QP_BUSY[k]=true;render(true);
  setTimeout(()=>{const P=generate(k,pat,opt);QP[k]=P;delete QP_BUSY[k];
    const fromPrev=P.qs.filter(z=>z.bank).length;
    audit(`Made a ${opt.exam.toLowerCase()} paper for ${x.c} ${x.s} in the ${pat.name} (${fromPrev} of ${P.qs.length} from previous papers)`,"Staff only");
    if(S.page==="tqpaper")render(true);toast(`Paper ready · ${P.qs.length} questions · ${fromPrev} from previous papers`);
    if(typeof queueFlush==="function")queueFlush();},900);
};
/* ↻ on a board paper picks another question of the same section from the previous papers */
const baseRe=ACT.qpRe;
ACT.qpRe=function(d,el,e){
  const k=curKey(),P=QP[k];if(!P||!P.sections)return baseRe.call(this,d,el,e);
  const st=QPAPERS[k];if(st&&st.status==="forwarded"){toast("This paper is with the HR office. Take it back first to change it.");return;}
  const q=P.qs[+d.i],s=P.sections[q.sec],x=ctxOf(k),A=analyse(x.b,x.g,x.s,x.i.chapters),have=new Set(P.qs.map(z=>z.q));
  const pool=A.ps.flatMap(p=>p.qs.map(z=>({...z,year:p.year,demo:p.demo}))).filter(z=>!have.has(z.q)&&typeOk(z,{type:s.m===1?"mcq":q.type==="long"&&s.m>=4?"long":"short",m:s.m})&&Math.abs(z.marks-s.m)<=(s.m===1?0:1));
  const same=pool.filter(z=>z.ch===q.ch),list=same.length?same:pool;
  if(!list.length){toast("No other question of this kind in the previous papers");return;}
  const z=list[Math.floor(Math.random()*list.length)];
  P.qs[+d.i]={...q,bank:1,q:z.q,opts:z.opts,a:z.a||"—",ch:z.ch,chName:x.i.chapters[z.ch]||"",src:(z.demo?"Demo paper ":"From ")+z.year+(z.demo?"":" paper")};
  render(true);toast("Question replaced");
};
READ_ACTS.add("qbOpen");
/* v75: the AI question paper (v75-qp-ai.js) reuses these */
window.vvQP={ctxOf,curKey,analyse,patternsFor,bname};
})();
/* a question added by hand goes into the matching section of a board paper */
(function(){const base=FORM.qpAdd;FORM.qpAdd=function(d,f){const P=QP[S.ui.qpk],n=P?P.qs.length:0;base.call(this,d,f);
  if(!P||!P.sections||P.qs.length===n)return;const q=P.qs[P.qs.length-1];
  let si=P.sections.findIndex((s,i)=>d.type==="mcq"?s.m===1:false);
  if(si<0){const want=d.type==="long"?Math.max(...P.sections.map(s=>s.m)):d.type==="short"?2:1;si=P.sections.reduce((b,s,i)=>Math.abs(s.m-want)<Math.abs(P.sections[b].m-want)?i:b,0);}
  q.sec=si;q.marks=P.sections[si].m;q.src="Added by you";render(true);};})();
