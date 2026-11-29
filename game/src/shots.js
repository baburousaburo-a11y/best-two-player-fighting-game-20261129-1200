// The screenshot scenes behind ?shot=title|fight|special|ko. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot that plays both fighters (walk into range, strike, block sometimes, jump
// sometimes), so every frame is what a real match looks like and the same seed always
// gives the same frame.
import { STEP } from './config.js';
import { PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 2;
const FIGHT_SECONDS = 9;
const SPECIAL_SECONDS = 8;
const KO_LIMIT_SECONDS = 240;
const SAMPLE = 1 / 30;

/** A pad for one fighter: what the autopilot wants this step. */
function emptyPad() {
  return { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
}

/** Steer one fighter: close the gap, strike in range, guard now and then, leap rarely. */
function autopilot(fighter, foe, random, aggressive) {
  const pad = emptyPad();
  const gap = Math.abs(foe.x - fighter.x) - 32;
  const inPunch = gap <= 92;
  const inKick = gap <= 122;
  if (fighter.state === 'hit' || fighter.state === 'ko') return pad;
  // Guard against an incoming blow about half the time: without it the first
  // fighter to land a hit chains the other into the corner.
  if ((foe.state === 'punch' || foe.state === 'kick' || foe.state === 'special') && random() < 0.5) {
    pad.block = true;
    return pad;
  }
  if (fighter.meter >= 50 && gap > 200 && random() < 0.25) {
    pad.special = true;
    return pad;
  }
  if (random() < 0.06) pad.block = true;
  if (inKick && random() < (aggressive ? 0.55 : 0.4)) {
    pad.kick = true;
    return pad;
  }
  if (inPunch && random() < 0.5) {
    pad.punch = true;
    return pad;
  }
  if (gap > 100) pad.move = foe.x > fighter.x ? 1 : -1;
  else if (gap < 60 && random() < 0.3) pad.move = foe.x > fighter.x ? -1 : 1;
  if (random() < 0.02) pad.jump = true;
  return pad;
}

/** Advance the world for `seconds`, both fighters on autopilot. */
function playForward(world, seconds, random, aggressive) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const [a, b] = world.state.fighters;
    const pads = [autopilot(a, b, random, aggressive), autopilot(b, a, random, aggressive)];
    world.step(STEP, pads, true);
    if (world.state.phase === PHASE_ROUND_END || world.state.phase === PHASE_MATCH_END) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * title: the title screen over two idle fighters. fight: mid-round, both hurt and
 * trading blows. special: a special projectile flying with sparks in the air.
 * ko: the match decided, the loser down, the winner's banner up.
 */
export function stageShot(name, world, random) {
  world.reset();
  if (name === 'fight') {
    playForward(world, FIGHT_SECONDS, random, true);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'special') {
    // Fight until both meters are charged, then let a special fly. If the bout
    // somehow ended first, set the scene up directly from the game's own state:
    // a charged Kira throwing her Ember Wave at a hurt Volt.
    playForward(world, SPECIAL_SECONDS, random, true);
    const [a, b] = world.state.fighters;
    if (world.state.phase !== PHASE_FIGHT) {
      world.reset();
      world.state.phase = PHASE_FIGHT;
      world.state.phaseTime = 1;
      world.state.timer = 51;
      world.state.banner = '';
      a.x = 500; b.x = 820;
      a.facing = 1; b.facing = -1;
      a.health = 78; b.health = 62;
      a.meter = 100; b.meter = 34;
    }
    if (world.state.projectiles.length === 0) {
      a.meter = 100;
      a.state = 'special';
      a.stateTime = 0.2;
      a.attack = { duration: 0.5, hitAt: 0.2, hitFor: 0.06, reach: 90, damage: 16, knockback: 420, meter: -50, name: 'special' };
      a.attackHasHit = true;
      world.state.projectiles.push({ x: a.x + a.facing * 120, y: a.y - 96, vx: a.facing * 620, owner: 0, colour: a.def.glow, life: 1.6 });
      b.health = Math.min(b.health, 62);
      a.health = Math.min(a.health, 78);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'ko') {
    // A one-sided beating: the second fighter barely fights back. The world's own
    // round-end handling carries the match into round 2, where it ends the same way.
    const steps = Math.floor(KO_LIMIT_SECONDS / STEP);
    for (let index = 0; index < steps; index += 1) {
      const [a, b] = world.state.fighters;
      const pads = [autopilot(a, b, random, true), emptyPad()];
      if (index % 90 === 0) pads[1].block = true;
      world.step(STEP, pads, true);
      if (world.state.phase === PHASE_MATCH_END) break;
    }
    // Frame the ending: the winner in her victory pose on the left, the loser
    // down on the rooftop on the right, both clear of the screen's edge.
    const [winner, loser] = world.state.fighters;
    winner.x = 480;
    winner.facing = 1;
    loser.x = 830;
    loser.facing = -1;
    // The match is over, so nothing decrements the hit flash any more: clear it,
    // or the loser would lie there glowing white from the final blow.
    winner.flash = 0;
    loser.flash = 0;
    world.state.floats.length = 0;
    return { screen: SCREEN_OVER };
  }
  // title (and any unknown name): idle fighters under the title.
  for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) world.step(STEP, [emptyPad(), emptyPad()], true);
  return { screen: SCREEN_TITLE };
}
