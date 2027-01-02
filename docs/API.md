# Render interface v1

AuraColor 4K Community keeps ordinary editing, Undo, Redo and **Save PNG** on the device. The compact editor keeps up to 50 edits for the current image in this tab. Opening another image clears that history. The built-in Stillwater demo only offers local export.

The [full editor](../studio/) keeps a separate history for each open image. Its default build offers local export. The [connected build](BUILD.md#connected-configuration) adds optional rendering and Projects. Built-in demos offer local export of edits or a static Quality PNG of the original. Neither uses render time.

**Send pixels & save PNG** submits one full-resolution frame. The compact editor sends edited pixels. With untouched settings, the full editor sends the original pixels so the service grades the image once. With manual settings or **Keep my grade**, it sends the full-resolution edit. Review the destination and description before sending.

Hosted clients send to their own origin. The downloaded file defaults to https://auracolor.aunysillyme.dev and makes no automatic network request. The official website can check the `available` boolean at `/availability.json` without starting a render. Choosing a mode or adjusting grade strength sends no pixels.

**Save project** uses a separate account API. The [Projects client](../studio/cloud-client.js) uploads the project's name, original file and settings. The file may include metadata. These requests use different privacy and storage rules from the render endpoint.

## Request

`POST /api/auralume/v1/render`

| Header | Value |
| --- | --- |
| Content-Type | `application/octet-stream` |
| Content-Length | Width × height × 4 bytes |
| X-Width | Positive input width in pixels |
| X-Height | Positive input height in pixels |
| Accept | `application/vnd.auralume.progress-v1` |
| X-Mode | `grade`, `classic`, `turbo`, `fast` or `quality` |
| X-Grade-Strength | Optional whole percentage from `0` to `100`. Default `100`. |
| X-Keep-Grade | Optional `1` for enlargement modes. Skip automatic grading. |

The body is straight sRGB RGBA, one unsigned byte per channel, starting at the top left in row order. Each row has exactly four times the width in bytes. No filename, EXIF data, original file bytes or other images are included. Pixels themselves can be sensitive. The client omits credentials. It blocks redirects and never retries an upload automatically. The hosted service must authorize any origins it intends to support. Local files typically send the opaque `null` origin. A service that supports this must treat it as untrusted.

## Modes

| Mode | Request | Output |
| --- | --- | --- |
| grade | Automatic color correction | Input dimensions |
| classic | Grade and resize, including images with transparency | 3,840-pixel long edge |
| turbo | Quick resize with edge protection, including transparency | 3,840-pixel long edge |
| fast | Grade and quick neural enlargement | 3,840-pixel long edge |
| quality | Grade and higher quality neural enlargement | 3,840-pixel long edge |

Input limits are 16,000,000 pixels and 16,384 pixels per side. Enlargement requires a long edge below 3,840. Round the scaled short edge to the nearest integer, with a minimum of one pixel. Fast and Quality require opaque pixels, a long edge of at least 960 and a short edge of at least 64. Classic and Turbo accept smaller frames and transparency.

## Grade controls

Grade strength sets how much automatic correction to apply to the submitted pixels. At 0% the submitted colors pass through the grading stage unchanged. Enlarging can still change individual pixels. **Keep my grade** turns off automatic correction and disables the strength control. The compact editor includes the selected plugin's result in the submitted edit.

Send at most one value for each optional header. Use decimal digits without leading zeros, signs, decimals or a percent sign. Reject invalid values, repeated headers and `X-Keep-Grade` with `grade` using HTTP 400. If both values are valid, Keep takes precedence. The editor omits strength at 100% and when Keep is selected.

On success, echo the effective `X-Grade-Strength` from 0 through 99 or `X-Keep-Grade: 1` if requested. Omit both headers for the default grade. Allow both request headers in CORS preflight and expose both response headers to permitted cross-origin clients. The editor discards a missing, unexpected or mismatched acknowledgment without resubmitting. Older hosts may lack these options.

## Response

1. Return HTTP 200 with a raw RGBA body in the same format.
2. Set `Content-Type: application/octet-stream`, `Content-Length`, `X-Width` and `X-Height` to describe the output. Send the body uncompressed.
3. Send `Cache-Control: no-store`.
4. Return a non-2xx status with a short, safe plain-text explanation for invalid inputs, a busy worker or a failed job.

A 960 × 96 input uses 368,640 bytes. A successful enlargement returns 3,840 × 384 pixels in 5,898,240 bytes. The browser checks the result, encodes the PNG and drops results if the edit changed. It blocks redirects and does not retry. Canceling stops the browser request. Bytes already transmitted may have reached the host.

## Hosted usage limits

The official AuraLume service shares 100 minutes per UTC calendar month across all website and downloaded editor users. Each accepted request counts elapsed processing and transfer time plus 30 seconds. A request must fit within the remaining time at its full timeout allowance. Shorter operations may still fit. Local editing and **Save PNG** use no service minutes.

For HTTP 429, check `X-AuraLume-Error` before choosing a message.

| Value | Meaning | User action |
| --- | --- | --- |
| `monthly_limit` | The remaining shared allowance cannot cover this request | Show the reset date, offer local export and let the user request more time by [email](mailto:auny@aunysillyme.com?subject=AuraColor%204K%20-%20More%20AuraLume%20time) or [X DM](https://x.com/messages/compose?recipient_id=153438388) |
| `busy` | Another image is processing | Try again shortly |
| `rate_limit` | Too many requests in a short window | Wait a minute before trying again |

The monthly response includes `X-AuraLume-Reset` as the next month's start in ISO 8601 UTC and `Retry-After` in seconds. Expose these headers and the error code to allowed browser origins. Never automatically retry an upload. Use fixed contact links and keep photo data out of both links. Open X in a separate tab without a referrer. Independent hosts should set their own support destination.

## Optional progress stream

The hosted endpoint can return `Content-Type: application/vnd.auralume.progress-v1` instead of an octet stream. Send the output dimensions in the same headers. Expose both headers to allowed cross-origin callers. Omit the content length for streamed responses.

1. Send status bytes from 0 to 100. Repeated values act as heartbeats.
2. Send byte 255 followed by exactly one RGBA frame. Every subsequent byte is image data, including byte values of 254 and 255.
3. On failure before the frame, send byte 254 and end the stream. Readers discard incomplete, oversized or invalid frames.

## Time limits

Allow three minutes for Turbo and five minutes for grading and Classic. Neural jobs have a minimum of five minutes. Allow two minutes of setup plus 30 seconds per started input megapixel for Fast or two minutes per started input megapixel for Quality. A 2,508 × 2,508 Quality job gets 16 minutes. The largest eligible Quality job gets 32 minutes. The hosted gateway allows an additional 90 seconds plus four seconds per started MB of input and output. The browser allows another 15 seconds. Cancel remains available throughout the request.

## Integration

For the compact client, use the following steps.

1. Run `npm run build` in the editor checkout.
2. Serve `dist/AuraColor-4K-Community.html` and the render route on the same origin.
3. For the development integration test, serve the page at `http://127.0.0.1:4179/` and run `npm run test:connected` from the editor checkout. The test uses a synthetic gradient.

The full editor uses [studio/export.js](../studio/export.js). Both clients share [response parsing](../src/transport.ts) and [timeouts](../src/budget.ts). For an independent implementation, identify your service clearly in the interface and update its destination, connection policy, help and tests together. The interface grants no service access. Keep the v1 route for compatibility. A production host must provide access control, a privacy policy, resource limits, cancellation and appropriate transport security. Store no service credentials in the browser build.
