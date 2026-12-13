(() => {
  "use strict";
  const root=document.documentElement;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const calm=()=>root.classList.contains("still")||reduced.matches;
  const ease="cubic-bezier(.2,.77,.22,1)";
  const header=document.querySelector(".masthead");
  const nav=document.querySelector("#navigation");
  const current=nav.querySelector("[aria-current]");
  const progress=header.querySelector(".read-progress");
  const trace=link=>{
    if (!link) return;
    nav.style.setProperty("--start",link.offsetLeft+"px");
    nav.style.setProperty("--length",link.offsetWidth+"px");
  };
  trace(current);
  new ResizeObserver(()=>trace(current)).observe(nav);
  for(const link of nav.querySelectorAll("a")){
    link.addEventListener("pointerenter",()=>trace(link));
    link.addEventListener("focus",()=>trace(link));
  }
  nav.addEventListener("pointerleave",()=>trace(current));
  nav.addEventListener("focusout",()=>trace(current));
  function read(){
    header.classList.toggle("docked",scrollY>8);
    const total=root.scrollHeight-innerHeight;
    progress.style.setProperty("--read",total>0 ? Math.min(1,Math.max(0,scrollY/total)) : 0);
  }
  read();
  addEventListener("scroll",read,{passive:true});
  new ResizeObserver(read).observe(document.body);
  addEventListener("pageshow",()=>{
    try{
      root.classList.toggle("still",reduced.matches||localStorage.getItem("zp-motion")==="off");
      const mode=localStorage.getItem("zp-theme") || "dark";
      if(root.dataset.theme!==mode){
        root.dataset.theme=mode;
        document.getElementById("theme").setAttribute("aria-pressed",mode==="dark");
        document.dispatchEvent(new Event("palettechange"));
      }
    }catch{}
    trace(current);read();
  });
  // Use the same origin rectangle in both directions without intercepting native dialog focus.
  const fromBox=(dialog,box)=>{
    const a=box.getBoundingClientRect(), b=dialog.getBoundingClientRect();
    const x=a.x-b.x+(a.width-b.width)/2, y=a.y-b.y+(a.height-b.height)/2;
    const scale=Math.max(.13,Math.min(.88,a.width/b.width,a.height/b.height));
    return {transform:"translate("+x+"px,"+y+"px) scale("+scale+")",opacity:.18};
  };
  const full={transform:"none",opacity:1};
  window.expandFrom=(dialog,box)=>{
    if(calm()||!box)return;
    dialog.animate([fromBox(dialog,box),full],{duration:450,easing:ease});
  };
  window.collapseInto=(dialog,box)=>{
    if(!dialog.open || dialog.dataset.closing)return;
    if(calm()||!box){dialog.close();return}
    dialog.dataset.closing="1";
    const a=dialog.animate([full,fromBox(dialog,box)],{duration:245,easing:"cubic-bezier(.5,.06,.7,.35)"});
    a.finished.catch(()=>{}).then(()=>{delete dialog.dataset.closing;dialog.close()});
  };

  // Let the theme radiate from the actual switch, whether clicked or focused by keyboard.
  let ongoing;
  window.relight=(button,apply)=>{
    if(calm()||!document.startViewTransition){apply();return}
    ongoing?.skipTransition();
    const box=button.getBoundingClientRect();
    const x=box.x+box.width/2, y=box.y+box.height/2;
    const radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
    root.style.setProperty("--sun-x",x+"px");
    root.style.setProperty("--sun-y",y+"px");
    root.style.setProperty("--radius",Math.ceil(radius)+"px");
    root.classList.add("changing-light");
    const transition=document.startViewTransition(apply);
    ongoing=transition;
    transition.finished.catch(()=>{}).then(()=>{
      if(transition===ongoing){
        root.classList.remove("changing-light");
        ongoing=null;
      }
    });
  };

  for(const el of document.querySelectorAll(".model")){
    el.addEventListener("pointermove",e=>{
      if(calm()||e.pointerType!=="mouse")return;
      const rect=el.getBoundingClientRect();
      const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
      el.style.setProperty("--rx",((.5-y)*11)+"deg");
      el.style.setProperty("--ry",((x-.5)*13)+"deg");
      el.style.setProperty("--spot-x",x*100+"%");
      el.style.setProperty("--spot-y",y*100+"%");
    });
  }
  const entries=new IntersectionObserver(changes=>{
    let count=0;
    for(const item of changes){
      if(!item.isIntersecting)continue;
      if(item.boundingClientRect.top>0 && !calm() && !root.dataset.route){
        item.target.style.setProperty("--stagger",Math.min(count++,4)*63+"ms");
        item.target.classList.add("arrived");
      }
      entries.unobserve(item.target);
    }
  });
  document.querySelectorAll(".inner .paper-box,.cv-section,.inner table tbody,.inner>ul,.instrument,.music-group-photo,.topics>div").forEach(e=>entries.observe(e));

  // A luminous line drawing varies by section. Music responds to played notes.
  const canvas=document.querySelector(".signal canvas");
  if(!canvas)return;
  const ctx=canvas.getContext("2d");
  const mode=[...nav.querySelectorAll("a")].indexOf(current);
  let w,h,phase=0,frameId=0,last=0,isVisible=false,pulse=0;
  const {sin,cos,PI}=Math;
  function draw(){
    ctx.clearRect(0,0,w,h);
    const dark=root.dataset.theme==="dark";
    const ink=dark?["#689dff","#65ece7","#ccaaff"]:["#4f83da","#189889","#884ccc"];
    const gradient=ctx.createLinearGradient(0,0,w,0);
    gradient.addColorStop(0,ink[0]);gradient.addColorStop(.48,ink[2]);gradient.addColorStop(1,ink[1]);
    const mobile=w<760;
    const start=mobile ? .35 : .38, length=w*(1-start);
    const center=mobile?h*.6:172;
    ctx.strokeStyle=gradient;
    ctx.lineWidth=1;
    const t=phase;
    const point=(u,v)=>{
      const r=u*PI*2;
      const spread=mobile ? .55 : 1;
      let y=0;
      switch(mode){
        case 1: y=50*sin(6*u+t+2.6*v)+24*cos(11*u-t*.45+v)+19*v;break;
        case 2: y=57*cos(r*1.6+v*3+t)+21*sin(r*.75-t*.64);break;
        case 3: y=45*sin(8*u+v*3+t)*sin(3.4*u-t*.36)+36*v;break;
        case 4: y=35*cos(4*u+v*2+t)+34*sin(10*u+v*3-.5*t);break;
        case 5: y=(48+25*pulse)*sin(13*u+v*1.8+t*2)*sin(6*u+v+t*.45)+v*22;break;
        default:y=51*cos(6*u+t+v*2)+29*v;
      }
      return [w*start+length*u,center+spread*y];
    };
    for(let j=0;j<32;j++){
      const v=j/31;
      ctx.globalAlpha=.1+.31*sin(PI*v);
      ctx.beginPath();
      for(let k=0;k<=144;k++)ctx.lineTo(...point(k/144,v));
      ctx.stroke();
      if(j%6===0){
        const u=(v*3.54+.09*t+.15)%1;
        const [x,y]=point(u,v);
        ctx.fillStyle=dark?"#ffe1b6":"#145bc2";
        ctx.globalAlpha=.95;ctx.beginPath();ctx.arc(x,y,2.1,0,2*PI);ctx.fill();
        ctx.globalAlpha=.17;ctx.beginPath();ctx.arc(x,y,6,0,2*PI);ctx.fill();
      }
    }
    ctx.globalAlpha=1;
  }
  function frame(now){
    frameId=0;
    if(!isVisible||document.hidden)return;
    if(now-last>=39||calm()){
      if(!calm())phase+=Math.min(.09,(now-last)/1000)*.53;
      last=now;pulse*=.89;draw();
    }
    if(!calm())frameId=requestAnimationFrame(frame);
  }
  function wake(){if(!frameId)frameId=requestAnimationFrame(frame)}
  new IntersectionObserver(([entry])=>{isVisible=entry.isIntersecting;wake()}).observe(canvas);
  new ResizeObserver(()=>{
    w=canvas.clientWidth;h=canvas.clientHeight;
    const scale=Math.min(2,devicePixelRatio);
    canvas.width=w*scale;canvas.height=h*scale;
    ctx.setTransform(scale,0,0,scale,0,0);
    draw();
  }).observe(canvas);
  document.addEventListener("visibilitychange",wake);
  document.addEventListener("palettechange",draw);
  document.addEventListener("pianonote",()=>{if(!calm())pulse=1});
})();
