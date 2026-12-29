// Called in the camera button's user gesture. Orientation is optional.
// Only the most recent device attitude is kept, within this camera session.
export function listenForOrientation(){
  let active=true
  const source={sample:null,stop(){
    active=false
    window.removeEventListener('deviceorientation',read)
    source.sample=null
  }}
  function read({alpha,beta,gamma}){
    if(!Number.isFinite(beta)||!Number.isFinite(gamma))return
    const angle=window.screen.orientation?.angle ?? window.orientation ?? 0
    source.sample={alpha:Number.isFinite(alpha)?alpha:0,beta,gamma,angle}
  }
  function listen(permission){
    if(active && permission==='granted')window.addEventListener('deviceorientation',read)
  }
  const sensor=window.DeviceOrientationEvent
  if(sensor?.requestPermission){
    try {
      Promise.resolve(sensor.requestPermission()).then(listen,()=>{})
    }catch{
      // A denied or unavailable sensor must never block image tracking.
    }
  }else if(sensor)listen('granted')
  return source
}

// Z-X'-Y'' is the device-to-world rotation. Convert from screen axes to
// device axes first. Only relative readings matter, never magnetic north.
export function createTurn(T,source){
  const rad=Math.PI/180,angles=new T.Euler()
  const z=new T.Vector3(0,0,1),layout=new T.Quaternion()
  const reference=new T.Quaternion(),result=new T.Quaternion()
  let aligned=false,referenceAngle
  function read(out){
    if(!source?.sample)return false
    const {alpha,beta,gamma,angle}=source.sample
    angles.set(beta*rad,gamma*rad,alpha*rad,'ZXY')
    out.setFromEuler(angles).multiply(layout.setFromAxisAngle(z,-angle*rad))
    return true
  }
  function align(){
    aligned=read(reference)
    referenceAngle=source?.sample?.angle
  }
  function delta(){
    if(!aligned)align()
    if(!aligned || source.sample?.angle!==referenceAngle || !read(result))return null
    return result.invert().multiply(reference)
  }
  return {align,delta}
}
