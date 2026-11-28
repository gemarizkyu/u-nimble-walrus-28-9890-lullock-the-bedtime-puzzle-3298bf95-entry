// The screenshot scenes behind ?shot=start|play|end. Each one stages the real world
// at a point in a real session — the title, three motes settled and the night half
// dimmed, and the closing breathing cue — so every frame is what the game itself
// looks like there, and the same seed always gives the same frame.
import { STEP } from './config.js';
import { PHASE_BREATHE, PHASE_PLAY, PHASE_TITLE } from './world.js';

const START_SECONDS = 4;

/** Settle `count` motes of the world, in place, and let the dim and quiet follow. */
function settleCount(world, count) {
  for (let index = 0; index < count; index += 1) {
    world.state.motes[index].settled = true;
  }
  world.state.settledCount = count;
  world.step(0, 0);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    world.state.phase = PHASE_TITLE;
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0);
    return { screen: PHASE_TITLE };
  }
  if (name === 'play') {
    world.state.phase = PHASE_PLAY;
    world.state.ringAngle = -0.6;
    settleCount(world, 3);
    for (let index = 0; index < 2 / STEP; index += 1) world.step(STEP, 0);
    return { screen: PHASE_PLAY };
  }
  world.state.phase = PHASE_BREATHE;
  world.state.ringAngle = 0.4;
  settleCount(world, 6);
  // Midway through the second breath's inhale: the circle half grown, the words up.
  world.state.breathIndex = 1;
  world.state.breathTime = 2;
  world.step(0, 0);
  return { screen: PHASE_BREATHE };
}
