/* v120 · 2 Jan 2027 (user's request): History redesigned for the admin: today's numbers, quick filters as chips, a
   14-day activity strip, and one clean timeline (grouped by day) that reads the same on a phone, tablet and computer.
   Tap any line for the details. Save the filtered list as a PDF, or as a sheet (CSV). The director keeps their own view. */
(function(){
if(!PAGES.history||typeof HIST==="undefined")return;
const prev=PAGES.history.view;
const isDir=()=>typeof isDirector==="function"&&isDirector();
const KI={change:["Change","edit","info"],login:["Login","in","mute"],failed:["Wrong password","key","bad"],blocked:["Blocked","stop","bad"]};
const ICO={edit:'<path d="M4 14.5V16h1.5l8-8L12 6.5l-8 8zM13.2 4.3l1.5-1.5 2.5 2.5-1.5 1.5z"/>',in:'<path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M12 14l4-4-4-4M16 10H8"/>',
  key:'<circle cx="7" cy="12" r="3"/><path d="M9.2 9.8 16 3M13 6l2 2M11 8l1.5 1.5"/>',stop:'<circle cx="10" cy="10" r="7"/><path d="M5 15 15 5"/>',find:'<circle cx="9" cy="9" r="5.5"/><path d="m13.2 13.2 3.8 3.8"/>'};
const ic=k=>`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]||ICO.edit}</svg>`;
const ini=n=>String(n||"?").replace(/[^A-Za-z .]/g,"").split(/[\s.]+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"·";
const dayLabel=ms=>{const d=new Date(ms),t=new Date();t.setHours(0,0,0,0);const y=new Date(t);y.setDate(t.getDate()-1);
  if(d>=t)return "Today";if(d>=y)return "Yesterday";return d.toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});};
const tm=ms=>new Date(ms).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});
PAGES.history.view=function(){
  if(isDir())return prev.apply(this,arguments);
  histLoad();
  if(!HIST.loaded)return HIST.err?note("Couldn't load the history",esc(HIST.err),"red"):`<div class="ax"><div class="ax-card"><div class="empty">Loading history…</div></div></div>`;
  const all=HIST.rows,rows=histFiltered(),today=dayKey(Date.now()),tr=all.filter(r=>dayKey(r.at)===today);
  const when=tab("hwhen","7"),kind=tab("hkind",""),moreOn=tab("hmore","0")==="1";
  const people=[...new Map(all.map(r=>[r.uid||r.name,r.name+(r.role?" · "+r.role:"")])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
  const roles=[...new Set(all.map(r=>r.role).filter(Boolean))].sort();
  const stat=(k,label,n,sub,tone)=>`<button type="button" class="hx-stat${tone?" t-"+tone:""}${kind===k&&when==="today"?" on":""}" data-act="hxStat" data-k="${k}"><span class="hx-si">${ic((KI[k]||KI.change)[1])}</span><span><small>${label}</small><b>${n}</b><em>${sub}</em></span></button>`;
  const chg=tr.filter(r=>r.kind==="change"),lg=tr.filter(r=>r.kind==="login"&&r.text==="Logged in"),fl=tr.filter(r=>r.kind==="failed"),bl=tr.filter(r=>r.kind==="blocked");
  const days=[];for(let i=13;i>=0;i--){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-i);days.push(d);}
  const per=days.map(d=>all.filter(r=>dayKey(r.at)===dayKey(d.getTime())).length),mx=Math.max(1,...per);
  const chips=(key,list,def)=>`<div class="hx-chips" role="group">${list.map(([v,l,n])=>`<button type="button" class="hx-chip${tab(key,def)===v?" on":""}" data-ui="${key}:${v}" aria-pressed="${tab(key,def)===v}">${l}${n!=null?` <small>${n}</small>`:""}</button>`).join("")}</div>`;
  const inWhen=histFilteredNoKind(),cnt=k=>inWhen.filter(r=>!k||r.kind===k).length;
  const groups=[];let cur=null;rows.slice(0,600).forEach(r=>{const k=dayKey(r.at);if(!cur||cur.k!==k){cur={k,label:dayLabel(r.at),rows:[]};groups.push(cur);}cur.rows.push(r);});
  const item=r=>{const K=KI[r.kind]||[r.kind,"edit","mute"];return `<li><button type="button" class="hx-it k-${esc(r.kind)}" data-act="histView" data-id="${r.id}">
      <span class="hx-kic" title="${K[0]}">${ic(K[1])}</span>
      <span class="hx-main"><b>${esc(r.text)}</b><span class="hx-meta"><span class="hx-av" aria-hidden="true">${esc(ini(r.name))}</span>${esc(r.name||"—")}${r.role?` · ${esc(r.role)}`:""}${r.area?`<span class="hx-area">${esc(r.area)}</span>`:""}</span></span>
      <time>${tm(r.at)}</time></button></li>`;};
  const nExtra=[tab("hwho",""),tab("hrole","")].filter(Boolean).length;
  return `<div class="ax hx">
    <section class="hx-stats">${stat("change","Changes today",chg.length,new Set(chg.map(r=>r.uid)).size+" people")}${stat("login","Logins today",lg.length,new Set(lg.map(r=>r.uid)).size+" people")}
      ${stat("failed","Wrong passwords",fl.length,"today",fl.length?"bad":"")}${stat("blocked","Blocked changes",bl.length,"refused by the rules",bl.length?"bad":"")}</section>
    <section class="ax-card hx-act"><header><h3>Activity · last 14 days</h3><span class="ax-badge">${per.reduce((a,b)=>a+b,0)} entries</span></header>
      <div class="hx-bars">${days.map((d,i)=>`<div class="hx-bar${i===13?" now":""}" title="${d.toLocaleDateString("en-IN",{day:"numeric",month:"short"})} · ${per[i]}"><i style="height:${Math.max(per[i]?6:2,Math.round(per[i]/mx*100))}%"></i><small>${d.getDate()}</small></div>`).join("")}</div></section>
    <section class="ax-card hx-tools">
      <div class="hx-search">${ic("find")}<input id="ui-hq" type="search" data-set="hq" value="${esc(tab("hq",""))}" placeholder="Search names, records or words" aria-label="Search history"></div>
      ${chips("hwhen",[["today","Today"],["1","24 hours"],["7","7 days"],["30","30 days"],["all","All"]],"7")}
      ${chips("hkind",[["","Everything",cnt("")],["change","Changes",cnt("change")],["login","Logins",cnt("login")],["failed","Wrong passwords",cnt("failed")],["blocked","Blocked",cnt("blocked")]],"")}
      <div class="hx-row"><button type="button" class="btn sm" data-ui="hmore:${moreOn?"0":"1"}">${moreOn?"Fewer filters":"Person and role"}${nExtra?" ("+nExtra+")":""}</button>
        <span class="hx-sp"></span><button class="btn sm" data-act="histReload">Refresh</button><button class="btn sm" data-act="hxPdf">PDF</button><button class="btn sm" data-act="histCsv">Sheet (CSV)</button></div>
      ${moreOn?`<div class="hx-more">${selectUI("hwho","Person",[["","Everyone"],...people],"")}${selectUI("hrole","Role",[["","All roles"],...roles.map(r=>[r,r])],"")}</div>`:""}
    </section>
    <p class="hx-count">${rows.length} entr${rows.length===1?"y":"ies"}${rows.length>600?" · showing the latest 600":""}</p>
    ${groups.length?groups.map(g=>`<section class="hx-day"><h4><span>${esc(g.label)}</span><small>${g.rows.length}</small></h4><ul class="hx-list">${g.rows.map(item).join("")}</ul></section>`).join("")
      :`<div class="ax-card"><div class="ax-empty">${ic("edit")}<b>Nothing here</b><span>${all.length?"No entries match these filters. Try “All” or clear the search.":"History is empty. New logins and changes will show here."}</span></div></div>`}
    ${HIST.more?`<div class="hx-row"><button class="btn" data-act="histMore">Load older history</button></div>`:""}
  </div>`;
};
function histFilteredNoKind(){const k=S.ui.hkind;S.ui.hkind="";try{return histFiltered();}finally{S.ui.hkind=k;}}
ACT.hxStat=d=>{const on=S.ui.hkind===d.k&&S.ui.hwhen==="today";S.ui.hwhen="today";S.ui.hkind=on?"":d.k;render(true);};
ACT.hxPdf=()=>{const rows=histFiltered().slice(0,3000);if(!rows.length){toast("Nothing to save");return;}
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Vidyaa Vikas · History</title><style>@page{size:A4;margin:12mm}html,body{background:#fff;color-scheme:light}td{background:#fff}body{font:10.5px/1.4 Inter,system-ui,sans-serif;color:#2B3320;margin:0}
    h1{font-size:17px;margin:0;color:#4F5E34}p{margin:2px 0 10px;color:#6A4F3B}table{border-collapse:collapse;width:100%}th{background:#ECE4D5;text-align:left}th,td{border:1px solid #D3C49E;padding:4px 6px;vertical-align:top}tr{page-break-inside:avoid}tbody tr:nth-child(even) td{background:#FAF7F0}</style></head><body>
    <h1>Vidyaa Vikas · History</h1><p>${rows.length} entries · printed ${esc(new Date().toLocaleString("en-IN"))}</p>
    <table><thead><tr><th>When</th><th>Who</th><th>Kind</th><th>What happened</th><th>Area</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(new Date(r.at).toLocaleString("en-IN"))}</td><td>${esc(r.name||"—")}${r.role?"<br><small>"+esc(r.role)+"</small>":""}</td><td>${esc((KI[r.kind]||[r.kind])[0])}</td><td>${esc(r.text)}</td><td>${esc(r.area||"")}</td></tr>`).join("")}</tbody></table></body></html>`;
  const f=document.createElement("iframe");f.setAttribute("aria-hidden","true");f.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";document.body.appendChild(f);
  const w=f.contentWindow;w.document.open();w.document.write(html);w.document.close();setTimeout(()=>{try{w.focus();w.print();}catch(e){}setTimeout(()=>f.remove(),60000);},300);
  toast("Choose “Save as PDF” in the print window");};
})();
