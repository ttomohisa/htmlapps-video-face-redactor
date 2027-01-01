// Exercise the standalone app with real decoded frames; no editor internals are injected.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {execFileSync} = require('node:child_process');
const launch = require('./launch-media-browser.cjs');
const {waitForAppReady, waitForExportReady} = require('./media-test-readiness.cjs');
async function run(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mask-editor-')), browser=await launch();
  const ffmpeg=(args,out)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-threads','1','-filter_threads','1',...args,'-an','-c:v','libx264','-threads','1','-pix_fmt','yuv420p',path.join(dir,out)]);
  const source=path.resolve(process.env.APP_SOURCE || 'dist/index.html');
  try {
    ffmpeg(['-f','lavfi','-i','color=c=gray:s=100x100:r=5','-t','1'],'small.mp4');
    ffmpeg(['-i','assets/video-face-redactor-ja.mp4','-t','1','-vf','fps=5'],'faces.mp4');
    const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
    const errors=[], requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if (/^https?:/.test(r.url()))requests.push(r.url());});
    page.setDefaultTimeout(15000);
    await page.goto(pathToFileURL(source).href);
    await waitForAppReady(page);
    const el=id=>page.locator('#'+id), read=id=>el(id).textContent();
    const upload=name=>el('file').setInputFiles(path.join(dir,name));
    const idle=(name=null)=>waitForExportReady(page,name);
    await upload('faces.mp4'); await idle('faces.mp4');
    let count=await read('maskAuto');
    assert.ok(parseInt(count)>0, 'short demo produced face paths');
    await page.locator('#settingsNav [aria-controls="detectSection"]').click();
    for(const [id,value] of [['minFace','3'],['score','2'],['score',''],['score','0.53']]){
      await el(id).fill(value);
      await el('analyze').click();
      assert.equal(await el(id).evaluate(n=>n===document.activeElement&&!n.validity.valid),true);
      assert.equal(await read('maskAuto'),count);
      assert.equal(await el('export').isEnabled(),true);
      await el('redetectFrame').click();
      assert.equal(await el(id).evaluate(n=>n===document.activeElement),true);
      assert.equal(await read('maskAuto'),count);
      await el(id).fill(id==='score'?'0.50':'24');
    }
    // Read the controls synchronously after the real click starts the async pass.
    const lockProbe=id=>el(id).evaluate(n=>{
      n.addEventListener('click',()=>n.dataset.locked=String([...document.querySelectorAll('#score,#minFace,#detectFps,#minChips button')].every(x=>x.disabled)),{once:true});
    });
    await lockProbe('analyze');
    await el('analyze').click();
    assert.equal(await el('analyze').getAttribute('data-locked'),'true');
    await idle();
    assert.equal(await read('maskAuto'),count);
    assert.equal(await el('score').isEnabled(),true);
    // A single-frame recheck alone is user work (no manual/disabled/deleted masks).
    await el('clearTracks').click();
    await lockProbe('redetectFrame');
    await el('redetectFrame').click();
    assert.equal(await el('redetectFrame').getAttribute('data-locked'),'true');
    await el('reviewFlagged').waitFor();
    await idle();
    await el('reviewFlagged').click();
    await el('markReviewed').click();
    assert.match(await read('reviewCount'),/確認済み 1/);
    assert.equal(await read('maskDisabled'),'0'); assert.equal(await el('undoDelete').isVisible(),false);
    const before=await read('maskAuto'), reviewed=await read('reviewCount');
    await el('file').setInputFiles({name:'invalid.mp4',mimeType:'video/mp4',buffer:Buffer.from('invalid')});
    await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('元の編集'));
    assert.equal(await read('fileName'),'faces.mp4'); assert.equal(await read('reviewCount'),reviewed);
    const choice=accept=>page.waitForEvent('dialog').then(async d=>{
      assert.match(d.message(),/動画を変更/); await (accept?d.accept():d.dismiss());
    });
    await Promise.all([choice(false),upload('small.mp4')]);
    assert.equal(await read('fileName'),'faces.mp4'); assert.equal(await read('maskAuto'),before);
    assert.equal(await read('reviewCount'),reviewed);
    await Promise.all([choice(true),upload('small.mp4')]);
    await page.waitForFunction(()=>document.getElementById('fileName').textContent==='small.mp4'); await idle();
    console.log('PASS: invalid values, control locks, existing review work and replacement preflight');
    for (const [width,language] of [[1280,'ja'],[320,'en'],[320,'ja'],[1280,'en']]){
      await page.setViewportSize({width,height:740});
      if(await page.locator('html').getAttribute('lang')!==language) await el('lang').click();
      if(width===320)await page.locator('[data-mobile-key="review"]').click();
      const prior=parseInt(await read('maskManual'));
      await el('quickManual').focus(); await page.keyboard.press('Enter');
      await page.keyboard.press('Tab');
      assert.equal(await el('maskBoxOpen').evaluate(n=>n===document.activeElement),true,'coordinate path reachable directly from preview');
      await page.keyboard.press('Enter');
      assert.equal(await el('maskBoxDialog').isVisible(),true);
      assert.equal(await el('boxX').evaluate(n=>n===document.activeElement),true);
      assert.match(await read('maskBoxHint'),/100 × 100/);
      await page.keyboard.press('Escape');
      assert.equal(await el('maskBoxDialog').isVisible(),false);
      assert.equal(await el('cancelManual').isVisible(),true);
      assert.equal(parseInt(await read('maskManual')),prior);
      await page.keyboard.press('Enter');
      for(const [id,value] of [['boxX','98'],['boxY','8'],['boxW','10'],['boxH','10']])await el(id).fill(value);
      await el('boxH').press('Enter');
      assert.equal(await el('maskBoxDialog').isVisible(),true);
      assert.equal(await el('boxW').evaluate(n=>n.validity.customError),true,await el('maskBoxForm').evaluate(f=>JSON.stringify([...f.elements].map(n=>[n.id,n.value,n.validationMessage]))));
      await el('boxX').fill('3');
      await el('boxX').press('Enter');
      assert.equal(parseInt(await read('maskManual')),prior+1);
      assert.equal(await el('cancelManual').isVisible(),false);
      await el('maskBoxOpen').click();
      for (const [id,value] of [['boxX','3'],['boxY','8'],['boxW','10'],['boxH','10']])assert.equal(await el(id).inputValue(),value);
      await el('boxX').fill('45'); await el('boxW').fill('1'); await el('boxH').fill('1');
      if(process.env.SCREENSHOTS_DIR){
        await fs.mkdir(process.env.SCREENSHOTS_DIR,{recursive:true});
        const cdp=await page.context().newCDPSession(page);
        try {
          const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:80,fromSurface:false});
          await fs.writeFile(path.join(process.env.SCREENSHOTS_DIR,`coords-${language}-${width}.jpg`),Buffer.from(data,'base64'));
        } finally {await cdp.detach();}
      }
      const layout=await el('maskBoxDialog').evaluate(n=>{
        const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&n.scrollWidth<=n.clientWidth&&document.documentElement.scrollWidth<=innerWidth;
      });
      assert.equal(layout,true);
      await el('boxH').press('Enter'); await el('maskBoxOpen').click();
      assert.equal(await el('boxX').inputValue(),'45'); assert.equal(await el('boxW').inputValue(),'1');
      assert.equal(parseInt(await read('maskManual')),prior+1,'edited existing mask instead of creating another');
      await el('maskBoxCancel').click();
      console.log(`PASS: ${language}, ${width}px keyboard creation, cancel, edit and limits`);
    }
    await el('quickManual').click();
    const canvas=el('canvas'); await canvas.scrollIntoViewIfNeeded();
    const b=await canvas.boundingBox(), x=b.x+b.width*.30, y=b.y+b.height*.30;
    const prior=parseInt(await read('maskManual'));
    await page.mouse.click(x,y);
    assert.equal(await el('cancelManual').isVisible(),true);
    assert.equal(parseInt(await read('maskManual')),prior);
    await page.mouse.move(x,y); await page.mouse.down(); await page.mouse.move(x+b.width*.10,y+b.height*.10,{steps:5}); await page.mouse.up();
    assert.equal(parseInt(await read('maskManual')),prior+1);
    await el('maskBoxOpen').click();
    assert.ok(+await el('boxW').inputValue()>=9 && +await el('boxW').inputValue()<=12);
    assert.deepEqual(errors,[]); assert.deepEqual(requests,[]);
    console.log('PASS: invalid and empty settings; replacement validation, decline and accept; JA/EN desktop + 320px keyboard creation, edit, cancellation and bounds; small and empty pointer selections; no external requests or page errors');
  } finally {await browser.close(); await fs.rm(dir,{recursive:true,force:true});}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
