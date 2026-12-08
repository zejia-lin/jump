import { createRng } from './math';
import type { MapNode, MapNodeKind, SectorMap } from './types';

/**
 * Generates a Slay-the-Spire style branching Star Map for sectors 0..3
 * (0: Candy Nebula, 1: Cryo Core, 2: Molten Forge, 3: Bonus Void Abyss):
 * Layer 0: 2 starter star clusters
 * Layer 1: 3 branching nodes (normal / elite / treasure)
 * Layer 2: 3 branching nodes (normal / elite / shop / treasure)
 * Layer 3: 2 pre-boss nodes (GUARANTEED at least one 'shop' prep station + elite/treasure)
 * Layer 4: 1 Sector Boss Monster node
 */
export function generateSectorMap(sectorIndex: number, baseSeed: number): SectorMap {
  const clampedSector = Math.max(0, Math.min(3, sectorIndex));
  const rng = createRng(baseSeed + (clampedSector + 1) * 7919);
  const layersSpec: number[] = [2, 3, 3, 2, 1];
  const nodesByLayer: MapNode[][] = [];

  // Choose which lane in Layer 3 is the guaranteed pre-Boss Shop prep station
  const preBossShopLane = rng() < 0.5 ? 0 : 1;

  for (let layer = 0; layer < layersSpec.length; layer++) {
    const count = layersSpec[layer];
    const row: MapNode[] = [];
    for (let lane = 0; lane < count; lane++) {
      let kind: MapNodeKind = 'normal';
      if (layer === 0) {
        kind = 'normal';
      } else if (layer === 4) {
        kind = 'boss';
      } else if (layer === 1) {
        const r = rng();
        if (lane === 1 && r < 0.58) {
          kind = 'treasure';
        } else if (r > (clampedSector >= 2 ? 0.54 : 0.62)) {
          kind = 'elite';
        } else {
          kind = 'normal';
        }
      } else if (layer === 2) {
        if (lane === 0) {
          kind = rng() < 0.52 ? 'shop' : 'normal';
        } else if (lane === 2) {
          kind = 'elite';
        } else {
          kind = rng() < 0.45 ? 'treasure' : clampedSector >= 3 ? 'elite' : 'normal';
        }
      } else if (layer === 3) {
        // Guarantee at least one Shop node in Layer 3 as a pre-Boss prep station!
        if (lane === preBossShopLane) {
          kind = 'shop';
        } else {
          kind = clampedSector === 0 && rng() < 0.35 ? 'treasure' : 'elite';
        }
      }

      row.push({
        id: `s${clampedSector}_l${layer}_n${lane}`,
        layer,
        lane,
        kind,
        nextIds: [],
        cleared: false,
        seed: Math.floor(rng() * 1e9),
      });
    }
    nodesByLayer.push(row);
  }

  // Ensure every node connects forward to 1-2 nearby nodes and every target has >= 1 parent
  for (let layer = 0; layer < nodesByLayer.length - 1; layer++) {
    const curr = nodesByLayer[layer];
    const next = nodesByLayer[layer + 1];
    const hasIncoming = new Array<boolean>(next.length).fill(false);

    for (let i = 0; i < curr.length; i++) {
      const ratio = curr.length === 1 ? 0.5 : i / (curr.length - 1);
      const centerTarget = Math.round(ratio * (next.length - 1));
      curr[i].nextIds.push(next[centerTarget].id);
      hasIncoming[centerTarget] = true;

      // Also connect to an adjacent lane for meaningful branching choice
      const candidates: number[] = [];
      if (centerTarget - 1 >= 0) candidates.push(centerTarget - 1);
      if (centerTarget + 1 < next.length) candidates.push(centerTarget + 1);
      if (candidates.length > 0 && (rng() < 0.75 || curr.length < next.length || layer === 2)) {
        const extra = candidates[Math.floor(rng() * candidates.length)];
        if (!curr[i].nextIds.includes(next[extra].id)) {
          curr[i].nextIds.push(next[extra].id);
          hasIncoming[extra] = true;
        }
      }
    }

    // Guarantee no orphan nodes in next layer
    for (let j = 0; j < next.length; j++) {
      if (!hasIncoming[j]) {
        const nearestParent = Math.min(
          curr.length - 1,
          Math.round((j / Math.max(1, next.length - 1)) * (curr.length - 1))
        );
        curr[nearestParent].nextIds.push(next[j].id);
      }
    }
  }

  return {
    sectorIndex: clampedSector,
    nodes: nodesByLayer.flat(),
    currentNodeId: null,
  };
}

export function getSelectableNodeIds(map: SectorMap): string[] {
  if (!map.currentNodeId) {
    return map.nodes.filter((n) => n.layer === 0).map((n) => n.id);
  }
  const current = map.nodes.find((n) => n.id === map.currentNodeId);
  if (!current) return [];
  return current.nextIds;
}
