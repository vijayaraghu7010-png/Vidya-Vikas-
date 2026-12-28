/* v109 · Admin → Classes: create a class (section) in one form
   Class (UKG–12) + section letter + board + class in-charge + room (+ group and marks for 11–12).
   Saving uses the same path as Classes and sections (v55 FORM.ascAddSave: SECTIONS.added, the server makes the
   timetable and registers, students of that class and board are placed automatically), then sets the class in-charge
   (v59 ACT.cmCt) and keeps the room on the section record (SECTIONS.added[].room).
   Below: every class with its board, students, class in-charge and room; an empty class you added can be removed. */
(function(){
if(typeof PAGES==="undefined"||typeof OFFICE_ROLES==="undefined"||!OFFICE_ROLES.admin)return;
const ADM=()=>S.role==="office"&&typeof roleKey==="function"&&roleKey()==="admin";
const G=()=>typeof GRADES!=="undefined"?GRADES:["UKG","1","2","3","4","5","6","7","8","9","10","11","12"];
const gOf=c=>String(c).split("-")[0];
const gl=g=>g==="UKG"?"UKG":"Class "+g;
const bName=b=>b==="CBSE"?"CBSE":"State Board";
const SEN=g=>g==="11"||g==="12";
const added=()=>(typeof SECTIONS!=="undefined"&&SECTIONS.added)||[];
const free=g=>{const used=new Set(CLASSES.filter(c=>gOf(c)===g).map(c=>c.split("-")[1]));return "ABCDEFGH".split("").filter(x=>!used.has(x));};
const ctOf=c=>TEACHERS.find(t=>t.ct===c);
/* rooms kept with added sections */
const applyRooms=()=>{if(typeof ROOM==="undefined")return;added().forEach(x=>{if(x.room)ROOM[x.id]=x.room;});};

{const g=OFFICE_ROLES.admin.menu[0][1];if(!g.includes("adcls")){const at=g.indexOf("adclass");g.splice(at<0?g.length:at,0,"adcls");}}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.adcls="Classes";

PAGES.adcls={name:"Classes",icon:"grid",mod:"core",title:"Classes",sub:"Create a new class or section, give it a class in-charge and a room, and see every class at a glance.",
  view(){
    if(!ADM())return note("Admin only","This page is for the admin login.","red");
    applyRooms();
    const F=S.ui.acF||{};const g=G().includes(F.g)?F.g:"11",fl=free(g),l=fl.includes(F.l)?F.l:fl[0],b=F.b==="CBSE"?"CBSE":"Matric";
    const T=TEACHERS.filter(t=>!t.left).sort((a,b)=>a.n.localeCompare(b.n));
    const groups=(typeof GROUPS!=="undefined"&&GROUPS[b])||[];
    const form=`<form data-form="acCreate" class="card acx-form" autocomplete="off">
      <div class="acx-fh"><div><h2>Create a class</h2><p class="sub">The new class gets its timetable and attendance registers at once. Students of that class and board are placed into it automatically, with rolls in A–Z order.</p></div></div>
      <div class="formgrid">
        <div class="field"><label for="acx-g">Class</label><select id="acx-g" name="g" data-chg="acPick" data-k="g">${G().map(x=>`<option value="${x}"${x===g?" selected":""}>${gl(x)}</option>`).join("")}</select></div>
        <div class="field"><label for="acx-l">Section</label>${fl.length?`<select id="acx-l" name="l" data-chg="acPick" data-k="l">${fl.map(x=>`<option value="${x}"${x===l?" selected":""}>${(g==="UKG"?"UKG":g)}-${x}</option>`).join("")}</select>`:`<div class="asc-ro">All 8 sections are taken</div>`}
          <small class="sub">Now: ${CLASSES.filter(c=>gOf(c)===g).join(", ")||"none"}</small></div>
        <div class="field"><label for="acx-b">Board</label><select id="acx-b" name="b" data-chg="acPick" data-k="b"><option value="Matric"${b==="Matric"?" selected":""}>State Board</option><option value="CBSE"${b==="CBSE"?" selected":""}>CBSE</option></select></div>
        <div class="field"><label for="acx-ct">Class in-charge <span class="sub">(optional)</span></label><select id="acx-ct" name="ct"><option value="">Choose later</option>${T.map(t=>`<option value="${t.id}"${F.ct===t.id?" selected":""}>${esc(t.n)}${t.ct?" (now "+esc(t.ct)+")":""}</option>`).join("")}</select></div>
        <div class="field"><label for="acx-r">Room <span class="sub">(optional)</span></label><input id="acx-r" name="room" maxlength="20" placeholder="For example: Rm 30" value="${esc(F.room||"")}"></div>
        ${SEN(g)?`<div class="field"><label for="acx-gr">Group</label><select id="acx-gr" name="group" required><option value="">Choose the group</option>${groups.map(([k,n])=>`<option value="${k}"${F.group===k?" selected":""}>${esc(n)}</option>`).join("")}</select></div>`:""}
        <div class="field"><label for="acx-m">Marks from</label><input id="acx-m" name="min" type="number" min="0" max="2000" step="1" inputmode="numeric" value="${F.min!=null?esc(F.min):0}"><small class="sub">Last year's marks (out of 500) a student needs for this section. 0 takes everyone.</small></div>
      </div>
      <div class="acx-go"><span class="acx-new">${fl.length?`New class: <b>${(g==="UKG"?"UKG":g)}-${l}</b> · ${bName(b)}`:""}</span><button class="btn primary"${fl.length?"":" disabled"}>Create the class</button></div>
    </form>`;
    const rows=G().map(x=>{const cs=CLASSES.filter(c=>gOf(c)===x);if(!cs.length)return "";
      return cs.map((c,i)=>{const st=STUDENTS.filter(s=>s.cls===c).length,ct=ctOf(c),isNew=added().some(a=>a.id===c),set=(SECTIONS.set||{})[c];
        const grp=set&&set.group?((Object.values(typeof GROUPS!=="undefined"?GROUPS:{}).flat().find(y=>y[0]===set.group))||[set.group,set.group])[1]:"";
        return `<tr${i===0?' class="acx-first"':""}><td><b>${esc(c)}</b>${isNew?` <span class="pill">new</span>`:""}</td><td>${bName(BOARDS[c]||"Matric")}</td><td class="num">${st}</td>
          <td>${ct?esc(ct.n):`<span class="pm-bad">None</span>`}</td><td>${esc((typeof ROOM!=="undefined"&&ROOM[c])||"—")}</td><td class="sub">${esc([grp,set&&set.min?"from "+set.min+" marks":""].filter(Boolean).join(" · ")||"—")}</td>
          <td>${isNew?(st?`<span class="sub">Has students</span>`:`<button type="button" class="btn sm" data-act="acDel" data-c="${c}">Remove</button>`):""}</td></tr>`;}).join("");}).join("");
    const tot=CLASSES.length,none=CLASSES.filter(c=>!ctOf(c)).length;
    return `<div class="acx">${form}
      <section class="block"><h2>All classes <small>${tot} classes${none?" · "+none+" without a class in-charge":""}</small></h2>
      ${table(["Class","Board","Students","Class in-charge","Room","Group and marks",""],[rows],760)}
      <p class="sub">Change class in-charges, group and marks settings, and staff roles in <button type="button" class="linkish" data-go="adclass">Class management</button>.</p></section></div>`;
  }};
/* keep the choices while the form redraws */
ACT.acPick=(d,el)=>{const f=el.closest("form"),F=S.ui.acF=S.ui.acF||{};if(f)[...f.elements].forEach(x=>{if(x.name)F[x.name]=x.value;});F[d.k]=el.value;if(d.k==="g")delete F.l;render(true);};
FORM.acCreate=d=>{if(!ADM())return;const g=String(d.g||""),l=String(d.l||""),c=(g==="UKG"?"UKG":g)+"-"+l;
  if(!G().includes(g)||!/^[A-H]$/.test(l)){toast("Choose the class and the section");return;}
  if(CLASSES.includes(c)){toast(c+" is already there");return;}
  if(SEN(g)&&!d.group){toast("Choose the group for "+c);return;}
  const room=String(d.room||"").trim().slice(0,20),ct=String(d.ct||"");
  if(typeof FORM.ascAddSave!=="function"){toast("The classes tool did not load. Refresh the page.");return;}
  FORM.ascAddSave({g,l,b:d.b==="CBSE"?"CBSE":"Matric",group:d.group,min:d.min});
  if(!CLASSES.includes(c))return;/* the section tool said why */
  if(room){const x=added().find(a=>a.id===c);if(x){x.room=room;applyRooms();}}
  S.ui.acF={g};
  if(ct&&typeof ACT.cmCt==="function")ACT.cmCt({c},{value:ct});
  render(true);if(typeof queueFlush==="function")queueFlush();};
ACT.acDel=d=>{if(!ADM())return;if(STUDENTS.some(s=>s.cls===d.c)){toast("Move the students out of "+d.c+" first");return;}
  openModal(()=>modalFrame("Remove "+esc(d.c)+"?",`<p>${esc(d.c)} has no students. Its timetable and registers go with it.</p>
    <div class="row" style="justify-content:flex-end;gap:8px"><button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="acDelYes" data-c="${esc(d.c)}">Remove ${esc(d.c)}</button></div>`));};
ACT.acDelYes=d=>{if(!ADM())return;closeModal();const ct=ctOf(d.c);if(ct)ct.ct="";if(typeof ACT.ascDel==="function")ACT.ascDel(d);render(true);};
/* rooms of added sections, also for everyone else's screens */
{const r0=render;render=function(){applyRooms();return r0.apply(this,arguments);};}
})();
