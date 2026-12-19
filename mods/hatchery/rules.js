import {founders,pairings} from "./families.js";
import { beginJob, finishJob } from "./jobs.js";
import { award, meet, milestone } from "./progress.js";
export const tiers = ["","Common","Uncommon","Rare","Epic","Legendary"];
// Only the creature itself uses its species palette. All rarity cues share this key.
export const tierColors = ["","#b7c5db","#89dcb6","#86c7ff","#d8aaff","#ffd565"];
// Numeric IDs are save data. Append new families without reordering the originals.
export const roster = [
  ["Loomlet","#70efcf",2,"Loomwing"], ["Brasspip","#ffc06c",1,"Brasswarden"],
  ["Thistelle","#ceb1ff",3,"Thistalune"], ["Rilloom","#87c4ff",1,"Rillcrest"],
  ["Emberill","#ff8378",2,"Embercrown"], ["Mosswheel","#afe785",1,"Mossrover"],
  ["Plumquill","#ec98d4",3,"Plumplume"], ["Sunspool","#ffe17a",4,"Sunweaver"],
  ["Frostwick","#a6f1ff",2,"Frostspire"], ["Clinkroot","#d1dc85",1,"Clinkgrove"],
  ["Hushbell","#aeaaff",3,"Hushchime"], ["Duskweft","#f4a489",4,"Duskmantle"],
  ["Cobbit","#ffcf48",4,"Cobsidian"], ["Glimmerbot","#65eaff",5,"Glimmer Prime"],
  ["Driftfin","#71b5ff",2,"Driftrider"], ["Tufflet","#edae73",1,"Tuffpeak"],
  ["Moonmote","#afa0ef",3,"Moonveil"], ["Pipshroom","#fa8072",1,"Capkeeper"],
  ["Gearling","#eab576",2,"Gearsmith"], ["Glintail","#f494cc",3,"Glintflare"],
  ["Fizzen","#87e6b0",1,"Fizzforge"], ["Inkbob","#a19afa",2,"Inkwake"],
  ["Dewbud","#84d98a",1,"Dewblossom"], ["Cloudrum","#9edbfa",2,"Stormdrum"],
  ["Orbloom","#f5a1e5",3,"Orbitflower"]
].map(([name,spriteColor,stars,elder])=>({name,spriteColor,stars,elder,rarityColor:tierColors[stars]}));

export const speciesName = p => (p.variant==="Aurora"?"Aurora ":"")+(p.stage===4 ? roster[p.type].elder : roster[p.type].name);

for(const {name,spriteColor,stars,elder} of pairings){
  roster.push({name,spriteColor,stars,elder,rarityColor:tierColors[stars]});
}

// New chat eggs repeat common families. Saved eggs retain their original roll.
export function chatSpecies(gene,found=[]) {
  const pool=roster.slice(0,founders).flatMap((family,i)=>family.stars===1 && !found.includes(i)?[i]:[]);
  return pool[gene%pool.length];
}

// Only a protected town draw excludes previously discovered families.
export function speciesFor(gene,found=[]) {
  const weights=[0,10,7,4,2,1];
  const pool=roster.slice(0,founders).map((s,i)=>found.includes(i)?0:weights[s.stars]);
  if(!pool.some(Boolean))return speciesFor(gene);
  let draw=gene % pool.reduce((sum,n)=>sum+n,0);
  return pool.findIndex(n=>(draw-=n)<0);
}
export const stages = ["Egg","Baby","Teen","Adult","Elder"];
export const forms = ["Swift","Builder","Beacon"];
export const limits = [0,0,12,180,720];
const basePrefs={
  guided:false,reduced:false,group:"Timeline",sort:"Recent",thoughts:false,thoughtProvider:"claude",petCare:true,hideType:false,volume:40,show:true,bark:15,mute:false,quiet:false,start:22,end:7
};
export const initial = () => ({version:1,rev:0,pets:{},found:[],treats:0,sleeping:{},retired:[],total:roster.length,
  prefs:{...basePrefs,townStyle:"Cinematic",workspaceMotion:"Always",dockTown:true}});

export function seed(text) {
  let n = 2166136261;
  for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
}

export function egg(addr,rank=0) {
  const gene = seed(rank ? addr+"#"+rank : addr);
  return {addr,gene,type:chatSpecies(gene),stage:0,xp:0,finishes:0,volume:100,rank,mood:0,freeFeeds:2,treats:0,sinceMeal:0,sinceWater:0,habits:[0,0,0]};
}

export function upgrade(s) {
  // Older saves without town preferences retain Pixel and their layout visibility.
  s.prefs={...basePrefs,guided:s.found.length>0,...s.prefs};
  s.sleeping ??= {};
  s.treats ??= 0;
  s.retired ??= [];
  for (const [addr,p] of Object.entries(s.pets)) {
    const fresh=egg(addr,p.rank || 0);
    s.pets[addr]={...fresh,...p,type:p.type ?? fresh.type};
  }
  s.total=roster.length;
  return s;
}

export function predictedForm(p) {
  return p.form ?? (p.finishes ? p.habits.indexOf(Math.max(...p.habits)) : 2);
}

function advance(p) {
  while (p.stage+1 < limits.length && p.xp >= limits[p.stage+1]) p.stage++;
  if (p.stage>=3 && p.form===undefined) p.form=predictedForm(p);
}

const reserves=[
  {name:"Food",icon:"apple",key:"sinceMeal",max:7,warning:4,low:"Hungry",empty:"Starving",color:"#97e7b0"},
  {name:"Water",icon:"drop",key:"sinceWater",max:6,warning:3,low:"Thirsty",empty:"Parched",color:"#86c7ff"}
];
export function careLevels(p){
  return reserves.map(r=>{
    const used=Math.max(0,p[r.key]||0),left=Math.max(0,r.max-used);
    return {...r,left,count:left+"/"+r.max,alert:!left?r.empty:used>=r.warning?r.low:""};
  });
}
export function needs(p) {
  const [food,drink]=careLevels(p);
  return {meal:food.alert||"Full",water:drink.alert||"Hydrated"};
}
const messages=[
  ["feed",7,"I'm starving! Can we take a snack break?"],
  ["feed",4,"Getting hungry. Got a treat?"],
  ["water",6,"I'm parched! A refill, please?"],
  ["water",3,"Thirsty over here. Water break?"]
];
export function reminder(p){
  return p?.stage?messages.find(([action,n])=>(action==="feed"?p.sinceMeal:p.sinceWater)===n)?.[2]||"":"";
}
export const careKind=event=>event.care||messages.find(item=>item[2]===event.event)?.[0];
export function noticeAction(s,p,event){
  const kind=careKind(event);
  if(!kind||!p||!p.stage||p.gene!==event.gene||!s.prefs.petCare||s.sleeping?.[p.addr])return;
  const latest=s.activity?.find(x=>x.gene===p.gene&&careKind(x)===kind);
  if(!latest||latest.t!==event.t||latest.event!==event.event||latest.resolved)return;
  if(kind==="water"&&p.sinceWater>=3)return "water";
  if(kind==="feed"&&p.sinceMeal>=4)return canFeed(s,p)?"feed":"need-treats";
}
export const canFeed=(s,p)=>s.prefs.petCare && !!p.stage && !p.mood && (p.freeFeeds>0 || p.treats+s.treats>=2);

export function care(s,addr,action) {
  const p=s.pets[addr];
  if (!p?.stage || s.sleeping?.[addr]) return false;
  if (action==="feed" && canFeed(s,p)) {
    if(p.freeFeeds) p.freeFeeds--;
    else {
      const cost=Math.min(2,p.treats);
      p.treats-=cost;
      s.treats-=2-cost;
    }
    p.sinceMeal=0;
    p.mood=3;
    p.xp+=6;
    const stage=p.stage;
    advance(p);
    if(p.stage>stage) milestone(s,p,Date.now());
  } else if(action==="water" && s.prefs.petCare && p.sinceWater>0) {
    p.sinceWater=0;
  } else if (action==="retire" && p.stage===4) {
    s.retired.push({...p});
    s.pets[addr]={...egg(addr,p.rank+1),tab:p.tab,program:p.program,space:p.space,volume:p.volume};
  } else return false;
  if(action!=="retire"){
    p.snack={kind:action,t:Date.now()};
    for(const event of s.activity||[])if(event.gene===p.gene&&careKind(event)===action)event.resolved=true;
  }
  return true;
}

export const thoughtLocations=["Sidebar","Terminal","Both","Off"];
export const thoughtLocation=p=>thoughtLocations.includes(p.thoughtLocation)?p.thoughtLocation:p.preset===2?"Sidebar":"Both";
export function quiet(prefs,hour=new Date().getHours()) {
  if (!prefs.quiet) return false;
  const {start,end}=prefs;
  return start<end ? hour>=start && hour<end : hour>=start || hour<end;
}

export const soundLevel = (prefs,p) => prefs.mute || quiet(prefs) ? 0 : Math.round(prefs.volume*p.volume/100);

export function tabName(a) {
  const name=a.tab_name ?? a.tab;
  return (!name || /^\d+$/.test(name)) && a.title ? a.title : name || a.address || a.addr;
}

export function observe(state,e) {
  const p = state.pets[e.addr] ??= egg(e.addr);
  p.tab = tabName(e);
  p.program = e.program === "Claude Code" ? "Claude" : e.program || "Agent";
  p.space = e.space || "";
  const before = p.stage;
  const start = e.to === "working" && (e.from === "idle" || e.from === "done");
  const finish = (e.from==="working" || e.from==="blocked") && (e.to==="done" || e.to==="idle");
  if(p.wakeBaseline) {
    if(!start && (e.to==="working" || e.to==="blocked")) return;
    delete p.wakeBaseline;
    if(!start) return;
  }
  // A status timestamp identifies the current working segment across layout reloads.
  const since=e.since>0 && e.since<=e.t ? e.since : e.t;
  if(e.to==="working") {
    if(start && e.since && (p.segment===since || since<=p.lastFinish)) return;
    if(start || !e.from && e.since && p.segment!==since) {
      p.help=false;
      p.activeMs=0;
      p.start=since;
    }
    p.segment=e.since ? since : p.segment ?? e.t;
    if(!start && !p.stage && e.t-p.segment<60000) return;
  } else if(e.from==="working" && p.segment!=null) {
    p.activeMs=(p.activeMs||0)+Math.max(0,since-p.segment);
    delete p.segment;
  } else if(!e.from) {
    delete p.segment;
    if(e.to!=="blocked") p.activeMs=0;
  }
  if(finish && p.lastFinish!=null && since<=p.lastFinish) return;
  if (!p.stage && (e.to==="working" || finish)) {
    meet(state,p,e.t);
  }
  if (!p.stage) return;
  if (start || !before) {
    p.xp+=4;
    beginJob(p,e);
  }
  if (e.from==="working" && e.to==="blocked" && !p.help) {
    p.help=true;
    p.xp+=2;
  }
  if (finish) {
    p.lastFinish=since;
    finishJob(p,e);
    p.finishes++;
    const long=(p.activeMs||0)>=900000;
    p.habits[p.help ? 2 : long ? 1 : 0]++;
    p.xp += 8 + Math.min(p.rank,4) + (p.mood ? 2 : 0);
    p.mood = Math.max(0,p.mood-1);
    p.treats+=long?2:1;
    award(state,p,e,long);
    if(state.prefs.petCare) {
      p.sinceMeal++;
      p.sinceWater++;
    }
    p.activeMs=0;
  }
  advance(p);
  if(p.stage>1 && p.stage>before) milestone(state,p,e.t);
  if (p.stage > before) return before ? "evolve" : "hatch";
}

export class Barks {
  constructor() { this.pending=new Map(); }
  offer(events) {
    for (const e of events) {
      this.pending.delete(e.addr);
      if(e.from && e.to!=="idle") this.pending.set(e.addr,e);
    }
  }
  take(s,list,now) {
    const priority={blocked:3,done:2,working:1};
    const live=new Map(list.map(a=>[a.address,a]));
    if(!s.prefs.bark || quiet(s.prefs)) this.pending.clear();
    let best;
    for(const e of this.pending.values()) {
      if(live.get(e.addr)?.status!==e.to || now-e.t>1200000) this.pending.delete(e.addr);
      else if(!best || priority[e.to]>priority[best.to]) best=e;
    }
    if(!best || now-(s.lastBark || 0)<s.prefs.bark*60000) return;
    this.pending.delete(best.addr);
    s.lastBark=now;
    return live.get(best.addr);
  }
}

export function bark(a) {
  const title = (a.title || a.tab_name || a.tab || "this task").split(" | ")[0].trim();
  return ({ working: "On it", blocked: "Need a hand", done: "Wrapped up" })[a.status || a.to] + " \u00b7 " + title;
}

export function preview() {
  const s = initial();
  const e = { t: 1, addr: "demo", tab: "Hatchery", program: "Codex", title: "Draw the night garden" };
  s.pets.demo={...egg("demo"),type:0};
  const scenes = [];
  let from = null;
  for (const to of ["idle", "working", "done"]) {
    const event = observe(s, { ...e, from, to });
    scenes.push({ ...s.pets.demo, event, line: to === "idle" ? "" : bark({ ...e, to }) });
    from = to;
  }
  return scenes;
}
