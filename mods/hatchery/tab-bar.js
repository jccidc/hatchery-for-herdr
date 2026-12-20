// Hatchery owns this strip. Herdr owns the terminals and layout blocks.
import {div,svg} from "gpui-kit";
import {h_flex} from "gpui-base";
import {layout,openOverlay,panes,run,settings,shared,setShared,spaces,theme,window,checking} from "herdr";
import {strip,menu,initMenu} from "./tab-ui.js";

export {initMenu};
export const tabMenu=view=>menu(view,sessionName);
export function tabMode(){
  const active=spaces().find(s=>s.active);
  return active&&shared("hatchery.tabs.v1."+active.id)?.mode||"Stacks";
}
function sessionName(tab,pane){
  const app=pane?.program;
  if(tab.named&&tab.name!==app?.name)return tab.name;
  const title=pane?.title?.trim().replace(/^\[ [!.] \] /,"");
  if(app?.agent&&title&&!/^(?:[~\/]|[A-Za-z]:[\\/])/.test(title)&&!title.includes("@")&&title!==pane.terminal)return title;
  return tab.named?tab.name:app?.name||pane?.name||"Terminal";
}
function block(root,id){
  if(root?.id===id)return root;
  for(const node of root?.children||[]){
    const match=block(node,id);
    if(match)return match;
  }
}
function showPanel(id){
  if(id)run("layout.select",{stack:"panel-body",child:id});
  run(id?"layout.show":"layout.hide",{id:"panel"});
}
function panels(view,root,space){
  const panel=block(root,"panel"),body=block(panel,"panel-body");
  if(!body)return [];
  const enabled=shared("workspace.panels")??["files","changes"];
  const choices=body.children.filter(n=>enabled.includes(n.id)&&["files","changes"].includes(n.id));
  let current=panel.hidden?null:body.active;
  const key="hatchery.panel.v1."+space?.id;
  if(space&&!checking()&&view.panelSpace!==space.id){
    if(view.panelSpace){
      const saved=shared(key);
      const next=choices.some(n=>n.id===saved)?saved:null;
      if(next!==current)showPanel(next);
      current=next;
    }else setShared(key,current||false);
    view.panelSpace=space.id;
  }
  return choices.map(({id})=>({id,selected:id===current,click:()=>{
    const next=current===id?null:id;
    if(space)setShared(key,next||false);
    showPanel(next);
  }}));
}
function wheel(view,e){
  if(e.delta_lines?.y){run(e.delta_lines.y>0?"tab.prev":"tab.next");return}
  const dy=e.delta?.y||0,now=Date.now();
  if(!dy)return;
  if(now-(view.scrollAt||0)>240||dy*view.distance<0)view.distance=0;
  view.scrollAt=now;
  view.distance=(view.distance||0)+dy;
  if(Math.abs(view.distance)>40&&now-(view.switched||0)>115){
    view.distance=0;view.switched=now;run(dy>0?"tab.prev":"tab.next");
  }
}
export function tabBar(view,cx){
  const current=spaces().find(s=>s.active),root=layout(),host=window(),t=theme();
  const side=block(root,"sidebar"),tools=panels(view,root,current);
  const width=(view.barWidth||900)/(settings().zoom||1);
  const left=side?.hidden&&host?.platform==="macos"&&!host.fullscreen?84:6;
  const size=width<480?22:30;
  const controls=host?.buttons?3:0;
  const free=width-left-10-(controls+1+Number(!!side?.hidden))*(size+3);
  const visible=free>205+tools.length*33?tools:[];
  const full=free>365+visible.length*83;
  const bar=h_flex().id("session-bar").size_full().items_center().gap(3).pl(left).pr(4).bg(t.chrome)
    .on_size_change(({width},c)=>{if(view.barWidth!==width){view.barWidth=width;c.notify()}})
    .on_window_mouse_move(e=>{if(e.pressed_button!=="left"){view.pressed=null;view.drop=null}})
    .on_mouse_up("left",()=>{view.pressed=null;view.drop=null})
    .on_scroll_wheel(e=>wheel(view,e));
  function button(id,label,content,click,w=size,selected=false){
    const b=h_flex().id("session-"+id).w(w).h(27).flex_none().items_center().justify_center()
      .rounded(5).cursor_pointer().text_size(12).text_color(selected?t.accent:t.foreground)
      .when(selected,x=>x.bg(t.selected)).hover(x=>x.bg(t.hover))
      .accessibility_label(label).tooltip(label).on_mouse_down("left",(_,c)=>c.stop_propagation())
      .on_click(click).child(content);
    bar.child(b);
  }
  if(side?.hidden)button("sidebar","Show sidebar","▥",()=>run("layout.show",{id:"sidebar"}));
  bar.child(strip(view,current,current?.tabs||[],panes(),sessionName,free-visible.length*(full?83:33),cx));
  button("add","New tab","＋",()=>openOverlay({mod:"new-menu",kind:"popup",width:250,height:512}));
  for(const panel of visible){
    const label=panel.id==="files"?"Files":"Changes";
    const box=h_flex().items_center().gap(5).child(svg(panel.id==="files"?"mods/files/file.svg":"mods/changes/changes.svg").size(14));
    if(full)box.child(div().child(label));
    button(panel.id,label,box,panel.click,full?80:30,panel.selected);
  }
  if(controls){
    button("min","Minimize","−",()=>run("window.minimize"));
    button("max",host.maximized?"Restore":"Maximize",host.maximized?"❐":"□",()=>run("window.maximize"));
    button("close","Close window","✕",()=>run("window.close"));
  }
  return bar;
}
