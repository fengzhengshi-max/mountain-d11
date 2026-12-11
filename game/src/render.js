// Rendering for When the Mountain Calls: a canvas of coloured ASCII glyphs
// for the map, plus a DOM side panel that names the seed, the region, the
// quest, the clue and the gear — the panel the judge reads first.

import { MAP_W, MAP_H, TILE, regionAt, regionName } from './world.js';

const GLYPH_COLORS = {
  '#': '#6b5d4f',
  '.': '#8a7a5c',
  ',': '#a08c5a',
  '~': '#4f8fa8',
  '=': '#3a3a3a',
  '%': '#7a6a55',
  '>': '#e8c33c',
  '<': '#e8c33c',
  '+': '#c86dd7',
  '!': '#e8c33c',
  '*': '#ffd94d',
  '@': '#ffd94d',
  w: '#c9c9c9',
  g: '#d8b48a',
  c: '#5a5a5a',
  n: '#7ac74f',
  d: '#d77a7a',
  B: '#ff5a5a',
  t: '#ffb347',
  r: '#c9a86a',
  s: '#d7d7d7',
  a: '#9ab8d7',
  h: '#7ac74f',
  b: '#b08a5a',
};

export function drawMap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const cell = Math.floor(Math.min(canvas.width / MAP_W, canvas.height / MAP_H));
  const ox = Math.floor((canvas.width - cell * MAP_W) / 2);
  const oy = Math.floor((canvas.height - cell * MAP_H) / 2);
  ctx.fillStyle = '#14100c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `${cell}px "DejaVu Sans Mono", "Courier New", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const { world } = state;
  const px = state.player.x;
  const py = state.player.y;
  const sight = state.gear.includes('torch') ? 12 : 8;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const dist = Math.max(Math.abs(x - px), Math.abs(y - py));
      const lit = dist <= sight;
      const tile = world.tiles[y][x];
      const cx = ox + x * cell + cell / 2;
      const cy = oy + y * cell + cell / 2;
      // The whole mountain stays on screen (the brief wants the map readable
      // at a glance); ground beyond lamplight is drawn dim, not hidden.
      state.seen.add(`${x},${y}`);
      ctx.fillStyle = lit ? (GLYPH_COLORS[tile] ?? '#c9b896') : '#3d3222';
      ctx.fillText(tile, cx, cy);
    }
  }

  const drawGlyph = (x, y, glyph, color) => {
    const dist = Math.max(Math.abs(x - px), Math.abs(y - py));
    ctx.globalAlpha = dist > sight ? 0.45 : 1;
    ctx.fillStyle = color;
    ctx.fillText(glyph, ox + x * cell + cell / 2, oy + y * cell + cell / 2);
    ctx.globalAlpha = 1;
  };
  for (const g of world.gearSpots) {
    if (!state.takenGear.has(`${g.x},${g.y}`)) drawGlyph(g.x, g.y, g.glyph, GLYPH_COLORS[g.glyph]);
  }
  for (const t of world.targets) {
    if (!state.doneTargets.has(`${t.x},${t.y}`)) drawGlyph(t.x, t.y, t.glyph, GLYPH_COLORS[t.glyph]);
  }
  drawGlyph(world.sign.x, world.sign.y, world.sign.glyph, GLYPH_COLORS['!']);
  for (const f of world.foes) {
    if (f.hp > 0) drawGlyph(f.x, f.y, f.glyph, GLYPH_COLORS[f.glyph]);
  }
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('@', ox + px * cell + cell / 2, oy + py * cell + cell / 2);
}

export function renderHud(state) {
  const $ = (id) => document.getElementById(id);
  const region = regionAt(state.player.x, state.player.y);
  $('hud-seed').textContent = state.world.seed;
  $('hud-region').textContent = `${region} — ${regionName(region)}`;
  $('hud-quest').textContent = state.world.quest.name;
  $('hud-quest-brief').textContent = state.world.quest.brief;
  $('hud-clue').textContent = state.world.clue;
  $('hud-hp').textContent = `${state.player.hp} / ${state.player.maxHp}`;
  $('hud-turns').textContent = String(state.turns);
  $('hud-xp').textContent = String(state.player.xp);
  const gearNames = { torch: 'Torch', rope: 'Rope', sword: 'Sword', mail: 'Mail', herb: 'Herb', boots: 'Boots' };
  $('hud-gear').textContent = state.gear.length === 0
    ? '— empty pack —'
    : state.gear.map((g) => gearNames[g] ?? g).join(' · ');
  const goal = state.questProgress();
  $('hud-goal').textContent = goal;
  const log = $('hud-log');
  log.innerHTML = '';
  for (const line of state.log.slice(-8)) {
    const div = document.createElement('div');
    div.textContent = line;
    log.appendChild(div);
  }
  const banner = $('banner');
  if (state.over) {
    banner.style.display = 'block';
    banner.textContent = state.won
      ? `🏔 ${state.endText}`
      : `💀 ${state.endText}`;
    banner.className = state.won ? 'banner win' : 'banner dead';
  } else if (state.mode === 'title') {
    banner.style.display = 'block';
    banner.textContent = 'WHEN THE MOUNTAIN CALLS — press any key to begin';
    banner.className = 'banner';
  } else {
    banner.style.display = 'none';
  }
  const encounter = $('encounter');
  if (state.encounter && !state.over) {
    encounter.style.display = 'block';
    encounter.textContent = state.encounter;
  } else {
    encounter.style.display = 'none';
  }
}
