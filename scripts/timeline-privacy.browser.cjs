'use strict';
// Open genuine H.264/AAC media and inspect the downloaded MP4, not just the editor.
// The fixtures contain only a plain blue field and a generated test tone.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const launch = require('./launch-media-browser.cjs');
const {waitForAppReady, waitForExportReady} = require('./media-test-readiness.cjs');

function boxes(b,start=0,end=b.length){
  const result=[];
  while(start<end){
    const size=b.readUInt32BE(start); assert.ok(size>=8 && start+size<=end);
    result.push({name:b.toString('ascii',start+4,start+8),p:start+8,end:start+size});
    start+=size;
  }
  return result;
}
function child(b,box,name){const found=boxes(b,box.p,box.end).find(x=>x.name===name);assert.ok(found,name);return found;}
function fixtures(dir){
  const file=n=>path.join(dir,n);
  function mux(args,name){
    execFileSync('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y',...args,file(name)],{timeout:30000});
  }
  const color=(r,d)=>['-f','lavfi','-i',`color=c=blue:s=128x96:r=${r}:d=${d}`],
    audio=d=>['-f','lavfi','-i',`sine=frequency=879:sample_rate=48000:duration=${d}`],
    video=['-c:v','libx264','-threads:v','1','-bf','0','-pix_fmt','yuv420p'];
  mux([...color(10,'1.0'),...video,'-g','5','-movflags','+frag_keyframe+empty_moov+default_base_moof','-video_track_timescale','10000'],'fragmented.mp4');
  const g=fs.readFileSync(file('fragmented.mp4')), moofs=boxes(g).filter(x=>x.name==='moof');
  assert.equal(moofs.length,2);
  const tfdt=child(g,child(g,moofs[1],'traf'),'tfdt');assert.equal(g[tfdt.p],1);
  g.writeBigUInt64BE(g.readBigUInt64BE(tfdt.p+4)+10000n,tfdt.p+4);fs.writeFileSync(file('gap.mp4'),g);
  mux([...color(10,'1.2'),'-vf',"select='not(eq(n,2)+eq(n,6))'",'-fps_mode','vfr',...video],'vfr.mp4');
  mux([...color(25,'0.64'),...audio('0.64'),...video,'-c:a','aac','-threads:a','1'],'primer.mp4');
  mux([...color(25,'0.64'),...audio('1.28'),...video,'-c:a','aac','-threads:a','1'],'all-audio.mp4');
  // Replace the AAC edit to retain only its final 0.64s without removing any AAC packet.
  const b=fs.readFileSync(file('all-audio.mp4')), moov=boxes(b).find(x=>x.name==='moov'), mvhd=child(b,moov,'mvhd');
  const track=boxes(b,moov.p,moov.end).filter(x=>x.name==='trak').find(t=>{
    const h=child(b,child(b,t,'mdia'),'hdlr'); return b.toString('ascii',h.p+8,h.p+12)==='soun';
  });
  const edit=child(b,child(b,track,'edts'),'elst'), tkhd=child(b,track,'tkhd');
  for(const x of [edit,mvhd,tkhd])assert.equal(b[x.p],0);
  assert.equal(b.readUInt32BE(mvhd.p+12),1000); assert.equal(b.readUInt32BE(edit.p+4),1);
  assert.equal(b.readInt32BE(edit.p+12),1024);
  b.writeUInt32BE(640,edit.p+8); b.writeInt32BE(1024+30720,edit.p+12);
  b.writeUInt32BE(640,tkhd.p+20); b.writeUInt32BE(640,mvhd.p+16);
  fs.writeFileSync(file('hidden-head.mp4'),b);
  const normal=fs.readFileSync(file('primer.mp4')), normalMoov=boxes(normal).find(x=>x.name==='moov');
  const normalTracks=boxes(normal,normalMoov.p,normalMoov.end).filter(x=>x.name==='trak');
  const audioTrack=normalTracks.find(t=>{const h=child(normal,child(normal,t,'mdia'),'hdlr');return normal.toString('ascii',h.p+8,h.p+12)==='soun'});
  const videoTrack=normalTracks.find(t=>t!==audioTrack);
  const ah=child(normal,audioTrack,'tkhd'),vh=child(normal,videoTrack,'tkhd'),mh=child(normal,normalMoov,'mvhd');
  for(const h of [ah,vh,mh])assert.equal(normal[h.p],0);
  const patch=(name,fn)=>{const v=Buffer.from(normal);fn(v);fs.writeFileSync(file(name),v)};
  patch('disabled-audio.mp4',v=>v[ah.p+3]&=~1);
  patch('nonmovie-audio.mp4',v=>v[ah.p+3]&=~2);
  patch('muted-track.mp4',v=>v.writeUInt16BE(0,ah.p+36));
  patch('attenuated-track.mp4',v=>v.writeUInt16BE(128,ah.p+36));
  patch('muted-movie.mp4',v=>v.writeUInt16BE(0,mh.p+24));
  patch('disabled-video.mp4',v=>v[vh.p+3]&=~1);
  return file;
}
function packets(file,selector){
  return JSON.parse(execFileSync('ffprobe',['-v','error','-ignore_editlist','1','-select_streams',selector,'-show_packets',
    '-show_entries','packet=pts_time,duration_time,data_hash','-show_data_hash','sha256','-of','json',file],{encoding:'utf8'})).packets||[];
}
async function main(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'redactor-timing-')); let browser;
  try{
    const file=fixtures(dir);browser=await launch();
    const page=await browser.newPage({viewport:{width:1200,height:800},locale:'en'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    async function open(name,blocked=false){
      await page.goto(pathToFileURL(path.resolve(process.env.APP_SOURCE||'dist/index.html')).href);
      await waitForAppReady(page);
      if(await page.locator('html').getAttribute('lang')!=='en')await page.locator('#lang').click();
      await page.locator('#file').setInputFiles(file(name));
      if(blocked)await page.getByText(/masks cannot be matched to the original frame times/).waitFor();
      else await waitForExportReady(page,name,90000);
    }
    async function save(name){
      await page.locator('#settingsNav [aria-controls="exportSection"]').click();
      page.once('dialog',d=>d.accept());
      const [download]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.locator('#export').click()]);
      const result=file('out-'+name);await download.saveAs(result);return result;
    }
    await open('gap.mp4',true);
    assert.equal(await page.locator('#analyze').isDisabled(),true);
    assert.equal(await page.locator('#export').isDisabled(),true);
    assert.equal(await page.locator('#quickManual').isDisabled(),true);
    console.log('Fragment with missing second: cannot analyze, place a manual mask or export.');
    for(const name of ['fragmented.mp4','vfr.mp4']){
      await open(name);const src=packets(file(name),'v:0'),out=packets(await save(name),'v:0');
      if(name==='vfr.mp4')assert.ok(new Set(src.map(s=>s.duration_time)).size>1);
      assert.equal(out.length,src.length);
      src.forEach((s,i)=>assert.ok(Math.abs(Number(s.pts_time)-Number(out[i].pts_time))<=.000001));
      console.log(name+': all '+src.length+' exported frame timestamps match.');
    }
    // A rejected replacement must neither show a discard prompt nor touch the current edits.
    await page.locator('#quickManual').click();
    await page.locator('#maskBoxOpen').click();
    await page.locator('#maskBoxForm button[type="submit"]').click();
    assert.equal(await page.locator('#maskManual').textContent(),'1 / 1');
    const prompts=[];
    const dismiss=async dialog=>{prompts.push(dialog.message());await dialog.dismiss();};
    page.on('dialog',dismiss);
    await page.locator('#file').setInputFiles(file('gap.mp4'));
    await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Could not verify the timeline'));
    page.off('dialog',dismiss);
    assert.deepEqual(prompts,[]);
    assert.equal(await page.locator('#fileName').textContent(),'vfr.mp4');
    assert.equal(await page.locator('#maskManual').textContent(),'1 / 1');
    assert.equal(await page.locator('#export').isEnabled(),true);
    console.log('Rejected gapped replacement before discard confirmation; previous VFR video and manual mask retained.');
    await open('hidden-head.mp4');
    assert.equal(await page.locator('#keepAudio').isChecked(),false);assert.equal(await page.locator('#keepAudio').isDisabled(),true);
    await page.getByText(/saved video will be silent so it does not contain trimmed audio/).waitFor();
    const silent=await save('head.mp4');assert.ok(packets(file('hidden-head.mp4'),'a:0').length>50);
    assert.equal(packets(silent,'a:0').length,0);assert.equal(packets(silent,'v:0').length,16);
    console.log('Hidden AAC edit: saved 16 frames and no AAC packets.');
    await open('primer.mp4');assert.equal(await page.locator('#keepAudio').isChecked(),true);
    const a=packets(file('primer.mp4'),'a:0'), b=packets(await save('primer.mp4'),'a:0');
    assert.ok(a.length>1);assert.deepEqual(b.map(s=>s.data_hash),a.slice(1).map(s=>s.data_hash));
    b.forEach((s,i)=>assert.ok(Math.abs(Number(s.pts_time)-(Number(a[i+1].pts_time)-Number(a[1].pts_time)))<.000002));
    console.log('Common AAC-LC lead-in: first packet absent, all '+b.length+' retained packets match exactly and start at zero.');
    // The saved output is itself eligible on a second pass: its movie and
    // enabled track preserve unity gain, and all kept packets stay aligned.
    await open('out-primer.mp4');
    assert.equal(await page.locator('#keepAudio').isChecked(),true);
    const again=packets(await save('second-pass.mp4'),'a:0');
    assert.deepEqual(again.map(p=>p.data_hash),b.map(p=>p.data_hash));
    for(const name of ['disabled-audio.mp4','nonmovie-audio.mp4','muted-track.mp4','attenuated-track.mp4','muted-movie.mp4']){
      await open(name);
      assert.equal(await page.locator('#keepAudio').isChecked(),false);
      assert.equal(await page.locator('#keepAudio').isDisabled(),true);
      await page.getByText(/avoid restoring disabled or gain-modified audio/).waitFor();
      assert.equal(packets(await save(name),'a:0').length,0);
      console.log(name+': hidden or gain-modified audio was not copied.');
    }
    await page.goto(pathToFileURL(path.resolve(process.env.APP_SOURCE||'dist/index.html')).href);
    await waitForAppReady(page);
    if(await page.locator('html').getAttribute('lang')!=='en')await page.locator('#lang').click();
    await page.locator('#file').setInputFiles(file('disabled-video.mp4'));
    await page.waitForFunction(()=>document.querySelector('#compat').textContent.includes('visible area cannot be verified')||
      document.querySelector('#meta').textContent.includes('Could not open this video'));
    assert.equal(await page.locator('#quickManual').isDisabled(),true);
    assert.equal(await page.locator('#export').isDisabled(),true);
    assert.equal(await page.locator('#analyze').isDisabled(),true);
    assert.deepEqual(errors,[]);console.log('Disabled video blocked; second-generation audio retained verbatim.');
  }finally{if(browser)await browser.close();fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
