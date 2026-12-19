import {foundingCount} from "./families.js";
import {div,image} from "gpui-kit";
import {asset,button,close,col,collection,label,row,sprite} from "./ui.js";
import {profile,records} from "./profile.js";
import {statistics} from "./progress.js";
import {effect} from "./sound.js";
import {villageWorks} from "./vale.js";
import {roster,noticeAction,careKind} from "./rules.js";
import {applyCare} from "./cards.js";

const cream="#fff3ce",gold="#ffce79",ink="#492336",brown="#773e29";
const art=name=>image(asset("hall-"+name));
const text=(s,n,color)=>div().text_size(n).text_color(color).whitespace_normal().child(s);
const chapters=["Village","Milestones","Notices","Town works"];
export function paperSize(width,height){
  const w=Math.min(width-24,Math.max(550,(height-100)*272/150));
  const h=Math.round(w*150/272),compact=w<700;
  const pad=Math.round(h*.10),heading=compact?24:32,gap=compact?3:4;
  // Reserve the title, divider, navigation, their gaps and a flexible spacer.
  const body=h-pad*2-heading-2-27-gap*4;
  const count=Math.max(1,Math.min(5,Math.floor(body/((compact?38:43)+gap))));
  return {w,h,pad,heading,gap,compact,count,lineH:Math.floor(body/count)-gap};
}
export function ledger(view,s){
  const {w,h,pad,heading,gap,compact,count,lineH}=paperSize(view.o.width,view.o.height);
  const stats=statistics(s), chapter=view.chapter||0;
  const events=chapter===1?s.journal||[]:s.activity||[];
  const spreads=chapter&&chapter<3?Math.max(1,Math.ceil(events.length/(2*count))):1;
  const spread=Math.min(view.spread||0,spreads-1);
  const turn=(n,i)=>{if(n!==chapter||i!==spread)effect(s.prefs,"page");view.chapter=n;view.spread=i;};
  const tabs=row().flex_none().h(42).gap(5).justify_center();
  for(const [i,name] of chapters.entries()){
    tabs.child(button("chapter-"+i,label(name,compact?12:14,i===chapter?ink:cream).font_semibold(),(_e,cx)=>{
      turn(i,0);cx.notify();
    }).bg(i===chapter?gold:"#573045").hover(el=>el.bg(i===chapter?"#ffe193":"#874056")));
  }
  const book=row().relative().flex_none().w(w).h(h).child(art("ledger").absolute().top(0).left(0).w(w).h(h));
  const byGene=new Map(records(s).map(it=>[it.p.gene,it]));
  for(let i=0;i<2;i++){
    const number=spread*2+i+1;
    const page=col().w(w/2).h(h).flex_none().px(Math.round(w*.048)).py(pad).gap(gap);
    const title=chapter?chapters[chapter]:i?"Decorations":"The village";
    page.child(label(title,compact?16:22,ink).font_bold().h(heading).flex_none())
      .child(div().h(2).bg("#d19f61").flex_none());
    if(chapter===3){
      for(const item of villageWorks(stats.pets).slice(i*3,i*3+3)){
        page.child(row().flex_1().gap(6)
          .child(art(item.kind).size(compact?46:74).opacity(item.done?1:.48))
          .child(col().flex_1().gap(2).child(label(item.title,compact?13:16,ink).font_bold())
            .child(label(item.task,12,brown))
            .child(label(item.done?"Built  /  "+item.n+" jobs":item.n+" of "+item.goal,12,item.done?"#246449":brown))));
      }
      if(i)page.child(text("Completed jobs build these landmarks. They stay when a pet retires.",compact?12:14,brown).flex_1());
    }else if(!chapter&&!i){
      const line=(name,value)=>row().flex_1().justify_between().gap(4)
        .child(label(name,compact?12:15,brown)).child(label(value,compact?14:18,ink).font_bold());
      page.child(line("Families",s.found.length+" / "+roster.length))
        .child(line("Elder families",stats.elders))
        .child(line("Tasks finished",stats.finishes))
        .child(line("Active minutes",stats.minutes).tooltip("Whole minutes on completed tasks since the town update"))
        .child(line("Town / Bred",(s.brood||0)+" / "+(s.found.length-foundingCount(s))))
        .child(line("Warmth",s.warmth||0));
    }else if(!chapter){
      for(const [name,n,target,what,perk] of stats.awards){
        const done=n>=target;
        page.child(row().flex_1().gap(5).tooltip(name+" / "+what+" / "+n+" of "+target)
          .child(label(done?"\u2605":"\u2606",16,done?"#a54720":"#8e6847"))
          .child(label(perk,compact?12:14,ink).flex_1().font_medium())
          .child(label(done?"Earned":n+"/"+target,12,done?"#246449":brown)));
      }
    }else{
      const start=(number-1)*count;
      const entries=events.slice(start,start+count);
      if(!entries.length)page.child(text(events.length?"More to come...":"Your village stories will appear here.",14,brown));
      for(const [index,event] of entries.entries()){
        const it=byGene.get(event.gene), pet=it?.p, date=new Date(event.t);
        const stamp=(date.getMonth()+1)+"/"+date.getDate()+"  "+date.toTimeString().slice(0,5);
        const name=pet?profile(pet).name:roster[event.type].name;
        const action=chapter===2&&!it?.retired?noticeAction(s,pet,event):null;
        const line=row().gap(6).h(lineH).flex_none().rounded(5).flex_1()
          .child(sprite(pet||{type:event.type,stage:2},compact?27:38))
          .child(col().flex_1().min_w(0)
            .child(row().justify_between().child(label(name,compact?12:14,ink).font_bold()).child(label(stamp,11,brown)))
            .child(label(action&&event.event.length>30?"I'm starving! Snack time?":event.event,compact?11:13,brown)));
        if(it)line.id("entry-"+(start+index)).cursor_pointer().hover(el=>el.bg("#edcf95"))
          .tooltip(event.event+" / Open card").on_click(()=>{close();collection(pet.addr,it.retired?"Retired":"Collection",pet.rank);});
        const entry=row().h(lineH).flex_none().gap(4).child(line.min_w(0));
        if(action==="feed"||action==="water"){
          const title=action==="water"?"Water":pet.freeFeeds?"Feed free":"Feed (2)";
          entry.child(button("care-entry-"+(start+index),label(title,compact?11:12,cream).font_bold(),(_e,cx)=>{
            applyCare(pet,action,event);cx.notify();
          }).bg(action==="water"?"#285575":"#7a3542").hover(st=>st.bg("#4f3847"))
            .tooltip(action==="water"?"Refill for free":pet.freeFeeds?"Use one free feed":"Spend two treats"));
        }else if(action==="need-treats")entry.child(label("Need 2",11,brown).tooltip("Earn treats by finishing tasks"));
        else if(event.resolved&&s.prefs.petCare)entry.child(label(careKind(event)==="water"?"Watered":"Fed",11,"#246449").font_bold());
        page.child(entry);
      }
      page.child(div().flex_1());
    }
    const foot=row().h(27).flex_none().justify_between();
    const flip=(delta,txt)=>button("turn-"+delta,label(txt,13,brown).font_bold(),(_e,cx)=>{
      if(spread+delta<0)turn(chapter-1,chapter>1?Math.max(0,Math.ceil((chapter===2?s.journal?.length||0:s.activity?.length||0)/(2*count))-1):0);
      else if(spread+delta>=spreads)turn(chapter+1,0);
      else turn(chapter,spread+delta);
      cx.notify();
    }).bg("#f1cf90").hover(el=>el.bg("#dbac69"));
    if(!i&&(chapter||spread))foot.child(flip(-1,"<  Back"));
    foot.child(label("Page "+number,12,brown));
    if(i&&(chapter<3||spread+1<spreads))foot.child(flip(1,"Next  >"));
    page.child(foot);book.child(page);
  }
  return col().flex_1().min_h(0).items_center().id("open-ledger").overflow_y_scrollbar().child(tabs).child(book);
}
