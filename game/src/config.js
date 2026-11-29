// Ember Clash — every tuning number, colour and fighter definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 606 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long before the fighter with more health takes it. */
export const ROUND_SECONDS = 60;

/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  width: 64,
  height: 132,
  walkSpeed: 300,
  jumpSpeed: 780,
  gravity: 2100,
  maxHealth: 100,
  maxMeter: 100,
  // A hit freezes both fighters for this many seconds (hitstop), so impacts read.
  hitstop: 0.055,
  // Seconds of control lost after being hit.
  hitstun: 0.32,
  blockstun: 0.16,
  // Damage blocked by a good guard: only a chip of the blow gets through.
  chip: 1,
};

/**
 * Each move: how long it lasts, when its hit lands, how far it reaches, how hard
 * it hits, how far it throws the victim, and how much meter it builds.
 * Punch is fast and short, kick is slower with longer reach and heavier knockback,
 * and the special spends half a meter on a fireball / lightning bolt.
 */
export const MOVES = {
  punch: { duration: 0.24, hitAt: 0.08, hitFor: 0.06, reach: 92, damage: 6, knockback: 250, meter: 7, height: 96 },
  kick: { duration: 0.38, hitAt: 0.14, hitFor: 0.08, reach: 122, damage: 10, knockback: 400, meter: 10, height: 84 },
  special: { duration: 0.5, hitAt: 0.2, hitFor: 0.06, reach: 90, damage: 16, knockback: 420, meter: -50, height: 96 },
};

export const PROJECTILE = { speed: 620, width: 46, height: 30, damage: 16, knockback: 380 };

/** The two fighters: different bodies, colours, reach and temperament. */
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'Ember Brawler',
    body: '#e8492f',
    dark: '#8f2413',
    trim: '#ffb347',
    accent: '#ff7a3c',
    glow: '#ff5a26',
    // Slightly heavier punches, a touch slower on her feet.
    walkSpeed: 285,
    punchDamage: 7,
    kickDamage: 11,
    specialName: 'Ember Wave',
  },
  {
    id: 'volt',
    name: 'VOLT',
    title: 'Storm Duelist',
    body: '#2f7fe8',
    dark: '#123a75',
    trim: '#7fe7ff',
    accent: '#4cc9ff',
    glow: '#2fa8ff',
    // Quicker feet, lighter blows, a faster special.
    walkSpeed: 325,
    punchDamage: 6,
    kickDamage: 9,
    specialName: 'Storm Bolt',
  },
];

/** Keyboard map: one keyboard, two fighters. P1 on WASD + F/G/H, P2 on arrows + K/L/. */
export const KEYS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'KeyK', kick: 'KeyL', special: 'Period' },
};

export const PALETTE = {
  backdrop: '#0d0a18',
  skyTop: '#241a4d',
  skyMid: '#4a2358',
  skyLow: '#8a3b4d',
  sun: '#ffb347',
  skylineFar: '#2c2140',
  skylineNear: '#1a1228',
  roof: '#241a33',
  roofEdge: '#3a2b52',
  floor: '#171022',
  panel: '#14101f',
  panelEdge: '#3d3358',
  text: '#f5eefc',
  muted: '#a89cc4',
  gold: '#ffc857',
  red: '#ff4d4d',
  green: '#57e389',
  meter: '#ffd23f',
  meterEmpty: '#2c2440',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const DISPLAY_FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
