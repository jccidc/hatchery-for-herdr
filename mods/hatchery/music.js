import {div,image} from "gpui-kit";
import {Input,InputState} from "gpui-base";
import {appHome,exec,openOverlay,readTextFile,writeTextFile,run,theme,window} from "herdr";
import * as fs from "fs/promises";
import {row,col,label,button,close} from "./ui.js";
import {current,publish} from "./store.js";

const home=()=>appHome()+"/data/hatchery/music/";
const desktop=()=>["windows","macos","linux"].includes(window()?.platform);
const actions=["toggle","previous","next","up","down"];
let requestSequence=0;
const connected=p=>p.musicConnected&&p.media!==false&&desktop();
function launchBridge(platform){
  const folder=appHome()+"/mods/hatchery/";
  if(platform==="windows")return exec("powershell.exe",["-NoProfile","-NonInteractive","-WindowStyle","Hidden","-ExecutionPolicy","Bypass",
    "-File",folder+"now-playing.ps1","-Launch"],{timeout:9000});
  return exec(platform==="linux"?"/usr/bin/python3":"python3",["-I",folder+"now-playing.py","--launch"],{timeout:9000});
}
function openSpotify(view,id){
  return (_e,cx)=>{
    const platform=window()?.platform,uri=id?"spotify:playlist:"+id:"spotify:";
    const command=platform==="windows"?"explorer.exe":platform==="macos"?"/usr/bin/open":"xdg-open";
    const args=!id&&platform==="macos"?["-b","com.spotify.client"]:[uri];
    exec(command,args).then(r=>{if(r.code&&platform!=="windows")throw Error();}).catch(()=>{
      view.problem="Could not open Spotify. Check your desktop installation.";cx?.notify();
    });
  };
}
const clock=n=>Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0");
export function playlist(value){
  return /^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?playlist\/|spotify:playlist:)([A-Za-z0-9]{22})(?:\?[^#\s]*)?$/.exec(value.trim())?.[1];
}
export function musicAction(action,cx){
  if(!desktop())return;
  if(action==="open")return openOverlay({mod:"hatchery",kind:"dialog",modal:false,frame:"none",width:458,height:476,props:{menu:"music"}});
  if(!connected(current().prefs)||!actions.includes(action))return;
  // Timestamp alone cannot order multiple clicks in the same millisecond.
  const sequence=String(requestSequence++%1000000).padStart(6,"0");
  const id=Date.now()+"-"+sequence+String(Math.floor(Math.random()*1e6)).padStart(6,"0");
  cx.spawn(async()=>{
    try{
      const path=home()+"request-"+id;
      await writeTextFile(path+".txt",action,null);
    }catch{console.log("Music control unavailable");}
  });
}
function connect(on,cx){
  const s=current();
  s.prefs.musicConnected=on;
  if(on&&s.prefs.media===false){s.prefs.media=true;run("layout.show",{id:"spotify-status"});}
  publish(s);
  if(!on)cx.spawn(()=>fs.writeFile(home()+"active","off").catch(()=>{}));
}
export function bindPlayer(view,cx){
  const dialog=view.o.menu==="music";
  if(dialog){
    view.link=InputState.new({placeholder:"Paste a Spotify playlist link"});
    view.alias=InputState.new({placeholder:"Playlist name"});
  }
  async function read(ctx){
    if(view.fetching||!window()?.visible||!connected(current().prefs))return;
    view.fetching=true;
    try{
      // The sidebar may still be loading a restored save when the strip starts.
      if(!view.checkedSave){
        const saved=await readTextFile(appHome()+"/data/hatchery/state-v1.json");
        if(saved&&JSON.parse(saved).rev>current().rev)return;
        view.checkedSave=true;
      }
      const now=Date.now();
      const raw=await readTextFile(home()+"track.json");
      let record;
      try{record=raw?JSON.parse(raw):null;}catch{ /* Let the helper replace a damaged cache. */ }
      const recent=Number.isFinite(record?.at)&&record.at<=now&&now-record.at<9500;
      if(!dialog&&(!view.pulse||now-view.pulse>7000)){
        await fs.mkdir(home(),{recursive:true});
        await fs.writeFile(home()+"active",String(now));
        view.pulse=now;
        if(!recent&&(!view.launch||now-view.launch>25000)){
          view.launch=now;
          const r=await launchBridge(window()?.platform);
          if(r.code)throw Error("Media unavailable");
        }
      }
      if(!connected(current().prefs))return;
      const track=recent?record:{error:view.launch&&now-view.launch<7000?"Connecting...":"Waiting for Spotify"};
      const signature=JSON.stringify(dialog?track:[track.title,track.artist,track.playing,track.error]);
      if(signature!==view.signature){view.track=track;view.signature=signature;ctx.notify();}
    }catch{view.track={error:"Music unavailable"};view.signature=null;ctx.notify();}
    finally{view.fetching=false;}
  }
  cx.spawn(read);
  return cx.timer.every(1800,c=>{if(connected(current().prefs))c.spawn(read);});
}
function pin(view,cx){
  const id=playlist(view.link.value()),name=view.alias.value().trim().slice(0,56);
  if(!id||!name){view.problem="Enter a name and a Spotify playlist link.";cx.notify();return;}
  const s=current();
  s.prefs.playlists=[{id,name},...(s.prefs.playlists||[]).filter(x=>x.id!==id)];
  publish(s);
  view.link.set_value("");view.alias.set_value("");view.problem=null;cx.notify();
}
function transport(track,full,t){
  const controls=row().gap(full?9:3);
  for(const [id,glyph,tip] of [["previous","|◀","Previous"],["toggle",track.playing?"Ⅱ":"▶",track.playing?"Pause":"Play"],["next","▶|","Next"]]){
    const primary=full&&id==="toggle";
    controls.child(button("music-"+id,label(glyph,full?15:11,primary?t.background:t.foreground),
      (_e,cx)=>musicAction(id,cx)).px(3).size(full?36:24).rounded_full()
      .when(primary,b=>b.bg(t.accent).hover(el=>el.opacity(.86))).tooltip(tip));
  }
  return controls;
}
export function player(view,prefs,embedded){
  const t=embedded||theme(),on=connected(prefs),track=on&&view.track||{},playing=!!track.playing;
  const green="#55d99a",text=track.title||track.error||(on?"Open Spotify to play":"Spotify");
  const eq=row().gap(2).h(18).flex_none();
  for(let i=0;i<5;i++)eq.child(div().w(3).h([6,12,8,14,6][i]).rounded(2).bg(playing?green:t.muted)
    .when(playing&&!prefs.reduced,b=>b.loop("height",{from:4,to:17-i,period:425+i*93})));
  if(view.o.part==="music"){
    const strip=row().size_full().bg(t.chrome).gap(7).px(8);
    return strip.child(row().id("now-playing").flex_1().min_w(0).h_full().gap(8).cursor_pointer()
      .hover(el=>el.bg(t.hover)).on_click((_e,cx)=>musicAction("open",cx)).tooltip("Open Spotify player").child(eq)
      .child(label(text+(track.artist?"  /  "+track.artist:""),11,t.foreground).flex_1().min_w(0))
      .when(!on,r=>r.child(label("Connect",11,t.accent))))
      .when(!!track.title,r=>r.child(transport(track,false,t)));
  }
  const box=col().size_full().bg(t.chrome).rounded(15).p(18).gap(13).border(1).border_color(t.border);
  box.child(row().gap(10).child(eq).child(label("Spotify",18,t.foreground).font_bold()).child(div().flex_1())
    .when(on,r=>r.child(button("disconnect",label("Disconnect",12,t.muted),(_e,cx)=>connect(false,cx))))
    .when(!embedded,b=>b.child(button("dismiss-music",label("×",17,t.foreground),close))));
  if(!on)return box.child(col().flex_1().justify_center().items_center().gap(18)
    .child(label("Music in your workspace",23,t.foreground).font_bold())
    .child(div().w_full().max_w(332).text_size(14).text_color(t.muted).whitespace_normal()
      .child("Control Spotify Desktop. A local helper reads track details while the strip is enabled. "+
        (window()?.platform==="windows"?"Artwork comes from Windows media controls.":"Cover art loads from Spotify. "+
          (window()?.platform==="macos"?"Allow Automation access when macOS asks.":"Requires Python 3 and python3-dbus."))+
        " No Spotify password or token required."))
    .child(button("connect",label("Connect Spotify",14,t.background).font_semibold(),(_e,cx)=>connect(true,cx)).h(36).px(20).bg(t.accent)));
  const art=/^art-[01]\.(png|jpg)$/.test(track.art)?image("data/hatchery/music/"+track.art).size(98):
    row().size(98).rounded(10).bg("#1e3442").justify_center().child(label("♫",44,green));
  const duration=Math.max(0,track.duration||0),position=Math.max(0,Math.min(duration,track.position||0));
  if(!track.title){
    box.child(col().h(147).justify_center().gap(9)
      .child(label(track.error||"No song playing",18,t.foreground).font_bold())
      .child(div().text_size(13).text_color(t.muted).whitespace_normal()
        .child("Start a song in the Spotify desktop app or open a pinned playlist. Playback controls appear here when a track is detected.")));
  }else{
    box.child(row().gap(16).child(art).child(col().flex_1().min_w(0).gap(5)
      .child(label(text,18,t.foreground).font_bold()).child(label(track.artist||"Spotify",13,t.muted))
      .child(label(track.album||" ",12,t.dim))
      .child(div().h(4).bg(t.raised).rounded(2).child(div().h(4).rounded(2).bg(green).w((duration?100*position/duration:0)+"%")))
      .child(label(clock(position)+"   /   "+clock(duration),11,t.muted))));
    box.child(row().gap(6).child(transport(track,true,t)).child(div().flex_1())
      .when(track.level>=0,r=>r.child(button("music-down","−",(_e,cx)=>musicAction("down",cx)).bg(t.raised))
        .child(label("Volume "+track.level+"%",12,t.muted)).child(button("music-up","+",(_e,cx)=>musicAction("up",cx)).bg(t.raised))));
  }
  box.child(row().justify_between().child(label("Your playlists",15,t.foreground).font_semibold())
    .child(button("launch-spotify",label("Open Spotify",12,t.accent),openSpotify(view))));
  const list=col().id("playlists").gap(4).flex_1().min_h(0).overflow_y_scrollbar();
  for(const entry of prefs.playlists||[]){
    if(!/^[A-Za-z0-9]{22}$/.test(entry.id))continue;
    list.child(row().gap(5).child(button("listen-"+entry.id,label(entry.name,13,t.foreground).flex_1(),
      openSpotify(view,entry.id)).flex_1().h(31).bg(t.raised))
      .child(button("remove-"+entry.id,"×",()=>{
        const s=current();s.prefs.playlists=s.prefs.playlists.filter(x=>x.id!==entry.id);publish(s);
      }).tooltip("Unpin playlist")));
  }
  if(!prefs.playlists?.length)list.child(label("Pin a playlist for quick access.",12,t.muted));
  const input=state=>row().h(32).bg(t.background).rounded(5).px(8).flex_1().min_w(0)
    .child(Input.new(state).text_color(t.foreground).text_size(13).h_full());
  return box.child(list).when(!!view.problem,b=>b.child(label(view.problem,12,t.blocked)))
    .child(input(view.link).flex_none()).child(row().gap(8).child(input(view.alias))
      .child(button("add-playlist",label("Pin playlist",13,t.foreground),(_e,cx)=>pin(view,cx)).bg(t.raised).h(32)));
}
