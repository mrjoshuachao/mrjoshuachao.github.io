import {Quaternion,Vector3} from './vendor/three.module.min.js?v=3e690ac7d180b0aa'
import {centreHeight} from './pose.js?v=0ef9379de238a103'

// The sphere encloses the tube and floating letters in cover-width units.
// Reserve one extra tracker unit beyond the camera's near plane (10).
const radius=.52,near=11
const bound=(x,limit)=>Math.max(-limit,Math.min(limit,x))
const ease=t=>t*t*(3-2*t)

export function createVisibility(){
  const centre=new Vector3(),scale=new Vector3(),screen=new Vector3()
  const held=new Vector3(),heldRotation=new Quaternion()
  const rotation=new Quaternion(),display=new Quaternion()
  const lastLock=new Quaternion(),target=new Quaternion()
  const normal=new Vector3(),modelScale=new Vector3()
  let ready=false,pinned=false,progress=1,light=1,zoomFactor=1
  let duration=.1

  function draw(out,source,focal,width,height,dt,lost,turn=null,inspection=null,requestedZoom=1){
    // Use the projection of the physical centre 100 mm plus a tube radius
    // above the paper. Allow the rim to run off the edge like a real object.
    // Only pin the centre itself if it would leave the picture. Retain the
    // measured rotation and depth, even when a steep view shows the underside.
    const right=width*.5,top=height*.5
    if(!lost || !ready){
      source.decompose(centre,rotation,scale)
      centre.set(0,0,centreHeight).applyMatrix4(source).divideScalar(scale.x)
      const pixels=focal/Math.max(-centre.z,radius+near/scale.x)
      screen.set(bound(centre.x*pixels,right),bound(centre.y*pixels,top),pixels)
      if(pinned){
        progress=0
        // Keep routine reacquisition short, but do not teleport across
        // the screen if the camera moved a long way during a dropout.
        const short=Math.min(width,height)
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
      screen.z=Math.min(screen.z,focal/(radius+near/scale.x))
      screen.x=bound(screen.x,right)
      screen.y=bound(screen.y,top)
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
    const depth=focal/screen.z
    const maxZoom=Math.max(1,(depth-near/scale.x)/radius)
    zoomFactor=Math.min(maxZoom,Math.max(.4,Math.min(4,requestedZoom)))
    centre.set(screen.x,screen.y,-focal)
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
