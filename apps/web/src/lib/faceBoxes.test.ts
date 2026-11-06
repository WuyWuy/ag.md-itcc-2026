import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mergeBoxes, tilesFor, withMargin, type Box } from './faceBoxes.ts'

const box = (x: number, y: number, width: number, height = width): Box => ({ x, y, width, height })

test('tiles cover every pixel of a landscape and a portrait photo, and stay inside it', () => {
  for (const [w, h] of [[4032, 3024], [3024, 4032], [1000, 1000]] as const) {
    const tiles = tilesFor(w, h)
    assert.ok(tiles.every((t) => t.x >= 0 && t.y >= 0 && t.x + t.width <= w && t.y + t.height <= h))
    for (const [px, py] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1], [w >> 1, h >> 1]] as const) {
      assert.ok(tiles.some((t) => t.width < Math.min(w, h) && px >= t.x && px < t.x + t.width && py >= t.y && py < t.y + t.height))
    }
  }
})

test('a face on the border between small tiles lies whole inside one of them', () => {
  const tiles = tilesFor(4032, 3024)
  const side = Math.min(...tiles.map((t) => t.width))
  const faceSize = Math.floor(side / 2) // the overlap is half a tile, so this is the largest face the small tiles must hold
  for (let x = 0; x + faceSize <= 4032; x += 97) {
    for (let y = 0; y + faceSize <= 3024; y += 97) {
      assert.ok(tiles.some((t) => t.width === side && x >= t.x && y >= t.y && x + faceSize <= t.x + side && y + faceSize <= t.y + side))
    }
  }
})

test('one face seen in several tiles counts once, and its box covers every sighting', () => {
  const merged = mergeBoxes([box(100, 100, 50), box(110, 105, 50), box(95, 98, 60)])
  assert.equal(merged.length, 1)
  assert.deepEqual(merged[0], { x: 95, y: 98, width: 65, height: 60 })
})

test('sightings that link two boxes merge them into one', () => {
  assert.equal(mergeBoxes([box(0, 0, 100), box(200, 0, 100), box(60, 0, 180, 100)]).length, 1)
})

test('two people side by side stay two faces, and no faces stay none', () => {
  assert.equal(mergeBoxes([box(100, 100, 50), box(400, 100, 50)]).length, 2)
  assert.deepEqual(mergeBoxes([]), [])
})

test('the margin grows the box on every side and stops at the edge of the photo', () => {
  assert.deepEqual(withMargin(box(100, 100, 100), 1000, 1000), { x: 65, y: 65, width: 170, height: 170 })
  assert.deepEqual(withMargin(box(0, 0, 100), 120, 120), { x: 0, y: 0, width: 120, height: 120 })
})
