import { makeRng, shuffled } from "./rng.js";

// Tile kinds. The maze is a tile grid twice the cell grid plus one:
// odd tiles are alley crossings, even tiles between them are either
// a knocked-through passage or a house wall.
export const TILE = {
  WALL: 0,
  ALLEY: 1,
  FLOOD: 2,
  PORTAL: 3,
};

const DIRS = [
  { x: 1, y: 0, name: "east" },
  { x: -1, y: 0, name: "west" },
  { x: 0, y: 1, name: "south" },
  { x: 0, y: -1, name: "north" },
];

export function tileKey(x, y) {
  return x + "," + y;
}

function carvePassages(cols, rows, rng) {
  const visited = new Set([tileKey(0, 0)]);
  const stack = [{ x: 0, y: 0 }];
  const open = new Set();
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = shuffled(
      DIRS.filter((d) => {
        const nx = cell.x + d.x;
        const ny = cell.y + d.y;
        return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited.has(tileKey(nx, ny));
      }),
      rng,
    );
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const step = options[0];
    const nx = cell.x + step.x;
    const ny = cell.y + step.y;
    open.add(tileKey(cell.x * 2 + 1 + step.x, cell.y * 2 + 1 + step.y));
    visited.add(tileKey(nx, ny));
    stack.push({ x: nx, y: ny });
  }
  return open;
}

function knockLoops(tiles, width, height, count, rng) {
  const candidates = [];
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (tiles[y][x] !== TILE.WALL) continue;
      const horizontal = tiles[y][x - 1] !== TILE.WALL && tiles[y][x + 1] !== TILE.WALL;
      const vertical = tiles[y - 1][x] !== TILE.WALL && tiles[y + 1][x] !== TILE.WALL;
      if (horizontal !== vertical) candidates.push({ x, y });
    }
  }
  for (const spot of shuffled(candidates, rng).slice(0, count)) {
    tiles[spot.y][spot.x] = TILE.ALLEY;
  }
}

export function isPassable(maze, x, y, hasKey) {
  if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return false;
  const tile = maze.tiles[y][x];
  if (tile === TILE.WALL) return false;
  if (tile === TILE.PORTAL) return hasKey;
  return true;
}

// Breadth-first distances over passable tiles; the one tool the hint
// system, the exit placement and click-to-ride all share.
export function distancesFrom(maze, start, hasKey) {
  const dist = new Map([[tileKey(start.x, start.y), 0]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    const base = dist.get(tileKey(here.x, here.y));
    for (const d of DIRS) {
      const nx = here.x + d.x;
      const ny = here.y + d.y;
      if (!isPassable(maze, nx, ny, hasKey)) continue;
      if (dist.has(tileKey(nx, ny))) continue;
      dist.set(tileKey(nx, ny), base + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function solvePath(maze, start, goal, hasKey) {
  if (start.x === goal.x && start.y === goal.y) return [start];
  const cameFrom = new Map([[tileKey(start.x, start.y), null]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    for (const d of DIRS) {
      const nx = here.x + d.x;
      const ny = here.y + d.y;
      const key = tileKey(nx, ny);
      if (!isPassable(maze, nx, ny, hasKey) || cameFrom.has(key)) continue;
      cameFrom.set(key, here);
      if (nx === goal.x && ny === goal.y) {
        const path = [{ x: nx, y: ny }];
        let cursor = here;
        while (cursor) {
          path.push(cursor);
          cursor = cameFrom.get(tileKey(cursor.x, cursor.y));
        }
        return path.reverse();
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function farthestTile(dist, tiles) {
  let best = null;
  let bestDist = -1;
  for (const [key, value] of dist) {
    const [x, y] = key.split(",").map(Number);
    if (x % 2 === 0 || y % 2 === 0) continue;
    if (value > bestDist) {
      bestDist = value;
      best = { x, y };
    }
  }
  return best;
}

function deadEnds(maze) {
  const ends = [];
  for (let y = 1; y < maze.height - 1; y += 2) {
    for (let x = 1; x < maze.width - 1; x += 2) {
      let exits = 0;
      for (const d of DIRS) {
        if (isPassable(maze, x + d.x, y + d.y, true)) exits += 1;
      }
      if (exits === 1) ends.push({ x, y });
    }
  }
  return ends;
}

export function generateMaze(level, seed) {
  const rng = makeRng(seed);
  const width = level.cols * 2 + 1;
  const height = level.rows * 2 + 1;
  const tiles = [];
  for (let y = 0; y < height; y += 1) {
    const row = [];
    for (let x = 0; x < width; x += 1) {
      row.push(x % 2 === 1 && y % 2 === 1 ? TILE.ALLEY : TILE.WALL);
    }
    tiles.push(row);
  }
  for (const key of carvePassages(level.cols, level.rows, rng)) {
    const [x, y] = key.split(",").map(Number);
    tiles[y][x] = TILE.ALLEY;
  }
  knockLoops(tiles, width, height, level.loops, rng);

  const maze = { tiles, width, height, start: { x: 1, y: 1 }, exit: null, key: null, portal: null, tips: [] };
  const fromStart = distancesFrom(maze, maze.start, true);
  maze.exit = farthestTile(fromStart, tiles);

  if (level.portal) {
    const route = solvePath(maze, maze.start, maze.exit, true) || [];
    const gateSpot = route[Math.floor(route.length * 0.62)];
    if (gateSpot && !(gateSpot.x === maze.exit.x && gateSpot.y === maze.exit.y)) {
      tiles[gateSpot.y][gateSpot.x] = TILE.PORTAL;
      maze.portal = gateSpot;
    }
    // The key must be reachable with the portal still locked, and far
    // enough away that fetching it is a real detour.
    const lockedReach = distancesFrom(maze, maze.start, false);
    const keySpots = deadEnds(maze).filter(
      (spot) =>
        lockedReach.has(tileKey(spot.x, spot.y)) &&
        !(spot.x === maze.start.x && spot.y === maze.start.y) &&
        !(spot.x === maze.exit.x && spot.y === maze.exit.y),
    );
    keySpots.sort((a, b) => (lockedReach.get(tileKey(b.x, b.y)) || 0) - (lockedReach.get(tileKey(a.x, a.y)) || 0));
    maze.key = keySpots[0] || null;
    if (!maze.key && maze.portal) {
      tiles[maze.portal.y][maze.portal.x] = TILE.ALLEY;
      maze.portal = null;
    }
  }

  const reserved = new Set([
    tileKey(maze.start.x, maze.start.y),
    tileKey(maze.exit.x, maze.exit.y),
    ...(maze.key ? [tileKey(maze.key.x, maze.key.y)] : []),
  ]);
  const alleyTiles = [];
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (tiles[y][x] === TILE.ALLEY && !reserved.has(tileKey(x, y))) alleyTiles.push({ x, y });
    }
  }
  const scattered = shuffled(alleyTiles, rng);
  for (const spot of scattered.slice(0, level.floodTiles)) {
    tiles[spot.y][spot.x] = TILE.FLOOD;
  }
  const tipSpots = shuffled(
    deadEnds(maze).filter((spot) => !reserved.has(tileKey(spot.x, spot.y))),
    rng,
  );
  maze.tips = tipSpots.slice(0, level.tips);
  maze.shortest = (solvePath(maze, maze.start, maze.exit, true) || []).length - 1;
  return maze;
}
