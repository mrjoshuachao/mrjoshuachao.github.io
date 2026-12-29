import {createSparks} from './sparks.js'
const tau = Math.PI*2
const clamp=x=>Math.min(1,Math.max(0,x))

// All dimensions are in units of the tracked cover width.
export function createRing(T) {
  const root = new T.Group()
  const sparks=createSparks(T)
  const texture = new T.TextureLoader().load('./cycle.webp')
  texture.anisotropy=4
  // Sample the supplied artwork as display RGB. The studio lighting and
  // specular highlights below are authored in this colour space.
  const uniforms={art:{value:texture},energy:{value:0},heat:{value:0}}
  const geometry = new T.TorusGeometry(.395,.12,64,224)
  const pos=geometry.getAttribute('position')
  const uv=geometry.getAttribute('uv')
  // Original image centre (1908.5, 1908.5). Keep text near the crown of
  // the tube and extend its coloured edges around the return surface.
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i), r=Math.hypot(x,y)
    const s=(r-.395)/.12
    const radius=1248+364*(.78*s+.22*s**3)
    uv.setXY(i,(1908.5+radius*x/r)/3840,1-(1908.5-radius*y/r)/3840)
  }
  const vert=`
    varying vec2 coord;
    varying vec3 eye, norm;
    void main(){
      coord=uv;
      norm=normalize(normalMatrix*normal);
      vec4 v=modelViewMatrix*vec4(position,1.);
      eye=-v.xyz;
      gl_Position=projectionMatrix*v;
    }`
  const body=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,vertexShader:vert,
    fragmentShader:`
      uniform sampler2D art;
      uniform float energy,heat;
      varying vec2 coord;
      varying vec3 eye,norm;
      float lobe(vec3 v,vec3 axis,float p){return pow(max(0.,dot(v,normalize(axis))),p);}
      void main(){
        vec3 N=normalize(norm), V=normalize(eye);
        vec3 R=reflect(-V,N);
        float facing=clamp(dot(N,V),0.,1.);
        vec3 ink=texture2D(art,coord).rgb;
        float type=smoothstep(.77,.96,min(min(ink.r,ink.g),ink.b));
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
        base=mix(base,vec3(1.),type*.92);
        base+=energy*(ink*.38+vec3(.125,.12,.08))+.12*heat*rim;
        gl_FragColor=vec4(base,1.);
      }`
  }))
  body.position.z=.16
  root.add(body)
  const plane = (width,z,fragment,order,extra={})=>{
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,vertexShader:vert,
      fragmentShader:`
        varying vec2 coord;
        uniform sampler2D art;
        uniform float energy,heat;
        vec3 haloColor(vec2 p) {
          vec2 dir=p/max(length(p),.001);
          vec3 tint=texture2D(art,vec2(.497,.503)+dir*.39).rgb;
          // Diffuse the boundary between red and green in the cast light.
          float seam=smoothstep(.90,.995,dir.y);
          vec3 blend=mix(vec3(.95,.02,.39),vec3(.0,.96,.64),smoothstep(-.32,-.02,dir.x));
          return mix(tint,blend,seam);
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
    vec2 p=(coord-.5)*1.5-vec2(.017,-.03);
    float d=(length(p)-.39);
    gl_FragColor=vec4(.025,.015,.05,.58*exp(-d*d*45.)*(1.-.5*energy));
  `,-4)
  const aura=plane(2.05,.158,`
    vec2 p=(coord-.5)*2.05;
    float l=length(p);
    float d=abs(l-.395);
    vec3 tint=haloColor(p);
    float nearLight=exp(-d*d*28.);
    float wide=exp(-d*d*8.5);
    float glow=(nearLight*(.21+1.06*energy)+wide*(.07+.42*energy))*smoothstep(.045,.27,l);
    gl_FragColor=vec4(tint,glow*(1.-smoothstep(.61,.90,l)));
  `,-2,{blending:T.AdditiveBlending})
  // On bright camera images a pigmented halo is visible even on white paper.
  const spill=plane(1.65,.10,`
    vec2 p=(coord-.5)*1.65;
    float r=length(p);
    float d=abs(r-.395);
    vec3 c=haloColor(p);
    gl_FragColor=vec4(c,.82*energy*exp(-d*d*21.)*(1.-smoothstep(.65,.79,r)));
  `,-3)
  // The central logotype stays readable and separate from the rotating ring.
  const mark=plane(.412,.164,`
    vec2 p=(coord-.5);
    vec3 color=texture2D(art,.5+p*.382).rgb;
    float v=max(max(color.r,color.g),color.b);
    float a=1.-smoothstep(.17,.70,v);
    gl_FragColor=vec4(vec3(1.),a);
  `,2)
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
    body.rotation.z=aura.rotation.z=spill.rotation.z=wheel.angle
    ticks.visible=mark.visible=!isAR
    shadow.visible=spill.visible=isAR
    sparks.update(t,dt,heat<.03?0:heat*(reduce?.36:1),wheel.angle,speed)
    return {level,heat,full}
  }
  return {root,update,reset}
}
