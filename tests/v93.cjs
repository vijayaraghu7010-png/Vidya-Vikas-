const path=require("path");const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));const W=ms=>new Promise(r=>setTimeout(r,ms));
const SP=process.argv[2]||require("os").tmpdir();let fails=0;const ok=(c,m)=>{console.log((c?"ok   ":"FAIL ")+m);if(!c)fails++;};
(async()=>{const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});const p=await b.newPage();await p.setViewport({width:1366,height:900});
 const errs=[];p.on("pageerror",e=>errs.push(e.message));
 await p.goto("http://localhost:8091",{waitUntil:"load"});await p.click('[data-tab="principal"]');await p.type("#lu","principal");await p.type("#lp","principal123");await p.click("#loginBtn");await W(3500);
 const go=async pg=>{await p.evaluate(pg=>{S.page=pg;S.overlay=null;render();},pg);await W(600);};
 // 1 absent list
 await go("home");
 const btn=await p.$('[data-ui^="datc:"]');ok(!!btn,"attendance has an Absent list button");
 if(btn){await btn.click();await W(500);
  const r=await p.evaluate(()=>({modal:!!document.querySelector(".modal .ab-list, .modal .ab-row")||/Absent today/.test((document.querySelector(".modal")||{}).textContent||""),card:/Absent today/.test(document.querySelector("main,#main,.main")?.textContent||"")&&!document.querySelector(".modal"),rows:document.querySelectorAll(".ab-row").length}));
  ok(r.modal&&r.rows>0,"Absent list opens a pop-up with "+r.rows+" students");
  await p.screenshot({path:SP+"/s1-absent.png"});
  await p.evaluate(()=>document.querySelector('.modal [data-act="closeModal"]').click());await W(300);
  ok(!(await p.evaluate(()=>/Absent today ·/.test(document.body.innerText))),"no Absent-today card left on the page after closing");}
 await go("home");const hb=await p.$('[data-ui^="datc:"]');if(hb){await hb.click();await W(400);ok(await p.evaluate(()=>!!document.querySelector(".ab-row")||/No one is absent/.test(document.body.innerText)),"home page Absent list also opens the pop-up");await p.evaluate(()=>closeModal());}
 // 2 analytics: board, no semester
 await go("pana");
 const a=await p.evaluate(()=>({sem:/semester/i.test(document.querySelector("main")?.innerText||document.body.innerText),board:!!document.querySelector("#pa-b"),bopts:[...document.querySelectorAll("#pa-b option")].map(o=>o.textContent)}));
 ok(!a.sem,"no semester anywhere on Performance analytics");ok(a.board,"Board filter present: "+a.bopts.join(", "));
 await p.select("#pa-b","CBSE");await W(700);
 const cb=await p.evaluate(()=>({v:document.querySelector("#pa-b").value,cls:[...document.querySelectorAll("#pa-c option")].map(o=>o.value).filter(Boolean)}));cb.all=await p.evaluate(c=>c.every(x=>boardOf(x)==="CBSE"),cb.cls);
 ok(cb.v==="CBSE"&&cb.cls.length&&cb.all,"CBSE filter keeps only CBSE classes ("+cb.cls.length+")");
 await p.screenshot({path:SP+"/s2-pana.png"});await p.select("#pa-b","");
 // 3 admissions list + details
 await go("admissions");
 const ad=await p.evaluate(()=>({rows:document.querySelectorAll(".na-row").length,cards:document.querySelectorAll(".v62-stu").length,btn:document.querySelectorAll('.na-row [data-act="stuPop"]').length}));
 ok(ad.rows>0&&ad.cards===0&&ad.btn===ad.rows,"admissions shows a name list of "+ad.rows+" with Details buttons");
 await p.screenshot({path:SP+"/s3-adm.png"});
 await p.evaluate(()=>document.querySelector('.na-row [data-act="stuPop"]').click());await W(500);
 const det=await p.evaluate(()=>({secs:[...document.querySelectorAll(".modal .sd-sec h3")].map(x=>x.textContent),n:document.querySelectorAll(".modal .sd-sec dd").length,aad:/\d{12}/.test(document.querySelector(".modal")?.innerText||"")}));
 ok(det.secs.length>=3&&det.n>10,"Details pop-up shows "+det.n+" fields in "+det.secs.join(", "));ok(!det.aad,"Aadhaar is masked in the pop-up");
 await p.screenshot({path:SP+"/s4-detail.png"});await p.evaluate(()=>closeModal());
 // 5 teaching plan maker
 await go("syllabus");await p.evaluate(()=>{S.ui.syt="plans";S.ui.lpC="9-A";S.ui.lpS="Mathematics";render();});await W(700);
 const lp=await p.evaluate(()=>({maker:!!document.querySelector(".lpm-pick"),rows:document.querySelectorAll(".lpm-row:not(.done)").length,save:!!document.querySelector('[data-act="lpmSave"]')}));
 ok(lp.maker&&lp.rows>0&&lp.save,"teaching plan maker shows "+lp.rows+" periods for 9-A Mathematics");
 await p.evaluate(()=>document.querySelector('[data-act="lpmSpread"]').click());await W(300);
 await p.evaluate(()=>{const t=document.querySelector(".lpm-topic");t.value="Test topic v93";});
 await p.screenshot({path:SP+"/s5-plan.png",fullPage:false});
 await p.evaluate(()=>document.querySelector('[data-act="lpmSave"]').click());await W(2500);
 const sv=await p.evaluate(()=>{const L=Object.values(LESSON_PLANS).filter(x=>x.cls==="9-A"&&x.sub==="Mathematics"&&x.setBy==="principal");return {n:L.length,topic:L.some(x=>x.topic==="Test topic v93"),by:[...new Set(L.map(x=>x.by))]};});
 ok(sv.n===lp.rows&&sv.topic,"saved "+sv.n+" plans for teacher "+sv.by);
 // reload and check they stuck on the server
 await p.reload({waitUntil:"load"});await W(3500);
 const kept=await p.evaluate(()=>Object.values(LESSON_PLANS).filter(x=>x.cls==="9-A"&&x.sub==="Mathematics"&&x.setBy==="principal").length);ok(kept===sv.n,"plans kept on the server after reload ("+kept+")");
 // 6 staff: no training tab
 await go("staff");ok(!(await p.evaluate(()=>/Training hours/i.test(document.body.innerText))),"no Training hours tab on Staff");
 await p.screenshot({path:SP+"/s6-staff.png"});
 // teacher sees plan
 const ctx=await b.createBrowserContext();const tp=await ctx.newPage();await tp.setViewport({width:1366,height:900});tp.on("pageerror",e=>errs.push("T:"+e.message));
 const tid=sv.by[0];await tp.goto("http://localhost:8091",{waitUntil:"load"});
 console.log("teacher of 9-A maths:",tid);
 if(tid==="EMP-104"){await tp.click('[data-tab="teacher"]');await tp.type("#lu","EMP-104");await tp.type("#lp","teacher123");await tp.click("#loginBtn");await W(3500);
  const seen=await tp.evaluate(()=>Object.values(LESSON_PLANS).filter(x=>x.cls==="9-A"&&x.setBy==="principal"&&x.topic==="Test topic v93").length);ok(seen===1,"the teacher receives the principal's plan");
  await tp.evaluate(()=>{S.page="tleave";render();});await W(600);ok(!(await tp.evaluate(()=>/Training hours/i.test(document.body.innerText))),"no training hours on the teacher's permission page");}
 ok(!errs.length,"no page errors "+JSON.stringify(errs));
 console.log(fails?fails+" FAILED":"ALL PASS");await b.close();})();
