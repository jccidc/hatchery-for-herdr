import {div,image,svg} from "gpui-kit";
import {openOverlay,settings} from "herdr";
import {row,col,label,sprite,asset,button,close,guideSize,dock} from "./ui.js";
import {current,publish} from "./store.js";
import {thoughtLocation,thoughtLocations} from "./rules.js";
import {setThoughts} from "./thoughts.js";
import {townSample} from "./town.js";
import {townStyle} from "./map.js";

const ink="#f6f7ff",soft="#bbc5d7",gold="#ffda8b",mint="#8eecd7",night="#171722",raised="#302e42";
export const options=[
  ["town","Dock town"],["motion","Animation"],["sound","Sounds"],
  ["care","Food & water"],["shows","Hatch pop-ups"],["thoughts","Pet thoughts"]
];
export const presets=[
  ["Living Workspace","house","Dock the village and see pets at work.",true,true,true,true,true,true],
  ["Balanced","leaf","Visit on demand. Keep hatches quiet.",false,true,false,false,true,true],
  ["Focus","lens","Quiet thoughts, static pets, no care.",false,false,false,false,false,true]
];
const lessons=[
  ["Find the chat that needs you","Choose Need you in the sidebar to filter waiting agents. Select it again to clear the filter. Right-click a chat to pin, rename or color it."],
  ["Switch projects","Choose Chips, List, Tree or Groups beside Spaces. Expand a project in Tree and select a tab to jump to its work."],
  ["See system load and music","CPU and memory sit below the agent list. Click the Spotify bars to open the player. Connecting is optional."],
  ["Watch an egg hatch","Start work in an idle chat to hatch its egg. Click the species count next to Workspace and choose Watch demo for a preview that leaves progress untouched."],
  ["Explore Lantern Vale","Open Town, then click the Hatchery, Collection or Journal. Click a resident to see its job. Find these presets again under Workspace."]
];
export const base=i=>({location:i===2?"Sidebar":"Both",...Object.fromEntries(options.map(([key],j)=>[key,presets[i][j+3]]))});
const text=(s,size=13,color=soft)=>div().text_size(size).text_color(color).whitespace_normal().child(s);

const control=(id,title,fn,primary=false)=>button(id,label(title,13,primary?night:ink).font_semibold(),fn)
  .h(34).px(15).bg(primary?gold:raised).hover(b=>b.bg(primary?"#ffe2a5":"#404560"));
export function openPresets(choice){
  const size=guideSize(globalThis.window.viewport_size(),settings().zoom);
  const width=Math.min(1020,size.width),height=Math.min(642,size.height);
  return openOverlay({mod:"hatchery",kind:"dialog",modal:false,frame:"none",width,height,props:{menu:"presets",width,height,choice}});
}
export function setup(view,prefs){
  view.choice=presets[prefs.preset]?prefs.preset:0;
  view.drafts=presets.map((_,i)=>({...base(i),...prefs.presetChoices?.[i]}));
  if(prefs.preset!==undefined||prefs.thoughtLocation!==undefined)Object.assign(view.drafts[view.choice],{
    location:thoughtLocation(prefs),
    town:prefs.dockTown??view.drafts[view.choice].town,motion:!prefs.reduced,sound:!prefs.mute&&prefs.volume!==0,
    care:prefs.petCare,shows:prefs.show,thoughts:thoughtLocation(prefs)!=="Off"&&!!(prefs.bark||prefs.thoughts)
  });
}
export function draftLocation(d,i){
  return !d.thoughts?"Off":d.location&&d.location!=="Off"?d.location:base(i).location;
}
export function locationPicker(selected,pick,width,colors={accent:gold,foreground:ink,raised,background:night}){
  const choices=row().gap(4).flex_none();
  for(const mode of thoughtLocations){
    const active=mode===selected;
    choices.child(button("location-"+mode,label(mode,13,active?colors.background:colors.foreground).font_semibold(),
      (_e,cx)=>pick(mode,cx)).h(31).px(width<430?6:12).bg(active?colors.accent:colors.raised)
      .hover(el=>el.bg(active?colors.accent:colors.hover||"#404560")));
  }
  return choices;
}
export function applyPreset(view,stay=false){
  const s=current(),p=s.prefs,d=view.drafts[view.choice];
  Object.assign(p,{preset:view.choice,presetChoices:view.drafts,introSeen:true,guided:true,companions:true,
    dockTown:d.town,reduced:!d.motion,mute:!d.sound,petCare:d.care,show:d.shows,
    thoughtLocation:draftLocation(d,view.choice),
    bark:d.thoughts?p.bark||15:0,localThoughts:d.thoughts});
  if(view.townChoice)p.townStyle=view.townChoice;
  if(d.sound&&!p.volume)p.volume=40;
  if(!d.thoughts&&p.thoughts)setThoughts(s,false);
  publish(s);
  if(!stay)close();
  dock(d.town);
}
function landscape(width,height,motion,prefs){
  const box=townSample(width,height,prefs),cinematic=townStyle(prefs)==="Cinematic";
  for(const [i,type] of [12,13,17].entries()){
    const size=Math.round(height*.32),x=Math.round(width*[.26,.52,.79][i]);
    const pet=sprite({type,stage:2},size,cinematic).absolute().top(height*(cinematic ? .63 : .43)).left(x);
    if(motion)pet.loop("left",{from:x-12,to:x+12,period:4300+750*i});
    box.child(pet);
  }
  return box;
}
export function presetCards(c,width,selected,pick,prefix="workspace-preset-"){
  const small=width<515;
  const cards=row().gap(10).flex_none();
  const w=(width-20)/3,h=Math.min(116,Math.round(w*.55));
  for(const [i,[name,,tip]] of presets.entries()){
    const art=["cottage-1","cottage-2","cottage-3"][i],on=selected===i;
    const scene=div().relative().w_full().h(h).overflow_hidden()
      .child(image("mods/hatchery/art/"+art+".png").absolute().h(h).w(h*560/264).left((w-h*560/264)/2).top(0));
    cards.child(col().id(prefix+i).flex_1().min_w(0).rounded(10).overflow_hidden()
      .border(1).border_color(on?c.teal:c.edge).bg(on?c.active:c.surface).cursor_pointer()
      .tooltip(tip+" Review and customize before applying.").hover(b=>b.bg(c.hover))
      .on_click(pick(i)).child(scene)
      .child(row().h(40).gap(7).justify_center()
        .when(w>170,b=>b.child(svg(asset("ws-"+["leaf","layers","focus"][i])).size(18).text_color(c.gold).flex_none()))
        .child(label(small&&i===0?"Living":name,w<150?12:14,c.ink).font_medium())));
  }
  return cards;
}

export function switchButton(c,id,text,on,fn){
  return row().id(id).w(55).h(27).px(3).flex_none().rounded_full()
    .border(1).border_color(on?c.teal:c.edge).bg(on?c.active:c.track).cursor_pointer()
    .tooltip(text+" · "+(on?"On":"Off")).on_click(fn)
    .when(on,b=>b.child(div().flex_1())).child(div().size(19).rounded_full().bg(on?c.teal:"#fff1db"));
}
const welcomeColors={ink,gold,teal:mint,edge:"#4e4e65",active:"#1b4045",surface:"#242535",track:"#393a50",hover:"#333448"};

function brand(view,prefs,width,compact){
  const mark=compact?41:82;
  const logo=col().items_center().gap(5)
    .child(image(asset("welcome-mark")).w(mark*13/12).h(mark).flex_none())
    .child(label("Hatchery",compact?32:48,ink).font_bold())
    .child(label("A living workspace for Herdr.",compact?15:18,mint).font_medium());
  const options=row().gap(6).w_full().flex_none().rounded(9).bg("#09151e").p(4);
  for(const style of ["Pixel","Cinematic"]){
    const on=view.townChoice===style;
    options.child(button("welcome-"+style,label(style,14,on?"#10202a":soft).font_semibold(),
      (_e,cx)=>{view.townChoice=style;cx.notify();}).flex_1().min_w(0).h(34)
      .bg(on?mint:"#152435").hover(b=>b.bg(on?"#a1faed":"#234152")));
  }
  const scene=landscape(width,compact?83:135,view.drafts[view.choice].motion,{...prefs,townStyle:view.townChoice});
  return col().w(width).flex_none().bg("#0b1721")
    .child(col().justify_center().items_center().when(compact,b=>b.h(145)).when(!compact,b=>b.flex_1()).child(logo))
    .child(scene).child(col().p(compact?12:22).gap(9).flex_none().bg("#10232d")
      .child(label("Town style",14,ink).font_semibold()).child(options));
}

export function onboarding(view){
  const prefs=current().prefs;
  if(!view.drafts){
    setup(view,prefs);
    view.townChoice=townStyle(prefs);
    if(presets[view.o.choice])view.choice=view.o.choice;
  }
  const choice=view.choice,d=view.drafts[choice],width=view.o.width;
  const compact=width<850||view.o.height<460,rail=compact?width:Math.floor(width*.355);
  const pad=width<510?14:26,w=width-(compact?0:rail)-2*pad;
  const page=col().id("preset-scroll-"+(view.lesson??"home")).min_h(0).flex_1().overflow_y_scrollbar();
  const head=brand(view,prefs,rail,compact);
  if(compact)page.child(head);
  const content=col().px(pad).py(20).gap(12).flex_none();
  if(view.lesson!==undefined){
    const [title,copy]=lessons[view.lesson];
    content.child(col().p(13).gap(6).bg("#1b393e").rounded(10).flex_none()
      .child(label((view.lesson+1)+" / "+lessons.length+"    "+title,16,mint).font_bold()).child(text(copy,14,ink)));
  }
  content.child(label("Choose your workspace",w<390?20:25,ink).font_bold())
    .child(presetCards(welcomeColors,w,choice,i=>(_e,cx)=>{view.choice=i;cx.notify();},"preset-"))
    .child(text(presets[choice][2],14))
    .child(row().justify_between().flex_none().child(label("Make it yours",17,ink).font_semibold())
      .child(button("reset-preset",label("Reset preset",12,gold),(_e,cx)=>{view.drafts[choice]=base(choice);cx.notify();})));
  const cols=w>=442?2:1;
  for(let i=0;i<options.length;i+=cols){
    const line=row().gap(22).flex_none();
    for(const [key,title] of options.slice(i,i+cols)){
      line.child(row().flex_1().min_w(0).h(36).border_b(1).border_color("#363649")
        .child(label(title,14,ink)).child(div().flex_1())
        .child(switchButton(welcomeColors,"toggle-"+key,title,d[key],(_e,cx)=>{
          d[key]=!d[key];if(key==="thoughts")d.location=draftLocation(d,choice);cx.notify();
        })));
    }
    content.child(line);
  }
  const location=w>=465?row().justify_between():col().gap(6);
  content.child(location.flex_none().child(label("Display location",14,ink).font_semibold())
    .child(locationPicker(draftLocation(d,choice),(mode,cx)=>{
      d.location=mode;d.thoughts=mode!=="Off";cx.notify();
    },w,{accent:mint,background:night,foreground:ink,raised})));
  content.child(text(prefs.thoughts&&d.thoughts?"Your connected AI provider stays enabled. Manage it in Workspace.":
    "Pet thoughts use local messages. Connecting an AI provider is optional.",12).flex_none());
  page.child(content);
  const nav=row().px(width<440?8:20).h(61).gap(8).bg("#12131e").flex_none();
  if(view.lesson!==undefined)nav.child(control("return","Back",(_e,cx)=>{view.lesson=view.lesson?view.lesson-1:undefined;cx.notify();}));
  else nav.child(control("cancel-presets","Cancel",close));
  nav.child(div().flex_1()).child(control("tour",view.lesson===undefined?(width<440?"Tour":"Take the tour"):view.lesson===lessons.length-1?"End tour":"Next",(_e,cx)=>{
    view.lesson=view.lesson===undefined?0:view.lesson===lessons.length-1?undefined:view.lesson+1;cx.notify();
  })).child(control("start-work",width<440?"Start":"Start working",()=>applyPreset(view),true));
  const panel=col().min_w(0).flex_1().h_full().child(page).child(nav);
  const shell=row().size_full().rounded(16).overflow_hidden().bg(night);
  if(!compact)shell.child(head.h_full());
  return shell.child(panel);
}
