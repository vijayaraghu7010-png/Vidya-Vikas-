"use strict";
/* =====================================================================
   A new school day.
   TODAY_REG, TODAY_REG_AN, STAFF_TODAY, SUBS and BOARDED hold one day only. When the first request of a new day
   comes in, the registers of the day before are filed in ATT_LOG (read only for everybody), the one-day records
   start empty, and "Today 09:30" written on that day becomes "29 Dec 09:30".
   ATT_LOG.day is the day the registers belong to. It is saved in the same step as the rest, so a day is never
   filed twice, also with several server copies.
   ATT_LOG.m["2026-12"][student id] = 62 letters: 31 forenoon, 31 afternoon; P A L O or "." (no register).
   ===================================================================== */
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAY1=()=>new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"});
const short=iso=>+iso.slice(8)+" "+MON[+iso.slice(5,7)-1];
const before=iso=>{const d=new Date(iso+"T12:00:00Z");d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);};
const EMPTY=".".repeat(62);
/* free text a person typed is left alone */
const TEXT=new Set(["title","body","text","name","reason","note","notes","details","comments","message","subject","address"]);
const SKIP=new Set(["ATT_LOG","TODAY_REG","TODAY_REG_AN","STUDENTS","TEACHERS","OFFICE","MARKS","GRID"]);
const T_RE=/^Today(?=$|,? \d{1,2}:\d{2})/,Y_RE=/^Yesterday(?=$|,? \d{1,2}:\d{2})/;

/* changes "Today…" and "Yesterday…" inside v; returns how many */
function stamp(v,day){
  const t=short(day),y=short(before(day));let n=0;
  const one=s=>{const r=s.replace(T_RE,t).replace(Y_RE,y);if(r!==s)n++;return r;};
  (function walk(o){for(const k of Object.keys(o)){const x=o[k];
    if(typeof x==="string"){if(!TEXT.has(k)&&(x[0]==="T"||x[0]==="Y"))o[k]=one(x);}
    else if(x&&typeof x==="object")walk(x);}})(v);
  return n;
}
/* the registers of one day into the log; returns how many registers were filed */
function file(log,day,FN,AN){
  const M=log.m[day.slice(0,7)]=log.m[day.slice(0,7)]||{},d=+day.slice(8)-1;let n=0;
  [[FN,0],[AN,31]].forEach(([R,off])=>Object.values(R||{}).forEach(r=>{if(!r||!r.marked)return;n++;
    Object.entries(r.marks||{}).forEach(([id,x])=>{const c=/^[PALO]$/.test(x)?x:"P",s=M[id]||EMPTY,i=off+d;M[id]=s.slice(0,i)+c+s.slice(i+1);});}));
  if(!Object.keys(M).length)delete log.m[day.slice(0,7)];
  return n;
}

module.exports=function makeDay({D,hist,log}){
  let DONE="";
  async function roll(){
    const day=DAY1();if(DONE===day)return;
    for(let i=0;i<4;i++){
      await D.pull(true);
      const M=D.MEM,L=M.ATT_LOG;if(!L)return;
      if(L.day&&L.day>=day){DONE=day;return;}
      const was=L.day,names=new Set(["ATT_LOG"]);let n=0;
      L.m=L.m||{};
      if(was){
        n=file(L,was,M.TODAY_REG,M.TODAY_REG_AN);
        ["TODAY_REG","TODAY_REG_AN"].forEach(k=>{Object.keys(M[k]||{}).forEach(c=>{M[k][c]={marked:false,marks:{}};});names.add(k);});
        ["STAFF_TODAY","SUBS","BOARDED"].forEach(k=>{M[k]={};names.add(k);});M.SUBS_AUTO=[];names.add("SUBS_AUTO");
        Object.keys(M).forEach(k=>{if(!SKIP.has(k)&&M[k]&&typeof M[k]==="object"&&stamp(M[k],was))names.add(k);});
      }
      L.day=day;
      if(await D.commit([...names])!=null){DONE=day;
        if(was)hist(null,"security","Attendance","New school day. Filed "+n+" register(s) of "+was+" and started empty ones",null,"server","Server");
        return;}
      await D.reload([...names]);   /* another copy was first: look again */
    }
    log.error("[day] could not start the new day; trying again at the next request");
  }
  return {roll};
};
module.exports.stamp=stamp;module.exports.file=file;
