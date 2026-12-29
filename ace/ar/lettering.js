import {words,title} from './outlines.js?v=4a2f7c2ea7e83e88'

// The artwork uses a radius of 1248 px for the centreline of the ring.
const scale=.395/1248
function glyphLayout(){
  const glyphs=[]
  const parts=words.map(([outline])=>{
    let left=Infinity,bottom=Infinity,right=-Infinity,top=-Infinity
    for(let i=0;i<outline.length;i+=2){
      const x=outline[i]*scale,y=outline[i+1]*scale
      left=Math.min(left,x);right=Math.max(right,x)
      bottom=Math.min(bottom,y);top=Math.max(top,y)
    }
    const x=(left+right)/2,y=(bottom+top)/2
    // The island inside the cut-out 4 shares its badge's motion.
    let glyph=glyphs.find(g=>Math.hypot(g.x-x,g.y-y)<.01)
    if(!glyph){
      glyph={x,y,radius:Math.max(right-left,top-bottom)*.5+.002,parts:[]}
      glyphs.push(glyph)
    }
    return glyph
  })
  parts.forEach((g,i)=>g.parts.push(words[i]))
  // Only letters hop at rest. The contour IDs follow reading order here.
  const letters=[
    24,17,8,35,4,16,19,       // CURIOUS
    11,21,6,37,23,            // REMIX
    22,7,12,15,34,13,36,26,20,// EMPATHIZE
    18,33,5,9,28,25,10,14,27,32 // STORYCRAFT
  ].map(i=>parts[i])
  letters.forEach((g,i)=>g.idleIndex=i)
  return {glyphs,parts,letters}
}

// Stamp one small quad per glyph at each exposure time. All the stamps
// share one draw call. An atlas keeps nearby glyphs out of each trail.
function makeTrails(T,glyphs){
  const canvas=document.createElement('canvas')
  const cols=8,rows=8,cell=128,pad=6
  canvas.width=cols*cell;canvas.height=rows*cell
  const ctx=canvas.getContext('2d')
  const pos=[],uv=[],indices=[]
  for(const [i,g] of glyphs.entries()){
    const u=(i%cols+.5)*cell,v=(Math.floor(i/cols)+.5)*cell
    const k=(cell/2-pad)/g.radius
    ctx.beginPath()
    for(const part of g.parts)for(const contour of part){
      ctx.moveTo(u+(scale*contour[0]-g.x)*k,v-(scale*contour[1]-g.y)*k)
      for(let j=2;j<contour.length;j+=2)
        ctx.lineTo(u+(scale*contour[j]-g.x)*k,v-(scale*contour[j+1]-g.y)*k)
      ctx.closePath()
    }
    ctx.fill('evenodd')
    for(const dx of [-g.radius,g.radius])for(const dy of [-g.radius,g.radius]){
      pos.push(g.x+dx,g.y+dy,0)
      uv.push((u+dx*k)/canvas.width,1-(v-dy*k)/canvas.height)
    }
    const a=i*4
    indices.push(a,a+2,a+1,a+2,a+3,a+1)
  }
  const trails=new T.InstancedBufferGeometry()
  trails.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  trails.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  trails.setIndex(indices)
  const samples=16
  const ages=Float32Array.from({length:samples},(_,i)=>(samples-i-.5)/samples)
  trails.setAttribute('age',new T.InstancedBufferAttribute(ages,1))
  trails.instanceCount=samples
  return {trails,strokes:new T.CanvasTexture(canvas)}
}

// Build true solids with cut-through counters, including the numbered badges.
export function createLettering(T) {
  const {glyphs,parts,letters}=glyphLayout()
  const material=new T.ShaderMaterial({
    uniforms:{opacity:{value:1}},
    vertexShader:`
      #ifdef IDLE_HOP
        attribute float idleIndex;
        uniform vec4 hops[3];
      #endif
      varying vec3 N;
      varying float top;
      void main() {
        top=normal.z;
        N=normalMatrix*normal;
        vec3 p=position;
        #ifdef IDLE_HOP
          for(int i=0;i<3;i++){
            if(idleIndex==hops[i].w)p.z+=hops[i].z;
          }
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float opacity;
      varying vec3 N;
      varying float top;
      void main() {
        vec3 n=normalize(N);
        float key=dot(n,normalize(vec3(-.55,.72,.56)));
        float bounce=dot(n,normalize(vec3(.92,-.3,.32)));
        vec3 side=vec3(.43,.47,.55)+vec3(.22,.22,.2)*key+vec3(.09,.1,.1)*max(bounce,0.);
        float edge=smoothstep(.08,.98,abs(top));
        vec3 face=vec3(.992,.996,1.);
        gl_FragColor=vec4(mix(side,face,edge),opacity);
      }`
  })
  function solid(data,scale,depth,bevel,z,thickness=bevel) {
    function path(actual,coords) {
      actual.moveTo(coords[0]*scale,coords[1]*scale)
      for(let i=2;i<coords.length;i+=2) actual.lineTo(coords[i]*scale,coords[i+1]*scale)
      actual.closePath()
      return actual
    }
    const shapes=data.map(([border,...holes])=>{
      const shape=path(new T.Shape(),border)
      shape.holes=holes.map(h=>path(new T.Path(),h))
      return shape
    })
    const geometry=new T.ExtrudeGeometry(shapes,{
      depth,steps:1,bevelEnabled:true,bevelSize:bevel,bevelThickness:thickness,bevelSegments:1
    })
    geometry.deleteAttribute('uv')
    if(data===words){
      // ExtrudeGeometry emits caps then walls for each shape. Give every
      // vertex of both groups the same index so the letter hops as a unit.
      const order=new Int8Array(geometry.attributes.position.count)
      for(const [i,part] of parts.entries()){
        const face=geometry.groups[2*i],walls=geometry.groups[2*i+1]
        order.fill(part.idleIndex??-1,face.start,walls.start+walls.count)
      }
      geometry.setAttribute('idleIndex',new T.BufferAttribute(order,1))
    }
    geometry.clearGroups()
    const mesh=new T.Mesh(geometry,material)
    mesh.position.z=z
    return mesh
  }
  // 105 mm cover: 1.4 mm lettering, 6.3 mm of air above the tube.
  const labels=solid(words,scale,.013,.00070,.341)
  // Only the rotating labels share their exposure with the shutter pass.
  // The central title keeps the original opaque material and depth.
  labels.material=material.clone()
  labels.material.defines.IDLE_HOP=1
  // Each entry contains the glyph centre, rise, and reading-order index.
  labels.material.uniforms.hops={value:Array.from({length:3},()=>new T.Vector4(0,0,0,-1))}
  labels.frustumCulled=false
  labels.renderOrder=2
  const mark=solid(title,.000270,.005,.00036,.220)
  // The white title can sit directly over white paper in a top-down view.
  // A thin bevel behind the face gives it contrast without shading the book.
  // Inset the dark outline between the two white faces so the underside
  // also shows the white extruded letters.
  const trim=solid(title,.000270,.002,.0036,.0015,.00035)
  // Match the other display-referred shaders with or without the lens pass.
  trim.material=new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'void main(){gl_FragColor=vec4(.204,.192,.239,1.);}'
  })
  trim.visible=false
  mark.add(trim)
  labels.name='Floating cycle lettering'
  mark.name='ACE Learning Cycle'
  // A soft, projected cast shadow makes the gap visible from directly above.
  // Keep only the blurred silhouette. The original strokes lie off-canvas.
  function silhouette(){
    const mask=document.createElement('canvas')
    mask.width=mask.height=1024
    const ctx=mask.getContext('2d')
    const shift=1200
    ctx.shadowColor='black'
    ctx.shadowBlur=23
    ctx.shadowOffsetX=-shift
    const pixels=1024*scale
    ctx.beginPath()
    for(const glyph of words)for(const contour of glyph){
      ctx.moveTo(512+shift+contour[0]*pixels,512-contour[1]*pixels)
      for(let i=2;i<contour.length;i+=2)ctx.lineTo(512+shift+contour[i]*pixels,512-contour[i+1]*pixels)
      ctx.closePath()
    }
    ctx.fill('evenodd')
    return new T.CanvasTexture(mask)
  }
  return {labels,letters,mark,shade:silhouette(),trim,...makeTrails(T,glyphs)}
}
