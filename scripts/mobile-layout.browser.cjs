'use strict';
// Synthetic inputs only. No camera, clipboard, permissions, or external upload.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const cfg={"slug": "video-face-redactor", "bp": 600, "footerBp": 820, "nav": "#appMobileBottomBar", "help": "#help", "lang": "#lang", "close": "#helpClose", "badge": ".local-badge span[data-ja]", "hideBadge": true};
const evidence=path.resolve('test-results/mobile-layout');
const { version } = require('../app.config.json');
const license = fs.readFileSync(path.resolve('LICENSE'), 'utf8').replace(/\r\n/g, '\n').trimEnd();
const notices = fs.readFileSync('THIRD_PARTY_NOTICES.md', 'utf8').replace(/\r\n/g, '\n').split('```text\n')[1].split('\n```')[0];
async function bounds(locator,width,height,label,vertical=true){const r=await locator.boundingBox();assert.ok(r&&r.x>=-1&&r.x+r.width<=width+1&&(!vertical||(r.y>=-1&&r.y+r.height<=height+1)),label+': bounds '+JSON.stringify(r));}
async function main(){fs.mkdirSync(evidence,{recursive:true});const browser=await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {});try{
await require('./startup.browser.cjs')(browser);
await require('./redaction.browser.cjs')(browser);
const cases=[];for(const language of ['ja','en'])for(const [width,height]of [[1360,900],[cfg.footerBp+1,568],[cfg.footerBp,568],[cfg.bp+1,568],[cfg.bp,568],[320,568],[393,252]])cases.push({file:'dist/index.html',language,width,height});
// PR previews build only the regular HTML. Full builds also include the self-extracting edition.
if(fs.existsSync('dist/index.self-extract.html'))cases.push({file:'dist/index.self-extract.html',language:'en',width:360,height:640});
cases.push({file:cfg.slug+'.html',language:'ja',width:1360,height:900});
for(const {file,language,width,height}of cases){const context=await browser.newContext({viewport:{width,height},locale:language,reducedMotion:'reduce'}),page=await context.newPage(),errors=[],requests=[],label=`${file} ${language} ${width}x${height}`;
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
try{await page.goto(pathToFileURL(path.resolve(file)).href);await page.locator(cfg.help).waitFor();
await page.waitForFunction(()=>document.documentElement.dataset.appLoaded==='1'&&document.documentElement.dataset.mp4boxReady==='1'&&document.documentElement.dataset.ortReady==='1',{},{timeout:60000});
if(await page.locator('html').getAttribute('lang')!==language)await page.locator(cfg.lang).click();
assert.equal((await page.locator(cfg.badge).textContent()).trim(),language==='ja'?'完全ローカル処理':'Fully local processing');
assert.equal(await page.locator('.local-badge').isVisible(),page.viewportSize().width > 820 && (cfg.hideBadge?width>cfg.bp:true),label+': existing badge visibility');if(await page.locator('.local-badge').isVisible())await bounds(page.locator('.local-badge'),width,height,label,false);
await page.locator('#viewer').evaluate(e=>e.classList.add('has-video'));assert.equal(await page.locator('#localBadge').isVisible(),page.viewportSize().width > 820 && (width>cfg.bp),label+': preview privacy badge visibility');await page.locator('#viewer').evaluate(e=>e.classList.remove('has-video'));

const capture = async (suffix = '') => {
  if (file === 'dist/index.html' && [1360, 320].includes(width)) {
    await page.screenshot({path: path.join(evidence, `${language}-${width}${suffix}.png`)});
  }
};
assert.equal(await page.locator('body > footer').isVisible(), page.viewportSize().width > 820, label + ': informational footer');
assert.equal(await page.locator('#footerVersion').textContent(), 'v' + version);
assert.equal(await page.locator('.app-header h1').innerText(), language === 'ja' ? '動画顔ぼかし' : 'Video Face Redactor');
if (width > cfg.footerBp) {
  const footer = await page.locator('footer').boundingBox();
  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  assert.ok(Math.abs(footer.y + footer.height - pageHeight) < 1, label + ': footer at end of page');
  assert.equal(await page.locator('.footer-link').innerText(), 'GitHub');
}
await capture('-editor');
assert.equal(await page.locator('#viewerOpen').isVisible(),true);assert.equal(await page.locator('#export').isDisabled(),true);assert.equal(await page.locator('[data-mobile-key="save"]').isDisabled(),true);
if(cfg.nav){assert.equal(await page.locator(cfg.nav).isVisible(),width<=cfg.bp,label+': functional navigation');if(width<=cfg.bp)await bounds(page.locator(cfg.nav),width,height,label);}
const desktop = width > cfg.bp;
assert.equal(await page.locator('#settingsNav').isVisible(), desktop, label+': desktop settings navigation');
await page.locator(desktop ? '#settingsNav [aria-controls="detectSection"]' : '[data-mobile-key="detect"]').click();
assert.equal(await page.locator('#detectFps').isVisible(), true, label+': detection controls');
const scan = page.locator('#detectFps');
assert.equal(await scan.inputValue(), '5', label+': default detection rate');
await scan.selectOption('all');
assert.equal(await scan.locator('option:checked').textContent(), language === 'ja' ? '全コマ' : 'Every frame');
assert.equal(await scan.getAttribute('aria-describedby'), 'scanDetailHint');
assert.match(await page.locator('#scanDetailHint').innerText(), language === 'ja' ? /見落とし/ : /miss faces/);
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, label+': detection width');
assert.equal(await page.locator('#effectSection').isVisible(), false, label+': inactive settings panel');
await page.locator(desktop ? '#settingsNav [aria-controls="effectSection"]' : '[data-mobile-key="style"]').click();
assert.equal(await page.locator('[data-effect-choice="blur"]').isVisible(), true, label+': effect choice');
for(const w of [cfg.footerBp+1,cfg.footerBp,cfg.bp+1,cfg.bp,width]){
  await page.setViewportSize({width:w,height});
  assert.equal(await page.locator('body > footer').isVisible(),page.viewportSize().width > 820,label+': footer resize');
  assert.equal(await page.locator('.local-badge').isVisible(),page.viewportSize().width > 820 && (w>cfg.bp),label+': mobile privacy badge resize');
}
await page.evaluate(()=>scrollTo({left:0,top:0,behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+': page width');if(cfg.nav&&width<=cfg.bp)await bounds(page.locator(cfg.nav),width,height,label);
await page.locator(cfg.help).click();const body=page.locator('#helpDialog .dialog-body');

const info = body.locator('.build-details');
const summary = info.locator(':scope > summary');
const licenseSummary = info.locator('.license-details > summary');
const ja = language === 'ja';
assert.equal(await body.locator('.help-desktop').first().isVisible(), desktop, label + ': desktop instructions');
assert.equal(await body.locator('.help-mobile').first().isVisible(), !desktop, label + ': phone instructions');
assert.equal(await summary.innerText(), ja ? 'アプリ情報' : 'About this app');
assert.equal(await info.locator('#buildVersion').isVisible(), false, label + ': app information starts collapsed');
await capture('-help');
await summary.click();
assert.equal(await info.locator('#buildVersion').innerText(), version);
assert.deepEqual(await info.locator('dt').allInnerTexts(), ja ? ['バージョン','ライセンス','生成日時'] : ['Version','License','Built at']);
assert.equal(await info.locator('#aboutLibrariesTitle').innerText(), ja ? '使用ライブラリ' : 'Libraries used');
assert.equal(await licenseSummary.innerText(), ja ? 'ライセンス全文' : 'Full license text');
assert.equal(await info.locator('#appLicenseText').isVisible(), false, label + ': license starts collapsed');
await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
await capture();
await licenseSummary.click();
assert.equal(await info.locator('#appLicenseText').innerText(), license, label + ': embedded license');
assert.equal(await info.locator('#thirdPartyLicenses').textContent(), notices, label + ': embedded third-party licenses');
await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
const last=await body.locator(':scope > :visible').last().evaluate(el=>{const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let node,last;while(node=walker.nextNode()){
  if(!node.textContent.trim())continue;
  const visible=document.createRange();
  visible.selectNodeContents(node);
  if(visible.getBoundingClientRect().height>0)last=node;
}if(!last)throw Error('No final Help text');const range=document.createRange();range.setStart(last,last.textContent.trimEnd().length-1);range.setEnd(last,last.textContent.trimEnd().length);const r=range.getBoundingClientRect();let top=0,bottom=innerHeight;for(let p=el.parentElement;p;p=p.parentElement)if(/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowY)){const b=p.getBoundingClientRect();top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom);}return{top:r.top,bottom:r.bottom,clipTop:top,clipBottom:bottom};});
assert.ok(last.bottom>last.top&&last.top>=last.clipTop-1&&last.bottom<=last.clipBottom+1,label+': actual Help final character '+JSON.stringify(last));assert.ok(await body.evaluate(e=>e.scrollWidth<=e.clientWidth+1),label+': Help width');await bounds(page.locator('#helpDialog .dialog-header'),width,height,label);
const chrome=await page.locator('#helpDialog').evaluate(dialog=>{const h=dialog.querySelector('.dialog-header'),title=dialog.querySelector('#helpTitle'),close=h.querySelector('button'),rect=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};};return{dialog:rect(dialog),header:rect(h),title:rect(title),close:rect(close)};});
for(const key of ['title','close']){const r=chrome[key],h=chrome.header,d=chrome.dialog;assert.ok(r.x>=Math.max(h.x,d.x)-1&&r.x+r.width<=Math.min(h.x+h.width,d.x+d.width)+1&&r.y>=Math.max(h.y,d.y)-1&&r.y+r.height<=Math.min(h.y+h.height,d.y+d.height)+1,label+': Help '+key+' within header '+JSON.stringify(chrome));}
if(file==='dist/index.html'&&language==='en'&&width===320)console.log('HELP_CHROME '+JSON.stringify(chrome));
await capture('-license');
const box=await page.locator('#helpDialog').boundingBox(),point=[[1,1],[width-1,1],[1,height-1],[width-1,height-1]].find(([x,y])=>x<box.x||x>box.x+box.width||y<box.y||y>box.y+box.height);assert.ok(point,label+': genuine backdrop');const y=await page.evaluate(()=>scrollY);await page.mouse.move(...point);await page.mouse.wheel(0,400);await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>scrollY),y,label+': background locked');
await page.keyboard.press('Escape');assert.equal(await page.locator('#helpDialog').isVisible(),false);await page.locator(cfg.lang).click();await page.locator(cfg.lang).click();

await page.locator(cfg.help).click();await page.locator(cfg.close).click();assert.equal(await page.locator('#helpDialog').isVisible(),false);
assert.deepEqual(errors,[],label+': console errors');assert.deepEqual(requests,[],label+': runtime requests');console.log('PASS '+label);
}catch(e){await page.screenshot({path:path.join(evidence,'failure.png')}).catch(()=>{});throw new Error(label+': '+e.message,{cause:e});}finally{await context.close();}}
}finally{await browser.close();}}
main().catch(e=>{console.error(e);process.exitCode=1;});
