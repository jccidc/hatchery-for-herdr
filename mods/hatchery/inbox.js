import {div} from "gpui-kit";
import {fileShelf,toggleFiles} from "./files.js";
import {agents,run,shared,setShared,theme} from "herdr";
import {current} from "./store.js";
import {button,col,label,row,sprite,postIcon} from "./ui.js";
import {profile,personality,remark} from "./profile.js";
import {quiet,tabName,thoughtLocation} from "./rules.js";

const key="hatchery.thoughtFeed", day=86400000;
const tabs=["Time","Spaces","Residents","Needs you"];
const statuses={working:"Working",blocked:"Needs you",done:"Finished",idle:"Idle"};
export const feedOn=()=>shared("hatchery.keepThoughts")===true;
export function setFeed(on){
  setShared("hatchery.keepThoughts",on);
  if(!on)setShared(key,[]);
}
export function recent(items,now){
  const result=[];
  let bytes=2;
  for(const e of items){
    if(!e||!(now>=e.t&&now-e.t<day))continue;
    // Upper bound UTF-8 bytes, including surrogate pairs and JSON escaping.
    const json=JSON.stringify(e);
    bytes+=json.length+2*(json.match(/[^\x00-\x7f]/g)?.length||0)+1;
    if(bytes>900*1024)break;
    result.push(e);
    if(result.length===1000)break;
  }
  return result;
}
export function pruneFeed(now=Date.now()){
  const entries=shared(key)||[];
  if(!entries.length)return;
  const next=feedOn()?recent(entries,now):[];
  if(next.length!==entries.length)setShared(key,next);
}
function summary(a,p,text,t){
  return {t,addr:a.address,space:(a.space_name||"Other").slice(0,64),title:tabName(a).slice(0,80),
    tab:a.tab,status:a.status,text:text.replace(/\s+/g," ").trim().slice(0,240),
    pet:p?.stage?{gene:p.gene,type:p.type,stage:p.stage,form:p.form}:null};
}
// Status timing is local. Never treat a completed turn as a successful build.
export function workTime(p,e){
  if(!p)return 0;
  const end=e.since>0&&e.since<=e.t?e.since:e.t;
  const last=e.from==="working"&&p.segment>0?Math.max(0,end-p.segment):0;
  return (p.activeMs||0)+last;
}
function elapsed(ms){
  const sec=Math.floor(ms/1000);
  if(sec<60)return Math.max(1,sec)+"s";
  if(sec<3600)return Math.floor(sec/60)+"m"+(sec%60?" "+sec%60+"s":"");
  return Math.floor(sec/3600)+"h "+Math.floor(sec%3600/60)+"m";
}
function localUpdate(p,e){
  const time=e.activeMs>=1000?elapsed(e.activeMs):"";
  if(e.to==="blocked")return (time?"Paused after "+time+" of work. ":"")+remark(p,"blocked");
  if(e.to==="working"&&e.from==="blocked")return "Back at work after waiting for input.";
  if((e.to==="done"||e.to==="idle")&&e.completed){
    const total=p.finishes>1?" That's "+p.finishes+" turns together.":"";
    return "Finished a turn"+(time?" with "+time+" of active work":"")+"."+total;
  }
  return "";
}
// Save only a display line and its attribution. Never store a pane, prompt or agent object.
export function record(s,list,events,now,ai){
  if(!feedOn()||s.prefs.companions===false||quiet(s.prefs)||thoughtLocation(s.prefs)==="Off")return;
  const batch=[];
  for(const e of events){
    const a=list.find(a=>a.address===e.addr),p=s.pets[e.addr];
    if(!p?.stage||!a||s.sleeping?.[e.addr]||a.status!==e.to)continue;
    if(ai?(!s.prefs.thoughts||p.gene!==ai.gene||ai.error):(!e.from||!s.prefs.bark))continue;
    const line=ai?ai.text:localUpdate(p,e);
    if(line)batch.push({...summary(a,p,line,now),...(ai?{ai:true,since:a.since}:{local:true})});
  }
  if(batch.length)setShared(key,recent(batch.concat(shared(key)||[]),now));
}
export function needsYou(s,list,now,history=[]){
  return list.filter(a=>a.status==="blocked"&&!s.sleeping?.[a.address]).sort((a,b)=>(b.since||0)-(a.since||0)).map(a=>{
    const p=s.prefs.companions===false?null:s.pets[a.address];
    const enabled=p?.stage&&thoughtLocation(s.prefs)!=="Off";
    const note=enabled&&s.prefs.thoughts&&a.since&&history.find(e=>e.ai&&e.status==="blocked"&&
      e.since===a.since&&e.addr===a.address&&e.tab===a.tab&&e.pet?.gene===p.gene);
    const line=note?.text||(enabled?remark(p,"blocked"):"Waiting for your input.");
    return {...summary(a,p,line,a.since||now),ai:!!note};
  });
}
function match(entry,s,list){
  return list.find(a=>a.address===entry.addr&&!s.sleeping?.[a.address]&&
    (entry.tab==null||a.tab===entry.tab)&&(!entry.pet||s.pets[a.address]?.gene===entry.pet.gene));
}
function entryCard(e,i,s,list,t,now,live){
  const a=match(e,s,list),color=t.blocked||t.accent;
  const name=e.pet?profile(e.pet).name:"Agent",mins=Math.max(0,Math.floor((now-e.t)/60000));
  const age=mins<1?"now":mins<60?mins+"m":Math.floor(mins/60)+"h";
  const waiting=e.status==="blocked"&&a?.status==="blocked"&&(!a.since||e.t>=a.since);
  const state=!a?"Chat unavailable":e.status==="blocked"&&!waiting?"No longer waiting":statuses[e.status];
  const source=e.ai?"AI thought":e.local?"Local activity":"";
  const hint=[a?"Open "+tabName(a):e.title,e.space,e.pet&&personality(e.pet),state,source].filter(Boolean).join(" · ");
  const card=row().id("thought-"+i).items_start().px(8).py(9).gap(9).flex_none()
    .border_b(1).border_color(t.border)
    .bg(waiting?t.raised:t.surface).tooltip(hint)
    .when(!!a,b=>b.cursor_pointer().hover(v=>v.bg(t.raised)).on_click(()=>{
      const target=match(e,current(),agents());
      if(target&&(!live||target.status==="blocked"&&(!target.since||target.since===e.t)))run("agent.focus",{terminal:target.address});
    }));
  if(e.pet&&s.prefs.companions!==false)card.child(sprite(e.pet,27).mt(1));
  const head=row().gap(5).h(21).min_w(0)
    .child(label(name,13,t.foreground).font_bold().max_w(82))
    .child(label("· "+e.title,12,t.muted).flex_1().min_w(0));
  if(e.space)head.child(label(e.space,10,t.muted).max_w(78).px(5).py(1).rounded(5)
    .border(1).border_color(t.border).bg(t.chrome).tooltip(e.space));
  head.child(label(age,11,t.muted).flex_none());
  const detail=col().gap(4).flex_1().min_w(0).child(head)
    .child(div().text_color(t.foreground).text_size(13).line_height(1.32).whitespace_normal().child(e.text));
  if(waiting)detail.child(row().child(row().gap(5).px(7).py(2).rounded(6).bg(t.chrome).border(1).border_color(color)
    .child(postIcon("alert",13,color)).child(label("Needs you",11,color).font_semibold())));
  else if(!a||e.status==="blocked")detail.child(label(state,11,t.muted));
  return card.child(detail);
}

export function inbox(view,s,list=agents()){
  const now=Date.now(),t=theme(),on=feedOn();
  const history=on?(shared(key)||[]).filter(e=>e.t<=now&&now-e.t<day):[];
  const waiting=needsYou(s,list,now,history);
  const tab=view.tab||(on?"Time":"Needs you"),live=tab==="Needs you";
  const entries=live?waiting:history;
  const panel=col().flex_1().min_h(0).w_full().overflow_hidden().gap(7).p(10);
  const head=row().gap(8).h(32).flex_none().child(postIcon("thought",21,t.blocked))
    .child(label("Thoughts",15,t.foreground).font_semibold().flex_1().min_w(0))
    .child(button("history",row().gap(6).child(postIcon("history",14,t.muted))
      .child(label(on?"History":"History off",12,t.foreground)).child(postIcon("down",12,t.muted)),(_e,cx)=>{
        view.options=!view.options;cx.notify();
      }).border(1).border_color(t.border).bg(t.surface).tooltip("Thought history · "+(on?"On":"Off")))
    .child(button("hide-inbox",label("×",18,t.foreground),()=>run("layout.hide",{id:"thoughts"})).tooltip("Close Thoughts"));
  panel.child(head);
  if(view.options||!on&&!live){
    panel.child(col().p(9).gap(6).flex_none().rounded(7).bg(t.raised)
      .child(div().text_size(12).text_color(t.muted).whitespace_normal()
        .child("Save up to 1,000 thoughts for 24 hours in Herdr’s shared storage. Other local mods can read chat titles and AI replies. Turn off to clear."))
      .child(row().gap(5).child(button("toggle-history",label(on?"Turn off and clear":"Start history",12,t.accent),(_e,cx)=>{
        setFeed(!on);view.options=false;view.tab=on?"Needs you":"Time";view.limit=40;cx.notify();
      }).bg(t.chrome)).when(on,r=>r.child(button("clear-history","Clear now",(_e,cx)=>{setShared(key,[]);cx.notify();})))));
  }
  panel.child(row().gap(5).flex_none().flex_wrap().children(tabs.map(k=>button("inbox-"+k,
    label(k+(k==="Needs you"&&waiting.length?" "+waiting.length:""),12,tab===k?t.accent_foreground||t.chrome:t.foreground),
    (_e,cx)=>{view.tab=k;view.limit=40;view.options=false;cx.notify();})
    .px(7).border(1).border_color(tab===k?t.accent:t.border).bg(tab===k?t.accent:t.raised).hover(el=>el.bg(tab===k?t.accent:t.hover)))));
  const caption=live?(waiting.length?"Waiting for input · "+waiting.length:"All caught up"):
    entries.length+" thought"+(entries.length===1?"":"s")+" · last 24h";
  panel.child(label(caption,12,t.muted).flex_none());
  const body=col().id("feed-"+tab).flex_1().min_h(0).rounded(8).bg(t.surface).border(1).border_color(t.border).overflow_y_scrollbar();
  const groups=new Map(),limit=view.limit||40;
  for(const [i,e] of entries.slice(0,limit).entries()){
    const key=tab==="Spaces"?e.space:tab==="Residents"?e.pet?.gene:null;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push([e,i]);
  }
  const folded=view.folded??=new Set();
  for(const [id,group] of groups){
    if(id!=null){
      const title=tab==="Spaces"?id:profile(group[0][0].pet).name;
      const k=tab+"/"+id;
      body.child(button("fold-"+k,row().gap(6).flex_1()
        .child(label((folded.has(k)?"▸  ":"▾  ")+title,13,t.accent).flex_1().min_w(0))
        .child(label(group.length,12,t.muted)),(_e,cx)=>{
          if(folded.has(k))folded.delete(k);else folded.add(k);cx.notify();
        }));
      if(folded.has(k))continue;
    }
    for(const [e,i] of group)body.child(entryCard(e,i,s,list,t,now,live));
  }
  if(entries.length>limit)body.child(button("more-thoughts","Show older",(_e,cx)=>{view.limit=limit+40;cx.notify();}).bg(t.raised));
  if(!entries.length)body.child(div().p(12).text_size(13).text_color(t.muted).whitespace_normal().child(live?
    "Chats appear here while an agent needs a decision.":!on?"Needs you works without history.":thoughtLocation(s.prefs)==="Off"?
      "Pet thoughts are off in Workspace.":"New pet messages will appear here as your agents work."));
  // Keep the glyph on its own press target. The divider moves as soon as it fires.
  const toggle=toggleFiles(view),tip=view.filesHidden?"Expand files":"Collapse files";
  const rail=side=>button("split-files-"+side,div().h(1).flex_1().bg(t.blocked),toggle)
    .flex_1().px(3).tooltip(tip);
  const center=row().id("split-files").w(54).h(26).flex_none().justify_center().rounded(9)
    .bg(t.raised).hover(el=>el.bg(t.selected)).text_color(t.blocked).text_size(17).font_bold()
    .cursor_pointer().tooltip(tip).on_mouse_down("left",(e,cx)=>{
      cx.stop_propagation();toggle(e,cx);
    }).child(view.filesHidden?"+":"−");
  const divider=row().w_full().h(26).flex_none().px(7).child(rail("left")).child(center).child(rail("right"));
  return col().size_full().bg(t.chrome).rounded(10).border(1).border_color(t.border)
    .child(panel.child(body)).child(divider).child(fileShelf(view,t,list));
}
