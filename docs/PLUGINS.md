# Add a filter

This interface belongs to the compact Community HTML. A plugin edits RGB on a working copy after the manual corrections. The editor restores the original alpha channel after each plugin. The menu lets a user choose one plugin at a time. The full website's color and detail tools live in [studio/local.js](../studio/local.js).

1. Define the plugin in [src/core.ts](../src/core.ts) before the `plugins` array.
2. Give it a unique ID and a readable name.
3. Register it once in the array.

```ts
export const invert: Plugin = {
  id: 'invert',
  name: 'Invert',
  apply(pixels) {
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] === 0) continue
      for (let c = 0; c < 3; c++) pixels[i + c] = 255 - pixels[i + c]!
    }
  },
}

export const plugins: readonly Plugin[] = [monochrome, invert]
```

Replace the existing array declaration when adding this example. The input `[10, 20, 30, 128]` should become `[245, 235, 225, 128]`. Add the case to [the core tests](../tests/core.test.mjs) and run `npm test`.

A plugin receives `(pixels, width, height)`. It runs synchronously in the page. Keep it deterministic and free of uploads and persistent storage. Review the source before including it. The plugin API is for trusted code and provides no sandbox.
