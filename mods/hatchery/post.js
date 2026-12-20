import {div,image} from "gpui-kit";
import {Input,InputState,Textarea,TextareaState} from "gpui-base";
import {exec,shared,setShared,window} from "herdr";
import {asset,row,col,button,label,close,postIcon} from "./ui.js";
import {current,publish} from "./store.js";
import {version,waiting,postSignal,historyKey,delivery} from "./updates.js";
import {townStyle} from "./map.js";
import {calendar,fairIndex,fairs,earn,gift} from "./festival.js";
import {openKeepsake} from "./keepsakes.js";
import {openShop} from "./outfitters.js";

// stage.js strips this destination from offline review builds.
const repo="jccidc/hatchery-for-herdr";
// Only the development installation includes the maintainer desk.
const desk="";
const postKey="hatchery.post";
const get=()=>shared(postKey)||{};
// Keep the report cache and release archive out of the town's animation loop.
function save(fields){
  const mail={...get(),...fields},ticket=desk&&mail.tickets?.find(r=>r.unread);
  const reply=ticket||mail.reports?.find(r=>r.unread);
  setShared(postKey,mail);
  setShared(postSignal,{welcome:!!mail.welcome,reply:reply?{number:reply.number,updated:reply.updated,...(ticket?{desk:true}:{})}:null});
}
const pages=["Inbox","Report a bug","Suggest a feature","My reports","Patch notes","Deliveries"];
const icons=["folder","alert","thought","document","history","picture"];

const gold="#ffd487",ink="#372239",wine="#812b40",cream="#fff0ce",muted="#805844",paper="#ffefca";
const note=(s,n=14,color=ink)=>div().text_size(n).text_color(color).whitespace_normal().child(s);
const title=(s,n=20,c=ink)=>label(s,n,c).font_family("Georgia").font_bold();
const card=()=>col().flex_none().p(14).gap(8).bg("#fff7e2").border(1).border_color("#dcba86").rounded(9);
const spacer=()=>div().flex_1();
const pic=(name,size)=>image(asset(name)).size(size).flex_none();
const tap=(id,name,fn,light=false)=>button("post-"+id,label(name,13,light?wine:cream).font_semibold(),fn)
  .bg(light?"#f3d9a9":wine).hover(b=>b.bg(light?"#ebc78f":"#a33b51")).h(32).px(12);
const go=(view,page)=>(_e,c)=>{
  view.page=page;view.review=null;view.note=null;view.letter=null;view.dispatch=null;c.notify();
};
const outside=action=>()=>{close();action();};
const bug="Report a bug",idea="Suggest a feature";
export function initPost(view){
  view.page=view.o.page||"Inbox";
  view.forms={};
  for(const name of [bug,idea])view.forms[name]={
    title:InputState.new({placeholder:name===bug?"Short description of the problem":"Name your idea"}),
    detail:TextareaState.new({rows:4,placeholder:name===bug?"What happened? How can we reproduce it?":"How would this help you work?"}),
    expected:InputState.new({placeholder:name===bug?"What did you expect instead?":"What would success look like?"})
  };
}
export function compose(kind,form,prefs,platform){
  const summary=form.title.value().trim(),detail=form.detail.value().trim(),expected=form.expected.value().trim();
  if(!summary||!detail)return {error:"Add a title and a description first."};
  if(summary.length>100||detail.length>6000||expected.length>400)return {error:"Use up to 100 characters for the title, 6,000 for details and 400 for the outcome."};
  const title=(kind===bug?"[Hatchery bug] ":"[Hatchery idea] ")+summary.replace(/[\x00-\x1f]/g," ");
  const body=[detail,expected&&"Expected outcome\n"+expected,form.environment&&
    ["Hatchery "+version,platform,townStyle(prefs),prefs.reduced?"Reduced motion":"Motion on"].join(" · ")].filter(Boolean).join("\n\n");
  return {title,body};
}

// Keep user prose out of command strings. Only the reviewed title goes into
// the issue URL. The author pastes the body and adds attachments on GitHub.
function browse(view,cx,target,destination=repo){
  if(!destination)return;
  const url="https://github.com/"+destination+"/issues/"+(typeof target==="number"?target:
    "new?title="+encodeURIComponent(target).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16)));
  const platform=window()?.platform;
  cx.spawn(async ctx=>{
    try{
      const cmd=platform==="windows"?["rundll32.exe",["url.dll,FileProtocolHandler",url]]:
        [platform==="macos"?"/usr/bin/open":"xdg-open",[url]];
      if((await exec(...cmd,{timeout:10000})).code)throw Error();
    }catch{view.note="Open github.com/"+destination+"/issues in your browser. Your draft is still here.";}
    ctx.notify();
  });
}
const clean=(value,n)=>String(value||"").replace(/[\x00-\x1f]/g," ").trim().slice(0,n);
export function reports(rows,old=[]){
  const last=new Map(old.map(r=>[r.number,r]));
  return rows.filter(r=>Number.isSafeInteger(r.number)&&r.number>0&&/^\[Hatchery (bug|idea)\] /i.test(r.title))
    .slice(0,30).map(r=>{
      const prior=last.get(r.number),closed=r.state==="CLOSED",done=closed&&r.stateReason==="COMPLETED";
      const responses=(r.comments||[]).filter(c=>c.author?.login&&c.author.login!==r.author?.login);
      const latest=responses.at(-1),body=clean(latest?.body,450);
      const reply=latest?clean(latest.author.login,48)+" · "+body:"";
      const status=done?"Completed":closed?"Closed":"Open";
      const eligible=done&&/^\[Hatchery bug\]/i.test(r.title)&&responses.some(c=>
        ["OWNER","MEMBER","COLLABORATOR"].includes(c.authorAssociation));
      const unread=!!(prior?.unread||reply&&reply!==prior?.reply||status!==(prior?.status||"Open"));
      return {number:r.number,title:clean(r.title,130),updated:clean(r.updatedAt,32),status,unread,reply,eligible};
    });
}
export function syncReports(cx,manual=false){

  const now=Date.now(),start=get();
  if(!repo||start.busy>now-60000||!manual&&(!start.follow||start.checked>now-1800000))return;
  save({busy:now,checked:now,failed:false});
  cx.spawn(async ctx=>{
    try{
      const res=await exec("gh",["issue","list","--repo","github.com/"+repo,"--author","@me","--state","all",
        "--limit","30","--search","Hatchery in:title sort:updated-desc","--json","number,title,author,state,stateReason,updatedAt,comments",
        "--jq",'map({number,title,author,state,stateReason,updatedAt,comments:[.comments[] | {author,authorAssociation,body:(.body[0:450])}]})'],
        {timeout:30000});
      if(res.code)throw Error();
      if(get().busy===now)save({reports:reports(JSON.parse(res.stdout),get().reports),busy:0,success:now});
    }catch{if(get().busy===now)save({busy:0,failed:true});}
    ctx.notify();
  });
}

export function claimThanks(s,r){
  if(!r?.eligible||!Number.isSafeInteger(r.number)||r.number<1||s.postThanks?.includes(r.number))return false;
  (s.postThanks??=[]).push(r.number);earn(s,25);return true;
}
function draft(view,s,body){
  const form=view.forms[view.page],review=view.review;
  if(review){
    const sheet=card().child(title("Review your letter"))
      .child(note(review.title,16,wine)).child(note(review.body));
    sheet.child(note(repo?"Your title opens in the public "+repo+" issue editor. Anyone can read the issue. Remove private details from text and screenshots before posting. Keep the title prefix for tracking.":"Offline review · Copy the draft to share it yourself. No upload or account required.",13,muted));
    sheet.child(row().gap(8).child(tap("edit","Edit",go(view,view.page),true))
      .child(tap("copy","Copy draft",(_e,c)=>{c.write_to_clipboard(review.title+"\n\n"+review.body);view.note="Draft copied.";c.notify();}))
      .when(!!repo,b=>b.child(tap("submit","Continue to GitHub",(_e,c)=>{
        c.write_to_clipboard(review.body);view.note="Details copied. Paste in GitHub, then submit. Refresh My reports afterward.";browse(view,c,review.title);c.notify();
      }))));
    body.child(sheet);return;
  }
  const field=(name,state,multi=false)=>col().gap(5).flex_none()
    .child(label(name,13,wine).font_semibold())
    .child(row().p(7).rounded(6).bg("#282038").h(multi?107:38).flex_none().child(
      (multi?Textarea:Input).new(state).text_color("#fff5dc").text_size(14).w_full().h_full()));
  body.child(card().child(field("Title",form.title)).child(field("Details",form.detail,true))
    .child(field("Expected outcome · optional",form.expected))
    .child(tap("diagnostics",(form.environment?"✓  ":"+  ")+"Include version, platform, town style and motion",(_e,c)=>{
      form.environment=!form.environment;c.notify();
    },true)).child(note("Only your draft and selected details are included. Leave out private data. Closing discards the draft.",13,muted))
    .child(tap("review","Review letter",(_e,c)=>{
      const result=compose(view.page,form,s.prefs,window()?.platform);
      view.note=result.error;if(!result.error)view.review=result;c.notify();
    })));
}
function myReports(view,mail,body){
  if(!repo){body.child(card().child(title("Offline review")).child(note("GitHub tracking is disconnected in this copy. You can still write and copy a bug report or idea.")));return;}
  const controls=card().child(note("Use your GitHub CLI login to check up to 30 reports in "+repo+". Titles and reply previews are saved in Herdr’s shared storage. Clear removes this cache and stops checks.",13,muted))
    .child(row().gap(6).child(tap("refresh",mail.busy>Date.now()-60000?"Checking…":"Refresh",(_e,c)=>syncReports(c,true)))
      .child(tap("follow","Check every 30 min · "+(mail.follow?"On":"Off"),(_e,c)=>{
        save({follow:!get().follow});if(get().follow)syncReports(c,true);
      },true))
      .child(tap("forget","Clear",()=>save({reports:[],follow:false,busy:0,failed:false,success:0}),true)));
  if(mail.failed)controls.child(note("Couldn’t refresh. Check gh auth login and your repository access.",13,wine));
  body.child(controls);
  if(!mail.reports?.length)body.child(note(mail.success?"No matching reports yet.":"Refresh to load your reports. Automatic checks are optional."));
  for(const r of mail.reports||[])body.child(reportCard(view,r));
}
function reportCard(view,r){
  return card().child(note("#"+r.number+"   ·   "+r.status+(r.unread?"   ·   NEW":""),12,wine))
    .child(note(r.title,16)).when(!!r.reply,b=>b.child(note(r.reply,14,muted)))
    .child(row().gap(8).child(tap("issue-"+r.number,"View or reply",(_e,c)=>browse(view,c,r.number)))
      .when(r.unread,b=>b.child(tap("read-"+r.number,"Mark read",()=>save({reports:get().reports.map(x=>
        x.number===r.number&&x.updated===r.updated?{...x,unread:false}:x)}),true)))
      .when(r.eligible&&!current().postThanks?.includes(r.number),b=>b.child(tap("thanks-"+r.number,"Claim 25 Sparks",()=>{
        const state=current();
        if(claimThanks(state,get().reports?.find(x=>x.number===r.number)))publish(state);
      }))));
}

const archive=[
  {tag:"v0.10.0",title:"Project tabs",notes:[
    "Group related tabs in one frame. Choose Stacks, Adaptive or Focus in Tabs.",
    "Right-click a single terminal tab to move it to a project in another local space."]},
  {tag:"v0.9.0-beta.13",title:"Lantern Vale at work",notes:[
    "Cinematic districts, homes and Frostlight ornaments arrived in the village.",
    "Workspace brought presets, live previews and Vale Dusk together. Thoughts gained a file shelf."]},
  {tag:"v0.9.0-beta.12",title:"Smart motion",notes:[
    "Idle docks and sidebars can rest after 25 seconds. Hover to resume. Care and progress keep running."]}
];
export function collectStamp(s,t){
  const index=fairIndex(calendar(t).event);
  if(s.postStamps?.includes(index))return false;
  (s.postStamps??=[]).push(index);
  return true;
}
function deliveries(view,s,body,t){
  const index=fairIndex(calendar(t).event),stamps=s.postStamps||[],fair=fairs[index];
  const album=card().child(title("Village postmarks")).child(note("Collect one stamp each season. Stamps follow the real calendar.",13,muted));
  const strip=row().gap(6);
  for(const [i,f] of fairs.entries()){
    const owned=stamps.includes(i);
    const stamp=col().w_full().items_center().gap(4).py(6).rounded(3)
      .bg(owned?["#662353","#6a3326","#4e3529","#17345b"][i]:"#efdcb6")
      .child(label("VALE   0"+(i+1),10,owned?f.color:muted).font_bold())
      .child(image("mods/hatchery/art/pin-"+i+".png").size(43).opacity(owned?1:.38))
      .child(title(f.season,13,owned?cream:muted));
    strip.child(col().flex_1().min_w(0).p(4).rounded(4).border(1).border_color(owned?wine:"#d3ad67").child(stamp));
  }
  album.child(strip);
  if(!stamps.includes(index))album.child(tap("stamp","Collect "+fair.name+" stamp",()=>{
    const state=current();if(collectStamp(state,Date.now()))publish(state);
  }));
  else album.child(note(fair.name+" stamp collected   ·   "+stamps.length+" / 4",13,wine));
  body.child(album);
  if(gift(s,t))body.child(card().child(title("A parcel from the square"))
    .child(note("Today's gift is waiting under the tree."))
    .child(tap("parcel","Open parcel",outside(()=>openKeepsake("parcel")))));
  for(const r of get().reports||[])if(r.eligible&&!s.postThanks?.includes(r.number))body.child(reportCard(view,r));
}
function inbox(view,mail,s,body,t){
  const d=shared("hatchery.delivery")||{},fair=fairs[fairIndex(calendar(t).event)];
  const items=[];
  const add=(id,from,subject,description,action,fn,unread=false)=>{
    items.push(col().flex_none().gap(7).p(11).rounded(8).bg(unread?"#fff9e9":"#f7e2ba")
      .border(1).border_color(unread?"#d69445":"#debf87")
      .child(row().gap(12)
        .child(pic("post-letter",41).opacity(unread?1:.68))
        .child(col().flex_1().min_w(0).gap(3)
          .child(label(from.toUpperCase()+(unread?"   •   NEW":""),11,wine).font_bold())
          .child(title(subject,17)))
        .child(tap(id,action,fn,!unread)))
      .when(!!description,b=>b.child(note(description,14,muted))));
  };
  if(waiting(d))add("update","Village dispatch",d.release.title||d.release.tag,d.release.notes?.[0],"Review",go(view,"Updates"),true);
  for(const r of mail.reports||[])if(r.unread)add("reply-"+r.number,"Report #"+r.number+"   ·   "+r.status,
    r.title,r.reply||"Your report changed status.","Read",go(view,"My reports"),true);
  add("welcome","The Postmaster","Welcome to Village Post",view.letter?
    "Found a bug or have an idea? Write to the team here. Check My reports for replies. The owl will bring news of updates and your first stamp is waiting in Deliveries.":null,
    view.letter?"Fold":"Read",(_e,c)=>{view.letter=!view.letter;save({welcome:true});c.notify();},!mail.welcome);
  if(gift(s,t)||!s.postStamps?.includes(fairIndex(calendar(t).event)))
    add("parcel-link","Deliveries","A parcel for you",gift(s,t)?"Your daily gift is ready at the tree.":"A seasonal stamp is waiting for your album.","Collect",go(view,"Deliveries"));
  if(s.prefs.festivalMode!=="Off")add("invite","Festival invitation",fair.name,
    "Visit the village calendar to see this season’s festivities.", "Calendar",outside(()=>openShop("Calendar")));
  // An optional plain-text letter travels with the regular release check.
  const dispatch=(shared(historyKey)||[]).find(item=>item.letter);
  if(dispatch)add("letter","Hatchery team",dispatch.title||dispatch.tag,view.dispatch?dispatch.letter:null,
    view.dispatch?"Fold":"Read",(_e,c)=>{view.dispatch=!view.dispatch;save({readDispatch:dispatch.tag});c.notify();},
    mail.readDispatch!==dispatch.tag);
  else add("dispatch","Hatchery team","News from Lantern Vale","Read release notes and check for new deliveries.","Read",go(view,"Patch notes"));
  for(const item of items)body.child(item);
}
function patches(view,body){
  const seen=new Set();
  body.child(tap("updates","Manage updates",go(view,"Updates")));
  for(const item of [...(shared(historyKey)||[]),...archive]){
    if(seen.has(item.tag))continue;
    seen.add(item.tag);
    const box=card().child(label(item.tag,12,wine).font_bold()).child(title(item.title||item.tag,18));
    for(const line of item.notes)box.child(note(line.replace(/^[-*] /,""),14,muted));
    body.child(box);
  }
}
export function postOffice(view,s){
  const mail=get(),t=Date.now(),compact=view.o.width<655,updates=view.page==="Updates";
  const nav=col().w(compact?52:197).flex_none().bg("#25182c").p(compact?5:12).gap(7);
  if(!compact)nav.child(image("mods/hatchery/art/cottage-1.png").w(173).h(94).rounded(7)).child(label("LANTERN VALE",11,gold).font_bold().mb(5));
  for(const [i,name] of pages.entries()){
    const active=name===view.page||updates&&i===4;
    nav.child(button("post-tab-"+i,row().gap(9).child(postIcon(icons[i],17,active?wine:gold))
      .when(!compact,b=>b.child(label(name,14,active?ink:cream).font_semibold())),go(view,name))
      .w_full().h(37).justify_start().px(compact?11:9).tooltip(name).bg(active?gold:"#38253c")
      .hover(el=>el.bg(active?"#ffe3a9":"#58314a")));
  }
  if(!compact)nav.child(spacer()).child(label(repo?"Community":"Offline review",12,gold)).child(label(version,12,cream));
  const bar=row().h(68).flex_none().px(15).gap(11).bg("#471f35").border_b(2).border_color("#d99e55")
    .child(pic("postmaster",51)).child(title("Village Post",25,cream)).child(spacer())
    .child(tap("close","  ×  ",close));
  const sheet=col().flex_1().min_w(0).bg(paper);
  const heading=row().gap(8).h(54).px(16).flex_none().child(title(view.page,22)).child(spacer());
  if(updates)heading.child(tap("back","Back",go(view,"Patch notes"),true));
  else if(!compact)heading.child(label((s.sparks||0)+" Sparks",13,wine).font_medium());
  sheet.child(heading);
  if(updates)sheet.child(col().flex_1().min_h(0).px(12).pb(10).child(delivery(true)));
  else{
    const body=col().id("mail-"+view.page+(view.review?"-review":"")).flex_1().min_h(0)
      .overflow_y_scrollbar().px(compact?8:16).pb(16).gap(10);
    if(view.note)body.child(note(view.note,14,wine));
    if(view.page==="Inbox")inbox(view,mail,s,body,t);
    else if(view.page===bug||view.page===idea)draft(view,s,body);
    else if(view.page==="My reports")myReports(view,mail,body);

    else if(view.page==="Patch notes")patches(view,body);
    else deliveries(view,s,body,t);
    sheet.child(body);
  }
  return col().size_full().rounded(13).border(1).border_color("#d99e55").overflow_hidden()
    .child(bar).child(row().items_stretch().flex_1().min_h(0).child(nav).child(sheet));
}
