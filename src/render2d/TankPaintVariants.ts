export type EnemyTankAssetKey =
  | 'tank_enemy_standard'
  | 'tank_enemy_rapid'
  | 'tank_enemy_assault'
  | 'tank_enemy_flame'
  | 'tank_enemy_demo'
  | 'tank_enemy_ap'
  | 'tank_enemy_mine';

export const ENEMY_COLOR_VARIANT_COUNT = 6;

export type TankPaintVariantIndex = 1 | 2 | 3 | 4 | 5;

export const ENEMY_TANK_KEYS = new Set<string>([
  'tank_enemy_standard',
  'tank_enemy_rapid',
  'tank_enemy_assault',
  'tank_enemy_flame',
  'tank_enemy_demo',
  'tank_enemy_ap',
  'tank_enemy_mine',
]);

interface FactoryPaintSpec {
  readonly name: string;
  readonly hue: number;
  readonly coloredSat: number;
  readonly neutralSat: number;
  readonly lumScale: number;
  readonly lumLift: number;
  readonly neutralLumScale: number;
  readonly neutralLumLift: number;
}

/**
 * Curated 5-paint factory recolor schemes (variant 0 is the original HD sprite).
 * Designed for instant, unmistakable readability at 32x32px while preserving
 * 3D metallic bevels, dark outlines, rubber treads, and bright specular glints.
 */
const FACTORY_PAINT_SPECS: Record<TankPaintVariantIndex, FactoryPaintSpec> = {
  // 1: Crimson Red / 猩红涂装
  1: {
    name: 'Crimson Red',
    hue: 4,
    coloredSat: 0.68,
    neutralSat: 0.56,
    lumScale: 1.0,
    lumLift: 0.015,
    neutralLumScale: 1.14,
    neutralLumLift: 0.045,
  },
  // 2: Jungle Emerald Green / 丛林绿涂装
  2: {
    name: 'Jungle Emerald Green',
    hue: 130,
    coloredSat: 0.58,
    neutralSat: 0.52,
    lumScale: 0.98,
    lumLift: 0.015,
    neutralLumScale: 1.12,
    neutralLumLift: 0.04,
  },
  // 3: Cobalt Navy Blue / 海军蓝涂装
  3: {
    name: 'Cobalt Navy Blue',
    hue: 214,
    coloredSat: 0.66,
    neutralSat: 0.56,
    lumScale: 1.06,
    lumLift: 0.035,
    neutralLumScale: 1.2,
    neutralLumLift: 0.06,
  },
  // 4: Imperial Purple / 皇家紫涂装
  4: {
    name: 'Imperial Purple',
    hue: 280,
    coloredSat: 0.62,
    neutralSat: 0.54,
    lumScale: 1.06,
    lumLift: 0.035,
    neutralLumScale: 1.2,
    neutralLumLift: 0.06,
  },
  // 5: Desert Gold / 沙漠金涂装
  5: {
    name: 'Desert Gold',
    hue: 42,
    coloredSat: 0.68,
    neutralSat: 0.58,
    lumScale: 1.1,
    lumLift: 0.045,
    neutralLumScale: 1.26,
    neutralLumLift: 0.075,
  },
};

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hh = (((h % 360) + 360) % 360) / 360;
  if (s <= 0) {
    const v = Math.round(Math.max(0, Math.min(1, l)) * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(Math.max(0, Math.min(1, hue2rgb(hh + 1 / 3))) * 255),
    Math.round(Math.max(0, Math.min(1, hue2rgb(hh))) * 255),
    Math.round(Math.max(0, Math.min(1, hue2rgb(hh - 1 / 3))) * 255),
  ];
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function applyColoredPaint(
  sat: number,
  lum: number,
  spec: FactoryPaintSpec,
  satFloor: number,
  hueOverride?: number,
  lumScaleMul = 1,
): [number, number, number] {
  const weight = clamp((sat - satFloor) / 0.16, 0, 1);
  const highlightAtten = 1 - 0.35 * smoothstep(0.72, 0.88, lum);
  const targetSat = clamp(spec.coloredSat * (0.82 + 0.28 * sat) * highlightAtten, 0.44, 0.84);
  const ns = sat + (targetSat - sat) * weight;
  const nl = clamp(
    lum * (1 + (spec.lumScale * lumScaleMul - 1) * weight) + spec.lumLift * weight,
    0.14,
    0.87,
  );
  return [hueOverride ?? spec.hue, ns, nl];
}

function applyNeutralPaint(
  lum: number,
  spec: FactoryPaintSpec,
  satMul = 1,
  lumLiftMul = 1,
): [number, number, number] {
  const lowFade = smoothstep(0.14, 0.2, lum);
  const highFade = smoothstep(0.88, 0.78, lum);
  const fade = lowFade * highFade;
  const ns = clamp(spec.neutralSat * satMul * fade, 0, 0.72);
  const nl = clamp(
    lum * (1 + (spec.neutralLumScale - 1) * fade) + spec.neutralLumLift * lumLiftMul * fade,
    0.14,
    0.87,
  );
  return [spec.hue, ns, nl];
}

/**
 * Applies a high-contrast factory paint variant in-place on an RGBA pixel buffer.
 * Preserves dark outlines & rubber treads (lum < 0.14), bright specular glints (lum > 0.88),
 * and class-identifying signature accents (AP cyan railgun core, Flame nozzle fire,
 * Demo/Mine hazard stripes, Rapid white racing stripe).
 */
export function recolorTankPixels(
  d: Uint8ClampedArray,
  width: number,
  height: number,
  key: EnemyTankAssetKey,
  variant: TankPaintVariantIndex,
): void {
  const spec = FACTORY_PAINT_SPECS[variant];
  const invW = width > 0 ? 1 / width : 0;
  const invH = height > 0 ? 1 / height : 0;

  for (let idx = 0, p = 0; idx < d.length; idx += 4, p += 1) {
    const a = d[idx + 3];
    if (a < 16) continue;

    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    const [hue, sat, lum] = rgbToHsl(r, g, b);

    // Keep dark outlines, rubber tread grooves, and bright specular glints untouched
    if (lum < 0.14 || lum > 0.88) continue;

    const x = p % width;
    const y = (p - x) * invW;
    const nx = x * invW;
    const ny = y * invH;

    let nh = hue;
    let ns = sat;
    let nl = lum;
    let changed = false;

    switch (key) {
      case 'tank_enemy_standard': {
        // Keep tiny red optical sensor lens on turret
        const isRedSensor = (hue <= 18 || hue >= 338) && sat >= 0.38 && lum >= 0.18;
        // Keep exposed rubber treads on outer flanks & front/rear track tips dark gunmetal
        const isOuterTread =
          nx < 0.255 ||
          nx > 0.745 ||
          ((nx < 0.335 || nx > 0.665) && (ny < 0.33 || ny > 0.835));
        if (!isRedSensor && !isOuterTread && sat < 0.25 && lum >= 0.15 && lum <= 0.85) {
          [nh, ns, nl] = applyNeutralPaint(lum, spec);
          changed = true;
        }
        break;
      }

      case 'tank_enemy_rapid': {
        // Blazing orange hull -> bold factory paint while preserving crisp white racing stripe,
        // dark twin gatling barrels, and outer treads
        const isOrangeHull = sat >= 0.14 && (hue <= 60 || hue >= 330);
        if (isOrangeHull) {
          // Slightly deepen Crimson (1) and brighten Gold (5) so both separate cleanly from original Orange (0)
          const hueAdj = variant === 1 ? 358 : variant === 5 ? 46 : spec.hue;
          const lumMul = variant === 1 ? 0.94 : variant === 5 ? 1.05 : 1.0;
          [nh, ns, nl] = applyColoredPaint(sat, lum, spec, 0.14, hueAdj, lumMul);
          changed = true;
        }
        break;
      }

      case 'tank_enemy_assault': {
        // Heavy crimson hull -> bold factory paint while preserving dark charcoal stripes,
        // twin barrels, and treads
        const isCrimsonHull = sat >= 0.13 && (hue <= 42 || hue >= 312);
        if (isCrimsonHull) {
          // Variant 1 intensifies into deep vivid blood-crimson with extra punch vs original (0)
          const lumMul = variant === 1 ? 1.08 : 1.0;
          [nh, ns, nl] = applyColoredPaint(sat, lum, spec, 0.13, spec.hue, lumMul);
          changed = true;
        }
        break;
      }

      case 'tank_enemy_flame': {
        // Keep burning flame tip above the perforated nozzle completely untouched
        if (ny < 0.148) break;

        // Keep bright yellow canister hazard bands recognizable (slightly cooler lemon on Gold variant)
        const isYellowBand = hue >= 36 && hue <= 68 && sat >= 0.45 && lum >= 0.34;
        if (isYellowBand) {
          if (variant === 5) {
            // Shift warning band to bright pale gold-cream so Desert Gold canisters still contrast sharply
            nh = 54;
            ns = Math.min(0.85, sat * 0.65);
            nl = clamp(lum * 1.18, 0.55, 0.86);
            changed = true;
          }
          break;
        }

        // Recolor the large pressurized red fuel canisters decisively
        const isRedCanister = sat >= 0.2 && (hue <= 30 || hue >= 328);
        if (isRedCanister) {
          [nh, ns, nl] = applyColoredPaint(sat, lum, spec, 0.2);
          changed = true;
          break;
        }

        // Also paint the neutral steel chassis frame & top armor plates (excluding outer treads & bright silver hoses)
        const isOuterTread = nx < 0.175 || nx > 0.825;
        if (!isOuterTread && sat < 0.25 && lum >= 0.15 && lum <= 0.66) {
          [nh, ns, nl] = applyNeutralPaint(lum, spec, 0.88, 0.9);
          changed = true;
        }
        break;
      }

      case 'tank_enemy_demo': {
        // Preserve bright yellow chevron hazard stripes
        const isHazardYellow = hue >= 38 && hue <= 66 && sat >= 0.42 && lum >= 0.34;
        // Preserve tiny red turret indicator
        const isRedLed = (hue <= 16 || hue >= 342) && sat >= 0.44 && lum >= 0.2;
        // Keep wide left/right bulldozer treads dark iron/rubber
        const isOuterTread = nx < 0.165 || nx > 0.835;
        if (isHazardYellow || isRedLed || isOuterTread) break;

        // Demo tank olive armor has hue ~55..135 with low-to-medium sat (0.08..0.35),
        // plus neutral steel trim on the hull & spiked plow (sat < 0.25)
        const isOliveHull = sat >= 0.08 && hue >= 55 && hue <= 145;
        if (isOliveHull && sat >= 0.25) {
          [nh, ns, nl] = applyColoredPaint(sat, lum, spec, 0.12);
          changed = true;
        } else if ((isOliveHull || sat < 0.25) && lum >= 0.15 && lum <= 0.85) {
          [nh, ns, nl] = applyNeutralPaint(lum, spec, 1.02, 1.0);
          changed = true;
        }
        break;
      }

      case 'tank_enemy_ap': {
        // Preserve glowing electric-cyan railgun core & side energy vents
        const isCyanCore =
          hue >= 170 &&
          hue <= 204 &&
          ((sat > 0.42 && lum > 0.36) || (sat > 0.25 && lum > 0.68));
        if (isCyanCore) break;

        // Keep twin metallic railgun barrel rails clean steel/silver so cyan core pops sharply
        const isRailgunBarrel = nx > 0.435 && nx < 0.565 && ny < 0.58 && sat < 0.25;
        if (isRailgunBarrel) break;

        // Recolor the entire heavy angular blue armor hull & turret
        const isBlueArmor = sat >= 0.14 && hue >= 195 && hue <= 268;
        if (isBlueArmor) {
          // Variant 3 (Cobalt Navy) adds crisp electric steel contrast vs original (0)
          const lumMul = variant === 3 ? 1.1 : 1.0;
          [nh, ns, nl] = applyColoredPaint(sat, lum, spec, 0.14, spec.hue, lumMul);
          changed = true;
          break;
        }

        // Subtly paint interior neutral armor bevels (excluding outer treads)
        const isOuterTread = nx < 0.165 || nx > 0.835;
        if (!isOuterTread && sat < 0.25 && lum >= 0.15 && lum <= 0.76) {
          [nh, ns, nl] = applyNeutralPaint(lum, spec, 0.85, 0.85);
          changed = true;
        }
        break;
      }

      case 'tank_enemy_mine': {
        // Preserve tiny red indicator lights on the mines in the rear bay
        const isRedMineLight = (hue <= 16 || hue >= 342) && sat >= 0.45 && lum >= 0.2;
        if (isRedMineLight) break;

        // Recolor construction yellow-ochre hull, fenders, and turret boldly
        // (Dark black hazard stripes have lum < 0.14 or low sat/lum and remain untouched!)
        const isYellowArmor = sat >= 0.16 && hue >= 18 && hue <= 72;
        if (isYellowArmor) {
          const lumMul = variant === 5 ? 1.06 : 1.0;
          [nh, ns, nl] = applyColoredPaint(sat, lum, spec, 0.16, spec.hue, lumMul);
          changed = true;
        }
        break;
      }

      default:
        break;
    }

    if (changed) {
      const [nr, ng, nb] = hslToRgb(nh, ns, nl);
      d[idx] = nr;
      d[idx + 1] = ng;
      d[idx + 2] = nb;
    }
  }
}
