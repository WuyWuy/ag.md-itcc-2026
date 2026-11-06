// Geometry of the face blur (lib/blurFaces.ts), without the browser or the model.

export type Box = { x: number; y: number; width: number; height: number }

const TILE_FRACTIONS = [1, 0.5, 0.33] // tile side, as a part of the photo's short edge
const FACE_MARGIN = 0.35 // covers hair and chin, which the detector's box leaves out
const SAME_FACE_OVERLAP = 0.3

/** Square tiles that overlap by half and reach every edge of the photo. */
export function tilesFor(width: number, height: number): Box[] {
  const short = Math.min(width, height)
  const positions = (length: number, side: number, step: number) => {
    const at = new Set<number>()
    for (let p = 0; p + side < length; p += step) at.add(p)
    at.add(Math.max(0, length - side))
    return [...at]
  }
  return TILE_FRACTIONS.flatMap((fraction) => {
    const side = Math.round(short * fraction)
    const step = Math.round(side / 2)
    return positions(width, side, step).flatMap((x) =>
      positions(height, side, step).map((y) => ({ x, y, width: side, height: side })),
    )
  })
}

/** How much of the smaller box lies inside the other one. */
function overlapOf(a: Box, b: Box) {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  if (w <= 0 || h <= 0) return 0
  return (w * h) / Math.min(a.width * a.height, b.width * b.height)
}

function union(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y }
}

/** One face seen in several tiles becomes one box that covers all of its sightings. */
export function mergeBoxes(boxes: Box[]): Box[] {
  const merged: Box[] = []
  for (const box of boxes) {
    let current = box
    for (let i = merged.length - 1; i >= 0; i--) {
      if (overlapOf(current, merged[i]!) >= SAME_FACE_OVERLAP) current = union(current, merged.splice(i, 1)[0]!)
    }
    merged.push(current)
  }
  return merged
}

/** The box with a margin around it, kept inside the photo. */
export function withMargin(box: Box, width: number, height: number): Box {
  const dx = box.width * FACE_MARGIN
  const dy = box.height * FACE_MARGIN
  const x = Math.max(0, box.x - dx)
  const y = Math.max(0, box.y - dy)
  return {
    x,
    y,
    width: Math.min(width, box.x + box.width + dx) - x,
    height: Math.min(height, box.y + box.height + dy) - y,
  }
}
