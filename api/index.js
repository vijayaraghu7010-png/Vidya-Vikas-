"use strict";
/* Vercel function: every /api/... request (vercel.json sends them here). The pages themselves are plain files from public/.
   Data lives in the shared Upstash store (server/kv.js); work after the answer (notifications, emails) is kept alive with waitUntil. */
const {waitUntil}=require("@vercel/functions");
const app=require("../server/app.js")({bg:p=>{try{waitUntil(p);}catch(e){}}});
module.exports=(req,res)=>{
  /* vercel.json rewrites /api/x to /api/index?path=x; give the handler the address the browser asked for */
  const u=new URL(req.url,"http://localhost");
  if(u.pathname==="/api/index"||u.pathname==="/api/index.js"){
    const p=u.searchParams.get("path")||"";u.searchParams.delete("path");
    req.url="/api/"+p+(u.searchParams.toString()?"?"+u.searchParams:"");
  }
  return app.handle(req,res);
};
module.exports.config={api:{bodyParser:false}};
