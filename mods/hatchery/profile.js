import { seed, speciesName, stages, roster } from "./rules.js";
import {movement} from "./vale.js";

export const traits = ["Debugging","Patience","Chaos","Wisdom","Snark"];
const starts = ["Pip","Mim","Nim","Cob","Ves","Osh","Tib","Wick","Bri","Mox","Kip","Fenn","Roz","Ash","Lun","Pepp"];
const ends = ["kin","sy","by","lin","o","wick","let","ra","bit","bell","ley","i","a","lo","et","ri"];
const voices = [
  ["I saved a seat for the bug. It never showed up.","One more clue and I can close the case."],
  ["No rush. I packed a snack for the long build.","I can keep watch while you stretch."],
  ["I alphabetized the sparks. They escaped.","All wings accounted for. Mostly."],
  ["The smallest change can untie a big knot.","A fresh pair of eyes helps. I brought two."],
  ["That was absolutely part of the plan.","I will take my payment in treats."]
];

export function petName(p) {
  return starts[seed(p.gene+"/first")%starts.length]+ends[(seed(p.gene+"/last")>>>12)%ends.length];
}
export function profile(p) {
  const hash=key=>seed(p.gene+"/"+key);
  const name=petName(p);
  const scores=traits.map(t=>22+hash(t)%75);
  const top=scores.indexOf(Math.max(...scores));
  return {name,scores,top};
}

// The highest inherited trait determines the voice, including after a swap.
const characters=[
  {name:"Detective",working:"Following the clues. Nobody touch the footprints.",
    blocked:["One clue missing. What's your call?","Case stalled. Can I get a ruling?","I've got a lead. Need your go-ahead."],
    done:"Case closed. Over to you for review.",idle:"Going home to file the evidence."},
  {name:"Laid-back",working:"I'll take it from here. Go stretch.",
    blocked:["Your call when you're ready. I'll be here.","Need your input. No rush, I found a chair.","Over to you. I've got a good spot in the shade."],
    done:"All yours. I'll put the kettle on.",idle:"Time for a nice long sit."},
  {name:"Chaos",working:"Rolling up my sleeves. All six of them.",
    blocked:["Your turn! I hid the big red button.","I need a decision. The ducks voted twice.","Quick, pick a direction. The map's upside down."],
    done:"Done! Count the spoons, just in case.",idle:"Off to teach the ducks a new trick."},
  {name:"Kind",working:"I’ve got this part. Take a breath.",
    blocked:["Can you help me choose the next step?","A little help here? We can do this together.","I paused for your input. Take your time."],
    done:"Ready for you. Thanks for sticking with me.",idle:"I'll keep the porch light on."},
  {name:"Smartass",working:"On it. Try to look busy.",
    blocked:["Hey, I'm waiting on you. What are we doing here?","Your move. Should I start a little garden?","Still need your input. I’ve named the cursor."],
    done:"Done. You can stop supervising now.",idle:"Off to do absolutely vital nothing."}
];
export const personality=p=>characters[profile(p).top].name;
export function remark(p,status){
  const voice=characters[profile(p).top];
  if(status==="blocked")return voice.blocked[(p.gene+(p.finishes||0))%voice.blocked.length];
  return voice[status];
}

export function dialogue(p,a,page,petCare=true) {
  const {top}=profile(p);
  const status=a?.status;
  const title=(a?.title||p.tab||"").split(" | ")[0].replace(/\s+/g," ").trim();
  const task=title.length>31?title.slice(0,28).trim()+"...":title;
  const voice=!petCare && top===4 ? [voices[4][0],"I accept payment in compliments."] : voices[top];
  const line=!p.stage ? "One fresh task and I can break this shell!" :
    status==="working" ? task?["Investigating","On it","Here goes","Helping with","Apparently, I do"][top]+": "+task:remark(p,status) :
    status==="blocked" ? remark(p,status) :
    status==="done" ? remark(p,status) :
    petCare && p.mood ? "That treat hit the spot. Ready when you are!" :
    voice[p.gene%2];
  const lines=[line,p.stage?movement(p)[3]:voice[1-p.gene%2],
    p.stage ? "I'm a "+stages[p.stage].toLowerCase()+" "+speciesName(p)+". I've finished "+p.finishes+" "+(p.finishes===1?"task.":"tasks.") :
      "I can hear the keyboard from in here."];
  return lines[page%lines.length];
}

// Only unassigned, living pets can move. A missing agent may still have
// an open terminal, so callers reserve both sets of addresses.
export function freePets(s,reserved) {
  const total=p=>profile(p).scores.reduce((sum,n)=>sum+n,0);
  return Object.values(s.pets).filter(p=>p.stage && !s.sleeping?.[p.addr] && !reserved.has(p.addr))
    .sort((a,b)=>roster[b.type].stars-roster[a.type].stars ||
      total(b)-total(a) || (b.metAt||0)-(a.metAt||0));
}

export function swap(s,reserved,destination,source,expectedGene) {
  const current=s.pets[destination], next=s.pets[source];
  if(s.sleeping?.[destination] || s.sleeping?.[source] || !current || !reserved.has(destination) || !next?.stage || next.gene!==expectedGene ||
    reserved.has(source)) return false;
  // The nickname, form, mood and XP travel. Slot bonuses, sound and
  // ongoing job timing stay with the agent.
  const move=(pet,slot)=>{
    const {addr,rank,tab,program,space,volume,start,help,segment,activeMs,lastFinish,wakeBaseline}=slot;
    const job=segment!=null?slot.job:pet.job?.finished?pet.job:undefined;
    return {...pet,job,addr,rank,tab,program,space,volume,start,help,segment,activeMs,lastFinish,wakeBaseline};
  };
  s.pets[destination]=move(next,current);
  if(source.startsWith("nursery/") && !current.stage)delete s.pets[source];
  else s.pets[source]=move(current,next);
  return true;
}

export function records(s) {
  const active=Object.values(s.pets).map(p=>({p,id:p.addr+"-"+p.rank,retired:false,sleeping:s.sleeping?.[p.addr]?.phase}));
  const past=s.retired.map(p=>({p,id:p.addr+"-"+p.rank,retired:true}));
  return [...active,...past].sort((a,b)=>Number(a.retired)-Number(b.retired) || b.p.xp-a.p.xp ||
    (a.p.tab||a.p.addr).localeCompare(b.p.tab||b.p.addr));
}

export function blend(a,b,t) {
  return "#"+[1,3,5].map(n=>Math.round(parseInt(a.slice(n,n+2),16)*(1-t)+
    parseInt(b.slice(n,n+2),16)*t).toString(16).padStart(2,"0")).join("");
}
