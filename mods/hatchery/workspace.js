import {div,image,svg} from "gpui-kit";
import {run,theme,spaces,window as hostWindow,shared} from "herdr";
import {asset,row,col,label,button,close,prop,sprite,spotKey,groups,onLightSurface} from "./ui.js";
import {current,publish} from "./store.js";
import {tabName,thoughtLocation,thoughtLocations,egg} from "./rules.js";
import {chooseView,views} from "./spaces.js";
import {setThoughts,selectProvider,providers} from "./thoughts.js";
import {presets,presetCards,switchButton,setup,applyPreset,base,options,draftLocation,locationPicker} from "./onboarding.js";
import {lookPanel,loadLook} from "./appearance.js";
import {rowPanel} from "./rows.js";
import {bindPlayer,player} from "./music.js";
import {feedOn,setFeed} from "./inbox.js";
import {beginPlacement,placementEditor} from "./placement.js";
import {climates} from "./vale.js";
import {scenery,festivals} from "./festival.js";
import {townStyle,backdrop} from "./map.js";
import {waiting,version,delivery} from "./updates.js";

const sections=[
  ["display","Display & layout","Choose where pet messages appear and arrange your workspace."],
  ["agents","Agents & spaces","Organize your chats and choose which workspace tools stay visible."],
  ["pets","Companions","Choose how your residents and Lantern Vale fit into your day."],
  ["sound","Sound & motion","Control animation, sound effects and quiet hours."],
  ["care","Care & messages","Manage food, water and local reminders."],
  ["spark","AI thoughts","Choose whether to connect a provider for contextual messages."]
];
const night={bg:"#1b1020",rail:"#261526",surface:"#321e30",button:"#422737",line:"#674052",edge:"#a56b5d",
  ink:"#ffecd0",hint:"#d4b9bb",gold:"#ffc986",active:"#1e4246",teal:"#5ee7e2",hover:"#523247",track:"#594452"};
const day={bg:"#fff8eb",rail:"#f5e8d6",surface:"#fffdf7",button:"#f1dfcb",line:"#dcc3b2",edge:"#ab7150",
  ink:"#372339",hint:"#6d5262",gold:"#8a451c",active:"#d6efeb",teal:"#00655f",hover:"#ebd4bc",track:"#89737b"};
const icon=(name,size,color)=>svg(asset("ws-"+name)).size(size).text_color(color).flex_none();
const title=(text,size,color)=>label(text,size,color).font_family("Georgia").font_bold().flex_none();
const gap=()=>div().flex_1();
const rule=c=>div().h(1).flex_none().bg(c.line);
const hint=(text,c)=>div().text_color(c.hint).text_size(13).line_height(1.35).whitespace_normal().flex_none().child(text);
const chip=(c,id,text,fn,active=false)=>button(id,label(text,13,active?c.teal:c.ink).font_medium(),fn)
  .border(1).border_color(active?c.teal:c.line).bg(active?c.active:c.button).h(32).px(10)
  .hover(b=>b.bg(active?c.active:c.hover));
const defaults={workspaceMotion:"Smart",festivalMode:"Automatic",festival:"Christmas",weather:"Auto",effects:true,spaceView:"Chips",
  meters:true,media:true,companions:true};
const hours=Array.from({length:24},(_,i)=>i);
const hour=x=>String(x).padStart(2,"0")+":00";

function change(key,next){
  const s=current();
  if(key==="spaceView")return chooseView(next);
  if(key==="meters"||key==="media")run(next?"layout.show":"layout.hide",{id:key==="meters"?"ram":"spotify-status"});
  if(key==="companions"&&!next){
    run("layout.hide",{id:"vale"});
    if(s.prefs.thoughts)setThoughts(s,false);
  }
  if(key==="thoughts")setThoughts(s,next);
  else s.prefs[key]=next;
  publish(s);
}

function locationCard(c,mode,selected,compact,choose){
  const active=mode===selected,stroke=active?c.teal:c.edge;
  const card=col().id("location-"+mode).flex_1().min_w(0).items_center().justify_center().gap(9)
    .rounded(10).border(active?2:1).border_color(stroke).bg(active?c.active:c.surface)
    .cursor_pointer().hover(el=>el.bg(active?c.active:c.hover)).on_click((_e,cx)=>choose(mode,cx));
  if(!compact){
    const screen=row().w(104).h(56).rounded(5).overflow_hidden().border(1).border_color(active?c.teal:c.hint);
    if(mode==="Sidebar"||mode==="Both"){
      const rail=col().h_full().w(34).gap(5).p(6).bg(c.teal+"20").border_r(1).border_color(stroke);
      for(let i=0;i<4;i++)rail.child(div().h(i?4:7).rounded(1).bg(c.teal+(i?"68":"ad")));
      screen.child(rail);
    }
    if(mode==="Terminal"||mode==="Both")screen.child(label(">_",15,c.hint).font_family("Consolas").ml(8).mb(24));
    card.child(screen);
  }
  return card.h(compact?40:116).child(row().gap(compact?4:9)
    .child(row().size(16).flex_none().rounded_full().justify_center().border(1).border_color(active?c.teal:c.hint)
      .when(active,b=>b.child(div().size(10).rounded_full().bg(c.teal))))
    .child(label(mode,compact?12:14,c.ink).font_medium()));
}

const toolsList=["Colors","Layouts","Rows","Town"];
const descriptions={
  Colors:"Choose your Herdr appearance and palette. Changes apply immediately.",
  Layouts:"Review installed layouts. Switching layouts replaces this workspace.",
  Rows:"Customize the agent list. Changes apply immediately.",
  Town:"Select the artwork for Lantern Vale. Changes apply immediately.",
  Presets:"Customize a preset, then apply it. Back discards your edits.",
  Spotify:"Manage playback and pinned playlists.",
  Updates:"Check for new versions and manage automatic checks.",
  "Size & position":"Adjust your message cards, then save their positions."
};
function leaveEditor(view){
  view.editor?.timer?.cancel();
  view.editor=null;view.placement=null;view.picker=null;
}
function edit(view,page,choice){
  return (_e,cx)=>{
    leaveEditor(view);
    const editor=view.editor={page:page==="Layouts"?"Layout":page,name:page};
    if(page==="Colors")cx.spawn(ctx=>loadLook(editor,ctx));
    if(page==="Presets"){
      setup(editor,current().prefs);
      if(choice!==undefined)editor.choice=choice;
    }
    if(page==="Spotify"){
      editor.o={menu:"music"};
      editor.timer=bindPlayer(editor,cx);
    }
    cx.notify();
  };
}
function toolButtons(view,c,compact){
  const links=row().gap(compact?4:10).flex_none();
  for(const name of toolsList){
    const active=view.editor?.name===name;
    links.child(button("workspace-"+name,row().gap(8)
      .when(!compact,b=>b.child(icon(name.toLowerCase(),19,c.gold))).child(label(name,compact?12:14,active?c.teal:c.ink).font_medium()),
      edit(view,name)).flex_1().min_w(0).px(2).h(40).bg(active?c.active:c.button).border(1).border_color(active?c.teal:c.edge)
      .hover(b=>b.bg(active?c.active:c.hover)));
  }
  return links;
}
function presetEditor(view,c,width){
  const editor=view.editor,i=editor.choice,d=editor.drafts[i];
  const body=col().id("customize-preset").min_h(0).flex_1().overflow_y_scrollbar().gap(10);
  body.child(presetCards(c,width,i,j=>(_e,cx)=>{editor.choice=j;cx.notify();}))
    .child(title(presets[i][0],20,c.ink)).child(hint(presets[i][2],c));
  for(const [key,text] of options){
    body.child(row().h(40).flex_none().border_b(1).border_color(c.line).child(label(text,15,c.ink)).child(gap())
      .child(switchButton(c,"toggle-"+key,text,d[key],(_e,cx)=>{
        d[key]=!d[key];
        if(key==="thoughts")d.location=draftLocation(d,i);
        cx.notify();
      })));
  }
  body.child(title("Display location",17,c.ink)).child(locationPicker(draftLocation(d,i),(mode,cx)=>{
    d.location=mode;d.thoughts=mode!=="Off";cx.notify();
  },width,{accent:c.teal,background:c.bg,foreground:c.ink,raised:c.button,hover:c.hover}))
    .child(hint("Pet thoughts include local messages. Connecting an AI provider is separate.",c));
  return col().size_full().gap(10).child(body).child(row().flex_none().gap(8)
    .child(chip(c,"reset-preset","Reset preset",(_e,cx)=>{editor.drafts[i]=base(i);cx.notify();}))
    .child(gap()).child(chip(c,"apply-preset","Apply preset",(_e,cx)=>{
      applyPreset(editor,true);leaveEditor(view);cx.notify();
    },true)));
}
function editorPanel(view,state,c,width,choose){
  const editor=view.editor;
  const t={...theme(),background:c.bg,chrome:c.bg,popover:c.bg,foreground:c.ink,accent:c.teal,
    muted:c.hint,dim:c.hint,raised:c.surface,border:c.line,hover:c.hover,selected:c.active};
  if(view.placement)return col().size_full().gap(10)
    .child(locationPicker(view.placement.mode,(mode,cx)=>{view.placement.mode=mode;cx.notify();},width,t))
    .child(placementEditor(view,state,choose,width));
  if(editor.name==="Presets")return presetEditor(view,c,width);
  if(editor.name==="Updates")return delivery(true);
  if(editor.name==="Spotify")return player(editor,state.prefs,t);
  return col().size_full().gap(10).child(toolButtons(view,c,width<515))
    .child(col().flex_1().min_h(0).child(editor.name==="Rows"?rowPanel(editor,t):lookPanel(editor,t,width)));
}

function display(view,state,c,width,choose){
  const selected=thoughtLocation(state.prefs),small=width<515;
  const modes=row().gap(small?5:10).flex_none();
  for(const mode of thoughtLocations)modes.child(locationCard(c,mode,selected,small,choose));
  const position={Sidebar:shared(spotKey)?.bottom?"Below the agent list":"Below the agent filters",
    Terminal:"Over the terminal",Both:"In the sidebar and over the terminal",Off:"Pet messages are off"};
  const place=row().gap(7).h(37).flex_none().child(label(position[selected],12,c.hint).flex_1().min_w(0));
  if(selected!=="Off")place.child(chip(c,"edit-placement", "Size & position",(_e,cx)=>{
    view.picker=null;beginPlacement(view,current(),selected);cx.notify();
  }).child(icon("resize",16,c.gold)).gap(9));
  return col().gap(12).flex_none().child(title("Display location",20,c.ink)).child(modes).child(place)
    .child(rule(c)).child(row().h(32).child(title("Workspace presets",20,c.ink)).child(gap())
      .child(button("workspace-presets",label("Customize",12,c.teal),edit(view,"Presets")).hover(b=>b.bg(c.hover))))
    .child(presetCards(c,width,state.prefs.preset,i=>edit(view,"Presets",i))).child(div().h(6)).child(rule(c));
}

function settingsList(view,state,c,section,width,choose){
  const p={...defaults,...state.prefs},compact=width<515;
  const body=col().flex_none().gap(1);
  const heading=text=>body.child(title(text,19,c.ink).mt(14).mb(8));
  const explain=text=>body.child(hint(text,c).mt(7).mb(12));
  const line=(text,symbol)=>row().gap(12).h(compact?43:50).flex_none().border_b(1).border_color(c.line)
    .when(!!symbol&&!compact,b=>b.child(icon(symbol,20,c.gold)))
    .child(label(text,compact?13:15,c.ink).flex_1().min_w(0).tooltip(text));
  const toggle=(key,text,symbol)=>{
    const on=!!p[key];
    body.child(line(text,symbol).child(switchButton(c,key+"+",text,on,()=>{view.picker=null;change(key,!on);})));
  };
  const select=(key,text,values,format=String,symbol)=>{
    const expanded=view.picker===key;
    body.child(line(text,symbol).child(chip(c,"pick-"+key,format(p[key]),(_e,cx)=>{
      view.picker=expanded?null:key;cx.notify();
    },expanded).w(compact?120:178).child(gap()).child(icon("down",16,expanded?c.teal:c.gold))));
    if(!expanded)return;
    const options=row().flex_none().flex_wrap().gap(6).p(10).rounded(7).bg(c.surface);
    for(const value of values)options.child(chip(c,"choose-"+key+"-"+value,format(value),(_e,cx)=>{
      view.picker=null;change(key,value);cx.notify();
    },p[key]===value));
    body.child(options);
  };
  if(section==="display")body.child(display(view,state,c,width,choose));
  if(section==="display"||section==="agents"){
    select("spaceView","Spaces",views,String,"spaces");
    select("group","Group agents by",["Timeline","Status","Space","Program","None"],String,"layers");
    select("sort","Sort agents by",["Recent","Name"],String,"sort");
    toggle("hideType","Hide agent type","hide");
    body.child(toolButtons(view,c,compact).mt(22));
  }
  if(section==="agents"||section==="spark"){
    body.child(line("Thoughts & files").mt(12)
      .child(chip(c,"workspace-inbox","Show panel",()=>run("layout.show",{id:"thoughts"}))));
  }
  if(section==="agents"){
    heading("System and music");
    toggle("meters","System meters");
    explain("Show CPU and memory usage in the sidebar, plus commit where available.");
    if(["windows","macos","linux"].includes(hostWindow()?.platform)){
      toggle("media","Spotify strip");
      explain("Connect Spotify Desktop to see the current track and control playback.");
      body.child(chip(c,"open-player","Open Spotify player",edit(view,"Spotify")));
    }
  }
  if(section==="pets"){
    toggle("companions","Pet companions");
    explain("Switch off to hide pets and pause progression. Your collection stays saved. AI thoughts switch off too.");
    if(p.companions){
      const town=row().gap(6).flex_none().mb(16);
      for(const [name,id] of [["Dock town","dock"],["Float","float"],["Hide town","hide-town"]])
        town.child(chip(c,"workspace-"+id,name,()=>run("hatchery."+id)).flex_1().px(3));
      body.child(town);
      explain("Float moves the town out of the dock. Close Workspace to drag it by the sky.");
    }
    select("festivalMode","Festivals",["Automatic","Custom","Off"]);
    if(p.festivalMode==="Custom")select("festival","Season",festivals);
    select("weather","Town weather",climates);
    toggle("show","Hatch and evolution shows");
  }
  if(section==="sound"){
    heading("Animation");
    toggle("reduced","Reduce motion");
    if(!p.reduced){
      const motion=line("Dock and sidebar motion");
      for(const mode of ["Smart","Always"])motion.child(chip(c,"motion-"+mode,mode,()=>change("workspaceMotion",mode),
        mode===p.workspaceMotion).px(compact?5:12));
      body.child(motion);
      explain("Smart pauses after 25 seconds. Hover or a chat status change wakes the animation. Always keeps it running.");
    }else explain("Reduce motion stops continuous animation and skips hatch effects.");
    heading("Sound");
    toggle("mute","Mute Hatchery sounds");
    toggle("effects","Care and page sounds");
    select("volume","Sound volume",Array.from({length:11},(_,i)=>i*10),v=>v+"%");
    heading("Quiet hours");
    toggle("quiet","Quiet hours");
    select("start","Start at",hours,hour);
    select("end","End at",hours,hour);
    explain("Quiet hours pause automatic shows, sounds, barks and thoughts. Matching times pause them all day. Progress continues.");
  }
  if(section==="care"){
    toggle("petCare","Pet care (feeding and water)");
    explain("Switch off to pause hunger, thirst and reminders. Work still earns XP and treats.");
    select("bark",p.localThoughts?"Local pet thoughts":"Task barks",[0,10,15,20],v=>v?v+" min":"Off");
    explain("Choose where messages appear in Display & layout. Each pet has its own volume in Collection.");
  }
  if(section==="spark"){
    const provider=line("Thought provider");
    for(const [id,name] of Object.entries(providers))provider.child(chip(c,"provider-"+id,name,()=>{
      const latest=current();if(selectProvider(latest,id))publish(latest);
    },id===p.thoughtProvider));
    body.child(provider);
    explain("Switching providers turns AI thoughts off. Turn them back on to use the new provider.");
    toggle("thoughts","AI pet thoughts");
    explain("When enabled, an active pet sends up to 40 terminal lines to "+providers[p.thoughtProvider]+" every 15 to 20 minutes.");
    heading("Thought history");
    explain("Save up to 1,000 thoughts for 24 hours in Herdr’s shared storage. Other local mods can read chat titles and AI replies.");
    const on=feedOn();
    body.child(chip(c,"toggle-history",on?"Turn off and clear history":"Start history",(_e,cx)=>{setFeed(!on);cx.notify();}));
  }
  return body;
}


// Show a bounded, static slice of the village. No second animation loop or timers.
function previewPanel(view,state,list,c,width,height){
  const tab=view.sampleTab||"Agents",p=state.prefs,cinema=townStyle(p)==="Cinematic";
  const h=Math.min(242,Math.max(104,Math.floor(height*.36))),w=Math.round(h*(cinema?3:1664/280));
  const hour=new Date().getHours(),event=scenery(p,Date.now());
  const scenic=div().relative().w_full().h(h).flex_none().overflow_hidden()
    .child(image(backdrop(false,hour>=19||hour<7,event,cinema)).absolute().w(w).h(h).left((width-22-w)/2).top(0));
  const shell=col().w(width).h(height).flex_none().rounded(15).border(1).border_color(c.edge).bg(c.surface).p(10).gap(9);
  const pane=col().flex_1().min_h(0).rounded(9).border(1).border_color(c.line).overflow_hidden().bg(c.bg);
  const tabs=row().gap(5).px(7).h(37).mt(6).flex_none();
  for(const name of ["Agents","Spaces","Updates"])tabs.child(chip(c,"preview-"+name,
    name==="Agents"?name+" "+list.length:name,(_e,cx)=>{view.sampleTab=name;cx.notify();},name===tab).flex_1().min_w(0).px(2));
  const body=col().id("sample-"+tab).min_h(0).flex_1().overflow_y_scrollbar().px(8).py(7).gap(5);
  if(tab==="Agents"){
    if(!list.length)body.child(hint("Start a chat to see your agents here.",c));
    for(const [name,items] of groups(list,p)){
      if(name)body.child(label(name,12,c.hint).font_semibold().flex_none());
      for(const a of items){
        const status={working:"Working",blocked:"Needs you",idle:"Idle",done:"Done"}[a.status]||"Idle";
        const color={working:"#62ce92",blocked:"#ffb657",done:"#86adff"}[a.status]||c.hint;
        const detail=status+(!p.hideType&&a.program?.name?"   ·   "+a.program.name:"");
        body.child(row().id("sample-agent-"+a.address).h(49).flex_none().gap(9).px(9).bg(c.rail).rounded(7)
          .cursor_pointer().hover(b=>b.bg(c.hover)).tooltip("Open "+tabName(a)).on_click(()=>{
            close();run("agent.focus",{terminal:a.address});
          }).when(p.companions!==false,b=>b.child(sprite(state.pets[a.address]||egg(a.address),34)))
          .child(col().flex_1().min_w(0).gap(2).child(label(tabName(a),13,c.ink).font_semibold())
            .child(row().gap(6).child(div().size(8).flex_none().rounded_full().bg(color))
              .child(label(detail,11,c.hint).flex_1().min_w(0)))));
      }
    }
  }else if(tab==="Spaces"){
    const all=spaces(),chips=(p.spaceView||"Chips")==="Chips";
    if(!all.length)body.child(hint("No spaces yet.",c));
    const columns=chips?2:1;
    for(let i=0;i<all.length;i+=columns){
      const line=row().gap(5).flex_none();
      for(const s of all.slice(i,i+columns)){
        line.child(chip(c,"sample-space-"+s.id,s.name,()=>{close();run("space.select",{id:s.id});},s.active)
          .min_w(0).flex_1().px(6).tooltip(s.name));
      }
      body.child(line);
      if(!chips&&p.spaceView!=="List")for(const a of list.filter(a=>a.space===all[i].id))
        body.child(label(tabName(a),12,c.hint).pl(12).flex_none());
    }
  }else{
    body.child(title("Village post",17,c.ink).mt(6)).child(hint("Installed   ·   "+version,c))
      .child(chip(c,"workspace-updates",waiting()?"Review available update":"Manage updates",edit(view,"Updates")));
  }
  const bar=row().h(40).flex_none().px(10).gap(8).child(prop("love",17)).child(title("Lantern Vale",15,c.ink))
    .child(gap()).child(button("preview-post",icon("bell",17,waiting()?c.teal:c.gold),edit(view,"Updates"))
      .tooltip("Village post and updates"));
  pane.child(bar);
  if(p.companions!==false)pane.child(scenic);
  pane.child(tabs).child(body);
  return shell.child(row().gap(9).h(30).flex_none().pl(5).child(icon("eye",20,c.gold)).child(title("Preview",17,c.ink))).child(pane);
}

export function workspace(view,state,list,choose,go){
  const c=onLightSurface()?day:night;
  const width=view.o?.width||960,height=view.o?.height||760;
  const split=width>=1030&&!view.placement,side=width>=806,small=width<600;
  const selected=view.section||"display";
  const [key,sectionName,summary]=sections.find(s=>s[0]===selected)||sections[0];
  const editor=view.placement?"Size & position":view.editor?.name;
  const name=editor||sectionName,description=descriptions[editor]||summary;
  const railWidth=side?Math.min(230,Math.floor(width*.205)):0,pad=small?12:width<1100?18:28;
  const previewWidth=split?Math.floor(width*.245):0;
  const inner=width-railWidth-pad*2-4,center=inner-(split?previewWidth+pad:0);
  const shell=row().size_full().rounded(16).overflow_hidden().bg(c.bg).border(1).border_color(c.edge);
  const nav=side?col().w(railWidth).h_full().flex_none().gap(5).bg(c.rail).border_r(1).border_color(c.line):
    row().flex_none().gap(4).flex_wrap();
  if(side)nav.child(row().h(96).gap(12).px(23).flex_none().child(prop("love",28))
    .child(col().gap(3).child(title("Hatchery",railWidth<195?20:25,c.ink)).child(label("Workspace",17,c.ink).font_family("Georgia"))))
    .child(rule(c).mx(20).mb(10));
  for(const [id,text] of sections){
    const active=id===key;
    const item=row().id("section-"+id).gap(side?13:5).h(side?46:31).px(side?13:7)
      .rounded(9).cursor_pointer().flex_none().border(1).border_color(active?c.teal+"99":"#00000000")
      .bg(active?c.active:"#00000000").hover(b=>b.bg(active?c.active:c.hover))
      .on_click((_e,cx)=>{leaveEditor(view);view.section=id;cx.notify();})
      .when(side||!small,b=>b.child(icon(id,side?21:15,active?c.ink:c.gold)))
      .child(label(text,side?(railWidth>=205?16:14):12,c.ink).font_medium());
    const columns=width<470?2:3;
    nav.child(side?item.mx(9):item.w(Math.floor((inner-4*(columns-1))/columns)).justify_center());
  }
  if(side){
    nav.child(gap());
    if(height>605&&c===night)nav.child(image(asset("ws-hills")).w(railWidth).h(railWidth*220/240).flex_none());
    else nav.child(div().h(14));
    shell.child(nav);
  }
  const content=col().flex_1().min_w(0).h_full().px(pad).py(small?12:19).gap(small?9:15);
  const tools=row().gap(8).flex_none()
    .when(!side&&width>=470,b=>b.child(prop("love",22)).child(title("Hatchery",18,c.ink))).child(gap());
  if(!editor)for(const tab of ["Collection","Elders",...(state.retired.length?["Retired"]:[])])
    tools.child(chip(c,"tab-"+tab,tab,(_e,cx)=>{view.fromWorkspace=true;go(tab,cx);}).px(small?5:12));
  tools.child(button("dismiss",label("×",21,c.gold),close).tooltip("Close Workspace").hover(b=>b.bg(c.hover)));
  const heading=row().gap(small?7:13).flex_none()
    .when(!!editor,b=>b.child(chip(c,"workspace-back","← Back",(_e,cx)=>{leaveEditor(view);cx.notify();})))
    .when(!editor,b=>b.child(icon(key,small?23:31,c.ink)))
    .child(title(name,small?21:width<1100?26:32,c.ink));
  if(side)heading.child(tools.flex_1());
  else content.child(tools).child(nav);
  const header=col().flex_none().child(heading);
  if(!small)header.child(label(description,14,c.hint).pl(44).flex_none());
  content.child(header);
  content.child(rule(c));
  const scroll=editor?col().flex_1().min_h(0).min_w(0).h_full().child(editorPanel(view,state,c,center,choose)):
    col().id("workspace-"+key).h_full().flex_1().min_h(0).min_w(0).overflow_y_scrollbar().gap(18)
    .child(settingsList(view,state,c,key,center,choose));
  if(!split&&!editor)scroll.child(previewPanel(view,state,list,c,Math.min(440,center),500));
  const main=row().items_start().gap(pad).min_h(0).flex_1().child(scroll);
  if(split)main.child(previewPanel(view,state,list,c,previewWidth,Math.min(674,height-171)));
  return shell.child(content.child(main));
}
