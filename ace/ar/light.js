import {words} from './outlines.js'

// All distances in this file are measured in cover widths. Only the light
// field is precomputed. The camera image is sampled live in the fragment pass.
function field(T,size) {
  const image=new T.DataTexture(new Uint8Array(size*size*4),size,size)
  image.minFilter=image.magFilter=T.LinearFilter
  image.needsUpdate=true
  return image
}

function makeRingField(T,colors) {
  const n=192, image=field(T,n), data=image.image.data
  const lights=[]
  const R=.395, samples=72, height=.16
  const strength=Math.PI*R*height*height/samples
  for(let i=0;i<samples;i++) {
    const t=i/samples, a=t*2*Math.PI
    const u=t*(colors.length-1), j=Math.floor(u)
    const f=Math.max(0,6*t-5), alpha=1-f*f*(3-2*f)
    const color=shift=>{
      const at=k=>((colors[k]>>shift)&255)/255
      const c=at(j)*(1-(u-j))+at(j+1)*(u-j)
      return c*c*strength*alpha
    }
    lights.push([R*Math.sin(a),R*Math.cos(a),color(16),color(8),color(0)])
  }
  // The exposed half-sphere also lights the space under the join.
  lights.push([-.042,R,0,2.4*strength,1.15*strength])
  // Use actual letter positions and filled areas, subtracting the holes.
  const glyphs=words.map(contours=>{
    let area=0,x=0,y=0
    for(const path of contours){
      let cross=0
      for(let i=0;i<path.length;i+=2){
        const j=(i+2)%path.length
        cross+=path[i]*path[j+1]-path[i+1]*path[j]
        if(path===contours[0]){x+=path[i];y+=path[i+1]}
      }
      area+=Math.abs(cross)*(path===contours[0]?1:-1)
    }
    const scale=.395/1248
    return [x*scale*2/contours[0].length,y*scale*2/contours[0].length,area*.5*scale*scale]
  })
  const encode=v=>Math.round(255*Math.sqrt(Math.min(1,v)))
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
    const px=((x+.5)/n-.5)*4, py=((y+.5)/n-.5)*4
    let r=0,g=0,b=0,w=0
    for(const l of lights) {
      const dx=px-l[0],dy=py-l[1]
      const q=dx*dx+dy*dy+height*height
      // Inverse square times the incidence cosine of the receiving plane.
      const k=1/(q*Math.sqrt(q))
      r+=l[2]*k;g+=l[3]*k;b+=l[4]*k
    }
    for(const l of glyphs){
      const dx=px-l[0],dy=py-l[1]
      const q=dx*dx+dy*dy+.34*.34
      w+=l[2]*.34/(q*Math.sqrt(q))
    }
    data[i]=encode(r);data[i+1]=encode(g);data[i+2]=encode(b)
    data[i+3]=encode(w*3.3)
  }
  return image
}

// Rasterize the small moving lights once per frame, instead of looping over
// hundreds of sparks at every pixel of the iPad display.
function makeSparkField(T) {
  const n=128, scale=n/3.2, image=field(T,n)
  const data=image.image.data, values=new Float32Array(data.length)
  let lit=false
  function add(x,y,z,r,g,b,power){
    const px=x*scale+n*.5-.5,py=y*scale+n*.5-.5
    const h=.025+.51*z, reach=Math.min(.41,2.6*h)*scale
    const x0=Math.max(0,Math.ceil(px-reach)),x1=Math.min(n-1,Math.floor(px+reach))
    const y0=Math.max(0,Math.ceil(py-reach)),y1=Math.min(n-1,Math.floor(py+reach))
    const inv=1/(reach*reach), peak=power*.0017/(.0018+h*h)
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
// coordinates, then intersect it with z=0. Camera pixels outside the reach
// of the light are passed through unchanged, including beyond the horizon.
export function createSurfaceLight(T,video,ring) {
  const cameraImage=new T.VideoTexture(video)
  const diffuse=makeRingField(T,ring.colors),sparks=makeSparkField(T)
  const u={
    cameraImage:{value:cameraImage},diffuseField:{value:diffuse},
    sparkField:{value:sparks.image},letters:{value:ring.shade},
    viewToBook:{value:new T.Matrix4()},eye:{value:new T.Vector3()},
    turn:{value:new T.Vector2(1,0)},crop:{value:new T.Vector2(1,1)},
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
      uniform sampler2D cameraImage,diffuseField,sparkField,letters;
      uniform vec3 eye;
      uniform vec2 turn;
      uniform float energy,heat;
      varying vec3 ray;
      varying vec2 videoUV;
      vec2 local(vec2 p) {return vec2(dot(p,turn),p.y*turn.x-p.x*turn.y);}
      vec4 irradiance(vec2 xy) {
        vec4 enc=texture2D(diffuseField,.5+xy*.25);
        return enc*enc;
      }
      void main(){
        vec3 frame=texture2D(cameraImage,videoUV).rgb;
        gl_FragColor=vec4(frame,1.);
        if(ray.z>=-.00001||eye.z<=.001)return;
        vec2 p=eye.xy-eye.z*ray.xy/ray.z;
        float d=length(p);
        if(d>1.97)return;
        vec2 q=local(p);
        vec4 field=irradiance(q);
        float edge=1.-smoothstep(1.42,1.96,d);
        vec3 fire=texture2D(sparkField,.5+p/3.2).rgb;
        fire*=1.-smoothstep(1.23,1.56,d);

        // The occlusion belongs on the photographed surface, below the ring.
        // Retain a soft contact shadow as it lights up. Follow the fading tail.
        vec2 shadowPoint=local(p-vec2(.018,-.033));
        float gap=length(shadowPoint)-.395;
        float occ=exp(-gap*gap*64.);
        float density=clamp(1.45*max(field.r,max(field.g,field.b)),0.,1.);
        float shadow=occ*mix(.09,.56,density)*(1.-energy*.55);

        // White type reflects at its actual height. The softer coloured
        // reflection below the tube shifts with the observer's viewing angle.
        vec2 slope=(p-eye.xy)/max(.08,eye.z);
        vec2 imagePoint=local(p+.344*slope);
        vec2 mirror=local(p+.16*slope);
        float printReflection=texture2D(letters,.5+imagePoint).a*
                              (1.-smoothstep(.421,.466,length(imagePoint)));
        vec3 reflection=irradiance(mirror).rgb*exp(-190.*pow(abs(length(mirror)-.395),2.));
        float fresnel=pow(1.-clamp(-normalize(ray).z,0.,1.),2.);
        vec3 gloss=(reflection*.075+printReflection*.12)*(.6+fresnel)*(1.+energy*1.7);

        // Work in approximately linear light. Modulating the photographed
        // albedo leaves paper lettering dark and keeps grain and contrast.
        vec3 albedo=frame*frame;
        vec3 light=field.rgb*(.86+energy*2.55+heat*.4)
          +vec3(1.,.985,.94)*field.a*(.19+.34*energy)
          +fire*2.25;
        float peak=max(light.r,max(light.g,light.b));
        vec3 direct=albedo*(1.-shadow+light);
        // Roll off highlights together so coloured light is visible even
        // on white pages, without clipping ink or lifting distant blacks.
        vec3 lit=direct/(1.+albedo*peak*.86)+gloss+light*.013;
        gl_FragColor=vec4(mix(frame,sqrt(max(lit,vec3(0.))),edge),1.);
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.name='Light on the tracked book and surroundings'
  mesh.frustumCulled=false
  mesh.renderOrder=-100
  mesh.visible=false
  const inv=new T.Matrix4()
  function update(anchor,camera,fx,angle,width,height){
    mesh.visible=video.readyState>=2 && video.videoHeight>0
    if(!mesh.visible)return
    anchor.updateMatrixWorld(true)
    inv.copy(anchor.matrixWorld).invert()
    u.eye.value.setFromMatrixPosition(inv)
    u.viewToBook.value.multiplyMatrices(inv,camera.projectionMatrixInverse)
    const cover=Math.max(width/video.videoWidth,height/video.videoHeight)
    u.crop.value.set(width/(video.videoWidth*cover),height/(video.videoHeight*cover))
    u.turn.value.set(Math.cos(angle),Math.sin(angle))
    u.energy.value=fx.level;u.heat.value=fx.heat
    sparks.update(ring.sampleLights)
  }
  function start(){cameraImage.needsUpdate=true}
  function stop(){mesh.visible=false;cameraImage.dispose()}
  return {mesh,update,start,stop}
}
