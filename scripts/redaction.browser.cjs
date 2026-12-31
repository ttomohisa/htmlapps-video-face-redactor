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
    // The glyph can vary by platform. No pixel inside the mask should depend
    // on the source, even if the chosen character draws nothing.
    const coverage = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 160;
      const ctx = canvas.getContext('2d', {willReadFrequently:true});
      const cases = [
        // Input box, padding, scale and expected half-open pixel bounds.
        [[30,30,100,100], 18, [1,1], [12,12,148,148]],
        [[30,30,100,100], 0, [1,1], [30,30,130,130]],
        [[12,42,136,78], 0, [1,1], [12,42,148,120]],
        [[1,2,50,50], 18, [1,1], [0,0,60,61]],
        [[213,241,110,90], 0, [.5,.5], [106,120,160,160]],
        [[638,637,2,3], 0, [.25,.25], [159,159,160,160]]
      ];
      const failures = [];
      for (const [[x,y,w,h],padding,[sx,sy],[left,top,right,bottom]] of cases) {
        for (const emoji of [null,'😎','\u200b','WWWW']) {
          const effect = emoji === null ? 'fill' : 'emoji';
          const render = color => {
            ctx.fillStyle = color;
            ctx.fillRect(0,0,160,160);
            drawEffect(ctx,{x,y,w,h},sx,sy,{effect,padding,emoji,fillColor:'#123456'});
            return new DataView(ctx.getImageData(0,0,160,160).data.buffer);
          };
          const a = render('#d5b092'), b = render('#004488');
          let visibleText = false, leaked = 0, outside = 0, clipped = 0;
          for (let i=0; i<160*160; i++) {
            const px = i%160, py = Math.floor(i/160);
            const first = a.getUint32(i*4), second = b.getUint32(i*4);
            if (px>=left && px<right && py>=top && py<bottom) {
              if (first !== second || (effect === 'fill' && first !== 0x123456ff)) leaked++;
              if (emoji && first !== 0x202327ff) {
                visibleText = true;
                if (w >= 100 && (px===left || py===top || px===right-1 || py===bottom-1)) clipped++;
              }
            } else if (first !== 0xd5b092ff || second !== 0x004488ff) outside++;
          }
          if (leaked || outside || clipped || (emoji === 'WWWW' && w === 100 && !visibleText)) {
            failures.push({effect,emoji,x,y,w,h,padding,leaked,outside,clipped,visibleText});
          }
        }
      }
      return failures;
    });
    assert.deepEqual(coverage, [], 'Fill and Emoji must hide every covered pixel and leave the rest unchanged');
    console.log('PASS opaque Fill and Emoji masks, including scaled and clipped edges');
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
