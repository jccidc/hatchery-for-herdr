import {item} from "./festival.js";
import {movement} from "./vale.js";
import { div, svg, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, run, theme, shared, setShared, openOverlay, closeOverlay, props, setAgentOrder, settings, agents, terminals } from "herdr";
import { roster, egg, tabName, speciesName, thoughtLocation } from "./rules.js";
import { freePets, swap, profile } from "./profile.js";
import { setThoughts, providers } from "./thoughts.js";
import { personal, inspect, requestSleep, cancelSleep, requestWake } from "./sleep.js";
import { rowStyle } from "./rows.js";
import { current, publish } from "./store.js";

export const row = () => h_flex().items_center();
export const col = () => v_flex();
export const label = (s, size, ink) => div().text_size(size).text_color(ink).truncate().child(String(s));
export const asset = name => "mods/hatchery/art/" + name + ".svg";
export const postIcon=(name,size,color)=>svg(asset(name==="down"?"ws-down":"post-"+name)).size(size).flex_none().text_color(color);
const plainSprite = (p,size,detailed) => image(detailed&&p.stage
  ?"mods/hatchery/art/resident-"+p.type+".png"
  :asset((detailed||size>=96?"portrait-":"")+p.type + "-" + p.stage + (p.stage>=3 ? "-"+p.form : ""))).size(size).flex_none();
export function sprite(p,size,detailed=false){
  if(!p.stage||!p.outfit||!Object.keys(p.outfit).length)return plainSprite(p,size,detailed);
  const box=div().relative().size(size).flex_none();
  const add=(slot,x,y,n)=>{
    const g=item(p.outfit[slot]);
    if(g?.slot===slot)box.child(image(asset("fair-"+g.id)).absolute().size(size*n).left(size*x).top(size*y));
  };
  add("back",-.09,-.06,1.18);
  const body=p.outfit.head?0.82:0.92;
  box.child(plainSprite(p,size*body,detailed).absolute().left(size*(1-body)/2).top(size*(1-body)));
  add("coat",.14,.39,.72);
  add("eyes",.18,body<.9?.25:.2,.64);
  add("head",.14,-.14,.72);
  add("hand",.56,.52,.49);
  return box;
}
export const button = (id, content, fn, t=theme()) => row().id(id).flex_none().h(26).px(7).rounded(6)
  .text_size(12).text_color(t.foreground).justify_center().cursor_pointer()
  .hover(s => s.bg(t.hover)).on_mouse_down("left", (_e,cx) => cx.stop_propagation())
  .on_click(fn).child(content);
export const close = () => closeOverlay(props().overlay);
export const open = (menu, width, height, options = {}, kind = "popup") =>
  openOverlay({ mod:"hatchery", kind, width, height, props: { menu, ...options },
    ...(kind === "window" ? { frame:"none", key:"hatchery-"+menu } : {}) });
export function guideSize(viewport,zoom=1) {
  const width=Math.min(1280,Math.floor(viewport.width/zoom)-40);
  const height=Math.min(936,Math.floor(viewport.height/zoom)-40);
  return {width,height,wide:width>=1130,tall:height>=820};
}
export function enterHall(page,night,recipe) {
  const size=guideSize(globalThis.window.viewport_size(),settings().zoom);
  const width=Math.min(856,size.width);
  const height=Math.min(554,size.height);
  return openOverlay({mod:"hatchery",kind:"dialog",modal:false,frame:"none",width,height,
    props:{menu:"hall",page,width,height,recipe,night:night??(new Date().getHours()>=19||new Date().getHours()<7)}});
}
export function collection(addr,page="Collection",rank,family) {
  const size=guideSize(globalThis.window.viewport_size(),settings().zoom);
  return openOverlay({mod:"hatchery",kind:"dialog",modal:false,frame:"none",
    width:size.width,height:size.height,props:{menu:"collection",addr,page,rank,family,...size}});
}
export function openPet(addr,at="pointer",pet=current().pets[addr]) {
  const props={menu:"pet",addr};
  const popup={mod:"hatchery",kind:"popup",at,frame:"none",props};
  if(!pet?.stage)return openOverlay({...popup,width:280,height:456});
  const viewport=globalThis.window.viewport_size(),zoom=settings().zoom||1;
  const w=Math.floor(viewport.width/zoom)-20,h=Math.floor(viewport.height/zoom)-20;
  const fit=Math.min(.9,w/360,h/548),scale=Math.max(.8,fit);
  props.scale=scale;
  if(fit<scale)props.scroll=true;
  return openOverlay({...popup,width:Math.min(w,Math.ceil(360*scale)),height:Math.min(h,Math.ceil(548*scale))});
}

export const prop=(name,size)=>image(asset("prop-"+name)).size(size).flex_none();
// One segment is spent on each qualifying finish. No timers or persisted UI state.
export function careMeters(levels,k=1) {
  const pair=row().gap(12*k).h(28*k);
  for(const r of levels){
    const ink=!r.left?"#ff978b":r.alert?"#ffda85":r.color;
    const ticks=row().gap(2*k).h(5*k);
    for(let i=0;i<r.max;i++)
      ticks.child(div().flex_1().h(5*k).rounded(1.5*k).bg(i<r.left?ink:"#454459"));
    pair.child(col().flex_1().min_w(0).gap(3*k)
      .tooltip(r.name+" "+r.count+(r.alert?" / "+r.alert:"")+" · One segment per task finished")
      .child(row().gap(4*k).h(16*k).child(prop(r.icon,15*k))
        .child(label(r.alert||r.name,12*k,ink).font_semibold().flex_1().min_w(0))
        .child(label(r.count,12*k,"#fff8eb").font_bold().flex_none()))
      .child(ticks));
  }
  return pair;
}
export const initialDockHeight=height=>Math.max(180,Math.min(540,Math.round(height/4)));
export const valeBar=width=>width<725?34:40;
function setDock(show) {
  // Herdr remembers divider changes. Size only the first time the dock opens.
  if(show&&!shared("hatchery.valeSize")) {
    const px=initialDockHeight(globalThis.window.viewport_size().height/(settings().zoom||1));
    run("layout.resize",{id:"vale",px});
  }
  run(show?"layout.show":"layout.hide",{id:"vale"});
  const s=current();
  if(s.prefs.dockTown!==show){s.prefs.dockTown=show;publish(s);}
}
// Commands can run in a different view from the town. Signal that window
// to close itself, never persist an overlay ID or close the Settings dialog.
const townWindow="hatchery.valeWindow";
export function dock(show=true) {
  if(shared(townWindow))setShared(townWindow,false);
  setDock(show);
}
export function dismissTown(view,cx){
  if(!view.o.overlay||shared(townWindow)!==false)return false;
  if(!view.leaving){
    view.leaving=true;
    cx.timer.after(1,()=>closeOverlay(view.o.overlay));
  }
  return true;
}
export function visit(floating=false,night,district=0) {
  if(floating)setDock(false);
  if(!shared(townWindow))setShared(townWindow,true);
  const size=guideSize(globalThis.window.viewport_size(),settings().zoom);
  const width=Math.min(size.width,floating?780:1280);
  const height=Math.min(size.height,Math.floor(width*280/1040)+40);
  return open("town",width,height,{width,height,floating,night,district}, "window");
}
const tools=["harp","hammer","lens","drop","bolt","leaf","harp","bolt","drop","hammer","bell","lens","kernel","bolt","drop","hammer","lens","leaf","hammer","harp","bolt","lens","leaf","drop","harp"];
export function activity(p,status,prefs) {
  if(status==="blocked")return "ask";
  if(!p.stage)return "";
  if(prefs.petCare && p.snack && Date.now()-p.snack.t<3200)return p.snack.kind==="feed"?"apple":"drop";
  if(status==="working")return tools[p.type]||movement(p)[1];
  if(status==="gardening")return "leaf";
  if(status==="singing")return "harp";
  if(status==="foraging")return "kernel";
  if(status==="sleeping")return "";
  if(status==="done")return "done";
  if(prefs.petCare && p.sinceWater>=3)return "drop";
  if(prefs.petCare && p.sinceMeal>=4)return "apple";
  return "";
}
export function actor(p,status,prefs,size,mode="row") {
  const small=mode==="row", icon=activity(p,status,prefs), moving=!prefs.reduced;
  const busy=status==="working", rest=status==="sleeping";
  const speed=(p.gene%9)*31+(busy?510:status==="blocked"?340:status==="done"?960:2450);
  const lift=(status==="done" ? .14 : busy ? .08 : .035)*size;
  const art=div().relative().size(size).flex_none();
  const body=div().absolute().top(0).left(0).size(size);
  if(moving && p.stage && (!small || busy || status==="blocked" || status==="done"))
    body.loop("top",{from:0,to:-lift,period:speed})
      .when(busy || status==="blocked",el=>el.loop("left",{from:-size*.035,to:size*.035,period:speed*2}));
  body.child(sprite(p,size));
  if(!small && (moving || rest)){
    // The dark eyelids sit on the visor. Each family has a different eye row.
    const offset=p.stage>=3?4:0, unit=size/(16+2*offset);
    const eye=p.stage===1?(p.type===13?6:8):[7,7,7,7,7,7,7,7,7,7,7,7,8,6,7,8,7,9,7,7,7,7,9,7,7][p.type]??7;
    for(const side of [5,9]){
      const blink=div().absolute().left((offset+side)*unit).top((eye+offset)*unit).w(2*unit).h(2*unit).bg("#151429");
      if(!rest)blink.loop("height",{from:0,to:unit*1.45,period:4300+p.gene%3500});
      body.child(blink);
    }
  }
  art.child(body);
  if(!small && moving && busy){
    for(let i=0;i<3;i++){
      const fleck=icon==="bolt"?"spark":"prop-"+icon;
      art.child(image(asset(fleck)).absolute().size(size*.2).left(size*.82).top(size*.54)
        .loop("top",{from:size*.54,to:size*(-.13+i*.19),period:speed*(i+1)})
        .loop("left",{from:size*.8,to:size*(1+i*.1),period:speed*2+i*220})
        .loop("opacity",{from:0,to:1,period:speed+i*330}));
    }
  }
  if(p.prism || p.stage===4) {
    art.child(image(asset("spark")).size(size*.34).absolute().left(0).top(0)
      .when(moving,el=>el.loop("opacity",{from:.15,to:1,period:1700})));
  }
  if(icon) {
    const y=size*(icon==="ask"||icon==="done"?-.12:.57);
    const tool=prop(icon,Math.max(15,size*.48)).absolute().left(size*.64).top(y);
    if(moving && (!small || busy || status==="blocked"))
      tool.loop("top",{from:y,to:y-size*.16,period:speed*1.3});
    art.child(tool);
  } else if(rest || !small && status==="idle") {
    art.child(label("zZ",Math.max(11,size*.25),"#fffdee").font_bold().absolute().left(size*.77).top(0)
      .when(moving,el=>el.loop("top",{from:0,to:-size*.22,period:2700})));
  }
  return art;
}

const paperStars=["","#53647c","#157355","#1763aa","#813db4","#8e5900"];
export function onLightSurface(t=theme()) {
  const hex=t.chrome;
  if(!/^#[a-f0-9]{6}/i.test(hex)) return settings().dark===false;
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  return 0.213*r+0.715*g+0.072*b>160;
}
export function rarity(p,light=onLightSurface()) {
  const s=roster[p.type];
  return label("\u2605".repeat(s.stars),10,light?paperStars[s.stars]:s.rarityColor).flex_none();
}
const logo = (a, px, t) => !a.program?.icon ? div().size(px) :
  (a.program.tint ? svg(a.program.icon).text_color(t.foreground) : image(a.program.icon)).size(px).flex_none();
const since = a => a.since || 0;
function age(a) {
  if (!a.since) return "";
  const m = Math.max(0, Math.floor((Date.now()-a.since)/60000));
  return m < 1 ? "<1m" : m < 60 ? m+"m" : m < 1440 ? Math.floor(m/60)+"h" : Math.floor(m/1440)+"d";
}
function timeline(a) {
  const now = new Date(), start = new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const t = since(a);
  if (now-t < 3600000) return "Last hour";
  if (t >= +start) return "Today";
  start.setDate(start.getDate()-1);
  if (t >= +start) return "Yesterday";
  start.setDate(start.getDate()-5);
  return t >= +start ? "This week" : "Older";
}
export function groups(list, prefs) {
  const g = prefs.hideType && prefs.group==="Program" ? "None" : prefs.group;
  const buckets = new Map([["Pinned", []]]);
  const order = g === "Timeline" ? ["Last hour","Today","Yesterday","This week","Older"]
    : g === "Status" ? ["Blocked","Working","Done","Idle"] : [];
  for (const name of order) buckets.set(name, []);
  for (const a of list) {
    const name = a.pinned ? "Pinned" : g === "Timeline" ? timeline(a) : g === "Space" ? a.space_name :
      g === "Program" ? a.program?.name : g === "Status" ? a.status[0].toUpperCase()+a.status.slice(1) : "";
    if (!buckets.has(name)) buckets.set(name, []);
    buckets.get(name).push(a);
  }
  return [...buckets].filter(([, items]) => items.length).map(([name, items]) =>
    [name, items.sort((a,b) => prefs.sort === "Name" ? tabName(a).localeCompare(tabName(b)) :
      since(b)-since(a) || b.seq-a.seq)]);
}
// Share host colors and row settings within a render. Theme switches get a fresh snapshot.
const rowLook=(prefs,t=theme())=>({t,style:rowStyle(prefs),light:onLightSurface(t)});
export function agentRow(a,p,rail,hide,view,color,prefs,look=rowLook(prefs)) {
  const {t,style,light}=look, title=tabName(a), demo=view.demo;
  const pets=prefs.companions!==false&&style.pet;
  const icon=style.icon&&!hide&&!!a.program?.icon, double=style.lines===2;
  const size=rail?32:style.size, font=style.font, small=font-2;
  const status=style.status?a.status:null,working=status==="working";
  const h=rail?44:Math.max(style.height,pets?size+6:0,double?font*2+10:font+8);
  const focus=()=>{if(!demo)run("agent.focus",{terminal:a.address});};
  const art=pets?div().relative().size(size+2).flex_none().id("creature-"+a.address)
    .tooltip("Open creature card for "+title).cursor_pointer()
    .on_click(()=>{if(!demo)openPet(a.address,"pointer",p);})
    .child(actor(p,status||"idle",prefs,size))
    .when(rail&&icon,el=>el.child(row().absolute().right(0).bottom(0).size(13).bg(t.chrome)
      .rounded_full().justify_center().child(logo(a,10,t)))) :
    rail||icon?button("focus-"+a.address,icon?logo(a,19,t):label(Array.from(title)[0],14,t.accent),focus).tooltip(title):null;
  const first=row().gap(style.gap).min_w(0)
    .when(view.pending?.has(a.address),el=>el.child(svg(asset("sleep")).size(13).text_color(t.accent)))
    .when(icon&&pets,el=>el.child(logo(a,font,t)))
    .when(style.title,el=>el.child(label(title,font,a.focused?t.accent:t.foreground).min_w(0).flex_1()));
  const meta=double?row().gap(style.gap).min_w(0):first;
  const space=a.space_name||"",emoji=space.match(/^[\u{1f000}-\u{1faff}\u2600-\u27ff]\S*\s+/u)?.[0]||"";
  if(style.spaceIcon&&space)meta.child(emoji?label(emoji.trim(),small,t.muted).flex_none():div().size(7).rounded(2).bg(prefs.spaceColors?.[a.space]||t.accent).flex_none());
  if(style.space)meta.child(label(space.slice(emoji.length),small,t.muted).min_w(0).max_w(double?140:65));
  if(style.program&&!hide)meta.child(label(a.program?.name==="Claude Code"?"Claude":a.program?.name||"Agent",small,t.dim).flex_none());
  if(double||!style.title)meta.child(div().flex_1());
  if(style.stars&&prefs.companions!==false)meta.child(rarity(p,light));
  if(!style.title&&!icon&&!pets&&(!style.space||!space)&&(!style.program||hide))first.child(label(Array.from(title)[0],font,t.foreground));
  const detail=col().min_w(0).flex_1().gap(2).child(first).when(double,el=>el.child(meta));
  return row().id("row-"+a.address).h(h).flex_none().rounded(6).pl(2)
    .when(style.bracket,el=>el.border_l(color?3:2).border_color(color||(working?t.accent:"#00000000")))
    .when(!rail&&style.pins&&!a.pinned&&!demo,el=>el.on_hover((over,cx)=>{
      if(over) view.hovered=a.address;
      else if(view.hovered===a.address) view.hovered=null;
      else return;
      cx.notify();
    }))
    .when(a.focused, el=>el.bg(t.selected)).hover(s=>s.bg(t.hover))
    .on_mouse_down("right",(_e,cx)=>{
      cx.stop_propagation();
      if(!demo)open("agent",284,334,{addr:a.address,pinned:a.pinned});
    })
    .when(!rail&&style.pins,el=>el.child(row().w(19).h(Math.min(h,34)).justify_center().flex_none()
      .when(a.pinned || view.hovered===a.address,box=>box.child(
        row().id("pin-"+a.address).w(18).h(27).justify_center().rounded(4).cursor_pointer()
          .tooltip(a.pinned?"Unpin agent":"Pin agent")
          .on_mouse_down("left",(_e,cx)=>cx.stop_propagation())
          .on_click((_e,cx)=>{
            cx.stop_propagation();
            if(!demo)run("terminal.pin",{terminal:a.address,pinned:!a.pinned});
          })
          .child(svg(asset(a.pinned?"pinned":"pin")).size(14)
            .text_color(a.pinned?(color||t.accent):t.muted))))))
    .when(!!art,el=>el.child(art))
    .when(!rail,el=>el.child(row().id("agent-"+a.address).flex_1().min_w(0).h(h).px(style.gap+2)
      .cursor_pointer().tooltip(title+" | "+a.status+" | Right-click to rename, pin, color or manage pets")
      .on_click(focus)
      .child(row().flex_1().min_w(0).h(h).gap(style.gap).border_b(1).border_color(t.border)
        .child(detail)
        .when(!!status&&status!=="idle",r=>r.child(div().size(6).flex_none().rounded_full().bg(t[status]||t.accent)))
        .when(style.time,r=>r.child(label(age(a),small,working&&color?t.accent:t[status]||t.muted).w(30).flex_none().text_right())))));
}

function firstSteps(state){
  const pet=Object.values(state.pets).find(p=>p.stage);
  const finish=()=>{const latest=current();latest.prefs.guided=true;publish(latest);};
  return col().mx(7).p(10).gap(6).rounded(8).bg("#352037").flex_none()
    .child(row().gap(5).child(sprite(pet||{type:13,stage:0},34))
      .child(label(pet?"Meet "+profile(pet).name:"Your first egg",14,"#ffda89").font_bold().flex_1())
      .child(button("skip-welcome",label("\u00d7",16,"#fff3ce"),finish).tooltip("Dismiss this guide")))
    .child(div().whitespace_normal().text_size(12).text_color("#fff3ce").child(pet?
      "Click a pet for its card. Visit the three village halls to explore.":
      "Start a task in any idle chat to hatch its egg. Care is optional."))
    .child(button("welcome-action",label(pet?"Visit Lantern Vale":"Preview a hatch",12,"#ffefc3"),
      ()=>{if(pet){finish();visit();}else run("hatchery.demo");}).bg("#764053"));
}

export const spotKey="hatchery.companionSpot";
export const sidebarHeight=spot=>[42,54,72][spot?.sideSize]||54;
export function sidebarMessage(view,state,rail,spot,editing=false) {
  const t=theme(),sample=view.companionPreview;
  const ai=!sample&&view.thoughts?.item;
  const pet=sample?.pet||state.pets[ai?ai.addr:view.speaker];
  const name=pet?profile(pet).name:"";
  const line=sample?.line||ai?.text||view.line||"";
  const text=name&&line.startsWith(name+" · ")?line.slice(name.length+3):line;
  const height=sidebarHeight(spot);
  const card=row().id(ai?"dismiss-thought":"sidebar-message").flex_none().mx(rail?2:8).mb(5).px(rail?2:8).gap(7)
    .h(rail?36:height).rounded(7).bg(t.raised).border_l(3).border_color(ai?.error?t.blocked:t.accent)
    .tooltip((name?name+" · ":"")+text)
    .when(!editing,el=>el.cursor_pointer().on_click((_e,cx)=>{
      if(sample)view.companionPreview=null;
      else if(ai)view.thoughts.item=null;
      else {view.speaker=null;view.line="";}
      cx.notify();
    }));
  if(pet)card.child(sprite(pet,rail?26:Math.max(24,height-22)));
  if(rail)return card.justify_center();
  return card.child(col().flex_1().min_w(0).gap(height===42?0:2)
    .child(row().gap(6).child(label(name||"Pet thought",12,t.accent).font_bold())
      .when(!!sample,r=>r.child(label("Preview",11,t.muted)))
      .when(!!ai,r=>r.child(label(ai.error?"Provider issue":"AI thought",11,ai.error?t.blocked:t.muted))))
    .child(div().text_size(height===72?14:12).line_height(1.16).max_h(height-22).overflow_hidden()
      .text_color(t.foreground).whitespace_normal().child(text))).child(label("×",14,t.muted));
}

// One native loop can keep the entire window painting. Rest each persistent
// view after the last task phase, without changing the saved motion preference.
export function workspaceMotion(view,root,prefs,list,cx,signal="") {
  if(prefs.reduced || prefs.workspaceMotion==="Always" || !cx?.timer || checking()){
    view.motion?.timer?.cancel();
    view.motion=null;
    return prefs;
  }
  const m=view.motion??={};
  if(m.signal!==signal || m.status?.size!==list.length ||
    list.some(a=>m.status.get(a.address)!==a.status)){
    m.signal=signal;
    m.status=new Map(list.map(a=>[a.address,a.status]));
    m.awake=true;
    m.timer?.cancel();
    m.timer=cx.timer.after(25000,c=>{
      if(view.motion!==m)return;
      m.awake=false;
      m.timer=null;
      if(!m.hover)c.notify();
    });
  }
  root.on_hover((over,c)=>{
    if(view.motion!==m || !!m.hover===over)return;
    m.hover=over;
    if(!m.awake)c.notify();
  });
  return m.awake||m.hover?prefs:{...prefs,reduced:true};
}

export function sidebar(view, list, state, cx,post) {
  const t = theme(), rail = view.width < 160, pets=state.prefs.companions!==false;
  const root=col().id("root").size_full().bg(t.chrome);
  const motion=workspaceMotion(view,root,state.prefs,list,cx);
  const filtered=view.filter && !rail ? list.filter(a=>a.status===view.filter) : list;
  const sections=groups(filtered,state.prefs), look=rowLook(state.prefs,t);
  if(view.thoughts) view.thoughts.visible(state);
  const collapsed=new Set(state.prefs.collapsed || []);
  const keyFor=name=>state.prefs.group+"/"+name;
  const visible=[];
  const body=col().id("flock").flex_1().min_h(0).overflow_y_scrollbar().px(rail?0:8);
  view.pending=new Set(Object.values(state.sleeping||{}).filter(r=>r.phase==="pending").map(r=>r.addr));
  const sleeping=personal?Object.values(state.sleeping||{}).filter(r=>!["pending","closing"].includes(r.phase)):[];
  if(sleeping.length && !view.filter) sections.push(["Sleeping",sleeping]);
  for(const [name,items] of sections) {
    const key=items===sleeping?"sleeping":keyFor(name), folded=!view.filter && !!name && !rail && collapsed.has(key);
    if(name && !rail && !view.filter) body.child(row().id("fold-"+name).w_full().h(28).flex_none().gap(6).px(6)
      .rounded(5).hover(st=>st.bg(t.hover)).cursor_pointer()
      .tooltip((folded?"Expand ":"Collapse ")+name)
      .on_mouse_down("left",(_e,cx)=>{
        cx.stop_propagation();
        const latest=current(), saved=new Set(latest.prefs.collapsed || []);
        if(saved.has(key)) saved.delete(key);
        else saved.add(key);
        latest.prefs.collapsed=[...saved];
        publish(latest);
        cx.notify();
      })
      .child(svg(asset(folded?"expand":"collapse")).size(12).text_color(t.muted))
      .child(label(name,12,t.muted).font_semibold())
      .child(label(items.length,11,t.dim))
      .when(folded && items.some(a=>a.status==="blocked"),el=>el.child(
        label("! "+items.filter(a=>a.status==="blocked").length+" waiting",11,t.blocked))));
    if(folded) continue;
    if(items===sleeping) {
      for(const r of items) {
        const p=state.pets[r.addr], waiting=r.phase!=="sleeping";
        if(!p) continue;
        body.child(row().h(48).gap(6).px(4).flex_none().rounded(5)
          .border_l(3).border_color(state.prefs.chatColors?.[r.addr]||t.dim)
          .child(button("wake-"+r.addr,rail?sprite(p,28):row().flex_1().gap(7)
            .child(sprite(p,32)).child(col().flex_1().min_w(0)
              .child(label(r.name,13,t.foreground))
              .child(label(r.error || r.project,11,r.error?t.blocked:t.muted)))
            .child(label(waiting?"Waking...":r.error?"Retry":"Wake",12,t.accent).font_semibold()),
            ()=>requestWake(r.addr)).h(44).flex_1().tooltip(r.error || "Wake "+r.name)));
      }
      continue;
    }
    visible.push(...items.map(a=>a.address));
    body.children(items.map(a=>agentRow(a,state.pets[a.address] || egg(a.address),rail,state.prefs.hideType,view,state.prefs.chatColors?.[a.address],motion,look)));
  }
  if(view.thoughts) {
    view.thoughts.drawn=Date.now();
    view.thoughts.shown=new Set(visible);
  }
  setAgentOrder(visible);
  const strip=row().px(6).gap(3).h(31).flex_none();
  for(const [status,name,mark] of [["blocked","Need you","!"],["working","Busy",">"],["done","Done","\u2713"]]) {
    const count=list.filter(a=>a.status===status).length, on=view.filter===status;
    strip.child(button("filter-"+status,label((view.width>=208?name:mark)+" "+count,11,
      on?t.foreground:count?t[status]||t.accent:t.muted),(_e,cx)=>{
      view.filter=on?null:status;cx.notify();
    }).px(3).flex_1().min_w(0).bg(on?t.selected:t.raised).tooltip(on?"Clear filter":"Show "+name.toLowerCase()+" agents"));
  }
  if(view.filter && !filtered.length) body.child(button("reset","Show all agents",(_e,cx)=>{view.filter=null;cx.notify();}));
  const top = row().h(36).flex_none().px(rail?2:12).gap(5).border_t(1).border_color(t.border)
    .when(!rail,el=>el.child(label("Agents",12,t.muted).font_medium()).child(label(list.length,12,t.dim))
      .child(div().flex_1()).child(button("layers",svg(asset("layers")).size(15).text_color(t.muted),
        ()=>open("group",238,340)).tooltip("Group and sort")))
    .when(!rail||!pets,el=>el.child(button("settings",row().gap(5)
      .child(svg(asset("paw")).size(14).text_color(t.accent))
      .when(view.width>=236,b=>b.child(label(view.width>=283?"Workspace":"Setup",12,t.foreground))),
      ()=>collection(null,"Settings")).tooltip("Workspace settings").bg(t.raised)))
    .when(pets,el=>el.child(button("book",label(rail?"\u2726":"\u2726   "+state.found.length+"/"+roster.length,12,t.accent),
      ()=>collection()).tooltip("Hatchery collection")));
  const spot=shared(spotKey);
  const showMessage=["Sidebar","Both"].includes(thoughtLocation(state.prefs))&&
    (view.companionPreview||(!rail&&(view.thoughts?.item||view.line)));
  const showCare=!rail&&!view.companionPreview&&view.notice&&state.pets[view.notice.addr];
  // Every sidebar notification uses the same saved anchor, including care and AI.
  const notification=el=>{
    if(!showCare)return el.child(sidebarMessage(view,state,rail,spot));
    const {addr,text}=view.notice;
    const height=sidebarHeight(spot);
    return el.child(button("care-notice",row().flex_1().gap(8)
      .child(sprite(state.pets[addr],Math.min(height-12,36)))
      .child(col().flex_1().min_w(0)
        .child(label(profile(state.pets[addr]).name+(view.notice.demo?"   /   Care preview":"   /   Open care"),12,"#ffda88").font_semibold())
        .child(div().text_size(12).max_h(height-18).overflow_hidden().whitespace_normal().text_color("#fff3db").child(text))),
      (_e,cx)=>{view.notice=null;cx.notify();collection(addr);}).h(height).mx(8).mb(5).bg("#32283a").tooltip(text));
  };
  const error = view.failure || view.store?.error || view.sleep?.error;
  return root.on_size_change((s,cx)=>{
    const last=shared("hatchery.sidebarSize");
    if(s.width>0&&s.height>0&&(last?.width!==s.width||last?.height!==s.height))
      setShared("hatchery.sidebarSize",{width:s.width,height:s.height});
    if(view.width !== s.width) {view.width=s.width; cx.notify();}
  }).child(top).when(!rail,el=>el.child(strip))
    .when(!!post,el=>el.child(post))
    .when(!!(showMessage||showCare)&&!spot?.bottom,notification)
    .when(!!error,el=>el.child(label("Hatchery: "+error,11,t.blocked).px(8).tooltip(error)))
    .when(pets&&!rail&&view.ready&&state.prefs.guided===false,el=>el.child(firstSteps(state)))
    .child(body)
    .when(!!(showMessage||showCare)&&!!spot?.bottom,notification);
}

const reserved=()=>new Set([...agents(),...terminals()].map(a=>a.address));
function swapMenu(s,addr) {
  const pets=freePets(s,reserved());
  const panel=col().p(10).size_full().gap(6)
    .child(row().justify_between().child(label("Swap pet",16,theme().foreground).font_semibold())
      .child(button("close-swap","\u00d7",close)));
  if(!pets.length) return panel
    .child(label("No pets available",13,theme().foreground).font_semibold())
    .child(div().whitespace_normal().text_size(13).text_color(theme().muted)
      .child("Hatch a nursery egg or choose a pet after its agent terminal closes."));
  panel.child(div().whitespace_normal().text_size(13).text_color(theme().muted)
    .child("Choose a pet for this agent. Both pets keep their names and XP."));
  const scroll=col().id("free-pets").flex_1().min_h(0).gap(3).overflow_y_scrollbar();
  for(const p of pets) {
    const date=new Date(p.metAt);
    const when=p.metAt?"met "+date.getDate()+"/"+(date.getMonth()+1):"met earlier";
    scroll.child(button("swap-"+p.addr,row().gap(8).flex_1().child(sprite(p,38))
      .child(col().flex_1().child(label(profile(p).name,14,theme().foreground).font_semibold())
        .child(label(speciesName(p)+" \u00b7 "+when,12,theme().muted)))
      .child(rarity(p)),(_e,cx)=>{
        const latest=current();
        if(agents().some(a=>a.address===addr) && swap(latest,reserved(),addr,p.addr,p.gene)) {
          publish(latest); close();
        } else cx.notify();
      }).h(52));
  }
  return panel.child(scroll);
}

const chatColors=[
  ["Red","#ff787f"],["Orange","#ffab63"],["Gold","#f7d363"],["Green","#88df90"],
  ["Teal","#4bd9c6"],["Blue","#6daeff"],["Purple","#bd95ff"],["Pink","#f488ce"]
];
function bracketPicker(addr,selected,t) {
  const choose=color=>{
    const s=current(), colors={...s.prefs.chatColors};
    if(color) colors[addr]=color;
    else delete colors[addr];
    s.prefs.chatColors=colors;
    publish(s);
    close();
  };
  const name=chatColors.find(([,color])=>color===selected)?.[0] || "";
  const choices=row().h(28).justify_between().child(
    button("color-auto",label("Auto",11,selected?t.muted:t.accent),()=>choose(null))
      .h(24).bg(t.hover).tooltip("Use the working indicator"));
  for(const [title,color] of chatColors) {
    choices.child(row().id("color-"+title).size(24).rounded(6).justify_center().cursor_pointer()
      .hover(st=>st.bg(t.hover)).tooltip(title)
      .on_click(()=>choose(color))
      .child(row().size(17).rounded_full().justify_center().bg(color)
        .when(color===selected,el=>el.child(label("\u2713",12,"#101322").font_bold()))));
  }
  return col().px(6).gap(3).h(58).flex_none()
    .child(row().justify_between().child(label("Chat color",12,t.foreground).font_semibold())
      .child(label(name,11,selected||t.muted))).child(choices);
}

function confirmSleep(o,panel,t) {
  const r=o.record;
  return panel.p(14).gap(10)
    .child(label(r.working?"Sleep when done?":"Sleep chat?",18,t.foreground).font_semibold())
    .child(label(r.name,14,t.accent).font_semibold())
    .child(div().text_size(13).text_color(t.muted).whitespace_normal()
      .child((r.working?"After this task finishes, ":"After safety checks, ")+
        "Hatchery will close this tab and stop its agent. Save any unsaved work first. Use Sleeping to resume this conversation with its pet."))
    .child(div().flex_1())
    .child(row().justify_between().child(button("cancel","Cancel",close))
      .child(button("confirm-sleep",r.working?"Sleep when done":"Sleep chat",()=>{
        if(requestSleep(r)) close();
        else {close();open("agent",284,334,{addr:r.addr,pinned:r.pinned});}
      }).bg(t.raised)));
}
function agentMenu(o,panel,t,s) {
  const pet=s.pets[o.addr];
  const action=(id,icon,title,hint,handler)=>button(id,
    row().flex_1().gap(11)
      .child(svg(asset(icon)).size(17).text_color(t.accent).flex_none())
      .child(col().flex_1().min_w(0).gap(1)
        .child(label(title,13,t.foreground).font_semibold())
        .child(label(hint,11,t.muted))),
    ()=>{close();handler();}).h(48);
  const r=inspect(o.addr), pending=s.sleeping?.[o.addr]?.phase==="pending";
  const sleep=pending ? action("cancel-sleep","sleep","Cancel sleep","Keep this chat running",()=>cancelSleep(o.addr)) :
    action("sleep","sleep",r.error?"Sleep unavailable":r.working?"Sleep when done":"Sleep chat",
      r.error || "Close this tab and resume it later",()=>{
        if(!r.error) open("confirm-sleep",312,232,{record:r});
      }).opacity(r.error?0.6:1);
  return panel
    .child(action("rename","rename","Rename","Change the chat tab title",()=>{
      const tab=agents().find(a=>a.address===o.addr)?.tab;
      if(tab) run("tab.rename",{id:tab});
    }))
    .child(action("pin",o.pinned?"unpin":"pin",o.pinned?"Unpin agent":"Pin agent",
      o.pinned?"Return this row to its group":"Keep this row at the top",
      ()=>run("terminal.pin",{terminal:o.addr,pinned:!o.pinned})))
    .when(personal,el=>el.child(sleep))
    .child(div().h(1).flex_none().bg(t.border))
    .child(bracketPicker(o.addr,s.prefs.chatColors?.[o.addr],t))
    .child(div().h(1).flex_none().bg(t.border))
    .when(s.prefs.companions!==false,el=>el.child(action("card","card","Creature card","See stats and growth",()=>openPet(o.addr)))
    .child(action("swap","swap",pet?.stage?"Swap pet":"Give this egg a pet","Choose an available companion",
      ()=>open("swap",318,Math.min(388,136+freePets(current(),reserved()).length*55),{addr:o.addr}))));
}

export function menu(o) {
  const t=theme(), s=current(), panel=col().size_full().p(6).gap(2);
  if(o.menu==="confirm-sleep") return confirmSleep(o,panel,t);
  if(o.menu==="swap") return swapMenu(s,o.addr);
  if(o.menu==="agent") return agentMenu(o,panel,t,s);
  for(const [key,names] of [["group",["Timeline","Status","Space","Program","None"]],["sort",["Recent","Name"]]]) {
    panel.child(label(key==="group"?"GROUP BY":"SORT BY",10,t.dim).px(7).h(22));
    for (const name of names) panel.child(button(key+name,row().flex_1().justify_between()
      .child(name).child(label(s.prefs[key]===name?"\u2713":"",12,t.accent)),()=>{
        const latest=current(); latest.prefs[key]=name; publish(latest); close();
      }));
  }
  const provider=providers[s.prefs.thoughtProvider];
  for(const [key,name] of [["thoughts","Pet thoughts / "+provider],["hideType","Hide agent type"]]) {
    panel.child(button(key,row().flex_1().justify_between().child(name)
      .child(label(s.prefs[key]?"\u2713":"",12,t.accent)),()=>{
        const latest=current();
        if(key==="thoughts") setThoughts(latest,!latest.prefs.thoughts);
        else latest.prefs.hideType=!latest.prefs.hideType;
        publish(latest);close();
      }).tooltip(key==="thoughts"?"Send up to 40 terminal lines to "+provider+" every 15 to 20 minutes":"Hide program names and icons"));
  }
  return panel;
}
