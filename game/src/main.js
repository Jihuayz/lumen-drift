// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the star system. ?shot=start|play|discover|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, MISSION_SECONDS, RANKS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DISCOVER, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_SCAN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

/** The rank title a lumen total earns when the clock runs out. */
export function rankFor(lumen) {
  for (const rank of RANKS) if (lumen >= rank.min) return rank.title;
  return RANKS[RANKS.length - 1].title;
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  if (scene.camera) renderer.setCamera(scene.camera.x, scene.camera.y);
  else renderer.snapCamera(world.state);
  let painted = 0;
  function paint() {
    const ui = { nav: null, thrusting: false, rankTitle: rankFor(world.state.lumen) };
    renderer.draw(world.state, scene.screen, scene.best, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let nav = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    nav = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.click();
    announce(`Playing. Survey Veyra's Veil — ${MISSION_SECONDS / 60} minutes on the clock.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.lumen > best) {
      best = world.state.lumen;
      saveBest(best);
    }
    audio.over();
    const state = world.state;
    announce(state.won
      ? `Survey complete. ${state.lumen} lumen, ${state.surveyed} of ${state.bodiesTotal} bodies charted. Rank ${rankFor(state.lumen)}.`
      : `Signal lost. ${state.lumen} lumen banked before the Kestrel went dark.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & 16) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function handleMouse() {
    const mouse = input.takeMouse();
    if (!mouse.clicked) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const point = renderer.screenToWorld(mouse.x, mouse.y);
    let nearest = null;
    let nearestDist = 70;
    for (const body of world.state.bodies) {
      const dist = Math.hypot(body.x - point.x, body.y - point.y);
      if (dist < nearestDist) {
        nearest = body;
        nearestDist = dist;
      }
    }
    if (nearest) nav = { x: nearest.x, y: nearest.y, label: nearest.name };
    else nav = { x: point.x, y: point.y, label: 'WAYPOINT' };
    audio.click();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.drift(STEP);
      return;
    }
    const controls = input.controls();
    if (controls.brake) {
      const ship = world.state.ship;
      ship.vx *= 0.94;
      ship.vy *= 0.94;
    }
    const events = world.step(STEP, controls);
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_DISCOVER) audio.discover();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(world.state.ship.hull <= 25 ? 'Hull critical.' : 'Hull strike.');
    }
    if (nav) {
      const dist = Math.hypot(nav.x - world.state.ship.x, nav.y - world.state.ship.y);
      if (dist < 50) nav = null;
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleMouse();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.followCamera(world.state);
    const ui = {
      nav,
      thrusting: screen === SCREEN_PLAY && input.controls().thrust,
      rankTitle: rankFor(world.state.lumen),
    };
    renderer.draw(world.state, screen, best, ui);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lumen Drift. Press Space or click to launch the survey.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
