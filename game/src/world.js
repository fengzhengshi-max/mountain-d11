// World generation and turn logic for When the Mountain Calls.
// Pure logic, no DOM: the same module runs in the browser and under Node
// tests. The mountain is a 3x3 grid of nine regions carved out of rock;
// corridors link them in a spanning tree plus one extra loop, so every
// region is always reachable from the trailhead in region 1.

import { makeRng } from './random.js';

export const MAP_W = 78;
export const MAP_H = 38;

export const TILE = {
  ROCK: '#',
  FLOOR: '.',
  PASS: ',',
  WATER: '~',
  CHASM: '=',
  RUBBLE: '%',
  STAIR_DOWN: '>',
  STAIR_UP: '<',
  SHRINE: '+',
  SIGN: '!',
};

export const QUESTS = {
  relic: {
    id: 'relic',
    name: 'Recover the Sun Relic',
    short: 'Relic',
    targetGlyph: '*',
    targetName: 'Sun Relic',
    brief: 'Bring the Sun Relic down from the summit shrine.',
  },
  curse: {
    id: 'curse',
    name: 'Break the Mountain Curse',
    short: 'Curse',
    targetGlyph: '+',
    targetName: 'Cursed Shrine',
    brief: 'Cleanse the three cursed shrines, then return.',
  },
  beast: {
    id: 'beast',
    name: 'Drive Out the Pale Beast',
    short: 'Beast',
    targetGlyph: 'B',
    targetName: 'Pale Beast',
    brief: 'Slay the Pale Beast that dens in the high pass.',
  },
};

export const GEAR = {
  torch: { id: 'torch', glyph: 't', name: 'Pine Torch', desc: '+2 sight in the dark' },
  rope: { id: 'rope', glyph: 'r', name: 'Climbing Rope', desc: 'cross the chasm' },
  sword: { id: 'sword', glyph: 's', name: 'Notched Sword', desc: '+3 attack' },
  mail: { id: 'mail', glyph: 'a', name: 'Ring Mail', desc: '-2 damage taken' },
  herb: { id: 'herb', glyph: 'h', name: 'Wound Herb', desc: 'heal 8 HP (press U)' },
  boots: { id: 'boots', glyph: 'b', name: 'Goat Boots', desc: 'never slip on scree' },
};

export const FOES = {
  wolf: { glyph: 'w', name: 'Grey Wolf', hp: 6, atk: 3, xp: 5 },
  goat: { glyph: 'g', name: 'Wild Goat', hp: 5, atk: 2, xp: 4 },
  crow: { glyph: 'c', name: 'Carrion Crow', hp: 4, atk: 2, xp: 3 },
  snake: { glyph: 'n', name: 'Rock Snake', hp: 5, atk: 4, xp: 5 },
  bandit: { glyph: 'd', name: 'Pass Bandit', hp: 8, atk: 4, xp: 8 },
  beast: { glyph: 'B', name: 'Pale Beast', hp: 26, atk: 6, xp: 40 },
};

// Region names, one per cell of the 3x3 grid (row-major, 1..9).
export const REGION_NAMES = [
  'Trailhead', 'Pine Switchbacks', 'Goatherd Huts',
  'Frozen Falls', 'Scree Field', 'Old Watchtower',
  'Wind Gap', 'Summit Shrine', 'The High Pass',
];

export function regionAt(x, y) {
  const col = Math.min(2, Math.max(0, Math.floor((x / MAP_W) * 3)));
  const row = Math.min(2, Math.max(0, Math.floor((y / MAP_H) * 3)));
  return row * 3 + col + 1;
}

export function regionName(n) {
  return REGION_NAMES[n - 1] ?? 'Unknown';
}

export function buildWorld(seedText) {
  const rng = makeRng(seedText);
  const quest = rng.pick([QUESTS.relic, QUESTS.curse, QUESTS.beast]);

  // Start all rock, then carve one room per region plus a trailhead clearing.
  const tiles = Array.from({ length: MAP_H }, () => Array(MAP_W).fill(TILE.ROCK));
  const rooms = [];
  for (let r = 0; r < 9; r++) {
    const col = r % 3;
    const row = Math.floor(r / 3);
    const x0 = 2 + col * 26;
    const y0 = 2 + row * 12;
    const w = rng.int(9, 15);
    const h = rng.int(5, 8);
    const x = x0 + rng.int(0, Math.max(0, 24 - w));
    const y = y0 + rng.int(0, Math.max(0, 10 - h));
    rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) tiles[yy][xx] = TILE.FLOOR;
    }
  }

  // Corridors: a spanning tree over the 3x3 grid (so all nine regions connect)
  // plus one extra loop link so the way back is never a single chokepoint.
  // Each link records the pass tiles it carved, so the rockslide later can
  // seal a real corridor instead of guessing at one.
  const carveH = (x1, x2, y) => {
    const carved = [];
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) {
      if (tiles[y][x] === TILE.ROCK) {
        tiles[y][x] = TILE.PASS;
        carved.push({ x, y });
      }
    }
    return carved;
  };
  const carveV = (y1, y2, x) => {
    const carved = [];
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) {
      if (tiles[y][x] === TILE.ROCK) {
        tiles[y][x] = TILE.PASS;
        carved.push({ x, y });
      }
    }
    return carved;
  };
  const link = (a, b) => {
    const ra = rooms[a];
    const rb = rooms[b];
    if (rng.chance(0.5)) {
      return [...carveH(ra.cx, rb.cx, ra.cy), ...carveV(ra.cy, rb.cy, rb.cx)];
    }
    return [...carveV(ra.cy, rb.cy, ra.cx), ...carveH(ra.cx, rb.cx, rb.cy)];
  };
  const edges = [];
  const treeLinks = [];
  const connected = new Set([0]);
  const frontier = [[0, 1], [0, 3]];
  while (connected.size < 9 && frontier.length > 0) {
    const i = rng.int(0, frontier.length - 1);
    const [a, b] = frontier.splice(i, 1)[0];
    if (connected.has(b)) continue;
    connected.add(b);
    edges.push([a, b]);
    treeLinks.push({ a, b, tiles: link(a, b) });
    const col = b % 3;
    const row = Math.floor(b / 3);
    if (col < 2) frontier.push([b, b + 1]);
    if (col > 0) frontier.push([b, b - 1]);
    if (row < 2) frontier.push([b, b + 3]);
    if (row > 0) frontier.push([b, b - 3]);
  }
  // One extra loop link between two already-connected neighbours.
  const extra = rng.pick([[1, 2], [3, 4], [4, 5], [6, 7], [1, 4], [2, 5], [4, 7], [5, 8]]);
  if (!edges.some(([a, b]) => (a === extra[0] && b === extra[1]) || (a === extra[1] && b === extra[0]))) {
    link(extra[0], extra[1]);
    edges.push(extra);
  }
  // The corridor the rockslide will seal: the tree link that first reached
  // region 8 (the deep room the quest leads to).
  const sealLink = treeLinks.find((l) => l.b === 7) ?? treeLinks[treeLinks.length - 1];

  // A stream and a chasm for flavour and for the rope to matter. The chasm
  // cuts across one room's floor, never across a corridor, so it can be
  // walked around — it never severs the nine regions from each other.
  for (let i = 0; i < 14; i++) {
    const x = rng.int(4, MAP_W - 5);
    const y = rng.int(4, MAP_H - 5);
    if (tiles[y][x] === TILE.FLOOR) tiles[y][x] = TILE.WATER;
  }
  const chasmRoom = rooms[5];
  const chasmY = chasmRoom.cy + 1;
  for (let x = chasmRoom.x + 2; x < chasmRoom.x + chasmRoom.w - 2; x++) {
    if (x === chasmRoom.cx) continue;
    if (tiles[chasmY][x] === TILE.FLOOR) tiles[chasmY][x] = TILE.CHASM;
  }

  // Stairs: the trailhead (region 1) is where the run starts and ends.
  const start = { x: rooms[0].cx, y: rooms[0].cy };
  tiles[start.y][start.x] = TILE.STAIR_UP;
  const deep = rooms[8];
  tiles[deep.cy][deep.cx] = TILE.STAIR_DOWN;

  // The true clue: a signpost near the trailhead that names the real goal.
  const clueTexts = {
    relic: 'Signpost: "The Sun Relic waits in the Summit Shrine — region 8. The falls lie."',
    curse: 'Signpost: "Three shrines bear the curse — regions 4, 6 and 8. Cleanse them all."',
    beast: 'Signpost: "The Pale Beast dens in the High Pass — region 9. Bring a sword."',
  };
  const sign = { x: start.x + 2, y: start.y, glyph: TILE.SIGN, kind: 'sign' };
  tiles[sign.y][sign.x] = TILE.FLOOR;

  // Gear scattered through the middle regions: the right tool gates danger.
  const gearSpots = [];
  const gearKinds = ['torch', 'rope', 'sword', 'mail', 'herb', 'boots'];
  const gearRegions = [1, 2, 3, 4, 5, 6];
  for (let i = 0; i < gearKinds.length; i++) {
    const room = rooms[gearRegions[i]];
    const gx = room.x + rng.int(1, room.w - 2);
    const gy = room.y + rng.int(1, room.h - 2);
    if (tiles[gy][gx] !== TILE.FLOOR) continue;
    gearSpots.push({ x: gx, y: gy, kind: gearKinds[i], glyph: GEAR[gearKinds[i]].glyph });
  }

  // Quest targets.
  const targets = [];
  if (quest.id === 'relic') {
    targets.push({ x: rooms[7].cx, y: rooms[7].cy, glyph: '*', kind: 'relic', name: 'Sun Relic' });
  } else if (quest.id === 'curse') {
    for (const r of [3, 5, 7]) {
      targets.push({ x: rooms[r].cx, y: rooms[r].cy, glyph: '+', kind: 'shrine', name: 'Cursed Shrine' });
    }
  } else {
    targets.push({ x: rooms[8].cx - 1, y: rooms[8].cy, glyph: 'B', kind: 'beast', name: 'Pale Beast' });
  }

  // Foes: a few in every region past the trailhead, denser the higher you go.
  const foes = [];
  const foeKinds = ['wolf', 'goat', 'crow', 'snake', 'bandit'];
  for (let r = 1; r < 9; r++) {
    const count = 2 + Math.floor(r / 3);
    for (let i = 0; i < count; i++) {
      const room = rooms[r];
      const fx = room.x + rng.int(0, room.w - 1);
      const fy = room.y + rng.int(0, room.h - 1);
      if (tiles[fy][fx] !== TILE.FLOOR) continue;
      if (fx === start.x && fy === start.y) continue;
      const kind = rng.pick(foeKinds);
      const base = FOES[kind];
      foes.push({ x: fx, y: fy, kind, glyph: base.glyph, name: base.name, hp: base.hp, atk: base.atk, xp: base.xp });
    }
  }
  if (quest.id === 'beast') {
    foes.push({ x: rooms[8].cx - 1, y: rooms[8].cy, kind: 'beast', glyph: 'B', name: 'Pale Beast', hp: 26, atk: 6, xp: 40 });
  }

  return {
    seed: seedText,
    quest,
    clue: clueTexts[quest.id],
    tiles,
    rooms,
    edges,
    start,
    sign,
    gearSpots,
    targets,
    foes,
    chasmY,
    sealLink,
    changed: false,
  };
}

// Breadth-first walkability from a point, over floor/pass/stairs/water.
export function reachableTiles(world, from) {
  const seen = new Set([`${from.x},${from.y}`]);
  const queue = [from];
  const walkable = (t) => t === TILE.FLOOR || t === TILE.PASS || t === TILE.STAIR_UP || t === TILE.STAIR_DOWN || t === TILE.WATER;
  while (queue.length > 0) {
    const cur = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (!walkable(world.tiles[ny][nx])) continue;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

// After the quest's goal is taken, the mountain answers: a rockslide seals
// the corridor the adventurer came up, and a side passage opens instead.
// The way back is never the way up.
export function triggerReturnChange(world) {
  if (world.changed) return [];
  world.changed = true;
  const changed = [];
  // Seal the recorded corridor into region 8 with rubble — a real pass the
  // player walked up, now closed.
  for (const { x, y } of world.sealLink.tiles) {
    if (world.tiles[y][x] === TILE.PASS) {
      world.tiles[y][x] = TILE.RUBBLE;
      changed.push({ x, y, to: TILE.RUBBLE });
    }
  }
  // Open a new side passage along the bottom edge, linking the bottom row's
  // three rooms (regions 7, 8 and 9) so the way back stays open even though
  // the old corridor is sealed.
  const sideY = Math.min(MAP_H - 2, world.rooms[6].cy + 3);
  for (let x = world.rooms[6].cx; x <= world.rooms[8].cx; x++) {
    if (world.tiles[sideY][x] === TILE.ROCK) {
      world.tiles[sideY][x] = TILE.PASS;
      changed.push({ x, y: sideY, to: TILE.PASS });
    }
  }
  for (const room of [world.rooms[6], world.rooms[7], world.rooms[8]]) {
    const top = Math.min(room.cy, sideY);
    const bottom = Math.max(room.cy, sideY);
    for (let yy = top; yy <= bottom; yy++) {
      if (world.tiles[yy][room.cx] === TILE.ROCK) {
        world.tiles[yy][room.cx] = TILE.PASS;
        changed.push({ x: room.cx, y: yy, to: TILE.PASS });
      }
    }
  }
  // Reconnect the new passage to the middle row: a climber's cut down from
  // region 4 to the side passage, so the changed pass is a detour, not a
  // trap — the sealed corridor was the bottom row's only way up.
  const upX = world.rooms[3].cx;
  for (let yy = Math.min(world.rooms[3].cy, sideY); yy <= sideY; yy++) {
    if (world.tiles[yy][upX] === TILE.ROCK) {
      world.tiles[yy][upX] = TILE.PASS;
      changed.push({ x: upX, y: yy, to: TILE.PASS });
    }
  }
  // Safety net: the changed pass must stay a detour, never a trap. If any
  // room centre lost its route home, carve the shortest climber's cut from
  // it to the nearest tile that is still reachable.
  const walkableNow = (t) => t === TILE.FLOOR || t === TILE.PASS || t === TILE.STAIR_UP || t === TILE.STAIR_DOWN || t === TILE.WATER;
  let seen = reachableTiles(world, world.start);
  for (const room of world.rooms) {
    if (seen.has(`${room.cx},${room.cy}`)) continue;
    const prev = new Map();
    const queue = [{ x: room.cx, y: room.cy }];
    prev.set(`${room.cx},${room.cy}`, null);
    let found = null;
    while (queue.length > 0 && !found) {
      const cur = queue.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        const key = `${nx},${ny}`;
        if (prev.has(key)) continue;
        prev.set(key, cur);
        if (seen.has(key) && walkableNow(world.tiles[ny][nx])) { found = { x: nx, y: ny }; break; }
        queue.push({ x: nx, y: ny });
      }
    }
    if (!found) continue;
    let cur = found;
    while (cur) {
      const t = world.tiles[cur.y][cur.x];
      if (t === TILE.ROCK || t === TILE.RUBBLE || t === TILE.CHASM) {
        world.tiles[cur.y][cur.x] = TILE.PASS;
        changed.push({ x: cur.x, y: cur.y, to: TILE.PASS });
      }
      cur = prev.get(`${cur.x},${cur.y}`);
    }
    seen = reachableTiles(world, world.start);
  }
  return changed;
}

export function isWalkable(world, x, y, hasRope) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
  const t = world.tiles[y][x];
  if (t === TILE.CHASM) return hasRope;
  return t === TILE.FLOOR || t === TILE.PASS || t === TILE.STAIR_UP || t === TILE.STAIR_DOWN || t === TILE.WATER;
}
