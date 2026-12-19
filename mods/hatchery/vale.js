import {scenery,fairs,fairIndex} from "./festival.js";
import {pairings} from "./families.js";
import {seed,roster} from "./rules.js";

// Same ID order as the saved roster. A knack changes leisure, never work or XP.
export const quirks=[
  ["sow","leaf",2,"I weave little hammocks for seeds."],
  ["farm","bell",4,"I whistle when the gears line up."],
  ["water","harp",0,"My thorns make fine bookmarks."],
  ["fish","drop",2,"I know every ripple by name."],
  ["harvest","bolt",1,"One spark and the soup is on."],
  ["farm","leaf",5,"I roll until the moss tickles."],
  ["sow","harp",0,"A spare feather marks my page."],
  ["harvest","kernel",3,"I keep a little noon in my pocket."],
  ["water","drop",1,"I make snow cones in July."],
  ["farm","hammer",5,"My roots tap out a marching beat."],
  ["fish","bell",3,"Even my bell knows nap time."],
  ["sow","lens",0,"I mend dreams with moon thread."],
  ["harvest","kernel",1,"Popcorn counts as dinner, right?"],
  ["fish","bolt",4,"I found a dance in my firmware."],
  ["fish","drop",2,"One day I will race that duck."],
  ["farm","leaf",3,"I fluffed the entire rug."],
  ["water","harp",3,"I borrow light from the moon."],
  ["sow","leaf",1,"My cap doubles as an umbrella."],
  ["farm","hammer",4,"I built a remote for the remote."],
  ["harvest","bolt",5,"My tail draws stars when I run."],
  ["water","drop",2,"My bubbles keep escaping."],
  ["fish","lens",0,"I ink my own adventure stories."],
  ["water","leaf",2,"I save the first drop for flowers."],
  ["farm","bell",5,"Thunder is my favorite drum."],
  ["sow","harp",0,"Each petal holds a tiny story."]
];
for(const {parents:[a,b],line} of pairings){
  quirks.push([quirks[a][0],quirks[b][1],(quirks[a][2]+quirks[b][2])%6,line]);
}
export const seasons=["Winter","Spring","Summer","Autumn"];
export const climates=["Auto","Clear","Rain","Snow","Petals","Leaves"];
export function climate(prefs,t){
  const date=new Date(t),season=seasons[Math.floor(((date.getMonth()+1)%12)/3)];
  const special={Winter:"Snow",Spring:"Petals",Summer:"Clear",Autumn:"Leaves"}[season];
  const roll=seed("weather/"+Math.floor(t/1800000))%10;
  const mode=climates.includes(prefs.weather)?prefs.weather:"Auto";
  const event=scenery(prefs,t);
  if(prefs.townStyle==="Cinematic"){
    const fair=fairs[fairIndex(event)];
    return {season:fair.season,weather:mode==="Auto"?(event?fair.weather:"Clear"):mode};
  }
  const weather=event==="Christmas"||event==="New Year"?"Snow":event==="Easter"?"Petals":
    prefs.festivalMode==="Custom"?({Winter:"Snow",Summer:"Clear",Spring:"Petals",Autumn:"Leaves",Halloween:"Leaves"})[event]:null;
  if(mode==="Auto"&&weather)return {season,weather};
  return {season,weather:mode==="Auto"?(roll<4?special:roll<6?"Rain":"Clear"):mode};
}
export const projects=[
  ["sow","Rose walk","Plant gardens",3,89,226,44],
  ["water","Spring fountain","Water flowers",5,319,207,42],
  ["farm","Wheat terraces","Prepare fields",8,202,232,60],
  ["repair","Bridge lamps","Repair cottages",5,389,156,86],
  ["harvest","Fruit market","Gather fruit",10,480,146,46]
];
export function villageWorks(pets){
  return projects.map(([kind,title,task,goal,x,y,size])=>{
    const n=pets.reduce((sum,p)=>sum+(p.work?.[kind]||0),0);
    return {kind,title,task,n,goal,x,y,size,done:n>=goal};
  });
}
export const speciesMotion=p=>({lift:[.035,.055,.075,.045,.06][p.type%5],period:1400+((p.type*331+p.gene)%1470)});
export function movement(p){
  return quirks[p.type]||quirks[roster.length-1];
}
