"use strict";
/* v111 · A principal (or any office person) can be a class in-charge.
   --------------------------------------------------------------------
   The assignment is stored as `ct` on the OFFICE record (admin-settable; the
   server's OFFICE rule accepts it). Because the whole app finds a class
   in-charge with TEACHERS.find(t => t.ct === class), we add a non-synced
   "shadow" teacher for each office-held class so every existing lookup, report
   card and dashboard check recognises the principal, with no edits to the 60+
   call sites.

   Payroll stays correct: the shadow is marked left:true with zero pay, and both
   salary modules list people with ALL().filter(s => !s.left && con > 0), so the
   shadow is skipped there. It is also kept out of sync entirely: the TEACHERS
   store getter hides shadows, so the server never sees them (it would reject an
   id already used by an office record).

   A principal who holds a class also gets the "My class" pages in their own
   login: the same ones a teacher in-charge has (me() === S.user, and that office record now carries `ct`). */
(function(){
  if(typeof STORE_REF==="undefined"||typeof TEACHERS==="undefined"||typeof OFFICE==="undefined")return;

  /* ---- keep shadows out of sync ------------------------------------ */
  /* get(): hide shadows from every sync read (snapshot, diff, dirty check).
     set(): merge incoming server data into the live array; shadows (absent from
     server data) drop out and are re-created by deriveAll immediately after. */
  STORE_REF.TEACHERS={
    get:()=>TEACHERS.filter(t=>!t._shadow),
    set:v=>{ if(typeof smerge==="function") smerge(TEACHERS,v); else { TEACHERS.length=0; (v||[]).forEach(x=>TEACHERS.push(x)); } }
  };

  /* ---- shadow teachers for office-held classes --------------------- */
  function syncShadows(){
    for(let i=TEACHERS.length-1;i>=0;i--) if(TEACHERS[i]&&TEACHERS[i]._shadow) TEACHERS.splice(i,1);
    OFFICE.forEach(o=>{
      if(!o||!o.ct) return;
      if(TEACHERS.some(t=>!t._shadow&&t.ct===o.ct)) return; /* a real teacher already holds it */
      TEACHERS.push({
        id:o.id,n:o.n,ct:o.ct,_shadow:true,_officeRole:o.okey||true,
        left:true,kind:"teacher",subs:[],sec:[],duties:{tt:false,et:false,obs:false},
        exp:0,qual:o.qual||"",tet:"\u2014",tetTill:"\u2014",joined:o.joined||"",
        basic:0,train:0,police:"",phone:o.phone||"",email:o.email||"",addr:"",emName:"",emPhone:""
      });
    });
    /* STAFF is rebuilt as [...TEACHERS,...OFFICE] by deriveAll; drop shadows so the
       office person is not listed twice in staff attendance / counts that use STAFF. */
    if(typeof STAFF!=="undefined"){STAFF.length=0;STAFF.push(...TEACHERS.filter(t=>!t._shadow),...OFFICE);}
  }
  window.__syncCtShadows=syncShadows;

  if(typeof deriveAll==="function"){
    const od=deriveAll;
    deriveAll=function(){const r=od.apply(this,arguments);try{syncShadows();}catch(e){console.error("ct-shadow",e);}return r;};
  }
  try{syncShadows();}catch(e){}

  /* ---- the principal's own "My class" page ------------------------- */
  if(typeof MENUS!=="undefined"&&MENUS.principal){
    const ensureMyClass=()=>{
      const want=typeof S!=="undefined"&&S.role==="principal"&&S.user&&S.user.ct;
      const i=MENUS.principal.findIndex(g=>g[0]==="My class");
      if(want&&i<0) MENUS.principal.splice(1,0,["My class",["tattend","tclass","tassess","tfees","tccirc","tptm"]]);
      else if(!want&&i>=0) MENUS.principal.splice(i,1);
    };
    if(typeof render==="function"){const r0=render;render=function(){try{ensureMyClass();}catch(e){}return r0.apply(this,arguments);};}
    try{ensureMyClass();}catch(e){}
  }

  /* ---- reassignment hygiene --------------------------------------- */
  /* if a class is later given to a real teacher via the UI, clear any office
     holder of the same class so there is never a stale double assignment. */
  if(typeof setCT==="function"){
    const os=setCT;
    setCT=function(c,id,cur){try{OFFICE.forEach(o=>{if(o&&o.ct===c&&o.id!==id)o.ct=null;});}catch(e){}return os.apply(this,arguments);};
  }
})();
