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
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a < 1 ? `rgba(${cr},${cg},${cb},${a})` : `rgb(${cr},${cg},${cb})`;
}

function shadeHex(hex: string, delta: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return rgbStr(r + delta, g + delta, b + delta);
}

/**
 * Generates a seamless 512x512 procedural ground texture tailored to the stage's GroundStyle3D.
 */
export function createGroundTexture(
  style: GroundStyle3D,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas();
  const rng = mulberry32(
    style.pattern.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 1337),
  );

  ctx.fillStyle = style.baseColor;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  switch (style.pattern) {
    case 'training_concrete': {
      // Crisp 4x4 poured concrete slabs with expansion joints & subtle trowel grain
      const slabs = 4;
      const step = TEX_SIZE / slabs;
      for (let sy = 0; sy < slabs; sy++) {
        for (let sx = 0; sx < slabs; sx++) {
          const delta = (rng() - 0.5) * 14;
          ctx.fillStyle = shadeHex(style.baseColor, delta);
          ctx.fillRect(sx * step, sy * step, step, step);

          // Subtle bevel highlight inside slab
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx * step + 2, sy * step + 2, step - 4, step - 4);
        }
      }

      // Expansion joint grooves
      ctx.strokeStyle = style.detailColor;
      ctx.lineWidth = 3;
      for (let i = 0; i <= slabs; i++) {
        const p = i * step;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, TEX_SIZE);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(TEX_SIZE, p);
        ctx.stroke();
      }

      // Subtle concrete aggregate & stencil alignment ticks
      drawTiledSpeckle(ctx, rng, 1800, 'rgba(255,252,242,0.14)', 'rgba(85,78,65,0.12)', 2.2);
      ctx.fillStyle = 'rgba(130, 120, 100, 0.28)';
      for (let i = 0; i < slabs; i++) {
        for (let j = 0; j < slabs; j++) {
          const cx = i * step + 12;
          const cy = j * step + 12;
          ctx.fillRect(cx, cy, 8, 2);
          ctx.fillRect(cx, cy, 2, 8);
        }
      }
      break;
    }

    case 'fortress_slate': {
      // Running-bond fortified slate blocks with crisp chamfered seams
      const rows = 8;
      const cols = 4;
      const rowH = TEX_SIZE / rows;
      const colW = TEX_SIZE / cols;

      for (let r = 0; r < rows; r++) {
        const offsetX = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * colW + offsetX;
          const y = r * rowH;
          const tone = (rng() - 0.5) * 18;
          ctx.fillStyle = rng() > 0.35 ? shadeHex(style.baseColor, tone) : shadeHex(style.accentColor, tone);
          ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

          // Top-left sunlit stone chamfer
          ctx.fillStyle = 'rgba(255,252,240,0.20)';
          ctx.fillRect(x + 2, y + 2, colW - 4, 3);
          ctx.fillRect(x + 2, y + 2, 3, rowH - 4);

          // Bottom-right shadowed edge
          ctx.fillStyle = 'rgba(65,58,46,0.22)';
          ctx.fillRect(x + 2, y + rowH - 5, colW - 4, 3);
          ctx.fillRect(x + colW - 5, y + 2, 3, rowH - 4);
        }
      }

      // Mortar lines
      ctx.fillStyle = style.detailColor;
      for (let r = 0; r < rows; r++) {
        ctx.fillRect(0, r * rowH - 1.5, TEX_SIZE, 3);
      }

      drawTiledSpeckle(ctx, rng, 1500, 'rgba(255,255,255,0.12)', 'rgba(60,54,44,0.14)', 2.4);
      break;
    }

    case 'venetian_stone': {
      // Sun-washed Mediterranean limestone flagstones in warm alternating blocks
      const rows = 8;
      const cols = 8;
      const tileW = TEX_SIZE / cols;
      const tileH = TEX_SIZE / rows;

      ctx.fillStyle = style.detailColor;
      ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

      for (let r = 0; r < rows; r++) {
        const shift = (r % 2) * (tileW * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * tileW + shift;
          const y = r * tileH;
          const delta = (rng() - 0.5) * 20;
          const pick = rng();
          ctx.fillStyle =
            pick > 0.65
              ? shadeHex(style.accentColor, delta)
              : shadeHex(style.baseColor, delta);
          ctx.fillRect(x + 2.5, y + 2.5, tileW - 5, tileH - 5);

          // Sun-bleached rim
          ctx.strokeStyle = 'rgba(255,253,245,0.34)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 4, y + 4, tileW - 8, tileH - 8);
        }
      }

      drawTiledSpeckle(ctx, rng, 1600, 'rgba(255,252,240,0.2)', 'rgba(115,102,78,0.12)', 2.0);
      break;
    }

    case 'desert_sand': {
      // Warm sunlit wind-rippled desert sand with subtle sandstone grit
      const [br, bg, bb] = parseHexRgb(style.baseColor);
      const [ar, ag, ab] = parseHexRgb(style.accentColor);
      const imgData = ctx.createImageData(TEX_SIZE, TEX_SIZE);
      const data = imgData.data;

      for (let y = 0; y < TEX_SIZE; y++) {
        const ny = (y / TEX_SIZE) * Math.PI * 2;
        for (let x = 0; x < TEX_SIZE; x++) {
          const nx = (x / TEX_SIZE) * Math.PI * 2;
          const ripple =
            0.5 +
            0.35 * Math.sin(ny * 8 + Math.sin(nx * 2) * 1.1) +
            0.15 * Math.sin(ny * 16 - nx * 2);
          const grain = (rng() - 0.5) * 14;
          const idx = (y * TEX_SIZE + x) * 4;
          data[idx] = Math.max(0, Math.min(255, br * (1 - ripple * 0.45) + ar * (ripple * 0.45) + grain));
          data[idx + 1] = Math.max(0, Math.min(255, bg * (1 - ripple * 0.45) + ag * (ripple * 0.45) + grain));
          data[idx + 2] = Math.max(0, Math.min(255, bb * (1 - ripple * 0.45) + ab * (ripple * 0.45) + grain));
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      drawTiledSpeckle(ctx, rng, 700, 'rgba(255,250,235,0.25)', 'rgba(135,105,68,0.2)', 2.5);
      break;
    }
  }

  return finalizeTexture(canvas, maxAnisotropy, 1, 1);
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
