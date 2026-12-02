// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (look ahead in each direction the wisp could fly, keep clear of cinders, chase the
// lowest ember when that is safe), so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { FIELD, STEP, WISP } from './config.js';
import { EVENT_OVER, KIND_CINDER, KIND_COMET, KIND_EMBER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const WAVE_SECONDS = 60;
const END_LIMIT_SECONDS = 300;
/**
 * How far ahead, in seconds, the autopilot checks each way it could fly: the play and
 * wave scenes' pilot looks well ahead and keeps all its lives. The end scene uses a
 * reckless pilot instead (see below), so it is caught out as a hurried player is.
 */
const HORIZON_PLAY = 0.7;
const SAMPLE = 1 / 30;
/** Extra room it keeps between the wisp and a cinder. */
const MARGIN = 8;

/** The eight compass directions plus staying still, as unit vectors. */
const DIRECTIONS = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: Math.SQRT1_2, y: Math.SQRT1_2 },
  { x: -Math.SQRT1_2, y: Math.SQRT1_2 },
  { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
  { x: -Math.SQRT1_2, y: -Math.SQRT1_2 },
];

/** Seconds until flying in `direction` runs the wisp into a cinder; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const wisp = state.wisp;
  // The wisp's y band over the horizon, and the reach a cinder needs to touch it.
  const yLow = Math.max(WISP.radius, wisp.y - WISP.speed * horizon);
  const yHigh = Math.min(FIELD.groundY - WISP.radius, wisp.y + WISP.speed * horizon);
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - WISP.radius, Math.max(WISP.radius, wisp.x + direction.x * WISP.speed * t));
    const y = Math.min(FIELD.groundY - WISP.radius, Math.max(WISP.radius, wisp.y + direction.y * WISP.speed * t));
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind !== KIND_CINDER) continue;
      // A cinder far above the band cannot fall into it within the horizon.
      if (item.y + item.speed * horizon + item.radius < yLow) continue;
      if (item.y - item.radius > yHigh) continue;
      const iy = item.y + item.speed * t;
      const ix = item.x + item.vx * t;
      const reach = WISP.radius + item.radius + MARGIN;
      const dx = ix - x;
      const dy = iy - y;
      if (dx * dx + dy * dy < reach * reach) return t;
    }
  }
  return Infinity;
}

/** The direction toward the nearest collectible (or the centre when there is none). */
function wantedDirection(state) {
  const wisp = state.wisp;
  let target = null;
  let targetDist = Infinity;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active || (item.kind !== KIND_EMBER && item.kind !== KIND_COMET)) continue;
    const dx = item.x - wisp.x;
    const dy = item.y - wisp.y;
    const d = dx * dx + dy * dy;
    if (d < targetDist) {
      targetDist = d;
      target = item;
    }
  }
  const tx = target === null ? FIELD.width / 2 - wisp.x : target.x - wisp.x;
  const ty = target === null ? FIELD.height / 2 - wisp.y : target.y - wisp.y;
  const len = Math.hypot(tx, ty) || 1;
  return { x: tx / len, y: ty / len };
}

/** Of the safe ways to fly, the one toward the nearest collectible; else the one hit last. */
function autopilot(state, horizon) {
  const wanted = wantedDirection(state);
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (let index = 0; index < DIRECTIONS.length && bestTime !== Infinity; index += 1) {
    const time = timeToHit(state, DIRECTIONS[index], horizon);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[index];
    }
  }
  return { x: best.x * WISP.speed, y: best.y * WISP.speed };
}

/** The reckless pilot: straight at the nearest ember, never looking for cinders. */
function recklessPilot(state) {
  const wanted = wantedDirection(state);
  return { x: wanted.x * WISP.speed, y: wanted.y * WISP.speed };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  const horizon = HORIZON_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    const velocity = name === 'end' ? recklessPilot(world.state) : autopilot(world.state, horizon);
    if (world.step(STEP, velocity.x, velocity.y, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
