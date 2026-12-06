// The screenshot scenes behind ?shot=start|play|discover|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot (turn
// toward the nearest unsurveyed body, thrust when lined up, scan when close, swing around the
// nearest rock dead ahead), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { EVENT_OVER, EVENT_DISCOVER } from './world.js';
import { STEP, SURVEY } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const DISCOVER_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 300;
const SAMPLE = 1 / 30;

/** Steer toward an absolute angle: -1, 0 or 1, from the angle between the nose and it. */
function steerToAngle(ship, wanted) {
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (diff > 0.25) return 1;
  if (diff < -0.25) return -1;
  return 0;
}

/** Steer toward a point: -1, 0 or 1, from the angle between the nose and the target. */
function steerToward(ship, tx, ty) {
  return steerToAngle(ship, Math.atan2(ty - ship.y, tx - ship.x));
}

/** The nearest rock roughly ahead of the skiff, inside `ahead` units, or null. */
function rockAhead(state, ahead) {
  const ship = state.ship;
  const fx = Math.cos(ship.angle);
  const fy = Math.sin(ship.angle);
  let nearest = null;
  let nearestDist = Infinity;
  for (const rock of state.asteroids) {
    const dx = rock.x - ship.x;
    const dy = rock.y - ship.y;
    const along = dx * fx + dy * fy;
    if (along < 0 || along > ahead) continue;
    const side = dx * -fy + dy * fx;
    if (Math.abs(side) < rock.radius + 60 && along < nearestDist) {
      nearest = { rock, side };
      nearestDist = along;
    }
  }
  return nearest;
}

/**
 * The autopilot: pick the nearest unsurveyed body (or fuel when the tanks run low), fly at it,
 * scan when in range, and dodge the rock dead ahead. It burns fuel in bursts and coasts between
 * them: a tank has to last the whole survey.
 */
function autopilot(state) {
  const ship = state.ship;
  let target = null;
  let targetDist = Infinity;
  if (ship.fuel < 45) {
    for (const cell of state.cells) {
      if (cell.taken) continue;
      const dist = Math.hypot(cell.x - ship.x, cell.y - ship.y);
      if (dist < targetDist) {
        target = cell;
        targetDist = dist;
      }
    }
    for (const depot of state.depots) {
      const dist = Math.hypot(depot.x - ship.x, depot.y - ship.y);
      if (dist < targetDist) {
        target = depot;
        targetDist = dist;
      }
    }
  }
  if (!target) {
    for (const body of state.bodies) {
      if (body.surveyed) continue;
      const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
      if (dist < targetDist) {
        target = body;
        targetDist = dist;
      }
    }
  }
  if (!target) return { turn: 0, thrust: false, scan: false };
  const threat = rockAhead(state, 380);
  let turn = steerToward(ship, target.x, target.y);
  // A rock dead ahead: steer to the side it is not on, and keep burning to change course.
  if (threat) return { turn: threat.side >= 0 ? -1 : 1, thrust: true, scan: false };
  const speed = Math.hypot(ship.vx, ship.vy);
  // Hold station to survey: inside the survey ring, kill velocity first so the beam can hold.
  if (target.size !== undefined && targetDist < target.size + SURVEY.range + 30) {
    if (speed > 90) {
      return { turn: steerToAngle(ship, Math.atan2(-ship.vy, -ship.vx)), thrust: true, scan: false };
    }
    return { turn, thrust: targetDist > 80 && speed < 50, scan: targetDist < 900 && !target.charted };
  }
  const bearing = Math.atan2(target.y - ship.y, target.x - ship.x);
  let diff = bearing - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const aligned = Math.abs(diff) < 0.5;
  // Coast when already fast and far away; burn only to get moving, to line up, or to stop.
  const thrust = aligned && (speed < 240 || targetDist < 260);
  const scan = targetDist < 900 && !target.charted;
  return { turn, thrust, scan };
}

/**
 * Set `world` to the named scene (start, play, discover or end; any other name is start) and
 * return the screen to draw over it, the best score to show, and the camera to frame it with
 * (null means the camera sits on the skiff, as in play).
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'discover' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { turn: 0, thrust: false, scan: false });
    // Frame the dead star, the skiff below it and Thren off to the right.
    return { screen: SCREEN_TITLE, best: 0, camera: { x: 0, y: 260 } };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'discover' ? DISCOVER_LIMIT_SECONDS : 75;
  let over = false;
  let found = false;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(state));
    if (events & EVENT_DISCOVER) {
      found = true;
      if (name === 'discover') break;
    }
    // The play scene ends mid-survey of the second body: ship, planet, survey ring and log.
    if (name === 'play' && state.surveyed >= 1 && state.surveyTarget && state.surveyProgress > 0.5) break;
    if (events & EVENT_OVER) {
      over = true;
      break;
    }
  }
  // The play scene keeps the scan pulse visible and the log full: fire one last scan.
  if (name === 'play' && !over) {
    world.step(STEP, { turn: 0, thrust: false, scan: true });
    for (let i = 0; i < 0.4 / STEP; i += 1) world.step(STEP, { turn: 0, thrust: false, scan: false });
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: found ? state.lumen : 0, camera: null };
}
