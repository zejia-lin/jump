import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SRC_DIR = join(ROOT, 'src');
const DIST_DIR = join(ROOT, 'dist');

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

export function buildStatic() {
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

  // Generate dist/index.html pointing to ./style.css and ./main.js
  const rawHtml = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const distHtml = rawHtml
    .replace('</head>', '    <link rel="stylesheet" href="./style.css" />\n  </head>')
    .replace('src="/src/main.ts"', 'src="./main.js"');
  writeFileSync(join(DIST_DIR, 'index.html'), distHtml, 'utf8');

  return { fileCount: emittedJs.length, distDir: DIST_DIR };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { fileCount, distDir } = buildStatic();
  console.log(`Built ${fileCount} ES modules into ${distDir}`);
}
