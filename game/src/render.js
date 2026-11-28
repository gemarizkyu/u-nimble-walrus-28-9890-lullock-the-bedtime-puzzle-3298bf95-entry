// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Soft shapes and canvas text only: a night sky, the ring, its
// nests and motes, the dimming veil, and the breathing circle. Nothing flashes,
// nothing rushes; every change eases in.
import { BREATH, FIELD, FONT, MOTES, PALETTE, RING } from './config.js';
import { PHASE_BREATHE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_BREATHE = 'breathe';
export const SCREEN_NIGHT = 'night';

const TAU = Math.PI * 2;

/** Where the six quiet lights sit at the bottom of the screen, one per mote. */
const LIGHTS = { y: 668, gap: 34, radius: 7 };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? 400}:${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? 400} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawSky(state) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stars twinkle slowly, and fade a little as the night deepens.
    for (const star of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * star.speed + star.phase);
      context.globalAlpha = twinkle * (1 - state.dim * 0.5);
      context.fillStyle = PALETTE.star;
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  /** The lull moon at the ring's centre: a soft disc that fills in as motes settle. */
  function drawMoon(state) {
    const share = state.settledCount / MOTES;
    const radius = 58 + share * 14;
    const glow = context.createRadialGradient(RING.cx, RING.cy, 0, RING.cx, RING.cy, radius * 2.4);
    glow.addColorStop(0, `rgba(244, 217, 140, ${0.22 + share * 0.1})`);
    glow.addColorStop(1, 'rgba(244, 217, 140, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(RING.cx, RING.cy, radius * 2.4, 0, TAU);
    context.fill();
    context.fillStyle = '#f7e3ac';
    context.globalAlpha = 0.35 + share * 0.6;
    context.beginPath();
    context.arc(RING.cx, RING.cy, radius, 0, TAU);
    context.fill();
    context.globalAlpha = 1;
    // The moon's dark side: a bite that shrinks as the session settles, until full.
    if (share < 1) {
      context.fillStyle = PALETTE.skyBottom;
      context.globalAlpha = 0.85;
      context.beginPath();
      context.arc(RING.cx + radius * (1 - share) * 0.9, RING.cy - radius * 0.25, radius * (1 - share * 0.7), 0, TAU);
      context.fill();
      context.globalAlpha = 1;
    }
  }

  function pointOnRing(angle, radius) {
    return { x: RING.cx + Math.cos(angle) * radius, y: RING.cy + Math.sin(angle) * radius };
  }

  /** A small crescent: a disc with a soft bite taken out of it. */
  function drawCrescent(x, y, radius, color, alpha, bite) {
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fill();
    context.fillStyle = PALETTE.skyBottom;
    context.globalAlpha = alpha * 0.9;
    context.beginPath();
    context.arc(x + radius * bite, y - radius * 0.25, radius * 0.85, 0, TAU);
    context.fill();
    context.globalAlpha = 1;
  }

  function drawRing(state, world) {
    // The ring itself, with a tick for each hour of the night.
    context.strokeStyle = PALETTE.ring;
    context.globalAlpha = 0.75;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(RING.cx, RING.cy, RING.radius, 0, TAU);
    context.stroke();
    context.globalAlpha = 0.4;
    context.lineWidth = 1.5;
    for (let tick = 0; tick < 24; tick += 1) {
      const angle = (tick / 24) * TAU;
      const inner = pointOnRing(angle, RING.radius - 8);
      const outer = pointOnRing(angle, RING.radius + 8);
      context.beginPath();
      context.moveTo(inner.x, inner.y);
      context.lineTo(outer.x, outer.y);
      context.stroke();
    }
    context.globalAlpha = 1;
    // Nests: faint crescent sockets, fixed to the night, waiting for their mote.
    for (const mote of state.motes) {
      const at = pointOnRing(mote.nest, RING.radius);
      drawCrescent(at.x, at.y, 17, PALETTE.nest, mote.settled ? 0.25 : 0.55, 0.55);
      context.strokeStyle = PALETTE.nest;
      context.globalAlpha = mote.settled ? 0.3 : 0.6;
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(at.x, at.y, 24, 0, TAU);
      context.stroke();
      context.globalAlpha = 1;
    }
    // Motes: warm lights riding the ring, glowing brighter as they settle in.
    for (const mote of state.motes) {
      const angle = world.moteAngle(mote);
      const at = pointOnRing(angle, RING.radius);
      if (mote.settled || mote.glow > 0) {
        const halo = context.createRadialGradient(at.x, at.y, 0, at.x, at.y, 46);
        halo.addColorStop(0, `rgba(255, 233, 168, ${0.5 + mote.glow * 0.4})`);
        halo.addColorStop(1, 'rgba(255, 233, 168, 0)');
        context.fillStyle = halo;
        context.beginPath();
        context.arc(at.x, at.y, 46, 0, TAU);
        context.fill();
      }
      drawCrescent(at.x, at.y, 13, PALETTE.mote, mote.settled ? 1 : 0.9, 0.45);
    }
  }

  /** The six quiet lights: one lit per mote settled. No numbers, no score — just light. */
  function drawLights(state) {
    const totalWidth = (MOTES - 1) * LIGHTS.gap;
    const firstX = FIELD.width / 2 - totalWidth / 2;
    for (let index = 0; index < MOTES; index += 1) {
      const x = firstX + index * LIGHTS.gap;
      const lit = index < state.settledCount;
      context.fillStyle = lit ? PALETTE.moteGlow : PALETTE.ringFaint;
      context.globalAlpha = lit ? 1 : 0.55;
      context.beginPath();
      context.arc(x, LIGHTS.y, LIGHTS.radius, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawHint(state, screen) {
    if (screen === SCREEN_PLAY) {
      text('turn the ring — slowly — and settle each mote into its nest', FIELD.width / 2, 626, 21, PALETTE.muted, 'center');
      drawLights(state);
    }
  }

  /** The veil that dims the night as the session settles, over everything but the words. */
  function drawVeil(state) {
    if (state.dim <= 0) return;
    context.fillStyle = PALETTE.dimVeil;
    context.globalAlpha = state.dim;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const top = 132;
    const lineHeight = 32;
    const height = top + lines.length * lineHeight + 72;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13, 15, 30, 0.72)';
    context.beginPath();
    context.roundRect(x, y, width, height, 18);
    context.fill();
    text(title, FIELD.width / 2, y + 74, 46, PALETTE.text, 'center', 300);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + top + index * lineHeight, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.mote, 'center');
  }

  function drawBreath(world) {
    const state = world.state;
    const progress = world.breathProgress();
    const radius = 74 + progress * 78;
    const glow = context.createRadialGradient(FIELD.width / 2, 330, 0, FIELD.width / 2, 330, radius * 1.8);
    glow.addColorStop(0, 'rgba(185, 196, 234, 0.28)');
    glow.addColorStop(1, 'rgba(185, 196, 234, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(FIELD.width / 2, 330, radius * 1.8, 0, TAU);
    context.fill();
    context.strokeStyle = PALETTE.breath;
    context.globalAlpha = 0.9;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(FIELD.width / 2, 330, radius, 0, TAU);
    context.stroke();
    context.globalAlpha = 1;
    const words = world.breathingIn() ? 'breathe in…' : 'breathe out…';
    text(words, FIELD.width / 2, 342, 34, PALETTE.text, 'center', 300);
    text(`breath ${Math.min(state.breathIndex + 1, BREATH.count)} of ${BREATH.count}`, FIELD.width / 2, 520, 20, PALETTE.muted, 'center');
    text('let the night finish the rest', FIELD.width / 2, 556, 20, PALETTE.muted, 'center');
  }

  const TITLE_LINES = [
    'a bedtime puzzle that dims you to sleep',
    'turn the ring — slowly — and settle each moon mote into its nest.',
    'as each one settles, the night grows darker and quieter.',
    'no score, no timer, nothing to win. just wind down.',
  ];

  /** Paint one frame: the night, the ring, the veil, then the screen's own words. */
  function draw(state, screen, world) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawMoon(state);
    drawRing(state, world);
    drawVeil(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('Lullock', TITLE_LINES, 'press Space or click to begin');
      return;
    }
    drawHint(state, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['the night will wait for you.'], 'press P to drift on');
    } else if (screen === SCREEN_BREATHE) {
      drawBreath(world);
    } else if (screen === SCREEN_NIGHT) {
      text('Sleep well.', FIELD.width / 2, 330, 52, PALETTE.text, 'center', 300);
      text('the ring is full, the night is quiet.', FIELD.width / 2, 384, 22, PALETTE.muted, 'center');
      text('press R for another quiet night', FIELD.width / 2, 556, 21, PALETTE.mote, 'center');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
