import {div,image,svg} from "gpui-kit";
import {h_flex,v_flex,InputState,Input} from "gpui-base";
import {agents,checking,hc,notify,settings,closeOverlay,knownAgents,openOverlay,panes,props,run,setShared,shared,spaces,theme} from "herdr";
import {assign,colors,dropZone,planDrop,empty,entries,fit,liveState,matchLaunch,modes,suggest,symbols,titleFor,toggle} from "./tab-model.js";


const row=()=>h_flex().items_center(), text=(s,c,n=12)=>div().text_size(n).text_color(c).truncate().child(s);
const key=id=>"hatchery.tabs.v1."+id;
const read=id=>shared(key(id))||empty();
const save=(space,state)=>{if(space&&!checking())setShared(key(space.id),state)};
const stop=(_,cx)=>cx.stop_propagation();
const hint=t=>[t.name,t.cwd,t.status].filter(Boolean).join("   /   ");
const popup=(space,page,id)=>openOverlay({mod:"hatchery",kind:"popup",width:365,height:448,props:{menu:"session-tabs",space:space.id,page,id}});
function describe(tabs,all,label){
  const pets=shared("hatchery.v1")?.pets||{}, roster=agents();
  return tabs.map(tab=>{
    const a=roster.find(x=>x.tab===tab.id&&x.pinned)||roster.find(x=>x.tab===tab.id);
    const p=all.find(x=>x.tab===tab.id&&x.program?.agent)||all.find(x=>x.tab===tab.id);
    const pet=pets[a?.address];
    return {...tab,name:label(tab,p),cwd:p?.cwd,program:p?.program,pinned:a?.pinned,pet};
  });
}
function badge(t,entry){
  if(entry.status==="working")return svg("mods/workspace-chrome/spinner.svg").size(11).flex_none().text_color(t.working).spin(900);
  if(entry.status==="blocked"||entry.status==="done")return text(entry.status==="blocked"?"!"+(entry.needs>1?entry.needs:""):"✓",t[entry.status],12).font_bold().flex_none();
  return div().size(0);
}
function symbol(d,t){
  const p=d.pet,g=d.program;
  if(p)return image("mods/hatchery/art/"+p.type+"-"+p.stage+(p.stage>=3?"-"+p.form:"")+".svg").size(20).flex_none();
  if(g?.icon)return (g.tint?svg(g.icon).text_color(t.muted):image(g.icon)).size(14).flex_none();
  return text(">_",t.muted,11);
}

// The tab bar owns the move. Closing its menu must not cancel a pending
// core acknowledgement. Only a local, single-terminal tab can be reattached.
const transferKey="hatchery.tabs.transfer.v1";
function moveProblem(source,tab){
  if(!source||source.machine)return "Only local spaces support moves.";
  if(source.tabs.length<2)return "Open another tab here first to keep this space.";
  const items=panes().filter(p=>p.tab===tab?.id);
  if(tab?.panes!==1||items.length!==1||!items[0].terminal)return "Only single-terminal tabs can move.";
  return "";
}
function requestMove(source,id,dest,group=null,create=null){
  if(shared(transferKey))return notify({title:"Another tab is moving."});
  const src=spaces().find(s=>s.id===source),target=spaces().find(s=>s.id===dest);
  const tab=src?.tabs.find(t=>t.id===id);
  const problem=moveProblem(src,tab);
  if(problem||!target||target.machine||source===dest||!tab){
    return notify({title:problem||"Destination unavailable.",level:"warning"});
  }
  const pane=panes().find(p=>p.tab===id);
  setShared(transferKey,{source,dest,id,group,create,terminal:pane.terminal,name:tab.named?tab.name:null,
    paneName:pane.name||null,stage:"start",since:Date.now()});
}
function finishMove(message,level="warning",terminal){
  setShared(transferKey,null);
  notify({title:message,level,...(terminal?{timeout:30000,body:"Click to bring the running terminal back.",action:{name:"terminal.keep",args:{terminal}}}:{})});
}
async function transferStep(m){
  const all=spaces(),src=all.find(s=>s.id===m.source),dest=all.find(s=>s.id===m.dest&&!s.machine);
  const pane=panes().find(p=>p.terminal===m.terminal);
  const home=all.find(s=>s.tabs.some(t=>t.id===pane?.tab));
  const expired=Date.now()-m.since>6000;
  const next=stage=>setShared(transferKey,{...m,stage,since:Date.now()});
  if(m.stage==="start"){
    const tab=src?.tabs.find(t=>t.id===m.id);
    if(expired||!dest||!tab||moveProblem(src,tab)||pane?.tab!==m.id)return finishMove("Tab changed. Move canceled.");
    const check=await hc(["get",m.terminal,"--json"]);
    const core=check.code?null:JSON.parse(check.stdout);
    if(core?.state!=="live"||core.labels?.["herdr.tab"]!==m.id||core.labels?.["herdr.space"]!==m.source||
       !spaces().some(s=>s.id===m.dest&&!s.machine)||moveProblem(spaces().find(s=>s.id===m.source),tab)||
       !panes().some(p=>p.terminal===m.terminal&&p.tab===m.id))return finishMove("Could not verify the running tab.");
    if(!Number.isFinite(core.created_ms))return finishMove("Could not verify terminal identity.");
    m.created=core.created_ms;
    next("parking");
    run("terminal.park",{terminal:m.terminal});
    return;
  }
  if(pane){
    if(home===src&&m.stage==="parking"&&!expired)return;
    if(!home||pane.tab!==m.id)return finishMove("Tab location changed. Check the session before moving again.");
    if(m.name)run("tab.rename",{id:m.id,name:m.name});
    if(m.paneName)run("pane.rename",{pane:pane.pane,name:m.paneName});
    if(home!==dest)return finishMove("Move canceled. Tab remains in "+home.name+".");
    const state=liveState(read(dest.id),dest.tabs);
    if(m.create&&!state.groups.some(g=>g.name.toLowerCase()===m.create.name.toLowerCase())){
      if(state.mode==="Stacks")state.groups=state.groups.map(g=>({...g,open:false}));
      state.groups.push(m.create);
    }
    const group=state.groups.find(g=>g.id===m.group);
    if(group){
      if(state.mode==="Stacks")state.groups=state.groups.map(g=>({...g,open:g.id===group.id}));
      else group.open=true;
      save(dest,assign(state,[m.id],group.id));
    }
    if(src)save(src,assign(read(src.id),[m.id],null));
    run("tab.select",{id:m.id});
    finishMove("Moved to "+dest.name+(group?" / "+group.name:m.group?" · project unavailable":""),m.group&&!group?"warning":"success");
    return;
  }
  if(m.stage==="attaching"&&!expired)return;
  if(m.stage==="restoring"&&!expired)return;
  const check=await hc(["get",m.terminal,"--json"]);
  const core=check.code?null:JSON.parse(check.stdout);
  if(!core)throw Error("Core unavailable");
  if(core.created_ms!==m.created||core.state!=="live")return finishMove("Session unavailable. Check "+m.terminal+".");
  if(core.labels?.["herdr.tab"]||core.labels?.["herdr.space"]){
    if(expired)finishMove("Check the location of "+m.terminal+" before moving again.");
    return;
  }
  // Relabel only after removal. A new tab ID would break the chat file shelf.
  const to=m.stage==="parking"&&dest&&spaces().some(s=>s.id===dest.id&&!s.machine)?dest:src;
  if(!to||m.stage==="restoring")return finishMove("Could not attach "+m.terminal+".","error",m.terminal);
  const res=await hc(["label",m.terminal,"herdr.space="+to.id,"herdr.tab="+m.id]);
  if(res.code&&to===src)throw Error("Restore failed");
  next(res.code?"recover":to===src?"restoring":"attaching");
}
function serviceMove(view,cx){
  if(checking()||view.moving||!shared(transferKey))return;
  view.moving=true;
  cx.timer.after(70,async ctx=>{
    const m=shared(transferKey);
    try{if(m)await transferStep(m)}
    catch{
      if(m?.stage==="start")finishMove("Tab verification failed. Move canceled.");
      else if(m&&m.stage!=="recover")setShared(transferKey,{...m,stage:"recover"});
      else finishMove("Check "+m?.terminal+".","error",m?.terminal);
    }finally{view.moving=false;serviceMove(view,ctx);ctx.notify()}
  });
}

export function strip(view,space,tabs,all,label,room,cx){
  const t=theme(),body=row().min_w(0).flex_1().h_full().overflow_hidden();
  serviceMove(view,cx);
  if(!space)return body;
  const state=liveState(read(space.id),tabs);
  const created=matchLaunch(state.pending,tabs,Date.now());
  if(created&&!checking()){
    const next=assign(state,[created],state.pending.group);
    delete next.pending;
    save(space,next);
    run("tab.rename",{id:created,name:""});
  }
  const data=describe(tabs,all,label);
  const shown=fit(entries(state,data),Math.max(0,room-82));
  const active=data.find(a=>a.active);
  const context=d=>popup(space,d.members?"group":"tab",d.id);
  function makeChip(d,width,first,last){
    const g=d.members?d:d.group;
    const activeColor=d.active?t.foreground:t.muted;
    const name=titleFor(d);
    const detail=d.members?[d.name,d.members.length+" tabs",d.working+" busy",d.needs+" waiting",...d.members.map(m=>m.name)].join("  ·  "):hint(d);
    const zone=e=>dropZone(state,view.pressed,d,e.bounds?.width?e.local_position.x/e.bounds.width:0.5);
    const over=view.drop?.id===d.id?view.drop.zone:null;
    const solid=d.members&&(d.open||d.active);
    const fill=solid?g.color:g?(d.active?g.color+"32":null):d.active?t.selected:t.chrome;
    const chip=row().id("project-"+d.id).h(g?28:29).w(width).flex_none().px(d.members?10:6).gap(5).cursor_pointer()
      .when(first,b=>b.rounded_l(6)).when(last,b=>b.rounded_r(6))
      .when(!!fill,b=>b.bg(fill))
      .hover(s=>s.bg(solid?g.color+"dd":g?g.color+"3a":t.hover))
      .when(over==="before",b=>b.border_l(3).border_color(t.accent))
      .when(over==="after",b=>b.border_r(3).border_color(t.accent))
      .when(over==="join",b=>b.border_1().border_color(d.color).bg(t.selected))
      .tooltip(detail+(d.members?(d.open?"  ·  Collapse":"  ·  Expand")+"  ·  Drag to reorder project":"")).accessibility_label(detail)
      .on_mouse_move((e,ctx)=>{
        if(!view.pressed||e.pressed_button!=="left")return;
        const next=zone(e);
        if(next!==over){view.drop=next?{id:d.id,zone:next}:null;ctx.notify()}
      })
      .on_hover((hovered,ctx)=>{
        if(!hovered&&view.drop?.id===d.id){view.drop=null;ctx.notify()}
      })
      .on_mouse_down("right",(_,ctx)=>{ctx.stop_propagation();context(d)})
      .on_mouse_down("left",(e,ctx)=>{
        ctx.stop_propagation();view.pressed=d.id;
        if(e.click_count===2&&!d.members){view.pressed=null;run("tab.rename",{id:d.id})}
      })
      .on_mouse_up("left",(e,ctx)=>{
        const from=view.pressed,side=zone(e);view.pressed=null;
        if(view.drop){view.drop=null;ctx.notify()}
        if(!from)return;
        if(from===d.id){
          if(d.members)save(space,toggle(state,d.id));
          else run("tab.select",{id:d.id});
          return;
        }
        const plan=planDrop(state,tabs,from,d.id,side);
        if(plan.state!==state)save(space,plan.state);
        for(const move of plan.moves)run("tab.move",move);
      });
    if(d.members){
      return chip.justify_center().child(text(name,solid?"#101625":settings().dark===false?t.foreground:g.color,12.5).min_w(0).font_semibold());
    }
    if(d.active||d.iconOnly||d.width>112)chip.child(symbol(d,t));
    if(!d.iconOnly)chip.child(text(name,activeColor,12.5).flex_1().min_w(0).font_medium()).child(badge(t,d));
    if(d.zoomed&&d.width>125)chip.child(svg("mods/pane/unzoom.svg").size(12).text_color(t.accent));
    if(!d.members&&d.active&&d.width>=112)chip.child(row().id("tab-close-"+d.id).size(16).flex_none().justify_center()
      .tooltip("Close tab").hover(s=>s.bg(t.raised)).rounded(4)
      .on_mouse_down("left",(_,ctx)=>{view.pressed=null;ctx.stop_propagation()})
      .on_click((_,ctx)=>{ctx.stop_propagation();run("tab.close",{id:d.id})})
      .child(svg("mods/pane/close.svg").size(11).text_color(t.muted)));
    return chip;
  }
  // One outline per project. Finish each row before attaching it to GPUI.
  for(let i=0;i<shown.length;){
    const d=shown[i],g=d.members?d:d.group;
    if(!g){
      body.child(makeChip(d,d.width-3,true,true)).child(div().w(3).flex_none());
      i++;
      continue;
    }
    const start=i++;
    while(i<shown.length&&shown[i].group?.id===g.id)i++;
    const frame=row().id("project-frame-"+g.id).h(30).flex_none().rounded(7).border_1().border_color(g.color+(g.current||g.active?"d0":"84"))
      .bg(g.color+"12").overflow_hidden();
    for(let j=start;j<i;j++){
      const divider=j>start&&!shown[j-1].members;
      if(divider)frame.child(div().w(1).h(15).flex_none().bg(g.color+"58"));
      frame.child(makeChip(shown[j],shown[j].width-(j===start?7:divider?1:0),j===start,j===i-1));
    }
    body.child(frame).child(div().w(5).flex_none());
  }
  const hiddenAlert=data.some(a=>a.status==="blocked"&&!shown.some(d=>d.id===a.id));
  body.child(row().id("project-all").flex_none().h(26).px(7).rounded(5).bg(t.raised).cursor_pointer()
    .hover(s=>s.bg(t.hover)).tooltip("Find any tab · "+(active?.name||space.name))
    .on_mouse_down("left",stop).on_click(()=>popup(space,"all"))
    .child(text((hiddenAlert?"! ":"")+"All "+data.length+" ▾",hiddenAlert?t.blocked:t.foreground)));
  return body;
}

export function initMenu(view,cx){
  const p=props()||{};
  view.spaceId=p.space||spaces().find(s=>s.active)?.id;
  view.page=p.page||"settings";view.target=p.id;
  view.focus=cx.focus_handle();view.focus.focus();
  view.input=InputState.new({value:""});
  view.input.on("change",(_,ctx)=>{view.query=view.input.value();ctx.notify()});
  view.input.on("submit",(_,ctx)=>{view.submit?.();if(view.error)ctx.notify()});
  if(view.page==="all")view.input.focus();
}
const dismiss=()=>closeOverlay(props().overlay);
export function menu(view,label){
  const t=theme(),space=spaces().find(s=>s.id===view.spaceId);
  if(!space)return text("Select a space to manage tabs.",t.muted);
  const tabs=describe(space.tabs,panes(),label),state=liveState(read(space.id),tabs);
  const tab=tabs.find(x=>x.id===view.target);
  const group=state.groups.find(g=>g.id===view.target||g.ids.includes(view.target));
  const list=v_flex().id("project-list-"+view.page).flex_1().min_h(0).overflow_y_scrollbar().gap(3);
  const action=(id,title,cb,color=t.foreground,tip=title)=>row().id(id).gap(6).rounded(6).h(29).px(8).flex_none()
    .cursor_pointer().tooltip(tip).hover(s=>s.bg(t.hover)).on_click(cb).child(text(title,color,12.5).min_w(0));
  const add=(...args)=>list.child(action(...args));
  const caption=s=>list.child(text(s,t.muted,11.5).pt(6).pb(3).px(7).flex_none());
  const go=(page,target,ctx)=>{view.page=page;view.target=target;view.error="";view.submit=null;view.focus.focus();ctx.notify()};
  const finish=next=>{save(space,next);dismiss()};
  const call=(cmd,args)=>{dismiss();run(cmd,args)};
  function edit(ids,current,name,ctx){
    go("edit",current?.id,ctx);
    view.moveTo=null;view.ids=ids;view.color=current?.color||colors[state.groups.length%colors.length];
    view.icon=current?.icon||symbols[0];
    view.query=current?.name||name||"";
    view.input.set_value(view.query);view.input.focus();
  }
  const field=()=>list.child(Input.new(view.input).h(34).flex_none().px(8).rounded(6).border_1()
    .border_color(t.accent).bg(t.background).text_color(t.foreground).text_size(13));
  function result(d){
    const g=state.groups.find(x=>x.ids.includes(d.id));
    list.child(row().id("result-"+d.id).h(31).px(6).gap(7).flex_none().rounded(5)
      .cursor_pointer().hover(s=>s.bg(t.hover)).tooltip(hint(d))
      .on_click(()=>call("tab.select",{id:d.id}))
      .on_mouse_down("right",(_,ctx)=>{ctx.stop_propagation();go("tab",d.id,ctx)})
      .child(symbol(d,t)).child(text(d.name,d.active?t.accent:t.foreground,12.5).flex_1().min_w(0))
      .when(!!g,b=>b.child(text(g.name,g.color,11).max_w(96)))
      .child(badge(t,d)).child(row().id("more-"+d.id).w(24).h(26).justify_center().rounded(4)
        .hover(s=>s.bg(t.selected)).on_mouse_down("left",stop)
        .on_click((_,ctx)=>{ctx.stop_propagation();go("tab",d.id,ctx)}).child(text("•••",t.muted,11))));
  }
  const page=view.page;
  let title="Session tabs";
  if(page==="all"){
    title="All tabs  ·  "+tabs.length;
    caption("Search by tab, project or folder");
    field();
    const found=tabs.filter(d=>[d.name,d.cwd,state.groups.find(g=>g.ids.includes(d.id))?.name]
      .join(" ").toLowerCase().includes((view.query||"").trim().toLowerCase()));
    view.submit=()=>{if(found[0])call("tab.select",{id:found[0].id})};
    if(!found.length)caption("No matching sessions");
    found.forEach(result);
  }else if(page==="tab"&&tab){
    title=tab.name;
    add("rename","Rename tab",()=>call("tab.rename",{id:tab.id}));
    add("new","New tab",()=>call("tab.new",{space:space.id,...(tab.cwd?{folder:tab.cwd}:{})}));
    const problem=moveProblem(space,tab);
    if(problem)caption(problem);
    else add("move-space","Move to space…",(_,ctx)=>go("spaces",tab.id,ctx),t.accent);
    caption("Add to project");
    add("create","+  New project",(_,ctx)=>edit([tab.id],null,"",ctx),t.accent);
    for(const g of state.groups){
      add("join-"+g.id,g.icon+"   "+g.name+(group===g?"   ✓":""),(_,ctx)=>{
        if(group===g)go("group",g.id,ctx);
        else finish(assign(state,[tab.id],g.id));
      },g.color);
    }
    if(group)add("leave","Remove from "+group.name,()=>finish(assign(state,[tab.id],null)));
    caption("Session");
    add("close","Close tab",()=>call("tab.close",{id:tab.id}),t.blocked);
  }else if(page==="spaces"&&tab){
    title="Move to space";
    caption(tab.name);
    const options=spaces().filter(s=>s.id!==space.id&&!s.machine);
    if(!options.length)caption("Create a second local space first.");
    for(const s of options)add("space-"+s.id,s.name+"    ›",(_,ctx)=>{
      view.dest=s.id;go("destination",tab.id,ctx);
    });
    add("back","‹  Back",(_,ctx)=>go("tab",tab.id,ctx),t.muted);
  }else if(page==="destination"&&tab){
    const dest=spaces().find(s=>s.id===view.dest&&!s.machine);
    title=dest?"Move to "+dest.name:"Space unavailable";
    if(dest){
      const projects=liveState(read(dest.id),dest.tabs).groups;
      caption("Choose a project for "+tab.name);
      for(const g of projects)add("move-"+g.id,g.icon+"   "+g.name,()=>{
        requestMove(space.id,tab.id,dest.id,g.id);dismiss();
      },g.color);
      add("move-new","+  New project…",(_,ctx)=>{
        edit([tab.id],null,"",ctx);
        view.moveTo=dest.id;view.color=colors[projects.length%colors.length];
      },t.accent);
      add("move-loose","Move without a project",()=>{requestMove(space.id,tab.id,dest.id);dismiss()});
    }
    add("back","‹  Spaces",(_,ctx)=>go("spaces",tab.id,ctx),t.muted);
  }else if(page==="edit"){
    const destination=spaces().find(s=>s.id===view.moveTo);
    const editing=destination?liveState(read(destination.id),destination.tabs):state;
    title=view.moveTo?"New project in "+(destination?.name||"closed space"):group?"Edit project":"New project";
    caption("Project name");field();
    for(const [key,options] of [["color",colors],["icon",symbols]]){
      caption(key==="icon"?"Icon":"Color");
      const line=row().gap(4).flex_none();
      for(const value of options){
        line.child(row().id(key+value).w(35).h(30).justify_center().rounded(6).cursor_pointer()
          .bg(view[key]===value?t.selected:t.background).border_1().border_color(view[key]===value?t.accent:t.border)
          .on_click((_,ctx)=>{view[key]=value;ctx.notify()})
          .child(text(key==="icon"?value:"●",key==="icon"?view.color:value,17)));
      }
      list.child(line);
    }
    view.submit=()=>{
      const name=view.input.value().trim(),id=group?.id||"g"+Date.now();
      if(!name||name.length>36||editing.groups.some(g=>g.id!==id&&g.name.toLowerCase()===name.toLowerCase())){
        view.error="Choose a unique name, 1–36 characters.";return;
      }
      const g={id,name,color:view.color,icon:view.icon,open:group?.open??true,ids:group?.ids||[]};
      if(view.moveTo){
        requestMove(space.id,view.ids[0],view.moveTo,id,g);dismiss();return;
      }
      const next={...state,groups:group?state.groups.map(x=>x.id===id?g:x):[...state.groups.map(x=>state.mode==="Stacks"?{...x,open:false}:x),g]};
      finish(group?next:assign(next,view.ids,id));
    };
    if(view.error)caption(view.error);
    add("save",view.moveTo?"Create project and move":"Save project",(_,ctx)=>{view.submit();if(view.error)ctx.notify()},t.accent);
    add("cancel","Cancel",dismiss,t.muted);
  }else if(page==="group"&&group){
    title=group.icon+"   "+group.name;
    const members=tabs.filter(d=>group.ids.includes(d.id));
    add("launch","+  New agent or terminal",(_,ctx)=>{
      view.programs=[];view.folder=members.find(d=>d.active)?.cwd||members.find(d=>d.cwd)?.cwd;
      go("launch",group.id,ctx);
      ctx.spawn(async ctx=>{
        try{view.programs=(await knownAgents({on:space.machine})).filter(a=>a.installed)}
        catch{view.error="Agent discovery unavailable."}
        ctx.notify();
      });
    },t.accent);
    add("edit-group","Edit name, color and icon",(_,ctx)=>edit(group.ids,group,null,ctx));
    add("fold",group.open?"Collapse project":"Expand project",()=>finish(toggle(state,group.id)));
    add("ungroup","Ungroup all  ·  keep tabs running",()=>finish(assign(state,group.ids,null)),t.muted);
    caption("Select a session or use ••• to move it");
    members.forEach(result);
  }else if(page==="launch"&&group){
    title="Start in "+group.name;
    const dirs=[...new Set(tabs.filter(d=>group.ids.includes(d.id)).map(d=>d.cwd).filter(Boolean))];
    caption("Working folder");
    for(const dir of dirs)add("dir-"+dir,(dir===view.folder?"✓  ":"    ")+dir,(_,ctx)=>{view.folder=dir;ctx.notify()},dir===view.folder?t.accent:t.foreground,dir);
    const launch=argv=>{
      const marker="Opening "+group.name+" · "+Date.now().toString(36);
      save(space,{...state,pending:{marker,until:Date.now()+15000,before:tabs.map(d=>d.id),group:group.id}});
      call("tab.new",{space:space.id,name:marker,...(view.folder?{folder:view.folder}:{}),...(argv?{argv}:{})});
    };
    if(!dirs.length)caption("Uses the space’s current folder.");
    caption("Start a new session");
    add("terminal","Terminal",()=>launch());
    for(const a of view.programs)add("start-"+a.key,a.name,()=>launch(a.run),t.accent);
    if(view.error)caption(view.error);
  }else{
    caption("Style for "+space.name);
    for(const [i,mode] of modes.entries()){
      add("mode-"+mode,(mode===state.mode?"✓   ":"     ")+mode+"    "+["Keep several groups open","Expand one project at a time","Pins, active tab and requests"][i],
        ()=>finish({...state,mode,groups:mode!=="Adaptive"?state.groups.map(g=>({...g,open:false})):state.groups}),mode===state.mode?t.accent:t.foreground);
    }
    caption("Projects  ·  right-click a tab to assign it");
    const cur=tabs.find(d=>d.active);
    if(cur)add("new-group","+  New project from current tab",(_,ctx)=>edit([cur.id],null,"",ctx),t.accent);
    for(const g of state.groups)add(g.id,g.icon+"   "+g.name+"     "+g.ids.length,(_,ctx)=>go("group",g.id,ctx),g.color);
    const ideas=suggest(tabs,state.groups);
    if(ideas.length)caption("Suggested from matching folders");
    for(const g of ideas)add("suggest-"+g.dir,"+  "+g.name+"   ·   "+g.ids.length+" tabs",(_,ctx)=>edit(g.ids,null,g.name.slice(0,36),ctx),t.accent,g.dir);
    if(state.groups.length){caption("Drag tabs or project headers to reorder.");caption("Drop a tab on a header’s center to join.");}
  }
  return v_flex().id("private-tabs-panel").track_focus(view.focus).size_full().p(10).gap(6).bg(t.popover)
    .on_key_down((e,ctx)=>{if(e.key==="escape"){ctx.stop_propagation();dismiss()}})
    .child(row().gap(5).flex_none().child(text(title,t.foreground,15).min_w(0).flex_1().font_semibold())
      .when(page!=="settings",b=>b.child(action("settings","Tabs",(_,ctx)=>go("settings",null,ctx),t.accent)))
      .child(action("dismiss","×",dismiss,t.muted,"Close")))
    .child(list);
}
