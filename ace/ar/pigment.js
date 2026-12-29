// Colour samples from the supplied six-colour ACE arc. The curved surface
// has vertex colours only. No letter or number is mapped onto the tube.
export const arc=[0x00f4a4,0x27f86e,0x45fb45,0x5afd28,0x66fe18,0x6afd14,
  0x8bec0e,0x9be50c,0xc0d406,0xe2c101,0xf1b200,0xf5a403,0xf59f04,
  0xf99805,0xff850b,0xff7a0f,0xff6518,0xff5320,0xff4c24,0xff392c,
  0xfe372e,0xfd3036,0xfa2543,0xf61558,0xf20072]
function channel(c,i){return ((c>>(16-8*i))&255)/255}

// Both shaders composite directly in display space. Interpolate these sRGB
// components exactly as on the mesh, without an extra gamma conversion.
export function sampleArc(turn,ink){
  const t=turn*(arc.length-1),k=Math.min(arc.length-2,Math.floor(t)),f=t-k
  for(let i=0;i<3;i++)ink[i]=channel(arc[k],i)*(1-f)+channel(arc[k+1],i)*f
}
