'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function main() {
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? {channel: process.env.PLAYWRIGHT_CHANNEL} : {});
  try {
    const context = await browser.newContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce', locale: 'ja'});
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
    await page.locator('#viewerOpen').waitFor();
    assert.equal(await page.locator('#open').isVisible(), false, 'one primary file picker before loading');
    await page.setViewportSize({width:1280, height:800});
    await page.locator('#settingsNav [aria-controls="detectSection"]').click();
    assert.equal(await page.locator('#detectFps').isVisible(), true);
    assert.equal(await page.locator('#effectSection').isVisible(), false);
    await page.locator('#settingsNav [aria-controls="effectSection"]').click();
    assert.equal(await page.locator('[data-effect-choice="blur"]').isVisible(), true);
    await page.setViewportSize({width:390, height:844});
    await page.locator('#viewer').evaluate(viewer => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(['not a video'], 'invalid.mp4', {type:'video/mp4'}));
      viewer.dispatchEvent(new DragEvent('drop', {bubbles:true, cancelable:true, dataTransfer}));
    });
    await page.waitForFunction(() => document.querySelector('#meta').textContent.includes('読み込めませんでした'));
    assert.equal(await page.locator('#viewerOpen').isVisible(), true, 'retry after a failed drop');
    await page.locator('#file').setInputFiles(path.resolve('assets/video-face-redactor-ja.mp4'));
    await page.waitForFunction(() => !document.getElementById('export').disabled, null, {timeout: 120000});
    const auto = page.locator('#trackList [data-select]');
    assert.ok(await auto.count() > 0, 'bundled sample produced automatic paths');
    const originalCount = await auto.count();
    const video = page.locator('#video'), rate = page.locator('#playbackRate');
    const duration = await video.evaluate(el => el.duration);
    assert.equal(await rate.inputValue(), '1');
    const selectedTime = (await auto.last().locator('small').textContent()).split(' – ')[0];
    await auto.last().click();
    await page.waitForFunction(time => document.querySelector('#video').paused &&
      !document.querySelector('#reviewState').classList.contains('busy') &&
      document.querySelector('#reviewPts').textContent === '動画位置 ' + time, selectedTime);
    assert.equal(await auto.last().getAttribute('aria-pressed'), 'true');
    await rate.selectOption('0.25');
    assert.equal(await video.evaluate(el => el.paused && el.playbackRate === .25), true);
    await page.locator('#play').click();
    await page.waitForFunction(() => !document.querySelector('#video').paused && document.querySelector('#video').currentTime > .15);
    await rate.selectOption('0.5');
    assert.equal(await video.evaluate(el => !el.paused && el.playbackRate === .5), true);
    await auto.last().click();
    await page.waitForFunction(() => document.querySelector('#video').paused && !document.querySelector('#reviewState').classList.contains('busy'));
    await page.locator('#clearTracks').click();
    assert.equal(await auto.count(), 0);
    await page.locator('#undoDelete').click();
    assert.equal(await auto.count(), originalCount);
    assert.equal(await auto.last().getAttribute('aria-pressed'), 'true');
    await page.locator('#clearTracks').click();
    // Re-detect a single real frame so each face is a separate, short path.
    await page.locator('#redetectFrame').click();
    await page.locator('#reviewFlagged').waitFor();
    const flagged = await page.locator('#marks .mark').count();
    assert.ok(flagged > 1);
    assert.equal(await page.locator('#undoDelete').isVisible(), false);
    await page.locator('#reviewFlagged').click();
    assert.equal(await page.locator('#reviewBar').evaluate(el => el.value), 0);
    await page.locator('#markReviewed').click();
    assert.equal(await page.locator('#reviewCount').textContent(), `確認済み 1 / ${flagged} 件`);
    assert.equal(await page.locator('#marks .mark').count(), flagged - 1);
    assert.equal(await auto.nth(1).getAttribute('aria-pressed'), 'true');
    await page.locator('#trackList .review-tag.done').click();
    await page.locator('#markReviewed').click();
    assert.equal(await page.locator('#marks .mark').count(), flagged);
    for (let i = 0; i < flagged; i++) await page.locator('#markReviewed').click();
    assert.equal(await page.locator('#reviewFlagged').isVisible(), false);
    assert.equal(await page.locator('#reviewSummary').textContent(), `確認済み ${flagged} / ${flagged} 件`);
    await page.locator('#paddingPreviewPlus').click();
    assert.equal(await page.locator('#marks .mark').count(), flagged);
    await page.locator('#clearTracks').click();
    await page.locator('[data-mobile-key="save"]').click();
    assert.equal(await page.locator('#exportSection').evaluate(el => document.activeElement === el), true);
    assert.equal(await page.locator('#export').textContent(), '顔を隠さずに書き出す');
    const canceled = page.waitForEvent('dialog').then(async dialog => {
      assert.match(dialog.message(), /有効なマスクは0件/);
      await dialog.dismiss();
    });
    await Promise.all([canceled, page.locator('#export').click()]);
    assert.equal(await page.locator('#exportStatus').textContent(), '');
    await page.locator('[data-mobile-key="style"]').click();
    assert.equal(await page.locator('#trackList').isVisible(), false);
    await page.locator('[data-effect-choice="fill"]').click();
    await page.locator('#fillColor').fill('#ff00ff');
    await page.locator('#padding').press('Home');
    assert.equal(await page.locator('#padding').inputValue(), '0');
    await page.locator('#manualOptions summary').click();
    await page.locator('[data-manual-duration="all"]').click();
    await page.locator('#manual').click();
    assert.equal(await page.locator('#manualPrompt').isVisible(), true);
    await page.locator('#cancelManual').click();
    assert.equal(await page.locator('#manualPrompt').isVisible(), false);
    await page.locator('#quickManual').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#manualPrompt').isVisible(), false);
    await page.locator('#quickManual').click();
    const canvas = page.locator('#canvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + box.width * .35, box.y + box.height * .35);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .65, box.y + box.height * .65, {steps: 6});
    await page.mouse.up();
    assert.equal(await page.locator('#maskManual').textContent(), '1 / 1');
    await page.locator('#trackList [data-del]').click();
    assert.equal(await page.locator('#maskManual').textContent(), '0 / 0');
    await page.keyboard.press('Control+z');
    assert.equal(await page.locator('#maskManual').textContent(), '1 / 1');
    // Sample just inside the four corners, away from the selected mask outline
    // and any compression artifacts at the edges of the exported rectangle.
    const corners = [[.36,.36],[.64,.36],[.36,.64],[.64,.64]];
    const previewCorners = () => canvas.evaluate((el,points) => {
      const ctx = el.getContext('2d');
      return points.map(([x,y]) => [...ctx.getImageData(x*el.width,y*el.height,1,1).data].slice(0,3));
    }, corners);
    for (const rgb of await previewCorners()) assert.deepEqual(rgb, [255,0,255]);
    await page.locator('[data-mobile-key="save"]').click();
    await page.locator('#outputName').fill('snapshot.mp4');
    await page.keyboard.press('End');
    await page.keyboard.type('x');
    await page.keyboard.press('Control+z');
    assert.equal(await page.locator('#outputName').inputValue(), 'snapshot.mp4', 'native text undo is preserved');
    assert.equal(await page.locator('#maskAuto').textContent(), '0 / 0');
    // Change the live editor after its first real encoded frame. The download must
    // retain the original name and full-duration magenta cover.
    await page.evaluate(() => {
      const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
      window.mp4Urls = new Map();
      URL.createObjectURL = function(blob) {
        const url = create.call(URL, blob);
        if (blob.type === 'video/mp4') {
          if (!window.downloadBlob) window.downloadBlob = blob;
          window.mp4Urls.set(url, blob);
        }
        return url;
      };
      URL.revokeObjectURL = function(url) {
        window.mp4Urls.delete(url);
        revoke.call(URL, url);
      };
      const original = VideoEncoder.prototype.encode;
      VideoEncoder.prototype.encode = function(frame, options) {
        const result = original.call(this, frame, options);
        VideoEncoder.prototype.encode = original;
        document.querySelector('#trackList [data-toggle]').click();
        document.querySelector('[data-effect-choice="emoji"]').click();
        document.querySelector('#outputName').value = 'changed.mp4';
        return result;
      };
    });
    const downloadPromise = page.waitForEvent('download', {timeout: 120000});
    await page.locator('#export').click();
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), 'snapshot.mp4');
    assert.equal(await page.locator('#maskManual').textContent(), '0 / 1');
    assert.equal(await page.locator('#effect').inputValue(), 'emoji');
    const bytes = await fs.readFile(await download.path());
    const exportPixels = (data,points) => page.evaluate(async ({base64,points}) => {
      const video = document.createElement('video');
      const media = new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], {type:'video/mp4'});
      const url = URL.createObjectURL(media);
      const once = event => new Promise((resolve,reject) => {
        video.addEventListener(event, resolve, {once:true});
        video.onerror = () => reject(Error('Could not decode the exported MP4'));
      });
      try {
        const loaded = once('loadeddata');
        video.preload = 'auto'; video.src = url; await loaded;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d', {willReadFrequently:true}), samples = [];
        for (const t of [.1, video.duration/2, video.duration-.1]) {
          const seek = once('seeked'); video.currentTime = t; await seek;
          for (const [x,y] of points) {
            ctx.drawImage(video, Math.floor(video.videoWidth*x), Math.floor(video.videoHeight*y), 1, 1, 0, 0, 1, 1);
            samples.push(Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3));
          }
        }
        return samples;
      } finally { video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); }
    }, {base64:data.toString('base64'),points});
    const pixels = await exportPixels(bytes, [...corners,[.5,.5]]);
    for (const [r,g,b] of pixels) assert.ok(r > 200 && g < 50 && b > 200, 'snapshot pixel '+[r,g,b]);
    const preview = page.locator('#previewExport'), player = page.locator('#exportVideo');
    await page.waitForFunction(() => window.mp4Urls.size === 0);
    await preview.click();
    await page.waitForFunction(() => document.querySelector('#exportVideo').readyState >= 1);
    assert.equal(await player.evaluate(el => window.mp4Urls.get(el.src) === window.downloadBlob), true, 'the downloaded MP4 is the preview source');
    assert.equal(await player.evaluate(el => el.paused && el.controls && el.playbackRate === 1), true);
    assert.ok(Math.abs(await player.evaluate(el => el.duration) - duration) < .15, 'review speed did not change the export duration');
    assert.equal(await page.locator('#exportFilename').textContent(), 'snapshot.mp4');
    assert.equal(await page.locator('#exportAudio').textContent(), '音声なし');
    await page.locator('#exportRate').selectOption('0.25');
    await player.evaluate(el => el.play());
    await page.waitForFunction(() => document.querySelector('#exportVideo').currentTime > .03);
    assert.equal(await player.evaluate(el => el.playbackRate), .25);
    assert.equal(await video.evaluate(el => el.paused && el.playbackRate === .5), true);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.mp4Urls.size === 0);
    assert.equal(await player.evaluate(el => el.paused && !el.hasAttribute('src')), true);
    assert.equal(await preview.evaluate(el => document.activeElement === el), true);
    await page.locator('#lang').click();
    await preview.click();
    assert.equal(await page.locator('#exportAudio').textContent(), 'No audio');
    const [again] = await Promise.all([page.waitForEvent('download'), page.locator('#saveAgain').click()]);
    assert.equal(again.suggestedFilename(), 'snapshot.mp4');
    assert.ok(bytes.equals(await fs.readFile(await again.path())), 're-download uses the same MP4');
    await page.locator('#exportClose').click();
    await page.locator('#file').setInputFiles({name:'bad.mp4', mimeType:'video/mp4', buffer:Buffer.from('invalid')});
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('Cannot change videos'));
    assert.equal(await player.getAttribute('src'), null);
    assert.equal(await page.locator('#exportFilename').textContent(), 'snapshot.mp4');
    // A failed replacement keeps the original video and the disabled manual
    // mask. Enable it again and export with the live Emoji setting.
    await page.locator('[data-mobile-key="review"]').click();
    assert.equal(await page.locator('#undoDelete').isVisible(), true);
    await page.locator('#trackList [data-toggle]').click();
    for (const rgb of await previewCorners()) assert.deepEqual(rgb, [32,35,39]);
    await page.locator('[data-mobile-key="save"]').click();
    assert.equal(await preview.isVisible(), true);
    const [emoji] = await Promise.all([page.waitForEvent('download', {timeout:120000}), page.locator('#export').click()]);
    const backdrop = await exportPixels(await fs.readFile(await emoji.path()), corners);
    for (const rgb of backdrop) {
      assert.ok(rgb.every((v,i) => Math.abs(v-[32,35,39][i]) < 10), 'Emoji backdrop pixel '+rgb);
    }
    assert.deepEqual(errors, []);
    console.log('Verified review progress, undo, playback speeds, mobile save, Fill and Emoji in preview and MP4.');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
