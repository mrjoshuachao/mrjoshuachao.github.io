import {words,title} from './outlines.js?v=4a2f7c2ea7e83e88'

// Build true solids from the outlines in the artwork. All front faces are
// coplanar. Counters, including the numbers in the badges, are cut through.
export function createLettering(T) {
  const material=new T.ShaderMaterial({
    uniforms:{opacity:{value:1}},
    vertexShader:`
      varying vec3 N;
      varying float top;
      void main() {
        top=normal.z;
        N=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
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
    geometry.clearGroups()
    const mesh=new T.Mesh(geometry,material)
    mesh.position.z=z
    return mesh
  }
  // 105 mm cover: 1.4 mm lettering, 6.3 mm of air above the tube.
  const labels=solid(words,.395/1248,.013,.00070,.341)
  // Only the rotating labels share their exposure with the shutter pass.
  // The central title keeps the original opaque material and depth.
  labels.material=material.clone()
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
  function silhouette(soft){
    const mask=document.createElement('canvas')
    mask.width=mask.height=1024
    const ctx=mask.getContext('2d')
    const shift=soft?1200:0
    if(soft){
      ctx.shadowColor='black'
      ctx.shadowBlur=23
      ctx.shadowOffsetX=-shift
    }
    const scale=1024*.395/1248
    ctx.beginPath()
    for(const glyph of words)for(const contour of glyph){
      ctx.moveTo(512+shift+contour[0]*scale,512-contour[1]*scale)
      for(let i=2;i<contour.length;i+=2)ctx.lineTo(512+shift+contour[i]*scale,512-contour[i+1]*scale)
      ctx.closePath()
    }
    ctx.fill('evenodd')
    return new T.CanvasTexture(mask)
  }
  return {labels,mark,shade:silhouette(true),strokes:silhouette(false),trim}
}
