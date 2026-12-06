// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. The camera follows the skiff;
// the starfield drifts behind it in three parallax layers, so speed reads as motion.
import { FIELD, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The whole system, in world units, fits this radius on the minimap. */
const MAP_RADIUS = 3600;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: 0, y: 520 };
  const nebula = paintNebula();

  /** A soft nebula backdrop, painted once and reused every frame. */
  function paintNebula() {
    const off = document.createElement('canvas');
    off.width = 1400;
    off.height = 900;
    const ctx = off.getContext('2d');
    const blobs = [
      { x: 300, y: 200, r: 420, colour: 'rgba(38, 64, 140, 0.55)' },
      { x: 1050, y: 650, r: 480, colour: 'rgba(88, 38, 120, 0.5)' },
      { x: 900, y: 150, r: 300, colour: 'rgba(24, 110, 110, 0.42)' },
      { x: 150, y: 750, r: 320, colour: 'rgba(120, 50, 70, 0.35)' },
    ];
    for (const blob of blobs) {
      const grad = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
      grad.addColorStop(0, blob.colour);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(blob.x - blob.r, blob.y - blob.r, blob.r * 2, blob.r * 2);
    }
    return off;
  }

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

  window.addEventListener('resize', resize);
  resize();

  const fonts = new Map();
  function text(value, x, y, size, colour, align, weight) {
    const key = `${size}:${weight ?? ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`);
    context.font = fonts.get(key);
    context.fillStyle = colour;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** World coordinates to playfield coordinates, through the camera. */
  function toScreen(wx, wy) {
    return { x: FIELD.width / 2 + (wx - camera.x), y: FIELD.height / 2 + (wy - camera.y) };
  }

  /** Canvas pixels back to world coordinates (for mouse clicks). */
  function screenToWorld(px, py) {
    const lx = (px * (canvas.width / canvas.getBoundingClientRect().width) - view.x) / view.scale;
    const ly = (py * (canvas.height / canvas.getBoundingClientRect().height) - view.y) / view.scale;
    return { x: lx - FIELD.width / 2 + camera.x, y: ly - FIELD.height / 2 + camera.y };
  }

  function drawBackground(state) {
    context.fillStyle = PALETTE.space;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const nx = FIELD.width / 2 - camera.x * 0.08;
    const ny = FIELD.height / 2 - camera.y * 0.08;
    context.drawImage(nebula, nx - 700, ny - 450);
    const factors = [0.12, 0.25, 0.45];
    for (let layer = 0; layer < 3; layer += 1) {
      const factor = factors[layer];
      for (const star of state.stars[layer]) {
        let wx = star.x - camera.x * factor;
        let wy = star.y - camera.y * factor;
        wx = ((wx + 4200) % 8400 + 8400) % 8400 - 4200;
        wy = ((wy + 4200) % 8400 + 8400) % 8400 - 4200;
        const alpha = 0.45 + 0.4 * Math.sin(state.time * 1.6 + star.twinkle);
        context.globalAlpha = Math.max(0.15, Math.min(1, alpha));
        context.fillStyle = PALETTE.star;
        context.fillRect(FIELD.width / 2 + wx - star.size / 2, FIELD.height / 2 + wy - star.size / 2, star.size, star.size);
      }
    }
    context.globalAlpha = 1;
  }

  function drawStar(state) {
    const glow = context.createRadialGradient(0, 0, 0, 0, 0, 260);
    glow.addColorStop(0, 'rgba(255, 244, 214, 0.95)');
    glow.addColorStop(0.12, 'rgba(255, 214, 140, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 170, 90, 0.12)');
    glow.addColorStop(1, 'rgba(255, 170, 90, 0)');
    context.fillStyle = glow;
    context.fillRect(-260, -260, 520, 520);
    context.fillStyle = '#fff6da';
    context.beginPath();
    context.arc(0, 0, 46, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffe9a8';
    context.beginPath();
    context.arc(0, 0, 58, 0, Math.PI * 2);
    context.globalAlpha = 0.35 + 0.1 * Math.sin(state.time * 2);
    context.fill();
    context.globalAlpha = 1;
    text('VEYRA\u2019S HEART', 0, 84, 13, PALETTE.muted, 'center');
  }

  function drawPlanet(body, state) {
    const light = Math.atan2(-body.y, -body.x);
    const lx = Math.cos(light) * body.size * 0.28;
    const ly = Math.sin(light) * body.size * 0.28;
    const grad = context.createRadialGradient(lx, ly, body.size * 0.1, 0, 0, body.size);
    grad.addColorStop(0, body.colours[2]);
    grad.addColorStop(0.55, body.colours[0]);
    grad.addColorStop(1, body.colours[1]);
    context.fillStyle = grad;
    context.beginPath();
    context.arc(0, 0, body.size, 0, Math.PI * 2);
    context.fill();
    // Surface bands, clipped to the disc.
    context.save();
    context.beginPath();
    context.arc(0, 0, body.size, 0, Math.PI * 2);
    context.clip();
    context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    context.lineWidth = 5;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.arc(0, i * body.size * 0.45, body.size * 0.9, Math.PI * 0.15, Math.PI * 0.85);
      context.stroke();
    }
    context.restore();
    if (body.ringed) {
      context.strokeStyle = 'rgba(242, 212, 155, 0.75)';
      context.lineWidth = 7;
      context.beginPath();
      context.ellipse(0, 0, body.size * 1.7, body.size * 0.42, -0.35, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = 'rgba(242, 212, 155, 0.35)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(0, 0, body.size * 1.95, body.size * 0.5, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    // Atmosphere rim on the star side.
    context.strokeStyle = 'rgba(190, 230, 255, 0.5)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, body.size + 1, light - 1.1, light + 1.1);
    context.stroke();
    const near = Math.hypot(body.x - state.ship.x, body.y - state.ship.y) < 800;
    if (body.charted || near) {
      text(body.name.toUpperCase(), 0, body.size + 24, 14, body.surveyed ? PALETTE.lumen : PALETTE.text, 'center', '600');
      text(body.kind, 0, body.size + 42, 11, PALETTE.muted, 'center');
      if (body.surveyed) text('\u2713 SURVEYED', 0, body.size + 60, 11, PALETTE.lumen, 'center', '600');
      else if (body.charted) text(`VALUE ${body.value} LUMEN`, 0, body.size + 60, 11, PALETTE.lumen, 'center');
    }
  }

  function drawDepot(depot, state) {
    context.save();
    context.translate(depot.x, depot.y);
    context.strokeStyle = PALETTE.depot;
    context.lineWidth = 2;
    context.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = Math.cos(a) * 26;
      const py = Math.sin(a) * 26;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.stroke();
    context.fillStyle = 'rgba(125, 255, 176, 0.15)';
    context.fill();
    const blink = 0.5 + 0.5 * Math.sin(state.time * 3);
    context.fillStyle = `rgba(125, 255, 176, ${0.4 + blink * 0.6})`;
    context.beginPath();
    context.arc(0, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    text(depot.name.toUpperCase(), depot.x, depot.y + 46, 12, PALETTE.depot, 'center', '600');
    text('FUEL DEPOT', depot.x, depot.y + 62, 10, PALETTE.muted, 'center');
  }

  function drawAsteroid(rock) {
    context.save();
    context.translate(rock.x, rock.y);
    context.rotate(rock.rotation);
    context.beginPath();
    for (let i = 0; i < rock.verts.length; i += 1) {
      const a = (i / rock.verts.length) * Math.PI * 2;
      const r = rock.radius * rock.verts[i];
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fillStyle = `rgb(${Math.round(96 * rock.shade + 30)}, ${Math.round(92 * rock.shade + 28)}, ${Math.round(104 * rock.shade + 32)})`;
    context.fill();
    context.strokeStyle = 'rgba(20, 24, 36, 0.8)';
    context.lineWidth = 1.5;
    context.stroke();
    context.restore();
  }

  function drawFuelCell(cell, state) {
    const pulse = 1 + 0.18 * Math.sin(state.time * 3 + cell.pulse);
    context.save();
    context.translate(cell.x, cell.y);
    context.rotate(Math.PI / 4);
    context.fillStyle = 'rgba(125, 255, 176, 0.25)';
    context.fillRect(-13 * pulse, -13 * pulse, 26 * pulse, 26 * pulse);
    context.fillStyle = PALETTE.fuel;
    context.fillRect(-7 * pulse, -7 * pulse, 14 * pulse, 14 * pulse);
    context.restore();
  }

  function drawShip(ship, thrusting, time) {
    context.save();
    context.translate(ship.x, ship.y);
    if (ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) context.globalAlpha = 0.45;
    context.rotate(ship.angle);
    if (thrusting) {
      const flick = 26 + Math.sin(time * 42) * 7 + Math.random() * 6;
      const flame = context.createLinearGradient(-14, 0, -14 - flick, 0);
      flame.addColorStop(0, PALETTE.flameCore);
      flame.addColorStop(1, 'rgba(255, 179, 71, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-13, -6);
      context.lineTo(-14 - flick, 0);
      context.lineTo(-13, 6);
      context.closePath();
      context.fill();
    }
    const hull = context.createLinearGradient(-14, -10, 18, 0);
    hull.addColorStop(0, PALETTE.shipDark);
    hull.addColorStop(1, PALETTE.ship);
    context.fillStyle = hull;
    context.beginPath();
    context.moveTo(19, 0);
    context.lineTo(-8, -11);
    context.lineTo(-14, -6);
    context.lineTo(-10, 0);
    context.lineTo(-14, 6);
    context.lineTo(-8, 11);
    context.closePath();
    context.fill();
    context.fillStyle = '#0b2233';
    context.beginPath();
    context.arc(6, 0, 3.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.globalAlpha = 1;
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = p.colour;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
  }

  function drawScanPulse(state) {
    if (!state.scanPulse) return;
    const pulse = state.scanPulse;
    const progress = pulse.r / pulse.max;
    context.strokeStyle = `rgba(139, 233, 255, ${0.85 * (1 - progress)})`;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(pulse.x, pulse.y, pulse.r, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = `rgba(139, 233, 255, ${0.35 * (1 - progress)})`;
    context.lineWidth = 10;
    context.beginPath();
    context.arc(pulse.x, pulse.y, pulse.r * 0.92, 0, Math.PI * 2);
    context.stroke();
  }

  function drawSurveyRing(state) {
    const target = state.surveyTarget;
    if (!target) return;
    const progress = state.surveyProgress / 1.4;
    context.strokeStyle = 'rgba(255, 209, 102, 0.25)';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(target.x, target.y, target.size + 18, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = PALETTE.lumen;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(target.x, target.y, target.size + 18, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    context.stroke();
    text(`SURVEYING ${target.name.toUpperCase()} ${Math.round(progress * 100)}%`, target.x, target.y - target.size - 28, 13, PALETTE.lumen, 'center', '600');
  }

  function drawNavMarker(nav, state) {
    if (!nav) return;
    context.strokeStyle = 'rgba(139, 233, 255, 0.8)';
    context.lineWidth = 1.5;
    context.setLineDash([6, 6]);
    context.beginPath();
    context.moveTo(state.ship.x, state.ship.y);
    context.lineTo(nav.x, nav.y);
    context.stroke();
    context.setLineDash([]);
    context.beginPath();
    context.arc(nav.x, nav.y, 10, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(nav.x - 16, nav.y);
    context.lineTo(nav.x + 16, nav.y);
    context.moveTo(nav.x, nav.y - 16);
    context.lineTo(nav.x, nav.y + 16);
    context.stroke();
    const dist = Math.round(Math.hypot(nav.x - state.ship.x, nav.y - state.ship.y));
    text(`${nav.label} — ${dist} km`, nav.x, nav.y - 24, 12, PALETTE.scan, 'center', '600');
  }

  function bar(x, y, width, height, fraction, colour, label) {
    context.fillStyle = 'rgba(255, 255, 255, 0.12)';
    context.fillRect(x, y, width, height);
    context.fillStyle = colour;
    context.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
    text(label, x, y - 6, 11, PALETTE.muted, 'left', '600');
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, 64);
    context.strokeStyle = PALETTE.panelEdge;
    context.beginPath();
    context.moveTo(0, 64.5);
    context.lineTo(FIELD.width, 64.5);
    context.stroke();
    text(`LUMEN  ${state.lumen}`, 20, 30, 24, PALETTE.lumen, 'left', '700');
    text(`SURVEYED ${state.surveyed}/${state.bodiesTotal}`, 20, 52, 12, PALETTE.muted, 'left', '600');
    const mins = Math.floor(state.timeLeft / 60);
    const secs = Math.floor(state.timeLeft % 60);
    const clock = `${mins}:${String(secs).padStart(2, '0')}`;
    text(clock, FIELD.width / 2, 36, 28, state.timeLeft < 30 ? PALETTE.danger : PALETTE.text, 'center', '700');
    text('MISSION CLOCK', FIELD.width / 2, 56, 10, PALETTE.muted, 'center', '600');
    bar(FIELD.width - 420, 22, 180, 10, state.ship.fuel / 100, PALETTE.fuel, `FUEL ${Math.round(state.ship.fuel)}%`);
    bar(FIELD.width - 210, 22, 180, 10, state.ship.hull / 100, state.ship.hull < 30 ? PALETTE.danger : PALETTE.hull, `HULL ${Math.max(0, Math.round(state.ship.hull))}%`);
    text('WASD / ARROWS thrust & steer · E scan · P pause · M mute', 20, FIELD.height - 16, 12, PALETTE.muted, 'left');
    if (state.ship.fuel < 20 && !state.over) {
      const blink = 0.5 + 0.5 * Math.sin(state.time * 6);
      text('LOW FUEL — FIND A DEPOT OR A CELL', FIELD.width / 2, 92, 15, `rgba(255, 125, 107, ${0.6 + blink * 0.4})`, 'center', '700');
    }
  }

  function drawLog(state) {
    const width = 320;
    const x = FIELD.width - width - 16;
    const y = 80;
    // Wrap each entry to the panel's width, so no line ever runs past its edge.
    const lines = [];
    for (const entry of state.log.slice(-6)) {
      const colour = entry.kind === 'discover' ? PALETTE.lumen : entry.kind === 'danger' ? PALETTE.danger : entry.kind === 'fuel' ? PALETTE.fuel : PALETTE.text;
      const mins = Math.floor(entry.time / 60);
      const secs = Math.floor(entry.time % 60);
      const stamp = `${mins}:${String(secs).padStart(2, '0')}`;
      const wrapped = wrapText(`${stamp}  ${entry.text}`, width - 28, 12);
      for (const line of wrapped) lines.push({ line, colour });
    }
    const height = 34 + lines.length * 17 + 10;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x + 0.5, y + 0.5, width, height);
    text('SURVEY LOG', x + 14, y + 22, 12, PALETTE.scan, 'left', '700');
    let lineY = y + 44;
    for (const { line, colour } of lines) {
      text(line, x + 14, lineY, 12, colour, 'left');
      lineY += 17;
    }
  }

  /** Split `value` into lines that fit `maxWidth` pixels at `size`, word by word. */
  function wrapText(value, maxWidth, size) {
    context.font = `${size}px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`;
    const words = value.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const next = line === '' ? word : `${line} ${word}`;
      if (context.measureText(next).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function drawMinimap(state) {
    const size = 190;
    const x = FIELD.width - size - 16;
    const y = FIELD.height - size - 16;
    const cx = x + size / 2;
    const cy = y + size / 2;
    const scale = (size / 2 - 8) / MAP_RADIUS;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.arc(cx, cy, size / 2, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    context.fillStyle = '#fff6da';
    context.beginPath();
    context.arc(cx, cy, 3, 0, Math.PI * 2);
    context.fill();
    for (const body of state.bodies) {
      const bx = cx + body.x * scale;
      const by = cy + body.y * scale;
      context.fillStyle = body.surveyed ? PALETTE.lumen : body.charted ? body.colours[0] : 'rgba(147, 167, 196, 0.55)';
      context.beginPath();
      context.arc(bx, by, body.surveyed ? 4 : 3, 0, Math.PI * 2);
      context.fill();
    }
    for (const depot of state.depots) {
      context.fillStyle = PALETTE.depot;
      context.fillRect(cx + depot.x * scale - 2.5, cy + depot.y * scale - 2.5, 5, 5);
    }
    context.save();
    context.translate(cx + state.ship.x * scale, cy + state.ship.y * scale);
    context.rotate(state.ship.angle);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.moveTo(7, 0);
    context.lineTo(-5, -4.5);
    context.lineTo(-5, 4.5);
    context.closePath();
    context.fill();
    context.restore();
    context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    context.strokeRect(cx - (FIELD.width / 2) * scale, cy - (FIELD.height / 2) * scale, FIELD.width * scale, FIELD.height * scale);
    text('SECTOR MAP', cx, y - 8, 11, PALETTE.muted, 'center', '600');
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const alpha = Math.min(1, state.banner.t / 0.6, (3.2 - state.banner.t) / 0.3 + 0.4);
    context.globalAlpha = Math.max(0, Math.min(1, alpha));
    text(state.banner.title.toUpperCase(), FIELD.width / 2, 150, 40, PALETTE.lumen, 'center', '800');
    text(state.banner.sub, FIELD.width / 2, 182, 17, PALETTE.text, 'center', '600');
    context.globalAlpha = 1;
  }

  function panel(width, height) {
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(5, 9, 20, 0.88)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.strokeRect(x + 0.5, y + 0.5, width, height);
    return { x, y };
  }

  function drawTitle(state, best) {
    context.fillStyle = 'rgba(4, 6, 15, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('LUMEN DRIFT', FIELD.width / 2, 218, 72, PALETTE.text, 'center', '800');
    text('A SURVEY OF VEYRA\u2019S VEIL', FIELD.width / 2, 256, 19, PALETTE.scan, 'center', '600');
    text('Pilot the skiff Kestrel through a dead star\u2019s shattered belt.', FIELD.width / 2, 306, 16, PALETTE.muted, 'center');
    text('Scan planets and anomalies, harvest their lumen, and mind your fuel —', FIELD.width / 2, 330, 16, PALETTE.muted, 'center');
    text('the richest finds lie furthest from the star.', FIELD.width / 2, 354, 16, PALETTE.muted, 'center');
    text('WASD / ARROWS — steer & thrust      E — scan pulse      CLICK — set a nav beacon', FIELD.width / 2, 414, 14, PALETTE.text, 'center', '600');
    text('Survey a body by holding close until the ring closes. 240 seconds a run.', FIELD.width / 2, 440, 14, PALETTE.text, 'center', '600');
    const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
    text('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 500, 20, `rgba(255, 209, 102, ${blink})`, 'center', '700');
    if (best > 0) text(`BEST SURVEY  ${best} LUMEN`, FIELD.width / 2, 544, 14, PALETTE.lumen, 'center', '600');
  }

  function drawPaused() {
    context.fillStyle = 'rgba(4, 6, 15, 0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10, 44, PALETTE.text, 'center', '800');
    text('P to resume · R to restart the survey', FIELD.width / 2, FIELD.height / 2 + 30, 15, PALETTE.muted, 'center');
  }

  function drawGameOver(state, best, rankTitle) {
    const { x, y } = panel(620, 420);
    const won = state.won;
    text(won ? 'SURVEY COMPLETE' : 'SIGNAL LOST', FIELD.width / 2, y + 66, 38, won ? PALETTE.lumen : PALETTE.danger, 'center', '800');
    text(won ? rankTitle : 'The Kestrel went dark among the rocks.', FIELD.width / 2, y + 102, 16, PALETTE.text, 'center', '600');
    const rows = [
      ['LUMEN HARVESTED', String(state.lumen)],
      ['BODIES SURVEYED', `${state.surveyed} / ${state.bodiesTotal}`],
      ['FUEL CELLS TAKEN', String(state.cellsTaken)],
      ['DISTANCE FLOWN', `${Math.round(state.distance / 100)} km`],
      ['BEST SURVEY', `${best} lumen`],
    ];
    let rowY = y + 158;
    for (const [label, value] of rows) {
      text(label, x + 48, rowY, 15, PALETTE.muted, 'left', '600');
      text(value, x + 620 - 48, rowY, 15, PALETTE.text, 'right', '700');
      rowY += 36;
    }
    const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
    text('PRESS R OR SPACE TO FLY AGAIN', FIELD.width / 2, y + 372, 17, `rgba(255, 209, 102, ${blink})`, 'center', '700');
  }

  /**
   * Paint one frame. `screen` is title, play, paused or over; `ui` carries the nav beacon and
   * the run's best lumen. In shot mode the caller snaps the camera first, so the frame is exact.
   */
  function draw(state, screen, best, ui) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    context.save();
    context.translate(shakeX, shakeY);
    drawBackground(state);
    // World space: the camera centres on the skiff.
    context.save();
    context.translate(FIELD.width / 2 - camera.x, FIELD.height / 2 - camera.y);
    drawStar(state);
    for (const depot of state.depots) drawDepot(depot, state);
    for (const body of state.bodies) {
      context.save();
      context.translate(body.x, body.y);
      drawPlanet(body, state);
      context.restore();
    }
    for (const rock of state.asteroids) drawAsteroid(rock);
    for (const cell of state.cells) if (!cell.taken) drawFuelCell(cell, state);
    drawScanPulse(state);
    drawParticles(state);
    drawSurveyRing(state);
    drawNavMarker(ui.nav, state);
    drawShip(state.ship, ui.thrusting, state.time);
    context.restore();
    context.restore();
    // Screen space: the interface sits still while the world moves.
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(state);
      drawLog(state);
      drawMinimap(state);
      drawBanner(state);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawGameOver(state, best, ui.rankTitle);
  }

  /** Point the camera at the skiff at once (shot frames), instead of gliding to it. */
  function snapCamera(state) {
    camera.x = state.ship.x;
    camera.y = state.ship.y;
  }

  /** Point the camera at a fixed spot (the title scene frames the star, not the skiff). */
  function setCamera(x, y) {
    camera.x = x;
    camera.y = y;
  }

  /** Ease the camera toward the skiff, a little each frame. */
  function followCamera(state) {
    camera.x += (state.ship.x - camera.x) * 0.1;
    camera.y += (state.ship.y - camera.y) * 0.1;
  }

  return { draw, snapCamera, setCamera, followCamera, screenToWorld };
}
