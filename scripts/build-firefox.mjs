import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outputDir = path.join(rootDir, '.output');
const firefoxDir = path.join(outputDir, 'firefox-mv3');
const distDir = path.join(rootDir, 'dist');
const lintOnly = process.argv.includes('--lint-only');

function getBin(name) {
  const ext = process.platform === 'win32' ? '.cmd' : '';
  const localBin = path.join(rootDir, 'node_modules', '.bin', `${name}${ext}`);
  if (fs.existsSync(localBin)) return localBin;
  throw new Error(`${name} not installed. Run "npm install" first.`);
}

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const wxtBin = getBin('wxt');
const webExtBin = getBin('web-ext');

console.log(`Building NW Leonding — Modern v${pkg.version} for Firefox MV3...`);
execFileSync(wxtBin, ['build', '-b', 'firefox', '--mv3'], {
  cwd: rootDir,
  stdio: 'inherit',
});

console.log('Running web-ext lint on .output/firefox-mv3 (0 errors required)...');
execFileSync(webExtBin, ['lint', '--source-dir', firefoxDir], {
  cwd: rootDir,
  stdio: 'inherit',
});

if (lintOnly) {
  console.log('Firefox MV3 lint passed with 0 errors.');
  process.exit(0);
}

console.log('Packaging Firefox extension zip + AMO sources zip...');
execFileSync(wxtBin, ['zip', '-b', 'firefox', '--mv3'], {
  cwd: rootDir,
  stdio: 'inherit',
});

fs.mkdirSync(distDir, { recursive: true });
const extZip = `nw-leonding-modern-${pkg.version}-firefox.zip`;
const srcZip = `nw-leonding-modern-${pkg.version}-sources.zip`;

for (const filename of [extZip, srcZip]) {
  const from = path.join(outputDir, filename);
  const to = path.join(distDir, filename);
  if (!fs.existsSync(from)) {
    throw new Error(`Expected WXT zip output not found: ${from}`);
  }
  fs.copyFileSync(from, to);
}

console.log(`Ready for AMO:\n  - dist/${extZip}\n  - dist/${srcZip}`);
