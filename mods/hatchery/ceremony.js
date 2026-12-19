import {div,image} from "gpui-kit";
import {openOverlay,settings} from "herdr";
import {asset,button,close,col,collection,guideSize,label,row} from "./ui.js";
import {stagePicture} from "./resident.js";
import {profile} from "./profile.js";
import {roster,soundLevel,tiers,stages,speciesName,limits,forms} from "./rules.js";
import {current} from "./store.js";
import {chime} from "./sound.js";

const cream="#fff6db", gold="#ffd77d", ink="#171329";
export function welcome(p,discovery,{demo=false,automatic=false,teen,evolving=false}={}){
  const size=guideSize(globalThis.window.viewport_size(),settings().zoom);
  const width=Math.min(920,size.width,Math.max(340,2*(size.height-116))),height=Math.min(612,size.height,Math.floor(width/2)+(width<700?116:151));
  return openOverlay({mod:"hatchery",kind:"dialog",modal:false,frame:"none",width,height,
    props:{menu:"welcome",p,discovery,demo,automatic,teen,evolving,width,height}});
}

// The hatch is already saved. Animation, skipping and dismissal never spend warmth.
function reveal(view,cx){
  if(view.arrived||view.closed)return;
  view.arrived=true;
  if(!current().prefs.reduced)cx.timer.after(650,c=>{view.settled=true;if(!view.closed)c.notify();});
  const p=view.o.p;
  chime(soundLevel(current().prefs,p),view.o.evolving?"evolve":roster[p.type].stars===5?"legend":"hatch")
    .catch(err=>console.log("Hatchery welcome: "+err));
  cx.notify();
}
export function startWelcome(view,cx){
  if(view.o.teen&&!current().prefs.reduced)cx.timer.after(4550,c=>{if(!view.closed){view.charging=true;c.notify();}});
  if(view.o.teen)cx.timer.after(4850,c=>{
    if(view.closed)return;
    view.grown=true;view.charging=false;
    chime(soundLevel(current().prefs,view.o.teen),"evolve")
      .catch(err=>console.log("Hatchery evolution: "+err));
    c.notify();
  });
  if(current().prefs.reduced){reveal(view,cx);return;}
  for(const [i,delay] of [620,1320,1900].entries()){
    cx.timer.after(delay,c=>{
      if(view.arrived||view.closed)return;
      if(!view.o.evolving){
        const p=view.o.p;
        chime(soundLevel(current().prefs,current().pets[p.addr]||p),i===2?"crack":"knock")
          .catch(err=>console.log("Hatchery shell: "+err));
      }
      view.beat=i+1;c.notify();
    });
  }
  cx.timer.after(2150,c=>reveal(view,c));
}

function scene(p,w,h){
  return stagePicture(p,w,h).absolute().top(0).left(0);
}

function stageArt(view,p,w,h,reduced){
  const {evolving}=view.o,done=view.arrived,beat=view.beat||0;
  const field=div().relative().flex_none().w(w).h(h).overflow_hidden().bg("#100c22");
  field.child(scene(p,w,h));
  if(reduced)return field;
  const mid=w/2,y=h/2;
  if(!view.settled){
    // Two independently clipped doors open from the fissure on the last beat.
    const before={...p,stage:evolving?p.stage-1:0};
    for(const side of [-1,1]){
      const offset=side<0?0:Math.floor(mid);
      const half=div().id("shell-"+side).absolute().top(0).w(Math.ceil(mid)).h(h).overflow_hidden()
        .left(offset+(done?side*Math.ceil(mid):0)).transition("left",570)
        .child(scene(before,w,h).left(-offset));
      field.child(half);
    }
    if(!done&&!evolving){
      const size=h*.86;
      const cracks=div().absolute().size(size).left(mid-size/2).top(y-size/2)
        .loop("left",{from:mid-size/2-1,to:mid-size/2+1,period:170});
      for(let i=0;i<Math.min(beat,2);i++)
        cracks.child(image(asset("crack-"+i)).absolute().top(0).left(0).size(size));
      field.child(cracks);
    }
  }
  const burst=!done&&beat===3||view.charging;
  const glow=burst?2.3:done?0.7:0.22+beat*0.32;
  const size=glow*h;
  field.child(image(asset("reveal-light")).id("dawn").absolute().w(size).h(size)
    .left(mid-size/2).top(y-size/2).opacity(burst?1:done?0:beat*.25)
    .transition("opacity",310).transition("width",270).transition("height",270)
    .transition("left",270).transition("top",270));
  const n=roster[p.type].stars===5?32:20;
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,r=done&&!view.charging?(i%2?0.46:0.39):burst?0.04:0.25-beat*0.032;
    const x=mid+Math.sin(a)*r*w,py=y+Math.cos(a)*r*h,d=i%3===0?17:10;
    field.child(div().id("glint-"+i).absolute().left(x-d/2).top(py-d/2)
      .transition("left",480+i*9).transition("top",540+i*8)
      .child(image(asset("reveal-shard")).w(d).h(d*1.38)
        .loop("top",{from:0,to:-9,period:1330+i*65})
        .loop("opacity",{from:.22,to:.96,period:680+i*73})));
  }
  return field;
}

export function ceremony(view,reduced){
  const {width:w,height:h,discovery,demo,automatic,evolving}=view.o;
  const p=view.grown?view.o.teen:view.o.p;
  const done=view.arrived,beat=view.beat||0,name=profile(p).name;
  const family=roster[p.type],color=done?family.rarityColor:gold;
  const compact=h<500,foot=compact?116:151,sky=h-foot;
  const leave=()=>{view.closed=true;close();};
  const field=stageArt(view,p,w,sky,reduced);
  const heading=view.grown?"EVOLUTION PREVIEW":demo?"HATCH PREVIEW":evolving?done?"EVOLVED":"EVOLUTION":
    !done?"LANTERN VALE":discovery?"NEW FAMILY DISCOVERED":"NEW RESIDENT";
  field.child(image(asset("reveal-frame")).absolute().left(0).top(0).w(w).h(sky))
    .child(row().absolute().top(0).h(sky*.115).w(w).justify_center()
      .child(label(heading,Math.min(14,Math.max(9,w/72)),cream).font_bold()))
    .child(button("welcome-close",label("×",18,cream),leave).absolute().right(20).top(16).size(29).rounded_full().bg(ink));
  const badge=row().absolute().bottom(0).h(sky*.12).w(w).justify_center().gap(7);
  const font=Math.min(14,Math.max(10,w/58));
  if(done)badge.child(label("★".repeat(family.stars),font,color))
    .child(label(tiers[family.stars],font,color).font_bold());
  else badge.child(label(evolving?stages[p.stage-1]:"Mystery egg",font,gold).font_bold());
  field.child(badge);
  const actions=row().gap(12);
  if(!done)actions.child(button("skip-welcome",label("Skip to reveal",14,cream),(_e,cx)=>reveal(view,cx))
    .h(33).px(20).bg("#38304e").hover(el=>el.bg("#544369")));
  else{
    actions.child(button("leave-welcome",label(demo?"Close preview":automatic?"Close":"Back to town",14,cream),leave)
      .h(35).px(20).bg("#38304e").hover(el=>el.bg("#544369")));
    if(!demo)actions.child(button("meet-newborn",label((evolving?"View ":"Meet ")+name,14,ink).font_bold(),()=>{
      leave();collection(p.addr);
    }).h(35).px(24).bg(color).hover(el=>el.bg(cream)));
  }
  const title=done?name:evolving?name+" is growing…":["Something is stirring…","A tiny knock…","Here they come!","Here they come!"][beat];
  const origin=automatic&&!demo?p.tab||p.program:"Lantern Vale";
  const stage=(evolving||view.grown?stages[p.stage-1]+" → ":"")+(p.stage>=3?forms[p.form]+" ":"")+stages[p.stage];
  const sub=done?(p.prism?"Prism  /  ":"")+speciesName(p)+"    /    "+stage+"    /    "+origin:
    evolving?"A new chapter begins":"A new friend is on the way";
  const next=limits[p.stage+1];
  return col().w(w).h(h).rounded(15).overflow_hidden().bg("#161127").child(field)
    .child(col().h(foot).items_center().justify_center().gap(compact?3:7).border_t(2).border_color(color)
      .child(label(title,compact?23:32,cream).font_family("Georgia").italic().font_bold())
      .child(label(sub,compact?13:15,color).max_w(w-40).font_medium().tooltip(sub))
      .when(done&&evolving,box=>box.child(label((p.line||p.finishes+" task"+(p.finishes===1?"":"s")+" finished")+"   ·   "+p.xp+(next?" / "+next:"")+" XP",12,cream).max_w(w-40)))
      .child(actions));
}
