import { exec, appHome, window, playSound } from "herdr";
import * as fs from "fs/promises";
import { wave } from "./wave.js";
import { soundLevel } from "./rules.js";
export function effect(prefs,cue,pet={volume:100}){
  if(prefs.effects===false)return;
  return chime(soundLevel(prefs,pet),cue).catch(e=>console.log("Hatchery audio: "+e));
}

export async function chime(level,cue="hatch") {
  if (!level) return;
  const platform = window()?.platform;
  if (platform === "windows") {
    playSound("mods/hatchery/audio/"+cue+"-" + level + ".mp3");
    return;
  }
  const dir = appHome() + "/data/hatchery";
  await fs.mkdir(dir, { recursive: true });
  const wav = dir + "/"+cue+"-" + level + ".wav";
  await fs.writeFile(wav, wave(level,cue));
  const players = platform === "macos" ? [["afplay", wav]] : [["paplay", wav], ["aplay", "-q", wav]];
  let failure;
  for (const [command, ...args] of players) {
    try {
      const r = await exec(command, args, { timeout: 5000 });
      if (r.code === 0) return;
      failure = r.stderr || command + " exited " + r.code;
    } catch (err) { failure = String(err); }
  }
  throw Error(failure);
}
