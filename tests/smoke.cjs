// Logs in as each role, opens every menu page, and reports page errors.
const path=require("path");
const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));
// Run on a TEST server:  node tests/smoke.cjs http://localhost:8091
const BASE=process.argv[2]||"http://localhost:8091";
// a 4th item "refused" means the login must be turned away (EMP-215: the accountant portal was removed in v52)
const LOGINS=[["director","director","vvm1234"],["principal","principal","vvm1234"],["teacher","EMP-104","vvm1234"],["teacher","EMP-131","vvm1234"],["teacher","EMP-109","vvm1234"],["teacher","EMP-181","vvm1234"],["office","EMP-225","vvm1234"],["office","EMP-215","vvm1234","refused"],["office","EMP-235","vvm1234"],["family","ST24037","vvm1234"],["family","ST24082","vvm1234"]];
(async()=>{
  const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});
  let bad=0;
  for(const [tab,user,pw,expect] of LOGINS){
    const ctx=await b.createBrowserContext();const p=await ctx.newPage();const errs=[];
    p.on("pageerror",e=>errs.push(e.message));p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});p.on("response",r=>{if(r.status()>=400)errs.push(r.status()+" "+r.url());});
    await p.goto(BASE+(tab==="examcell"?"/examcell":""),{waitUntil:"load",timeout:60000});
    if(tab!=="examcell"){await p.waitForSelector(`[data-tab="${tab}"]`,{timeout:30000});await p.click(`[data-tab="${tab}"]`);}await p.waitForSelector("#lu",{timeout:30000});await p.type("#lu",user);await p.type("#lp",pw);
    await Promise.all([p.click("#loginBtn"),new Promise(r=>setTimeout(r,1500))]);
    /* first login with the shared first password: set a test password on "Set your own password", then go on */
    if(await p.$('form[data-form="pwForce"]')){await p.type("#pf-c",pw);await p.type("#pf-n","smoke-test-pw1");await p.type("#pf-r","smoke-test-pw1");
      await Promise.all([p.click('form[data-form="pwForce"] button[type="submit"]'),new Promise(r=>setTimeout(r,1500))]);}
    const ok=await p.$(".shell, .rail, nav");
    if(expect==="refused"){
      const said=await p.evaluate(()=>document.body.innerText).catch(()=>"");
      const right=!ok&&/portal has been removed/i.test(said);
      console.log(`${user.padEnd(10)} login:${right?"refused (expected)":ok?"FAILED: got in, should be refused":"FAILED: refused without the removed-portal message"}`);
      if(!right)bad++;
      await ctx.close();continue;
    }
    const pages=await p.$$eval("nav [data-go]",l=>[...new Set(l.map(x=>x.dataset.go))]).catch(()=>[]);
    const failed=[];
    for(const id of pages){const before=errs.length;await p.evaluate(i=>{S.page=i;render();},id).catch(e=>errs.push(id+": "+e.message));await new Promise(r=>setTimeout(r,120));if(errs.length>before)failed.push(id);}
    console.log(`${user.padEnd(10)} login:${ok?"ok":"FAILED"} pages:${pages.length} errors:${errs.length}${failed.length?" in "+failed.join(","):""}`);
    errs.slice(0,4).forEach(e=>console.log("   ",e.slice(0,200)));
    if(!ok||errs.length)bad++;
    await ctx.close();
  }
  console.log(bad?bad+" FAILED":"ALL PASS");
  await b.close();process.exit(bad?1:0);
})();
