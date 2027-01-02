// Injected into the browser's project loader. Compare at most once per reopen.
const demoSources = DEMO_SOURCES
export async function savedDemo(image) {
  const candidates = demoSources[image.size]
  if (!candidates) return
  const bytes = await crypto.subtle.digest('SHA-256', await image.arrayBuffer())
  const hex = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
  return candidates[hex]
}
