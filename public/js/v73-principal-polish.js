/* v73 · Principal portal: a calmer, high-level look (18 Dec 2026, user's request)
   - body.prin marks the principal's screens; the look lives in app.css ("v73").
   - Decisions: every button of a request sits together on the right ("See" moves next to Approve). */
(function(){
const isP=()=>S.role==="principal";
function tidy(){
  document.body.classList.toggle("prin",isP());
  if(!isP())return;
  document.querySelectorAll(".pc-dec").forEach(a=>{const act=a.querySelector(".pc-dec-a");if(!act)return;
    a.querySelectorAll(".pc-dec-d .btn").forEach(b=>{if(/^see$/i.test(b.textContent.trim()))b.textContent="See papers";b.classList.add("pp-see");act.insertBefore(b,act.firstChild);});});
}
{const r0=render;render=function(){const out=r0.apply(this,arguments);try{tidy();}catch(e){}return out;};}
})();
