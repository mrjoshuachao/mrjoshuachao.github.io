import {ringLift} from './pose.js?v=flat1'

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
function makeSparkField(T) {
  const n=128, scale=n/3.2, image=field(T,n)
  const data=image.image.data, values=new Float32Array(data.length)
  let lit=false
  function add(x,y,z,r,g,b,power){
    const px=x*scale+n*.5-.5,py=y*scale+n*.5-.5
    const height=Math.max(0,z+ringLift)
    if(height>.6)return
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
  const cameraImage=new T.VideoTexture(video)
  // Filter each incoming camera frame once, instead of sampling a large
  // neighbourhood at the full display resolution on every animation frame.
  if(typeof WebGL2RenderingContext!=='undefined'){
    cameraImage.generateMipmaps=true
    cameraImage.minFilter=T.LinearMipmapLinearFilter
  }
  const sparks=makeSparkField(T)
  const u={
    ground:{value:1},cameraBrightness:{value:cameraBrightness},
    cameraImage:{value:cameraImage},tint:{value:new T.Vector3()},
    sparkField:{value:sparks.image},
    viewToBook:{value:new T.Matrix4()},eye:{value:new T.Vector3()},
    lensLevel:{value:0},crop:{value:new T.Vector2(1,1)},blurStep:{value:new T.Vector2()},
    energy:{value:0},heat:{value:0}
  }
  const material=new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:false,
    vertexShader:`
      uniform mat4 viewToBook;
      uniform vec3 eye;
      uniform vec2 crop;
      varying vec3 ray;
      varying vec2 videoUV;
      void main(){
        vec4 nearPoint=viewToBook*vec4(position.xy,-1.,1.);
        ray=nearPoint.xyz-eye*nearPoint.w;
        videoUV=.5+.5*crop*position.xy;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D cameraImage,sparkField;
      uniform vec3 eye,tint;
      uniform float energy,heat,cameraBrightness,ground;
      uniform vec2 blurStep;
      uniform float lensLevel;
      varying vec3 ray;
      varying vec2 videoUV;
      // Four symmetric samples of a prefiltered video frame. The offset
      // and the level increase together. WebGL 1 uses bilinear samples.
      vec3 sampleAt(vec2 offset){
        vec2 uv=videoUV+offset*blurStep;
        #if __VERSION__ >= 300
          return textureLod(cameraImage,uv,lensLevel).rgb;
        #else
          return texture2D(cameraImage,uv).rgb;
        #endif
      }
      void main(){
        // During acquisition use the very same full-screen UVs, with the
        // original image sharp and no light projected onto an unknown plane.
        if(ground==0. && blurStep.x==0.){
          gl_FragColor=vec4(sampleAt(vec2(0.))*cameraBrightness,1.);
          return;
        }
        vec3 raw=.25*(sampleAt(vec2(.86,.48))+sampleAt(vec2(-.86,-.48))
                     +sampleAt(vec2(-.48,.86))+sampleAt(vec2(.48,-.86)));
        vec3 frame=raw*cameraBrightness;
        gl_FragColor=vec4(frame,1.);
        if(ray.z>=-.00001||eye.z<=.001)return;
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
        // Screen blend, with extra headroom on darker wood. Every channel
        // adds to the dimmed base. Use original luminance for light response.
        float luma=dot(raw,vec3(.21,.72,.07));
        vec3 light=glow*(.19+.81*smoothstep(.015,.56,luma))+fire*1.65;
        vec3 gain=1.-exp(-max(light,vec3(0.)));
        gl_FragColor=vec4(frame+(1.-frame)*gain*ground,1.);
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.name='Light on the tracked book and surroundings'
  mesh.frustumCulled=false
  mesh.renderOrder=-100
  mesh.visible=false
  const inv=new T.Matrix4()
  let focus=0
  function refocus(){
    focus=0
    u.blurStep.value.set(0,0)
    u.lensLevel.value=0
  }
  function frame(width,height){
    const w=video.videoWidth,h=video.videoHeight
    if(video.readyState<2 || !w || !h || !width || !height)return 0
    mesh.visible=true
    const cover=Math.max(width/w,height/h)
    u.crop.value.set(width/(w*cover),height/(h*cover))
    return cover
  }
  function preview(width,height){
    u.ground.value=0
    frame(width,height)
  }
  function update(book,camera,fx,angle,width,height,dt=1/60,ground=1){
    const cover=frame(width,height)
    if(!cover)return
    // Project onto the measured surface even if the ring is being kept
    // inside the frame. Fade reflections when that surface is no longer known.
    u.ground.value=ground
    inv.copy(book).invert()
    u.eye.value.setFromMatrixPosition(inv)
    u.viewToBook.value.multiplyMatrices(inv,camera.projectionMatrixInverse)
    // Ease in while the ring is visible. Keep the footprint circular
    // after object-fit cropping, and bound the spacing on high-DPI feeds.
    focus=Math.min(1,focus+dt/.26)
    const radius=Math.min(1.1+.00085*Math.min(width,height),1.9*cover)
    const step=radius*focus*focus*(3-2*focus)
    u.lensLevel.value=Math.log2(Math.max(1,1.45*step/cover))
    u.blurStep.value.set(step*u.crop.value.x/width,step*u.crop.value.y/height)
    bottomLight(ring.colors,angle,u.tint.value)
    u.energy.value=fx.level;u.heat.value=fx.heat
    sparks.update(ring.sampleLights)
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
  function start(){refocus();resetExposure();cameraImage.needsUpdate=true}
  function stop(){refocus();resetExposure();mesh.visible=false;cameraImage.dispose()}
  return {mesh,preview,update,start,stop,exposure,resetExposure,refocus}
}
