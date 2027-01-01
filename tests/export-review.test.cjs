// Actual production functions with synthetic frames and rectangles only.
// No browser, user video, detector model, or codec is executed by this suite.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const source = fs.readFileSync(process.env.APP_SOURCE || path.join(__dirname, '../src/index.template.html'), 'utf8');
// Git checkouts can use CRLF on Windows; keep function boundaries platform-neutral.
const lines = source.split(/\r?\n/);
function production(name, optional = false) {
  const start = lines.findIndex(line => new RegExp(`^(?:async )?function ${name}\\(`).test(line));
  if (start < 0 && optional) return '';
  assert.notEqual(start, -1, `Production function ${name} must exist`);
  let end = start + 1;
  while (end < lines.length && (!/^\S/.test(lines[end]) || lines[end] === '}')) end++;
  return lines.slice(start, end).join('\n');
}
const names = ['tr', 'fmt', 'clamp', 'iou', 'centerDistance', 'matchScore', 'newTrack', 'addDetectionSet',
  'videoSampleTime', 'videoEndTime', 'lastVideoFrameTimeUs', 'frameRefs', 'nearestFrameRef', 'frameTimes', 'frameRangeAt', 'manualRangeAt',
  'keyframeBoxAt', 'moveManualMask', 'compactTracks', 'boxAt', 'manualRangeLabel', 'manualAnchorTime', 'setExportEnabled',
  'renderSourceInfo', 'updateCompatWarnings', 'applyManualInterpChange',
  'readDetectionSettings','lockDetectionSettings','addManualBox','finishManualDrag','analyzeVideo', 'clearReviewFrame', 'currentTime', 'setAnalysisFrameInfo', 'renderTracks', 'applyLang', 'prepareReplacement', 'loadFile', 'applyRedetectionAt',
  'reviewTarget', 'setTrackEnabled', 'canReview', 'updateReviewAvailability', 'updateReviewButtons', 'renderReviewActions', 'markReviewed',
  'resetReviewHistory', 'removeTracks', 'undoDelete', 'refreshMaskStyle', 'renderExportResult', 'releasePreview', 'clearExportResult',
  'previewExport', 'bindPlaybackRate', 'decodeExactReviewFrame', 'exportVideo'];
const rect = (t, x = 10) => ({ t, x, y: 8, w: 20, h: 18, score: 0.99 });
const manual = () => ({ id: 2, manual: true, enabled: true, keyframes: [rect(0, 50), rect(.6, 50)], first: 0, last: .6, uncertain: false, interpolation: 'hold', rangeMode: 'all', anchorTime: .2 });
const automatic = (id = 1) => ({ id, manual: false, enabled: true, keyframes: [rect(0), rect(.2, 12), rect(.4, 14)], first: 0, last: .4, uncertain: false, interpolation: 'linear', realKeyframes: 3 });
const flagged = (id, at) => ({ ...automatic(id), uncertain: true, keyframes: [rect(at)], first: at, last: at, realKeyframes: 1 });
function harness({ initialDone = true, failure = null, encoderOk = true, busy = false, supported = true } = {}) {
  const elements = new Map(), callbacks = {}, calls = { detect: 0, decoder: 0, queuedReview: 0, writes: 0, revoked: [], mediaResets: 0 };
  function element(id) {
    if (!elements.has(id)) {
      let text = '';
      const classes = new Set();
      elements.set(id, { disabled: false, style: {}, dataset: {}, value: ({detectFps:'5',score:'.50',minFace:'24'})[id] ?? '', innerHTML: '',
        get textContent() { return text; }, set textContent(value) { calls.writes++; text = value; },
        classList: { remove(name) { classes.delete(name); }, add(name) { classes.add(name); },
          toggle(name, on) { if (on) classes.add(name); else classes.delete(name); }, contains(name) { return classes.has(name); } },
        get valueAsNumber() {return this.value === '' ? NaN : Number(this.value);},
        checkValidity() {return this.valid !== false;}, reportValidity() {}, setAttribute() {}, focus() {}, scrollIntoView() {},
        querySelector() { return null; },
        querySelectorAll(selector) {
          const attribute = selector.slice(1, -1);
          return [...this.innerHTML.matchAll(new RegExp(`${attribute}="(\\d+)"`, 'g'))].map(match => {
            const key = attribute.replace('data-', '');
            return callbacks[`${key}:${match[1]}`] = { dataset: { [key]: match[1] } };
          });
        }
      });
    }
    return elements.get(id);
  }
  const behavior = { failure }, decoders = [];
  const frame = timestamp => ({ timestamp, width: 96, height: 64, clone() { return frame(timestamp); }, close() {} });
  class SyntheticDecoder {
    constructor(handlers) { this.handlers = handlers; this.decodeQueueSize = 0; calls.decoder++; decoders.push(this); }
    configure() { if (behavior.failure === 'configure') throw Error('synthetic decoder configuration failure'); }
    decode(sample) { this.handlers.output(frame(sample.cts)); }
    async flush() { if (behavior.failure === 'flush') throw Error('synthetic decoder flush failure'); }
    close() {}
  }
  const sandbox = { lang:'en', busy, rechecking:false, reviewEdited:false,selectSettingsPanel() {}, analysisDone: initialDone, pendingAutoAnalyze: false,
    switchingVideo: false, fileLoadFailed: false, syncManualMobileUi() {},
    input: { supported, encoderOk, videoSamples: [0, 200000, 400000].map(cts => ({ cts, dts: cts, duration: 200000, timescale: 1000000, is_sync: true })) },
    file: {}, session: {}, tracks: [automatic(), manual()], nextTrackId: 3, selectedTrackId: null,
    deletionHistory: [], drag: null, manualMode: false, dismissedCount: 0, maskStyleKey: '', lastExport: null, previewUrl: '',
    video: { duration: .6, paused: true, currentTime: 0, pause() { this.paused = true; }, removeAttribute() {}, load() { calls.mediaResets++; } },
    reviewDecodeToken: 0, reviewFrame: null, reviewFrameTime: null, reviewDecoding: false, analysisFrameInfo: new Map(),
    $: element, mobileBottom: { enabled:null, setActive() {}, setEnabled(key, value) { assert.equal(key, 'save'); this.enabled = value; } },
    VideoDecoder: SyntheticDecoder, createDetectionBuffer: () => ({}),
    detectFrame: async f => { calls.detect++; if (behavior.failure === 'partial' && calls.detect === 2) throw Error('synthetic detection failure'); return [rect(f.timestamp / 1e6, 10 + f.timestamp / 100000)]; },
    getDecoderDescription() {}, sampleToChunk: sample => sample, waitUntil: async predicate => {
      await new Promise(resolve => setImmediate(resolve));
      assert.ok(predicate());
    },
    renderMarks() {}, setAnalysisPreviewProgress() {}, toast() {}, drawPreview() {}, renderReviewState() {},
    updatePlayButton() {}, renderCapabilityStatus() {}, stopPlaybackPreview() {}, setManualEnabled() {}, startAutoAnalysisIfReady() {},
    document: { documentElement: {}, querySelectorAll() { return []; } },
    canvas: { width: 0, height: 0, classList: { remove() {}, add() {}, toggle() {} }, addEventListener(name, callback) { callbacks[name] = callback; } },
    pointerPos(e) {return {x:e.clientX,y:e.clientY};}, displayDims() { return { w: 96, h: 64 }; }, displayBoxToCoded: box => ({ ...box }),
    syncManualControls() {}, seekReviewTo(time) { calls.seekTime = sandbox.video.currentTime = time; }, queueMicrotask() { calls.queuedReview++; }, console: { error() {} },
    browserCaps: {}, fileUrl: '', URL: { revokeObjectURL(url) { calls.revoked.push(url); } }, mp4boxReady: Promise.reject(Error('synthetic new-file load failure'))
  };
  // loadFile owns the intentionally failed metadata promise in tests that call it.
  sandbox.mp4boxReady.catch(() => {});
  vm.createContext(sandbox);
  vm.runInContext(lines.find(line => line.startsWith('const MAX_DELETIONS =')), sandbox);
  vm.runInContext(names.map(name => production(name)).join('\n') + '\n' +
    ['maskSummaryCounts', 'renderMaskSummary', 'fmtPts', 'reviewTrack', 'reviewTrackTime', 'needsReview',
      'nextReviewTrack', 'removeTrack', 'readMaskStyle', 'captureExportSettings', 'analysisResultLabel'].map(name => production(name, true)).join('\n'), sandbox);
  for (const pattern of ["$('clearTracks').onclick=", "canvas.addEventListener('pointerup'"]) {
    vm.runInContext(lines.find(line => line.startsWith(pattern)), sandbox);
  }
  vm.runInContext(source.slice(source.indexOf("$('reviewNext').onclick ="), source.indexOf("$('clearTracks').onclick=")), sandbox);
  vm.runInContext('setExportEnabled(analysisDone); renderTracks()', sandbox);
  return { sandbox, element, callbacks, calls, behavior, decoders, frame,
    run: code => vm.runInContext(code, sandbox), analyze: () => vm.runInContext('analyzeVideo()', sandbox) };
}
function assertGate(h, enabled) {
  assert.equal(!h.element('export').disabled, enabled, 'Desktop Export availability');
  assert.equal(h.sandbox.mobileBottom.enabled, enabled, 'Mobile Save availability');
}
test('every-frame analysis finds a fleeting face between the default checks on a variable-rate timeline', async () => {
  const h = harness();
  const times = [0,33000,71000,151000,180000,204000,388000,417000];
  h.sandbox.input.videoSamples = times.map((cts,i) => ({
    cts, dts:cts, duration:(times[i+1] ?? 450000)-cts, timescale:1e6, is_sync:true
  }));
  h.sandbox.video.duration = .45;
  const buffers = new Set();
  h.sandbox.detectFrame = async (frame, buffer) => {
    buffers.add(buffer);
    return frame.timestamp === 71000 ? [rect(.071)] : [];
  };
  await h.analyze();
  assert.deepEqual([...h.sandbox.analysisFrameInfo.keys()], [0,151000,388000,417000], 'standard scan includes tail');
  assert.equal(h.sandbox.tracks.length, 1, 'manual mask only');
  h.element('detectFps').value = 'all';
  await h.analyze();
  assertGate(h,true);
  assert.deepEqual([...h.sandbox.analysisFrameInfo.keys()], times);
  assert.equal(h.sandbox.tracks.filter(t => t.manual).length, 1);
  assert.equal(h.run('boxAt(tracks.find(t => !t.manual), .071).x'), 10);
  assert.equal(buffers.size, 2, 'reuse one detector buffer per pass, isolated across passes');
});
for (const fault of ['missing','duplicated']) test(`a ${fault} frame in every-frame mode blocks export and preserves manual masks`, async () => {
  const h = harness();
  h.element('detectFps').value = 'all';
  const original = JSON.stringify(h.sandbox.tracks[1]);
  h.sandbox.VideoDecoder = class extends h.sandbox.VideoDecoder {
    decode(sample) {
      if (sample.cts !== 200000) super.decode(sample);
      else if (fault === 'duplicated') super.decode({...sample,cts:0});
    }
  };
  await h.analyze();
  assertGate(h,false);
  assert.equal(h.sandbox.analysisDone, false);
  assert.equal(h.element('detectFps').disabled, false);
  assert.equal(h.calls.queuedReview, 0);
  assert.equal(JSON.stringify(h.sandbox.tracks.find(t => t.manual)), original);
  assert.match(h.element('analysisStatus').textContent, /every frame/i);
});
for (const failure of ['configure', 'partial']) {
  test(`successful pass followed by ${failure} failure disables both export actions and preserves manual geometry`, async () => {
    const h = harness({ failure }); const before = JSON.stringify(h.sandbox.tracks[1]);
    await h.analyze();
    assert.equal(h.sandbox.analysisDone, false); assertGate(h, false);
    assert.equal(JSON.stringify(h.sandbox.tracks.find(t => t.manual)), before);
    assert.equal(h.run('boxAt(tracks.find(t=>t.manual),.2).x'), 50);
    h.run('tracks.find(t=>t.manual).enabled=false');
    assert.equal(h.run('boxAt(tracks.find(t=>t.manual),.2)'), null);
    assert.match(h.element('analysisStatus').textContent, /Could not find faces/);
    assert.equal(h.calls.queuedReview, 0);
  });
}
test('completion resets synchronously before a pending analysis and becomes true only on full success', async () => {
  const h = harness(); let resolve; const pending = new Promise(r => { resolve = r; });
  h.sandbox.detectFrame = async () => { await pending; return []; };
  const running = h.analyze();
  assert.equal(h.sandbox.analysisDone, false); assertGate(h, false);
  assert.equal(h.element('detectFps').disabled, true);
  resolve(); await running;
  assert.equal(h.sandbox.analysisDone, true); assertGate(h, true);
  assert.equal(h.element('detectFps').disabled, false);
});
test('failed rerun can retry successfully', async () => {
  const h = harness({ failure: 'configure' }); await h.analyze(); assertGate(h, false);
  h.behavior.failure = null; await h.analyze(); assertGate(h, true);
  assert.equal(h.sandbox.analysisDone, true); assert.equal(h.calls.queuedReview, 1);
});
for (const opts of [{ initialDone: false, failure: 'partial' }, { encoderOk: false }, { initialDone: false }, {}]) {
  test(`initial and encoder controls ${JSON.stringify(opts)}`, async () => {
    const h = harness(opts); await h.analyze(); assertGate(h, !opts.failure && opts.encoderOk !== false);
  });
}
for (const opts of [{ busy: true }, { supported: false }]) {
  test(`early guard preserves existing completion and tracks ${JSON.stringify(opts)}`, async () => {
    const h = harness(opts), before = JSON.stringify(h.sandbox.tracks); await h.analyze();
    assert.equal(h.sandbox.analysisDone, true); assert.equal(JSON.stringify(h.sandbox.tracks), before); assert.equal(h.calls.decoder, 0);
  });
}
test('failed old analysis cannot write tracks or status after a successful retry', async () => {
  const h = harness({ failure: 'flush' }); let resolve; const pending = new Promise(r => { resolve = r; });
  h.sandbox.detectFrame = async () => { await pending; return [rect(0, 75)]; };
  await h.analyze(); assertGate(h, false);
  h.behavior.failure = null; h.sandbox.detectFrame = async () => [rect(0)];
  await h.analyze(); const before = JSON.stringify(h.sandbox.tracks), status = h.element('analysisStatus').textContent;
  resolve(); await new Promise(r => setImmediate(r));
  h.decoders[0].handlers.output(h.frame(800000)); await new Promise(r => setImmediate(r));
  assert.equal(JSON.stringify(h.sandbox.tracks), before); assert.equal(h.element('analysisStatus').textContent, status); assertGate(h, true);
});
function summary(h) { return ['maskAuto', 'maskManual', 'maskDisabled', 'maskFlagged'].map(id => h.element(id).textContent); }
test('summary counts paths, includes disabled totals, and flags only enabled automatic paths', () => {
  const h = harness();
  h.sandbox.tracks.push({ ...automatic(3), enabled: false, uncertain: true }, { ...automatic(4), uncertain: true }, { ...manual(), id: 5, enabled: false, uncertain: true });
  h.run('renderTracks()'); assert.deepEqual(summary(h), ['2 / 3', '1 / 2', '2', '1']);
  assert.equal(h.calls.detect, 0);
  const before = JSON.stringify(h.sandbox.tracks), writes = h.calls.writes;
  h.run('renderMaskSummary(); renderMaskSummary()');
  assert.equal(h.calls.writes, writes, 'Unchanged summaries do not write/announce counts');
  assert.equal(JSON.stringify(h.sandbox.tracks), before);
});
test('toggle, delete, clear automatic, manual creation, and re-detection update the summary', () => {
  const h = harness(); assert.deepEqual(summary(h), ['1 / 1', '1 / 1', '0', '0']);
  h.callbacks['toggle:1'].checked = false; h.callbacks['toggle:1'].onchange(); assert.deepEqual(summary(h), ['0 / 1', '1 / 1', '1', '0']);
  h.callbacks['del:1'].onclick(); assert.deepEqual(summary(h), ['0 / 0', '1 / 1', '0', '0']);
  h.run('applyRedetectionAt(.2,[{x:10,y:8,w:20,h:18,score:.99}])'); assert.deepEqual(summary(h), ['1 / 1', '1 / 1', '0', '1']);
  h.element('clearTracks').onclick(); assert.deepEqual(summary(h), ['0 / 0', '1 / 1', '0', '0']);
  h.sandbox.canvas.width = 96; h.sandbox.canvas.height = 64; h.element('manualDuration').value = 'all'; h.element('manualInterp').value = 'hold';
  h.sandbox.drag = { kind: 'new', x: 5, y: 5, cx: 30, cy: 30, t:0 }; h.callbacks.pointerup({clientX:30,clientY:30});
  assert.deepEqual(summary(h), ['0 / 0', '2 / 2', '0', '0']);
});
test('new file and language changes refresh incomplete/zero state without detecting', async () => {
  const h = harness(); await h.run("loadFile({name:'synthetic.mp4',size:0})");
  assert.equal(h.sandbox.analysisDone, false); assertGate(h, false); assert.deepEqual(summary(h), ['0 / 0', '0 / 0', '0', '0']);
  assert.match(h.element('maskAnalysisStatus').textContent, /not complete/i);
  h.run("lang='ja';applyLang()"); assert.match(h.element('maskAnalysisStatus').textContent, /未完了/); assert.equal(h.calls.detect, 0);
});
test('analysis start/failure/success refreshes counts and incomplete status', async () => {
  const h = harness({ failure: 'partial' }); const running = h.analyze();
  assert.deepEqual(summary(h), ['0 / 0', '1 / 1', '0', '0']); await running;
  assert.equal(h.element('maskAuto').textContent, `${h.sandbox.tracks.filter(t => !t.manual).length} / ${h.sandbox.tracks.filter(t => !t.manual).length}`);
  assert.match(h.element('maskAnalysisStatus').textContent, /not complete/i);
  h.behavior.failure = null; await h.analyze(); assert.match(h.element('maskAnalysisStatus').textContent, /review still required/i);
});
test('export summary has accessible localized labels and a persistent full-video review warning', () => {
  assert.ok(/id="maskSummary"[^>]*aria-labelledby="maskSummaryTitle"/.test(source));
  assert.ok(/id="maskSummaryCounts"[^>]*role="status"[^>]*aria-live="polite"[^>]*aria-atomic="true"/.test(source));
  for (const id of ['maskAuto', 'maskManual', 'maskDisabled', 'maskFlagged', 'maskAnalysisStatus']) assert.ok(source.includes(`id="${id}"`), id);
  assert.ok(/data-en="Automatic paths enabled"/.test(source)); assert.ok(/data-en="Manual covers enabled"/.test(source));
  assert.ok(/Face detection is fallible\. Review the entire video and the exported result before sharing\./.test(source));
  assert.ok(/顔検出には見落としがあります。共有前に動画全体と書き出した結果を確認してください。/.test(source));
  assert.ok(/\.mask-summary[^\n]*minmax\(0,1fr\)/.test(source));
});

for (const clock of ['classic rational', 'restored microsecond']) test(`one-frame manual masks use a half-open decoded-microsecond interval on ${clock} timestamps`, () => {
  const h = harness(), scale = clock === 'classic rational' ? 90000 : 1000000;
  h.sandbox.input.videoSamples = Array.from({ length: 90 }, (_, i) => ({ cts: scale === 90000 ? i * 3000 : Math.round(i * 1000000 / 30), dts: scale === 90000 ? i * 3000 : Math.round(i * 1000000 / 30), duration: scale === 90000 ? 3000 : 33333, timescale: scale, is_sync: true }));
  delete h.sandbox.input._frameRefs; h.sandbox.video.duration = 3;
  for (const selected of [0, 1, 30, 89]) {
    const s = h.sandbox.input.videoSamples[selected], decoded = Math.round(s.cts / s.timescale * 1000000) / 1000000;
    const range = h.run(`manualRangeAt(${decoded},'frame')`);
    h.sandbox.oneFrame = { ...manual(), rangeMode: 'frame', first: range.first, last: range.last, keyframes: [rect(range.first, 50), rect(range.last, 50)] };
    assert.notEqual(h.run(`boxAt(oneFrame,${decoded})`), null, `selected frame ${selected}`);
    assert.notEqual(h.run(`boxAt(oneFrame,${s.cts / s.timescale})`), null, 'exact source PTS');
    if (selected > 0) {
      const before = h.sandbox.input.videoSamples[selected - 1];
      assert.equal(h.run(`boxAt(oneFrame,${Math.round(before.cts / before.timescale * 1000000) / 1000000})`), null, 'immediate preceding frame');
    }
    const next = selected < 89 ? h.sandbox.input.videoSamples[selected + 1] : { cts: 3000000, timescale: 1000000 };
    assert.equal(h.run(`boxAt(oneFrame,${Math.round(next.cts / next.timescale * 1000000) / 1000000})`), null, `next frame after ${selected}`);
    assert.equal(h.run(`boxAt(oneFrame,${range.last})`), null, 'exclusive source end boundary');
  }
});
test('a paused playhead selects the frame on screen, including at the very end', () => {
  const h = harness(), cover = h.sandbox.tracks[1];
  for (const [t, first] of [[0,0],[.175,0],[.2,.2],[.399,.2],[.598,.4],[.6,.4]]) {
    h.sandbox.video.currentTime = t;
    const range = h.run("manualRangeAt(currentTime(),'frame')");
    assert.equal(range.first, first);
    Object.assign(cover,range,{rangeMode:'frame',anchorTime:t});
    assert.notEqual(h.run('boxAt(tracks[1],currentTime())'),null);
    assert.equal(h.run('manualAnchorTime(tracks[1])'), first);
  }
  assert.equal(h.run('fmtPts(59.9999)'), '1:00.000');
});
test('moving a linear cover near either boundary preserves all other frames and the whole interval', () => {
  const h = harness(), cover = h.sandbox.tracks[1];
  cover.interpolation = 'linear';
  h.run('moveManualMask(tracks[1], .033333, {x:12}); moveManualMask(tracks[1], .566667, {x:20})');
  h.run('moveManualMask(tracks[1], 1/30, {x:16})');
  assert.equal(cover.keyframes.length, 4, 'same decoded microsecond replaces the edited point');
  assert.equal(cover.first, 0);
  assert.equal(cover.last, .6);
  assert.equal(h.run('boxAt(tracks[1],0).x'), 50);
  assert.equal(h.run('boxAt(tracks[1],.033333).x'), 16);
  assert.equal(h.run('boxAt(tracks[1],.566667).x'), 20);
  assert.equal(h.run('boxAt(tracks[1],.6).x'), 50);
});
test('fixed-position and one-frame drags move the whole cover without shifting its time', () => {
  const h = harness(), cover = h.sandbox.tracks[1];
  h.run('moveManualMask(tracks[1],.033333,{x:11})');
  for (const at of [0,.033333,.6]) assert.equal(h.run(`boxAt(tracks[1],${at}).x`),11);
  Object.assign(cover, {rangeMode:'frame', interpolation:'linear', last:1/30, keyframes:[rect(0),rect(1/30)]});
  h.run('moveManualMask(tracks[1],.012,{x:23})');
  assert.equal(h.run('boxAt(tracks[1],0).x'),23);
  assert.equal(h.run('boxAt(tracks[1],.033333)'),null);
});
test('switching to a fixed position freezes the selected point and switching back restores motion', () => {
  const h = harness(), cover = h.sandbox.tracks[1];
  Object.assign(cover, {interpolation:'linear', keyframes:[rect(0,10),rect(.6,70)]});
  h.sandbox.selectedTrackId = cover.id;
  h.sandbox.video.currentTime = .3;
  h.element('manualInterp').value = 'hold';
  h.run('applyManualInterpChange(false)');
  for (const at of [0,.3,.6]) assert.equal(h.run(`boxAt(tracks[1],${at}).x`),40);
  h.element('manualInterp').value = 'linear';
  h.run('applyManualInterpChange(false)');
  assert.equal(h.run('boxAt(tracks[1],0).x'),10);
  assert.equal(h.run('boxAt(tracks[1],.6).x'),70);
});
test('one-frame exclusion does not change whole-video, seconds-duration or automatic edge behavior', () => {
  const h = harness();
  for (const rangeMode of ['all', '1', '3', '5']) {
    h.sandbox.edgeTrack = { ...manual(), rangeMode, first: 1, last: 2, keyframes: [rect(1), rect(2)] };
    for (const time of [0.99995, 1, 2, 2.00005]) assert.notEqual(h.run(`boxAt(edgeTrack,${time})`), null, `${rangeMode} at ${time}`);
    assert.equal(h.run('boxAt(edgeTrack,2.0002)'), null);
  }
  h.sandbox.edgeTrack = { ...automatic(), first: 1, last: 2, keyframes: [rect(1), rect(2)] };
  assert.notEqual(h.run('boxAt(edgeTrack,0.89)'), null); assert.notEqual(h.run('boxAt(edgeTrack,2.11)'), null);
  assert.equal(h.run('boxAt(edgeTrack,2.13)'), null);
});

test('exact review never substitutes a neighbor and closes frames on decode failure', async () => {
  for (const mode of ['neighbor', 'flush', 'success']) {
    const h = harness();
    let closed = 0, released = 0;
    h.sandbox.VideoDecoder = class {
      constructor(callbacks) { this.callbacks = callbacks; }
      configure() {}
      decode(sample) { this.callbacks.output({ timestamp:sample.cts + (mode==='neighbor'?33333:0), close(){released++;} }); }
      async flush() { if (mode==='flush') throw Error('flush failure'); }
      close() { closed++; }
    };
    const result = h.run('decodeExactReviewFrame(.2)');
    if (mode === 'success') {
      const {frame,t} = await result;
      assert.equal(t,.2);
      assert.equal(released,0);
      frame.close();
    } else await assert.rejects(result,mode === 'flush' ? /flush failure/ : /Could not load this frame/);
    assert.equal(closed,1);
    assert.equal(released,1);
  }
});
for (const mode of ['throw','missing']) test(`export cancels on encoder ${mode} and releases all video frames`, async () => {
  const h = harness();
  const resources = { decoded:0, encoded:0, decoders:0, encoders:0 };
  Object.assign(h.sandbox, {
    outputSize: () => ({w:96,h:64}), chooseEncoderConfig: async () => ({}),
    captureExportSettings: () => ({tracks:[],style:{}}), drawOrientedSource() {},
    VideoDecoder: class {
      constructor(callbacks) { this.callbacks = callbacks; resources.decoders++; }
      configure() {}
      decode(sample) {
        resources.decoded++;
        this.callbacks.output({timestamp:sample.cts, duration:sample.duration, close(){resources.decoded--;}});
      }
      async flush() {}
      close(){resources.decoders--;}
    },
    VideoFrame: class {
      constructor(){resources.encoded++;}
      close(){resources.encoded--;}
    },
    VideoEncoder: class {
      constructor(){this.encodeQueueSize = 0;resources.encoders++;}
      configure() {}
      encode(){if (mode === 'throw') throw Error('synthetic codec exception');}
      async flush(){}
      close(){resources.encoders--;}
    }
  });
  h.sandbox.document.createElement = () => ({getContext:()=>({})});
  await h.run('exportVideo()');
  assert.match(h.element('exportStatus').textContent, mode === 'throw' ? /synthetic codec exception/ : /Some frames/);
  assert.deepEqual(resources, {decoded:0,encoded:0,decoders:0,encoders:0});
  assert.equal(h.sandbox.lastExport,null);
  assert.equal(h.sandbox.busy,false);
  assertGate(h,true);
});

test('failed video loading revokes the old media URL and offers a fresh file selection', async () => {
  const h = harness(); h.sandbox.fileUrl = 'blob:previous-video';
  await h.run("loadFile({name:'broken.mp4',size:1000})");
  assert.equal(h.sandbox.fileUrl, '');
  assert.deepEqual(h.calls.revoked, ['blob:previous-video']);
  assert.equal(h.calls.mediaResets, 1);
  assert.match(h.element('meta').textContent, /Choose another MP4 \/ MOV/);
  assertGate(h, false);
});

test('an invalid replacement preserves the active video, manual masks, history and previous export', async () => {
  const h = harness();
  const env = h.sandbox;
  env.fileUrl = 'blob:working';
  env.input.videoTrack = { id: 1 };
  env.document.createElement = () => ({
    set src(value) { queueMicrotask(() => this.onerror()); },
    removeAttribute() {}, load() {}
  });
  env.URL.createObjectURL = () => 'blob:unreadable';
  env.lastExport = { filename: 'previous.mp4' };
  h.run('removeTrack(1)');
  const state = [env.input, env.video, env.file, env.lastExport];
  const before = JSON.stringify(env.tracks);
  for (const size of [0, 31]) {
    env.nextFile = { name: 'broken.mp4', size };
    await h.run('loadFile(nextFile)');
    assert.equal(env.busy, false);
    assert.equal(env.fileUrl, 'blob:working');
    assert.equal(env.input, state[0]);
    assert.equal(env.video, state[1]);
    assert.equal(env.file, state[2]);
    assert.equal(env.lastExport, state[3]);
    assert.equal(JSON.stringify(env.tracks), before);
    assert.equal(env.deletionHistory.length, 1);
    assert.equal(h.calls.mediaResets, 0);
    assert.equal(h.calls.revoked.includes('blob:working'), false);
  }
  assert.deepEqual(h.calls.revoked, ['blob:unreadable']);
  h.run('undoDelete()');
  assert.equal(env.tracks.length, 2);
});
test('weak isolated detections stay available for review until accepted or removed', () => {
  const h = harness();
  const weak = { ...automatic(7), keyframes: [{ ...rect(.2), score: .7 }] };
  h.sandbox.tracks = [weak];
  h.run('compactTracks(5)');
  assert.equal(h.sandbox.tracks.length, 1);
  assert.equal(weak.enabled, false);
  assert.equal(h.run('boxAt(tracks[0], .2)'), null);
  h.callbacks['select:7'].onclick();
  assert.equal(h.calls.seekTime, .2);
  assert.ok(h.run('boxAt(tracks[0], .2, true)'), 'inactive candidate can be outlined');
  h.callbacks['toggle:7'].checked = true;
  h.callbacks['toggle:7'].onchange();
  h.run('compactTracks(5)');
  assert.equal(weak.enabled, true, 'later compaction preserves acceptance');
  assert.ok(h.run('boxAt(tracks[0], .2)'));
  assert.equal(h.run('needsReview(tracks[0])'), false);
  assert.equal(h.element('maskFlagged').textContent, '0');
  h.callbacks['del:7'].onclick();
  assert.equal(h.sandbox.tracks.length, 0);
});

test('a confirmed redetection promotes a pending brief candidate to an active mask', () => {
  const h = harness();
  h.sandbox.tracks = [{ ...automatic(), keyframes: [{ ...rect(.2), score: .7 }] }];
  h.run('compactTracks(5)');
  h.run('applyRedetectionAt(.2, [{x:10,y:8,w:20,h:18,score:.9}])');
  assert.equal(h.sandbox.tracks.length, 1);
  assert.equal(h.sandbox.tracks[0].candidate, false);
  assert.ok(h.run('boxAt(tracks[0], .2)'));
});

test('a timeline marker selects the same exact frame as its candidate row', () => {
  const h = harness(), markers = [];
  h.sandbox.document.createElement = tag => ({ tag, style: {}, setAttribute() {} });
  h.element('marks').append = button => markers.push(button);
  h.sandbox.tracks = [{ ...automatic(8), first: .2, last: .2, keyframes: [rect(.2)], enabled: false, uncertain: true, candidate: true }];
  h.run(production('renderMarks')+'\nrenderMarks()');
  assert.equal(markers.length, 1);
  assert.equal(markers[0].tag, 'button');
  markers[0].onclick();
  assert.equal(h.calls.seekTime, .2);
  assert.equal(h.sandbox.selectedTrackId, 8);
});

test('automatic rows seek to a detected frame and the summary cycles flagged paths', () => {
  const h = harness();
  h.sandbox.tracks = [automatic(), { ...automatic(4), uncertain: true, first: .4, keyframes: [rect(.4)] }];
  h.run('renderTracks()');
  h.callbacks['select:1'].onclick();
  assert.equal(h.calls.seekTime, 0);
  h.run('nextReviewTrack()');
  assert.equal(h.calls.seekTime, .4);
  assert.equal(h.sandbox.selectedTrackId, 4);
  assert.match(h.element('trackList').innerHTML, /<button[^>]*data-select=/);
});

test('only an explicit review advances progress, skips completed paths and handles equal timestamps', () => {
  const h = harness();
  h.sandbox.tracks = [flagged(6, .4), flagged(8, .2), manual(), flagged(4, .2), automatic()];
  h.run('renderTracks()');
  assert.equal(h.element('reviewCount').textContent, 'Reviewed 0 of 3');
  assert.equal(h.element('reviewBar').max, 3);
  h.element('reviewFlagged').onclick();
  assert.equal(h.sandbox.selectedTrackId, 4);
  assert.equal(h.element('reviewBar').value, 0);
  assert.equal(h.element('markReviewed').textContent, 'Mark reviewed and continue');
  h.element('markReviewed').onclick();
  assert.equal(h.sandbox.selectedTrackId, 8);
  assert.equal(h.element('maskFlagged').textContent, '2');
  assert.equal(h.element('reviewBar').value, 1);
  assert.equal(h.element('reviewSummary').textContent, 'Reviewed 1 of 3');
  h.element('reviewNext').onclick();
  assert.equal(h.sandbox.selectedTrackId, 6);
  h.element('markReviewed').onclick();
  assert.equal(h.sandbox.selectedTrackId, 8, 'wraps to the first remaining target');
  assert.equal(h.element('markReviewed').textContent, 'Mark reviewed');
  h.element('markReviewed').onclick();
  assert.equal(h.element('reviewFlagged').classList.contains('hidden'), true);
  assert.equal(h.element('reviewNext').classList.contains('hidden'), true);
  assert.equal(h.element('maskFlagged').textContent, '0');
  assert.match(h.element('maskAnalysisStatus').textContent, /review still required/i);
  assert.equal(h.element('markReviewed').textContent, 'Mark unreviewed');
  h.run("lang='ja';applyLang()");
  assert.equal(h.element('reviewSummary').textContent, '確認済み 3 / 3 件');
  assert.equal(h.element('markReviewed').textContent, '未確認に戻す');
  h.element('markReviewed').onclick();
  assert.equal(h.element('reviewCount').textContent, '確認済み 2 / 3 件');
  assert.equal(h.element('reviewNext').classList.contains('hidden'), false);
  assert.equal(h.calls.detect, 0);
});

test('a hidden, moving or loading scene cannot be marked by a stale action', () => {
  const h = harness();
  h.sandbox.tracks = [flagged(1, .2)];
  h.run('reviewTrack(tracks[0])');
  for (const change of ['video.currentTime=.4', 'video.paused=false', 'reviewDecoding=true', 'video.seeking=true', 'busy=true']) {
    h.run('video.currentTime=.2;video.paused=true;video.seeking=reviewDecoding=busy=false;' + change + ';updateReviewButtons(currentTime())');
    assert.equal(h.element('markReviewed').disabled, true, change);
    h.element('markReviewed').onclick();
    assert.equal(h.element('reviewBar').value, 0);
  }
  h.run('busy=false;updateReviewButtons(currentTime())');
  assert.equal(h.element('markReviewed').disabled, false);
  h.element('markReviewed').onclick();
  assert.equal(h.element('reviewBar').value, 1);
});

test('candidate decisions count once, dismissal is reversible and its mask stays off after undo', () => {
  const h = harness();
  h.sandbox.tracks = [{...flagged(1, .2), candidate: true, enabled: false}, flagged(3, .4)];
  h.run('reviewTrack(tracks[0])');
  assert.equal(h.element('reviewCount').textContent, 'Reviewed 0 of 2');
  assert.equal(h.element('markReviewed').classList.contains('hidden'), true);
  h.element('markReviewed').onclick();
  assert.equal(h.element('reviewBar').value, 0);
  h.element('dismissCandidate').onclick();
  assert.equal(h.element('reviewSummary').textContent, 'Reviewed 1 of 2');
  assert.equal(h.sandbox.tracks.length, 1);
  h.run('undoDelete()');
  assert.equal(h.sandbox.selectedTrackId, 1);
  assert.equal(h.sandbox.tracks[0].enabled, false);
  assert.equal(h.element('reviewSummary').textContent, 'Reviewed 0 of 2');
  h.element('acceptCandidate').onclick();
  assert.equal(h.element('reviewSummary').textContent, 'Reviewed 1 of 2');
  assert.equal(h.element('maskAuto').textContent, '2 / 2');
  assert.equal(h.element('candidateSummary').textContent, '');
  h.callbacks['toggle:1'].checked = false;
  h.callbacks['toggle:1'].onchange();
  assert.equal(h.element('reviewSummary').textContent, 'Reviewed 0 of 2');
  assert.notEqual(h.element('candidateSummary').textContent, '');
});

test('mask changes invalidate affected confirmations, including a path restored after changing style', () => {
  const h = harness();
  h.sandbox.tracks = [flagged(1, 0), flagged(2, .4)];
  h.run('refreshMaskStyle();reviewTrack(tracks[0]);markReviewed();markReviewed();refreshMaskStyle()');
  assert.equal(h.element('reviewBar').value, 2, 'reapplying identical settings is a no-op');
  h.run("applyRedetectionAt(0,[{x:10,y:8,w:20,h:18,score:.95}])");
  assert.equal(h.element('reviewBar').value, 1, 'the untouched path stays reviewed');
  h.run('reviewTrack(tracks[0]);markReviewed()');
  h.callbacks['toggle:1'].checked = false;
  h.callbacks['toggle:1'].onchange();
  h.callbacks['toggle:1'].checked = true;
  h.callbacks['toggle:1'].onchange();
  assert.equal(h.element('reviewSummary').textContent, 'Reviewed 1 of 2');
  h.run('reviewTrack(tracks[0]);markReviewed();removeTrack(1)');
  h.element('padding').value = '28';
  h.run('refreshMaskStyle();undoDelete()');
  assert.equal(h.element('reviewSummary').textContent, 'Reviewed 0 of 2');
});

test('individual and bulk undo restore deleted masks in order without overwriting other edits', () => {
  const h = harness();
  const original = [{ ...flagged(1, 0), reviewed: true }, manual(), {...automatic(3), enabled:false}, {...manual(), id:4}];
  h.sandbox.tracks = original;
  const before = JSON.stringify(original[1]);
  h.run('reviewTrack(tracks[1]);removeTrack(2)');
  assert.equal(h.sandbox.selectedTrackId, null);
  h.element('clearTracks').onclick();
  assert.deepEqual(Array.from(h.sandbox.tracks, t => t.id), [4]);
  assert.equal(h.element('undoDelete').classList.contains('hidden'), false);
  h.sandbox.tracks[0].keyframes[0].x = 123;
  h.sandbox.tracks.push({...manual(), id:5});
  h.run('undoDelete()');
  assert.deepEqual(Array.from(h.sandbox.tracks, t => t.id), [1, 3, 4, 5]);
  assert.equal(h.sandbox.tracks[1].enabled, false);
  assert.equal(h.element('reviewBar').value, 1);
  h.run('undoDelete()');
  assert.deepEqual(Array.from(h.sandbox.tracks, t => t.id), [1, 2, 3, 4, 5]);
  assert.equal(h.sandbox.selectedTrackId, 2);
  assert.equal(JSON.stringify(h.sandbox.tracks[1]), before);
  assert.equal(h.sandbox.tracks[3].keyframes[0].x, 123);
  assert.equal(h.element('undoDelete').classList.contains('hidden'), true);
  assert.equal(h.calls.detect, 0);
});

test('history is bounded and never restores stale paths after re-detection, analysis or a file change', async () => {
  const h = harness();
  h.sandbox.tracks = Array.from({length:21}, (_, index) => automatic(index+1));
  h.run('for (let i=1;i<=21;i++) removeTrack(i)');
  assert.equal(h.sandbox.deletionHistory.length, 20);
  h.run('for (let i=0;i<21;i++) undoDelete()');
  assert.equal(h.sandbox.tracks.length, 20);
  assert.equal(h.sandbox.tracks[0].id, 2);
  h.run('removeTrack(2);applyRedetectionAt(.2,[]);undoDelete()');
  assert.equal(h.sandbox.deletionHistory.length, 0);
  assert.equal(h.sandbox.tracks.some(track => track.id === 2), false);
  h.element('clearTracks').onclick();
  await h.analyze();
  assert.equal(h.sandbox.deletionHistory.length, 0);
  h.element('clearTracks').onclick();
  assert.equal(h.sandbox.deletionHistory.length, 1);
  await h.run("loadFile({name:'bad.mp4', size:0})");
  h.run('undoDelete()');
  assert.equal(h.sandbox.tracks.length, 0);
  assert.equal(h.sandbox.deletionHistory.length, 0);
});

test('mobile save opens export settings and zero masks have an explicit localized export action', () => {
  const h = harness();
  assert.ok(/data-mobile-key="save"[^>]*data-mobile-target="exportSection"/.test(source));
  assert.ok(!/data-mobile-key="save"[^>]*data-mobile-action=/.test(source));
  h.sandbox.tracks = [];
  h.run('renderMaskSummary()');
  assert.equal(h.element('export').textContent, 'Export without hiding faces');
  h.run("lang='ja';renderMaskSummary()");
  assert.equal(h.element('export').textContent, '顔を隠さずに書き出す');
  h.sandbox.tracks = [manual()];
  h.run('renderMaskSummary()');
  assert.equal(h.element('export').textContent, '動画を書き出す');
});

test('export captures independent geometry, style, audio selection and filename', () => {
  const h = harness();
  h.sandbox.getOutputFilename = () => 'original.mp4';
  h.sandbox.audioCanCopy = () => true;
  h.element('effect').value = 'blur';
  h.element('blurSize').value = '12';
  h.element('padding').value = '18';
  h.element('keepAudio').checked = true;
  assert.equal(h.run('typeof captureExportSettings'), 'function');
  const snapshot = h.run('captureExportSettings()');
  h.sandbox.tracks[0].enabled = false;
  h.sandbox.tracks[0].keyframes[0].x = 900;
  h.element('effect').value = 'emoji';
  h.element('keepAudio').checked = false;
  assert.equal(snapshot.tracks[0].enabled, true);
  assert.equal(snapshot.tracks[0].keyframes[0].x, 10);
  assert.equal(snapshot.style.effect, 'blur');
  assert.equal(snapshot.style.blurSize, 12);
  assert.equal(snapshot.style.padding, 18);
  assert.equal(snapshot.copyAudio, true);
  assert.equal(snapshot.filename, 'original.mp4');
});

test('editor and exported MP4 speed controls are independent and preserve position and pause state', () => {
  const h = harness(), player = h.element('exportVideo');
  const events = new Map();
  for (const media of [h.sandbox.video, player]) {
    Object.assign(media, { playbackRate: 1, paused: media === player, currentTime: .2,
      addEventListener(type, fn) { assert.equal(type, 'ratechange'); events.set(media, fn); } });
  }
  for (const id of ['playbackRate', 'exportRate']) {
    const options = source.match(new RegExp(`<select id="${id}"[^>]*>([\\s\\S]*?)</select>`))[1];
    assert.deepEqual([...options.matchAll(/value="([\d.]+)"/g)].map(m => +m[1]), [.25, .5, 1]);
    assert.match(options, /value="1" selected/);
  }
  h.run("bindPlaybackRate(video,$('playbackRate'));bindPlaybackRate($('exportVideo'),$('exportRate'))");
  for (const rate of [.25, .5, 1]) {
    h.element('playbackRate').value = String(rate);
    h.element('playbackRate').onchange();
    assert.equal(h.sandbox.video.playbackRate, rate);
    assert.equal(h.sandbox.video.defaultPlaybackRate, rate);
    assert.equal(h.sandbox.video.currentTime, .2);
    assert.equal(h.sandbox.video.paused, false);
    assert.equal(player.playbackRate, 1);
  }
  player.playbackRate = .5;
  events.get(player)();
  assert.equal(h.element('exportRate').value, '0.5');
  h.element('exportRate').value = '0.25';
  h.element('exportRate').onchange();
  assert.equal(player.playbackRate, .25);
  assert.equal(player.paused, true);
  assert.equal(h.sandbox.video.playbackRate, 1);
});

test('the latest export is previewed locally, released on close, and forgotten even on a failed file switch', async () => {
  const h = harness(), player = h.element('exportVideo'), dialog = h.element('exportDialog');
  const blob = new Blob(['synthetic export'], {type:'video/mp4'});
  let created = 0;
  h.sandbox.URL.createObjectURL = source => { assert.equal(source, blob); return 'blob:result-' + (++created); };
  Object.assign(dialog, { showModal() { this.open = true; }, close() { this.open = false; }, querySelector() { return {}; } });
  Object.assign(player, { pause() { this.paused = true; }, removeAttribute(name) { delete this[name]; }, load() {} });
  h.sandbox.lastExport = {blob, filename: 'first.mp4', copyAudio: true};
  h.sandbox.video.paused = false;
  h.run('renderExportResult();previewExport()');
  assert.equal(h.sandbox.video.paused, true);
  assert.equal(h.element('exportFilename').textContent, 'first.mp4');
  assert.equal(h.element('exportAudio').textContent, 'With audio');
  assert.equal(dialog.open, true);
  assert.equal(player.src, 'blob:result-1');
  dialog.close();
  h.run('releasePreview();releasePreview()');
  assert.equal(player.src, undefined);
  assert.equal(player.paused, true);
  assert.deepEqual(h.calls.revoked, ['blob:result-1']);
  h.run("lang='ja';applyLang();previewExport()");
  assert.equal(h.element('exportAudio').textContent, '音声あり');
  assert.equal(player.src, 'blob:result-2');
  await h.run("loadFile({name:'invalid.mp4',size:0})");
  assert.deepEqual(h.calls.revoked, ['blob:result-1', 'blob:result-2']);
  assert.equal(h.sandbox.lastExport, null);
  assert.equal(dialog.open, false);
  assert.equal(h.element('exportFilename').textContent, '');
  assert.equal(h.element('exportStatus').textContent, '');
  assert.equal(h.element('previewExport').classList.contains('hidden'), true);
});

test('Japanese analysis result counts tracking intervals instead of people', async () => {
  const h = harness();
  h.run("lang='ja'");
  await h.analyze();
  assert.match(h.element('analysisStatus').textContent, /顔を追跡した区間が1件あります/);
});

test('review progress keeps its label when the live count changes', () => {
  const meter = source.match(/<div class="review-meter">([\s\S]*?)<progress id="reviewBar"/)?.[1];
  assert.ok(meter, 'review progress markup');
  assert.ok(/<div\b[^>]*role="status"[^>]*>\s*<label for="reviewBar" id="reviewCount"><\/label>\s*<\/div>/.test(meter),
    'announce count updates outside the native progress label');
  assert.match(source, /<progress\b[^>]*\bid="reviewBar"[^>]*\baria-labelledby="reviewCount"/,
    'identify the visible count as the accessible name');
  assert.equal((source.match(/\bid="reviewCount"/g) || []).length, 1);
});


test('invalid detection settings leave the completed scan, masks and undo history unchanged',async()=>{
  for (const id of ['minFace','score']) {
    const h=harness();
    h.run('removeTracks(track=>track.manual)');
    const before=JSON.stringify([h.sandbox.tracks,h.sandbox.deletionHistory]);
    h.element(id).valid=false;
    await h.analyze();
    assert.equal(h.calls.detect,0);
    assert.equal(JSON.stringify([h.sandbox.tracks,h.sandbox.deletionHistory]),before);
    assert.equal(h.sandbox.analysisDone,true);
    assertGate(h,true);
  }
});
test('every frame in a scan uses the initial threshold and minimum, including after an input changes',async()=>{
  const h=harness(), seen=[];
  h.sandbox.createDetectionBuffer=settings=>({settings});
  h.sandbox.detectFrame=async(_frame,buffer)=>{
    seen.push([buffer.settings.scoreLimit,buffer.settings.minFace,buffer.settings.rate]);
    h.element('score').value='.95'; h.element('minFace').value='399'; h.element('detectFps').value='1';
    return [];
  };
  await h.analyze();
  assert.ok(seen.length>1);
  assert.ok(seen.every(row=>JSON.stringify(row)==='[0.5,24,"5"]'));
});
