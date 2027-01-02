/* v110 · Phone app feel like a Flutter (Material 3) app (26 Dec 2026, user's request)
   Phones and small tablets only (up to 900 px); laptops are not changed.
   - App bar: back arrow when you came from another page, the page name appears in the bar as you scroll.
   - Pages slide in (forward from the right, back from the left).
   - Ink ripple on every button, chip, card and tab you tap.
   - Bottom sheets can be dragged down to close; a grab handle shows they can.
   - The phone's back button closes a sheet or the menu, then goes back a page.
   - Swipe from the left edge to open the menu, swipe left to close it.
   - Messages appear as snackbars above the bottom bar. */
(function(){
const PHONE=()=>window.matchMedia("(max-width:900px)").matches;
const reduce=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const stack=[];let dir="",last=null,lastRole=null;

/* ---------- page history: tabs and menu are top level, a link inside a page goes deeper ---------- */
let viaTop=false;
document.addEventListener("click",e=>{const g=e.target.closest&&e.target.closest("[data-go]");viaTop=!!(g&&g.closest(".mtabs,.rail .nav"));},true);
{const og=go;go=function(id){
  if(S.role&&id!==S.page){if(viaTop){stack.length=0;dir="fade";}else{stack.push(S.page);if(stack.length>30)stack.shift();dir="fwd";}}
  viaTop=false;return og.apply(this,arguments);};}
function back(){const p=stack.pop();if(!p)return false;dir="back";S.page=p;S.overlay=null;S.navOpen=false;render();const w=document.getElementById("work");if(w)w.scrollTop=0;return true;}
ACT.flBack=()=>{back();};

/* ---------- after every draw ---------- */
{const or=render;render=function(){const r=or.apply(this,arguments);try{after();}catch(e){console.error(e);}return r;};}
function after(){
  if(!S.role){stack.length=0;last=null;lastRole=null;return;}
  if(lastRole!==S.role+"|"+((S.user||{}).id||"")){stack.length=0;lastRole=S.role+"|"+((S.user||{}).id||"");}
  const rail=document.querySelector(".app>.rail");
  if(rail&&!rail.querySelector(".fl-bar")){
    const page=PAGES[S.page]||{},t=typeof page.title==="function"?page.title():(page.title||page.name||"");
    const bar=document.createElement("div");bar.className="fl-bar";
    bar.innerHTML=(stack.length?`<button type="button" class="fl-back" data-act="flBack" aria-label="Back to ${esc((PAGES[stack[stack.length-1]]||{}).name||"previous page")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 4.5 8 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`:"")+`<span class="fl-title">${esc(t)}</span>`;
    rail.insertBefore(bar,rail.querySelector(".mtheme")||null);
    rail.classList.toggle("fl-deep",!!stack.length);
  }
  /* page change: slide */
  if(S.page!==last){const pad=document.querySelector("#work .pad"),top=document.querySelector("#work .topbar");
    if(PHONE()&&!reduce()&&last&&dir){[pad,top].forEach(el=>{if(!el)return;el.classList.remove("fl-in-fwd","fl-in-back","fl-in-fade");void el.offsetWidth;el.classList.add("fl-in-"+dir);});}
    last=S.page;dir="";}
  /* app bar: show the page name once the big title scrolls away */
  const w=document.getElementById("work");
  if(w&&!w.dataset.fl){w.dataset.fl="1";const onS=()=>{const app=w.closest(".app");if(app)app.classList.toggle("fl-scrolled",w.scrollTop>56);};w.addEventListener("scroll",onS,{passive:true});onS();}
  /* sheets: a grab handle */
  const m=document.querySelector("#overlay .modal,#overlay .drawer");if(m&&!m.querySelector(".fl-grab")){const g=document.createElement("div");g.className="fl-grab";g.setAttribute("aria-hidden","true");m.prepend(g);}
  guard();
}

/* ---------- ink ripple ---------- */
const RIP="button,.btn,[data-go],[data-act],.qpchip,.segbtn,.iv-room,.iv-opt,.card[data-go],a[href]";
document.addEventListener("pointerdown",e=>{
  if(!PHONE()||reduce()||e.button>0)return;const el=e.target.closest&&e.target.closest(RIP);if(!el||el.disabled||el.closest(".fl-noink"))return;
  if(el.matches("input,select,textarea"))return;
  const r=el.getBoundingClientRect();if(r.width<8||r.height<8)return;
  const cs=getComputedStyle(el);if(cs.position==="static")el.style.position="relative";
  let wrap=el.querySelector(":scope>.fl-ink");if(!wrap){wrap=document.createElement("span");wrap.className="fl-ink";wrap.setAttribute("aria-hidden","true");el.appendChild(wrap);}
  const d=Math.hypot(Math.max(e.clientX-r.left,r.right-e.clientX),Math.max(e.clientY-r.top,r.bottom-e.clientY))*2;
  const s=document.createElement("i");s.style.cssText=`width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;wrap.appendChild(s);
  const done=()=>{s.classList.add("out");setTimeout(()=>s.remove(),420);};
  const up=()=>{done();window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up);};
  window.addEventListener("pointerup",up);window.addEventListener("pointercancel",up);
},{passive:true});

/* ---------- swipe: edge opens the menu, left closes it; drag a sheet down to close ---------- */
let tx=null,ty=0,tt=0,sheet=null,sy=0;
document.addEventListener("touchstart",e=>{if(!PHONE()||!S.role)return;const t=e.touches[0];
  const m=e.target.closest&&e.target.closest("#overlay .modal,#overlay .drawer");
  if(m&&(m.scrollTop<=0||e.target.closest(".fl-grab,.mhd"))){sheet=m;sy=t.clientY;tt=Date.now();return;}
  if(S.overlay)return;
  if(t.clientX<22&&!S.navOpen){tx=t.clientX;ty=t.clientY;tt=Date.now();}
  else if(S.navOpen&&e.target.closest(".rail,.mscrim")){tx=t.clientX;ty=t.clientY;tt=-Date.now();}
},{passive:true});
document.addEventListener("touchmove",e=>{const t=e.touches[0];
  if(sheet){const dy=t.clientY-sy;if(dy>0){sheet.style.transform=`translateY(${dy}px)`;sheet.style.transition="none";}return;}
},{passive:true});
document.addEventListener("touchend",e=>{const t=e.changedTouches[0];
  if(sheet){const dy=t.clientY-sy,fast=dy>40&&Date.now()-tt<250,m=sheet;sheet=null;
    if(dy>110||fast){m.style.transition="transform .18s ease-in";m.style.transform="translateY(110%)";setTimeout(()=>{if(S.overlay)closeModal();},170);}
    else{m.style.transition="transform .2s ease-out";m.style.transform="";}return;}
  if(tx==null)return;const dx=t.clientX-tx,dy=Math.abs(t.clientY-ty);
  if(tt>0&&dx>60&&dy<50&&!S.navOpen)ACT.mnav();
  else if(tt<0&&dx<-60&&dy<50&&S.navOpen)ACT.mnav();
  tx=null;
},{passive:true});

/* ---------- the phone's back button ---------- */
const canBack=()=>!!(S.role&&(S.mustPw||S.overlay||S.navOpen||stack.length));
function guard(){if(!PHONE())return;if(canBack()&&!(history.state&&history.state.fl)){try{history.pushState({fl:1},"");}catch(e){}}}
window.addEventListener("popstate",()=>{if(!PHONE()||!S.role)return;
  /* on "Set your own password", back goes to the login page (signs out) instead of closing the app */
  if(S.mustPw){ACT.logout();return;}
  if(S.overlay){closeModal();}else if(S.navOpen){S.navOpen=false;render(true);}else back();
  guard();});

/* ---------- snackbars ---------- */
{const ot=toast;toast=function(m){const r=ot.apply(this,arguments);const t=document.querySelector(".toast");if(t&&PHONE())t.classList.add("fl-snack");return r;};}
})();
