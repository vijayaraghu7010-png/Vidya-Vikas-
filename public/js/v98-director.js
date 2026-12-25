/* v98 · Director portal
   - menu: Assessment record and Reports removed; Performance and Achievements under Insights
   - Achievements: every prize and victory post, with charts (result, level, class, month)
   - History: only the work done by staff and employees (no logins, no students, parents or director)
   - Circulars: the director sees every circular and sends new ones; each circular is shown as a printed paper
     (the server lets the director add only new circulars marked as the director's: rules.js dirGuard) */
(function(){
if(typeof MENUS==="undefined"||!MENUS.director)return;
const D=()=>S.role==="director";
const byNum=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const panel=(t,h,cls="")=>`<section class="card pv-ch ${cls}"><h3 class="pv-h">${esc(t)}</h3>${h}</section>`;
const kpis=list=>`<div class="pv-kpis">${list.map(([k,v,bad])=>`<div${bad?' class="bad"':""}><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>`;
const grp=(l,f)=>{const m=new Map();l.forEach(x=>{const k=f(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x);});return m;};

/* ============================ menu ============================ */
MENUS.director=MENUS.director.map(([g,ids])=>[g,ids.filter(i=>!["tassess","reports","pana"].includes(i))]);
{const ins=MENUS.director.find(([g])=>g==="Insights");if(ins){if(PAGES.pana)ins[1].unshift("pana");ins[1].splice(PAGES.pana?1:0,0,"dach");}}
if(typeof SHORT_NAMES!=="undefined")Object.assign(SHORT_NAMES,{pana:"Performance",dach:"Achievements"});
if(PAGES.pana){const old=PAGES.pana.name;Object.defineProperty(PAGES.pana,"name",{get:()=>D()?"Performance":old,configurable:true});}

/* ============================ achievements ============================ */
const LEVELS=["School","Zone","District","State","National","International"];
const RESULTS=["Winner","Runner-up","Third place","Participation"];
const MEDAL={"Winner":"🏆","Runner-up":"🥈","Third place":"🥉","Participation":"🎖️"};
const dOf=s=>{const t=new Date(s).getTime();return isNaN(t)?0:t;};
function achRows(){
  const A=(typeof ACHIEVE!=="undefined"?ACHIEVE:[]).map(a=>{const s=sById(a.sid)||{};return {kind:"Prize",sid:a.sid,name:s.name||a.sid||"?",cls:s.cls||"",event:a.event,level:a.level||"School",pos:a.pos||"Participation",date:a.date||"",venue:a.venue||"",t:dOf(a.date||a.at)};});
  const W=(typeof WINS!=="undefined"?WINS:[]).filter(w=>!w.hidden).map(w=>({kind:w.kind==="team"?"Team":"Prize",sid:(w.sids||[])[0],name:w.kind==="team"?w.title:(w.names||[])[0]||w.title,cls:((sById((w.sids||[])[0])||{}).cls)||"",event:w.event,level:w.level||"School",pos:w.pos||"Winner",date:w.date||"",venue:"",t:dOf(w.date||w.at),photo:w.photo,team:w.kind==="team",names:w.names||[]}));
  return [...A,...W].sort((a,b)=>b.t-a.t);
}
PAGES.dach={name:"Achievements",icon:"cap",mod:"core",title:"Achievements",sub:"Every prize, medal and victory of our students, by result, level and class.",
  view(){
    if(!window.VZ)return note("Charts missing","The chart kit didn't load. Reload the page.","red");
    const all=achRows();
    const lv=LEVELS.includes(S.ui.daL)?S.ui.daL:"",rs=RESULTS.includes(S.ui.daR)?S.ui.daR:"";
    const grades=[...new Set(all.map(a=>String(a.cls).split("-")[0]).filter(Boolean))].sort(byNum),gr=grades.includes(S.ui.daG)?S.ui.daG:"";
    const L=all.filter(a=>(!lv||a.level===lv)&&(!rs||a.pos===rs)&&(!gr||String(a.cls).split("-")[0]===gr));
    const filt=`<div class="pv-filt">
      <div class="field"><label for="da-l">Level</label><select id="da-l" data-set="daL">${opts([["","All levels"],...LEVELS],lv)}</select></div>
      <div class="field"><label for="da-r">Result</label><select id="da-r" data-set="daR">${opts([["","All results"],...RESULTS],rs)}</select></div>
      <div class="field"><label for="da-g">Class</label><select id="da-g" data-set="daG">${opts([["","All classes"],...grades.map(g=>[g,"Class "+g])],gr)}</select></div></div>`;
    if(!all.length)return filt+card(`<div class="empty">No achievements yet. The P.E.T adds prizes and victory posts; they show here at once.</div>`);
    const students=new Set(L.filter(a=>!a.team).map(a=>a.sid)).size;
    const high=L.filter(a=>LEVELS.indexOf(a.level)>=2).length;
    const top=kpis([["Achievements",L.length],["Winners",L.filter(a=>a.pos==="Winner").length],["District and above",high],["Students",students]]);
    const byRes=RESULTS.map((k,i)=>({k:MEDAL[k]+" "+k,v:L.filter(a=>a.pos===k).length}));
    const byLv=LEVELS.map(k=>({k,v:L.filter(a=>a.level===k).length,hi:k==="State"||k==="National"}));
    const bc=grp(L.filter(a=>a.cls),a=>a.cls),byCls=[...bc.entries()].map(([k,v])=>({k:"Class "+k,v:v.length,sub:v.filter(a=>a.pos==="Winner").length+" won"})).sort((a,b)=>b.v-a.v).slice(0,10);
    const months=[];{const now=new Date();for(let i=11;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);months.push({y:d.getFullYear(),m:d.getMonth(),k:d.toLocaleDateString("en-IN",{month:"short"})});}}
    const byMon=months.map(x=>({k:x.k,v:L.filter(a=>{if(!a.t)return false;const d=new Date(a.t);return d.getFullYear()===x.y&&d.getMonth()===x.m;}).length}));
    const sc=grp(L.filter(a=>!a.team&&a.sid),a=>a.sid),stars=[...sc.entries()].map(([sid,v])=>({k:v[0].name,sub:v[0].cls?"Class "+v[0].cls:"",v:v.length,txt:v.length+" · "+v.filter(a=>a.pos==="Winner").length+" won"})).sort((a,b)=>b.v-a.v).slice(0,8);
    const posts=L.filter(a=>a.photo).slice(0,6);
    const card1=a=>`<article class="dach-card"><span class="dach-medal" aria-hidden="true">${MEDAL[a.pos]||"🏅"}</span>
      <div class="dach-b"><b>${esc(a.name)}</b><small>${a.cls?"Class "+esc(a.cls)+" · ":""}${esc(a.event)}</small>
      <div class="dach-tags">${pill(a.pos,a.pos==="Winner"?"ok":a.pos==="Participation"?"mute":"info")}${pill(a.level,LEVELS.indexOf(a.level)>=3?"acc":"mute")}${a.team?pill("Team","info"):""}</div>
      <small class="sub">${esc(a.date||"")}${a.venue?" · "+esc(a.venue):""}</small></div></article>`;
    return `<div class="pv-ana dach">${filt}${top}
      ${posts.length?panel("Victory posts",`<div class="dach-posts">${posts.map(a=>`<figure><img src="/api/photo/${esc(a.photo)}" alt="${esc(a.event)}" loading="lazy"><figcaption><b>${MEDAL[a.pos]||"🏅"} ${esc(a.pos)} · ${esc(a.level)}</b><span>${esc(a.event)}</span></figcaption></figure>`).join("")}</div>`,"wide"):""}
      <div class="pv-grid">
        ${panel("By result",VZ.donut(byRes,{label:"Achievements by result",center:L.length,sub:"in all"}))}
        ${panel("By level",VZ.bars(byLv,{label:"Achievements by level",labels:"all",kLabel:"Level",vLabel:"Achievements"}))}
        ${panel("Month by month",VZ.bars(byMon,{label:"Achievements each month",labels:"all",kLabel:"Month",vLabel:"Achievements"}))}
        ${panel("Classes with the most",byCls.length?VZ.hbars(byCls,{label:"By class",kLabel:"Class",vLabel:"Achievements"}):`<p class="sub">No class data.</p>`)}
        ${panel("Star students",stars.length?VZ.hbars(stars,{label:"Star students",kLabel:"Student",vLabel:"Achievements"}):`<p class="sub">No student prizes yet.</p>`,"wide")}
      </div>
      ${block("Every achievement",L.length?`<div class="dach-list">${L.map(card1).join("")}</div>`:card(`<div class="empty">Nothing matches these filters.</div>`),L.length+" shown")}
      <div class="row"><button class="btn sm" data-act="dachCsv">Download (CSV)</button></div></div>`;
  }};
ACT.dachCsv=()=>csvDownload("vidyaa-vikas-achievements.csv",["Student or team","Class","Event","Level","Result","Date","Venue"],achRows().map(a=>[a.name,a.cls,a.event,a.level,a.pos,a.date,a.venue]));
READ_ACTS.add("dachCsv");

/* ============================ history: staff and employee work only ============================ */
const EMP=r=>!!r.role&&!["Director","Student","Parent"].includes(r.role)&&r.kind==="change";
function dhRows(){
  const who=tab("hwho",""),role=tab("hrole",""),when=tab("hwhen","7"),qq=String(tab("hq","")).toLowerCase().trim();
  const now=Date.now(),cut=when==="today"?new Date(new Date().setHours(0,0,0,0)).getTime():when==="all"?0:now-(+when)*864e5;
  return HIST.rows.filter(EMP).filter(r=>r.at>=cut&&(!who||r.uid===who||(!r.uid&&r.name===who))&&(!role||r.role===role)&&(!qq||(r.text+" "+r.area+" "+r.name).toLowerCase().includes(qq)));
}
const dhRow=r=>`<tr><td class="sub" style="white-space:nowrap">${histTime(r.at)}</td><td><b>${esc(r.name||"—")}</b><div class="sub">${esc(r.role||"")}${r.uid&&r.uid!==r.name?" · "+esc(r.uid):""}</div></td>
  <td class="wrap" style="min-width:280px">${esc(r.text)}</td><td class="sub">${esc(r.area||"")}</td><td><button class="btn sm" data-act="histView" data-id="${r.id}">Details</button></td></tr>`;
if(PAGES.history){
  const old=PAGES.history.view,oldSub=PAGES.history.sub;
  PAGES.history.sub=()=>D()?"The work done by staff and employees: who did what, and when. Written by the server, so nobody can edit it.":(typeof oldSub==="function"?oldSub():oldSub||"");
  PAGES.history.view=function(){
    if(!D())return old.apply(this,arguments);
    histLoad();
    if(!HIST.loaded)return HIST.err?note("Couldn't load the history",esc(HIST.err),"red"):card(`<div class="empty">Loading history…</div>`);
    const work=HIST.rows.filter(EMP),rows=dhRows();
    const today=dayKey(Date.now()),tRows=work.filter(r=>dayKey(r.at)===today);
    const people=[...new Map(work.map(r=>[r.uid||r.name,r.name+(r.role?" · "+r.role:"")])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
    const roles=[...new Set(work.map(r=>r.role))].sort();
    const per=grp(rows,r=>r.uid||r.name),most=[...per.values()].sort((a,b)=>b.length-a.length)[0];
    const days=[];for(let i=13;i>=0;i--){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-i);days.push(d);}
    const byDay=days.map(d=>{const k=dayKey(d.getTime());return {k:String(d.getDate()),v:work.filter(r=>dayKey(r.at)===k).length,tip:d.toLocaleDateString("en-IN",{day:"numeric",month:"short"})+" · "+work.filter(r=>dayKey(r.at)===k).length+" pieces of work"};});
    const byWho=[...per.values()].map(l=>({k:l[0].name||"—",sub:l[0].role||"",v:l.length})).sort((a,b)=>b.v-a.v).slice(0,8);
    const ar=[...grp(rows,r=>r.area||"Other").entries()].map(([k,l])=>({k,v:l.length})).sort((a,b)=>b.v-a.v);
    const byArea=ar.length>4?[...ar.slice(0,3),{k:"Other",v:ar.slice(3).reduce((s,x)=>s+x.v,0)}]:ar;
    const groups=[];let cur=null;
    rows.slice(0,600).forEach(r=>{const k=dayKey(r.at);if(!cur||cur.k!==k){cur={k,label:new Date(r.at).toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"}),rows:[]};groups.push(cur);}cur.rows.push(r);});
    return `<div class="dirm pv-ana">
      ${kpis([["Work done today",tRows.length],["Employees at work today",new Set(tRows.map(r=>r.uid||r.name)).size],["Work in this period",rows.length],["Most active",most?(most[0].name||"—")+" · "+most.length:"—"]])}
      <div class="pv-grid">
        ${panel("Work done · last 14 days",VZ.bars(byDay,{label:"Work each day",kLabel:"Day",vLabel:"Pieces of work"}))}
        ${panel("Where the work was done",byArea.length?VZ.donut(byArea,{label:"Work by area",center:rows.length,sub:"in this period"}):`<p class="sub">No work in this period.</p>`)}
        ${panel("Who did the most",byWho.length?VZ.hbars(byWho,{label:"Work by employee",kLabel:"Employee",vLabel:"Pieces of work"}):`<p class="sub">No work in this period.</p>`,"wide")}
      </div>
      <div class="formgrid hist-filt">
        <div class="field"><label for="ui-hq">Search</label><input id="ui-hq" type="search" data-set="hq" value="${esc(tab("hq",""))}" placeholder="Name, record or words"></div>
        ${selectUI("hwhen","When",[["today","Today"],["1","Last 24 hours"],["7","Last 7 days"],["30","Last 30 days"],["all","Everything"]],"7")}
        ${selectUI("hwho","Employee",[["","Every employee"],...people],"")}
        ${selectUI("hrole","Role",[["","All roles"],...roles.map(r=>[r,r])],"")}
      </div>
      <div class="row"><span class="sub">${rows.length} entr${rows.length===1?"y":"ies"}${rows.length>600?" · showing the latest 600":""}</span><span style="flex:1"></span>
        <button class="btn sm" data-act="histReload">Refresh</button><button class="btn sm" data-act="dhCsv">Download (CSV)</button></div>
      ${groups.length?groups.map(g=>block(g.label,`<div class="hist-tbl">${table(["Time","Employee","What was done","Area",""],g.rows.map(dhRow),860)}</div><div class="hist-feed card">${g.rows.map(histItem).join("")}</div>`,g.rows.length+" entries")).join(""):card(`<div class="empty">No staff work matches. Try “Everything” under When.</div>`)}
      ${HIST.more?`<div class="row"><button class="btn" data-act="histMore">Load older history</button></div>`:""}</div>`;
  };
}
ACT.dhCsv=()=>csvDownload("vidyaa-vikas-staff-work.csv",["Time","Employee","ID","Role","Area","What was done"],dhRows().map(r=>[new Date(r.at).toLocaleString("en-IN"),r.name,r.uid,r.role,r.area,r.text]));
READ_ACTS.add("dhCsv");

/* ============================ circulars on paper ============================ */
const SC=()=>typeof SCHOOL!=="undefined"?SCHOOL:{name:"Vidyaa Vikas",short:"Vidyaa Vikas",board:"",phone:"",web:"",logo:"img/logo.webp"};
const roleOfN=n=>n.byRole||(n.kind==="principal"?"Principal":n.kind==="class"?"Class in-charge":n.kind==="exam"?"Exam cell":n.kind==="director"?"Director":"School office");
const kindOfN=n=>n.kind==="director"?"director":n.kind==="principal"?"principal":n.kind==="class"?"class":"office";
const longDate=t=>new Date(t).toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"});
function dateOfN(n){
  if(n.at&&!isNaN(new Date(n.at)))return longDate(n.at);
  const s=String(n.date||"");
  if(/^today/i.test(s))return longDate(Date.now());
  if(/^yesterday/i.test(s))return longDate(Date.now()-864e5);
  return s.replace(/,?\s*\d{1,2}:\d{2}$/,"");
}
const refOfN=n=>n.ref||("VV/"+({director:"DIR",principal:"PRN",class:"CLS",office:"OFF"}[kindOfN(n)])+"/"+String(n.id||"").replace(/^N-?/,""));
/* v108: a circular from the director or the principal carries that person's saved signature (set by them or by the admin) */
const signOfN=n=>{const k=kindOfN(n);if(!n.sign&&k!=="director"&&k!=="principal")return "";const s=typeof SIGNS!=="undefined"&&(k==="director"?SIGNS.director:SIGNS.principal);const src=s?(typeof s==="string"?s:s.img||s.data||s.src||""):"";return src?`<img src="${esc(src)}" alt="Signature" class="cp-signimg">`:"";};
const paras=t=>String(t||"").split(/\n{1,}/).map(x=>x.trim()).filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join("")||"<p>&nbsp;</p>";
function paper(n,o={}){
  const s=SC(),tot=n.total||0,rd=typeof readCount==="function"?readCount(n):(n.read||0);
  return `<article class="cpaper${o.thumb?" thumb":""}${o.print?" cp-print":""}">
    <header class="cp-head"><img src="${esc(s.logo)}" alt=""><div><b>${esc(s.name)}</b><small>${esc([s.board,s.phone].filter(Boolean).join(" · "))}</small></div></header>
    <div class="cp-meta cp-meta-d"><span>Date: <b data-cp="date">${esc(dateOfN(n))}</b></span></div>
    <h2 class="cp-title">Circular</h2>
    <p class="cp-line"><span>To</span><b data-cp="aud">${esc(n.aud||"")}</b></p>
    <p class="cp-line"><span>Subject</span><b data-cp="title">${esc(n.title||"")}</b></p>
    <div class="cp-body" data-cp="body">${paras(n.body)}</div>
    ${n.attach&&!o.thumb?`<p class="cp-att">Enclosure: ${typeof fileLink==="function"?fileLink(n.attach):esc(n.attach.name||"")}</p>`:""}
    <footer class="cp-sign">${o.thumb?"":signOfN(n)}<b data-cp="by">${esc(n.by||"")}</b>${n.by===roleOfN(n)?"":`<small data-cp="role">${esc(roleOfN(n))}</small>`}</footer>
    ${o.preview?"":`<div class="cp-foot"><span>Sent by ${esc((n.ch||["App"]).join(", "))}</span><span class="cp-read"><i style="width:${tot?Math.min(100,Math.round(rd*100/tot)):0}%"></i></span><span>Read by ${rd} of ${tot}</span></div>`}
  </article>`;
}
/* class circulars (a teacher to one class) are not shown to the director */
const KINDS=[["all","All"],["director","From me"],["principal","Principal"],["office","Office"]];
if(PAGES.circulars){
  const old=PAGES.circulars.view,oldSub=PAGES.circulars.sub;
  PAGES.circulars.sub=()=>D()?"Every circular in the school, as it was printed. Write a new one and send it to staff, parents, a class or a board.":(typeof oldSub==="function"?oldSub():oldSub);
  PAGES.circulars.view=function(){
    if(!D())return old.apply(this,arguments);
    const v=tab("dcv","all");
    const tabs=subtabs("dcv",[["all","All circulars"],["new","Write a circular"]]);
    if(v==="new"){
      const draft={id:"new",title:"",body:"",aud:CIRC_AUD()[2]||"Faculty and parents",by:S.user&&S.user.n||"Director",byRole:"Director",kind:"director",at:new Date().toISOString(),ref:"VV/DIR/"+new Date().getFullYear()+"/new"};
      return tabs+`<div class="dc-write">
        <form data-form="dcSend" id="dcForm" class="formgrid card dc-form" autocomplete="off">
          <div class="field full"><label for="dc-t">Subject</label><input id="dc-t" name="title" maxlength="140" required placeholder="For example: School reopens on 2 January"></div>
          <div class="field full"><label for="dc-a">Send to</label><select id="dc-a" name="aud">${opts(CIRC_AUD(),draft.aud)}</select></div>
          <div class="field full"><label for="dc-b">Message</label><textarea id="dc-b" name="body" rows="9" required placeholder="Write the circular. Press Enter twice for a new paragraph."></textarea></div>
          <div class="field full"><span class="flabel">Send by</span><div class="checks">${["App","SMS","WhatsApp","Email"].map((c,i)=>`<label><input type="checkbox" name="ch_${c}"${i<1?" checked":""}> ${c}</label>`).join("")}</div></div>
          <div class="field full"><button class="btn primary">Send circular</button><small class="sub">It goes out at once under your name, as Director.</small></div>
        </form>
        <div class="dc-prev"><span class="flabel">How it will look</span>${paper(draft,{preview:true})}</div></div>`;
    }
    const k=KINDS.some(x=>x[0]===S.ui.dck)?S.ui.dck:"all",q=String(S.ui.dcq||"").toLowerCase().trim();
    const all=NOTICES.filter(n=>n.title&&kindOfN(n)!=="class");
    const list=all.filter(n=>(k==="all"||kindOfN(n)===k)&&(!q||(n.title+" "+n.body+" "+n.aud+" "+n.by).toLowerCase().includes(q)));
    const cnt=x=>x==="all"?all.length:all.filter(n=>kindOfN(n)===x).length;
    return tabs+`<div class="dc-bar"><div class="seg ad-seg" role="group" aria-label="From">${KINDS.map(([x,l])=>`<button class="segbtn${k===x?" on":""}" data-ui="dck:${x}" aria-pressed="${k===x}">${l} <small>${cnt(x)}</small></button>`).join("")}</div>
        <div class="field dc-q"><label for="dc-q" class="sr-only">Search circulars</label><input id="dc-q" type="search" data-set="dcq" value="${esc(S.ui.dcq||"")}" placeholder="Search circulars"></div></div>
      ${list.length?`<div class="dc-grid">${list.map(n=>`<button type="button" class="dc-open" data-act="dcOpen" data-id="${esc(n.id)}" aria-label="Open ${esc(n.title)}">${paper(n,{thumb:true})}</button>`).join("")}</div>`:card(`<div class="empty">No circulars match.</div>`)}`;
  };
}
ACT.dcOpen=d=>{const n=NOTICES.find(x=>String(x.id)===String(d.id));if(!n)return;
  openModal(()=>modalFrame(n.title,`<div class="dc-full">${paper(n,{print:true})}</div><div class="row dc-acts"><button class="btn" data-act="print">Print or save as PDF</button></div>`,{sub:"Circular · "+esc(roleOfN(n))}));};
READ_ACTS.add("dcOpen");
/* live preview while writing */
document.addEventListener("input",e=>{const f=e.target.closest&&e.target.closest("#dcForm");if(!f)return;const p=document.querySelector(".dc-prev .cpaper");if(!p)return;
  const val=nm=>(f.elements[nm]||{}).value||"";const set=(k,h)=>{const el=p.querySelector(`[data-cp="${k}"]`);if(el)el.innerHTML=h;};
  set("title",esc(val("title")));set("aud",esc(val("aud")));set("body",paras(val("body")));});
document.addEventListener("change",e=>{if(e.target&&e.target.id==="dc-a"){const p=document.querySelector(".dc-prev [data-cp=aud]");if(p)p.textContent=e.target.value;}});
FORM.dcSend=d=>{
  const title=String(d.title||"").trim(),body=String(d.body||"").trim();
  if(!title||!body){toast("Write a subject and the message");return;}
  const ch=["App","SMS","WhatsApp","Email"].filter(c=>d["ch_"+c]);if(!ch.length){toast("Choose at least one way to send");return;}
  const aud=CIRC_AUD().includes(d.aud)?d.aud:"Faculty and parents",total=typeof circTotal==="function"?circTotal(aud):0;
  const seq=NOTICES.filter(n=>n.kind==="director").length+1,at=new Date().toISOString();
  const n={id:"N-D"+Date.now().toString(36).toUpperCase(),title,body,tag:"Circular",aud,kind:"director",byRole:"Director",ch,date:"Today, "+now(),at,
    by:(S.user&&S.user.n)||"Director",read:0,total,ref:"VV/DIR/"+new Date().getFullYear()+"/"+String(seq).padStart(3,"0")};
  /* v105: signed with the director's saved signature (Director → My signature), if there is one */
  if(typeof SIGNS!=="undefined"&&SIGNS.director)n.sign={n:n.by,role:"Director",at};
  NOTICES.unshift(n);
  message(aud,title,ch.join(" + "),"notice");audit("Director sent circular to "+aud,"Open");
  S.ui.dcv="all";S.ui.dck="all";toast(`Sent to ${total} by ${ch.join(", ")}`);render(true);queueFlush();
};
DIR_FORMS.add("dcSend");
})();
