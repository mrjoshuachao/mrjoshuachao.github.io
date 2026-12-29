// Each impact is a short-lived spot of light on the book plane. Use one
// instanced draw, so distant hits are not clipped by the small texture used
// for the ambient reflection. Coordinates and sizes are in cover widths.
export function createLandings(T,now,lift){
  const capacity=1024, duration=.096
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    -1,-1,0, 1,-1,0, 1,1,0, -1,1,0
  ],3))
  geometry.setIndex([0,1,2,0,2,3])
  function attribute(name){
    const a=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
    a.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name,a)
    return a
  }
  const spot=attribute('spot'),color=attribute('radiance')
  const zoom={value:1}
  const material=new T.ShaderMaterial({
    uniforms:{now,lift,zoom,duration:{value:duration}},
    transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    vertexShader:`
      attribute vec4 spot, radiance;
      uniform float now, lift, zoom, duration;
      varying vec2 offset;
      varying vec3 energy;
      void main(){
        float age=(now-spot.w)/duration;
        if(age<0. || age>=1.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        offset=position.xy;
        energy=radiance.rgb*radiance.a*(1.-age)*(1.-age);
        vec2 p=(spot.xy+offset*spot.z)/zoom;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,-lift,1.);
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying vec3 energy;
      void main(){
        float d=dot(offset,offset);
        if(d>=1.)discard;
        float falloff=exp(-4.5*d)*(1.-smoothstep(.55,1.,d));
        gl_FragColor=vec4(energy*falloff,0.);
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='ACE • light at each landing'
  mesh.frustumCulled=false
  mesh.renderOrder=-80
  let cursor,latest,dirty
  function reset(){
    geometry.instanceCount=cursor=0
    latest=-Infinity
    mesh.visible=dirty=false
  }
  reset()
  function add(hit,remaining){
    // Reuse slots and copy the hit immediately. A short hop may generate
    // more than one strike in a single frame. Show both even at low FPS.
    const birth=now.value-Math.min(remaining,.016)
    spot.setXYZW(cursor,hit.x,hit.y,hit.radius,birth)
    color.setXYZW(cursor,hit.r,hit.g,hit.b,hit.brightness)
    latest=Math.max(latest,birth)
    cursor=(cursor+1)%capacity
    geometry.instanceCount=Math.min(capacity,geometry.instanceCount+1)
    dirty=true
  }
  function update(scale){
    zoom.value=scale
    mesh.visible=now.value-latest<duration
    if(dirty)spot.needsUpdate=color.needsUpdate=true
    dirty=false
  }
  return {mesh,add,update,reset}
}
