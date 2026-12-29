// Geometry is authored in thousandths of a card width. The card lies in XY, with +Z up.
export function createIsland(THREE) {
  const root = new THREE.Group(), land = new THREE.Group()
  root.name = 'Star Isle'
  land.scale.setScalar(.001)
  root.add(land)
  const {sin,cos,PI} = Math, tau = 2*PI
  let seed = 603
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
  const add = (a,b) => a.map((v,i) => v+b[i])
  const mul = (a,k) => a.map(v => v*k)
  const rgb = new Map()
  function tint(hex, gain = 1) {
    if (Array.isArray(hex)) return mul(hex, gain)
    if (!rgb.has(hex)) rgb.set(hex, new THREE.Color(hex).toArray())
    return mul(rgb.get(hex), gain)
  }
  const solid = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true})
  const luminous = new THREE.MeshBasicMaterial({vertexColors:true})
  const mist = new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true})
  const shine = new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true, blending:THREE.AdditiveBlending})
  // Each batch is a single draw call even when it contains hundreds of different shapes.
  function batch() {
    const positions = [], colors = []
    function tri(a,b,c,col,colB=col,colC=col) {
      positions.push(...a,...b,...c)
      colors.push(...(Array.isArray(col)?col:tint(col)),...(Array.isArray(colB)?colB:tint(colB)),...(Array.isArray(colC)?colC:tint(colC)))
    }
    function quad(a,b,c,d,col) { tri(a,b,c,col); tri(a,c,d,col) }
    function build(material=solid, parent=land) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3*colors.length/positions.length))
      if (material===solid) g.computeVertexNormals()
      const mesh = new THREE.Mesh(g,material)
      if (parent) parent.add(mesh)
      return mesh
    }
    return {tri, quad, build}
  }
  const terrain = batch(), bulbs = batch(), shade = batch()
  const alpha = (color,opacity) => [...tint(color),opacity]
  let target = terrain
  function ring(x,y,z,rx,ry,n,angle=0) {
    return Array.from({length:n},(_,i)=>[x+rx*cos(angle+i*tau/n),y+ry*sin(angle+i*tau/n),z])
  }
  function cap(points,center,col,down=false) {
    for (let i=0,n=points.length;i<n;i++) {
      const a=points[i], b=points[(i+1)%n]
      if (down) target.tri(center,b,a,col)
      else target.tri(center,a,b,col)
    }
  }
  function connect(a,b,col,texture=0) {
    for(let i=0,n=a.length;i<n;i++) {
      const j=(i+1)%n
      const color = typeof col==='function' ? col(i) : col
      const varied = () => texture ? tint(color,1+(random()-.5)*texture) : color
      target.tri(a[i],a[j],b[i],varied())
      target.tri(b[i],a[j],b[j],varied())
    }
  }
  function pillar(x,y,z,r,s,h,col,n=10,angle=0) {
    const a=ring(x,y,z,r,r,n,angle), b=ring(x,y,z+h,s,s,n,angle)
    connect(a,b,col)
    if (s>0) cap(b,[x,y,z+h],col)
    if (r>0) cap(a,[x,y,z],col,true)
  }
  function stone(x,y,z,w,d,h,col,n=7,phase=0) {
    const a=ring(x,y,z-.52*h,w*.74,d*.74,n,phase)
    const b=ring(x,y,z+.12*h,w,d,n,phase+.26)
    const c=ring(x,y,z+.76*h,w*.6,d*.6,n,phase)
    connect(a,b,tint(col,.9)); connect(b,c,col)
    cap(a,[x,y,z-h],tint(col,.78),true)
    cap(c,[x,y,z+h],col)
  }
  // The middle of the cuboid is the rotation pivot.
  function box(x,y,z,w,d,h,col,yaw=0,pitch=0) {
    const p = (a,b,c) => {
      const u=a*w*cos(pitch)+c*h*sin(pitch), v=b*d
      return [x+u*cos(yaw)-v*sin(yaw),y+u*sin(yaw)+v*cos(yaw),z-a*w*sin(pitch)+c*h*cos(pitch)]
    }
    const loop = k=>[p(-.5,-.5,k),p(.5,-.5,k),p(.5,.5,k),p(-.5,.5,k)]
    const a=loop(-.5), b=loop(.5)
    connect(a,b,col)
    target.quad(...b,col); target.quad(...a.reverse(),col)
  }
  function line(a,b,w,h,col) {
    box((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,Math.hypot(a[0]-b[0],a[1]-b[1])+w*.35,w,h,col,Math.atan2(b[1]-a[1],b[0]-a[0]))
  }
  function halo(to,x,y,z,w,d,col,opacity,n=18) {
    const center=[x,y,z], outer=ring(x,y,z,w,d,n), inner=ring(x,y,z,w*.48,d*.48,n)
    const hot=alpha(col,opacity), mid=alpha(col,opacity*.45), cold=alpha(col,0)
    for(let i=0;i<n;i++) {
      const j=(i+1)%n
      to.tri(center,inner[i],inner[j],hot,mid,mid)
      to.tri(inner[i],outer[i],outer[j],mid,cold,cold)
      to.tri(inner[i],outer[j],inner[j],mid,cold,mid)
    }
  }
  const ground=158
  const shadow=(x,y,w,d,strength=.46)=>halo(shade,x+3,y+3,ground+.65,w,d,0x123335,strength,12)
  const floor = batch()
  halo(floor,0,0,1,544,383,0x193149,.53,32)
  halo(floor,-23,0,1,376,255,0x0d1c36,.36,28)
  // Split cliff faces and an uneven grass skirt overhang the rock strata.
  const edges = 28
  const profile = Array.from({length:edges},(_,i)=>{
    const t=tau*i/edges, k=.942+.046*cos(t*3+1)+.066*random()
    return [484*k*cos(t),338*k*sin(t),random()]
  })
  const layer = (r,z,rough)=>profile.map(([x,y,a])=>[x*r,y*r,z+(a-.5)*rough])
  const strata = [layer(.25,32,19),layer(.59,54,42),layer(.92,90,47),layer(.946,129,22),layer(1,134,20),layer(.985,153,6),layer(.945,ground,0)]
  const stoneColors=[0x4a5264,0x685870,0x676183,0x865f6c,0x856765,0x476374]
  const rockColor=()=>stoneColors[Math.floor(random()*stoneColors.length)]
  cap(strata[0],[0,0,22],0x464b63,true)
  connect(strata[0],strata[1],0x4d4965,.4)
  connect(strata[1],strata[2],rockColor,.33)
  connect(strata[2],strata[3],0x996d51,.48)
  connect(strata[3],strata[4],0x277a66,.32)
  connect(strata[4],strata[5],0x45af73,.27)
  connect(strata[5],strata[6],0x8ad676,.19)
  cap(strata[6],[0,0,ground],0x74c874)
  // Paving winds up from the sea to the door.
  const brass=0xf3ac40, navy=0x243758, slate=0x38516b, coral=0xe84239, red=0xba302b, cream=0xfff3cc, white=0xfff9eb, wood=0x975437, bark=0x6a3b2c, honey=0xe49752, glass=0x69d6df
  const path=[[-44,-277,33],[-21,-239,30],[8,-204,32],[29,-165,29],[29,-127,31],[8,-92,30],[-18,-68,30],[-43,-44,30],[82,-140,25],[115,-120,23],[139,-97,21]]
  path.forEach(([x,y,w],i)=>stone(x,y,ground+1,w,14+random()*5,4,i%3?0xf1cb8c:0xffdfab,7,i*.67))
  // A stream, interrupted by stepping rocks, falls off the front lip.
  const stream=[[-267,39,25],[-246,-17,38],[-212,-64,41],[-209,-128,53],[-251,-173,42],[-257,-239,42],[-256,-281,38]]
  function waterstrip(points,color,z) {
    for(let i=1;i<points.length;i++) {
      const [x,y,w]=points[i-1], [u,v,d]=points[i]
      terrain.quad([x-w,y,z],[u-d,v,z],[u+d,v,z],[x+w,y,z],color)
    }
  }
  waterstrip(stream.map(([x,y,w])=>[x,y,w+9]),0x4aaea0,ground+1)
  waterstrip(stream,0x29cbd4,ground+2)
  waterstrip(stream.map(([x,y,w])=>[x+8,y,w*.51]),0x70e7e0,ground+3)
  for (const [x,y,r] of [[-289,36,28],[-256,49,31],[-231,26,19],[-222,13,13],[-286,6,12]]) {
    stone(x,y,ground+6,r,r*.81,r*.93,0x637588,6)
    stone(x-2,y,ground+6+r*.72,r*.67,r*.62,r*.33,0x82b946,6)
  }
  stone(-260,18,ground+5,16,7,4,0xe1fff8,6)
  stone(-251,7,ground+4,9,3,3,0xe1fff8,5)
  for(const [x,y,w] of [[-220,-105,16],[-239,-150,11],[-256,-237,21],[-254,-222,10],[-235,-36,11]]) {
    stone(x,y,ground+4,w,2,1,0xd1ffed,5)
  }
  for(let i=0;i<6;i++) {
    const x=-289+i*13, h=[79,99,108,94,87,63][i], y=-276-random()*8
    box(x,y,ground+2-h*.5,14,13,h,[0x19acc1,0x43d8de,0x97f3e7,0x42d4df][i%4])
    stone(x,y,ground+4,8,10,4,0xbffff4,6)
    stone(x,y,ground+2-h,11,9,8,0xe4fffa,6)
  }
  // Lighthouse: stacked tapered masonry, portholes, gallery and lantern.
  const lx=-65, ly=62
  shadow(lx,ly,143,119,.66)
  const tower=(z,a,b,h,c,n=16)=>pillar(lx,ly,ground+z,a,b,h,c,n,PI/n)
  tower(0,98,96,9,slate)
  tower(9,90,86,12,cream)
  tower(21,86,84,10,navy)
  tower(31,80,71,70,white)
  tower(101,71,63,62,coral)
  tower(163,63,54,70,white)
  tower(233,54,65,16,coral)
  tower(249,66,86,10,navy)
  tower(259,86,86,5,brass)
  tower(264,86,86,5,slate)
  tower(269,49,49,14,navy,10)
  tower(283,46,46,58,0xe37b1a,10)
  target=bulbs
  tower(284,47,47,55,0xffe88b,10)
  tower(303,48,48,17,0xfff5c7,10)
  target=terrain
  for(let i=0;i<10;i++){
    const a=(i+.5)*tau/10
    pillar(lx+46*cos(a),ly+46*sin(a),ground+279,3.4,3.4,65,navy,5)
  }
  const gallery=ring(lx,ly,ground+298,80,80,14)
  for(let i=0;i<gallery.length;i++){
    const [x,y]=gallery[i]
    pillar(x,y,ground+268,2.35,2.35,32,navy,4)
    line(gallery[i],gallery[(i+1)%gallery.length],4,4,navy)
  }
  tower(341,54,57,7,navy,12)
  tower(348,67,65,6,red,12)
  tower(354,65,10,40,coral,12)
  tower(394,10,8,9,navy,10)
  tower(403,3,3,44,navy,8)
  stone(lx,ly,ground+447,5,5,5,brass,6)
  const flag=batch()
  flag.tri([2,0,0],[2,0,-29],[61,0,-10],coral)
  flag.tri([2,0,-29],[2,0,0],[61,0,-10],coral)
  const pennant=flag.build()
  pennant.position.set(lx,ly,ground+443)
  for(const [angle,z,r] of [[0,194,57],[1.52,196,57],[-1.52,196,57],[3.14,196,57],[.87,128,66],[-.87,128,66],[2.35,128,66],[-2.35,128,66]]) {
    const x=lx+r*sin(angle),y=ly-r*cos(angle)
    box(x,y,ground+z,20,6,30,navy,angle)
    box(x+3*sin(angle),y-3*cos(angle),ground+z,13,4,21,glass,angle)
    box(x+4*sin(angle),y-4*cos(angle),ground+z-16,26,9,4,brass,angle)
  }
  box(lx,ly-77,ground+57,39,12,59,navy)
  box(lx,ly-84,ground+55,27,5,51,wood)
  box(lx,ly-86,ground+69,17,4,13,glass)
  stone(lx+8,ly-89,ground+50,2.6,2.6,2.6,brass)
  box(lx,ly-85,ground+89,46,21,6,coral)
  for (let i=0;i<3;i++) box(lx,ly-91-i*8,ground+22-i*8,47+i*5,15,8,cream)
  // Small cottage with roof ridge, timber trim, chimney and glowing windows.
  const yaw=-.29, hx=188,hy=1
  const local=(x,y,z)=>[hx+x*cos(yaw)-y*sin(yaw),hy+x*sin(yaw)+y*cos(yaw),ground+z]
  const cottage=(x,y,z,w,d,h,col,slope=0)=>box(...local(x,y,z),w,d,h,col,yaw,slope)
  shadow(hx,hy,135,104)
  cottage(0,0,7,155,117,14,bark)
  cottage(0,0,46,143,110,66,cream)
  for (const side of [-1,1]) {
    const a=local(-72,55*side,78), b=local(72,55*side,78), c=local(0,55*side,141)
    if (side<0) terrain.tri(a,b,c,cream)
    else terrain.tri(b,a,c,cream)
    cottage(side*41,0,106,111,142,13,red,side*.72)
    cottage(side*41,0,112,110,143,8,coral,side*.72)
    for(let i=0;i<3;i++) cottage(side*(17+i*26),0,139-i*23,5,144,6,0xfa7047,side*.72)
    cottage(side*69,-56,45,8,7,68,wood)
    cottage(side*41,-56,49,33,5,35,bark)
    cottage(side*41,-60,49,25,5,27,0xffc554)
    cottage(side*41,-63,49,4,4,30,wood)
    cottage(side*41,-63,49,28,4,4,wood)
    cottage(side*41,-63,29,38,12,5,wood)
    cottage(side*72,2,48,5,33,34,bark)
    cottage(side*75,2,48,5,26,27,0xffc554)
  }
  cottage(0,0,150,11,148,7,red)
  cottage(0,-57,80,146,8,6,wood)
  cottage(0,-56,104,17,5,17,slate,.785)
  cottage(0,-58,38,31,6,52,wood)
  cottage(0,-62,53,16,4,14,glass)
  cottage(0,-68,9,49,30,12,honey)
  cottage(48,32,128,25,23,65,0xad5645)
  cottage(48,32,161,32,31,9,slate)
  function pine(x,y,h,c) {
    const w=h*.265
    shadow(x,y,w*1.55,w*1.33)
    pillar(x,y,ground,9,6,h*.42,bark,6)
    for(let i=0;i<3;i++){
      const z=ground+h*(.15+i*.213)
      pillar(x,y,z,w*(1-i*.18),2,h*.438,tint(c,.75+i*.25),7,i*.54)
    }
  }
  ;[[-313,90,201,0x168876],[-222,157,149,0x369d77],[-372,4,138,0x38a872],[-350,-105,103,0x258368],[-160,209,134,0x4caf7a],[63,214,151,0x118671],[147,174,185,0x2b9678],[249,143,138,0x38a971],[331,89,111,0x1a8773],[345,2,165,0x238873],[310,-79,85,0x67bd59]].forEach(p=>pine(...p))
  for (const path of [[[88,-243],[143,-219],[194,-199],[236,-172],[272,-141]],[[-172,8],[-161,-41],[-145,-84],[-137,-136]]]) {
    path.forEach(([x,y],i)=>{
      box(x,y,ground+16,8,9,35,honey,.22)
      box(x,y,ground+33,10,10,6,cream,.22)
      if(i>0) for(const j of [13,25]) line([x,y,ground+j],[...path[i-1],ground+j],5,5,wood)
    })
  }
  function crystal(x,y,z,w,h,col,lean) {
    const a=ring(x,y,z,w*.67,w*.67,5,.53)
    const b=ring(x+lean,y,z+h*.68,w,w,5,.53)
    const top=[x+lean*1.4,y,z+h]
    connect(a,b,col,.8)
    for(let i=0;i<5;i++) terrain.tri(b[i],b[(i+1)%5],top,tint(col,1.22+.5*random()))
  }
  for (const [x,y,s] of [[-139,-216,1],[340,-129,.85],[401,27,.56],[-393,28,.5],[213,214,.8],[-289,-121,.51]]){
    shadow(x,y,61*s,35*s)
    stone(x,y,ground+3,41*s,23*s,14*s,slate)
    crystal(x,y,ground+7,17*s,73*s,0x31cee4,-9*s)
    crystal(x+15*s,y-6*s,ground+4,14*s,49*s,0x61eade,13*s)
    crystal(x-19*s,y-6*s,ground+5,12*s,34*s,0x728cfc,-10*s)
  }
  const flowerColors=[0xffdb49,0xff7362,0xfff7d6]
  for (const [x,y] of [[-314,-45],[-283,12],[-171,-100],[-96,-165],[-54,-214],[75,-221],[155,-168],[222,-112],[310,-36],[310,110],[68,67],[-182,126]]) {
    shadow(x,y,40,23,.28)
    stone(x,y,ground+8,22,14,14,0x48a447,6)
    stone(x+13,y,ground+7,12,12,12,0x90cb46,5)
    for(let k=0;k<3;k++) stone(x+random()*28-14,y-10+random()*8,ground+15+random()*9,5,5,5,flowerColors[k],4)
  }
  for (const [x,y,s] of [[-354,110,28],[-162,-243,19],[-183,-171,21],[403,-55,23],[-100,-263,22],[251,-186,21],[310,-172,20],[-308,-153,22],[31,201,14],[-155,51,15]]) {
    stone(x,y,ground+4,s,s*.81,s*.8,0x6c7785,5)
    stone(x+s*.76,y-7,ground+5,s*.6,s*.55,s*.45,0xa1aba5,5)
  }
  for (const [x,y,z,r] of [[-483,62,101,26],[-461,-81,87,14],[-358,-246,73,23],[424,175,119,20],[442,-165,70,16],[175,-332,69,19],[80,-330,87,9],[-386,241,91,12]]) {
    stone(x,y,z,r,r*.86,r*1.2,rockColor(),5)
    stone(x,y,z+r*.83,r*.84,r*.8,r*.3,0x6bba68,5)
    halo(floor,x,y,1.2,r*1.6,r,0x1b1346,.16,10)
  }
  floor.build(mist).renderOrder=-3
  terrain.build()
  bulbs.build(luminous)
  shade.build(mist).renderOrder=-1
  // Soft clouds drift independently of the rock and the lamp.
  const clouds = [[-410,218,249,1.03],[390,129,248,.83],[-350,-207,73,.67],[241,-285,87,.94]].map(([x,y,z,s])=>{
    target=batch()
    for (const [cx,cy,cz,r] of [[-56,0,0,27],[-17,7,9,38],[18,1,0,30],[45,0,-4,22],[6,-21,-4,22]]) {
      stone(cx,cy,cz,r*1.35,r,r*.86,0xf2ffff,7)
    }
    const mesh=target.build()
    mesh.position.set(x,y,z); mesh.scale.setScalar(s)
    return {mesh,x,z}
  })
  target=terrain
  const light = batch()
  const beamStart=ring(0,0,0,16,16,16), beamEnd=ring(0,0,326,90,90,16)
  const bright=alpha(0xffc445,.37), dark=alpha(0xffde6f,0)
  for(let i=0;i<16;i++){
    const j=(i+1)%16, toX=([x,y,z])=>[z,y,x]
    const a=toX(beamStart[i]),b=toX(beamStart[j]),c=toX(beamEnd[i]),d=toX(beamEnd[j])
    light.tri(a,b,c,bright,bright,dark); light.tri(b,d,c,bright,dark,dark)
  }
  const beam=light.build(shine)
  beam.position.set(lx,ly,ground+311)
  const lampGlow=batch()
  halo(lampGlow,0,0,0,112,112,0xffb445,.54)
  const lamp=lampGlow.build(shine)
  lamp.position.copy(beam.position)
  root.add(new THREE.AmbientLight(0xfffaff,1.67))
  for (const [col,strength,x,y,z] of [[0xffebcf,1.96,-1.25,-1.6,2.9],[0xc4ecff,.95,.7,1.9,1.5]]){
    const sun=new THREE.DirectionalLight(col,strength)
    sun.position.set(x,y,z)
    root.add(sun,sun.target)
  }

  // The five gems share a beveled star mesh and a soft, camera-facing glow.
  const starBody=batch(), aura=batch()
  const points=Array.from({length:10},(_,i)=>{
    const angle=PI*.5+tau*i/10, r=i%2?33:66
    return [cos(angle)*r,sin(angle)*r]
  })
  const center=[0,0,23], back=[0,0,-19]
  for(let i=0;i<10;i++){
    const j=(i+1)%10
    const [x,y]=points[i], [u,v]=points[j]
    const a=[x,y,3], b=[u,v,3], c=[x*.87,y*.87,10], d=[u*.87,v*.87,10], e=[x,y,-7], f=[u,v,-7]
    starBody.tri(c,d,center,i%2?0xffdf3e:0xffc123,i%2?0xffe956:0xffb91f,0xfff5a0)
    starBody.quad(a,b,d,c,y+v>0?0xfffaad:0xff9713)
    starBody.quad(e,f,b,a,0xe57910)
    starBody.tri(f,e,back,0xffb614)
  }
  halo(aura,0,0,-14,113,113,0xffb52c,.58,24)
  function glint(x,y,r) {
    const ray=ring(x,y,2,r*.7,r,8)
    for(let i=1;i<8;i+=2) ray[i]=add([x,y,2],mul(add(ray[i],[-x,-y,-2]),.26))
    for(let i=0;i<8;i++) aura.tri([x,y,2],ray[i],ray[(i+1)%8],alpha(0xfff4c2,1))
  }
  glint(51,44,16); glint(-59,-29,9)
  const gem=starBody.build(luminous,null), glow=aura.build(shine,null)
  const locations=[[-.555,-.087,.236],[-.335,.268,.397],[.356,.266,.345],[.549,-.171,.201],[.037,-.39,.133]]
  const stars=locations.map((p,i)=>{
    const group=new THREE.Group()
    group.name='Star '+(i+1)
    group.position.set(...p)
    group.scale.setScalar(.001)
    group.add(gem.clone(),glow.clone())
    root.add(group)
    return group
  })
  // A separate particle cloud lets a collected object stop receiving hits immediately.
  const bursts=stars.map(()=>{
    const sparks=batch()
    for(let i=0;i<16;i++) {
      const angle=i*tau/16+random()*.2
      const r=75+random()*90, x=cos(angle)*r,y=sin(angle)*r
      const w=3+random()*6, h=5+random()*10
      sparks.quad([x-w,y,0],[x,y-h,0],[x+w,y,0],[x,y+h,0],i%3?0xffc42f:0xfff7bf)
    }
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true})
    const mesh=sparks.build(mat,root)
    mesh.visible=false
    return {mesh,start:0}
  })
  let time=0
  const inv=new THREE.Quaternion(), facing=new THREE.Quaternion()
  function update(t,camera) {
    time=t
    if (camera) {
      root.getWorldQuaternion(inv).invert()
      camera.getWorldQuaternion(facing).premultiply(inv)
    }
    beam.rotation.z=t*.84
    pennant.rotation.z=.2+.29*sin(t*3.7)
    lamp.quaternion.copy(facing)
    lamp.scale.setScalar(1+.06*sin(t*4))
    clouds.forEach(({mesh,x,z},i)=>{
      mesh.position.x=x+sin(t*.53+i*2)*23
      mesh.position.z=z+cos(t*.74+i*1.3)*9
    })
    stars.forEach((star,i)=>{
      if (star.visible) {
        const wave=t*2.48+i*1.47
        star.position.z=locations[i][2]+.014*sin(wave)
        star.quaternion.copy(facing)
        star.children[0].rotation.set(.05,.47*sin(t*1.98+i),.135*cos(wave*.66))
        star.children[1].scale.setScalar(1+.12*cos(wave*1.25))
      }
      const {mesh,start}=bursts[i]
      if (mesh.visible) {
        const k=Math.min(1,Math.max(0,(t-start)/.57))
        mesh.visible=k<1
        mesh.quaternion.copy(facing)
        mesh.rotateZ(k*.53)
        mesh.scale.setScalar(.001*(.26+1.02*(1-(1-k)**3)))
        mesh.material.opacity=1-k*k
      }
    })
  }
  function collect(i) {
    if (!stars[i]?.visible) return false
    stars[i].visible=false
    const burst=bursts[i]
    burst.start=time
    burst.mesh.position.copy(stars[i].position)
    burst.mesh.quaternion.copy(facing)
    burst.mesh.scale.setScalar(.00026)
    burst.mesh.material.opacity=1
    burst.mesh.visible=true
    return true
  }
  function reset() {
    stars.forEach((star,i)=>{star.visible=true; bursts[i].mesh.visible=false})
  }
  update(0)
  return {root,stars,update,collect,reset}
}
