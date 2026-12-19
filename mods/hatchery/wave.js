// Dry shell impacts, small fractures and a falling low resonance. A fixed
// noise seed gives the native files and generated WAVs the same transients.
function shell(split){
  const hits=split?[[0,1,1190],[.009,.62,2400],[.022,.69,820],[.043,.45,1760],
    [.071,.4,2770],[.096,.29,1490],[.139,.18,3210],[.192,.1,2150]]:
    [[0,.61,890],[.013,.26,1720],[.061,.11,2460]];
  let noise=829,low=0;
  return t=>{
    noise=Math.imul(noise,1664525)+1013904223|0;
    const white=noise/2147483648;
    low+=.47*(white-low);
    let sample=0;
    for(const [at,amp,hz] of hits){
      const dt=t-at;
      if(dt<0)break;
      const ring=2*Math.PI*hz*dt;
      sample+=amp*Math.min(1,dt*6000)*(
        (split?1.55:.7)*(white-low)*Math.exp(-dt*135)+
        (.42*Math.sin(ring)+.29*Math.sin(1.47*ring))*Math.exp(-dt*91));
    }
    const body=2*Math.PI*((split?104:370)*t+(split?7:3)*(1-Math.exp(-t*23)));
    sample+=(split ? .65 : .36)*Math.min(1,t*650)*Math.exp(-t*(split?15:29))*(Math.sin(body)+.31*Math.sin(body*1.61));
    return Math.tanh(sample*1.25);
  };
}

// Mono, 16-bit PCM.
export function wave(level,cue="hatch") {
  const score={bells:[2.4,659,988,1175,880,1319,988,1568,1319],page:[.14,740,554],meal:[.28,392,494,659],drink:[.31,554,831,1109],evolve:[1.15,330,494,659,831,988,1319]}[cue];
  const impact=cue==="knock"||cue==="crack"?shell(cue==="crack"):null;
  const duration=impact ? (cue==="crack" ? .32 : .18) : score ? score[0] : cue==="message" ? .42 : cue==="legend" ? 1.65 : .64;
  const rate = 22050, frames = Math.floor(rate * duration);
  const bytes = new Uint8Array(44 + frames * 2), v = new DataView(bytes.buffer);
  const str = (offset, text) => [...text].forEach((c, i) => bytes[offset + i] = c.charCodeAt(0));
  const u16 = (i, n) => v.setUint16(i, n, true);
  const u32 = (i, n) => v.setUint32(i, n, true);
  str(0, "RIFF"); u32(4, bytes.length - 8); str(8, "WAVEfmt ");
  u32(16, 16); u16(20, 1); u16(22, 1); u32(24, rate); u32(28, rate * 2);
  u16(32, 2); u16(34, 16); str(36, "data"); u32(40, frames * 2);
  for (let i = 0; i < frames; i++) {
    if(impact){
      const value=impact(i/rate)*level*182*Math.min(1,(frames-i)/300);
      v.setInt16(44+i*2,value,true);
      continue;
    }
    if(score){
      const time=i/rate,step=score[0]/score.length;
      let sample=0;
      for(let j=1;j<score.length;j++){
        const u=time-step*(j-1);
        if(u<0)break;
        const phase=6.283185*score[j]*(u+(cue==="drink"?.8*u*u:0));
        const bell=cue==="bells"?.65*Math.sin(phase)+.22*Math.sin(phase*2.73)+.12*Math.sin(phase*4.29):Math.sin(phase)+.19*Math.sin(2*phase);
        sample+=bell*Math.min(1,u*440)*Math.exp(-u*1.7/step);
      }
      v.setInt16(44+i*2,sample*level*(cue==="page"?48:83)*Math.min(1,(frames-i)/260),true);
      continue;
    }
    if(cue==="legend") {
      const t=i/rate;
      let sample=0;
      for(const [j,f] of [392,493.88,659.25,987.77,783.99,1174.66,1567.98].entries()) {
        const u=t-.098*j;
        if(u<0)break;
        const ring=Math.min(1,u*140)*Math.exp(-u*(j<4?7:4.5));
        sample+=ring*(Math.sin(6.283185*f*u)+.3*Math.sin(12.63*f*u));
      }
      v.setInt16(44+i*2,level*67*sample*Math.min(1,(frames-i)/800),true);
      continue;
    }
    // Five gated notes, with a soft triangle under the square pulse.
    if(cue==="message") {
      const t=i/rate, j=Math.min(4,Math.floor(t/0.058)), u=t-j*0.058;
      const phase=u*[587.33,739.99,659.25,987.77,880][j];
      const env=Math.min(1,u*350,Math.max(0,((j===4?0.188:0.055)-u)*150))*Math.exp(-u*10);
      const pulse=(phase%1<0.375?1.25:-0.75);
      const triangle=4*Math.abs((phase/2)%1-0.5)-1;
      v.setInt16(44+i*2,level*105*env*(0.62*pulse+0.38*triangle),true);
      continue;
    }
    const t = i / rate, j = Math.min(3, Math.floor(t / 0.085));
    const u = t - 0.085 * j, f = [523.25, 784, 659.25, 1174.66][j];
    const env = Math.min(1, u * 200) * Math.exp(-u * (j === 3 ? 12 : 36));
    const voice = 4 * Math.abs((u * f) % 1 - 0.5) - 1;
    const pulse = (u * f * 0.5) % 1 < 0.5 ? 1 : -1;
    v.setInt16(44 + i * 2, level * 124 * env * (voice + 0.26 * pulse), true);
  }
  return bytes;
}
