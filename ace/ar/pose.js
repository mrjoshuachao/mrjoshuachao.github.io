// MindAR uses the width of the tracked A6 cover (105 mm) as one unit.
// The local XY plane follows the cover. Its positive Z axis points up.
export const ringMid=.16
export const ringRadius=.395
export const tubeRadius=.12
export const clearance=100/105
export const centreHeight=clearance+tubeRadius
export const ringLift=centreHeight-ringMid

export function placeRing(root,isAR) {
  // The bottom of the tube, including the green cap, clears the cover by
  // 100 mm. Use the book's normal rather than the camera's viewing angle.
  root.rotation.set(0,0,0)
  root.position.set(0,0,isAR?ringLift:0)
  root.updateMatrixWorld(true)
}
