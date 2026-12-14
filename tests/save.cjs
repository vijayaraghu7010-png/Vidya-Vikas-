// Checks that a change is saved on the server, and that the director cannot change anything.
const path=require("path");
// Run on a TEST server with a data copy, never the live one:  node tests/save.cjs http://localhost:8091
const BASE=process.argv[2]||"http://localhost:8091";
const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));
const login=async(b,tab,u,pw)=>{const c=await b.createBrowserContext(),p=await c.newPage();await p.goto(BASE,{waitUntil:"load",timeout:60000});await p.waitForSelector(`[data-tab="${tab}"]`,{timeout:60000});await p.click(`[data-tab="${tab}"]`);await p.type("#lu",u);await p.type("#lp",pw);await p.click("#loginBtn");await new Promise(r=>setTimeout(r,1500));return p;};
(async()=>{
  const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});
  const p=await login(b,"principal","principal","principal123");
  const was=await p.evaluate(()=>AUTO_RULES[0].on);
  await p.evaluate(()=>{AUTO_RULES[0].on=!AUTO_RULES[0].on;queueFlush();});await new Promise(r=>setTimeout(r,1200));
  await p.reload({waitUntil:"networkidle0"});await new Promise(r=>setTimeout(r,1200));
  const now=await p.evaluate(()=>AUTO_RULES[0].on);
  console.log("principal change saved after reload:",now!==was?"yes":"NO");
  await p.evaluate(()=>{AUTO_RULES[0].on=!AUTO_RULES[0].on;queueFlush();});await new Promise(r=>setTimeout(r,1200));
  const d=await login(b,"director","director","director123");
  const r=await d.evaluate(async()=>{const x=await fetch("/api/sync",{method:"POST",headers:{"Content-Type":"application/json","X-Requested-With":"vv"},body:JSON.stringify({changes:{MODULES:[{p:["fees"],o:"set",v:false}]}})});return x.json();});
  console.log("director write blocked:",r.rejected&&r.rejected.MODULES?"yes ("+r.rejected.MODULES+")":"NO");
  const f=await login(b,"family","ST24037","parent123");
  const leak=await f.evaluate(()=>({other:STUDENTS.find(s=>s.fam!==S.user.fam).phone===undefined,marks:Object.keys(MARKS).length,health:HEALTH.length}));
  console.log("parent sees other families' phones:",leak.other?"no":"YES","· marks records:",leak.marks,"· health records:",leak.health);
  await b.close();
})();
