// Ember Clash — boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused and
// match over. A rematch restarts from round 1.
//
// ?seed=N fixes the match. ?shot=title|fight|special|ko (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END, PHASE_MATCH_END } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// A handle for automated play-testing (and nothing else): the world, readable
// from the page so a test can press keys and watch health and positions move.
window.__emberClash = { world };

function readRecord() {
  try {
    return JSON.parse(window.localStorage.getItem(RECORD_KEY) ?? 'null') ?? { kira: 0, volt: 0 };
  } catch {
    return { kira: 0, volt: 0 };
  }
}

function saveRecord(value) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(value));
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function recordLine(record) {
  return `Match record — KIRA ${record.kira} · VOLT ${record.volt}`;
}

function runShot(name) {
  const scene = stageShot(name, world, createRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world.state.time, recordLine(readRecord()));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let record = readRecord();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each round.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Round 1. Kira versus Volt. Fight!');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const winner = world.state.fighters[world.state.winner ?? 0];
    const key = winner.def.id;
    record = { ...record, [key]: (record[key] ?? 0) + 1 };
    saveRecord(record);
    announce(`${winner.def.name} wins the match. Press Enter for a rematch.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startMatch();
    else if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, [{ move: 0 }, { move: 0 }], true);
      return;
    }
    input.poll();
    const events = world.step(STEP, input.pads, false);
    if (events & EVENT_ROUND_END) {
      const winner = world.state.fighters[world.state.roundWinner ?? 0];
      announce(`${winner.def.name} takes round ${world.state.round}.`);
    }
    if (events & EVENT_HIT) announce('Hit!');
    if (events & EVENT_KO) announce('Knockout!');
    if (world.state.phase === PHASE_MATCH_END) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, world.state.time, recordLine(record));
  }

  // Leaving the tab pauses a running match rather than letting a round run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Two players, one keyboard. Press Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
