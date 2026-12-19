import {appHome,exec,focused,pickFiles,pickFolder,readTextFile,spaces,watchFolder,window,writeTextFile} from "herdr";
import * as fs from "fs/promises";
import {platform as osPlatform} from "os";
import {div} from "gpui-kit";
import {button,col,label,row,postIcon} from "./ui.js";
import {tabName} from "./rules.js";

const dir=()=>appHome()+"/data/hatchery/links";
const indexPath=()=>dir()+"/index.json";
// Herdr can run a spawned task before the window is attached.
function desktop(){
  const os=window()?.platform||osPlatform();
  return os==="win32"?"windows":os==="darwin"?"macos":os;
}
const base=p=>p.split(/[\\/]/).pop()||p;
const key=p=>/^[a-z]:/i.test(p)?p.replaceAll("\\","/").toLowerCase():p;
const local=p=>typeof p==="string" && !/[\x00-\x1f]|(?:^|[\\/])\.\.?(?:[\\/]|$)/.test(p) &&
  (desktop()==="windows"?/^[a-z]:[\\/][^:"<>|?*]*$/i.test(p):/^\/(?!\/)/.test(p));
const clean=p=>p.replace(/[\\/]+$/,"")||"/";
const projectKey=p=>"project:"+key(clean(p));
const media=/\.(mp4|mov|mkv|webm|mp3|flac|wav|m4a|ogg|png|gif|jpe?g|webp|avif|bmp|pdf|txt|md|docx|pptx|xlsx|csv)$/i;

function parse(raw){
  if(raw===null)return {version:1,projects:{},shelves:{}};
  const data=JSON.parse(raw);
  const object=o=>o && typeof o==="object" && !Array.isArray(o);
  if(data?.version!==1||!object(data.projects)||!object(data.shelves)||
    !Object.values(data.projects).every(local)||
    !Object.values(data.shelves).every(items=>Array.isArray(items)&&items.every(it=>
      local(it?.path)&&typeof it.name==="string"&&typeof it.folder==="boolean")))throw Error("Invalid file links");
  return data;
}

// Watch only our small link index. Never walk a project or read the linked files.
async function refresh(view,cx){
  const ticket=view.loadLinks=(view.loadLinks||0)+1;
  try{
    const data=parse(await readTextFile(indexPath()));
    if(ticket===view.loadLinks){view.links=data;view.linkError=null;}
  }catch{
    if(ticket===view.loadLinks)view.linkError="Cannot read saved links. Check index.json.";
  }
  if(!view.closed)cx.notify();
}

export function bindFiles(view,cx){
  cx.spawn(async c=>{
    try{
      await fs.mkdir(dir(),{recursive:true});
      while(!view.closed){
        const next=view.fileWatch=watchFolder(dir());
        await refresh(view,c);
        if(!(await next).length)break;
      }
    }catch{
      if(!view.closed)await refresh(view,c);
    }
  });
}

function change(view,cx,chat,edit){
  view.fileNote=null;
  cx.spawn(async c=>{
    try{
      const apply=await edit();
      if(!apply)return;
      for(let n=0;;n++){
        const raw=await readTextFile(indexPath()),data=parse(raw);
        apply(data);
        const text=JSON.stringify(data);
        if(text.length>300000)throw Error("Full");
        try{await writeTextFile(indexPath(),text,raw);break;}
        catch(err){if(n>=2||await readTextFile(indexPath())===raw)throw err;}
      }
      await refresh(view,c);
    }catch{
      view.fileNote={chat,text:"Couldn’t save links. Refresh and try again."};
      if(!view.closed)c.notify();
    }
  });
}

function add(view,cx,chat,scope,folder){
  change(view,cx,chat,async()=>{
    const paths=folder?[await pickFolder({prompt:"Link folder"})]:await pickFiles({prompt:"Link files",multiple:true});
    if(!paths?.[0])return;
    if(!paths.every(local))throw Error("Local paths only");
    return data=>{
      const entries=new Map((data.shelves[scope]||[]).map(it=>[key(it.path),it]));
      for(const path of paths)entries.set(key(path),entries.get(key(path))||{path,name:base(path),folder});
      data.shelves[scope]=[...entries.values()];
    };
  });
}

async function openLink(item){
  const {path,folder}=item;
  if(!local(path))throw Error("Invalid path");
  const platform=desktop();
  const separator=platform==="windows"?"\\":"/";
  const file=platform==="windows"?path.replaceAll("/","\\"):path;
  const parent=file.slice(0,file.lastIndexOf(separator)+1);
  // Links can be outside the mod's read roots. Hand off only the clicked
  // target to the desktop, without reading the file or listing its contents.
  const target=folder||media.test(file)?file:parent;
  const directory=folder||target!==file;
  if(platform==="windows"){
    const result=await exec("powershell.exe",["-NoLogo","-NoProfile","-NonInteractive","-WindowStyle","Hidden",
      "-ExecutionPolicy","Bypass","-File",appHome()+"/mods/hatchery/open-link.ps1",
      directory?"Folder":"Document",target],{timeout:10000});
    if(result.code===2)throw Error("Missing");
    if(result.code!==0)throw Error("Open failed");
    return;
  }
  // A saved folder must not launch a file that replaced it.
  const check=await exec(platform==="macos"?"/bin/test":"/usr/bin/test",[directory?"-d":"-f",target],{timeout:5000});
  if(check.code!==0)throw Error("Missing");
  const result=await exec(platform==="macos"?"/usr/bin/open":"xdg-open",[target],{timeout:10000});
  if(result.code!==0)throw Error("Open failed");
}

function fileRow(view,t,chat,scope,item,id){
  const {name,path,folder}=item;
  const kind=folder?"DIR":(path.match(/\.([a-z0-9]{1,5})$/i)?.[1]||"file").toUpperCase();
  const hint=folder||media.test(path)?"Open ":"Show in folder · ";
  const icon=folder?"folder":/^(MP4|MOV|MKV|WEBM)$/.test(kind)?"film":/^(JPE?G|WEBP|PNG|GIF|BMP|AVIF)$/.test(kind)?"picture":"document";
  const menu=chat+"/"+scope+"/"+path;
  const line=row().gap(3).h(35).flex_none().border_b(1).border_color(t.border)
    .child(button("open-"+id,row().gap(9).flex_1().min_w(0)
      .child(row().gap(5).px(6).h(21).w(61).flex_none().border(1).border_color(t.border).rounded(5).bg(t.raised)
        .child(postIcon(icon,14,t.accent)).child(label(kind,10,t.accent).min_w(0).flex_1().font_semibold()))
      .child(label(name,12,t.foreground).flex_1().min_w(0)),(_e,c)=>{
        const note=view.fileNote={chat,text:"Opening "+name+"…"};
        c.notify();
        c.spawn(async ctx=>{
          try{await openLink(item);if(view.fileNote===note)view.fileNote=null;}
          catch(err){
            note.text=err.message==="Missing"?"Location unavailable · "+name:"Couldn’t launch app. Copy the path to open it.";
          }
          if(!view.closed)ctx.notify();
        });
      }).flex_1().min_w(0).px(3).tooltip(hint+path))
    .child(button("copy-"+id,postIcon("link",15,t.muted),(_e,c)=>{
      c.write_to_clipboard(path);view.fileNote={chat,text:"Copied path · "+name};c.notify();
    }).px(4).tooltip("Copy full path"))
    .child(button("more-"+id,label("•••",10,t.foreground),(_e,c)=>{
      view.fileMenu=view.fileMenu===menu?null:menu;c.notify();
    }).px(5).tooltip("Link options"));
  if(view.fileMenu!==menu)return line;
  return col().flex_none().child(line).child(row().justify_end().gap(5)
    .child(button("unlink-"+id,label("Remove link",12,t.blocked),(_e,c)=>{
      view.fileMenu=null;
      change(view,c,chat,async()=>data=>{
        data.shelves[scope]=(data.shelves[scope]||[]).filter(it=>key(it.path)!==key(path));
      });
    }).bg(t.raised).tooltip("Keep the file on disk."))
    .child(button("cancel-"+id,"Cancel",(_e,c)=>{view.fileMenu=null;c.notify();})));
}

export const toggleFiles=view=>(_e,cx)=>{
  view.filesHidden=!view.filesHidden;
  view.fileMenu=null;
  cx.notify();
};
export function fileShelf(view,t,list){
  const f=focused(),addr=f?.shown||f?.terminal||f?.agent;
  const agent=list.find(a=>a.address===addr);
  const chat=f?.tab&&addr?"chat:"+f.tab+":"+addr:null;
  const data=view.links,root=data?.projects[chat]||(local(f?.cwd)?f.cwd:null);
  const box=col().w_full().p(10).gap(7).overflow_hidden();
  box.child(row().flex_none().h(31).child(button("fold-files",row().gap(9).flex_1()
    .child(postIcon("folder",21,t.blocked)).child(label("Files",15,t.foreground).font_semibold())
    .child(postIcon(view.filesHidden?"right":"down",13,t.muted)),
    toggleFiles(view)).flex_1().px(1).tooltip(view.filesHidden?"Expand files":"Collapse files"))
    .child(button("reload-files",postIcon("refresh",17,t.foreground),(_e,c)=>{
      view.fileNote=null;view.fileMenu=null;c.spawn(ctx=>refresh(view,ctx));
    }).px(4).tooltip("Refresh local links")));
  if(view.filesHidden)return box.flex_none();
  box.flex_1().min_h(0);
  if(view.linkError||!data)return box.child(label(view.linkError||"Loading links…",12,t.muted));
  if(!chat||spaces().some(s=>s.id===(agent?.space||f.space)&&s.machine))
    return box.child(label("Select a local chat to see its files.",12,t.muted));
  if(view.fileNote?.chat===chat)box.child(label(view.fileNote.text,11,t.accent).flex_none().tooltip(view.fileNote.text));
  const body=col().id("files-"+chat).flex_1().min_h(0).gap(3).overflow_y_scrollbar()
    .rounded(8).border(1).border_color(t.border).bg(t.surface).px(8).py(4);
  const folded=view.fileFolds??=new Set();
  for(const group of ["Chat","Project"]){
    const project=group==="Project",scope=project?(root&&projectKey(root)):chat;
    const title=project?(root?base(clean(root)):"Choose folder"):agent?tabName(agent):addr;
    const menu="add/"+chat+"/"+group+"/"+scope;
    const collapsed=folded.has(group);
    const toggle=(_e,c)=>{
      if(collapsed)folded.delete(group);else folded.add(group);
      view.fileMenu=null;c.notify();
    };
    const heading=row().gap(4).flex_none().h(33).mt(project?7:0)
      .child(button("fold-"+group,row().gap(8).child(postIcon(collapsed?"right":"down",14,t.foreground))
        .child(label(group.toUpperCase(),12,t.accent).font_bold()),toggle)
        .px(2).tooltip((collapsed?"Expand ":"Collapse ")+group+" links"))
      .child(label("·",13,t.muted));
    const name=label(title,12,t.foreground).min_w(0).flex_1();
    heading.child(project?button("choose-project",row().gap(3).flex_1().min_w(0).child(name).child(label("▾",11,t.muted)),
      (_e,c)=>change(view,c,chat,async()=>{
        const path=await pickFolder({prompt:"Use as project"});
        if(path&&!local(path))throw Error("Local paths only");
        return path&&(data=>{data.projects[chat]=path;});
      })).flex_1().min_w(0).px(3).tooltip("Choose this chat’s project folder"+(root?" · "+root:"")):name.tooltip(title));
    if(scope||collapsed)heading.child(button("add-"+group,
      label(collapsed?"+ Show":view.fileMenu===menu?"Cancel":"+ Add",12,t.foreground),collapsed?toggle:(_e,c)=>{
        view.fileMenu=view.fileMenu===menu?null:menu;c.notify();
      }).w(60).px(3).h(25).border(1).border_color(t.border).bg(t.raised));
    body.child(heading);
    if(collapsed)continue;
    if(scope&&view.fileMenu===menu){
      const choices=row().gap(5).flex_none();
      for(const type of ["File","Folder"])choices.child(button("add-"+group+type,label("Add "+type.toLowerCase(),12,t.foreground),
        (_e,c)=>{view.fileMenu=null;c.notify();add(view,c,chat,scope,type==="Folder");}).flex_1().bg(t.raised));
      body.child(choices);
    }
    const items=data.shelves[scope]||[];
    if(!items.length)body.child(label(project?"Share links across chats in this folder.":"Link files just for this chat.",12,t.muted).flex_none());
    items.forEach((item,i)=>body.child(fileRow(view,t,chat,scope,item,group+i)));
  }
  return box.child(body);
}
