import {pageFit} from './page.js?v=e4be92e61ddb8dcd'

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
  // A device turn exchanges the image axes, not the focal length. Use
  // the same short-axis FOV for matching, refinement and the 3D camera.
  const focal=Math.min(inputWidth,inputHeight)*.5/Math.tan(Math.PI/8)
  const K=controller.projectionTransform
  K[0][0]=K[1][1]=focal
  const {dimensions:[[w,h]]}=controller.addImageTargetsFromBuffer(bytes)
  scanWholeImage(controller)
  const page=book?followBook(controller,w,h):null
  const retryWindow=page?230:110,retryLimit=page?3:1
  let prior=null,hits=0,retries=0,checked=0,closed=false,precise=false,lastMatch=-Infinity

  async function locate(source,now,rotated) {
    let image
    try {
      if(!prior) {
        image=controller.inputLoader.loadInput(source)
        const result=await controller._detectAndMatch(image,[0])
        if(closed || result.targetIndex===-1)return null
        prior=result.modelViewTransform
      }
      const fit=page?.refine(prior,image?undefined:source,rotated,hits<2,retries>0)
      if(fit && (page.refine.verified || (hits>=2 && (now-checked<125 || page.refine.matches)))){
        precise=true
        return fit
      }
      if(!image)image=controller.inputLoader.loadInput(source)
      const pose=fit||prior
      const hit=controller.tracker.track(image,pose,0)
      if(page) {
        checked=now
        if(fit && page.distributed(hit,fit)){precise=true;return fit}
        // Highly foreshortened print can vanish while all four edges
        // remain reliable. Never let a rectangle alone start a track.
        if(fit && hits>=2 && page.oblique(prior) && page.oblique(fit))return fit
        if(!page.distributed(hit))return null
      }
      return await controller.trackUpdate(pose,hit)
    } finally {image?.dispose()}
  }

  let layout,swapped=false
  function recheck(source,rotated) {
    // Device rotation can change the pixel axes, leave the page upright,
    // or do both. Reuse a pose only when the *asymmetric print* confirms it.
    if(!page || !prior || hits<2)return null
    const [x,y,z]=prior
    const minus=row=>row.map(v=>-v)
    const alternatives=[prior,[minus(y),x,z],[minus(x),minus(y),z],[y,minus(x),z]]
    const first=Number(rotated)-Number(swapped)
    for(const i of [0,1,-1,2]){
      const fit=page.refine(alternatives[(first+i+4)%4],source,rotated)
      if(fit && page.refine.matches)return fit
    }
    return null
  }
  async function step(source,now,key) {
    const rotated=source.width===inputHeight && source.height===inputWidth
    const changed=layout!==key
    const confirmed=changed && now-lastMatch<1100 && recheck(source,rotated)
    if((changed && !confirmed) || (retries && page && now-lastMatch>=retryWindow)){
      retries=0
      prior=null
      hits=0
      page?.refine.reset()
    }
    layout=key
    swapped=rotated
    const previous=prior
    precise=!!confirmed
    prior=confirmed || await locate(source,now,rotated)
    if(!prior && previous && (hits>=2 || retries>0)
      && retries<retryLimit && now-lastMatch<retryWindow){
      // Keep a verified pose only as a search seed across a short blur.
      // Never output it without fresh evidence from the current frame.
      prior=previous
      hits=1
      retries++
      return {matrix:null,delay:0}
    }
    retries=0
    if(!prior)page?.refine.reset()
    hits=prior?hits+1:0
    // The first verified observation can already contribute to calibration.
    // Wait for the second observation before showing anything.
    if(prior && page && precise)page.refine.calibrate()
    let matrix=null
    if(hits>=2){
      lastMatch=now
      matrix=controller.getWorldMatrix(prior,0)
      if(page){
        const z=matrix[14]+.5*(w*matrix[2]+h*matrix[6])
        matrix[14]+=z*(page.refine.focal/focal-1)
      }
      if(rotated)matrix=controller.getRotatedZ90Matrix(matrix)
    }
    return {matrix,precise:precise && !!page?.refine.strong,focal:page?.refine.focal||focal,delay:prior?0:now-lastMatch<600?20:115}
  }
  return {info:{w,h,focal},step,stop(){closed=true;controller.dispose()}}
}
