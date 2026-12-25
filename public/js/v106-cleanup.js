/* v106 · menu clean-up asked by the school
   Director : no gate Log page; Activity monitor shows only Exam work (v60); no class circulars (v98).
   Admin    : no Data upload; Class management gets a "Classes and sections" tab (add a section, group and marks: v55's page).
   Parent   : no "Pickup and requests" page. */
(function(){
const drop=(menu,ids)=>{if(!menu)return;menu.forEach(g=>{g[1]=g[1].filter(i=>!ids.includes(i));});for(let i=menu.length-1;i>=0;i--)if(!menu[i][1].length)menu.splice(i,1);};
const back=(ids,home)=>{if(ids.includes(S.page)){S.page=home;}};
/* director */
if(typeof MENUS!=="undefined"){drop(MENUS.director,["glog"]);drop(MENUS.parent,["ppickup"]);}
/* admin */
if(typeof OFFICE_ROLES!=="undefined"&&OFFICE_ROLES.admin)drop(OFFICE_ROLES.admin.menu,["adup"]);
/* the admin's dashboard and System settings linked to Data upload */
if(PAGES.addash){const v=PAGES.addash.view;PAGES.addash.view=function(){return String(v.apply(this,arguments)).replace(/<button[^>]*data-act="adGoUp"[^>]*>[\s\S]*?<\/button>/g,"");};}
if(PAGES.adsys){const v=PAGES.adsys.view;PAGES.adsys.view=function(){return String(v.apply(this,arguments)).replace(/<button[^>]*data-p="adup"[^>]*>[\s\S]*?<\/button>/g,"");};}
/* Class management → Classes and sections tab (first) */
if(PAGES.adclass&&PAGES.acsec){const v=PAGES.adclass.view;PAGES.adclass.view=function(){
  if(!["sec","ct","set","roles"].includes(S.ui.cmT))S.ui.cmT="sec";
  const on=S.ui.cmT==="sec",h=String(v.apply(this,arguments));
  const tab=`<button type="button" role="tab" data-ui="cmT:sec" aria-selected="${on}">Classes and sections</button>`;
  const m=h.match(/<div class="subtabs" role="tablist">[\s\S]*?<\/div>/);if(!m)return h;
  const tabs=m[0].replace('<div class="subtabs" role="tablist">','<div class="subtabs" role="tablist">'+tab);
  return on?`<div class="cm-page">${tabs}<div class="cm-sec">${PAGES.acsec.view()}</div></div>`:h.replace(m[0],tabs);};
  PAGES.adclass.sub="Add classes and sections, choose class in-charges, set each class's group and marks, and give staff their roles.";}
/* someone still on a removed page goes home */
const homeOf=()=>S.role==="director"?"dirdash":S.role==="student"?"phome":S.role==="office"&&roleKey&&roleKey()==="admin"?"addash":null;
{const was=render;render=function(){const g={director:["glog"],student:S.parent?["ppickup"]:[]}[S.role]||(S.role==="office"&&typeof roleKey==="function"&&roleKey()==="admin"?["adup"]:[]);
  if(g.includes(S.page)){const h=homeOf();if(h)S.page=h;}return was.apply(this,arguments);};}
})();
