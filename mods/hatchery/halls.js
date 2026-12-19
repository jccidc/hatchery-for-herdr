import {openShop} from "./outfitters.js";
import {breedingBook} from "./breeding.js";
import {founders,foundingCount,readyPair} from "./families.js";
import {effect} from "./sound.js";
import {div,image} from "gpui-kit";
import {agents,run} from "herdr";
import {asset,button,close,col,collection,label,prop,row,sprite,openPet} from "./ui.js";
import {profile,records} from "./profile.js";
import {goal,warmthToday} from "./progress.js";
import {roster,stages,speciesName,tiers} from "./rules.js";
import {ledger} from "./journal.js";
import {demoButton,hatchResident} from "./cards.js";

const cream="#fff3ce", gold="#ffce79", mint="#a6ffe0", ink="#492336";
const art=name=>image(asset("hall-"+name));
const text=(s,n,color)=>div().text_size(n).text_color(color).whitespace_normal().child(s);
const action=(id,title,fn)=>button(id,label(title,13,cream).font_medium(),fn)
  .bg("#633344").hover(el=>el.bg("#91484a"));
export {enterHall} from "./ui.js";

function portraitHall(view,s){
  const pets=records(s).filter(it=>it.p.stage);
  const chosen=pets.find(it=>it.id===view.chosen)||pets[0];
  const p=chosen?.p, family=roster[p?.type];
  const aside=Math.min(308,Math.floor(view.o.width*.41)), left=view.o.width-aside-24;
  const cols=Math.max(1,Math.floor(left/120)), frame=Math.min(132,Math.floor(left/cols)-6);
  const gallery=col().flex_1().min_w(0).px(10).gap(5).child(row().h(36).flex_none().justify_between().px(5)
    .child(label("Portrait hall",16,gold).font_semibold())
    .child(label(s.found.length+" / "+roster.length+" families",12,cream)));
  const scroll=col().id("portraits").flex_1().min_h(0).overflow_y_scrollbar().gap(5);
  for(let i=0;i<pets.length;i+=cols){
    const line=row().gap(5).flex_none();
    for(const it of pets.slice(i,i+cols)){
      const h=Math.floor(frame*51/44), size=Math.round(frame*.68);
      const color=roster[it.p.type].rarityColor;
      const tile=col().relative().items_center().w(frame).h(h).border(2).rounded(5)
        .border_color(it===chosen?color:"#00000000").id("portrait-"+it.id).cursor_pointer()
        .hover(el=>el.border_color(gold)).tooltip(speciesName(it.p)+" / "+stages[it.p.stage])
        .on_click((_e,cx)=>{view.chosen=it.id;cx.notify();})
        .child(art("frame").absolute().left(0).top(0).w(frame-4).h(h-4))
        .child(sprite(it.p,size).absolute().left((frame-size-4)/2).top(frame*.1))
        .child(label("\u2605".repeat(roster[it.p.type].stars),11,color).absolute().top(frame*.665))
        .child(label(profile(it.p).name,13,cream).font_semibold().absolute().top(frame*.86));
      line.child(tile);
    }
    scroll.child(line);
  }
  if(!p)scroll.child(text("The first portrait goes up when your first egg hatches.",14,cream).p(14));
  gallery.child(scroll).child(action("open-guide","Open full collection",()=>{close();collection(p?.addr,"Collection",p?.rank);}).h(32).mb(10));
  const h=Math.round(aside*80/96),size=Math.round(aside*.56);
  const scene=div().relative().w(aside).h(h).flex_none()
    .child(art("gallery").absolute().left(0).top(0).w(aside).h(h))
    .child(image(asset("radiance")).absolute().size(aside*.74).left(aside*.13).top(0));
  const portrait=sprite(p||{type:13,stage:0},size).absolute().left((aside-size)/2).top(h*.78-size);
  if(!s.prefs.reduced)portrait.loop("top",{from:h*.78-size,to:h*.78-size-5,period:2150});
  const side=col().id("exhibit").flex_none().w(aside).bg("#342038").overflow_y_scrollbar().child(scene.child(portrait));
  if(p){
    const color=family.rarityColor;
    side.child(col().p(16).gap(8).flex_none()
      .child(label(tiers[family.stars].toUpperCase()+"    "+"\u2605".repeat(family.stars),12,color).font_bold())
      .child(row().gap(8).child(label(profile(p).name,20,cream).font_bold()).child(label(speciesName(p),14,color)))
      .child(label((chosen.retired?"Retired":stages[p.stage])+"    /    "+p.xp+" XP",14,mint))
      .child(label(p.tab||"Town resident",13,cream))
      .child(action("exhibit-card","Full card",()=>{close();collection(p.addr,chosen.retired?"Retired":"Collection",p.rank);}).h(33))
      .child(action("exhibit-elder","View "+family.elder,()=>{close();collection(p.addr,"Elders",p.rank,p.type);}).h(30)));
  }else side.child(text("Start a task to meet your first resident.",14,cream).p(16));
  return row().items_stretch().flex_1().min_h(0).child(gallery).child(side);
}
export function hall(view,s) {
  const eggs=["Eggs","Breeding"].includes(view.o.page),gallery=view.o.page==="Collection";
  const head=row().flex_none().gap(9).h(45).px(12).bg("#341e33")
    .child(prop(eggs?"leaf":gallery?"love":"harp",22))
    .child(label(eggs?"Hatchery":gallery?"Collection":"Village journal",18,cream).font_bold())
    .child(div().flex_1());
  const breed=view.breeding??(view.o.page==="Breeding"||readyPair(s));
  if(eggs){
    for(const [flag,name] of [[false,"Eggs"],[true,readyPair(s)?"Breeding • Ready":"Breeding"]]){
      head.child(button(flag?"breed-tab":"eggs-tab",label(name,13,breed===flag?ink:cream).font_semibold(),(_e,cx)=>{
        view.breeding=flag;effect(s.prefs,"page");cx.notify();
      }).bg(breed===flag?gold:"#633344").hover(el=>el.bg(breed===flag?gold:"#91484a")));
    }
    if((new Date().getMonth()===11||s.solstice)&&view.o.width>536)
      head.child(action("winter-nest",s.solstice?.heat>=8?"Aurora ready":"Solstice",()=>{close();openShop("Calendar");}));
  }else if(gallery)head.child(demoButton());
  else if(view.o.width>560)head.child(label("LANTERN VALE",11,gold).font_bold());
  head.child(action("leave",view.o.width<530?"×":"Return to town",close));
  return col().size_full().rounded(14).overflow_hidden().bg("#20172a")
    .child(head).child(eggs&&breed?breedingBook(view,s,type=>hatchResident(type,true)):eggs?eggRoom(view,s):gallery?portraitHall(view,s):ledger(view,s));
}
function eggRoom(view,s) {
  const {width,night}=view.o, small=width<670;
  const live=new Map(agents().map(a=>[a.address,a]));
  const eggs=records(s).filter(it=>!it.retired&&!it.p.stage);
  const warm=s.warmth||0, ready=Math.floor(warm/goal);
  const nest={id:"nest",p:{type:13,stage:0},title:"Town egg"};
  const items=[nest,...eggs];
  const chosen=items.find(it=>it.id===view.egg)||nest;
  const p=chosen.p, town=chosen===nest, a=live.get(p.addr);
  const title=it=>it.title||live.get(it.p.addr)?.tab_name||it.p.tab||"Agent egg";
  const aside=Math.min(308,Math.floor(width*.41)), left=width-aside-24;
  const cols=Math.max(1,Math.floor(left/112)), slot=Math.floor((left-24)/cols);
  const shelves=col().flex_1().min_w(0).px(10).gap(6)
    .child(row().h(35).flex_none().px(6).justify_between()
      .child(label("Egg library",16,gold).font_semibold()).child(label(eggs.length+" chat eggs",12,cream)));
  const scroll=col().id("egg-shelves").flex_1().min_h(0).overflow_y_scrollbar();
  for(let i=0;i<items.length;i+=cols){
    const shelfH=Math.max(124,Math.round(left*39/144));
    const shelf=row().relative().flex_none().h(shelfH).px(10)
      .child(art("shelf").absolute().left(0).top(0).w(left).h(shelfH));
    for(const item of items.slice(i,i+cols)){
      const active=item===chosen, waiting=item===nest && ready;
      const shell=sprite(item.p,67);
      if(!s.prefs.reduced && (active||waiting))shell.absolute().top(4).left(5).loop("top",{from:5,to:0,period:1940});
      const icon=row().relative().w(77).h(73).justify_center()
        .when(active||waiting,el=>el.child(image(asset("radiance")).absolute().size(77).top(0).left(0)))
        .child(shell);
      const tab=col().w(slot-6).items_center().child(icon)
        .child(label(title(item),12,active?gold:cream).font_semibold().max_w(slot-12));
      shelf.child(button("shelf-"+item.id,tab,(_e,cx)=>{view.egg=item.id;view.newborn=null;cx.notify();})
        .h(102).w(slot).px(0).mb(14).border(2).border_color(active?gold:"#00000000")
        .bg(active?"#f7993724":"#00000000").hover(el=>el.bg("#ffd16f33")).tooltip(title(item)));
    }
    scroll.child(shelf);
  }
  shelves.child(scroll).child(label("Select an egg to inspect it.",12,cream).h(24).flex_none());
  const baby=town&&s.pets[view.newborn];
  const side=col().flex_none().w(aside).bg("#342038");
  const h=Math.round(aside*80/96), size=Math.round(aside*.49);
  const glow=image(asset("radiance")).absolute().left(aside*.12).top(h*.02).size(aside*.76);
  const egg=sprite(baby||p,size).absolute().left((aside-size)/2).top(h*.79-size);
  if(!s.prefs.reduced){
    glow.loop("opacity",{from:.4,to:1,period:2900});
    egg.loop("top",{from:h*.79-size,to:h*.79-size-6,period:2100});
  }
  const detail=col().id("egg-details").flex_1().min_h(0).overflow_y_scrollbar();
  detail.child(div().relative().flex_none().h(h).child(art(night?"moon":"sun").absolute().left(0).top(0).w(aside).h(h))
    .child(glow).child(egg));
  const desc=col().p(small?10:17).gap(9).flex_none()
    .child(label(baby?"JUST HATCHED":town?"COMMUNITY NEST":a?.status==="working"?"STIRRING":"CHAT EGG",11,gold).font_bold())
    .child(label(baby?profile(baby).name:title(chosen),19,cream).font_bold().tooltip(title(chosen)));
  if(baby){
    desc.child(text(roster[baby.type].name+" joined the village. Use Swap pet to pair them with a chat.",13,cream))
      .child(action("visit-baby","View resident",()=>{close();collection(baby.addr);}))
      .child(action("another-egg","Back to the nest",(_e,cx)=>{view.newborn=null;cx.notify();}));
  }else if(town){
    const today=warmthToday(s);
    const hint=foundingCount(s)>=founders?"All founding families found.":s.nestRepeats>=2?"New family guaranteed!":
      s.nestRepeats===1?"One more repeat protects the next egg.":"Two repeats guarantee a new family next.";
    desc.child(label(warm+" warmth   /   "+today+" of "+goal+" today",13,mint))
      .child(row().gap(3).children(Array.from({length:goal},(_,i)=>div().h(8).rounded(2).flex_1().bg(warm>i?gold:"#654052"))))
      .child(text(ready?ready+" ready. "+hint:today>=goal?"Nest resting until tomorrow. XP and treats still count.":
        "Earn 1 warmth per finish, 2 for 15 active minutes. "+(goal-warm)+" more to hatch.",13,cream));
    if(ready)desc.child(button("hatch-nest",label("Hatch egg",14,ink).font_bold(),(_e,cx)=>{
      const pet=hatchResident(s.brood||0);
      if(pet){view.newborn=pet.addr;cx.notify();}
    }).h(33).bg(gold).hover(el=>el.bg("#ffeca6")));
  }else{
    desc.child(label([p.space,p.program].filter(Boolean).join("   /   "),13,mint))
      .child(text("New chat eggs hatch Common pets. Start a task, finish one or work for 60 seconds.",13,cream));
    if(a&&!chosen.sleeping)desc.child(action("visit-egg","Visit chat",()=>{
      if(agents().some(agent=>agent.address===p.addr)){close();run("agent.focus",{terminal:p.addr});}
    }));
    desc.child(action("inspect-egg","Open egg card",()=>{close();openPet(p.addr);}));
  }
  return row().items_stretch().flex_1().min_h(0).child(shelves).child(side.child(detail.child(desc)));
}
