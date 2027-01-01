# Video Face Redactor

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-video-face-redactor/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-video-face-redactor/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-video-face-redactor/)

[日本語版 README](README.ja.md)

A privacy-focused, single-HTML app for finding faces in videos and hiding them with pixelation, blur, solid fill, or emoji — without uploading the selected video to a server.

Video Face Redactor runs face detection, review/editing, redaction, and H.264 MP4 export locally in the browser. H.264/AVC input is supported, and H.265/HEVC input is also accepted when the current browser/device can decode it through WebCodecs.

## 🚀 Live demo

### [Open Video Face Redactor on GitHub Pages](https://ttomohisa.github.io/htmlapps-video-face-redactor/)

GitHub Pages delivers the initial HTML. After it loads, video parsing, face detection, review/editing, masking, and MP4 export are processed locally on your device. The video you select is not uploaded by the app.

HEVC/H.265 input depends on the browser, OS, and device decoder. The app checks compatibility when a video is selected.

[![Video Face Redactor with four automatically pixelated faces in the sample clip](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-video-face-redactor/)

## Features

- Automatically starts face detection after a video is loaded
- Face detection with YuNet + ONNX Runtime Web
- Scan at 1, 2, 5 or 10 checks per second or check every frame
- Final-frame detection to reduce missed faces at the end of a video
- Aspect-ratio-preserving face analysis to improve mask alignment
- Frame stepping and playback at 0.25×, 0.5× or 1×
- Review progress for flagged scenes and undo for deleted masks
- In-app playback and re-download of the exported MP4
- Exact-frame review using MP4 sample timestamps
- Re-detect the current frame when a face mask is misplaced
- Pixelate / blur / solid fill / emoji redaction
- Adjustable mask padding
- Manual masks for missed faces
- Manual-mask duration: one frame, ±1 / 3 / 5 seconds, or the whole video
- Manual masks can follow edited positions or stay fixed
- Original / 1080p / 720p output sizes
- Editable output filename
- AAC audio passthrough when compatible
- Japanese and English UI in the same HTML
- Mobile-first controls with a safe-area-aware bottom navigation bar
- Face-detection progress shown directly over the preview on mobile
- Embedded SVG favicon
- Runtime network access blocked with `connect-src 'none'`
- Standalone HTML and self-extracting HTML builds

> **Before sharing an older export:** In v1.2.0 and earlier, a mirrored video or a video with a gap in its timestamps could save a mask in the wrong place or on the wrong frame. Audio cut from the beginning, or a track disabled in the original, could also be present in the saved file. Listening to the original is not enough to rule this out. If your clip was affected, reopen the original in v1.2.1 or later, check the masks and export again. Turn audio off if it isn't needed. Updating the app does not change MP4s you have already saved.
>
> Face detection and tracking can still miss faces. Review the entire exported file before sharing.

## Quick start

### Use the web demo

Just [open the GitHub Pages demo](https://ttomohisa.github.io/htmlapps-video-face-redactor/). No installation or account is required.

### Download a standalone copy

1. Open the [latest GitHub Release](https://github.com/ttomohisa/htmlapps-video-face-redactor/releases/latest) and download **video-face-redactor.html** under **Assets**.
2. Open the saved HTML in a browser that supports WebCodecs and gzip decompression. The app starts in Japanese. Select **EN** for English.
3. Open **How to use & notes → App information** to check the version, UTC build time and licenses. On wider screens the footer also shows the version.

The HTML includes the face detector and video libraries. It works offline without an account, installation or local server. The smaller **video-face-redactor.self-extract.html** unpacks the same app in the browser. Only one HTML file is needed. If your browser restricts local files, use the HTTPS demo.

## Usage

1. Select **Choose a video** or drop an MP4 or MOV onto the preview.
2. Wait for automatic face detection to finish. The default is five checks per second. For faces that appear briefly, choose **Every frame** under **Scan detail** and select **Find faces**. This takes longer and can still miss faces.
3. Use **Review/Edit** for playback and frame stepping. Select a track, a timeline marker, or **Go to next scene to review** in the export settings to pause on the relevant frame and outline the face. Slow playback to 0.25× or 0.5× to look for fleeting faces.
4. If a mask is misplaced, stop on that frame and use **Find faces again here**.
5. Choose **Pixelate**, **Blur**, **Fill**, or **Emoji** as the hiding style.
6. **Fill** covers the entire rectangle in the selected color. **Emoji** draws the character on an opaque dark rectangle. Increase **Extra cover area** if any part of a face extends past the mask.
7. For a missed face, select **+ Add a mask** beside the playback controls and drag around the face. For keyboard entry, choose **Enter coordinates** and enter the left, top, width and height in video pixels, measured from the top-left of the upright frame. Use **Style → Manual mask settings** to change its duration and movement. **Keep position** covers the same location throughout the interval. With **Follow movement**, move the selected cover at different frames to set the positions it moves between.
8. Select **Export** beside the desktop preview or **Save** in the phone navigation. Set the output filename, resolution, quality, and audio option.
9. Check the Export mask summary for enabled and disabled masks, brief detections and review progress. A person can appear in multiple segments. Faces can still be visible even with zero flags.
10. Export the H.264 MP4. The entire file uses the masks and style selected at the start of the export. With zero enabled masks, select **Export without hiding faces** and confirm to continue. If a full re-analysis fails, retry it before exporting.
11. Select **Preview exported MP4** and review the whole result before sharing. Use **Download again** to save another copy. Playback speed does not affect the saved file. Check audio at 1×.

### Review progress and undo

- Check that the face is covered, then choose **Mark reviewed and continue** to move to the next pending segment. For the last segment, select **Mark reviewed**. Select a reviewed segment in Masks and choose **Mark unreviewed** to put it back in the queue.
- Choosing **Hide this face** or **Dismiss candidate** counts as reviewing a brief detection. Progress measures the flagged segments and candidates only. Watch the entire video to check for missed faces.
- Changing the mask style or margin resets mask confirmations. Check any segments affected by a new detection pass again.
- Use **Undo delete** in Masks or **Ctrl+Z** (**⌘Z** on Mac) for the last 20 deletions, including dismissed candidates and bulk clears. Changing the video or running detection again clears the history. When a replacement would discard review decisions or manual edits, you can cancel and keep working on the current video.
- The preview shows the most recent export. Export again to include edits made after it started. Starting another export or changing the video removes the previous preview.

### Mobile controls

On screens up to 600px wide, a fixed bottom navigation bar provides quick access to:

- **Video** — choose or replace the input video
- **Faces** — face-detection settings and re-analysis
- **Review/Edit** — playback, frame stepping, and corrections
- **Style** — pixelate / blur / fill / emoji and manual masks
- **Save** — output filename and export settings

On a phone, **Review/Edit** shows the mask list and **Style** shows effects and padding. The **− / +** controls in the preview also adjust padding.

## Supported formats

### Video input

| Input | Support |
| --- | --- |
| H.264 / AVC (`avc1.*`, `avc3.*`) | Supported when the browser can decode the exact video |
| H.265 / HEVC (`hvc1.*`, `hev1.*`) | Supported when the browser/device provides WebCodecs HEVC decoding |
| AV1 / VP9 | Not supported in v1 |

Pixel videos using codec strings such as `hvc1.1.6.L123` can be opened when HEVC decoding is available in the current browser/device. Compatibility is checked automatically when the video is loaded.

A normal full-length MP4 edit that compensates for reordered frames is supported. Some editors leave discarded frames in the file and hide them using an edit list. Others produce gaps in the frame timestamps. If the app cannot match the visible frames or their orientation to the exported frames, it will not analyze or export the video. Re-encode just the intended section upright as a new MP4, then open that file here.

### Video output

Export is H.264 MP4. The app checks whether the current browser/device can encode the selected output resolution before enabling export.

### Audio

When audio is enabled, the app copies audio without re-encoding if the video contains one compatible AAC track. If the track is disabled, its playback volume is not 100%, or there are multiple audio tracks, the export is silent. The app does not turn a muted track back on or guess which track to share. If an edit hides audio at the start or end and cannot be copied without retaining hidden sound, the app turns audio off and shows a warning. To keep the intended sound, re-encode just the part you want in a video editor first. MP3, other unsupported codecs and incompatible timelines also disable audio. An `mp4a` label alone does not identify AAC. Check the audio status in the export preview. Turn audio off if voices or other sounds could identify someone.

## Publish a GitHub Release

1. Set an unused stable `major.minor.patch` version in [app.config.json](app.config.json), update the [changelog](CHANGELOG.md) and rebuild the standalone file in the repository root.
2. Merge into `main`. [Publish versioned GitHub Release](.github/workflows/release.yml) runs the repository checks, builds both HTML files and tests the built artifacts, including the MP4 actually downloaded from the app in Chromium. After these steps pass, it creates the `v<version>` tag at the merged commit and publishes the release with generated notes.
3. Check the [Releases page](https://github.com/ttomohisa/htmlapps-video-face-redactor/releases). The assets are `video-face-redactor.html`, `video-face-redactor.self-extract.html`, `dependency-manifest.json` and `self-extract-manifest.json`. The last file lists the two HTML files under their build names, `index.html` and `index.self-extract.html`.

An existing release for the version is skipped. A tag without a matching release stops publication so its target can be checked. To retry after a failed build, run the release workflow on `main`. GitHub Pages deploys independently.

## Publish with GitHub Pages

The repository includes a workflow that builds the fully embedded HTML and deploys `dist/` to GitHub Pages automatically.

1. Open **Settings -> Pages -> Build and deployment -> Source** and select **GitHub Actions** once.
2. Push to `main`, or manually run **Deploy standalone app to GitHub Pages** from the Actions tab.
3. The workflow runs repository checks, rebuilds the standalone HTML from pinned dependencies, and publishes `dist/`.
4. After a successful deployment, the demo is available at <https://ttomohisa.github.io/htmlapps-video-face-redactor/>.

If Pages has not been enabled yet, the workflow still builds the app and skips only the deployment, with setup instructions in the Actions summary.

See the [GitHub Pages deployment guide](docs/GITHUB_PAGES.md) for setup and troubleshooting.

## Development and build layout

```text
.
├─ src/index.template.html          # Application template and inline runtime
├─ src/embedded/ort-wasm-gzip.part*.b64 # Pinned WASM chunks assembled at build time
├─ app.config.json                  # App metadata and output settings
├─ dependencies.json                # Pinned MP4Box.js build dependencies
├─ build-standalone.bat             # Windows build entry point
├─ build-standalone.ps1             # Standalone HTML builder
├─ scripts/
│  ├─ build-self-extract.ps1        # Self-extracting HTML builder
│  ├─ check-repository.ps1          # Repository checks
│  ├─ test-artifacts.cjs           # Regression checks on generated files
│  └─ verify-self-extract.ps1       # Self-extract verification
├─ dist/index.html                  # Generated standalone HTML
├─ dist/index.self-extract.html     # Self-extracting edition
├─ video-face-redactor.html         # Generated root-level standalone copy
├─ docs/
│  ├─ GITHUB_PAGES.md               # GitHub Pages setup and troubleshooting
│  └─ GITHUB_PAGES.ja.md            # Japanese Pages guide
└─ .github/workflows/
   ├─ build-standalone.yml          # Build validation on push / pull request
   ├─ release.yml                   # Version tag and GitHub Release
   └─ deploy-pages.yml              # Build and deploy dist/ to GitHub Pages
```

### Build on Windows

```bat
build-standalone.bat
```

The first build downloads the exact MP4Box.js version pinned in `dependencies.json` and caches the files under `vendor/`.

To download the pinned MP4Box.js files again:

```powershell
.\build-standalone.ps1 -RefreshDependencies
```

To skip the self-extracting HTML build:

```powershell
.\build-standalone.ps1 -SkipSelfExtract
```

The build process automatically:

- Downloads the pinned MP4Box.js 2.4.1 ESM chunks when missing and checks the SHA-256 of each file, including cached copies, before embedding it. If a cached file fails verification, use `-RefreshDependencies` to fetch it again
- Gzip-compresses MP4Box.js before Base64 embedding
- Keeps ONNX Runtime Web JavaScript, WASM, and the YuNet model gzip-compressed inside the HTML
- Rejects unresolved dependency placeholders
- Rejects external runtime `<script src="https://...">` references
- Writes `dist/dependency-manifest.json` with source URLs, sizes, and SHA-256 hashes
- Generates `dist/index.html`
- Generates `dist/index.self-extract.html`
- Generates the convenient root-level `video-face-redactor.html` copy

## How it works

```text
MP4 / MOV
   ↓
MP4Box.js
   ↓
H.264 / H.265 compressed video samples
   ↓
WebCodecs VideoDecoder
   ↓
Video frames
   ├─ YuNet face detection → face positions → review / manual correction
   └─ Canvas redaction → WebCodecs VideoEncoder (H.264)
                                      ↓
Compatible AAC audio ─────── copied ──┤
                                      ↓
                                  MP4Box.js
                                      ↓
                                   MP4 file
```

## Privacy and runtime network protection

The standalone HTML contains the runtime assets required for face detection and video processing.

- Selected videos are processed locally in the browser
- The app contains no upload flow for video or audio data
- YuNet, ONNX Runtime Web JavaScript, and ONNX Runtime WebAssembly are embedded in the HTML
- MP4Box.js is embedded by the build process
- The generated page uses a Content Security Policy containing `connect-src 'none'`
- No CDN is contacted while the generated app is running

The GitHub Pages version requires one initial HTML request from GitHub. After the page loads, selected videos stay in the browser and are not uploaded by the app. For a fully disconnected session, open the generated `dist/index.html` locally.

The build step may use the network to obtain pinned dependencies. That is separate from runtime video processing.

## Limitations

- Face detection and tracking can miss faces or place a mask incorrectly, especially with fast motion, occlusion, extreme angles, or very small faces.
- H.265 / HEVC input depends on browser, OS, and device decoder support.
- Export is H.264 MP4 even when the input video is HEVC.
- Audio copying requires a compatible timeline. A supported, fully excluded AAC priming packet is removed, not just hidden by playback metadata. See [Audio timeline safety](APP_SPEC.md#audio-timeline-safety).
- The export uses fragmented MP4. Some media tools report an empty frame count or raw audio duration. Use a fragment-aware reader to verify samples and playback.
- Long or 4K videos can use substantial memory because compressed samples and encoded output are kept in memory before final MP4 muxing.
- Unusual MOV structures or unsupported display transforms may require re-encoding the source video.
- The exported video should always be reviewed from beginning to end before it is shared.

## Dependencies

| Library / model | Version | License | Purpose |
| --- | ---: | --- | --- |
| ONNX Runtime Web | 1.27.0 | MIT | Browser-side YuNet inference |
| YuNet face detection model | 2023mar | MIT | Face detection |
| MP4Box.js | 2.4.1 | BSD-3-Clause | MP4/MOV parsing, sample extraction, and MP4 muxing |
| WebCodecs | Browser API | — | Video decoding and H.264 encoding |

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party notices.

## Regression tests

With Node.js 22 or newer installed, run `node --test tests/*.test.cjs tests/*.test.mjs` (or `scripts/check-repository.ps1`). The suites execute production UI/analysis, Help and bounded audio mux functions using synthetic frames/rectangles and a tiny generated AAC fixture. Pinned MP4Box chunks are restored from the committed HTML into a temporary directory, so tests work without a vendor cache, network access, FFmpeg or a new codec installation. They do not replace real inference, native WebCodecs encoding, browser-layout or anonymization-quality checks.

After a full build, run `node scripts/test-artifacts.cjs` to require source/root/dist/restored-self-extract regressions and exact generated-artifact parity. CI runs this before publishing full builds; the preview check uses `--without-self-extract` because its existing build contract skips that wrapper. The standalone PowerShell builder itself retains its existing requirements and does not require Node.

After building, run `node scripts/mobile-layout.browser.cjs` with Playwright 1.58.2 and Chromium to check startup, offline licenses and responsive layouts. For the media checks, use a browser with working H.264 WebCodecs support, plus FFmpeg and ffprobe on your PATH. The [media workflow](.github/workflows/verify-media.yml) contains the pinned Linux setup; a browser that cannot export H.264 does not count as a pass.

```sh
node scripts/review-export.browser.cjs
node scripts/orientation.browser.cjs
node scripts/timeline-privacy.browser.cjs
node scripts/review-interactions.browser.cjs
```

These tests open the built HTML. They check the editor against the downloaded MP4, including mask pixels, frame timing and which AAC packets are actually present. The PR preview and the versioned Release run media checks before publishing; GitHub Pages deploys independently.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues.

## License

Copyright © 2026 Tomohisa Takagi

Licensed under the [MIT License](LICENSE).

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.

## v1.1.1

Translate accessible labels for mask margin, effect, duration and face tracking when the language changes.

## v1.1.2

Check the new video before switching. If loading fails, keep the previous video, masks, deletion history and last export available.

## v1.1.3

The review progress bar now has an accessible name that includes the number of reviewed scenes. The count still updates as you mark scenes as reviewed.

## v1.2.0

If you used **Fill** or **Emoji** in an earlier version, review the saved MP4 before sharing. Older exports may show the corners of a mask or parts of a face through an emoji. To apply the fix, open the original video, check the masks and export again.
