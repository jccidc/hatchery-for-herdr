import {div} from "gpui-kit";
import {agents,settings,shared,setShared,theme} from "herdr";
import {button,col,label,row,sidebarHeight,sidebarMessage,spotKey,sprite,valeBar,initialDockHeight} from "./ui.js";
import {townSample} from "./town.js";
import {companionBounds,terminalCard} from "./companion.js";
import {preview,thoughtLocation} from "./rules.js";

const sampleLine="I'm right here when you need me.";
const wrap=(text,t)=>div().text_size(12).text_color(t.muted).whitespace_normal().child(text);
export function beginPlacement(view,state,mode){
  const a=agents().find(a=>a.focused),pet=state.pets[a?.address];
  view.placement={mode,spot:{...shared(spotKey)},pet:pet?.stage?pet:preview()[2]};
}
function finishPlacement(view,save){
  if(save)setShared(spotKey,view.placement.spot);
  view.placement=null;
}
function update(d,sidebar,changes){
  const next={...d.spot,...changes};
  const b=companionBounds(sidebar,next);
  if(b)Object.assign(next,b.at,{width:b.width,height:b.height});
  d.spot=next;
}

// The stage is scaled from logical layout units. Pointer positions are in window pixels.
function stage(d,state,sidebar,b,w,h,k,z){
  const spot=d.spot,side=Math.min(w*.6,sidebar*k/z);
  const board=div().id("placement-map").relative().flex_none().w(w).h(h).bg("#101423").rounded(9).overflow_hidden();
  const rect=(x,y,width,height,color)=>div().absolute().left(x).top(y).w(width).h(height).bg(color);
  const top=32*k,foot=24*k;
  board.child(rect(0,0,side,h,"#1b2234")).child(rect(side,0,w-side,top,"#252d44"))
    .child(rect(side+10*k,0,120*k,top,"#34415c"))
    .child(rect(0,h-foot,w,foot,"#262d42"));
  const px=Math.max(1,Math.round(2*k));
  // Mirror the layout footer, appearance bar and optional meter below the agent list.
  const syEnd=h-(32+40+5+(state.prefs.meters===false?0:91))*k;
  const sy=Math.max(52*k,syEnd-((shared("hatchery.sidebarSize")?.height/z||h/k-322)-72)*k);
  const sh=sidebarHeight(spot)*k;
  for(let i=0;i<3;i++)board.child(rect(10*k+i*side*.3,sy-28*k,side*.27,22*k,"#384561").rounded(4));
  board.child(rect(10*k,syEnd+18*k,side*.74,6*k,"#64708b").rounded(px));
  if(state.prefs.meters!==false)for(let i=0;i<2;i++)
    board.child(rect(10*k,syEnd+(73+32*i)*k,side*(i ? .78 : .58),5*k,i?"#c08b55":"#528dd1"));
  const sideOn=d.mode!=="Terminal";
  let yy=sy+(sideOn&&!spot.bottom?sh+6*k:0);
  for(let i=0;i<6&&yy+40*k<syEnd-(sideOn&&spot.bottom?sh:0);i++,yy+=46*k){
    board.child(sprite({type:[13,17,7,12,4,9][i],stage:2},28*k).absolute().left(14*k).top(yy))
      .child(rect(52*k,yy+6*k,side*.48,6*k,"#677693").rounded(px))
      .child(rect(52*k,yy+18*k,side*.28,4*k,"#424e69").rounded(px));
  }
  if(sideOn)board.child(rect(6*k,spot.bottom?syEnd-sh:sy,side-12*k,sh,"#25464d").rounded(5)
    .border(1).border_color("#80eed0").child(row().size_full().px(6*k).gap(7*k)
      .child(sprite(d.pet,sh*.6)).child(label("Pet thought",Math.max(9,14*k),"#b0ffeb").min_w(0))));
  const measured=shared("hatchery.valeSize");
  const height=measured?measured[1]+valeBar(measured[0]):initialDockHeight(h/k);
  const town=state.prefs.dockTown?Math.min(h*.45,height*k):0;
  if(town)board.child(rect(side,top,w-side,town,"#202944").overflow_hidden()
    .child(townSample(w-side,town,state.prefs)));
  for(let i=0;i<8;i++){
    const y=top+town+(35+i*22)*k;
    if(y>h-foot-56*k)break;
    board.child(rect(side+30*k,y,(w-side)*[.46,.28,.54,.21][i%4],7*k,i===0?"#8499c3":i===2?"#508a85":"#343e59").rounded(px));
  }
  board.child(rect(side+13*k,h-foot-42*k,w-side-26*k,31*k,"#272e43").rounded(4));
  if(!b)return board;
  const start=resize=>(e,cx)=>{
    cx.stop_propagation();
    d.drag={resize,from:e.position,b};
  };
  const drag=(e,cx,end)=>{
    if(!d.drag)return;
    const {resize,from,b:initial}=d.drag;
    const dx=(e.position.x-from.x)/k,dy=(e.position.y-from.y)/k;
    if(resize)update(d,sidebar,{
      width:Math.min(initial.width+dx/z,(w/k-initial.at.x/z)),
      height:Math.min(initial.height+dy/z,(h/k-initial.at.y/z))
    });
    else update(d,sidebar,{x:Math.round(initial.at.x+dx),y:Math.round(initial.at.y+dy)});
    if(end)d.drag=null;
    cx.notify();
  };
  const cw=b.width*k,ch=b.height*k;
  const card=rect(b.at.x*k/z,b.at.y*k/z,cw,ch,"#202342").id("move-card").rounded(7)
    .border(2).border_color("#ffd18d").cursor_move().on_mouse_down("left",start(false))
    .child(row().size_full().px(10*k).gap(8*k).overflow_hidden()
      .child(sprite(d.pet,Math.min(ch*.66,48*k)))
      .child(col().gap(2).flex_1().min_w(0).mr(22)
        .child(label("Pet thought",Math.max(9,14*k),"#ffda9f").font_bold())
        .when(ch>=34,el=>el.child(label("On the job.",Math.max(9,12*k),"#e5e9ff")))));
  const grip=div().absolute().bottom(0).right(0).size(Math.min(ch,23)).id("resize-card")
    .rounded(4).bg("#ffd18d").cursor_nwse_resize().on_mouse_down("left",start(true))
    .child(row().size_full().justify_center().child(label("↘",15,"#272035").font_bold()));
  return board.child(card.child(grip))
    .on_window_mouse_move((e,cx)=>{if(e.pressed_button==="left")drag(e,cx,false);})
    .on_window_mouse_up("left",(e,cx)=>drag(e,cx,true));
}
export function placementEditor(view,state,chooseLocation,available){
  const d=view.placement,t=theme(),sidebar=shared("hatchery.sidebarSize")?.width||322;
  const z=settings().zoom||1,v=globalThis.window.viewport_size();
  const tw=v.width/z,th=v.height/z;
  const width=available??((view.o.width||600)-54),narrow=width<815;
  const maxW=width-(narrow?0:272),maxH=Math.max(220,(view.o.height||700)-440);
  const k=Math.min(maxW/tw,maxH/th,1);
  const term=["Terminal","Both"].includes(d.mode),side=["Sidebar","Both"].includes(d.mode);
  const b=term?companionBounds(sidebar,d.spot):null;
  const body=col().id("placement-scroll").min_h(0).flex_1().overflow_y_scrollbar().gap(12);
  const board=stage(d,state,sidebar,b,tw*k,th*k,k,z);
  const map=col().w(maxW).gap(6).items_center().flex_none()
    .child(board).child(label("Window layout   ·   "+Math.round(k*100)+"%",11,t.muted));
  const controls=col().w(narrow?width:256).flex_none().gap(9).rounded(9).p(12).bg(t.chrome).border(1).border_color(t.border);
  const tap=(id,text,fn,active=false)=>button(id,label(text,12,active?t.chrome:t.foreground).font_semibold(),
    (_e,cx)=>{fn();cx.notify();}).h(29).bg(active?t.accent:t.raised).hover(el=>el.bg(active?t.accent:t.hover));
  if(term){
    controls.child(label("Terminal card",14,t.accent).font_bold());
    if(!b)controls.child(wrap("Widen Herdr or narrow the sidebar to fit a terminal card.",t));
    else{
      controls.child(wrap("Drag the card to move it. Drag the gold corner to resize.",t));
      for(const key of ["width","height"]){
        const step=key==="width"?20:6;
        const adjust=n=>update(d,sidebar,{[key]:b[key]+n*step});
        controls.child(row().gap(6).child(label(key==="width"?"Width":"Height",12,t.foreground).flex_1())
          .child(tap(key+"-","−",()=>adjust(-1)).w(30)).child(label(b[key]+" px",12,t.foreground).w(50))
          .child(tap(key+"+","+",()=>adjust(1)).w(30)));
      }
    }
  }
  if(side){
    controls.child(label("Sidebar card",14,t.accent).font_bold())
      .child(row().gap(5).children(["Top","Bottom"].map((name,i)=>
        tap("side-"+i,name,()=>{d.spot.bottom=!!i;},!!d.spot.bottom===!!i).flex_1())))
      .child(row().gap(4).children(["Small","Medium","Large"].map((name,i)=>
        tap("size-"+i,name,()=>{d.spot.sideSize=i;},(d.spot.sideSize??1)===i).flex_1())));
  }
  const area=narrow?col():row().items_start();
  if(d.mode!=="Off")body.child(area.flex_none().gap(12).child(map).child(controls));
  else body.child(wrap("Pet thoughts are off. Choose a location above to adjust the cards.",t));
  if(side||b){
    const sw=Math.min(sidebar/z,width);
    const samples=b&&side&&b.width+sw+16>width?col():row();
    if(side)samples.child(col().w(sw).flex_none().child(sidebarMessage(
      {companionPreview:{pet:d.pet,line:sampleLine}},state,sidebar<160,d.spot,true)));
    if(b)samples.child(div().w(Math.min(b.width,width)).h(b.height).flex_none().child(terminalCard(d.pet,
      {status:"working",title:"Preview",line:sampleLine,cardWidth:b.width,cardHeight:b.height},state.prefs)));
    body.child(samples.gap(12).flex_none().justify_center());
  }
  const footer=row().flex_none().h(40).gap(8)
    .child(tap("placement-reset","Reset",()=>{d.spot={};})).child(div().flex_1())
    .child(tap("placement-cancel","Cancel",()=>finishPlacement(view,false)))
    .child(tap("placement-save","Save",()=>{
      if(d.mode!==thoughtLocation(state.prefs))chooseLocation(d.mode);
      finishPlacement(view,true);
    },true).px(20));
  return col().flex_1().min_h(0).gap(8).child(body).child(footer);
}
