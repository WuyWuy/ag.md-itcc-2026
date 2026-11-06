import type { Checkpoint, LoadingPhoto, OrderStatus } from '@agmd/shared'
import { ApiRequestError } from './api'
import type { BlurResult } from './blurFaces'

// CP3 on the loader's phone, without React: which orders can take a photo, and the one path from camera to upload.

/** Same rule as the API (apps/api/src/modules/loading/service.ts). */
export const readyToLoad = (status: OrderStatus, checkpoints: readonly Checkpoint[]) =>
  checkpoints.includes('CP3') && (status === 'PICKED' || (status === 'APPROVED' && !checkpoints.includes('CP2')))

/** A photo that went through the blur step and was shrunk. Only this can be uploaded. */
export type PreparedPhoto = BlurResult

type FlowSteps = {
  blur: (photo: File) => Promise<BlurResult>
  shrink: (photo: Blob) => Promise<Blob>
  upload: (photo: PreparedPhoto) => Promise<LoadingPhoto>
}

/**
 * `send` only uploads what the last `take` finished, so a blur that throws leaves nothing to send. There is no
 * way from the camera's file to the upload that skips the blur step.
 */
export function createPhotoFlow({ blur, shrink, upload }: FlowSteps) {
  let prepared: PreparedPhoto | null = null
  return {
    async take(photo: File) {
      prepared = null // a retake that fails must not leave the previous photo ready to send
      const result = await blur(photo)
      // The API refuses this too (D-014). Stopping here means the unblurred photo never leaves the phone.
      if (result.facesDetected > 0 && !result.blurred) throw new Error('Faces were found but not blurred')
      prepared = { ...result, blob: await shrink(result.blob) }
      return prepared
    },
    async send() {
      if (!prepared) throw new Error('No prepared photo to send')
      return upload(prepared)
    },
  }
}

/** What the screen may say about faces. Without a real blur step it says nothing, so no text can suggest a blur. */
export function faceNote(photo: Pick<BlurResult, 'facesDetected' | 'blurred'>, blurReady: boolean) {
  if (!blurReady) return null
  if (photo.facesDetected === 0) return 'none'
  return photo.blurred ? 'blurred' : null
}

export type PhotoFailure =
  | { kind: 'prepare' | 'faces' | 'refused' | 'network' | 'server' }
  | { kind: 'conflict'; status: OrderStatus | null }

/** Sorts a failed upload by what the loader can do next: take the photo again, send it again, or leave this order. */
export function failureOf(err: unknown): PhotoFailure {
  if (!(err instanceof ApiRequestError)) return { kind: 'server' }
  const details = (err.details ?? {}) as { facesDetected?: number; status?: OrderStatus }
  if (err.code === 'NETWORK') return { kind: 'network' }
  if (err.status === 409) return { kind: 'conflict', status: details.status ?? null }
  if (err.status === 400) return { kind: details.facesDetected !== undefined ? 'faces' : 'refused' }
  return { kind: 'server' }
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024 // the API's limit (MAX_PHOTO_BYTES in apps/api/src/modules/loading/logic.ts)
const MAX_EDGE_PX = 1600
const JPEG_QUALITY = 0.8

/**
 * Redraws the photo as a JPEG on a canvas, which also drops its metadata (GPS position, device). Uses an <img>
 * because it applies the camera's rotation on every browser, so an upright photo from an iPhone stays upright.
 */
export async function shrinkPhoto(photo: Blob): Promise<Blob> {
  const url = URL.createObjectURL(photo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, MAX_EDGE_PX / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No canvas available')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', JPEG_QUALITY))
    if (!small) throw new Error('The canvas gave no image')
    if (small.size > MAX_PHOTO_BYTES) throw new Error('The photo is still too large after shrinking')
    return small
  } finally {
    URL.revokeObjectURL(url)
  }
}
