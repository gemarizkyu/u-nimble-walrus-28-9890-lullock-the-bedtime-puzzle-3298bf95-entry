// Sound, all of it made here: a soft pad that hums under the session, one gentle
// chime each time a mote settles, and a slow swell under each breath. No audio
// file is loaded, and nothing starts until the player gestures (a click or a key),
// so a browser's autoplay rules are never fought. Everything is guarded: with no
// audio device the game simply plays silent.
const CHIME_NOTES = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0];
const PAD_NOTES = [110.0, 164.81, 220.0];
const PAD_LEVEL = 0.05;
const MASTER_LEVEL = 0.5;

export function createSound() {
  let context = null;
  let master = null;
  let padGain = null;
  let started = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
      if (AudioContextClass === undefined) return false;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);
      // The pad: three low sines through one low-pass filter, slow and warm.
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 720;
      padGain = context.createGain();
      padGain.gain.value = PAD_LEVEL;
      padGain.connect(filter);
      filter.connect(master);
      for (const note of PAD_NOTES) {
        const voice = context.createOscillator();
        voice.type = 'sine';
        voice.frequency.value = note;
        voice.detune.value = (note === 164.81 ? 4 : -3);
        voice.connect(padGain);
        voice.start();
      }
      // A slow swell on the pad, so the hum itself breathes.
      const lfo = context.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.07;
      const lfoGain = context.createGain();
      lfoGain.gain.value = PAD_LEVEL * 0.35;
      lfo.connect(lfoGain);
      lfoGain.connect(padGain.gain);
      lfo.start();
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  /** Begin the sound, on a player gesture: the pad fades in over three slow seconds. */
  function begin() {
    if (!ensure() || started) return;
    started = true;
    try {
      if (context.state === 'suspended') void context.resume();
      master.gain.setTargetAtTime(MASTER_LEVEL, context.currentTime, 1.2);
    } catch {
      // Silence is fine: the game never depends on sound.
    }
  }

  /** One soft chime, a little higher for each mote that has settled. */
  function chime(settledCount) {
    if (!ensure() || !started) return;
    try {
      const note = CHIME_NOTES[Math.min(CHIME_NOTES.length - 1, Math.max(0, settledCount - 1))];
      const now = context.currentTime;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
      gain.connect(master);
      for (const [frequency, level] of [[note, 1], [note * 2, 0.25]]) {
        const voice = context.createOscillator();
        voice.type = 'sine';
        voice.frequency.value = frequency;
        const voiceGain = context.createGain();
        voiceGain.gain.value = level;
        voice.connect(voiceGain);
        voiceGain.connect(gain);
        voice.start(now);
        voice.stop(now + 3);
      }
    } catch {
      // A missed chime is never worth stopping the session over.
    }
  }

  /** Turn the master volume down as the session quiets (0..1, 1 is the opening). */
  function setQuiet(level) {
    if (context === null || master === null || !started) return;
    try {
      master.gain.setTargetAtTime(MASTER_LEVEL * level, context.currentTime, 1.5);
    } catch {
      // Silence is fine.
    }
  }

  /** A slow swell under one breath: up while breathing in, down while breathing out. */
  function breathSwell(up) {
    if (!ensure() || !started || padGain === null) return;
    try {
      const seconds = up ? 4 : 6;
      padGain.gain.setTargetAtTime(up ? PAD_LEVEL * 1.5 : PAD_LEVEL * 0.7, context.currentTime, seconds / 3);
    } catch {
      // Silence is fine.
    }
  }

  return { begin, chime, setQuiet, breathSwell };
}
