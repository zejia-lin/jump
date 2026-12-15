import * as THREE from 'three';
import type { GroundStyle3D } from '../sim/types.ts';

const TEX_SIZE = 512;

export interface TerrainTextureSet {
  brick: THREE.CanvasTexture;
  reinforcedBrick: THREE.CanvasTexture;
  steel: THREE.CanvasTexture;
  energyWall: THREE.CanvasTexture;
  river: THREE.CanvasTexture;
  snow: THREE.CanvasTexture;
  dispose(): void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_SIZE;
  canvas.height = TEX_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas context for procedural texture');
  }
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function drawTiledSpeckle(
  ctx: CanvasRenderingContext2D,
  rng: () => number,
  count: number,
  lightColor: string,
  darkColor: string,
  maxRadius: number,
): void {
  for (let i = 0; i < count; i++) {
    const x = rng() * TEX_SIZE;
    const y = rng() * TEX_SIZE;
    const r = 0.6 + rng() * maxRadius;
    ctx.fillStyle = rng() > 0.5 ? lightColor : darkColor;
    for (let ox = -TEX_SIZE; ox <= TEX_SIZE; ox += TEX_SIZE) {
      const px = x + ox;
      if (px < -r || px > TEX_SIZE + r) continue;
      for (let oy = -TEX_SIZE; oy <= TEX_SIZE; oy += TEX_SIZE) {
        const py = y + oy;
        if (py < -r || py > TEX_SIZE + r) continue;
        ctx.fillRect(px, py, r, r);
      }
    }
  }
}

function parseHexRgb(hex: string): [number, number, number] {
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) {
    return [212, 202, 180];
  }
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a < 1 ? `rgba(${cr},${cg},${cb},${a})` : `rgb(${cr},${cg},${cb})`;
}

function shadeHex(hex: string, delta: number, alpha = 1): string {
  const [r, g, b] = parseHexRgb(hex);
  return rgbStr(r + delta, g + delta, b + delta, alpha);
}

function mixHex(hexA: string, hexB: string, t: number, alpha = 1): string {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  return rgbStr(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t, alpha);
}

function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function drawWrappedCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 1.5,
): void {
  for (let ox = -TEX_SIZE; ox <= TEX_SIZE; ox += TEX_SIZE) {
    const px = x + ox;
    if (px < -r - 4 || px > TEX_SIZE + r + 4) continue;
    for (let oy = -TEX_SIZE; oy <= TEX_SIZE; oy += TEX_SIZE) {
      const py = y + oy;
      if (py < -r - 4 || py > TEX_SIZE + r + 4) continue;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    }
  }
}

function drawWrappedLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  for (let ox = -TEX_SIZE; ox <= TEX_SIZE; ox += TEX_SIZE) {
    for (let oy = -TEX_SIZE; oy <= TEX_SIZE; oy += TEX_SIZE) {
      const ax = x0 + ox;
      const ay = y0 + oy;
      const bx = x1 + ox;
      const by = y1 + oy;
      if (
        Math.max(ax, bx) < -8 ||
        Math.min(ax, bx) > TEX_SIZE + 8 ||
        Math.max(ay, by) < -8 ||
        Math.min(ay, by) > TEX_SIZE + 8
      ) {
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }
}

type GroundFamily = 'snow' | 'sand' | 'metal' | 'organic' | 'stone' | 'concrete';

function classifyGroundFamily(pattern: string): GroundFamily {
  const p = pattern.toLowerCase();
  if (/(snow|ice|frost|glacier|tundra|frozen)/.test(p)) {
    return 'snow';
  }
  if (/(sand|dune|desert|limestone|ochre|strata|salt|zen|coral|arena)/.test(p)) {
    return 'sand';
  }
  if (/(metal|steel|deck|grate|circuit|quantum|diamond|industrial|iron|faraday|mesh|hull|starship|carrier)/.test(p)) {
    return 'metal';
  }
  if (/(grass|moss|forest|jungle|mud|earth|clay|pine|bamboo|autumn|savanna|laterite|volcanic|meadow|soil|trench|leaves|leaf)/.test(p)) {
    return 'organic';
  }
  if (/(stone|venetian|cobble|paver|paving|marble|brick|slate|tile|granite|masonry|temple|jade|ashlar|pebble|shingle|gravel|obsidian|classic|hex)/.test(p)) {
    return 'stone';
  }
  return 'concrete';
}

function drawFrostSnowGround(
  ctx: CanvasRenderingContext2D,
  style: GroundStyle3D,
  rng: () => number,
): void {
  const p = style.pattern.toLowerCase();
  const [br, bg, bb] = parseHexRgb(style.baseColor);
  const [ar, ag, ab] = parseHexRgb(style.accentColor);

  const imgData = ctx.createImageData(TEX_SIZE, TEX_SIZE);
  const data = imgData.data;
  const freqA = 2 + Math.floor(rng() * 3);
  const freqB = 3 + Math.floor(rng() * 3);
  const phase = rng() * Math.PI * 2;

  for (let y = 0; y < TEX_SIZE; y++) {
    const ny = (y / TEX_SIZE) * Math.PI * 2;
    for (let x = 0; x < TEX_SIZE; x++) {
      const nx = (x / TEX_SIZE) * Math.PI * 2;
      const drift =
        0.5 +
        0.3 * Math.sin(nx * freqA + phase + Math.cos(ny * 2) * 0.9) +
        0.2 * Math.cos(ny * freqB - nx * 2 + phase * 0.5);
      const t = Math.max(0, Math.min(1, drift));
      const idx = (y * TEX_SIZE + x) * 4;
      data[idx] = Math.min(255, Math.round(br * (1 - t * 0.55) + ar * (t * 0.55) + 8));
      data[idx + 1] = Math.min(255, Math.round(bg * (1 - t * 0.55) + ag * (t * 0.55) + 10));
      data[idx + 2] = Math.min(255, Math.round(bb * (1 - t * 0.55) + ab * (t * 0.55) + 14));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  if (p.includes('tile') || p.includes('slate')) {
    const rows = p.includes('tile') ? 4 : 8;
    const cols = 4;
    const rh = TEX_SIZE / rows;
    const cw = TEX_SIZE / cols;
    for (let r = 0; r < rows; r++) {
      const shift = p.includes('slate') ? (r % 2) * (cw * 0.5) : 0;
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + shift;
        const y = r * rh;
        const delta = (rng() - 0.5) * 16;
        ctx.fillStyle = shadeHex(rng() > 0.4 ? style.baseColor : style.accentColor, delta, 0.55);
        ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);

        ctx.strokeStyle = 'rgba(240, 250, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y + 3, cw - 6, rh - 6);

        ctx.strokeStyle = shadeHex(style.detailColor, 18, 0.45);
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cw, rh);
      }
    }
  }

  // Crisp glacial ice fracture veins
  ctx.strokeStyle = 'rgba(245, 252, 255, 0.55)';
  ctx.lineWidth = 1.6;
  const crackCount = 12 + Math.floor(rng() * 8);
  for (let i = 0; i < crackCount; i++) {
    let cx = rng() * TEX_SIZE;
    let cy = rng() * TEX_SIZE;
    let ang = rng() * Math.PI * 2;
    for (let s = 0; s < 4; s++) {
      const len = 18 + rng() * 34;
      const nx = cx + Math.cos(ang) * len;
      const ny = cy + Math.sin(ang) * len;
      drawWrappedLine(ctx, cx, cy, nx, ny);
      cx = nx;
      cy = ny;
      ang += (rng() - 0.5) * 0.9;
    }
  }

  drawTiledSpeckle(ctx, rng, 1100, 'rgba(255,255,255,0.65)', 'rgba(135,175,205,0.22)', 2.1);
}

function drawDesertSandGround(
  ctx: CanvasRenderingContext2D,
  style: GroundStyle3D,
  rng: () => number,
): void {
  const p = style.pattern.toLowerCase();
  const [br, bg, bb] = parseHexRgb(style.baseColor);
  const [ar, ag, ab] = parseHexRgb(style.accentColor);
  const [dr, dg, db] = parseHexRgb(style.detailColor);
  const imgData = ctx.createImageData(TEX_SIZE, TEX_SIZE);
  const data = imgData.data;

  const isStrata = p.includes('strata') || p.includes('sandstone') || p.includes('canyon');
  const isDiagonal = p.includes('diagonal');
  const isZen = p.includes('zen');
  const isSalt = p.includes('salt');

  const rippleFreq = isZen ? 18 : isStrata ? 6 : 7 + Math.floor(rng() * 5);
  const crossFreq = isDiagonal ? 4 : 2 + Math.floor(rng() * 3);
  const phase = rng() * Math.PI * 2;

  for (let y = 0; y < TEX_SIZE; y++) {
    const ny = (y / TEX_SIZE) * Math.PI * 2;
    for (let x = 0; x < TEX_SIZE; x++) {
      const nx = (x / TEX_SIZE) * Math.PI * 2;
      let wave: number;
      if (isZen) {
        wave = 0.5 + 0.44 * Math.sin(ny * rippleFreq + Math.sin(nx * 2 + phase) * 1.4);
      } else if (isStrata) {
        const axis = isDiagonal ? ny * 4 + nx * 4 : ny * rippleFreq;
        wave =
          0.5 +
          0.32 * Math.sin(axis + Math.sin(nx * crossFreq + phase) * 0.9) +
          0.18 * Math.sin(axis * 2.5 - nx * 2);
      } else if (isSalt) {
        wave = 0.5 + 0.2 * Math.sin(nx * 3 + ny * 2 + phase) + 0.12 * Math.cos(ny * 5 - nx * 3);
      } else {
        wave =
          0.5 +
          0.35 * Math.sin(ny * rippleFreq + Math.sin(nx * crossFreq + phase) * 1.15) +
          0.15 * Math.sin(ny * rippleFreq * 2 - nx * 2 + phase);
      }
      const grain = (rng() - 0.5) * (isSalt ? 10 : 15);
      const idx = (y * TEX_SIZE + x) * 4;
      const mixT = Math.max(0, Math.min(1, wave * 0.58));
      const detailT = isStrata ? Math.max(0, Math.sin(ny * 12 + phase)) * 0.14 : 0;
      data[idx] = Math.max(0, Math.min(255, br * (1 - mixT) + ar * mixT - (br - dr) * detailT + grain));
      data[idx + 1] = Math.max(0, Math.min(255, bg * (1 - mixT) + ag * mixT - (bg - dg) * detailT + grain));
      data[idx + 2] = Math.max(0, Math.min(255, bb * (1 - mixT) + ab * mixT - (bb - db) * detailT + grain));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  if (isSalt) {
    // Polygonal salt-crust tile seams
    const grid = 4;
    const step = TEX_SIZE / grid;
    ctx.strokeStyle = shadeHex(style.detailColor, 35, 0.36);
    ctx.lineWidth = 2.2;
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const cx = (c + 0.5) * step;
        const cy = (r + 0.5) * step;
        const rad = step * 0.54;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + (r % 2) * 0.2;
          const vx = cx + Math.cos(a) * rad;
          const vy = cy + Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (p.includes('mosaic')) {
    // Sunlit inlaid sandstone mosaic medallions
    const cells = 4;
    const step = TEX_SIZE / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const x = c * step;
        const y = r * step;
        ctx.strokeStyle = shadeHex(style.detailColor, 12, 0.42);
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 6, y + 6, step - 12, step - 12);
        ctx.fillStyle = shadeHex(style.accentColor, 10, 0.32);
        ctx.beginPath();
        ctx.moveTo(x + step * 0.5, y + 16);
        ctx.lineTo(x + step - 16, y + step * 0.5);
        ctx.lineTo(x + step * 0.5, y + step - 16);
        ctx.lineTo(x + 16, y + step * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (p.includes('arena') || p.includes('limestone')) {
    // Subtle sunlit arena limestone block joints peeking through sand
    const step = TEX_SIZE / 4;
    ctx.strokeStyle = shadeHex(style.detailColor, 20, 0.25);
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, TEX_SIZE);
      ctx.moveTo(0, i * step);
      ctx.lineTo(TEX_SIZE, i * step);
      ctx.stroke();
    }
  }

  drawTiledSpeckle(
    ctx,
    rng,
    isZen ? 1100 : 950,
    'rgba(255,252,238,0.28)',
    shadeHex(style.detailColor, -10, 0.24),
    isZen ? 2.2 : 2.6,
  );
}

function drawMetalDeckGround(
  ctx: CanvasRenderingContext2D,
  style: GroundStyle3D,
  rng: () => number,
): void {
  const p = style.pattern.toLowerCase();

  // Brushed bright metallic base
  ctx.fillStyle = style.baseColor;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Subtle brushed metal micro-streaks
  for (let i = 0; i < 420; i++) {
    const y = rng() * TEX_SIZE;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.10)' : shadeHex(style.detailColor, -20, 0.12);
    ctx.fillRect(0, y, TEX_SIZE, 1 + rng() * 1.8);
  }

  if (p.includes('grate') || p.includes('mesh') || p.includes('faraday')) {
    // Industrial steel grating over recessed shadow subfloor
    const cell = p.includes('faraday') ? 32 : 42.6666667;
    const count = Math.round(TEX_SIZE / cell);
    const step = TEX_SIZE / count;
    ctx.fillStyle = shadeHex(style.detailColor, -35, 0.52);
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        const x = c * step;
        const y = r * step;
        ctx.fillStyle = shadeHex(style.baseColor, (rng() - 0.5) * 10);
        ctx.fillRect(x, y, step, 5);
        ctx.fillRect(x, y, 5, step);

        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x, y, step, 2);
        ctx.fillRect(x, y, 2, step);
      }
    }

    // Major bolted structural frame every 256px
    ctx.strokeStyle = style.accentColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, TEX_SIZE - 8, TEX_SIZE - 8);
    ctx.beginPath();
    ctx.moveTo(TEX_SIZE / 2, 0);
    ctx.lineTo(TEX_SIZE / 2, TEX_SIZE);
    ctx.moveTo(0, TEX_SIZE / 2);
    ctx.lineTo(TEX_SIZE, TEX_SIZE / 2);
    ctx.stroke();
  } else if (p.includes('diamond')) {
    // Raised industrial diamond tread plate
    const panels = 2;
    const pStep = TEX_SIZE / panels;
    for (let py = 0; py < panels; py++) {
      for (let px = 0; px < panels; px++) {
        ctx.fillStyle = shadeHex(style.baseColor, (rng() - 0.5) * 10);
        ctx.fillRect(px * pStep, py * pStep, pStep, pStep);
      }
    }

    const cells = 16;
    const step = TEX_SIZE / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const cx = (c + 0.5) * step;
        const cy = (r + 0.5) * step;
        const angle = (r + c) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.fillStyle = shadeHex(style.detailColor, -20, 0.36);
        ctx.fillRect(-7, -1.5, 16, 4.5);
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.fillRect(-8, -2.5, 16, 3.8);
        ctx.restore();
      }
    }

    ctx.strokeStyle = shadeHex(style.detailColor, -15, 0.65);
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, TEX_SIZE - 4, TEX_SIZE - 4);
  } else {
    // Riveted armored deck panels (carrier_deck / starship_hull / circuit_grid / industrial_plate)
    const cols = p.includes('carrier') ? 2 : 4;
    const rows = p.includes('starship') ? 2 : 4;
    const cw = TEX_SIZE / cols;
    const rh = TEX_SIZE / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * rh;
        const delta = (rng() - 0.5) * 14;
        ctx.fillStyle = rng() > 0.3 ? shadeHex(style.baseColor, delta) : shadeHex(style.accentColor, delta);
        ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);

        // Specular bevel highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.32)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 5, cw - 10, rh - 10);

        // Corner rivets
        const inset = 14;
        const rivets: [number, number][] = [
          [x + inset, y + inset],
          [x + cw - inset, y + inset],
          [x + inset, y + rh - inset],
          [x + cw - inset, y + rh - inset],
        ];
        for (const [rx, ry] of rivets) {
          ctx.fillStyle = shadeHex(style.detailColor, -25, 0.6);
          ctx.beginPath();
          ctx.arc(rx + 1, ry + 1, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(245,250,255,0.68)';
          ctx.beginPath();
          ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Panel seam grooves
    ctx.strokeStyle = shadeHex(style.detailColor, -25, 0.72);
    ctx.lineWidth = 3.5;
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cw, 0);
      ctx.lineTo(c * cw, TEX_SIZE);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * rh);
      ctx.lineTo(TEX_SIZE, r * rh);
      ctx.stroke();
    }

    if (p.includes('circuit') || p.includes('quantum')) {
      // Crisp geometric circuit traces & terminal pads
      ctx.strokeStyle = mixHex(style.accentColor, '#4de2ff', 0.45, 0.55);
      ctx.lineWidth = 2.5;
      const step = TEX_SIZE / 8;
      for (let i = 0; i < 14; i++) {
        const sx = Math.floor(rng() * 8) * step + step * 0.5;
        const sy = Math.floor(rng() * 8) * step + step * 0.5;
        const lenX = (Math.floor(rng() * 3) - 1) * step;
        const lenY = (Math.floor(rng() * 3) - 1) * step;
        const mx = sx + lenX;
        const my = sy;
        const ex = mx;
        const ey = sy + lenY;
        drawWrappedLine(ctx, sx, sy, mx, my);
        drawWrappedLine(ctx, mx, my, ex, ey);
        drawWrappedCircle(ctx, sx, sy, 4.2, 'rgba(255,255,255,0.75)', shadeHex(style.detailColor, -10), 1.5);
        drawWrappedCircle(ctx, ex, ey, 3.6, mixHex(style.accentColor, '#38bdf8', 0.55));
      }
    } else if (p.includes('carrier')) {
      // Subtle sunlit flight-deck painted lane dashes
      ctx.fillStyle = 'rgba(255, 240, 175, 0.45)';
      ctx.fillRect(TEX_SIZE * 0.5 - 6, 24, 12, 92);
      ctx.fillRect(TEX_SIZE * 0.5 - 6, 168, 12, 92);
      ctx.fillRect(TEX_SIZE * 0.5 - 6, 312, 12, 92);
    }
  }

  drawTiledSpeckle(ctx, rng, 650, 'rgba(255,255,255,0.16)', 'rgba(40,48,58,0.16)', 1.8);
}

function drawOrganicEarthGround(
  ctx: CanvasRenderingContext2D,
  style: GroundStyle3D,
  rng: () => number,
): void {
  const p = style.pattern.toLowerCase();
  const [br, bg, bb] = parseHexRgb(style.baseColor);
  const [ar, ag, ab] = parseHexRgb(style.accentColor);

  // Seamless periodic multi-octave organic soil/turf base
  const imgData = ctx.createImageData(TEX_SIZE, TEX_SIZE);
  const data = imgData.data;
  const phaseA = rng() * Math.PI * 2;
  const phaseB = rng() * Math.PI * 2;

  for (let y = 0; y < TEX_SIZE; y++) {
    const ny = (y / TEX_SIZE) * Math.PI * 2;
    for (let x = 0; x < TEX_SIZE; x++) {
      const nx = (x / TEX_SIZE) * Math.PI * 2;
      const n1 = Math.sin(nx * 2 + phaseA) * Math.cos(ny * 2 + phaseB);
      const n2 = Math.sin(nx * 4 - ny * 3 + phaseB) * 0.5;
      const n3 = Math.cos(nx * 7 + ny * 6 + phaseA) * 0.25;
      const t = Math.max(0, Math.min(1, 0.5 + (n1 + n2 + n3) * 0.28));
      const grain = (rng() - 0.5) * 16;
      const idx = (y * TEX_SIZE + x) * 4;
      data[idx] = Math.max(0, Math.min(255, br * (1 - t * 0.65) + ar * (t * 0.65) + grain));
      data[idx + 1] = Math.max(0, Math.min(255, bg * (1 - t * 0.65) + ag * (t * 0.65) + grain));
      data[idx + 2] = Math.max(0, Math.min(255, bb * (1 - t * 0.65) + ab * (t * 0.65) + grain));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  if (p.includes('pine') || p.includes('bamboo') || p.includes('grass') || p.includes('savanna')) {
    // Organic fine blades / needles / bamboo stalks scattered seamlessly
    const bladeCount = p.includes('pine') ? 950 : 750;
    for (let i = 0; i < bladeCount; i++) {
      const x = rng() * TEX_SIZE;
      const y = rng() * TEX_SIZE;
      const len = p.includes('bamboo') ? 10 + rng() * 14 : 6 + rng() * 9;
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle =
        rng() > 0.45
          ? shadeHex(style.accentColor, 18, 0.46)
          : shadeHex(style.detailColor, -8, 0.42);
      ctx.lineWidth = p.includes('bamboo') ? 2.1 : 1.4;
      drawWrappedLine(ctx, x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    }
  } else if (p.includes('autumn') || p.includes('leaf') || p.includes('leaves')) {
    // Warm sunlit fallen autumn leaves scattered seamlessly
    const leafColors = [
      mixHex(style.baseColor, '#d97724', 0.45, 0.65),
      mixHex(style.accentColor, '#e6a832', 0.5, 0.65),
      mixHex(style.detailColor, '#b84a28', 0.45, 0.55),
    ];
    for (let i = 0; i < 240; i++) {
      const x = rng() * TEX_SIZE;
      const y = rng() * TEX_SIZE;
      const r = 3.5 + rng() * 5.2;
      drawWrappedCircle(ctx, x, y, r, leafColors[i % leafColors.length]);
    }
  } else if (p.includes('laterite') || p.includes('volcanic') || p.includes('mud') || p.includes('trench')) {
    // Cracked packed earth / volcanic crust fissures & pebbles
    ctx.strokeStyle = shadeHex(style.detailColor, -28, 0.44);
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 22; i++) {
      let cx = rng() * TEX_SIZE;
      let cy = rng() * TEX_SIZE;
      let ang = rng() * Math.PI * 2;
      for (let s = 0; s < 3; s++) {
        const len = 18 + rng() * 28;
        const nx = cx + Math.cos(ang) * len;
        const ny = cy + Math.sin(ang) * len;
        drawWrappedLine(ctx, cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        ang += (rng() - 0.5) * 1.1;
      }
    }
    for (let i = 0; i < 90; i++) {
      drawWrappedCircle(
        ctx,
        rng() * TEX_SIZE,
        rng() * TEX_SIZE,
        2 + rng() * 4.5,
        shadeHex(style.detailColor, (rng() - 0.5) * 28, 0.42),
      );
    }
  } else {
    // Soft mossy patches & sunlit soil tufts
    for (let i = 0; i < 65; i++) {
      drawWrappedCircle(
        ctx,
        rng() * TEX_SIZE,
        rng() * TEX_SIZE,
        8 + rng() * 18,
        rng() > 0.5
          ? shadeHex(style.accentColor, 14, 0.24)
          : shadeHex(style.detailColor, 6, 0.18),
      );
    }
  }

  drawTiledSpeckle(ctx, rng, 1500, 'rgba(255,252,238,0.18)', shadeHex(style.detailColor, -24, 0.2), 2.3);
}

function drawStonePaversGround(
  ctx: CanvasRenderingContext2D,
  style: GroundStyle3D,
  rng: () => number,
): void {
  const p = style.pattern.toLowerCase();

  ctx.fillStyle = style.detailColor;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  if (p.includes('hex')) {
    // Seamless interlocking hexagonal stone cobbles
    const cols = 8;
    const rows = 8;
    const dx = TEX_SIZE / cols;
    const dy = TEX_SIZE / rows;
    const rx = dx * 0.54;
    const ry = dy * 0.62;

    for (let r = -1; r <= rows + 1; r++) {
      const shiftX = (Math.abs(r) % 2) * (dx * 0.5);
      for (let c = -1; c <= cols + 1; c++) {
        const cx = c * dx + shiftX;
        const cy = r * dy;
        const tone = (rng() - 0.5) * 18;
        ctx.fillStyle = rng() > 0.45 ? shadeHex(style.baseColor, tone) : shadeHex(style.accentColor, tone);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
          const vx = cx + Math.cos(a) * rx * 0.92;
          const vy = cy + Math.sin(a) * ry * 0.92;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,252,240,0.34)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  } else if (p.includes('marble') || p.includes('jade')) {
    // Polished marble / emerald jade checker flagstones with mineral veining
    const count = p.includes('checker') ? 8 : 4;
    const step = TEX_SIZE / count;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        const x = c * step;
        const y = r * step;
        const alt = (r + c) % 2 === 0;
        const tone = (rng() - 0.5) * 12;
        ctx.fillStyle = alt ? shadeHex(style.baseColor, tone) : shadeHex(style.accentColor, tone);
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);

        ctx.strokeStyle = 'rgba(255,255,255,0.38)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 5, step - 10, step - 10);
      }
    }

    // Delicate diagonal marble veins
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 16; i++) {
      let cx = rng() * TEX_SIZE;
      let cy = rng() * TEX_SIZE;
      let ang = 0.65 + (rng() - 0.5) * 0.5;
      for (let s = 0; s < 5; s++) {
        const len = 24 + rng() * 28;
        const nx = cx + Math.cos(ang) * len;
        const ny = cy + Math.sin(ang) * len;
        drawWrappedLine(ctx, cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        ang += (rng() - 0.5) * 0.6;
      }
    }
  } else if (p.includes('herringbone')) {
    // Classic interlocking herringbone brick pavers
    const unit = 32;
    const cols = TEX_SIZE / unit;
    for (let r = -2; r < cols + 2; r++) {
      for (let c = -2; c < cols + 2; c++) {
        const x = c * unit;
        const y = r * unit;
        const horiz = (r + c) % 2 === 0;
        const tone = (rng() - 0.5) * 18;
        ctx.fillStyle = rng() > 0.4 ? shadeHex(style.baseColor, tone) : shadeHex(style.accentColor, tone);
        const w = horiz ? unit * 2 - 3 : unit - 3;
        const h = horiz ? unit - 3 : unit * 2 - 3;
        ctx.fillRect(x + 1.5, y + 1.5, w, h);
        ctx.fillStyle = 'rgba(255,250,238,0.24)';
        ctx.fillRect(x + 1.5, y + 1.5, w, 3);
      }
    }
  } else if (p.includes('pebble') || p.includes('shingle') || p.includes('gravel') || p.includes('cobblestone')) {
    // Packed rounded cobblestones / river pebbles
    ctx.fillStyle = shadeHex(style.detailColor, 18);
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    const count = p.includes('cobblestone') ? 160 : 280;
    for (let i = 0; i < count; i++) {
      const x = rng() * TEX_SIZE;
      const y = rng() * TEX_SIZE;
      const r = p.includes('cobblestone') ? 12 + rng() * 10 : 6 + rng() * 8;
      const tone = (rng() - 0.5) * 26;
      const fill = rng() > 0.45 ? shadeHex(style.baseColor, tone) : shadeHex(style.accentColor, tone);
      drawWrappedCircle(ctx, x, y, r, fill, shadeHex(style.detailColor, -18, 0.55), 1.6);
      drawWrappedCircle(ctx, x - r * 0.25, y - r * 0.25, r * 0.36, 'rgba(255,255,248,0.22)');
    }
  } else if (p.includes('temple')) {
    // Carved ancient temple stone slabs with inlaid fret borders
    const slabs = 4;
    const step = TEX_SIZE / slabs;
    for (let r = 0; r < slabs; r++) {
      for (let c = 0; c < slabs; c++) {
        const x = c * step;
        const y = r * step;
        const tone = (rng() - 0.5) * 14;
        ctx.fillStyle = shadeHex(style.baseColor, tone);
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        ctx.strokeStyle = shadeHex(style.detailColor, 6, 0.55);
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 10, y + 10, step - 20, step - 20);
        ctx.strokeStyle = 'rgba(255,250,235,0.34)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 18, y + 18, step - 36, step - 36);
      }
    }
  } else {
    // Beveled running-bond stone flagstones (venetian / ashlar / slate / granite / great_wall / classic)
    const isVenetian = p.includes('venetian') || p.includes('classic');
    const rows = isVenetian ? 8 : 6 + (Math.floor(rng() * 2) * 2);
    const cols = isVenetian ? 8 : 4;
    const rowH = TEX_SIZE / rows;
    const colW = TEX_SIZE / cols;

    for (let r = 0; r < rows; r++) {
      const offsetX = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * colW + offsetX;
        const y = r * rowH;
        const tone = (rng() - 0.5) * 20;
        ctx.fillStyle =
          rng() > 0.38 ? shadeHex(style.baseColor, tone) : shadeHex(style.accentColor, tone);
        ctx.fillRect(x + 2.5, y + 2.5, colW - 5, rowH - 5);

        // Sunlit top-left chamfer
        ctx.fillStyle = 'rgba(255,253,242,0.26)';
        ctx.fillRect(x + 2.5, y + 2.5, colW - 5, 3);
        ctx.fillRect(x + 2.5, y + 2.5, 3, rowH - 5);

        // Shadowed bottom-right lip
        ctx.fillStyle = 'rgba(65,58,46,0.22)';
        ctx.fillRect(x + 2.5, y + rowH - 5.5, colW - 5, 3);
        ctx.fillRect(x + colW - 5.5, y + 2.5, 3, rowH - 5);
      }
    }
  }

  drawTiledSpeckle(ctx, rng, 1550, 'rgba(255,253,244,0.18)', 'rgba(65,58,46,0.15)', 2.2);
}

function drawTacticalConcreteGround(
  ctx: CanvasRenderingContext2D,
  style: GroundStyle3D,
  rng: () => number,
): void {
  const p = style.pattern.toLowerCase();
  const isRunway = p.includes('runway') || p.includes('highway') || p.includes('sniper');
  const cols = isRunway ? 2 : 4;
  const rows = 4;
  const stepX = TEX_SIZE / cols;
  const stepY = TEX_SIZE / rows;

  for (let sy = 0; sy < rows; sy++) {
    for (let sx = 0; sx < cols; sx++) {
      const delta = (rng() - 0.5) * 14;
      ctx.fillStyle = rng() > 0.25 ? shadeHex(style.baseColor, delta) : shadeHex(style.accentColor, delta);
      ctx.fillRect(sx * stepX, sy * stepY, stepX, stepY);

      ctx.strokeStyle = 'rgba(255,255,255,0.20)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx * stepX + 2, sy * stepY + 2, stepX - 4, stepY - 4);
    }
  }

  // Expansion joint grooves
  ctx.strokeStyle = style.detailColor;
  ctx.lineWidth = 3;
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * stepX, 0);
    ctx.lineTo(c * stepX, TEX_SIZE);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * stepY);
    ctx.lineTo(TEX_SIZE, r * stepY);
    ctx.stroke();
  }

  if (isRunway) {
    // Crisp tactical lane dashes
    ctx.fillStyle = 'rgba(255, 246, 200, 0.42)';
    for (let r = 0; r < 4; r++) {
      ctx.fillRect(TEX_SIZE * 0.5 - 5, r * stepY + 22, 10, stepY - 44);
    }
  } else {
    // Subtle corner stencil ticks
    ctx.fillStyle = shadeHex(style.detailColor, -10, 0.34);
    for (let sy = 0; sy < rows; sy++) {
      for (let sx = 0; sx < cols; sx++) {
        const cx = sx * stepX + 12;
        const cy = sy * stepY + 12;
        ctx.fillRect(cx, cy, 9, 2);
        ctx.fillRect(cx, cy, 2, 9);
      }
    }
  }

  drawTiledSpeckle(ctx, rng, 1750, 'rgba(255,252,242,0.16)', 'rgba(80,74,62,0.14)', 2.2);
}

let cachedGroundKey: string | null = null;
let cachedGroundTexture: THREE.CanvasTexture | null = null;

/**
 * Disposes the currently cached stage ground texture to free GPU memory on teardown.
 */
export function disposeGroundTextureCache(): void {
  if (cachedGroundTexture) {
    cachedGroundTexture.dispose();
    cachedGroundTexture = null;
    cachedGroundKey = null;
  }
}

/**
 * Generates (or returns cached) seamless 512x512 procedural daylight ground texture
 * for ANY of the 51 unique GroundStyle3D themes. Automatically disposes the previous
 * stage's ground texture on stage switch so GPU memory never leaks.
 */
export function createGroundTexture(
  style: GroundStyle3D,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const key = `${style.id}|${style.pattern}|${style.baseColor}|${style.accentColor}|${style.detailColor}|${style.seed ?? 0}`;
  if (cachedGroundTexture && cachedGroundKey === key) {
    return cachedGroundTexture;
  }

  if (cachedGroundTexture) {
    cachedGroundTexture.dispose();
    cachedGroundTexture = null;
    cachedGroundKey = null;
  }

  const [canvas, ctx] = createCanvas();
  const baseSeed = style.seed !== undefined ? style.seed : hashString(style.pattern);
  const combinedSeed = (baseSeed ^ hashString(`${style.id}:${style.pattern}`)) >>> 0;
  const rng = mulberry32(combinedSeed);

  ctx.fillStyle = style.baseColor;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  const family = classifyGroundFamily(style.pattern);
  switch (family) {
    case 'snow':
      drawFrostSnowGround(ctx, style, rng);
      break;
    case 'sand':
      drawDesertSandGround(ctx, style, rng);
      break;
    case 'metal':
      drawMetalDeckGround(ctx, style, rng);
      break;
    case 'organic':
      drawOrganicEarthGround(ctx, style, rng);
      break;
    case 'stone':
      drawStonePaversGround(ctx, style, rng);
      break;
    case 'concrete':
    default:
      drawTacticalConcreteGround(ctx, style, rng);
      break;
  }

  const tex = finalizeTexture(canvas, maxAnisotropy, 1, 1);
  cachedGroundKey = key;
  cachedGroundTexture = tex;
  return tex;
}

function createBrickTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas();
  const rng = mulberry32(4201);

  // Warm light mortar backdrop
  ctx.fillStyle = '#ddd0bc';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  const rows = 8;
  const cols = 4;
  const rowH = TEX_SIZE / rows;
  const colW = TEX_SIZE / cols;
  const mortar = 5;

  const palette = ['#c95338', '#ba482f', '#d56043', '#ae402a', '#c44f35'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const base = palette[Math.floor(rng() * palette.length)];
      const shade = (rng() - 0.5) * 18;
      ctx.fillStyle = shadeHex(base, shade);
      ctx.fillRect(x + mortar, y + mortar, colW - mortar * 2, rowH - mortar * 2);

      // Top sunlight highlight edge
      ctx.fillStyle = 'rgba(255, 224, 196, 0.26)';
      ctx.fillRect(x + mortar, y + mortar, colW - mortar * 2, 4);

      // Bottom shadow lip
      ctx.fillStyle = 'rgba(72, 22, 12, 0.28)';
      ctx.fillRect(x + mortar, y + rowH - mortar - 4, colW - mortar * 2, 4);
    }
  }

  drawTiledSpeckle(ctx, rng, 2000, 'rgba(255,220,190,0.14)', 'rgba(65,20,10,0.16)', 2.2);
  return finalizeTexture(canvas, maxAnisotropy);
}

function createReinforcedBrickTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas();
  const rng = mulberry32(8812);

  // Dark concrete mortar joints
  ctx.fillStyle = '#545b63';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  const rows = 6;
  const cols = 3;
  const rowH = TEX_SIZE / rows;
  const colW = TEX_SIZE / cols;
  const mortar = 5;

  const palette = ['#8f969e', '#828a92', '#9aa1a8', '#79818a'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const base = palette[Math.floor(rng() * palette.length)];
      const shade = (rng() - 0.5) * 14;
      ctx.fillStyle = shadeHex(base, shade);
      ctx.fillRect(x + mortar, y + mortar, colW - mortar * 2, rowH - mortar * 2);

      // Crisp reinforced concrete bevel
      ctx.fillStyle = 'rgba(240, 246, 255, 0.24)';
      ctx.fillRect(x + mortar, y + mortar, colW - mortar * 2, 4);
      ctx.fillRect(x + mortar, y + mortar, 4, rowH - mortar * 2);

      ctx.fillStyle = 'rgba(40, 45, 52, 0.30)';
      ctx.fillRect(x + mortar, y + rowH - mortar - 4, colW - mortar * 2, 4);

      // Corner reinforcement tie-rod indents
      ctx.fillStyle = 'rgba(46, 52, 60, 0.55)';
      ctx.beginPath();
      ctx.arc(x + mortar + 12, y + mortar + 12, 3.2, 0, Math.PI * 2);
      ctx.arc(x + colW - mortar - 12, y + rowH - mortar - 12, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawTiledSpeckle(ctx, rng, 1900, 'rgba(245,250,255,0.14)', 'rgba(35,40,46,0.18)', 2.4);
  return finalizeTexture(canvas, maxAnisotropy);
}

function createSteelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas();
  const rng = mulberry32(9903);

  // Brushed bright armor steel base
  const grad = ctx.createLinearGradient(0, 0, TEX_SIZE, TEX_SIZE);
  grad.addColorStop(0, '#b7c2ce');
  grad.addColorStop(0.5, '#99a5b3');
  grad.addColorStop(1, '#b2bdc9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Horizontal brushed metallic micro-streaks
  for (let i = 0; i < 650; i++) {
    const y = rng() * TEX_SIZE;
    const h = 1 + rng() * 2;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.11)' : 'rgba(50,62,76,0.10)';
    ctx.fillRect(0, y, TEX_SIZE, h);
  }

  // 2x2 armored plate panel seams
  const half = TEX_SIZE / 2;
  ctx.strokeStyle = 'rgba(45, 54, 66, 0.65)';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, TEX_SIZE - 6, TEX_SIZE - 6);
  ctx.beginPath();
  ctx.moveTo(half, 0);
  ctx.lineTo(half, TEX_SIZE);
  ctx.moveTo(0, half);
  ctx.lineTo(TEX_SIZE, half);
  ctx.stroke();

  // Inner metallic specular bevels
  ctx.strokeStyle = 'rgba(240, 248, 255, 0.45)';
  ctx.lineWidth = 3;
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      ctx.strokeRect(px * half + 10, py * half + 10, half - 20, half - 20);
    }
  }

  // Crisp 3D shaded rivets on each panel corner
  const rivetInset = 28;
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const bx = px * half;
      const by = py * half;
      const pts = [
        [bx + rivetInset, by + rivetInset],
        [bx + half - rivetInset, by + rivetInset],
        [bx + rivetInset, by + half - rivetInset],
        [bx + half - rivetInset, by + half - rivetInset],
      ];
      for (const [rx, ry] of pts) {
        ctx.fillStyle = 'rgba(38, 46, 56, 0.65)';
        ctx.beginPath();
        ctx.arc(rx + 2, ry + 2, 7.5, 0, Math.PI * 2);
        ctx.fill();

        const rg = ctx.createRadialGradient(rx - 2, ry - 2, 1, rx, ry, 7.5);
        rg.addColorStop(0, '#eef5fc');
        rg.addColorStop(0.6, '#9aa6b4');
        rg.addColorStop(1, '#5d6978');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(rx, ry, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return finalizeTexture(canvas, maxAnisotropy);
}

function createEnergyWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas();
  const rng = mulberry32(7731);

  const bg = ctx.createLinearGradient(0, 0, TEX_SIZE, TEX_SIZE);
  bg.addColorStop(0, '#4f6cf7');
  bg.addColorStop(0.5, '#7e63ff');
  bg.addColorStop(1, '#5882ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Geometric crystal facets
  const cols = 4;
  const rows = 4;
  const cw = TEX_SIZE / cols;
  const ch = TEX_SIZE / rows;
  const colors = [
    'rgba(155, 190, 255, 0.38)',
    'rgba(110, 92, 245, 0.38)',
    'rgba(205, 224, 255, 0.30)',
    'rgba(82, 120, 255, 0.36)',
  ];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = c * cw;
      const y0 = r * ch;
      const xm = x0 + cw * 0.5;
      const ym = y0 + ch * 0.5;

      const tris: [number, number][][] = [
        [[x0, y0], [x0 + cw, y0], [xm, ym]],
        [[x0 + cw, y0], [x0 + cw, y0 + ch], [xm, ym]],
        [[x0 + cw, y0 + ch], [x0, y0 + ch], [xm, ym]],
        [[x0, y0 + ch], [x0, y0], [xm, ym]],
      ];

      for (const tri of tris) {
        ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
        ctx.beginPath();
        ctx.moveTo(tri[0][0], tri[0][1]);
        ctx.lineTo(tri[1][0], tri[1][1]);
        ctx.lineTo(tri[2][0], tri[2][1]);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(225, 242, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  // Luminous vertical crystal energy veins
  for (let i = 0; i < 6; i++) {
    const x = (i + 0.5) * (TEX_SIZE / 6);
    const vg = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    vg.addColorStop(0, 'rgba(180,220,255,0)');
    vg.addColorStop(0.5, 'rgba(230,245,255,0.45)');
    vg.addColorStop(1, 'rgba(180,220,255,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(x - 14, 0, 28, TEX_SIZE);
  }

  return finalizeTexture(canvas, maxAnisotropy);
}

function createRiverTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas();
  const imgData = ctx.createImageData(TEX_SIZE, TEX_SIZE);
  const data = imgData.data;

  // Seamless periodic multi-wave azure water & bright daylight caustics
  for (let y = 0; y < TEX_SIZE; y++) {
    const ny = (y / TEX_SIZE) * Math.PI * 2;
    for (let x = 0; x < TEX_SIZE; x++) {
      const nx = (x / TEX_SIZE) * Math.PI * 2;

      const w1 = Math.sin(nx * 3 + ny * 2);
      const w2 = Math.cos(nx * 4 - ny * 5 + Math.sin(nx * 2) * 0.8);
      const w3 = Math.sin(nx * 7 + ny * 6);
      const wave = (w1 * 0.45 + w2 * 0.35 + w3 * 0.2) * 0.5 + 0.5;

      // Crisp bright caustic ridges
      const caustic = Math.pow(Math.max(0, 1 - Math.abs(w1 + w2 * 0.7)), 4.5);

      const r = 34 + wave * 42 + caustic * 135;
      const g = 148 + wave * 54 + caustic * 85;
      const b = 216 + wave * 30 + caustic * 36;

      const idx = (y * TEX_SIZE + x) * 4;
      data[idx] = Math.min(255, Math.round(r));
      data[idx + 1] = Math.min(255, Math.round(g));
      data[idx + 2] = Math.min(255, Math.round(b));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  return finalizeTexture(canvas, maxAnisotropy);
}

function createSnowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas();
  const rng = mulberry32(5519);

  // Clean sunlit alpine snow base with subtle cool-sky shadow drifts
  const imgData = ctx.createImageData(TEX_SIZE, TEX_SIZE);
  const data = imgData.data;

  for (let y = 0; y < TEX_SIZE; y++) {
    const ny = (y / TEX_SIZE) * Math.PI * 2;
    for (let x = 0; x < TEX_SIZE; x++) {
      const nx = (x / TEX_SIZE) * Math.PI * 2;
      const drift =
        0.5 +
        0.3 * Math.sin(nx * 2 + Math.cos(ny * 2) * 0.9) +
        0.2 * Math.cos(ny * 3 - nx);
      const idx = (y * TEX_SIZE + x) * 4;
      data[idx] = Math.round(233 + drift * 20);
      data[idx + 1] = Math.round(242 + drift * 12);
      data[idx + 2] = Math.round(250 + drift * 5);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Crisp micro ice sparkle flecks
  for (let i = 0; i < 650; i++) {
    const x = rng() * TEX_SIZE;
    const y = rng() * TEX_SIZE;
    ctx.fillStyle = rng() > 0.35 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(182, 224, 255, 0.72)';
    const s = 1 + rng() * 2.1;
    ctx.fillRect(x, y, s, s);
  }

  return finalizeTexture(canvas, maxAnisotropy);
}

export function createTerrainTextures(maxAnisotropy: number): TerrainTextureSet {
  const brick = createBrickTexture(maxAnisotropy);
  const reinforcedBrick = createReinforcedBrickTexture(maxAnisotropy);
  const steel = createSteelTexture(maxAnisotropy);
  const energyWall = createEnergyWallTexture(maxAnisotropy);
  const river = createRiverTexture(maxAnisotropy);
  const snow = createSnowTexture(maxAnisotropy);

  return {
    brick,
    reinforcedBrick,
    steel,
    energyWall,
    river,
    snow,
    dispose() {
      brick.dispose();
      reinforcedBrick.dispose();
      steel.dispose();
      energyWall.dispose();
      river.dispose();
      snow.dispose();
    },
  };
}
