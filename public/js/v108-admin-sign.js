/* v108 · Admin → Signatures
   The admin uploads the director's and the principal's signatures (a photo or scan; the paper is removed by vvCleanSign, v42).
   Saved in SIGNS.director / SIGNS.principal (the same places the director's and principal's own "My signature" pages use),
   and printed on the circulars each of them sends (v98 signOfN). The server lets the admin change only these two. */
(function(){
if(typeof PAGES==="undefined"||typeof OFFICE_ROLES==="undefined"||!OFFICE_ROLES.admin)return;
const ADM=()=>S.role==="office"&&typeof roleKey==="function"&&roleKey()==="admin";
const ROLES=[["director","Director","dAt","dBy"],["principal","Principal","at","by"]];
const nameOf=k=>{if(k==="principal"){const p=(OFFICE||[]).find(o=>o.okey==="principal");return p?p.n:"";}return "";};
const fmtD=iso=>{const d=new Date(iso);return isNaN(d)?"":d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});};
{const g=OFFICE_ROLES.admin.menu[0][1];if(!g.includes("adsign")){const at=g.indexOf("adsec");g.splice(at<0?g.length:at+1,0,"adsign");}}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.adsign="Signatures";
PAGES.adsign={name:"Signatures",icon:"doc",mod:"core",title:"Signatures",sub:"Upload the director's and the principal's signatures. They print on the circulars each of them sends.",
  view(){
    if(!ADM())return note("Admin only","This page is for the admin login.","red");
    return `<div class="asg">
      <p class="sub asg-lead">Sign in dark ink on white paper, then take a photo or scan. The white background is removed, so only the ink prints.</p>
      <div class="hdb-sigs asg-grid">${ROLES.map(([k,l,at,by])=>{const img=SIGNS[k]||"",nm=nameOf(k);
        return `<div class="hdb-sgc"><div class="hdb-sgh"><b>${l}</b>${img&&SIGNS[by]?`<small>Added by ${esc(SIGNS[by])}${SIGNS[at]?" · "+esc(fmtD(SIGNS[at])):""}</small>`:""}</div>
          <div class="hdb-sgp">${img?`<img src="${img}" alt="${l}'s signature">`:`<span>No signature yet</span>`}</div>
          <label class="hdb-sgf"><input type="file" accept="image/png,image/jpeg" data-chg="asgFile" data-k="${k}"><span class="btn sm">${img?"Change picture":"Upload signature"}</span></label>
          <p class="sub hdb-sgn">Prints on the circulars sent by the ${l.toLowerCase()}${nm?" ("+esc(nm)+")":""}${k==="principal"?" and on the Principal line of HR's Database sheets":""}.</p>
          ${img?`<button type="button" class="linkish danger" data-act="asgDel" data-k="${k}">Remove</button>`:""}</div>`;}).join("")}</div>
      ${note("Keep it safe","Every change is written in History. The director and the principal can also change their own signature from their portal.","blue")}</div>`;
  }};
const meta=k=>ROLES.find(r=>r[0]===k);
ACT.asgFile=(d,el)=>{if(!ADM())return;const R=meta(d.k);const f=el.files&&el.files[0];el.value="";if(!R||!f)return;
  if(f.size>12e6){toast("The photo is too big (over 12 MB)");return;}if(typeof window.vvCleanSign!=="function"){toast("Signature tools did not load. Refresh the page.");return;}
  toast("Cleaning the signature…");
  const r=new FileReader();r.onload=async()=>{try{const c=await window.vvCleanSign(r.result);if(c.length>400000){toast("The signature picture is too detailed. Crop the photo closer to the signature.");return;}
    SIGNS[R[0]]=c;SIGNS[R[2]]=new Date().toISOString();SIGNS[R[3]]=S.user.n||"Admin";audit("Uploaded the "+R[1].toLowerCase()+"'s signature","Staff only");toast(R[1]+"'s signature saved");render(true);queueFlush();}
    catch(e){toast(e.message||"The picture could not be used");}};r.readAsDataURL(f);};
ACT.asgDel=d=>{if(!ADM())return;const R=meta(d.k);if(!R)return;SIGNS[R[0]]="";SIGNS[R[2]]=new Date().toISOString();SIGNS[R[3]]=S.user.n||"Admin";
  audit("Removed the "+R[1].toLowerCase()+"'s signature","Staff only");toast("Removed");render(true);queueFlush();};
})();
