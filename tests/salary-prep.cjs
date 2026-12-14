// prep.cjs <dataDir> <withLongLop 0|1>: fresh copy of the live data, November pay list removed
const fs=require("fs"),path=require("path");const dir=process.argv[2],lop=process.argv[3]==="1";
fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
const src="C:/Users/Raghu/Desktop/vidyaa vikas/data-26-classes";
for(const f of fs.readdirSync(src))if(/^erp\.db/.test(f))fs.copyFileSync(path.join(src,f),path.join(dir,f));
const {DatabaseSync}=require("node:sqlite");const db=new DatabaseSync(path.join(dir,"erp.db"));
const get=n=>JSON.parse(db.prepare("SELECT json FROM store WHERE name=?").get(n).json),put=(n,v)=>db.prepare("UPDATE store SET json=?,rev=rev+1 WHERE name=?").run(JSON.stringify(v),n);
const PR=get("PAYRUNS");delete PR["2026-11"];put("PAYRUNS",PR);
const AP=get("APPROVALS").filter(a=>a.type!=="payroll");put("APPROVALS",AP);
if(lop){const T=get("TEACHERS");const SM=get("SATT_MONTH");SM["2026-11"]=Object.assign(SM["2026-11"]||{},{[T[0].id]:{lop:12,work:18,file:"test"}});put("SATT_MONTH",SM);console.log("long LOP for",T[0].id,T[0].n);}
db.close();console.log("ready",dir);
