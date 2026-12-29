import {arc,sampleArc} from './pigment.js?v=20d805b7752564a1'
import {tubeRadius,ringMid,ringRadius} from './pose.js?v=0ef9379de238a103'
import {createSparks,sparkStart} from './sparks.js?v=8f91834b356da9a8'
import {createLettering} from './lettering.js?v=974ae58c29f295fe'
import {maxGestureSpeed} from './motion.js?v=a1b849944488c95e'
const tau=Math.PI*2
const clamp=x=>Math.min(1,Math.max(0,x))

// A single continuous sweep. The last latitude of the hemisphere IS the
// first cross section of the green arc. They share vertices and normals.
function cappedTube(T) {
  const R=ringRadius, r=tubeRadius, sides=40, cap=20, turns=216
  const ink=[],vertices=[],normals=[],colors=[],progress=[],indices=[]
  let fadeStart=0
  for(let row=-cap;row<=turns;row++) {
    const fraction=Math.max(0,row/turns)
    const theta=fraction*tau
    const beta=Math.min(0,row/cap)*Math.PI*.5
    sampleArc(fraction,ink)
    if(row===turns*300/360) fadeStart=indices.length
    for(let j=0;j<sides;j++) {
      const phi=j*tau/sides
      const c=Math.cos(phi),s=Math.sin(phi)
      // The full arc has the same centreline and circular section, even
      // where the pink end fades through the green hemisphere.
      const nx=row<0 ? Math.sin(beta) : Math.sin(theta)*c
      const ny=row<0 ? Math.cos(beta)*c : Math.cos(theta)*c
      const nz=row<0 ? Math.cos(beta)*s : s
      vertices.push(R*Math.sin(theta)+r*nx,R*Math.cos(theta)+r*ny,r*nz)
      normals.push(nx,ny,nz)
      progress.push(fraction)
      colors.push(ink[0],ink[1],ink[2])
      if(row<turns){
        const a=(row+cap)*sides+j,b=(row+cap)*sides+(j+1)%sides
        if(row!==-cap) indices.push(a,b,a+sides)
        indices.push(b,b+sides,a+sides)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('pigment',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geometry.setAttribute('progress',new T.Float32BufferAttribute(progress,1))
  geometry.addGroup(0,fadeStart,0)
  geometry.addGroup(fadeStart,indices.length-fadeStart,1)
  return geometry
}

// All dimensions are in units of the tracked cover width.
export function createRing(T) {
  const root=new T.Group(),rotor=new T.Group()
  const sparks=createSparks(T)
  const {labels,glyphs,mark,shade,trim,strokes,trails}=createLettering(T)
  const {opacity,hops}=labels.material.uniforms
  const shutter={value:0}
  // During rotation every trail stays on the same plane as its letter.
  const exposure=new T.Mesh(trails,new T.ShaderMaterial({
    uniforms:{strokes:{value:strokes},shutter,opacity},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute float age;
      uniform float shutter,opacity;
      varying vec2 tex;
      varying float weight;
      mat2 rotateBy(float a){
        float c=cos(a),s=sin(a);
        return mat2(c,s,-s,c);
      }
      void main(){
        float angle=shutter*age;
        vec2 xy=rotateBy(-angle)*position.xy;
        vec4 eye=modelViewMatrix*vec4(xy,0.,1.);
        if(dot(normalMatrix*vec3(0.,0.,1.),eye.xyz)>0.)
          eye=modelViewMatrix*vec4(xy,-.0146,1.);
        gl_Position=projectionMatrix*eye;
        tex=uv;
        weight=(1.4-.8*age)*(1.-opacity)/${trails.instanceCount}.;
      }`,
    fragmentShader:`
      uniform sampler2D strokes;
      varying vec2 tex;
      varying float weight;
      void main(){
        float a=texture2D(strokes,tex).a*weight;
        if(a<.001)discard;
        gl_FragColor=vec4(.99,.995,1.,a);
      }`
  }))
  exposure.frustumCulled=false
  exposure.name='Rotational exposure'
  exposure.position.z=labels.position.z+.0138
  exposure.renderOrder=3
  exposure.visible=false
  rotor.add(exposure)

  // Use the same display-space ramp as the tube and the emitted sparks.
  const bytes=new Uint8Array(arc.length*4)
  arc.forEach((c,i)=>bytes.set([c>>16,c>>8&255,c&255,255],4*i))
  const ramp=new T.DataTexture(bytes,arc.length,1)
  ramp.magFilter=ramp.minFilter=T.LinearFilter
  ramp.needsUpdate=true
  root.add(rotor,mark)
  const cameraMode={value:0}
  const uniforms={shade:{value:shade},shutter,hops,ramp:{value:ramp},cameraMode,energy:{value:0},heat:{value:0}}
  const vert=`
    varying vec2 coord;
    varying vec3 eye,norm;
    void main(){
      coord=uv;
      norm=normalMatrix*normal;
      vec4 v=modelViewMatrix*vec4(position,1.);
      eye=-v.xyz;
      gl_Position=projectionMatrix*v;
    }`
  const finish=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      attribute vec3 pigment;
      attribute float progress;
      varying vec3 eye,norm,ink,local;
      varying float turn;
      void main(){
        turn=progress;
        local=position;
        ink=pigment;
        norm=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(position,1.);
        eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform float energy,heat;
      varying vec3 eye,norm,ink,local;
      varying float turn;
      uniform sampler2D shade,ramp;
      uniform float shutter;
      uniform vec4 hops[3];
      vec3 sampleInk(float at){
        return texture2D(ramp,vec2((max(0.,at)*24.+.5)/25.,.5)).rgb;
      }
      float lobe(vec3 v,vec3 axis,float p){return pow(max(0.,dot(v,normalize(axis))),p);}
      void main(){
        vec3 N=normalize(norm), V=normalize(eye);
        vec3 R=reflect(-V,N);
        float facing=clamp(dot(N,V),0.,1.);
        float diffuse=dot(N,normalize(vec3(-.42,.73,.75)));
        float rim=pow(1.-facing,3.);
        float sheen=lobe(R,vec3(-.5,.68,.55),17.)*.38
                   +lobe(R,vec3(.68,.58,.22),24.)*.22
                   +lobe(R,vec3(.85,-.35,-.64),7.)*.28;
        float strip=exp(-pow(abs((R.y-.71)*12.),2.))*.105*smoothstep(-.45,.6,R.z);
        // Integrate the colour moving through this point. The torus is
        // rotationally symmetric: lighting normals stay in camera space.
        vec3 dye=ink;
        if(shutter>0.){
          float arc=shutter*.159154943;
          dye=(ink+sampleInk(turn-.25*arc)+sampleInk(turn-.5*arc)
            +sampleInk(turn-.75*arc)+sampleInk(turn-arc))*.2;
        }
        vec3 base=dye*(.62+.26*diffuse+.24*facing);
        base*=1.-.32*rim;
        base+=vec3(1.,.96,.91)*(sheen+strip)*(.8+.2*dye);
        base+=vec3(.3,.5,.75)*rim*.52;

        base+=energy*(dye*.38+vec3(.125,.12,.08))+.12*heat*rim;
        float lift=0.;
        for(int i=0;i<3;i++){
          if(hops[i].z>0.){
            vec2 offset=local.xy+vec2(-.10,.145)*(.181-local.z)-hops[i].xy;
            lift=max(lift,hops[i].z*(1.-smoothstep(.023,.043,length(offset))));
          }
        }
        vec2 projected=local.xy+vec2(-.10,.145)*(.181+lift-local.z);
        float shadow=texture2D(shade,projected+.5).a;
        if(shutter>0.){
          float c=cos(.5*shutter),s=sin(.5*shutter);
          mat2 advance=mat2(c,s,-s,c);
          vec2 q=advance*projected;
          shadow=(shadow+texture2D(shade,q+.5).a+texture2D(shade,advance*q+.5).a)/3.;
        }
        base*=1.-(.21-.95*lift)*shadow*smoothstep(.0,.07,local.z);
        float alpha=1.-smoothstep(300./360.,1.,turn);
        if(alpha<.005)discard;
        gl_FragColor=vec4(base,alpha);
      }`
  })
  // Draw the green start and the floating type as solids first. Only the
  // red tail blends over them and the live camera, without hiding the cap.
  const tail=new T.ShaderMaterial({
    uniforms,vertexShader:finish.vertexShader,fragmentShader:finish.fragmentShader,
    transparent:true,depthWrite:true
  })
  const body=new T.Mesh(cappedTube(T),[finish,tail])
  body.name='Continuous ACE tube with hemispherical green start'
  body.position.z=ringMid
  rotor.add(body,labels)
  const plane = (width,z,fragment,order,extra={})=>{
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,vertexShader:vert,
      fragmentShader:`
        varying vec2 coord;
        uniform float energy,heat;
        uniform float cameraMode;
        // Soften the bloom over the translucent end of the tube.
        float coverage(vec2 p) {
          if(p.x>=0. || p.y<=0.)return 1.;
          float a=atan(-p.x,p.y);
          float cap=1.-smoothstep(.08,.47,a);
          return mix(smoothstep(0.,1.04719755,a),1.,cap);
        }
        vec3 haloColor(vec2 p) {
          vec2 dir=p/max(length(p),.001);
          float top=.5+.5*dir.y;
          vec3 warm=mix(vec3(1.,.49,.01),vec3(1.,.02,.33),top);
          vec3 cool=mix(vec3(1.,.72,.02),vec3(.02,1.,.48),top);
          cool.g+=.26*(1.-abs(dir.y));
          return mix(warm,cool,smoothstep(-.42,.03,dir.x));
        }
        void main(){`+fragment+'}',...extra
    })
    const m=new T.Mesh(new T.PlaneGeometry(width,width),material)
    m.position.z=z
    m.renderOrder=order
    root.add(m)
    return m
  }
  // The bloom stays at ring height. The pool below it is in light.js.
  const aura=plane(2.05,.158,`
    vec2 p=(coord-.5)*2.05;
    float l=length(p);
    float d=abs(l-.395);
    vec3 tint=haloColor(p);
    float nearLight=exp(-d*d*28.);
    float wide=exp(-d*d*8.5);
    float glow=(nearLight*(.21+1.06*energy)+wide*(.07+.42*energy))*smoothstep(.045,.27,l);
    gl_FragColor=vec4(tint,glow*mix(1.,.21,cameraMode)*coverage(p)*smoothstep(.115,.152,d)*(1.-smoothstep(.61,.90,l)));
  `,-2,{blending:T.AdditiveBlending,side:T.DoubleSide})
  const ticks=plane(1.23,.14,`
    vec2 d=(coord-.5)*1.23;
    float radius=length(d);
    float a=atan(d.y,d.x)*.15915494+.5;
    float t=abs(fract(a*120.+.5)-.5);
    float b=abs(fract(a*12.+.5)-.5);
    float major=1.-step(.04,b);
    float w=max(.012,fwidth(t)*.55);
    float g=(1.-smoothstep(.032,.032+w,t))*(1.-smoothstep(.004+.008*major,.006+.008*major,abs(radius-(.571+.003*major))));
    gl_FragColor=vec4(.75,.86,.95,(.38+.36*major)*g*(1.-.8*energy));
  `,1)
  root.add(sparks.root)
  // The title and its outline share a fixed centre axis. Distances are
  // in cover widths, so the rise follows the book normal and pinch zoom.
  const previewHeight=mark.position.z,arHeight=(ringMid+labels.position.z)*.5
  const maxRise=35/105
  let restHeight=previewHeight,rise=0
  function liftTitle(speed,dt,isAR,reduce){
    restHeight=isAR?arHeight:previewHeight
    const target=maxRise*clamp(speed/maxGestureSpeed)*(reduce?.5:1)
    // Smooth short finger impulses and let the letters settle on braking.
    const seconds=target>rise?.10:.16
    rise+=(target-rise)*(1-Math.exp(-dt/seconds))
    if(!target && rise<.00005)rise=0
    mark.position.z=restHeight+rise
  }
  // Each glyph rises and lands over three beats. Two extra beats let
  // the first and last glyphs complete their arcs within the same pass.
  const restSeconds=6,passSeconds=4
  const beatsPerSecond=(glyphs.length+2)/passSeconds
  // At 10 beats/s: 125 ms up, 50 ms at the apex, 125 ms down.
  const halfHop=1.5,travelBeats=1.25
  let stillSince=null,lastCrest=null
  function clearHops(){
    if(lastCrest===null)return
    for(const h of hops.value)h.set(0,0,0,-1)
    lastCrest=null
  }
  function cancelIdle(){
    stillSince=null
    clearHops()
  }
  function idleTime(t){
    return stillSince===null?-1:(t-stillSince)%(restSeconds+passSeconds)-restSeconds
  }
  function hopping(t){
    // Also draw the landing frame before the desktop preview slows down.
    return lastCrest!==null || idleTime(t)>=0
  }
  function idleWave(t,wheel,reduce){
    if(wheel.displaySpeed || wheel.pressed || wheel.reverse || wheel.spring || wheel.springVelocity){
      cancelIdle()
      return
    }
    stillSince??=t
    const elapsed=idleTime(t)
    if(elapsed<0)return clearHops()
    let cursor=elapsed*beatsPerSecond-halfHop
    // Recover a missed beat on the next frame without extending the pass.
    const next=(lastCrest??-1)+1
    if(Math.round(cursor)>next)cursor=next
    lastCrest=Math.round(cursor)
    for(let i=0;i<3;i++){
      const index=lastCrest+i-1,glyph=glyphs[index]
      const h=hops.value[i]
      if(!glyph){
        h.set(0,0,0,-1)
        continue
      }
      // Mirror the easing curve around the crest. Only this glyph holds
      // at the top while its neighbours keep rising and falling.
      const u=clamp((halfHop-Math.abs(cursor-index))/travelBeats)
      const height=(reduce?.020:.080)*u*u*(3-2*u)
      h.set(glyph.x,glyph.y,height,index)
    }
  }
  let level=0,heat=0,phase=0
  function setExposure(speed,reduce){
    // A fixed virtual exposure time avoids longer trails on dropped frames.
    // Keep the bevels solid and the type crisp at low speeds.
    const x=clamp((speed-8)/11)
    const blend=x*x*(3-2*x)*(reduce?.32:1)
    shutter.value=blend*speed*.0075
    exposure.visible=shutter.value>.002
    labels.material.transparent=exposure.visible
    opacity.value=exposure.visible?1-.49*blend:1
  }
  function reset(){
    level=heat=phase=rise=0
    cancelIdle()
    mark.position.z=restHeight
    setExposure(0,false)
    sparks.reset()
  }
  function update(t,dt,wheel,isAR,reduce,zoom=1){
    const speed=wheel.displaySpeed
    setExposure(speed,reduce)
    const strength=clamp((speed-2)/8.5)
    phase+=dt*(.95+strength*1.35)*tau
    const full=clamp((speed-10)/2)
    const pulse=reduce?.75:.60+.40*Math.sin(phase)
    const target=strength*((1-full)*pulse+full)
    level+=(target-level)*(1-Math.exp(-dt*15))
    heat+=(clamp((speed-sparkStart)/3)-heat)*(1-Math.exp(-dt*14))
    uniforms.energy.value=level
    uniforms.heat.value=heat
    rotor.rotation.z=aura.rotation.z=wheel.angle
    cameraMode.value=isAR?1:0
    liftTitle(speed,dt,isAR,reduce)
    idleWave(t,wheel,reduce)
    trim.visible=isAR
    ticks.visible=!isAR
    const impacts=sparks.update(t,dt,heat<.03?0:heat*(reduce?.36:1),wheel.angle,speed,isAR,zoom)
    return {level,heat,full,impacts}
  }
  return {root,mark,update,reset,cancelIdle,hopping,colors:arc,sampleLights:sparks.sampleLights}
}
