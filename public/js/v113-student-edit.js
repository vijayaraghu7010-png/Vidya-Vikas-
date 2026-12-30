/* v113 · Class in-charge: edit a student's profile from the profile drawer.
   "Admission number" is a real, editable field that starts blank; the internal
   login ID (s.id) is never changed. The class teacher may edit the pupils of
   their own class; the principal may edit any. 28 Dec 2026, user's request. */
(function(){
"use strict";
if(typeof ACT==="undefined"||typeof FORM==="undefined")return;

const stu=id=>(typeof sById==="function"?sById(id):(typeof STUDENTS!=="undefined"?STUDENTS.find(x=>x.id===id):null));
const canEdit=s=>!!s&&(((typeof me==="function")&&me()&&me().ct===s.cls)||(typeof S!=="undefined"&&S.role==="principal")||(typeof ADM==="function"&&ADM()));
const fld=(id,label,val,extra)=>`<div class="field"><label for="se-${id}">${label}</label><input id="se-${id}" name="${id}" value="${esc(val==null?"":val)}"${extra||""}></div>`;
const sel=(name,label,list,v)=>`<div class="field"><label for="se-${name}">${label}</label><select id="se-${name}" name="${name}">${opts(list,v)}</select></div>`;

ACT.ctEditStu=d=>{
  const s=stu(d.sid);
  if(!s){toast("Student not found");return;}
  if(!canEdit(s)){toast("Only the class in-charge or principal can edit this student.");return;}
  const body=`<form data-form="ctEditStu" class="formgrid"><input type="hidden" name="sid" value="${s.id}">
    ${fld("admno","Admission number",s.admno,' placeholder="School admission number" autocomplete="off"')}
    ${fld("name","Full name",s.name," required")}
    ${sel("gender","Gender",[["","—"],["M","Boy"],["F","Girl"]],s.gender||"")}
    ${fld("dob","Date of birth (DD-MM-YYYY)",s.dob,' placeholder="e.g. 14-08-2012"')}
    ${fld("father","Father's name",s.father)}${fld("mother","Mother's name",s.mother)}
    ${fld("phone","Phone",s.phone,' inputmode="tel" placeholder="+91 98xxx xxxxx"')}${fld("phone2","Second phone",s.phone2,' inputmode="tel"')}
    ${sel("blood","Blood group",["—","A+","A-","B+","B-","O+","O-","AB+","AB-"].map(x=>[x,x]),s.blood||"—")}
    ${fld("aadhaar","Aadhaar",s.aadhaar,' placeholder="XXXX-XXXX-1234"')}${fld("emis","EMIS number",s.emis)}
    ${fld("addr","Address",s.addr)}
    <div class="field full"><div class="row"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Save changes</button></div></div></form>`;
  openModal(()=>modalFrame("Edit "+esc(s.name),body,{sub:"Login ID "+s.id+" · "+(typeof cl==="function"?cl(s.cls):s.cls)+". Class, roll, bus and fees are set by the office."}),{wide:true});
};

FORM.ctEditStu=d=>{
  const s=stu(d.sid);
  if(!s||!canEdit(s))return;
  const name=String(d.name||"").trim().replace(/\s+/g," ");
  if(!name){toast("Enter the student's name");return;}
  const dob=String(d.dob||"").trim();
  if(dob&&!/^\d{2}-\d{2}-\d{4}$/.test(dob)){toast("Write the date of birth as DD-MM-YYYY");return;}
  const g=d.gender==="F"?"F":(d.gender==="M"?"M":"");
  const set={admno:String(d.admno||"").trim(),name,first:name.split(" ")[0],gender:g,dob,
    father:String(d.father||"").trim(),mother:String(d.mother||"").trim(),
    phone:String(d.phone||"").trim(),phone2:String(d.phone2||"").trim(),
    blood:d.blood||"—",aadhaar:String(d.aadhaar||"").trim(),emis:String(d.emis||"").trim(),addr:String(d.addr||"").trim()};
  const changed=Object.keys(set).filter(k=>String(s[k]==null?"":s[k])!==String(set[k]==null?"":set[k]));
  Object.assign(s,set);
  closeModal();
  if(typeof audit==="function")audit(`Edited student ${s.id} ${s.name}: ${changed.join(", ")||"no change"}`,"Staff only");
  toast(changed.length?("Saved · "+changed.length+" field"+(changed.length>1?"s":"")+" changed"):"Nothing changed");
  if(typeof deriveAll==="function")deriveAll();
  if(typeof save==="function")save();
  if(typeof openStudent==="function")setTimeout(()=>openStudent(s.id),30);
};
})();
