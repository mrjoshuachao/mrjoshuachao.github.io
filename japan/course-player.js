// One media element for the lifetime of the page. A new element for each
// word can lose the tap that authorised playback on iOS.
const coursePlayer=(()=>{
 const packs=new Map()
 const lookup=s=>typeof courseCatalog!=='undefined'&&Object.hasOwn(courseCatalog,s)
 // Monthly questions are composed at runtime. Keep the recorded prompt,
 // item numbers and shuffled answers in exactly the order of exams.listen.
 function resolve(text){
  if(lookup(text))return [text]
  const parts=text.split('。　').flatMap(s=>{
   if(lookup(s))return [s]
   const prefix=[]
   if(/^[1-7]番。/.test(s)){
    prefix.push(s.slice(0,3))
    s=s.slice(3)
   }
   if(lookup(s))return [...prefix,s]
   return prefix.concat((s.match(/[^。、\n]*[。、]|[^。、\n]+/g)||[]).map(v=>v.trim()).filter(Boolean))
  })
  return parts.length&&parts.every(lookup)?parts:null
 }
 function load(name){
  if(packs.has(name))return packs.get(name)
  // The URL is a hash from the static catalog, never user-supplied text.
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),12000)
  const promise=fetch('./course-audio/'+name+'.bin',{signal:controller.signal})
   .then(r=>{if(!r.ok)throw Error('audio unavailable');return r.arrayBuffer()})
   .catch(err=>{if(packs.get(name)===promise)packs.delete(name);throw err})
   .finally(()=>clearTimeout(timer))
  if(packs.size>=12)packs.delete(packs.keys().next().value)
  packs.set(name,promise)
  return promise
 }
 async function bytes(key){
  const [name,start,size]=courseCatalog[key]
  const data=await load(name)
  if(start+size>data.byteLength){packs.delete(name);throw Error('incomplete audio')}
  return data.slice(start,start+size)
 }
 // 10 ms silent WAV. Ask for playback inside the original tap, before
 // awaiting a download. Keep a resumed Web Audio context for fallback.
 const silence='data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=='
 let player,context,ready,primed=false,source,url,timer,serial=0
 function unlock(prime){
  try{
   if(navigator.audioSession&&navigator.audioSession.type==='auto')navigator.audioSession.type='playback'
  }catch{}
  try{
   const Context=window.AudioContext||window.webkitAudioContext
   if(Context){
    if(!context||context.state==='closed')context=new Context()
    if(context.state!=='running')context.resume().catch(()=>{})
   }
  }catch{}
  try{
   if(!player){player=new Audio();player.playsInline=true}
   if(prime&&!primed){
    player.src=silence
    const opening=player.play()
    if(opening)ready=Promise.race([opening.then(()=>{primed=true},()=>{}),new Promise(r=>setTimeout(r,500))])
   }
  }catch{}
 }
 function stop(){
  serial++
  clearTimeout(timer)
  if(player){
   player.onended=player.onerror=player.onplaying=null
   player.pause()
  }
  if(source){
   source.onended=null
   try{source.stop()}catch{}
   source.disconnect();source=null
  }
  if(url){URL.revokeObjectURL(url);url=null}
 }
 function play(parts,clip,rate,done,failed){
  let i=0
  function next(){
   const id=++serial
   const live=()=>id===serial
   const end=()=>{
    if(!live())return
    stop()
    if(clip||++i===parts.length)return done()
    timer=setTimeout(next,100)
   }
   const fail=()=>{if(live()){stop();failed()}}
   let buffer,usingWeb=false
   async function fallback(){
    if(!live()||usingWeb)return
    usingWeb=true
    clearTimeout(timer)
    if(player){
     player.onended=player.onerror=player.onplaying=null
     player.pause()
    }
    if(!context||context.state!=='running')return fail()
    timer=setTimeout(fail,5000)
    try{
     const data=buffer||Uint8Array.from(atob(clip),c=>c.charCodeAt(0)).buffer
     const sound=await context.decodeAudioData(data)
     if(!live())return
     source=context.createBufferSource()
     source.buffer=sound
     source.playbackRate.value=rate
     source.connect(context.destination)
     source.onended=end
     source.start()
     clearTimeout(timer)
     timer=setTimeout(fail,5000+sound.duration*1000/rate)
    }catch{fail()}
   }
   async function start(){
    if(!clip){
     ;[buffer]=await Promise.all([bytes(parts[i]),ready])
     if(!live())return
     if(i+1<parts.length)load(courseCatalog[parts[i+1]][0]).catch(()=>{})
    }
    if(!player)return fallback()
    const src=clip?'data:audio/mpeg;base64,'+clip:(url=URL.createObjectURL(new Blob([buffer],{type:'audio/mpeg'})))
    player.src=src
    player.preservesPitch=true
    player.playbackRate=rate
    player.onended=end
    player.onerror=fallback
    player.onplaying=()=>{
     if(!live()||usingWeb)return
     primed=true
     clearTimeout(timer)
     const seconds=Number.isFinite(player.duration)?player.duration:60
     timer=setTimeout(fail,5000+seconds*1000/rate)
    }
    timer=setTimeout(fallback,3500)
    player.play()?.catch(fallback)
   }
   start().catch(fail)
  }
  next()
 }
 return {resolve,unlock,play,stop}
})()
