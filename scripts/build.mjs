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
import vm from 'node:vm';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SRC_DIR = join(ROOT, 'src');
const PUBLIC_DIR = join(ROOT, 'public');
const DIST_DIR = join(ROOT, 'dist');
const DIST_SINGLE_DIR = join(ROOT, 'dist-single');
const SINGLE_HTML_OUT = join(DIST_SINGLE_DIR, 'fed-rogue.html');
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

// ============================================================================
// Standalone Single-File HTML Builder (Solo Mode — Zero External Files / `file://` Ready)
// ============================================================================

const SINGLE_FILE_VIRTUAL_MODULES = {
  'game/buildFlags': `export const ENABLE_LAN_COOP = false;\n`,
  'game/net/lanCoop': `
export const LAN_DEFAULT_PORT = 29455;
export function createEmptyGuestInput(seq = 0) {
  return {
    seq,
    moveDir: 0,
    aimX: 0,
    aimY: 0,
    aimIsDir: false,
    aimActive: false,
    firing: false,
    jumpPressed: false,
    jumpHeld: false,
    dashPressed: false,
    skillPressed: false,
    swapPressed: false,
    interactPressed: false,
  };
}
export function generateRoomCode() {
  return '0000';
}
export class LanCoopSession {
  constructor() {
    this.isApk = false;
    this.role = 'none';
    this.status = 'idle';
    this.localIp = '';
    this.roomCode = '';
    this.pingMs = 0;
    this.discoveredRooms = [];
    this.onMessage = null;
    this.onEvent = null;
  }
  getLocalIp() { return ''; }
  getDiscoveredRooms() { return []; }
  startHost() { return false; }
  updateHostMeta() {}
  startScan() { return false; }
  stopScan() {}
  connect() { return false; }
  send() { return false; }
  tick() {}
  close() {}
}
export function serializeWorldSnapshot() { return null; }
export function applyWorldSnapshotToGuest() {}
`,
  'game/coopRuntime': `
export function anchorDownedPlayer() {}
export function buildCoopPartnerView() { return null; }
export function createCoopGuestRun(r) { return r; }
export function scaleLevelForCoop2P() {}
export function spawnCoopGuestPlayer() { return null; }
export function syncHostEconomyAndTalentsToGuest() {}
export function updateCoopDownedAndRevive() { return { bothDowned: false }; }
export function updateCoopGuestOnHost() {}
`,
};

function toModuleId(absPath) {
  return relative(SRC_DIR, absPath)
    .replace(/\\/g, '/')
    .replace(/\.(?:ts|js)$/, '');
}

function resolveDepId(fromModId, spec) {
  const fromAbs = join(SRC_DIR, `${fromModId}.ts`);
  const targetAbs = resolve(dirname(fromAbs), spec);
  return toModuleId(targetAbs);
}

function parseNamedList(listText) {
  return listText
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => {
      const m = item.match(/^(\w+)\s+as\s+(\w+)$/);
      if (m) return { local: m[1], exported: m[2] };
      return { local: item, exported: item };
    });
}

function transformModuleToFactory(modId, rawJs) {
  const deps = new Set();
  const exportedBindings = []; // Array<{ local: string, exported: string }>
  let reExportIdx = 0;

  let code = rawJs;

  // 1. Remove CSS side-effect imports (CSS is inlined into <style>)
  code = code.replace(/^\s*import\s+['"][^'"]+\.css['"]\s*;?\s*$/gm, '');

  // 2. Remove empty leftover imports after TS type-stripping (e.g., `import {   } from './types';`)
  code = code.replace(/^\s*import\s*\{\s*\}\s*from\s*['"][^'"]+['"]\s*;?\s*$/gm, '');

  // 3. Transform re-exports: `export { a, b } from './mod';`
  code = code.replace(
    /^\s*export\s*\{([\s\S]*?)\}\s*from\s*['"](\.\.?\/[^'"]+)['"]\s*;?/gm,
    (_match, namesRaw, spec) => {
      const depId = resolveDepId(modId, spec);
      deps.add(depId);
      const items = parseNamedList(namesRaw);
      const tmp = `__re_${reExportIdx++}`;
      const lines = [`const ${tmp} = __req(${JSON.stringify(depId)});`];
      for (const it of items) {
        lines.push(`__exp.${it.exported} = ${tmp}.${it.local};`);
      }
      return lines.join('\n');
    }
  );

  // 4. Transform named imports: `import { a, b } from './mod';`
  code = code.replace(
    /^\s*import\s*\{([\s\S]*?)\}\s*from\s*['"](\.\.?\/[^'"]+)['"]\s*;?/gm,
    (_match, namesRaw, spec) => {
      const depId = resolveDepId(modId, spec);
      deps.add(depId);
      const items = parseNamedList(namesRaw);
      if (items.length === 0) return '';
      const destruct = items
        .map((it) => (it.local === it.exported ? it.local : `${it.local}: ${it.exported}`))
        .join(', ');
      return `const { ${destruct} } = __req(${JSON.stringify(depId)});`;
    }
  );

  // 5. Transform side-effect JS imports: `import './mod';`
  code = code.replace(
    /^\s*import\s+['"](\.\.?\/[^'"]+)['"]\s*;?/gm,
    (_match, spec) => {
      const depId = resolveDepId(modId, spec);
      deps.add(depId);
      return `__req(${JSON.stringify(depId)});`;
    }
  );

  // 6. Transform `export { a, b };` (local named export block)
  code = code.replace(/^\s*export\s*\{([\s\S]*?)\}\s*;?/gm, (_match, namesRaw) => {
    const items = parseNamedList(namesRaw);
    for (const it of items) {
      exportedBindings.push(it);
    }
    return '';
  });

  // 7. Transform `export [async] function NAME`, `export class NAME`, `export const|let|var NAME`
  code = code.replace(
    /^(\s*)export\s+(async\s+function|function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm,
    (_match, indent, decl, name) => {
      exportedBindings.push({ local: name, exported: name });
      return `${indent}${decl} ${name}`;
    }
  );

  // Safety check: ensure no bare top-level `import ` or `export ` remains
  const leftover = code.match(/^\s*(?:import|export)\s+/m);
  if (leftover) {
    throw new Error(`Unsupported import/export syntax in "${modId}": ${leftover[0]}`);
  }

  // Append explicit export assignments
  const seen = new Set();
  const tailLines = [];
  for (const b of exportedBindings) {
    if (seen.has(b.exported)) continue;
    seen.add(b.exported);
    tailLines.push(`__exp.${b.exported} = ${b.local};`);
  }

  const factoryBody = `${compactJsWhitespace(code)}\n${tailLines.join('\n')}\n`;
  return { deps: [...deps], factoryBody };
}

function compactJsWhitespace(code) {
  // Trim leading/trailing spaces and blank lines on lines that are NOT inside multiline template literals.
  const lines = code.split('\n');
  const out = [];
  let inTemplate = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!inTemplate) {
      const trimmed = line.trim();
      if (trimmed.length > 0 && !trimmed.startsWith('//')) {
        out.push(trimmed);
      }
    } else {
      out.push(line);
    }
    // Track unescaped backticks (approximate safe toggle outside single/double quotes)
    let inSingle = false;
    let inDouble = false;
    for (let j = 0; j < line.length; j++) {
      const ch = line[j];
      if (ch === '\\') {
        j++;
        continue;
      }
      if (!inTemplate && !inDouble && ch === "'") inSingle = !inSingle;
      else if (!inTemplate && !inSingle && ch === '"') inDouble = !inDouble;
      else if (!inSingle && !inDouble && ch === '`') inTemplate = !inTemplate;
      else if (!inTemplate && !inSingle && !inDouble && ch === '/' && line[j + 1] === '/') break;
    }
  }
  return out.join('\n');
}

function compactCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^[ \t]+|[ \t]+$/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

export function buildSingleFileHtml(options = {}) {
  const outPath = options.outPath ?? SINGLE_HTML_OUT;
  const outDir = dirname(outPath);

  const modules = new Map(); // modId -> { deps, factoryBody }
  const visiting = new Set();

  function loadModule(modId) {
    if (modules.has(modId)) return;
    if (visiting.has(modId)) {
      throw new Error(`Circular dependency detected involving "${modId}"`);
    }
    visiting.add(modId);

    let stripped;
    if (Object.prototype.hasOwnProperty.call(SINGLE_FILE_VIRTUAL_MODULES, modId)) {
      stripped = SINGLE_FILE_VIRTUAL_MODULES[modId];
    } else {
      const absTs = join(SRC_DIR, `${modId}.ts`);
      if (!existsSync(absTs)) {
        throw new Error(`Cannot resolve module "${modId}" (${absTs})`);
      }
      const source = readFileSync(absTs, 'utf8');
      stripped = stripTypeScriptTypes(source, { mode: 'strip' });
    }

    const transformed = transformModuleToFactory(modId, stripped);
    for (const depId of transformed.deps) {
      loadModule(depId);
    }
    modules.set(modId, transformed);
    visiting.delete(modId);
  }

  // Traverse from entrypoint `main` (unreachable modules like types-only files are omitted automatically!)
  loadModule('main');

  const modEntries = [];
  for (const [modId, mod] of modules.entries()) {
    modEntries.push(
      `${JSON.stringify(modId)}: function (__exp, __req) {\n${mod.factoryBody}\n}`
    );
  }

  const bundleJs = `(function () {
'use strict';
const __mods = {
${modEntries.join(',\n')}
};
const __cache = Object.create(null);
function __req(id) {
  if (__cache[id]) return __cache[id];
  const fn = __mods[id];
  if (!fn) throw new Error('Missing bundled module: ' + id);
  const exp = (__cache[id] = Object.create(null));
  fn(exp, __req);
  return exp;
}
__req('main');
})();`;

  // Verify the entire bundled IIFE parses cleanly with zero syntax errors!
  new vm.Script(bundleJs, { filename: 'fed-rogue-single.js' });

  const safeInlineJs = bundleJs.replace(/<\/script>/gi, '<\\/script>');
  const cssRaw = readFileSync(join(SRC_DIR, 'style.css'), 'utf8');
  const inlineCss = compactCss(cssRaw).replace(/<\/style>/gi, '<\\/style>');

  let faviconTag = '';
  const iconSvgPath = join(PUBLIC_DIR, 'icon.svg');
  if (existsSync(iconSvgPath)) {
    const svgBase64 = readFileSync(iconSvgPath).toString('base64');
    faviconTag = `    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${svgBase64}" />\n`;
  }

  const rawHtml = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const singleHtml = rawHtml
    .replace(/^\s*<link\s+rel="manifest"[^>]*>\s*\n?/gm, '')
    .replace(
      '</head>',
      `${faviconTag}    <style>\n${inlineCss}\n    </style>\n  </head>`
    )
    .replace(
      /<script\s+type="module"\s+src="\/src\/main\.ts"\s*><\/script>/,
      `<script>\n${safeInlineJs}\n    </script>`
    );

  mkdirSync(outDir, { recursive: true });
  writeFileSync(outPath, singleHtml, 'utf8');

  const sizeBytes = Buffer.byteLength(singleHtml, 'utf8');
  return {
    moduleCount: modules.size,
    outPath,
    sizeBytes,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = new Set(process.argv.slice(2));
  const singleFileOnly = args.has('--single-file') && !args.has('--sync-android') && !args.has('--static');

  if (!singleFileOnly) {
    const syncFlag = args.has('--sync-android');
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

  if (args.has('--single-file')) {
    const { moduleCount, outPath, sizeBytes } = buildSingleFileHtml();
    const kb = (sizeBytes / 1024).toFixed(1);
    console.log(
      `Built standalone solo single-file HTML (${moduleCount} modules, ${kb} KB) -> ${outPath}`
    );
  }
}
