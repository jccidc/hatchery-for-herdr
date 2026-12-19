import {div,image} from "gpui-kit";
import {openOverlay,settings} from "herdr";
import {asset,button,col,row,label,close,guideSize,sprite} from "./ui.js";
import {current,publish} from "./store.js";
import {profile} from "./profile.js";
import {jobs} from "./jobs.js";
import {twinkle} from "./sky.js";
import {gift,unwrap,calendar,designs,designFor,tiers} from "./festival.js";
import {openShop} from "./outfitters.js";
import {effect} from "./sound.js";

export const scenes={
  snowman:[0,"The snow keeper","Winter","The scarf belongs to the village. Every winter, someone ties it a little higher."],
  blossom:[1,"Petal rest","Spring","The first pink petals always land on the bench. The last ones drift all the way to the orchard."],
  egg:[2,"The ribbon egg","Easter","This one stays in the square. During Easter, find three small eggs around town for 10 Sparks each."],
  umbrella:[3,"Lakeside shade","Summer","A striped patch of shade, two empty chairs and a basket of berries. The afternoon can wait."],
  harvest:[4,"The last sheaf","Autumn","The growers tie the season’s last bundle in red and leave it by the road for good luck."],
  pumpkin:[5,"Lantern grin","Halloween","Every October the candle comes back. Nobody in the Vale admits to lighting it."],
  party:[6,"Sky blossoms","Illuminations","Look up at New Year, or light all 100 ornaments in December to see fireworks over the roofs."],
  ghost:[7,"Willow wisp","Halloween","It has been practicing its scare all week. So far, three residents have asked for a hug."],
  parcel:[8,"Under the tree","Christmas","One gift each day from December 1 through 25. Look for extra Sparks every fifth day."]
};

const gold="#ffda88",cream="#fff6dd",soft="#b5c4e1",mint="#88f3d1",ink="#121a30";
const title=(s,n)=>label(s,n,cream).font_family("Georgia").font_bold();
const copy=s=>div().text_size(14).text_color(soft).whitespace_normal().child(s);
const action=(id,name,fn,lit=false)=>button(id,label(name,13,lit?ink:cream).font_semibold(),fn)
  .h(32).bg(lit?gold:"#293656").hover(el=>el.bg(lit?"#ffedbd":"#405379"));
export function openKeepsake(kind="tree",ornament){
  const size=guideSize(globalThis.window.viewport_size(),settings().zoom);
  const stacked=size.width<650;
  const side=Math.max(1,Math.min(538,stacked?size.width-2:Math.min(size.height-2,size.width-312)));
  const width=stacked?side+2:Math.min(size.width,side+326);
  const height=stacked?Math.min(size.height,side+480):side+2;
  return openOverlay({mod:"hatchery",kind:"dialog",modal:false,frame:"none",width,height,
    props:{menu:"keepsake",kind,side,stacked,ornament}});
}

// Scatter early finishes across the fir. A slot stays put as later ornaments arrive.
const branches=[];
for(const [r,count] of [2,3,4,5,6,7,8,9,10,11,11,12,12].entries()){
  for(let i=0;i<count;i++)branches.push([.5+(i-(count-1)/2)*Math.min(.04+r*.003,.062),.147+r*.055]);
}
const at=n=>branches[((n-1)*37+35)%100];
const charm=(tree,n)=>designFor(n,tree.items?.[n]);
function hang(view,n,cx,reduced){
  view.number=n;
  const seq=view.seq=(view.seq||0)+1;
  view.beat=3;
  if(!n||reduced)return;
  view.beat=0;
  for(const [i,delay] of [140,910,1660].entries())cx.timer.after(delay,c=>{
    if(view.closed||seq!==view.seq)return;
    view.beat=i+1;c.notify();
  });
}
function paint(scene,kind,d,reduced){
  const tree=kind==="tree",cell=tree?0:scenes[kind][0],step=d+6;
  scene.child(image("mods/hatchery/art/keepsake-"+(tree?"tree":"seasons")+".png").absolute()
    .size(tree?d:step*3).left(tree?0:-(cell%3)*step-3).top(tree?0:-Math.floor(cell/3)*step-3));
  if(tree)twinkle(scene,"fir",0,0,d,d,reduced);
  if(reduced)return;
  const tint={blossom:"#ffc3dd",harvest:gold,egg:"#fff5a6",ghost:mint,pumpkin:"#ffa03a",umbrella:"#97f8ff"}[kind];
  for(let i=0;i<20;i++){
    const x=d*((i*37+3)%101)/100,y=d*((i*23+5)%103)/100;
    const flake=div().absolute().left(x).rounded_full().bg(tint||"#fffcf1").size(2+i%4)
      .loop("top",{from:y-12,to:y+12+i%5*4,period:2700+i*132})
      .loop("opacity",{from:.08,to:.91,period:1350+i*105});
    scene.child(flake);
  }
  if(tree||kind==="pumpkin"||kind==="parcel"||kind==="party"){
    const pos=tree?[[.5,.058]]:kind==="party"?[[.27,.25],[.73,.18],[.56,.33]]:[[.5,.56]];
    for(const [x,y] of pos)scene.child(image(asset(kind==="party"?"fair-burst":"radiance")).absolute().size(d*.31)
      .top((y-.155)*d).left((x-.155)*d).loop("opacity",{from:.03,to:tree?.38:.8,period:1320+Math.round(1800*x)}));
  }
}
function ornaments(scene,view,tree,d,cx,reduced){
  const number=view.number,beat=reduced?3:view.beat;
  for(let n=1;n<=tree.count;n++){
    const [x,y]=at(n),{key,name}=charm(tree,n);
    const selected=number===n,diameter=d*(selected?.063:.048);
    if(selected&&beat>=1){
      scene.child(image(asset("radiance")).absolute().size(d*.123).left(d*(x-.0615)).top(d*(y-.0615)).opacity(.73));
    }
    const el=div().id("bauble-"+n).absolute().size(diameter).left(x*d-diameter/2).top(y*d-diameter/2)
      .cursor_pointer().tooltip("#"+n+"   "+name)
      .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click((_e,c)=>{
        hang(view,n,c,true);view.book=false;c.notify();
      });
    if(selected&&beat===3)el.rounded_full().border(2).border_color("#fff6ac").bg("#ffdc5a55");
    if(!selected||beat===3)el.child(image(asset("charm-"+key)).size_full());
    scene.child(el);
  }
  if(!number||beat===3)return;
  const [x,y]=at(number),size=d*(beat===0?.18:.063);
  scene.child(image(asset("charm-"+charm(tree,number).key)).id("hang-"+view.seq).absolute()
    .left((beat?x:.5)*d-size/2).top((beat?y:.86)*d-size/2).w(size).h(size)
    .transition("left",750).transition("top",750).transition("width",750).transition("height",750));
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,r=beat===2?.14:.025;
    scene.child(image(asset("spark")).id("flare-"+view.seq+"-"+i).absolute().size(d*.035)
      .left((x+Math.cos(a)*r-.017)*d).top((y+Math.sin(a)*r-.017)*d).opacity(beat===1?1:0)
      .transition("left",600).transition("top",600).transition("opacity",560));
  }
}

const tierColors=["#c2d1e5","#59efbb","#63bdff","#dca0ff","#ffd460"];
function charmBook(panel,view,years){
  const entries=new Map();
  for(const [i,year] of years.entries())for(let n=1;n<=year.count;n++){
    const design=designFor(n,year.items?.[n]);
    entries.set(design,{i,n,count:(entries.get(design)?.count||0)+1});
  }
  panel.child(row().child(title("Ornament book",22)).child(div().flex_1()).child(label(entries.size+" / 25",14,mint)));
  for(let t=0;t<tiers.length;t++){
    const color=tierColors[t],line=row().gap(5);
    panel.child(label(tiers[t],12,color).font_bold());
    for(const design of designs.slice(t*5,t*5+5)){
      const owned=entries.get(design),selected=view.clue===design.at;
      const tip=owned?design.name+"   ×"+owned.count:"Unlock at "+design.at+" ornaments";
      line.child(button("design-"+design.key,image(asset("charm-"+(owned?design.key:"locked"))).size(38),(_e,c)=>{
        if(owned){
          const page=years[owned.i];
          view.yearIndex=owned.i===years.length-1?undefined:owned.i;
          view.year=page.year;view.count=page.count;
          hang(view,owned.n,c,true);view.book=false;
        }else view.clue=design.at;
        c.notify();
      }).px(0).flex_1().h(42).bg(selected?"#394869":"#1d2b47").border(1)
        .border_color(selected||owned?color:"#314260").tooltip(tip));
    }
    panel.child(line);
  }
  const next=view.clue||designs.find(d=>!entries.has(d))?.at;
  panel.child(label(next?"Unlock at "+next+" ornaments on one tree":"All 25 designs collected",13,gold));
  panel.child(action("back-to-story","Back to tree",(_e,c)=>{view.book=false;c.notify();}));
}
function story(panel,view,tree,reduced){
  const n=view.number,item=tree.items?.[n];
  panel.child(title("Light the Vale",27)).child(label(tree.count+" of 100 ornaments",14,mint));
  panel.child(div().w_full().h(5).rounded(3).bg("#35436a")
    .child(div().h(5).w(Math.floor(260*tree.count/100)).rounded(3).bg(gold)));
  if(!n){
    panel.child(copy("Finish a task in December to hang your first ornament. Open the ornament book to see what comes next."));
    return;
  }
  const {key,tier,name}=charm(tree,n);
  panel.child(row().gap(12).child(image(asset("charm-"+key)).size(62)).child(col().gap(4)
    .child(label(tiers[tier].toUpperCase()+"   /   #"+String(n).padStart(3,"0"),12,tierColors[tier]).font_bold())
    .child(title(name,20))));
  const note=col().p(9).rounded(9).gap(4).bg("#202d48");
  if(item){
    const dt=new Date(item.t),time=dt.getHours()+":"+String(dt.getMinutes()).padStart(2,"0");
    note.child(row().gap(9).child(sprite(item,44)).child(col().gap(2)
      .child(title(profile(item).name,18)).child(label(jobs[item.job]?.title||"Village work",13,mint))));
    if(item.tab)note.child(label(item.tab,14,cream).tooltip(item.tab));
    note.child(label("Dec "+dt.getDate()+"  ·  "+time+"  ·  "+(item.minutes||"<1")+" min active",12,soft));
  }else note.child(copy("A keepsake for an earlier finish. Its resident and task weren’t recorded."));
  panel.child(note);
  const pick=num=>(_e,c)=>{hang(view,num,c,true);c.notify();};
  if(tree.count>1)panel.child(row().gap(5).child(action("prev-charm","‹ Prev",pick(n===1?tree.count:n-1)).flex_1())
    .child(action("next-charm","Next ›",pick(n%tree.count+1)).flex_1())
    .child(action("last-charm","Latest",pick(tree.count)).flex_1()));
  if(!reduced)panel.child(action("replay-charm","Replay arrival",(_e,c)=>{hang(view,n,c,false);c.notify();},true));
}
export function keepsake(view,s,cx){
  const {kind,side:d,stacked}=view.o,reduced=s.prefs.reduced,now=Date.now();
  const tree=kind==="tree",years=[...(s.pastTrees||[]),s.tree||{year:calendar(now).year,count:0}];
  const page=years[view.yearIndex]||years.at(-1);
  const root=(stacked?col().id("stacked-sights").overflow_y_scrollbar():row().overflow_hidden()).size_full()
    .bg(ink).rounded(13).border(1).border_color("#9e8056");
  const scene=div().relative().size(d).flex_none().overflow_hidden();
  paint(scene,kind,d,reduced);
  const panel=col().p(14).gap(view.book?5:7).w_full();
  panel.child(row().child(label(tree?"DECEMBER   /   "+page.year:scenes[kind][2].toUpperCase(),12,gold).font_bold())
    .child(div().flex_1()).child(action("sight-close"," × ",close)));
  if(tree){
    if(view.year!==page.year||view.count!==page.count){
      const first=view.year===undefined?view.o.ornament:0;
      view.year=page.year;view.count=page.count;view.book=false;
      hang(view,first>0&&first<=page.count?first:page.count,cx,reduced);
    }
    ornaments(scene,view,page,d,cx,reduced);
    if(view.book)charmBook(panel,view,years);
    else {
      story(panel,view,page,reduced);
      panel.child(action("charm-book","Ornament book",(_e,c)=>{view.book=true;view.clue=null;c.notify();}));
    }
    if(!view.book&&years.length>1){
      const prev=((view.yearIndex??years.length-1)+years.length-1)%years.length;
      panel.child(action("tree-year","Visit December "+years[prev].year,(_e,c)=>{view.yearIndex=prev;c.notify();}));
    }
  }else{
    if(!stacked&&d>385)panel.child(div().h(Math.floor((d-345)/2)));
    panel.child(image(asset("fair-"+kind)).size(72)).child(title(scenes[kind][1],27)).child(copy(scenes[kind][3]));
  }
  if((tree&&!view.book)||kind==="parcel"){
    const amount=gift(s,now);
    if(amount)panel.child(action("gift-here","Open gift   +"+amount+" Sparks",(_e,c)=>{
      const state=current();
      if(unwrap(state,Date.now())){publish(state);effect(state.prefs,"bells");view.gift=amount;}
      c.notify();
    },true));
    else if(view.gift)panel.child(label("Unwrapped   +"+view.gift+" Sparks",14,mint));
    if(!tree)panel.child(action("see-tree","Visit the tree",()=>{close();openKeepsake();}));
  }
  if(!view.book)panel.child(action("sight-calendar","Village calendar",()=>{close();openShop("Calendar");}));
  root.child(scene);
  if(stacked)return root.child(panel.flex_none());
  return root.child(col().id("sight-notes").h_full().min_w(0).flex_1().overflow_y_scrollbar().child(panel.flex_none()));
}
