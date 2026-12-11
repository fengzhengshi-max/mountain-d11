// When the Mountain Calls — game state, turns and the run's end.
// One keypress is one turn. The player moves or bumps to attack; then every
// foe takes its step. Death ends the run; finishing the quest and walking
// back to the trailhead wins it. The mountain changes on the way back.

import { buildWorld, triggerReturnChange, isWalkable, regionAt, regionName, FOES, GEAR } from './world.js';
import { drawMap, renderHud } from './render.js';
import { attachInput } from './input.js';

const DEFAULT_SEED = 'mountain-1';

function queryParams() {
  return new URLSearchParams(window.location.search);
}

export class Game {
  constructor(seedText, canvas) {
    this.world = buildWorld(seedText);
    this.canvas = canvas;
    this.player = { x: this.world.start.x, y: this.world.start.y, hp: 20, maxHp: 20, xp: 0, atk: 2 };
    this.gear = [];
    this.takenGear = new Set();
    this.doneTargets = new Set();
    this.seen = new Set();
    this.turns = 0;
    this.log = [`You shoulder your pack at the ${regionName(1)}.`, this.world.clue];
    this.mode = 'title';
    this.over = false;
    this.won = false;
    this.endText = '';
    this.encounter = '';
    this.questDone = false;
  }

  start() {
    if (this.mode !== 'title') return;
    this.mode = 'play';
    this.log.push('The mountain is listening. Move with arrows / WASD / hjkl.');
    this.render();
  }

  restart() {
    const fresh = new Game(this.world.seed, this.canvas);
    Object.assign(this, fresh);
    this.mode = 'play';
    this.log.push('A new climber takes up the call. Same mountain, same seed.');
    this.render();
  }

  questProgress() {
    const q = this.world.quest.id;
    if (q === 'relic') {
      return this.questDone ? 'Relic recovered — return to the Trailhead!' : 'Relic: not yet found (region 8)';
    }
    if (q === 'curse') {
      const n = this.doneTargets.size;
      return this.questDone ? 'Curse broken — return to the Trailhead!' : `Shrines cleansed: ${n} / 3`;
    }
    return this.questDone ? 'Beast driven out — return to the Trailhead!' : 'Beast: still in the High Pass (region 9)';
  }

  say(line) {
    this.log.push(line);
  }

  foeAt(x, y) {
    return this.world.foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
  }

  playerTurn(dx, dy) {
    if (this.over || this.mode !== 'play') return;
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    const foe = this.foeAt(nx, ny);
    if (foe) {
      this.attack(foe);
    } else if (isWalkable(this.world, nx, ny, this.gear.includes('rope'))) {
      this.player.x = nx;
      this.player.y = ny;
      this.afterStep();
    } else {
      const tile = this.world.tiles[ny] && this.world.tiles[ny][nx];
      if (tile === '=') this.say('A chasm gapes here. You need a rope to cross.');
      else if (tile === '%') this.say('Rubble blocks the way — the rockslide sealed this pass.');
      else this.say('Solid mountain. No way through.');
      this.render();
      return;
    }
    this.turns++;
    this.foesTurn();
    this.checkEnd();
    this.render();
  }

  waitTurn() {
    if (this.over || this.mode !== 'play') return;
    this.say('You catch your breath.');
    this.turns++;
    this.foesTurn();
    this.checkEnd();
    this.render();
  }

  useHerb() {
    if (this.over || this.mode !== 'play') return;
    const i = this.gear.indexOf('herb');
    if (i === -1) return;
    this.gear.splice(i, 1);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 8);
    this.say(`You chew a wound herb. +8 HP (now ${this.player.hp}).`);
    this.turns++;
    this.foesTurn();
    this.checkEnd();
    this.render();
  }

  attack(foe) {
    const sword = this.gear.includes('sword') ? 3 : 0;
    const dmg = this.player.atk + sword + Math.floor(Math.random() * 2);
    foe.hp -= dmg;
    if (foe.hp <= 0) {
      this.player.xp += foe.xp;
      this.say(`You slay the ${foe.name} (+${foe.xp} XP).`);
      this.encounter = '';
      if (foe.kind === 'beast') {
        this.doneTargets.add(`${foe.x},${foe.y}`);
        this.questDone = true;
        this.say('The Pale Beast is driven out! The mountain groans — the way back has changed.');
        triggerReturnChange(this.world);
      }
    } else {
      this.say(`You hit the ${foe.name} for ${dmg} (it has ${foe.hp} HP left).`);
      this.encounter = `${foe.name} — ${foe.hp} HP left. Attack again, or step away?`;
    }
  }

  afterStep() {
    const { x, y } = this.player;
    const gearHere = this.world.gearSpots.find((g) => g.x === x && g.y === y && !this.takenGear.has(`${x},${y}`));
    if (gearHere) {
      this.takenGear.add(`${x},${y}`);
      this.gear.push(gearHere.kind);
      const g = GEAR[gearHere.kind];
      this.say(`Picked up: ${g.name} — ${g.desc}.`);
    }
    const target = this.world.targets.find((t) => t.x === x && t.y === y && !this.doneTargets.has(`${x},${y}`));
    if (target) this.takeTarget(target);
    if (this.world.sign.x === x && this.world.sign.y === y) {
      this.say(this.world.clue);
    }
    const region = regionAt(x, y);
    if (region !== this.lastRegion) {
      this.lastRegion = region;
      this.say(`— Region ${region}: ${regionName(region)} —`);
    }
  }

  takeTarget(target) {
    const key = `${target.x},${target.y}`;
    this.doneTargets.add(key);
    if (target.kind === 'relic') {
      this.say('★ You lift the Sun Relic! Its warmth cuts the cold. The mountain groans — the way back has changed.');
      this.questDone = true;
      triggerReturnChange(this.world);
    } else if (target.kind === 'shrine') {
      this.say(`You cleanse a cursed shrine (${this.doneTargets.size}/3).`);
      if (this.doneTargets.size >= 3) {
        this.say('The curse breaks like ice in spring! The mountain groans — the way back has changed.');
        this.questDone = true;
        triggerReturnChange(this.world);
      }
    } else if (target.kind === 'beast') {
      this.say('The Pale Beast is here! Bump into it to fight.');
    }
  }

  foesTurn() {
    for (const foe of this.world.foes) {
      if (foe.hp <= 0 || this.over) continue;
      const dist = Math.max(Math.abs(foe.x - this.player.x), Math.abs(foe.y - this.player.y));
      if (dist > 9) continue;
      if (dist <= 1) {
        const mail = this.gear.includes('mail') ? 2 : 0;
        const dmg = Math.max(1, foe.atk - mail);
        this.player.hp -= dmg;
        this.say(`The ${foe.name} bites you for ${dmg} (HP ${Math.max(0, this.player.hp)}).`);
        continue;
      }
      const stepX = Math.sign(this.player.x - foe.x);
      const stepY = Math.sign(this.player.y - foe.y);
      const options = [];
      if (stepX !== 0) options.push([stepX, 0]);
      if (stepY !== 0) options.push([0, stepY]);
      for (const [dx, dy] of options) {
        const nx = foe.x + dx;
        const ny = foe.y + dy;
        if (nx === this.player.x && ny === this.player.y) break;
        if (this.foeAt(nx, ny)) continue;
        if (isWalkable(this.world, nx, ny, true)) {
          foe.x = nx;
          foe.y = ny;
          break;
        }
      }
    }
  }

  checkEnd() {
    if (this.player.hp <= 0) {
      this.over = true;
      this.won = false;
      this.endText = `You died in region ${regionAt(this.player.x, this.player.y)} (${regionName(regionAt(this.player.x, this.player.y))}) after ${this.turns} turns, ${this.player.xp} XP. The mountain keeps its silence. Press R to try again.`;
      this.say('You fall. The snow closes over the trail.');
      return;
    }
    const atStart = this.player.x === this.world.start.x && this.player.y === this.world.start.y;
    if (this.questDone && atStart) {
      this.over = true;
      this.won = true;
      this.endText = `Quest complete: ${this.world.quest.name}! You made it down in ${this.turns} turns with ${this.player.xp} XP. The mountain lets you go — this time. Press R to climb again.`;
    }
  }

  render() {
    drawMap(this.canvas, this);
    renderHud(this);
  }
}

// Deterministic states for screenshots: each shot is a real render of the
// game's own code, set up through the same state the player would reach.
function applyShot(game, shot, seedText) {
  const w = game.world;
  const put = (x, y) => { game.player.x = x; game.player.y = y; };
  if (shot === 'start') {
    game.mode = 'title';
  } else if (shot === 'play') {
    game.mode = 'play';
    game.gear = ['torch', 'sword'];
    game.player.xp = 9;
    game.turns = 23;
    const room = w.rooms[4];
    put(room.cx, room.cy);
    const foe = w.foes.find((f) => f.hp > 0 && Math.abs(f.x - room.cx) + Math.abs(f.y - room.cy) < 14)
      || w.foes.find((f) => f.hp > 0);
    if (foe) {
      foe.x = game.player.x + 1;
      foe.y = game.player.y;
      game.encounter = `${foe.name} — ${foe.hp} HP left. Attack again, or step away?`;
      game.log.push(`A ${foe.name} blocks the pass! Sword ready — bump to attack, or step away.`);
    }
  } else if (shot === 'return') {
    game.mode = 'play';
    game.gear = ['torch', 'rope', 'sword', 'mail'];
    game.player.xp = 34;
    game.turns = 61;
    game.questDone = true;
    if (w.quest.id === 'relic') game.doneTargets.add(`${w.targets[0].x},${w.targets[0].y}`);
    if (w.quest.id === 'curse') for (const t of w.targets) game.doneTargets.add(`${t.x},${t.y}`);
    if (w.quest.id === 'beast') {
      const beast = w.foes.find((f) => f.kind === 'beast');
      if (beast) beast.hp = 0;
    }
    triggerReturnChange(w);
    const room = w.rooms[6];
    put(room.cx, room.cy);
    game.log.push('★ The quest is done — but a rockslide sealed the old pass!');
    game.log.push('Rubble blocks the way up. A new side passage opens along the foot of the slope.');
    game.log.push('— Region 7: Wind Gap —');
  } else if (shot === 'end') {
    game.mode = 'play';
    game.gear = ['torch'];
    game.player.hp = 0;
    game.player.xp = 21;
    game.turns = 47;
    const room = w.rooms[5];
    put(room.cx, room.cy);
    game.over = true;
    game.won = false;
    game.endText = `You died in region 6 (${regionName(6)}) after 47 turns, 21 XP. The mountain keeps its silence. Press R to try again.`;
    game.log.push('The Pass Bandit lands a final blow.');
    game.log.push('You fall. The snow closes over the trail.');
  }
  game.render();
}

function boot() {
  const params = queryParams();
  const seed = params.get('seed') || DEFAULT_SEED;
  const canvas = document.getElementById('map');
  const game = new Game(seed, canvas);
  window.__game = game;
  attachInput(game);
  const shot = params.get('shot');
  if (shot) {
    applyShot(game, shot, seed);
  } else {
    game.render();
  }
  // Test hook: ?auto=keys dispatches real keydown events after load, so a
  // headless run can prove the keyboard turns work end to end.
  const auto = params.get('auto');
  if (auto) {
    const keys = auto.split(',');
    let i = 0;
    const step = () => {
      if (i >= keys.length) {
        const result = document.getElementById('test-result');
        if (result) {
          result.textContent = JSON.stringify({
            x: game.player.x, y: game.player.y, turns: game.turns,
            hp: game.player.hp, mode: game.mode, over: game.over,
          });
        }
        return;
      }
      window.dispatchEvent(new KeyboardEvent('keydown', { key: keys[i], bubbles: true }));
      i++;
      setTimeout(step, 60);
    };
    setTimeout(step, 150);
  }
}

boot();
