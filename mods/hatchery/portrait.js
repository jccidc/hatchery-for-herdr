import { div, image, PathBuilder } from "gpui-kit";
import { roster, stages, forms, limits, tiers, speciesName } from "./rules.js";
import { profile, traits, dialogue, blend } from "./profile.js";
import { current } from "./store.js";
import { prop, row, col, sprite, label, asset, button, close, collection } from "./ui.js";

const cream="#fff5d9";
const mono=(value,size,color)=>label(value,size,color).font_family("Geist Mono");
const center=(text,x,y,width,height=16)=>row().absolute().left(x-width/2).top(y).w(width).h(height)
  .justify_center().child(text);

function radar({scores,top},color) {
  const points=factors=>traits.map((_,i)=>{
    const angle=i*2*Math.PI/5;
    return [56+Math.sin(angle)*51*factors[i],56-Math.cos(angle)*51*factors[i]];
  });
  const plot=div().absolute().top(14).left(74).size(112);
  const polygon=(pts,ink,stroke=0)=>{
    const path=(stroke?PathBuilder.stroke(stroke):PathBuilder.fill()).add_polygon(pts,true).build();
    plot.child(window.paint_path(path,ink).absolute().top(0).left(0).size(112));
  };
  const ring=r=>points(traits.map(()=>r));
  polygon(ring(1),color+"16");
  for(const r of [1,0.66,0.33]) polygon(ring(r),color+"38",1);
  const point=points(scores.map(n=>n/100));
  polygon(point,color+"69");
  polygon(point,blend(color,"#ffffff",0.55),1.7);
  for (const [x,y] of point) plot.child(div().absolute().left(x-2).top(y-2).size(4).rounded_full().bg(cream));
  const grid=div().relative().w(260).h(144).flex_none().child(plot);
  const anchors=[[130,0,168],[217,47,79],[163,114,64],[96,114,64],[42,47,79]];
  traits.forEach((title,i)=>{
    const [x,y,w]=anchors[i];
    const ink=top===i ? "#ffffff" : blend(color,"#ffffff",0.58);
    grid.child(center(label(title.toUpperCase()+(i===0?" "+scores[i]:""),10,ink)
      .when(top===i,el=>el.font_bold()),x,y,w));
    if(i) grid.child(center(mono(scores[i],10,color).font_semibold(),x,y+13,w));
  });
  return grid;
}

function bubble(view,p,a,name,color,expanded,petCare) {
  const w=expanded?316:236, font=expanded?13:11;
  const line=dialogue(p,a,view.phrase||0,petCare);
  const cut=line.length<=29 ? line.length : line.lastIndexOf(" ",29);
  const split=cut<14?29:cut;
  return div().relative().w(w).h(65).flex_none().id("say-"+p.addr)
    .cursor_pointer().tooltip("Next line")
    .on_mouse_down("left",(_e,cx)=>cx.stop_propagation())
    .on_click((_e,cx)=>{view.phrase=((view.phrase||0)+1)%3;cx.notify();})
    .child(div().absolute().top(9).left(5).w(w-10).h(56).bg(cream))
    .child(div().absolute().top(14).left(0).w(w).h(46).bg(cream))
    .child(div().absolute().top(12).left(7).w(w-14).h(50).bg("#0a0d16"))
    .child(div().absolute().top(16).left(3).w(w-6).h(42).bg("#0a0d16"))
    .child(row().absolute().left(13).top(0).h(18).px(10).bg(color)
      .child(mono(name.toUpperCase(),10,"#10131e").font_bold()))
    .child(col().absolute().left(14).top(21).w(w-32).gap(1)
      .child(mono(line.slice(0,split),font,cream))
      .child(mono(line.slice(split).trim(),font,cream)))
    .child(mono("\u25bc",9,color).absolute().right(9).bottom(6).when(!current().prefs.reduced,el=>el.loop("opacity",{from:0.5,to:1,period:1400})));
}

// Keep the pointer popup compact. The field guide has room for a larger portrait.
export function portrait(view,p,a,petCare=true,expanded=false) {
  const motion=!current().prefs.reduced;
  const width=expanded?340:260, height=expanded?224:138, size=expanded?192:112;
  const cardHeight=440+height-138, top=expanded?14:9;
  const backdrop=height*260/138;
  const s=roster[p.type], color=s.rarityColor, info=profile(p), name=p.stage?info.name:"Mystery egg";
  const stage=(forms[p.form]?forms[p.form]+" ":"")+stages[p.stage], goal=limits[p.stage+1];
  const sky=div().relative().w(width).h(height).flex_none().overflow_hidden()
    .when(view.o?.menu!=="collection",el=>el.child(image(asset("aura-"+p.type)).w(backdrop).h(height).absolute().left((width-backdrop)/2).top(0)))
    .when(view.o?.menu==="collection",el=>el.child(image(asset("hall-gallery")).w(width).h(width*80/96).absolute().left(0).top(height-width*80/96+20))
      .child(image(asset("radiance")).absolute().left((width-size)/2).top(0).size(size)))
    .child(div().absolute().top(top).left((width-size)/2).when(motion,el=>el.loop("top",{from:top,to:top+5,period:2100})).child(sprite(p,size)))
    .when(petCare && p.snack && Date.now()-p.snack.t<3200,el=>el.child(prop(p.snack.kind==="feed"?"apple":"drop",size*.32)
      .absolute().left(width*.46).top(height*.6).when(motion,token=>token.loop("top",{from:height*.69,to:height*.51,period:630}))))
    .child(row().absolute().left(12).top(12).h(22).px(9).rounded_full().bg(color)
      .child(label("\u2605".repeat(s.stars),11,"#111526")).tooltip(tiers[s.stars]))
    .when(a?.status==="idle" && p.stage>0,el=>el.child(mono("zZ",13,"#ffffffbc").absolute().left((width+size)/2-7)
      .top(29).when(motion,item=>item.loop("top",{from:29,to:21,period:1800}))))
    .when(petCare && view.o?.menu==="pet" && p.stage>0,el=>el.child(
      button("care",label("Care",12,cream),()=>{close();collection(p.addr);}).absolute().right(10).bottom(9).bg("#0c1024cf")))
    .child(button("close",label("\u00d7",17,cream),close).absolute().top(10).right(10)
      .size(26).rounded_full().bg("#0c1024bf"));
  const identity=row().w(width-30).h(46).flex_none().justify_between()
    .child(label(name,expanded?24:20,"#ffffff").font_semibold().min_w(0))
    .child(row().px(9).h(24).flex_none().rounded_full().border(1).border_color(color).bg(color+"18")
      .child(label(p.stage?speciesName(p):"Unhatched",expanded?13:11,"#ffffff").font_medium()));
  const xp=row().w(width-32).gap(8).h(31).flex_none().child(label(stage,expanded?13:11,color).font_semibold())
    .child(div().flex_1().h(4).bg(color+"35").rounded(2)
      .child(div().h(4).rounded(2).bg(color).w((p.stage?(goal?100*p.xp/goal:100):0)+"%")))
    .child(mono(p.stage ? (goal?p.xp+" / "+goal:p.xp)+" XP" : "Waiting for work",expanded?12:10,"#ffffff"));
  const body=col().w(width+4).h(cardHeight).items_center().flex_none().rounded(14).overflow_hidden()
    .border(2).border_color(color).bg(blend(view.o?.menu==="collection"?"#281427":"#090d18",color,0.115))
    .child(sky).child(identity).child(radar(info,color)).child(xp).child(bubble(view,p,a,p.stage?name:"EGG",color,expanded,petCare));
  return row().w(width+20).h(cardHeight+16).flex_none().justify_center().rounded(22).bg(color+"12")
    .child(row().w(width+12).h(cardHeight+8).justify_center().rounded(18).bg(color+"24").child(body));
}
