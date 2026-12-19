import {div,svg} from "gpui-kit";
import {agents,spaces,layoutOptions,theme,run,settings} from "herdr";
import {row,col,asset,label,button,open,close} from "./ui.js";
import {current,publish} from "./store.js";

export const views=["Chips","List","Tree","Groups"];
export const viewOf=p=>views.includes(p.spaceView)?p.spaceView:"Chips";
const colors=["#ffb174","#76d7eb","#8bce9b","#ccabff","#ff9bae","#f4d26d","#91bfff"];
const hierarchical=mode=>mode==="Tree"||mode==="Groups";
const visibleTabs=s=>(s.tabs||[]).filter(tab=>!tab.settled||tab.active||tab.status==="blocked");
const expanded=(s,p)=>p.openBranches?.[s.id]??s.active;
export function wantedHeight(all,p,height){
  const selected=viewOf(p);
  const extra=hierarchical(selected)?all.reduce((n,s)=>n+(expanded(s,p)?visibleTabs(s).length*25:0),0):0;
  const full=38+(selected==="Chips"?Math.ceil(all.length/2)*36:all.length*33)+extra;
  return Math.max(90,Math.min(full,Math.floor(height*.34)));
}
export function chooseView(mode){
  if(!views.includes(mode))return;
  const state=current();
  state.prefs.spaceView=mode;
  publish(state);
  run("layout.resize",{id:"spaces",px:wantedHeight(spaces(),state.prefs,globalThis.window.viewport_size().height/(settings().zoom||1))});
}
export function spaceChoices(){
  const t=theme(),mode=viewOf(current().prefs),items=col().size_full().bg(t.popover).p(6).gap(4);
  for(const [i,name] of views.entries()){
    items.child(button("mode-"+name,row().flex_1().gap(10)
      .child(col().flex_1().gap(2).child(label(name,13,t.foreground).font_semibold())
        .child(label(["Two spaces per row","Names, branches and counts","Expand spaces to visit tabs","Color-coded project groups"][i],11,t.muted)))
      .child(label(name===mode?"\u2713":"",15,t.accent)),()=>{close();chooseView(name);})
      .h(48).when(name===mode,b=>b.bg(t.selected)));
  }
  return items;
}
function changeBranch(id){
  const state=current(),s=spaces().find(item=>item.id===id);
  if(!s)return;
  state.prefs.openBranches={...state.prefs.openBranches,[id]:!expanded(s,state.prefs)};
  publish(state);
  run("layout.resize",{id:"spaces",px:wantedHeight(spaces(),state.prefs,globalThis.window.viewport_size().height/(settings().zoom||1))});
}
function go(id,tab){
  const s=spaces().find(item=>item.id===id);
  if(!s||tab&&!s.tabs?.some(item=>item.id===tab))return;
  if(!s.active)run("space.select",{id});
  if(tab)run("tab.select",{id:tab});
}
export function spacePanel(view,prefs,all=spaces(),people=agents()){
  const t=theme(),mode=viewOf(prefs),rail=view.width<150,grid=mode==="Chips"&&!rail;
  const tree=!rail&&hierarchical(mode),groups=!rail&&mode==="Groups",letters=layoutOptions().space_marks==="letter";
  const counts=new Map();
  for(const a of people)counts.set(a.space,(counts.get(a.space)||0)+1);
  const body=col().id("space-scroll").gap(4).flex_1().min_h(0).overflow_y_scrollbar();
  const panel=col().id("space-root").size_full().px(rail?2:7).bg(t.chrome)
    .on_size_change((v,cx)=>{if(v.width!==view.width){view.width=v.width;cx.notify();}})
    .child(row().h(32).flex_none().gap(5).justify_center()
      .when(!rail,r=>r.child(label("Spaces",12,t.muted).flex_1())
        .child(button("space-modes",row().gap(5).child(label(mode,11,t.foreground))
          .child(svg(asset("collapse")).size(11).text_color(t.muted)),()=>open("space-modes",232,222))
          .h(22).bg(t.raised).tooltip("Chips, List, Tree or Groups")))
      .child(button("add-space",label("+",17,t.muted),()=>run("space.new")).tooltip("New space")));
  let pair;
  for(const [i,s] of all.entries()){
    const active=s.active,mark=s.status==="blocked"?"!":s.status==="working"?"\u25cf":"";
    const title=s.name||"Space "+s.index,ink=active?t.accent:t.foreground;
    const accent=[t.accent,t.done,t.blocked,t.muted][i%4],letter=Array.from(title)[0].toUpperCase();
    const icon=letters||rail?label(letter,13,accent).font_bold():div().size(7).rounded_full().bg(accent);
    const color=prefs.spaceColors?.[s.id]||colors[i%colors.length];
    const item=row().id("space-"+s.id).h(grid?32:29).gap(6).rounded(6).px(rail?1:7)
      .cursor_pointer().bg(active?t.selected:grid?t.raised:t.chrome).hover(el=>el.bg(t.hover))
      .tooltip([title,s.machine,s.branch].filter(Boolean).join(" / ")+"  |  Right-click to rename")
      .on_mouse_down("right",(_e,cx)=>{cx.stop_propagation();run("space.rename",{id:s.id});})
      .on_click(()=>go(s.id))
      .when(tree,r=>r.child(button("branch-"+s.id,svg(asset(expanded(s,prefs)?"collapse":"expand")).size(12).text_color(t.muted),
        (_e,cx)=>{cx.stop_propagation();changeBranch(s.id);}).px(2).w(18).tooltip("Toggle tabs")))
      .when(rail,r=>r.justify_center())
      .when(rail||letters||!/^[^\x00-\x7f]/.test(title),r=>r.child(icon))
      .when(!rail,r=>r.child(label(title,12,ink).min_w(0).flex_1())
        .when(!grid&&!!s.branch,b=>b.child(label(s.branch,11,t.dim).max_w(85)))
        .when(!!mark,b=>b.child(label(mark,11,s.status==="blocked"?t.blocked:t.accent)))
        .child(label(counts.get(s.id)||0,11,t.muted)));
    if(groups){
      const dark="#141825";
      body.child(row().id("group-"+s.id).h(30).px(6).rounded(7).flex_none().gap(5).bg(color)
        .cursor_pointer().on_click(()=>go(s.id)).tooltip(title+" · Right-click to rename")
        .on_mouse_down("right",(_e,cx)=>{cx.stop_propagation();run("space.rename",{id:s.id});})
        .child(label(title,13,dark).font_bold().min_w(0).flex_1())
        .child(label(mark||counts.get(s.id)||0,12,dark).font_semibold())
        .child(button("tint-"+s.id,label("•••",12,dark),(_e,cx)=>{
          cx.stop_propagation();view.tint=view.tint===s.id?null:s.id;cx.notify();
        }).px(4).tooltip("Choose group color").hover(b=>b.bg("#ffffff40")))
        .child(button("branch-"+s.id,svg(asset(expanded(s,prefs)?"collapse":"expand")).size(13).text_color(dark),
          (_e,cx)=>{cx.stop_propagation();changeBranch(s.id);}).px(4).hover(b=>b.bg("#ffffff40")).tooltip("Toggle tabs")));
      if(view.tint===s.id)body.child(row().gap(3).flex_none().justify_center().children(colors.map((c,j)=>
        button("color-"+s.id+"-"+j,div().size(15).bg(c).rounded_full(),(_e,cx)=>{
          const state=current();state.prefs.spaceColors={...state.prefs.spaceColors,[s.id]:c};
          publish(state);view.tint=null;cx.notify();
        }).px(2))));
    }else if(grid){
      if(i%2===0)pair=row().gap(5).flex_none();
      pair.child(item.flex_1().min_w(0));
      if(i%2===0&&i===all.length-1)pair.child(div().flex_1());
      if(i%2===1||i===all.length-1)body.child(pair);
    }else body.child(item.flex_none());
    if(tree&&expanded(s,prefs))for(const [j,tab] of visibleTabs(s).entries()){
      const name=tab.named?tab.name:people.find(a=>a.tab===tab.id)?.title||tab.name;
      const agent=people.find(a=>a.tab===tab.id);
      const tint=prefs.chatColors?.[agent?.address]||colors[(i+j+1)%colors.length];
      body.child(row().id("leaf-"+tab.id).ml(groups?8:22).h(21).flex_none().gap(7).px(6)
        .border_l(2).border_color(groups?color:tab.active?t.accent:t.border).cursor_pointer().hover(el=>el.bg(t.hover))
        .on_click(()=>go(s.id,tab.id)).tooltip(name)
        .when(groups,r=>r.child(div().size(8).rounded(2).bg(tint).flex_none()))
        .child(label(name,12,tab.active?ink:t.muted).min_w(0).flex_1())
        .when(groups&&!!s.branch,r=>r.child(label(s.branch,11,t.dim).max_w(74)))
        .child(label(({blocked:"Need you",working:"Busy",done:"Done"})[tab.status]||"",11,t[tab.status]||t.muted)));
    }
  }
  return panel.child(body);
}
