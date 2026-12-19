// Optional local helper. Only the installed copy can grant permission to update its own Herdr home.
import {execFileSync,spawn} from "node:child_process";
import {createHash,randomUUID} from "node:crypto";
import {existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from "node:fs";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {setTimeout as delay} from "node:timers/promises";
const here=fileURLToPath(import.meta.url),root=resolve(dirname(here),"../..");
const repo="jccidc/hatchery-for-herdr";
const windows=process.platform==="win32";
const folder="mods/hatchery",stateDir=join(root,"data/hatchery"),status=join(stateDir,"delivery.json");
const digest=data=>createHash("sha256").update(data).digest("hex");
const read=path=>JSON.parse(readFileSync(path,"utf8"));
function requireThat(ok,message){if(!ok)throw new Error(message);}
const releasePattern=/^v(\d{1,5})\.(\d{1,5})\.(\d{1,5})(?:-beta\.(\d{1,5}))?$/;
export function compare(a,b){
  const parts=v=>releasePattern.exec(v)?.slice(1).map(n=>Number(n??100000));
  const x=parts(a),y=parts(b);
  requireThat(x&&y,"Invalid version");
  for(let i=0;i<4;i++)if(x[i]!==y[i])return x[i]-y[i];
  return 0;
}
export function available(list,version){
  const releases=[];
  for(const r of list){
    const tag=r.tag_name;
    if(r.draft||!releasePattern.test(tag)||compare(tag,version)<=0)continue;
    const asset=r.assets?.find(a=>a.name==="Hatchery-"+tag+".zip"&&a.state==="uploaded");
    if(!asset||!/^sha256:[a-f0-9]{64}$/.test(asset.digest)||asset.size<1||asset.size>250*1024*1024)continue;
    const clean=(s,n)=>String(s||"").replace(/[\x00-\x1f]+/g," ").trim().slice(0,n);
    const notes=String(r.body||"").split(/\r?\n/).filter(l=>l.startsWith("- ")).slice(0,4).map(l=>clean(l.slice(2),134));
    releases.push({tag,title:clean(r.name,76),notes,sha:asset.digest.slice(7),size:asset.size});
  }
  return releases.sort((a,b)=>compare(b.tag,a.tag))[0]||null;
}
function run(command,args,timeout=45000){
  return execFileSync(command,args,{encoding:"utf8",stdio:["ignore","pipe","pipe"],windowsHide:true,timeout,
    maxBuffer:8*1024*1024,env:{...process.env,GH_PROMPT_DISABLED:"1",GH_NO_UPDATE_NOTIFIER:"1",GH_HOST:"github.com"}});
}
export function releaseNotes(rows){
  const clean=s=>String(s||"").replace(/[\x00-\x1f]+/g," ").trim().slice(0,240);
  return rows.filter(r=>!r.draft&&releasePattern.test(r.tag_name)).slice(0,10).map(r=>({
    tag:r.tag_name,title:clean(r.name),letter:clean(/^Village Post:[ \t]*(.+)$/mi.exec(r.body||"")?.[1]),
    notes:String(r.body||"").split(/\r?\n/).map(clean).filter(Boolean).slice(0,12)
  }));
}
function latest(version){
  try{
    const rows=JSON.parse(run("gh",["api","--hostname","github.com","repos/"+repo+"/releases?per_page=20"]));
    return {release:available(rows,version),history:releaseNotes(rows)};
  }catch{throw Error("Check your connection and sign in with gh auth login.");}
}
function plain(path,directory=false){
  const entry=lstatSync(path);
  requireThat(directory?entry.isDirectory():entry.isFile(),"Linked or invalid install path.");
}
function safeHome(home){
  for(const path of ["mods",folder,"data","data/hatchery","themes","layouts"])plain(join(home,path),true);
}
const protectedFiles=["layouts/hatchery.json","themes/vale-morning.json","themes/vale-midnight.json","themes/vale-dusk.json"];
export function unchanged(home){
  safeHome(home);
  const mod=join(home,folder),marker=join(mod,"vale-install.txt"),record=join(mod,"vale-checksums.json");
  requireThat(existsSync(record)&&existsSync(marker),"Only managed installs can update automatically.");
  plain(marker);plain(record);
  requireThat(readFileSync(marker,"utf8").trim()===(windows?"Hatchery-Windows-v1":"Hatchery-portable-v1"),"Installer mismatch.");
  // Installers copy the package record verbatim. Resolve its paths under the Herdr home.
  const recordPaths=read(record);
  const manifest=Object.hasOwn(recordPaths,"hatchery/main.js")?Object.fromEntries(
    Object.entries(recordPaths).map(([name,hash])=>[
      name.startsWith("hatchery/")?"mods/"+name:name==="hatchery.json"?"layouts/"+name:
        name.startsWith("vale-")?"themes/"+name:name,hash
    ])
  ):recordPaths;
  const files=new Set(Object.keys(manifest).filter(name=>name.startsWith(folder+"/")||protectedFiles.includes(name)));
  for(const key of [...protectedFiles,folder+"/main.js",folder+"/update-worker.mjs"])requireThat(files.has(key),"Missing install record.");
  const check=name=>{
    const path=join(home,name);
    plain(path);
    requireThat(files.delete(name)&&digest(readFileSync(path))===manifest[name],"Local changes detected. Update manually to keep your edits.");
  };
  protectedFiles.forEach(check);
  function walk(dir){
    for(const entry of readdirSync(join(home,dir),{withFileTypes:true})){
      const name=dir+"/"+entry.name;
      if(entry.isDirectory()){plain(join(home,name),true);walk(name);continue;}
      if(dir===folder&&/^(vale-install\.txt|vale-checksums\.json|[\w-]+\.d\.ts|jsconfig\.json)$/.test(entry.name))continue;
      check(name);
    }
  }
  walk(folder);
  requireThat(!files.size,"Installed files missing. Review your copy first.");
}
export function verifyAsset(bytes,release){
  requireThat(bytes.length===release.size&&digest(bytes)===release.sha,"Release verification failed. Nothing installed.");
}
function save(record){
  const temp=status+"."+randomUUID();
  writeFileSync(temp,JSON.stringify(record),{flag:"wx"});
  renameSync(temp,status);
}
function busy(){
  if(windows)return /"herdr-app\.exe"/i.test(run("tasklist.exe",["/FI","IMAGENAME eq herdr-app.exe","/FO","CSV","/NH"]));
  return run("ps",["-A","-o","comm="]).split("\n").some(line=>/(^|\/)(herdr-app|herdr)$/i.test(line.trim()));
}
function unpack(file,dir,release){
  verifyAsset(readFileSync(file),release);
  const entries=(windows?run("tar.exe",["-tf",file]):run("python3",["-I","-c","import sys,zipfile;print('\\n'.join(zipfile.ZipFile(sys.argv[1]).namelist()))",file])).trim().split(/\r?\n/);
  requireThat(entries.length<5000&&entries.every(name=>/^[a-zA-Z0-9_-][\w.\/-]*$/.test(name)&&!name.includes("..")),"Invalid package layout.");
  mkdirSync(dir);
  if(windows)run("tar.exe",["-xf",file,"-C",dir],120000);
  else run("python3",["-I","-m","zipfile","-e",file,dir],120000);
  requireThat("v"+readFileSync(join(dir,"VERSION.txt"),"utf8").trim()===release.tag,"Unexpected package version.");
}
async function waitForExit(id,release){
  const dir=join(stateDir,id),file=join(dir,"package.zip");
  const mine=()=>existsSync(status)&&read(status).id===id;
  try{
    for(let i=0;i<8664;i++){
      if(!mine())return;
      if(!busy()){
        await delay(2000);
        if(!mine())return;
        if(!busy()){
          const stage=join(dir,"verified");
          unpack(file,stage,release);
          unchanged(root);
          if(!mine())return;
          requireThat(!busy(),"Herdr reopened. Please retry.");
          save({id,stage:"installing",tag:release.tag});
          if(windows)run("powershell.exe",["-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass","-File",
            join(stage,"Install-Hatchery.ps1"),"-Action","Update","-AppDirectory",root],300000);
          else run("python3",["-I",join(stage,"install.py"),"update","--home",root],300000);
          save({stage:"done",tag:release.tag});
          return;
        }
      }
      await delay(i<30?2000:10000);
    }
    throw Error("Update expired after 24 hours.");
  }catch(err){
    if(mine())save({stage:"error",tag:release.tag,error:err.message.startsWith("Local changes")?err.message:
      "Update could not finish. Check your install and backup before retrying."});
  }finally{rmSync(dir,{recursive:true,force:true});}
}
async function main([mode,version,tag,sha]){
  requireThat(repo,"No release channel configured.");
  if(mode==="wait"){
    requireThat(/^delivery-[A-Za-z0-9]{6}$/.test(version)&&releasePattern.test(tag)&&/^[a-f0-9]{64}$/.test(sha),"Invalid update");
    const queued=read(status);
    requireThat(queued.id===version&&queued.tag===tag&&queued.stage==="waiting","Cancelled");
    await waitForExit(version,{tag,sha,size:queued.size});
    return;
  }
  const {release,history}=latest(version);
  if(mode==="check")return {release,history,managed:existsSync(join(root,folder,"vale-checksums.json"))&&existsSync(join(root,folder,"vale-install.txt"))};
  requireThat(mode==="queue"&&release&&release.tag===tag&&release.sha===sha,"Release changed. Check again.");
  unchanged(root);
  if(existsSync(status)){
    const order=read(status);
    requireThat(!(order.stage==="waiting"&&Date.now()-order.time<86400000),"An update is already queued.");
  }
  const dir=mkdtempSync(join(stateDir,"delivery-")),id=dir.slice(stateDir.length+1);
  try{
    const file=join(dir,"package.zip");
    run("gh",["release","download",tag,"--repo","github.com/"+repo,"--pattern","Hatchery-"+tag+".zip","--output",file],210000);
    verifyAsset(readFileSync(file),release);
    const queued={stage:"waiting",tag,id,size:release.size,time:Date.now()};
    save(queued);
    const child=spawn(process.execPath,[here,"wait",id,tag,sha],{detached:true,windowsHide:true,stdio:"ignore",cwd:stateDir});
    await new Promise((resolve,reject)=>{child.once("spawn",resolve);child.once("error",reject);});
    child.unref();
    return queued;
  }catch(err){
    rmSync(dir,{recursive:true,force:true});
    if(existsSync(status)&&read(status).id===id)save({stage:"error",error:"Could not start updater."});
    throw Error("Download or verification failed. Your installation was left alone.");
  }
}
if(process.argv[1]&&resolve(process.argv[1])===here){
  main(process.argv.slice(2)).then(result=>{if(result)console.log(JSON.stringify(result));})
    .catch(err=>console.log(JSON.stringify({error:err.code?"Check your installation, GitHub CLI access and disk space.":err.message})));
}
