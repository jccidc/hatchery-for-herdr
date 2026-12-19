import {div,image} from "gpui-kit";
import {agents,run,settings,openOverlay} from "herdr";
import {button,row,col,prop,sprite,label,close,collection,asset,guideSize,careMeters} from "./ui.js";
import {records,profile,traits} from "./profile.js";
import {camera,panorama,lodging,backdrop,addressOf,spring,townStyle} from "./map.js";
import {jobs,whereabouts} from "./jobs.js";
import {speciesMotion,climate} from "./vale.js";
import {statistics} from "./progress.js";
import {landmarks,skies,festiveSquare} from "./sky.js";
import {pastime,errands,homeLife,routines,outingSite} from "./leisure.js";
import {egg,stages,limits,speciesName,roster,careLevels,canFeed} from "./rules.js";
import {scenery} from "./festival.js";
import {applyCare} from "./cards.js";
import {current,publish} from "./store.js";
const art=name=>"mods/hatchery/art/work-"+name+".png";
const cinema=name=>"mods/hatchery/art/cinema-"+name+".png";
const pale="#fff6e0", faint="#bcc7da", mint="#9cf5cd";

// State changes happen at job milestones. Native loops own all intermediate motion.
export function inspectWork(it,night,demo=false,home=false) {
  const size=guideSize(globalThis.window.viewport_size(),settings().zoom);
  const width=Math.min(560,size.width);
  return openOverlay({mod:"hatchery",kind:"dialog",modal:false,frame:"none",
    width,height:Math.min(563,size.height),props:{menu:"work",id:it?.id,gene:it?.p.gene,width,night,demo,home,
      site:it?.site||(it?.house?{at:it.at,base:it.base,house:it.house,near:it.near}:null)}});
}
export function schedule(view,cx,people,prefs,next=Infinity) {
  if(!cx?.timer)return;
  const now=Date.now();
  for(const {a,p,status,location} of people){
    const pos=location||whereabouts(p,a,status||a?.status,now,prefs.reduced);
    if(pos.until>now)next=Math.min(next,pos.until);
    if(a?.status!=="working" || !a.since)continue;
    const past=p.activeMs||0;
    for(const d of [9000-past,18000-past])if(a.since+d>now)next=Math.min(next,a.since+d);
  }
  if(!isFinite(next) || view.refreshAt && view.refreshAt<=next)return;
  view.refreshAt=next;
  cx.timer.after(next-now+40,c=>{
    if(view.refreshAt!==next)return;
    view.refreshAt=null;
    c.notify();
  });
}
export function plot(plan,size,cinematic=false){
  if(plan.festive){
    const height=size*(.48+plan.phase*.17);
    return div().relative().size(size).child(image(cinematic?cinema(plan.festive):asset("fair-"+plan.festive)).absolute().size(height).bottom(0).left((size-height)/2));
  }
  const name=plan.kind+"-"+plan.phase;
  if(!cinematic)return image(art(name)).size(size).flex_none();
  const offset={farm:.105,sow:.09,water:.12,repair:.025,harvest:.035}[plan.kind]||0;
  return div().relative().size(size).flex_none()
    .child(div().absolute().left(size*.04).top(size*.91).w(size*.92).h(size*.12).rounded_full().bg("#25142370"))
    .child(image(cinema(name)).size(size).absolute().left(0).top(size*offset));
}
export function craft(p,plan,size,still=false,detailed=false){
  const {kind,tool,busy,wait}=plan;
  const stroke=kind==="repair"||kind==="farm", pour=kind==="water"||kind==="sow";
  const rhythm=stroke?730:1520;
  const animate=busy&&!still;
  const box=div().relative().size(size).flex_none();
  const put=(el,x,y)=>el.absolute().left(x*size).top(y*size);
  const pixels=size*(detailed&&animate?settings().zoom||1:1);
  const move=(el,key,x,y,t)=>animate?el.loop(key,{from:pixels*x,to:pixels*y,period:t}):el;
  box.child(put(div().w(size*.86).h(size*.14).rounded_full().bg("#10102677"),.08,.88));
  const body=put(sprite(p,size,detailed),0,0);
  if(animate){
    move(body,"left",0,stroke ? .065 : .025,rhythm);
    move(body,"top",0,stroke ? .045 : -.025,rhythm);
  }
  box.child(body);
  if(p.prism||p.stage===4)box.child(put(image(asset("spark")).size(size*.19),.05,0));
  if(plan.friend){
    const right=plan.right;
    const heart=put(plan.toss?div().size(size*.21).rounded_full().bg(plan.toss==="water"?"#6deaff":"#e4ffff"):prop(plan.phase===2?"apple":"love",size*.38),right?-.10:.76,.22);
    if(animate){
      move(heart,"top",.22,.05,1170);
      move(heart,"left",right?.15:.61,plan.toss?(right?-.92:1.58):right?-.16:.95,1370);
    }
    box.child(heart);
  }else if(kind==="fish"){
    const rod=put(image(detailed?cinema("rod"):asset("hall-rod")).size(size*1.04),.74,.09);
    if(animate)move(rod,"top",.09,.12,plan.phase===2?360:1550);
    box.child(rod);
    if(plan.phase>=2){
      const catchArt=put(image(detailed?cinema("fish"):asset("hall-fish")).w(size*.52).h(size*.28),1.24,.46);
      if(animate)move(catchArt,"top",.75,.4,900);
      box.child(catchArt);
    }
    if(plan.prize)box.child(put(prop(plan.prize==="water"?"drop":"apple",size*.4),.7,0));
  }else if(busy||wait){
    // The hand reaches the target just as the mallet or hoe comes down.
    const hand=put(div().size(size*.56),.68,.16);
    move(hand,"left",.62,.85,rhythm);
    move(hand,"top",stroke ? .06 : .23,stroke ? .48 : .34,rhythm);
    hand.child(image(plan.festive?asset("fair-"+(plan.festive==="snowman"?"bonnet":"bow")):(detailed?cinema:art)(tool)).size(size*.56));
    if(!detailed)hand.child(put(div().size(size*.145).bg(roster[p.type].spriteColor).border(2).border_color("#211b35")
      .rounded(Math.round(size*.05)),.03,stroke ? .34 : .24));
    box.child(hand);
    if(animate){
      for(let j=0;j<4;j++){
        const color=kind==="farm"?"#a15238":kind==="water"?"#92f5ff":"#ffdc82";
        const token=kind==="repair"?image(asset("spark")).size(size*.15):
          div().w(size*.055).h(size*(kind==="water" ? .10 : .055)).bg(color).rounded(2);
        const t=stroke?rhythm:530+131*j;
        const x=pour?1.22:1.15;
        const from=kind==="repair" ? .47 : pour ? .5 : .78;
        put(token,x,from);
        move(token,"left",x,1.17+j*.14,t);
        move(token,"top",from,pour ? .95 : from-(.09+.12*j),t);
        box.child(token.loop("opacity",{from:stroke?0:.9,to:stroke?1:.12,period:t}));
      }
    }
    if(wait)box.child(put(detailed?row().size(size*.29).rounded_full().bg("#b92e50").justify_center()
      .child(label("!",size*.215,pale).font_bold()):prop("ask",size*.46),.66,-.12));
  }else if(plan.complete){
    box.child(put(prop(plan.prize==="water"?"drop":plan.prize?"apple":"done",size*.38),.69,.06));
  }
  return box;
}

export const interiors=["Glasshouse","Library","Workshop","Star loft"];
const interior=p=>interiors[p.interior]?p.interior:p.gene%interiors.length;
export function livingRoom(sky,p,night,scale,still,routine,cinematic=false) {
  const place=(el,x,y)=>el.absolute().left(x*scale).top(y*scale);
  const pixels=scale*(cinematic&&!still?settings().zoom||1:1);
  const loop=(el,key,from,to,period)=>still?el:el.loop(key,{from:from*pixels,to:to*pixels,period});
  if(cinematic){
    const room=interior(p);
    sky.child(place(image("mods/hatchery/art/cottage-"+room+".png").w(560*scale).h(264*scale),0,0));
    if(night)sky.child(div().absolute().size_full().bg("#1b114333"));
    const [x,y]=[[416,48],[509,147],[360,53],[307,42]][room];
    sky.child(place(image(asset("radiance")).size(112*scale),x-56,y-56)
      .when(!still,el=>el.loop("opacity",{from:.14,to:.59,period:room===1?912:3610})));
  }else{
    sky.child(place(image(art(night?"room-night":"room-day")).w(560*scale).h(264*scale),0,0));
    sky.child(place(image(asset("radiance")).size(167*scale),372,63)
      .when(!still,el=>el.loop("opacity",{from:.2,to:.5,period:1480})));
    for(const [x,h,t] of [[416,55,728],[446,44,497],[432,71,850]]){
      const fire=image(art("fire")).w(47*scale).h(h*scale).absolute().left(x*scale).bottom(82*scale);
      sky.child(loop(fire,"height",h-13,h,t));
    }
  }
  const furniture=(name,x,y,w,h)=>place(image(cinematic?cinema(name):asset("hall-"+name)).w(w*scale).h(h*scale),x,y);
  const walking=routine===5, asleep=routine===3;
  const x=walking?42:asleep||routine===0?120:74, y=asleep?52:walking?68:31;
  const d=walking||asleep?170:192;
  if(cinematic){
    const shadow=place(div().w(d*.8*scale).h(21*scale).rounded_full().bg("#290d2066"),x+d*.1,y+d-15);
    sky.child(walking?loop(shadow,"left",42+d*.1,225+d*.1,6300):shadow);
  }
  const body=place(sprite(p,d*scale,cinematic),x,y);
  const motion=speciesMotion(p);
  loop(body,"top",y,y+(walking?10:120*motion.lift),walking?460:motion.period);
  if(walking)loop(body,"left",42,225,6300);
  sky.child(body);
  if(asleep){
    sky.child(cinematic?furniture("quilt",119,162,174,96):furniture("quilt",72,162,285,84));
    sky.child(loop(place(label("z Z",22,pale).font_bold(),280,66),"top",67,36,2500));
  }else if(routine===1){
    sky.child(furniture("stew",189,120,192,126));
    const ladle=furniture("ladle",cinematic?267:229,cinematic?112:104,48,63);
    sky.child(cinematic?loop(loop(ladle,"left",267,297,1800),"top",112,123,900):
      loop(loop(ladle,"left",222,282,1800),"top",96,109,900));
    for(let i=0;i<4;i++){
      const steam=place(div().rounded_full().size((7+i)*scale).bg("#fff4d192"),280+13*i,149);
      sky.child(loop(steam,"top",149,94-i*7,1540+i*300).when(!still,el=>el.loop("opacity",{from:.7,to:.05,period:1540+i*300})));
    }
  }else if(routine===2){
    sky.child(furniture("tank",220,115,192,126));
    sky.child(cinematic?loop(furniture("fish",282,153,28,17),"left",276,330,4110):
      loop(furniture("fish",283,145,45,24),"left",249,347,4110));
    sky.child(cinematic?loop(furniture("fish",320,184,22,13),"left",334,278,3100):
      loop(furniture("fish",320,168,30,16),"left",338,260,3100));
    for(let i=0;i<4;i++){
      const bubble=place(div().rounded_full().size((4+i)*scale).border(1).border_color("#c0ffff"),275+i*(cinematic?25:32),185);
      sky.child(loop(bubble,"top",185,cinematic?150:136,1200+i*230));
    }
  }else if(routine===4){
    sky.child(furniture("telly",220,96,208,137));
    if(cinematic){
      const guest=sprite({type:(p.type+1)%roster.length,stage:3},36*scale,true);
      sky.child(loop(place(guest,300,149),"left",297,319,3200));
      sky.child(loop(place(div().w(58*scale).h(2*scale).bg("#fef1d458"),295,141),"top",141,187,1850));
    }else{
      sky.child(loop(place(prop("duck",36*scale),257,149),"left",255,333,3200));
      sky.child(loop(place(div().w(125*scale).h(3*scale).bg("#fef1d458"),248,140),"top",140,192,1850));
    }
  }else if(!walking){
    if(cinematic){
      sky.child(loop(furniture("book",138,158,158,96),"top",158,162,2900));
      return;
    }
    sky.child(loop(place(image(art("book")).w(154*scale).h(77*scale),146,166),"top",164,168,2900));
    const page=div().absolute().top(181*scale).left(222*scale).w(9*scale).h(40*scale).bg("#fff9cd");
    sky.child(loop(page,"width",2,49,4100));
    sky.child(loop(place(prop("harp",29*scale),318,72),"top",72,47,1850));
  }
}

export function workerCare(bar,state,{p,retired,sleeping}){
  if(!state.prefs.petCare || !p.stage || retired || sleeping)return;
  const feed=canFeed(state,p);
  const title=p.mood?"Fed ("+p.mood+")":p.freeFeeds?"Feed free":"Feed (2)";
  const give=(action,enabled)=>(_e,c)=>{
    if(enabled)applyCare(p,action);
    c.notify();
  };
  bar.child(button("worker-feed",label(title,12,pale),give("feed",feed))
    .bg("#77404c").opacity(feed?1:.6)
    .tooltip(p.mood?"Feed again after "+p.mood+(p.mood===1?" finish":" finishes"):
      !feed?"Earn two treats to feed":p.freeFeeds?"Use one free feed":"Spend two treats"))
    .child(button("worker-water",label("Water",12,pale),give("water",p.sinceWater>0))
      .bg("#28507a").opacity(p.sinceWater?1:.6).tooltip(p.sinceWater?"Refill for free":"Already hydrated"));
}

export function workDetail(view,state,cx) {
  const sample=view.o.demo;
  const item=sample?{p:{...egg("demo-town"),stage:3,type:13,form:1,xp:246,finishes:18,tab:"Workshop preview"}}:records(state).find(it=>it.id===view.o.id && it.p.gene===view.o.gene);
  const panel=col().size_full().bg("#10172b").rounded(16).overflow_hidden();
  if(!item)return panel.child(label("This resident has moved.",16,pale)).child(button("exit","Close",close));
  const {p,retired,sleeping}=item, info=profile(p), family=roster[p.type];
  const list=agents(),now=Date.now();
  const a=sample||retired||sleeping?null:list.find(it=>it.address===p.addr);
  const stateName=retired?"retired":sleeping?"sleeping":a?.status||"away";
  const round=errands(state,list,now),home=homeLife(p,sleeping,now);
  const {location,plan:live}=pastime(p,a,stateName,now,state.prefs.reduced,round.trips.get(p.addr));
  const cinematic=view.o.site?.house?.cinematic??(townStyle(state.prefs)==="Cinematic");
  view.visitHome??=!!view.o.home;
  if(location.kind!=="inside"&&!view.visitHome)view.roomPreview=null;
  const routine=view.roomPreview??home.index;
  const preview=!!view.previewJob || sample;
  if(sample && !view.previewJob){view.previewJob="water";view.previewAt=Date.now();}
  let plan=live;
  if(preview){
    const kind=view.previewJob, spec=jobs[kind], elapsed=Date.now()-view.previewAt;
    const phase=Math.min(3,Math.floor(elapsed/2000));
    plan={...spec,kind,phase,label:spec.steps[phase],complete:phase===3,busy:phase!==3};
    if(phase<3 && view.previewStep!==view.previewAt+phase*2000){
      view.previewStep=view.previewAt+phase*2000;
      cx.timer.after(2040-(elapsed%2000),c=>c.notify());
    }
  }
  const inside=!preview && (location.kind==="inside"||view.visitHome);
  const visiting=inside&&location.kind!=="inside";
  if(!sample)schedule(view,cx,[{a,p,location}],state.prefs,Math.min(round.next,inside&&home.until?home.until:Infinity));
  const next=limits[p.stage+1],w=view.o.width, scale=w/560;
  const sky=div().relative().w(w).h(264*scale).flex_none().overflow_hidden();
  const night=view.o.night;
  const event=scenery(state.prefs,now);
  const site=outingSite(view.o.site||{...lodging(panorama(1280,345,cinematic,0,1,event).huts,0),near:true},plan);
  const frame=camera(plan.friend?{...site,at:site.at-(plan.right?38:0)}:site,w);
  const art=cinematic?spring:{left:-512,top:0,width:1664,height:280};
  const sceneImage=k=>image(backdrop(site.near,night,event,cinematic,site.house.district)).absolute().w(art.width*k).h(art.height*k);
  const size=(p.stage>=3?37:33)*frame.scale;
  if(inside)livingRoom(sky,p,night,scale,state.prefs.reduced,routine,cinematic);
  else {
    const {x,y,left,top}=frame;
    sky.child(sceneImage(frame.scale).left(left+(512+art.left)*frame.scale).top(top+art.top*frame.scale));
    if(!cinematic){
      landmarks(sky,statistics(state).pets,frame.scale,n=>left+(512+n)*frame.scale,n=>top+n*frame.scale,climate(state.prefs,now));
      festiveSquare(sky,state,frame.scale,n=>left+(512+n)*frame.scale,n=>top+n*frame.scale,
        panorama(site.near?1040:1472,280).huts,night);
    }
    skies(sky,state.prefs,w,264*scale);
    sky.child(div().absolute().size_full().bg("#0c142b32"));
    if(plan.friend){
      for(const right of [false,true]){
        const pet=right===plan.right?p:plan.friend,d=(pet.stage>=3?37:33)*frame.scale;
        sky.child(craft(pet,{...plan,right},d,state.prefs.reduced,cinematic).absolute().left(x+(right?38*frame.scale:0)-d/2).top(y-d));
      }
    }else{
      if(plan.kind!=="fish")sky.child(plot(plan,size*1.02,cinematic).absolute().left(x+size*.54).top(y-size*1.02));
      sky.child(craft(p,plan,size,state.prefs.reduced,cinematic).absolute().left(x-size/2).top(y-size));
    }
  }
  if(cinematic&&inside&&state.prefs.festivalMode!=="Off"){
    const pins=row().absolute().left(12).bottom(8).gap(3);
    for(let i=0;i<4;i++)if(state.fairPins?.[i]!=null)
      pins.child(image("mods/hatchery/art/pin-"+i+".png").size(24));
    sky.child(pins);
  }
  sky.child(row().absolute().left(12).top(12).h(26).rounded(9).bg("#141b30f5").px(10)
    .child(label(inside?info.name.toUpperCase()+"'S HOME":plan.title.toUpperCase(),12,pale).font_bold()));
  if(!sample){
    const k=0.135, mw=(cinematic?spring.width:site.near?1040:1472)*k;
    const mx=mw/2+((inside?site.house.at:site.at)-320)*k;
    const my=(inside?site.house.door:site.base)*k;
    const map=div().absolute().top(8).right(51).w(mw).h(280*k).rounded(6).overflow_hidden()
      .bg("#191e30").border(1).border_color("#fff4c1bd").tooltip(addressOf(site.house))
      .child(sceneImage(k).left(mw/2-art.width*k/2).top(art.top*k))
      .child(div().absolute().size_full().bg("#0c0c243e"))
      .child(div().absolute().left(mx-5).top(my-5).size(10).rounded_full().border(2).border_color("#fffef0").bg("#ff6446"));
    sky.child(map);
  }
  if(!sample)sky.child(row().absolute().bottom(6).right(9).h(20).px(9).rounded(6).bg("#121930e8")
    .child(label(addressOf(site.house),12,pale)));
  sky.child(button("exit",label("\u00d7",19,pale),close).absolute().right(12).top(12).size(29).bg("#141b30"));
  const status=preview?plan.label:inside?(cinematic&&routine===0?"Reading a book":routines[routine]):
    location.kind==="back"?"Heading home":location.kind==="out"?(plan.errand?"Out for a stroll":"Walking to work"):plan.label;
  const detail=col().p(16).gap(9).flex_1().min_h(0).id("work-details").overflow_y_scrollbar();
  detail.child(row().gap(9).flex_none().child(label(info.name,23,pale).font_bold())
    .child(label(speciesName(p),14,family.rarityColor)).child(div().flex_1())
    .child(label(stages[p.stage]+"    "+p.xp+(next?" / "+next:"")+" XP",13,mint)));
  detail.child(div().h(5).rounded(3).flex_none().bg("#28324d")
    .child(div().rounded(3).bg(mint).h(5).w(Math.min(100,100*p.xp/(next||p.xp||1))+"%")));
  detail.child(row().h(24).flex_none().gap(8)
    .child(label(status,16,plan.wait?"#ffb286":pale).font_semibold())
    .child(div().flex_1()).child(label(preview||visiting||view.roomPreview!=null?"PREVIEW":inside?(retired?"Retired":a?(a.status==="done"?"Task finished":"Agent idle"):"Agent away"):plan.errand?"Free time":plan.hint?"Title match":"Town rotation",12,faint)));
  if(!inside)detail.child(row().gap(4).flex_none().children(plan.steps.map((name,i)=>div().h(6).rounded(2)
    .flex_1().bg(i<=plan.phase?"#f2b967":"#37405b").tooltip(name))));
  detail.child(label((p.tab||"Town resident")+"   /   "+p.finishes+" tasks   /   "+(visiting?"Home preview":inside?"At home":plan.errand?"Off duty":(p.work?.[plan.kind]||0)+" in this job"),13,faint));
  detail.child(row().gap(5).flex_none().children(traits.map((name,i)=>col().flex_1().rounded(8).bg("#202a43").p(7).gap(3)
    .child(label(name,11,faint)).child(label(info.scores[i],16,family.rarityColor).font_bold()))));
  const bar=row().h(28).gap(4).flex_none();
  if(cinematic&&!sample){
    if(inside)bar.child(button("change-room",label("Room   /   "+interiors[interior(p)]+"  >",12,pale),(_e,c)=>{
      const latest=current(),target=records(latest).find(it=>it.id===item.id&&it.p.gene===p.gene);
      if(!target)return;
      target.p.interior=(interior(target.p)+1)%interiors.length;
      publish(latest);c.notify();
    }).bg("#764158").tooltip("Change and save this resident's home"));
    else bar.child(button("visit-home","Home",(_e,c)=>{
      view.visitHome=true;view.previewJob=null;c.notify();
    }).bg("#764158").tooltip("Preview this resident's home while they work"));
  }
  if(inside)bar.child(button("room-life",label(cinematic?"Next activity":"Preview next activity",12,mint),(_e,c)=>{
    view.roomPreview=(routine+1)%routines.length;c.notify();
  }).bg("#253049"));
  else for(const [kind,title] of Object.entries({farm:"Till",sow:"Plant",water:"Irrigate",repair:"Repair",harvest:"Harvest"})){
    bar.child(button("try-"+kind,label(title,12,view.previewJob===kind?mint:faint),(_e,c)=>{
      view.previewAt=Date.now();view.previewJob=kind;c.notify();
    }).bg("#253049").tooltip("Preview this job without changing the agent or earning XP"));
  }
  if(!sample)bar.child(button("live",label("Live",12,preview||visiting||view.roomPreview!=null?faint:mint),(_e,c)=>{
    view.previewJob=null;view.roomPreview=null;view.visitHome=false;c.notify();
  }).bg("#253049"));
  detail.child(bar);
  const foot=row().h(34).flex_none().gap(7);
  const liveCare=!preview && view.roomPreview==null && !retired && !sleeping && p.stage && state.prefs.petCare;
  if(liveCare){
    const line=w<550?row().h(32).flex_none().gap(7):foot;
    const meters=careMeters(careLevels(p));
    if(w<400)detail.child(meters.w_full().flex_none());
    else line.child(meters.flex_1().min_w(0));
    workerCare(line,state,item);
    if(line!==foot)detail.child(line);
  }
  if(!liveCare || w<550)foot.child(div().flex_1());
  if(sample)foot.child(label("Preview only. No progress saved.",12,mint));
  else foot.child(button("card",label("Full card",13,pale),()=>{close();collection(p.addr,retired?"Retired":"Collection");}).bg("#2a3651"));
  if(a)foot.child(button("focus-chat",label("Visit chat",13,"#101629").font_bold(),()=>{
    if(agents().some(x=>x.address===p.addr)){
      close();run("agent.focus",{terminal:p.addr});
    }
  }).bg(mint).hover(st=>st.bg("#c0ffed")));
  return panel.child(sky).child(detail.child(foot));
}
