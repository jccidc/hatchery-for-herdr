import {div,image} from "gpui-kit";
import {scenery,ornaments,gift,designs} from "./festival.js";
import {holidaySquare} from "./map.js";
import {asset} from "./ui.js";
import {climate,villageWorks} from "./vale.js";


export function landmarks(scene,pets,k,x,y,weather){
  const {season}=weather;
  const place=(name,a,b,n)=>image(asset("hall-"+name)).absolute().size(n*k).left(x(a)).top(y(b));
  for(const a of [137,563])scene.child(place(season.toLowerCase(),a,126,43));
  for(const work of villageWorks(pets)){
    if(!work.done)continue;
    scene.child(place(work.kind,work.x,work.y,work.size).tooltip(work.title+"   /   "+work.n+" jobs"));
  }
}
// Each layer carries every third bulb. Animate three groups per strand, never a timer per bulb.
export function twinkle(scene,kind,left,top,w,h,steady,offset=0){
  for(let i=0;i<3;i++){
    const glow=image(asset("twinkle-"+kind+"-"+i)).absolute().left(left).top(top).w(w).h(h);
    if(steady)glow.opacity(.86);
    else glow.loop("opacity",{from:.09,to:1,period:[1170,1730,2310][i]+Math.abs(offset*3)%470});
    scene.child(glow);
  }
}
export function festiveSquare(scene,s,k,x,y,huts,night,inspect=()=>{}){
  const now=Date.now(),event=scenery(s.prefs,now);
  if(!event)return;
  const count=ornaments(s,now),bright=count===100&&event==="Christmas";
  const put=(name,a,b,w,h=w,period=0,opacity=1)=>{
    const pic=image(asset("fair-"+name)).absolute().w(w*k).h(h*k).left(x(a-w/2)).top(y(b));
    if(period)shimmer(pic,period);else pic.opacity(opacity);
    scene.child(pic);
  };
  const shimmer=(el,period)=>{
    if(!s.prefs.reduced)el.loop("opacity",{from:.72,to:1,period});
  };
  if(event==="Christmas"||event==="New Year"){
    const strand=(a,b,w,h)=>{
      put("string",a,b,w,h);
      if(night)twinkle(scene,"roof",x(a-w*44/72),y(b-h/2),k*w*88/72,k*h*2,s.prefs.reduced,a);
    };
    for(const {at} of huts)strand(at,126,72,16);
    for(const [a,b] of [[92,125],[290,111],[531,102]])strand(a,b,92,20);
    if(bright||event==="New Year"){
      for(const a of [24,223,358,470,600]){
        put("burst",a,8+a%23,44+a%31,44+a%31,1500+a*2);
        inspect("party",a,8+a%23,44+a%31);
      }
      for(const {at} of huts)scene.child(image(asset("radiance")).absolute().size(k*94).left(x(at-47)).top(y(86)).opacity(.31));
    }
  }
  if(event==="Christmas"){
    put("fir",176,48,78,117);
    const ready=!!gift(s,now),size=(ready?27:21)*k,top=y(58)-size/2;
    const star=div().absolute().size(size).left(x(176)-size/2).top(top);
    if(ready){
      const halo=image(asset("radiance")).absolute().size(size*2.1).left(-.55*size).top(-.55*size);
      if(!s.prefs.reduced){
        halo.loop("opacity",{from:.45,to:1,period:1120});
        star.loop("top",{from:top,to:top-10*k,period:1120});
      }
      star.child(halo);
    }
    scene.child(star.child(image(asset("fair-topper")).absolute().size_full().top(0).left(0)));
    const layer=div().absolute().left(x(137)).top(y(48)).w(k*78).h(k*117);
    for(let i=0;i<Math.floor(count/10);i++)
      layer.child(image(asset("fair-lights-"+i)).absolute().size_full().top(0).left(0));
    for(let i=count-count%10;i<count;i++){
      const index=((i%10)*17+Math.floor(i/10)*10)%100, b=18+Math.floor(index/10)*6.8;
      const a=32+((index%10)-4.5)*b*.064;
      layer.child(div().absolute().size(k*3.6).rounded_full().bg(["#ffce5f","#e84253","#59e6bc","#ff9bd4","#c9f7ff"][i%5])
        .left((a-1.5)*k*78/64).top((b+Math.cos(a*.25)*2-1.5)*k*117/96));
    }
    scene.child(layer);
    if(night)twinkle(scene,"pine",x(137),y(48),78*k,117*k,s.prefs.reduced);
    inspect("tree",176,45,78,120);
    put("snowman",346,129,34);
    inspect("snowman",346,129,34);
  }else{
    const decor={Spring:"blossom",Winter:"snowman",Summer:"umbrella",Easter:"egg",Autumn:"harvest",Halloween:"pumpkin","New Year":"party"}[event];
    for(const a of [177,347]){put(decor,a,120,46);inspect(decor,a,120,46);}
    if(event==="Halloween")for(const a of [45,384,608]){put("ghost",a,70,28,28,1660+a);inspect("ghost",a,70,28);}
    if(event==="Halloween")for(let i=0;i<3;i++)put("drift",165+i*143,160+i*2,122,8,0,.26);
    if(event==="Summer"||event==="Spring")for(let i=0;i<7;i++){
      const bug=image(asset(event==="Spring"?"prop-moth":"spark")).absolute().size(k*10).left(x(110+i*67)).top(y(150-i%3*7));
      if(!s.prefs.reduced)bug.loop("top",{from:y(152-i%3*7),to:y(124-i%3*5),period:2250+i*180});
      scene.child(bug);
    }
  }
}

// One spot per unlocked design. Leave the ribbon knots clear and spread early
// finds across the branches. The close-up keeps every duplicate and its story.
const branches=[
  [-18,36],[18,36],
  [-39,62],[-14,59],[14,59],[39,62],
  [-54,88],[-30,82],[0,72],[30,82],[54,88],
  [-73,113],[-45,107],[-20,113],[20,113],[45,107],[73,113],
  [-96,142],[-68,138],[-44,149],[-20,139],[20,139],[44,149],[68,138],[96,142]
];
export function squareFir(scene,k,x,y,night,moving,count,ready,inspect){
  const [cx,cy]=holidaySquare.star;
  const layer=(name,a,b,d)=>image(asset(name)).absolute().size(k*d).left(x(a)-k*d/2).top(y(b)-k*d/2);
  for(const [i,design] of designs.entries()){
    if(design.at>count)break;
    const [a,b]=branches[(i*7+12)%branches.length];
    inspect(design,cx+a,b);
  }
  if(night&&moving){
    const bulbs=[[-23,13],[36,31],[-50,46],[58,64],[-75,81],[0,96],[77,79],[-57,127],[57,127],[95,154],[-98,154]];
    const strands=[1370,1850,2280].map(period=>div().absolute().size_full().loop("opacity",{from:.05,to:.68,period}));
    bulbs.forEach(([a,b],i)=>strands[i%3].child(layer("radiance",cx+a,b,15)));
    for(const strand of strands)scene.child(strand);
  }
  if(ready){
    // Pulse on the tips, keeping the cut-glass center visible.
    for(const [i,points] of [[[0,-19],[-14,15],[14,15]],[[-21,-5],[21,-5]]].entries()){
      const tips=div().absolute().size_full();
      for(const [a,b] of points)tips.child(layer("radiance",cx+a,cy+b,11));
      if(moving)tips.loop("opacity",{from:.04,to:.72,period:1150+i*410});
      else tips.opacity(.45);
      scene.child(tips);
    }
  }
}

// Cinematic scenes include the scenery. Only move light and water.
export function springLight(scene,k,x,y,night,moving,zoom,district=0,christmas=false){
  if(!moving)return;
  const lamps=christmas?[-134,1,78,177,411,477,554,634,814]:[-108,66,175,325,417,508,606,829];
  for(const [i,a] of lamps.entries()){
    const d=(night?33:22)*k;
    scene.child(image(asset("radiance")).absolute().left(x(a)-d/2).top(y(christmas?172:164)-d/2).size(d)
      .loop("opacity",{from:.06,to:night ? .42 : .21,period:1980+i*173}));
  }
  for(let i=0;i<9;i++){
    const a=(christmas?75:0)+(night?357+i*5%32:353+i*7%34), b=204+i*6;
    scene.child(div().absolute().left(x(a)).top(y(b)).w(k*(3+i%5)).h(1.3*k)
      .rounded_full().bg("#ffefc5").loop("opacity",{from:.02,to:.74,period:1070+147*i})
      .loop("left",{from:x(a)*zoom,to:x(a+5)*zoom,period:1930+121*i}));
  }
  if(christmas||district===2||district===3)return;
  for(let i=0;i<6;i++){
    const b=132+i%2*20;
    scene.child(div().absolute().left(x(356+i%3*8)).top(y(b)).w(1.5*k).h(7*k)
      .rounded_full().bg("#e1f3ff88").loop("top",{from:y(b)*zoom,to:y(b+8)*zoom,period:650+i*77}));
  }
}

export function skies(scene,prefs,w,h){
  const {weather}=climate(prefs,Date.now());
  if(weather==="Clear")return;
  const rain=weather==="Rain";
  const tint={Rain:"#93dbff97",Snow:"#fffef0ce",Leaves:"#f69644de",Petals:"#ffb5cde9"}[weather];
  const count=weather==="Snow"?Math.min(76,Math.floor(w/16)):Math.min(38,Math.floor(w/31));
  if(rain)scene.child(div().absolute().size_full().bg("#131d402c"));
  // Group scattered particles by depth. Each layer drifts independently.
  const layers=Array.from({length:4},(_,i)=>{
    const layer=div().absolute().top(0).left(0).w(w).h(h);
    if(!prefs.reduced){
      const period=rain?540+i*124:3200+i*718;
      layer.loop("top",{from:0,to:rain?20:12+i*5,period})
        .loop("left",{from:0,to:rain?-6:9+i*3,period:period*1.3})
        .loop("opacity",{from:.34,to:.96,period:period*.7});
    }
    return layer;
  });
  for(let i=0;i<count;i++){
    const a=w*(i+.5)/count,b=((i*137+19)%219)/240*h,k=i%3+1;
    layers[i%4].child(div().absolute().left(a).top(b).w(rain?1:1+k).h(rain?6+k:2+k).rounded(1).bg(tint));
  }
  scene.children(layers);
}
