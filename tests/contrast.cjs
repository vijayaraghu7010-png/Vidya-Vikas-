// Readability check on phones: every login, page and sub-tab (and the open menu), light and dark.
// Flags text whose contrast with its background is below WCAG AA (4.5, or 3 for large text).
// node tests/contrast.cjs http://localhost:8091
const path=require("path");
const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));
const BASE=process.argv[2]||"http://localhost:8091";
const LOGINS=[["director","director","director123"],["principal","principal","principal123"],["teacher","EMP-104","teacher123"],["teacher","EMP-131","teacher123"],["teacher","EMP-109","teacher123"],["teacher","EMP-181","teacher123"],["examcell","EMP-220","office123"],["office","EMP-225","office123"],["office","EMP-215","office123"],["office","EMP-235","office123"],["family","ST24037","parent123"],["family","ST24082","student123"]];
const CHECK=()=>{
  const parse=c=>{const m=c.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1};};
  const blend=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
  const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);};
  const bgOf=el=>{const stack=[];for(let e=el;e;e=e.parentElement){const s=getComputedStyle(e);if(s.backgroundImage&&s.backgroundImage!=="none"&&!/gradient/.test(s.backgroundImage))return null;const c=parse(s.backgroundColor);if(c&&c.a>0){stack.push(c);if(c.a>=1)break;}}
    let b={r:255,g:255,b:255,a:1};for(let i=stack.length-1;i>=0;i--)b=blend(stack[i],b);return b;};
  const out=[];const seen=new Set();
  const W=innerWidth,H=innerHeight*6;
  document.querySelectorAll("#root *, #overlay *").forEach(el=>{
    const own=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim().length>1);if(!own)return;
    const s=getComputedStyle(el);if(s.visibility==="hidden"||+s.opacity<0.2)return;
    const r=el.getBoundingClientRect();if(!r.width||!r.height||r.right<0||r.left>W||r.bottom<0||r.top>H)return;
    if(el.closest("svg,.qpaper,.cert,.map,canvas,[aria-hidden=true],input,select,textarea,option,.ttm,.chart"))return;
    let op=1;for(let e=el;e;e=e.parentElement)op*=+getComputedStyle(e).opacity;if(op<0.5)return;
    const fg=parse(s.color);const bg=bgOf(el);if(!fg||!bg)return;
    const f=blend(fg,bg);const L1=lum(f),L2=lum(bg);const cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
    const size=parseFloat(s.fontSize),bold=+s.fontWeight>=600;const need=(size>=24||(size>=18.6&&bold))?3:4.5;
    if(cr<need-0.05){const sel=el.tagName.toLowerCase()+(typeof el.className==="string"&&el.className?"."+el.className.trim().split(/\s+/).slice(0,2).join("."):"")+" in "+(el.parentElement?el.parentElement.tagName.toLowerCase()+(typeof el.parentElement.className==="string"&&el.parentElement.className?"."+el.parentElement.className.trim().split(/\s+/)[0]:""):"");
      const key=sel+s.color+cr.toFixed(1);if(seen.has(key))return;seen.add(key);
      out.push({sel,cr:+cr.toFixed(2),fg:s.color,bg:"rgb("+[bg.r,bg.g,bg.b].map(Math.round).join(",")+")",text:el.textContent.trim().replace(/\s+/g," ").slice(0,30)});}
  });
  return out;
};
(async()=>{
  const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});
  const all=new Map();let screens=0;
  const note=(where,list)=>list.forEach(x=>{const k=x.sel+"|"+x.fg+"|"+x.bg;if(!all.has(k))all.set(k,{...x,where:[]});const e=all.get(k);if(e.where.length<4)e.where.push(where);e.n=(e.n||0)+1;});
  for(const theme of ["light","dark"]){
    {const p=await b.newPage();await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await p.goto(BASE,{waitUntil:"load",timeout:90000});await new Promise(r=>setTimeout(r,500));
     for(const t of ["director","principal","teacher","family","office"]){await p.evaluate((th,t)=>{document.documentElement.setAttribute("data-theme",th);S.loginTab=t;render();},theme,t);await new Promise(r=>setTimeout(r,60));note(theme+" login:"+t,await p.evaluate(CHECK));screens++;}await p.close();}
    for(const [tab,user,pw] of LOGINS){
      const ctx=await b.createBrowserContext();const p=await ctx.newPage();
      await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
      await p.goto(BASE+(tab==="examcell"?"/examcell":""),{waitUntil:"load",timeout:60000});await new Promise(r=>setTimeout(r,400));
      await p.evaluate(t=>{const x=document.querySelector(`[data-tab="${t}"]`);if(x)x.click();},tab);await p.type("#lu",user);await p.type("#lp",pw);await p.evaluate(()=>document.querySelector("#loginBtn").click());await new Promise(r=>setTimeout(r,1600));
      await p.evaluate(th=>document.documentElement.setAttribute("data-theme",th),theme);
      const pages=await p.evaluate(()=>menu().flatMap(([,ids])=>ids));
      await p.evaluate(()=>{S.navOpen=true;render(true);});await new Promise(r=>setTimeout(r,80));note(theme+" "+user+" menu",await p.evaluate(CHECK));screens++;
      await p.evaluate(()=>{S.navOpen=false;});
      for(const id of [...pages,"profile"]){
        await p.evaluate(i=>{S.ui={};S.overlay=null;S.page=i;render();},id);await new Promise(r=>setTimeout(r,60));
        const tabs=await p.evaluate(()=>[...document.querySelectorAll("#root .pad .subtabs [data-ui]")].map(x=>x.dataset.ui));
        for(const t of [null,...tabs.slice(1)]){
          if(t)await p.evaluate(u=>{const i=u.indexOf(":");S.ui[u.slice(0,i)]=u.slice(i+1);render();},t);
          await new Promise(r=>setTimeout(r,40));screens++;
          note(theme+" "+user+" "+id+(t?"["+t+"]":""),await p.evaluate(CHECK));
        }
      }
      await ctx.close();
    }
  }
  const list=[...all.values()].sort((a,b)=>a.cr-b.cr);
  list.forEach(x=>console.log(`${x.cr.toFixed(2)}  ${x.sel}  fg ${x.fg} on ${x.bg}  "${x.text}"  ×${x.n}  e.g. ${x.where.join(" ; ")}`));
  console.log(`checked ${screens} screens · ${list.length} kinds of hard-to-read text`);
  await b.close();process.exit(list.length?1:0);
})();
