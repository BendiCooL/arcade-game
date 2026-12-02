// The game's rules and state, with no drawing and no browser in it: the wisp, the
// falling embers and cinders, the streaking comets, the combo and the waves, score and
// lives. step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (sound, announcements) without the world knowing about screens or
// sound. Nothing here allocates after createWorld returns.

import {
  CINDER,
  COMBO_MAX,
  COMBO_WINDOW,
  COMET,
  EMBER,
  FIELD,
  LIVES,
  PARTICLE_POOL,
  POOL_SIZE,
  POPUP_POOL,
  WAVE,
  WISP,
} from './config.js';

export const KIND_EMBER = 0;
export const KIND_CINDER = 1;
export const KIND_COMET = 2;

export const EVENT_HIT = 1;
export const EVENT_COLLECT = 2;
export const EVENT_COMET = 4;
export const EVENT_WAVE = 8;
export const EVENT_OVER = 16;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const wisp = { x: FIELD.width / 2, y: FIELD.height / 2, invulnerable: 0 };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_EMBER, x: 0, y: 0, radius: 0, speed: 0, vx: 0, sway: 0, swayAmp: 0, angle: 0, spin: 0 });
  }
  const particles = [];
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }
  const popups = [];
  for (let index = 0; index < POPUP_POOL; index += 1) {
    popups.push({ active: false, x: 0, y: 0, text: '', life: 0 });
  }
  const stars = [];
  for (let index = 0; index < 90; index += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * (FIELD.groundY - 40), r: 0.6 + random() * 1.6, phase: random() * Math.PI * 2, speed: 0.5 + random() * 1.5 });
  }
  const state = {
    wisp,
    items,
    particles,
    popups,
    stars,
    score: 0,
    combo: 1,
    comboTimer: 0,
    lives: LIVES,
    wave: 1,
    embers: 0,
    elapsed: 0,
    emberTimer: 0,
    cinderTimer: 0,
    cometTimer: 0,
    shake: 0,
  };

  function reset() {
    wisp.x = FIELD.width / 2;
    wisp.y = FIELD.height / 2;
    wisp.invulnerable = 0;
    for (const item of items) item.active = false;
    for (const p of particles) p.active = false;
    for (const p of popups) p.active = false;
    state.score = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.embers = 0;
    state.elapsed = 0;
    state.emberTimer = 0.4;
    state.cinderTimer = 1.2;
    state.cometTimer = 5;
    state.shake = 0;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) if (!particles[index].active) return particles[index];
    return null;
  }

  function freePopup() {
    for (let index = 0; index < popups.length; index += 1) if (!popups[index].active) return popups[index];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const p = freeParticle();
      if (p === null) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v - 30;
      p.maxLife = 0.4 + random() * 0.35;
      p.life = p.maxLife;
      p.size = 1.5 + random() * 2.5;
      p.color = color;
    }
  }

  function popup(x, y, text) {
    const p = freePopup();
    if (p === null) return;
    p.active = true;
    p.x = x;
    p.y = y;
    p.text = text;
    p.life = 0.9;
  }

  function emberInterval() {
    return Math.max(EMBER.minInterval, EMBER.interval * EMBER.intervalScale ** (state.wave - 1));
  }

  function cinderInterval() {
    return Math.max(CINDER.minInterval, CINDER.interval * CINDER.intervalScale ** (state.wave - 1));
  }

  function spawnEmber() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_EMBER;
    item.radius = EMBER.radius;
    item.x = 20 + random() * (FIELD.width - 40);
    item.y = -20;
    item.speed = EMBER.speed + EMBER.speedPerWave * (state.wave - 1) + random() * EMBER.speedJitter;
    item.vx = 0;
    item.sway = random() * Math.PI * 2;
    item.swayAmp = 12 + random() * 26;
    item.angle = 0;
    item.spin = 0;
  }

  function spawnComet() {
    const item = freeItem();
    if (item === null) return;
    const fromLeft = random() < 0.5;
    item.active = true;
    item.kind = KIND_COMET;
    item.radius = COMET.radius;
    item.x = fromLeft ? -20 : FIELD.width + 20;
    item.y = 60 + random() * 320;
    item.speed = COMET.speed;
    item.vx = (fromLeft ? 1 : -1) * COMET.speed;
    item.sway = 0;
    item.swayAmp = 0;
    item.angle = 0;
    item.spin = 0;
  }

  function spawnCinder() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_CINDER;
    item.radius = CINDER.minRadius + random() * (CINDER.maxRadius - CINDER.minRadius);
    item.x = 20 + random() * (FIELD.width - 40);
    item.y = -item.radius - 10;
    item.speed = CINDER.speed + CINDER.speedPerWave * (state.wave - 1) + random() * CINDER.speedJitter;
    item.vx = (random() - 0.5) * 30;
    item.sway = 0;
    item.swayAmp = 0;
    item.angle = random() * Math.PI * 2;
    item.spin = (random() - 0.5) * 2.4;
  }

  /**
   * One fixed step. `vx` and `vy` are the wisp's velocity in pixels per second. With
   * `harmless` set (the title screen's backdrop) things fall but nothing touches the
   * wisp and nothing scores.
   */
  function step(dt, vx, vy, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    wisp.x = Math.min(FIELD.width - WISP.radius, Math.max(WISP.radius, wisp.x + vx * dt));
    wisp.y = Math.min(FIELD.groundY - WISP.radius, Math.max(WISP.radius, wisp.y + vy * dt));
    if (wisp.invulnerable > 0) wisp.invulnerable = Math.max(0, wisp.invulnerable - dt);

    state.emberTimer -= dt;
    if (state.emberTimer <= 0) {
      spawnEmber();
      state.emberTimer += emberInterval();
    }
    state.cinderTimer -= dt;
    if (state.cinderTimer <= 0) {
      spawnCinder();
      state.cinderTimer += cinderInterval();
    }
    state.cometTimer -= dt;
    if (state.cometTimer <= 0) {
      spawnComet();
      state.cometTimer += COMET.interval;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_EMBER) {
        item.sway += dt * 2;
        item.y += item.speed * dt;
        item.x += Math.sin(item.sway) * item.swayAmp * dt;
      } else if (item.kind === KIND_COMET) {
        item.x += item.vx * dt;
        item.y += item.speed * 0.45 * dt;
      } else {
        item.y += item.speed * dt;
        item.x += item.vx * dt;
        item.angle += item.spin * dt;
      }
      if (item.y - item.radius > FIELD.groundY || item.x < -60 || item.x > FIELD.width + 60) {
        if (item.kind === KIND_EMBER && !harmless) state.combo = 1;
        item.active = false;
        continue;
      }
      if (harmless) continue;
      const reach = WISP.radius + item.radius;
      if (dist2(item.x, item.y, wisp.x, wisp.y) > reach * reach) continue;
      if (item.kind === KIND_EMBER || item.kind === KIND_COMET) {
        const base = item.kind === KIND_EMBER ? EMBER.points : COMET.points;
        if (state.comboTimer > 0) state.combo = Math.min(COMBO_MAX, state.combo + 1);
        else state.combo = 1;
        state.comboTimer = COMBO_WINDOW;
        const gained = base * state.combo;
        state.score += gained;
        burst(item.x, item.y, item.kind === KIND_EMBER ? '#ffb03a' : '#7fe3ff', item.kind === KIND_EMBER ? 8 : 14, 160);
        popup(item.x, item.y - 14, `+${gained}`);
        if (item.kind === KIND_EMBER) {
          state.embers += 1;
          const wave = Math.min(WAVE.max, 1 + Math.floor(state.embers / WAVE.embersPerWave));
          if (wave > state.wave) {
            state.wave = wave;
            events |= EVENT_WAVE;
          }
          events |= EVENT_COLLECT;
        } else {
          events |= EVENT_COMET;
        }
        item.active = false;
      } else if (wisp.invulnerable === 0) {
        item.active = false;
        state.lives -= 1;
        state.combo = 1;
        state.comboTimer = 0;
        wisp.invulnerable = WISP.invulnerable;
        state.shake = 0.25;
        burst(wisp.x, wisp.y, '#ff5a3c', 16, 220);
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }

    for (let index = 0; index < particles.length; index += 1) {
      const p = particles[index];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
    }
    for (let index = 0; index < popups.length; index += 1) {
      const p = popups[index];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
      else p.y -= 34 * dt;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
