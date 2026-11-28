// Lullock: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Nothing here is a score, a timer or a fail state:
// the whole session is one slow turn toward sleep.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The ring the player turns: centre, radius and the slow pace it keeps on its own. */
export const RING = {
  cx: 640,
  cy: 348,
  radius: 208,
  /** The ring's own drift, degrees per second: slow enough to watch, never to chase. */
  driftDeg: 1.6,
  /** The fastest the player can steer it, degrees per second: a gentle nudge, never a spin. */
  maxSteerDeg: 13,
  /** How quickly steering eases in and out, per second. */
  ease: 2.2,
};

/** Six moon motes, six nests: one quiet light to settle at a time. */
export const MOTES = 6;
/** How close, in degrees, a mote must drift to its nest before it settles. */
export const SETTLE_TOLERANCE_DEG = 4;
/** The smallest gap, in degrees, between two nests (and between two motes). */
export const MIN_GAP_DEG = 26;

/** The breathing cue that closes the session: three slow breaths. */
export const BREATH = {
  inhaleSeconds: 4,
  exhaleSeconds: 6,
  count: 3,
};

/** How dark the scene gets once every mote has settled (0 is the opening light). */
export const DIM_MAX = 0.55;
/** How quiet the sound gets once every mote has settled (1 is the opening volume). */
export const QUIET_MIN = 0.15;

export const PALETTE = {
  backdrop: '#0d0f1e',
  skyTop: '#1a2044',
  skyBottom: '#0b0d1c',
  dimVeil: '#04050e',
  star: '#cdd6ff',
  ring: '#8f9cc9',
  ringFaint: '#4a5480',
  nest: '#6f7bb0',
  mote: '#f4d98c',
  moteGlow: '#ffe9a8',
  text: '#e8e6f5',
  muted: '#9aa3c7',
  breath: '#b9c4ea',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
