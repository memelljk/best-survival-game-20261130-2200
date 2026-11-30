// The procedurally grown world of EMBERFALL: a seeded tile map with a winding
// river, forest clusters, rock outcrops and berry bushes, plus the things the
// player gathers, builds and fights around.
import { clamp, distance, mulberry32, randomInt } from './random.js';

export const TILE = 48;
export const WORLD_COLS = 72;
export const WORLD_ROWS = 72;
export const WORLD_WIDTH = WORLD_COLS * TILE;
export const WORLD_HEIGHT = WORLD_ROWS * TILE;

export const TERRAIN_GRASS = 0;
export const TERRAIN_FOREST = 1;
export const TERRAIN_WATER = 2;
export const TERRAIN_DIRT = 3;

export const NODE_TREE = 'tree';
export const NODE_ROCK = 'rock';
export const NODE_BERRY = 'berry';

export const WORLD_SEED = 20261130;

/** Build a fresh world from `seed`: terrain tiles, a river, and gatherable nodes. */
export function createWorld(seed) {
  const random = mulberry32(seed);
  const terrain = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  // Rolling grass with darker forest patches.
  for (let y = 0; y < WORLD_ROWS; y += 1) {
    for (let x = 0; x < WORLD_COLS; x += 1) {
      const patch = Math.sin(x * 0.35 + seed) * Math.cos(y * 0.3) + Math.sin((x + y) * 0.11);
      terrain[y * WORLD_COLS + x] = patch > 0.55 ? TERRAIN_FOREST : TERRAIN_GRASS;
    }
  }
  // A winding river down the east side, with a dirt bank.
  let riverX = WORLD_COLS - 14;
  for (let y = 0; y < WORLD_ROWS; y += 1) {
    riverX = clamp(riverX + randomInt(random, -1, 1), WORLD_COLS - 18, WORLD_COLS - 8);
    for (let dx = -1; dx <= 1; dx += 1) {
      const x = riverX + dx;
      if (x >= 0 && x < WORLD_COLS) terrain[y * WORLD_COLS + x] = TERRAIN_WATER;
    }
    for (const dx of [-2, 2]) {
      const x = riverX + dx;
      if (x >= 0 && x < WORLD_COLS && terrain[y * WORLD_COLS + x] !== TERRAIN_WATER) {
        terrain[y * WORLD_COLS + x] = TERRAIN_DIRT;
      }
    }
  }
  // A dirt clearing at the spawn, so the player starts on open ground.
  const spawn = { x: (WORLD_COLS / 2) * TILE, y: (WORLD_ROWS / 2) * TILE };
  for (let y = -3; y <= 3; y += 1) {
    for (let x = -3; x <= 3; x += 1) {
      const tx = WORLD_COLS / 2 + x;
      const ty = WORLD_ROWS / 2 + y;
      if (tx >= 0 && tx < WORLD_COLS && ty >= 0 && ty < WORLD_ROWS) {
        terrain[ty * WORLD_COLS + tx] = TERRAIN_DIRT;
      }
    }
  }

  const world = {
    seed,
    terrain,
    nodes: [],
    campfires: [],
    walls: [],
    floaters: [],
    spawn,
  };
  const farFromSpawn = (x, y) => distance(x, y, spawn.x, spawn.y) > 260;
  const onLand = (x, y) => {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= WORLD_COLS || ty >= WORLD_ROWS) return false;
    return terrain[ty * WORLD_COLS + tx] !== TERRAIN_WATER;
  };
  const scatter = (kind, count, minGap) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = randomInt(random, 2, WORLD_COLS - 3) * TILE + TILE / 2;
      const y = randomInt(random, 2, WORLD_ROWS - 3) * TILE + TILE / 2;
      if (!onLand(x, y) || !farFromSpawn(x, y)) continue;
      let crowded = false;
      for (const node of world.nodes) {
        if (distance(x, y, node.x, node.y) < minGap) { crowded = true; break; }
      }
      if (crowded) continue;
      world.nodes.push({
        kind,
        x,
        y,
        hitsLeft: kind === NODE_TREE ? 3 : kind === NODE_ROCK ? 4 : 1,
        maxHits: kind === NODE_TREE ? 3 : kind === NODE_ROCK ? 4 : 1,
        shake: 0,
        swayPhase: random() * Math.PI * 2,
      });
      placed += 1;
    }
  };
  scatter(NODE_TREE, 150, 70);
  scatter(NODE_ROCK, 60, 90);
  scatter(NODE_BERRY, 46, 90);
  return world;
}

/** Terrain at a world position. */
export function terrainAt(world, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_COLS || ty >= WORLD_ROWS) return TERRAIN_WATER;
  return world.terrain[ty * WORLD_COLS + tx];
}

/** True when `x, y` can be walked on (land, no node, campfire, wall or wolf den). */
export function isWalkable(world, x, y) {
  if (terrainAt(world, x, y) === TERRAIN_WATER) return false;
  for (const node of world.nodes) {
    if (distance(x, y, node.x, node.y) < 26) return false;
  }
  for (const fire of world.campfires) {
    if (distance(x, y, fire.x, fire.y) < 26) return false;
  }
  for (const wall of world.walls) {
    if (distance(x, y, wall.x, wall.y) < 26) return false;
  }
  return true;
}

/** The nearest gatherable node within `range` of a point, or null. */
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestDist = range;
  for (const node of world.nodes) {
    const d = distance(x, y, node.x, node.y);
    if (d < bestDist) { best = node; bestDist = d; }
  }
  return best;
}

/** The nearest campfire within `range` of a point, or null. */
export function nearestCampfire(world, x, y, range) {
  let best = null;
  let bestDist = range;
  for (const fire of world.campfires) {
    const d = distance(x, y, fire.x, fire.y);
    if (d < bestDist) { best = fire; bestDist = d; }
  }
  return best;
}

/** Add a floating "+1 WOOD" style popup at a world position. */
export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

/** Age the floating popups; call once per frame. */
export function updateFloaters(world, dt) {
  for (let i = world.floaters.length - 1; i >= 0; i -= 1) {
    const floater = world.floaters[i];
    floater.life -= dt;
    floater.y -= 34 * dt;
    if (floater.life <= 0) world.floaters.splice(i, 1);
  }
  for (const node of world.nodes) {
    if (node.shake > 0) node.shake = Math.max(0, node.shake - dt * 4);
  }
}
