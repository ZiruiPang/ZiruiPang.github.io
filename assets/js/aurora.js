// A folded curtain of light. The homepage scheduler owns visibility and the pause state.
(() => {
  "use strict";
  const canvas=document.getElementById("aurora");
  const gl=canvas.getContext("webgl",{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:"low-power"});
  if(!gl){
    canvas.classList.add("haze");
    return;
  }
  const vertex=`
    attribute vec2 point;
    varying vec2 uv;
    void main(){
      gl_Position=vec4(point,0.,1.);
      uv=vec2(.5+.5*point.x,.5-.5*point.y);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform float time;
    uniform vec2 mouse;
    uniform float day;
    float hash(float p) {
      return fract(sin(mod(p,217.0)*137.249)*15842.9);
    }
    float noise(float x) {
      float i=floor(x),f=fract(x);
      return mix(hash(i),hash(i+1.),f*f*(3.-2.*f));
    }
    void main(){
      vec2 p=uv + mouse*vec2(.034,.018);
      float t=time*.26;
      vec3 light=vec3(0.);
      for(int i=0;i<10;i++){
        float q=float(i)*.1;
        float s=p.x+q*.09+.035*sin(6.*p.x+t*1.4+1.6*q);
        float band=.24+.14*sin(5.5*s-1.5+t*.5)+.052*sin(19.*s-t+.74*q)
          +.018*cos(30.*s+2.*t+2.*q)+.17*q;
        float y=band-p.y;
        float strength=exp(-max(0.,y)*7.)*smoothstep(-.042,.016,y);
        float column=s*67.+4.*sin(s*18.+t*1.9)+4.*y;
        float rays=.29+.6*noise(column+t)+.25*noise(column*3.-t*3.)+.25*noise(8.*column);
        vec3 hue=mix(vec3(.07,.99,.81),vec3(.31,.19,.96),smoothstep(0.,.24,y+q*.063));
        hue=mix(hue,vec3(.42,.20,.67),day);
        light+=hue*rays*strength*(.044+.062*sin(3.14159*q));
      }
      light*=smoothstep(.19,.58,p.x)*(.65+.35*sin(p.x*12.-t))*(1.-smoothstep(.46,.67,p.y));
      float opacity=min(.68,max(max(light.g,light.b),light.r));
      gl_FragColor=vec4(min(light,vec3(opacity)),opacity);
    }`;
  function setup(){
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
        canvas.classList.add("haze");return;
      }
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){canvas.classList.add("haze");return}
    gl.useProgram(program);
    const point=gl.getAttribLocation(program,"point");
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    const time=gl.getUniformLocation(program,"time"),pointer=gl.getUniformLocation(program,"mouse"),day=gl.getUniformLocation(program,"day");
    let prev=-1,mode;
    window.paintAurora=(t,x,y)=>{
      const light=document.documentElement.dataset.theme==="light";
      if(t-prev<.05 && light===mode)return;
      mode=light;prev=t;
      gl.uniform1f(time,t);gl.uniform2f(pointer,x,y);gl.uniform1f(day,light?1:0);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
    function fit(){
      const scale=Math.min(.7,1024/canvas.clientWidth);
      canvas.width=Math.round(canvas.clientWidth*scale);
      canvas.height=Math.round(canvas.clientHeight*scale);
      gl.viewport(0,0,canvas.width,canvas.height);
      const t=Math.max(0,prev);
      prev=-1;window.paintAurora(t,0,0);
    }
    fit();
    return new ResizeObserver(fit);
  }
  let observer=setup();
  observer?.observe(canvas);
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();observer?.disconnect();window.paintAurora=null;canvas.classList.add("haze")});
  canvas.addEventListener("webglcontextrestored",()=>{canvas.classList.remove("haze");observer=setup();observer?.observe(canvas)});
})();
