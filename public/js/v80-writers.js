"use strict";
/* v80 · Admin → "Paper writing": the free services that write question papers (21 Dec 2026)
   The admin pastes a free key for each service; the server switches between them by itself when one is busy,
   at its limit or failing, and uses several at once to write faster. Keys stay on the server and are never shown again.
   Teachers see no service names (user's request); only the admin sees them here, to add the keys. */
(function(){
const ADM=()=>S.role==="office"&&S.okey==="admin";
const HELP={
  gemini:["aistudio.google.com/apikey","Sign in with a Google account → Create API key."],
  groq:["console.groq.com/keys","Sign up free → API Keys → Create API Key. Very fast."],
  cerebras:["cloud.cerebras.ai","Sign up free → API Keys → copy the key. Very fast."],
  openrouter:["openrouter.ai/keys","Sign up free → Keys → Create Key. Only its free models are used."],
  mistral:["console.mistral.ai/api-keys","Sign up free (Experiment plan) → API Keys → Create new key."]};
const W={list:null,host:"",busy:{},msg:{}};
async function load(){try{const j=await apiCall("GET","/api/admin/writers");W.list=j.list;W.host=j.host;}catch(e){W.err=e.message;}render(true);}
const ago=t=>{if(!t)return "";const s=Math.round((Date.now()-t)/1000);return s<60?s+" s ago":s<3600?Math.round(s/60)+" min ago":Math.round(s/3600)+" h ago";};
PAGES.adwriters={name:"Paper writing",icon:"doc",mod:"core",title:"Paper writing services",sub:"Free services that write question papers. Add more than one: when one is busy or at its daily limit, the next takes over by itself.",
  view(){
    if(!W.list){if(!W.loading){W.loading=true;setTimeout(()=>load().finally(()=>{W.loading=false;}),0);}return W.err?note("Could not load",esc(W.err),"amber"):`<p class="sub">Loading…</p>`;}
    const on=W.list.filter(x=>x.hasKey),work=on.filter(x=>!x.resting);
    const head=`<div class="wr-sum"><div><b>${work.length}</b><span>working now</span></div><div><b>${on.length}</b><span>with a key</span></div><div><b>${W.list.length}</b><span>services</span></div>
      <p>${on.length?on.length===1?"Only one service has a key. Add another free one, so papers are still written when it is busy.":"Papers are shared between these services, and one takes over when another is busy.":"No service has a key yet, so teachers can't generate papers. Add at least one key below (two or more is better)."}</p></div>`;
    const cards=W.list.map(x=>{const h=HELP[x.id]||["",""],bad=x.resting&&/^(401|403)\b/.test(x.last||""),mins=x.resting>=90?Math.round(x.resting/60)+" min":x.resting+" s";
      const st=!x.hasKey?["No key","mute"]:bad?["Key not accepted · paste it again","bad"]:x.resting?["Resting "+mins+" (limit or busy)","warn"]:["Working","ok"];
      return `<section class="wr-card${x.hasKey?" on":""}"><header><b>${esc(x.name)}</b><span class="wr-st ${st[1]}">${st[0]}</span></header>
        <p class="sub">${esc(h[1])} <a href="https://${h[0]}" target="_blank" rel="noopener">${esc(h[0])}</a></p>
        ${x.hasKey?`<div class="wr-facts"><span>Key: ${esc(x.keyFrom)}</span>${x.ok?`<span>${x.ok} answered</span>`:""}${x.ms?`<span>about ${(x.ms/1000).toFixed(1)} s each</span>`:""}${x.models&&x.models.length?`<span>${esc(x.models[0])}</span>`:""}${x.last&&x.lastAt?`<span class="wr-err">Last problem ${ago(x.lastAt)}: ${esc(String(x.last).slice(0,80))}</span>`:""}</div>`:""}
        ${W.msg[x.id]?`<p class="wr-msg ${W.msg[x.id].ok?"ok":"bad"}">${esc(W.msg[x.id].msg)}</p>`:""}
        <form data-form="wrSave" class="wr-form"><input type="hidden" name="id" value="${x.id}">
          <input type="password" name="key" autocomplete="off" placeholder="${x.hasKey?"Paste a new key to replace it":"Paste the key here"}" aria-label="Key for ${esc(x.name)}">
          <button class="btn primary"${W.busy[x.id]?" disabled":""}>${W.busy[x.id]?"Checking…":"Save"}</button>
          ${x.hasKey?`<button type="button" class="btn" data-act="wrTest" data-id="${x.id}"${W.busy[x.id]?" disabled":""}>Test</button>${x.keyFrom==="typed in"?`<button type="button" class="btn" data-act="wrDel" data-id="${x.id}">Remove</button>`:""}`:""}
        </form></section>`;}).join("");
    return head+(W.host==="vercel"?note("Online demo","On the online demo, keys typed here are lost when the server restarts. Add them in the hosting settings instead (GEMINI_API_KEY, GROQ_API_KEY, CEREBRAS_API_KEY, OPENROUTER_API_KEY, MISTRAL_API_KEY).","amber"):"")+`<div class="wr-grid">${cards}</div>`;
  }};
FORM.wrSave=async d=>{if(!ADM())return;const key=String(d.key||"").trim();if(!key){toast("Paste the key first");return;}
  W.busy[d.id]=true;render(true);
  try{const j=await apiCall("POST","/api/admin/writers",{id:d.id,key});W.list=j.list;W.msg[d.id]=j.test||{ok:true,msg:"Saved"};toast(j.test&&j.test.ok?"Key saved · working":"Key saved, but the test failed");}
  catch(e){W.msg[d.id]={ok:false,msg:e.message};}
  W.busy[d.id]=false;render(true);};
ACT.wrTest=async d=>{W.busy[d.id]=true;render(true);
  try{const j=await apiCall("POST","/api/admin/writers",{id:d.id,test:1});W.list=j.list;W.msg[d.id]=j.test;}catch(e){W.msg[d.id]={ok:false,msg:e.message};}
  W.busy[d.id]=false;render(true);};
ACT.wrDel=async d=>{try{const j=await apiCall("POST","/api/admin/writers",{id:d.id,key:""});W.list=j.list;W.msg[d.id]={ok:true,msg:"Key removed"};render(true);}catch(e){toast(e.message);}};
if(OFFICE_ROLES.admin){const g=OFFICE_ROLES.admin.menu[0][1];if(!g.includes("adwriters")){const i=g.indexOf("adsms");g.splice(i<0?g.length:i+1,0,"adwriters");}}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.adwriters="Writing";
/* refresh the status while the page is open */
setInterval(()=>{if(ADM()&&S.page==="adwriters"&&!S.overlay&&!document.hidden){const a=document.activeElement;if(!(a&&a.matches&&a.matches("input")))load();}},15000);
})();
