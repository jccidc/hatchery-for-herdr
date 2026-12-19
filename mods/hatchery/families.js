// Permanent save IDs. Only the founding families can roll in ordinary eggs.
export const founders=25;
export const pairings=[
  [5,9,"Burrwheel","Burrforge","#b4d855",1,"Carries spare bolts in a patch of moss. Every spring, one sprouts.","I planted a screw. Now I have a whole toolbox."],
  [1,17,"Bellcap","Carillon","#ffaf52",1,"Its brass cap rings just before the first raindrop lands.","The rain is three bells away."],
  [3,22,"Puddlepea","Lilyskate","#5de9bc",1,"Skips across the pond, leaving tiny lily pads where it lands.","I put stepping stones on the pond. They bloom."],
  [23,15,"Rumbletuft","Thundertuft","#a398f7",1,"A pocket thundercloud that snores like a distant drum.","That was a snore. The roof is fine."],
  [22,4,"Glowbud","Glowcanopy","#ed8662",1,"Unfurls its leaves at dusk to light the garden path.","My leaves know the way home."],
  [20,5,"Fizzfern","Fizzwood","#67dc95",2,"Leaves a trail of sparkling spores when it gets excited.","I sneezed a tiny forest."],
  [9,18,"Ratchetroot","Rootwright","#d4975b",2,"Winds up a little more with every turn of the soil.","Even roots need a good winding."],
  [18,1,"Chimekin","Bellwright","#f8c771",2,"Its gears play a different chord for each visitor.","Your footsteps sound like a waltz."],
  [17,8,"Frostcap","Frostveil","#7ee4ff",2,"Keeps the pantry cool beneath a wide, frosted cap.","I hid a snowdrift in the pantry."],
  [8,3,"Skimfin","Skimcrest","#659ef4",2,"Skates across the first thin ice with a lantern on its tail.","Last one across the ice makes cocoa."],
  [4,10,"Cinderbell","Hearthsong","#ff684b",2,"A quiet chime wakes the coals in the village hearth.","A warm bell sings better."],
  [15,7,"Suncurl","Sunfleece","#ffe296",2,"Stores a whole afternoon of sunlight in one fluffy curl.","I saved a little sunshine for you."],
  [12,14,"Buzzelgum","Bubbleburst","#ff83bc",3,"Blows sweet blue bubbles that pop into tiny golden sparks.","One bubble left. Make a wish."],
  [10,16,"Lullamoon","Lullatide","#9191ef",3,"Hums the last note of a lullaby until morning.","I tucked the moon in early."],
  [16,2,"Nightbriar","Briarcrown","#cb79bd",3,"Silver thorns open into flowers under a full moon.","Mind the thorns. They tickle."],
  [2,0,"Bristlewing","Bristlesail","#80cfbf",3,"Stitches seed pods into gliders for the smallest travelers.","The wind makes excellent thread."],
  [0,6,"Plumeshuttle","Plumespindle","#bb88f8",3,"Weaves bright feathers into soft blankets for the nursery.","Your blanket needs another feather."],
  [24,23,"Nimbusbell","Nimbuschoir","#8bbcd9",3,"Its orbiting petals catch the sound of summer rain.","I can hear the rain before it falls."],
  [14,11,"Riftweaver","Riftmantle","#7872ec",4,"Weaves ribbons of river mist into a sail at twilight.","I sewed the river back together."],
  [13,12,"Kernelcore","Kernel Titan","#f4bc38",4,"Powered by a single golden kernel. Occasionally makes popcorn.","That popping sound means I am thinking."],
  [6,19,"Prismquill","Prismscribe","#f79edd",4,"Writes in colors that only appear when the page is tilted.","Tilt the page. I left you a secret."],
  [19,21,"Inkspark","Inkcomet","#5a97dc",4,"Its tail paints a glittering map of every place it visits.","My ink keeps trying to escape."],
  [21,24,"Orbitide","Orbitsea","#56dddb",4,"Spins pools of midnight ink into miniature galaxies.","I keep a whole tide in my pocket."],
  [7,13,"Solar Regent","Solar Sovereign","#ff9f33",5,"Its crown turns slowly to keep the village sundial on time.","The sundial asked me for the time."],
  [11,20,"Velvet Nova","Velvet Cosmos","#dd567b",5,"Spins a tiny firework into every knot of its velvet web.","Every knot has its own constellation."]
].map(([a,b,name,elder,spriteColor,stars,story,line],i)=>({
  type:founders+i,parents:[a,b],name,elder,spriteColor,stars,story,line,cost:[0,8,16,24,32,48][stars]
}));
export const foundingCount=s=>s.found.filter(id=>id<founders).length;
export const pairing=type=>pairings[type-founders];
export const readyPair=s=>!!s.pair && s.pair.heat>=pairing(s.pair.type).cost;

// A family qualifies through its oldest living resident. Retired pets keep their records.
export function candidates(s){
  const best=new Map();
  for(const p of Object.values(s.pets)){
    if(p.stage>(best.get(p.type)?.stage||0))best.set(p.type,p);
  }
  return best;
}
export function eligible(best,recipe){
  const parents=recipe.parents.map(id=>best.get(id)?.stage||0);
  return parents.every(stage=>stage>=3)&&(recipe.stars<5||parents.includes(4));
}
export function startPair(s,type,t=Date.now()){
  const recipe=pairing(type);
  if(!recipe||type!==recipe.type||s.pair||s.found.includes(type))return false;
  const best=candidates(s);
  if(!eligible(best,recipe))return false;
  s.pair={type,heat:0,started:t,genes:recipe.parents.map(id=>best.get(id).gene)};
  return true;
}
