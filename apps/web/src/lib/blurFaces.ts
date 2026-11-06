import { FaceDetector } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import farModelPath from '../assets/blaze_face_full_range.tflite?url'
import nearModelPath from '../assets/blaze_face_short_range.tflite?url'
import { mergeBoxes, tilesFor, withMargin, type Box } from './faceBoxes'

// Face blur on the phone (CP3, D-023). MediaPipe, its wasm and the model are served by this app, so the photo stays
// on the device while it is processed. An unblurred face must not leave the phone, so every failure throws: the
// screen then shows an error and sends nothing. Never catch an error here and return the original.
//
// The model shrinks whatever it gets to a small square, so a far-away face in a whole 12 MP photo disappears. Running
// it on overlapping tiles keeps those faces large enough. Measured on 12 MP pictures with pasted frontal faces: all 32
// found at 68 px and taller (roughly 10 m from a phone's main camera), 20 of 32 at 48 px, no false detections. The whole
// photo alone found 3 of 12 at 136 px. Turned-away or covered faces can still be missed, so the loader checks the photo.
//
// The full-range model missed some close faces on real photos (a large smiling face in sunglasses, a profile). The
// short-range model finds those and fits them better, so it also runs on the large tiles. At 0.5 it put large patches
// on stacked goods, all scoring 0.68 or less, while real faces scored 0.66 and up, so it has its own higher threshold.
// The full-range model keeps 0.5: its false detections are small patches, and distant faces score low. Some false
// detections remain, which is the cheaper mistake here: a blurred patch on a pallet against an unblurred face on the server.

export type BlurResult = { blob: Blob; facesDetected: number; blurred: boolean }

export const FACE_BLUR_READY = true

const TILE_PX = 256
const FAR_MIN_CONFIDENCE = 0.5
const NEAR_MIN_CONFIDENCE = 0.65
const NEAR_MODEL_MIN_TILE = 0.45 // the short-range model only runs on tiles at least this part of the short edge
const MAX_WORK_EDGE_PX = 4032 // stays under the 16.7 MP limit of a canvas on iPhone, where a larger one comes out blank
const BLUR_CELLS = 6 // the blurred area keeps this few pixels across. At 6 the detector no longer found the test faces

// The wasm and the model load on the first photo, so other roles never download them. A failed load is not kept, so
// a retake tries again. These imports are static because a browser remembers a failed import() until the page reloads.
let detectors: Promise<{ far: FaceDetector; near: FaceDetector }> | null = null

const createDetector = (modelAssetPath: string, minDetectionConfidence: number) =>
  FaceDetector.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath },
    {
      baseOptions: { modelAssetPath, delegate: 'CPU' },
      runningMode: 'IMAGE',
      minDetectionConfidence,
    },
  )

function loadDetectors() {
  detectors ??= Promise.all([createDetector(farModelPath, FAR_MIN_CONFIDENCE), createDetector(nearModelPath, NEAR_MIN_CONFIDENCE)])
    .then(([far, near]) => ({ far, near }))
    .catch((err: unknown) => {
      detectors = null
      throw err
    })
  return detectors
}

function context2d(canvas: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) {
  const ctx = canvas.getContext('2d', options)
  if (!ctx) throw new Error('No canvas available')
  ctx.imageSmoothingQuality = 'high'
  return ctx
}

async function findFaces(photo: HTMLCanvasElement): Promise<Box[]> {
  const { far, near } = await loadDetectors()
  const nearFrom = Math.min(photo.width, photo.height) * NEAR_MODEL_MIN_TILE
  const tile = document.createElement('canvas')
  tile.width = tile.height = TILE_PX
  const ctx = context2d(tile, { willReadFrequently: true })
  const found: Box[] = []
  for (const t of tilesFor(photo.width, photo.height)) {
    ctx.drawImage(photo, t.x, t.y, t.width, t.height, 0, 0, TILE_PX, TILE_PX)
    const scale = t.width / TILE_PX
    const detections = [...far.detect(tile).detections, ...(t.width >= nearFrom ? near.detect(tile).detections : [])]
    for (const { boundingBox: b } of detections) {
      if (!b) throw new Error('Detection without a box')
      found.push({ x: t.x + b.originX * scale, y: t.y + b.originY * scale, width: b.width * scale, height: b.height * scale })
    }
    await new Promise((next) => setTimeout(next)) // lets the screen paint between tiles
  }
  return mergeBoxes(found)
}

/** Shrinks the area to a few pixels and draws it back. Works on iPhone Safari, which has no canvas blur filter. */
function blurArea(ctx: CanvasRenderingContext2D, box: Box) {
  const cells = document.createElement('canvas')
  cells.width = BLUR_CELLS
  cells.height = Math.max(1, Math.round((BLUR_CELLS * box.height) / box.width))
  const small = context2d(cells)
  small.drawImage(ctx.canvas, box.x, box.y, box.width, box.height, 0, 0, cells.width, cells.height)
  ctx.drawImage(cells, 0, 0, cells.width, cells.height, box.x, box.y, box.width, box.height)
}

export async function blurFaces(photo: File): Promise<BlurResult> {
  const url = URL.createObjectURL(photo)
  try {
    const img = new Image()
    img.src = url
    await img.decode() // an <img> applies the camera's rotation, so detection sees the photo upright
    const scale = Math.min(1, MAX_WORK_EDGE_PX / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const ctx = context2d(canvas)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

    const faces = await findFaces(canvas)
    if (faces.length === 0) return { blob: photo, facesDetected: 0, blurred: false }

    for (const face of faces) blurArea(ctx, withMargin(face, canvas.width, canvas.height))
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92))
    if (!blob) throw new Error('The canvas gave no image')
    return { blob, facesDetected: faces.length, blurred: true }
  } finally {
    URL.revokeObjectURL(url)
  }
}
