// Only space and tab IDs define membership. Folder matches are suggestions.
export const modes=["Adaptive","Stacks","Focus"];
export const colors=["#bd9afc","#75cdff","#5cdbc1","#ffbc6c","#ff8994","#f594db"];
export const symbols=["◆","★","✦","●","▲","■","✚","⚑"];
export const empty=()=>({mode:"Stacks",groups:[]});
export function assign(state,ids,target) {
  const moving=new Set(ids);
  if(target&&!state.groups.some(g=>g.id===target))return state;
  return {...state,groups:state.groups.map(g=>({...g,ids:[
    ...g.ids.filter(id=>!moving.has(id)),...(g.id===target?[...moving]:[])
  ]})).filter(g=>g.ids.length)};
}
export function toggle(state,id){
  return {...state,groups:state.groups.map(g=>({...g,open:g.id===id?!g.open:state.mode!=="Stacks"&&g.open}))};
}
export function suggest(tabs,groups){
  const taken=new Set(groups.flatMap(g=>g.ids)), dirs=new Map();
  for(const t of tabs){
    if(taken.has(t.id)||!t.cwd)continue;
    const dir=t.cwd.replace(/[\\/]+$/,"");
    const key=/^[A-Za-z]:/.test(dir)?dir.toLowerCase().replaceAll("\\","/"):dir;
    const name=dir.split(/[\\/]/).pop();
    if(!name||!dir.includes("/")&&!dir.includes("\\")||/^(dev|projects|users|home|desktop|downloads|src|apps|workspace|repos)$/i.test(name))continue;
    if(!dirs.has(key))dirs.set(key,{name,dir,ids:[]});
    dirs.get(key).ids.push(t.id);
  }
  return [...dirs.values()].filter(g=>g.ids.length>1);
}
export function liveState(saved,tabs){
  const live=new Set(tabs.map(t=>t.id));
  return {...saved,groups:saved.groups.map(g=>({...g,ids:g.ids.filter(id=>live.has(id))})).filter(g=>g.ids.length)};
}
export function entries(state,tabs) {
  const seen=new Set(),items=[];
  for(const tab of tabs){
    const g=state.groups.find(g=>g.ids.includes(tab.id));
    if(g){
      if(seen.has(g.id))continue;
      seen.add(g.id);
      const members=tabs.filter(x=>g.ids.includes(x.id));
      const active=members.find(x=>x.active);
      const status=["blocked","working","done"].find(s=>members.some(m=>m.status===s));
      const needs=members.filter(m=>m.status==="blocked").length;
      const working=members.filter(m=>m.status==="working").length;
      if(state.mode==="Focus"&&!g.open&&!active&&!needs&&!members.some(x=>x.pinned))continue;
      items.push({...g,members,status,needs,working,current:active,active:!!active&&!g.open});
      if(g.open)items.push(...members.map(m=>({...m,group:g})));
    }else if(state.mode!=="Focus"||tab.active||tab.pinned||tab.status==="blocked"){
      items.push({...tab,iconOnly:state.mode==="Focus"&&!tab.active&&tab.status!=="blocked"});
    }
  }
  return items;
}
export function titleFor(item) {
  if(item.members||item.active)return item.name;
  return item.name.replace(/^PowerShell$/i,"PS");
}
// Shrink background labels first. Then retain the selected tab, its header
// and requests for attention ahead of ordinary tabs. Keep native tab order.
export function fit(items,width) {
  const estimate=x=>x.members?Math.min(266,32+7.3*x.name.length):x.iconOnly?36:
    Math.min(x.active?236:211,(x.active?75:titleFor(x).length>8?57:32)+7.1*titleFor(x).length);
  const min=x=>x.members?Math.min(estimate(x),x.current?144:108):x.active?Math.min(estimate(x),124):x.iconOnly?36:Math.min(estimate(x),x.group?94:76);
  const priority=x=>x.active?10:x.members&&x.current?9:x.status==="blocked"?8:x.members&&x.open?7:x.group?6:x.members?5:x.pinned?4:1;
  const visible=new Map();
  for(const x of [...items].sort((a,b)=>priority(b)-priority(a))){
    const size=min(x);
    if(width>=size||x.active&&width>=48){
      visible.set(x,Math.min(size,width));width-=visible.get(x);
    }
  }
  // First cover the selection. Share remaining room across labels,
  // shortest deficits first, so the last visible tab stays readable.
  const need=x=>estimate(x)-visible.get(x);
  const order=[...visible.keys()].sort((a,b)=>Number(!!b.active)-Number(!!a.active)||need(a)-need(b));
  for(const [i,x] of order.entries()){
    const delta=Math.min(x.active?width:width/(order.length-i),Math.max(0,need(x)));
    visible.set(x,visible.get(x)+delta);width-=delta;
  }
  return items.filter(x=>visible.has(x)).map(x=>({...x,width:Math.floor(visible.get(x))}));
}
export function matchLaunch(pending,tabs,now) {
  if(!pending||now>=pending.until)return null;
  return tabs.find(t=>t.name===pending.marker&&!pending.before.includes(t.id))?.id??null;
}

// Native tab.move takes a one-based destination. Keep an anchor in the
// remaining tabs and recompute each index after the preceding move.
function placeBlock(order,block,at){
  if(block.every((id,i)=>order[at+i]===id))return [];
  const anchor=order.filter(id=>!block.includes(id))[at],moves=[];
  for(const id of block){
    const from=order.indexOf(id);
    order.splice(from,1);
    const to=anchor===undefined?order.length:order.indexOf(anchor);
    order.splice(to,0,id);
    if(from!==to)moves.push({id,index:to+1});
  }
  return moves;
}
export function dropZone(state,from,target,fraction){
  if(!from||from===target.id)return null;
  const project=state.groups.find(g=>g.id===from);
  if(project?.ids.includes(target.id))return null;
  if(!project&&target.members&&fraction>=0.25&&fraction<=0.75)return "join";
  return fraction<0.5?"before":"after";
}
export function planDrop(state,tabs,from,to,zone){
  const order=tabs.map(t=>t.id);
  const unchanged={state,moves:[]};
  if(!zone||from===to)return unchanged;
  const project=state.groups.find(g=>g.id===from);
  const head=state.groups.find(g=>g.id===to);
  const target=head||state.groups.find(g=>g.ids.includes(to));
  if((!head&&!order.includes(to))||(!project&&!order.includes(from)))return unchanged;
  if(project&&project===target)return unchanged;
  const moving=project?order.filter(id=>project.ids.includes(id)):[from];
  const rest=order.filter(id=>!moving.includes(id));
  const dest=target?order.filter(id=>target.ids.includes(id)):[to];
  const join=!project&&target&&(!head||zone==="join");
  if(join){
    if(head&&dest.includes(from))return unchanged;
    // Gather a scattered project in place. Reordering its first member
    // must not shift the header past an unrelated tab.
    if(dest.includes(from)&&dest.every((id,i)=>order[order.indexOf(dest[0])+i]===id)){
      return {state,moves:placeBlock(order,[from],rest.indexOf(to)+Number(zone==="after"))};
    }
    const block=dest.filter(id=>id!==from);
    block.splice(head?block.length:block.indexOf(to)+Number(zone==="after"),0,from);
    const at=order.slice(0,order.indexOf(dest[0])).filter(id=>id!==from).length;
    return {state:dest.includes(from)?state:assign(state,[from],target.id),moves:placeBlock(order,block,at)};
  }
  const first=dest.find(id=>id!==from);
  if(!first)return unchanged;
  const at=rest.indexOf(first)+Number(zone==="after");
  const leave=!project&&state.groups.some(g=>g.ids.includes(from));
  return {state:leave?assign(state,[from],null):state,moves:placeBlock(order,moving,at)};
}
