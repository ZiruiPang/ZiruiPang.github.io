(() => {
  const canvas=document.querySelector(".signal canvas");
  if(!canvas)return;
  const ctx=canvas.getContext("2d"), root=document.documentElement;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const still=()=>reduced.matches||root.classList.contains("still");
  const score=JSON.parse(document.getElementById("piano-score").textContent);
  const weight=new Float32Array(128);
  for(const [,note,velocity,length] of score.notes)weight[note]+=velocity*Math.sqrt(length);
  const peak=Math.max(...weight);
  // The resting print shows the pitch distribution of this performance.
  function imprint(pitch){
    let power=0;
    for(let note=36;note<=96;note++){
      if(!weight[note])continue;
      const delta=pitch-note;
      power+=(weight[note]/peak)**.73*(.83*Math.exp(-delta*delta/1.1)+.14*Math.exp(-delta*delta/11));
    }
    return Math.min(1,power*.86);
  }
  let w,h,columns,ink,analyser,bins,visible=false,frame=0,last=0,energy=0;
  function layout(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    const scale=Math.min(2,devicePixelRatio);
    canvas.width=w*scale;canvas.height=h*scale;
    ctx.setTransform(scale,0,0,scale,0,0);
    const dark=root.dataset.theme==="dark", mobile=w<=760;
    const x0=w*(mobile ? .45 : .39), x1=w*(mobile ? .985 : .97);
    const count=Math.round((x1-x0)/(mobile?3:4));
    ink=ctx.createLinearGradient(x0,0,x1,0);
    for(const [i,color] of (dark?["#7097ef","#b6acff","#83cdf9","#6bded9"]:["#517dc4","#7157ad","#226cac","#047368"]).entries()){
      ink.addColorStop(i/3,color);
    }
    columns=Array.from({length:count},(_,i)=>{
      const u=i/(count-1),pitch=27+80*u;
      const hz=440*2**((pitch-69)/12);
      const grain=.76+.24*Math.sin(i*38.641)**2;
      return {x:x0+u*(x1-x0),hz,rest:(.045+.92*imprint(pitch))*grain,
        edge:Math.min(1,u*8,(1-u)*9),level:0,cap:0};
    });
    draw();
  }
  function draw(){
    if(!columns)return;
    const mobile=w<=760, dark=root.dataset.theme==="dark";
    const mid=mobile?h*.59:174, amplitude=mobile?44:78;
    ctx.clearRect(0,0,w,h);
    ctx.lineCap="round";
    ctx.strokeStyle=ink;
    const live=analyser&&!still();
    if(live)analyser.getFloatFrequencyData(bins);
    let max=0;
    for(const c of columns){
      let value=0;
      if(live){
        // Interpolate log-spaced frequencies and soften the release of each partial.
        const bin=c.hz*analyser.fftSize/analyser.context.sampleRate;
        const lo=Math.floor(bin),frac=bin-lo;
        const db=Math.max(-92,bins[lo])*(1-frac)+Math.max(-92,bins[lo+1])*frac;
        value=Math.min(1,Math.max(0,(db+77)/48))**1.65;
      }
      c.level+=(value>c.level ? .58 : .135)*(value-c.level);
      max=Math.max(max,c.level);
    }
    energy+=.16*(Math.min(1,max*2.6)-energy);
    for(const c of columns){
      const height=c.edge*(c.rest*(1-.84*energy)+c.level*.95);
      const len=Math.max(.4,amplitude*height);
      const alpha=c.edge*Math.min(.97,.34+height*.66+energy*.12);
      ctx.lineWidth=mobile?1.2:1.65;
      ctx.globalAlpha=alpha;
      ctx.beginPath();ctx.moveTo(c.x,mid-1.5);ctx.lineTo(c.x,mid-len-1.5);ctx.stroke();
      ctx.globalAlpha=alpha*.54;
      ctx.beginPath();ctx.moveTo(c.x,mid+1.5);ctx.lineTo(c.x,mid+1.5+len*.78);ctx.stroke();
      c.cap=Math.max(len,c.cap-1.65);
      if(c.cap>amplitude*.36){
        ctx.fillStyle=dark?"#ffdbac":"#916634";
        ctx.globalAlpha=.78*alpha;
        ctx.fillRect(c.x-.8,mid-c.cap-6,1.6,1.6);
      }
    }
    ctx.globalAlpha=1;
  }
  function tick(now){
    frame=0;
    if(!visible||document.hidden||still()||!analyser)return;
    if(now-last>=30){last=now;draw()}
    if(energy>.002)wake();
  }
  function wake(){
    if(!frame&&visible&&!document.hidden&&!still())frame=requestAnimationFrame(tick);
  }
  document.addEventListener("pianooutput",({detail:output})=>{
    analyser=output.context.createAnalyser();
    analyser.fftSize=4096;
    analyser.smoothingTimeConstant=.62;
    bins=new Float32Array(analyser.frequencyBinCount);
    output.connect(analyser);
  });
  document.addEventListener("pianonote",()=>{energy=Math.max(energy,.025);wake()});
  new ResizeObserver(layout).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake()}).observe(canvas);
  document.addEventListener("visibilitychange",wake);
  document.addEventListener("palettechange",layout);
  reduced.addEventListener("change",()=>{energy=0;layout();wake()});
})();
