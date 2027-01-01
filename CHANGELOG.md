# Changelog

## 1.2.1 - 2027-01-01

- Fix exports that could cover the wrong area of a mirrored video or the wrong frame across a gap in a fragmented MP4. Reject inputs whose display geometry or frame timing cannot be verified, instead of producing an uncertain export.
- Do not copy trimmed-away AAC into a shared MP4. A safely separable leading priming packet is omitted; unsupported edits leave the export silent with a warning. Do not revive disabled tracks or restore non-standard playback gain to full volume.
- Scan faces in display orientation. Validate the detection settings before replacing any results and keep them fixed for the duration of a scan.
- Protect manual edits and review decisions when changing videos. Create small covers by dragging or enter a manual rectangle's coordinates without a pointer.
- Check actual H.264 output in a browser and validate MP4Box.js against pinned dependency hashes at build time.

## 1.2.0 - 2026-12-31

- Fill now covers the entire padded rectangle, including the corners. Emoji paints an opaque dark rectangle before drawing the character. Both use the same coverage in the editor and the exported MP4.
- Add an optional **Every frame** scan for faces that appear between checks. The default stays at five checks per second. An incomplete every-frame scan keeps export disabled.
- Reuse the detection canvas and model input tensor within each scan.

## 1.1.3 - 2026-12-28

- The review progress bar now has an accessible name that includes the number of reviewed scenes. The count still updates as you mark scenes as reviewed.

## 1.1.2 - 2026-12-28

- Check the new video before switching. If loading fails, keep the previous video, masks, deletion history and last export available.

## 1.1.1 - 2026-12-26

- Translate accessible labels for mask margin, effect, duration and face tracking when the language changes.
- Place the version and app license in the desktop footer. Make version details, source and the license available offline in Help on phones and desktops.
- Add a version-only copy action with a manual fallback when clipboard access is denied.

## 1.1.0 - 2026-12-21

### Added and changed

- Consolidate the editing controls and file picker, show loading progress, and support drag-and-drop on the preview.
- Review brief detections individually. Confirm exports without enabled masks before saving.

- Match PDF Organizer’s Help and footer layout. Show the version in App information and the desktop footer, and remove the header badge.
- Include the bundled library and model licenses and the app’s full MIT license in Help on both desktop and mobile.
- Track review progress for flagged scenes, advance through pending masks and allow reopening a reviewed segment.
- Undo individual mask deletions, candidate dismissals and bulk clears from the mask list or with Ctrl+Z / ⌘Z.
- Preview and re-download the exact exported MP4, with its original filename and audio status.
- Add 0.25×, 0.5× and 1× playback to the editor and export preview.

### Fixed

- Align B-frame timestamps with the visible MP4 timeline during detection, exact-frame review, masking and export. Preserve compatible AAC on reimport.
- Block unsafe video edit lists to avoid restoring trimmed footage. Warn about MP3 and other unsupported audio even when the container identifies the track as `mp4a`.
- Cover small blur regions with a downsampled opaque image before filtering, including on browsers without canvas filters.
- Keep a one-frame mask on the displayed frame when pausing between timestamps or at the end. Preserve the original cover interval when dragging near an endpoint. Fixed covers stay in one position throughout their interval.
- Reject unreadable media and incomplete exports. Close frames and codecs after errors and allow retries.
- Refresh file details and compatibility warnings on language changes. Include the third-party license texts in both offline builds.
- Update the bilingual instructions, screenshots and release verification steps.

## 1.0.4 - 2026-11-15

- Hide both local-processing badges on phone-sized screens while preserving them on desktop.
- Reset a stale video preview when changing files or when loading fails; revoke failed media URLs and close failed export codecs.
- Simplify the Japanese heading and MP4/MOV description; remove the obsolete resolution note from Help.
- Use a borderless Help close button, show localized build information, keep face-size presets on one line, and explain sensitivity with an information button.
- Match Image Counter EX’s MP4 download helper (without claiming OS-level automatic opening).
- Verify the single-file WASM embedding and release v1.0.4 automatically after successful main-branch build checks.

- Hide only the informational page footer at the existing 600px phone breakpoint. Preserve functional controls, header version, privacy distinctions, and all other responsive boundaries. The equivalent English local-processing badge reads `Fully local processing`.

- Add a localized Export mask summary for enabled/total automatic paths and manual covers, disabled masks, and enabled automatic paths flagged for review, with a persistent whole-video review reminder.
- Reset analysis completion before every full rerun so failures cannot leave desktop Export or mobile Save enabled; ignore late work from failed attempts while preserving manual covers.
- Add synthetic-frame regression tests to the repository checks. No detector, model, tracking geometry, or export encoding changes.

## 1.0.3 - 2026-10-10

- Keep Help headers/close controls visible and make the content scroll independently in narrow or short viewports.
- Prevent background scrolling while a native modal is open and restore it on dismissal.
- Preserve current media processing, export, dependencies and privacy boundaries.

## 1.0.2 - 2026-10-09

- Add a real English catalog screenshot and use it in the English README, preserving app behavior and the supplied icon.

## 1.0.1 - 2026-10-08

- Normalize header EN / JA labels and localized language/Help tooltips and accessible names.
- Keep the visible app version and release metadata synchronized; normalize existing Japanese local-processing badges.
- Preserve supported AAC head-priming/full-tail presentation edits and optional leading delay without changing packets or raw media duration. Reject unsupported/trimmed/discontinuous timelines visibly instead of copying misleading audio.
- Verify raw fragment timing before enabling AAC copy. Restore only proven canonical microsecond video grids for eight explicitly tested common rates; retain exact source endpoints, packet durations and AAC checks across reimport. Reject arbitrary gaps/overlaps and unsupported timelines.
- Fix native Help backdrop dismissal and restore opener focus on close.
- Show certified presentation duration in the loaded-video summary and keep one-frame manual masks confined to the selected decoded-frame interval.
- Add production-function and pinned-MP4Box regressions, a synthetic AAC fixture, and source/root/dist/self-extract verification gates. Fragmented-container and FFprobe metadata-reporting limitations remain documented; no model, runtime, codec or mask-geometry changes.

## 1.0.0
- Fixed portrait smartphone videos whose MP4 track stores landscape coded dimensions plus rotation metadata: detected face boxes are now mapped between coded and displayed coordinates correctly.
- Show the display-oriented resolution first (for example 1080×1920, with the stored 1920×1080 size noted when different), keep exact-frame/manual editing aligned, and export rotated inputs in their visible orientation.
- Start continuous review playback automatically from the beginning after face detection completes.
- Clear the previous video frame, detected tracks, review frame, timeline marks, and analysis state immediately when a new video is selected so stale overlays cannot remain on the new first frame.

- Added GitHub Pages deployment workflow, live demo links, and Pages setup guides aligned with html-pdf-organizer/template conventions.

- Fixed Windows PowerShell 5.1 repository checks by keeping the check script ASCII-only and avoiding locale-sensitive UI strings.
- Added conditional H.265/HEVC input support for `hvc1.*` / `hev1.*` MP4/MOV files using WebCodecs and the MP4 `hvcC` decoder configuration.
- Added HEVC codec normalization fallback so inputs reported as `hvc1.1.6.L123` also probe `hvc1.1.6.L123.00`.
- HEVC input is decoded only when the current browser/device confirms support; output remains H.264 MP4.
- Show face-detection progress directly on the video preview, with a mobile-friendly overlay.
- Keep the review status row a fixed size and use a quieter visual treatment.
- During continuous playback, show a stable “Playing” state instead of alternating between checked/estimated labels.
- Reduced standalone HTML payload size without changing UI/UX by gzip-embedding ONNX Runtime Web JavaScript and the YuNet model.
- Recompressed the existing ONNX Runtime WASM gzip payload more efficiently while preserving the exact decompressed WASM bytes.
- Changed the build to gzip MP4Box.js chunks before Base64 embedding and record embedded gzip metadata in the dependency manifest.
- Made the empty preview an additional video-selection entry point.
- Start face detection automatically after a supported video is loaded, while keeping the Find faces button for re-analysis.
- Renamed the mobile Review destination to Review/Edit.
- Simplified the favicon to match the app's video-player brand mark.
- Changed smartphone redaction style choices from a 2×2 layout to a single 4-column row.
- Added an editable MP4 output filename field with safe filename normalization.
- Removed the export button from the header so export remains in the normal workflow and mobile bottom bar.
- Reworked smartphone redaction controls: large 2-column style buttons, quick pixel/blur strength presets, duration chips, and movement choice cards.
- Moved the redaction-style section directly below the preview on smartphones and changed the bottom navigation from Manual to Style.
- Replaced the smartphone preview padding slider with a subtle translucent `- / +` overlay inside the video to avoid confusion with the timeline.
- Fixed the empty preview so the default canvas rectangle is not visible before a video is selected.
- Added the template-standard smartphone fixed bottom navigation with Video / Faces / Review / Manual / Save actions and Safe Area support.


- Added a preview-adjacent mask padding control synchronized with the sidebar setting.
- Reworded the primary UI to avoid developer terms such as PTS, decoder/encoder, keyframes, and interpolation.
- Preserve source aspect ratio with 640×640 letterbox preprocessing for YuNet.
- Decode exact MP4 PTS frames for frame-by-frame review.
- Show sampled/interpolated/re-detected frame status.
- Add per-frame YuNet re-detection to correct automatic track keyframes.

- Initial video edition based on Face Redactor.
- Added MP4Box.js demux/mux pipeline.
- Added WebCodecs H.264 decode/encode pipeline.
- Added sampled YuNet analysis, lightweight face tracking, and interpolation.
- Added 1 fps as a low-load YuNet analysis option (1 / 2 / 5 / 10 fps, default 5 fps).
- Added manual video masks and interpolated manual keyframes.
- Added pixelate, blur, fill, and emoji redaction.
- Added AAC passthrough and MP4 export.
- Added an analysis-complete export gate to reduce accidental unredacted saves.
- Added build-time dependency hashing and a root-level expanded HTML copy.
- Fixed AVC compatibility detection so valid high-profile inputs such as `avc1.640033` are not conflated with Level 3.1 export support.
- Added separate WebCodecs API, input decoder, and selected-resolution encoder capability indicators.
- Added dynamic H.264 encoder profile/level candidates and re-check on resolution/quality changes.
- Aligned the UI with `htmlapps-template` light-theme header, cards, help dialog, and mobile layout.
- Replaced the favicon with a video-specific face-redaction icon.
- Added previous/next frame controls and an explicit continuous-review control.
- Added an explicit final-frame YuNet pass and safe tail extension for face tracks near the video end.
- Added per-manual-mask duration choices (1 frame, ±1/3/5 seconds, whole video).
- Added per-manual-mask interpolation choices (smooth interpolation or hold position), editable after selection.
- Stabilized continuous review playback by synchronizing canvas updates with `requestVideoFrameCallback()` when available, with `requestAnimationFrame()` fallback.
- Manual mask cards now jump to the mask's stored edit frame and enable direct drag repositioning in the preview.
