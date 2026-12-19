import {fairIndex} from "./festival.js";
// Only the six standalone dwellings in tools/vale.py have beds.
// Keep their left-to-right identities even when the outer meadows contract.
const streets=[[-380,-128,-47,722,828,1010],[-154,-77,0,634,711,788]];
const order=[2,3,1,4,0,5];
export const townStyle=prefs=>prefs?.townStyle==="Cinematic"?"Cinematic":"Pixel";
export const districts=[
  {name:"Lantern Vale",at:0},
  {name:"Cider Ridge",at:7,key:"orchard",landmark:"Orchard mill",x:268},
  {name:"Tidebell Bay",at:13,key:"harbor",landmark:"Lighthouse",x:320},
  {name:"Starfall Peak",at:19,key:"summit",landmark:"Observatory",x:330}
];
// One household per doorway. Additional streets keep duplicate hatches and
// retirees reachable even if the player has discovered very few families.
export function streetsFor(s,total){
  const cinematic=townStyle(s.prefs)==="Cinematic",capacity=cinematic?6:12;
  const open=cinematic?districts.filter(d=>d.at<=s.found.length).length:1;
  const pages=Math.max(open,Math.ceil(total/capacity));
  return {capacity,open,pages};
}
// All cinematic scenes share a 2172 x 724 camera. Positions are half-resolution,
// relative to the same (320,140) town center used by the original job camera.
export const spring={left:-223,top:-41,width:1086,height:362,shop:464,
  halls:[[119,112,"Hatchery","Eggs"],[247,103,"Collection","Collection"],[553,110,"Journal","Journal"]]};
export const holidaySquare={shop:517,star:[320,-14],
  halls:[[41,123,"Hatchery","Eggs"],[124,119,"Collection","Collection"],[586,117,"Journal","Journal"]]};
export function panorama(w,h,cinematic=false,page=0,open=1,event) {
  if(cinematic){
    const christmas=page%open===0&&event==="Christmas";
    const doors=christmas?[-167,-102,-37,669,737,807]:[-153,-65,22,649,727,807];
    const huts=order.map(index=>({at:doors[index],door:christmas?184:178,roof:christmas?117:112,index,cinematic:true,christmas,
      district:page%open,lane:1+Math.floor(page/open)}));
    // Frame the treetop and the street together, trimming the river before the sky.
    const landmark=christmas||page%open!==0;
    const scale=Math.min(w/spring.width,h/(landmark?272:214));
    const offset=landmark?Math.max(0,(h-spring.height*scale)/2)-spring.top*scale:(h-280*scale)/2;
    return {near:false,scale,huts,offset};
  }
  const near=w/h<1440/280;
  // Zoom just enough to keep the doors legible, leaving both walking lanes
  // and the treetop in frame. Wider docks reveal the rest of the market road.
  const market=w>h*1664/280;
  const scale=market?Math.min(w/1664,h/244):Math.min(w/(near?1040:1472),h/280);
  const huts=order.map(index=>({at:streets[+near][index],door:158,roof:91,index}));
  return {near,scale,huts,market};
}
export function backdrop(near,night,event,cinematic=false,district=0,market=false){
  if(cinematic){
    const key=districts[district]?.key||(event==="Christmas"?"christmas":["","summer","autumn","winter"][fairIndex(event)]);
    return "mods/hatchery/art/vale-cinematic-"+(key?key+"-":"")+(night?"night":"day")+".png";
  }
  const pass={Winter:"frost-",Christmas:"frost-","New Year":"frost-",Halloween:"harvest-",Autumn:"harvest-",Spring:"bloom-",Easter:"bloom-"}[event]||"";
  return "mods/hatchery/art/vale-"+pass+(market?"wide-":near?"near-":"")+(night?"night":"day")+".png";
}
// The outer hills have their own day/night rows. Other districts share
// the flowering valley at their edges, even during winter in the square.
// Match the path in each strip to the village street, 65% down the scene.
const hills=[["bloom",.67],["leaf",.64],["harvest",.68],["snow",.71]];
export function foothills(event,district,left,width,height){
  const [season,pathY]=hills[district?0:fairIndex(event)];
  const plain=!district&&event!=="Christmas";
  const h=Math.max(1,Math.ceil(height*(plain?1.06:.65/pathY))),tiles=[];
  // Reveal each end of the panorama beside the cottages. Continue beyond
  // the framing trees with the open center, avoiding the featured props.
  for(let edge=0;edge<left+1;){
    const rows=edge?Math.ceil(h*1.22):h,span=rows*3;
    const start=edge?Math.round(span*.21):0;
    const reach=Math.round(span*(edge ? .58 : .37));
    const dy=Math.round(rows*pathY-height*.65);
    const overlap=Math.min(edge,Math.round(height*.09));
    const len=reach+overlap;
    tiles.push({x:left-edge-reach,len,rows,dy,start,overlap,right:false},
      {x:left+width+edge-overlap,len,rows,dy,start:span-start-len,overlap,right:true});
    edge+=reach;
  }
  return {path:"mods/hatchery/art/foothills-"+season+".png",tiles};
}
export function lodging(huts,index) {
  const house=huts[index%6], bunk=Math.floor(index/6);
  // Leave the eastern verge clear for the mailbox and its courier. Move
  // work sites together on the close street, keeping the actual doors fixed.
  if(house.cinematic){
    const offset=!house.district&&house.index>=3?60:13;
    return {house,at:house.at-offset,base:bunk?239:206,bunk};
  }
  const near=house.at===streets[1][house.index];
  const offset=near&&house.index>=3?-76:[0,-11,-6,-12,-5,-76][house.index];
  return {house,at:house.at+offset,base:bunk?253:209,bunk};
}
export function addressOf(house) {
  if(house.cinematic)return districts[house.district??0].name+"   /   Lane "+(house.lane||1)+"   /   No. "+(house.index+1);
  return (house.index<3?"West":"East")+" cottage "+(house.index%3+1);
}
export function camera(site,width) {
  const scale=width/134;
  const cx=site.house?.cinematic?Math.min(site.at+19,spring.left+spring.width-67):site.at+19,cy=site.base-20;
  return {scale,left:width/2-(cx+512)*scale,top:width*132/560-cy*scale,
    x:width/2+(site.at-cx)*scale,y:width*132/560+20*scale};
}
