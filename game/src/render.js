// Ember Clash — everything the eye sees: a neon rooftop at dusk, two fighters drawn
// from simple shapes with a pose per state, projectiles, sparks, and the HUD.
// The renderer only reads the world; it never changes it.
import { FIELD, FIGHTER, MOVES, PALETTE, FONT, DISPLAY_FONT } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SKYLINE_FAR = [0, 60, 120, 90, 170, 60, 130, 200, 90, 150, 70, 180, 110, 60, 140, 90, 160, 70, 120, 80];
const SKYLINE_NEAR = [0, 140, 90, 180, 120, 80, 160, 100, 190, 130, 90, 170, 110, 150, 80, 140, 100, 170, 120, 90];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSkyline(ctx, heights, colour, baseY, scale) {
  ctx.fillStyle = colour;
  let x = -20;
  for (let i = 0; i < heights.length; i += 1) {
    const w = 64 * scale;
    const h = heights[i] * scale;
    ctx.fillRect(x, baseY - h, w, h);
    if (i % 3 === 0) ctx.fillRect(x + w * 0.3, baseY - h - 14 * scale, w * 0.2, 14 * scale);
    if (i % 4 === 1) {
      ctx.fillStyle = '#ffd23f';
      for (let wy = baseY - h + 12; wy < baseY - 16; wy += 26) {
        if ((i * 7 + wy) % 3 === 0) ctx.fillRect(x + 10, wy, 8, 10);
      }
      ctx.fillStyle = colour;
    }
    x += w + 6;
  }
}

function drawArena(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 4);
  // Low sun and drifting clouds.
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1020, 300, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,179,71,0.18)';
  ctx.beginPath();
  ctx.arc(1020, 300, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(245,238,252,0.08)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((time * 12 + i * 340) % 1500) - 120;
    ctx.beginPath();
    ctx.ellipse(cx, 120 + i * 46, 90, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawSkyline(ctx, SKYLINE_FAR, PALETTE.skylineFar, FIELD.groundY, 1);
  drawSkyline(ctx, SKYLINE_NEAR, PALETTE.skylineNear, FIELD.groundY, 1.35);
  // Rooftop: slab, edge glow, hazard stripe, vents and braziers.
  ctx.fillStyle = PALETTE.roof;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.roofEdge;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
  ctx.fillStyle = '#c9a227';
  for (let x = 0; x < FIELD.width; x += 64) ctx.fillRect(x, FIELD.groundY + 8, 32, 5);
  ctx.fillStyle = '#241a33';
  ctx.fillRect(60, FIELD.groundY - 66, 90, 66);
  ctx.fillRect(1130, FIELD.groundY - 54, 80, 54);
  // Braziers with a living flame.
  for (const bx of [170, 1110]) {
    ctx.fillStyle = '#3a2b52';
    ctx.fillRect(bx - 16, FIELD.groundY - 34, 32, 34);
    const flicker = Math.sin(time * 9 + bx) * 4;
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath();
    ctx.moveTo(bx - 10, FIELD.groundY - 34);
    ctx.quadraticCurveTo(bx + flicker, FIELD.groundY - 62, bx + 10, FIELD.groundY - 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(bx - 5, FIELD.groundY - 34);
    ctx.quadraticCurveTo(bx - flicker, FIELD.groundY - 50, bx + 5, FIELD.groundY - 34);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFighter(ctx, f, time) {
  const def = f.def;
  const dir = f.facing;
  const x = f.x;
  const ground = f.y;
  const flash = f.flash > 0;
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(dir, 1);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 46, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.state === 'ko') {
    // Flat on the rooftop, one arm flung out, in the fighter's own colours so
    // the loser still reads against the dark roof.
    ctx.fillStyle = flash ? '#ffffff' : def.body;
    roundRect(ctx, -58, -18, 116, 26, 12);
    ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : def.trim;
    ctx.fillRect(-14, -18, 10, 26);
    ctx.fillStyle = flash ? '#ffffff' : def.body;
    ctx.beginPath();
    ctx.arc(52, -8, 17, 0, Math.PI * 2);
    ctx.fill();
    // Dizzy stars circling the head.
    ctx.fillStyle = PALETTE.gold;
    for (let i = 0; i < 3; i += 1) {
      const a = time * 2 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(52 + Math.cos(a) * 26, -8 + Math.sin(a) * 10 - 14, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const bob = f.state === 'idle' ? Math.sin(time * 3 + f.index * 2) * 2 : 0;
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkCycle) * 12 : 0;
  const lean = f.state === 'hit' ? -14 : f.state === 'block' ? 4 : f.state === 'win' ? -6 : 0;
  ctx.translate(lean, bob);
  const body = flash ? '#ffffff' : def.body;
  const dark = flash ? '#e8e8e8' : def.dark;
  const trim = flash ? '#ffffff' : def.trim;

  // Legs: a fighting stance, one forward, one back; a kick extends the front leg.
  ctx.fillStyle = dark;
  if (f.state === 'kick') {
    const ext = Math.sin(Math.min(1, f.stateTime / MOVES.kick.duration) * Math.PI) * 58;
    ctx.fillRect(-26, -58, 20, 58);
    ctx.fillRect(6, -52, 44 + ext, 16);
    ctx.fillStyle = trim;
    ctx.fillRect(46 + ext, -54, 12, 20);
  } else {
    ctx.fillRect(-30 + walkSwing * 0.4, -58, 20, 58);
    ctx.fillRect(10 - walkSwing * 0.4, -58, 20, 58);
  }
  // Belt and torso.
  ctx.fillStyle = body;
  roundRect(ctx, -26, -112, 52, 58, 10);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(-26, -60, 52, 8);
  // Chest emblem: a flame for Kira, a bolt for Volt.
  ctx.fillStyle = dark;
  if (f.def.id === 'kira') {
    ctx.beginPath();
    ctx.moveTo(0, -104);
    ctx.quadraticCurveTo(12, -92, 6, -82);
    ctx.quadraticCurveTo(2, -86, 0, -80);
    ctx.quadraticCurveTo(-2, -86, -6, -82);
    ctx.quadraticCurveTo(-12, -92, 0, -104);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(4, -104);
    ctx.lineTo(-6, -88);
    ctx.lineTo(0, -88);
    ctx.lineTo(-4, -78);
    ctx.lineTo(8, -94);
    ctx.lineTo(2, -94);
    ctx.closePath();
    ctx.fill();
  }

  // Head with a crest: flame hair for Kira, a swept bolt crest for Volt.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(2, -126, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = trim;
  if (f.def.id === 'kira') {
    ctx.beginPath();
    ctx.moveTo(-14, -132);
    ctx.quadraticCurveTo(-18, -152, -6, -146);
    ctx.quadraticCurveTo(-2, -158, 4, -146);
    ctx.quadraticCurveTo(12, -154, 14, -134);
    ctx.quadraticCurveTo(6, -140, -6, -138);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-12, -138);
    ctx.quadraticCurveTo(10, -156, 20, -138);
    ctx.quadraticCurveTo(4, -144, -12, -138);
    ctx.closePath();
    ctx.fill();
  }
  // Eyes, always facing the foe.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(8, -130, 7, 4);
  ctx.fillStyle = '#14101f';
  ctx.fillRect(12, -130, 3, 4);

  // Arms: guard up when blocking, extended on a punch, raised in victory.
  const punchExt = f.state === 'punch' ? Math.sin(Math.min(1, f.stateTime / MOVES.punch.duration) * Math.PI) * 46 : 0;
  const specialExt = f.state === 'special' ? Math.sin(Math.min(1, f.stateTime / MOVES.special.duration) * Math.PI) * 30 : 0;
  ctx.fillStyle = body;
  if (f.state === 'block') {
    ctx.fillRect(-2, -108, 16, 44);
    ctx.fillRect(6, -104, 34, 14);
    ctx.fillStyle = trim;
    ctx.fillRect(36, -106, 8, 18);
  } else if (f.state === 'win') {
    ctx.fillRect(-30, -108, 14, 40);
    ctx.fillRect(14, -152, 14, 46);
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(21, -154, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Rear arm tucked, front arm ready or striking.
    ctx.fillRect(-30, -106, 14, 38);
    ctx.fillRect(10, -104, 30 + punchExt + specialExt, 14);
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(14 + 30 + punchExt + specialExt, -97, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Special charge glow around the striking fist.
  if (f.state === 'special') {
    ctx.fillStyle = def.glow;
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 20);
    ctx.beginPath();
    ctx.arc(16 + 30 + specialExt, -97, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawProjectile(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const dir = Math.sign(p.vx);
  ctx.scale(dir, 1);
  ctx.fillStyle = p.colour;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(8, 0, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.font = `700 20px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, fighter, flip) {
  const frac = Math.max(0, fighter.health / FIGHTER.maxHealth);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 3, y - 3, w + 6, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#3a2b52';
  ctx.fillRect(x, y, w, 20);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (flip) {
    grad.addColorStop(0, '#ff9d4d');
    grad.addColorStop(1, '#ff4d4d');
  } else {
    grad.addColorStop(0, '#ff4d4d');
    grad.addColorStop(1, '#ff9d4d');
  }
  ctx.fillStyle = frac > 0.25 ? grad : PALETTE.red;
  const bw = w * frac;
  ctx.fillRect(flip ? x + w - bw : x, y, bw, 20);
  // Meter under the health bar.
  ctx.fillStyle = PALETTE.meterEmpty;
  ctx.fillRect(x, y + 28, w, 8);
  ctx.fillStyle = fighter.meter >= 50 ? PALETTE.meter : '#8a7a3d';
  ctx.fillRect(x, y + 28, w * (fighter.meter / FIGHTER.maxMeter), 8);
  if (fighter.meter >= 50) {
    // Tucked against the inner end of the meter bar, clear of the round pips.
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = flip ? 'left' : 'right';
    ctx.fillText('SPECIAL READY', flip ? x : x + w, y + 52);
  }
}

function drawHUD(ctx, state) {
  const [a, b] = state.fighters;
  ctx.textAlign = 'left';
  ctx.font = `800 22px ${DISPLAY_FONT}`;
  ctx.fillStyle = a.def.trim;
  ctx.fillText(a.def.name, 40, 34);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(a.def.title, 40, 54);
  ctx.textAlign = 'right';
  ctx.font = `800 22px ${DISPLAY_FONT}`;
  ctx.fillStyle = b.def.trim;
  ctx.fillText(b.def.name, FIELD.width - 40, 34);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(b.def.title, FIELD.width - 40, 54);

  healthBar(ctx, 40, 64, 480, a, false);
  healthBar(ctx, FIELD.width - 520, 64, 480, b, true);

  // Round pips beside each health bar.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < a.wins ? PALETTE.gold : '#3a2b52';
    ctx.beginPath();
    ctx.arc(52 + i * 26, 116, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.wins ? PALETTE.gold : '#3a2b52';
    ctx.beginPath();
    ctx.arc(FIELD.width - 52 - i * 26, 116, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Timer in a hexagonal badge.
  ctx.fillStyle = '#14101f';
  ctx.beginPath();
  ctx.moveTo(608, 58);
  ctx.lineTo(672, 58);
  ctx.lineTo(688, 84);
  ctx.lineTo(672, 110);
  ctx.lineTo(608, 110);
  ctx.lineTo(592, 84);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = state.timer <= 10 ? PALETTE.red : PALETTE.text;
  ctx.font = `800 34px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(state.timer)), 640, 97);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText(`ROUND ${state.round}`, 640, 130);
}

function drawBanner(ctx, state, time) {
  if (!state.banner) return;
  const show = state.phase === PHASE_INTRO || state.phase === PHASE_ROUND_END || state.phase === PHASE_MATCH_END
    || (state.phase === PHASE_FIGHT && state.phaseTime < 0.7 && state.banner === 'FIGHT!');
  if (!show) return;
  const scale = 1 + Math.max(0, 0.25 - state.phaseTime) * 0.6;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.font = `900 84px ${DISPLAY_FONT}`;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(state.banner, 4, 6);
  const grad = ctx.createLinearGradient(0, -60, 0, 20);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.5, '#ffc857');
  grad.addColorStop(1, '#ff7a3c');
  ctx.fillStyle = grad;
  ctx.fillText(state.banner, 0, 0);
  ctx.font = `600 22px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  if (state.bannerSub) ctx.fillText(state.bannerSub, 0, 44);
  ctx.restore();
}

function drawControlsHint(ctx) {
  ctx.textAlign = 'center';
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = 'rgba(245,238,252,0.75)';
  ctx.fillText('P1 — A/D move · W jump · S block · F punch · G kick · H special', 640, 688);
  ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ block · K punch · L kick · . special', 640, 710);
}

function drawTitle(ctx, state, time) {
  drawArena(ctx, time);
  // Both fighters idle on the rooftop under the title.
  for (const f of state.fighters) drawFighter(ctx, f, time);
  ctx.fillStyle = 'rgba(13,10,24,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.font = `900 110px ${DISPLAY_FONT}`;
  const grad = ctx.createLinearGradient(0, 130, 0, 240);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.5, '#ff7a3c');
  grad.addColorStop(1, '#e8492f');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', 640, 232);
  ctx.font = `700 26px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('A two-player fighting game — one keyboard, two fighters', 640, 278);
  const pulse = 0.65 + 0.35 * Math.sin(time * 4);
  ctx.globalAlpha = pulse;
  ctx.font = `800 24px ${DISPLAY_FONT}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('PRESS ENTER TO FIGHT', 640, 360);
  ctx.globalAlpha = 1;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('KIRA the Ember Brawler  vs  VOLT the Storm Duelist  ·  Best of 3 rounds  ·  60 seconds a round', 640, 400);
  drawControlsHint(ctx);
}

function drawOver(ctx, state) {
  // A strip on the floor below the fighters' feet, so the winner's pose and the
  // loser on the rooftop stay visible above it.
  ctx.fillStyle = 'rgba(13,10,24,0.55)';
  ctx.fillRect(0, 628, FIELD.width, 92);
  ctx.textAlign = 'center';
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('Press ENTER for a rematch', 640, 662);
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  const winner = state.fighters[state.winner ?? 0];
  ctx.fillText(`${winner.def.name} — ${winner.def.title} — wins the match ${winner.wins}–${state.fighters[1 - (state.winner ?? 0)].wins}`, 640, 690);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(state, screen, time, record) {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    if (screen === SCREEN_TITLE) {
      drawTitle(ctx, state, time);
    } else {
      drawArena(ctx, time);
      for (const f of state.fighters) drawFighter(ctx, f, time);
      for (const p of state.projectiles) drawProjectile(ctx, p);
      drawParticles(ctx, state);
      drawHUD(ctx, state);
      drawBanner(ctx, state, time);
      if (screen === SCREEN_PLAY) drawControlsHint(ctx);
      if (screen === SCREEN_OVER) {
        drawOver(ctx, state, time);
      }
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(13,10,24,0.6)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        ctx.textAlign = 'center';
        ctx.font = `900 64px ${DISPLAY_FONT}`;
        ctx.fillStyle = PALETTE.text;
        ctx.fillText('PAUSED', 640, 340);
        ctx.font = `600 20px ${FONT}`;
        ctx.fillStyle = PALETTE.muted;
        ctx.fillText('Press P or Escape to resume', 640, 384);
      }
    }
    ctx.restore();
    if (record) {
      ctx.textAlign = 'right';
      ctx.font = `600 14px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(record, FIELD.width - 16, FIELD.height - 12);
    }
  }

  return { draw };
}
