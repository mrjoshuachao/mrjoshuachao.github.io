import * as T from './vendor/three.module.min.js'
import {placeRing,ringMid} from './pose.js?v=flat1'
import {createFollower} from './follow.js?v=glide1'
import {createVisibility} from './visibility.js?v=keep1'
import {Wheel} from './motion.js'
import {createRing} from './ring.js?v=flat2'
import {createSurfaceLight} from './light.js?v=feed1'

const el=id=>document.getElementById(id)
export function createView(report,cameraBrightness=1) {
  const canvas=el('world'),video=el('feed')
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.outputColorSpace=T.SRGBColorSpace
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const anchor=new T.Group()
  const wheel=new Wheel(),ring=createRing(T)
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  anchor.matrixAutoUpdate=false
  anchor.add(ring.root)
  scene.add(anchor)
  let mode, width, height, arFocal, gesture, last=0
  const visibility=createVisibility(),book=new T.Matrix4()
  let isAR=false,surface,follower,lost=false
  function resize() {
    width=canvas.clientWidth
    height=canvas.clientHeight
    if(!width||!height)return
    // Leave headroom for simultaneous tracking and particle rendering on iPad.
    const limit=isAR?Math.min(1.7,Math.sqrt(2300000/(width*height))):2
    // Reassigning the drawing-buffer size clears the current video frame.
    // Tracker startup and visualViewport often report the same dimensions.
    const ratio=Math.min(devicePixelRatio||1,limit)
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
    if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio))
      renderer.setSize(width,height,false)
    camera.clearViewOffset()
    camera.aspect=width/height
    if(isAR) {
      if(!arFocal||!video.videoWidth) return
      video.width=video.videoWidth
      video.height=video.videoHeight
      const cover=Math.max(width/video.videoWidth,height/video.videoHeight)
      camera.near=10
      camera.far=100000
      camera.fov=2*Math.atan(height/(2*arFocal*cover))*180/Math.PI
      camera.position.set(0,0,0)
      camera.quaternion.identity()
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
    wheel.reset()
    ring.reset()
    report(0,false,0)
  }
  function setMode(next) {
    if(isAR)surface?.stop()
    lost=false
    visibility.clear()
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
    surface.preview(width,height)
    renderer.render(scene,camera)
  }
  function startPreview(){
    if(!surface) {
      surface=createSurfaceLight(T,video,ring,cameraBrightness)
      // The full-screen video must survive hiding or resetting the ring.
      scene.add(surface.mesh)
    }
    surface.start()
    resize()
    preview()
  }
  function setTracking(controller,w,h){
    follower=createFollower(w,h)
    arFocal=controller.getProjectionMatrix()[5]*controller.inputHeight*.5
    resize()
  }
  function track(matrix){
    // A missing frame is not an instruction to clear the scene. Leave the
    // camera running, keep the last display pose and preserve wheel momentum.
    if(!matrix){
      lost=anchor.visible
      return false
    }
    if(lost)follower.clear()
    if(!follower.observe(matrix,now()))return false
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
  const hit=new T.Vector3()
  function angleAt(x,y,start) {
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
  canvas.addEventListener('pointerdown',e=>{
    if(!anchor.visible||gesture||e.button!==0)return
    anchor.updateMatrixWorld(true)
    inverse.copy(ring.root.matrixWorld).invert()
    if(angleAt(e.clientX,e.clientY,true)===null)return
    canvas.setPointerCapture(e.pointerId)
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY}
    wheel.down(touchTime(e))
  })
  function move(e) {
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
  function draw(ms) {
    requestAnimationFrame(draw)
    const t=ms*.001
    if(document.hidden || !el('display').hidden || el('sheet').open || !el('busy').hidden) {last=t;return}
    const moving=wheel.displaySpeed||gesture||wheel.spring||(isAR&&anchor.visible)
    if(t-last<(moving ? .011 : .031))return
    const dt=Math.min(.08,t-last)
    last=t
    wheel.step(dt,t)
    if(!width || !height)return
    if(!anchor.visible){
      if(isAR && surface)preview()
      return
    }
    let light=1
    if(isAR) {
      surface.exposure(wheel.displaySpeed,dt)
      follower.draw(book,now(),dt)
      const focal=height*camera.projectionMatrix.elements[5]*.5
      light=visibility.draw(anchor.matrix,book,focal,width,height,dt,lost)
      anchor.matrixWorldNeedsUpdate=true
    }
    const fx=ring.update(t,dt,wheel,isAR,reduce.matches)
    if(isAR)surface.update(book,camera,fx,wheel.angle,width,height,dt,light)
    renderer.render(scene,camera)
    report(wheel.displaySpeed,wheel.reverse,fx.heat)
  }
  setMode('home')
  requestAnimationFrame(draw)
  return {resize,setMode,startPreview,setTracking,track,reset,rescan,get pinned(){return lost}}
}
