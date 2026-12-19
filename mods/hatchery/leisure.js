import {scenery,stock,owned} from "./festival.js";
import {seed} from "./rules.js";
import {jobs,whereabouts,workPlan} from "./jobs.js";
import {note} from "./progress.js";
import {records,profile} from "./profile.js";
import {movement} from "./vale.js";
import {streetsFor} from "./map.js";

export const routines=["Reading by the fire","Making soup","Watching the fish","Taking a nap","Watching TV","Walking around"];
const fishing={title:"Riverbank",steps:["Casting a line","Waiting for a bite","Reeling it in","Caught a fish"]};
export function outingSite(site,plan){
  if(site.house?.cinematic){
    if(plan.friend)return {...site,at:plan.right?194:156,base:219};
    return plan.kind==="fish"?{...site,at:site.house.christmas?406:326,base:223}:site;
  }
  if(plan.friend)return {...site,at:plan.right?215:177,base:218};
  return plan.kind==="fish"?{...site,at:401,base:228}:site;
}
export function homeLife(p,sleeping,now){
  if(sleeping)return {index:3};
  const duration=47000+p.gene%23000, offset=p.gene%duration;
  const slot=Math.floor((now+offset)/duration);
  // A shuffled, pet-specific sequence. Do not restart it on a redraw.
  const order=routines.map((_,i)=>seed(i+"/room/"+p.gene));
  const cycle=routines.map((_,i)=>i).sort((a,b)=>order[a]-order[b]);
  const favorite=movement(p)[2];
  const index=cycle[slot%cycle.length];
  const extra=index===favorite?12000:0;
  const prior=cycle[(slot+5)%6];
  if(prior===favorite && now+offset<slot*duration+12000)
    return {index:prior,until:slot*duration+12000-offset};
  return {index,until:(slot+1)*duration-offset+extra};
}

// A shared clock keeps all town windows and the close-up on the same trip.
// No background tick, simulated agent activity or persisted animation state.
const period=72000;
export function byArrival(s) {
  return records(s).filter(it=>it.p.stage)
    .sort((x,y)=>(x.p.metAt||0)-(y.p.metAt||0)||x.p.gene-y.p.gene);
}
export function errands(s,live,now,list=byArrival(s)) {
  const slot=Math.floor(now/period), start=slot*period;
  const byAddress=new Map(live.map(a=>[a.address,a]));
  const trips=new Map();
  const {capacity}=streetsFor(s,list.length);
  for(let i=0;i<list.length;i+=capacity){
    const candidates=list.slice(i,i+capacity).filter(({p,retired,sleeping})=>{
      const a=byAddress.get(p.addr);
      return !retired&&!sleeping&&(!a||["idle","done"].includes(a.status))&&
        Math.max(a?.since||0,p.metAt||0,p.lastFinish||0)<=start-60000;
    });
    if(!candidates.length)continue;
    const {p}=candidates[seed("outing/"+slot+"/"+i)%candidates.length];
    const roll=seed(slot+"/find/"+p.gene);
    const kind=roll%3===1?movement(p)[0]:["water","sow","harvest","farm","fish"][seed("errand/"+p.gene+"/"+slot)%5];
    const event=scenery(s.prefs,now),holiday=event==="Christmas";
    const finish=start+35000+roll%12000;
    if(now>=finish+10800)continue;
    if(candidates.length>1 && slot%3===0){
      const index=candidates.findIndex(it=>it.p===p);
      const friend=candidates[(index+1)%candidates.length].p;
      for(const [actor,other] of [[p,friend],[friend,p]])trips.set(actor.addr,
        {start,finish,kind:"meet",toss:holiday?"snow":event==="Summer"?"water":null,gene:actor.gene,friend:other,right:actor===friend,roll:1});
    }else trips.set(p.addr,{start,finish,kind,gene:p.gene,roll,
      festive:holiday&&kind!=="fish"&&slot%2===0?(slot%4?"snowman":"parcel"):null});
  }
  return {trips,next:start+period};
}

export function pastime(p,a,status,now,still,trip,departed){
  const location=whereabouts(p,a,status,now,still,departed);
  if(!trip||location.kind!=="inside"||status==="sleeping"||status==="retired")
    return {location,plan:workPlan(p,a,status,now)};
  const {start,finish,kind}=trip, leave=finish+8000;
  const walk=still?0:2800;
  const travel=(kind,at)=>({kind,until:at+walk,progress:(now-at)/walk});
  const phase=now>=finish?3:Math.max(0,Math.floor((now-start)*3/(finish-start)));
  const friend=trip.friend;
  const spec=trip.toss?{friend,right:trip.right,toss:trip.toss,
    title:trip.toss==="water"?"Water fight":"Snowball fight",
    steps:trip.toss==="water"?
    ["Filling buckets","Water fight","Making waves","Drying off"]:["Making snowballs","Snowball fight","Dodging snowballs","Truce!"]}:
    trip.festive?{...jobs[kind],festive:trip.festive,steps:trip.festive==="snowman"?
      ["Rolling snow","Building a snowman","Adding a carrot","Snowman complete"]:
      ["Cutting paper","Wrapping a gift","Tying a bow","Ready to give"]}:friend?{friend,right:trip.right,title:"Village green",steps:[
    "Greeting "+profile(friend).name,"Trading stories","Sharing berries","See you soon!"
  ]}:kind==="fish"?fishing:jobs[kind],complete=phase===3;
  const prize=p.find?.start===start?p.find.kind:null;
  const plan={...spec,kind,phase,complete,busy:!complete,errand:true,prize,
    label:prize==="water"?"Found fresh water":prize?"Found a treat":spec.steps[phase]};
  if(now<start+walk)return {plan,location:travel("out",start)};
  if(now<leave)return {plan,location:{kind:complete?"celebrate":"site",
    until:complete?leave:Math.ceil(start+(phase+1)*(finish-start)/3)}};
  if(now<leave+walk)return {plan,location:travel("back",leave)};
  return {location,plan:workPlan(p,a,status,now)};
}

// A find belongs to the pet that went out. At most two per town per local day.
export function collectFind(s,live,addr,trip,now){
  if(s.prefs.companions===false||!s.prefs.petCare||now<trip.finish||now>=trip.finish+8000||trip.roll%7!==0)return false;
  const real=errands(s,live,now).trips.get(addr);
  if(!real||real.start!==trip.start||real.gene!==trip.gene||real.roll!==trip.roll||real.finish!==trip.finish||real.kind!==trip.kind)return false;
  const day=new Date(now).toDateString(), prev=s.lastFind;
  if(prev&&(now-prev.t<30*60000 || prev.day===day&&prev.count>=2))return false;
  const p=s.pets[addr];
  const water=p.sinceWater>0 && (trip.kind==="water" || trip.roll%2===0);
  if(water)p.sinceWater=0;
  else p.treats=(p.treats||0)+1;
  p.find={start:trip.start,kind:water?"water":"treat"};
  s.lastFind={t:now,day,count:prev?.day===day?prev.count+1:1};
  // Only existing, validated outings can bring back a cosmetic.
  if(trip.roll%91===0){
    const finds=stock(now).filter(g=>!g.event&&!owned(s,g.id));
    const prize=finds[p.gene%finds.length];
    if(prize){
      (s.closet??=[]).push(prize.id);
      note(s,p,now,"Found "+prize.name+" for the wardrobe");
    }
  }
  note(s,p,now,water?"Found fresh water":"Found a treat");
  return true;
}
