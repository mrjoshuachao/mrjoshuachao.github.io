// Tiny dry taps on paper, brighter and slightly longer on the table.
// Precompute a few material resonances and equalize their energy, so crossing
// the edge of the book cannot turn a faint rebound into a loud hit.
function makeContacts(ctx,output) {
  const rate=ctx.sampleRate
  function tap(paper,n) {
    const wave=new Float32Array(Math.ceil(rate*(paper?.014:.021)))
    const hz=(paper?1210:1970)*(1+n*.086)
    const decay=paper?.0024:.0036
    let energy=0
    for(let i=0;i<wave.length;i++){
      const t=i/rate, phase=2*Math.PI*hz*t
      const grain=(Math.random()*2-1)*Math.exp(-1400*t)
      const env=Math.min(1,t*4300)*Math.exp(-t/decay)
      const value=env*(Math.sin(phase)+.42*Math.sin(phase*1.71)+grain)
      wave[i]=value
      energy+=value*value
    }
    const scale=Math.sqrt(rate*2.3e-7/energy)
    for(let i=0;i<wave.length;i++)wave[i]*=scale
    return wave
  }
  const paper=[],table=[]
  for(let i=0;i<5;i++){
    paper.push(tap(true,i))
    table.push(tap(false,i))
  }
  // Hundreds of simultaneous sparks share a single short voice per frame.
  // Keep the sub-frame offsets, including two hits by the same spark.
  return (hits,at)=>{
    const mix=ctx.createBuffer(1,Math.ceil(rate*.040),rate)
    const pcm=mix.getChannelData(0)
    for(const hit of hits){
      const wave=(hit.paper?paper:table)[hit.tone]
      const start=Math.round(rate*hit.at)
      for(let i=0;i<wave.length;i++)pcm[start+i]+=wave[i]*hit.gain
    }
    // Bound rare coincident impacts without making sparse hits louder.
    for(let i=0;i<pcm.length;i++)pcm[i]=Math.max(-.085,Math.min(.085,pcm[i]))
    const src=ctx.createBufferSource()
    src.buffer=mix
    src.connect(output)
    src.start(at)
  }
}

// Live rotor Foley. Filtered air, a resonant bearing and fine hot crackles
// follow the actual angular velocity; no music, microphone or network files.
export function createSpinSound(button,canvas) {
  const Context=window.AudioContext||window.webkitAudioContext
  const pref='ace-ar-sound'
  let enabled=true, audio, voice, audible=false, idle, watchdog, last=-1, tail=0
  try {enabled=localStorage.getItem(pref)!=='off'} catch {}
  function indicate(){
    button.setAttribute('aria-pressed',String(enabled))
    button.title=enabled?'關閉音效':'開啟音效'
    button.querySelector('use').setAttribute('href',enabled?'#volume':'#muted')
  }
  function make(ctx){
    const master=ctx.createGain()
    master.gain.value=0
    const output=ctx.createGain()
    master.connect(output).connect(ctx.destination)
    const contacts=makeContacts(ctx,output)
    const rate=ctx.sampleRate
    // One seamless stochastic air bed. Peaky, short transients in a second
    // buffer give the fireworks texture without one AudioNode per particle.
    function texture(sparks){
      const src=ctx.createBufferSource()
      const buffer=ctx.createBuffer(1,Math.ceil(rate*2.7),rate)
      const data=buffer.getChannelData(0)
      const decay=Math.exp(-1/(rate*.003))
      let edge=0
      for(let i=0;i<data.length;i++){
        if(sparks && Math.random()<65/rate)edge=.25+.75*Math.random()
        data[i]=(Math.random()*2-1)*(sparks?edge:1)
        edge*=decay
      }
      src.buffer=buffer
      src.loop=true
      src.start()
      return src
    }
    function band(source,hz,q,level){
      const shape=ctx.createBiquadFilter(),volume=ctx.createGain()
      shape.type='bandpass'
      shape.frequency.value=hz
      shape.Q.value=q
      volume.gain.value=level
      source.connect(shape).connect(volume).connect(master)
      return {hz:shape.frequency,volume:volume.gain}
    }
    const air=texture(false)
    const rush=band(air,430,.84,.34),bearing=band(air,155,5,.72)
    const fire=band(texture(true),3600,1.45,0)
    const sweep=ctx.createOscillator(), depth=ctx.createGain()
    sweep.frequency.value=0
    depth.gain.value=.115
    sweep.connect(depth).connect(rush.volume)
    sweep.start()
    return {contacts,gate:output.gain,master:master.gain,fire:fire.volume,bearing:bearing.hz,rush:rush.hz,rate:sweep.frequency}
  }
  function sleepLater(){
    clearTimeout(idle)
    idle=setTimeout(()=>{
      if(audio && !audible && audio.state==='running')audio.suspend().catch(()=>{})
    },650)
  }
  // Touch end is an activation event in Safari. Also support mouse, keyboard
  // and the explicit speaker button. No audio permission at camera startup.
  function unlock(){
    if(!enabled || !Context)return
    try {
      if(!audio || audio.state==='closed'){
        audio=new Context()
        voice=make(audio)
      }
      if(audio.state!=='running')audio.resume().catch(()=>{})
      if(!audible)sleepLater()
    } catch {
      enabled=false
      indicate()
      button.hidden=true
    }
  }
  function quiet(){
    if(!audible)return
    audible=false
    clearTimeout(watchdog)
    tail=0
    voice.gate.setTargetAtTime(0,audio.currentTime,.009)
    voice.master.setTargetAtTime(0,audio.currentTime,.018)
    sleepLater()
  }
  function spin(speed,heat,impacts){
    if(!voice || !enabled || document.hidden){quiet();return}
    const t=audio.currentTime
    const hits=impacts?.length>0
    // Embers can still land after a player abruptly brakes the wheel.
    if(speed<.05 && !hits && t>=tail){quiet();return}
    if(!audible){
      if(audio.state!=='running')audio.resume().catch(()=>{})
      clearTimeout(idle)
      audible=true
      voice.gate.setTargetAtTime(1,t,.0001)
    }
    // An interrupted iOS context has a frozen clock. Do not queue old
    // collisions to play in a burst when the browser resumes.
    if(audio.state!=='running')return
    if(hits){
      voice.contacts(impacts,t)
      tail=t+.04
    }
    if(t-last<.014)return
    last=t
    const ratio=Math.min(1,speed/28)
    const strength=Math.sqrt(ratio)
    voice.rate.setTargetAtTime(speed*4/(2*Math.PI),t,.045)
    voice.bearing.setTargetAtTime(130+ratio*470,t,.055)
    voice.rush.setTargetAtTime(360+ratio*1540,t,.06)
    voice.fire.setTargetAtTime(heat*.23,t,.035)
    voice.master.setTargetAtTime((.28+.55*strength)*Math.min(1,speed/2),t,.035)
    // No stuck loop after a paused renderer, locked device or lost context.
    clearTimeout(watchdog)
    watchdog=setTimeout(quiet,350)
  }
  button.hidden=!Context
  indicate()
  button.addEventListener('click',()=>{
    enabled=!enabled
    indicate()
    try {localStorage.setItem(pref,enabled?'on':'off')} catch {}
    if(enabled)unlock()
    else quiet()
  })
  for(const event of ['pointerdown','touchend','keydown'])canvas.addEventListener(event,unlock,{passive:true})
  window.addEventListener('pagehide',quiet)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet()})
  return {spin,quiet}
}
