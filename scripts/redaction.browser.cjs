'use strict';
// Exercise the built renderer on synthetic stripes, including the no-filter path.
const assert = require('node:assert/strict');
const fs = require('node:fs');

module.exports = async function verifyRedaction(browser) {
  const html = fs.readFileSync('dist/index.html', 'utf8');
  const start = html.indexOf('function drawEffect(');
  const end = html.indexOf('function drawPreview(', start);
  assert.ok(start > 0 && end > start);
  const page = await browser.newPage();
  try {
    await page.addScriptTag({content: [
      "const scratch = document.createElement('canvas'), scratchCtx = scratch.getContext('2d');",
      html.match(/^function clamp\(.*$/m)[0],
      html.match(/^function paddedBox\(.*$/m)[0],
      html.slice(start,end)
    ].join('\n')});
    const results = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext('2d', {willReadFrequently:true}), results = [];
      for (const filter of [true,false]) {
        if (!filter) delete CanvasRenderingContext2D.prototype.filter;
        for (const [size,blurSize] of [[24,40],[48,18],[96,40]]) {
          ctx.fillStyle = '#fff';
          ctx.fillRect(0,0,128,128);
          ctx.fillStyle = '#000';
          for (let x=0; x<128; x+=4) ctx.fillRect(x,0,2,128);
          drawEffect(ctx,{x:64-size/2,y:64-size/2,w:size,h:size},1,1,{effect:'blur',padding:0,blurSize});
          const row = ctx.getImageData(0,64,128,1).data;
          const contrast = x => Math.abs(row[x*4]-row[(x+2)*4]);
          results.push({filter:'filter' in ctx, size, blurSize, center:contrast(64), outside:contrast(4)});
        }
      }
      return results;
    });
    for (const result of results) {
      assert.ok(result.center < 32, 'blur leaked source stripes '+JSON.stringify(result));
      assert.equal(result.outside, 255, 'blur changed pixels outside the mask');
    }
    assert.ok(results.some(r => !r.filter), 'tested fallback without canvas filter');
    console.log('PASS small and strong blur masks with and without canvas filters');
  } finally {
    await page.close();
  }
};
