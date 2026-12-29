import {createSparks} from './sparks.js'
import {createLettering} from './lettering.js'
const tau=Math.PI*2
const clamp=x=>Math.min(1,Math.max(0,x))

// Colour samples from the supplied six-colour ACE arc. The curved surface
// has vertex colours only. No letter or number is mapped onto the tube.
const arc=[0x00f4a4,0x27f86e,0x45fb45,0x5afd28,0x66fe18,0x6afd14,
  0x8bec0e,0x9be50c,0xc0d406,0xe2c101,0xf1b200,0xf5a403,0xf59f04,
  0xf99805,0xff850b,0xff7a0f,0xff6518,0xff5320,0xff4c24,0xff392c,
  0xfe372e,0xfd3036,0xfa2543,0xf61558,0xf20072]
function channel(c,i){return ((c>>(16-8*i))&255)/255}
// A single continuous sweep. The last latitude of the hemisphere IS the
// first cross section of the green arc. They share vertices and normals.
function cappedTube(T) {
  const R=.395, r=.12, sides=64, cap=28, turns=288
  const vertices=[],normals=[],colors=[],progress=[],indices=[]
  let fadeStart=0
  for(let row=-cap;row<=turns;row++) {
    const fraction=Math.max(0,row/turns)
    const theta=fraction*tau
    const beta=Math.min(0,row/cap)*Math.PI*.5
    const t=fraction*(arc.length-1),k=Math.min(arc.length-2,Math.floor(t))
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
      for(let q=0;q<3;q++)colors.push(channel(arc[k],q)*(k+1-t)+channel(arc[k+1],q)*(t-k))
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
  const {labels,mark,shade}=createLettering(T)
  root.add(rotor,mark)
  const offset=new T.Vector2(.017,-.03)
  const uniforms={shade:{value:shade},shadowOffset:{value:offset},energy:{value:0},heat:{value:0}}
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
      uniform sampler2D shade;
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
        vec3 base=ink*(.62+.26*diffuse+.24*facing);
        base*=1.-.32*rim;
        base+=vec3(1.,.96,.91)*(sheen+strip)*(.8+.2*ink);
        base+=vec3(.3,.5,.75)*rim*.52;

        base+=energy*(ink*.38+vec3(.125,.12,.08))+.12*heat*rim;
        vec2 projected=local.xy+vec2(-.10,.145)*(.181-local.z);
        float shadow=texture2D(shade,projected+.5).a;
        base*=1.-.21*shadow*smoothstep(.24,.92,N.z);
        float alpha=1.-smoothstep(300./360.,1.,turn);
        gl_FragColor=vec4(base,alpha);
      }`
  })
  // Draw the green start and the floating type as solids first. Only the
  // red tail blends over them and the live camera, without hiding the cap.
  const tail=new T.ShaderMaterial({
    uniforms,vertexShader:finish.vertexShader,fragmentShader:finish.fragmentShader,
    transparent:true,depthWrite:false
  })
  const body=new T.Mesh(cappedTube(T),[finish,tail])
  body.name='Continuous ACE tube with hemispherical green start'
  body.position.z=.16
  rotor.add(body,labels)
  const plane = (width,z,fragment,order,extra={})=>{
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,vertexShader:vert,
      fragmentShader:`
        varying vec2 coord;
        uniform float energy,heat;
        uniform vec2 shadowOffset;
        // The tail transmits light to the book. Its shadow and cast glow
        // soften as well, except directly under the solid green cap.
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
  // Contact occlusion on the book, and chromatic light cast around the rim.
  const shadow=plane(1.5,.003,`
    vec2 p=(coord-.5)*1.5-shadowOffset;
    float d=(length(p)-.39);
    gl_FragColor=vec4(.025,.015,.05,.58*exp(-d*d*45.)*(1.-.5*energy)*coverage(p));
  `,-4)
  const aura=plane(2.05,.158,`
    vec2 p=(coord-.5)*2.05;
    float l=length(p);
    float d=abs(l-.395);
    vec3 tint=haloColor(p);
    float nearLight=exp(-d*d*28.);
    float wide=exp(-d*d*8.5);
    float glow=(nearLight*(.21+1.06*energy)+wide*(.07+.42*energy))*smoothstep(.045,.27,l);
    gl_FragColor=vec4(tint,glow*coverage(p)*smoothstep(.115,.152,d)*(1.-smoothstep(.61,.90,l)));
  `,-2,{blending:T.AdditiveBlending})
  // On bright camera images a pigmented halo is visible even on white paper.
  const spill=plane(1.65,.10,`
    vec2 p=(coord-.5)*1.65;
    float r=length(p);
    float d=abs(r-.395);
    vec3 c=haloColor(p);
    gl_FragColor=vec4(c,.82*energy*coverage(p)*exp(-d*d*21.)*smoothstep(.1,.15,d)*(1.-smoothstep(.65,.79,r)));
  `,-3)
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
  let level=0,heat=0,phase=0
  function reset(){level=heat=phase=0;sparks.reset()}
  function update(t,dt,wheel,isAR,reduce){
    const speed=wheel.displaySpeed
    const strength=clamp((speed-2)/8.5)
    phase+=dt*(.95+strength*1.35)*tau
    const full=clamp((speed-10)/2)
    const pulse=reduce?.75:.60+.40*Math.sin(phase)
    const target=strength*((1-full)*pulse+full)
    level+=(target-level)*(1-Math.exp(-dt*15))
    heat+=(clamp((speed-11.8)/3)-heat)*(1-Math.exp(-dt*14))
    uniforms.energy.value=level
    uniforms.heat.value=heat
    rotor.rotation.z=aura.rotation.z=spill.rotation.z=shadow.rotation.z=wheel.angle
    const c=Math.cos(wheel.angle),s=Math.sin(wheel.angle)
    offset.set(.017*c-.03*s,-.017*s-.03*c)
    ticks.visible=mark.visible=!isAR
    shadow.visible=spill.visible=isAR
    sparks.update(t,dt,heat<.03?0:heat*(reduce?.36:1),wheel.angle,speed)
    return {level,heat,full}
  }
  return {root,update,reset}
}
