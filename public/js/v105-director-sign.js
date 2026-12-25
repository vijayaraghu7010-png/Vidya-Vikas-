/* v105 · the director's own signature
   Director → Records → "My signature": upload a photo of the signature; the paper is removed (vvCleanSign from v42).
   Saved in SIGNS.director (+ dAt, dBy). Only the director's login can change it (server/rules.js).
   Printed on the circulars the director signs (v98 signOfN). */
(function(){
if(typeof PAGES==="undefined"||typeof MENUS==="undefined"||!MENUS.director)return;
const isD=()=>S.role==="director";
const fmtD=iso=>{const d=new Date(iso);return isNaN(d)?"":d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});};
const sheet=(src,alt)=>`<div class="ps-sheet"><img src="${src}" alt="${alt}"><i></i><span>Director</span></div>`;
{const g=MENUS.director.find(([n])=>n==="Records");if(g){if(!g[1].includes("dsign"))g[1].push("dsign");}else MENUS.director.push(["Records",["dsign"]]);}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.dsign="Signature";
PAGES.dsign={name:"My signature",icon:"doc",mod:"core",title:"My signature",sub:"Your signature is printed on the circulars you sign. Upload a clear photo of it on white or plain paper.",
  view(){
    const P=S.ui.dsNew,cur=SIGNS.director||"";
    return `<div class="ec-page"><div class="grid split"><div>${block("Now in use",card(cur?`${sheet(cur,"Your signature")}<p class="sub">Added ${esc(SIGNS.dBy||"")}${SIGNS.dAt?" · "+esc(fmtD(SIGNS.dAt)):""}</p>
          <button type="button" class="btn sm ds-del" data-act="dsDel">Remove signature</button>`:`<div class="empty">No signature yet.</div>`))}</div>
      <div>${block(cur?"Change it":"Upload your signature",card(`<label class="btn primary ad-file">Choose a photo<input type="file" accept="image/*" data-chg="dsFile" hidden></label>
        <p class="sub">Sign with a dark pen on white paper and take a straight, well-lit photo. The paper is removed automatically.</p>
        ${P?`<div class="ps-cmp"><div><small>Your photo</small><img src="${P.raw}" alt=""></div><div><small>Cleaned</small>${sheet(P.clean,"Cleaned signature")}</div></div>
          <div class="row" style="gap:8px;margin-top:10px"><button type="button" class="btn primary" data-act="dsSave">Use this signature</button><button type="button" class="btn" data-act="dsCancel">Cancel</button></div>`:""}`))}</div></div>
      ${note("Keep it safe","Only your login can change your signature, and every change is written in History. It is printed only on circulars you sign.","blue")}</div>`;
  }};
ACT.dsFile=(d,el)=>{if(!isD())return;const f=el.files&&el.files[0];el.value="";if(!f)return;if(f.size>12e6){toast("The photo is too big (over 12 MB)");return;}
  if(typeof window.vvCleanSign!=="function"){toast("Signature tools did not load. Refresh the page.");return;}
  const r=new FileReader();r.onload=async()=>{try{const c=await window.vvCleanSign(r.result);if(c.length>400000){toast("The signature picture is too detailed. Crop the photo closer to the signature.");return;}S.ui.dsNew={raw:r.result,clean:c};render(true);}catch(e){toast(e.message);}};r.readAsDataURL(f);};
ACT.dsSave=()=>{if(!isD()||!S.ui.dsNew)return;SIGNS.director=S.ui.dsNew.clean;SIGNS.dAt=new Date().toISOString();SIGNS.dBy=S.user.n||"Director";S.ui.dsNew=null;
  audit("Changed the director's signature","Staff only");toast("Signature saved");render(true);queueFlush();};
ACT.dsCancel=()=>{S.ui.dsNew=null;render(true);};
ACT.dsDel=()=>{if(!isD())return;SIGNS.director="";SIGNS.dAt=new Date().toISOString();SIGNS.dBy=S.user.n||"Director";audit("Removed the director's signature","Staff only");toast("Signature removed");render(true);queueFlush();};
/* the director's login is view only (core.js READ_ACTS); these four change only the director's own signature */
if(typeof READ_ACTS!=="undefined")["dsFile","dsSave","dsCancel","dsDel"].forEach(a=>READ_ACTS.add(a));
})();
