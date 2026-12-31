# Render interface v1

The connected editor keeps its ordinary editing and PNG export local. Choosing a mode sends nothing. **Send pixels & save PNG** submits one edited frame to the current host. A service with permission to receive that frame can implement this interface.

## Request

`POST /api/auralume/v1/render`

| Header | Value |
| --- | --- |
| Content-Type | `application/octet-stream` |
| Content-Length | Width × height × 4 bytes |
| X-Width | Positive input width in pixels |
| X-Height | Positive input height in pixels |
| X-Mode | `grade`, `classic`, `fast` or `quality` |

The body is straight sRGB RGBA, one unsigned byte per channel, starting at the top left in row order. Each row has exactly four times the width in bytes. No filename, EXIF data, original file bytes or other images are included. Pixels themselves can be sensitive. Same-origin browser requests may include existing cookies for the host.

## Modes

| Mode | Request | Output |
| --- | --- | --- |
| grade | Automatic color correction | Input dimensions |
| classic | Grade and resize, including images with transparency | 3,840-pixel long edge |
| fast | Grade and quick neural enlargement | 3,840-pixel long edge |
| quality | Grade and higher quality neural enlargement | 3,840-pixel long edge |

Input limits are 16,000,000 pixels and 16,384 pixels per side. Enlargement requires a long edge below 3,840. Round the scaled short edge to the nearest integer, with a minimum of one pixel. Neural modes require opaque pixels, a long edge of at least 960 and a short edge of at least 64. The client offers Classic as a manual option.

## Response

1. Return HTTP 200 with a raw RGBA body in the same format.
2. Set `Content-Type: application/octet-stream`, `Content-Length`, `X-Width` and `X-Height` to describe the output. Send the body uncompressed.
3. Send `Cache-Control: no-store`.
4. Return a non-2xx status with a short, safe plain-text explanation for invalid inputs, a busy worker or a failed job.

A 960 × 96 input uses 368,640 bytes. A successful enlargement returns 3,840 × 384 pixels in 5,898,240 bytes. The browser checks the result, encodes the PNG and drops results if the edit changed. It blocks redirects and does not retry. Canceling stops the browser request. Bytes already transmitted may have reached the host.

## Time limits

For this local development service, allow five minutes for grading and Classic. Neural jobs have a minimum of five minutes. Allow two minutes of setup plus 30 seconds per started input megapixel for Fast or two minutes per started input megapixel for Quality. A 2,508 × 2,508 Quality job gets 16 minutes. The largest eligible Quality job gets 32 minutes. The client allows one additional minute for transfer and encoding. Cancel remains available throughout the request.

## Integration

1. Run `npm run build:connected` in the editor checkout.
2. Serve `dist/AuraColor-4K-Connected.html` and the render route on the same origin.
3. For the development integration test, serve the page at `http://127.0.0.1:4179/` and run `npm run test:connected` from the editor checkout. The test uses a synthetic gradient.

The interface does not grant service access. For an independent implementation, change the processor label in `src/connected.html`, status text and filenames in `src/editor.ts` and the About text in `scripts/bundle.mjs` before building the editor. Update the integration test to expect the new label. Keep the v1 route unchanged for compatibility. A production host must provide access control, a privacy policy, resource limits, cancellation and appropriate transport security. Store no service credentials in the browser build.
