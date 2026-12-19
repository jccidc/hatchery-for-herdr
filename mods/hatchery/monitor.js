import {div} from "gpui-kit";
import {exec,window,theme} from "herdr";
import {row,col,label,collection} from "./ui.js";
import {current} from "./store.js";

const gib=1024**3;
const valid=n=>Number.isFinite(n)&&n>=0;
const pct=n=>Math.min(100,Math.max(0,n));
function memory(available,total,used,limit){
  const readings={};
  if(valid(available)&&total>0&&total>=available)readings.RAM=[total-available,total];
  if(valid(used)&&limit>0)readings.Commit=[used,limit];
  return readings;
}
function windowsReadings(cpu,free,used,limit,mb){
  if(![cpu,free,used,limit,mb].every(valid)||!mb||free>mb||!limit)
    throw Error("Incomplete Windows counters");
  return {CPU:[pct(cpu),100],...memory(free/1024,mb/1024,used/gib,limit/gib)};
}
export function windowsSample(text,mb){
  // typeperf quotes every field. The timestamp and the decimal separator vary by locale.
  for(const row of text.split(/\r?\n/)){
    const match=/^"(.+)"$/.exec(row.trim());
    if(!match)continue;
    const fields=match[1].split(/"\s*,\s*"/).slice(1);
    if(fields.length!==4||fields.some(x=>!/^\d+(?:[.,]\d+)?$/.test(x.trim())))continue;
    return windowsReadings(...fields.map(x=>Number(x.replace(",","."))),mb);
  }
  throw Error("No Windows counters");
}
const shell=["-NoProfile","-NonInteractive","-Command"];
const query=[
  "$ErrorActionPreference='Stop'",
  "$p=Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter \"Name='_Total'\"",
  "$m=Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory",
  "$o=Get-CimInstance Win32_OperatingSystem",
  "ConvertTo-Json -Compress -InputObject @($p.PercentProcessorTime,$m.AvailableMBytes,$m.CommittedBytes,$m.CommitLimit,($o.TotalVisibleMemorySize / 1024))"
].join(";");
export async function readWindows(view,read=output){
  if(!view.useCim){
    try{
      if(!view.physical)view.physical=Number(await read("powershell.exe",[...shell,
        "[math]::Round((Get-CimInstance Win32_OperatingSystem).TotalVisibleMemorySize / 1024)"]));
      return windowsSample(await read("typeperf",["\\Processor(_Total)\\% Processor Time","\\Memory\\Available MBytes",
        "\\Memory\\Committed Bytes","\\Memory\\Commit Limit","-sc","1"]),view.physical);
    }catch{ /* The English counter paths may be unavailable. */ }
  }
  const values=JSON.parse(await read("powershell.exe",[...shell,query]));
  if(!Array.isArray(values)||values.length!==5)throw Error("Missing CIM sample");
  const stats=windowsReadings(...values);
  // Only stick with the alternate reader once it has returned a complete sample.
  view.useCim=true;
  return stats;
}
export function linuxSample(text,prev){
  const ticks=text.match(/^cpu\s+([\d ]+)/m)?.[1].trim().split(/\s+/).slice(0,8).map(Number);
  if(!ticks||ticks.length<5)throw Error("No CPU sample");
  const total=ticks.reduce((a,b)=>a+b),idle=ticks[3]+ticks[4];
  const value=k=>Number(text.match(new RegExp("^"+k+":\\s+(\\d+)","m"))?.[1])/1048576;
  const result=memory(value("MemAvailable"),value("MemTotal"),value("Committed_AS"),value("CommitLimit"));
  if(prev&&total>prev.total)result.CPU=[pct(100*(1-(idle-prev.idle)/(total-prev.total))),100];
  return {result,total,idle};
}
export function macSample(text){
  const idle=[...text.matchAll(/([\d.]+)% idle/g)].pop();
  const ram=[...text.matchAll(/PhysMem:\s*([\d.]+)([MGT]) used.*?,\s*([\d.]+)([MGT]) unused/g)].pop();
  if(!idle||!ram)throw Error("No top sample");
  const gb=(n,unit)=>n*({M:1/1024,G:1,T:1024})[unit];
  const used=gb(ram[1],ram[2]),free=gb(ram[3],ram[4]);
  if(!valid(Number(idle[1]))||idle[1]>100||!valid(used)||!valid(free)||!(used+free>0))throw Error("Invalid top sample");
  return {CPU:[pct(100-idle[1]),100],RAM:[used,used+free]};
}
async function output(command,args){
  const r=await exec(command,args,{timeout:9500});
  if(r.code!==0)throw Error("Counters unavailable");
  return r.stdout;
}
export function startMeter(view,cx){
  const tick=c=>{
    if(view.reading||!window()?.visible||current().prefs.meters===false)return;
    view.reading=true;
    c.spawn(async ctx=>{
      try{
        if(window().platform==="windows")view.stats=await readWindows(view);
        else if(window().platform==="macos")view.stats=macSample(await output("top",["-l","2","-n","0","-s","1"]));
        else{
          view.previous=linuxSample(await output("cat",["/proc/stat","/proc/meminfo"]),view.previous);
          view.stats=view.previous.result;
        }
      }catch{view.stats=null;}
      finally{view.reading=false;ctx.notify();}
    });
  };
  cx.timer.after(800,tick);
  cx.timer.every(10000,tick);
}
export function meters(view){
  const t=theme(),small=view.width<162;
  const panel=col().id("resources").size_full().bg(t.chrome).justify_center().gap(5).px(small?3:13)
    .on_size_change((sz,cx)=>{if(view.width!==sz.width){view.width=sz.width;cx.notify();}})
    .cursor_pointer().tooltip("Local system usage / open workspace settings")
    .on_click(()=>collection(null,"Settings"));
  if(!view.stats)return panel.child(label(view.stats===null?"System counters unavailable":"Reading system usage...",11,t.muted));
  for(const key of ["CPU","RAM","Commit"]){
    const values=view.stats[key];
    if(!values)continue;
    const [used,total]=values,n=Math.round(100*used/total),alert=n>=(key==="RAM"?80:90);
    const color=alert?t.blocked:key==="CPU"?t.done:t.accent;
    const line=key==="CPU"?n+"%":used.toFixed(1)+" / "+total.toFixed(1)+" GB   "+n+"%";
    panel.child(col().gap(2).tooltip(key+"  "+line)
      .child(row().justify_between().child(label(small?key.slice(0,3):key,11,t.muted))
        .when(!small,r=>r.child(label(line,11,alert?color:t.foreground))))
      .child(div().w_full().h(4).rounded(2).bg(t.raised)
        .child(div().h(4).rounded(2).bg(color).w(pct(n)+"%"))));
  }
  return panel;
}
