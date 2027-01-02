/* v119 · 2 Jan 2027 (user's request): in the phone app the Chrome address bar came up "suddenly". The cause: links that
   open a new tab (files such as bills, admission documents and uploaded work, and the invigilation print). In the app
   a new tab opens as a Chrome tab, with the address bar. In the app they now stay inside it:
   - a school file (/api/file/…) is shown in the app (pictures) or saved to the phone (other files);
   - any other link on this site opens in the same screen;
   - a print page (window.open with no address) is printed from a hidden frame.
   Links to other websites still open in Chrome, as they should. On a computer nothing changes. */
(function(){
const inApp=()=>matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: fullscreen)").matches||navigator.standalone===true||
  /^android-app:/.test(document.referrer||"")||!!sessionStorage.getItem("vv-apk")||/[?&](apk|app)=/.test(location.search);
if(/[?&]apk=/.test(location.search))try{sessionStorage.setItem("vv-apk","1");}catch(e){}
const IMG=/\.(png|jpe?g|gif|webp|bmp|heic)$/i;
async function openFile(a){
  const name=(a.textContent||"file").replace(/^[✓📎\s]+/,"").trim()||"file";
  toast("Opening "+name+"…");
  try{const r=await fetch(a.href,{credentials:"same-origin",headers:{"X-Requested-With":"vv"}});if(!r.ok)throw new Error(r.status===404?"That file is no longer there.":"Couldn't open the file.");
    const cd=r.headers.get("Content-Disposition")||"",m=/filename="?([^"]+)"?/.exec(cd),fname=m?m[1]:name,blob=await r.blob(),url=URL.createObjectURL(blob);
    if(IMG.test(fname)||/^image\//.test(blob.type)){
      openModal(()=>modalFrame(esc(fname),`<div class="al-img"><img src="${url}" alt="${esc(fname)}"></div>`,{actions:`<a class="btn primary" href="${url}" download="${esc(fname)}">Save to phone</a><button type="button" class="btn" data-act="closeModal">Close</button>`}));}
    else{const d=document.createElement("a");d.href=url;d.download=fname;document.body.appendChild(d);d.click();d.remove();toast("Saved "+fname+" to the phone's Downloads");setTimeout(()=>URL.revokeObjectURL(url),60000);}
  }catch(e){toast(e.message||"Couldn't open the file.");}
}
document.addEventListener("click",e=>{if(!inApp()||e.defaultPrevented)return;const a=e.target&&e.target.closest&&e.target.closest("a[href]");if(!a)return;
  if(a.target!=="_blank"||a.hasAttribute("download"))return;let u;try{u=new URL(a.href,location.href);}catch(x){return;}
  if(u.origin!==location.origin)return; /* another website: Chrome is right */
  e.preventDefault();e.stopPropagation();
  if(/^\/api\/file\//.test(u.pathname))openFile(a);else location.href=u.href;},true);
const open0=window.open;
window.open=function(url,target,feat){
  if(!inApp())return open0.apply(window,arguments);
  if(!url||url==="about:blank"){const f=document.createElement("iframe");f.setAttribute("aria-hidden","true");f.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(f);const w=f.contentWindow;const p=w.print.bind(w);
    w.print=()=>{setTimeout(()=>{try{p();}catch(e){}setTimeout(()=>f.remove(),60000);},250);};return w;}
  let u;try{u=new URL(url,location.href);}catch(x){return open0.apply(window,arguments);}
  if(u.origin===location.origin){location.href=u.href;return null;}
  return open0.apply(window,arguments);};
})();
