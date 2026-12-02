// Synthesised sound, WebAudio only, no audio files: a collect ping that climbs with
// the combo, a low thud on a hit, a two-note chime on a wave rise, and a short descent
// on game over. The context is created on the first user gesture, so loading the page
// never makes a sound, and every call is guarded: no audio device, no crash.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) return context !== false;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) {
        context = false;
        return false;
      }
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.14;
      master.connect(context.destination);
      return true;
    } catch {
      context = false;
      return false;
    }
  }

  /** Call from any user gesture (start, restart) so the context is allowed to sound. */
  function unlock() {
    if (!ensure()) return;
    try {
      if (context.state === 'suspended') void context.resume();
    } catch {
      // A suspended context simply stays quiet.
    }
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!ensure() || context.state !== 'running') return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // A failed note never breaks the game.
    }
  }

  return {
    unlock,
    /** combo is 1..5: each step is a semitone higher. */
    collect(combo) {
      tone(440 * 2 ** ((combo - 1) / 12), 0.12, 'sine', 0.5);
    },
    comet() {
      tone(880, 0.2, 'sine', 0.45, 1560);
    },
    hit() {
      tone(130, 0.25, 'sawtooth', 0.5, 55);
    },
    wave() {
      tone(523, 0.12, 'triangle', 0.4);
      tone(784, 0.18, 'triangle', 0.4);
    },
    over() {
      tone(392, 0.22, 'triangle', 0.4, 330);
      tone(262, 0.4, 'triangle', 0.4, 196);
    },
  };
}
