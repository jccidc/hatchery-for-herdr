import {postNotice,openPost,postSignal,waiting as updateWaiting} from "./updates.js";
import {readyPair} from "./families.js";
import {div,image} from "gpui-kit";
import {byArrival,errands,pastime,collectFind,homeLife,routines,outingSite} from "./leisure.js";
import {current,publish} from "./store.js";
import {craft,plot,schedule,inspectWork,workerCare} from "./workshop.js";
import {agents,run,shared,setShared,window,theme,settings} from "herdr";
import {row,col,label,button as control,prop,asset,sprite,visit,close,dock,dismissTown,valeBar,careMeters,workspaceMotion} from "./ui.js";
import {enterHall} from "./halls.js";
import {petName} from "./profile.js";
import {statistics,goal} from "./progress.js";
import {speciesName,stages,careLevels} from "./rules.js";

import {panorama,lodging,backdrop,foothills,addressOf,townStyle,spring,holidaySquare,streetsFor,districts} from "./map.js";
import {atlas,fairPanel,travel,show} from "./atlas.js";
import {climate} from "./vale.js";
import {openShop} from "./outfitters.js";
import {calendar,hunt,scenery,gift,festivalDay,ornaments} from "./festival.js";
import {openKeepsake,scenes as decorScenes} from "./keepsakes.js";
import {landmarks,skies,festiveSquare,springLight,squareFir} from "./sky.js";
const cream="#fff5d6", mint="#99f3d6";
function describe(list,live) {
  const byAddress=new Map(live.map(a=>[a.address,a]));
  return list.map(it=>{
    const a=it.retired?null:byAddress.get(it.p.addr);
    const status=it.retired?"retired":it.sleeping?"sleeping":a?.status||"away";
    return {...it,a,status,name:petName(it.p)};
  });
}
export function villagers(state,live) {
  const people=byArrival(state),size=shared("hatchery.valeSize")||[1280,344];
  const {capacity,open}=streetsFor(state,people.length);
  const event=scenery(state.prefs,Date.now());
  return describe(people,live).map((it,i)=>{
    const {huts,near}=panorama(...size,townStyle(state.prefs)==="Cinematic",Math.floor(i/capacity),open,event);
    return {...it,...lodging(huts,i%capacity),near};
  });
}
export function town(view,s,cx) {
  const pinned=view.o.part==="vale", w=view.w||view.o.width||880, h=view.h||view.o.height||310;
  const compact=w<725, bar=valeBar(w), wide=h-bar;
  const cinematic=townStyle(s.prefs)==="Cinematic";
  // Herdr reports sizes and interpolates motion in physical pixels. Layout uses logical pixels.
  const zoom=settings().zoom||1;
  const hour=new Date().getHours(), night=view.night??(hour>=19||hour<7);
  const live=agents(),population=byArrival(s),{capacity,open,pages}=streetsFor(s,population.length);
  if(!pinned&&dismissTown(view,cx))return div();
  view.district??=view.o.district??0;
  const page=Math.min(view.district,pages-1);
  const district=page%open,area=districts[district],fair=cinematic&&festivalDay(s,Date.now());
  const residents=describe(population.slice(page*capacity,(page+1)*capacity),live);
  const colors=theme(), button=(id,content,fn)=>control(id,content,fn,colors);
  const {awards,pets}=statistics(s);
  const unlocked=i=>awards[i][1]>=awards[i][2];
  const root=col().size_full().overflow_hidden().bg("#141a31").when(!pinned,el=>el.rounded(13))
    .on_size_change((bounds,cx)=>{
      const size={width:bounds.width/zoom,height:bounds.height/zoom};
      if(size.width>0 && size.height>0 && (size.width!==view.w || size.height!==view.h)){
        view.w=size.width;view.h=size.height;
        if(pinned && size.height>100)setShared("hatchery.valeSize",[size.width,size.height-valeBar(size.width)]);
        cx.notify();
      }
    });
  const bred=readyPair(s),winter=s.solstice?.heat>=8;
  const readyNest=s.warmth>=goal||bred||winter;
  const motion=pinned?workspaceMotion(view,root.id("vale-motion"),s.prefs,live,cx,
    page+"/"+readyNest+"/"+population.length+"/"+night+"/"+cinematic+"/"+fair?.index+"/"+view.panel+"/"+!!view.procession):s.prefs;
  const moving=!motion.reduced;
  const head=row().h(bar).flex_none().px(compact?5:12).gap(compact?3:7);
  const tap=(id,text,fn,tip)=>button(id,label(text,12,cream).font_medium(),fn).bg("#29324e").tooltip(tip||text);
  if(cinematic){
    head.child(tap("vale-map",w<610?"Map":area.name+"   /   Map",show(view,view.panel==="map"?null:"map"),"Travel between neighborhoods").bg("#354263"));
    const lanes=Math.ceil((pages-district)/open);
    if(lanes>1&&w>=260)head.child(tap("district",(w>=700?"Lane ":"")+(1+Math.floor(page/open))+" / "+lanes+" >",
      travel(view,page+open<pages?page+open:district),"Next street in "+area.name));
    if(fair&&w>=430)head.child(button("fair",row().gap(5)
      .child(image("mods/hatchery/art/pin-"+fair.index+".png").size(19))
      .when(w>=710,el=>el.child(label(fair.name,12,fair.color).font_semibold()))
      .when(w>=930&&!fair.preview&&!fair.earned,el=>el.child(label(fair.count+"/3",11,cream))),
      show(view,view.panel==="fair"?null:"fair")).bg("#382741").tooltip("Festival parade and seasonal pins"));
    if(district&&w>=565)head.child(tap("back-vale",readyNest?"Egg ready":"Town square",travel(view,0),"Return to Lantern Vale"));
  }else if(w>=570)head.child(prop("house",22)).child(label(compact?"Vale":"Lantern Vale",15,cream).font_semibold());
  const sky=climate(s.prefs,Date.now());
  const event=scenery(s.prefs,Date.now());
  if(w>(cinematic?1330:1080))head.child(label((cinematic?sky.season:event||sky.season)+"  /  "+sky.weather,12,mint));
  const waiting=live.filter(a=>a.status==="blocked");
  if(w>(cinematic?1170:860))head.child(label(live.filter(a=>a.status==="working").length+" busy",12,cream));
  if(waiting.length&&w>(cinematic?970:465))head.child(tap("attend","!  "+waiting.length+" need you",()=>run("hatchery.next"),"Focus next waiting agent").bg("#863951"));
  if(!cinematic&&pages>1) head.child(tap("district",(page+1)+" / "+pages+" >",travel(view,(page+1)%pages),"Visit the next neighborhood"));
  head.child(div().flex_1());
  const christmas=!district&&event==="Christmas",readyGift=christmas&&!!gift(s,Date.now());
  if(w>=340)head.child(tap("outfitters",w<(cinematic?890:700)?"Shop":"Outfitters  /  "+(s.sparks||0),()=>openShop(),"Open shop, wardrobe and seasonal calendar").bg("#794355"));
  if(w>=(cinematic?815:645))head.child(tap("time",view.night==null?(night?"Moonlight":"Daylight"):view.night?"Night":"Day",(_e,cx)=>{
    view.night=view.night==null?!night:undefined;cx.notify();
  },view.night==null?"Preview the other time of day":"Return to local time"));
  const go=tab=>()=>enterHall(tab,night);
  if(!pinned)head.child(tap("dock","Dock",()=>{close();dock();},"Dock above the terminal"));
  head.child(tap("float",view.o.floating?"Expand":"Float",()=>{
    if(!pinned)close();
    visit(!view.o.floating,view.night,page);
  },"Drag the sky to move the window"));
  head.child(tap("hide","   \u00d7   ",()=>pinned?dock(false):close(),"Close town"));
  const scene=div().relative().flex_1().w_full().overflow_hidden();
  if(w<120 || wide<60)return root.child(head);
  if(cinematic&&w<280){
    const span=Math.max(w,wide*3);
    scene.child(image(backdrop(false,night,event,true,district)).absolute().w(span).h(span/3).left((w-span)/2).top((wide-span/3)/2));
    const post=pinned?postNotice(view,cx,w,wide,s.prefs.reduced):null;
    if(post)scene.child(post);
    if(view.panel==="map")scene.child(atlas(view,s,w,wide,page,open,population,night,event));
    else{
      if(christmas)scene.child(div().id("sight-tree-320").absolute().left(w/4).w(w/2).h_full()
        .cursor_pointer().tooltip("Visit the Christmas tree")
        .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(()=>openKeepsake("tree")));
      scene.child(tap("small-map",area.name,show(view,"map"),"Travel or float the town for more space").absolute().bottom(9).left(8));
    }
    return root.child(head).child(scene);
  }
  const {near,scale,huts,offset,market}=panorama(w,wide,cinematic,page,open,event);
  const square=christmas?holidaySquare:spring;
  const x=n=>Math.round(w/2+(n-320)*scale), y=n=>Math.round((offset??(wide-280*scale)*.5)+n*scale);
  const place=(el,a,b)=>el.absolute().left(x(a)).top(y(b));
  const loop=(el,key,a,b,period)=>{
    const factor=key==="opacity"?1:zoom;
    return moving?el.loop(key,{from:a*factor,to:b*factor,period}):el;
  };
  const background=backdrop(near,night,event,cinematic,district,market);
  if(cinematic){
    const sw=scale*spring.width,sh=scale*spring.height;
    if(sh<wide-1){
      // A tall window can still have space above and below the scene.
      const span=Math.max(w,wide*3)*1.6;
      scene.child(image(background).absolute().w(span).h(span/3).left((w-span)/2).top((wide-span/3)*.12).opacity(.16));
    }
    const px=x(spring.left),py=y(spring.top);
    if(px>0)extendValley(scene,background,event,district,night,px,py,Math.ceil(sw),Math.ceil(sh));
    else scene.child(place(image(background).w(Math.ceil(sw)).h(Math.ceil(sh)),spring.left,spring.top));
    springLight(scene,scale,x,y,night,moving,zoom,district,christmas);
  }else{
    const width=market?4096:1664, left=x(320-width/2), span=Math.ceil(width*scale)+1;
    const plate=()=>image(background).w(span).h(Math.ceil(scale*280));
    scene.child(plate().absolute().left(left).top(y(0)));
    // Very short, ultrawide docks may exceed the entire road. Repeat only
    // the open orchards, never the center, bedrooms or interactive halls.
    if(market&&left>0){
      const strip=Math.floor(1100*scale);
      for(let i=0;i<left;i+=strip){
        for(const east of [false,true]){
          const edge=east?left+span+i:left-i-strip;
          scene.child(div().absolute().overflow_hidden().left(edge).top(y(0)).w(strip).h(Math.ceil(scale*280))
            .child(plate().absolute().left(east?strip-span:0).top(0)));
        }
      }
    }
    landmarks(scene,pets,scale,x,y,sky);
  }
  const sights=[];
  if(cinematic&&christmas){
    const count=ornaments(s,Date.now());
    sights.push(place(div().id("sight-tree-320").w(254*scale).h(241*scale).cursor_pointer()
      .tooltip("Visit the Christmas tree   /   "+count+" of 100 ornaments")
      .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(()=>openKeepsake("tree")),193,-38));
    squareFir(scene,scale,x,y,night,moving,count,readyGift,(design,a,b)=>{
      const hit=20*scale;
      sights.push(div().id("fir-"+design.key).absolute().size(hit).left(x(a)-hit/2).top(y(b)-hit/2)
        .cursor_pointer().tooltip(design.name+"   /   See who earned it")
        .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(()=>openKeepsake("tree",design.at))
        .child(image(asset("charm-"+design.key)).absolute().size(hit*.75).left(hit/8).top(hit/8)));
    });
  }
  if(!cinematic)festiveSquare(scene,motion===s.prefs?s:{...s,prefs:motion},scale,x,y,huts,night,(kind,a,b,width,height=width)=>{
    sights.push(place(div().id("sight-"+kind+"-"+a).w(width*scale).h(height*scale)
      .cursor_pointer().tooltip(kind==="tree"?"Visit the Christmas tree":decorScenes[kind][1])
      .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(()=>openKeepsake(kind)),a-width/2,b));
  });
  skies(scene,motion,w,wide);
  for(const sight of sights)scene.child(sight);
  const sign=(id,name,a,b,fn,tip)=>{
    if(cinematic){
      const font=Math.max(9,Math.min(14,scale*10)),h=font+8;
      const width=Math.max(40,name.length*font*.56+14);
      const lift=christmas&&scale<.76&&(id==="hut-Collection"||id==="shop-sign")?h+3:0;
      return row().id(id).absolute().left(x(a)-width/2).top(y(b)-h/2-lift).w(width).h(h)
        .bg("#191728ed").border(1).border_color("#ffdb97b0").rounded(h/2).justify_center()
        .cursor_pointer().tooltip(tip).hover(el=>el.bg("#4d3841"))
        .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(fn)
        .child(label(name,font,cream).font_semibold());
    }
    const shop=name==="Shop",ratio=shop?72:108;
    const h=Math.min(35,Math.max(Math.min(20,scale*29),scale*20)),width=h*ratio/28;
    return div().id(id).absolute().top(y(b)-h/2).left(x(a)-width/2).w(width).h(h)
      .cursor_pointer().tooltip(tip).on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(fn)
      .child(image(asset("fair-sign-"+ratio)).absolute().size_full().top(0).left(0))
      .child(row().absolute().size_full().top(0).left(0).justify_center()
        .child(label(name,Math.max(8,h*.56),cream).font_bold().font_family("Georgia")));
  };
  const snow=["Christmas","Winter","New Year"].includes(event);
  const shop=()=>openShop();
  if(district){
    const visitLandmark=go(["","Eggs","Journal","Collection"][district]);
    scene.child(place(div().id("landmark").w(88*scale).h(92*scale).cursor_pointer()
      .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(visitLandmark),area.x-44,82));
    scene.child(sign("landmark-sign",area.landmark,area.x,119,visitLandmark,["","Open the Hatchery","Open the journal","Open the collection"][district]));
  }else if(cinematic){
    scene.child(place(div().id("shop-stall").w(67*scale).h(62*scale).cursor_pointer().tooltip("Lantern Vale Outfitters")
      .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(shop),square.shop-33,121));
  }else scene.child(place(button("shop-stall",image(asset(snow?"fair-store-snow":"fair-store")).w(72*scale).h(76*scale),shop)
    .w(72*scale).h(76*scale).px(0).tooltip("Lantern Vale Outfitters"),418,89));
  if(!district)scene.child(sign("shop-sign","Shop",cinematic?square.shop:454,117,shop,"Lantern Vale Outfitters"));
  if(!district&&event==="Easter"){
    const now=calendar(Date.now());
    for(const [i,[a,b]] of [[45,167],[363,230],[594,172]].entries()){
      if(now.event==="Easter"&&s.eggHunt?.year===now.year&&s.eggHunt.found.includes(i))continue;
      const size=Math.max(20,20*scale);
      const egg=image(asset("fair-egg")).size(size);
      const token=now.event==="Easter"?button("hunt-"+i,egg,(_e,c)=>{
        const latest=current();
        if(hunt(latest,Date.now(),i)){publish(latest);c.notify();}
      }).size(size).px(0).tooltip("Find 10 Sparks"):egg;
      scene.child(place(token,a,b));
    }
  }
  if(readyGift){
    const [a,b]=cinematic?holidaySquare.star:[176,53],hit=Math.max(30,scale*(cinematic?52:38));
    scene.child(div().id("tree-gift").absolute().left(x(a)-hit/2).top(y(b)-hit/2)
      .size(hit).cursor_pointer().tooltip("View today’s gift")
      .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(()=>openKeepsake("parcel")));
  }
  const halls=district?[]:cinematic?square.halls:[[92,119,"Hatchery","Eggs"],[290,110,"Collection","Collection"],[531,near?91:116,"Journal","Journal"]];
  const bobAboveRoof=(el,top,size)=>loop(el,"top",top,top-Math.min(12,size*.3),1120);
  // Put the box on the verge below the last cottage. Keep it within the
  // visible bank even when a shallow cinematic dock crops the foreground.
  const boxSize=Math.min(64,Math.max(28,Math.round(44*scale)));
  const east=huts.find(h=>h.index===5);
  const boxX=Math.min(x(east.at+(cinematic?82:7)),w-boxSize/2-7);
  const boxY=Math.min(y(245),wide-5)-boxSize;
  const post=pinned?postNotice(view,cx,w,wide,s.prefs.reduced,false,district?null:{
    center:boxX,floor:boxY+boxSize*.13,scale:boxSize/54,bob:bobAboveRoof
  }):null;
  for(const [a,b,name,tab] of halls){
    const ready=tab==="Eggs" && readyNest;
    const tip=tab==="Eggs"?(ready?"Egg ready to hatch":(s.warmth||0)+" / "+goal+" warmth"):"Open "+name;
    scene.child(place(div().id("door-"+tab).w(78*scale).h(84*scale).cursor_pointer().tooltip(tip)
      .on_mouse_down("left",(_e,cx)=>cx.stop_propagation()).on_click(go(tab)),a-39,cinematic?98:75));
    scene.child(sign("hut-"+tab,name,a,b,go(tab),tip));
    if(ready){
      const size=Math.max(24,Math.min(54,Math.round(scale*34)));
      const floor=Math.max(size+10,y(83)), top=floor-size;
      const bob=div().absolute().top(top).left(0).size(size)
        .child(image(asset("radiance")).absolute().size(size*1.38).left(-size*.19).top(-size*.19))
        .child(sprite({type:winter?8:bred?s.pair.type:13,stage:0},size,cinematic));
      scene.child(div().absolute().left(x(a)-size/2).top(0).w(size).h(floor+3)
        .child(bobAboveRoof(bob,top,size)));
      const count=Math.floor((s.warmth||0)/goal)+Number(bred)+Number(winter);
      const target=div().id("ready-egg").absolute().left(x(a)-size/2-4).top(Math.max(0,top-14))
        .w(size+8).h(size+18).cursor_pointer().tooltip(count+" ready to hatch")
        .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(winter?()=>openShop("Calendar"):go("Eggs"));
      if(count>1)target.child(label(count,11,"#281a31").font_bold().absolute().right(0).bottom(1).px(4).rounded(6).bg("#ffdb73"));
      scene.child(target);
    }
  }
  if(!district){
    const mail=shared(postSignal),unread=!mail?.welcome||mail.reply||updateWaiting();
    const d=boxSize,hit=Math.max(36,d);
    const mailbox=div().id("village-post").absolute().left(boxX-hit/2).top(boxY+d-hit).size(hit)
      .cursor_pointer().tooltip(unread?"Village Post ? New mail":"Village Post ? Reports and deliveries")
      .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(()=>openPost());
    const art=div().absolute().size(d).left((hit-d)/2).bottom(0)
      .child(image(asset("village-post")).absolute().size_full().left(0).top(0));
    if(unread){
      art.child(loop(image(asset("radiance")).absolute().size(d*.54).left(-.055*d).top(.26*d),"opacity",.25,.6,1820))
        .child(div().absolute().left(.64*d).top(.04*d).w(.07*d).h(.37*d).bg("#42142a")
          .child(div().absolute().left(.018*d).top(1).w(.034*d).h(.34*d).bg("#ffc95d")))
        .child(div().absolute().left(.635*d).top(0).w(.34*d).h(.19*d).rounded(1)
          .bg("#ff3734").border(1).border_color("#58142a"))
        .child(image(asset("post-letter")).absolute().w(.43*d).h(.33*d).left(.005*d).top(.38*d));
    }
    scene.child(mailbox.child(art));
  }
  if(!cinematic)pixelEffects(scene,place,loop,x,y,scale,unlocked,event,s);
  const now=Date.now(), previous=view.lastOutside||new Set();
  const {trips,next}=errands(s,live,now,population);
  let refresh=next;
  view.lastOutside=new Set();
  view.departures??=new Map();
  const scenes=residents.map((it,i)=>{
    if(it.a) {
      view.lastOutside.add(it.id);
      view.departures.delete(it.id);
    }else if(previous.has(it.id))view.departures.set(it.id,now);
    const trip=it.retired?undefined:trips.get(it.p.addr);
    const {location,plan}=pastime(it.p,it.a,it.status,now,s.prefs.reduced,trip,view.departures.get(it.id));
    const home=location.kind==="inside"?homeLife(it.p,it.sleeping,now):null;
    if(home?.until)refresh=Math.min(refresh,home.until);
    if(plan.errand&&!plan.complete&&s.prefs.petCare&&trip.roll%7===0&&cx?.timer&&view.findAt!==trip.finish){
      view.findAt=trip.finish;
      cx.timer.after(trip.finish-now+20,c=>{
        if(!window()?.visible || (view.district||0)!==page)return;
        const latest=current();
        if(collectFind(latest,agents(),it.p.addr,trip,Date.now())){publish(latest);c.notify();}
      });
    }
    const site=lodging(huts,i), {house,at,base}=outingSite(site,plan);
    const action=location.kind==="inside"?(cinematic&&home.index===0?"Reading a book":routines[home.index]):location.kind==="back"?"Heading home":
      location.kind==="out"?(plan.errand?"Out for a stroll":"Walking to work"):plan.label;
    return {...it,plan,at,base,location,action,house,near,home,site:{...site,near}};
  }).sort((a,b)=>a.base-b.base);
  schedule(view,cx,scenes,s.prefs,residents.length?refresh:Infinity);
  const openDetail=it=>inspectWork(it,night);
  const selectResident=(it,c)=>{
    // A fresh selection, even of the same pet, owns its own timeout.
    const choice={id:it.id};
    view.chosen=choice;
    c.timer.after(30000,ctx=>{
      if(view.chosen!==choice)return;
      view.chosen=null;
      ctx.notify();
    });
    c.notify();
    openDetail(it);
  };
  for(const it of scenes){
    const {p,id,name,plan,at,base,location,action}=it;
    const inside=location.kind==="inside", walking=location.kind==="out" || location.kind==="back";
    const size=Math.max(cinematic?20:0,Math.round((p.stage>=3?37:33)*scale));
    const stop=x(at)-size/2, door=x(it.house.at)-size/2,feet=y(base);
    const interact=(el,key)=>el.id(key).cursor_pointer().tooltip(name+" / "+speciesName(p)+" / "+action)
      .on_mouse_down("left",(_e,c)=>c.stop_propagation())
      .on_click((_e,c)=>selectResident(it,c));
    if(inside)continue;
    if(!walking&&plan.kind!=="fish"&&!plan.friend){
      const d=Math.round(size*1.02);
      scene.child(interact(plot(plan,d,cinematic).absolute().left(stop+size*1.04).top(feet-d),"plot-"+id));
    }
    const pet=interact(div().absolute().size(size).top(feet-size).left(stop),"resident-"+id);
    if(walking){
      const outbound=location.kind==="out",end=outbound?stop:door;
      const from=end+((outbound?door:stop)-end)*(1-location.progress);
      pet.child(div().absolute().top(size*.85).left(0).w(size).h(size*.19).rounded_full().bg("#10133377"));
      // Short trips still animate between the door and the site while scenery rests.
      pet.child(sprite(p,size,cinematic).absolute().top(0).left(0).loop("top",{from:0,to:-size*.105,period:490}));
      const doorY=y(it.house.door)-size,siteY=feet-size;
      const destY=outbound?siteY:doorY;
      const fromY=destY+((outbound?doorY:siteY)-destY)*(1-location.progress);
      const duration=Math.max(120,2*(location.until-now));
      pet.loop("left",{from:from*zoom,to:end*zoom,period:duration});
      pet.loop("top",{from:fromY*zoom,to:destY*zoom,period:duration});
    }else pet.child(craft(p,plan,size,!moving,cinematic));
    if(unlocked(6)||p.prism)pet.child(image(asset("radiance")).absolute().size(size*1.5).left(-size*.25).top(-size*.25));
    const smallTag=cinematic&&scale<.68&&!plan.prize&&view.chosen?.id!==id;
    const tag=plan.wait?(smallTag?"Help":"!  Help"):plan.errand?(plan.friend?"Visit":"Free"):plan.busy?"Busy":plan.complete?"Done":"Home";
    const caption=plan.prize?action:view.chosen?.id===id?name:tag;
    const tagWidth=smallTag?32:Math.max(36,Math.min(108,caption.length*7+10));
    if(!walking||view.chosen?.id===id)pet.child(label(caption,Math.min(12,Math.max(10,size*.24)),cream)
      .absolute().top(-19).when(cinematic,b=>b.w(tagWidth).text_center().left((size-tagWidth)/2))
      .when(!cinematic&&plan.wait,b=>b.w(48).left((size-48)/2)).bg(plan.wait?"#a02f46":plan.errand?"#433157ed":plan.busy?"#155365ee":"#226047ee").rounded(5).px(smallTag?1:4));
    scene.child(pet);
  }
  // Cinematic cottages stay accessible while the owner is away at work.
  for(const house of huts){
    const sleepers=scenes.filter(it=>it.house===house && it.location.kind==="inside");
    if(cinematic){
      const owner=scenes.find(it=>it.house===house);
      if(owner)scene.child(place(div().id("cottage-"+house.index).w(63*scale).h(61*scale).cursor_pointer()
        .tooltip(owner.name+"'s home   /   "+addressOf(house)).on_mouse_down("left",(_e,c)=>c.stop_propagation())
        .on_click(()=>inspectWork(owner,night,false,true)),house.at-31,house.door-62));
    }
    if(!sleepers.length)continue;
    const h=Math.max(17,Math.min(32,Math.round(18*scale)));
    const width=h*sleepers.length+6;
    const left=x(house.at)-width/2, roof=Math.max(h*1.28,y(house.roof)-h-5);
    const people=row().absolute().left(left).top(roof).w(width).h(h+4).px(3)
      .rounded(8).bg("#111a33dc").border(1).border_color("#ffe39e80");
    for(const it of sleepers){
      const levels=s.prefs.petCare&&!it.retired&&!it.sleeping?careLevels(it.p):[];
      const alerts=levels.filter(r=>r.alert);
      const tip=[it.name,it.action,...levels.map(r=>r.name+" "+r.count+(r.alert?" "+r.alert:""))].join(" / ");
      const resident=button("resident-"+it.id,sprite(it.p,h-2,cinematic),(_e,c)=>selectResident(it,c))
        .relative().size(h).px(0).tooltip(tip).hover(st=>st.bg("#517195"));
      if(alerts.length){
        const size=Math.min(14,Math.max(11,h/alerts.length));
        resident.child(row().absolute().top(-size-2).left((h-size*alerts.length)/2).rounded(4).bg("#14182b")
          .children(alerts.map(r=>prop(r.icon,size))));
      }
      people.child(resident);
    }
    scene.child(people);
    const names=sleepers.map(it=>it.name).join(", ");
    if(!cinematic){
      scene.child(place(div().id("roof-"+house.at).w(46*scale).h(52*scale).cursor_pointer()
        .tooltip(addressOf(house)+" / "+names).on_mouse_down("left",(_e,c)=>c.stop_propagation())
        .on_click(()=>openDetail(sleepers[0])),house.at-23,house.door-54));
    }
    if(!sleepers.some(it=>it.home.index===3)){
      const icon=["prop-harp","hall-stew","hall-fish","","hall-telly","prop-house"][sleepers[0].home.index];
      scene.child(loop(image(asset(icon)).size(h*.83).absolute().left(left+width-1).top(roof),"top",roof,roof-5,2100));
      continue;
    }
    for(let n=0;n<3;n++){
      const ix=Math.min(w-3-h*.7,left+width-2)+n*h*.34, iy=roof-h*(.24+n*.32);
      const z=label(n===2?"Z":"z",Math.max(10,h*(.54+.07*n)),"#fffae8")
        .font_bold().absolute().left(ix).top(iy).bg("#121b3e91").rounded(4).px(1);
      if(moving)z.loop("top",{from:iy*zoom,to:(iy-h*.38)*zoom,period:2260+n*430+Math.abs(house.at)})
        .loop("opacity",{from:.57,to:1,period:1850+n*520});
      scene.child(z);
    }
  }
  const selected=scenes.find(it=>it.id===view.chosen?.id);
  if(selected){
    const {p,name,a,action}=selected;
    const detail=row().absolute().bottom(4).left(8).right(8).px(9).h(39).rounded(9).gap(8).bg("#101527f5")
      .child(label(name,14,mint).font_semibold()).child(label(action+(a?"   /   "+p.tab:""),12,cream).min_w(0).flex_1());
    if(w>800) detail.child(label(stages[p.stage]+"   "+p.xp+" XP",12,mint));
    if(w>=740&&s.prefs.petCare&&!selected.sleeping&&!selected.retired)
      detail.child(careMeters(careLevels(p)).w(222).flex_none());
    if(w>=560)workerCare(detail,s,selected);
    detail.child(tap("inspect","Card",()=>openDetail(selected)));
    if(a && !selected.sleeping)detail.child(tap("focus","Visit chat",()=>{
      if(agents().some(it=>it.address===p.addr))run("agent.focus",{terminal:p.addr});
    }));
    detail.child(tap("unselect","\u00d7",(_e,cx)=>{view.chosen=null;cx.notify();}));
    scene.child(detail);
  }else if(!population.length)scene.child(button("first","Start a task to hatch your first resident.   See a demo",()=>run("hatchery.demo"))
    .absolute().left(16).bottom(12).bg("#151b35"));
  if(post)scene.child(post);
  if(cinematic&&(view.panel==="map"||view.panel==="fair"&&fair)){
    scene.child(div().id("hide-panel").absolute().size_full().bg("#0b0b208c")
      .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(show(view,null)));
    scene.child(view.panel==="map"?atlas(view,s,w,wide,page,open,population,night,event):
      fairPanel(view,s,w,wide,fair,residents,moving,zoom));
  }
  return root.child(head).child(scene);
}

// Keep the workspace samples on the same seasonal artwork as the real dock.
export function townSample(width,height,prefs){
  const box=div().relative().overflow_hidden().flex_none().w(width).h(height);
  const cinematic=townStyle(prefs)==="Cinematic",event=scenery(prefs,Date.now());
  const path=backdrop(false,true,event,cinematic);
  if(!cinematic){
    const w=Math.max(width,Math.round(height*1664/280));
    return box.child(image(path).absolute().w(w).h(height).left(Math.round((width-w)/2)).top(0));
  }
  const {scale,offset}=panorama(width,height,true,0,1,event);
  const w=Math.ceil(spring.width*scale),h=Math.ceil(spring.height*scale);
  const x=Math.round((width-w)/2),y=Math.round(offset+spring.top*scale);
  if(x>0)extendValley(box,path,event,0,true,x,y,w,h);
  else{
    const span=Math.max(w,height*3);
    box.child(image(path).absolute().w(span).h(span/3).left((width-span)/2).top(Math.min(0,y)));
  }
  return box;
}

// Native clips share the same texture. Blend only the narrow joins.
function feather(width,limit,draw){
  const steps=Math.min(width,limit);
  for(let i=0;i<steps;i++){
    draw(Math.round(i*width/steps),Math.round((i+1)*width/steps),(i+1)/(steps+1));
  }
}
function extendValley(scene,background,event,district,night,left,top,width,height){
  const {path,tiles}=foothills(event,district,left,width,height);
  const fade=Math.min(left,Math.round(height*.08));
  for(const {x,len,rows,dy,start,overlap,right} of tiles){
    const extra=overlap?0:fade;
    const bank=(a,b,opacity)=>scene.child(div().absolute().left(x+a).top(top-dy).w(b-a).h(rows).overflow_hidden()
      .child(image(path).absolute().left(-start-a).top(night?-rows:0).w(rows*3).h(rows*2).opacity(opacity)));
    if(right)bank(overlap-extra,len,1);
    else bank(0,len-overlap+extra,1);
    feather(overlap,4,(a,b,opacity)=>right?bank(a,b,opacity):bank(len-b,len-a,opacity));
  }
  const strip=(at,w,opacity)=>scene.child(div().absolute().left(left+at).top(top).w(w).h(height).overflow_hidden()
    .child(image(background).absolute().left(-at).top(0).w(width).h(height).opacity(opacity)));
  feather(fade,6,(a,b,opacity)=>{
    strip(a,b-a,opacity);
    strip(width-b,b-a,opacity);
  });
  strip(fade,width-2*fade,1);
}

// Keep map-specific lighting off the cinematic plate.
function pixelEffects(scene,place,loop,x,y,scale,unlocked,event,s){
  for(const [a,b] of [[111,85],[314,54],[551,63]])for(let i=0;i<3;i++){
    const d=3+i*2, puff=place(div().rounded(2).size(d*scale).bg("#fff1c535"),a+i*4,b-6-i*9);
    scene.child(loop(loop(puff,"top",y(b-i*9),y(b-14-i*9),3000+i*960),"opacity",.18,.85,3400+i*870));
  }
  for(let i=0;i<12;i++){
    const a=372+i%5*4,b=106+i%4*8;
    scene.child(loop(place(div().bg("#d6ffffb2").w(1.5*scale).h(6*scale),a,b),"top",y(b),y(b+11),700+i*31));
  }
  if(unlocked(0))for(const a of [70,114,267,313,508,554])scene.child(place(prop("leaf",13*scale),a-7,143));
  if(unlocked(2))for(const a of [event==="Christmas"?43:149,465])scene.child(loop(place(prop("balloon",22*scale),a,42),"top",y(42),y(28),4700+a));
  if(unlocked(3))for(const a of [74,515])if(a!==74||!(s.warmth>=goal))scene.child(place(prop("love",15*scale),a,76));
  if(unlocked(4))scene.child(loop(place(image(asset("spark")).size(11*scale),210,24),"left",x(185),x(354),6900));
  if(unlocked(5))scene.child(place(image(asset("radiance")).size(80*scale),250,19));
  if(unlocked(1))for(let i=0;i<22;i++){
    const a=(i*149)%700-30,b=138+(i*107)%130;
    const spark=place(image(asset("spark")).size((i%3+3)*scale),a,b);
    scene.child(loop(loop(spark,"top",y(b),y(b-14),2800+i*123),"opacity",.12,1,960+i*139));
  }
  // Ducks below the bridge. Their ripples breathe independently.
  for(let i=0;i<2;i++){
    const lane=468+i*21;
    const duck=place(div().size(18*scale),lane,233+i*16)
      .child(loop(div().absolute().top(11*scale).h(scale).w(17*scale).bg("#c1fffb"),"opacity",.25,.9,1300+i*240))
      .child(loop(prop("duck",16*scale).absolute().top(0),"top",0,-scale*2,1600+i*340));
    scene.child(loop(duck,"left",x(lane),x(lane+20),7300-i*1330));
  }
  for(const [a,b,k] of [[36,144,0],[157,130,1],[340,140,2],[570,131,3]]){
    const wing=place(prop("moth",12*scale),a,b);
    loop(wing,"top",y(b),y(b-22),2350+k*319);
    loop(wing,"width",7*scale,14*scale,290+k*45);
    scene.child(loop(wing,"left",x(a-17),x(a+30),5900+k*832));
  }
}
