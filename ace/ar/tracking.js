import {createTracker} from './recognition.js?v=66a01a7ba2b21e64'
import {listenForOrientation} from './orientation.js?v=872685e57140cac7'

// No camera frame or user-provided image is sent over the network.
const ar = ()=>import('./vendor/mindar-image.prod.js?v=a21eef9a98ed73ae')
const video = document.getElementById('feed')
const frame = document.getElementById('frame')
let cancelTracking, stream, orientation, generation = 0, failSession
let standard
export const sample = {src:'card.webp?v=05218c2146e1b31f',aspect:105/148}
const poor = '這張圖案的明暗變化太少。請換一張有清楚輪廓、細節分布均勻的照片或插畫，避開反光和重複花紋。'

export function stop() {
  ++generation
  orientation?.stop()
  orientation=null
  cancelTracking?.()
  cancelTracking=null
  stream?.getTracks().forEach(track=>track.stop())
  stream = null
  video.pause()
  video.srcObject = null
  failSession = null
}

function deadline(promise, seconds, message) {
  let timer
  const expiry = new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),seconds*1000)})
  return Promise.race([promise,expiry]).finally(()=>clearTimeout(timer))
}

function cameraError(e) {
  if (e.name==='NotAllowedError' || e.name==='SecurityError')
    return '請點「開啟相機」並選擇「允許」。若已拒絕，請在瀏覽器的網站設定中允許使用相機。'
  if (e.name==='NotFoundError' || e.name==='OverconstrainedError')
    return '找不到可用的相機。請改用有相機的裝置，或先用 3D 試玩。'
  return '無法啟動相機。請關閉其他使用相機的分頁，回到瀏覽器再試一次。'
}

// Only a new custom target needs a crop. The AR finder has no frame.
export function fitCapture(aspect) {
  const w=video.clientWidth,h=video.clientHeight
  const landscape=h<550 && w>h
  const maxH=landscape?h*.59:Math.max(100,h-335)
  const width=Math.min(w*(landscape?.60:.82),maxH*aspect)
  frame.style.width=width+'px'
  frame.style.height=(width/aspect)+'px'
}

// The worker receives one transferable picture at a time. If offscreen
// WebGL or nested workers are unavailable, run the same tracker locally.
function remoteTracker(layoutKey) {
  const worker=new Worker(new URL('./recognition-worker.js?v=246c9539c6977f15',import.meta.url),{type:'module'})
  let pending,warmed=false
  let upright,probe,verified,retryAt=0,closed=false
  let direct=typeof VideoFrame==='function'
  function thumbnail(){
    if(!probe)probe=new OffscreenCanvas(32,32).getContext('2d',{willReadFrequently:true})
    probe.drawImage(video,0,0,32,32)
    return probe.getImageData(0,0,32,32).data
  }
  // A phone may expose the sensor's landscape pixel buffer to VideoFrame,
  // even while its <video> is already oriented for portrait display. Bake
  // in the browser's presentation transform before crossing the worker
  // boundary. Never guess an angle from the orientation of the book.
  function snapshot(){
    const w=video.videoWidth,h=video.videoHeight
    if(!upright || upright.width!==w || upright.height!==h){
      upright=new OffscreenCanvas(w,h)
    }
    upright.getContext('2d',{alpha:false}).drawImage(video,0,0,w,h)
    return upright.transferToImageBitmap()
  }
  function fail(error){
    pending?.reject(error)
    pending=null
  }
  worker.onerror=e=>{e.preventDefault();fail(new Error(e.message))}
  worker.onmessage=({data})=>{
    if(data.error)fail(new Error(data.error))
    else {
      if('matrix' in data)warmed=true
      pending?.resolve(data)
      pending=null
    }
  }
  function send(data,transfer=[]){
    const reply=new Promise((resolve,reject)=>{
      pending={resolve,reject}
      worker.postMessage(data,transfer)
    })
    // The initial pass compiles the detector's GPU kernels.
    return deadline(reply,warmed?8:14,'Worker timeout')
  }
  return {
    init:config=>send({config}),
    async step(now,layout){
      // Use a shared pixel buffer only after checking the actual image seen
      // by the worker. In particular, a half turn has identical dimensions.
      if(verified && layout!==verified.layout){verified=null;retryAt=0}
      if(direct && now>=retryAt){
        let picture
        try{
          picture=new VideoFrame(video,{timestamp:Math.round(now*1000)})
          if(picture.displayWidth===video.videoWidth && picture.displayHeight===video.videoHeight){
            const transform=[picture.rotation,picture.flip,picture.codedWidth,picture.codedHeight].join('/')
            const reference=verified?.transform===transform?null:thumbnail()
            const result=await send({frame:picture,now,layout,reference},[picture])
            if(!result.mismatch){
              verified={layout,transform}
              return result
            }
          }
          verified=null
          retryAt=now+650
        }catch(e){
          if(closed || e.message==='Worker timeout')throw e
          direct=false
        }finally{picture?.close()}
        if(closed || layout!==layoutKey())
          return {matrix:null,delay:0}
      }
      const frame=snapshot()
      return send({frame,now,layout},[frame])
    },
    stop(){closed=true;worker.terminate();fail(new Error('Stopped'))}
  }
}

function runTracking(config,active,view,orientation,onReady,onFound,onError) {
  let engine,remote=false,busy=true,callback,raf,lastFrame=0,lastTime=-1,next=0
  let found=false,lastSeen=0,ready=false,latest=0
  const layoutKey=()=>[video.videoWidth,video.videoHeight,window.screen.orientation?.angle??window.orientation??0].join('/')
  let lastLayout=layoutKey()
  function bind({w,h,focal}){
    if(!ready){
      view.setTracking(focal,w,h,orientation)
      ready=true
      onReady()
    }
  }
  function failed(error) {
    if(!active())return
    console.warn('Tracking unavailable',error)
    onError('無法載入影像辨識功能。請確認網路連線，並在支援 WebGL 的 Safari 或 Chrome 中重新開啟。')
  }
  async function local(){
    engine?.stop()
    remote=false
    const {Controller}=await ar()
    if(!active())return
    engine=createTracker(Controller,config)
    bind(engine.info)
  }
  async function process(now) {
    busy=true
    try {
      const layout=layoutKey()
      const result=remote?await engine.step(now,layout):await deadline(engine.step(video,now,layout),20,'Tracking timeout')
      // Never apply coordinates estimated before a device turn to the new
      // camera image. Keep the last safe display pose until the print agrees.
      if(!active() || layout!==layoutKey())return
      if(layout!==lastLayout){
        view.reorient()
        lastLayout=layout
      }
      next=now+result.delay
      const t=performance.now()
      if(result.matrix && view.track(result.matrix,now*.001,result.precise,result.focal)){
        lastSeen=t
        if(!found){found=true;onFound(true)}
      }else if(found && t-lastSeen>320){
        found=false
        view.track(null)
        onFound(false)
      }
    }catch(e){
      if(!active())return
      if(remote)await local()
      else throw e
    }finally{
      busy=false
      // A frame may have arrived just after the preceding job started.
      // Immediately consume the newest live image without a frame queue.
      if(active() && latest>now && latest>=next)sample(latest)
    }
  }
  // Rendering never waits for a match. Ignore stale images when the
  // tracker is occupied, and resume at the newest available frame.
  function sample(now){
    if(now>latest){
      latest=now
      view.cameraFrame(now*.001)
    }
    if(busy||now<next||video.readyState<2||document.hidden)return
    process(now).catch(failed)
  }
  function fresh(now){
    if(!active())return
    callback=video.requestVideoFrameCallback(fresh)
    lastFrame=now
    lastTime=video.currentTime
    sample(now)
  }
  function fallback(now){
    if(!active())return
    raf=requestAnimationFrame(fallback)
    if(now-lastFrame>300 && video.currentTime!==lastTime){
      lastTime=video.currentTime
      sample(now)
    }
  }
  async function init(){
    if(typeof OffscreenCanvas==='function' && OffscreenCanvas.prototype.transferToImageBitmap && typeof Worker==='function'){
      try{
        engine=remoteTracker(layoutKey)
        const info=await engine.init(config)
        if(!active())return
        bind(info)
        remote=true
      }catch{if(active())await local()}
    }else await local()
    busy=false
  }
  lastFrame=video.requestVideoFrameCallback?performance.now():-Infinity
  callback=video.requestVideoFrameCallback?.(fresh)
  raf=requestAnimationFrame(fallback)
  init().catch(failed)
  return ()=>{
    video.cancelVideoFrameCallback?.(callback)
    cancelAnimationFrame(raf)
    engine?.stop()
  }
}

// Request directly from the camera button or the retry tap.
export async function startCamera({target,viewReady,onLive,onReady,onFound,onError}) {
  stop()
  const id = generation
  const active = ()=>generation===id
  failSession=onError
  if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    onError('請用 Safari 或 Chrome 直接開啟 HTTPS 遊戲網址，才能使用相機。')
    return
  }
  try {
    const preferences={facingMode:{ideal:'environment'},width:{ideal:1280},
      height:{ideal:720},frameRate:{ideal:120}}
    const pending=navigator.mediaDevices.getUserMedia({audio:false,video:preferences})
    if(target && navigator.maxTouchPoints>0)orientation=listenForOrientation()
    const s = await pending
    if (!active()) {s.getTracks().forEach(track=>track.stop());return}
    stream=s
    const track=stream.getVideoTracks()[0]
    // Some cameras initially choose 30 Hz for the preferred resolution.
    // Try for at least 60 on the same camera, keeping its original stream
    // if that combination isn't supported. Never make 60 a startup gate.
    try {
      const max=track.getCapabilities?.().frameRate?.max
      if(track.getSettings?.().frameRate<60 && (max===undefined || max>=60))
        await track.applyConstraints({...preferences,frameRate:{min:60,ideal:120}})
    }catch{}
    if(!active())return
    track.addEventListener('ended',()=>{
      if (active()) onError('相機已中斷，請重新啟動。')
    })
    video.muted = true
    video.srcObject=stream
    await deadline(video.play(),15,'相機啟動逾時')
    if (!active()) return
    video.width=video.videoWidth
    video.height=video.videoHeight
    if (!video.width || !video.height) throw new Error('無法讀取影像')
  } catch(e) {
    if (active()) onError(cameraError(e))
    return
  }
  if (!target) { onReady(); return }
  try {
    // Keep one native video under the overlay from acquisition through play.
    const view=await deadline(viewReady,40,'載入逾時')
    if(!active() || !view)return
    view.startPreview()
    onLive()
    if (!target.bytes && !standard) {
      // The matching template uses the printed typography alone. Ignore
      // the accent bar so colour and monochrome prints share one target.
      standard = fetch('./isle.mind?v=280d901e0a94bb6f').then(r=>{
        if (!r.ok) throw new Error('範例卡無法載入')
        return r.arrayBuffer()
      }).catch(err=>{standard=undefined;throw err})
    }
    const bytes=await deadline(target.bytes||standard,40,'載入逾時')
    if(!active())return
    cancelTracking=runTracking({
      inputWidth:video.videoWidth,inputHeight:video.videoHeight,bytes,book:target===sample
    },active,view,orientation,onReady,onFound,onError)
  } catch(e) {
    console.warn('Tracking unavailable',e)
    if (active()) onError('無法載入影像辨識功能。請確認網路連線，並在支援 WebGL 的 Safari 或 Chrome 中重新開啟。')
  }
}

document.addEventListener('visibilitychange',()=>{
  if (!document.hidden && stream && video.paused) {
    const id=generation
    video.play().catch(()=>{if(id===generation) failSession?.('相機已暫停。請重新啟動。')})
  }
})

function getImage(source,sx,sy,sw,sh) {
  const aspect=sw/sh
  if (aspect<.30 || aspect>3.33) throw new Error('圖片太狹長，請先裁成接近卡片的比例，或用「拍攝卡片」擷取局部圖案。')
  if (Math.min(sw,sh)<120) throw new Error('圖案的短邊需要至少 120 像素。請選一張更清楚的圖片。')
  const scale=Math.min(1,768/Math.max(sw,sh))
  const c=document.createElement('canvas')
  c.width=Math.round(sw*scale)
  c.height=Math.round(sh*scale)
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.fillStyle='white'
  ctx.fillRect(0,0,c.width,c.height)
  ctx.drawImage(source,sx,sy,sw,sh,0,0,c.width,c.height)
  return c
}
export function captureImage() {
  const box=frame.getBoundingClientRect()
  const vw=video.videoWidth,vh=video.videoHeight
  const cover=Math.max(video.clientWidth/vw,video.clientHeight/vh)
  const sw=box.width/cover,sh=box.height/cover
  return getImage(video,(vw-sw)*.5,(vh-sh)*.5,sw,sh)
}

export async function fileImage(file) {
  if (/svg/i.test(file.type) || file.size>35*1024*1024) throw new Error('請選擇小於 35 MB 的相片或點陣圖片。')
  const img=new Image()
  const url=URL.createObjectURL(file)
  try {
    img.src=url
    try {await img.decode()} catch {throw new Error('讀不到這張圖。請換成 JPG 或 PNG 格式。')}
    return getImage(img,0,0,img.naturalWidth,img.naturalHeight)
  } finally {URL.revokeObjectURL(url)}
}

let compiling=false
export async function compileCard(c,notify) {
  if (compiling) throw new Error('上一張圖片還在結束處理，請稍後再試。')
  const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  let min=255,max=0
  for(let i=0;i<pixels.length;i+=16) {
    const lum=(pixels[i]+pixels[i+1]+pixels[i+2])/3
    min=Math.min(lum,min)
    max=Math.max(lum,max)
  }
  if (max-min<28) throw new Error(poor)
  compiling=true
  let cc,info
  try {
    const {Compiler}=await ar()
    cc=new Compiler()
    ;[info]=await deadline(cc.compileImageTargets([c],p=>notify(Math.round(p))),100,'處理逾時')
  } catch(e) {
    console.warn('Compiler unavailable',e)
    throw new Error('未能完成圖案分析。請確認連線正常，改用清晰的 JPG 或 PNG，或重新開啟網頁。')
  } finally {compiling=false}
  const pts=info.trackingData[1].points.length
  const matches=Math.max(...info.matchingData.map(x=>x.minimaPoints.length+x.maximaPoints.length))
  if (pts<4 || matches<8) throw new Error(poor)
  return {aspect:c.width/c.height,src:c.toDataURL('image/jpeg',.96),bytes:cc.exportData(),weak:pts<12 || matches<40}
}
