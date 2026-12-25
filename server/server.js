"use strict";
/* =====================================================================
   Vidyaa Vikas ERP · run on a computer (the school's own PC, or tests)
     node server/server.js                 this computer only, port 8090, data in ./data/kv.db
     node server/server.js --lan           also phones on the same Wi-Fi
     node server/server.js --port=8091     another port
     node server/server.js --data=DIR      keep the data in another folder (tests)
   The same handler as the online version (api/index.js on Vercel). Online, the data is in the shared
   Upstash store; here it is in DATA/kv.db unless KV_REST_API_URL / KV_REST_API_TOKEN are set.
   ===================================================================== */
if(!process.env.TZ)process.env.TZ="Asia/Kolkata";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const args=process.argv.slice(2);
const ROOT=path.resolve(__dirname,".."),PUB=path.join(ROOT,"public");
const DATA=path.resolve((args.find(x=>/^--data=/.test(x))||"").slice(7)||process.env.VV_DATA||path.join(ROOT,"data"));
const PORT=+(process.env.PORT||(args.find(a=>/^--port=/.test(a))||"").split("=")[1]||8090);
const LAN=args.includes("--lan");
const app=require("./app.js")({dataDir:DATA});

const TYPES={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".webp":"image/webp",".jpg":"image/jpeg",".svg":"image/svg+xml",".ico":"image/x-icon",".json":"application/json",".webmanifest":"application/manifest+json",".mjs":"text/javascript; charset=utf-8",".apk":"application/vnd.android.package-archive"};
const SEC={"X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin","X-Frame-Options":"DENY"};
function serveStatic(req,res,url){
  let p=decodeURIComponent(url.pathname);
  if(p==="/examcell/"||p==="/admin/"){res.writeHead(302,{...SEC,Location:p.slice(0,-1)});res.end();return;}
  if(p==="/"||p==="/examcell"||p==="/admin")p="/index.html";
  const file=path.normalize(path.join(PUB,p));
  if(!file.startsWith(PUB+path.sep)){res.writeHead(403,SEC);res.end();return;}
  fs.stat(file,(err,st)=>{
    if(err||!st.isFile()){res.writeHead(404,{...SEC,"Content-Type":"text/plain"});res.end("Not found");return;}
    res.writeHead(200,{...SEC,"Content-Type":TYPES[path.extname(file).toLowerCase()]||"application/octet-stream","Content-Length":st.size,"Cache-Control":"no-cache"});
    if(req.method==="HEAD"){res.end();return;}
    fs.createReadStream(file).pipe(res);
  });
}
const handler=(req,res)=>{
  const url=new URL(req.url,"http://localhost");
  if(url.pathname.startsWith("/api/"))app.handle(req,res);
  else if(req.method==="GET"||req.method==="HEAD")serveStatic(req,res,url);
  else{res.writeHead(405,SEC);res.end();}
};
/* HTTPS when VV_TLS_KEY and VV_TLS_CERT point to PEM files; plain HTTP otherwise (see PRODUCTION.md). */
const TLS_KEY=process.env.VV_TLS_KEY,TLS_CERT=process.env.VV_TLS_CERT,TLS=!!(TLS_KEY&&TLS_CERT),SCHEME=TLS?"https":"http";
let server;
if(TLS){
  let key,cert;
  try{key=fs.readFileSync(TLS_KEY);cert=fs.readFileSync(TLS_CERT);}
  catch(e){console.error("\n*** TLS is enabled but the key or certificate could not be read: "+e.message+"\n    Check that VV_TLS_KEY and VV_TLS_CERT point to readable PEM files. ***\n");process.exit(1);}
  server=require("node:https").createServer({key,cert},handler);
}else server=http.createServer(handler);
server.on("error",e=>{
  if(e.code==="EADDRINUSE"){console.log(`The ERP is already running on port ${PORT}. Open http://localhost:${PORT} in the browser.\nTo run a second copy, use another port: node server/server.js --port=8092`);process.exit(0);}
  throw e;
});
server.listen(PORT,LAN?"0.0.0.0":"127.0.0.1",()=>{
  console.log(`Vidyaa Vikas ERP is running: ${SCHEME}://localhost:${PORT}`);
  if(TLS)console.log("TLS: on (certificate "+TLS_CERT+")");
  if(LAN){Object.values(os.networkInterfaces()).flat().filter(i=>i&&i.family==="IPv4"&&!i.internal).forEach(i=>console.log(`  on this Wi-Fi: ${SCHEME}://${i.address}:${PORT}`));}
  console.log("Data: "+(require("./kv.js").kind==="upstash"?"the shared Upstash store":path.join(DATA,"kv.db")));
});
/* timed jobs (online, Vercel Cron and ordinary requests run them) */
setInterval(()=>app.jobs(false).catch(e=>console.error("jobs:",e.message)),15e3).unref();
module.exports={server};
