/* v118 · 2 Jan 2027 (user's request): the admin has one "Clear all history" button on the History page. It clears the
   History page (admin and director), the Activity monitor's latest actions (principal and director) and the list of
   phone notifications sent. The server keeps one backup of each first. Only the admin sees the button. */
(function(){
if(!PAGES.history)return;
const isAdm=()=>S.role==="office"&&typeof roleKey==="function"&&roleKey()==="admin";
const old=PAGES.history.view;
PAGES.history.view=function(){const h=old.apply(this,arguments);if(!isAdm())return h;
  return h+`<section class="hc-bar"><div class="grow"><b>Clear all history</b><small>Empties the History page, the Activity monitor's latest actions and the list of phone notifications sent, for the admin, principal and director. A backup is kept for 30 days.</small></div><button type="button" class="btn danger" data-act="histClear">Clear all history</button></section>`;};
ACT.histClear=()=>{if(!isAdm())return;openModal(()=>modalFrame("Clear all history?",
  `<p>This removes, for everyone:</p><ul class="hc-list"><li>the <b>History</b> page: every login and change (admin and director)</li><li>the <b>Activity monitor</b>'s latest actions (principal and director)</li><li>the list of <b>phone notifications sent</b></li></ul>
   <p class="sub">A single backup copy is kept on the server, and the next clear replaces it. One line saying you cleared the history stays in History.</p>
   <div class="field"><label for="hc-sure">Type <b>CLEAR</b> to confirm</label><input id="hc-sure" autocomplete="off" spellcheck="false"></div>`,
  {actions:`<button type="button" class="btn" data-act="closeModal">Cancel</button><button type="button" class="btn danger" data-act="histClearGo">Clear all history</button>`}));};
ACT.histClearGo=async()=>{if(!isAdm())return;const el=document.getElementById("hc-sure");
  if(!el||el.value.trim().toUpperCase()!=="CLEAR"){toast("Type CLEAR to confirm");if(el)el.focus();return;}
  const btn=document.querySelector('[data-act="histClearGo"]');if(btn){btn.disabled=true;btn.textContent="Clearing…";}
  try{const r=await apiCall("POST","/api/admin/history/clear",{sure:"CLEAR"});
    if(Array.isArray(AUDIT))AUDIT.length=0;if(typeof PS!=="undefined"&&PS)PS.data=null;
    Object.assign(HIST,{rows:[],loaded:false,rev:-1,at:0});closeModal();
    toast("History cleared: "+r.history+" history rows, "+r.activity+" activity rows, "+r.notifications+" notifications");
    if(typeof loadState==="function")await loadState();await histLoad(true);render(true);}
  catch(e){if(btn){btn.disabled=false;btn.textContent="Clear all history";}toast(e.message||"Couldn't clear the history");}};
})();
