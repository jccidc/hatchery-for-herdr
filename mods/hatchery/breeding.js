import {div,image} from "gpui-kit";
import {asset,button,col,label,row,sprite} from "./ui.js";
import {candidates,eligible,pairing,pairings,readyPair,startPair} from "./families.js";
import {roster,tiers,tierColors,stages} from "./rules.js";
import {current,publish} from "./store.js";
import {effect} from "./sound.js";
import {profile} from "./profile.js";
import {stagePicture} from "./resident.js";
import {pairWarmthToday} from "./progress.js";

const ink="#452038",brown="#79402e",paper="#ffedc4",wine="#65263f",green="#155842";
const text=(s,n,color)=>div().text_size(n).text_color(color).whitespace_normal().child(s);
const title=(s,n)=>label(s,n,ink).font_family("Georgia").font_bold();
const centered=()=>row().justify_center().flex_none();

export function breedingBook(view,s,hatch){
  const best=candidates(s),met=r=>s.found.includes(r.type);
  const available=r=>!met(r)&&eligible(best,r);
  const recipe=pairing(view.recipe??view.o.recipe??s.pair?.type)||pairings.find(available)||pairings[0];
  const {type,parents,name,stars,cost}=recipe;
  const mine=s.pair?.type===type,ready=mine&&readyPair(s),done=met(recipe);
  const pick=id=>(_e,cx)=>{
    view.recipe=id;view.peek=id===s.pair?.type?0:1;
    effect(current().prefs,"page");cx.notify();
  };
  const width=Math.min(832,view.o.width-20),narrow=width<640;
  const height=Math.max(376,Math.round(width*150/272));
  const wrap=col().flex_1().min_h(0).items_center().id("pair-scroll").overflow_y_scrollbar().gap(2);
  const tabs=row().h(39).flex_none().gap(narrow?2:6).justify_center();
  for(let i=1;i<tiers.length;i++){
    const set=pairings.filter(r=>r.stars===i);
    const first=set.find(r=>r.type===s.pair?.type)||set.find(available)||set[0];
    tabs.child(button("rarity-"+i,label(tiers[i],narrow?11:13,i===stars?ink:tierColors[i]).font_semibold(),pick(first.type))
      .bg(i===stars?tierColors[i]:"#44273d").hover(el=>el.bg(i===stars?tierColors[i]:"#714054")));
  }
  const spread=narrow?col().w(width).gap(4):row().relative().w(width).h(height)
    .child(image(asset("hall-ledger")).absolute().top(0).left(0).w(width).h(height));
  const page=()=>narrow?col().p(12).rounded(6).flex_none().bg(paper):
    col().flex_none().w(width/2).h(height).px(Math.round(width*.049)).py(Math.round(height*.117));
  const list=page().gap(3),detail=page().gap(4);
  const compact=width<755;
  const chapter=pairings.filter(r=>r.stars===stars);
  const rowH=narrow?46:Math.min(50,Math.floor((height*.76-74)/chapter.length));
  list.child(row().h(30).flex_none().justify_between().child(title(tiers[stars]+" pairings",compact?17:20))
    .child(label(pairings.filter(met).length+" / "+pairings.length,12,brown).mr(narrow?0:38)));
  for(const r of chapter){
    const focus=r===recipe,active=s.pair?.type===r.type;
    const status=met(r)?"Hatched":active?readyPair(s)?"Ready!":"Warming":available(r)?"Can pair":"Locked";
    const item=row().id("recipe-"+r.type).gap(4).h(rowH).px(5).flex_none().rounded(5)
      .cursor_pointer().bg(focus?wine:"#e2a15225").hover(el=>el.bg(focus?wine:"#efc58a"))
      .on_click(pick(r.type)).tooltip(r.parents.map(id=>roster[id].name).join(" + "));
    item.child(sprite({type:r.type,stage:2},rowH-6));
    const names=col().flex_1().min_w(0).child(label(r.name,compact?13:14,focus?paper:ink).font_bold());
    if(rowH>=37)names.child(label(r.parents.map(id=>roster[id].name).join(" + "),11,focus?"#ffcc93":brown));
    item.child(names).child(label(status,11,focus?paper:available(r)||active?green:brown).font_semibold());
    list.child(item);
  }
  list.child(div().flex_1()).child(label("One nest   /   Up to 8 warmth a day",12,brown).flex_none());
  const stage=view.peek??(mine?0:1),portraitW=compact?168:216,portraitH=portraitW/2;
  detail.child(row().flex_none().justify_between().child(title(stage===4?roster[type].elder:name,compact?17:21))
    .child(label("No. "+String(type+1).padStart(3,"0"),12,brown)));
  const portrait=stagePicture({type,stage},portraitW,portraitH).rounded(7);
  const paint=row().gap(6).flex_none().justify_center().child(portrait.tooltip(recipe.story));
  const stageTabs=col().gap(1);
  for(let i=0;i<5;i++)stageTabs.child(button("peek-"+i,label(stages[i],11,i===stage?paper:ink),(_e,cx)=>{
    view.peek=i;cx.notify();
  }).h(compact?16:20).bg(i===stage?wine:"#efcf92").hover(el=>el.bg(i===stage?wine:"#dbac69")));
  detail.child(paint.child(stageTabs));
  if(!compact||narrow)detail.child(text(recipe.story,13,brown).flex_none());
  const duo=centered().gap(5);
  for(const [j,id] of parents.entries()){
    const p=best.get(id);
    if(j)duo.child(label("+",15,brown));
    const grown=p?.stage>=3,display=grown?p:{type:id,stage:3,form:1};
    duo.child(row().gap(3).child(sprite(display,compact?30:39))
      .child(col().child(label(roster[id].name,compact?11:13,ink).font_semibold())
        .child(label(p?stages[p.stage]:"Not met",11,grown?green:brown)))
      .tooltip(p?profile(p).name+" / "+p.xp+" XP":"Discover "+roster[id].name+" first"));
  }
  const heat=mine?s.pair.heat:done?cost:0;
  const days=cost/8;
  detail.child(duo).child(div().flex_1())
    .child(row().justify_between().flex_none().child(label(done?"Discovered":ready?"Ready to hatch":days+" active day"+(days===1?"":"s")+" minimum",12,ink).font_semibold())
      .child(label(heat+" / "+cost+" warmth",12,brown)))
    .child(row().h(7).flex_none().gap(2).children(Array.from({length:cost},(_,i)=>div().flex_1().h(7).rounded(1).bg(i<heat?"#e98131":"#994e4a"))));
  const message=mine?(ready?"Your egg is ready. Both parents stay in town.":pairWarmthToday(s)>=8?"Resting until tomorrow. The egg keeps its warmth.":"Finish tasks to warm the egg. Long tasks earn double."):
    done?"This family has joined the village.":stars===5?"Raise both to Adult and at least one to Elder.":"Two Adults or Elders. Both stay in town.";
  detail.child(text(message,compact?12:13,brown).flex_none());
  const act=(id,message,fn)=>detail.child(button(id,label(message,13,paper).font_semibold(),fn).h(30).bg(wine).hover(el=>el.bg("#903e51")));
  if(ready)act("hatch-pair","Hatch "+name,(_e,cx)=>{hatch(type);cx.notify();});
  else if(s.pair&&!mine)act("back-pair","Return to "+roster[s.pair.type].name,pick(s.pair.type));
  else if(available(recipe)&&!mine)act("start-pair","Pair "+parents.map(i=>roster[i].name).join(" + "),(_e,cx)=>{
    const latest=current();
    if(startPair(latest,type)){publish(latest);effect(latest.prefs,"page");}
    view.recipe=type;view.peek=0;cx.notify();
  });
  else detail.child(centered().rounded(6).h(30).bg("#e8bc80").child(label(done?"Hatched":mine?"Warming   /   "+pairWarmthToday(s)+" of 8 today":"Parents needed",13,ink).font_bold()));
  return wrap.child(tabs).child(spread.flex_none().child(list).child(detail));
}
