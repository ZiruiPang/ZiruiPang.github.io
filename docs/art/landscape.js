// Rebuild with "node docs/art/landscape.js" from the repository root, with Playwright + Chrome.
const { chromium } = require('playwright');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  const page = await browser.newPage();
  const layers = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const W = canvas.width = 2880, H = canvas.height = 1400;
    const ctx = canvas.getContext('2d'), result = {};
    const {max,min,sin,cos,exp,abs,floor,pow}=Math;
    let seed = 421;
    const rand=()=> ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const mix=(a,b,t)=>a+t*(b-a);
    const clamp=t=>max(0,min(1,t));
    const smooth=t=>t*t*(3-2*t);
    const values=Float32Array.from({length:65536},()=>rand()*2-1);
    const n=(x,y)=>values[(x&255)+((y&255)<<8)];
    function noise(x,y){
      const a=floor(x), b=floor(y), i=smooth(x-a), j=smooth(y-b);
      return mix(mix(n(a,b),n(a+1,b),i),mix(n(a,b+1),n(a+1,b+1),i),j);
    }
    function cloud(x,y,rough=.54,octaves=8){
      let s=0,m=1;
      for(let i=0;i<octaves;i++){
        s+=m*noise(x,y);
        const z=x*1.74-y*1.038;
        y=y*1.74+x*1.038;x=z;m*=rough;
      }
      return s;
    }
    function save(name,quality=.9) {
      result[name]=canvas.toDataURL('image/webp',quality).split(',')[1];
      ctx.clearRect(0,0,W,H);
    }
    // A dusty diagonal band of starlight over the peach horizon.
    const field=ctx.createImageData(W,H);
    for(let y=0;y<H*.85;y++)for(let x=0;x<W;x++){
      const u=x/W,v=y/H;
      const s=cloud(5*u,4*v), r=cloud(9*u+22,5*v+3,.64);
      const a=1.35*u+.75*v-1.28+.04*s;
      const galaxy=exp(-a*a*25)*max(.05,.48+.29*s+.36*r);
      const dust=galaxy*(.7+.4*noise(u*90,v*60)+.5*rand());
      const halo=exp(-((u-.75)**2*4+(v-.687)**2*8));
      const blue=clamp(.7*v+.52*halo+.06*s);
      const pink=exp(-((u-.81)**2*5+(v-.69)**2*30));
      const gold=exp(-((u-.78)**2*10+(v-.726)**2*110));
      const mist=cloud(u*4,v*54,.54,5)*pink*12;
      const grain=rand()*5-2.5;
      const i=(y*W+x)*4;
      field.data[i]=9+blue*47+pink*132+gold*95+mist+dust*42+grain;
      field.data[i+1]=17+blue*75+pink*42+gold*92+mist+dust*53+grain;
      field.data[i+2]=37+blue*123+pink*7+gold*13+mist+dust*77+grain;
      field.data[i+3]=255;
    }
    ctx.putImageData(field,0,0);
    for(let i=0;i<18000;i++){
      const x=W*rand(),y=rand()*H*.66;
      const t=1.35*x/W+.75*y/H-1.28;
      if(rand()>.22+exp(-t*t*60))continue;
      ctx.fillStyle='rgba(219,231,255,'+rand()**2*.79+')';
      const radius=rand()**3*1.35+.36;
      ctx.beginPath();ctx.arc(x,y,radius,0,6.284);ctx.fill();
    }
    save('sky',.94);
    function interpolate(anchors,x){
      let i=1;
      while(i<anchors.length-1 && x>anchors[i][0])i++;
      const [u,h]=anchors[i-1], [v,k]=anchors[i];
      return mix(h,k,(x-u)/(v-u));
    }
    const ranges=[
      [[0,.65],[.42,.72],[.5,.63],[.57,.68],[.616,.59],[.66,.645],[.704,.57],[.745,.62],[.79,.65],[.842,.57],[.86,.60],[.965,.47],[1,.55]],
      [[0,.5],[.08,.65],[.18,.58],[.41,.75],[.52,.692],[.555,.63],[.60,.56],[.613,.59],[.644,.544],[.675,.632],[.70,.68],[.75,.717],[.806,.66],[.826,.675],[.91,.545],[.926,.57],[.96,.52],[1,.594]],
      [[0,.595],[.09,.683],[.2,.65],[.35,.773],[.446,.727],[.5,.763],[.549,.657],[.567,.675],[.594,.617],[.61,.64],[.616,.62],[.677,.71],[.738,.784],[.78,.752],[.843,.682],[.862,.636],[.876,.66],[.91,.58],[.945,.506],[.959,.529],[.986,.45],[1,.494]]
    ];
    const palettes=[
      [[120,119,164],[255,213,197],[199,158,171]],
      [[69,83,137],[251,200,192],[157,139,170]],
      [[32,52,96],[172,176,211],[100,107,155]]
    ];
    // Draw nested relief contours from the ridge to the valley, using their local slope as lighting.
    ranges.forEach((points,k)=>{
      const [shadow,snow,fog]=palettes[k];
      const profile=[];
      for(let i=-500;i<W+500;i++){
        const u=i/W;
        let h=H*interpolate(points,u);
        for(let s=73;s>.6;s*=.51)h+=s*.53*noise(i/s,15*k+8);
        profile[i+500]=h;
      }
      const img=ctx.createImageData(W,H);
      for(let x=0;x<W;x++){
        const u=x/W,dir=u<.767?1:-1;
        const start=floor(profile[x+500]);
        for(let y=start;y<H*.96;y++){
          const v=y/H,d=y-start;
          const o=x+500+floor(d*.36*dir+(6+min(d,240)*.32)*cloud(x/159,y/182,.48,5));
          const h=profile[o]||start;
          const slope=dir*((profile[o+5]-profile[o-5])*.048+(profile[o+27]-profile[o-27])*.013);
          const fleck=cloud(x/13,y/18,.54,4);
          const sun=clamp(.32+slope*.7+.25*fleck);
          const cap=clamp(1.9-(y-h)/64+fleck*.7-(start/H-.51)*5);
          const f=clamp(d/260+.095*fleck);
          const light=(.22+.78*cap)*sun*(1-.83*f);
          const idx=4*(x+y*W),scatter=3*fleck+rand()*5;
          for(let j=0;j<3;j++){
            img.data[idx+j]=mix(mix(shadow[j],snow[j],light),fog[j],.84*f)+scatter;
          }
          img.data[idx+3]=255;
        }
      }
      ctx.putImageData(img,0,0);
      save('ridge-'+k);
    });
    const hills=[
      [[0,.59],[.15,.675],[.34,.72],[.47,.707],[.58,.788],[.716,.83],[.802,.74],[.9,.69],[1,.57]],
      [[0,.68],[.15,.76],[.42,.783],[.565,.728],[.621,.785],[.748,.856],[.87,.761],[.93,.71],[1,.644]],
      [[0,.6],[.09,.711],[.23,.805],[.38,.812],[.55,.89],[.697,.899],[.783,.839],[.867,.819],[.935,.766],[1,.678]]
    ];
    function pine(x,y,h) {
      const lean=(rand()-.5)*.095*h;
      ctx.beginPath();ctx.moveTo(x+lean,y-h);
      for(let side of [-1,1]){
        ctx.moveTo(x+lean,y-h);
        for(let i=2;i<42;i++){
          const a=i/42;
          const spread=h*(.04+.11*a)*(.3+rand()*.7)*(i%2?.45:1);
          ctx.lineTo(x+lean*(1-a)+side*spread,y-h*(1-a)+spread*.77);
        }
        ctx.lineTo(x,y+3);ctx.lineTo(x+lean,y-h);
      }
      ctx.fill();
    }
    hills.forEach((points,k)=>{
      const g=ctx.createLinearGradient(0,H*.6,0,H*.93);
      g.addColorStop(0,['#314475','#172a51','#0b152c'][k]);
      g.addColorStop(1,['#68729a','#354574','#080f20'][k]);
      ctx.fillStyle=g;
      for(let x=0;x<W;x++){
        const u=x/W;
        const y=H*interpolate(points,u)+cloud(u*13,6*k+2,.47,7)*34;
        ctx.fillRect(x,floor(y),1,H-y+1);
        if(k===0||rand()>.45)pine(x,y+1,(rand()**3+.25)*[14,32,36+140*abs(u-.6)**2][k]);
        if(k===2 && (u<.09||u>.885)&&rand()<.09)pine(x,y+15,rand()**1.5*180+45);
      }
      save('forest-'+k,.95);
    });
    return result;
  });
  for(const [name,value] of Object.entries(layers)) fs.writeFileSync('images/scenery/'+name+'.webp',Buffer.from(value,'base64'));
  await browser.close();
})();
