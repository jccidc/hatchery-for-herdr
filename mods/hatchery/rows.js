import {div} from "gpui-kit";
import {agents,theme,settings} from "herdr";
import {row,col,label,button,close,open,agentRow} from "./ui.js";
import {current,publish} from "./store.js";
import {preview} from "./rules.js";

const detailed={pet:true,icon:true,program:true,title:true,space:true,spaceIcon:true,stars:true,
  time:true,status:true,pins:true,bracket:true,lines:2,size:32,height:44,gap:5,font:13};
export const presets={
  Minimal:{...detailed,lines:1,icon:false,program:false,space:false,spaceIcon:false,stars:false,size:24,height:32,gap:4},
  Compact:{...detailed,lines:1,program:false,space:false,spaceIcon:false,size:28,height:36},
  Detailed:detailed
};
export const rowStyle=p=>({...detailed,...p.rowStyle});
export function rowMode(p){
  const style=rowStyle(p);
  return Object.keys(presets).find(k=>Object.keys(detailed).every(f=>presets[k][f]===style[f]))||"Custom";
}
export function changeRows(p,key,value){
  if(key==="save"){p.savedRow={...rowStyle(p),hideType:!!p.hideType};return;}
  if(key==="restore"){
    if(p.savedRow){const {hideType,...style}=p.savedRow;p.rowStyle=style;p.hideType=hideType;}
    return;
  }
  if(key==="preset"){
    if(Object.hasOwn(presets,value)){p.rowStyle={...presets[value]};p.hideType=false;}
    return;
  }
  const style=rowStyle(p);
  if(!Object.hasOwn(detailed,key))return;
  if(key==="icon"||key==="program"){
    if(p.hideType){style.icon=false;style.program=false;}
    p.hideType=false;
  }
  style[key]=value;
  p.rowStyle=style;
}
export const openRows=()=>open("rows",348,Math.min(568,Math.floor(globalThis.window.viewport_size().height/(settings().zoom||1))-38));
export function rowPanel(view,embedded){
  const s=current(),t=embedded||theme(),p=s.prefs,o=rowStyle(p),mode=rowMode(p);
  const choose=(key,value)=>(_e,cx)=>{
    const state=current();
    changeRows(state.prefs,key,value);publish(state);
    view.saved=key==="save";cx.notify();
  };
  const control=(id,name,on,fn)=>button(id,label(name,12,on?t.chrome:t.foreground).font_medium(),fn)
    .flex_1().min_w(0).h(26).px(3).bg(on?t.accent:t.raised).hover(el=>el.bg(on?t.accent:t.hover));
  const body=col().size_full().p(12).gap(8).bg(t.popover);
  body.child(row().h(24).flex_none().child(label("Agent rows",15,t.foreground).font_bold().flex_1())
    .child(label("Live preview",11,t.muted)).when(!embedded,b=>b.child(button("close-rows","×",close))))
    .child(row().gap(4).flex_none().children(Object.keys(presets).map(k=>control("rows-"+k,k,k===mode,choose("preset",k)))));
  const people=agents();
  const a=people.find(a=>a.focused)||people[0]||{address:"demo",tab_name:"Build dashboard",space_name:"Studio",program:{name:"Codex"},status:"working",since:Date.now()};
  body.child(col().bg(theme().chrome).rounded(7).p(4).flex_none()
    .child(agentRow({...a,pinned:a.pinned??true},s.pets[a.address]||preview()[2],false,p.hideType,{demo:true,width:314},p.chatColors?.[a.address]||t.accent,p)));
  const list=col().id("row-options").gap(6).min_h(0).flex_1().overflow_y_scrollbar();
  for(const [key,title,values,names] of [
    ["lines","Lines",[1,2],["Single","Double"]],["size","Pet size",[22,24,28,32,40]],
    ["height","Row height",[32,36,44,52,60]],["gap","Spacing",[2,4,5,8,10]],["font","Text size",[11,12,13,14,15]]]){
    list.child(row().gap(4).flex_none().child(label(title,12,t.muted).w(85))
      .children(values.map((v,i)=>control("rows-"+key+"-"+v,names?.[i]||v,o[key]===v,choose(key,v)))));
  }
  list.child(label("Rows expand to fit the pet and text.",11,t.muted).flex_none());
  const toggles={pet:"Pet",title:"Chat name",icon:"Agent icon",program:"Agent type",space:"Space name",spaceIcon:"Space icon",
    stars:"Rarity stars",time:"Timestamp",status:"Status",pins:"Pins",bracket:"Color bracket"};
  let pair;
  for(const [i,[key,title]] of Object.entries(toggles).entries()){
    if(i%2===0)pair=row().gap(5).flex_none();
    const on=o[key]&&!(p.hideType&&["icon","program"].includes(key));
    pair.child(button("rows-"+key,row().gap(6).flex_1()
      .child(div().size(9).rounded(3).bg(on?t.accent:t.border))
      .child(label(title,12,on?t.foreground:t.muted)),choose(key,!on)).flex_1().bg(t.raised));
    if(i%2===1||i===Object.keys(toggles).length-1)list.child(pair);
  }
  return body.child(list)
    .child(row().gap(5).flex_none()
      .child(control("rows-save",view.saved?"Saved ✓":"Save custom",false,choose("save")))
      .when(!!p.savedRow,b=>b.child(control("rows-restore","Load custom",false,choose("restore"))))
      .child(control("rows-reset","Reset",false,choose("preset","Detailed"))));
}
