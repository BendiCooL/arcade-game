// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. A night sky with twinkling stars, a glowing wisp with a fading trail, golden
// embers, cyan comets, dark cinders with glowing cracks, spark particles and score
// popups, canvas text for the HUD and the panels. The hit shake is a deterministic
// function of the elapsed time, so a staged scene always paints the same frame.
import { COMBO_WINDOW, FIELD, FONT, LIVES, PALETTE, WISP } from './config.js';
import { KIND_CINDER, KIND_COMET, KIND_EMBER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 138, line: 34, bottom: 72 };
const HEART_SIZE = 22;
const HEART_GAP = 8;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  /** The wisp's last positions, newest first, for its fading trail. */
  const trail = [];
  let skyGradient = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    skyGradient = null;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawSky(state) {
    if (skyGradient === null) {
      skyGradient = context.createLinearGradient(0, 0, 0, FIELD.height);
      skyGradient.addColorStop(0, PALETTE.skyTop);
      skyGradient.addColorStop(1, PALETTE.skyBottom);
    }
    context.fillStyle = skyGradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (let index = 0; index < state.stars.length; index += 1) {
      const star = state.stars[index];
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(state.elapsed * star.speed + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = '#dfe6ff';
      context.fillRect(star.x, star.y, star.r, star.r);
    }
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundLine;
    context.fillRect(0, FIELD.groundY, FIELD.width, 3);
  }

  function drawHeart(x, y, size, fill) {
    const top = y + size * 0.3;
    context.beginPath();
    context.moveTo(x, y + size * 0.9);
    context.bezierCurveTo(x - size, y + size * 0.1, x - size * 0.55, y - size * 0.5, x, y + size * 0.05);
    context.bezierCurveTo(x + size * 0.55, y - size * 0.5, x + size, y + size * 0.1, x, y + size * 0.9);
    context.closePath();
    context.fillStyle = fill;
    context.fill();
  }

  function drawEmber(item) {
    const glow = context.createRadialGradient(item.x, item.y, 1, item.x, item.y, item.radius * 2.6);
    glow.addColorStop(0, 'rgba(255, 176, 58, 0.55)');
    glow.addColorStop(1, 'rgba(255, 176, 58, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(item.x, item.y, item.radius * 2.6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.emberCore;
    context.beginPath();
    context.arc(item.x, item.y, item.radius * 0.55, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ember;
    context.beginPath();
    context.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.emberCore;
    context.beginPath();
    context.arc(item.x - item.radius * 0.25, item.y - item.radius * 0.25, item.radius * 0.45, 0, Math.PI * 2);
    context.fill();
  }

  function drawComet(item) {
    const tail = 64;
    const nx = -Math.sign(item.vx);
    const gradient = context.createLinearGradient(item.x, item.y, item.x + nx * tail, item.y - item.speed * 0.45 * 0.16);
    gradient.addColorStop(0, 'rgba(127, 227, 255, 0.9)');
    gradient.addColorStop(1, 'rgba(127, 227, 255, 0)');
    context.strokeStyle = gradient;
    context.lineWidth = 7;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(item.x, item.y);
    context.lineTo(item.x + nx * tail, item.y - item.speed * 0.45 * 0.16);
    context.stroke();
    context.fillStyle = '#eafcff';
    context.beginPath();
    context.arc(item.x, item.y, item.radius * 0.8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.comet;
    context.beginPath();
    context.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawCinder(item) {
    context.save();
    context.translate(item.x, item.y);
    context.rotate(item.angle);
    context.fillStyle = PALETTE.cinder;
    context.beginPath();
    const spikes = 7;
    for (let index = 0; index <= spikes; index += 1) {
      const angle = (index / spikes) * Math.PI * 2;
      const r = item.radius * (0.78 + 0.22 * Math.sin(index * 2.7 + item.radius));
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (index === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.cinderCrack;
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(-item.radius * 0.5, -item.radius * 0.2);
    context.lineTo(-item.radius * 0.1, item.radius * 0.15);
    context.lineTo(item.radius * 0.3, -item.radius * 0.25);
    context.lineTo(item.radius * 0.55, item.radius * 0.2);
    context.stroke();
    context.restore();
  }

  function drawWisp(state) {
    const wisp = state.wisp;
    trail.unshift({ x: wisp.x, y: wisp.y });
    if (trail.length > 14) trail.pop();
    for (let index = trail.length - 1; index >= 1; index -= 1) {
      const point = trail[index];
      context.globalAlpha = 0.16 * (1 - index / trail.length);
      context.fillStyle = PALETTE.wisp;
      context.beginPath();
      context.arc(point.x, point.y, WISP.radius * (0.9 - (index / trail.length) * 0.5), 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (wisp.invulnerable === 0 || Math.floor(wisp.invulnerable * 10) % 2 === 1) {
      const glow = context.createRadialGradient(wisp.x, wisp.y, 2, wisp.x, wisp.y, WISP.radius * 2.4);
      glow.addColorStop(0, 'rgba(255, 233, 163, 0.6)');
      glow.addColorStop(1, 'rgba(255, 233, 163, 0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(wisp.x, wisp.y, WISP.radius * 2.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.wispCore;
      context.beginPath();
      context.arc(wisp.x, wisp.y, WISP.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.wisp;
      context.beginPath();
      context.arc(wisp.x, wisp.y, WISP.radius * 0.82, 0, Math.PI * 2);
      context.fill();
      // Two eyes, looking the way the wisp drifts.
      context.fillStyle = '#2a2138';
      context.beginPath();
      context.arc(wisp.x - 5.5, wisp.y - 2, 2.6, 0, Math.PI * 2);
      context.arc(wisp.x + 5.5, wisp.y - 2, 2.6, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawField(state) {
    drawSky(state);
    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_EMBER) drawEmber(item);
      else if (item.kind === KIND_COMET) drawComet(item);
      else if (item.kind === KIND_CINDER) drawCinder(item);
    }
    for (let index = 0; index < state.particles.length; index += 1) {
      const p = state.particles[index];
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    drawWisp(state);
    context.textBaseline = 'alphabetic';
    for (let index = 0; index < state.popups.length; index += 1) {
      const p = state.popups[index];
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / 0.9);
      text(p.text, p.x, p.y, 20, PALETTE.gold, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(`SCORE ${state.score}`, 24, 20, 28, PALETTE.text, 'left');
    text(`WAVE ${state.wave}`, FIELD.width / 2, 20, 28, PALETTE.text, 'center');
    const firstHeart = FIELD.width - 24 - LIVES * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    text('LIVES', firstHeart - 12, 20, 28, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(
        firstHeart + life * (HEART_SIZE + HEART_GAP) + HEART_SIZE / 2,
        24,
        HEART_SIZE / 2,
        life < state.lives ? PALETTE.danger : '#3a3f52',
      );
    }
    if (state.combo > 1) {
      text(`COMBO x${state.combo}`, 24, 56, 22, PALETTE.gold, 'left');
      const barWidth = 120;
      context.fillStyle = '#3a3f52';
      context.fillRect(24, 84, barWidth, 6);
      context.fillStyle = PALETTE.gold;
      context.fillRect(24, 84, barWidth * Math.max(0, state.comboTimer / COMBO_WINDOW), 6);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Catch the golden embers. Dodge the dark cinders.',
    'Chain quick catches to raise your combo up to x5.',
    'Comets are worth 50. Missing an ember breaks the combo.',
    'Move with WASD or arrows, or steer with the mouse. Pause with P.',
    '',
  ];
  const PAUSED_LINES = ['The embers will wait for you.'];
  const OVER_LINES = ['', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // The hit shake, a deterministic function of the elapsed time.
    const shakeX = state.shake > 0 ? Math.sin(state.elapsed * 97) * state.shake * 24 : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.elapsed * 83) * state.shake * 24 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = `Best ${best}`;
      drawPanel('EMBERFALL', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = `Score ${state.score}`;
      OVER_LINES[1] = `Best ${best}`;
      drawPanel('Game over', OVER_LINES, 'Press Space or click to play again');
    }
  }

  /** A point in the page's CSS pixels, mapped into the playfield's coordinates. */
  function toField(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (clientX * ratio - view.x) / view.scale,
      y: (clientY * ratio - view.y) / view.scale,
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
