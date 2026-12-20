import {tabBar,initMenu,tabMenu} from "./tab-bar.js";
import {openUpdates,delivery,syncUpdates,previewPost,postNotice,openPost} from "./updates.js";
import {postOffice,initPost,syncReports} from "./post.js";
import {openKeepsake,keepsake} from "./keepsakes.js";
import {openShop,shop} from "./outfitters.js";
import {inbox,record,pruneFeed,workTime} from "./inbox.js";
import {bindFiles} from "./files.js";
import {rowPanel,openRows} from "./rows.js";
import { View } from "gpui-kit";
import { checking, run, agents, props, nextCommand, closeOverlay, window } from "herdr";
import { current, publish, Storage } from "./store.js";
import { observe, reminder, careKind, preview, roster, bark, Barks, upgrade, quiet, soundLevel, tabName } from "./rules.js";
import { sidebar, menu, open, collection, openPet, visit, dock } from "./ui.js";
import { show, book, specimenSheet } from "./cards.js";
import { portrait } from "./portrait.js";
import { residentCard } from "./resident.js";
import { Thoughts, setThoughts } from "./thoughts.js";
import { personal, SleepController, onRestart, restoring } from "./sleep.js";
import { lookBar, openLook, lookPanel, loadLook, setTownStyle } from "./appearance.js";
import { inspectWork, workDetail } from "./workshop.js";
import { town, villagers } from "./town.js";
import { enterHall, hall } from "./halls.js";
import { errands } from "./leisure.js";
import { chime } from "./sound.js";
import { ceremony, startWelcome, welcome } from "./ceremony.js";

import { spacePanel, spaceChoices } from "./spaces.js";
import { startMeter, meters } from "./monitor.js";
import { bindPlayer, player, musicAction } from "./music.js";
import { onboarding, openPresets } from "./onboarding.js";
import { thoughtLocation } from "./rules.js";
import { canSpeak, companion, demoCompanion, localReaction, speak, startCompanion } from "./companion.js";
import { dialogue, profile } from "./profile.js";

export default class Hatchery extends View {
  init(_props,cx) {
    this.o = props() || {};
    if(this.o.part==="tabs")return;
    if(this.o.menu==="session-tabs")return initMenu(this,cx);
    this.width=320;
    this.night=this.o.night;
    this.page=this.o.page;
    if(this.o.addr) this.selected=this.o.addr+"-"+(this.o.rank??current().pets[this.o.addr]?.rank??0);
    this.family=this.o.family;
    this.barks=new Barks();
    if(checking() || this.o.part==="look") return;
    if(this.o.menu==="post")return initPost(this);
    if(this.o.part==="spaces")return;
    if(this.o.part==="thoughts"){
      bindFiles(this,cx);
      cx.timer.every(60000,c=>{if(window()?.visible)c.notify();});
      return;
    }
    if(this.o.part==="meter")return startMeter(this,cx);
    if(this.o.part==="music"||this.o.menu==="music")return bindPlayer(this,cx);
    if(this.o.menu==="town" || this.o.part==="vale" || this.o.menu==="shop") {
      this.hour=Math.floor(Date.now()/1800000);
      cx.timer.every(60000,c=>{
        const h=Math.floor(Date.now()/1800000);
        if(h!==this.hour && window()?.visible){this.hour=h;c.notify();}
      });
      return;
    }
    if(this.o.menu==="look") {
      cx.spawn(c=>loadLook(this,c));
      return;
    }
    if(this.o.menu==="roster") {
      cx.timer.after(8000,()=>closeOverlay(this.o.overlay));
      return;
    }
    if(this.o.menu==="companion")return startCompanion(this,cx);
    if(this.o.menu==="welcome"){
      startWelcome(this,cx);
      if(this.o.automatic)cx.timer.after(8000,()=>closeOverlay(this.o.overlay));
      return;
    }
    if(this.o.menu) return;
    pruneFeed();
    this.thoughts=new Thoughts();
    this.thoughts.onMessage=(item,s)=>record(s,agents(),[{addr:item.addr,to:item.status}],Date.now(),item);
    this.thoughts.route=(item,s)=>{
      const a=agents().find(a=>a.address===item.addr);
      return canSpeak(s.prefs,a)&&speak(this.width,s.pets[item.addr],a,item.text,{ai:true});
    };
    this.store=new Storage();
    if(personal){
      this.sleep=new SleepController(this.store);
      cx.timer.every(15000,async c=>{if(this.ready)await this.sleep.repairMissing(c);});
    }
    cx.spawn(async c=>{
      try {
        await this.store.load();
        const migrate=current().prefs.thoughts===undefined;
        const dates=migrate?await this.store.hatchDates().catch(()=>new Map()):null;
        const s=current();
        if(dates) for(const p of Object.values(s.pets)) {
          if(p.stage && !p.rank && !p.metAt && dates.has(p.addr)) p.metAt=dates.get(p.addr);
        }
        const interrupted=onRestart(s);
        if(migrate || !s.sleeping || !s.retired || s.total!==roster.length) publish(upgrade(s));
        else if(interrupted || s.prefs.petCare===undefined || s.prefs.thoughtProvider===undefined) {
          s.prefs.thoughtProvider ??= "claude";
          s.prefs.petCare ??= true;
          publish(s);
        }
        const loaded=current();
        if(!this.store.raw && !loaded.prefs.introSeen && !loaded.found.length && loaded.prefs.dockTown){
          dock(true);
          if(!personal){
            loaded.prefs.introSeen=true;
            loaded.prefs.localThoughts=true;
            publish(loaded);
            this.collectionId=openPresets();
          }
        }else if(loaded.prefs.dockTown===false||loaded.prefs.companions===false)dock(false);
        else if(loaded.prefs.dockTown===true)run("layout.show",{id:"vale"});
        if(current().prefs.meters===false)run("layout.hide",{id:"ram"});
        if(current().prefs.media===false)run("layout.hide",{id:"spotify-status"});
        else if(["macos","linux"].includes(window()?.platform))run("layout.show",{id:"spotify-status"});
        this.ready=true;
        c.spawn(ctx=>syncUpdates(ctx));
        syncReports(c);
        c.notify();
      } catch(err) { this.failure=String(err); c.notify(); }
    });
    cx.timer.every(2000,async c=>{
      if(!this.sleep || !this.ready || !Object.values(current().sleeping||{}).some(r=>r.phase!=="sleeping")) return;
      const error=this.sleep.error;
      await this.sleep.tick();
      if(error!==this.sleep.error) {
        c.notify();
        const message=this.sleep.error;
        if(message) c.timer.after(12000,ctx=>{
          if(this.sleep.error===message) {this.sleep.error="";ctx.notify();}
        });
      }
    });
    cx.timer.every(60000,c=>{
      pruneFeed();
      if(this.ready)c.spawn(ctx=>syncUpdates(ctx));
      if(this.ready&&window()?.visible)syncReports(c);
      if(this.ready&&current().prefs.companions!==false) c.spawn(ctx=>this.thoughts.tick(ctx));
    });
    cx.timer.every(30000,c=>{if(window()?.visible)c.notify();});
    cx.timer.every(5000,async c=>{
      if (!this.ready) return;
      const was=this.store.error;
      await this.store.flush();
      if (this.store.error!==was) c.notify();
    });
    cx.spawn(async c=>{
      for(;;) {
        const command=await nextCommand();
        if(["thoughts-on","thoughts-off","type-none","type-show"].includes(command)) {
          if(!this.ready) continue;
          const s=current();
          if(command.startsWith("thoughts-")) setThoughts(s,command==="thoughts-on");
          else s.prefs.hideType=command==="type-none";
          publish(s);
          c.notify();
        }
        if(command.startsWith("music-"))musicAction(command.slice(6),c);
        if(command==="updates")this.collectionId=openUpdates();
        if(command==="post"||command==="bug")this.collectionId=openPost(command==="bug"?"Report a bug":"Inbox");
        if(command==="demo-post")previewPost(c);
        if(command==="tree")this.collectionId=openKeepsake("tree");
        if(command==="outfitters")this.collectionId=openShop();
        if(command==="rows")this.collectionId=openRows();
        if(command==="town-style")this.collectionId=openLook("Town");
        if(this.ready&&(command==="town-pixel"||command==="town-cinematic")){
          setTownStyle(command==="town-pixel"?"Pixel":"Cinematic");
          c.notify();
        }
        if(command==="inbox")run("layout.show",{id:"thoughts"});
        if(command==="colors" || command==="layouts") this.collectionId=openLook(command==="colors"?"Colors":"Layout");
        if(command==="town" || command==="float") this.collectionId=visit(command==="float");
        if(command==="day") this.collectionId=visit(false,false);
        if(command==="demo-jobs")this.collectionId=inspectWork(null,false,true);
        if(command==="home"){
          const hour=new Date().getHours();
          const state=current(),live=agents(), {trips}=errands(state,live,Date.now());
          const it=villagers(state,live).filter(x=>!x.retired && !trips.has(x.p.addr) && ["idle","away","sleeping","done"].includes(x.status))
            .sort((a,b)=>b.p.xp-a.p.xp)[0];
          if(it)this.collectionId=inspectWork(it,hour<7||hour>=19);
          else this.collectionId=visit();
        }
        if(command==="work"){
          const list=villagers(current(),agents()), hour=new Date().getHours();
          const it=list.find(it=>it.a?.focused)||list.find(it=>it.status==="working")||list[0];
          if(it)this.collectionId=inspectWork(it,hour<7||hour>=19);
        }
        if(command==="dock") dock();
        if(command==="hide-town") dock(false);
        if(command==="gallery") this.collectionId=enterHall("Collection");
        if(command==="journal") this.collectionId=enterHall("Journal");
        if(command==="incubator") this.collectionId=enterHall("Eggs");
        if(command==="next") {
          const waiting=agents().filter(a=>a.status==="blocked");
          const next=waiting[(waiting.findIndex(a=>a.focused)+1)%waiting.length];
          if(next) run("agent.focus",{terminal:next.address});
        }
        if(command==="card") {
          const list=agents(), a=list.find(item=>item.focused) || list[0];
          if(a) this.collectionId=openPet(a.address,{x:24,y:160});
        }
        if(command==="demo-companion")demoCompanion(this,c);
        if(command==="demo"){
          const [,baby,teen]=preview();
          this.collectionId=welcome(baby,true,{demo:true,automatic:true,teen});
        }
        if(command==="demo-nest")this.collectionId=welcome({...preview()[1],type:12},true,{demo:true});
        if(command==="demo-message" && this.ready) {
          const s=current(), a=agents().find(a=>s.pets[a.address]?.stage);
          if(a && s.prefs.petCare && !quiet(s.prefs)) {
            this.notice={addr:a.address,text:"Thirsty over here. Water break?",demo:true,until:Date.now()+8000};
            chime(soundLevel(s.prefs,s.pets[a.address]),"message").catch(err=>console.log(String(err)));
            c.notify();
            c.timer.after(8050,ctx=>ctx.notify());
          }
        }
        if(command==="demo-roster") open("roster",858,668,{},"window");
        if(command==="dismiss" && this.collectionId) closeOverlay(this.collectionId);
        if(command==="elders") this.collectionId=collection(null,"Elders");
        if(command==="presets") this.collectionId=openPresets();
        if(command==="collection") this.collectionId=collection();
        if(command==="settings") this.collectionId=collection(null,"Settings");
      }
    });
  }
  async close() {
    this.closed=true;
    this.fileWatch?.cancel();
    this.motion?.timer?.cancel();
    this.motion=null;
    if(this.sleep) this.sleep.closed=true;
    if(this.thoughts) this.thoughts.closed=true;
    if(this.ready) await this.store.flush();
  }
  update(list,s,cx) {
    const events=this.store.changes(list);
    const now=Date.now();
    const visible=window()?.visible && !quiet(s.prefs);
    if(this.speaker && (!visible || now>=this.until || !s.prefs.bark ||
      !list.some(a=>a.address===this.speaker && a.status===this.status))) {
      this.speaker=null;
      this.line="";
    }
    if(this.notice && (!s.prefs.petCare || !s.pets[this.notice.addr] || !visible || now>=this.notice.until ||
        !this.notice.demo && reminder(s.pets[this.notice.addr])!==this.notice.text)) this.notice=null;
    // Recheck missed starts on the regular timer without logging synthetic transitions.
    const recovery=list.filter(a=>{
      const p=s.pets[a.address];
      return a.status==="working" && p && !p.stage && now-p.segment>=60000 &&
        !events.some(e=>e.addr===a.address);
    }).map(a=>({addr:a.address,t:now,from:null,to:"working",since:a.since,
      program:a.program?.name,space:a.space_name,tab:a.tab_name,title:a.title}));
    const updates=[];
    let scene, alert;
    for(const e of events.concat(recovery)) {
      const before=s.pets[e.addr]?.finishes || 0;
      const activeMs=workTime(s.pets[e.addr],e);
      const count=s.found.length,effect=observe(s,e);
      const pet=s.pets[e.addr];
      if(e.from)updates.push({...e,activeMs,completed:pet.finishes>before});
      if(e.from && (e.to==="blocked" || pet.finishes>before)){
        const text=e.to==="blocked"?"Asked for input":"Finished a task";
        s.activity=[{gene:pet.gene,type:pet.type,t:now,event:text},...(s.activity||[])].slice(0,25);
      }
      if(visible && !e.from && e.to==="working" && !pet.stage && pet.segment!=null) {
        cx.timer.after(Math.max(1,60010-(now-pet.segment)),c=>c.notify());
      }
      if(visible && s.prefs.petCare && pet.finishes>before && reminder(pet)) alert=pet;
      if(!effect || !visible) continue;
      if(!scene || effect==="hatch")scene={...pet,event:effect,discovery:s.found.length>count};
    }
    const location=thoughtLocation(s.prefs);
    const sidebarOn=location==="Sidebar"||location==="Both";
    const reaction=visible&&events.length&&localReaction(this,s,list,events,now,scene&&s.prefs.show);
    if(!sidebarOn){this.line="";this.speaker=null;}
    if(visible&&sidebarOn) this.barks.offer(events);
    else this.barks.pending.clear();
    const speaker=visible&&sidebarOn&&this.barks.take(s,list,now);
    if(speaker) {
      this.speaker=speaker.address;
      this.status=speaker.status;
      const pet=s.pets[speaker.address];
      this.line=reaction?.addr===speaker.address?profile(pet).name+" · "+reaction.line:
        (s.prefs.localThoughts||speaker.status==="blocked")&&pet?.stage?profile(pet).name+" · "+dialogue(pet,speaker,0,s.prefs.petCare):bark(speaker);
      this.until=now+10000;
      cx.timer.after(10050,c=>c.notify());
      if(scene?.addr===speaker.address)scene.line=this.line;
    }
    if(updates.length)record(s,list,updates,now);
    // A tab rename can arrive without a status transition.
    let renamed=false;
    for(const a of list) {
      const p=s.pets[a.address];
      if(p && a.tab_name && !/^\d+$/.test(a.tab_name) && p.tab!==tabName(a)) {
        p.tab=tabName(a);
        renamed=true;
      }
    }
    if(alert) {
      const entry={gene:alert.gene,type:alert.type,t:now,event:reminder(alert)};
      entry.care=careKind(entry);
      s.activity=[entry,...(s.activity||[])].slice(0,25);
      this.notice={addr:alert.addr,text:reminder(alert),until:now+20000};
      cx.timer.after(20050,c=>c.notify());
    }
    if(!events.length && !recovery.length && !speaker && !renamed) return;
    const talker=alert || (speaker && s.pets[speaker.address]);
    if(talker && scene?.event!=="hatch") chime(soundLevel(s.prefs,talker),"message")
      .catch(err=>console.log("Hatchery message: "+err));
    publish(s);
    cx.spawn(async c=>{await this.store.flush(); if(this.store.error)c.notify();});
    if(scene && s.prefs.show){
      if(scene.event==="hatch")welcome(scene,scene.discovery,{automatic:true});
      else show(scene);
    }else if(scene?.event==="hatch") {
      cx.spawn(async c=>{
        try { await chime(soundLevel(s.prefs,scene),roster[scene.type].stars===5?"legend":"hatch"); }
        catch(err) {this.failure=String(err); c.notify();}
      });
    }
  }
  render(cx) {
    const o=this.o;
    if(o.part==="tabs")return tabBar(this,cx);
    if(o.menu==="session-tabs")return tabMenu(this);
    if(o.part==="look")return lookBar();
    if(o.menu==="look")return lookPanel(this);
    if(o.part==="meter")return meters(this);
    const s=current();
    if(o.part==="thoughts")return inbox(this,s);
    if(o.menu==="rows")return rowPanel(this);
    if(o.part==="spaces")return spacePanel(this,s.prefs);
    if(o.menu==="space-modes")return spaceChoices();
    if(o.part==="music"||o.menu==="music")return player(this,s.prefs);
    if(o.part==="vale" || o.menu==="town") return town(this,s,cx);
    if(o.menu==="welcome")return ceremony(this,s.prefs.reduced);
    if(o.menu==="companion")return companion(this,s,cx);
    if(o.menu==="presets")return onboarding(this);
    if(o.menu==="hall")return hall(this,s);
    if(o.menu==="keepsake")return keepsake(this,s,cx);
    if(o.menu==="delivery")return delivery(false,o.preview);
    if(o.menu==="post")return postOffice(this,s);
    if(o.menu==="shop")return shop(this,s);
    if(o.menu==="work")return workDetail(this,s,cx);
    if(o.menu==="pet") {
      const p=s.pets[o.addr];
      if(p?.stage)return residentCard(this,p,agents().find(a=>a.address===o.addr),s,cx);
      if(p) return portrait(this,p,agents().find(a=>a.address===o.addr),s.prefs.petCare);
      return portrait(this,preview()[0],null);
    }
    if(o.menu==="roster") return specimenSheet();
    if(o.menu==="collection") return book(this,s,cx);
    if(o.menu) return menu(o);
    const snack=Object.values(s.pets).reduce((t,p)=>Math.max(t,p.snack?.t||0),0);
    if(snack>0 && snack!==this.snack && Date.now()-snack<3200){
      this.snack=snack;
      cx.timer.after(Math.max(1,3250+snack-Date.now()),c=>c.notify());
    }
    const list=agents(), held=restoring(s,list);
    const active=held.size?list.filter(a=>!held.has(a.address)):list;
    if(this.ready&&s.prefs.companions!==false)this.update(active,s,cx);
    else if(this.ready){
      this.store.last.clear();
      this.barks.pending.clear();
      this.notice=null;this.line="";this.speaker=null;
    }
    const post=s.prefs.dockTown&&s.prefs.companions!==false?null:
      postNotice(this,cx,this.width,148,s.prefs.reduced,true);
    return sidebar(this,active,s,cx,post);
  }
}
