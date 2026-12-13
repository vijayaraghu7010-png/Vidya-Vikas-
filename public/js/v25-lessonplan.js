/* v25 · Teaching plan for every period, built from the syllabus.
   Day schedule → each class period shows the chapter to teach (the next unfinished chapter of that
   class's own board syllabus), with the topic, objective, method, aids and homework.
   After the period the teacher marks it taught / partly taught / not taught; "finishes the chapter"
   moves the syllabus on. "Plan from syllabus" fills every empty period at once.
   Records: LESSON_PLANS["teacher|date|period"]. */
(function(){
const METHODS=["Explanation and discussion","Demonstration","Group activity","Lab or practical","Reading and questions","Problem solving","Revision","Class test","Project work"];
const ST={planned:["Planned","info"],taught:["Taught","ok"],partly:["Partly taught","warn"],not:["Not taught","bad"]};
const keyOf=(tid,day,p)=>tid+"|"+DAY_DATE[day]+"|"+p;
const planOf=(tid,day,p)=>LESSON_PLANS[keyOf(tid,day,p)];
const dayIdx=d=>DAYS.indexOf(d);
const isPastOrToday=day=>dayIdx(day)<=dayIdx(TODAY.day);

/* what the syllabus says to teach next in this class and subject, counting plans already made this week */
function suggest(tid,cls,sub,day,p){
  const i=sylInfo(cls,sub);if(!i.total)return {ch:0,chName:"",topic:""};
  // the most recent earlier plan for this class and subject
  const earlier=Object.values(LESSON_PLANS).filter(x=>x.by===tid&&x.cls===cls&&x.sub===sub&&(x.date<DAY_DATE[day]||(x.date===DAY_DATE[day]&&x.p<p))).sort((a,b)=>a.date===b.date?(a.p<b.p?-1:1):(a.date<b.date?-1:1)).pop();
  let ch=i.done;
  if(earlier&&earlier.ch!=null){ch=Math.max(ch,earlier.ch+(earlier.finish?1:0));}
  ch=Math.min(ch,i.total-1);
  const topic=earlier&&earlier.ch===ch&&earlier.topic?"Continue: "+earlier.topic:"";
  return {ch,chName:i.chapters[ch]||"",topic};
}

/* ---------- day schedule with plans ---------- */
/* make a plan from the syllabus for every class period of a day that has none (quietly, no clicks needed) */
function autoPlan(id,day){let n=0;
  for(const x of daySchedule(id,day).periods){if(x.kind!=="class"||planOf(id,day,x.p))continue;
    const sg=suggest(id,x.cls,x.sub,day,x.p);
    LESSON_PLANS[keyOf(id,day,x.p)]={by:id,date:DAY_DATE[day],day,p:x.p,cls:x.cls,sub:x.sub,ch:sg.ch,chName:sg.chName,topic:sg.topic,obj:"",method:"",how:"",aids:"",hw:"",status:"planned",finish:false,note:"",auto:true,at:"Today "+now()};n++;}
  return n;}
let autoBusy=false;
function ensurePlans(id,days){if(autoBusy||S.role!=="teacher")return;const need=days.filter(d=>daySchedule(id,d).periods.some(x=>x.kind==="class"&&!planOf(id,d,x.p)));
  if(!need.length)return;autoBusy=true;setTimeout(()=>{let n=0;need.forEach(d=>n+=autoPlan(id,d));autoBusy=false;if(n){if(typeof queueFlush==="function")queueFlush();render(true);}},0);}

const STATUS_BTNS=[["taught","✓ Taught"],["partly","Half done"],["not","Not taught"]];
function rowHTML(id,day,x){
  if(x.kind==="free")return `<div class="lp-row free"><div class="lp-p"><b>${x.p}</b><small>${PTIME[x.p]}</small></div><div class="grow sub">Free period</div></div>`;
  const pl=planOf(id,day,x.p),i=sylInfo(x.cls,x.sub),st=pl?pl.status||"planned":"planned";
  const orig=x.kind==="cover"?Object.values(LESSON_PLANS).find(o=>o.by!==id&&o.cls===x.cls&&o.date===DAY_DATE[day]&&o.p===x.p):null;
  const sg=pl?null:suggest(id,x.cls,x.sub,day,x.p),chN=pl?pl.ch:sg.ch,chName=pl?pl.chName:sg.chName;
  const after=isPastOrToday(day)&&x.kind==="class";
  return `<div class="lp-row st-${st}">
    <div class="lp-p"><b>${x.p}</b><small>${PTIME[x.p]}</small></div>
    <div class="grow lp-main">
      <div class="lp-head"><b>${cl(x.cls)}</b> · ${esc(x.sub||"")} ${x.kind==="cover"?pill("Substitution","warn"):""}</div>
      ${orig?`<div class="lp-ch">Ch ${orig.ch+1}. ${esc(orig.chName)}</div><div class="lp-meta"><span>${esc(nameOf(orig.by))}'s plan${orig.topic?" · "+esc(orig.topic):""}${orig.hw?" · Homework: "+esc(orig.hw):""}</span></div>`
        :`<div class="lp-ch">Ch ${chN+1}. ${esc(chName)}</div>
          <div class="lp-meta">${pl&&pl.topic?`<span>${esc(pl.topic)}</span>`:""}${pl&&pl.hw?`<span>📝 ${esc(pl.hw)}</span>`:""}${pl&&pl.note?`<span>Note: ${esc(pl.note)}</span>`:""}${!pl||(!pl.topic&&!pl.hw)?`<span>From the ${i.board==="CBSE"?"CBSE":"State Board"} syllabus</span>`:""}</div>`}
      ${after?`<div class="lp-quick" role="group" aria-label="How did period ${x.p} go?">${STATUS_BTNS.map(([k,t])=>`<button class="lpq q-${k}" data-act="lpQuick" data-day="${day}" data-p="${x.p}" data-s="${k}" aria-pressed="${st===k}">${t}</button>`).join("")}
          ${st==="taught"||st==="partly"?`<button class="lpq q-done" data-act="lpDone" data-day="${day}" data-p="${x.p}" aria-pressed="${!!(pl&&pl.finish)}">${pl&&pl.finish?"✓ Chapter finished":"Chapter finished?"}</button>`:""}</div>`:""}
    </div>
    ${x.kind==="class"?`<button class="btn sm lp-edit" data-act="lpOpen" data-day="${day}" data-p="${x.p}" aria-label="Edit plan for period ${x.p}">${pl&&(pl.topic||pl.hw)?"Edit":"Add topic"}</button>`:""}
  </div>`;
}
const baseSched=window.schedHTML;
window.schedHTML=function(id,day){
  ensurePlans(id,[day]);
  const html=baseSched(id,day),d=daySchedule(id,day),cls=d.periods.filter(x=>x.kind==="class");
  const done=cls.filter(x=>{const pl=planOf(id,day,x.p);return pl&&pl.status!=="planned";}).length;
  const top=`<div class="lp-bar"><div><b>Today's teaching plan</b><div class="sub">${isPastOrToday(day)?`After each period, tap how it went. ${done} of ${cls.length} done.`:"Planned from the syllabus. Tap “Add topic” to add details or homework."}</div></div></div>`;
  return html.replace(/^<div class="grid split"><div class="card ">[\s\S]*?<\/div><\/div>(?=\s*<div class="block">)/,`<div class="grid split"><div class="card lp-card">${top.replace("Today's teaching plan",day===TODAY.day?"Today's teaching plan":day+"'s teaching plan")}<div class="lp-list">${d.periods.map(x=>rowHTML(id,day,x)).join("")}</div></div>`);
};

/* the week view: chapter and status in each cell */
const wk=PAGES.tsched.view;
PAGES.tsched.sub="Every period is planned from the syllabus. After class, one tap to say how it went.";
PAGES.tsched.view=function(){
  if(tab("tsv","today")!=="week")return wk.call(this);
  const id=me().id;ensurePlans(id,DAYS);
  const seg=`<div class="seg" role="group" aria-label="View">${[["today","Today"],["tomorrow","Tomorrow"],["week","Week"]].map(([k,t])=>`<button data-ui="tsv:${k}" aria-pressed="${k==="week"}">${t}</button>`).join("")}</div>`;
  return seg+`<p class="sub" style="margin:12px 0">Tap a period to see or change its plan.</p>`+
    table(["Day",...PIDS],DAYS.map(d=>{const s=daySchedule(id,d);return `<tr><td><b>${d}</b><div class="sub">${isoShort(DAY_DATE[d])}</div></td>${s.periods.map(x=>{if(x.kind==="free")return `<td class="sub">Free</td>`;const pl=planOf(id,d,x.p),stt=pl?pl.status||"planned":"planned";
      return `<td><button class="lp-cell" data-act="lpOpen" data-day="${d}" data-p="${x.p}"><b>${x.cls}</b><span>${esc(x.sub||"")}</span><small class="lp-st ${stt}">Ch ${pl?pl.ch+1:"–"} · ${ST[stt][0]}</small></button></td>`;}).join("")}</tr>`;}),900);
};

/* ---------- one-tap status after the period ---------- */
function ensureOne(id,day,p){const k=keyOf(id,day,p);if(!LESSON_PLANS[k])autoPlan(id,day);return LESSON_PLANS[k];}
ACT.lpQuick=d=>{const id=me().id,pl=ensureOne(id,d.day,d.p);if(!pl)return;
  pl.status=pl.status===d.s?"planned":d.s;pl.at="Today "+now();
  if(pl.status!=="taught"&&pl.status!=="partly"&&pl.finish)undoFinish(pl);
  audit(`Period ${d.p} ${cl(pl.cls)} ${pl.sub}: ${ST[pl.status][0]} (Ch ${pl.ch+1} ${pl.chName})`,"Staff only");
  toast(pl.status==="planned"?"Cleared":ST[pl.status][0]+" · saved");render(true);};
function undoFinish(pl){if(pl.syl){const i=sylInfo(pl.cls,pl.sub);if(i.done===pl.ch+1)ACT.syl({k:pl.cls+"|"+pl.sub,d:"-1"});}pl.finish=false;pl.syl=false;}
ACT.lpDone=d=>{const id=me().id,pl=ensureOne(id,d.day,d.p);if(!pl)return;
  if(pl.finish){undoFinish(pl);toast("Chapter reopened");}
  else{pl.finish=true;const i=sylInfo(pl.cls,pl.sub);if(!pl.syl&&pl.ch===i.done){ACT.syl({k:pl.cls+"|"+pl.sub,d:"1"});pl.syl=true;}
    const ni=sylInfo(pl.cls,pl.sub);toast("Chapter "+(pl.ch+1)+" finished · next: "+(ni.next||"syllabus complete"));}
  render(true);};

/* ---------- the short plan form ---------- */
const TOPIC_CHIPS=["Introduction","Explanation","Worked examples","Practice","Doubt clearing","Revision","Class test","Lab or activity"];
const HW_CHIPS=["Book exercise","Worksheet","Read the chapter","Learn the answers","Write notes","No homework"];
ACT.lpOpen=d=>{
  const id=me().id,day=d.day,p=d.p,x=daySchedule(id,day).periods.find(y=>y.p===p);if(!x||x.kind!=="class")return;
  const i=sylInfo(x.cls,x.sub),pl=planOf(id,day,p)||{},sg=pl.chName?null:suggest(id,x.cls,x.sub,day,p);
  const ch=pl.ch!=null?pl.ch:sg.ch,after=isPastOrToday(day),more=!!(pl.obj||pl.method||pl.aids||pl.how);
  openModal(()=>modalFrame(`${cl(x.cls)} · ${esc(x.sub||"")}`,`<form data-form="lpSave" class="formgrid lp-form">
    <input type="hidden" name="day" value="${day}"><input type="hidden" name="p" value="${p}">
    <div class="field full sub">${day} ${isoShort(DAY_DATE[day])} · period ${p} at ${PTIME[p]} · ${i.board==="CBSE"?"CBSE":"State Board"} syllabus</div>
    <div class="field full"><label for="lpCh">Chapter</label><select id="lpCh" name="ch">${i.chapters.map((t,n)=>`<option value="${n}"${n===ch?" selected":""}>${n<i.done?"✓ ":""}${n+1}. ${esc(t)}</option>`).join("")}</select></div>
    <div class="field full"><label for="lpTopic">What will you do?</label><input id="lpTopic" name="topic" value="${esc(pl.topic!=null?pl.topic:sg.topic)}" placeholder="Tap below or type">
      <div class="lp-chips">${TOPIC_CHIPS.map(c=>`<button type="button" class="lpchip" data-act="lpChip" data-f="lpTopic" data-v="${c}">${c}</button>`).join("")}</div></div>
    <div class="field full"><label for="lpHw">Homework</label><input id="lpHw" name="hw" value="${esc(pl.hw||"")}" placeholder="Tap below or type, e.g. Exercise 3.2, Q1-6">
      <div class="lp-chips">${HW_CHIPS.map(c=>`<button type="button" class="lpchip" data-act="lpChip" data-f="lpHw" data-v="${c}">${c}</button>`).join("")}</div></div>
    ${pl.hwPosted?`<div class="field full sub">✓ Homework already sent to parents and students.</div>`:`<label class="field full row c lp-send"><input type="checkbox" name="post" checked> Send the homework to parents and students</label>`}
    ${after?`<div class="field full"><span class="flabel">How did it go?</span><div class="lp-seg">${[["planned","Not yet"],...STATUS_BTNS].map(([k,t])=>`<label><input type="radio" name="status" value="${k}"${(pl.status||"planned")===k?" checked":""}><span>${t}</span></label>`).join("")}</div>
      <label class="row c" style="gap:8px;margin-top:8px"><input type="checkbox" name="finish"${pl.finish?" checked":""}> Chapter finished (move the syllabus to the next chapter)</label></div>`:`<input type="hidden" name="status" value="planned">`}
    <details class="field full lp-more"${more?" open":""}><summary>More details (optional)</summary>
      <div class="formgrid" style="margin-top:8px">
      <div class="field full"><label for="lpObj">By the end, students can</label><input id="lpObj" name="obj" value="${esc(pl.obj||"")}" placeholder="e.g. solve equations by substitution"></div>
      <div class="field"><label for="lpM">Method</label><select id="lpM" name="method"><option value="">—</option>${METHODS.map(m=>`<option${pl.method===m?" selected":""}>${m}</option>`).join("")}</select></div>
      <div class="field"><label for="lpAids">Teaching aids</label><input id="lpAids" name="aids" value="${esc(pl.aids||"")}" placeholder="e.g. smart board"></div>
      <div class="field full"><label for="lpHow">Class activity</label><input id="lpHow" name="how" value="${esc(pl.how||"")}" placeholder="e.g. recap, 2 examples, pair practice"></div>
      ${after?`<div class="field full"><label for="lpNote">Note</label><input id="lpNote" name="note" value="${esc(pl.note||"")}" placeholder="e.g. continue tomorrow"></div>`:""}
      </div></details>
    <div class="field full row" style="gap:8px"><button class="btn primary">Save</button><button type="button" class="btn" data-act="closeModal">Cancel</button></div>
  </form>`));
};
ACT.lpChip=(d,el)=>{const f=document.getElementById(d.f);if(!f)return;
  if(d.v==="No homework"){f.value="";}else{const parts=f.value.split(/\s*,\s*/).filter(Boolean);const at=parts.indexOf(d.v);if(at>=0)parts.splice(at,1);else parts.push(d.v);f.value=parts.join(", ");}
  f.focus();};
FORM.lpSave=d=>{
  const id=me().id,day=d.day,p=d.p,x=daySchedule(id,day).periods.find(y=>y.p===p);if(!x)return;
  const k=keyOf(id,day,p),old=LESSON_PLANS[k]||{},i=sylInfo(x.cls,x.sub),ch=Math.max(0,Math.min(i.total-1,parseInt(d.ch,10)||0));
  const status=d.status||"planned",finish=!!d.finish&&(status==="taught"||status==="partly");
  const pl={by:id,date:DAY_DATE[day],day,p,cls:x.cls,sub:x.sub,ch,chName:i.chapters[ch]||"",topic:d.topic||"",obj:d.obj||"",method:d.method||"",how:d.how||"",aids:d.aids||"",hw:d.hw||"",
    status,finish:false,note:d.note||old.note||"",hwPosted:!!old.hwPosted,syl:!!old.syl,at:"Today "+now()};
  if(d.post&&pl.hw&&!old.hwPosted){
    const due=isoShort(DAY_DATE[nextDay(day)]);
    HOMEWORK.unshift({id:"HW"+(HW_SEQ++),cls:x.cls,sub:x.sub,text:pl.hw,due,by:id,posted:"Today",done:{}});
    if(typeof rule==="function"&&rule("homework"))message("Parents and students of "+cl(x.cls),`${x.sub} homework: ${pl.hw} (due ${due})`,"App","homework");
    pl.hwPosted=true;
  }
  LESSON_PLANS[k]=pl;
  if(finish&&!old.finish){pl.finish=true;if(!pl.syl&&ch===i.done){ACT.syl({k:x.cls+"|"+x.sub,d:"1"});pl.syl=true;}}
  else if(!finish&&old.finish){undoFinish(pl);}else pl.finish=finish;
  audit(`Teaching plan ${cl(x.cls)} ${x.sub}, ${day} period ${p}: Ch ${ch+1} ${pl.chName} (${ST[status][0]})`,"Staff only");
  closeModal();toast("Saved"+(pl.hwPosted&&!old.hwPosted?" · homework sent":"")+(pl.syl&&!old.syl?" · syllabus moved on":""));
};
ACT.lpDel=d=>{const k=keyOf(me().id,d.day,d.p);delete LESSON_PLANS[k];closeModal();toast("Plan removed");render(true);};
ACT.lpAuto=d=>{const id=me().id;let n=0;(d.day==="week"?DAYS:[d.day]).forEach(day=>n+=autoPlan(id,day));toast(n?n+" periods planned":"Every period already has a plan");render(true);};

/* ---------- principal and director: today's teaching plans ---------- */
const sv=PAGES.syllabus.view;
PAGES.syllabus.view=function(){
  if(tab("syt","track")!=="plans")return sv.call(this).replace(/(<button type="button" role="tab" data-ui="syt:staff"[^>]*>Staff boards<\/button>)/,'$1<button type="button" role="tab" data-ui="syt:plans" aria-selected="false">Teaching plans</button>');
  const tabs=subtabs("syt",[["track","Progress"],["lists","Chapter lists"],["staff","Staff boards"],["plans","Teaching plans"]]);
  const day=tab("lpd",TODAY.day);
  const rows=TEACHERS.filter(t=>t.kind!=="office").map(t=>{const per=daySchedule(t.id,day).periods.filter(x=>x.kind==="class");
    const pls=per.map(x=>planOf(t.id,day,x.p)).filter(Boolean);
    return {t,per,pls,taught:pls.filter(x=>x.status==="taught").length,partly:pls.filter(x=>x.status==="partly").length,not:pls.filter(x=>x.status==="not").length};}).filter(r=>r.per.length);
  const tot=sum(rows.map(r=>r.per.length)),pl=sum(rows.map(r=>r.pls.length)),tg=sum(rows.map(r=>r.taught));
  return tabs+`<div class="row">${selectUI("lpd","Day",DAYS.map(d=>[d,d+" "+isoShort(DAY_DATE[d])+(d===TODAY.day?" (today)":"")]),TODAY.day)}</div>
    <div class="grid g3">${stat("Periods planned",pl+" / "+tot,pct(pl,tot)+"% of class periods",{bar:pct(pl,tot)})}${stat("Taught as planned",tg,isPastOrToday(day)?"marked by teachers":"day not reached yet")}${stat("Teachers without plans",rows.filter(r=>!r.pls.length).length,"for "+day,{tone:rows.some(r=>!r.pls.length)?"amber":"green"})}</div>
    ${table(["Teacher","#Periods","#Planned","#Taught","#Partly","#Not taught","Chapters planned"],rows.map(r=>`<tr><td><b>${esc(r.t.n)}</b> <span class="sub">${r.t.id}</span></td><td class="num">${r.per.length}</td><td class="num">${r.pls.length}</td><td class="num">${r.taught}</td><td class="num">${r.partly}</td><td class="num">${r.not}</td>
      <td class="wrap">${r.pls.length?r.pls.map(x=>`<span class="sub">${x.p}</span> ${esc(x.cls)} ${esc(x.sub)}: Ch ${x.ch+1} ${esc(x.chName)}${x.topic?" · "+esc(x.topic):""}`).join("<br>"):`<span class="sub">No plan yet</span>`}</td></tr>`),900)}`;
};
})();
