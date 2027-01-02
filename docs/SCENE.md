# Scene-aware editing

**Scene-aware** adds a second pass to Natural. It estimates which parts of a photo share a color cast, uses relative depth to vary local contrast and can protect colored light and reflections. Estimates can be wrong, especially at edges. Compare with Natural and the original before saving.

For a demo, the browser requests one precomputed map of roughly 179–286 KB. For another image, **Run on this device** loads about 101 MB of compressed models and WebAssembly on first use. A module worker analyzes a copy of the image in the browser. The scene requests carry no photo pixels. A failed download leaves Natural available.

## Build the optional scene files

Run these commands from the repository root with Node.js 22.14 or newer. The fetch step downloads about 104 MB of public files from [AuraColor](https://auracolor.aunysillyme.dev/) into the ignored `build/scene-assets/` directory. Only run it when preparing assets. Builds read local files.

```sh
npm ci --ignore-scripts
node scripts/scene.mjs fetch
node scripts/scene.mjs build build/scene-test
node scripts/scene.mjs verify build/scene-test
```

To reuse an offline copy, skip `fetch` and pass its root as the last argument to `build`. The root must contain `runtime/`, `scene-assets/`, `scene-models/` and `scene-licenses/`. Use a clean, separate output directory.

```sh
node scripts/scene.mjs build build/scene-test /path/to/assets
node scripts/scene.mjs verify build/scene-test
```

[The build module](../scripts/scene.mjs) exports `await buildScene(out, assetsRoot)`. Omitting `assetsRoot` selects the same local cache as the CLI. It copies only the listed assets and bundles `scene-client.js` and `scene-worker.js` from [editable source](../studio/scene/). Keep both scripts and the four directories together when serving the editor over HTTPS or localhost. Serve the JavaScript modules with a JavaScript MIME type and the binary parts as unmodified bytes. Allow the worker to compile WebAssembly.

## Verify a release

[The manifest](../studio/scene/assets.json) records demo IDs, part order, lengths and SHA-256 digests. A binary part's filename is its SHA-256 followed by `.bin`. The fetch command rejects redirects. Both fetch and build check each asset before writing it. The browser also verifies the parts before decompression and checks the complete uncompressed runtime and model digests.

`verify` checks all 30 assets and the two built scripts against the release pins. If a check fails, confirm the source revision, lockfile and asset directory. A changed script can still be built for development. Only update release pins after reviewing and testing the change. If a public asset disappears, use a verified offline copy. Avoid shipping partial output from an interrupted build.

## Variable mask sizes

The image input keeps its aspect ratio, rounded to the model stride. DETR produces one mask per query at a quarter of that input size along each axis. The pinned export declared 16 × 16 on both `pred_masks` and its pre-Cast value, `graph_output_cast_2`. A 640 × 640 input produces 160 × 160 masks. A landscape or portrait image needs independent values for height and width.

After the normal integrity checks, the [worker](../studio/scene/scene-worker.mjs) uses a [model-specific metadata correction](../studio/scene/mask-shape.mjs). It clears the two fixed dimensions in both records, preserving the tensor rank, batch and query dimensions. [ONNX allows independent unknown dimensions](https://onnx.ai/onnx/repo-docs/IR.html#static-tensor-shapes). The correction operates only on the decompressed worker buffer. The original files remain byte-identical in the browser cache. No resampling or warning filter is involved.

The offsets belong to one exact export. For any model replacement, check the declarations again and retire the correction if the new export is already dynamic. Never update the offsets or reference digest just to pass verification. To reproduce the reference with the ONNX library, load the original FP16 model, clear `dim_value` on axes 2 and 3 of those two records with `ClearField`, run the ONNX checker and serialize the model. The scene verify command compares the entire corrected model with that independently generated SHA-256. It also checks the original packed parts and both browser bundles.

Serve the connected studio on localhost port 8787, then run `node tests/studio/scene-test.cjs` in the project root with sandboxed Chromium. The test fails on an ONNX output-size warning and checks online and cached offline inference. For a replacement model, also compare class IDs, confidence, labels and depth for square, portrait and landscape inputs.

## Source and credits

- The [MIT license](../LICENSE) covers Auny LLC's browser source. [The client](../studio/scene/scene-client.mjs) selects a demo map or starts [the worker](../studio/scene/scene-worker.mjs). [Inference](../studio/scene/inference.mjs) produces class, confidence and relative depth maps. [Rendering](../studio/scene/render.mjs) applies them to the Natural result. [Data loading](../studio/scene/scene-data.mjs) handles integrity, decompression and demo decoding.
- The ten demo maps are precomputed analysis data for Auny LLC's example images. [COCO panoptic categories](https://github.com/cocodataset/panopticapi/blob/master/panoptic_coco_categories.json) supply the [label indices](../studio/scene/labels.mjs).
- [DETR ResNet-50 Panoptic](https://huggingface.co/facebook/detr-resnet-50-panoptic) by Facebook AI uses [Xenova's FP16 ONNX conversion](https://huggingface.co/Xenova/detr-resnet-50-panoptic/tree/ea24b2d4e0bfae31f0a1299ba3fb892a2df064de/onnx).
- [Depth Anything V2 Small](https://huggingface.co/depth-anything/Depth-Anything-V2-Small) by the Depth Anything team uses [ONNX Community's Q4F16 export](https://huggingface.co/onnx-community/depth-anything-v2-small/tree/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx).
- The model distribution includes [model credits](https://auracolor.aunysillyme.dev/scene-licenses/models.txt) and [Apache License 2.0](https://auracolor.aunysillyme.dev/scene-licenses/Apache-2.0.txt). Gzip compression and splitting preserve the model parameters.
- Microsoft ONNX Runtime Web 1.31.1 includes its [MIT license](https://auracolor.aunysillyme.dev/scene-licenses/onnxruntime.txt) and [third-party notices](https://auracolor.aunysillyme.dev/scene-licenses/ThirdPartyNotices.txt). Keep all four notice files with the assets.
