// Emberfall: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. The wisp flies the whole sky; the ground strip at the bottom is
// where missed embers fade out.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const WISP = {
  radius: 16,
  speed: 430,
  invulnerable: 1.5,
};

export const LIVES = 3;

export const EMBER = {
  radius: 9,
  speed: 130,
  speedPerWave: 16,
  speedJitter: 70,
  interval: 0.9,
  intervalScale: 0.9,
  minInterval: 0.32,
  points: 10,
};

export const COMET = {
  radius: 12,
  speed: 400,
  interval: 7,
  points: 50,
};

export const CINDER = {
  minRadius: 13,
  maxRadius: 22,
  speed: 210,
  speedPerWave: 22,
  speedJitter: 90,
  interval: 1.7,
  intervalScale: 0.9,
  minInterval: 0.55,
};

/** Embers collected to rise one wave, and the last wave: speeds and spawn rates stop growing there. */
export const WAVE = { embersPerWave: 12, max: 12 };

/** Seconds without a collect before the combo falls back to x1. */
export const COMBO_WINDOW = 2.5;
/** The highest multiplier a combo reaches. */
export const COMBO_MAX = 5;

/** How many things can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 96;
/** Particles (sparks and shards) alive at once. */
export const PARTICLE_POOL = 160;
/** Floating score popups alive at once. */
export const POPUP_POOL = 24;

export const PALETTE = {
  backdrop: '#0b0e1a',
  skyTop: '#131a33',
  skyBottom: '#2a1f3d',
  ground: '#241a2e',
  groundLine: '#4a2f4d',
  wisp: '#ffe9a3',
  wispCore: '#fff7d6',
  ember: '#ffb03a',
  emberCore: '#ffd97a',
  comet: '#7fe3ff',
  cinder: '#3a3340',
  cinderCrack: '#ff5a3c',
  panel: '#1d2138',
  text: '#f2f0ff',
  muted: '#9aa0bd',
  gold: '#f2c94c',
  danger: '#ff5a3c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
