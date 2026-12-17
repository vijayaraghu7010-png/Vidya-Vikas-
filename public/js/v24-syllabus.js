/* v24 · Syllabus for both boards (CBSE and State Board).
   Each class follows its board's chapter list. Starter lists are built in for the books below;
   the principal or the subject teacher can type, paste or upload the rest (Excel, CSV or PDF).
   A list saved for one class is used by every section of the same board and grade. */
(function(){
const STATE="Matric"; // the system's code for the State Board (Tamil Nadu, Samacheer Kalvi)
const boardName=b=>b==="CBSE"?"CBSE":"State Board";
const boardLong=b=>b==="CBSE"?"CBSE · NCERT":"State Board · Samacheer Kalvi";
const gradeOf=c=>String(c).split("-")[0];

/* starter lists: check them against this year's textbook */
const BOOKS={
 "CBSE|9|Mathematics":{book:"NCERT Mathematics, Class 9",ch:["Number Systems","Polynomials","Coordinate Geometry","Linear Equations in Two Variables","Introduction to Euclid's Geometry","Lines and Angles","Triangles","Quadrilaterals","Circles","Heron's Formula","Surface Areas and Volumes","Statistics"]},
 "CBSE|9|Science":{book:"NCERT Science, Class 9",ch:["Matter in Our Surroundings","Is Matter Around Us Pure?","Atoms and Molecules","Structure of the Atom","The Fundamental Unit of Life","Tissues","Motion","Force and Laws of Motion","Gravitation","Work and Energy","Sound","Improvement in Food Resources"]},
 "CBSE|9|Social Science":{book:"NCERT Social Science, Class 9",ch:["History: The French Revolution","History: Socialism in Europe and the Russian Revolution","History: Nazism and the Rise of Hitler","History: Forest Society and Colonialism","History: Pastoralists in the Modern World","Geography: India – Size and Location","Geography: Physical Features of India","Geography: Drainage","Geography: Climate","Geography: Natural Vegetation and Wildlife","Geography: Population","Civics: What is Democracy? Why Democracy?","Civics: Constitutional Design","Civics: Electoral Politics","Civics: Working of Institutions","Civics: Democratic Rights","Economics: The Story of Village Palampur","Economics: People as Resource","Economics: Poverty as a Challenge","Economics: Food Security in India"]},
 "CBSE|9|English":{book:"NCERT Beehive, Class 9",ch:["The Fun They Had","The Sound of Music","The Little Girl","A Truly Beautiful Mind","The Snake and the Mirror","My Childhood","Reach for the Top","Kathmandu","If I Were You"]},
 "CBSE|10|Mathematics":{book:"NCERT Mathematics, Class 10",ch:["Real Numbers","Polynomials","Pair of Linear Equations in Two Variables","Quadratic Equations","Arithmetic Progressions","Triangles","Coordinate Geometry","Introduction to Trigonometry","Some Applications of Trigonometry","Circles","Areas Related to Circles","Surface Areas and Volumes","Statistics","Probability"]},
 "CBSE|10|Science":{book:"NCERT Science, Class 10",ch:["Chemical Reactions and Equations","Acids, Bases and Salts","Metals and Non-metals","Carbon and its Compounds","Life Processes","Control and Coordination","How do Organisms Reproduce?","Heredity","Light – Reflection and Refraction","The Human Eye and the Colourful World","Electricity","Magnetic Effects of Electric Current","Our Environment"]},
 "CBSE|10|Social Science":{book:"NCERT Social Science, Class 10",ch:["History: The Rise of Nationalism in Europe","History: Nationalism in India","History: The Making of a Global World","History: The Age of Industrialisation","History: Print Culture and the Modern World","Geography: Resources and Development","Geography: Forest and Wildlife Resources","Geography: Water Resources","Geography: Agriculture","Geography: Minerals and Energy Resources","Geography: Manufacturing Industries","Geography: Lifelines of National Economy","Civics: Power Sharing","Civics: Federalism","Civics: Gender, Religion and Caste","Civics: Political Parties","Civics: Outcomes of Democracy","Economics: Development","Economics: Sectors of the Indian Economy","Economics: Money and Credit","Economics: Globalisation and the Indian Economy","Economics: Consumer Rights"]},
 "CBSE|10|English":{book:"NCERT First Flight, Class 10",ch:["A Letter to God","Nelson Mandela: Long Walk to Freedom","Two Stories about Flying","From the Diary of Anne Frank","Glimpses of India","Mijbil the Otter","Madam Rides the Bus","The Sermon at Benares","The Proposal"]},
 "CBSE|12|Physics":{book:"NCERT Physics, Class 12 (Parts I and II)",ch:["Electric Charges and Fields","Electrostatic Potential and Capacitance","Current Electricity","Moving Charges and Magnetism","Magnetism and Matter","Electromagnetic Induction","Alternating Current","Electromagnetic Waves","Ray Optics and Optical Instruments","Wave Optics","Dual Nature of Radiation and Matter","Atoms","Nuclei","Semiconductor Electronics: Materials, Devices and Simple Circuits"]},
 "CBSE|12|Chemistry":{book:"NCERT Chemistry, Class 12 (Parts I and II)",ch:["Solutions","Electrochemistry","Chemical Kinetics","The d- and f-Block Elements","Coordination Compounds","Haloalkanes and Haloarenes","Alcohols, Phenols and Ethers","Aldehydes, Ketones and Carboxylic Acids","Amines","Biomolecules"]},
 "CBSE|12|Mathematics":{book:"NCERT Mathematics, Class 12 (Parts I and II)",ch:["Relations and Functions","Inverse Trigonometric Functions","Matrices","Determinants","Continuity and Differentiability","Application of Derivatives","Integrals","Application of Integrals","Differential Equations","Vector Algebra","Three Dimensional Geometry","Linear Programming","Probability"]},
 "CBSE|12|English":{book:"NCERT Flamingo and Vistas, Class 12",ch:["Flamingo: The Last Lesson","Flamingo: Lost Spring","Flamingo: Deep Water","Flamingo: The Rattrap","Flamingo: Indigo","Flamingo: Poets and Pancakes","Flamingo: The Interview","Flamingo: Going Places","Vistas: The Third Level","Vistas: The Tiger King","Vistas: Journey to the End of the Earth","Vistas: The Enemy","Vistas: On the Face of It","Vistas: Memories of Childhood"]},
 "CBSE|12|Computer Sc.":{book:"CBSE Computer Science (083), Class 12",ch:["Python revision","Functions","Exception handling","File handling: text files","File handling: binary files","File handling: CSV files","Data structures: stack","Computer networks","Database concepts","Structured Query Language (SQL)","Interface of Python with MySQL"]},
 "Matric|10|Mathematics":{book:"Tamil Nadu Mathematics, Standard 10",ch:["Relations and Functions","Numbers and Sequences","Algebra","Geometry","Coordinate Geometry","Trigonometry","Mensuration","Statistics and Probability"]},
 "Matric|10|Science":{book:"Tamil Nadu Science, Standard 10",ch:["Laws of Motion","Optics","Thermal Physics","Electricity","Acoustics","Nuclear Physics","Atoms and Molecules","Periodic Classification of Elements","Solutions","Types of Chemical Reactions","Carbon and its Compounds","Plant Anatomy and Plant Physiology","Structural Organisation of Animals","Transportation in Plants and Circulation in Animals","Nervous System","Plant and Animal Hormones","Reproduction in Plants and Animals","Genetics","Origin and Evolution of Life","Breeding and Biotechnology","Health and Diseases","Environmental Management","Visual Communication"]}
};

window.SYL_BOOKS=BOOKS;
/* everything a page needs about one class and subject */
window.sylInfo=function(c,s){
  const y=SYLLABUS[c+"|"+s]||{done:0,total:0},b=boardOf(c),bk=BOOKS[b+"|"+gradeOf(c)+"|"+s];
  let chapters,book="",src;
  if(y.chapters&&y.chapters.length){chapters=y.chapters;book=y.book||"";src="school";}
  else if(bk){chapters=bk.ch;book=bk.book;src="starter";}
  else{chapters=[...Array(Math.max(1,y.total||10))].map((_,i)=>"Chapter "+(i+1));src="none";}
  const total=chapters.length;let done=y.done||0;
  if(src!=="school"&&y.total&&y.total!==total)done=Math.round(done/y.total*total); // an older count stays the same share of the year
  done=Math.max(0,Math.min(total,done));
  return {c,s,k:c+"|"+s,board:b,book,chapters,total,done,dates:y.dates||[],src,named:src!=="none",
    next:done<total?chapters[done]:null,p:pct(done,total),behind:pct(done,total)<SYL_EXPECTED*100-10};
};
const canEditList=(c,s)=>S.role==="principal"||(S.role==="teacher"&&myPairs().some(([a,b])=>a===c&&b===s));
const srcPill=i=>i.src==="school"?pill("School's list","ok"):i.src==="starter"?pill("Starter list · check","info"):pill("Names not added","warn");
const today=()=>new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short"});

/* ---------- teacher: my subjects ---------- */
PAGES.tsyllabus.sub="Your syllabus follows each class's board. Tick chapters off as you finish them; the principal and director see the progress.";
PAGES.tsyllabus.view=function(){
  return `<div class="grid g2 sylgrid">${(window.sylPairs?sylPairs():myPairs()).map(([c,s])=>{const i=sylInfo(c,s);
    return card(`<div class="row c" style="justify-content:space-between;gap:8px"><div style="min-width:0"><b>${esc(s)}</b> <span class="sub">${cl(c)}</span>
        <div class="row" style="gap:6px;margin-top:6px">${pill(boardName(i.board),i.board==="CBSE"?"info":"acc")}${srcPill(i)}</div></div>${i.behind?pill("Behind","bad"):pill("On track","ok")}</div>
      ${i.book?`<div class="sub" style="margin-top:8px">${esc(i.book)}</div>`:""}
      <div style="margin:10px 0 6px" class="meter t-${i.behind?"red":"green"}"><i style="width:${i.p}%"></i></div>
      <div class="sub">${i.done} of ${i.total} chapters · plan ${Math.round(SYL_EXPECTED*i.total)} by today</div>
      ${i.next?`<div class="sylnext"><span class="flabel">Now teaching</span><b>${i.done+1}. ${esc(i.next)}</b></div>`:`<div class="sylnext"><b>Syllabus finished</b></div>`}
      <div class="row" style="margin-top:10px;gap:6px"><button class="btn sm primary" data-act="syl" data-k="${i.k}" data-d="1"${i.done>=i.total?" disabled":""}>Chapter ${Math.min(i.total,i.done+1)} finished</button>
        <button class="btn sm" data-act="syl" data-k="${i.k}" data-d="-1"${i.done<=0?" disabled":""}>Undo</button>
        <button class="btn sm" data-act="sylEdit" data-k="${i.k}">${i.named?"Edit chapters":"Add chapter names"}</button></div>
      <details class="syllist"><summary>All ${i.total} chapters</summary><ol>${i.chapters.map((t,n)=>`<li class="${n<i.done?"done":n===i.done?"now":""}"><span>${esc(t)}</span>${n<i.done&&i.dates[n]?`<small>${esc(i.dates[n])}</small>`:""}</li>`).join("")}</ol></details>`);}).join("")}</div>`;
};
ACT.syl=d=>{
  const [c,s]=d.k.split("|"),i=sylInfo(c,s),y=SYLLABUS[d.k]||(SYLLABUS[d.k]={done:0,total:i.total});
  const step=parseInt(d.d,10),nd=Math.max(0,Math.min(i.total,i.done+step));
  y.dates=(y.dates||[]).slice(0,i.total);if(step>0&&nd>i.done)y.dates[nd-1]=today();if(step<0)y.dates.length=nd;
  y.done=nd;y.total=i.total;
  audit(`Syllabus ${cl(c)} ${s}: ${step>0?"finished":"reopened"} chapter ${step>0?nd:i.done} (${i.chapters[step>0?nd-1:i.done-1]||""})`,"Staff only");render(true);
};

/* ---------- principal and director: tracker and chapter lists ---------- */
const trackerRows=()=>{const bf=tab("syb",typeof S.board==="string"&&S.board!=="both"?S.board:"all"),cf=tab("syc","all");
  return CLASSES.filter(x=>(bf==="all"||boardOf(x)===bf)&&(cf==="all"||x===cf)).flatMap(x=>SUBJECTS[x].map(s=>sylInfo(x,s)));};
PAGES.syllabus.sub="Chapters finished in every class, on each class's own board: CBSE or State Board.";
PAGES.syllabus.view=function(){
  const t=tab("syt","track");
  const tabs=subtabs("syt",[["track","Progress"],["lists","Chapter lists"]]);
  const filt=`<div class="row">${selectUI("syb","Board",[["all","Both boards"],["CBSE","CBSE"],[STATE,"State Board"]],"all")}${selectUI("syc","Class",[["all","All classes"],...CLASSES.map(x=>[x,cl(x)+" · "+boardName(boardOf(x))])],"all")}${t==="track"?selectUI("syf","Show",[["all","All subjects"],["behind","Falling behind only"]],"all"):""}</div>`;
  const rows=trackerRows();
  if(t==="lists"){
    const named=rows.filter(i=>i.named).length;
    return tabs+filt+`<div class="grid g3">${stat("Subjects",rows.length,"in the classes shown")}${stat("Chapter names added",named+" / "+rows.length,rows.length-named?"add the rest below":"all done",{tone:rows.length-named?"amber":"green"})}${stat("Boards","CBSE · State Board",CLASSES.filter(x=>boardOf(x)==="CBSE").length+" CBSE classes, "+CLASSES.filter(x=>boardOf(x)!=="CBSE").length+" State Board")}</div>
      ${note("Starter lists","Lists marked “Starter” come from the textbooks (NCERT for CBSE, Samacheer Kalvi for State Board). Check each one against this year's book, then press Edit and Save to make it the school's list. A list saved for one class is used by every section of the same board and class.","blue")}
      ${table(["Class","Board","Subject","Book","#Chapters","List",""],rows.map(i=>`<tr><td>${cl(i.c)}</td><td>${boardName(i.board)}</td><td><b>${esc(i.s)}</b></td><td class="wrap">${esc(i.book||"—")}</td><td class="num">${i.total}</td><td>${srcPill(i)}</td>
        <td>${canEditList(i.c,i.s)?`<button class="btn sm" data-act="sylEdit" data-k="${i.k}">${i.named?"Edit":"Add names"}</button>`:`<button class="btn sm" data-act="sylView" data-k="${i.k}">View</button>`}</td></tr>`),820)}`;
  }
  const show=tab("syf","all")==="behind"?rows.filter(i=>i.behind):rows,behind=rows.filter(i=>i.behind);
  const by=b=>{const l=rows.filter(i=>i.board===b);return l.length?Math.round(sum(l.map(i=>i.p))/l.length)+"%":"—";};
  return tabs+filt+`<div class="grid g3">${stat("Planned by today",Math.round(SYL_EXPECTED*100)+"%","of the year's chapters")}${stat("Average done","CBSE "+by("CBSE")+" · State "+by(STATE),"across the subjects shown")}${stat("Falling behind",behind.length,"more than 10% short",{tone:behind.length?"red":"green"})}</div>
    ${table(["Class","Board","Subject","Teacher","#Chapters","Now teaching","Progress","Status"],show.map(i=>`<tr><td>${cl(i.c)}</td><td>${boardName(i.board)}</td><td><b>${esc(i.s)}</b></td><td>${tname(teacherFor(i.c,i.s))}</td><td class="num">${i.done} / ${i.total}</td>
      <td class="wrap">${i.next?(i.named?esc(i.next):`<span class="sub">${esc(i.next)}</span>`):"Finished"}</td>
      <td style="min-width:140px"><div class="meter t-${i.behind?"red":"green"}"><i style="width:${i.p}%"></i></div></td><td>${i.behind?pill("Behind","bad"):pill("On track","ok")}</td></tr>`),900)}`;
};

/* ---------- view and edit a chapter list ---------- */
ACT.sylView=d=>{const [c,s]=d.k.split("|"),i=sylInfo(c,s);
  openModal(()=>modalFrame(esc(s)+" · "+cl(c),`<div class="row" style="gap:6px;margin-bottom:10px">${pill(boardLong(i.board),"info")}${srcPill(i)}</div>${i.book?`<p class="sub">${esc(i.book)}</p>`:""}<ol class="sylol">${i.chapters.map((t,n)=>`<li class="${n<i.done?"done":""}">${esc(t)}</li>`).join("")}</ol>`,{actions:`<button class="btn" data-act="closeModal">Close</button>`}));};
ACT.sylEdit=d=>{const [c,s]=d.k.split("|"),i=sylInfo(c,s);
  const same=CLASSES.filter(x=>x!==c&&boardOf(x)===i.board&&gradeOf(x)===gradeOf(c)&&SUBJECTS[x].includes(s));
  openModal(()=>modalFrame((i.named?"Edit chapters":"Add chapter names")+" · "+esc(s)+" · "+cl(c),`<form data-form="sylSave" class="formgrid" id="sylForm"><input type="hidden" name="k" value="${i.k}">
    <div class="field full"><span class="flabel">${boardLong(i.board)}</span></div>
    <div class="field full"><label for="sylBook">Textbook</label><input id="sylBook" name="book" value="${esc(i.book)}" placeholder="e.g. NCERT Science, Class 10"></div>
    <div class="field full"><label for="sylCh">Chapters, one per line, in teaching order</label><textarea id="sylCh" name="chapters" rows="12" required>${esc(i.named?i.chapters.join("\n"):"")}</textarea>
      <span class="sub">Or fill it from a file: <label class="btn sm" style="margin-left:4px">Excel, CSV or PDF<input type="file" class="vh" accept=".xlsx,.xls,.csv,.ods,.pdf" data-chg="sylFile"></label></span></div>
    ${same.length?`<label class="field full row c" style="gap:8px"><input type="checkbox" name="all" checked> Also use for ${same.map(cl).join(", ")} (${boardName(i.board)})</label>`:""}
    ${i.done&&i.named?`<div class="field full sub">${i.done} chapter${i.done===1?"":"s"} already marked finished stay finished.</div>`:""}
    <div class="field full row" style="gap:8px"><button class="btn primary">Save list</button><button type="button" class="btn" data-act="closeModal">Cancel</button></div></form>`));};
ACT.sylFile=async(d,el)=>{const f=el.files&&el.files[0];el.value="";if(!f)return;
  try{toast("Reading "+f.name+"…");const sheets=await __marksImport.readSheets(f);const out=[];
    const HEAD=/^(s\.?\s*no\.?|sl\.?\s*no\.?|no\.?|chapter|chapters|chapter name|unit|units|lesson|lessons|topic|topics|title|name of the (chapter|lesson|unit|topic)|name)$/i,NAMECOL=/chapter|lesson|unit|topic|title|name/i;
    for(const sh of sheets){
      const g=sh.grid.map(r=>r.map(x=>String(x||"").trim()));
      const hi=g.findIndex(r=>r.filter(x=>HEAD.test(x)||/^(periods|marks|month|weeks?)$/i.test(x)).length>=2||r.some(x=>/^name of the/i.test(x)));
      const col=hi>=0?g[hi].findIndex(x=>NAMECOL.test(x)&&!/^s\.?\s*no/i.test(x)):-1;
      for(const r of (hi>=0?g.slice(hi+1):g)){
      const cells=(col>=0&&r[col]?[r[col]]:r).filter(x=>/[a-z஀-௿ऀ-ॿ]{3}/i.test(x));if(!cells.length)continue;
      if(hi<0&&/syllabus|curriculum|academic year|^class\s|standard\s*\d/i.test(cells.join(" ")))continue;
      let t=cells.sort((a,b)=>b.length-a.length)[0].replace(/^(chapter|unit|lesson|ch\.?)\s*\d+\s*[:.\-–)]?\s*/i,"").replace(/^\d+\s*[.)\-–:]\s*/,"").trim();
      if(!t||/^(s\.?\s*no|sl\.?\s*no|chapter|chapters|unit|units|lesson|name of the (chapter|lesson|unit)|title|syllabus|contents|marks|periods)$/i.test(t))continue;
      if(!out.includes(t))out.push(t);}}
    if(!out.length){toast("No chapter names found in that file");return;}
    const ta=document.querySelector("#sylCh");if(ta){ta.value=out.join("\n");ta.dispatchEvent(new Event("input",{bubbles:true}));}
    toast(out.length+" chapters read. Check the list, then Save");
  }catch(e){console.error(e);toast("Could not read that file");}};
FORM.sylSave=d=>{
  const [c,s]=d.k.split("|"),list=String(d.chapters||"").split(/\r?\n/).map(x=>x.replace(/^\s*\d+\s*[.)\-–:]\s+/,"").trim()).filter(Boolean);
  if(!list.length){toast("Add at least one chapter");return;}
  const b=boardOf(c),targets=[c,...(d.all?CLASSES.filter(x=>x!==c&&boardOf(x)===b&&gradeOf(x)===gradeOf(c)&&SUBJECTS[x].includes(s)):[])];
  for(const x of targets){const k=x+"|"+s,prev=sylInfo(x,s),y=SYLLABUS[k]||(SYLLABUS[k]={done:0,total:0});
    y.done=prev.named?Math.min(prev.done,list.length):Math.round(prev.done/prev.total*list.length); // a blank list: keep the same share done
    y.chapters=list;y.book=d.book||"";y.total=list.length;if(y.dates)y.dates=y.dates.slice(0,y.done);}
  audit(`Saved the ${boardName(b)} chapter list for ${s}, ${targets.map(cl).join(", ")} (${list.length} chapters)`,"Staff only");
  closeModal();toast("Chapter list saved for "+targets.map(cl).join(", "));
};
READ_ACTS.add("sylView");
})();

/* ---------- staff boards: State Board staff see only the State Board syllabus, CBSE staff only CBSE ---------- */
(function(){
const STATE="Matric",bn=b=>b==="CBSE"?"CBSE":b===STATE?"State Board":"Both boards";
const classesOf=t=>CLASSES.filter(c=>SUBJECTS[c].some(s=>teacherFor(c,s)===t.id));
window.staffBoard=t=>{if(!t)return "both";if(t.board)return t.board;const bs=[...new Set(classesOf(t).map(boardOf))];return bs.length===1?bs[0]:"both";};
const mine=()=>{const t=me(),b=staffBoard(t),all=myPairs();return {b,all,show:b==="both"?all:all.filter(([c])=>boardOf(c)===b)};};

/* teacher page: only their board's classes */
const tview=PAGES.tsyllabus.view;
PAGES.tsyllabus.view=function(){
  const m=mine(),hidden=m.all.length-m.show.length;
  window.sylPairs=()=>m.show;
  const html=tview.call(this);
  const head=m.b==="both"?"":`<div class="sylboard">${pill(bn(m.b)+" staff","acc")}<span class="sub">You see the ${bn(m.b)} syllabus only.${hidden?` ${hidden} ${hidden===1?"class":"classes"} of the other board ${hidden===1?"is":"are"} not shown.`:""}</span></div>`;
  return head+(m.show.length?html:note("No classes on your board","Ask the principal to check your board in Syllabus tracker → Staff boards.","amber"));
};
/* a teacher may edit only lists of their own board */
const edit=ACT.sylEdit;
ACT.sylEdit=d=>{const [c]=d.k.split("|"),t=me();if(S.role==="teacher"){const b=staffBoard(t);if(b!=="both"&&boardOf(c)!==b){toast("That class is on the other board");return;}}edit(d);};
const tick=ACT.syl;
ACT.syl=d=>{const [c]=d.k.split("|");if(S.role==="teacher"){const b=staffBoard(me());if(b!=="both"&&boardOf(c)!==b){toast("That class is on the other board");return;}}tick(d);};

/* principal: set each teacher's board */
const pview=PAGES.syllabus.view;
PAGES.syllabus.view=function(){
  const t=tab("syt","track");
  if(t!=="staff"){return pview.call(this).replace('<div class="subtabs" role="tablist">','<div class="subtabs" role="tablist">').replace(/(<button type="button" role="tab" data-ui="syt:lists"[^>]*>Chapter lists<\/button>)/,'$1<button type="button" role="tab" data-ui="syt:staff" aria-selected="false">Staff boards</button>');}
  const tabs=subtabs("syt",[["track","Progress"],["lists","Chapter lists"],["staff","Staff boards"]]);
  const rows=TEACHERS.filter(x=>x.kind!=="office").map(x=>{const cs=classesOf(x),b=staffBoard(x),odd=b!=="both"?cs.filter(c=>boardOf(c)!==b):[];
    return {x,cs,b,odd};});
  const cnt=k=>rows.filter(r=>r.b===k).length,isP=S.role==="principal";
  return tabs+`<div class="grid g3">${stat("State Board staff",cnt(STATE),"see the State Board syllabus only")}${stat("CBSE staff",cnt("CBSE"),"see the CBSE syllabus only")}${stat("Both boards",cnt("both"),"teach classes on both boards")}</div>
    ${note("How this works","A teacher on one board sees only that board's syllabus and chapter lists. Until you set a board, it follows the classes the teacher is given in the timetable.","blue")}
    ${table(["Teacher","Subjects","Classes taught","Board",""],rows.map(r=>`<tr><td><b>${esc(r.x.n)}</b> <span class="sub">${r.x.id}</span></td><td>${esc((r.x.subs||[]).join(", "))}</td>
      <td class="wrap">${r.cs.map(c=>`${cl(c)} <small class="sub">${boardOf(c)==="CBSE"?"CBSE":"State"}</small>`).join(", ")||"—"}</td>
      <td>${isP?`<select data-chg="staffBoard" data-id="${r.x.id}" aria-label="Board for ${esc(r.x.n)}">${[[STATE,"State Board"],["CBSE","CBSE"],["both","Both boards"]].map(([k,l])=>`<option value="${k}"${r.b===k?" selected":""}>${l}</option>`).join("")}</select>`:bn(r.b)}</td>
      <td>${r.odd.length?pill(r.odd.length+" other-board "+(r.odd.length===1?"class":"classes")+" hidden","warn"):r.x.board?pill("Set by principal","ok"):pill("From timetable","mute")}</td></tr>`),820)}`;
};
ACT.staffBoard=(d,el)=>{const t=TEACHERS.find(x=>x.id===d.id);if(!t)return;t.board=el.value;audit(`Set ${t.n}'s board to ${bn(el.value)}`,"Staff only");toast(t.n+": "+bn(el.value));render(true);};
})();
