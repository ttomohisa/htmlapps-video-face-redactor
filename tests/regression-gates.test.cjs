const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
test('repository checks require audio and Help regressions, including built preview artifacts', () => {
  const script = fs.readFileSync(path.join(root, 'scripts/check-repository.ps1'), 'utf8');
  assert.match(script, /Get-ChildItem -LiteralPath \(Join-Path \$Root 'tests'\)/);
  assert.match(script, /& node --test @tests/);
  assert.match(script, /test-artifacts\.cjs['"]\) --without-self-extract/);
});
test('full artifact tests precede publication in both full-build workflows', () => {
  for (const name of ['build-standalone.yml', 'deploy-pages.yml']) {
    const yaml = fs.readFileSync(path.join(root, '.github/workflows', name), 'utf8');
    assert.match(yaml, /run: node \.\/scripts\/test-artifacts\.cjs/);
    assert.ok(yaml.indexOf('test-artifacts.cjs') < yaml.indexOf('actions/upload-'));
  }
});

test('standalone builder reassembles all seven pinned WASM chunks and fills build metadata', () => {
  const build = fs.readFileSync(path.join(root, 'build-standalone.ps1'), 'utf8');
  const source = fs.readFileSync(path.join(root, 'src/index.template.html'), 'utf8');
  assert.match(source, /const ORT_WASM_GZIP="__ORT_WASM_GZIP_B64__"/);
  for (const marker of ['__BUILD_VERSION__', '__BUILD_TIMESTAMP_UTC__', '__BUILD_LICENSE_TEXT__', '__BUILD_THIRD_PARTY_LICENSES__']) {
    assert.ok(source.includes(marker), marker);
    assert.ok(build.includes(marker), marker);
  }
  const parts = Array.from({length: 7}, (_, i) => fs.readFileSync(path.join(root, 'src', 'embedded', 'ort-wasm-gzip.part' + String(i+1).padStart(2,'0') + '.b64'), 'ascii'));
  const combined = parts.join('');
  assert.equal(combined.length, 4376504, 'pinned base64 size');
  const wasm = require('node:zlib').gunzipSync(Buffer.from(combined, 'base64'));
  assert.equal(wasm.subarray(0, 4).toString('hex'), '0061736d', 'valid WebAssembly header');
});

test('release workflow runs after main merge and tests HTML before publishing a unique version tag', () => {
  const yaml = fs.readFileSync(path.join(root, '.github/workflows/release.yml'), 'utf8');
  assert.match(yaml, /push:\s*\n\s*branches: \[main\]/);
  assert.match(yaml, /permissions:\s*\n\s*contents: write/);
  assert.match(yaml, /github\.ref == 'refs\/heads\/main'/);
  assert.match(yaml, /app\.config\.json/);
  assert.match(yaml, /gh release list --json tagName --limit 1000/);
  assert.doesNotMatch(yaml, /gh release view/);
  assert.match(yaml, /\$alreadyReleased = @\(\$releases \| Where-Object/);
  assert.match(yaml, /gh release create/);
  assert.ok(yaml.indexOf('check-repository.ps1') < yaml.indexOf('gh release create'));
  assert.ok(yaml.indexOf('test-artifacts.cjs') < yaml.indexOf('gh release create'));
  assert.match(yaml, /gh release create \$env:RELEASE_TAG @assets --target \$env:GITHUB_SHA/);
  assert.match(yaml, /git ls-remote --tags origin "refs\/tags\/\$env:RELEASE_TAG"/);
  assert.ok(yaml.indexOf('if ($existingTag)') < yaml.indexOf('gh release create'));
  const {version, slug} = require('../app.config.json');
  assert.match(version,/^\d+\.\d+\.\d+$/);
  assert.ok(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').includes('## ' + version + ' - '));
  const assets = yaml.match(/\$assets = @\(([^)]+)\)/)[1];
  const filenames = [slug+'.html', slug+'.self-extract.html', 'dependency-manifest.json', 'self-extract-manifest.json'];
  for (const name of filenames) {
    assert.ok(assets.includes("'release/"+name+"'"), name);
    for (const readme of ['README.md','README.ja.md']) {
      assert.ok(fs.readFileSync(path.join(root, readme), 'utf8').includes(name), readme + ' documents ' + name);
    }
  }
});

test('documentation links resolve locally and both READMEs attribute the app license', () => {
  const files = ['README.md','README.ja.md','APP_SPEC.md','CHANGELOG.md','THIRD_PARTY_NOTICES.md',
    ...fs.readdirSync(path.join(root,'docs')).filter(name => name.endsWith('.md')).map(name => 'docs/'+name)];
  const owner = fs.readFileSync(path.join(root,'LICENSE'),'utf8').match(/Copyright \(c\) ([^\r\n]+)/)[1];
  for (const file of files) {
    const doc = fs.readFileSync(path.join(root,file),'utf8');
    if (file.startsWith('README')) assert.ok(doc.includes(owner), file);
    for (const [,href] of doc.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/i.test(href)) continue;
      const [relative,fragment] = href.split('#');
      const target = relative ? path.resolve(root,path.dirname(file),relative) : path.resolve(root,file);
      assert.ok(fs.existsSync(target), file+' links to '+href);
      if (!fragment || !target.endsWith('.md')) continue;
      const headings = [...fs.readFileSync(target,'utf8').matchAll(/^#+ (.+)$/gm)].map(m =>
        m[1].toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replace(/ /g,'-'));
      assert.ok(headings.includes(decodeURIComponent(fragment)), file+' links to '+href);
    }
  }
});

test('failed exports close encoder and decoder before re-enabling export actions', () => {
  const source = fs.readFileSync(path.join(root, 'src/index.template.html'), 'utf8');
  const start = source.indexOf('async function exportVideo()');
  const end = source.indexOf("$('export').onclick=exportVideo", start);
  assert.ok(start >= 0 && end > start);
  const method = source.slice(start, end);
  assert.match(method, /let encoder=null,decoder=null,exportActive=true;try\{/);
  assert.match(method.replace(/\s/g,''), /finally\{exportActive=false;try\{decoder\?\.close\(\)\}catch\{\}try\{encoder\?\.close\(\)\}catch\{\}busy=false/);
});

test('published preview and new Releases require a real browser to verify the staged MP4 application', () => {
  const workflow = name => fs.readFileSync(path.join(root,'.github/workflows',name+'.yml'),'utf8');
  for (const [name,artifact] of [['preview','pr-preview-site'],['build-standalone','standalone-html'],['release','release-candidate']]) {
    assert.match(workflow(name), /uses: \.\/\.github\/workflows\/verify-media\.yml/);
    assert.ok(workflow(name).includes('artifact: '+artifact));
  }
  assert.match(workflow('release'), /publish:\s+needs: \[prepare, media\]/);
  for (const name of ['review-export','orientation','timeline-privacy','review-interactions']) {
    assert.ok(workflow('verify-media').includes('node scripts/'+name+'.browser.cjs'));
  }
  assert.doesNotMatch(workflow('verify-media'), /continue-on-error|contents: write|secrets:/);
});
