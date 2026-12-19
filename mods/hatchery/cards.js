import {workspace} from "./workspace.js";
import {founders,pairing} from "./families.js";
import { div, svg } from "gpui-kit";
import { hatchPair, incubate } from "./progress.js";
import { welcome } from "./ceremony.js";
import {effect} from "./sound.js";
import { agents, theme, run } from "herdr";
import { row, col, label, sprite, asset, button, close, open, enterHall, prop, careMeters } from "./ui.js";
import { setThoughts } from "./thoughts.js";
import { evolutionCard, residentCard } from "./resident.js";
import { profile, blend, records } from "./profile.js";
import { current, publish } from "./store.js";
import { stages, roster, careLevels, canFeed, care, tiers, tierColors, predictedForm, noticeAction } from "./rules.js";

export function show(p) {
  return welcome(p,false,{automatic:true,evolving:true});
}

export function hatchResident(expected,paired=false) {
  const latest=current(), count=latest.found.length;
  const p=paired?hatchPair(latest,expected):incubate(latest,expected);
  if(!p)return;
  publish(latest);
  if(!latest.prefs.show)return p;
  close();
  welcome(p,latest.found.length>count);
}

function chooseLocation(mode){
  const s=current(),p=s.prefs;
  if(mode==="Off"&&p.thoughts)setThoughts(s,false);
  if(mode!=="Off"&&!p.bark&&!p.thoughts){p.bark=15;p.localThoughts=true;}
  p.thoughtLocation=mode;
  publish(s);
}
export function applyCare(p,action,event){
  const latest=current(), target=latest.pets[p.addr];
  if(!target||target.gene!==p.gene||target.rank!==p.rank)return false;
  if(event&&(noticeAction(latest,target,event)!==action||action==="feed"&&target.freeFeeds!==p.freeFeeds))return false;
  const stage=target.stage;
  if(!care(latest,p.addr,action))return false;
  publish(latest);
  if(action==="feed"&&target.stage>stage&&latest.prefs.show)
    show({...target,event:"evolve",line:"A treat helped me grow!"});
  else if(action!=="retire")effect(latest.prefs,action==="feed"?"meal":"drink",p);
  return true;
}
function actionsFor(view,p,s,archived) {
  const t=theme();
  const actions=row().gap(6).px(3).h(34).flex_none();
  const change=action=>{applyCare(p,action);view.confirm=null;};
  if (archived) return actions;
  if (s.sleeping?.[p.addr]) return actions.child(label("Sleeping",12,faint));
  const showCare=s.prefs.petCare && p.stage;
  const roomy=showCare && view.o?.wide && view.o?.height>=868;
  const panel=col().flex_none().gap(roomy?8:2);
  if(roomy) panel.p(12).rounded(12).bg("#42253a").border(1).border_color("#744253");
  if(showCare) {
    const levels=careLevels(p);
    const balance=countText(p.treats,"treat")+(p.freeFeeds?" + "+p.freeFeeds+(p.freeFeeds===1?" free feed":" free feeds"):"");
    if(roomy) {
      panel.child(row().justify_between()
        .child(label("Pet care",15,ink).font_semibold())
        .child(label(balance,13,"#ffda88").font_medium()))
        .child(careMeters(levels).w_full().flex_none())
        .child(label("Earn 1 treat per finish, plus 1 for 15 active minutes.",12,faint));
      actions.px(0).justify_between();
    } else panel.child(row().justify_between().px(5).h(20)
      .children(levels.map(r=>label((r.alert||r.name)+" "+r.count,12,r.alert?"#ffda85":r.color).font_semibold().flex_none()))
      .child(label(balance,12,ink).min_w(0).tooltip(balance)));
    const title=p.mood?"Bright ("+p.mood+")":p.freeFeeds?"Feed free":roomy?"Feed (2 treats)":"Feed (2)";
    actions.child(button("feed",label(title,12,ink),()=>change("feed")).when(roomy,el=>el.flex_1().h(32)).bg("#77404c").opacity(canFeed(s,p)?1:0.6)
      .tooltip(p.mood?"Feed again after "+p.mood+(p.mood===1?" finish":" finishes"):"6 XP now and +2 XP on the next three finishes. Earn one treat per finish, plus one after 15 active minutes."))
      .child(button("water",label("Water",12,ink),()=>change("water")).when(roomy,el=>el.flex_1().h(32)).bg("#203750").opacity(p.sinceWater?1:0.6)
        .tooltip("Refill for free. Water gives no XP."));
  }
  actions.child(button("volume","Sound "+p.volume+"%",()=>{
    const latest=current(), pet=latest.pets[p.addr];
    pet.volume=pet.volume===100 ? 0 : pet.volume+25; publish(latest);
  }).when(roomy,el=>el.h(32)).bg(t.raised).tooltip("Cycle this creature's volume"));

  const retirement=row().gap(4).justify_center();
  if(p.stage===4) retirement.child(button("retire",view.confirm===p.addr?"Confirm":"Retire elder",(_e,cx)=>{
    if(view.confirm===p.addr) { change("retire"); view.selected=p.addr+"-"+p.rank; view.page="Retired"; }
    else view.confirm=p.addr;
    cx.notify();
  }).bg(t.raised).tooltip("Archive this elder and start a new egg. Permanent +1 XP per finish, up to +4."));
  if(view.confirm===p.addr) retirement.child(button("cancel",label("Cancel",12,ink),(_e,cx)=>{view.confirm=null;cx.notify();}));
  if(p.stage===4) panel.child(retirement);
  return panel.child(actions);
}

const ink="#fff3ce", faint="#dfbda5", border="#754239";
const countText=(n,unit)=>n+" "+unit+(n===1?"":"s");
function choose(view,item,cx) {
  view.family=undefined;
  view.selected=item.id;
  view.phrase=0;
  view.confirm=null;
  cx.notify();
}

// Use whole multiples of both the 16 and 24 pixel source grids.
function columns(view) {
  const available=(view.o?.width ?? 980)-(view.o?.wide && view.o?.tall?408:332)-38;
  return Math.max(1,Math.min(5,Math.floor((available+8)/112)));
}
function gallery(id) {
  return col().id(id).gap(6).flex_1().min_h(0).overflow_y_scrollbar();
}
function corners(tile,color){
  for(const l of ["left","right"])for(const t of ["top","bottom"]){
    tile.child(div().absolute()[l](3)[t](3).size(7).bg(color?"#b36c3c":"#633548")
      .child(div().absolute().left(2).top(2).size(3).bg(color||"#86534b")));
  }
  return tile;
}
function tiles(view,all,selection,preview) {
  const grid=gallery("species-grid"), cols=columns(view);
  for(let i=0;i<roster.length;i+=cols) {
    const line=row().gap(8).flex_none();
    for(let type=i;type<i+cols && type<roster.length;type++) {
      const species=roster[type], matches=all.filter(item=>item.p.stage && item.p.type===type);
      const chosen=preview ? preview.type===type : selection?.p.type===type;
      const pet=chosen && !preview ? selection.p : matches[0]?.p;
      const color=pet || chosen ? species.rarityColor : "#765064";
      const tile=col().id("species-"+type).flex_1().h(146).items_center().justify_center()
        .relative().rounded(4).border(chosen?3:2).border_color(chosen?color:pet?"#bf7546":border)
        .bg(pet || chosen ? blend("#321b32",color,chosen?0.18:0.06) : "#2c1b2d").gap(1);
      corners(tile,pet || chosen?color:null);
      if(pet) {
        tile.cursor_pointer().hover(st=>st.bg(blend("#361f33",color,0.22)))
          .on_mouse_down("left",(_e,cx)=>cx.stop_propagation())
          .on_click((_e,cx)=>choose(view,matches[0],cx))
          .tooltip(tiers[species.stars]).child(sprite(pet,96)).child(label(species.name,15,ink).font_semibold())
          .child(label("\u2605".repeat(species.stars)+"   \u00d7 "+matches.length,13,color));
      } else {
        tile.cursor_pointer().tooltip("Preview all five stages")
          .hover(el=>el.border_color("#e6b975"))
          .on_mouse_down("left",(_e,cx)=>cx.stop_propagation())
          .on_click((_e,cx)=>{
            view.family=type;view.previewStage=1;view.form=undefined;view.confirm=null;cx.notify();
          });
        tile.child(svg(asset(type+"-2")).size(80).text_color(color))
          .child(label(chosen?species.name:"???",15,chosen?ink:faint).font_semibold())
          .child(label(chosen?"Preview":pairing(type)?"Breeding":"Not met",13,chosen?color:faint));
      }
      line.child(tile);
    }
    for(let j=i+cols;j>roster.length;j--) line.child(div().flex_1());
    grid.child(line);
  }
  return grid;
}

function rosterRow(view,item,selected,live,compact) {
  const {p,id,retired}=item, color=roster[p.type].rarityColor;
  const a=live.find(x=>x.address===p.addr);
  const status=retired?"Retired":item.sleeping==="pending"?"Sleep queued":item.sleeping?"Sleeping":!a?"Away":a.focused?"With you":a.status==="blocked"?"Needs you":a.status;
  const name=p.stage?profile(p).name:p.tab;
  return row().id("member-"+id).flex_none().h(compact?34:66).px(8).rounded(7).gap(7)
    .when(id===selected?.id,el=>el.bg(color+"16").border(1).border_color(color))
    .hover(st=>st.bg("#744253")).cursor_pointer().tooltip(p.tab+" / "+p.program)
    .on_click((_e,cx)=>choose(view,item,cx))
    .when(!compact,el=>el.child(sprite(p,p.stage>=3?48:56)))
    .child(label(name,compact?13:14,ink).font_semibold().min_w(0))
    .when(!!p.stage,el=>el.child(label(compact?p.tab:roster[p.type].name,12,faint).min_w(0).flex_1()))
    .when(!p.stage,el=>el.child(div().flex_1()))
    .child(label(status,11,a?.focused && !retired?"#83e1b7":faint).flex_none());
}

function lineage(view,all,type,petCare) {
  const s=roster[type], color=s.rarityColor;
  const pet=all.find(x=>x.id===view.selected && x.p.type===type && x.p.stage)?.p ||
    all.find(x=>x.p.type===type && x.p.stage)?.p;
  const wide=view.o?.wide&&view.o?.tall;
  const scale=wide?1:5/6;
  const side=col().w(wide?408:332).h_full().flex_none().items_center().bg("#341e33")
    .id("family-detail").overflow_y_scrollbar().py(wide?18:10).gap(14)
    .border_l(1).border_color(border)
    .child(evolutionCard(view,type,pet,scale));
  const body=col().w(360*scale).gap(10).flex_none();
  body.child(row().justify_between()
    .child(label(s.name+"   →   "+s.elder,wide?16:14,ink).font_semibold())
    .child(label("\u2605".repeat(s.stars),14,color)));
  if(pairing(type))body.child(button("pair-guide",label("View breeding recipe",13,ink),()=>{
    close();enterHall("Breeding",undefined,type);
  }).bg("#633344").hover(el=>el.bg("#91484a")));
  if(view.page!=="Elders" && pairing(type))body.child(div().text_size(wide?14:12).text_color(faint)
    .whitespace_normal().child(pairing(type).story));
  else if(petCare)body.child(col().gap(4)
    .child(label("Two free feeds, then two treats per meal.",wide?14:12,faint))
    .child(label("Earn 1 per finish, +1 for 15 active minutes.",wide?14:12,faint)));
  return side.child(body);
}

function elderGrid(view,all,type) {
  const grid=gallery("elder-grid"), cols=columns(view);
  for(let i=0;i<roster.length;i+=cols) {
    const line=row().gap(8).flex_none();
    roster.slice(i,i+cols).forEach((s,j)=>{
      const id=i+j, selected=type===id;
      const existing=all.find(x=>x.p.type===id && x.p.stage)?.p;
      const form=selected && view.form!==undefined ? view.form : existing ? predictedForm(existing) : 1;
      line.child(corners(col().id("elder-"+id).flex_1().h(146).items_center().justify_center().gap(1)
        .rounded(4).border(2).border_color(selected?s.rarityColor:"#ad643e")
        .bg(selected?s.rarityColor+"25":"#341f33").cursor_pointer().tooltip(s.name+" to "+s.elder+" / "+tiers[s.stars])
        .hover(st=>st.bg(s.rarityColor+"20"))
        .on_mouse_down("left",(_e,cx)=>cx.stop_propagation())
        .on_click((_e,cx)=>{view.family=id;view.form=undefined;view.previewStage=4;cx.notify();})
        .child(sprite({type:id,stage:4,form},96))
        .child(label(s.name,15,ink).font_semibold())
        .child(label(s.elder,13,s.rarityColor)),s.rarityColor));
    });
    for(let j=i+cols;j>roster.length;j--) line.child(div().flex_1());
    grid.child(line);
  }
  return grid;
}

function rarityKey(view) {
  return row().gap(view.o?.wide?15:10).flex_none().children(tiers.slice(1).map((tier,i)=>
    label("\u2605".repeat(i+1)+" "+tier,view.o?.wide?13:11,tierColors[i+1])));
}

export function demoButton(){
  return button("demo",label("Watch demo",12,"#93efc9").font_semibold(),()=>{
    close();
    run("hatchery.demo");
  }).bg("#213344").hover(el=>el.bg("#334b60")).tooltip("Preview hatching and evolution without spending an egg");
}

export function book(view,state,cx) {
  const page=view.page || "Collection", live=agents(), all=records(state);
  const met=all.filter(item=>item.p.stage);
  const list=page==="Retired"?all.filter(x=>x.retired):met;
  const selected=list.find(x=>x.id===view.selected) || list[0];
  const preview=page==="Collection" && Number.isInteger(view.family) && roster[view.family] &&
    !met.some(x=>x.p.type===view.family) && {type:view.family};
  const go=(tab,cx)=>{
    if(tab==="Elders"){
      view.family=preview ? preview.type : selected?.p.stage ? selected.p.type : 13;
      view.form=undefined;view.previewStage=4;
    }else if(page==="Elders" && tab==="Collection"){
      view.selected=met.find(x=>x.p.type===view.family)?.id;
      view.form=undefined;view.previewStage=1;
    }else{view.selected=null;view.family=undefined;}
    view.placement=null;view.page=tab;view.confirm=null;view.phrase=0;view.picker=null;cx.notify();
  };
  if(page==="Settings")return workspace(view,state,live,chooseLocation,go);
  const heading="#ffcf83";
  const top=row().gap(7).h(44).px(10).flex_none().rounded(7).bg("#3b2135")
    .child(prop("love",22)).child(label(page,view.o?.wide?24:19,heading).font_semibold()).child(div().flex_1());
  if(page==="Collection")top.child(demoButton());
  for(const tab of ["Collection","Elders",...(state.retired.length?["Retired"]:[]),"Settings"]) {
    if(tab!==page) top.child(button("tab-"+tab,label(tab==="Settings"&&view.fromWorkspace?"← Workspace":tab,12,faint),(_e,cx)=>go(tab,cx)).bg("#633344").hover(el=>el.bg("#91484a")));
  }
  if(!selected && !preview && page!=="Elders") top.child(button("dismiss",label("\u00d7",18,heading),close));
  const panel=row().size_full().bg("#20172a").rounded(16).overflow_hidden().border(1).border_color(border);
  const left=col().flex_1().min_w(0).h_full().p(18).gap(10).child(top);
  if(page==="Collection"&&!met.length) {
    left.child(label("Start a task to hatch your first pet.",13,ink).flex_none());
  }
  if(page==="Elders") {
    const type=view.family ?? 13;
    left.child(label("Choose a family, then click any stage for a closer look.",13,faint))
      .child(elderGrid(view,all,type))
      .child(rarityKey(view));
    return panel.child(left).child(lineage(view,all,type,state.prefs.petCare));
  }
  if(page==="Collection") {
    const progress=row().gap(3).h(7).rounded(4).overflow_hidden();
    for(let i=0;i<roster.length;i++) {
      const type=state.found[i];
      progress.child(div().flex_1().h(7).bg(type===undefined?"#573045":roster[type].rarityColor));
    }
    left.child(row().justify_between()
      .child(label(countText(met.length,"pet")+" met"+(state.prefs.petCare?"   /   "+state.treats+" shared treats":""),13,faint))
      .child(label(state.found.length+" / "+roster.length+" species",13,ink).font_semibold()))
      .child(progress).child(tiles(view,all,selected,preview))
      .child(row().justify_between().flex_none().child(rarityKey(view))
        .when(view.o?.wide,el=>el.child(label(preview?"Click a stage to preview it.":"Click any silhouette to preview.",12,faint))));
    if(preview)return panel.child(left).child(lineage(view,all,preview.type,false));
  } else {
    left.child(label("Retired elders keep their final stats here.",13,faint));
    left.child(col().id("catalog-"+page).gap(4).flex_1().min_h(0).overflow_y_scrollbar()
      .children(list.map(item=>rosterRow(view,item,selected,live,false))));
  }
  panel.child(left);
  if(!selected) return panel;
  const {p,retired}=selected;
  const members=met.filter(x=>x.p.type===p.type);
  const expanded=view.o?.wide && view.o?.tall;
  const height=view.o?.height??936;
  // Reserve a member row and the care controls, including the Elder retirement action.
  const care=state.prefs.petCare&&!retired&&!state.sleeping?.[p.addr];
  const actions=care?(expanded&&height>=868?168:56):34;
  const reserve=(expanded?168:122)+actions+(p.stage===4&&!retired?(expanded?34:28):0);
  const scale=Math.max(.8,Math.min(expanded?1:5/6,(height-reserve)/548));
  const short=height<reserve+548*scale;
  const agent=retired?null:live.find(a=>a.address===p.addr);
  const gap=expanded?9:5;
  // Keep care reachable while the portrait scrolls in a short window.
  const detail=col().flex_1().min_h(0).gap(gap)
    .when(short,el=>el.id("collection-detail").overflow_y_scrollbar())
    .child(row().justify_center().flex_none().child(residentCard(view,p,agent,state,cx,{scale,retired})))
    .child(row().justify_between().flex_none().px(4)
      .child(label(tiers[roster[p.type].stars],12,roster[p.type].rarityColor).font_semibold())
      .child(button("evolution",label("View "+roster[p.type].elder+" >",12,ink),(_e,cx)=>{
        view.family=p.type;view.form=undefined;view.previewStage=4;view.page="Elders";view.confirm=null;cx.notify();
      }).bg("#633344")))
    .child(row().flex_none().px(5).gap(6).child(label((p.prism?"Prism ":"")+roster[p.type].name+"   /   "+countText(members.length,"pet"),12,faint))
      .child(div().flex_1()).child(label(retired?"Retired":p.addr.startsWith("nursery/")?"Available to swap":!state.prefs.petCare?"":p.mood?"Bright for "+p.mood+(p.mood===1?" finish":" finishes"):p.stage?(p.sinceMeal>=4 || p.sinceWater>=3?"Needs care":"Content"):"",11,roster[p.type].rarityColor)))
    .child(col().id("members-"+p.type).gap(3)
      .when(short,el=>el.flex_none())
      .when(!short,el=>el.flex_1().min_h(34).overflow_y_scrollbar())
      .children(members.map(item=>rosterRow(view,item,selected,live,true))));
  const side=col().w(expanded?408:332).h_full().flex_none().px(expanded?23:15).py(expanded?18:10)
    .gap(gap).bg("#341e33").border_l(1).border_color(border)
    .child(detail).child(actionsFor(view,p,state,retired));
  return panel.child(side);
}

// A read-only preview of all families.
export function specimenSheet() {
  const panel=col().size_full().rounded(15).bg("#101425").p(18).gap(6);
  const moving=(type,stage,form,size)=>div().relative().size(size)
    .child(div().absolute().top(0).when(!current().prefs.reduced,el=>el.loop("top",{from:0,to:4,period:1100+type*80}))
      .child(sprite({type,stage,form},size)));
  panel.child(row().gap(9).h(42).child(label("Hatchery",21,"#f9faff").font_semibold())
    .child(label("SPECIES PREVIEW",11,"#83ddcf")).child(div().flex_1())
    .children([0,1,2].map(stage=>moving(0,stage,0,36))).child(button("dismiss","\u00d7",close)));
  const grid=col().id("preview-families").flex_1().min_h(0).gap(6).overflow_y_scrollbar();
  for(let r=0;r<roster.length/5;r++) {
    const line=row().gap(8).flex_none();
    for(let c=0;c<5;c++) {
      const i=5*r+c, s=roster[i];
      line.child(col().rounded(8).bg("#1b2035").w(158).h(108).items_center().justify_center()
        .child(row().gap(8).child(moving(i,2,0,56)).child(moving(i,4,(c+r)%3,72)))
        .child(label(s.name,14,s.rarityColor).font_medium()));
    }
    grid.child(line);
  }
  return panel.child(grid);
}
