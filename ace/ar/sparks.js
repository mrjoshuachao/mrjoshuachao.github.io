import {maxGestureSpeed} from './motion.js?v=a1b849944488c95e'
import {launch,advance,createBouncePlan,flashTime} from './bounce.js?v=7e05c65856980d33'
import {ringMid,ringLift,tubeRadius} from './pose.js?v=3d34745437d8611f'

export const sparkStart=11.8

// The ring lies in XY, one card-width per unit. Each instance carries its
// launch state; the GPU draws both the hot tip and its short exposure trail.
export function createSparks(THREE) {
  const root = new THREE.Group()
  root.name = 'ACE • sparks'
  // At 4× zoom the highest launch (6.1 widths/s) plus four bounces
  // on the table and the final fade take <1.06 s. Keep another 80 ms
  // of births in the pool so no live particle is overwritten on a slow frame.
  const lifetime=1.08, capacity=768
  const plan = createBouncePlan()
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -1,-1,0, 1,-1,0, 1,1,0, -1,1,0
  ], 3))
  geometry.setIndex([0,1,2,0,2,3])
  const attribute = (name, count) => {
    const data = new THREE.InstancedBufferAttribute(new Float32Array(capacity * count), count)
    data.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute(name, data)
    return data
  }
  const origin = attribute('launch', 4)
  const velocity = attribute('velocity', 4)
  const shape = attribute('shape', 4)
  const tint = attribute('tint', 3)
  const epoch = {value: 0}
  const lift = {value: 0}
  const embers=Array.from({length:capacity},()=>({active:false}))
  const material = new THREE.ShaderMaterial({
    uniforms: {now: epoch, lift},
    transparent: true, depthWrite: false, depthTest: true, toneMapped: false,
    // Keep a pigmented edge against light camera footage while letting the
    // hot core and soft halo add energy to darker backgrounds.
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    vertexShader: `
      uniform float now;
      uniform float lift;
      attribute vec4 launch, velocity, shape;
      attribute vec3 tint;
      varying vec4 vColor;
      varying vec4 vShape;

      // Closed-form motion under linear air resistance and gravity.
      vec3 trajectory(float age) {
        const float k = 1.85;
        float glide = (1.0 - exp(-k * age)) / k;
        vec3 p = launch.xyz + velocity.xyz * glide;
        float drop = 2.35 * (age - glide) / k;
        p.z -= drop;
        return p;
      }

      void main() {
        float age = now - launch.w;
        if (age < 0.0 || age >= velocity.w) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        float phase = age / velocity.w;
        // A negative shutter marks a falling ember. Its position, trail and
        // impact illumination come from the same collision solver.
        bool falling=shape.y<0.;
        if(falling)phase=0.;
        vec3 p=falling?launch.xyz:trajectory(age);
        vec3 past=falling?velocity.xyz:trajectory(max(0.,age-shape.y));
        vec3 head = (modelViewMatrix * vec4(p, 1.0)).xyz;
        vec3 tail = (modelViewMatrix * vec4(past,1.)).xyz;
        // Work in the camera plane. The correction for perspective keeps
        // ribbons aligned at oblique angles and under MindAR's anchor scale.
        vec2 axis = head.xy - tail.xy * (head.z / min(tail.z, -0.0001));
        float span = length(axis);
        vec2 dir = span > 0.00001 ? axis / span : vec2(1.0, 0.0);
        float unit = length(modelViewMatrix[0].xyz);
        float width = shape.x * unit * (1.0 - 0.46 * phase);
        float reach = mix(4.5, 8.0, shape.z);
        float trail = span / max(0.000001, width);
        vec2 q = vec2(position.x * reach + min(position.x, 0.0) * trail, position.y * reach);
        head.xy += width * (dir * q.x + vec2(-dir.y, dir.x) * q.y);
        gl_Position = projectionMatrix * vec4(head, 1.0);
        float pulse = 0.84 + 0.16 * sin(age * 58.0 + launch.w * 257.0);
        float height = p.z + lift;
        float fade = (1.0 - smoothstep(0.27, 1.0, phase)) * smoothstep(0.0,0.065,height);
        vColor = vec4(tint, (falling?1.:pulse*fade)*shape.w);
        vShape = vec4(q, trail, shape.z);
      }
    `,
    fragmentShader: `
      varying vec4 vColor;
      varying vec4 vShape;
      void main() {
        vec2 p = vShape.xy;
        float len = max(0.001, vShape.z);
        float s = clamp(1.0 + p.x / len, 0.0, 1.0);
        float r2 = dot(p,p);
        float core = exp2(-1.8 * r2);
        float haze = exp2(-0.24 * r2);
        float taper = p.y / (0.20 + 0.60 * s);
        float tail = s * exp2(-taper * taper) * step(p.x, 0.0);
        float glow = s * exp2(-0.28 * p.y * p.y) * step(p.x,0.0);
        float rays = 0.0;
        if (vShape.w > 0.5) {
          vec2 d = abs(p);
          rays = exp2(-3.0 * min(d.x,d.y) - 0.07 * r2);
        }
        float light = max(core, max(tail * 0.81, rays));
        float halo = max(haze, glow);
        float alpha = vColor.a * min(1.0, light * 1.4 + halo * 0.32);
        if (alpha < 0.008) discard;
        vec3 rgb = mix(vColor.rgb, vec3(1.0,0.975,0.84), light * light);
        gl_FragColor = vec4(rgb,alpha);
        // The focus pass and direct canvas both composite in display space.
        gl_FragColor = sRGBTransferOETF(gl_FragColor);
        gl_FragColor.rgb *= alpha + vColor.a * (0.05 * light + 0.14 * halo);
      }
    `
  })
  const sparks = new THREE.Mesh(geometry, material)
  sparks.frustumCulled = false
  sparks.renderOrder = 20
  root.add(sparks)
  const palette = [0x00f4a4,0x6aff14,0xeeb800,0xff850b,0xff392c,0xf20072,
                   0xffa329,0xffcd55,0xffdc8b,0xffe7a2].map(c => new THREE.Color(c))
  const random = Math.random
  const tau = Math.PI * 2
  let cursor, remaining, carry, zoom=1, jetAngle, jetLeft
  // Reuse the batch and its records. Collision timing comes from the solver,
  // not the draw rate. Compress only long, dropped frames to avoid sound lag.
  const impacts=[], pool=[]
  let frameTime=0
  function contact(p,speed,remaining){
    const event=pool[impacts.length] ??= {}
    event.at=(frameTime-remaining)*Math.min(1,.018/frameTime)
    event.paper=p.paper
    event.tone=p.tone
    // Each hop already loses normal velocity to the surface. The cooling
    // ember loses a little more acoustic energy on every subsequent strike.
    event.gain=p.alpha*Math.min(1,speed/16)*(.9**p.bounces)
    impacts.push(event)
  }
  function reset() {
    impacts.length=0
    for(const p of embers)p.active=false
    root.visible = false
    jetLeft=0
    cursor = geometry.instanceCount = remaining = carry = epoch.value = 0
  }
  reset()

  function emit(angle, speed, power, age, isAR, drive) {
    const i = cursor
    cursor = (cursor + 1) % capacity
    geometry.instanceCount = Math.min(capacity, geometry.instanceCount + 1)
    // A jet lives briefly on the moving rim. Free sparks leave the spaces
    // between jets. Back-date the azimuth to each particle's time of birth.
    let azimuth=angle-age*speed
    if(random()<.58){
      if(!jetLeft){
        jetAngle=random()*tau
        jetLeft=3+Math.floor(random()*10)
      }
      jetLeft--
      azimuth+=jetAngle+(random()-random())*.09
    }else azimuth+=random()*tau
    const x=Math.cos(azimuth), y=Math.sin(azimuth)
    const dust=random()<.43, star=!dust && random()<.075
    const grain=random()
    const width=star?.0056+.003*grain:dust?.00155+.00145*grain:.0027+.0031*grain*grain
    // Sample the curved surface. A few embers peel off the lower lip and
    // stay near the book even at high RPM. Faster jets reach the table.
    const slow=random()<.24
    const phi=slow?-.78-random()*.58:(random()-.55)*.79
    const radius=.395+tubeRadius*Math.cos(phi), z=ringMid+tubeRadius*Math.sin(phi)
    const kick=slow?.12+random()*.21:.53+random()*.93
    const radial=kick*(.42+random()*.91)*(.56+1.14*drive)
    // Inherit part of the rim velocity, omega × radius, in the same CCW
    // direction as the letters. Once detached there is no force from the rim.
    const tangent=speed*radius*kick*(.132+random()*.126+.045*grain)
    const vx=x*radial-y*tangent, vy=y*radial+x*tangent
    const bucket = Math.floor(((angle - azimuth) / tau % 1 + 1.25) % 1 * 6)
    const color = palette[random()<0.24 ? bucket : 6 + Math.floor(random()*4)]
    tint.setXYZ(i, color.r, color.g, color.b)
    const p=embers[i]
    if(!isAR) {
      // The desktop showcase has no measured floor. Keep its shorter range.
      p.active=false
      const lifespan = 0.21 + random() * (dust ? 0.44 : 0.32)
      origin.setXYZW(i, x * radius, y * radius, z, epoch.value - age)
      velocity.setXYZW(i, .62*vx, .62*vy, (random()-0.14)*1.05, lifespan)
      const exposure = dust ? random()*0.011 : 0.022 + random()*0.082
      shape.setXYZW(i, width, exposure, Number(star), (0.65 + power*0.35) * (dust ? 0.86 : 1))
      remaining=Math.max(remaining,lifespan-age)
      return
    }
    const rise=slow?-1.2-random()*1.7+1.5*drive:
      random()*(4.7+1.8*drive)-1.8+1.4*drive
    const exposure=dust?.005+random()*.009:.018+random()*.042
    const brightness=(.76+.24*power)*(dust?.47+.31*grain:.76+.24*grain)
    // Keep the fall and collision in book units so pinching cannot move the floor.
    launch(p,x*radius*zoom,y*radius*zoom,ringMid+(z-ringMid)*zoom,
      vx*zoom,vy*zoom,rise,brightness,random,plan,exposure,drive)
    // Fine dust sheds more horizontal speed than large glowing fragments.
    p.drag=1.34+.0022/width
    p.tone=i%5
    p.birth=epoch.value-age
    p.width=width*1.16
    p.star=star
    p.light=dust?.16:star?.85:.42
    remaining=Math.max(remaining,lifetime)
  }

  function integrate(dt) {
    frameTime=dt
    let touched=false
    for(let i=0;i<geometry.instanceCount;i++){
      const p=embers[i]
      if(!p.active)continue
      advance(p,Math.min(dt,epoch.value-p.birth),contact)
      const impact=(p.contact/flashTime)**2
      origin.setXYZW(i,p.x/zoom,p.y/zoom,ringMid+(p.z-ringMid)/zoom,p.birth)
      velocity.setXYZW(i,p.tailX/zoom,p.tailY/zoom,ringMid+(p.tailZ-ringMid)/zoom,p.active?lifetime:0)
      shape.setXYZW(i,p.width*(.98-.07*p.bounces+.58*impact),-1,
        Number(p.star||impact>.76),Math.min(1,p.power*(1+impact*.98)))
      touched=true
    }
    if(touched)origin.needsUpdate=velocity.needsUpdate=shape.needsUpdate=true
  }
  function update(t, dt, intensity, angle, speed, isAR=false, magnification=1) {
    impacts.length=0
    zoom=magnification
    lift.value = isAR ? (ringLift+ringMid)/zoom-ringMid : 0
    if (!root.visible && intensity <= 0) return
    dt = Math.min(0.08, Math.max(0, dt))
    epoch.value += dt
    remaining -= dt
    const power = Math.min(1, Math.max(0, intensity))
    carry += dt * power * (isAR?650:1100)
    const count = Math.floor(carry)
    carry -= count
    if (count > 0) {
      // Heat saturates near 141 RPM. Use actual angular speed for distance
      // and rebounds all the way up to the fastest swipe, and sample only
      // at birth so a sudden brake cannot change a spark already in flight.
      const drive=Math.min(1,Math.max(0,(speed-sparkStart)/(maxGestureSpeed-sparkStart)))
      for (let j=0;j<count;j++) emit(angle,Math.max(0,speed),power,dt*(j+random())/count,isAR,drive)
      origin.needsUpdate = velocity.needsUpdate = shape.needsUpdate = tint.needsUpdate = true
      root.visible = true
    } else if (remaining <= 0 && power <= 0) {
      reset()
    }
    if(isAR&&root.visible)integrate(dt)
    return impacts
  }
  // Visit the live heads and their brief flashes at the point of impact.
  // RGB is linear [0,1]. The heads have nominal peak weights
  // of 0.25 for dust, 1 for a streak and 2 for a four-ray star.
  function sampleLights(callback) {
    if (!root.visible) return 0
    const now = Math.fround(epoch.value)
    const p = origin.array, v = velocity.array, s = shape.array, rgb = tint.array
    let count = 0
    for (let i=0, j=0; i<geometry.instanceCount*4; i+=4, j+=3) {
      const birth = p[i+3], age = now - birth, life = v[i+3]
      if (age < 0 || age >= life) continue
      if(s[i+1]<0){
        const ember=embers[i/4]
        if(!ember.active)continue
        callback(ember.x,ember.y,ember.z,rgb[j],rgb[j+1],rgb[j+2],ember.power*ember.light)
        if(ember.contact>0){
          callback(ember.hitX,ember.hitY,-ringLift,
            1,.68,.22,ember.power*ember.light*3.1*(ember.contact/flashTime)**2)
          count++
        }
        count++
        continue
      }
      // Mirror trajectory(), pulse, fade and the fragment discard threshold.
      const glide = (1 - Math.exp(-1.85 * age)) / 1.85
      const drop = 2.35*(age-glide)/1.85
      const y = p[i+1] + v[i+1]*glide
      const z = p[i+2] + v[i+2]*glide - drop
      const height = z+lift.value
      if (height <= 0) continue
      const phase = age / life
      const a = Math.max(0, (phase - 0.27) / 0.73)
      const h = Math.min(1, height/0.065)
      const fade = (1 - a*a*(3-2*a)) * h*h*(3-2*h)
      const pulse = 0.84 + 0.16 * Math.sin(age*58 + birth*257)
      const alpha = pulse * fade * s[i+3]
      if (alpha < 0.008) continue
      // Dust has a shorter shutter exposure than either class of streak.
      const star = s[i+2] > 0.5, dust = s[i+1] < 0.016
      const width = s[i] * (1 - 0.46 * phase)
      const nominal = star ? 0.0064 : dust ? 0.0023 : 0.0035
      const energy = alpha * Math.min(1,width/nominal) * (star ? 2 : dust ? 0.25 : 1)
      // Average the warm white tip and coloured trail using the fragment
      // shader's mix at a representative light level of 0.4.
      const hot = 0.4 * 0.4
      callback((p[i]+v[i]*glide)*zoom, y*zoom, ringMid+(z-ringMid)*zoom,
        rgb[j]*(1-hot)+hot, rgb[j+1]*(1-hot)+0.975*hot, rgb[j+2]*(1-hot)+0.84*hot, energy)
      count++
    }
    return count
  }
  return { root, update, reset, sampleLights }
}
