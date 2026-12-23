// Admin swaps EMP-104 from Maths to Tamil with classes; the teacher portal follows. Run on a TEST server: node tests/staff-edit.cjs
const path=require("path");const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));
const W=ms=>new Promise(r=>setTimeout(r,ms));const ID="EMP-104";let fails=0;const ok=(n,c,d)=>{console.log((c?"PASS ":"FAIL ")+n+(d!==undefined?" · "+JSON.stringify(d).slice(0,200):""));if(!c)fails++;};
async function login(b,tab,u,pw,pth=""){const c=await b.createBrowserContext(),p=await c.newPage();await p.setViewport({width:1280,height:900});p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));
 await p.goto("http://localhost:8091"+pth,{waitUntil:"load"});await p.waitForSelector("#lu",{timeout:60000});if(!pth){await p.waitForSelector(`[data-tab="${tab}"]`);await p.click(`[data-tab="${tab}"]`);}await p.type("#lu",u);await p.type("#lp",pw);await p.click("#loginBtn");await W(3000);return p;}
const pairs=(p,id)=>p.evaluate(id=>CLASSES.flatMap(c=>SUBJECTS[c].filter(s=>teacherFor(c,s)===id).map(s=>c+"|"+s)),id);
(async()=>{const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});
 const t=await login(b,"teacher",ID,"teacher123");const was=await pairs(t,ID);console.log("teacher before:",was.join(" "));
 const ad=await login(b,"admin","EMP-200","office123","/admin");
 await ad.evaluate(id=>{S.page="adstaff";render();ACT.adsEdit({id});},ID);await W(600);
 const shown=await ad.evaluate(()=>{const f=document.querySelector('#overlay form[data-form="adsSave"]');const g=f.querySelector('.sf-cgrp[data-sub="Mathematics"]');return {mathsShown:g&&!g.hidden,ticked:[...g.querySelectorAll("input:checked")].map(x=>x.name.slice(4))};});
 ok("edit form shows this teacher's Maths classes ticked",shown.mathsShown&&shown.ticked.length===was.length,shown.ticked);
 await ad.click('#overlay input[name="sub_Mathematics"]');await ad.click('#overlay input[name="sub_Tamil"]');await W(300);
 const tam=await ad.evaluate(()=>{const g=document.querySelector('#overlay .sf-cgrp[data-sub="Tamil"]');return g&&!g.hidden?[...g.querySelectorAll("input")].map(x=>x.name.slice(4)):null;});
 ok("Tamil's classes appear when Tamil is ticked",tam&&tam.length>0,tam);
 for(const k of tam)await ad.click(`#overlay input[name="cls_${k}"]`);
 await ad.evaluate(()=>document.querySelector('#overlay form[data-form="adsSave"]').requestSubmit());await W(3000);
 const blocked=await ad.evaluate(async()=>{const r=await apiCall("GET","/api/history?limit=10");return r.rows.filter(x=>x.kind==="blocked").map(x=>x.text);});
 ok("server accepted the change (nothing blocked)",!blocked.length,blocked);
 await W(5000);const now=await pairs(t,ID);
 ok("teacher's portal now: Tamil classes only",now.length&&now.every(k=>k.endsWith("|Tamil")),now);
 const moved=await ad.evaluate(w=>w.map(k=>{const[c,s]=k.split("|");const id=teacherFor(c,s);return k+"→"+((TEACHERS.find(x=>x.id===id)||{}).id);}),was);
 ok("old Maths classes went to other Maths teachers",moved.every(m=>!m.endsWith(ID)),moved);
 await t.evaluate(()=>{S.page="tqpaper";render();});await W(600);
 const qp=await t.evaluate(()=>[...document.querySelectorAll("select option")].map(o=>o.textContent).filter(x=>/Tamil|Mathematics/.test(x)));
 ok("question paper page offers Tamil, not Maths",qp.some(x=>/Tamil/.test(x))&&!qp.some(x=>/Mathematics/.test(x)),qp);
 await t.reload({waitUntil:"load"});await W(4000);ok("after reload too",(await pairs(t,ID)).every(k=>k.endsWith("|Tamil")));
 ok("no page errors",![...t.errs,...ad.errs].length,[...t.errs,...ad.errs]);
 console.log(fails?fails+" FAILED":"ALL PASS");await b.close();})();
