# App specification

- **Name:** Video Face Redactor / 動画顔ぼかし
- **Version:** `version` in [app.config.json](app.config.json)
- **Initial language** Japanese. The header switches between Japanese and English.
- **Primary artifact:** `dist/index.html`
- **Runtime:** fully client-side; no application-server upload
- **Runtime network policy:** `connect-src 'none'`
- **Input v1:** MP4/MOV with H.264/AVC or H.265/HEVC video; HEVC is runtime-gated by browser/device WebCodecs support
- **Audio v1:** AAC with a recognized MPEG object type and an audio description is copied without re-encoding when its decoder configuration and bounded presentation timeline are supported (see below); otherwise export is silent with a visible warning and disabled audio checkbox.
- **Export:** H.264 MP4 via WebCodecs + MP4Box.js

## Face processing

- YuNet + ONNX Runtime Web is reused from Face Redactor.
- After a supported video loads, YuNet starts automatically. The default is five checks per second. Sampled scans at 1, 2, 5 or 10 checks per second always include the final real frame.
- **Every frame** runs detection on each decoded frame, including variable-rate footage. Verify the processed count and source presentation timestamps before enabling export. A failed scan preserves manual masks. Each scan reuses its own 640×640 canvas and input tensor for sequential inference.
- Validate the minimum face size (whole pixels, 4–400) and sensitivity (0.10–0.95 in steps of 0.05) before a full scan or single-frame re-detection can replace existing results. Keep the detection settings fixed for that operation.
- Detections are associated into face tracks with IoU, center-distance, and size similarity.
- Boxes between keyframes are linearly interpolated.
- Masks default to 18% padding to reduce visible-face leakage when tracking shifts slightly.
- Manual masks can be drawn at the current playhead with a per-mask duration of 1 frame, ±1 / ±3 / ±5 seconds, or the whole video.
- Dragging can create a cover as small as one display pixel. A click with no area keeps drawing mode active. As a keyboard alternative, enter a rectangle's left, top, width and height in upright video pixels (origin: top left). The same controls adjust a selected manual cover. Cancel does not apply changes.
- A one-frame manual mask uses a half-open interval from the selected frame to the next frame, compared in the existing decoded integer-microsecond clock. A paused playhead between frame starts targets the frame still on screen. At the end of playback the final frame stays editable.
- A drag preserves the selected interval. Linear interpolation inserts or updates a position on the decoded microsecond grid. The fixed-position mode freezes the position at the selected time. Dragging a fixed or one-frame mask moves the whole cover. A canceled drag restores the previous positions.

## Redaction styles

- Pixelate
- Blur uses an opaque downsampled layer and an optional clipped canvas filter. It must hide fine detail on small regions even when filtering is unavailable.
- Fill paints a fully opaque rectangle in the chosen color.
- Emoji paints the same rectangle in dark gray and clips the chosen character to it. Missing or transparent glyphs leave the opaque background intact.
- The editor and export renderer round the scaled, padded bounds outwards to whole pixels and clip them to the frame, including one-pixel intersections at the edges.

## Safety / UX

- Detection is explicitly presented as fallible.
- Users are instructed to review the entire video before sharing the export. Previous/next frame controls support frame-by-frame inspection, while continuous playback supports a full pass.
- The final real frame is forced into the analysis schedule, and auto tracks detected near the tail are extended to the actual video end as a safety measure against last-frame leakage.
- H.264/AVC or H.265/HEVC recognition, exact input decoder support, and selected-output H.264 encoder support are reported separately.
- `avc1.640033` and other valid AVC profile/level strings are not rejected merely because they are higher than Level 3.1.
- `hvc1.*` / `hev1.*` input uses the MP4 `hvcC` record as `VideoDecoderConfig.description`; abbreviated strings such as `hvc1.1.6.L123` also probe a `.00`-qualified candidate for WebCodecs compatibility.
- Input compatibility is checked with `VideoDecoder.isConfigSupported()` using the actual codec/profile/level and dimensions.
- Export compatibility is checked with `VideoEncoder.isConfigSupported()` for the selected output resolution; source/1080p/720p can differ.
- Unsupported video codecs disable detection and export. An unsupported audio format disables the audio checkbox and shows a silent-export warning.
- Export remains disabled until face analysis completes and the selected H.264 output configuration is supported. Starting a full re-analysis resets completion; a failed attempt keeps desktop Export and mobile Save disabled until a successful retry. Late callbacks from a failed attempt cannot change the next attempt's masks or status.
- The Export card summarizes enabled/total automatic paths and manual covers, disabled masks, and enabled automatic paths flagged for review. Counts describe paths, not unique people; zero masks or zero flags never certifies privacy. The whole-video/exported-result review warning stays visible.
- The encoded frame count must match the number of input video samples. On a codec error or missing frame the app closes codecs, reports the failure and leaves no partial MP4 available.
- Users can edit the exported MP4 file name; invalid filename characters are sanitized and `.mp4` is enforced.
- UI follows the `htmlapps-template` light-theme header, spacing, card, help-dialog, and mobile-first conventions.

## Review controls

- Continuous review uses `HTMLVideoElement.requestVideoFrameCallback()` when available so the canvas preview and masks update on presented video frames; `requestAnimationFrame()` is the fallback.
- After a successful full-video face analysis, review playback automatically restarts from the beginning. If browser autoplay policy blocks it, the UI asks the user to press Continuous play.
- Selecting a new video clears the previous preview pixels and all automatic detection/review state before the new first frame is shown.
- Selecting a manual mask jumps to its stored edit/anchor time and enables drag repositioning on the preview canvas.
- The editor and the exported MP4 player have independent 0.25×, 0.5× and 1× playback controls. Detection, sample timestamps, encoder settings and audio copy are independent of playback speed.
- Review progress counts uncertain enabled automatic segments and brief candidates. Opening a segment does not mark it reviewed. Marking one advances to the next pending segment in timestamp and track ID order. Accepted and explicitly dismissed candidates count as reviewed. Undoing a dismissal restores the pending candidate.
- Reviewed segments remain selectable and can be marked unreviewed. Changing the mask style resets mask confirmations. Per-frame detection invalidates affected paths. A full scan starts a fresh automatic review while preserving manual masks. Review progress never removes the whole-video warning or gates export.
- Deletion history stores the last 20 removals in memory, including manual masks, candidate dismissals and grouped automatic clears. Undo restores the removed tracks in order without rolling back later edits to other masks. File changes and detection reruns clear the history.
- Preview uses the downloaded MP4 Blob, filename and audio choice from the completed export. Close pauses playback and revokes the preview URL. Starting a new export or loading another file drops the previous result. Re-downloading requires no new encoding.


## Precise frame review

- Use one verified display transform for continuous playback, exact-frame review, detection and export. Recognize the eight orthogonal quarter-turn/reflection orientations, including orientation changes that preserve the dimensions. Dimensions alone do not prove a video is already upright. The selected video track must be enabled and included in movie playback. Reject unsupported or ambiguous geometry before analysis/export: multiple video tracks or sample descriptions, non-square pixels, cropping/offset in a clean aperture, or an unrecognized matrix. A full-frame centered clean aperture and square pixels are supported.
- Run the detector on the upright image, letterboxed into its 640×640 input. Remove padding and map detected boxes back to coded-frame coordinates for storage. For continuous playback, a local copy normalizes the verified track matrix so the browser does not apply it a second time. Draw the display orientation into export pixels; the output should not depend on an input track matrix. The original file is never rewritten.
- Frame stepping uses MP4 presentation timestamps and WebCodecs decoding from the preceding keyframe. Only the exact requested timestamp can become a review frame. Older requests release their frames when the user seeks again.
- For a verified full-length unit-rate edit, subtract the presentation origin in source ticks before microsecond rounding for detection, stepping and export. Audio checks retain the original source clocks.
- If the edit list or underlying frame timing cannot be verified as a complete presentation, disable detection and export even when audio is absent or switched off. A coarse edit-list timescale must not allow an entire trailing frame outside the visible interval. A trimmed source may still contain hidden frames. The warning explains how to re-encode the intended interval in another editor.
- Review state: sampled / interpolated / re-detected.
- Per-frame re-detection: rerun YuNet on the exact decoded frame and update automatic track keyframes.

## User-facing terminology

- Keep technical implementation terms out of the primary UI where possible.
- Show browser support as whether the app can **open** and **save** the selected video.
- Use **Auto-detected**, **Position estimated** and **Re-detected** for detection status. Reserve **Reviewed** for the user’s decisions.
- Provide mask padding in the settings sidebar and, on smartphones, as a deliberately small translucent `- / +` control inside the video preview. Avoid a second horizontal slider near the timeline so it cannot be mistaken for video position.


## Mobile navigation

- At `600px` and below, show a fixed safe-area-aware 5-item bottom bar: Video, Faces, Review/Edit, Style, Save.
- On phones Review/Edit shows the mask list, while Style shows the effect controls and padding. Larger screens use the settings sidebar.
- Smartphone style selection uses one 4-column row of compact, thumb-friendly tap targets instead of the compact select. Pixelate/blur expose quick strength presets plus fine adjustment.
- Smartphone manual-cover duration uses horizontal chips and movement behavior uses two large choice cards.
- Save uses a real `disabled` state until export is available.
- Desktop keeps the normal in-flow controls.

## Video selection

- Select a file in the empty preview, drop a video on the viewer or choose Change video after opening a file. Switching language updates the source summary and compatibility warnings while preserving audio preferences.
- Ask before discarding review decisions, edits or per-frame re-detection when replacing a valid video. A canceled or failed replacement leaves the current work intact.
- The header contains only app identity, language, and help actions; export stays in the workflow/card and mobile bottom navigation rather than the header.

## Standalone size optimization

- Keep the single-HTML, runtime-offline behavior unchanged.
- Store ONNX Runtime Web JavaScript, ONNX Runtime WASM, and the YuNet model as gzip + Base64 payloads.
- Gzip MP4Box.js chunks during the Windows build before Base64 embedding instead of embedding the raw ESM text as Base64.
- Restore compressed assets with `DecompressionStream`; this does not add a new browser requirement because the app already uses the same API to restore the ONNX Runtime WASM payload.
- Compression must be lossless: the decompressed library/model bytes must match the original bytes exactly.

## Header localization

- The language control shows EN in Japanese and JA in English, with a destination title and accessible name localized to the current UI language. Existing header Help attributes are localized.
- The Japanese badges read 完全ローカル処理. The English equivalents are `Fully local processing` above the editor and `Local processing` inside the viewer.

## Audio timeline safety

- Copy the selected AAC payloads without re-encoding. With no edit or a verified full-length identity edit, retain the original sample bytes, media clock and packet durations. A permitted empty delay edit adds silence to the presentation; it does not hide audio samples.
- For the supported AAC-LC priming case, the unit-rate edit must exclude exactly one complete 1,024-sample leading packet at the native sampling rate and reach the full media tail. Physically omit that packet before muxing. Rebase the remaining DTS/CTS to zero and derive the output media duration from retained samples. Do not preserve excluded payloads under a playback-only edit. Packet removal does not guarantee an identical decoded waveform at the first retained frame; codec priming or padding inside a retained packet is not separately decoded or trimmed. Reject longer or partial head trims rather than guessing which packets contain speech.
- Before copying, require one audio track, one sample description, and an enabled track included in movie playback. Both the track and movie must have verified unit gain (1.0). A disabled, muted, attenuated or otherwise unsupported track is omitted; copying its raw packets at full volume could reveal sound the author did not intend to share.
- Reject shortened tails, multiple/disjoint media edits, nonunit rates, malformed/unknown durations or timescales, nonzero first audio DTS, discontinuities and incompatible video presentation timelines. Unsupported audio is unchecked/disabled, with a localized warning that export will be silent.
- Before enabling audio, validate retained source fragment boxes. Both selected tracks require explicit `tfdt` and resolved `trun` durations/CTS (including `tfhd` / `trex` duration defaults). AAC must match extraction exactly. For video, only the exact canonical-grid restoration described below may repair MP4Box 2.4.1 timestamp normalization; if selected video timing cannot be verified, block video processing. Unsupported audio timing alone disables audio, not video.
- Conservatively require continuous raw audio and otherwise-continuous video samples, with the bounded canonical-grid video exception below. Reordered video remains compatible when its one unit-rate edit starts at the first presented frame and spans the full presentation range; delayed, trimmed or otherwise shifted video timelines disable audio. This does not add general video edit-list support.
- An audio edit must not end before the last retained sample. A downward-rounded end can hide part of a packet, so reject it rather than allowing a symmetric rounding tolerance.
- Rescale retained edit durations into the output movie clock using cumulative boundaries. Preserve a supported empty delay; after omitting a priming packet, the first retained sample starts at media time zero. Use `elst` version 1 when movie duration exceeds unsigned 32-bit or media time exceeds signed 32-bit range. Keep `mdhd` as the duration of the audio media actually written. Edited `tkhd` is the sum of edit presentation durations; unedited video `tkhd` uses its actual muxed last CTS + stored duration relative to the first DTS. `mvhd` is the maximum track presentation duration.
- Fragmented MP4 remains the export container. Classic STTS/STSZ sample tables can be empty and `nb_frames` can be unavailable; file verification must read actual fragment sample records. A player may report raw fragmented duration or a nominal last-packet duration instead of the stored presentation length. Verify the edit list, retained packet bytes and timestamps separately from what a player reports. For supported priming, the excluded input packet must not be present in the output.

## Help dismissal

- A click on the native Help backdrop closes only when its target is the open dialog and its coordinates are outside the dialog's actual rectangle. Content, padding and boundary clicks stay open.
- Close and the native close event (including Escape) restore focus to the Help opener.

## Exact canonical video-clock restoration

- MP4Box 2.4.1 can replace later fragment timestamps with a sum of rounded sample durations. Before analysis/review/export, restore retained raw video DTS/CTS only when an exact canonical proof succeeds: media timebase 1,000,000, zero origin, DTS=CTS, no video edits/reordering, constant correctly rounded duration, known raw duration sum, and every stored timestamp exactly on one approved nearest-integer frame grid.
- Approved frame rates are 24, 25, 30, 50, 60, 24000/1001, 30000/1001 and 60000/1001. Integer arithmetic checks the complete grid; neither local gap tolerance nor fitted rational cadence can authorize restoration. Canonical rounded grids may contain one-tick gaps or overlaps, depending on which direction their constant duration rounds.
- Create fresh sample records containing the observed raw DTS/CTS. Preserve compressed bytes, frame order/count, per-sample durations, parser source objects and raw media duration. Save the actual presentation span separately: the last retained CTS plus its stored duration. Never substitute idealized frame-count/rate duration; a two-frame 60 fps source can correctly end at 33,334 microseconds.
- The loaded-video duration summary uses the already-certified presentation span for this class. Other files retain the existing raw-duration fallback; display formatting does not round fractional clips up.
- Revalidate the canonical span for audio-copy eligibility. An uncertified change to fragmented video timing is a video error, not a silent-export fallback. This is not general retiming, fragment repair or video edit-list support.
- The 90-frame 30 fps own-export case retains final PTS 2,966,667 and end 3,000,000 microseconds, while media duration remains 2,999,970. Reimport must not accumulate timestamp loss. Exact frame review and manual frame intervals use the restored clock; the detector, mask geometry and existing encoder keyframe expression are unchanged.
- Regression coverage serializes real fragment boxes, executes production parsing/restoration/chunk/mux functions, checks all approved rates including short endpoints and two generations, and rejects timestamp perturbations. Fresh two-generation native WebCodecs export/reimport, masks/frames and retained AAC packet checks complement the lower-level timeline tests.

## Dialog usability

- Help uses a viewport-bounded native dialog with a non-shrinking header and independently scrollable body at every width. The close control and last help item remain reachable in narrow and short viewports.
- Lock document and body scrolling only while a native modal is open; automatically restore scrolling after Close, Escape or backdrop dismissal. Preserve native focus restoration and the current processing/export behavior.

## Help and footer

- The header omits the version. At every width, Help includes device-specific instructions, review and privacy guidance, and an expandable **About this app** section with the version, license, UTC build time, bundled libraries and model, and full license text.
- Above 820px the footer shows the version and the MIT app license on the left and a GitHub repository link on the right. The footer follows long content and sits at the bottom of short pages.
- The mobile navigation and Help instructions still switch at 600px. The footer breakpoint does not change editing controls.

## Distribution

- The builder reads the version from [app.config.json](app.config.json) and embeds the [app license](LICENSE) and [bundled licenses](THIRD_PARTY_NOTICES.md) in both offline editions.
- [The release workflow](.github/workflows/release.yml) runs on pushes to `main` and manual dispatch on `main`. It skips published versions and halts if an existing tag has no release.
- Before publication, the [media workflow](.github/workflows/verify-media.yml) tests the built standalone in an H.264-capable browser. The publishing job creates the version tag at the triggering commit and publishes the two HTML files and two manifests from the verified build. [GitHub Pages](docs/GITHUB_PAGES.md) has a separate workflow.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## v1.1.1 — Interaction requirements

Translate accessible labels for mask margin, effect, duration and face tracking when the language changes.

## v1.1.2 — Interaction requirements

Check the new video before switching. If loading fails, keep the previous video, masks, deletion history and last export available.

## v1.1.3 — Status messages

Use a native label for the review progress bar and a separate live status container for updates. Expose the count in Japanese and English while the meter is visible.
