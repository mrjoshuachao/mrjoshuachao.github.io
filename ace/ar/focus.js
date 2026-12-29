// The camera feed is a separate native layer. Work only on the premultiplied
// WebGL overlay, leaving both tracking pixels and the HTML controls untouched.
export function createFocus(T, renderer, ring) {
  const gl=renderer.getContext()
  if(!renderer.capabilities.isWebGL2 && !renderer.extensions.has('WEBGL_depth_texture'))
    return {draw:(scene,camera)=>renderer.render(scene,camera),release(){}}

  const point=new T.Vector3(), size=new T.Vector2()
  const u={
    colorMap:{value:null},depthMap:{value:null},
    pixel:{value:new T.Vector2()}, range:{value:new T.Vector2()},
    focus:{value:0},unit:{value:0}, aperture:{value:0},
    bounds:{value:new T.Vector4()}
  }
  const material=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,blending:T.NoBlending,toneMapped:false,uniforms:u,
    vertexShader:`
      varying vec2 coord;
      void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D colorMap;
      uniform highp sampler2D depthMap;
      uniform vec2 pixel,range;
      uniform float focus,unit,aperture;
      uniform vec4 bounds;
      // Camera-space distance from the focal plane, in scaled book widths.
      // The near side spreads a little more for the same depth offset.
      float radius(vec2 uv) {
        float d=texture2D(depthMap,uv).x;
        if(d>=1.) return 0.;
        float z=range.x/(1.-d*range.y);
        float offset=abs(z-focus)/unit;
        return aperture*clamp((offset-.105)*2.35*focus/z,0.,1.);
      }
      void main(){
        vec4 center=texture2D(colorMap,coord);
        gl_FragColor=center;
        if(any(greaterThan(abs(coord-bounds.xy),bounds.zw))) return;
        float r=radius(coord);
        // Extend defocus across silhouettes into empty pixels. Never borrow
        // a blur radius for sharp, in-focus geometry in front of the rim.
        if(r<.05 && texture2D(depthMap,coord).x>=1.){
          vec2 d=pixel*aperture*.6;
          r=max(max(radius(coord+vec2(d.x,0.)),radius(coord-vec2(d.x,0.))),
                max(radius(coord+vec2(0.,d.y)),radius(coord-vec2(0.,d.y))));
        }
        if(r<.05) return;
        vec2 v=pixel*r;
        // Symmetric aperture samples with a small, sharper core.
        vec4 c=center*2.;
        c+=texture2D(colorMap,coord+v*vec2(.36,.13));
        c+=texture2D(colorMap,coord-v*vec2(.36,.13));
        c+=texture2D(colorMap,coord+v*vec2(-.13,.36));
        c+=texture2D(colorMap,coord-v*vec2(-.13,.36));
        c+=texture2D(colorMap,coord+v*vec2(.82,-.17));
        c+=texture2D(colorMap,coord-v*vec2(.82,-.17));
        c+=texture2D(colorMap,coord+v*vec2(.26,.80));
        c+=texture2D(colorMap,coord-v*vec2(.26,.80));
        c+=texture2D(colorMap,coord+v*vec2(.65,.53));
        c+=texture2D(colorMap,coord-v*vec2(.65,.53));
        c+=texture2D(colorMap,coord+v*vec2(-.51,.66));
        c+=texture2D(colorMap,coord-v*vec2(-.51,.66));
        gl_FragColor=c/14.;
      }`
  })
  const screen=new T.Scene(), lens=new T.Camera()
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  screen.add(quad)
  let target,disabled=false
  function release(){
    target?.dispose()
    target=null
    u.colorMap.value=u.depthMap.value=null
  }
  function draw(scene,camera){
    renderer.getDrawingBufferSize(size)
    if(disabled || !size.x || !size.y)return renderer.render(scene,camera)
    ring.mark.getWorldPosition(point).applyMatrix4(camera.matrixWorldInverse)
    const z=-point.z, unit=ring.root.matrixWorld.getMaxScaleOnAxis()
    if(z<=camera.near || !unit)return renderer.render(scene,camera)
    const w=size.x,h=size.y
    const diameter=unit*camera.projectionMatrix.elements[5]*h/(2*z)
    // A solid two-pixel blur would erase lettering on very distant models.
    u.aperture.value=Math.min(2.3*renderer.getPixelRatio(),diameter*.008)
    u.pixel.value.set(1/w,1/h)
    u.range.value.set(camera.near,1-camera.near/camera.far)
    u.focus.value=z
    u.unit.value=unit
    point.applyMatrix4(camera.projectionMatrix)
    const reach=diameter*.93+5
    u.bounds.value.set(point.x*.5+.5,point.y*.5+.5,reach/w,reach/h)
    if(!target || target.width!==w || target.height!==h){
      release()
      target=new T.WebGLRenderTarget(w,h,{
        samples:Math.min(2,renderer.capabilities.maxSamples||0),
        depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)
      })
      u.colorMap.value=target.texture
      u.depthMap.value=target.depthTexture
      renderer.setRenderTarget(target)
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
        renderer.setRenderTarget(null)
        release()
        disabled=true
        return renderer.render(scene,camera)
      }
    }else renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(screen,lens)
  }
  return {draw,release}
}
