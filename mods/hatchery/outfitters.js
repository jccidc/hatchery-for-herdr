import {div,image} from "gpui-kit";
import {openOverlay,settings,run} from "herdr";
import {asset,button,col,row,label,close,guideSize,sprite} from "./ui.js";
import {current,publish} from "./store.js";
import {profile,records} from "./profile.js";
import {calendar,festivals,scenery,stock,goods,owned,wear,dress,gift,unwrap,ornaments,startWinter,winterParents} from "./festival.js";
import {egg,speciesName} from "./rules.js";
import {hatchWinter} from "./progress.js";
import {effect} from "./sound.js";
import {welcome} from "./ceremony.js";

const gold="#ffda86",cream="#fff2d9",soft="#c0c3dc",mint="#95f4c8",ink="#211a30",plum="#413250";
const text=(s,n,c=cream)=>div().text_size(n).text_color(c).whitespace_normal().child(s);
const icon=(name,size)=>image(asset("fair-"+name)).size(size).flex_none();
const title=(s,n)=>label(s,n,cream).font_family("Georgia").font_bold();
const panel=()=>col().p(12).gap(8).rounded(10).bg("#27233e").border(1).border_color("#51405b");
const tab=(id,name,on,fn)=>button(id,label(name,12,on?ink:cream).font_semibold(),fn).h(30)
  .bg(on?gold:plum).hover(el=>el.bg(on?"#ffedbd":"#624970"));
export function openShop(page="Shop",addr){
  const size=guideSize(globalThis.window.viewport_size(),settings().zoom);
  return openOverlay({mod:"hatchery",kind:"dialog",modal:false,frame:"none",
    width:Math.min(820,size.width),height:Math.min(586,size.height),props:{menu:"shop",page,addr,width:Math.min(820,size.width)}});
}
const save=fn=>(_e,c)=>{
  const s=current();
  if(fn(s,Date.now()))publish(s);
  c.notify();
};
function calendarPage(s,t,width){
  const {m,n,event,year}=calendar(t),prefs=s.prefs,mode=prefs.festivalMode||"Automatic";
  const count=ornaments(s,t),scene=scenery(prefs,t),amount=gift(s,t);
  const wrap=col().gap(10);
  const modes=row().gap(5).flex_none();
  for(const name of ["Automatic","Custom","Off"])modes.child(tab("mode-"+name,name,mode===name,
    save(state=>{state.prefs.festivalMode=name;return true;})));
  const choice=panel().flex_none().child(row().gap(10).child(title("Village calendar",18))
    .child(div().flex_1()).child(label(scene||"Off",13,mint))).child(modes);
  if(mode==="Custom"){
    const cols=width<510?3:4;
    for(let i=0;i<festivals.length;i+=cols){
      const line=row().gap(4);
      for(const name of festivals.slice(i,i+cols))line.child(tab("season-"+name,name,name===scene,save(state=>{
        state.prefs.festivalMode="Custom";state.prefs.festival=name;return true;
      })).flex_1());
      choice.child(line);
    }
  }
  choice.child(text("The "+event+" festival is in season. Custom changes the scenery. Gifts, stock and breeding follow your local date. Town weather overrides automatic snowfall.",12,soft));
  wrap.child(choice);
  const advent=panel().flex_none();
  advent.child(row().gap(12).child(icon("tree",65)).child(col().min_w(0).flex_1().gap(4)
    .child(title("Light the Vale",18)).child(text(count+" / 100 ornaments   ·   December "+year,13,gold))
    .child(text("Each December finish hangs an ornament. At 100 the whole village glows.",12,soft))));
  advent.child(tab("visit-tree","Visit tree & ornaments",false,()=>{close();run("hatchery.tree");}));
  const days=row().gap(3);
  for(let i=1;i<=25;i++)days.child(div().flex_1().h(7).rounded(2)
    .bg(m===12&&i===n?gold:m===12&&i<n?"#588c86":plum));
  advent.child(days).child(row().gap(6).child(icon("parcel",32))
    .child(label(amount?"Day "+n+"   /   "+amount+" Sparks":m===12&&n<=25?"Today's gift opened":"Advent gifts · Dec 1–25",13,cream).flex_1())
    .when(!!amount,el=>el.child(tab("gift","Open gift",true,save((state,now)=>{
      if(!unwrap(state,now))return false;
      effect(state.prefs,"bells");return true;
    })))));
  wrap.child(advent);
  const nest=s.solstice,ready=nest?.heat>=8,done=s.winterYear>=year;
  const unlocked=m===12&&!done&&winterParents(s).every(Boolean);
  const frost=panel().flex_none().child(row().gap(10)
    .child(sprite({type:8,stage:1,outfit:{back:"aurora"}},55))
    .child(col().gap(4).flex_1().min_w(0).child(title("Aurora Frostwick",17))
      .child(text("Pair adult Emberill and Frostwick in December. Finish eight tasks to hatch this winter variant and unlock Polar lights for every pet.",12,soft))));
  frost.child(row().gap(7).child(label(nest?nest.heat+" / 8 finishes":done?"Hatched this year":m!==12?"Opens December 1":unlocked?"Parents ready":"Both parents must be adult or elder",12,mint).flex_1())
    .when(!!(ready||!nest&&unlocked),el=>el.child(tab("winter-pair",ready?"Hatch":"Pair",true,(_e,c)=>{
      const state=current();
      if(ready){
        if(state.solstice?.start!==nest.start)return;
        const p=hatchWinter(state);
        if(!p)return;
        publish(state);
        if(state.prefs.show){close();welcome(p,false);}
      }else if(startWinter(state,Date.now()))publish(state);
      c.notify();
    }))));
  return wrap.child(frost);
}

export function shop(view,s){
  const w=view.o.width,t=Date.now(),page=view.page??view.o.page??"Shop",narrow=w<625;
  const select=prop=>value=>(_e,c)=>{view[prop]=value;view.tryId=null;c.notify();};
  const root=col().size_full().overflow_hidden().rounded(13).bg("#171529").border(2).border_color("#976544");
  root.child(row().h(55).px(14).gap(10).flex_none().bg("#36223a").child(icon("stall",40))
    .child(title(narrow?"Outfitters":"Lantern Vale Outfitters",narrow?16:22)).child(div().flex_1())
    .child(label((s.sparks||0)+" Sparks",14,gold).font_bold()).child(button("shop-exit",label("×",16,cream),close).bg(plum)));
  const nav=row().px(12).h(50).gap(5).flex_none();
  for(const name of ["Shop","Wardrobe","Calendar"])nav.child(tab("shop-"+name,name,name===page,select("page")(name)));
  const done=calendar(t).day===s.challenge?.day?Math.min(3,s.challenge.count):0;
  if(!narrow)nav.child(div().flex_1()).child(label(done===3?"Daily bonus earned   +15":done+" / 3 finishes today   ·   +15 bonus",12,mint));
  root.child(nav);
  const scroll=col().id("shop-scroll-"+page).min_h(0).flex_1().overflow_y_scrollbar().px(12).pb(12);
  if(page==="Calendar")return root.child(scroll.child(calendarPage(s,t,w).flex_none()));
  const pets=records(s).filter(it=>it.p.stage&&!it.retired&&!it.sleeping).map(it=>it.p);
  const p=pets.find(p=>p.addr===(view.addr??view.o.addr))||pets[0];
  const demo=p||{...egg("mirror"),type:14,stage:2};
  const ownedList=goods.filter(g=>owned(s,g.id)),list=page==="Shop"?stock(t):ownedList;
  const g=list.find(g=>g.id===view.tryId)||list[0];
  const have=g&&owned(s,g.id),equipped=g&&demo.outfit?.[g.slot]===g.id;
  const tryOn=g&&!equipped?{...demo,outfit:wear(demo,g)}:demo;
  const mirror=panel().flex_none().items_center().gap(7).w(narrow?w-32:246);
  const step=d=>select("addr")(pets[(pets.indexOf(p)+d+pets.length)%pets.length]?.addr);
  mirror.child(row().w_full().justify_between().child(button("prev-pet",label("<",13,cream),step(-1)).bg(plum))
    .child(title(p?profile(p).name:"Try it on",19)).child(button("next-pet",label(">",13,cream),step(1)).bg(plum)));
  const stage=div().relative().w_full().h(narrow?125:178).flex_none().rounded(8).overflow_hidden().bg("#241833");
  const size=narrow?90:133,sw=narrow?w-58:220;
  stage.child(image("mods/hatchery/art/vale-night.png").absolute().w(1094).h(184).left(sw/2-487).top(0))
    .child(div().absolute().size_full().bg("#29143f80"))
    .child(image(asset("radiance")).absolute().size(size*1.6).left(sw/2-size*.8).top(-size*.15))
    .child(div().absolute().bottom(10).left(sw/2-size*.55).w(size*1.1).h(11).rounded_full().bg("#211630c9"))
    .child(sprite(tryOn,size).absolute().left((sw-size)/2).bottom(15));
  mirror.child(stage).child(label(p?speciesName(p)+"   /   "+(p.tab||p.addr):"Hatch a pet to equip gear",12,soft).max_w(sw));
  if(g){
    const afford=have||s.sparks>=g.cost;
    const action=equipped?"Take off":have?"Equip":afford?"Get & equip  ·  "+g.cost:"Need "+(g.cost-(s.sparks||0))+" more Sparks";
    mirror.child(title(g.name,17)).child(label(g.event||"Everyday collection",12,mint))
      .child(tab("equip",p?action:"Preview only",!!p&&afford,save((state,now)=>{
        if(!p||!afford||state.pets[p.addr]?.outfit?.[g.slot]!==p.outfit?.[g.slot]||!dress(state,p,g.id,!have,now))return false;
        effect(state.prefs,g.event==="Christmas"?"bells":"page");return true;
      })).w_full().h(34));
  }
  const catalog=col().flex_1().min_w(0).gap(7);
  catalog.child(row().h(26).flex_none().justify_between().child(title(page==="Shop"?"Today's picks":"Your wardrobe",18))
    .child(label(page==="Shop"?"Refreshes at midnight":ownedList.length+" owned",12,gold)));
  const cols=narrow?Math.max(2,Math.floor((w-38)/124)):w<732?2:3;
  for(let i=0;i<list.length;i+=cols){
    const line=row().gap(6).flex_none();
    for(const entry of list.slice(i,i+cols)){
      const active=g===entry,wearing=p?.outfit?.[entry.slot]===entry.id;
      line.child(col().id("try-"+entry.id).flex_1().min_w(0).h(96).rounded(8).border(1).cursor_pointer()
        .items_center().justify_center().gap(2).bg(active?"#503348":"#2b2643").border_color(active?gold:"#524264")
        .hover(el=>el.border_color(cream)).on_click((_e,c)=>{view.tryId=entry.id;c.notify();})
        .child(icon(entry.id,46)).child(label(entry.name,12,cream).font_semibold())
        .child(label(wearing?"Equipped":owned(s,entry.id)?"Owned":entry.cost+" Sparks",12,owned(s,entry.id)?mint:gold)));
    }
    catalog.child(line);
  }
  if(!g)catalog.child(text("Select an item in Shop to try it on. Every unlock belongs to the whole town.",14,soft));
  catalog.child(text("Earn 5 Sparks per finish or 15 for a 15-minute build, 25 for a new family and 50 per evolution. Finish three tasks today for 15 extra.",12,soft));
  if(narrow)return root.child(scroll.gap(10).child(mirror).child(catalog.flex_none()));
  return root.child(row().items_start().min_h(0).flex_1().pl(12).pb(10).child(mirror).child(scroll.h_full().child(catalog.flex_none())));
}
