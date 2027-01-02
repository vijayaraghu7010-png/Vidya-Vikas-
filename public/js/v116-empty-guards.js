/* v116 · 2 Jan 2027: after the demo data was removed there are no exams yet. The exam-work screens below read the first
   exam, so until the principal creates one in Exams they show a short note instead. Loads last, so it wraps every
   later change to these pages. */
(function(){
if(typeof PAGES==="undefined")return;
["ecdash","ecresults","ecset"].forEach(k=>{const P=PAGES[k];if(!P||typeof P.view!=="function")return;const v=P.view;
  P.view=function(){if(typeof EXAMS!=="undefined"&&!EXAMS.length)return note("No exams yet","The principal creates exams in Exams. This screen fills in once the first exam is made.","blue");return v.apply(this,arguments);};});
})();
