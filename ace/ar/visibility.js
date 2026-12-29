import {Quaternion,Vector3} from './vendor/three.module.min.js?v=3e690ac7d180b0aa'
import {centreHeight} from './pose.js?v=3d34745437d8611f'

// The tube and separate letters fit in this sphere, in cover widths.
// For a sphere to stay inside a frustum plane its centre must remain at
// least one radius away from that plane, including at oblique angles.
const radius=.52
const bound=(x,limit)=>Math.sign(x)*Math.min(Math.abs(x),Math.max(0,limit))
const ease=t=>t*t*(3-2*t)

export function createVisibility(){
  const centre=new Vector3(),scale=new Vector3(),screen=new Vector3()
  const held=new Vector3(),heldRotation=new Quaternion()
  const rotation=new Quaternion(),display=new Quaternion(),correction=new Quaternion()
  const lastLock=new Quaternion(),target=new Quaternion()
  const originalRay=new Vector3(),displayRay=new Vector3(),normal=new Vector3()
  const modelScale=new Vector3()
  let ready=false,pinned=false,progress=1,light=1,zoomFactor=1
  let fit=1,duration=.1

  function draw(out,source,focal,width,height,dt,lost,turn=null,inspection=null,requestedZoom=1){
    const short=Math.min(width,height)
    const right=width*.5-Math.min(12,short*.024)
    const top=height*.5-Math.min(92,height*.18)
    const rx=radius*Math.hypot(1,right/focal),ry=radius*Math.hypot(1,top/focal)
    const maxZoom=Math.min(right/rx,top/ry)

    // Store the projected centre and scale, not the book origin. The 10 cm
    // lift can put the ring well outside the frame even with the book centred.
    if(!lost || !ready){
      source.decompose(centre,rotation,scale)
      centre.set(0,0,centreHeight).applyMatrix4(source).divideScalar(scale.x)
      const zoom=focal/Math.max(.01,-centre.z)
      const x=centre.x*zoom,y=centre.y*zoom
      const natural=Math.min(maxZoom,Math.max(short*.24,zoom))
      // Leave the centre attached for small excursions beyond the edge.
      // Keep the projected centre on the cover for as long as the ring fits.
      const room=Math.min((right-Math.abs(x))/rx,(top-Math.abs(y))/ry)
      // A vibrating centre near the viewport margin must not repeatedly
      // resize the ring. Ease only the automatic edge fit, never pinch zoom.
      const desired=Math.max(.64,Math.min(1,room/natural))
      fit=ready?fit+(desired-fit)*(1-Math.exp(-dt/.041)):desired
      const size=natural*fit
      screen.set(bound(x,right-rx*size),bound(y,top-ry*size),size)
      // Fitting an off-screen centre changes the eye ray. Rotate the whole
      // object by that SAME ray change, preserving the local view exactly.
      // Never bias the normal towards the camera, even on the underside.
      originalRay.copy(centre).normalize()
      displayRay.set(screen.x,screen.y,-focal).normalize()
      rotation.premultiply(correction.setFromUnitVectors(originalRay,displayRay))
      if(pinned){
        progress=0
        // Keep routine reacquisition short, but do not teleport across
        // the screen if the camera moved a long way during a dropout.
        duration=.085+Math.min(.255,.50*screen.distanceTo(held)/short+.094*rotation.angleTo(heldRotation))
      }
      if(progress<1){
        // Blend from the frozen pose only on reacquisition. Normal tracking
        // goes straight through, without a second low-pass filter.
        progress=Math.min(1,progress+Math.min(dt,.034)/duration)
        const remaining=1-ease(progress)
        screen.lerp(held,remaining)
        rotation.slerp(heldRotation,remaining)
      }
    }
    // Also fit the last displayed pose if the viewport rotates mid-loss.
    if(lost || progress<1){
      screen.z=Math.min(screen.z,maxZoom)
      screen.x=bound(screen.x,right-rx*screen.z)
      screen.y=bound(screen.y,top-ry*screen.z)
    }

    if(lost){
      // Hold position, but follow the camera relative to the last measured
      // pose. No integration or extrapolation when sensor events stop.
      if(!pinned)lastLock.copy(rotation)
      if(turn){
        target.multiplyQuaternions(turn,lastLock)
        rotation.slerp(target,1-Math.exp(-dt/.015))
      }
      held.copy(screen)
      heldRotation.copy(rotation)
    }
    pinned=lost
    ready=true
    display.copy(rotation)
    // Zoom the whole rigid model around its centre, not the book origin.
    // Retain the unscaled pose across loss/relock so zoom never compounds.
    zoomFactor=Math.min(maxZoom/screen.z,Math.max(.4,Math.min(4,requestedZoom)))
    const size=screen.z*zoomFactor
    centre.set(bound(screen.x,right-rx*size),bound(screen.y,top-ry*size),-focal)
    if(zoomFactor>1){
      originalRay.set(screen.x,screen.y,-focal).normalize()
      displayRay.copy(centre).normalize()
      display.premultiply(correction.setFromUnitVectors(originalRay,displayRay))
    }
    if(inspection)display.premultiply(inspection)
    modelScale.copy(scale).multiplyScalar(zoomFactor)
    centre.multiplyScalar(scale.x/screen.z)
    centre.addScaledVector(normal.set(0,0,1).applyQuaternion(display),-centreHeight*modelScale.x)
    out.compose(centre,display,modelScale)
    light+=((lost?0:progress)-light)*(1-Math.exp(-dt/.14))
    return light
  }
  function resume(){
    if(!ready || pinned || progress<1)return
    held.copy(screen)
    heldRotation.copy(rotation)
    pinned=true
  }
  return {draw,resume,get zoom(){return zoomFactor},clear(){
    ready=pinned=false
    progress=light=zoomFactor=1
    held.set(0,0,0)
  }}
}
