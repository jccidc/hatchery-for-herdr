"""Local Spotify desktop bridge. Run with python3 -I, no account tokens."""
import fcntl
import http.client
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[2] / "data/hatchery/music"
ACTIONS = {"toggle", "next", "previous", "up", "down"}
PLAYER = "org.mpris.MediaPlayer2.Player"

# No track names or user-authored text are ever interpolated into the script.
JXA = """
function readPlayer(app, commands) {
  for (var i=0; i<commands.length; i++) {
    switch (commands[i]) {
      case "toggle": app.playpause(); break;
      case "next": app.nextTrack(); break;
      case "previous": app.previousTrack(); break;
      case "up": app.soundVolume = Math.min(100, app.soundVolume()+10); break;
      case "down": app.soundVolume = Math.max(0, app.soundVolume()-10); break;
    }
  }
  var t = app.currentTrack();
  if (!t.exists()) return "{}";
  var result = {title:t.name(), artist:t.artist(), album:t.album(),
    duration:t.duration()/1000, position:app.playerPosition(),
    playing:app.playerState()==="playing", level:app.soundVolume()};
  try { result.cover=t.artworkUrl(); } catch (_) {}
  return JSON.stringify(result);
}
function run(args) {
  return readPlayer(Application("com.spotify.client"),args);
}
"""


def mac(commands):
    # Avoid creating an automation target before the desktop client starts.
    status = subprocess.run(["/usr/bin/pgrep", "-x", "-u", str(os.getuid()), "Spotify"],
                            capture_output=True, timeout=2)
    if status.returncode == 1:
        return {}
    if status.returncode:
        return {"error": "Spotify session unavailable"}
    result = subprocess.run(["/usr/bin/osascript", "-l", "JavaScript", "-e", JXA, *commands],
                            capture_output=True, text=True, timeout=7)
    if result.returncode:
        return {"error": "Allow Spotify control in Privacy & Security → Automation"
                if "-1743" in result.stderr else "Spotify session unavailable"}
    return json.loads(result.stdout)


def linux(commands):
    try:
        import dbus
    except ImportError:
        return {"error": "Install python3-dbus for Spotify"}
    bus = dbus.SessionBus()
    name = "org.mpris.MediaPlayer2.spotify"
    if not bus.name_has_owner(name):
        return {}
    # Bind to the current owner. A closed player must not be re-launched by polling.
    target = bus.get_object(bus.get_name_owner(name), "/org/mpris/MediaPlayer2", introspect=False)
    controls = dbus.Interface(target, PLAYER)
    props = dbus.Interface(target, "org.freedesktop.DBus.Properties")
    methods = {"toggle": controls.PlayPause, "previous": controls.Previous, "next": controls.Next}
    for action in commands:
        if action in methods:
            methods[action](timeout=2)
        elif action in ("up", "down"):
            level = float(props.Get(PLAYER, "Volume", timeout=2))
            level = max(0., min(1., level + (.1 if action == "up" else -.1)))
            props.Set(PLAYER, "Volume", dbus.Double(level, variant_level=1), timeout=2)
    values = props.GetAll(PLAYER, timeout=3)
    track = values.get("Metadata", {})
    result = {"title": track.get("xesam:title", ""),
              "artist": ", ".join(track.get("xesam:artist", [])),
              "album": track.get("xesam:album", ""),
              "duration": track.get("mpris:length", 0) / 1e6,
              "position": values.get("Position", 0) / 1e6,
              "playing": values.get("PlaybackStatus") == "Playing",
              "cover": track.get("mpris:artUrl", "")}
    if "Volume" in values:
        result["level"] = round(float(values["Volume"]) * 100)
    return result


def write(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(data)
    os.replace(tmp.name, path)


def artwork(root, url, slot):
    # Only Spotify album art. Never open an arbitrary metadata URL or follow redirects.
    match = re.fullmatch(r"https://(?:i\.scdn\.co|open\.spotify\.com)/image/([0-9a-fA-F]{32,80})", str(url))
    if not match:
        return
    conn = http.client.HTTPSConnection("i.scdn.co", timeout=3)
    try:
        conn.request("GET", "/image/" + match[1])
        response = conn.getresponse()
        if response.status != 200:
            return
        data = response.read(2097153)
        if len(data) > 2097152:
            return
        ext = "jpg" if data.startswith(b"\xff\xd8\xff") else "png" if data.startswith(b"\x89PNG\r\n\x1a\n") else None
        if ext:
            name = f"art-{slot}.{ext}"
            write(root / name, data)
            return name
    finally:
        conn.close()


def requests(root):
    pending = []
    for path in sorted(root.glob("request-*.txt")):
        if not re.fullmatch(r"request-\d+-\d+\.txt", path.name) or path.is_symlink():
            continue
        try:
            info = path.stat()
            command = path.read_text(encoding="utf-8-sig") if info.st_size <= 32 else ""
            path.unlink()
            if command in ACTIONS and 0 <= time.time() - info.st_mtime < 8:
                pending.append(command)
        except (OSError, UnicodeError):
            continue
    return pending


def active(root):
    try:
        age = time.time()*1000 - int((root/"active").read_text())
        return 0 <= age < 24000
    except (OSError, ValueError):
        return False


def serve(root, reader):
    with (root / "reader.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return
        slot, previous, image = 0, None, None
        while active(root):
            try:
                data = reader(requests(root))
                cover = data.pop("cover", None)
                if cover != previous:
                    previous, image = cover, None
                    slot ^= 1
                    if cover and active(root):
                        try:
                            image = artwork(root, cover, slot)
                        except (OSError, http.client.HTTPException):
                            pass
                if image:
                    data["art"] = image
                for k in ("position", "duration"):
                    data[k] = max(0, int(data.get(k) or 0))
            except Exception:
                data = {"error": "Spotify session unavailable"}
            if not active(root):
                break
            data["at"] = int(time.time()*1000)
            write(root / "track.json", json.dumps(data).encode())
            time.sleep(1.5)


if __name__ == "__main__":
    if sys.argv[1:] == ["--launch"] and active(ROOT):
        subprocess.Popen([sys.executable, "-I", __file__], start_new_session=True,
                         stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    elif not sys.argv[1:]:
        serve(ROOT, mac if sys.platform == "darwin" else linux)
