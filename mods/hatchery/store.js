import { appHome, shared, setShared, readTextFile, writeTextFile } from "herdr";
import * as fs from "fs/promises";
import { initial } from "./rules.js";

const key = "hatchery.v1";
export const current = () => shared(key) || initial();
export function publish(state) {
  state.rev++;
  setShared(key, state);
  const count = state.found.length + "/" + state.total;
  if (shared("hatchery.count") !== count) setShared("hatchery.count", count);
}
export function day(t) {
  const d = new Date(t);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}

export class Storage {
  constructor() {
    this.dir = appHome() + "/data/hatchery";
    this.path = this.dir + "/state-v1.json";
    this.queue = [];
    this.last = new Map();
  }
  async load() {
    await fs.mkdir(this.dir, {recursive:true});
    this.raw = await readTextFile(this.path);
    const disk = this.raw === null ? initial() : JSON.parse(this.raw);
    if (disk.version !== 1 || !disk.pets || !disk.prefs || !Array.isArray(disk.found)) throw Error("Invalid save");
    this.saved = disk.rev;
    if (!shared(key) || disk.rev > current().rev) {
      setShared(key, disk);
      setShared("hatchery.count", disk.found.length + "/" + disk.total);
    }
  }
  async hatchDates() {
    const dates=new Map();
    const files=(await fs.readdir(this.dir)).filter(f=>/^events-\d{4}-\d\d-\d\d\.jsonl$/.test(f)).sort();
    for(const file of files) {
      const text=await fs.readFile(this.dir+"/"+file,"utf8");
      for(const line of text.split("\n")) {
        if(!line) continue;
        try {
          const e=JSON.parse(line);
          if(e.from==="idle" && e.to==="working" && !dates.has(e.addr)) dates.set(e.addr,e.t);
        } catch { /* Ignore an incomplete log entry. */ }
      }
    }
    return dates;
  }
  changes(list) {
    const events = [];
    const live=new Set(list.map(a=>a.address));
    for(const addr of this.last.keys()) if(!live.has(addr)) this.last.delete(addr);
    for (const a of list) {
      const from = this.last.get(a.address) ?? null;
      if (from === a.status) continue;
      this.last.set(a.address, a.status);
      const e = { t: Date.now(), addr: a.address, since:a.since, from, to: a.status, program: a.program?.name,
        space: a.space_name, tab: a.tab_name, title: a.title };
      events.push(e);
      this.queue.push(e);
    }
    return events;
  }
  async flush() {
    if (this.busy) return;
    this.busy = true;
    try {
      const s = current();
      if (s.rev !== this.saved) {
        const text = JSON.stringify(s);
        await writeTextFile(this.path, text, this.raw);
        this.raw = text;
        this.saved = s.rev;
      }
      while (this.queue.length) {
        const date = day(this.queue[0].t);
        let n = 0, lines = "";
        while (n < this.queue.length && day(this.queue[n].t) === date) {
          lines += JSON.stringify(this.queue[n++]) + "\n";
        }
        const path = this.dir + "/events-" + date + ".jsonl";
        const old = await readTextFile(path);
        await writeTextFile(path, (old ?? "") + lines, old);
        this.queue.splice(0, n);
      }
      this.error = "";
    } catch (err) {
      this.error = String(err);
      console.log("Hatchery save: " + this.error);
    } finally { this.busy = false; }
  }
}
