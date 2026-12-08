import type { WorldPalette } from '../types';

/**
 * Palettes directly inspired by They Need to Be Fed's bold, crisp, high-contrast flat art:
 * vivid gradient sky, ink-dark solid planet silhouettes, crisp rim trim, and juicy accents.
 */
export const WORLD_PALETTES: WorldPalette[] = [
  {
    // Sector 1: Classic Sunset Coral & Warm Gold (Iconic TNTBF World 1 vibe)
    name: '糖果日落星域',
    skyTop: '#ff6f61',
    skyBottom: '#ffca7a',
    bgShape: 'rgba(255, 255, 255, 0.13)',
    planetFill: '#1d1626',
    planetRim: '#ff9671',
    crumbleFill: '#3b2434',
    crumbleRim: '#ffbe76',
    bounceRim: '#38ef7d',
    iceFill: '#1e354d',
    iceRim: '#74f2ff',
    spikeFill: '#fff3e6',
    monsterBody: '#2b193d',
    monsterBelly: '#ff4d6d',
    diamondColor: '#5cf2ff',
    flavorColor: '#ffdd59',
    accent: '#fff5e1',
  },
  {
    // Sector 2: Electric Teal & Deep Lagoon (Classic TNTBF World 2 vibe)
    name: '薄荷深海星域',
    skyTop: '#167d87',
    skyBottom: '#6be5c4',
    bgShape: 'rgba(255, 255, 255, 0.12)',
    planetFill: '#10212b',
    planetRim: '#55efc4',
    crumbleFill: '#243440',
    crumbleRim: '#ffeaa7',
    bounceRim: '#ff7675',
    iceFill: '#123850',
    iceRim: '#a8f9ff',
    spikeFill: '#fef9ef',
    monsterBody: '#162447',
    monsterBelly: '#ff6b81',
    diamondColor: '#ffeaa7',
    flavorColor: '#ff9ff3',
    accent: '#e8fff9',
  },
  {
    // Sector 3: Cosmic Berry & Neon Dusk (Classic TNTBF Endgame vibe)
    name: '浆果虚空星域',
    skyTop: '#482673',
    skyBottom: '#e85d75',
    bgShape: 'rgba(255, 255, 255, 0.11)',
    planetFill: '#140c1f',
    planetRim: '#f368e0',
    crumbleFill: '#2c1738',
    crumbleRim: '#ff9f43',
    bounceRim: '#00d2d3',
    iceFill: '#1c2b4a',
    iceRim: '#81ecec',
    spikeFill: '#ffeef8',
    monsterBody: '#1e0f2e',
    monsterBelly: '#ff4757',
    diamondColor: '#48dbfb',
    flavorColor: '#feca57',
    accent: '#ffeaf5',
  },
];

export function getPalette(sectorIndex: number): WorldPalette {
  return WORLD_PALETTES[sectorIndex % WORLD_PALETTES.length];
}
