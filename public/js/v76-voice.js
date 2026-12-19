"use strict";
/* v76 · Voice notes between staff (19 Dec 2026)
   Every staff portal (director, principal, faculty, office roles) gets "Voice notes": pick a person, tap the mic,
   speak, tap stop, listen if you like, and send. The other person sees a count on "Voice notes" and a message,
   and plays it in their portal. Notes are kept on the school server (server/voice.js), never in the shared data.
   Parents and students do not have this page. */
(function(){
const VN={data:null,loading:false,sel:null,unread:0,last:0,rec:null,draft:null,sending:false,playing:null,audio:null,err:""};
window.VN=VN;
const staff=()=>!!S.role&&S.role!=="student";
const MAX=180;
const fmtDur=s=>{s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0");};
const fmtAt=t=>{const d=new Date(t),n=new Date(),tm=d.toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});
  if(d.toDateString()===n.toDateString())return tm;
  const y=new Date(n);y.setDate(n.getDate()-1);if(d.toDateString()===y.toDateString())return "Yesterday, "+tm;
  return d.toLocaleDateString("en-IN",{day:"numeric",month:"short"})+", "+tm;};
const initials=n=>String(n||"?").replace(/^(dr|mr|mrs|ms)\.?\s+/i,"").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase();
const MIC='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
const PAUSE='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5.5" width="3.6" height="13" rx="1" fill="currentColor"/><rect x="13.4" y="5.5" width="3.6" height="13" rx="1" fill="currentColor"/></svg>';
const STOP='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/></svg>';

async function load(){
  if(VN.loading||!staff())return;VN.loading=true;
  try{const j=await apiCall("GET","/api/voice");VN.data=j;VN.unread=j.unread||0;VN.err="";}
  catch(e){VN.err=e.message||"Could not load voice notes.";}
  VN.loading=false;render(true);
}
/* small check every 15 seconds for new notes */
let pollT=null;
async function poll(){
  if(!staff()||document.hidden)return;
  try{
    const j=await apiCall("GET","/api/voice/unread");
    const more=j.n>VN.unread||(j.n&&j.last>VN.last);
    const changed=j.n!==VN.unread||j.last!==VN.last;
    VN.unread=j.n;VN.last=j.last;
    if(more&&j.n)toast("New voice note"+(j.from?" from "+j.from:""));
    if(changed){if(S.page==="voice")load();else render(true);}
  }catch(e){}
}
function startPoll(){if(pollT)return;pollT=setInterval(poll,15000);setTimeout(poll,1500);}
function stopPoll(){if(pollT)clearInterval(pollT);pollT=null;VN.data=null;VN.sel=null;VN.unread=0;VN.last=0;}
/* start or stop with the login */
setInterval(()=>{if(staff())startPoll();else if(pollT)stopPoll();},2000);

function people(){
  const d=VN.data;if(!d)return [];
  const last={},cnt={};
  d.items.forEach(m=>{const o=m.from===d.me?m.to:m.from;if(!last[o]||m.at>last[o].at)last[o]=m;if(m.to===d.me&&!m.heard)cnt[o]=(cnt[o]||0)+1;});
  return d.people.map(p=>({...p,last:last[p.id]||null,unread:cnt[p.id]||0}));
}
function listHTML(){
  const q=String(S.ui.vnq||"").trim().toLowerCase();
  let ps=people();
  if(q)ps=ps.filter(p=>(p.n+" "+p.r).toLowerCase().includes(q));
  const talk=ps.filter(p=>p.last).sort((a,b)=>b.last.at-a.last.at),rest=ps.filter(p=>!p.last).sort((a,b)=>a.n.localeCompare(b.n));
  const row=p=>`<button type="button" class="vn-p" data-act="vnPick" data-id="${esc(p.id)}"${VN.sel===p.id?' aria-current="true"':""}>
      <span class="vn-av">${esc(initials(p.n))}</span>
      <span class="vn-pt"><b>${esc(p.n)}</b><small>${p.last?(p.last.from===VN.data.me?"You · ":"")+"Voice note "+fmtDur(p.last.dur)+" · "+esc(fmtAt(p.last.at)):esc(p.r)}</small></span>
      ${p.unread?`<span class="cnt">${p.unread}</span>`:""}</button>`;
  return `<div class="vn-search"><input type="search" id="ui-vnq" data-set="vnq" placeholder="Find a staff member" value="${esc(S.ui.vnq||"")}" aria-label="Find a staff member"></div>
    <div class="vn-ps">${talk.length?`<div class="vn-h">Recent</div>${talk.map(row).join("")}`:""}
    ${rest.length?`<div class="vn-h">${talk.length?"Everyone else":"All staff"}</div>${rest.map(row).join("")}`:""}
    ${!talk.length&&!rest.length?`<p class="sub" style="padding:14px">No one matches “${esc(S.ui.vnq)}”.</p>`:""}</div>`;
}
function bubble(m){
  const mine=m.from===VN.data.me,on=VN.playing===m.id;
  return `<div class="vn-m ${mine?"me":"them"}${!mine&&!m.heard?" new":""}">
    <button type="button" class="vn-play" data-act="vnPlay" data-id="${m.id}" aria-label="${on?"Pause":"Play"} voice note">${on?PAUSE:PLAY}</button>
    <div class="vn-wave"><div class="vn-bar"><i data-vprog="${m.id}"></i></div><small><span data-vtime="${m.id}">${fmtDur(m.dur)}</span> · ${esc(fmtAt(m.at))}${mine?` · ${m.heard?"Heard":"Not heard yet"}`:""}${!mine&&!m.heard?" · New":""}</small></div>
    ${mine?`<button type="button" class="vn-del" data-act="vnDel" data-id="${m.id}" aria-label="Delete this voice note" title="Delete">✕</button>`:""}
  </div>`;
}
function recorderHTML(p){
  if(VN.rec)return `<div class="vn-rec on"><span class="vn-dot" aria-hidden="true"></span><b class="vn-clock" id="vn-clock">${fmtDur((Date.now()-VN.rec.start)/1000)}</b><span class="sub">Recording… up to 3 minutes</span><div class="sp"></div>
      <button type="button" class="btn" data-act="vnCancel">Cancel</button><button type="button" class="btn primary vn-stop" data-act="vnStop">${STOP}<span>Stop</span></button></div>`;
  if(VN.draft)return `<div class="vn-rec"><button type="button" class="vn-play" data-act="vnPlay" data-id="draft" aria-label="${VN.playing==="draft"?"Pause":"Listen"}">${VN.playing==="draft"?PAUSE:PLAY}</button>
      <div class="vn-wave"><div class="vn-bar"><i data-vprog="draft"></i></div><small><span data-vtime="draft">${fmtDur(VN.draft.dur)}</span> · ready to send to ${esc(p.n)}</small></div>
      <button type="button" class="btn" data-act="vnDiscard"${VN.sending?" disabled":""}>Discard</button><button type="button" class="btn primary" data-act="vnSend"${VN.sending?" disabled":""}>${VN.sending?"Sending…":"Send"}</button></div>`;
  return `<div class="vn-rec"><button type="button" class="vn-mic" data-act="vnRec" aria-label="Record a voice note for ${esc(p.n)}">${MIC}</button><span class="sub">Tap the mic and speak. Tap stop when you finish.</span></div>`;
}
function threadHTML(){
  const p=people().find(x=>x.id===VN.sel);
  if(!p)return `<div class="vn-empty">${MIC}<b>Send a voice note</b><p class="sub">Choose a staff member on the left, tap the mic and speak. They hear it in their own portal.</p></div>`;
  const ms=VN.data.items.filter(m=>m.from===p.id||m.to===p.id).sort((a,b)=>a.at-b.at);
  return `<div class="vn-th"><button type="button" class="btn sm vn-back" data-act="vnBack" aria-label="Back to the list">←</button><span class="vn-av">${esc(initials(p.n))}</span><div style="min-width:0"><b>${esc(p.n)}</b><small>${esc(p.r)}</small></div></div>
    <div class="vn-ms" id="vn-ms">${ms.length?ms.map(bubble).join(""):`<p class="sub vn-none">No voice notes with ${esc(p.n)} yet. Record the first one below.</p>`}</div>
    ${recorderHTML(p)}`;
}
PAGES.voice={name:"Voice notes",icon:"chat",mod:"core",title:"Voice notes",sub:"Record a short voice message and send it to any staff member.",
  view(){
    if(!VN.data){if(!VN.loading)setTimeout(load,0);return VN.err?note("Voice notes could not load",esc(VN.err),"amber"):`<p class="sub">Loading voice notes…</p>`;}
    return `<div class="vn${VN.sel?" has-sel":""}"><aside class="vn-list">${listHTML()}</aside><section class="vn-thread">${threadHTML()}</section></div>`;
  }};

/* menu: every staff login gets it, after their own pages */
{const old=menu;menu=function(){const m=old.apply(this,arguments);if(staff()&&!m.some(([,ids])=>ids.includes("voice")))m.push(["Talk",["voice"]]);return m;};}
{const ob=badge;badge=function(id){if(id==="voice"){return VN.unread?`<span class="cnt">${VN.unread}</span>`:"";}return ob(id);};}
["vnPick","vnBack","vnRec","vnStop","vnCancel","vnDiscard","vnSend","vnPlay","vnDel"].forEach(a=>READ_ACTS.add(a));

/* after each render: keep the conversation scrolled to the newest note */
{const or=render;render=function(){const r=or.apply(this,arguments);if(S.page==="voice"){const box=document.getElementById("vn-ms"),k=VN.sel+"|"+(box?box.children.length:0);if(box&&VN.sk!==k){box.scrollTop=box.scrollHeight;VN.sk=k;}}return r;};}

ACT.vnPick=d=>{if(VN.rec||VN.draft){toast("Send or discard the recording first.");return;}VN.sel=d.id;stopAudio();render(true);
  const box=document.getElementById("vn-ms");if(box)box.scrollTop=box.scrollHeight;};
ACT.vnBack=()=>{if(VN.rec||VN.draft){toast("Send or discard the recording first.");return;}VN.sel=null;stopAudio();render(true);};

/* ---------- recording ---------- */
function pickType(){
  if(!window.MediaRecorder)return "";
  for(const t of["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/mp4","audio/webm"])if(MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))return t;
  return "";
}
ACT.vnRec=async()=>{
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){
    toast(window.isSecureContext?"This browser cannot record. Use Chrome, Edge or Safari.":"Recording needs the secure (https) link of the school portal.");return;}
  stopAudio();
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});}
  catch(e){toast(e&&e.name==="NotAllowedError"?"Allow the microphone for this site, then tap the mic again.":"No microphone found on this device.");return;}
  const type=pickType();let mr;
  try{mr=type?new MediaRecorder(stream,{mimeType:type,audioBitsPerSecond:32000}):new MediaRecorder(stream);}
  catch(e){stream.getTracks().forEach(t=>t.stop());toast("This browser cannot record.");return;}
  const rec={mr,stream,chunks:[],start:Date.now(),cancel:false};
  mr.ondataavailable=e=>{if(e.data&&e.data.size)rec.chunks.push(e.data);};
  mr.onstop=()=>{
    clearInterval(rec.tick);stream.getTracks().forEach(t=>t.stop());VN.rec=null;
    const dur=(Date.now()-rec.start)/1000;
    if(rec.cancel){render(true);return;}
    if(dur<0.8||!rec.chunks.length){toast("That was too short. Tap the mic and speak.");render(true);return;}
    const blob=new Blob(rec.chunks,{type:(mr.mimeType||type||"audio/webm")});
    VN.draft={blob,dur,type:blob.type,url:URL.createObjectURL(blob)};render(true);
  };
  rec.tick=setInterval(()=>{const s=(Date.now()-rec.start)/1000,c=document.getElementById("vn-clock");if(c)c.textContent=fmtDur(s);if(s>=MAX){toast("3 minutes reached. Recording stopped.");mr.stop();}},250);
  VN.rec=rec;mr.start(1000);render(true);
};
ACT.vnStop=()=>{if(VN.rec&&VN.rec.mr.state!=="inactive")VN.rec.mr.stop();};
ACT.vnCancel=()=>{if(VN.rec){VN.rec.cancel=true;if(VN.rec.mr.state!=="inactive")VN.rec.mr.stop();}};
function dropDraft(){if(VN.draft){if(VN.playing==="draft")stopAudio();URL.revokeObjectURL(VN.draft.url);VN.draft=null;}}
ACT.vnDiscard=()=>{dropDraft();render(true);};
const b64=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",")[1]||"");r.onerror=no;r.readAsDataURL(blob);});
ACT.vnSend=async()=>{
  const d=VN.draft;if(!d||VN.sending||!VN.sel)return;
  VN.sending=true;render(true);
  try{
    const j=await apiCall("POST","/api/voice",{to:VN.sel,type:d.type,dur:d.dur,data:await b64(d.blob)});
    VN.data.items.unshift(j.item);dropDraft();toast("Voice note sent");
  }catch(e){toast(e.message||"Could not send. Please try again.");}
  VN.sending=false;render(true);
  const box=document.getElementById("vn-ms");if(box)box.scrollTop=box.scrollHeight;
};
ACT.vnDel=async d=>{
  const m=VN.data&&VN.data.items.find(x=>x.id===d.id);if(!m)return;
  if(!confirmDel(d.id))return;
  try{await apiCall("POST","/api/voice/"+d.id+"/delete");VN.data.items=VN.data.items.filter(x=>x.id!==d.id);if(VN.playing===d.id)stopAudio();toast("Voice note deleted");render(true);}
  catch(e){toast(e.message);}
};
/* tap ✕ twice to delete (no browser pop-ups) */
let armed=null,armT=null;
function confirmDel(id){if(armed===id){armed=null;clearTimeout(armT);return true;}armed=id;clearTimeout(armT);armT=setTimeout(()=>{armed=null;},3000);toast("Tap ✕ again to delete this voice note");return false;}

/* ---------- playing ---------- */
function stopAudio(){if(VN.audio){VN.audio.pause();VN.audio.src="";}VN.playing=null;}
ACT.vnPlay=d=>{
  const id=d.id;
  if(VN.playing===id&&VN.audio){if(VN.audio.paused)VN.audio.play();else{VN.audio.pause();VN.playing=null;}render(true);return;}
  stopAudio();
  const a=VN.audio=VN.audio||new Audio();
  a.onended=()=>{VN.playing=null;render(true);};
  a.ontimeupdate=()=>{const pid=VN.playing;if(!pid)return;const m=pid==="draft"?VN.draft:VN.data.items.find(x=>x.id===pid);const tot=(isFinite(a.duration)&&a.duration)||(m&&m.dur)||1;
    const bar=document.querySelector(`[data-vprog="${pid}"]`);if(bar)bar.style.width=Math.min(100,a.currentTime/tot*100)+"%";
    const t=document.querySelector(`[data-vtime="${pid}"]`);if(t)t.textContent=fmtDur(a.currentTime)+" / "+fmtDur(tot);};
  a.onerror=()=>{if(VN.playing===id){toast("This voice note could not be played.");VN.playing=null;render(true);}};
  a.src=id==="draft"?VN.draft.url:"/api/voice/"+id+"/audio";
  VN.playing=id;
  a.play().catch(()=>{});
  const m=id!=="draft"&&VN.data.items.find(x=>x.id===id);
  if(m&&m.to===VN.data.me&&!m.heard){m.heard=Date.now();VN.unread=Math.max(0,VN.unread-1);}
  render(true);
};
})();
