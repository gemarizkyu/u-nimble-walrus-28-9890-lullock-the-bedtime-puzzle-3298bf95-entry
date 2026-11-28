// The game's rules and state, with no drawing and no browser in it: the ring, its
// six moon motes and their nests, the slow dimming and quieting, and the breathing
// cue that closes the session. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.
import { BREATH, DIM_MAX, FIELD, MIN_GAP_DEG, MOTES, QUIET_MIN, RING, SETTLE_TOLERANCE_DEG } from './config.js';

export const EVENT_SETTLE = 1;
export const EVENT_BREATHE = 2;
export const EVENT_NIGHT = 4;

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_BREATHE = 'breathe';
export const PHASE_NIGHT = 'night';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/** Wrap an angle to [-PI, PI). */
function wrapAngle(angle) {
  let a = angle % TAU;
  if (a >= Math.PI) a -= TAU;
  if (a < -Math.PI) a += TAU;
  return a;
}

/** The shortest signed distance from angle `from` to angle `to`. */
function angleDiff(from, to) {
  return wrapAngle(to - from);
}

export function createWorld(random) {
  // One quiet sky, seeded once: stars that twinkle through the whole session.
  const stars = [];
  for (let index = 0; index < 110; index += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height * 0.72,
      radius: 0.6 + random() * 1.4,
      phase: random() * TAU,
      speed: 0.2 + random() * 0.5,
    });
  }

  const motes = [];
  for (let index = 0; index < MOTES; index += 1) {
    motes.push({ offset: 0, nest: 0, settled: false, glow: 0 });
  }

  const state = {
    phase: PHASE_TITLE,
    ringAngle: 0,
    steerVel: 0,
    motes,
    stars,
    settledCount: 0,
    elapsed: 0,
    dim: 0,
    quiet: 1,
    breathIndex: 0,
    breathTime: 0,
  };

  function placeRing() {
    // Nests and motes share the same six sectors of the ring, each pair a little
    // apart inside its sector, so turning the ring settles one mote at a time and
    // no two nests ever crowd each other.
    const sector = TAU / MOTES;
    for (let index = 0; index < MOTES; index += 1) {
      const centre = index * sector + random() * sector * 0.4;
      const nestJitter = (random() - 0.5) * (sector - MIN_GAP_DEG * DEG * 2);
      const moteJitter = (random() - 0.5) * (sector - MIN_GAP_DEG * DEG * 2);
      motes[index].nest = centre + nestJitter;
      motes[index].offset = centre + moteJitter;
      motes[index].settled = false;
      motes[index].glow = 0;
    }
    state.ringAngle = random() * TAU;
    state.steerVel = 0;
    state.settledCount = 0;
    state.elapsed = 0;
    state.dim = 0;
    state.quiet = 1;
    state.breathIndex = 0;
    state.breathTime = 0;
  }

  function reset() {
    placeRing();
    state.phase = PHASE_TITLE;
  }

  function start() {
    state.phase = PHASE_PLAY;
  }

  /** How far the session has dimmed and quieted: one step per settled mote, plus a
   * whisper of extra dark that gathers slowly as the night goes on. */
  function syncCalm() {
    const settledShare = state.settledCount / MOTES;
    state.dim = Math.min(DIM_MAX, DIM_MAX * settledShare + Math.min(0.08, state.elapsed * 0.0006));
    state.quiet = 1 - (1 - QUIET_MIN) * settledShare;
  }

  /**
   * One fixed step. `steer` is -1..1 (left, still, right) from keys and drag. The
   * ring keeps its own slow drift on the title screen too, so the backdrop is alive
   * before the session begins; motes only settle while the session is playing.
   */
  function step(dt, steer) {
    let events = 0;
    state.elapsed += dt;

    if (state.phase === PHASE_TITLE || state.phase === PHASE_PLAY) {
      const drift = RING.driftDeg * DEG;
      const target = drift + steer * RING.maxSteerDeg * DEG;
      state.steerVel += (target - state.steerVel) * Math.min(1, RING.ease * dt);
      state.ringAngle = wrapAngle(state.ringAngle + state.steerVel * dt);
    }

    if (state.phase === PHASE_PLAY) {
      for (let index = 0; index < MOTES; index += 1) {
        const mote = motes[index];
        if (mote.settled) continue;
        const absolute = wrapAngle(state.ringAngle + mote.offset);
        if (Math.abs(angleDiff(absolute, mote.nest)) <= SETTLE_TOLERANCE_DEG * DEG) {
          mote.settled = true;
          mote.glow = 1;
          state.settledCount += 1;
          events |= EVENT_SETTLE;
        }
      }
      if (state.settledCount === MOTES) {
        state.phase = PHASE_BREATHE;
        state.breathIndex = 0;
        state.breathTime = 0;
        events |= EVENT_BREATHE;
      }
    }

    if (state.phase === PHASE_BREATHE) {
      state.breathTime += dt;
      const cycle = BREATH.inhaleSeconds + BREATH.exhaleSeconds;
      if (state.breathTime >= cycle) {
        state.breathTime -= cycle;
        state.breathIndex += 1;
        if (state.breathIndex >= BREATH.count) {
          state.phase = PHASE_NIGHT;
          state.breathIndex = BREATH.count;
          state.breathTime = 0;
          events |= EVENT_NIGHT;
        }
      }
    }

    for (let index = 0; index < MOTES; index += 1) {
      if (motes[index].glow > 0) motes[index].glow = Math.max(0, motes[index].glow - dt * 0.5);
    }
    syncCalm();
    return events;
  }

  /** True while the breath cue is on its inhale half, false on the exhale half. */
  function breathingIn() {
    return state.breathTime < BREATH.inhaleSeconds;
  }

  /** 0..1 through the current half-breath, eased so the circle never jumps. */
  function breathProgress() {
    if (breathingIn()) {
      const t = state.breathTime / BREATH.inhaleSeconds;
      return 0.5 - 0.5 * Math.cos(Math.PI * t);
    }
    const t = (state.breathTime - BREATH.inhaleSeconds) / BREATH.exhaleSeconds;
    return 0.5 + 0.5 * Math.cos(Math.PI * t);
  }

  /** A mote's angle on the ring right now; a settled mote rests at its nest. */
  function moteAngle(mote) {
    return mote.settled ? mote.nest : wrapAngle(state.ringAngle + mote.offset);
  }

  reset();
  return { state, reset, start, step, breathingIn, breathProgress, moteAngle };
}
