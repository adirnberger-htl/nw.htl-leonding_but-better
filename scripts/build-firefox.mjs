import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const stageDir = path.join(distDir, 'firefox-stage');
const lintOnly = process.argv.includes('--lint-only');

const RUNTIME_FILES = [
  'manifest.json',
  'icons/icon-48.png',
  'icons/icon-128.png',
  'src/early.js',
  'src/content.js',
  'src/ai-bridge.js',
  'src/theme.css',
  'src/popup/popup.html',
  'src/popup/popup.css',
  'src/popup/popup.js',
];

function stageRuntimeFiles() {
  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.mkdirSync(stageDir, { recursive: true });

  for (const rel of RUNTIME_FILES) {
    const srcPath = path.join(rootDir, rel);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing required extension file: ${rel}`);
    }
    const destPath = path.join(stageDir, rel);
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(srcPath, destPath);
  }
}

function getWebExtBin() {
  const localBin = path.join(rootDir, 'node_modules', '.bin', process.platform === 'win32' ? 'web-ext.cmd' : 'web-ext');
  if (fs.existsSync(localBin)) return localBin;
  throw new Error('web-ext not installed. Run "npm install" first.');
}

const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.json'), 'utf8'));
console.log(`Staging NW Leonding — Modern v${manifest.version} into dist/firefox-stage...`);
stageRuntimeFiles();

const webExtBin = getWebExtBin();

console.log('Running web-ext lint (--warnings-as-errors)...');
execFileSync(
  webExtBin,
  ['lint', '--source-dir', stageDir, '--warnings-as-errors'],
  { stdio: 'inherit' }
);

if (lintOnly) {
  console.log('Firefox AMO lint passed with 0 errors and 0 warnings.');
  process.exit(0);
}

const zipFilename = `nw-leonding-modern-${manifest.version}.zip`;
console.log(`Building dist/${zipFilename}...`);
execFileSync(
  webExtBin,
  [
    'build',
    '--source-dir',
    stageDir,
    '--artifacts-dir',
    distDir,
    '--filename',
    zipFilename,
    '--overwrite-dest',
  ],
  { stdio: 'inherit' }
);

console.log(`Ready for AMO: dist/${zipFilename}`);
