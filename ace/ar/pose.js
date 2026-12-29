// The physical reference is the 105 mm side of the A6 cover. The torus
// centreline is at radius .395 and the tube radius is .12 in these units.
export const ringMid=.16
export const clearance=100/105
export const centreHeight=clearance+.395+.12

export function placeRing(root,upright) {
  // Positive local Y now points up, local Z points to the foot of the book.
  root.rotation.x=upright?Math.PI/2:0
  root.position.set(0,upright?ringMid:0,upright?centreHeight:0)
  root.updateMatrixWorld(true)
}
