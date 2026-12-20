"""Portable Herdr installer for macOS and Linux, using only the standard library."""
from argparse import ArgumentParser
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from datetime import datetime

FILES = {"mods/hatchery":"hatchery", "layouts/hatchery.json":"hatchery.json",
         "themes/vale-dusk.json":"vale-dusk.json",
         "themes/vale-morning.json":"vale-morning.json", "themes/vale-midnight.json":"vale-midnight.json"}
# Gallery exports mirror Herdr's directories. Flat archives remain supported.
if (Path(__file__).resolve().parent / "layouts/hatchery.json").is_file():
    FILES = {name:name for name in FILES}
MARK = "Hatchery-portable-v1"
def require(ok, message):
    if not ok:
        raise RuntimeError(message)

def safe(root, name):
    current = root
    for part in Path(name).parts:
        require(part not in ("..",".") and not os.path.isabs(part), "Unexpected path")
        current = current / part
        require(not current.is_symlink(), "Linked path refused: " + str(current))
    require(root in current.parents, "Outside installation")
    return current

def verify(src):
    manifest = json.loads(safe(src,"checksums.json").read_text(encoding="utf-8"))
    require(safe(src,"VERSION.txt").read_text().strip()=="0.10.0","Unexpected installer version")
    mod = FILES["mods/hatchery"]
    require(all(mod+"/"+name in manifest for name in ("main.js","mod.json","music.js","monitor.js","spaces.js")) and "VERSION.txt" in manifest,"Missing installer files")
    for name, digest in manifest.items():
        path = safe(src,name)
        require(path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest()==digest,
                "Missing or changed file: " + name)
    for name in FILES.values():
        path = safe(src,name)
        if path.is_dir():
            for item in path.rglob("*"):
                require(not item.is_symlink() and (item.is_dir() or item.name.endswith(".d.ts") or item.name=="jsconfig.json" or item.relative_to(src).as_posix() in manifest),
                        "Unexpected package file: " + str(item))
        else:
            require(name in manifest, "Missing manifest entry")
            json.loads(path.read_text(encoding="utf-8"))

def restore(home, backup):
    root = home.expanduser().resolve(strict=True)
    state = safe(root, "data/hatchery/state-v1.json")
    cache = safe(root, "shared.json")
    def read(path):
        return json.loads(path.read_text(encoding="utf-8-sig"))
    data = read(backup)
    require(data.get("version")==1 and type(data.get("total")) is int and data["total"] in (25,50) and not data.get("sleeping")
            and isinstance(data.get("found"),list) and isinstance(data.get("pets"),dict)
            and isinstance(data.get("prefs"),dict), "Invalid or non-portable collection")
    for addr, pet in data["pets"].items():
        require(addr==pet.get("addr") and type(pet.get("type")) is int and pet["type"] in range(data["total"])
                and pet.get("stage") in range(5), "Invalid pet")
    revisions = [data.get("rev")]
    if cache.exists():
        revisions.append(read(cache).get("hatchery.v1",{}).get("rev",0))
    if state.exists():
        try:
            revisions.append(read(state).get("rev",0))
        except (ValueError,AttributeError):
            pass  # Preserve even a damaged save in the backup below.
    require(all(type(n) is int and 0<=n<2**53-1 for n in revisions), "Invalid collection revision")
    data["rev"] = max(revisions)+1
    data["prefs"].update(thoughts=False,musicConnected=False)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    if state.exists():
        archive = safe(root, "backups/vale-"+stamp)
        archive.mkdir(parents=True)
        shutil.copy2(state,archive/state.name)
    state.parent.mkdir(parents=True,exist_ok=True)
    temp = safe(root,"data/hatchery/restore-"+stamp+".json")
    with temp.open("x",encoding="utf-8") as stream:
        json.dump(data,stream,allow_nan=False,separators=(",",":"))
    temp.replace(state)
    return "Restored collection. Pet thoughts and music are disconnected."

def install(src, home, action, check):
    root = home.expanduser().resolve(strict=True)
    paths = {k:safe(root,k) for k in FILES}
    marker = safe(root,"mods/hatchery/vale-install.txt")
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    archive = safe(root,"backups/vale-"+stamp)
    state = safe(root,"data/hatchery/state-v1.json")
    if action not in ("backup","uninstall"):
        verify(src)
        check(src/FILES["mods/hatchery"])
        if action=="check":
            return "Preflight passed. No files installed."
    if action=="install":
        require(not any(path.exists() for path in paths.values()),"Existing installation. Use update for a managed copy.")
    if action in ("update","uninstall"):
        require(marker.is_file() and marker.read_text()==MARK, "Unmanaged installation")
    if state.exists():
        archive.mkdir(parents=True)
        shutil.copy2(state,archive/state.name)
    if action=="backup":
        require(state.is_file(),"No collection yet")
        return str(archive/state.name)
    moved,added=[],[]
    try:
        for name,path in paths.items():
            old = archive/name
            if path.exists():
                old.parent.mkdir(parents=True, exist_ok=True)
                path.rename(old)
                moved.append((old,path))
            if action!="uninstall":
                path.parent.mkdir(parents=True, exist_ok=True)
                source=src/FILES[name]
                added.append(path)
                if source.is_dir():
                    shutil.copytree(source,path)
                    check(path)
                    marker.write_text(MARK)
                    shutil.copyfile(src/"checksums.json",path/"vale-checksums.json")
                else:
                    shutil.copy2(source,path)
    except Exception:
        for path in added:
            if path.exists():
                failed=archive/"failed"/path.relative_to(root)
                failed.parent.mkdir(parents=True,exist_ok=True)
                path.rename(failed)
        for old,path in moved:
            old.rename(path)
        raise
    return action.capitalize()+" complete. Collection retained."

if __name__=="__main__":
    parser=ArgumentParser(description="Close Herdr before changing its files. Select Hatchery in Layout after installation.")
    parser.add_argument("action",choices=["check","install","backup","update","uninstall","restore"],default="check",nargs="?")
    parser.add_argument("--home",type=Path,default=Path(os.environ.get("HERDR_APP_HOME","~/.config/herdr-app")))
    parser.add_argument("--save-file",type=Path)
    args=parser.parse_args()
    if args.action=="restore" and not args.save_file:
        parser.error("restore requires --save-file")
    try:
        if args.action=="restore":
            print(restore(args.home,args.save_file))
            sys.exit(0)
        print(install(Path(__file__).resolve().parent,args.home,args.action,
                      lambda path:subprocess.run(["herdr-app","check",str(path)],check=True)))
    except Exception as exc:
        sys.exit(str(exc))
