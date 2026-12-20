import {div,image} from "gpui-kit";
import {appHome,exec,openOverlay,readTextFile,settings,shared,setShared,writeTextFile} from "herdr";
import {asset,row,col,label,button,close,guideSize} from "./ui.js";

export const version="v0.10.0";
export const postSignal="hatchery.postSignal";
export const historyKey="hatchery.patchNotes";
export function openPost(page="Inbox"){
  const size=guideSize(globalThis.window.viewport_size(),settings().zoom);
  const width=Math.min(864,size.width),height=Math.min(625,size.height);
  return openOverlay({mod:"hatchery",kind:"dialog",modal:false,frame:"none",width,height,
    props:{menu:"post",page,width,height}});
}
const channel="hatchery.delivery",day=86400000;
const path=()=>appHome()+"/data/hatchery/delivery.json";
const get=()=>shared(channel)||{};
const dailyEnabled=s=>s.daily!==false;
const change=fields=>setShared(channel,{...get(),...fields});
const pending=s=>["waiting","installing"].includes(s.order?.stage);
export const checkingNow=(s,now)=>s.busy&&now-s.busy<300000;
export function due(s,now){
  return dailyEnabled(s)&&!pending(s)&&!checkingNow(s,now)&&(!s.checked||now-s.checked>=day);
}
export function waiting(s=get(),now=Date.now()){
  return !!(s.release&&s.release.tag!==version&&dailyEnabled(s)&&!pending(s)&&
    s.skip!==s.release.tag&&!(s.later>now));
}
export function openUpdates(preview=false){
  const size=guideSize(globalThis.window.viewport_size(),settings().zoom);
  return openOverlay({mod:"hatchery",kind:"dialog",modal:false,frame:"none",width:Math.min(508,size.width),
    height:Math.min(preview?348:568,size.height),props:{menu:"delivery",preview}});
}
export function checkUpdates(cx,mode="check"){
  const s=get(),now=Date.now(),queue=mode==="queue";
  if(checkingNow(s,now)||pending(s)||queue&&(!s.release||!s.managed))return;
  change({busy:now,queue,error:null,...(!queue?{checked:now}:{})});
  cx.spawn(async c=>{
    try{
      const r=await exec("node",[appHome()+"/mods/hatchery/update-worker.mjs",mode,version,
        ...(queue?[s.release.tag,s.release.sha]:[])],{timeout:queue?280000:60000});
      if(r.code)throw Error();
      const result=JSON.parse(r.stdout);
      if(result.error)change({error:result.error,busy:0});
      else if(queue)change({order:result,busy:0});
      else{
        if(result.history)setShared(historyKey,result.history);
        change({release:result.release,managed:result.managed,success:now,busy:0});
      }
    }catch{change({error:"Install Node.js 20+ and GitHub CLI, then run gh auth login. You can also update from the release ZIP.",busy:0});}
    c.notify();
  });
}
export async function syncUpdates(cx){
  const s=get();
  if(s.running!==version)change({running:version,release:null,busy:0,error:null,checked:0,success:0});
  if(s.running===version&&!s.order&&!due(s,Date.now()))return;
  try{
    const raw=await readTextFile(path()),order=raw?JSON.parse(raw):null;
    if(order?.stage==="waiting"&&Date.now()-order.time>day)order.stage="expired";
    if(order?.stage==="installing"&&order.tag===version)order.stage="done";
    if(JSON.stringify(get().order)!==JSON.stringify(order))change({order});
  }catch{/* Manual installs can have no delivery file. */}
  if(due(get(),Date.now()))checkUpdates(cx);
}
function cancel(cx){
  cx.spawn(async c=>{
    try{
      const raw=await readTextFile(path());
      if(JSON.parse(raw)?.stage!=="waiting")throw Error();
      await writeTextFile(path(),JSON.stringify({stage:"cancelled"}),raw);
      change({order:null,error:null});
    }catch{change({error:"Could not cancel. Check update status again."});}
    c.notify();
  });
}
// A rehearsal has no release metadata or access to the install controls.
const rehearsal="hatchery.postPreview";
export function previewPost(cx){
  const until=Date.now()+20000;
  setShared(rehearsal,until);
  cx.timer.after(20000,()=>{if(shared(rehearsal)===until)setShared(rehearsal,0);});
}
export function postNotice(view,cx,width,height,reduced,sidebar=false,roof){
  const until=shared(rehearsal),preview=until>Date.now(),s=get();
  const reply=shared(postSignal)?.reply;
  if(!preview&&!reply&&!waiting(s)){view.post=null;return null;}
  const key=preview?until:reply?"reply-"+reply.number+"-"+reply.updated:s.release.tag;
  const compact=width<175||height<108;
  if(view.post?.key!==key){
    const post=view.post={key,step:2};
    if(!reduced&&!compact&&cx?.timer){
      post.step=0;
      // Native motion handles the glide and the same hover as the ready egg.
      for(const [index,ms] of [70,1390].entries())cx.timer.after(ms,c=>{
        if(post!==view.post||post.step>=index+1)return;
        post.step=index+1;c.notify();
      });
    }
  }
  if(reduced||compact)view.post.step=2;
  const step=view.post.step,flight=step<2;
  const d=roof?Math.max(20,Math.round(Math.min(50,height*.215,roof.scale*48,width*.135,(roof.floor-1)/1.3))):
    Math.max(1,Math.min(32,width-6));
  const lift=roof?Math.ceil(Math.min(12,d*.3)):0;
  const textWidth=roof||width<155?0:100;
  const w=d+textWidth,h=d+lift+2;
  const left=roof?roof.center-d/2:sidebar?(width-w)/2:Math.max(2,width-w-12);
  const top=roof?Math.max(0,roof.floor-d-lift):sidebar?6:5;
  const perch=div().id("delivery-owl").absolute().w(w).h(h)
    .left(step===0?-d*1.6:left).top(step===0&&!sidebar?d*.42:top)
    .when(flight,el=>el.transition("left",{duration:1300,easing:"ease-out"})
      .transition("top",{duration:1240,easing:"ease-in-out"}));
  if(flight){
    const z=settings().zoom||1;
    perch.child(image(asset("post-flight")).id("postal-wings").absolute()
      .left(-d*.5).w(d*2).h(.83*d).top(-.13*d)
      .loop("height",{from:.83*d*z,to:.29*d*z,period:370})
      .loop("top",{from:-.13*d*z,to:.41*d*z,period:370}));
  }else{
    perch.cursor_pointer().tooltip(preview?"Preview Village post":reply?"A letter about report #"+reply.number:"Update ready · "+s.release.tag)
      .on_mouse_down("left",(_e,c)=>c.stop_propagation()).on_click(()=>{
        if(preview&&shared(rehearsal)===until)setShared(rehearsal,0);
        if(!preview&&reply)openPost("My reports");
        else openUpdates(preview);
      });
    if(textWidth){
      const plaque=col().absolute().left(d*.73).right(0).top((h-29)/2)
        .h(29).justify_center().pl(d*.27+3).pr(7).rounded(10)
        .bg("#171931f7").border(1).border_color("#edbf71")
        .child(label(preview?"Post preview":reply?"New mail":"Update ready",12,gold).font_bold());
      perch.child(plaque);
    }
  }
  const bird=image(asset("postmaster")).absolute().left(0).top(lift+1).size(d);
  perch.child(roof&&!flight&&!reduced?roof.bob(bird,lift+1,d):bird);
  return sidebar?div().relative().h(h+top+3).w_full().overflow_hidden().flex_none().child(perch):perch;
}
const cream="#fff3d5",gold="#ffdc8a",mint="#85edd0",soft="#c1d0e2";
const text=(str,n=14,color=soft)=>div().text_size(n).text_color(color).whitespace_normal().child(str);
const tap=(id,name,fn,on=false)=>button("update-"+id,label(name,13,on?"#211627":cream).font_semibold(),fn)
  .h(32).bg(on?gold:"#303c59").hover(el=>el.bg(on?"#ffedbd":"#425377"));
export function delivery(embedded=false,preview=false){
  const s=get(),r=s.release,order=s.order,busy=checkingNow(s,Date.now());
  const shell=col().size_full().rounded(13).overflow_hidden().bg("#131d31").border(1).border_color("#937548");
  shell.child(row().px(16).h(60).flex_none().gap(12).bg("#222842")
    .child(image(asset("postmaster")).size(48))
    .child(label("Village post",22,cream).font_family("Georgia").font_bold())
    .child(div().flex_1()).child(label(version,12,mint)).when(!embedded,b=>b.child(tap("close"," × ",close))));
  const body=col().id("post-body").overflow_y_scrollbar().min_h(0).flex_1().p(16).gap(9);
  const panel=col().gap(9).flex_none();
  panel.child(div().relative().overflow_hidden().rounded(8).w_full().h(87).flex_none()
    .child(image("mods/hatchery/art/vale-frost-near-night.png").absolute().w(815).h(137).left(-175).top(-20)));
  if(preview){
    panel.child(text("A letter from Lantern Vale",20,gold))
      .child(text("This is a preview. When an update arrives, you’ll see the version and what changed here."))
      .child(tap("preview-close","Got it",close,true));
    body.child(panel);
    return shell.child(body);
  }
  if(pending(s)){
    panel.child(text(order.stage==="waiting"?"Verified and ready   "+order.tag:"Installing "+order.tag,18,gold));
    panel.child(text("Quit Herdr normally within 24 hours. Wait for the installer to finish before reopening. Your village save is backed up first."));
    if(order.stage==="waiting")panel.child(tap("cancel","Cancel installation",(_e,c)=>cancel(c)));
  }else{
    if(order?.stage==="done"&&order.tag===version)panel.child(text("Delivery complete. Your collection is ready.",13,mint));
    if(order?.stage==="error")panel.child(text(order.error,13,gold));
    if(order?.stage==="expired")panel.child(text("Delivery expired. Check again to retry.",13,gold));
    if(r){
      panel.child(text(r.title||r.tag,19,cream)).child(text(r.tag+"    /    "+Math.ceil(r.size/1048576)+" MB",12,mint));
      for(const line of r.notes)panel.child(text("•  "+line,13));
      if(s.managed){
        panel.child(text("Downloads now. Installs after you quit Herdr. Local edits stop the update.",12));
        if(!busy)panel.child(tap("install","Update now",(_e,c)=>checkUpdates(c,"queue"),true));
      }else panel.child(text("Personal or unmanaged installation. Update from your source copy.",13,gold));
      if(!busy)panel.child(row().gap(6)
        .child(tap("later","Remind me tomorrow",()=>{change({later:Date.now()+day});if(!embedded)close();}).flex_1())
        .child(tap("skip","Skip this version",()=>{change({skip:r.tag});if(!embedded)close();}).flex_1()));
    }else panel.child(text(s.success&&!s.error?"You’re up to date":"Hatchery updates",19,cream));
    if(busy)panel.child(text(s.queue?"Downloading and verifying…":"Checking GitHub…",14,gold));
    else panel.child(tap("check","Check for updates",(_e,c)=>checkUpdates(c),!r));
  }
  if(s.error)panel.child(text(s.error,13,gold));
  panel.child(tap("daily","Daily checks   /   "+(dailyEnabled(s)?"On":"Off"),(_e,c)=>{
    change({daily:!dailyEnabled(s)});
    if(due(get(),Date.now()))checkUpdates(c);
    c.notify();
  })).child(text("Daily checks are on by default. They use Node.js 20+ and your signed-in GitHub CLI. No chat or pet data is sent. The owl delivers news to the village or your sidebar.",12));
  return shell.child(body.child(panel));
}
