// Title hints are approximate. No terminal reads, files, shell commands or provider calls.
export const jobs={
  repair:{title:"Roof repairs",tool:"mallet",steps:["Salvaging boards","Fitting the beams","Patching the roof","Cottage repaired"]},
  sow:{title:"Seed garden",tool:"seedbag",steps:["Making furrows","Sowing seeds","Tending shoots","Garden planted"]},
  water:{title:"Flower garden",tool:"can",steps:["Soaking the soil","Watering buds","Growing flowers","Flowers in bloom"]},
  farm:{title:"Field work",tool:"hoe",steps:["Tilling the field","Clearing stones","Raking rows","Field prepared"]},
  harvest:{title:"Orchard",tool:"crate",steps:["Picking fruit","Filling the basket","Packing the crop","Harvest gathered"]}
};
const patterns=[
  ["repair",/\b(fix(?:ing|ed|es)?|repair\w*|bug\w*|debug\w*|crash\w*|patch\w*|error\w*|broken|fail\w*|regression\w*)\b/i],
  ["water",/\b(test\w*|qa|check\w*|review\w*|verif\w*|validat\w*|audit\w*|water\w*|lint\w*)\b/i],
  ["harvest",/\b(ship\w*|deploy\w*|build\w*|releas\w*|publish\w*|export\w*|merg\w*|packag\w*|commit\w*)\b/i],
  ["farm",/\b(refactor\w*|clean\w*|tidy\w*|optim\w*|investigat\w*|analy\w*|search\w*|plan\w*|research\w*|remov\w*|migrat\w*)\b/i],
  ["sow",/\b(add\w*|creat\w*|implement\w*|writ\w*|feature\w*|design\w*|plant\w*|draw\w*|new|docs?|document\w*)\b/i]
];
export function titleJob(agent) {
  for(const text of [agent?.title,agent?.tab_name,agent?.tab]){
    if(!text || typeof text!=="string")continue;
    const words=text.replace(/[_-]/g," ");
    const found=patterns.map(([key,re])=>[key,words.search(re)]).filter(([,n])=>n>=0).sort((a,b)=>a[1]-b[1]);
    if(found.length)return found[0][0];
  }
}
const rotation=["farm","sow","water","repair","harvest"];
export function assignment(p,a) {
  const match=titleJob(a);
  return {kind:match||rotation[(p.gene+p.finishes)%rotation.length],hint:!!match};
}
export function beginJob(p,e) {
  p.job={...assignment(p,e),since:e.since||e.t};
}
export function finishJob(p,e){
  const plan=p.job||assignment(p,e);
  const kind=titleJob(e)||plan.kind;
  p.job={kind,hint:!!titleJob(e)||plan.hint,finished:e.t};
  const work=p.work??={};
  work[kind]=(work[kind]||0)+1;
}
export function workPlan(p,a,status,now=Date.now()) {
  const saved=p.job, busy=status==="working", wait=status==="blocked";
  const elapsed=(p.activeMs||0)+(busy?Math.max(0,now-(a?.since||saved?.since||now)):0);
  const match=titleJob(a);
  const complete=!!saved?.finished && !busy && !wait;
  const holiday=!busy && !wait && !complete;
  const kind=complete?saved.kind:match||saved?.kind||assignment(p,a).kind;
  const phase=complete?3:holiday?2:Math.min(2,Math.floor(elapsed/9000));
  const spec=jobs[kind];
  return {kind,phase,...spec,busy,wait,complete,holiday,
    hint:complete?saved.hint:!!match||!!saved?.hint,
    label:wait?"Waiting for input":holiday?"Off duty":spec.steps[phase]};
}


// Travel changes visuals only. Never infer earned work from visits or elapsed time.
export function whereabouts(p,a,status,now=Date.now(),still=false,departed=0) {
  const start=a?.since||p.job?.since;
  const finish=p.job?.finished||p.lastFinish||0;
  const walk=still?0:2800;
  const route=(kind,when)=>({kind,until:when+walk,progress:Math.min(1,Math.max(0,(now-when)/walk))});
  if(status==="blocked")return {kind:"site"};
  if(status==="working"){
    if(start && now<start+walk && !p.activeMs)return route("out",start);
    return {kind:"site"};
  }
  if(status==="sleeping"||status==="retired")return {kind:"inside"};
  const done=(status==="done" || status==="idle") && finish>0;
  const leave=departed || (done?finish+5000:a?.since);
  if(done && !departed && now<leave)return {kind:"celebrate",until:leave};
  if(leave && now<leave+walk)return route("back",leave);
  return {kind:"inside"};
}
