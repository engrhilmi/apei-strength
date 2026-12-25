#!/usr/bin/env node
/* Publish only after all signed native builds and regression tests pass. Stable channel assets are uploaded last. */
const fs=require("fs"),path=require("path"),{execFileSync}=require("child_process"),crypto=require("crypto");
const repo=process.env.GITHUB_REPOSITORY,root=process.argv[2],version=require("../packaging/tauri/src-tauri/tauri.conf.json").version;
if(!/^[\w.-]+\/[\w.-]+$/.test(repo||"")||!/^\d+\.\d+\.\d+$/.test(version)||!root)throw Error("Invalid release configuration");
const [a,b,c]=version.split(".").map(Number),versionCode=a*10000+b*100+c;
const gh=(...args)=>execFileSync("gh",args,{encoding:"utf8",stdio:["ignore","pipe","inherit"]});
const cmp=(x,y)=>{const X=x.split(".").map(Number),Y=y.split(".").map(Number);for(let i=0;i<3;i++)if(X[i]!==Y[i])return X[i]-Y[i];return 0;};
const base="https://github.com/"+repo+"/releases/download/";
const list=["own","demo","full"].map(edition=>{
 const exe=path.join(root,"Strength-Portal-"+edition+"-exe"),apk=path.join(root,"Strength-Portal-"+edition+"-apk","Strength-Portal.apk"),setup=path.join(exe,"Strength-Portal-Setup.exe"),portable=path.join(exe,"Strength-Portal-portable.exe"),sigFiles=fs.readdirSync(exe).filter(x=>x.endsWith(".exe.sig"));
 if(sigFiles.length!==1)throw Error("Expected exactly one signed NSIS installer signature for "+edition);
 for(const f of [setup,portable,apk])if(fs.statSync(f).size<10000)throw Error("Invalid binary: "+f);
 const signature=fs.readFileSync(path.join(exe,sigFiles[0]),"utf8").trim();if(!signature||!/^[-+/=A-Za-z0-9\s]+$/.test(signature))throw Error("Invalid signature");
 const tag="managed-"+edition+"-v"+version,channel="managed-"+edition,sha256=crypto.createHash("sha256").update(fs.readFileSync(apk)).digest("hex");
 const data={version,edition,required:true,notes:"Required Strength Portal update "+version,pub_date:new Date().toISOString(),platforms:{"windows-x86_64":{signature,url:base+tag+"/Strength-Portal-Setup.exe"}},android:{url:base+tag+"/Strength-Portal.apk",sha256,versionCode}};
 return {edition,tag,channel,data,files:[setup,portable,apk]};
});
// Refuse replacement/downgrade of an already published channel.
for(const v of list){let prior;try{prior=JSON.parse(gh("release","view",v.channel,"--repo",repo,"--json","body")).body;}catch(e){if(e.status!==1)throw e;}if(prior){let p;try{p=JSON.parse(prior);}catch{throw Error("Unexpected existing managed channel "+v.channel);}if(p.version&&cmp(p.version,version)>=0)throw Error("Version must be newer than existing "+v.channel+" ("+p.version+")");}}
for(const v of list){try{gh("release","view",v.tag,"--repo",repo);}catch{gh("release","create",v.tag,"--repo",repo,"--title","Strength Portal "+v.edition+" "+version,"--notes","Signed native application installers.");}gh("release","upload",v.tag,...v.files,"--repo",repo,"--clobber");}
for(const v of list){const dir=path.join(root,"manifest-"+v.edition);fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,"update.json"),body=JSON.stringify(v.data);fs.writeFileSync(file,body);
 try{gh("release","view",v.channel,"--repo",repo);}catch{gh("release","create",v.channel,"--repo",repo,"--title","Managed updates — "+v.edition,"--notes",body,"--latest=false");}
 gh("release","upload",v.channel,file,"--repo",repo,"--clobber");gh("release","edit",v.channel,"--repo",repo,"--notes",body,"--latest=false");console.log("Published "+v.edition+" "+version);}
