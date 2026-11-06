import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Checkpoint, LoadingPhoto, OrderStatus } from '@agmd/shared'
import { ApiRequestError } from './api.ts'
import type { BlurResult } from './blurFaces.ts'
import { createPhotoFlow, faceNote, failureOf, readyToLoad } from './loadPhoto.ts'

// ---------- Which orders can take a photo ----------

const STATUSES: OrderStatus[] = ['DRAFT', 'APPROVED', 'REJECTED', 'PICKING', 'PICKED', 'LOADED']

const readyIn = (checkpoints: Checkpoint[]) => STATUSES.filter((s) => readyToLoad(s, checkpoints))

test('with CP2 on, only PICKED is ready', () => {
  assert.deepEqual(readyIn(['CP1', 'CP2', 'CP3']), ['PICKED'])
  assert.deepEqual(readyIn(['CP2', 'CP3']), ['PICKED'])
})

test('with CP2 off, APPROVED is ready as well as PICKED', () => {
  assert.deepEqual(readyIn(['CP1', 'CP3']), ['APPROVED', 'PICKED'])
  assert.deepEqual(readyIn(['CP3']), ['APPROVED', 'PICKED'])
})

test('with CP3 off, nothing is ready', () => {
  assert.deepEqual(readyIn(['CP1', 'CP2']), [])
  assert.deepEqual(readyIn(['CP1']), [])
  assert.deepEqual(readyIn(['CP2']), [])
})

// ---------- From camera to upload ----------

const original = new File(['original bytes'], 'pallet.jpg', { type: 'image/jpeg' })
const blurredBlob = new Blob(['blurred bytes'])
const smallBlob = new Blob(['small bytes'])
const saved = { id: 'photo_1' } as LoadingPhoto

function flowWith(blur: (photo: File) => Promise<BlurResult>, shrink: (photo: Blob) => Promise<Blob> = async () => smallBlob) {
  const calls = { shrink: [] as Blob[], upload: [] as BlurResult[] }
  const flow = createPhotoFlow({
    blur,
    shrink: (photo) => {
      calls.shrink.push(photo)
      return shrink(photo)
    },
    upload: async (photo) => {
      calls.upload.push(photo)
      return saved
    },
  })
  return { flow, calls }
}

const blurFails = async (): Promise<BlurResult> => {
  throw new Error('model not loaded')
}
const blurWorks = async (): Promise<BlurResult> => ({ blob: blurredBlob, facesDetected: 2, blurred: true })

test('a blur that throws leaves nothing to upload, and the original is never shrunk or sent', async () => {
  const { flow, calls } = flowWith(blurFails)
  await assert.rejects(flow.take(original), /model not loaded/)
  await assert.rejects(flow.send(), /No prepared photo/)
  assert.equal(calls.shrink.length, 0)
  assert.equal(calls.upload.length, 0)
})

test('a retake whose blur throws does not leave the earlier photo ready to send', async () => {
  let attempt = 0
  const { flow, calls } = flowWith(() => (attempt++ === 0 ? blurWorks() : blurFails()))
  await flow.take(original)
  await assert.rejects(flow.take(original), /model not loaded/)
  await assert.rejects(flow.send(), /No prepared photo/)
  assert.equal(calls.upload.length, 0)
})

test('faces found but not blurred stop on the phone', async () => {
  const { flow, calls } = flowWith(async (photo) => ({ blob: photo, facesDetected: 1, blurred: false }))
  await assert.rejects(flow.take(original), /not blurred/)
  await assert.rejects(flow.send(), /No prepared photo/)
  assert.equal(calls.upload.length, 0)
})

test('a shrink that fails leaves nothing to upload', async () => {
  const { flow, calls } = flowWith(blurWorks, async () => {
    throw new Error('cannot decode')
  })
  await assert.rejects(flow.take(original), /cannot decode/)
  await assert.rejects(flow.send(), /No prepared photo/)
  assert.equal(calls.upload.length, 0)
})

test('the upload gets the shrunk result of the blur, with the numbers the blur reported', async () => {
  const { flow, calls } = flowWith(blurWorks)
  await flow.take(original)
  assert.deepEqual(calls.shrink, [blurredBlob]) // shrinks after the blur, not the camera's file
  assert.equal(await flow.send(), saved)
  assert.deepEqual(calls.upload, [{ blob: smallBlob, facesDetected: 2, blurred: true }])
})

test('a failed send keeps the photo, so it can be sent again', async () => {
  const uploads: BlurResult[] = []
  const flow = createPhotoFlow({
    blur: blurWorks,
    shrink: async () => smallBlob,
    upload: async (photo) => {
      uploads.push(photo)
      if (uploads.length === 1) throw new ApiRequestError(0, 'NETWORK', 'offline')
      return saved
    },
  })
  await flow.take(original)
  await assert.rejects(flow.send(), /offline/)
  assert.equal(await flow.send(), saved)
  assert.equal(uploads.length, 2)
})

// ---------- What the screen may claim ----------

test('nothing is said about faces while the blur step is not connected', () => {
  assert.equal(faceNote({ facesDetected: 0, blurred: false }, false), null)
  assert.equal(faceNote({ facesDetected: 2, blurred: true }, false), null)
})

test('with the blur step connected, only a blurred photo is called blurred', () => {
  assert.equal(faceNote({ facesDetected: 2, blurred: true }, true), 'blurred')
  assert.equal(faceNote({ facesDetected: 0, blurred: false }, true), 'none')
  assert.equal(faceNote({ facesDetected: 2, blurred: false }, true), null)
})

// ---------- What a failed upload means ----------

test('a failed upload is sorted by what the loader can do next', () => {
  const api = (status: number, code: ApiRequestError['code'], details?: unknown) => new ApiRequestError(status, code, 'msg', details)
  const faces = api(400, 'VALIDATION_ERROR', { facesDetected: 1 })
  assert.deepEqual(failureOf(faces), { kind: 'faces' })
  assert.deepEqual(failureOf(api(400, 'VALIDATION_ERROR')), { kind: 'refused' })
  assert.deepEqual(failureOf(api(400, 'VALIDATION_ERROR', { code: 'LIMIT_FILE_SIZE' })), { kind: 'refused' })
  assert.deepEqual(failureOf(api(409, 'INVALID_TRANSITION', { status: 'LOADED' })), { kind: 'conflict', status: 'LOADED' })
  assert.deepEqual(failureOf(api(409, 'CHECKPOINT_DISABLED', { country: 'DK' })), { kind: 'conflict', status: null })
  assert.deepEqual(failureOf(api(0, 'NETWORK')), { kind: 'network' })
  assert.deepEqual(failureOf(api(500, 'INTERNAL')), { kind: 'server' })
  assert.deepEqual(failureOf(new SyntaxError('bad json')), { kind: 'server' })
})
