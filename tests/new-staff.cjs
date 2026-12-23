// Admin adds a teacher with no classes; every page opens on desktop and phone. Run on a TEST server.
/* the admin adds a teacher with NO classes; that teacher opens every menu page (desktop and phone) */
const path=require("path");const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));
const W=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});
 const c0=await b.createBrowserContext(),ad=await c0.newPage();await ad.goto("http://localhost:8091/admin",{waitUntil:"load"});await ad.waitForSelector("#lu");await ad.type("#lu","EMP-200");await ad.type("#lp","office123");await ad.click("#loginBtn");await W(3000);
 const id=await ad.evaluate(async()=>{S.ui.adsNewK="teacher";ACT.adsNew();await new Promise(r=>setTimeout(r,400));const f=document.querySelector('#overlay form[data-form="adsAdd"]');
   const set=(n,v)=>{f.querySelector(`[name="${n}"]`).value=v;};set("n","No Class Yet");set("phone","9876501234");set("qual","B.Ed");set("basic","30000");f.querySelector('[name="sub_Hindi"]').click();f.requestSubmit();
   await new Promise(r=>setTimeout(r,2500));return TEACHERS.find(x=>x.n==="No Class Yet").id;});
 console.log("added",id);
 for(const mobile of [false,true]){const c=await b.createBrowserContext(),p=await c.newPage();if(mobile)await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  const errs=[];p.on("pageerror",e=>errs.push(e.message));
  await p.goto("http://localhost:8091",{waitUntil:"load"});await p.waitForSelector('[data-tab="teacher"]');await p.click('[data-tab="teacher"]');await p.type("#lu",id);await p.type("#lp","teacher123");await p.click("#loginBtn");await W(3000);
  const pages=await p.evaluate(()=>menu().flatMap(([,x])=>x).concat(["profile"]));const bad=[];
  for(const pg of pages){const n=errs.length;await p.evaluate(x=>{try{S.page=x;render();}catch(e){throw e;}},pg).catch(e=>errs.push(pg+": "+e.message));await W(150);if(errs.length>n)bad.push(pg+" → "+errs[errs.length-1].slice(0,90));}
  console.log((mobile?"phone  ":"desktop"),"pages:",pages.length,"| broken:",bad.length?bad.join(" ; "):"none");await c.close();}
 await b.close();})();
