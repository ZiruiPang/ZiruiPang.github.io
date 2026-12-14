(() => {
  const button=document.querySelector(".sound-switch");
  const label=button.querySelector(".sound-label");
  const keys=document.querySelector(".keyboard");
  const zh=document.documentElement.lang==="zh-CN";
  const Context=window.AudioContext || window.webkitAudioContext;
  if(!Context){button.hidden=true;return}
  const sheet=document.getElementById("piano-score");
  const score=JSON.parse(sheet.textContent);
  const buffers=new Map();
  // MIDI tracks are right and left hand, including notes where the hands cross.
  const handGain=[1.18,.76];
  let audio, master, bus, running=false, timer, index, cycleStart;
  const cache=new Map(), flashes=new Map(), held=new Map();
  const cue=label.textContent;

  function unlock(){
    if(!audio){
      audio=new Context();
      master=audio.createGain();
      master.gain.value=.84;
      const compressor=audio.createDynamicsCompressor();
      compressor.threshold.value=-14;
      master.connect(compressor).connect(audio.destination);
      document.dispatchEvent(new CustomEvent("pianooutput",{detail:compressor}));
    }
    if(audio.state==="suspended")audio.resume();
  }
  // Yamaha C5 samples at minor thirds. Each key shifts by at most one semitone.
  const root=midi=>Math.round(midi/3)*3;
  function prepare(base){
    if(cache.has(base))return cache.get(base);
    const name=["C","Ds","Fs","A"][base%12/3]+(Math.floor(base/12)-1);
    const task=fetch(sheet.dataset.samples+name+".mp3").then(async response=>{
      if(!response.ok)throw new Error("Piano sample unavailable: "+name);
      const raw=await audio.decodeAudioData(await response.arrayBuffer());
      // Keep enough decay for the longest bass chord, including pitch shift.
      const size=Math.min(raw.length,Math.ceil(4.6*raw.sampleRate));
      const clip=audio.createBuffer(raw.numberOfChannels,size,raw.sampleRate);
      for(let ch=0;ch<raw.numberOfChannels;ch++){
        clip.getChannelData(ch).set(raw.getChannelData(ch).subarray(0,size));
      }
      buffers.set(base,clip);
    }).catch(error=>{
      cache.delete(base);
      throw error;
    });
    cache.set(base,task);
    return task;
  }
  async function playKey(midi){
    unlock();
    show(midi);
    try{
      await prepare(root(midi));
      if(!document.hidden)note(midi,.88,audio.currentTime,false,1.35);
    }catch(error){console.warn(error)}
  }
  function show(midi,duration=380){
    document.dispatchEvent(new Event("pianonote"));
    if(!keys)return;
    const key=keys.querySelector('[data-note="'+midi+'"]');
    if(!key)return;
    key.classList.add("struck");
    clearTimeout(flashes.get(key));
    flashes.set(key,setTimeout(()=>{
      key.classList.remove("struck");
      flashes.delete(key);
    },duration));
  }
  function note(midi,velocity,at,auto=false,duration=0,offset=0){
    const source=audio.createBufferSource(),gain=audio.createGain();
    const base=root(midi), rate=2**((midi-base)/12);
    source.buffer=buffers.get(base);
    source.playbackRate.value=rate;
    source.connect(gain).connect(auto?bus:master);
    gain.gain.setValueAtTime(velocity,at);
    // Let the treble ring between attacks, with a shorter bass release.
    const release=auto?(midi>=80 ? .16 : .11):.24;
    gain.gain.setTargetAtTime(0,at+duration,release);
    source.start(at,offset*rate);
    source.stop(at+duration+release*7);
  }
  // Events use [onset relative to the excerpt in ms, MIDI key, velocity, length in ms, hand].
  function schedule(){
    if(!running)return;
    const now=audio.currentTime;
    while(index<score.notes.length){
      const onset=score.notes[index][0];
      const when=cycleStart+onset/1000;
      if(when>now+.20)break;
      const at=Math.max(when,now);
      const chord=[], target=bus;
      do{
        const [start,midi,velocity,length,hand]=score.notes[index++];
        const duration=cycleStart+(start+length)/1000-at;
        const offset=at-cycleStart-start/1000;
        if(duration>.015){
          note(midi,handGain[hand]*velocity/96,at,true,duration,Math.max(0,offset));
          chord.push([midi,duration*1000]);
        }
      }while(index<score.notes.length && score.notes[index][0]===onset);
      // Paint all notes in one chord within the same frame.
      setTimeout(()=>{
        if(target===bus && running)for(const [pitch,ms] of chord)show(pitch,ms);
      },Math.max(0,(at-audio.currentTime)*1000));
    }
    // Let the last chord decay instead of jumping back into the opening arpeggio.
    if(now>=cycleStart+score.durationMs/1000+.7)return stop();
    timer=setTimeout(schedule,60);
  }
  function stop(){
    running=false;
    clearTimeout(timer);
    for(const [key,id] of flashes){
      clearTimeout(id);
      key.classList.remove("struck");
    }
    flashes.clear();
    const old=bus;
    bus=null;
    old.gain.setTargetAtTime(0,audio.currentTime,.065);
    setTimeout(()=>old.disconnect(),430);
    button.setAttribute("aria-pressed","false");
    label.textContent=cue;
  }
  async function toggle(){
    if(running)return stop();
    unlock();
    running=true;
    const target=bus=audio.createGain();
    target.connect(master);
    button.setAttribute("aria-pressed","true");
    label.textContent=zh?"加载中…":"Loading…";
    try{
      const pitches=new Set(score.notes.map(([,midi])=>root(midi)));
      await Promise.all([...pitches].map(prepare));
    }catch(error){
      if(target!==bus)return;
      console.warn(error);
      stop();
      label.textContent=zh?"重新加载":"Retry";
      return;
    }
    if(target!==bus)return;
    label.textContent=zh?"停止示范":"Stop demo";
    index=0;
    cycleStart=audio.currentTime+.06;
    schedule();
  }
  button.addEventListener("click",toggle);
  document.addEventListener("visibilitychange",()=>{if(document.hidden && running)stop()});
  if(!keys)return;
  keys.parentElement.hidden=false;
  const letters="awsedftgyhujkolp;".split("");
  const names=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
  // C2–C7 spans 36 white keys, with letter shortcuts starting at G3.
  let whites=0;
  for(let midi=36;midi<=96;midi++){
    const i=midi-55;
    const key=document.createElement("button");
    const name=names[midi%12]+(Math.floor(midi/12)-1);
    key.dataset.note=midi;
    key.setAttribute("aria-label",name);
    key.title=name;
    key.className=name.includes("♯")?"black":"white";
    if(key.className==="black"){
      key.style.setProperty("--left",whites/36*100+"%");
    }else{
      whites++;
    }
    key.textContent=(letters[i]||"").toUpperCase();
    key.onclick=e=>{if(!e.detail)playKey(midi)};
    keys.append(key);
  }
  function playAt(e){
    const key=document.elementFromPoint(e.clientX,e.clientY)?.closest(".keyboard button");
    if(!key || held.get(e.pointerId)===key)return;
    held.set(e.pointerId,key);
    playKey(+key.dataset.note);
  }
  keys.onpointerdown=e=>{keys.setPointerCapture(e.pointerId);playAt(e)};
  keys.onpointermove=e=>{if(held.has(e.pointerId))playAt(e)};
  keys.onlostpointercapture=e=>held.delete(e.pointerId);
  document.addEventListener("keydown",e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.repeat||document.querySelector("dialog[open]"))return;
    const index=letters.indexOf(e.key.toLowerCase());
    if(index<0)return;
    playKey(index+55);
  });
})();
