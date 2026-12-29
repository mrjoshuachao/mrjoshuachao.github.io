import * as THREE from './vendor/three.module.min.js'
import {createIsland} from './island.js'

const el = id => document.getElementById(id)
export function createView(onCollect) {
  const canvas = el('world')
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'low-power'})
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()
  const anchor = new THREE.Group()
  const island = createIsland(THREE)
  scene.add(anchor)
  anchor.add(island.root)
  anchor.matrixAutoUpdate = false
  const post = new THREE.Matrix4()
  const pt = new THREE.Vector3()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const buttons = island.stars.map((_,i)=>{
    const button = document.createElement('button')
    button.setAttribute('aria-label','收集第 '+(i+1)+' 顆星星')
    button.hidden = true
    button.addEventListener('click', () => {
      if (!button.hidden && anchor.visible && island.collect(i)) {
        button.hidden = true
        onCollect()
      }
    })
    el('targets').appendChild(button)
    return button
  })
  let mode, width, height, yaw, elevation, gesture, idleTime, lastFrame = 0
  let arFocal = 0, pixelSize = 0, unitHeight = 0, center = 0
  const video = el('feed')
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mode === 'ar' ? 1.65 : 2))
    renderer.setSize(width,height,false)
    const aspect = width/height
    camera.clearViewOffset()
    camera.aspect = aspect
    if (mode === 'ar') {
      if (!video.videoWidth || !arFocal) return
      video.width = video.videoWidth
      video.height = video.videoHeight
      // Use the same centered crop as the object-fit:cover camera video.
      const cover = Math.max(width/video.videoWidth,height/video.videoHeight)
      pixelSize = arFocal * cover
      camera.near = 10
      camera.far = 100000
      camera.fov = 2*Math.atan(height/(2*pixelSize))*180/Math.PI
      camera.position.set(0,0,0)
      camera.quaternion.identity()
    } else {
      camera.near = .015
      camera.far = 100
      camera.fov = 31
      const title = document.querySelector('h1').getBoundingClientRect()
      const top = mode === 'home' ? title.bottom : el('score').getBoundingClientRect().bottom
      const bottom = el(mode === 'home'?'actions':'tip').getBoundingClientRect().top
      center = (top+bottom)*.5
      const available = Math.max(80,bottom-top)
      const scale = Math.min(width/(mode === 'home'?1.52:1.66),available/(mode === 'home'?.90:1.08))
      unitHeight = height/scale
      pixelSize = scale
      camera.setViewOffset(width,height,0,height*.5-center,width,height)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function setMode(next) {
    mode = next
    arFocal = 0
    anchor.visible = mode !== 'ar' && mode !== 'capture'
    anchor.matrix.identity()
    anchor.matrixWorldNeedsUpdate = true
    yaw = -.10
    elevation = mode === 'home' ? .58 : .77
    idleTime = performance.now()
    gesture = null
    island.reset()
    buttons.forEach(b=>b.hidden=true)
    resize()
    renderer.clear()
  }
  function setTracking(controller,w,h) {
    post.makeScale(w,w,w).setPosition(w/2,h/2,0)
    arFocal = controller.getProjectionMatrix()[5]*controller.inputHeight*.5
    resize()
  }
  function track(matrix) {
    anchor.visible = !!matrix
    if (matrix) {
      anchor.matrix.fromArray(matrix).multiply(post)
      anchor.matrixWorldNeedsUpdate = true
    } else {
      buttons.forEach(b=>b.hidden=true)
      renderer.clear()
    }
  }
  function moveCamera(t) {
    const idle = mode==='home' && !gesture && !reduced
    const a = yaw + (idle ? .14*Math.sin((t-idleTime)*.00038) : 0)
    const dist = unitHeight/(2*Math.tan(camera.fov*Math.PI/360))
    const z = .218 + (idle ? .009*Math.sin(t*.0019) : 0)
    camera.up.set(0,0,1)
    camera.position.set(Math.cos(elevation)*Math.sin(a)*dist,-Math.cos(elevation)*Math.cos(a)*dist,Math.sin(elevation)*dist+z)
    camera.lookAt(0,0,z)
  }
  function draw(t) {
    requestAnimationFrame(draw)
    if (document.hidden || !anchor.visible || !el('display').hidden) return
    if (t-lastFrame < (mode==='home'&&!gesture?31:15)) return
    lastFrame = t
    if (mode!=='ar') moveCamera(t)
    island.update(t*.001,camera)
    renderer.render(scene,camera)
    if (mode!=='home') {
      const scale = mode==='ar' ? post.elements[0] : 1
      island.stars.forEach((star,i)=>{
        if (!star.visible) return
        pt.setFromMatrixPosition(star.matrixWorld)
        const depth = -pt.applyMatrix4(camera.matrixWorldInverse).z
        pt.applyMatrix4(camera.projectionMatrix)
        const size = Math.max(46, mode==='ar'?pixelSize*scale*.142/depth:pixelSize*.14)
        const button = buttons[i]
        button.hidden = pt.z>1 || pt.z< -1 || Math.abs(pt.x)>1.03 || Math.abs(pt.y)>1.03
        button.style.width=button.style.height=size+'px'
        button.style.transform='translate3d('+((pt.x+1)*width/2-size/2)+'px,'+((1-pt.y)*height/2-size/2)+'px,0)'
      })
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if (!['home','demo'].includes(mode) || gesture) return
    canvas.setPointerCapture(e.pointerId)
    gesture = {id:e.pointerId, x:e.clientX, y:e.clientY, yaw, elevation}
    if(mode==='home'&&!reduced) gesture.yaw += .14*Math.sin((performance.now()-idleTime)*.00038)
  })
  canvas.addEventListener('pointermove',e=>{
    if (gesture?.id!==e.pointerId) return
    yaw = gesture.yaw - (e.clientX-gesture.x)*5/Math.min(width,height)
    elevation = THREE.MathUtils.clamp(gesture.elevation+(e.clientY-gesture.y)*2/Math.min(width,height),.25,1.49)
  })
  canvas.addEventListener('lostpointercapture',e=>{
    if (e.pointerId===gesture?.id) { gesture=null; idleTime=performance.now() }
  })
  setMode('home')
  requestAnimationFrame(draw)
  return {resize,setMode,setTracking,track,reset:()=>island.reset()}
}
