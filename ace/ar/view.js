import {createFocus} from './focus.js?v=09c23d824ed453b4'
import * as T from './vendor/three.module.min.js?v=3e690ac7d180b0aa'
import {placeRing,ringMid} from './pose.js?v=0ef9379de238a103'
import {createFollower} from './follow.js?v=4f0e2a4801d06c10'
import {createVisibility} from './visibility.js?v=90237963ff08f653'
import {createTurn} from './orientation.js?v=872685e57140cac7'
import {Wheel} from './motion.js?v=a1b849944488c95e'
import {createRing} from './ring.js?v=28fe574297faa711'
import {createSurfaceLight} from './light.js?v=27a7ac7210ba5190'

const el=id=>document.getElementById(id)
export function createView(report,cameraBrightness=1) {
  const canvas=el('world'),video=el('feed')
  // The depth-of-field target already multisamples the model. The final
  // full-screen composite needs no second multisampled drawing buffer.
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'high-performance'})
  renderer.outputColorSpace=T.SRGBColorSpace
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const anchor=new T.Group()
  const wheel=new Wheel(),ring=createRing(T)
  const focus=createFocus(T,renderer,ring)
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  anchor.matrixAutoUpdate=false
  anchor.add(ring.root)
  scene.add(anchor)
  let mode, width, height, arFocal, initialFocal, gesture, last=0
  const visibility=createVisibility(),book=new T.Matrix4()
  let isAR=false,surface,follower,turn,lost=false
  const stats=new URLSearchParams(location.search).has('fps')?el('fps'):null
  let frames=0,pictures=0,started=0
  let pictureTime=0,lastAccepted=0
  function cameraFrame(t){pictureTime=t;if(stats)pictures++}
  function countFrame(t) {
    if(!stats)return
    frames++
    if(t-started<1)return
    const rate=n=>Math.round(n/(t-started))
    const feed=video.requestVideoFrameCallback?rate(pictures):'–'
    stats.textContent='相機 '+feed+'  ·  繪製 '+rate(frames)+' fps'
    stats.hidden=false
    started=t
    frames=pictures=0
  }
  // Reduce only the backing buffer under sustained load. CSS size, rays
  // and the camera crop must stay identical at every resolution.
  let scale=1,windowStart=0,samples=0,spare=0
  function budget(t){
    if(!windowStart || t-windowStart>2){
      windowStart=t
      samples=spare=0
      return
    }
    samples++
    if(t-windowStart<1.2)return
    const fps=samples/(t-windowStart)
    windowStart=t
    samples=0
    spare=fps>58?spare+1:0
    const next=fps<54?Math.max(.52,scale*(fps<43?.72:.88)):
      spare>=6?Math.min(1,scale+.06):scale
    if(next!==scale){
      scale=next
      spare=0
      resize()
    }
  }
  const fingers=new Map(),inspection=new T.Quaternion(),identity=new T.Quaternion()
  const drag=new T.Quaternion(),axis=new T.Vector3()
  let pair=null,zoom=1,finishZoom=false
  function projectCamera(cover){
    camera.fov=2*Math.atan(height/(2*arFocal*cover))*180/Math.PI
    camera.updateProjectionMatrix()
  }
  function resize() {
    width=canvas.clientWidth
    height=canvas.clientHeight
    if(!width||!height)return
    // Leave headroom for simultaneous tracking and particle rendering on iPad.
    const limit=isAR?Math.min(1.7,Math.sqrt(2300000/(width*height))):2
    // Reassigning the drawing-buffer size clears the overlay.
    // Tracker startup and visualViewport often report the same dimensions.
    const native=Math.min(devicePixelRatio||1,limit)
    // Under sustained load a full CSS-pixel buffer on a large iPad can
    // still exceed a million pixels. Keep smaller screens at native 1x.
    const floor=Math.min(1,Math.sqrt(720000/(width*height)))
    const ratio=isAR?Math.min(native,Math.max(floor,native*scale)):native
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
    if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio))
      renderer.setSize(width,height,false)
    camera.clearViewOffset()
    camera.aspect=width/height
    if(isAR) {
      if(!video.videoWidth||!video.videoHeight)return
      if(video.width!==video.videoWidth)video.width=video.videoWidth
      if(video.height!==video.videoHeight)video.height=video.videoHeight
      const cover=Math.max(width/video.videoWidth,height/video.videoHeight)
      // Make the element itself fill the camera crop. On iOS the native
      // video layer can initially ignore object-fit until a filter changes.
      const w=video.videoWidth*cover,h=video.videoHeight*cover
      video.style.width=w+'px'
      video.style.height=h+'px'
      video.style.left=(width-w)*.5+'px'
      video.style.top=(height-h)*.5+'px'
      if(!arFocal)return
      camera.near=10
      camera.far=100000
      projectCamera(cover)
      camera.position.set(0,0,0)
      camera.quaternion.identity()
      return
    } else {
      camera.near=.025
      camera.far=50
      camera.fov=26
      const area=el('playArea').getBoundingClientRect()
      const size=Math.min(area.width/1.265,area.height/1.12)
      if(size<=0)return
      const dist=height/(2*Math.tan(camera.fov*Math.PI/360)*size)
      camera.position.set(0,-dist*Math.sin(.445),.16+dist*Math.cos(.445))
      camera.up.set(0,0,1)
      camera.lookAt(0,0,.16)
      const cx=area.left+area.width/2,cy=area.top+area.height/2
      camera.setViewOffset(width,height,width*.5-cx,height*.5-cy+size*.024,width,height)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function reset(){
    gesture=null
    fingers.clear()
    pair=null
    zoom=1
    finishZoom=false
    inspection.identity()
    wheel.reset()
    ring.reset()
    report(0,false,0)
  }
  function setMode(next) {
    if(isAR){
      surface?.stop()
      for(const name of ['width','height','left','top'])video.style.removeProperty(name)
    }
    turn=null
    lost=false
    visibility.clear()
    if(stats)stats.hidden=true
    if(next!=='home' && next!=='ar')focus.release()
    mode=next
    isAR=mode==='ar'
    placeRing(ring.root,isAR)
    plane.constant=isAR?-ringMid:-.263
    arFocal=0
    anchor.visible=mode==='home'
    anchor.matrix.identity()
    anchor.matrixWorldNeedsUpdate=true
    reset()
    resize()
    renderer.clear()
  }
  function preview(){
    surface.preview()
    renderer.render(scene,camera)
  }
  function startPreview(){
    if(!surface) {
      surface=createSurfaceLight(T,video,ring,cameraBrightness)
      // Exposure and light remain independent of ring visibility.
      scene.add(surface.mesh)
    }
    // Start large displays below the peak GPU budget while detection warms
    // up. Let the measured frame rate determine subsequent resolution.
    const native=Math.min(devicePixelRatio||1,1.7,Math.sqrt(2300000/(width*height)))
    scale=Math.min(1,Math.sqrt(1300000/(width*height))/native)
    windowStart=0
    pictureTime=lastAccepted=0
    started=now()
    frames=pictures=0
    surface.start()
    resize()
    preview()
    renderer.compileAsync(scene,camera).catch(()=>{})
  }
  function setTracking(focal,w,h,orientation){
    follower=createFollower(w,h)
    turn=createTurn(T,orientation)
    initialFocal=arFocal=focal
    resize()
  }
  function reorient(){
    follower.clear()
    turn.align()
    resize()
  }
  function track(matrix,captured=now(),precise=false,focal=arFocal){
    // A missing frame is not an instruction to clear the scene. Leave the
    // camera running, keep the last display pose and preserve wheel momentum.
    if(!matrix){
      lost=anchor.visible
      return false
    }
    if(lost)follower.clear()
    if(!follower.observe(matrix,captured,precise,focal/initialFocal))return false
    // A slow detector can return a pose after a gap without sending a
    // single "lost" event. Use the same recovery as an explicit loss.
    if(!lost && lastAccepted && captured-lastAccepted>.275)visibility.resume()
    lastAccepted=captured
    if(focal!==arFocal){
      arFocal=focal
      // A new focal estimate only changes the projection. Never resize or
      // re-crop the live video while its calibration is settling.
      if(video.videoWidth && video.videoHeight && height)
        projectCamera(Math.max(width/video.videoWidth,height/video.videoHeight))
    }
    turn.align()
    lost=false
    anchor.visible=true
    return true
  }
  function rescan(){
    if(!lost)return
    lost=false
    anchor.visible=false
    follower.clear()
    visibility.clear()
    surface.refocus()
    surface.resetExposure()
    reset()
    preview()
  }
  // Unproject into the current ring plane. Both touch samples use the same
  // current pose, so movement of the phone alone cannot add angular momentum.
  const ray=new T.Raycaster(),ndc=new T.Vector2(),inverse=new T.Matrix4()
  const plane=new T.Plane(new T.Vector3(0,0,1))
  const hit=new T.Vector3(),eye=new T.Vector3(),pixel=new T.Vector3()
  function angleAt(x,y,start) {
    eye.setFromMatrixPosition(inverse)
    eye.z-=ringMid
    // Near edge-on, ray-plane intersection is singular. Give the physical
    // rim a circular touch area centred on its actual screen projection.
    if(isAR && Math.abs(eye.z)<.32*eye.length()){
      const matrix=ring.root.matrixWorld
      pixel.set(0,0,ringMid).applyMatrix4(matrix)
      const size=height*.5*camera.projectionMatrix.elements[5]*matrix.getMaxScaleOnAxis()/-pixel.z
      pixel.project(camera)
      const dx=(x-(1+pixel.x)*width*.5)/size,dy=((1-pixel.y)*height*.5-y)/size
      const r=Math.hypot(dx,dy)
      return r<(start?.08:.04)||r>(start?.65:1.25)?null:Math.atan2(dy,dx)
    }
    ndc.set(x*2/width-1,1-y*2/height)
    ray.setFromCamera(ndc,camera)
    ray.ray.applyMatrix4(inverse)
    if(!ray.ray.intersectPlane(plane,hit))return null
    const radius=Math.hypot(hit.x,hit.y)
    if(radius<(start?.16:.09)||radius>(start?.655:1.25))return null
    return Math.atan2(hit.y,hit.x)
  }
  const now=()=>performance.now()*.001
  // Use the original touch times even if a camera frame delayed delivery.
  function touchTime(e) {
    const t=performance.now()
    return .001*(e.timeStamp>0 && e.timeStamp<=t+1 ? e.timeStamp : t)
  }
  // Evaluate the two pointers together once per rendered frame. Otherwise
  // alternating pointermove events make a pinch look like an orbit.
  function beginPair(){
    const [a,b]=fingers.values()
    pair={a,b,span:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),
      zoom:visibility.zoom,orientation:inspection.clone(),mode:null}
  }
  function updatePair(){
    if(!pair || fingers.size!==2)return
    const [a,b]=fingers.values()
    const dx=(a.clientX-pair.a.clientX+b.clientX-pair.b.clientX)*.5
    const dy=(a.clientY-pair.a.clientY+b.clientY-pair.b.clientY)*.5
    const distance=Math.hypot(dx,dy)
    const span=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
    if(!pair.mode){
      const separation=Math.abs(span-pair.span)
      if(Math.max(distance,separation)<6)return
      // Give a parallel two-finger swipe time to deliver its second point.
      if((a===pair.a || b===pair.b) && separation<18 && distance<12)return
      pair.mode=separation>distance*1.2?'zoom':'orbit'
    }
    if(pair.mode==='zoom'){
      zoom=pair.zoom*span/Math.max(1,pair.span)
    }else{
      axis.set(dy,dx,0).normalize()
      drag.setFromAxisAngle(axis,distance*Math.PI*2/Math.min(width,height))
      inspection.multiplyQuaternions(drag,pair.orientation).normalize()
    }
  }
  canvas.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false})
  canvas.addEventListener('pointerdown',e=>{
    if(!anchor.visible||e.button!==0)return
    if(isAR && e.pointerType==='touch'){
      canvas.setPointerCapture(e.pointerId)
      fingers.set(e.pointerId,e)
      if(fingers.size>=2){
        if(gesture)wheel.up(touchTime(e),true)
        gesture=null
        if(fingers.size===2)beginPair()
        return
      }
    }
    if(gesture)return
    anchor.updateMatrixWorld(true)
    inverse.copy(ring.root.matrixWorld).invert()
    if(angleAt(e.clientX,e.clientY,true)===null)return
    if(!fingers.has(e.pointerId))canvas.setPointerCapture(e.pointerId)
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY}
    wheel.down(touchTime(e))
  })
  function move(e) {
    if(fingers.has(e.pointerId)){
      fingers.set(e.pointerId,e)
      if(fingers.size>=2)return
    }
    if(gesture?.id!==e.pointerId)return
    anchor.updateMatrixWorld(true)
    inverse.copy(ring.root.matrixWorld).invert()
    const a=angleAt(gesture.x,gesture.y),b=angleAt(e.clientX,e.clientY)
    gesture.x=e.clientX;gesture.y=e.clientY
    if(a===null||b===null)return
    const delta=Math.atan2(Math.sin(b-a),Math.cos(b-a))
    if(Math.abs(delta)<2.3) wheel.move(delta,touchTime(e))
  }
  canvas.addEventListener('pointermove',move)
  function release(e) {
    if(fingers.has(e.pointerId)){
      if(pair && e.type==='pointerup')updatePair()
      if(pair?.mode==='zoom')finishZoom=true
      fingers.delete(e.pointerId)
      if(fingers.size===2)beginPair()
      else pair=null
    }
    if(gesture?.id!==e.pointerId)return
    if(e.type==='pointerup')move(e)
    wheel.up(touchTime(e),e.type!=='pointerup')
    gesture=null
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,release)
  canvas.addEventListener('keydown',e=>{
    if(!anchor.visible||!['ArrowLeft','ArrowRight',' '].includes(e.key)||gesture)return
    e.preventDefault()
    const t=now()
    wheel.down(t-.085)
    wheel.move(e.key==='ArrowRight'?-.7:.61,t)
    wheel.up(t)
  })
  document.addEventListener('visibilitychange',ring.cancelIdle)
  function draw(ms) {
    requestAnimationFrame(draw)
    const t=ms*.001
    if(document.hidden || !el('display').hidden || el('sheet').open || !el('busy').hidden) {
      ring.cancelIdle()
      last=t
      return
    }
    // Let the short letter hops use every refresh in the preview, too.
    if(!isAR && !wheel.displaySpeed && !gesture && !wheel.spring && !ring.hopping(t) && t-last<.031)return
    const dt=Math.min(.08,t-last)
    last=t
    wheel.step(dt,t)
    if(!width || !height)return
    if(isAR && anchor.visible)budget(t)
    if(!anchor.visible){
      if(isAR && surface){preview();countFrame(t)}
      return
    }
    let light=1
    if(isAR) {
      surface.exposure(wheel.displaySpeed,dt)
      follower.draw(book,pictureTime,dt,t)
      const focal=height*camera.projectionMatrix.elements[5]*.5
      if(pair)updatePair()
      else inspection.slerp(identity,1-Math.exp(-dt/.095))
      light=visibility.draw(anchor.matrix,book,focal,width,height,dt,lost,lost?turn.delta():null,inspection,zoom)
      // Commit the fitted size once at release. Moving the camera closer
      // may temporarily cap it, but must not erase the user's selection.
      if(finishZoom){
        zoom=visibility.zoom
        finishZoom=false
      }
      anchor.matrixWorldNeedsUpdate=true
    }
    const fx=ring.update(t,dt,wheel,isAR,reduce.matches,isAR?visibility.zoom:1)
    if(isAR)surface.update(book,camera,fx,wheel.angle,light,scale<.73)
    focus.draw(scene,camera)
    if(isAR)countFrame(t)
    report(wheel.displaySpeed,wheel.reverse,fx.heat,fx.impacts)
  }
  setMode('home')
  requestAnimationFrame(draw)
  return {resize,setMode,startPreview,setTracking,cameraFrame,reorient,track,reset,rescan,get pinned(){return lost}}
}
