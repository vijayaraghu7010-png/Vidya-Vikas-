// Screenshots of key screens in light and dark mode, on a TEST server: node tests/shots.cjs <out-dir> http://localhost:8091
const path=require("path");
const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));
const out=process.argv[2]||".";const W=+(process.argv[3]||1360),H=+(process.argv[4]||860);const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});
  const p=await b.newPage();await p.setViewport({width:W,height:H});
  await p.goto(process.argv[3]||"http://localhost:8091",{waitUntil:"networkidle0"});await wait(400);
  await p.screenshot({path:path.join(out,"1-login.png")});
  await p.click('[data-tab="principal"]');await p.type("#lu","principal");await p.type("#lp","principal123");await p.click("#loginBtn");await wait(1500);
  await p.screenshot({path:path.join(out,"2-dashboard.png")});
  await p.evaluate(()=>{S.page="fees";S.ui.ftab="arrears";render();});await wait(300);await p.screenshot({path:path.join(out,"3-fees.png")});
  await p.evaluate(()=>{S.page="attendance";render();});await wait(300);await p.screenshot({path:path.join(out,"4-attendance.png")});
  await p.evaluate(()=>{document.documentElement.setAttribute("data-theme","dark");S.page="dash";render();});await wait(300);await p.screenshot({path:path.join(out,"5-dark.png")});
  await p.evaluate(()=>{S.page="transacc";render();});await wait(300);await p.screenshot({path:path.join(out,"6-dark-transport.png")});
  await b.close();
})();
