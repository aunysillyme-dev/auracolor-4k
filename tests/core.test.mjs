import test from 'node:test'
import assert from 'node:assert/strict'
import { correct, defaults, histogram, hex, size4k, runPlugins, plugins, monochrome } from '../build/core.js'

const rgba = (...values) => new Uint8ClampedArray(values)
const adjust = (pixels, changes) => correct(pixels, { ...defaults(), ...changes })

test('default edits preserve every byte without aliasing the input', () => {
  const pixels = Uint8ClampedArray.from({ length: 1024 }, (_, i) => i % 256)
  const output = correct(pixels, defaults())
  assert.deepEqual(output, pixels)
  assert.notEqual(output.buffer, pixels.buffer)
  assert.notEqual(defaults(), defaults())
})

test('neutral and black references set gray and stretch the remaining range', () => {
  const pixels = rgba(120, 90, 60, 180, 12, 12, 12, 255, 255, 255, 255, 90)
  const balanced = adjust(pixels, { neutral: [120, 90, 60] })
  assert.deepEqual(balanced.slice(0, 4), rgba(94, 94, 94, 180))
  const levels = adjust(pixels, { black: 12 })
  assert.deepEqual(levels.slice(4), rgba(0, 0, 0, 255, 255, 255, 255, 90))
  assert.deepEqual(adjust(pixels, { neutral: [0, 0, 0] }), pixels)
})

test('signed controls change RGB without changing alpha or hidden colors', () => {
  const pixels = rgba(100, 100, 100, 57, 5, 7, 12, 0)
  assert.deepEqual(adjust(pixels, { temperature: 100 }), rgba(150, 100, 50, 57, 5, 7, 12, 0))
  assert.deepEqual(adjust(pixels, { tint: -100 }).slice(0, 4), rgba(75, 125, 75, 57))
  assert.equal(adjust(pixels, { contrast: 50 })[0], 86)
  assert.equal(adjust(pixels, { brightness: -100 })[0], 0)
  assert.deepEqual(adjust(rgba(255, 0, 0, 1), { saturation: -100 }), rgba(54, 54, 54, 1))
})

test('histogram counts visible samples, including the endpoints', () => {
  const bins = histogram(rgba(0, 0, 0, 1, 255, 255, 255, 255, 255, 0, 0, 33, 255, 0, 0, 0))
  assert.equal(bins.length, 256)
  assert.equal(bins[0], 1)
  assert.equal(bins[54], 1)
  assert.equal(bins[255], 1)
  assert.equal(bins.reduce((sum, n) => sum + n), 3)
  assert.equal(hex(3, 155, 255), '#039BFF')
})

test('4K preserves orientation and never shrinks an existing large image', () => {
  assert.deepEqual(size4k(1920, 1080), { width: 3840, height: 2160 })
  assert.deepEqual(size4k(600, 800), { width: 2880, height: 3840 })
  assert.deepEqual(size4k(1, 1), { width: 3840, height: 3840 })
  assert.deepEqual(size4k(5000, 3333), { width: 5000, height: 3333 })
})

test('plugins run in order on a copy and see the original alpha', () => {
  const input = rgba(20, 30, 40, 77)
  const first = { id: 'a', name: 'Add', apply(p) { p[0] += 4; p[3] = 0 } }
  const second = { id: 'b', name: 'Double', apply(p, w, h) {
    assert.deepEqual([p[3], w, h], [77, 1, 1])
    p[0] *= 2
    p[3] = 255
  } }
  assert.deepEqual(runPlugins(input, 1, 1, [first, second]), rgba(48, 30, 40, 77))
  assert.deepEqual(input, rgba(20, 30, 40, 77))
  assert.ok(plugins.includes(monochrome))
  assert.deepEqual(runPlugins(input, 1, 1, [monochrome]), rgba(29, 29, 29, 77))
})

test('failed plugins never mutate source pixels', () => {
  const input = rgba(10, 20, 30, 63)
  const broken = { id: 'broken', name: 'Broken', apply(p) { p.fill(0); throw new Error('Stopped') } }
  assert.throws(() => runPlugins(input, 1, 1, [monochrome, broken]), /Stopped/)
  assert.throws(() => runPlugins(input, 1, 1, [{ ...broken, async apply() {} }]), /synchronously/)
  assert.deepEqual(input, rgba(10, 20, 30, 63))
})

test('invalid dimensions, buffers, sliders, samples and plugins fail explicitly', () => {
  const p = rgba(255, 0, 255, 255)
  for (const n of [0, -1, 1.5, NaN, Infinity]) assert.throws(() => size4k(n, 3), RangeError)
  assert.throws(() => hex(0, 256, 1), RangeError)
  assert.throws(() => histogram(rgba(1, 2, 3)), TypeError)
  for (const changes of [{ tint: NaN }, { contrast: 101 }, { black: 255 }, { neutral: [1, 2] }]) {
    assert.throws(() => adjust(p, changes), RangeError)
  }
  assert.throws(() => runPlugins(p, 2, 2, []), /Dimensions/)
  assert.throws(() => runPlugins(p, 1, 1, [{}]), TypeError)
  assert.throws(() => runPlugins(p, 1, 1, [monochrome, monochrome]), /Duplicate/)
})
