import {div} from "gpui-kit";
import {agents,panes,settings,shared,setShared,window as hostWindow,openOverlay,closeOverlay} from "herdr";
import {actor,button,col,label,row,spotKey} from "./ui.js";
import {profile,remark} from "./profile.js";
import {preview,quiet,roster,tabName,thoughtLocation} from "./rules.js";
import {current} from "./store.js";

const badges={working:["Working","#93ccff"],blocked:["Needs you","#ffd08a"],done:["Finished","#89e8bf"],idle:["Idle","#c7b6fc"]};
export function reaction(p,status){
  return remark(p,status);
}
function readingHistory(addr){
  const pane=panes().find(p=>p.terminal===addr);
  return pane?.scroll?.from_bottom>0;
}
const wantsTerminal=p=>["Both","Terminal"].includes(thoughtLocation(p));
export function canSpeak(prefs,a){
  const w=hostWindow();
  return !!(w?.visible&&w.active!==false&&wantsTerminal(prefs)&&prefs.companions!==false&&
    !quiet(prefs)&&a?.focused&&!readingHistory(a.address));
}
// Preview and live cards share one machine-local spot, independent of the pet save.
function rememberDrop(view,e){
  const start=view.press;
  view.press=null;
  if(!start?.local_position||Math.hypot(e.position.x-start.position.x,e.position.y-start.position.y)<4)return;
  // Mouse positions and 'at' use window pixels. Only the card size scales with zoom.
  const x=Math.round(e.position.x-start.local_position.x-1);
  const y=Math.round(e.position.y-start.local_position.y-1);
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  setShared(spotKey,{...shared(spotKey),x,y});
  // Some hosts deliver a drop without moving the frameless window.
  const bounds=companionBounds(view.o.sidebar);
  if(!bounds||!e.bounds||Math.hypot(bounds.at.x-e.bounds.x,bounds.at.y-e.bounds.y)<4)return;
  const {overlay,...info}=view.o;
  closeOverlay(overlay);
  showCard(bounds,info);
}
export function companionBounds(sidebar,spot=shared(spotKey)){
  const {width,height}=globalThis.window.viewport_size(),zoom=settings().zoom||1;
  const w=Math.floor(width/zoom),h=Math.floor(height/zoom);
  const x=Math.round(sidebar?sidebar/zoom:322)+22,room=w-x-16;
  if(room<245||h<360)return null;
  const cardWidth=Math.min(room,Math.max(245,Math.min(660,Number.isFinite(spot?.width)?Math.round(spot.width):390)));
  const cardHeight=Math.max(72,Math.min(180,Number.isFinite(spot?.height)?Math.round(spot.height):84));
  const at=Number.isFinite(spot?.x)&&Number.isFinite(spot?.y)
    ?{x:Math.max(0,Math.min(Math.floor(width-cardWidth*zoom),spot.x)),
      y:Math.max(0,Math.min(Math.floor(height-cardHeight*zoom),spot.y))}
    :{x:Math.round(x*zoom),y:Math.round((h-Math.max(cardHeight+16,Math.min(228,Math.floor(h*.35))))*zoom)};
  return {width:cardWidth,height:cardHeight,at};
}
// One non-focusable Herdr window. No terminal bytes or persistent thought text.
export function speak(width,p,a,text,{demo=false,ai=false}={}){
  if(!p?.stage||!text)return false;
  const bounds=companionBounds(width);
  if(!bounds)return false;
  const info={menu:"companion",sidebar:width,addr:a.address,gene:p.gene,status:a.status,demo,ai,
    title:demo?"Preview":tabName(a).slice(0,50),line:text.replace(/\s+/g," ").trim().slice(0,240),
    duration:ai?12000:7500};
  showCard(bounds,info);
  return true;
}
// Herdr restores named windows at the last native drop, overriding even an explicit
// "at". Keep these windows unnamed and retire the previous card by generation.
const generationKey="hatchery.companionGeneration";
function showCard(bounds,info){
  const generation=(shared(generationKey)||0)+1;
  setShared(generationKey,generation);
  openOverlay({mod:"hatchery",kind:"window",frame:"none",keep:false,...bounds,
    props:{...info,generation,cardWidth:bounds.width,cardHeight:bounds.height}});
}
export function demoCompanion(view,cx){
  const s=current(),mode=thoughtLocation(s.prefs);
  view.companionPreview=null;
  if(mode==="Off")return;
  const a=agents().find(a=>a.focused);
  const p=s.pets[a?.address]?.stage?s.pets[a.address]:preview()[2];
  const line="I'm right here when you need me.";
  if(mode!=="Terminal"){
    const sample={pet:p,line};
    view.companionPreview=sample;
    cx.notify();
    cx.timer.after(7500,c=>{
      if(view.companionPreview===sample){view.companionPreview=null;c.notify();}
    });
  }
  if(mode!=="Sidebar")speak(view.width,p,{address:p.addr,status:"working"},line,{demo:true});
}
export function localReaction(view,s,list,events,now,celebrating){
  const a=list.find(item=>item.focused);
  if(!a||!s.prefs.bark||celebrating||!wantsTerminal(s.prefs))return;
  const e=events.find(e=>e.addr===a.address&&e.from&&e.from!==e.to&&e.to===a.status);
  const p=s.pets[a.address];
  if(!e||!p?.stage||!canSpeak(s.prefs,a))return;
  const line=reaction(p,a.status);
  if(!line)return;
  // Last-seen timestamps live with the view, never in a save or log.
  const seen=view.reactions??=new Map();
  for(const [key,t] of seen)if(now-t>=s.prefs.bark*60000)seen.delete(key);
  const key=a.address+"/"+a.status;
  if(seen.has(key))return;
  if(speak(view.width,p,a,line)){
    seen.set(key,now);
    return {addr:a.address,line};
  }
}
export function startCompanion(view,cx){
  const o=view.o;
  if(!current().prefs.reduced)cx.timer.after(o.duration-240,c=>{view.fading=true;c.notify();});
  cx.timer.after(o.duration,()=>closeOverlay(o.overlay));
}
export function companion(view,s,cx){
  const o=view.o,p=s.pets[o.addr],a=agents().find(item=>item.address===o.addr);
  const pet=o.demo&&p?.gene!==o.gene?preview()[2]:p;
  const active=o.demo?wantsTerminal(s.prefs):
    canSpeak(s.prefs,a)&&pet?.stage&&pet.gene===o.gene&&a.status===o.status&&(o.ai?s.prefs.thoughts:s.prefs.bark);
  if(!active||o.generation!==shared(generationKey)){
    if(!view.leaving){view.leaving=true;cx.timer.after(1,()=>closeOverlay(o.overlay));}
    return div();
  }
  return terminalCard(pet,o,s.prefs,view);
}
export function terminalCard(pet,o,prefs,view){
  const w=o.cardWidth||390,h=o.cardHeight||84;
  const scale=Math.min(1.45,h/84,w/320);
  const size=Math.round(43*scale),font=Math.max(12,Math.round(13*scale));
  const [status,color]=badges[o.status]||badges.idle;
  const accent=roster[pet.type].rarityColor;
  return row().id("terminal-reaction").size_full().rounded(13).border(1).border_color(accent)
    .when(!!view,el=>el.on_mouse_down("left",e=>{view.press=e;})
      .on_window_mouse_up("left",e=>rememberDrop(view,e)))
    .bg("#16182b").px(w<320?7:12).gap(w<320?6:12).overflow_hidden()
    .when(view&&!prefs.reduced,el=>el.transition("opacity",220).opacity(view.fading?0:1))
    .child(actor(pet,o.status==="idle"?"sleeping":o.status,{...prefs,petCare:false},size,"companion"))
    .child(col().flex_1().min_w(0).gap(3)
      .child(row().gap(7).child(label(profile(pet).name,font,accent).font_bold().min_w(0))
        .child(label(status,Math.max(10,font-2),color).font_semibold().flex_none())
        .child(label(o.title,11,"#bfc5df").min_w(0).flex_1()))
      .child(div().text_size(font).text_color("#f1f1ff").whitespace_normal().max_h(h-font-29).overflow_hidden()
        .tooltip(o.line).child(o.line)))
    .child(view?button("dismiss-companion",label("×",17,"#d7d9eb"),()=>closeOverlay(o.overlay))
      .size(22).px(0).tooltip("Dismiss"):label("×",17,"#d7d9eb").w(22));
}
