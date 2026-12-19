import {item} from "./festival.js";
import {openShop} from "./outfitters.js";
import {pairing} from "./families.js";
import {div,image} from "gpui-kit";
import {agents} from "herdr";
import {roster,stages,forms,limits,tiers,speciesName,predictedForm,careLevels} from "./rules.js";
import {profile,traits,dialogue,personality} from "./profile.js";
import {row,label,sprite,button,close,collection,prop,asset,careMeters} from "./ui.js";
import {errands,homeLife,pastime,routines} from "./leisure.js";
import {schedule} from "./workshop.js";

const gold="#ffe39e",cream="#fff7e6",white="#f6f0ff";
// A single, visible texture per stage. Large sheets shifted above the
// viewport could disappear on Linux. An opaque illustration covers the
// local sprite once loaded, leaving a pet visible during decode or failure.
export function illustration({type,stage}){
  return "mods/hatchery/art/scene-"+type+"-"+stage+".png";
}
export function stagePicture(p,w,h){
  const size=Math.min(h*.8,w*.8);
  return div().relative().flex_none().w(w).h(h).overflow_hidden().bg("#100c22")
    .child(sprite({...p,form:p.form??0},size).absolute().left((w-size)/2).top((h-size)/2))
    .child(image(illustration(p)).absolute().left(0).top(0).w(w).h(h));
}

const tools={repair:"hammer",sow:"leaf",water:"drop",farm:"leaf",harvest:"apple",fish:"duck",meet:"love"};
function activity(view,p,a,s,cx){
  const now=Date.now(),sleeping=s.sleeping?.[p.addr]?.phase;
  const status=sleeping?"sleeping":a?.status||"away";
  const round=errands(s,agents(),now);
  const {location,plan}=pastime(p,a,status,now,s.prefs.reduced,round.trips.get(p.addr));
  const home=homeLife(p,sleeping,now),inside=location.kind==="inside";
  schedule(view,cx,[{p,a,location}],s.prefs,Math.min(round.next,(inside&&home.until)||Infinity));
  if(inside)return [routines[home.index],["lantern","apple","duck","bell","lens","house"][home.index]];
  if(location.kind==="out")return ["Heading out","bolt"];
  if(location.kind==="back")return ["Heading home","house"];
  return [plan.label,plan.wait?"ask":plan.complete?"done":tools[plan.kind]];
}

// The frame's viewBox is 360 x 548. Apply the same scale to text, hit targets and art.
function layout(k){
  const at=(el,x,y)=>el.absolute().left(x*k).top(y*k);
  const text=(v,size,c)=>label(v,size*k,c);
  const serif=(v,size,c=cream)=>text(v,size,c).font_family("Georgia").font_bold();
  const center=(e,x,y,w,h=18)=>at(row().w(w*k).h(h*k).justify_center().child(e),x-w/2,y-h/2);
  const txt=(v,x,y,w,size,c=white)=>center(text(v,size,c).font_semibold(),x,y,w);
  return {at,text,serif,center,txt,k};
}

function meter({at,k},x,y,w,h,value,hot=false){
  w*=k;h*=k;
  const c=hot?["#ffe982","#ffb840","#ee7627"]:["#95fcff","#32cfff","#4d85ff"];
  const track=div().w(w).h(h).bg("#090918").border(1).border_color("#938bb6").rounded(h/2).p(1);
  if(value>0)track.child(div().h(h-4).w(Math.round((w-4)*Math.min(1,value))).rounded(h/2).bg(c[2])
    .child(div().h(h-5).rounded(h/2).bg(c[1]).child(div().h(2).rounded(h/2).bg(c[0]))));
  return at(track,x,y);
}

function identity(ui,card,p,info,family,preview=false,meters=false){
  const {at,txt,center,serif,text,k}=ui;
  const nameSize=preview?Math.min(30,Math.floor(222/info.name.length)):info.name.length>7?25:info.name.length>5?29:34;
  const sub=preview?stages[p.stage]+(p.stage>=3?"   ◆   "+forms[p.form]:""):
    speciesName(p)+"   ◆   "+(p.stage<3?stages[p.stage]:forms[p.form]);
  const line=sub.length<20?sub.toUpperCase().split("").join(" "):sub.toUpperCase();
  card.child(at(stagePicture(p,344*k,172*k),8,81))
    .child(at(image(asset((preview?"lineage-":"relic-")+family.stars)).w(360*k).h(548*k),0,0))
    .child(at(sprite(p,24*k),28,40))
    .child(txt(tiers[family.stars].toUpperCase(),98,24,83,11,cream))
    .child(txt("No. "+String(p.type+1).padStart(3,"0"),303,24,54,11,cream))
    .child(center(serif(info.name,nameSize,"#845529").italic(),180,46,151,42))
    .child(center(serif(info.name,nameSize).italic(),180,44,151,42))
    .child(txt(line,180,75,226,11))
    .child(at(button(preview?"dismiss":"close",text("×",17,cream),close).size(22*k).px(0).rounded_full().bg("#140f2dd9"),321,38));
  if(!preview&&p.outfit){
    const worn=Object.values(p.outfit).map(item).filter(Boolean);
    if(worn.length){
      const gear=row().gap(2).px(4).h(25*k).rounded(5).bg("#1d133cde").id("worn-gear").cursor_pointer()
        .tooltip(worn.map(g=>g.name).join(" / ")).on_click(()=>{close();openShop("Wardrobe",p.addr);});
      for(const g of worn)gear.child(image(asset("fair-"+g.id)).size(22*k));
      card.child(at(gear,18,meters?99:216));
    }
  }
  if(p.prism)card.child(at(row().px(7*k).h(19*k).rounded(5).bg("#1d133ce6")
    .child(text("✦ PRISM",11,"#f4cbff").font_bold()),meters?268:16,meters?100:224));
}

function growth(ui,card,p,view){
  const {at,center,txt,k}=ui;
  const form=predictedForm(p);
  for(const [i,stage] of stages.entries()){
    const x=52+64*i,active=p.stage===i;
    if(active)card.child(center(image(asset("relic-stage")).size(62*k).flex_none(),x,276,62,62));
    if(view||i!==4||active)card.child(center(sprite({...p,stage:i,form},active?32*k:24*k),x,276,38,38));
    card.child(txt(stage,x,305,58,active?14:12,active?gold:white));
    if(view){
      const threshold=i<2?["Start","Hatch"][i]:limits[i]+" XP";
      card.child(txt(threshold,x,320,60,11,active?gold:"#d0bcd9"))
        .child(at(div().id("stage-"+i).w(62*k).h(75*k).rounded(6).cursor_pointer()
          .hover(el=>el.bg("#ffffff18")).tooltip("Preview "+stage)
          .on_mouse_down("left",(_e,cx)=>cx.stop_propagation())
          .on_click((_e,cx)=>{view.previewStage=i;cx.notify();}),x-31,253));
    }
  }
}

function note(ui,card,view,p,a,s,cx,showCare,retired){
  const {at,center,serif,text,k}=ui;
  const [title,icon]=retired?["Retired","lantern"]:activity(view,p,a,s,cx);
  const care=s.prefs.petCare&&!retired;
  const n=view.phrase||0,line=dialogue(p,a,n,care);
  const size=title.length>18?14:title.length>15?16:19;
  card.child(center(serif("A C T I V I T Y",11),89,327,78))
    .child(center(prop(icon,28*k),49,367,34,34))
    .child(at(row().h(26*k).w((showCare?185:249)*k).child(serif(title,size,gold).italic().min_w(0)),79,337));
  if(showCare){
    const levels=careLevels(p),low=levels.some(r=>r.alert);
    card.child(at(careMeters(levels,k).w(322*k).h(34*k).px(9*k).rounded(7*k)
      .bg("#0c1126f2").border(1).border_color("#b1a5df77"),19,211));
    card.child(at(button("care",text(low?"Care!":"Care",13,low?"#ffe6ae":"#b4faff").font_bold(),()=>{close();collection(p.addr);})
      .px(4*k).w(63*k).h(23*k).bg(low?"#563113":"#10304a").border(1).border_color(low?"#ffc361":"#62d8ff")
      .hover(el=>el.bg(low?"#77441b":"#235075")),267,340));
  }
  card.child(at(div().id("say-"+p.addr).w(249*k).h(34*k).overflow_hidden().cursor_pointer().tooltip(personality(p)+"  ·  "+line+"  ·  Next line")
    .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click((_e,c)=>{view.phrase=(n+1)%3;c.notify();})
    .child(div().text_size((line.length>51?12:13)*k).line_height(1.22).text_color(white).whitespace_normal()
      .child("“"+line+"”")),80,365));
}

export function residentCard(view,p,a,s,cx,detail){
  const ui=layout(detail?.scale??view.o?.scale??1);
  const {at,center,serif,txt,k,text}=ui;
  const info=profile(p),goal=limits[p.stage+1];
  const card=div().relative().flex_none().w(360*k).h(548*k).overflow_hidden();
  const showCare=!detail&&s.prefs.petCare&&!s.sleeping?.[p.addr];
  identity(ui,card,p,info,roster[p.type],false,showCare);
  growth(ui,card,p);
  note(ui,card,view,p,a,s,cx,showCare,detail?.retired);
  card.child(center(serif("S T A T S",11),76,415,60)).child(center(serif("X P",12),290,417,56));
  for(const [i,name] of traits.entries()){
    const y=436+i*17,hot=info.top===i;
    card.child(at(row().h(16*k).child(text(name,13,white)),51,y-8))
      .child(meter(ui,122,y-5,74,10,info.scores[i]/100,hot))
      .child(txt(info.scores[i],211,y,27,13,hot?gold:white));
  }
  const tasks=p.finishes+(p.finishes===1?" task":" tasks");
  card.child(center(serif(goal?p.xp+" / "+goal:p.xp+" XP",16).italic(),290,443,94))
    .child(meter(ui,250,457,80,11,goal?p.xp/goal:1).tooltip(goal?(goal-p.xp)+" XP to "+stages[p.stage+1]:"Elder form"))
    .child(center(serif(tasks,tasks.length>9?11:13,gold),290,491,75));
  return !detail&&view.o?.scroll?div().id("resident-scroll").size_full().overflow_scrollbar().child(card):card;
}

// Preview state belongs to the guide. Never write it to the saved pet.
export function evolutionCard(view,type,pet,scale){
  const family=roster[type],color=family.rarityColor;
  const path=pet?predictedForm(pet):1;
  const stage=view.previewStage??4,form=view.form??path;
  const preview={type,stage,form};
  const ui=layout(scale),{at,center,serif,text,txt,k}=ui;
  const card=div().relative().flex_none().w(360*k).h(548*k).overflow_hidden();
  identity(ui,card,preview,{name:speciesName(preview)},family,true);
  growth(ui,card,preview,view);

  card.child(center(serif("F O R M S",11),109,341,122));
  for(const [i,title] of forms.entries()){
    const active=form===i;
    const choice=row().id("path-"+i).w(96*k).h(48*k).rounded(6).gap(3*k).justify_center()
      .border(1).border_color(active?color:"#50415e").bg(active?color+"26":"#100e22")
      .cursor_pointer().hover(el=>el.bg(color+"36"))
      .on_mouse_down("left",(_e,cx)=>cx.stop_propagation())
      .on_click((_e,cx)=>{view.form=i;if(stage<3)view.previewStage=4;cx.notify();})
      .child(sprite({type,stage:stage<3?4:stage,form:i},39*k))
      .child(text(title,12,active?color:white).font_semibold());
    card.child(at(choice,30+i*102,357));
  }
  card.child(txt(["Short finishes favor this form.","Builds of 15 minutes or more favor this form.",
    "Tasks that need your help favor this form."][form],180,419,310,12));
  const goal=limits[4];
  const name=pet?profile(pet).name+"   /   "+stages[pet.stage]:"Preview only";
  const status=!pet?(pairing(type)?"Pair "+pairing(type).parents.map(i=>roster[i].name).join(" + "):"Discover this family by hatching an egg."):pet.stage===4?"Elder reached":
    (pet.stage>=3?"Adult form  ":"Current path  ")+forms[path]+"   ·   "+(goal-pet.xp)+" XP to Elder";
  card.child(center(serif("P R O G R E S S",11),95,455,93))
    .child(at(row().justify_between().w(294*k).h(18*k)
      .child(text(name,13,cream).font_semibold())
      .child(text(pet?Math.min(pet.xp,goal)+" / "+goal+" XP":"Not met",12,color).font_bold()),33,466))
    .child(meter(ui,33,486,294,8,pet?pet.xp/goal:0))
    .child(txt(status,180,505,306,12,"#e2d3f0"));
  return card;
}
