import {appHome,exec,shared,setShared,readTextFile,writeTextFile,terminals,agents,window as hostWindow} from "herdr";
import {profile,traits,personality} from "./profile.js";
import {chime} from "./sound.js";
import {soundLevel,quiet,roster,speciesName,tiers,thoughtLocation} from "./rules.js";
import {current} from "./store.js";

const dueKey="hatchery.nextThought", minute=60000;
const moods=["a bug detective","patient and kind","chaotic and surprising","wise and calm","dryly sarcastic"];
export const delay=()=>minute*(15+Math.random()*5);
export function voice(p,status,since) {
  const {name,scores}=profile(p);
  const pair=traits.map((_,i)=>i).sort((a,b)=>scores[b]-scores[a]).slice(0,2);
  const minutes=since>0?Math.floor((Date.now()-since)/minute):0;
  const focus={
    working:"Report a concrete step, result or bottleneck. If useful, say what to watch next.",
    blocked:"Lead with the exact decision or input needed. State the consequence only when visible.",
    done:"Name the outcome and any remaining check. Distinguish a finished turn from a successful result."
  }[status];
  return [
    "Speak in first person as "+name+", a "+tiers[roster[p.type].stars]+" "+speciesName(p)+".",
    "Personality: "+personality(p)+". Friendly, never cruel. "+pair.map(i=>moods[i]).join(" and ")+".",
    traits.map((label,i)=>label+" "+scores[i]).join(", ")+".",
    "Your coding agent is "+({working:"working",blocked:"waiting for help",done:"finished"})[status]+".",
    minutes>0?"This status has lasted "+minutes+" min. That clock does not time individual steps.":"",
    focus,
    "Write a useful work update in one or two short sentences, up to 240 characters. Lead with the facts.",
    "Use only evidence visible in the excerpt. Prefer a real count, comparison, test result or change when present.",
    "Never infer success, delay, a stuck job or a need for approval from the clock or status alone.",
    "Keep any suggestion separate from the facts. A little personality is fine after the update. No name prefix, greetings or filler.",
    "If there is no concrete work detail to report, output exactly NO_UPDATE."
  ].join(" ");
}

export function speakers(list,terms,shown,state) {
  const roots=new Set(terms.filter(t=>!t.parent).map(t=>t.address));
  return list.filter(a=>/^t[0-9a-z]+$/i.test(a.address) && roots.has(a.address) && shown.has(a.address) &&
    ["working","blocked","done"].includes(a.status) && state.pets[a.address]?.stage);
}

export const providers={claude:"Claude Haiku",codex:"Codex"};
export function selectProvider(s,provider) {
  if(!Object.hasOwn(providers,provider) || provider===s.prefs.thoughtProvider) return false;
  setThoughts(s,false);
  s.prefs.thoughtProvider=provider;
  return true;
}
export function setThoughts(s,on) {
  if(on&&thoughtLocation(s.prefs)==="Off")s.prefs.thoughtLocation="Sidebar";
  s.prefs.thoughts=on;
  s.prefs.thoughtVersion=(s.prefs.thoughtVersion||0)+1;
  setShared(dueKey,on?Date.now()+delay():0);
}

async function log(event) {
  try {
    const path=appHome()+"/data/hatchery/thoughts.log", old=await readTextFile(path);
    const lines=(old||"").split("\n").slice(-499);
    await writeTextFile(path,lines.join("\n")+new Date().toISOString()+" "+event+"\n",old);
  } catch { console.log("Hatchery could not save the thought log"); }
}

export async function presence(platform=hostWindow()?.platform,run=exec) {
  if(platform==="macos"){
    const r=await run("/usr/sbin/ioreg",["-c","IOHIDSystem","-r","-d","1"],{timeout:4000});
    const ns=r.stdout?.match(/"HIDIdleTime"\s*=\s*(\d+)/)?.[1];
    if(!r.code&&ns)return Number(ns)/1e6;
    throw Error("Input activity unavailable");
  }
  if(platform==="linux"){
    // Native Wayland idle services first. XWayland alone misses Wayland input.
    for(const [dest,path,method,unit] of [
      ["org.gnome.Mutter.IdleMonitor","/org/gnome/Mutter/IdleMonitor/Core","org.gnome.Mutter.IdleMonitor.GetIdletime",1],
      ["org.freedesktop.ScreenSaver","/ScreenSaver","org.freedesktop.ScreenSaver.GetSessionIdleTime",1000]
    ]){
      try{
        const r=await run("gdbus",["call","--session","--dest",dest,"--object-path",path,"--method",method],{timeout:2200});
        const idle=r.stdout?.trim().match(/^\((?:uint(?:32|64) )?(\d+),?\)$/)?.[1];
        if(!r.code&&idle)return Number(idle)*unit;
      }catch{/* Try the next available desktop service. */}
    }
    const r=await run("xprintidle",[],{timeout:3000});
    if(!r.code&&/^\d+$/.test(r.stdout.trim()))return Number(r.stdout);
    throw Error("Input activity unavailable");
  }
  if(platform!=="windows")throw Error("Unknown platform");
  const r=await run("powershell.exe",["-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass",
    "-File",appHome()+"/mods/hatchery/idle.ps1"],{timeout:12000});
  if(r.code || !/^\d+$/.test(r.stdout.trim())) throw Error();
  return Number(r.stdout);
}
async function generate(addr,p,status,provider,since) {
  const r=await exec("node",[appHome()+"/mods/hatchery/thought-worker.mjs",addr,voice(p,status,since),provider],{timeout:140000});
  if(r.code) return {error:"Check Node.js and "+providers[provider]};
  return JSON.parse(r.stdout);
}

export class Thoughts {
  constructor() {
    this.failures=0;
    this.shown=new Set();
    this.lastRequest=new Map();
  }
  eligible(s){
    const target=thoughtLocation(s.prefs);
    if(target==="Off")return [];
    return speakers(agents(),terminals(),this.shown,s).filter(a=>target!=="Terminal"||a.focused);
  }
  available() {
    const w=hostWindow();
    return !this.closed && w?.visible && ["windows","macos","linux"].includes(w.platform) && Date.now()-this.drawn<75000 &&
      current().prefs.thoughts && thoughtLocation(current().prefs)!=="Off" && !quiet(current().prefs);
  }
  matches(item) {
    const s=current();
    return this.available() && s.prefs.thoughtVersion===item.version && s.prefs.thoughtProvider===item.provider &&
      s.pets[item.addr]?.gene===item.gene &&
      this.eligible(s).some(a=>a.address===item.addr&&a.tab===item.tab&&a.status===item.status&&a.since===item.since);
  }
  visible(s) {
    const item=this.item;
    if(item && (!s.prefs.thoughts || ["Terminal","Off"].includes(thoughtLocation(s.prefs)) || quiet(s.prefs) || item.until<=Date.now() ||
      s.prefs.thoughtVersion!==item.version || s.prefs.thoughtProvider!==item.provider || s.pets[item.addr]?.gene!==item.gene)) this.item=null;
    return this.item;
  }
  display(item,cx) {
    const s=current();
    const mode=thoughtLocation(s.prefs);
    if(mode==="Off")return;
    const posted=this.route?.(item,s);
    if(mode==="Terminal"&&!posted)return;
    if(!item.error)this.onMessage?.(item,s);
    if(!item.error) chime(soundLevel(s.prefs,s.pets[item.addr]),"message")
      .catch(err=>console.log("Hatchery message: "+err));
    if(mode==="Terminal")return;
    this.item={...item,until:Date.now()+20000};
    cx.notify();
    cx.timer.after(20000,c=>c.notify());
  }
  async tick(cx,check=presence,ask=generate) {
    if(this.busy || !this.available()) return;
    const now=Date.now(), due=Number(shared(dueKey));
    if(due>now && due<=now+20*minute) return;
    const claim=now+delay();
    setShared(dueKey,claim);
    const s=current(), list=this.eligible(s);
    for(const [addr,since] of this.lastRequest){
      if(!list.some(a=>a.address===addr&&a.status==="blocked"&&a.since===since))this.lastRequest.delete(addr);
    }
    if(!list.length) return log("Skipped, no eligible agent");
    // Give a fresh decision priority, without repeating a parked request every cycle.
    const pending=list.filter(a=>a.status==="blocked"&&!this.lastRequest.has(a.address));
    const pool=pending.length?pending:list.filter(a=>!this.lastRequest.has(a.address));
    if(!pool.length)return log("Skipped, still waiting on the same input");
    const a=pool[Math.floor(Math.random()*pool.length)], p=s.pets[a.address];
    const provider=s.prefs.thoughtProvider;
    if(!Object.hasOwn(providers,provider)) return;
    const item={addr:a.address,tab:a.tab,gene:p.gene,version:s.prefs.thoughtVersion,provider,status:a.status,since:a.since};
    if(this.version!==item.version) {this.failures=0;this.version=item.version;}
    this.busy=true;
    let reason="Presence check failed";
    try {
      if(await check()>=10*minute) {
        if(shared(dueKey)===claim) setShared(dueKey,now);
        if(!this.away) await log("Away, waiting for input");
        this.away=true;
        return;
      }
      this.away=false;
      if(!this.matches(item)) return await log("Skipped, agent changed");
      reason="Check Node.js installation";
      const result=await ask(a.address,p,a.status,provider,a.since);
      if(!this.matches(item)) return await log("Discarded stale reply");
      if(a.status==="blocked"&&a.since>0&&(result.text||result.skip))this.lastRequest.set(a.address,a.since);
      if(result.skip){this.failures=0;return await log(result.skip);}
      if(!result.text) { reason=result.error||"No reply"; throw Error(); }
      this.failures=0;
      this.display({...item,text:result.text},cx);
      await log("Thought shown for "+a.address+" / "+providers[provider]);
    } catch {
      if(!this.matches(item)) return;
      if(++this.failures>=3) {
        this.failures=0;
        this.display({...item,text:"Can't think: "+reason,error:true},cx);
      }
      await log("Failure for "+a.address+" / "+reason);
    } finally { this.busy=false; }
  }
}
