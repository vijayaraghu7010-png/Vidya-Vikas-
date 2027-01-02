/* v56 · Student search
   - A class in-charge finds a student by name, EMIS number, roll or admission number and filters by group
     and by marks. Every detail comes from the admission form; a row opens the full record.
   - Student promotion was removed (2 Jan 2027, user's request). */
(function(){
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const P=()=>roleKey()==="principal"||roleKey()==="admin",EXC=()=>roleKey()==="exam",FR=()=>["front","hr"].includes(roleKey());
const VP=()=>window.vvPlace||{};
const nrm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim();
const gName=k=>((Object.values(GROUPS).flat().find(x=>x[0]===k))||[k,k])[1];
const gradeOf=c=>String(c).split("-")[0],boardOfC=c=>BOARDS[c]==="CBSE"?"CBSE":"Matric",bNm=b=>b==="CBSE"?"CBSE":"State Board";
const glabel=g=>g==="UKG"?"UKG":"Class "+g;
const prev500=s=>s.prevMarks==null?null:Math.round(s.prevMarks*500/(s.prevMax||500));
/* this year's result: the average of every exam that has marks */
function yearPct(s){const v=EXAMS.map(e=>{try{return MARKS[s.id]&&MARKS[s.id][e.id]?examPct(s,e.id):null;}catch(_){return null;}}).filter(x=>x!=null);
  return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length*10)/10:null;}

/* ---------- search ---------- */
const BANDS=[["","All marks"],["450","450 and above"],["400","400 – 449"],["350","350 – 399"],["300","300 – 349"],["0","Below 300"],["none","Not entered"]];
function inBand(s,b){if(!b)return true;const v=prev500(s);if(b==="none")return v==null;if(v==null)return false;
  const lo=+b,hi={450:9999,400:449,350:399,300:349,0:299}[b];return v>=lo&&v<=hi;}
function finder(list,key){
  const q=nrm(S.ui[key+"Q"]),g=S.ui[key+"G"]||"",b=S.ui[key+"M"]||"",sen=list.some(s=>SENIOR(s.cls));
  const hit=s=>{if(!q)return true;if(/^\d{1,3}$/.test(q)&&+q===+s.roll)return true;return nrm(s.name+" "+s.id+" "+(s.emis||"")+" "+(s.father||"")+" "+(s.mother||"")).includes(q);};
  const rows=list.filter(s=>hit(s)&&(!g||s.group===g)&&inBand(s,b)).sort((x,y)=>x.cls.localeCompare(y.cls)||x.roll-y.roll);
  const groups=[...new Set(list.map(s=>s.group).filter(Boolean))];
  const any=q||g||b;
  return `<div class="fd" role="search">
    <div class="field fd-q"><label for="${key}-q">Search</label><input id="${key}-q" type="search" placeholder="Name, EMIS number, roll or admission no." value="${esc(S.ui[key+"Q"]||"")}" data-set="${key}Q" autocomplete="off"></div>
    ${sen&&groups.length?`<div class="field"><label for="${key}-g">Group</label><select id="${key}-g" data-set="${key}G">${opts([["","All groups"],...groups.map(k=>[k,gName(k)])],g)}</select></div>`:""}
    <div class="field"><label for="${key}-m">Previous class marks (out of 500)</label><select id="${key}-m" data-set="${key}M">${opts(BANDS,b)}</select></div>
    <div class="fd-n"><b>${rows.length}</b> of ${list.length} student${list.length===1?"":"s"}${any?` <button type="button" class="btn sm" data-act="fdClear" data-k="${key}">Clear</button>`:""}</div></div>
    ${rows.length?table(["#Roll","Student",...(sen?["Group"]:[]),"#Previous marks","#This year","Parent","Phone"],rows.map(s=>{const y=yearPct(s),p=prev500(s);
      return `<tr data-student="${s.id}" tabindex="0" title="Open the full record"><td class="num">${s.roll}</td>
      <td><div class="cell"><span class="av">${ini(s.name)}</span><div><b>${esc(s.name)}</b>${(s.admno||s.emis)?`<div class="sub mono">${esc(s.admno||"")}${s.emis?((s.admno?" · ":"")+"EMIS "+esc(s.emis)):""}</div>`:""}</div></div></td>
      ${sen?`<td>${esc(s.group?gName(s.group):"—")}</td>`:""}<td class="num">${p==null?"—":p}</td><td class="num">${y==null?"—":y+"%"}</td>
      <td>${esc(s.father&&s.father!=="—"?s.father:s.mother||"—")}</td><td class="mono">${esc(s.phone||"—")}</td></tr>`;}),760)
      :`<p class="sub fd-none">No student matches. <button type="button" class="btn sm" data-act="fdClear" data-k="${key}">Clear the search</button></p>`}
    <p class="sub fd-tip">Press a student to see every detail from the admission form.</p>`;
}
ACT.fdClear=d=>{const k=d.k;S.ui[k+"Q"]="";S.ui[k+"G"]="";S.ui[k+"M"]="";render(true);};
window.vvFinder=finder;
/* My class: the search replaces the plain list */
{const ov=PAGES.tclass&&PAGES.tclass.view;
  if(ov)PAGES.tclass.view=function(){const h=ov.apply(this,arguments);
    if(!["teacher","principal"].includes(roleKey())||!me()||!me().ct||(S.ui.tctab&&S.ui.tctab!=="list"))return h;
    const list=STUDENTS.filter(s=>s.cls===me().ct),plain=studentTable(STUDENTS.filter(s=>s.cls===me().ct),false);
    return h.includes(plain)?h.replace(plain,finder(list,"ctf")):h+finder(list,"ctf");};}

})();
