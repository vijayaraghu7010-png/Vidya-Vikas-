"use strict";
/* =====================================================================
   A small SMTP client (no npm packages), enough to send plain-text
   emails through the school's mail account, e.g. Gmail with an app
   password: host smtp.gmail.com, port 465 (SSL) or 587 (STARTTLS).
   ===================================================================== */
const net=require("node:net"),tls=require("node:tls"),os=require("node:os"),crypto=require("node:crypto");

function b64(s){return Buffer.from(String(s),"utf8").toString("base64");}
function encHeader(s){s=String(s||"");return /^[\x20-\x7e]*$/.test(s)?s:"=?UTF-8?B?"+b64(s)+"?=";}
function addrOf(s){const m=/<([^>]+)>/.exec(String(s||""));return (m?m[1]:String(s||"")).trim();}
const okAddr=a=>/^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(a);

function message({from,fromName,to,toName,subject,text}){
  const body=b64(String(text||"").replace(/\r?\n/g,"\r\n")).replace(/.{1,76}/g,"$&\r\n");
  const domain=(addrOf(from).split("@")[1]||"localhost");
  return [
    "From: "+(fromName?encHeader(fromName)+" ":"")+"<"+addrOf(from)+">",
    "To: "+(toName?encHeader(toName)+" ":"")+"<"+addrOf(to)+">",
    "Subject: "+encHeader(subject),
    "Date: "+new Date().toUTCString().replace("GMT","+0000"),
    "Message-ID: <"+crypto.randomBytes(12).toString("hex")+"@"+domain+">",
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",body
  ].join("\r\n");
}

/* send one email. cfg: {host,port,user,pass,from,fromName,secure}. Resolves on success, rejects with a readable error. */
function sendMail(cfg,mail){
  return new Promise((resolve,reject)=>{
    const to=addrOf(mail.to);
    if(!okAddr(to))return reject(new Error("The email address "+(to||"(none)")+" doesn't look right."));
    if(!cfg||!cfg.host||!cfg.from)return reject(new Error("The school's mail account is not set up."));
    const port=+cfg.port||587,secure=cfg.secure!=null?!!cfg.secure:port===465;
    let sock,buf="",done=false,step=0,upgraded=false;
    const timer=setTimeout(()=>fail(new Error("The mail server did not answer in time.")),30000);
    function fail(e){if(done)return;done=true;clearTimeout(timer);try{sock&&sock.destroy();}catch(x){}reject(e);}
    function finish(){if(done)return;done=true;clearTimeout(timer);try{sock.end();}catch(x){}resolve(true);}
    const send=l=>sock.write(l+"\r\n");
    const host=os.hostname().replace(/[^A-Za-z0-9.-]/g,"")||"localhost";
    /* the conversation, one step per server reply */
    const plan=[];
    function onReply(code,lines){
      const want=plan[step];if(!want)return;
      if(!want.ok.includes(code)){
        const txt=lines.join(" ").replace(/^\d{3}[ -]/,"");
        return fail(new Error(code===535||code===534?"The mail server refused the user name or password. For Gmail use an app password.":"Mail server: "+code+" "+txt.slice(0,160)));
      }
      step++;want.then&&want.then(lines);
    }
    function attach(s){
      s.setEncoding("utf8");
      s.on("data",d=>{buf+=d;let i;const lines=[];
        while((i=buf.indexOf("\n"))>=0){const l=buf.slice(0,i).replace(/\r$/,"");buf=buf.slice(i+1);lines.push(l);
          if(/^\d{3} /.test(l)||/^\d{3}$/.test(l)){const code=+l.slice(0,3);const all=lines.splice(0);onReply(code,all);}}});
      s.on("error",e=>fail(new Error("Couldn't reach the mail server: "+e.message)));
      s.on("close",()=>{if(!done)fail(new Error("The mail server closed the connection."));});
    }
    const ehlo=()=>send("EHLO "+host);
    let caps=[];
    plan.push({ok:[220],then:ehlo});
    plan.push({ok:[250],then:l=>{caps=l;
      if(!secure&&!upgraded&&caps.some(x=>/STARTTLS/i.test(x))){plan.splice(step,0,{ok:[220],then:()=>{
          const plain=sock;plain.removeAllListeners("data");plain.removeAllListeners("close");plain.removeAllListeners("error");
          sock=tls.connect({socket:plain,servername:cfg.host},()=>{upgraded=true;plan.splice(step,0,{ok:[250],then:l2=>{caps=l2;auth();}});ehlo();});attach(sock);}});
        send("STARTTLS");return;}
      auth();}});
    function auth(){
      if(cfg.user&&cfg.pass){
        plan.splice(step,0,{ok:[334],then:()=>send(b64(cfg.user))},{ok:[334],then:()=>send(b64(cfg.pass))},{ok:[235],then:mailFrom});
        send("AUTH LOGIN");
      }else mailFrom();
    }
    function mailFrom(){
      plan.splice(step,0,{ok:[250],then:()=>send("RCPT TO:<"+to+">")},{ok:[250,251],then:()=>send("DATA")},{ok:[354],then:()=>{
        const msg=message({from:cfg.from,fromName:cfg.fromName,to,toName:mail.toName,subject:mail.subject,text:mail.text}).replace(/^\./gm,"..");
        sock.write(msg+"\r\n.\r\n");}},{ok:[250],then:()=>{send("QUIT");finish();}});
      send("MAIL FROM:<"+addrOf(cfg.from)+">");
    }
    try{
      sock=secure?tls.connect({host:cfg.host,port,servername:cfg.host}):net.connect({host:cfg.host,port});
      attach(sock);
    }catch(e){fail(e);}
  });
}
module.exports={sendMail,okAddr};
