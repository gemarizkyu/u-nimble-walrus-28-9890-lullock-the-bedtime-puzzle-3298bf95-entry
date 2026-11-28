// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The session moves between five screens: title, play, paused, breathing cue and
// goodnight. There is no score, no timer and no fail state anywhere in this loop.
//
// ?seed=N fixes the night's arrangement. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { RING, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BREATHE, EVENT_NIGHT, EVENT_SETTLE, PHASE_BREATHE, PHASE_NIGHT, PHASE_PLAY } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_BREATHE, SCREEN_NIGHT, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** The fastest steer, in radians per second, that a drag can ask for. */
const MAX_STEER_RAD = (RING.maxSteerDeg * Math.PI) / 180;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, { x: RING.cx, y: RING.cy });
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastQuiet = 1;
  let lastBreathingIn = true;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each settle.
  function announce(message) {
    status.textContent = message;
  }

  function startSession() {
    world.reset();
    world.start();
    screen = SCREEN_PLAY;
    lastQuiet = 1;
    lastBreathingIn = true;
    sound.begin();
    sound.setQuiet(1);
    announce('A quiet night begins. Turn the ring, slowly.');
  }

  function endSession() {
    screen = SCREEN_NIGHT;
    announce('Sleep well. The ring is full and the night is quiet.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && (screen === SCREEN_NIGHT || screen === SCREEN_BREATHE)) {
      startSession();
      return;
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) {
      startSession();
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_NIGHT) {
      startSession();
    } else if (actions & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_BREATHE)) {
      screen = SCREEN_PAUSED;
      announce('Paused. The night will wait for you.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Drifting on.');
    }
  }

  /** The steering for this step: keys plus the drag's turn, capped at the gentle maximum. */
  function steer() {
    const keys = input.direction();
    const drag = input.dragRate() / MAX_STEER_RAD;
    const combined = keys + drag;
    return Math.max(-1, Math.min(1, combined));
  }

  function step() {
    const events = world.step(STEP, screen === SCREEN_PLAY ? steer() : 0);
    input.decayDrag(STEP);
    if (world.state.quiet !== lastQuiet) {
      lastQuiet = world.state.quiet;
      sound.setQuiet(lastQuiet);
    }
    if (events & EVENT_SETTLE) {
      sound.chime(world.state.settledCount);
      announce(`A mote settled. ${world.state.settledCount} of 6 resting now.`);
    }
    if (events & EVENT_BREATHE) {
      screen = SCREEN_BREATHE;
      announce('All six motes rest. Breathe with the circle, slowly.');
    }
    if (events & EVENT_NIGHT) endSession();
    if (screen === SCREEN_BREATHE) {
      const breathingIn = world.breathingIn();
      if (breathingIn !== lastBreathingIn) {
        lastBreathingIn = breathingIn;
        sound.breathSwell(breathingIn);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    const running = screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_BREATHE;
    if (running) {
      while (accumulator >= STEP && running) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, world);
  }

  // Leaving the tab pauses a running session rather than letting the ring turn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (screen === SCREEN_PLAY || screen === SCREEN_BREATHE)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lullock. Press Space or click to begin a quiet night.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
