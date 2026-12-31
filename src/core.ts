/** RGB channels use byte values. Each signed slider ranges from -100 to 100. */
export interface Adjustments {
  tint: number
  temperature: number
  brightness: number
  contrast: number
  saturation: number
  neutral: readonly [number, number, number] | null
  black: number
}

export function defaults(): Adjustments {
  return {
    tint: 0, temperature: 0, brightness: 0, contrast: 0, saturation: 0,
    neutral: null, black: 0,
  }
}

function checkPixels(pixels: Uint8ClampedArray): void {
  if (!(pixels instanceof Uint8ClampedArray) || pixels.length % 4 !== 0) {
    throw new TypeError('Expected complete RGBA pixels in a Uint8ClampedArray')
  }
}

function checkSize(width: number, height: number): void {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new RangeError('Image dimensions must be positive integers')
  }
}

function isByte(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 255
}

// Rec. 709 luma weights on the displayed RGB channels.
function luma(r: number, g: number, b: number): number {
  return (2126 * r + 7152 * g + 722 * b) / 10000
}

export function hex(r: number, g: number, b: number): string {
  if (![r, g, b].every(isByte)) throw new RangeError('Expected RGB bytes')
  return '#' + [r, g, b].map(c => c.toString(16).padStart(2, '0')).join('').toUpperCase()
}

export function histogram(pixels: Uint8ClampedArray): Uint32Array {
  checkPixels(pixels)
  const bins = new Uint32Array(256)
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue
    const level = Math.round(luma(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!))
    bins[level] = bins[level]! + 1
  }
  return bins
}

/** Set the long side to 3,840 px unless the image is already that large. */
export function size4k(width: number, height: number): { width: number; height: number } {
  checkSize(width, height)
  const longest = Math.max(width, height)
  if (longest >= 3840) return { width, height }
  const fit = (n: number) => Math.max(1, Math.round(n * 3840 / longest))
  return { width: fit(width), height: fit(height) }
}

/** Apply uniform channel gains, levels, contrast, brightness and saturation. */
export function correct(pixels: Uint8ClampedArray, options: Adjustments): Uint8ClampedArray {
  checkPixels(pixels)
  const { tint, temperature, brightness, contrast, saturation, neutral, black } = options
  for (const value of [tint, temperature, brightness, contrast, saturation]) {
    if (!Number.isFinite(value) || Math.abs(value) > 100) {
      throw new RangeError('Each slider must be between -100 and 100')
    }
  }
  if (!isByte(black) || black === 255) throw new RangeError('Black must be an integer from 0 to 254')
  if (neutral !== null && (!Array.isArray(neutral) || neutral.length !== 3 ||
      !isByte(neutral[0]) || !isByte(neutral[1]) || !isByte(neutral[2]))) {
    throw new RangeError('Neutral must be a sample of three RGB bytes')
  }

  const output = new Uint8ClampedArray(pixels)
  // A clipped or black sample cannot supply a reliable white balance.
  const sample = neutral && Math.min(...neutral) > 0 ? neutral : null
  const gray = sample ? luma(sample[0], sample[1], sample[2]) : 1
  const gain = (c: 0 | 1 | 2) => sample ? gray / sample[c] : 1
  const warmth = temperature / 200
  const magenta = tint / 400
  const red = gain(0) * (1 + warmth + magenta)
  const green = gain(1) * (1 - magenta)
  const blue = gain(2) * (1 - warmth + magenta)
  const scale = (255 / (255 - black)) * (1 + contrast / 100)
  const offset = 127.5 * ((brightness - contrast) / 100)
  const level = (v: number) => Math.max(0, v - black) * scale + offset
  const color = saturation / 100

  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue
    const r = level(pixels[i]! * red)
    const g = level(pixels[i + 1]! * green)
    const b = level(pixels[i + 2]! * blue)
    const y = luma(r, g, b)
    output[i] = r + (r - y) * color
    output[i + 1] = g + (g - y) * color
    output[i + 2] = b + (b - y) * color
  }
  return output
}

export interface Plugin {
  id: string
  name: string
  /** Edit RGB in place, synchronously. The editor owns alpha. */
  apply(pixels: Uint8ClampedArray, width: number, height: number): void
}

export const monochrome: Plugin = {
  id: 'monochrome',
  name: 'Monochrome',
  apply(pixels) {
    for (let i = 0; i < pixels.length; i += 4) {
      if (!pixels[i + 3]) continue
      const gray = Math.round(luma(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!))
      pixels[i] = pixels[i + 1] = pixels[i + 2] = gray
    }
  },
}

export const plugins: readonly Plugin[] = [monochrome]

/** Run trusted plugins in the supplied order on a working copy. */
export function runPlugins(
  pixels: Uint8ClampedArray, width: number, height: number, plugins: readonly Plugin[],
): Uint8ClampedArray {
  checkPixels(pixels)
  checkSize(width, height)
  if (width * height !== pixels.length / 4) throw new RangeError('Dimensions do not match RGBA data')
  const ids = new Set<string>()
  for (const plugin of plugins) {
    if (!plugin || typeof plugin.id !== 'string' || !plugin.id.trim() ||
        typeof plugin.name !== 'string' || !plugin.name.trim() || typeof plugin.apply !== 'function') {
      throw new TypeError('Each plugin needs an id, name and apply function')
    }
    if (ids.has(plugin.id)) throw new Error('Duplicate plugin id: ' + plugin.id)
    ids.add(plugin.id)
  }
  const output = new Uint8ClampedArray(pixels)
  for (const plugin of plugins) {
    const result: unknown = plugin.apply(output, width, height)
    if (result instanceof Promise) {
      // Reject asynchronous work without leaving a rejected promise unhandled.
      void result.catch(() => {})
      throw new TypeError('Plugins must run synchronously: ' + plugin.id)
    }
    if (output.length !== pixels.length) throw new Error('Plugin detached the pixel buffer: ' + plugin.id)
    for (let i = 3; i < pixels.length; i += 4) output[i] = pixels[i]!
  }
  return output
}
