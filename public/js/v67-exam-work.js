/* v67 · The exam cell becomes "Exam work", a faculty duty (17 Dec 2026, user's request)
   - The separate exam cell login (/examcell) is closed. The admin gives a teacher the "Exam work" duty
     (Class management → Staff roles, or Staff and roles), and that teacher sees every exam screen
     in an "Exam work" section of their faculty login.
   - On those screens the teacher works with the exam cell's rights (roleKey "exam"); the server gives the
     same rights from the duty (rules.js roleTokens: duties.ew → "exam"). */
(function(){
/* the old /examcell address goes to the normal login */
if(/^\/examcell\/?$/.test(location.pathname)){location.replace("/");return;}

const EW=()=>S.role==="teacher"&&!!(((S.user||{}).duties)||{}).ew;
const IDS=(OFFICE_ROLES.exam?OFFICE_ROLES.exam.menu[0][1]:["ecdash","ecexams","ectt","echall","ecresults","eccirc","ecset"]).slice();
const PG=new Set(IDS);
/* exam pages also reached from inside the exam screens */
/* v84: Student promotion is no longer an exam work screen */

/* on an exam page, a teacher with the duty works as the exam cell did */
{const rk=roleKey;roleKey=function(){if(EW()&&PG.has(S.page))return "exam";return rk.apply(this,arguments);};}

/* the teacher's menu: an "Exam work" section */
{const old=teacherMenu;teacherMenu=function(u){const m=old(u);
  if(((u||{}).duties||{}).ew){const ids=IDS.filter(id=>PAGES[id]&&!m.some(([,l])=>l.includes(id)));if(ids.length)m.push(["Exam work",ids]);}
  return m;};}

/* names: "Exam work" instead of "Exam cell" */
if(OFFICE_ROLES.exam){OFFICE_ROLES.exam.t="Exam work";OFFICE_ROLES.exam.menu[0][0]="Exam work";}
if(PAGES.ecdash){PAGES.ecdash.name="Exam work";}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.ecdash="Exam work";
/* no separate login tab any more */
if(typeof LOGIN!=="undefined")delete LOGIN.examcell;
})();
