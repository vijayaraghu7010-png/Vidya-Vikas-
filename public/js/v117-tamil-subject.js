/* v117 · 2 Jan 2027 (user's request): Tamil was missing from State Board Classes 1–10. The built-in subject lists came
   from the demo and had no Tamil, though the Samacheer Kalvi Tamil textbooks for 1–12 are in the syllabus already.
   Every State Board class from 1 to 10 gets Tamil (first, as Part I), with 5 periods a week. It follows the class's
   board: a class moved to CBSE drops the Tamil added here. Runs before every draw, so new classes get it at once. */
(function(){
if(typeof SUBJECTS==="undefined"||typeof CLASSES==="undefined")return;
const ADDED=new Set();
const gOf=c=>String(c).split("-")[0];
function fix(){
  CLASSES.forEach(c=>{const g=gOf(c);if(!/^\d+$/.test(g)||+g<1||+g>10)return;const L=SUBJECTS[c];if(!Array.isArray(L))return;
    const sb=((typeof BOARDS!=="undefined"&&BOARDS[c])||"Matric")!=="CBSE",i=L.indexOf("Tamil");
    if(sb&&i<0){L.unshift("Tamil");ADDED.add(c);if(typeof TTQ!=="undefined"){TTQ[c]=TTQ[c]||{};if(TTQ[c].Tamil==null)TTQ[c].Tamil=5;}}
    else if(!sb&&i>=0&&ADDED.has(c)){L.splice(i,1);ADDED.delete(c);if(typeof TTQ!=="undefined"&&TTQ[c])delete TTQ[c].Tamil;}});
}
if(typeof SUB_TONE!=="undefined"&&!SUB_TONE.Tamil)SUB_TONE.Tamil="amber";
fix();
{const r0=render;render=function(){try{fix();}catch(e){console.error(e);}return r0.apply(this,arguments);};}
})();
