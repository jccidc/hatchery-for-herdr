import {div,image} from "gpui-kit";
import {row,col,label,button,sprite,asset} from "./ui.js";
import {current,publish} from "./store.js";
import {districts,backdrop} from "./map.js";
import {fairs,keepPin} from "./festival.js";
import {openShop} from "./outfitters.js";

const cream="#fff4d5",gold="#ffda89",soft="#b9c8e6";
const pin=(index,d)=>image("mods/hatchery/art/pin-"+index+".png").size(d).flex_none();
const heading=(name,size)=>label(name,size,cream).font_family("Georgia").font_bold();
export const show=(view,panel)=>(_e,c)=>{
  view.panel=panel;view.procession=null;c.notify();
};
export const travel=(view,page)=>(_e,c)=>{
  view.district=page;view.chosen=null;view.lastOutside=null;view.departures=null;
  show(view,null)(_e,c);
};
function sheet(w,h,width,height){
  const a=Math.min(w-12,width),b=Math.min(h-10,height);
  return col().absolute().top((h-b)/2).left((w-a)/2).w(a).h(b).rounded(12)
    .border(1).border_color("#f7cf8b91").bg("#11162afa").overflow_hidden()
    .on_mouse_down("left",(_e,c)=>c.stop_propagation());
}
function title(view,name,sub){
  return row().flex_none().px(12).gap(9).h(38).child(heading(name,17))
    .child(label(sub,12,gold).flex_1()).child(button("close-panel","\u00d7",show(view,null)).bg("#323b58"));
}
export function atlas(view,s,w,h,page,open,population,night,event){
  const compact=w<355;
  const panel=sheet(w,h,820,w>=645?204:318);
  if(compact){
    const list=col().id("compact-map").min_h(0).flex_1().overflow_y_scrollbar().p(5).gap(4);
    panel.child(row().h(30).px(6).justify_between().flex_none().child(heading("Map",14))
      .child(label(s.found.length+"/"+s.total,11,gold)).child(button("close-panel","\u00d7",show(view,null))));
    for(const [j,d] of districts.entries()){
      const option=col().flex_none().p(5).rounded(5).bg(j===page%open?"#454466":"#272d46")
        .child(label(d.name,12,j<open?cream:soft));
      if(j<open)option.id("travel-"+j).cursor_pointer().on_click(travel(view,j));
      else option.child(label(d.at+" species",10,gold));
      list.child(option);
    }
    if(population.length>(open+page%open)*6)list.child(button("next-lane","Next lane",travel(view,
      page+open<Math.ceil(population.length/6)?page+open:page%open)));
    return panel.child(list);
  }
  const cols=w>=645?4:2, d=Math.floor((Math.min(w-12,820)-24)/cols)-6;
  const scroll=col().id("map-scroll").min_h(0).flex_1().overflow_y_scrollbar().px(12).gap(6);
  panel.child(title(view,"Vale map",s.found.length+" / "+s.total+" species"));
  for(let i=0;i<4;i+=cols){
    const line=row().gap(6).flex_none();
    for(let j=i;j<i+cols;j++){
      const area=districts[j],locked=j>=open,active=j===page%open;
      const card=col().w(d).rounded(8).overflow_hidden().bg("#222a42").border(1)
        .border_color(active?gold:"#414967");
      const preview=div().w(d).h(67).relative().overflow_hidden()
        .child(image(backdrop(false,night,event,true,j)).absolute().w(300).h(100).left((d-300)/2).top(-12));
      if(locked)preview.child(div().absolute().size_full().bg("#0e142ac2"));
      const count=population.filter((_,k)=>Math.floor(k/6)%open===j).length;
      const lanes=Math.max(1,Math.ceil(count/6));
      card.child(preview).child(col().p(7).gap(3).child(heading(area.name,15))
        .child(label(locked?"Unlock at "+area.at+" species":count+" resident"+(count===1?"":"s")+"   /   "+lanes+" lane"+(lanes===1?"":"s"),11,active?gold:soft)));
      if(!locked)card.id("travel-"+j).cursor_pointer().hover(el=>el.border_color(cream)).on_click(travel(view,j));
      line.child(card);
    }
    scroll.child(line);
  }
  return panel.child(scroll.child(label("Discover species to open new land. Each lane has six private homes.",12,soft).h(22).flex_none()));
}

export function fairPanel(view,s,w,h,fair,population,moving,zoom){
  const panel=sheet(w,h,650,228);
  const width=Math.min(650,w-12)-2;
  const scroll=col().id("festival-scroll").min_h(0).flex_1().overflow_y_scrollbar();
  const playing=view.procession?.index===fair.index;
  const canEarn=!fair.preview&&!fair.earned&&fair.count===3;
  const tip=fair.preview?"Season preview":fair.earned?"Pin collected":fair.count+" / 3 tasks today";
  panel.child(title(view,fair.name,tip));
  const stage=div().relative().h(124).w(width).overflow_hidden().flex_none();
  const span=Math.max(width,530);
  stage.child(image(backdrop(false,true,fair.season,true)).absolute().w(span).h(span/3)
    .left((width-span)/2).top(100-span*.22));
  stage.child(div().absolute().size_full().bg("#0b102636"));
  const cast=population.slice(0,Math.min(6,Math.floor(width/73)));
  const group=row().absolute().top(23).gap(5);
  const center=(width-cast.length*73)/2;
  group.left(center);
  const glide=Math.min(42,center);
  if(playing&&moving)group.loop("left",{from:(center-glide)*zoom,to:(center+glide)*zoom,period:9100});
  for(const [i,it] of cast.entries()){
    const tile=div().relative().size(68).child(div().absolute().left(7).top(61).w(55).h(9).rounded_full().bg("#120e24a0"));
    const actor=sprite(it.p,68,true).absolute().left(0).top(0);
    if(playing&&moving)actor.loop("top",{from:0,to:-(8+i%3*4)*zoom,period:635+83*i});
    tile.child(actor);
    group.child(tile);
  }
  stage.child(group);
  if(playing){
    for(let i=0;i<17;i++){
      const x=(i*89+13)%width,y=i*37%112;
      const fleck=(i%4?image(asset("spark")).size(12):pin(fair.index,20)).absolute().left(x).top(y);
      if(moving)fleck.loop("top",{from:y*zoom,to:(y-36)*zoom,period:1480+109*i})
        .loop("opacity",{from:.1,to:1,period:810+97*i});
      stage.child(fleck);
    }
  }
  const about=playing?fair.name+" parade":fair.preview?"Preview only. Pins follow your local season.":fair.earned?"Your pin is on display at home.":"Finish three tasks today, then lead the parade to collect your pin.";
  stage.child(row().absolute().bottom(0).w(width).h(26).px(9).bg("#0c1029ed").justify_center().child(label(about,12,cream)));
  scroll.child(stage);
  const actions=row().h(64).px(10).gap(6).flex_none();
  for(const [i,f] of fairs.entries()){
    const earned=s.fairPins?.[i]!=null,d=width<470?24:38;
    actions.child(div().id("pin-"+i).tooltip(f.name+(earned?" / Collected":" / Not collected"))
      .child(pin(i,d).opacity(earned?1:i===fair.index ? .72 : .23)));
  }
  actions.child(div().flex_1());
  actions.child(button("fair-calendar","Calendar",()=>openShop("Calendar")).bg("#343959"));
  actions.child(button("parade",label(playing?"End parade":canEarn?"Lead parade + pin":fair.earned?"Replay parade":"Preview parade",12,"#161327").font_bold(),(_e,c)=>{
    if(playing)view.procession=null;
    else{
      const latest=current();
      if(canEarn&&keepPin(latest,Date.now(),fair.index))publish(latest);
      const token=view.procession={index:fair.index};
      c.timer.after(12000,ctx=>{
        if(view.procession===token){view.procession=null;ctx.notify();}
      });
    }
    c.notify();
  }).bg(fair.color).hover(el=>el.bg(cream)));
  return panel.child(scroll.child(actions));
}
