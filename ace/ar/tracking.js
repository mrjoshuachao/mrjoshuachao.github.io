import {pageFit} from './page.js?v=side1'
import {listenForOrientation} from './orientation.js?v=side1'

// No camera frame or user-provided image is sent over the network.
const ar = ()=>import('./vendor/mindar-image.prod.js')
const video = document.getElementById('feed')
const frame = document.getElementById('frame')
let controller, stream, orientation, generation = 0, failSession
let standard
export const sample = {src:'card.webp?v=br2',aspect:105/148}
const poor = '這張圖案的明暗變化太少。請換一張有清楚輪廓、細節分布均勻的照片或插畫，避開反光和重複花紋。'

export function stop() {
  ++generation
  orientation?.stop()
  orientation=null
  if (controller) {
    controller.onUpdate = null
    controller.dispose()
    controller = null
  }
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

// The bundled moving crop only scans the middle of the video. Run its
// feature detector on the complete input tensor, in camera coordinates.
function scanWholeImage(controller) {
  const crop=controller.cropDetector
  const Detector=crop.detector.constructor
  const full=new Detector(controller.inputWidth,controller.inputHeight,false)
  // A global pass has a fixed feature budget. If fine print was crowded
  // out, interleave a detailed pass over *any* high-detail part of the
  // frame. Overlap the tiles and revisit every area, including the corners.
  const size=crop.cropSize
  function starts(span) {
    const n=Math.max(1,Math.ceil((span-size)/(.58*size)))
    return Array.from({length:n+1},(_,i)=>Math.round((span-size)*i/n))
  }
  const tiles=[]
  for(const x of starts(crop.width))for(const y of starts(crop.height))
    tiles.push({x,y,age:0})
  let next=null
  crop.detect=image=>full.detect(image)
  crop.detectMoving=image=>{
    if(next) {
      const {x,y}=next
      next.age=0
      next=null
      return crop._detect(image,x,y)
    }
    const result=full.detect(image)
    let best=-1
    for(const tile of tiles) {
      let detail=0
      for(const p of result.featurePoints){
        const x=(p.x-tile.x)/size,y=(p.y-tile.y)/size
        if(x>=0&&x<=1&&y>=0&&y<=1)detail++
      }
      const priority=Math.sqrt(detail)+.9*(++tile.age)
      if(priority>best){next=tile;best=priority}
    }
    return result
  }
}

// Validate both halves of the print, even when a clean page boundary is
// available. A white rectangle alone should never activate the game.
function followBook(controller,w,h) {
  const refine=pageFit(controller,w,h)
  const K=controller.projectionTransform
  function distributed(hit,pose) {
    let top=0,bottom=0,left=0,right=0
    for(let i=0;i<hit.worldCoords.length;i++){
      const {x,y}=hit.worldCoords[i]
      if(pose) {
        const pixel=hit.screenCoords[i]
        const at=row=>row[0]*x+row[1]*y+row[3]
        const z=at(pose[2])
        const dx=(pixel.x-K[0][2])*z/K[0][0]-at(pose[0])
        const dy=(pixel.y-K[1][2])*z/K[1][1]-at(pose[1])
        if(Math.hypot(dx,dy)>w*.021)continue
      }
      if(y<h*.46)top++
      if(y>h*.56)bottom++
      if(x<w*.4)left++
      if(x>w*.6)right++
    }
    return top>=3 && bottom>=3 && left>=2 && right>=2
  }
  function oblique(pose){
    const x=pose.map(r=>r[3]+.5*(w*r[0]+h*r[1]))
    const facing=Math.abs(x.reduce((s,v,i)=>s+v*pose[i][2],0))/Math.hypot(...x)
    return facing<.78
  }
  controller._trackAndUpdate=async (image,prior,index)=>{
    const fit=refine(prior)
    const hit=controller.tracker.track(image,fit||prior,index)
    if(fit&&distributed(hit,fit))return fit
    // The print may be too foreshortened to match even though the whole
    // outline still fits. Continue only a previously verified, unbroken
    // oblique track. A blank rectangle can never start a new one.
    if(fit && controller.trackingStates[index].showing && oblique(prior) && oblique(fit))
      return fit
    if(!distributed(hit))return null
    return controller.trackUpdate(fit||prior,hit)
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
    const pending = navigator.mediaDevices.getUserMedia({audio:false,video:{
      facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:60}
    }})
    if (target) {
      if(navigator.maxTouchPoints>0)orientation=listenForOrientation()
      ar().catch(()=>{})
    }
    const s = await pending
    if (!active()) {s.getTracks().forEach(track=>track.stop());return}
    stream=s
    stream.getVideoTracks()[0].addEventListener('ended',()=>{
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
    // Paint a camera frame before dismissing the loading screen. Scan and
    // play share one canvas even while the detector is still loading.
    const view=await deadline(viewReady,40,'載入逾時')
    if(!active() || !view)return
    view.startPreview()
    onLive()
    if (!target.bytes && !standard) {
      // The matching template uses the printed typography alone. Ignore
      // the accent bar so colour and monochrome prints share one target.
      standard = fetch('./isle.mind?v=text2').then(r=>{
        if (!r.ok) throw new Error('範例卡無法載入')
        return r.arrayBuffer()
      }).catch(err=>{standard=undefined;throw err})
    }
    const [{Controller},bytes]=await deadline(Promise.all([ar(),target.bytes||standard]),40,'載入逾時')
    if (!active()) return
    let found=false,lastSeen=0
    let lastUpdate=performance.now()
    controller = new Controller({
      inputWidth:video.videoWidth, inputHeight:video.videoHeight,
      // Filter rigid poses as a unit in the view. Do not blend the 16
      // matrix components independently during turning or reacquisition.
      maxTrack:1,warmupTolerance:1,missTolerance:0,filterMinCF:1,filterBeta:0,
      onUpdate:({type,worldMatrix})=>{
        if(!active())return
        lastUpdate=performance.now()
        if(type==='updateMatrix' && worldMatrix && view.track(worldMatrix)){
          lastSeen=lastUpdate
          if(!found){found=true;onFound(true)}
        }
        // Brief blur or an obscured title should not flash the scan UI.
        if(type==='processDone' && found && lastUpdate-lastSeen>320){
          found=false
          view.track(null)
          onFound(false)
        }
      }
    })
    const {dimensions:[[w,h]]}=controller.addImageTargetsFromBuffer(bytes)
    scanWholeImage(controller)
    if(target===sample)followBook(controller,w,h)
    view.setTracking(controller,w,h,orientation)
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    if (!active()) return
    controller.dummyRun(video)
    if (!active()) return
    onReady()
    controller.processVideo(video)
    const monitor = () => {
      if (!active()) return
      if (document.hidden) lastUpdate=performance.now()
      if (performance.now()-lastUpdate>22000) {
        onError('影像辨識暫時沒有回應。請關閉其他分頁後重試，或先玩 3D 模式。')
      } else setTimeout(monitor,4000)
    }
    lastUpdate=performance.now()
    setTimeout(monitor,4000)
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
