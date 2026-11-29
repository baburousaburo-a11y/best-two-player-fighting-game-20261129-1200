// Ember Clash — the fight itself: two fighters, physics, moves with distinct reach
// and recovery, blocking, meter, projectiles, rounds and a match winner.
// The world advances in fixed steps and reports events; rendering never touches it.
import { FIELD, FIGHTER, FIGHTERS, MOVES, PROJECTILE, ROUND_SECONDS, ROUNDS_TO_WIN, STEP } from './config.js';
import { randomRange } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_MATCH_END = 16;
export const EVENT_SPECIAL = 32;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'round-end';
export const PHASE_MATCH_END = 'match-end';

const INTRO_SECONDS = 1.6;
const ROUND_END_SECONDS = 2.4;
const MIN_GAP = 8;

function makeFighter(def, index, x) {
  return {
    def,
    index,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    health: FIGHTER.maxHealth,
    meter: 0,
    state: 'idle',
    stateTime: 0,
    attack: null,
    attackHasHit: false,
    wins: 0,
    onGround: true,
    blocking: false,
    flash: 0,
    // Seconds after a hit during which no further blow lands: without it one
    // punch chains into the next forever and a round ends in seconds.
    invuln: 0,
    walkCycle: 0,
  };
}

export function createWorld(random) {
  const state = {
    fighters: [makeFighter(FIGHTERS[0], 0, 380), makeFighter(FIGHTERS[1], 1, 900)],
    round: 1,
    phase: PHASE_INTRO,
    phaseTime: 0,
    timer: ROUND_SECONDS,
    projectiles: [],
    particles: [],
    floats: [],
    hitstop: 0,
    shake: 0,
    time: 0,
    winner: null,
    roundWinner: null,
    banner: '',
    bannerSub: '',
  };

  function resetPositions() {
    const [a, b] = state.fighters;
    a.x = 380; b.x = 900;
    for (const f of state.fighters) {
      f.y = FIELD.groundY; f.vx = 0; f.vy = 0; f.health = FIGHTER.maxHealth; f.meter = 0;
      f.state = 'idle'; f.stateTime = 0; f.attack = null; f.attackHasHit = false;
      f.onGround = true; f.blocking = false; f.flash = 0; f.invuln = 0;
    }
    state.projectiles.length = 0;
    state.particles.length = 0;
    state.floats.length = 0;
    state.hitstop = 0;
    state.shake = 0;
    state.timer = ROUND_SECONDS;
    state.roundWinner = null;
  }

  function reset() {
    state.fighters[0].wins = 0;
    state.fighters[1].wins = 0;
    state.round = 1;
    state.winner = null;
    resetPositions();
    state.phase = PHASE_INTRO;
    state.phaseTime = 0;
    state.banner = 'ROUND 1';
    state.bannerSub = 'First to 2 rounds takes the match';
    state.time = 0;
  }

  function spawnSparks(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = randomRange(random, 0, Math.PI * 2);
      const v = randomRange(random, speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
        life: randomRange(random, 0.25, 0.6), maxLife: 0.6, size: randomRange(random, 3, 7), colour,
      });
    }
  }

  function spawnDust(x, y) {
    for (let i = 0; i < 5; i += 1) {
      state.particles.push({
        x: x + randomRange(random, -14, 14), y: y - randomRange(random, 0, 6),
        vx: randomRange(random, -50, 50), vy: randomRange(random, -30, -5),
        life: randomRange(random, 0.3, 0.55), maxLife: 0.55, size: randomRange(random, 4, 8), colour: '#8d7fb0',
      });
    }
  }

  function addFloat(x, y, text, colour) {
    state.floats.push({ x, y, text, colour, life: 0.8, maxLife: 0.8 });
  }

  function startAttack(fighter, moveName) {
    const move = MOVES[moveName];
    const damage = moveName === 'punch' ? fighter.def.punchDamage
      : moveName === 'kick' ? fighter.def.kickDamage : move.damage;
    fighter.state = moveName;
    fighter.stateTime = 0;
    fighter.vx = 0;
    fighter.attack = { ...move, name: moveName, damage };
    fighter.attackHasHit = false;
    if (moveName === 'special') fighter.meter = Math.max(0, fighter.meter + move.meter);
  }

  /** Resolve one attack's hit against the other fighter, honouring a held guard. */
  function resolveHit(attacker, victim, move) {
    if (victim.invuln > 0) return 0;
    const facing = attacker.facing;
    const inFront = facing === 1 ? victim.x > attacker.x : victim.x < attacker.x;
    const gap = Math.abs(victim.x - attacker.x) - FIGHTER.width / 2;
    if (!inFront || gap > move.reach) return 0;
    const guarding = victim.blocking && victim.onGround && victim.facing === -facing
      && victim.state !== 'hit' && victim.state !== 'ko';
    let events = 0;
    if (guarding) {
      victim.health = Math.max(0, victim.health - FIGHTER.chip);
      victim.vx = facing * 90;
      victim.state = 'block'; victim.stateTime = 0;
      spawnSparks(victim.x - facing * 30, victim.y - 90, '#bcd6ff', 6, 200);
      addFloat(victim.x, victim.y - 170, 'BLOCK', '#bcd6ff');
      state.hitstop = FIGHTER.hitstop * 0.5;
      events |= EVENT_BLOCKED;
    } else {
      victim.health = Math.max(0, victim.health - move.damage);
      victim.vx = facing * move.knockback;
      victim.vy = -140;
      victim.onGround = false;
      victim.state = 'hit'; victim.stateTime = 0;
      victim.flash = 0.18;
      victim.invuln = 0.6;
      attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + move.meter);
      victim.meter = Math.min(FIGHTER.maxMeter, victim.meter + move.meter * 0.5);
      spawnSparks(victim.x - facing * 20, victim.y - 95, attacker.def.accent, 14, 380);
      addFloat(victim.x, victim.y - 175, `-${move.damage}`, '#ffffff');
      state.hitstop = FIGHTER.hitstop;
      state.shake = 7;
      events |= EVENT_HIT;
    }
    return events;
  }

  function updateFighter(fighter, foe, pad, dt) {
    fighter.stateTime += dt;
    if (fighter.flash > 0) fighter.flash -= dt;
    if (fighter.invuln > 0) fighter.invuln -= dt;
    if (fighter.state === 'ko' || fighter.state === 'win') return;

    const busy = ['punch', 'kick', 'special', 'hit'].includes(fighter.state);
    const busyDone = busy && fighter.stateTime >= (fighter.attack?.duration ?? FIGHTER.hitstun);
    if (busyDone) {
      fighter.state = 'idle';
      fighter.stateTime = 0;
      fighter.attack = null;
    }
    if (fighter.state === 'hit' && fighter.stateTime >= FIGHTER.hitstun) {
      fighter.state = 'idle';
      fighter.stateTime = 0;
    }

    // A fresh attack's hit lands once, inside its active window.
    if (fighter.attack && !fighter.attackHasHit
      && fighter.stateTime >= fighter.attack.hitAt
      && fighter.stateTime <= fighter.attack.hitAt + fighter.attack.hitFor) {
      fighter.attackHasHit = true;
      const events = resolveHit(fighter, foe, fighter.attack);
      if (events) fighter._events = (fighter._events ?? 0) | events;
      if (fighter.attack.name === 'special') {
        state.projectiles.push({
          x: fighter.x + fighter.facing * 60, y: fighter.y - 96, vx: fighter.facing * PROJECTILE.speed,
          owner: fighter.index, colour: fighter.def.glow, life: 1.6,
        });
        spawnSparks(fighter.x + fighter.facing * 70, fighter.y - 96, fighter.def.accent, 10, 300);
        fighter._events = (fighter._events ?? 0) | EVENT_SPECIAL;
      }
    }

    if (['punch', 'kick', 'special', 'hit'].includes(fighter.state)) return;

    // Facing always tracks the opponent while standing.
    fighter.facing = foe.x >= fighter.x ? 1 : -1;

    fighter.blocking = pad.block && fighter.onGround;
    if (fighter.blocking) {
      fighter.state = 'block';
      fighter.vx = 0;
      return;
    }

    if (pad.punch) { startAttack(fighter, 'punch'); return; }
    if (pad.kick) { startAttack(fighter, 'kick'); return; }
    if (pad.special && fighter.meter >= 50) { startAttack(fighter, 'special'); return; }

    if (pad.jump && fighter.onGround) {
      fighter.vy = -FIGHTER.jumpSpeed;
      fighter.onGround = false;
      fighter.state = 'jump';
      spawnDust(fighter.x, fighter.y);
      return;
    }

    if (pad.move !== 0) {
      fighter.vx = pad.move * fighter.def.walkSpeed;
      fighter.state = 'walk';
      fighter.walkCycle += dt * 11;
    } else {
      fighter.vx = 0;
      fighter.state = 'idle';
    }
  }

  function integrate(fighter, dt) {
    fighter.x += fighter.vx * dt;
    if (!fighter.onGround || fighter.vy !== 0) {
      fighter.vy += FIGHTER.gravity * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        if (!fighter.onGround) spawnDust(fighter.x, fighter.y);
        fighter.onGround = true;
        if (fighter.state === 'jump') { fighter.state = 'idle'; fighter.stateTime = 0; }
      }
    }
    fighter.x = Math.max(50, Math.min(FIELD.width - 50, fighter.x));
    // Fighters cannot pass through each other: push them apart.
    const foe = state.fighters[1 - fighter.index];
    const gap = foe.x - fighter.x;
    if (Math.abs(gap) < FIGHTER.width - MIN_GAP && Math.abs(fighter.y - foe.y) < 120) {
      const push = ((FIGHTER.width - MIN_GAP) - Math.abs(gap)) / 2;
      fighter.x -= Math.sign(gap || 1) * push;
      foe.x += Math.sign(gap || 1) * push;
    }
    // Friction on knockback while grounded; a standing fighter does not slide.
    if (fighter.onGround && fighter.state === 'hit') fighter.vx *= 0.86;
    if (fighter.onGround && (fighter.state === 'idle' || fighter.state === 'block')) fighter.vx = 0;
  }

  function updateProjectiles(dt) {
    let events = 0;
    for (const p of state.projectiles) {
      p.x += p.vx * dt;
      p.life -= dt;
      state.particles.push({
        x: p.x - Math.sign(p.vx) * 20, y: p.y + randomRange(random, -8, 8),
        vx: -p.vx * 0.08, vy: randomRange(random, -20, 20),
        life: 0.3, maxLife: 0.3, size: randomRange(random, 3, 6), colour: p.colour,
      });
      const victim = state.fighters[1 - p.owner];
      const attacker = state.fighters[p.owner];
      if (p.life > 0 && Math.abs(p.x - victim.x) < FIGHTER.width / 2 + PROJECTILE.width / 2
        && p.y > victim.y - FIGHTER.height && p.y < victim.y) {
        p.life = 0;
        if (victim.invuln > 0) {
          spawnSparks(p.x, p.y, attacker.def.accent, 5, 200);
          continue;
        }
        const guarding = victim.blocking && victim.onGround && victim.facing === -Math.sign(p.vx);
        if (guarding) {
          victim.health = Math.max(0, victim.health - FIGHTER.chip);
          victim.vx = Math.sign(p.vx) * 90;
          spawnSparks(p.x, p.y, '#bcd6ff', 6, 200);
          events |= EVENT_BLOCKED;
        } else {
          victim.health = Math.max(0, victim.health - PROJECTILE.damage);
          victim.vx = Math.sign(p.vx) * PROJECTILE.knockback;
          victim.vy = -140; victim.onGround = false;
          victim.state = 'hit'; victim.stateTime = 0; victim.flash = 0.18;
          victim.invuln = 0.6;
          attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + 8);
          spawnSparks(p.x, p.y, attacker.def.accent, 16, 420);
          addFloat(victim.x, victim.y - 175, `-${PROJECTILE.damage}`, '#ffffff');
          state.hitstop = FIGHTER.hitstop;
          state.shake = 8;
          events |= EVENT_HIT;
        }
      }
    }
    state.projectiles = state.projectiles.filter((p) => p.life > 0 && p.x > -60 && p.x < FIELD.width + 60);
    return events;
  }

  function updateParticles(dt) {
    for (const p of state.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const f of state.floats) { f.y -= 55 * dt; f.life -= dt; }
    state.floats = state.floats.filter((f) => f.life > 0);
  }

  function endRound(winnerIndex, byTimeout) {
    const winner = state.fighters[winnerIndex];
    const loser = state.fighters[1 - winnerIndex];
    winner.wins += 1;
    loser.state = 'ko'; loser.stateTime = 0; loser.vx = 0;
    winner.state = 'win'; winner.stateTime = 0;
    state.roundWinner = winnerIndex;
    state.phase = PHASE_ROUND_END;
    state.phaseTime = 0;
    state.banner = byTimeout ? 'TIME UP!' : 'K.O.!';
    state.bannerSub = `${winner.def.name} takes round ${state.round}`;
    spawnSparks(loser.x, loser.y - 90, winner.def.accent, 22, 460);
    if (winner.wins >= ROUNDS_TO_WIN) {
      state.winner = winnerIndex;
      state.phase = PHASE_MATCH_END;
      state.banner = `${winner.def.name} WINS!`;
      state.bannerSub = `${winner.wins} — ${loser.wins} · ${winner.def.specialName} seals the match`;
      return EVENT_ROUND_END | EVENT_KO;
    }
    return EVENT_ROUND_END | EVENT_KO;
  }

  function step(dt, pads, attract) {
    state.time += dt;
    let events = 0;
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      updateParticles(dt);
      return events;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    updateParticles(dt);

    if (state.phase === PHASE_INTRO) {
      state.phaseTime += dt;
      if (state.phaseTime >= INTRO_SECONDS) {
        state.phase = PHASE_FIGHT;
        state.phaseTime = 0;
        state.banner = 'FIGHT!';
        state.bannerSub = '';
      }
      return events;
    }
    if (state.phase === PHASE_ROUND_END) {
      state.phaseTime += dt;
      // Nobody fights during the break, but a hit flash still has to fade.
      for (const f of state.fighters) if (f.flash > 0) f.flash -= dt;
      if (state.phaseTime >= ROUND_END_SECONDS) {
        state.round += 1;
        resetPositions();
        state.phase = PHASE_INTRO;
        state.phaseTime = 0;
        state.banner = `ROUND ${state.round}`;
        state.bannerSub = 'First to 2 rounds takes the match';
      }
      return events;
    }
    if (state.phase === PHASE_MATCH_END) {
      state.phaseTime += dt;
      for (const f of state.fighters) if (f.flash > 0) f.flash -= dt;
      return events;
    }

    // PHASE_FIGHT
    state.phaseTime += dt;
    state.timer -= dt;
    const [a, b] = state.fighters;
    a._events = 0; b._events = 0;
    updateFighter(a, b, pads[0], dt);
    updateFighter(b, a, pads[1], dt);
    events |= a._events ?? 0;
    events |= b._events ?? 0;
    integrate(a, dt);
    integrate(b, dt);
    events |= updateProjectiles(dt);

    if (a.health <= 0 || b.health <= 0) {
      const winnerIndex = a.health <= 0 ? 1 : 0;
      events |= endRound(winnerIndex, false);
    } else if (state.timer <= 0) {
      state.timer = 0;
      const winnerIndex = a.health === b.health ? (a.x < b.x ? 0 : 1) : (a.health > b.health ? 0 : 1);
      events |= endRound(winnerIndex, true);
    }
    return events;
  }

  return { state, step, reset, resetPositions };
}
