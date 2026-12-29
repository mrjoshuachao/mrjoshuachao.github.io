import {ringLift} from './pose.js?v=0ef9379de238a103'

// Units are book widths. Camera pixels and lighting stay on the device.
function field(T,size) {
  const image=new T.DataTexture(new Uint8Array(size*size*4),size,size)
  image.minFilter=image.magFilter=T.LinearFilter
  image.needsUpdate=true
  return image
}

const tau=Math.PI*2

// Only forward angular speed dims the camera. Ease into both limits so
// tiny movements and changes around 200 RPM do not flash the background.
export function cameraExposure(current,speed,dt,rest=.85) {
  const x=Math.max(0,Math.min(1,speed*60/(tau*200)))
  const target=rest*(1-(1-.42/.85)*x*x*(3-2*x))
  // Darken promptly, recover more gradually. Time constants are in seconds.
  const seconds=target<current ? .18 : .65
  const next=target+(current-target)*Math.exp(-dt/seconds)
  return Math.abs(next-target)<.0001 ? target : next
}

// The tube is parameterized clockwise from twelve, but rotated CCW.
// The horizontal rim is equally high all around. Keep the pool changing
// colour with the sector facing the foot of the book (pi + angle).
// Average a narrow arc around that point, including the fading tail and
// the green hemisphere visible just before the seam.
export function bottomLight(colors,angle,out) {
  const t=(angle/tau+.5)%1
  let r=0,g=0,b=0,total=0
  for(let i=-12;i<=12;i++){
    const u=(t+1+i/120)%1, a=u*(colors.length-1)
    const j=Math.floor(a), f=a-j
    const tail=Math.max(0,6*u-5)
    const alpha=1-tail*tail*(3-2*tail)
    const cap=Math.min(1,Math.max(0,(u-.948)*80))
    const weight=Math.exp(-i*i/42)
    const w=weight*alpha, head=weight*(1-alpha)*cap
    const c0=colors[j],c1=colors[j+1]
    for(let shift=0;shift<=16;shift+=8){
      const channel=v=>((v>>shift)&255)/255
      const c=channel(c0)*(1-f)+channel(c1)*f
      const start=channel(colors[0])
      const power=w*c*c+head*start*start
      if(shift===16)r+=power
      else if(shift===8)g+=power
      else b+=power
    }
    total+=w+head
  }
  out.set(r/total,g/total,b/total)
}

// Rasterize the small moving lights once per frame, instead of looping over
// hundreds of sparks at every pixel of the iPad display.
function makeSparkField(T,n) {
  const scale=n/3.2, image=field(T,n)
  const data=image.image.data, values=new Float32Array(data.length)
  let lit=false
  function add(x,y,z,r,g,b,power){
    const px=x*scale+n*.5-.5,py=y*scale+n*.5-.5
    const height=Math.max(0,z+ringLift)
    // With every ember now in flight, skip broad, sub-pixel contributions
    // from faint particles well above the book. Always keep contact flashes.
    if(height>.6 || (height>.34 && power<.4))return
    const h=.03+.46*height, reach=Math.min(.52,2.6*h)*scale
    const x0=Math.max(0,Math.ceil(px-reach)),x1=Math.min(n-1,Math.floor(px+reach))
    const y0=Math.max(0,Math.ceil(py-reach)),y1=Math.min(n-1,Math.floor(py+reach))
    const inv=1/(reach*reach), peak=power*.0031/(.0018+h*h)
    for(let j=y0;j<=y1;j++){
      const dy=(j-py)*(j-py)*inv
      for(let i=x0,k=(j*n+x0)*4;i<=x1;i++,k+=4){
        const q=dy+(i-px)*(i-px)*inv
        if(q>=1)continue
        const f=(1-q)/(1+4*q), light=peak*f*f
        values[k]+=light*r;values[k+1]+=light*g;values[k+2]+=light*b
      }
    }
  }
  function update(sample){
    values.fill(0)
    const count=sample(add)
    if(!lit&&!count)return
    lit=count>0
    for(let i=0;i<data.length;i+=4)for(let k=i;k<i+3;k++){
      data[k]=255*values[k]/(1+values[k])
    }
    image.needsUpdate=true
  }
  return {image,update}
}

// Full-viewport pass. Transform the camera ray at every pixel into book
// coordinates, then intersect it with z=0. Dim the camera background before
// layering the light pool, sparks and 3D objects, even beyond the horizon.
export function createSurfaceLight(T,video,ring,cameraBrightness=1) {
  // Keep the live video on its native compositor layer. The transparent
  // WebGL layer dims it uniformly and adds the book-space reflections.
  // Only the soft pool of reflected light is sampled at lower resolution
  // under load. The hot particles, collision times and audio are unchanged.
  const sparks=makeSparkField(T,128),compact=makeSparkField(T,72)
  const u={
    ground:{value:1},cameraBrightness:{value:cameraBrightness},
    tint:{value:new T.Vector3()},
    sparkField:{value:sparks.image},
    viewToBook:{value:new T.Matrix4()},eye:{value:new T.Vector3()},
    energy:{value:0},heat:{value:0}
  }
  const material=new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:false,
    vertexShader:`
      uniform mat4 viewToBook;
      uniform vec3 eye;
      varying vec3 ray;
      void main(){
        vec4 nearPoint=viewToBook*vec4(position.xy,-1.,1.);
        ray=nearPoint.xyz-eye*nearPoint.w;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D sparkField;
      uniform vec3 eye,tint;
      uniform float energy,heat,cameraBrightness,ground;
      varying vec3 ray;
      void main(){
        // WebGL's canvas is premultiplied. Only the speed-dependent black
        // layer reduces transmission. Light never darkens any channel.
        gl_FragColor=vec4(0.,0.,0.,1.-cameraBrightness);
        if(ground==0. || ray.z>=-.00001||eye.z<=.001)return;
        vec2 p=eye.xy-eye.z*ray.xy/ray.z;
        // One filled Gaussian pool stays on the cover as the colours rotate.
        vec2 q=p/vec2(1.02,.56);
        float d2=dot(q,q);
        if(d2>10.)return;
        float pool=exp(-d2);
        float white=.022+.046*energy;
        vec3 glow=pool*(tint*(.56+1.26*energy+.22*heat)+white);
        vec3 fire=texture2D(sparkField,.5+p/3.2).rgb;
        fire*=1.-smoothstep(1.23,1.56,length(p));
        vec3 gain=1.-exp(-max(glow+fire*1.65,vec3(0.)));
        gl_FragColor.rgb=gain*ground*(1.-.72*cameraBrightness);
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.name='Light on the tracked book and surroundings'
  mesh.frustumCulled=false
  mesh.renderOrder=-100
  mesh.visible=false
  const inv=new T.Matrix4()
  function refocus(){video.classList?.remove('focused')}
  function preview(){
    u.ground.value=0
    mesh.visible=true
  }
  function update(book,camera,fx,angle,ground=1,underLoad=false){
    if(!video.classList.contains('focused'))video.classList.add('focused')
    // Project onto the measured surface even if the ring is being kept
    // inside the frame. Fade reflections when that surface is no longer known.
    u.ground.value=ground
    inv.copy(book).invert()
    u.eye.value.setFromMatrixPosition(inv)
    u.viewToBook.value.multiplyMatrices(inv,camera.projectionMatrixInverse)
    bottomLight(ring.colors,angle,u.tint.value)
    u.energy.value=fx.level;u.heat.value=fx.heat
    const field=underLoad?compact:sparks
    field.update(ring.sampleLights)
    u.sparkField.value=field.image
  }
  function exposure(speed,dt) {
    const brightness=u.cameraBrightness
    brightness.value=cameraExposure(brightness.value,speed,dt,cameraBrightness)
    return brightness.value
  }
  function resetExposure(){
    u.cameraBrightness.value=cameraBrightness
    return cameraBrightness
  }
  function start(){refocus();resetExposure()}
  function stop(){refocus();resetExposure();mesh.visible=false}
  return {mesh,preview,update,start,stop,exposure,resetExposure,refocus}
}
