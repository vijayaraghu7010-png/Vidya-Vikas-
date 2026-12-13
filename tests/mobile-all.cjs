// Phone check: every login, every page and sub-tab at 390 px wide. Reports anything wider than the screen.
// node tests/mobile.cjs http://localhost:8091 [shotsDir]
const path=require("path");
const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));
const BASE=process.argv[2]||"http://localhost:8091",SHOTS=process.argv[3]||"";
const LOGINS=[["director","director","director123"],["principal","principal","principal123"],["teacher","EMP-104","teacher123"],["teacher","EMP-131","teacher123"],["teacher","EMP-109","teacher123"],["teacher","EMP-181","teacher123"],["teacher","EMP-279","teacher123"],
 ["examcell","EMP-220","office123"],["office","EMP-210","office123"],["office","EMP-215","office123"],["office","EMP-225","office123"],["office","EMP-235","office123"],["office","EMP-240","office123"],["office","EMP-255","office123"],["office","EMP-260","office123"],["admin","EMP-200","office123"],
 ["family","ST24037","parent123"],["family","ST24082","student123"]];
const WIDTHS=(process.argv[4]||"360,390").split(",").map(Number);
(async()=>{
  const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});
  let bad=0,total=0;
  for(const W of WIDTHS)for(const [tab,user,pw] of LOGINS){
    const ctx=await b.createBrowserContext();const p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));
    await p.setViewport({width:W,height:844,isMobile:true,hasTouch:true});
    await p.goto(BASE+(tab==="examcell"?"/examcell":tab==="admin"?"/admin":""),{waitUntil:"load",timeout:60000});await new Promise(r=>setTimeout(r,400));
    await p.evaluate(t=>{const x=document.querySelector(`[data-tab="${t}"]`);if(x)x.click();},tab);await p.type("#lu",user);await p.type("#lp",pw);await p.evaluate(()=>document.querySelector("#loginBtn").click());await new Promise(r=>setTimeout(r,1600));
    const pages=await p.evaluate(()=>menu().flatMap(([,ids])=>ids));
    for(const id of pages){
      await p.evaluate(i=>{S.ui={};S.page=i;render();},id);await new Promise(r=>setTimeout(r,80));
      const tabs=await p.evaluate(()=>{const l=[...document.querySelectorAll("#root .pad .subtabs [data-ui], #root .pad .seg [data-ui], #root .pad .ad-seg [data-ui]")].map(x=>x.dataset.ui);const by={};l.forEach(u=>{const k=u.split(":")[0];(by[k]=by[k]||[]).push(u);});return Object.values(by).flatMap(v=>v.slice(1));});
      for(const t of [null,...tabs]){
        if(t)await p.evaluate(u=>{const i=u.indexOf(":");S.ui[u.slice(0,i)]=u.slice(i+1);render();},t);
        await new Promise(r=>setTimeout(r,60));total++;
        const res=await p.evaluate(W=>{
          const scrollable=el=>{for(let e=el.parentElement;e&&e!==document.body;e=e.parentElement){const s=getComputedStyle(e);if(/(auto|scroll)/.test(s.overflowX)&&e.scrollWidth>e.clientWidth+1&&e.getBoundingClientRect().right<=W+1)return true;}return false;};
          const out=[];const seen=new Set();
          document.querySelectorAll("#root *").forEach(el=>{
            const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
            if(r.right>W+1||r.left<-1){if(scrollable(el))return;
              let a=el;while(a.parentElement&&a.parentElement.id!=="root"){const pr=a.parentElement.getBoundingClientRect();if(pr.right>W+1||pr.left<-1)a=a.parentElement;else break;}
              if(seen.has(a))return;seen.add(a);
              out.push((a.tagName.toLowerCase()+(a.className&&typeof a.className==="string"?"."+a.className.trim().split(/\s+/).join("."):""))+" w="+Math.round(a.getBoundingClientRect().width)+" "+(a.textContent||"").trim().slice(0,40).replace(/\s+/g," "));}
          });
          const doc=document.scrollingElement.scrollWidth;
          [...document.querySelectorAll("#root .pad *")].filter(e=>{const s=getComputedStyle(e);return /(auto|scroll)/.test(s.overflowX)&&e.scrollWidth>e.clientWidth+4&&!e.matches(".subtabs,.seg,.board-sw *,.daychips,.kids,.win-track")&&!e.closest(".tt-grid,.ttgrid")}).forEach(e=>out.push("SIDEWAYS "+e.tagName.toLowerCase()+"."+String(e.className).split(" ").join(".")+" "+e.clientWidth+"/"+e.scrollWidth+" "+(e.querySelector("th,h2,b")||e).textContent.trim().slice(0,30)));
          return {doc,out:out.slice(0,4)};
        },W);
        if(res.doc>W+1||res.out.length){bad++;console.log(`${W} ${user.padEnd(9)} ${id}${t?" ["+t+"]":""} doc=${res.doc}`);res.out.forEach(o=>console.log("     ",o));
          if(SHOTS)await p.screenshot({path:path.join(SHOTS,(user+"-"+id+(t?"-"+t.replace(/[^\w]/g,"_"):"")+".png")),fullPage:false});}
      }
    }
    if(errs.length){bad++;console.log(user,"page errors:",errs.slice(0,3).join(" | "));}
    await ctx.close();
  }
  console.log(`checked ${total} screens · ${bad} with problems`);
  await b.close();process.exit(bad?1:0);
})();
