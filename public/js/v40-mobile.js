/* v40 · Phone layout helpers (screens up to 760 px wide)
   - Weekly timetable grids show one day at a time, with day buttons on top (today first).
   - The whole-school timetable (classes x periods) becomes one card per class, each period labelled.
   Runs after every render; nothing changes on laptops. */
(function(){
const PHONE=()=>window.innerWidth<=760;
const dayNow=()=>{const d=S.ui.ttDay;return DAYS.includes(d)?d:(DAYS.includes(TODAY.day)?TODAY.day:DAYS[0]);};
function weekGrids(){
  document.querySelectorAll("#root .ttwrap .ttg").forEach(g=>{
    const wrap=g.parentElement;if(!PHONE()){wrap.classList.remove("mday");return;}
    const kids=[...g.children],n=DAYS.length,d=DAYS.indexOf(dayNow());
    /* the grid is: one empty corner + a heading per day, then per period: a label + a cell per day; a break line spans the row */
    let col=0;kids.forEach((el,i)=>{
      if(el.classList.contains("brk")){el.dataset.col="all";col=0;return;}
      el.dataset.col=String(col);col=(col+1)%(n+1);});
    kids.forEach(el=>{const c=el.dataset.col;el.classList.toggle("mhide",c!=="all"&&c!=="0"&&+c-1!==d);});
    wrap.classList.add("mday");
    if(!wrap.previousElementSibling||!wrap.previousElementSibling.classList.contains("mdays")){
      const bar=document.createElement("div");bar.className="mdays";bar.setAttribute("role","group");bar.setAttribute("aria-label","Day");
      bar.innerHTML=DAYS.map(x=>`<button type="button" data-mday="${x}" aria-pressed="${x===DAYS[d]}">${x}${x===TODAY.day?" ·&nbsp;today":""}</button>`).join("");
      wrap.parentElement.insertBefore(bar,wrap);}
  });
}
function schoolTables(){
  document.querySelectorAll("#root table.ttm").forEach(t=>{
    const heads=[...t.querySelectorAll("thead th")].map(th=>(th.childNodes[0]&&th.childNodes[0].textContent||th.textContent).trim());
    t.querySelectorAll("tbody tr").forEach(tr=>[...tr.children].forEach((td,i)=>{if(i&&!td.dataset.p)td.dataset.p=heads[i]||"";}));
    t.classList.toggle("mcards",window.innerWidth<=1100);
  });
}
/* tablets and laptops: a table drops its fixed minimum width and wraps its text when that lets it fit the screen.
   Very wide sheets (more than 9 columns, timetables) keep scrolling sideways with the first column pinned. */
function fitTables(){
  const W=window.innerWidth;
  document.querySelectorAll("#root .tablewrap > table").forEach(t=>{
    if(t.classList.contains("stack")&&W<=760)return;
    if(t.dataset.minw===undefined)t.dataset.minw=t.style.minWidth||"";
    const cols=(t.tHead&&t.tHead.rows[0]?t.tHead.rows[0].cells.length:0);
    /* 18 Dec 2026: no sideways scrolling in any table — every table fits the screen above phone width */
    const wide=!!t.closest(".sp-print");
    if(W>760&&!wide){t.style.minWidth="0";t.classList.add("fit");t.classList.toggle("fit-many",cols>7);}
    else{t.style.minWidth=t.dataset.minw;t.classList.remove("fit");}
  });
}
function fix(){try{weekGrids();schoolTables();fitTables();}catch(e){}}
{const old=render;render=function(...a){const r=old.apply(this,a);fix();return r;};}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-mday]");if(!b)return;S.ui.ttDay=b.dataset.mday;
  document.querySelectorAll(".mdays [data-mday]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.mday===S.ui.ttDay)));weekGrids();});
let rt;window.addEventListener("resize",()=>{clearTimeout(rt);rt=setTimeout(fix,150);});
setTimeout(fix,0);
})();
