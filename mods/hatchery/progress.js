import {founders,foundingCount,pairing,readyPair} from "./families.js";
import { egg, chatSpecies, speciesFor, speciesName, seed, stages } from "./rules.js";

import {earn,workRewards} from "./festival.js";

export const goal=8;
function localDay(t) {
  const time=new Date(t);
  return Date.UTC(time.getFullYear(),time.getMonth(),time.getDate())/86400000;
}
export function warmthToday(s,t=Date.now()) {
  return s.lastWorkDay===localDay(t)?s.dailyWarmth||0:0;
}
export function pairWarmthToday(s,t=Date.now()){
  return s.lastWorkDay===localDay(t)?s.pairWarmth||0:0;
}
export function award(s,p,e,long) {
  // One daily allowance across chats. Spending warmth never resets it.
  const day=localDay(e.t),first=s.lastWorkDay==null||day>s.lastWorkDay;
  if(first){
    s.lastWorkDay=day;
    s.activeDays=(s.activeDays||0)+1;
    s.dailyWarmth=0;
    s.pairWarmth=0;
  }
  if(day===s.lastWorkDay){
    // Only finishes since pairing count. A second egg on the same day
    // shares this cap. Town boosts and existing savings never transfer.
    const nest=s.pair;
    if(nest && e.t>=nest.started && !readyPair(s)){
      const used=s.pairWarmth||0;
      const gain=Math.min(goal-used,long?2:1,pairing(nest.type).cost-nest.heat);
      nest.heat+=gain;
      s.pairWarmth=used+gain;
      if(readyPair(s))note(s,p,e.t,pairing(nest.type).name+" egg ready");
    }
    const earned=s.dailyWarmth||0;
    let gain=Math.min(goal-earned,long?2:1);
    const pace=Math.min(founders,Math.ceil(s.activeDays*founders/21));
    const shortfall=goal-(s.warmth||0);
    if(first&&s.activeDays>1&&foundingCount(s)<pace&&gain<shortfall){
      note(s,p,e.t,"Nest boost   +"+(shortfall-gain)+" warmth");
      gain=shortfall;
    }
    s.warmth=(s.warmth||0)+gain;
    s.dailyWarmth=earned+gain;
  }
  workRewards(s,e.t,long,p);
  p.longJobs=(p.longJobs||0)+Number(long);
  p.minutes=(p.minutes||0)+Math.floor((p.activeMs||0)/60000);
  if(p.finishes===1 || p.finishes%25===0) note(s,p,e.t,p.finishes===1?"First task":p.finishes+" tasks");
}
export function note(s,p,t,event) {
  s.journal=[{t,gene:p.gene,type:p.type,event},...(s.journal||[])].slice(0,60);
}
export function meet(s,p,t,nursery=false) {
  if(nursery){
    p.type=speciesFor(p.gene,s.nestRepeats>=2?s.found:[]);
    s.nestRepeats=foundingCount(s)<founders&&s.found.includes(p.type)?(s.nestRepeats||0)+1:0;
  }else if(s.found.length<3&&s.found.includes(p.type)){
    p.type=chatSpecies(p.gene,s.found);
  }
  register(s,p,t,nursery?"Incubated ":"Hatched ");
}
function register(s,p,t,event){
  p.stage=1;
  p.metAt=t;
  if(!s.found.includes(p.type)){s.found.push(p.type);earn(s,25);}
  p.prism=seed("glow/"+p.gene)%32===0;
  note(s,p,t,event+speciesName(p));
}
export function incubate(s,expected,t=Date.now()) {
  if(!(s.warmth>=goal) || expected!==(s.brood||0)) return null;
  const addr="nursery/"+(expected+1);
  if(s.pets[addr]) return null;
  const p=egg(addr);
  p.gene=seed(addr+"/"+t);
  Object.assign(p,{tab:"Town nursery",program:"Habitat",space:"",xp:4});
  meet(s,p,t,true);
  s.warmth-=goal;
  s.brood=expected+1;
  s.pets[addr]=p;
  return p;
}
export function hatchPair(s,type,t=Date.now()){
  if(s.pair?.type!==type || !readyPair(s) || s.found.includes(type))return null;
  const addr="nursery/pair-"+type;
  if(s.pets[addr])return null;
  const p=egg(addr);
  Object.assign(p,{type,gene:seed(addr+"/"+s.pair.started),parents:s.pair.genes,
    tab:"Breeding nest",program:"Habitat",space:"",xp:4});
  register(s,p,t,"Bred ");
  s.pets[addr]=p;
  delete s.pair;
  return p;
}
export function hatchWinter(s,t=Date.now()){
  const nest=s.solstice;
  if(!nest||nest.heat<8||s.winterYear>=nest.year)return null;
  const addr="nursery/aurora-"+nest.year;
  if(s.pets[addr])return null;
  const p={...egg(addr),type:8,parents:nest.parents,tab:"Solstice nest",program:"Habitat",space:"",xp:4,
    variant:"Aurora",outfit:{back:"aurora"}};
  register(s,p,t,"Aurora ");
  if(!s.closet?.includes("aurora"))(s.closet??=[]).push("aurora");
  s.pets[addr]=p;
  s.winterYear=nest.year;
  delete s.solstice;
  return p;
}
export function milestone(s,p,t) {
  if(!p.grew?.[p.stage])earn(s,50);
  note(s,p,t,stages[p.stage]+"  /  "+speciesName(p));
  (p.grew ??= {})[p.stage]=t;
}
export function statistics(s) {
  const pets=[...Object.values(s.pets),...(s.retired||[])].filter(p=>p.stage);
  const total=key=>pets.reduce((a,p)=>a+(p[key]||0),0);
  const elders=new Set(pets.filter(p=>p.stage===4).map(p=>p.type)).size;
  const finishes=total("finishes");
  const awards=[
    ["First light",s.found.length,1,"Discover a species","Blooming baskets"],
    ["Night shift",finishes,10,"Finish tasks","Fireflies"],
    ["Village fair",s.found.length,5,"Meet families","Festival balloons"],
    ["Nest keeper",s.brood||0,3,"Incubate eggs","Roof pennants"],
    ["Old souls",elders,1,"Raise an elder","Shooting stars"],
    ["Field guide",foundingCount(s),founders,"Meet founding families","Golden egg"],
    ["Council",new Set(pets.filter(p=>p.stage===4&&p.type<founders).map(p=>p.type)).size,founders,"Raise founding elders","Prism festival"]
  ];
  return {pets,elders,finishes,minutes:total("minutes"),long:total("longJobs"),awards};
}
