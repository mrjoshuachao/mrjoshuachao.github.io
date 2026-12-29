import {pageFit} from './page.js?v=fps1'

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
  return {refine,distributed,oblique}
}

// One target, one in-flight frame. Only allocate a full GPU input when
// acquiring the print, checking its identity, or recovering a lost edge.
export function createTracker(Controller,{inputWidth,inputHeight,bytes,book}) {
  const controller=new Controller({inputWidth,inputHeight,maxTrack:1})
  const {dimensions:[[w,h]]}=controller.addImageTargetsFromBuffer(bytes)
  scanWholeImage(controller)
  const page=book?followBook(controller,w,h):null
  const focal=controller.getProjectionMatrix()[5]*inputHeight*.5
  let prior=null,hits=0,checked=0,closed=false,still=0

  async function locate(source,now,rotated) {
    let image
    try {
      if(!prior) {
        image=controller.inputLoader.loadInput(source)
        const result=await controller._detectAndMatch(image,[0])
        if(closed || result.targetIndex===-1)return null
        prior=result.modelViewTransform
      }
      const fit=page?.refine(prior,image?undefined:source,rotated)
      if(fit && hits>=2 && (now-checked<170 || page.refine.matches))return fit
      if(!image)image=controller.inputLoader.loadInput(source)
      const pose=fit||prior
      const hit=controller.tracker.track(image,pose,0)
      if(page) {
        checked=now
        if(fit && page.distributed(hit,fit))return fit
        // Highly foreshortened print can vanish while all four edges
        // remain reliable. Never let a rectangle alone start a track.
        if(fit && hits>=2 && page.oblique(prior) && page.oblique(fit))return fit
        if(!page.distributed(hit))return null
      }
      return await controller.trackUpdate(pose,hit)
    } finally {image?.dispose()}
  }

  async function step(source,now) {
    const rotated=source.width===inputHeight && source.height===inputWidth
    // Match the input loader's 90-degree turn on device rotation.
    const previous=prior
    prior=await locate(source,now,rotated)
    // Save camera transfers for a nearly stationary page. A pan, zoom or
    // tilt restores measurement on every available camera frame. The view
    // still interpolates the rigid pose on every display refresh.
    const steady=page && prior && previous && prior.every((row,i)=>
      row.every((value,j)=>Math.abs(value-previous[i][j])<(j===3?w*.009:.012)))
    still=steady?still+1:0
    if(!prior)page?.refine.reset()
    hits=prior?hits+1:0
    let matrix=null
    if(hits>=2){
      matrix=controller.getWorldMatrix(prior,0)
      if(rotated)matrix=controller.getRotatedZ90Matrix(matrix)
    }
    return {matrix,delay:!prior?150:!page?30:still>4?29:0}
  }
  return {info:{w,h,focal},step,stop(){closed=true;controller.dispose()}}
}
