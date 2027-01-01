// CI verification only; the PowerShell standalone builder does not require Node.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const zlib = require('node:zlib');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'redactor-artifacts-'));
function run(args, env = {}) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `Regression command: node ${args.join(' ')}`);
}
try {
  const built = fs.readFileSync(path.join(root, 'dist/index.html'));
  assert.deepEqual(fs.readFileSync(path.join(root, 'video-face-redactor.html')), built, 'root/dist byte parity');
  // Verify the embedded bytes themselves; a manifest that merely describes a
  // corrupted cache is not a dependency pin.
  const sha256 = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');
  const html = built.toString('utf8');
  const dep = require('../dependencies.json').dependencies.find(item => item.name === 'mp4box');
  const manifest = JSON.parse(fs.readFileSync(path.join(root,'dist/dependency-manifest.json'),'utf8'));
  const recorded = manifest.dependencies.find(item => item.name === dep.name);
  assert.equal(recorded.version, dep.version, 'manifest dependency version');
  assert.deepEqual(recorded.files.map(item => item.file), dep.files.map(item => item.file));
  for (const [i, pin] of dep.files.entries()) {
    const identifier = pin.placeholder.slice(2,-2);
    assert.match(identifier, /^MP4BOX_[A-Z]+_GZIP_B64$/);
    const match = html.match(new RegExp('const '+identifier+'="([A-Za-z0-9+/=]+)"'));
    assert.ok(match, 'embedded dependency '+identifier);
    const gzip = Buffer.from(match[1],'base64'), raw = zlib.gunzipSync(gzip), entry = recorded.files[i];
    assert.equal(sha256(raw), pin.sha256, 'embedded '+pin.file+' must match lock');
    assert.equal(entry.sha256, pin.sha256);
    assert.equal(entry.bytes, raw.length);
    assert.equal(entry.embedded.sha256, sha256(gzip));
    assert.equal(entry.embedded.bytes, gzip.length);
  }
  const targets = ['src/index.template.html', 'video-face-redactor.html', 'dist/index.html'];
  if (!process.argv.includes('--without-self-extract')) {
    const wrapper = fs.readFileSync(path.join(root, 'dist/index.self-extract.html'), 'utf8');
    const payload = wrapper.match(/<script id="self-extract-payload" type="application\/octet-stream">([A-Za-z0-9+/=\r\n]+)<\/script>/);
    assert.ok(payload, 'self-extract payload exists');
    const restored = zlib.gunzipSync(Buffer.from(payload[1], 'base64'));
    assert.deepEqual(restored, built, 'self-extract/dist byte parity');
    const restoredPath = path.join(temporary, 'restored.html'); fs.writeFileSync(restoredPath, restored); targets.push(restoredPath);
  }
  // Every artifact-sensitive suite explicitly accepts APP_SOURCE; discover new
  // suites under the same convention instead of forgetting them in a manual list.
  const suites = fs.readdirSync(path.join(root, 'tests'))
    .filter(name => /\.test\.[cm]js$/.test(name) && fs.readFileSync(path.join(root, 'tests', name), 'utf8').includes('process.env.APP_SOURCE'))
    .map(name => 'tests/' + name);
  assert.ok(suites.length, 'artifact regression suites accepting APP_SOURCE');
  for (const target of targets) run(['--test', ...suites], { APP_SOURCE: path.resolve(root, target) });
  run(['tests/header-normalization.test.mjs', ...targets]);
  console.log(`Verified source and ${targets.length - 1} generated artifacts, including exact byte parity.`);
} finally { fs.rmSync(temporary, { recursive: true, force: true }); }
