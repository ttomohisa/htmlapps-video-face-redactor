// User-path regression. No private videos or remote resources. FFmpeg builds
// independent, labelled color quadrants and reads pixels from the saved bytes.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const launch = require('./launch-media-browser.cjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'redactor-orientation-'));
const app = pathToFileURL(path.resolve(process.env.APP_SOURCE || 'dist/index.html')).href;
const ff = args => execFileSync('ffmpeg',['-v','error','-y','-threads','1','-filter_threads','1',...args],{maxBuffer:8<<20});
const name = file => path.join(dir,file);
const points = [[.25,.25],[.75,.25],[.25,.75],[.75,.75]];
const colors = {R:[255,0,0],G:[0,255,0],B:[0,0,255],Y:[255,255,0],M:[255,0,255]};
function equalColors(rgb,labels,where){
  assert.equal(rgb.length,labels.length);
  rgb.forEach((sample,i)=>assert.ok(sample.every((v,k)=>Math.abs(v-colors[labels[i]][k])<70),where+' '+i+': '+sample+' expected '+labels[i]));
}
function fixture(w,h){
  const file=name('base-'+w+'x'+h+'.mp4');
  const boxes=['red','lime','blue','yellow'].map((c,i)=>'drawbox=x='+((i%2)*w/2)+':y='+(Math.floor(i/2)*h/2)+':w='+w/2+':h='+h/2+':color='+c+':t=fill');
  ff(['-f','lavfi','-i','color=black:s='+w+'x'+h+':r=4:d=1','-vf',boxes.join(','),'-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-bf','0',file]);return file;
}
function tagged(base,id,coeff,tx=0,ty=0){
  // Our FFmpeg-generated, non-fragmented fixture contains a single v0 tkhd.
  const bytes=fs.readFileSync(base),pos=bytes.indexOf(Buffer.from('tkhd'))-4;
  assert.ok(pos>=0&&bytes[pos+8]===0&&bytes.readUInt32BE(pos)===92);
  const [a,b,c,d]=coeff;
  [a,b,0,c,d,0,tx,ty].forEach((n,i)=>bytes.writeInt32BE(n*65536,pos+48+i*4));
  const out=name(id+'.mp4');fs.writeFileSync(out,bytes);return out;
}
async function startup(page){
  // A file input can be populated by automation while the loading overlay
  // still blocks real users. Wait for both local decoder and model startup.
  await page.waitForFunction(()=>document.documentElement.dataset.appLoaded==='1',null,{timeout:120000});
  await page.locator('#viewerOpen').waitFor({state:'visible'});
}
async function ready(page,file){
  const base=path.basename(file);
  console.log('Testing '+base);
  await page.locator('#file').setInputFiles(file);
  try {
    await page.waitForFunction(n=>document.querySelector('#fileName').textContent===n&&!document.querySelector('#export').disabled,base,{timeout:120000});
  } catch(error) {
    const state=await page.evaluate(()=>({
      ui:Object.fromEntries(['fileName','meta','analysisStatus','exportStatus','compat','toast','capApi','capDecoder','capEncoder'].map(id=>[id,document.getElementById(id)?.textContent])),
      startup:document.documentElement.dataset.appLoaded, busy, pendingAutoAnalyze, modelReady:!!session,
      input: input&&{supported:input.supported,codec:input.codec,encoderOk:input.encoderOk,decoderOk:input.decoderOk,
        unsupportedGeometry:input.unsupportedGeometry,unsupportedEdit:input.unsupportedEdit,unsupportedTimeline:input.unsupportedTimeline,
        geometry:input.geometry,clock:input.videoSamples.slice(0,8).map(({dts,cts,duration,timescale})=>({dts,cts,duration,timescale})),track:input.videoTrack},
      media:{width:video.videoWidth,height:video.videoHeight,duration:video.duration,readyState:video.readyState,error:video.error?.message}
    }));
    console.error('Could not prepare '+base,JSON.stringify(state));
    console.error(execFileSync('ffprobe',['-v','error','-show_streams','-show_format',file],{encoding:'utf8'}));
    throw error;
  }
}
async function pixels(canvas){return canvas.evaluate((c,pts)=>pts.map(([x,y])=>Array.from(c.getContext('2d').getImageData(Math.floor(x*c.width),Math.floor(y*c.height),1,1).data).slice(0,3)),points)}
async function checkCase(page,file,labels,w,h){
  await ready(page,file);
  const canvas=page.locator('#canvas');
  assert.deepEqual(await canvas.evaluate(c=>[c.width,c.height]),[w,h]);
  // Playing HTMLVideoElement and a decoded exact frame must agree even for
  // square sources, where dimensions cannot tell identity from orientation.
  await page.locator('#playbackRate').selectOption('0.25');
  if(await page.locator('#video').evaluate(v=>v.paused))await page.locator('#play').click();
  await page.waitForFunction(()=>!document.querySelector('#video').paused&&document.querySelector('#video').currentTime>.04);
  equalColors(await pixels(canvas),labels,'native '+file);
  await page.locator('#nextFrame').click();
  await page.waitForFunction(()=>document.querySelector('#video').paused&&!document.querySelector('#reviewState').classList.contains('busy'));
  equalColors(await pixels(canvas),labels,'exact '+file);
  await page.locator('#settingsNav [aria-controls="effectSection"]').click();
  await page.locator('[data-effect-choice="fill"]').click();await page.locator('#fillColor').fill('#ff00ff');
  await page.locator('#padding').press('Home');
  if(!await page.locator('#manualOptions').evaluate(e=>e.open))await page.locator('#manualOptions summary').click();
  await page.locator('[data-manual-duration="all"]').click();await page.locator('#quickManual').click();
  await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();
  await page.mouse.move(box.x+box.width*.12,box.y+box.height*.12);await page.mouse.down();
  await page.mouse.move(box.x+box.width*.38,box.y+box.height*.38,{steps:4});await page.mouse.up();
  assert.equal(await page.locator('#maskManual').textContent(),'1 / 1');
  equalColors(await pixels(canvas),'M'+labels.slice(1),'masked preview '+file);
  await page.locator('#settingsNav [aria-controls="exportSection"]').click();
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.locator('#export').click()]);
  const saved=await download.path();
  const raw=ff(['-i',saved,'-map','0:v:0','-f','rawvideo','-pix_fmt','rgb24','-']);
  const frameSize=w*h*3;
  assert.equal(raw.length,4*frameSize,'all four exported H.264 frames');
  for(let frame=0;frame<4;frame++){
    const rgb=points.map(([x,y])=>{const i=frame*frameSize+3*(Math.floor(y*h)*w+Math.floor(x*w));return [...raw.subarray(i,i+3)]});
    equalColors(rgb,'M'+labels.slice(1),'saved '+file+' frame '+frame);
  }
  console.log('PASS display/step/manual mask/saved MP4: '+path.basename(file));
}
async function main(){
  let browser;
  try{
    const wide=fixture(160,96),square=fixture(128,128);
    const cases=[
      ['identity',[1,0,0,1],'RGBY'],['mirror-x',[-1,0,0,1],'GRYB'],
      ['clockwise',[0,1,-1,0],'BRYG'],['counterclockwise',[0,-1,1,0],'GYRB'],
      ['half-turn',[-1,0,0,-1],'YBGR'],['mirror-y',[1,0,0,-1],'BYRG'],
      ['transpose',[0,1,1,0],'RBGY'],['anti-transpose',[0,-1,-1,0],'YGBR']
    ];
    browser=await launch();console.log('Orientation browser: '+browser.version()+'; '+execFileSync('ffmpeg',['-version'],{encoding:'utf8'}).split('\n')[0]);const page=await browser.newPage({viewport:{width:1280,height:830},reducedMotion:'reduce',locale:'en'});
    page.on('dialog',d=>d.accept());const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
    page.on('console',msg=>{if(msg.type()==='error'||msg.type()==='warning')console.error('browser console:',msg.text())});
    await page.goto(app);await startup(page);
    for(const [id,matrix,labels] of cases){
      const swapped=!matrix[0],x=id==='mirror-x'?160:0;
      const file=tagged(wide,id,matrix,x);
      await checkCase(page,file,labels,swapped?96:160,swapped?160:96);
    }
    await checkCase(page,tagged(square,'square-anti-transpose',[0,-1,-1,0],128,128),'YGBR',128,128);
    // Same pixels and identical intended display: the detector must see an
    // upright face regardless of their storage orientation.
    const sample=path.resolve('assets/video-face-redactor-ja.mp4'),face=name('faces.mp4'),stored=name('stored.mp4');
    ff(['-i',sample,'-t','1','-vf','fps=2','-an','-c:v','libx264','-threads','1','-qp','0','-bf','0',face]);
    ff(['-i',face,'-vf','transpose=cclock','-an','-c:v','libx264','-threads','1','-qp','0','-bf','0',stored]);
    await ready(page,face);
    const auto=await page.locator('#maskAuto').textContent();assert.ok(Number(auto.split('/')[0])>0,'real model detects upright faces');
    await ready(page,tagged(stored,'faces-upright-by-metadata',[0,1,-1,0]));
    assert.equal(await page.locator('#maskAuto').textContent(),auto,'upright rotated inference matches reference');
    console.log('PASS upright and physically rotated + tagged face fixture: '+auto);
    await page.reload();await startup(page);await page.locator('#file').setInputFiles(tagged(wide,'unsupported-shear',[1,0,0.25,1]));
    await page.waitForFunction(()=>/向き|orientation/i.test(document.querySelector('#compat').textContent));
    for(const id of ['analyze','redetectFrame','quickManual','export'])assert.equal(await page.locator('#'+id).isDisabled(),true);
    assert.deepEqual(errors,[]);console.log('PASS unsupported shear blocks detection, masks and export');
  }finally{if(browser)await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
