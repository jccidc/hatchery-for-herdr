// Local calendar and town wallet. Scenery can be previewed, dates cannot.
export const festivals=["Christmas","New Year","Winter","Spring","Easter","Summer","Autumn","Halloween"];
export function calendar(t){
  const d=new Date(t),m=d.getMonth()+1,n=d.getDate(),year=d.getFullYear();
  const event=m===12&&n<=30?"Christmas":m===12||m===1&&n<=5?"New Year":
    m<=2?"Winter":(m===3&&n>=22||m===4&&n<=25)?"Easter":m<=5?"Spring":m<=8?"Summer":m===10?"Halloween":"Autumn";
  return {event,year,m,n,day:Date.UTC(year,m-1,n)/86400000};
}
export function scenery(prefs,t){
  if(prefs.festivalMode==="Off")return null;
  return prefs.festivalMode==="Custom" ? (festivals.includes(prefs.festival)?prefs.festival:"Christmas") : calendar(t).event;
}
// The calendar owns rewards. Scenery previews can never mint a different pin.
export const fairs=[
  {name:"Blossom Fair",season:"Spring",weather:"Petals",color:"#ffabc9"},
  {name:"Sky Lanterns",season:"Summer",weather:"Clear",color:"#ffcc6d"},
  {name:"Harvest Moon",season:"Autumn",weather:"Leaves",color:"#ff9959"},
  {name:"Frostlight",season:"Winter",weather:"Snow",color:"#94dfff"}
];
export const fairIndex=event=>({Summer:1,Autumn:2,Halloween:2,Winter:3,Christmas:3,"New Year":3})[event]??0;
export function festivalDay(s,t){
  const today=calendar(t),event=scenery(s.prefs,t);
  if(!event)return null;
  const index=fairIndex(event),count=s.challenge?.day===today.day?Math.min(3,s.challenge.count):0;
  return {...fairs[index],index,count,day:today.day,preview:index!==fairIndex(today.event),
    earned:s.fairPins?.[index]!=null};
}
export function keepPin(s,t,index){
  const fair=festivalDay(s,t);
  if(!fair||fair.preview||fair.index!==index||fair.count!==3||fair.earned)return false;
  (s.fairPins??={})[index]=fair.day;
  return true;
}
export const goods=[
  ["shades","Midnight shades","eyes",50],["straw","Orchard hat","head",75],
  ["hardhat","Builder helmet","head",100],["rod","Fishing rod","hand",150],
  ["wizard","Wizard robes","coat",300],["pick","Sunforge pick","hand",750],
  ["wings","Celestial wings","back",1500],["bear","Honey bear","hand",85],
  ["crown","Regal crown","head",220],["lantern","Firefly lamp","hand",120],
  ["cape","Star cape","coat",195],["bow","Berry bow","head",60],
  ["santa","Santa hat","head",50,"Christmas"],["antlers","Reindeer antlers","head",75,"Christmas"],
  ["sweater","Snowflake knit","coat",125,"Christmas"],["bonnet","Snow cap","head",60,"Winter"],
  ["bunny","Bunny ears","head",65,"Easter"],["flower","Bloom wreath","head",55,"Spring"],
  ["float","Pool ring","coat",85,"Summer"],["acorn","Acorn cap","head",85,"Autumn"],
  ["witch","Witch hat","head",125,"Halloween"],["party","Party cone","head",50,"New Year"],
  ["aurora","Polar lights","back",0,"Solstice"]
].map(([id,name,slot,cost,event])=>({id,name,slot,cost,event}));
export const item=id=>goods.find(g=>g.id===id);
export const owned=(s,id)=>!!s.closet?.includes(id);
export function stock(t){
  const {event,day}=calendar(t);
  const regular=goods.filter(g=>!g.event);
  return [...goods.filter(g=>g.event===event),...Array.from({length:6},(_,i)=>regular[(day*5+i)%regular.length])];
}
export function wear(p,g){
  const outfit={...p.outfit};
  if(outfit[g.slot]===g.id)delete outfit[g.slot];
  else outfit[g.slot]=g.id;
  return outfit;
}
export function dress(s,p,id,buy,t){
  const g=item(id),target=s.pets[p.addr];
  if(!g||!target?.stage||p.gene!==target.gene||p.rank!==target.rank||s.sleeping?.[p.addr])return false;
  if(buy){
    if(owned(s,id)||!stock(t).includes(g)||!(s.sparks>=g.cost))return false;
    s.sparks-=g.cost;
    (s.closet??=[]).push(id);
  }else if(!owned(s,id))return false;
  target.outfit=wear(target,g);
  return true;
}
export function earn(s,value){s.sparks=(s.sparks||0)+value;}
export function workRewards(s,t,long,p){
  const {year,m,day}=calendar(t);
  earn(s,long?15:5);
  if(!s.challenge||day>s.challenge.day)s.challenge={day,count:0};
  if(day===s.challenge.day&&++s.challenge.count===3)earn(s,15);
  if(m===12){
    if(!s.tree||year>s.tree.year){
      if(s.tree?.count)(s.pastTrees??=[]).push(s.tree);
      s.tree={year,count:0};
    }
    if(s.tree.year===year&&s.tree.count<100){
      const n=++s.tree.count;
      // Older saves only know the count. Keep those slots without inventing a source.
      if(p)(s.tree.items??={})[n]={t,gene:p.gene,type:p.type,stage:p.stage,form:p.form??0,
        tab:String(p.tab||"").slice(0,80),job:p.job?.kind??"star",minutes:Math.floor((p.activeMs||0)/60000)};
    }
  }
  if(s.solstice && t>=s.solstice.start)s.solstice.heat=Math.min(8,s.solstice.heat+1);
}
// A full tree always completes the book, regardless of the mix of town jobs.
// Unlocks and repeats depend only on stable slots, never on the current resident list.
export const tiers=["Common","Uncommon","Rare","Epic","Legendary"];
const unlocks=[1,2,3,4,5, 8,11,14,17,20, 25,30,35,40,45, 50,55,60,65,70, 76,82,88,94,100];
export const designs=[
  ["sow","First sprout"],["water","Raindrop"],["repair","Hearthstone"],["harvest","Ruby apple"],["farm","Golden wheat"],
  ["bell","Sleigh bell"],["mitten","Berry mitten"],["cane","Candy cane"],["fir","Frosted fir"],["sock","Stocking"],
  ["moon","Blue moon"],["fish","Prism koi"],["flake","Ice crystal"],["mushroom","Ember cap"],["lantern","Vale lantern"],
  ["owl","Midnight owl"],["comet","Wish comet"],["vial","Stardust"],["fox","Holly fox"],["castle","Snow castle"],
  ["phoenix","Dawn phoenix"],["whale","Sky whale"],["dragon","Jade dragon"],["crown","Winter crown"],["star","Star of the Vale"]
].map(([key,name],i)=>({key,name,tier:Math.floor(i/5),at:unlocks[i]}));
export function designFor(n,item){
  const milestone=unlocks.indexOf(n);
  if(milestone!==-1)return designs[milestone];
  // Repeat an unlocked design in the same column as this resident's work.
  const job=designs.findIndex(d=>d.key===item?.job);
  const column=job>=0&&job<5?job:(n-1)%5;
  const pool=designs.filter((d,i)=>i%5===column&&d.at<n);
  return pool[Math.floor(n/5)%pool.length];
}
export function ornaments(s,t){
  const {year,m}=calendar(t);
  return s.tree?.year===year&&m===12?s.tree.count:0;
}
export function hunt(s,t,i){
  const {event,year}=calendar(t);
  if(event!=="Easter"||scenery(s.prefs,t)!==event||![0,1,2].includes(i))return false;
  if(!s.eggHunt||s.eggHunt.year<year)s.eggHunt={year,found:[]};
  if(s.eggHunt.year!==year||s.eggHunt.found.includes(i))return false;
  s.eggHunt.found.push(i);
  earn(s,10);
  return true;
}
export function gift(s,t){
  const {m,n,day}=calendar(t);
  if(m!==12||n>25||s.lastGift>=day)return 0;
  return n===25?100:n%5===0?30:10;
}
export function unwrap(s,t){
  const amount=gift(s,t);
  if(!amount)return false;
  s.lastGift=calendar(t).day;
  earn(s,amount);
  return true;
}
export function winterParents(s){
  return [4,8].map(id=>Object.values(s.pets).find(p=>p.type===id&&p.stage>=3&&!s.sleeping?.[p.addr]));
}
export function startWinter(s,t){
  const {year,m}=calendar(t),parents=winterParents(s);
  if(m!==12||s.solstice||s.winterYear>=year||!parents.every(Boolean))return false;
  s.solstice={year,start:t,heat:0,parents:parents.map(p=>p.gene)};
  return true;
}
