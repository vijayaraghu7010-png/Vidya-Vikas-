/* vvchart · small chart kit for the ERP (v50). Plain HTML and SVG, no library, works offline.
   Colours come from CSS variables (--vz1…--vz4, --vz-bad) so light and dark mode each get their own steps.
   Every chart: hover/tap tooltip (data-tip), direct labels on the marks that matter, and a "See as a table" view. */
(function(){
const E=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>+v||0;
const tableOf=(head,rows)=>`<details class="vz-tbl"><summary>See as a table</summary><table><thead><tr>${head.map((h,i)=>`<th${i?' class="num"':""}>${E(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td${i?' class="num"':""}>${E(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></details>`;
const COL=i=>`var(--vz${(i%4)+1})`;
let HN=0;

/* vertical bars · items [{k,v,tip?,bad?,hi?}] */
function bars(items,o={}){
  const f=o.fmt||(x=>x),max=Math.max(1,...items.map(i=>num(i.v))),last=items.length-1,h=o.h||170;
  const show=(it,i)=>o.labels!=="none"&&(o.labels==="all"||it.hi||num(it.v)===max||(o.labels!=="max"&&i===last));
  return `<div class="vz vz-bars" style="--h:${h}px" role="img" aria-label="${E(o.label||"")}: ${E(items.map(i=>i.k+" "+f(i.v)).join(", "))}">
    <div class="vz-plot">${items.map((it,i)=>`<div class="vz-b${it.bad?" bad":""}${it.hi||i===last&&o.hiLast?" hi":""}" tabindex="0" data-tip="${E(it.tip||it.k+" · "+f(it.v))}">
      <span class="vz-v">${show(it,i)&&num(it.v)?E(o.short?o.short(it.v):f(it.v)):""}</span><i style="height:${num(it.v)?Math.max(2,num(it.v)/max*100):0}%"></i></div>`).join("")}</div>
    <div class="vz-x">${items.map((it,i)=>`<span>${items.length>16&&(last-i)%2?"":E(it.k)}</span>`).join("")}</div></div>
    ${o.table===false?"":tableOf([o.kLabel||"",o.vLabel||"Value"],items.map(i=>[i.k,f(i.v)]))}`;
}
/* ranked horizontal bars · items [{k,v,sub?,bad?,max?,txt?}] */
function hbars(items,o={}){
  const f=o.fmt||(x=>x),max=o.max||Math.max(1,...items.map(i=>num(i.v)));
  return `<div class="vz vz-h" role="list" aria-label="${E(o.label||"")}">${items.map(it=>`<div class="vz-hr${it.bad?" bad":""}" role="listitem" tabindex="0" data-tip="${E(it.tip||it.k+" · "+(it.txt||f(it.v)))}">
      <span class="vz-hk">${E(it.k)}${it.sub?`<small>${E(it.sub)}</small>`:""}</span><span class="vz-ht"><i style="width:${Math.max(1,Math.min(100,num(it.v)/(it.max||max)*100))}%"></i></span><b>${E(it.txt||f(it.v))}</b></div>`).join("")}</div>
    ${o.table===false?"":tableOf([o.kLabel||"",o.vLabel||"Value"],items.map(i=>[i.k,i.txt||f(i.v)]))}`;
}
/* donut · parts [{k,v,c?}] (at most 4 colours + "bad") */
function donut(parts,o={}){
  const f=o.fmt||(x=>x),tot=parts.reduce((a,p)=>a+num(p.v),0),R=42,C=2*Math.PI*R,gap=parts.filter(p=>num(p.v)).length>1?1.6:0;let acc=0;
  const hid="vzh"+(++HN);
  const segs=parts.map((p,i)=>{const len=tot?num(p.v)/tot*C:0,da=`stroke-dasharray="${Math.max(0,len-gap)} ${C}" stroke-dashoffset="${-acc}"`,bad=String(p.c||"").includes("vz-bad");
    const s=`<circle r="${R}" cx="50" cy="50" fill="none" stroke="${p.c||COL(i)}" stroke-width="13" ${da} data-tip="${E(p.k+" · "+f(p.v)+" · "+(tot?Math.round(num(p.v)/tot*100):0)+"%")}" tabindex="0"/>${bad?`<circle r="${R}" cx="50" cy="50" fill="none" stroke="url(#${hid})" stroke-width="13" ${da} pointer-events="none"/>`:""}`;acc+=len;return len?s:"";}).join("");
  return `<div class="vz vz-donut"><svg viewBox="0 0 100 100" role="img" aria-label="${E(o.label||"")}: ${E(parts.map(p=>p.k+" "+f(p.v)).join(", "))}"><defs><pattern id="${hid}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" class="vz-hatch"/></pattern></defs><g transform="rotate(-90 50 50)"><circle r="${R}" cx="50" cy="50" fill="none" class="vz-ring" stroke-width="13"/>${segs}</g>
      <text x="50" y="${o.sub?48:54}" text-anchor="middle" class="vz-c1">${E(o.center!=null?o.center:f(tot))}</text>${o.sub?`<text x="50" y="62" text-anchor="middle" class="vz-c2">${E(o.sub)}</text>`:""}</svg>
    <ul class="vz-leg">${parts.map((p,i)=>`<li><i class="${String(p.c||"").includes("vz-bad")?"bad":""}" style="background-color:${p.c||COL(i)}"></i><span>${E(p.k)}</span><b>${E(f(p.v))}</b><small>${tot?Math.round(num(p.v)/tot*100):0}%</small></li>`).join("")}</ul></div>`;
}
/* trend line · pts [{k,v}] */
function line(pts,o={}){
  const f=o.fmt||(x=>x),W=600,H=o.h||160,P={l:8,r:8,t:18,b:22},vals=pts.map(p=>num(p.v));
  let lo=o.min!=null?o.min:Math.min(...vals),hi=o.max!=null?o.max:Math.max(...vals);if(hi===lo){hi+=1;lo-=1;}
  const x=i=>P.l+(pts.length<2?0.5:i/(pts.length-1))*(W-P.l-P.r),y=v=>P.t+(1-(v-lo)/(hi-lo))*(H-P.t-P.b);
  const d=pts.map((p,i)=>(i?"L":"M")+x(i).toFixed(1)+" "+y(num(p.v)).toFixed(1)).join(" ");
  const area=d+` L${x(pts.length-1).toFixed(1)} ${H-P.b} L${x(0).toFixed(1)} ${H-P.b} Z`,last=pts.length-1;
  const every=Math.ceil(pts.length/7);
  return `<div class="vz vz-line"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${E(o.label||"")}: ${E(pts.map(p=>p.k+" "+f(p.v)).join(", "))}">
      ${[0,0.5,1].map(t=>`<line x1="${P.l}" x2="${W-P.r}" y1="${(P.t+t*(H-P.t-P.b)).toFixed(1)}" y2="${(P.t+t*(H-P.t-P.b)).toFixed(1)}" class="vz-grid"/>`).join("")}
      <path d="${area}" class="vz-area"/><path d="${d}" class="vz-ln" vector-effect="non-scaling-stroke"/></svg>
    <div class="vz-pts">${pts.map((p,i)=>`<span class="vz-pt${i===last?" last":""}" style="left:${(x(i)/W*100).toFixed(2)}%;top:${(y(num(p.v))/H*100).toFixed(2)}%" tabindex="0" data-tip="${E(p.k+" · "+f(p.v))}">${i===last?`<em>${E(f(p.v))}</em>`:""}</span>`).join("")}</div>
    <div class="vz-lx">${pts.map((p,i)=>`<span style="left:${(x(i)/W*100).toFixed(2)}%">${i%every===0||i===last?E(p.k):""}</span>`).join("")}</div></div>
    ${o.table===false?"":tableOf([o.kLabel||"",o.vLabel||"Value"],pts.map(p=>[p.k,f(p.v)]))}`;
}
/* one bar split into parts · parts [{k,v,c?}] */
function split(parts,o={}){
  const f=o.fmt||(x=>x),tot=parts.reduce((a,p)=>a+num(p.v),0)||1;
  return `<div class="vz vz-split"><div class="vz-sb" role="img" aria-label="${E(o.label||"")}: ${E(parts.map(p=>p.k+" "+f(p.v)).join(", "))}">${parts.map((p,i)=>num(p.v)?`<i class="${String(p.c||"").includes("vz-bad")?"bad":""}" style="flex:${num(p.v)};background-color:${p.c||COL(i)}" tabindex="0" data-tip="${E(p.k+" · "+f(p.v)+" · "+Math.round(num(p.v)/tot*100)+"%")}"></i>`:"").join("")}</div>
    <ul class="vz-leg row">${parts.map((p,i)=>`<li><i class="${String(p.c||"").includes("vz-bad")?"bad":""}" style="background-color:${p.c||COL(i)}"></i><span>${E(p.k)}</span><b>${E(f(p.v))}</b></li>`).join("")}</ul></div>`;
}
/* tooltip: one floating box for every [data-tip] */
let tip=null;
function show(el,ev){if(!tip){tip=document.createElement("div");tip.className="vz-tip";tip.setAttribute("role","tooltip");document.body.appendChild(tip);}
  tip.textContent=el.getAttribute("data-tip");tip.style.display="block";
  const r=el.getBoundingClientRect(),x=ev&&ev.clientX!=null&&ev.type!=="focusin"?ev.clientX:r.left+r.width/2,y=ev&&ev.clientY!=null&&ev.type!=="focusin"?ev.clientY:r.top;
  const w=tip.offsetWidth,hh=tip.offsetHeight;tip.style.left=Math.max(6,Math.min(innerWidth-w-6,x-w/2))+"px";tip.style.top=Math.max(6,y-hh-12)+"px";}
const hide=()=>{if(tip)tip.style.display="none";};
document.addEventListener("mouseover",e=>{const el=e.target.closest&&e.target.closest(".vz [data-tip]");if(el)show(el,e);else hide();});
document.addEventListener("mousemove",e=>{const el=e.target.closest&&e.target.closest(".vz [data-tip]");if(el)show(el,e);});
document.addEventListener("focusin",e=>{const el=e.target.closest&&e.target.closest(".vz [data-tip]");if(el)show(el,e);else hide();});
document.addEventListener("touchstart",e=>{const el=e.target.closest&&e.target.closest(".vz [data-tip]");if(el)show(el,e.touches[0]);else hide();},{passive:true});
document.addEventListener("scroll",hide,true);
window.VZ={bars,hbars,donut,line,split,table:tableOf};
})();
