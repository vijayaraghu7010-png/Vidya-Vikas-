/* v72 · Faculty "Other works": a clean work board (18 Dec 2026, user's request)
   Summary, filter chips, one card per work with status, due badge, progress steps,
   a drop-or-choose upload box, the principal's comments and the sent report. Saving still uses FORM.owReport. */
(function(){
if(!PAGES.tworks)return;
const ST=w=>w.status==="closed"?"done":w.status==="submitted"?"sent":"todo";
const dleft=w=>{try{return typeof daysFrom==="function"?daysFrom(w.due):null;}catch(e){return null;}};
const dueBadge=w=>{if(w.status==="closed")return `<span class="ow-due ok">Done</span>`;if(w.status==="submitted")return `<span class="ow-due info">With the principal</span>`;
  const d=dleft(w);if(d==null)return `<span class="ow-due">Due ${esc(w.due)}</span>`;
  return d<0?`<span class="ow-due bad">${-d} day${d===-1?"":"s"} overdue</span>`:d===0?`<span class="ow-due warn">Due today</span>`:`<span class="ow-due${d<=2?" warn":""}">Due in ${d} day${d===1?"":"s"}</span>`;};
const steps=w=>{const at=w.status==="closed"?3:w.status==="submitted"?2:1;
  return `<ol class="ow-steps">${["Allotted","Working","Report sent","Closed"].map((t,i)=>`<li class="${i<at?"done":i===at?"now":""}"><i></i><span>${t}</span></li>`).join("")}</ol>`;};
const size=n=>!n?"":n>1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB";
const fileChip=(name,id,sz)=>{const ext=(String(name).split(".").pop()||"file").slice(0,4).toUpperCase();
  const inner=`<span class="ow-ext">${esc(ext)}</span><span class="ow-fn"><b>${esc(name)}</b>${sz?`<small>${size(sz)}</small>`:""}</span>`;
  return id?`<a class="ow-file" href="/api/file/${esc(id)}" target="_blank" rel="noopener">${inner}</a>`:`<span class="ow-file">${inner}</span>`;};

PAGES.tworks.title="Other works";
PAGES.tworks.sub="Work given by the principal. Send your report from here; it goes straight to the principal.";
PAGES.tworks.view=function(){
  const all=OTHER_WORKS.filter(w=>w.to===me().id);
  if(!all.length)return `<div class="ow-empty"><div class="ow-ill" aria-hidden="true">✓</div><b>No other works right now</b><p>When the principal gives you a work, it appears here with its due date.</p></div>`;
  const cnt={todo:all.filter(w=>ST(w)==="todo").length,sent:all.filter(w=>ST(w)==="sent").length,done:all.filter(w=>ST(w)==="done").length};
  const late=all.filter(w=>ST(w)==="todo"&&(dleft(w)||0)<0).length;
  const f=["todo","sent","done"].includes(S.ui.owF)?S.ui.owF:"all";
  const order={todo:0,sent:1,done:2};
  const list=all.filter(w=>f==="all"||ST(w)===f).sort((a,b)=>order[ST(a)]-order[ST(b)]||(dleft(a)??99)-(dleft(b)??99));
  return `<div class="ow">
    <div class="ow-sum">${[["todo","To do",cnt.todo,""],["sent","With the principal",cnt.sent,""],["done","Done",cnt.done,""],["late","Overdue",late,late?"bad":""]].map(([k,l,n,t])=>`<div class="ow-k ${t}"><b>${n}</b><span>${l}</span></div>`).join("")}</div>
    <div class="ow-chips" role="group" aria-label="Show">${[["all","All",all.length],["todo","To do",cnt.todo],["sent","Sent",cnt.sent],["done","Done",cnt.done]].map(([k,l,n])=>`<button type="button" data-ui="owF:${k}" aria-pressed="${f===k}">${l} <b>${n}</b></button>`).join("")}</div>
    ${list.length?list.map(w=>{const st=ST(w),open=["in progress","returned","allotted"].includes(w.status);
      return `<article class="ow-card s-${st}${w.status==="returned"?" s-ret":""}">
        <header class="ow-h"><div class="ow-t"><h3>${esc(w.title)}</h3>${pill(...(OW_STATUS[w.status]||[w.status,"mute"]))}</div>${dueBadge(w)}</header>
        <div class="ow-meta"><span>From the principal</span><span>Given ${esc(w.allotted||"—")}</span><span>Due ${esc(w.due||"—")}</span></div>
        ${w.details?`<p class="ow-d">${esc(w.details)}</p>`:""}
        ${w.attach?`<div class="ow-att"><span>Attached by the principal</span>${fileChip(w.attach.name||"Attachment",w.attach.id,w.attach.size)}</div>`:""}
        ${steps(w)}
        ${w.comments?`<div class="ow-com ${w.status==="closed"?"ok":"warn"}"><b>${w.status==="returned"?"The principal asked for changes":"Principal's comments"}</b><p>${esc(w.comments)}</p></div>`:""}
        ${w.report?`<div class="ow-rep"><span>Your report · sent ${esc(w.report.at||"")}</span>${fileChip(w.report.name,w.report.file,w.report.size)}${w.report.notes?`<p>${esc(w.report.notes)}</p>`:""}</div>`:""}
        ${open?`<form data-form="owReport" class="ow-form"><input type="hidden" name="id" value="${w.id}">
          <label class="ow-drop" data-ow-drop="${w.id}"><input type="file" name="file" required class="vh" data-ow-file="${w.id}">
            <span class="ow-dz" aria-hidden="true">⇪</span><span class="ow-dt"><b data-ow-name="${w.id}">${w.status==="returned"?"Choose the corrected report":"Choose your report"}</b><small data-ow-hint="${w.id}">or drop the file here · PDF, Word, Excel or a photo</small></span></label>
          <div class="field"><label for="n-${w.id}">Note for the principal <small>(optional)</small></label><textarea id="n-${w.id}" name="notes" rows="2" maxlength="300" placeholder="e.g. Script ready; the order of events is on page 2"></textarea></div>
          <div class="ow-send"><button class="btn primary">${w.status==="returned"?"Send again to the principal":"Send to the principal"}</button></div></form>`:""}
      </article>`;}).join(""):`<div class="ow-empty sm"><b>Nothing here</b><p>Choose another filter.</p></div>`}
  </div>`;
};
/* show the chosen file's name without redrawing the page (a redraw would clear the file box) */
const showFile=(id,file)=>{const n=document.querySelector(`[data-ow-name="${id}"]`),h=document.querySelector(`[data-ow-hint="${id}"]`),box=document.querySelector(`[data-ow-drop="${id}"]`);
  if(!n)return;if(file){n.textContent=file.name;h.textContent=size(file.size)+" · ready to send";box.classList.add("has");}};
document.addEventListener("change",e=>{const el=e.target;if(el&&el.dataset&&el.dataset.owFile)showFile(el.dataset.owFile,el.files&&el.files[0]);},true);
["dragover","dragenter"].forEach(ev=>document.addEventListener(ev,e=>{const b=e.target.closest&&e.target.closest("[data-ow-drop]");if(b){e.preventDefault();b.classList.add("over");}}));
["dragleave","drop"].forEach(ev=>document.addEventListener(ev,e=>{const b=e.target.closest&&e.target.closest("[data-ow-drop]");if(b)b.classList.remove("over");}));
document.addEventListener("drop",e=>{const b=e.target.closest&&e.target.closest("[data-ow-drop]");if(!b)return;e.preventDefault();
  const fl=e.dataTransfer&&e.dataTransfer.files;if(!fl||!fl.length)return;const inp=b.querySelector("input[type=file]");try{inp.files=fl;}catch(_){}showFile(b.dataset.owDrop,fl[0]);});
})();
