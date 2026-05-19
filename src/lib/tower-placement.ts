import { isTowerTypeId, type SavedTower, type TowerTypeId } from "@/lib/tower-types";

export const CANVAS_WIDTH = 520;
export const CANVAS_HEIGHT = 380;

export const GAME_PATH = [
  { x: 28, y: 190 },
  { x: 155, y: 190 },
  { x: 155, y: 58 },
  { x: 365, y: 58 },
  { x: 365, y: 300 },
  { x: 492, y: 300 },
];

export function parseTowersJson(json: string): SavedTower[] {
  try {
    const arr = JSON.parse(json) as unknown;
    if (!Array.isArray(arr)) return [];
    const out: SavedTower[] = [];
    for (const item of arr) {
      if (typeof item !== "object" || item === null) continue;
      const o = item as Record<string, unknown>;
      if (typeof o.x === "number" && typeof o.y === "number") {
        let typeId: TowerTypeId = "blaster";
        if (typeof o.typeId === "string" && isTowerTypeId(o.typeId)) {
          typeId = o.typeId;
        } else if (o.typeId === "bank") {
          continue;
        }
        out.push({
          id: typeof o.id === "string" ? o.id : `t-${out.length}-${o.x}-${o.y}`,
          typeId,
          x: o.x,
          y: o.y,
          level: typeof o.level === "number" ? Math.min(3, Math.max(1, o.level)) : 1,
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function isValidTowerPosition(
  x: number,
  y: number,
  existing: SavedTower[],
  ignoreId?: string,
): string | null {
  const margin = 12;
  if (x < margin || y < margin || x > CANVAS_WIDTH - margin || y > CANVAS_HEIGHT - margin) {
    return "Place helpers inside the play area.";
  }

  let minPathDist = Infinity;
  for (let i = 0; i < GAME_PATH.length - 1; i++) {
    const a = GAME_PATH[i]!;
    const b = GAME_PATH[i + 1]!;
    minPathDist = Math.min(minPathDist, distPointToSegment(x, y, a.x, a.y, b.x, b.y));
  }
  if (minPathDist < 34) {
    return "Too close to the review path.";
  }

  for (const t of existing) {
    if (ignoreId && t.id === ignoreId) continue;
    if (Math.hypot(t.x - x, t.y - y) < 26) {
      return "Too close to another helper.";
    }
  }

  return null;
}

function distPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
}

export function findTowerAt(
  x: number,
  y: number,
  towers: SavedTower[],
  hitRadius = 18,
): SavedTower | null {
  let best: SavedTower | null = null;
  let bestD = hitRadius;
  for (const t of towers) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}
