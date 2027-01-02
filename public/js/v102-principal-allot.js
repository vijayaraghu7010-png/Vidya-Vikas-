/* v102 · Principal: assign class in-charges and class-wise subject faculty.
   The admin can still do this from the Admin portal (Class management / Subject allotment).
   Writes the same data as the admin screens: TEACHERS[].ct (class in-charge) and
   ASSIGN["class|subject"] = teacherId (subject faculty), and keeps the class timetable (GRID) in step. */
(function(){
  const isP=()=>S.role==="principal";
  const clsSort=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
  const SUBN=s=>s==="Physical Education"?"P.E.":s;
  const bLabel=c=>boardOf(c)==="CBSE"?"CBSE":"State Board";
  const regular=()=>TEACHERS.filter(t=>!t.left).sort((a,b)=>String(a.n).localeCompare(String(b.n)));
  const sortedClasses=()=>CLASSES.slice().sort(clsSort);
  const page=h=>`<div class="ec-page">${h}</div>`;

  /* ---------- Class in-charges ---------- */
  PAGES.pincharge={name:"Class in-charges",icon:"staff",mod:"core",title:"Class in-charges",
    sub:"Give each class its class teacher. One teacher per class.",
    view(){
      const classes=sortedClasses(),teachers=regular();
      const noCt=classes.filter(c=>!TEACHERS.some(t=>t.ct===c)).length;
      const rows=classes.map(c=>{
        const ct=TEACHERS.find(t=>t.ct===c);
        const opts=teachers.map(t=>`<option value="${t.id}"${ct&&ct.id===t.id?" selected":""}>${esc(t.n)}${t.ct&&t.ct!==c?" · now "+cl(t.ct):""}</option>`).join("");
        return `<tr><td><b>${cl(c)}</b> <span class="sub">${bLabel(c)}</span></td>
          <td>${ct?esc(ct.n):'<span class="sub">none</span>'}</td>
          <td><select data-chg="pctSet" data-c="${c}" aria-label="Class teacher of ${cl(c)}"><option value="">— none —</option>${opts}</select></td></tr>`;
      }).join("");
      return page(
        (noCt?note("Classes without a class teacher",noCt+" class"+(noCt>1?"es":"")+" still need a class in-charge.","amber"):note("Every class has a class teacher","Pick a teacher to change it.","teal"))
        +block("Class in-charges",table(["Class","Current","Set class teacher"],classes.map(c=>{
          const ct=TEACHERS.find(t=>t.ct===c);
          const opts=teachers.map(t=>`<option value="${t.id}"${ct&&ct.id===t.id?" selected":""}>${esc(t.n)}${t.ct&&t.ct!==c?" · now "+cl(t.ct):""}</option>`).join("");
          return `<tr><td><b>${cl(c)}</b> <span class="sub">${bLabel(c)}</span></td><td>${ct?esc(ct.n):'<span class="sub">none</span>'}</td><td><select data-chg="pctSet" data-c="${c}" aria-label="Class teacher of ${cl(c)}"><option value="">— none —</option>${opts}</select></td></tr>`;
        }),760)));
    }};
  ACT.pctSet=(d,el)=>{
    if(!isP()){render(true);return;}
    const c=d.c,id=el.value;
    TEACHERS.forEach(x=>{if(x.ct===c)delete x.ct;});           /* free this class from any current teacher */
    let msg;
    if(id){const t=TEACHERS.find(x=>x.id===id);if(!t){render(true);return;}const was=t.ct;t.ct=c;
      msg=t.n+" is now class in-charge of "+cl(c)+(was&&was!==c?" (moved from "+cl(was)+")":"");}
    else msg="Class in-charge removed for "+cl(c);
    audit("Class in-charge of "+c+": "+(id?nameOf(id):"none"),"Staff only");
    toast(msg);render(true);if(typeof queueFlush==="function")queueFlush();
  };

  /* ---------- Class-wise subject faculty ---------- */
  PAGES.pallot={name:"Subject faculty",icon:"grid",mod:"core",title:"Subject faculty",
    sub:"Who teaches which subject in each class.",
    view(){
      const classes=sortedClasses();
      if(!CLASSES.length)return note("No classes yet","Add a class in Class management first. Subjects and teachers are given class by class.","blue");
      const c=classes.includes(S.ui.palC)?S.ui.palC:classes[0];
      const subs=(SUBJECTS[c]||[]).slice();
      const teachers=regular();
      const classPick=`<div class="field"><label for="pal-c">Class</label><select id="pal-c" data-chg="palC">${classes.map(x=>`<option value="${x}"${x===c?" selected":""}>${cl(x)} · ${bLabel(x)}</option>`).join("")}</select></div>`;
      const rows=subs.map(s=>{
        const cur=teacherFor(c,s);
        const opts=teachers.map(t=>`<option value="${t.id}"${t.id===cur?" selected":""}>${esc(t.n)}${(t.subs||[]).includes(s)?"":" · other subject"}</option>`).join("");
        return `<tr><td><b>${esc(SUBN(s))}</b></td>
          <td>${cur?esc(nameOf(cur)):'<span class="sub">none</span>'}</td>
          <td><select data-chg="palSet" data-c="${c}" data-s="${esc(s)}" aria-label="${esc(SUBN(s))} teacher of ${cl(c)}"><option value="">— none —</option>${opts}</select></td></tr>`;
      }).join("");
      return page(
        block("Choose a class",card(classPick))
        +block("Subject faculty · "+cl(c),subs.length?table(["Subject","Current teacher","Set teacher"],subs.map(s=>{
          const cur=teacherFor(c,s);
          const opts=teachers.map(t=>`<option value="${t.id}"${t.id===cur?" selected":""}>${esc(t.n)}${(t.subs||[]).includes(s)?"":" · other subject"}</option>`).join("");
          return `<tr><td><b>${esc(SUBN(s))}</b></td><td>${cur?esc(nameOf(cur)):'<span class="sub">none</span>'}</td><td><select data-chg="palSet" data-c="${c}" data-s="${esc(s)}" aria-label="${esc(SUBN(s))} teacher of ${cl(c)}"><option value="">— none —</option>${opts}</select></td></tr>`;
        }),760):card('<p class="sub" style="margin:0">This class has no subjects set.</p>'))
        +note("","Changing a teacher here updates who teaches that subject in this class, and the class timetable follows.","blue"));
    }};
  ACT.palC=(d,el)=>{S.ui.palC=el.value;render(true);};
  ACT.palSet=(d,el)=>{
    if(!isP()){render(true);return;}
    const c=d.c,s=d.s,id=el.value;
    if(id)ASSIGN[c+"|"+s]=id; else delete ASSIGN[c+"|"+s];
    /* the class timetable follows: every period of this subject in this class goes to the new teacher */
    if(id&&typeof GRID!=="undefined"&&GRID[c]){
      Object.keys(GRID[c]).forEach(day=>Object.keys(GRID[c][day]||{}).forEach(p=>{const cell=GRID[c][day][p];if(cell&&cell.sub===s)cell.t=id;}));
    }
    audit("Subject faculty: "+c+" "+s+" → "+(id?nameOf(id):"none"),"Staff only");
    toast(cl(c)+" "+SUBN(s)+": "+(id?nameOf(id):"none"));
    render(true);if(typeof queueFlush==="function")queueFlush();
  };

  /* ---------- add both pages to the principal's menu (Faculty group) ---------- */
  try{
    const pm=MENUS.principal,fac=pm.find(g=>g[0]==="Faculty");
    if(fac){["pincharge","pallot"].forEach(id=>{if(!fac[1].includes(id))fac[1].splice(1,0,id);});}
    else pm.splice(Math.max(0,pm.length-1),0,["Faculty assignments",["pincharge","pallot"]]);
  }catch(e){}
})();
