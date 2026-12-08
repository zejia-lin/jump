import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SRC_DIR = join(ROOT, 'src');
const PUBLIC_DIR = join(ROOT, 'public');
const DIST_DIR = join(ROOT, 'dist');
const ANDROID_MAIN_DIR = join(ROOT, 'android', 'app', 'src', 'main');
const ANDROID_WWW_DIR = join(ANDROID_MAIN_DIR, 'assets', 'www');

function walkFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function rewriteModuleSpecifiers(jsCode) {
  // Remove bundler-only CSS side-effect imports (loaded via <link> in dist/index.html)
  let out = jsCode.replace(/^\s*import\s+['"][^'"]+\.css['"]\s*;?\s*$/gm, '');

  // Ensure relative ES module imports/exports include explicit `.js` extension for browsers
  out = out.replace(
    /(\b(?:import|export)\s+(?:[^'"]*?\s+from\s+)?)['"](\.\.?\/[^'"]+)['"]/g,
    (match, prefix, spec) => {
      if (/\.(?:js|mjs|cjs|json)$/.test(spec)) return match;
      return `${prefix}'${spec}.js'`;
    }
  );
  return out;
}

export function buildStatic(options = {}) {
  rmSync(DIST_DIR, { recursive: true, force: true });
  mkdirSync(DIST_DIR, { recursive: true });

  const files = walkFiles(SRC_DIR);
  const emittedJs = [];

  for (const absPath of files) {
    const rel = relative(SRC_DIR, absPath);
    if (absPath.endsWith('.ts')) {
      const source = readFileSync(absPath, 'utf8');
      const stripped = stripTypeScriptTypes(source, { mode: 'strip' });
      const transformed = rewriteModuleSpecifiers(stripped);
      const outPath = join(DIST_DIR, rel.replace(/\.ts$/, '.js'));
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, transformed, 'utf8');
      emittedJs.push(outPath);
    } else if (absPath.endsWith('.css')) {
      const outPath = join(DIST_DIR, rel);
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, readFileSync(absPath, 'utf8'), 'utf8');
    }
  }

  // Copy static assets from public/ into dist/
  let publicCount = 0;
  if (existsSync(PUBLIC_DIR)) {
    const publicFiles = walkFiles(PUBLIC_DIR);
    publicCount = publicFiles.length;
    cpSync(PUBLIC_DIR, DIST_DIR, { recursive: true });
  }

  // Verify every emitted JS file's relative imports resolve to an existing file in dist/
  for (const jsPath of emittedJs) {
    const code = readFileSync(jsPath, 'utf8');
    const re = /\b(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"](\.\.?\/[^'"]+)['"]/g;
    let m;
    while ((m = re.exec(code)) !== null) {
      const target = resolve(dirname(jsPath), m[1]);
      if (!existsSync(target)) {
        throw new Error(`Unresolved import "${m[1]}" in ${relative(ROOT, jsPath)}`);
      }
    }
  }

  // Generate dist/index.html pointing to ./style.css, ./main.js, and relative public assets
  const rawHtml = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const distHtml = rawHtml
    .replace('</head>', '    <link rel="stylesheet" href="./style.css" />\n  </head>')
    .replace('src="/src/main.ts"', 'src="./main.js"')
    .replaceAll('href="/manifest.webmanifest"', 'href="./manifest.webmanifest"')
    .replaceAll('href="/icon.svg"', 'href="./icon.svg"');
  writeFileSync(join(DIST_DIR, 'index.html'), distHtml, 'utf8');

  const shouldSyncAndroid =
    options.syncAndroid ??
    (process.argv.includes('--sync-android') || existsSync(ANDROID_MAIN_DIR));

  let syncedAndroidDir = null;
  if (shouldSyncAndroid) {
    rmSync(ANDROID_WWW_DIR, { recursive: true, force: true });
    mkdirSync(ANDROID_WWW_DIR, { recursive: true });
    cpSync(DIST_DIR, ANDROID_WWW_DIR, { recursive: true });
    syncedAndroidDir = ANDROID_WWW_DIR;
  }

  return {
    fileCount: emittedJs.length,
    publicCount,
    distDir: DIST_DIR,
    androidWwwDir: syncedAndroidDir,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const syncFlag = process.argv.includes('--sync-android');
  const { fileCount, publicCount, distDir, androidWwwDir } = buildStatic({
    syncAndroid: syncFlag ? true : undefined,
  });
  console.log(
    `Built ${fileCount} ES modules (+ ${publicCount} public assets) into ${distDir}`
  );
  if (androidWwwDir) {
    console.log(`Synced Android WebView assets -> ${androidWwwDir}`);
  }
}
