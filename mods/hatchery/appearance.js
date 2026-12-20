import {tabMode} from "./tab-bar.js";
import {div,svg,image} from "gpui-kit";
import {appHome,readTextFile,writeTextFile,layout,layouts,run,settings,shared,theme,themes} from "herdr";
import {current,publish} from "./store.js";
import {backdrop,townStyle} from "./map.js";
import {rowMode,openRows} from "./rows.js";
import {row,col,asset,label,open,button,close} from "./ui.js";

const modes=["system","light","dark"];
const title=s=>s.split("-").map(word=>word.charAt(0).toUpperCase()+word.slice(1)).join(" ");
const currentLayout=()=>shared("layout") || "hatchery";
const prefsPath=()=>appHome()+"/settings.json";
const palette=()=>{
  const names=layouts(), here=currentLayout();
  return themes().filter(x=>!names.includes(x.name) || x.name===here);
};
function active(list) {
  const t=theme(), prefs=settings(), pick=layout()?.theme ?? prefs.theme;
  const match=list.find(x=>x.colors?.chrome===t.chrome && x.colors?.background===t.background &&
    x.colors?.accent===t.accent);
  if(match) return match;
  const name=typeof pick==="string"?pick:pick?.[prefs.dark===false?"light":"dark"];
  return list.find(x=>x.name===name) || {name:name||"",light:prefs.dark===false};
}
async function readLook() {
  const raw=await readTextFile(prefsPath());
  const prefs=raw===null?{}:JSON.parse(raw);
  if(!prefs || typeof prefs!=="object" || Array.isArray(prefs)) throw Error("Invalid settings");
  return {raw,prefs,mode:prefs.appearance || "system"};
}
export async function setAppearance(mode) {
  if(!modes.includes(mode)) throw Error("Unknown appearance");
  const {raw,prefs,mode:previous}=await readLook();
  if(previous===mode) return;
  if(mode==="system") delete prefs.appearance;
  else prefs.appearance=mode;
  // Compare with the exact snapshot so a concurrent native settings edit wins.
  await writeTextFile(prefsPath(),JSON.stringify(prefs,null,2)+"\n",raw);
}
export async function choosePalette(name) {
  const list=palette(), selected=list.find(x=>x.name===name);
  if(!selected) throw Error("Palette unavailable");
  // Herdr saves each swatch in its own light or dark slot.
  if(selected.light!==active(list).light) await setAppearance(selected.light?"light":"dark");
  run("app.theme",{name});
}

export const openLook=page=>open("look",364,506,{page});
export function setTownStyle(style){
  const s=current();
  if((style!=="Pixel"&&style!=="Cinematic")||townStyle(s.prefs)===style)return;
  s.prefs.townStyle=style;
  publish(s);
}
export function lookBar() {
  const t=theme(), picked=active(palette());
  const width=shared("hatchery.sidebarSize")?.width/(settings().zoom||1)||320;
  const item=(id,name,value,icon,action,hint)=>button(id,row().gap(5).min_w(0).flex_1()
    .when(width<232,r=>r.child(icon))
    .when(width>=232,r=>r.child(col().min_w(0).flex_1().overflow_hidden()
      .child(row().gap(4).when(width>=360,b=>b.child(icon)).child(label(name,12,t.foreground).font_medium()))
      .when(width>=280,b=>b.child(label(value,11,t.muted))))),action)
    .flex_1().px(3).min_w(0).h(36).tooltip(hint+" · "+value);
  const divider=()=>div().w(1).h(16).bg(t.border).flex_none();
  return row().size_full().border_t(1).border_color(t.border).px(5).gap(3).bg(t.chrome)
    .child(item("colors","Colors",title(picked.name),row().gap(2).children([t.accent,t.done,t.blocked].map(c=>div().w(3).h(13).rounded(2).bg(c))),
      ()=>openLook("Colors"),"Colors and appearance"))
    .child(divider()).child(item("layouts","Layout",title(currentLayout()),svg(asset("layers")).size(14).text_color(t.accent),
      ()=>openLook("Layout"),"Switch Herdr layout"))
    .child(divider()).child(item("rows","Rows",rowMode(current().prefs),col().gap(2).children([1,2,3].map(()=>div().w(13).h(2).bg(t.accent))),
      openRows,"Customize agent rows"))
    .child(divider()).child(item("town-style","Town",townStyle(current().prefs),image(asset("prop-house")).size(15),
      ()=>openLook("Town"),"Town artwork"))
    .child(divider()).child(item("tabs","Tabs",tabMode(),label("▤",13,t.accent),
      ()=>open("session-tabs",365,448),"Organize session tabs"));
}
export async function loadLook(view,cx) {
  try {view.mode=(await readLook()).mode;}
  catch {view.lookError="Cannot read Herdr settings.";}
  cx.notify();
}
function apply(view,cx,fn) {
  if(view.saving) return;
  view.saving=true;
  cx.spawn(async c=>{
    try {await fn();view.lookError="";await loadLook(view,c);}
    catch {view.lookError="Could not save. Reopen Colors to retry.";}
    finally {view.saving=false;c.notify();}
  });
}
function swatch(view,x,picked,t) {
  const c=x.colors, selected=picked.name===x.name;
  const bars=row().gap(3).child(div().size(6).rounded_full().bg(c.accent))
    .child(div().h(3).w(16).rounded(2).bg(c.foreground))
    .child(div().h(3).w(9).rounded(2).bg(c.muted));
  return row().id("palette-"+x.name).h(54).flex_1().min_w(0).gap(7).p(6)
    .rounded(8).bg(selected?t.selected:t.raised).border(1).border_color(selected?t.accent:t.border)
    .cursor_pointer().hover(st=>st.border_color(t.accent)).tooltip(x.name)
    .on_click((e,cx)=>apply(view,cx,()=>choosePalette(x.name)))
    .child(col().w(50).h(34).flex_none().rounded(5).overflow_hidden().bg(c.background)
      .child(div().h(8).bg(c.chrome)).child(col().p(5).gap(4).child(bars)
        .child(div().h(3).w(24).rounded(2).bg(c.accent))))
    .child(col().flex_1().min_w(0).gap(2)
      .child(label(title(x.name),x.name.length>11?11:12,t.foreground).font_semibold())
      .child(label((x.light?"Light":"Dark")+(selected?"   \u2713":""),11,selected?t.accent:t.muted)));
}
export function lookPanel(view,embedded,width=364) {
  const t=embedded||theme(), list=palette(), picked=active(list);
  const panel=col().size_full().p(12).gap(9).bg(t.chrome);
  const segment=(id,text,selected,fn)=>button(id,label(text,13,selected?t.chrome:t.foreground).font_semibold(),fn)
    .flex_1().h(29).when(selected,el=>el.bg(t.accent).hover(st=>st.bg(t.accent)));
  if(!embedded){
    const tabs=row().gap(4).flex_1().rounded(8).p(3).bg(t.raised);
    for(const page of ["Colors","Layout","Town"]) tabs.child(segment("show-"+page,page,view.page===page,(_e,cx)=>{
      view.page=page;cx.notify();
    }));
    panel.child(row().gap(8).flex_none().child(tabs).child(button("close-look",label("\u00d7",17,t.muted),close)));
  }
  const scroll=col().id("look-"+view.page).gap(6).flex_1().min_h(0).overflow_y_scrollbar();
  if(view.page==="Town") {
    panel.child(label("Town artwork",14,t.foreground).font_semibold());
    const picked=townStyle(current().prefs);
    for(const style of ["Pixel","Cinematic"]){
      const active=style===picked, spring=style==="Cinematic";
      const w=width-38,h=Math.min(198,Math.max(98,Math.round(w*.27)));
      const ratio=spring?3:1664/280,artH=Math.ceil(Math.max(h,w/ratio));
      const preview=div().relative().w_full().h(h).overflow_hidden().rounded(6)
        .child(image(backdrop(true,false,"Spring",spring)).absolute()
          .w(artH*ratio).h(artH).left((w-artH*ratio)/2).top((h-artH)/2));
      scroll.child(col().id("style-"+style).gap(5).p(6).rounded(10).flex_none().border(1)
        .border_color(active?t.accent:t.border).bg(active?t.selected:t.raised).cursor_pointer()
        .hover(el=>el.border_color(t.accent)).on_click((_e,cx)=>{
          setTownStyle(style);
          cx.notify();
        }).child(preview).child(row().justify_between()
          .child(label(spring?"Cinematic":"Pixel",14,t.foreground).font_semibold())
          .when(active,el=>el.child(label("Selected",12,t.accent))))
        .child(label(spring?"Personal homes, festivals and new districts.":"Original village with seasonal scenery.",12,t.muted)));
    }
    if(!embedded)scroll.child(button("style-visit",label("Visit Lantern Vale",13,t.accent),()=>{close();run("hatchery.town");}).h(30).bg(t.raised));
  } else if(view.page==="Layout") {
    if(!embedded)panel.child(label("Switch the entire Herdr layout",12,t.muted));
    for(const name of layouts()) {
      const selected=name===currentLayout(),pending=name===view.pendingLayout;
      scroll.child(button("layout-"+name,row().gap(10).flex_1()
        .child(svg(asset("layers")).size(15).text_color(selected?t.accent:t.muted))
        .child(label(title(name),13,t.foreground).flex_1())
        .when(selected||pending,el=>el.child(label(selected?"Current":"Selected",12,t.accent))),(_e,cx)=>{
          if(embedded){view.pendingLayout=selected?null:name;cx.notify();return;}
          close();if(!selected)run("layout.switch",{name});
        }).h(38).bg(selected||pending?t.selected:t.raised));
    }
    if(embedded&&view.pendingLayout){
      const name=view.pendingLayout;
      panel.child(div().text_size(13).text_color(t.muted).whitespace_normal()
        .child("Switching to "+title(name)+" will replace the entire Hatchery workspace."))
        .child(button("apply-layout",label("Switch layout",13,t.chrome).font_semibold(),()=>{
          close();run("layout.switch",{name});
        }).bg(t.accent).h(34).flex_none());
    }
  } else {
    const buttons=row().gap(4).p(3).bg(t.raised).rounded(8).flex_none();
    for(const mode of modes) buttons.child(segment("mode-"+mode,title(mode),view.mode===mode,
      (_e,cx)=>apply(view,cx,()=>setAppearance(mode))));
    panel.child(row().justify_between().child(label("Appearance",13,t.foreground).font_semibold())
      .child(label("All layouts",11,t.muted))).child(buttons)
      .child(row().justify_between().child(label("Palette",13,t.foreground).font_semibold())
        .child(label(title(currentLayout()),11,t.muted)));
    for(let i=0;i<list.length;i+=2) {
      const pair=row().gap(7).flex_none().child(swatch(view,list[i],picked,t));
      pair.child(list[i+1]?swatch(view,list[i+1],picked,t):div().flex_1());
      scroll.child(pair);
    }
  }
  return panel.child(scroll).child(row().justify_between().flex_none()
    .child(label(view.lookError || (view.saving?"Saving...":view.page==="Colors"?"Picking a palette can switch modes.":""),11,view.lookError?t.blocked:t.muted))
    .when(!embedded,b=>b.child(button("native-look",label("Look settings",12,t.accent),()=>{close();run("app.settings",{section:"look"});}))));
}
