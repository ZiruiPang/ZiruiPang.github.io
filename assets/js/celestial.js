(() => {
  "use strict";
  const $ = (q, el = document) => el.querySelector(q);
  const all = q => [...document.querySelectorAll(q)];
  const root = document.documentElement;
  const zh = root.lang === "zh-CN";
  const {PI, cos, sin, exp, abs, min, max} = Math, tau = 2*PI;
  const clamp = (x,a,b) => min(b,max(a,x));
  const dark = () => root.dataset.theme === "dark";
  const still = () => root.classList.contains("still");
  const motion = $("#motion");
  function updateMotion(){
    motion.setAttribute("aria-pressed", !still());
    motion.title = still() ? (zh?"播放动画":"Play animations") : (zh?"暂停动画":"Pause animations");
  }
  updateMotion();
  motion.addEventListener("click", () => {
    root.classList.toggle("still");
    try { localStorage.setItem("zp-motion",still()?"off":"on"); } catch(e) {}
    updateMotion();
    refresh();
  });
  const fmt = new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Shanghai"});
  const tick = () => { $(".local-time time").textContent = fmt.format(new Date()); };
  tick();
  setInterval(tick,15000);

  // Render only surfaces currently on screen, in CSS pixel units.
  const visible = new Set();
  const sky = $("#stars"), scenery = $(".scenery");
  const layers = all(".panorama > :not(#aurora)");
  const canvases = all("#stars, .sculpture canvas");
  const pen = new Map(canvases.map(c => [c,c.getContext("2d")]));
  function fit(c) {
    const ratio = min(2,devicePixelRatio || 1);
    c.width = Math.round(c.clientWidth * ratio);
    c.height = Math.round(c.clientHeight * ratio);
    pen.get(c).setTransform(ratio,0,0,ratio,0,0);
  }
  let t=0, last=0, request=0, dirty=true;
  function refresh(){
    dirty=true;
    if (!request && !document.hidden) request=requestAnimationFrame(frame);
  }
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting})=>isIntersecting ? visible.add(target) : visible.delete(target));
    refresh();
  });
  const resize=new ResizeObserver(entries=>{
    entries.forEach(({target})=>fit(target));
    refresh();
  });
  canvases.forEach(c=>{resize.observe(c);observer.observe(c)});
  const entrance=new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting})=>{
      if(!isIntersecting) return;
      if(target.getBoundingClientRect().top > 0 && !root.dataset.route) target.classList.add("appear");
      entrance.unobserve(target);
    });
  });
  all(".models,.news,.selected .paper-box,.metrics").forEach(e=>entrance.observe(e));
  document.addEventListener("palettechange",refresh);
  document.addEventListener("visibilitychange",refresh);
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  preference.addEventListener("change",event=>{
    if(event.matches){root.classList.add("still");updateMotion();refresh()}
  });

  // Sky plate, slow parallax, and a short-lived trail for each meteor.
  const cursor={x:0,y:0,dx:0,dy:0};
  const stars=Array.from({length:110},()=>[Math.random(),Math.random()*.58,Math.random()*tau,Math.random()**3*1.7+.4]);
  let trails=[], next=1.3;
  // Keep a short, spatially sampled trail. It shares the sky's capped frame loop.
  const wake=[];
  function drawWake(ctx){
    while(wake.length && t-wake[0].birth>.68)wake.shift();
    ctx.save();
    ctx.lineWidth=.8;
    ctx.strokeStyle=dark()?"#afebff":"#2450b7";
    ctx.fillStyle=dark()?"#fff4c9":"#4279cc";
    wake.forEach(({x,y,birth},i)=>{
      const age=(t-birth)/.68;
      const prev=wake[i-1];
      if(prev && Math.hypot(x-prev.x,y-prev.y)<100){
        ctx.globalAlpha=(1-age)*.65;
        ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(x,y);ctx.stroke();
      }
      ctx.globalAlpha=(1-age)*.9;
      const r=(1-age)*(i%3===0?2.1:1.15);
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
      if(i%3===0){
        ctx.globalAlpha*=.15;
        ctx.beginPath();ctx.arc(x,y,r*3,0,tau);ctx.fill();
      }
    });
    ctx.restore();
  }
  document.addEventListener("pointermove",e=>{
    if(e.pointerType==="touch" || still() || !visible.has(sky)) return;
    const r=sky.getBoundingClientRect();
    const x=e.clientX-r.left, y=e.clientY-r.top, prev=wake[wake.length-1];
    if(y<r.height*.65 && !e.target.closest("nav,a,button") && (!prev || Math.hypot(x-prev.x,y-prev.y)>17)){
      wake.push({x,y,birth:t});
      if(wake.length>22)wake.shift();
    }
    cursor.dx=e.clientX/innerWidth-.5;
    cursor.dy=e.clientY/innerHeight-.5;
  },{passive:true});
  document.addEventListener("pointerdown",e=>{
    if(!visible.has(sky)||still()||e.target.closest("a,button,nav,dialog"))return;
    const r=sky.getBoundingClientRect();
    if(e.clientY-r.top<.7*r.height) {
      trails.push([t,e.clientX-r.left+100,e.clientY-r.top-48]);
      trails=trails.slice(-7);
    }
  });
  function skyFrame() {
    const ctx=pen.get(sky), w=sky.clientWidth,h=sky.clientHeight;
    cursor.x+=(cursor.dx-cursor.x)*.065;
    cursor.y+=(cursor.dy-cursor.y)*.065;
    if(!still()){
      const progress=clamp(scrollY/scenery.offsetHeight,0,1);
      layers.forEach((el,i)=>{
        const x=cursor.x*(i-2)*5;
        const y=cursor.y*(i-2)*2.6+progress*(7-i)*1.14;
        el.style.transform="translate3d("+x.toFixed(2)+"px,"+y.toFixed(2)+"px,0)";
      });
    }
    window.paintAurora?.(t,cursor.x,cursor.y);
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle=dark()?"#fff1d4":"#fff";
    stars.forEach(([x,y,phase,size])=>{
      const a=.52+.48*sin(phase+t*(.53+size*.42));
      const r=size*(.45+a*.6);
      x*=w;y*=h;
      ctx.globalAlpha=a*.88;
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
      if(r>1.35 && y>75){
        ctx.beginPath();
        ctx.moveTo(x-r*3,y);ctx.quadraticCurveTo(x,y-r*.42,x,y-r*4);
        ctx.quadraticCurveTo(x+r*.34,y,x+r*3,y);ctx.quadraticCurveTo(x,y+r*.45,x,y+r*4);
        ctx.quadraticCurveTo(x-r*.4,y,x-r*3,y);ctx.fill();
      }
    });
    if(t>=next){
      trails.push([t,(.45+Math.random()*.54)*w,(.04+Math.random()*.17)*h]);
      next=t+3.8+Math.random()*4;
    }
    trails=trails.filter(([start])=>t-start<1.5);
    for(const [start,x,y] of trails){
      const a=(t-start)/1.5,u=x-a*397,v=y+a*185;
      const g=ctx.createLinearGradient(u,v,u+158,v-74);
      g.addColorStop(0,"#fffaef");g.addColorStop(.25,"#c2dfff99");g.addColorStop(1,"#b0d2ff00");
      ctx.globalAlpha=sin(PI*a);ctx.strokeStyle=g;ctx.lineWidth=1.4;
      ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(u+158,v-74);ctx.stroke();
      ctx.beginPath();ctx.arc(u,v,1.7,0,tau);ctx.fill();
    }
    ctx.globalAlpha=1;
    if(!still())drawWake(ctx);
  }

  // Each sculpture is a parametric 3D surface with independently adjustable rotation.
  const lab=$(".lab"), viewport=$(".viewport"), range=$("input",lab);
  const names=zh?["粒子散开程度","曲面起伏","关节展开角度"]:["Particle dispersion","Terrain height","Joint extension"];
  const models=all(".model").map((box,i)=>{
    const c=$("canvas",box),m={box,c,i,yaw:0,pitch:0,amount:.5,hover:0,aim:0};
    $(".magnify",box).addEventListener("click",()=>openModel(i));
    box.addEventListener("pointermove",e=>{
      if(still())return;
      const rect=box.getBoundingClientRect();
      m.aim=(e.clientX-rect.left)/rect.width-.5;
    });
    box.addEventListener("pointerleave",()=>{m.aim=0});
    return m;
  });
  let active=null,drag=null;
  function restore(){
    if(!active)return;
    $(".sculpture",active.box).append(active.c);
    active.c.removeAttribute("tabindex");
    active.c.setAttribute("aria-hidden","true");
    active=null;
    drag=null;
    refresh();
  }
  function openModel(i){
    restore();
    active=models[i];
    lab.dataset.model=i;
    const title=$("h3",active.box).textContent;
    lab.setAttribute("aria-label",title);
    $("h3",lab).textContent=title;
    $("label span",lab).textContent=names[i];
    range.value=active.amount*100;
    active.c.removeAttribute("aria-hidden");
    active.c.setAttribute("aria-label",title+" · "+$(".hint",lab).textContent);
    active.c.tabIndex=0;
    viewport.append(active.c);
    if(!lab.open) {
      lab.showModal();
      window.expandFrom(lab, active.box);
    } else if(!still()) {
      viewport.animate([{opacity:.3, transform:"scale(.74) rotate(-6deg)"},{opacity:1,transform:"none"}],{duration:420,easing:"cubic-bezier(.16,.8,.3,1)"});
    }
    active.c.focus({preventScroll:true});
    fit(active.c);
    refresh();
  }
  lab.addEventListener("close",restore);
  lab.addEventListener("click", e => {
    if(e.target!==lab)return;
    const rect=lab.getBoundingClientRect();
    if(e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) collapse();
  });
  const collapse = () => window.collapseInto(lab,active?.box);
  lab.addEventListener("cancel",e=>{e.preventDefault();collapse()});
  $(".dismiss",lab).onclick=collapse;
  $(".prev",lab).onclick=()=>openModel((active.i+2)%3);
  $(".next",lab).onclick=()=>openModel((active.i+1)%3);
  range.oninput=()=>{active.amount=range.value/100;refresh()};
  viewport.onpointerdown=e=>{viewport.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY}};
  viewport.onlostpointercapture=()=>{drag=null};
  viewport.onpointermove=e=>{
    if(!drag||!active)return;
    active.yaw+=(e.clientX-drag.x)*.013;
    active.pitch=clamp(active.pitch+(e.clientY-drag.y)*.013,-1.7,1.7);
    drag={x:e.clientX,y:e.clientY};
    refresh();
  };
  viewport.onkeydown=e=>{
    if(!e.key.startsWith("Arrow"))return;
    e.preventDefault();
    active.yaw+=e.key==="ArrowLeft"?-.22:e.key==="ArrowRight" ? .22 : 0;
    active.pitch+=e.key==="ArrowUp"?-.22:e.key==="ArrowDown" ? .22 : 0;
    refresh();
  };

  function sculpture(m) {
    const {c,i,amount}=m, ctx=pen.get(c), w=c.clientWidth,h=c.clientHeight;
    if(!w||!h)return;
    ctx.clearRect(0,0,w,h);
    const large=active===m;
    const size=min(h*.43,w*.335) * (large ? [ .83, .79, 1 ][i] : 1);
    m.hover+=(m.aim-m.hover)*.09;
    const yaw=m.yaw+m.hover*.94+[.24+t*.15,-.66+.26*sin(t*.5),.57+t*.22][i];
    const pitch=m.pitch+[-.43+.16*sin(t*.63),-.49,-.4+.14*cos(t*.4)][i];
    const sy=sin(yaw),cy=cos(yaw),sx=sin(pitch),cx=cos(pitch);
    const rgb=(dark()?["112,206,255","195,166,255","96,245,209"]:["16,104,180","102,58,179","0,124,119"])[i];
    const tint="rgb("+rgb+")";
    ctx.lineJoin="round";ctx.lineCap="round";ctx.lineWidth=large?1.15:.85;
    ctx.strokeStyle=tint;ctx.fillStyle=tint;
    function project(x,y,z){
      const u=x*cy-z*sy,d=z*cy+x*sy,v=y*cx-d*sx,depth=d*cx+y*sx;
      const scale=size/(1+depth*.115);
      return [w*.5+u*scale,h*.53+v*scale,depth];
    }
    function line(points,a,close=false){
      ctx.globalAlpha=clamp(a,0,1);ctx.beginPath();
      for(const point of points)ctx.lineTo(point[0],point[1]);
      if(close)ctx.closePath();
      ctx.stroke();
    }
    function dot(p,r,a=1){
      ctx.globalAlpha=clamp(a,0,1);ctx.beginPath();ctx.arc(p[0],p[1],r,0,tau);ctx.fill();
    }
    function node(point,r){
      dot(point,r*3,.1);dot(point,r*1.75,.35);dot(point,r,.98);
      if(dark()){ctx.fillStyle="#fff";dot(point,r*.55);ctx.fillStyle=tint}
    }
    const scale=large?1.65:1;
    if(i===0){
      // A toroidal memory surface opens into a free particle cloud.
      const n=76,rows=32, grid=[];
      for(let j=0;j<n;j++){
        const u=tau*j/n;
        const gap=amount*max(0,cos(u-.61*t))**5;
        const points=[];
        for(let k=0;k<rows;k++){
          const v=tau*k/rows+u*.88+t*.23;
          const tube=.33+.057*sin(3*u+t);
          const r=.785+tube*cos(v);
          const p=project(r*cos(u)+gap*sin(182*j+k*24),tube*sin(v)+.27*sin(2*u+.7)+gap*cos(j*18+k*71),r*sin(u)+gap*sin(k*117+j));
          points.push(p);
          dot(p,scale*max(.64,1.02-p[2]*.4),.7-p[2]*.38);
        }
        if(j%2===0)line(points,.35-gap*1.65,true);
        grid.push(points);
      }
      for(let k=0;k<rows;k+=3){
        let segment=[];
        for(let j=0;j<n;j++){
          if(amount*max(0,cos(tau*j/n-.61*t))**5>.05){line(segment,.29);segment=[]}
          else segment.push(grid[j][k]);
        }
        line(segment,.29);
      }
      for(let j=0;j<6;j++)node(grid[(j*13+3)%n][j*5],1.6*scale);
    } else if(i===1){
      // An animated path crosses a synthetic reward landscape.
      function surface(x,z){
        const y=(.22-.97*exp(-((x+.43)**2+(z-.23)**2)*3.4)-.73*exp(-((x-.6)**2+(z+.51)**2)*5)+.09*sin(5*x+t+z))*(.48+.95*amount);
        return project(x,y,z);
      }
      const grid=[];
      for(let j=0;j<=24;j++){
        const row=[];
        for(let k=0;k<=24;k++)row.push(surface(j/11-1.09,k/11-1.09));
        grid.push(row);line(row,.54);
      }
      for(let k=0;k<=24;k++)line(grid.map(row=>row[k]),.46);
      const path=[];
      for(let k=0;k<=96;k++){
        const x=k/48-1;
        path.push(surface(x,.46*sin(3.7*x)-.22*x));
      }
      ctx.strokeStyle=dark()?"#fff2d0":"#ab5018";ctx.lineWidth=1.65*scale;
      line(path,1);ctx.fillStyle=ctx.strokeStyle;
      for(let k=0;k<=96;k+=16)node(path[k],1.9*scale);
      node(path[Math.floor(t*19)%97],3.3*scale);
    } else {
      // Three coupled gimbals around an articulated, rotating coordinate frame.
      const radius=[1.05,.82,.6];
      for(let j=0;j<3;j++){
        const angle=.52+j*(.48+amount*1.87)+sin(t*.6+j)*.28;
        for(let k=-2;k<=2;k++){
          const loop=[];
          for(let q=0;q<100;q++){
            const u=tau*q/100,r=radius[j]+k*.016;
            loop.push(project(r*cos(u),r*sin(u)*cos(angle)+.02*k,r*sin(u)*sin(angle)));
          }
          line(loop,k===0?.96:.34,true);
          if(!k){
            const q=Math.floor(t*10+33*j)%100;
            node(loop[q],3*scale);node(loop[(q+50)%100],2.4*scale);
          }
        }
      }
      const points=[];
      for(let k=0;k<8;k++)points.push(project(k&1 ? .25 : -.25, k&2 ? .25 : -.25, k&4 ? .25 : -.25));
      for(let k=0;k<8;k++){
        node(points[k],1.9*scale);
        for(const b of [1,2,4])if(!(k&b))line([points[k],points[k|b]],.83);
      }
    }
    ctx.globalAlpha=1;
  }

  function frame(now){
    request=0;
    if(document.hidden)return;
    const dt=min(.06,(now-last)/1000);
    if(dirty||(!still() && dt>=.029)){
      if(!still())t+=dt;
      last=now;
      if(!lab.open && visible.has(sky))skyFrame();
      for(const m of models){
        if(lab.open ? active===m : visible.has(m.c))sculpture(m);
      }
      dirty=false;
    }
    if(!still() && (lab.open || visible.size))request=requestAnimationFrame(frame);
  }
  refresh();
})();
