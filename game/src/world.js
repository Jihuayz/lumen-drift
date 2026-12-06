// The world: Veyra's Veil, a dead star ringed by planets, a belt of rock and three anomalies.
// Generation is seeded, so one seed always builds the same system; the simulation steps in fixed
// slices and reports what happened as event flags.
import {
  ANOMALIES, ASTEROID, DEPOTS, FIELD, FUEL_CELL, MISSION_SECONDS, PLANETS,
  RING_MULTIPLIER, SHIP, SURVEY,
} from './config.js';
import { angle as randomAngle, createRandom, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVER = 1;
export const EVENT_HIT = 2;
export const EVENT_PICKUP = 4;
export const EVENT_SCAN = 8;
export const EVENT_OVER = 16;

/** A body worth surveying: a planet or an anomaly, placed in the world. */
function makeBody(def, x, y) {
  return {
    name: def.name,
    kind: def.kind,
    blurb: def.blurb,
    x, y,
    size: def.size,
    value: def.value,
    ring: def.ring ?? 0,
    orbit: def.orbit ?? 0,
    orbitAngle: def.angle ?? 0,
    orbitSpeed: def.speed ?? 0,
    colours: def.colours ?? ['#c9a7ff', '#8a6fd9', '#efe6ff'],
    ringed: def.ringed ?? false,
    surveyed: false,
    charted: false,
  };
}

export function createWorld(seed) {
  const state = {
    seed,
    time: 0,
    timeLeft: MISSION_SECONDS,
    lumen: 0,
    surveyed: 0,
    bodiesTotal: PLANETS.length + ANOMALIES.length,
    cellsTaken: 0,
    distance: 0,
    over: false,
    won: false,
    ship: { x: 0, y: 520, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuel, hull: SHIP.hull, invulnerable: 0 },
    bodies: [],
    asteroids: [],
    cells: [],
    depots: [],
    particles: [],
    log: [],
    banner: null,
    scanPulse: null,
    scanCooldown: 0,
    surveyTarget: null,
    surveyProgress: 0,
    docked: null,
    shake: 0,
    stars: [],
  };

  /** Lay out the system from the seed: planets on their orbits, the belt, the cells, the stars. */
  function generate() {
    const random = createRandom(seed);
    state.bodies = PLANETS.map((def) => makeBody(def, def.orbit * Math.cos(def.angle), def.orbit * Math.sin(def.angle)));
    for (const def of ANOMALIES) state.bodies.push(makeBody(def, def.x, def.y));
    state.depots = DEPOTS.map((d) => ({ name: d.name, x: d.x, y: d.y }));
    state.asteroids = [];
    for (let i = 0; i < ASTEROID.beltCount; i += 1) {
      const a = randomAngle(random);
      const r = range(random, ASTEROID.beltInner, ASTEROID.beltOuter);
      state.asteroids.push(makeAsteroid(random, r * Math.cos(a), r * Math.sin(a)));
    }
    for (let i = 0; i < ASTEROID.scatterCount; i += 1) {
      const a = randomAngle(random);
      const r = range(random, 900, 3600);
      state.asteroids.push(makeAsteroid(random, r * Math.cos(a), r * Math.sin(a)));
    }
    state.cells = [];
    for (let i = 0; i < FUEL_CELL.count; i += 1) {
      const a = randomAngle(random);
      const r = range(random, ASTEROID.beltInner - 150, ASTEROID.beltOuter + 250);
      state.cells.push({ x: r * Math.cos(a), y: r * Math.sin(a), taken: false, pulse: random() * Math.PI * 2 });
    }
    state.stars = [];
    for (let layer = 0; layer < 3; layer += 1) {
      const layerStars = [];
      for (let i = 0; i < 90 - layer * 20; i += 1) {
        layerStars.push({ x: range(random, -4200, 4200), y: range(random, -4200, 4200), size: range(random, 0.6, 1.8 - layer * 0.3), twinkle: random() * Math.PI * 2 });
      }
      state.stars.push(layerStars);
    }
  }

  function makeAsteroid(random, x, y) {
    const radius = range(random, ASTEROID.minRadius, ASTEROID.maxRadius);
    const verts = [];
    const count = 7 + Math.floor(random() * 4);
    for (let i = 0; i < count; i += 1) verts.push(range(random, 0.7, 1.15));
    return { x, y, radius, verts, rotation: randomAngle(random), spin: range(random, -0.4, 0.4), shade: range(random, 0.5, 0.9) };
  }

  function log(kind, text) {
    state.log.push({ time: state.time, kind, text });
    if (state.log.length > 8) state.log.shift();
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.5, max: 1, colour, size: 1.5 + Math.random() * 2.5 });
    }
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
  }

  /**
   * Drift the system without running the mission: planets keep their orbits and the rocks keep
   * turning, but the clock, the fuel and the hull do not move. The title screen uses this so the
   * sky is alive behind it while the survey has not begun.
   */
  function drift(dt) {
    for (const body of state.bodies) {
      if (body.orbit > 0) {
        body.orbitAngle += body.orbitSpeed * dt;
        body.x = body.orbit * Math.cos(body.orbitAngle);
        body.y = body.orbit * Math.sin(body.orbitAngle);
      }
    }
    for (const rock of state.asteroids) rock.rotation += rock.spin * dt;
    state.time += dt;
  }

  /** Put everything back to the start of the survey. */
  function reset() {
    state.time = 0;
    state.timeLeft = MISSION_SECONDS;
    state.lumen = 0;
    state.surveyed = 0;
    state.cellsTaken = 0;
    state.distance = 0;
    state.over = false;
    state.won = false;
    state.ship = { x: 0, y: 520, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuel, hull: SHIP.hull, invulnerable: 0 };
    state.particles = [];
    state.log = [];
    state.banner = null;
    state.scanPulse = null;
    state.scanCooldown = 0;
    state.surveyTarget = null;
    state.surveyProgress = 0;
    state.docked = null;
    state.shake = 0;
    generate();
    log('info', 'Survey of Veyra\u2019s Veil begun. Chart the system, mind your fuel.');
  }

  /** The nearest body the skiff can survey right now, or null. */
  function surveyable() {
    let best = null;
    let bestDist = Infinity;
    for (const body of state.bodies) {
      if (body.surveyed) continue;
      const dx = body.x - state.ship.x;
      const dy = body.y - state.ship.y;
      const dist = Math.hypot(dx, dy) - body.size;
      if (dist < SURVEY.range && dist < bestDist) {
        best = body;
        bestDist = dist;
      }
    }
    return best;
  }

  /**
   * Advance the world one fixed step. `controls` is { turn: -1|0|1, thrust, scan }.
   * Returns the events that happened this step, as flags.
   */
  function step(dt, controls) {
    if (state.over) return EVENT_NONE;
    let events = EVENT_NONE;
    const ship = state.ship;
    state.time += dt;
    state.timeLeft -= dt;

    // Steering and thrust: the skiff drifts, so every burn is a commitment.
    ship.angle += controls.turn * SHIP.turn * dt;
    if (controls.thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      const back = ship.angle + Math.PI;
      state.particles.push({
        x: ship.x + Math.cos(back) * 16, y: ship.y + Math.sin(back) * 16,
        vx: Math.cos(back) * 90 + (Math.random() - 0.5) * 40,
        vy: Math.sin(back) * 90 + (Math.random() - 0.5) * 40,
        life: 0.35, max: 0.35, colour: '#ffb347', size: 2.5,
      });
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    state.distance += speed * dt;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);

    // Planets drift along their orbits.
    for (const body of state.bodies) {
      if (body.orbit > 0) {
        body.orbitAngle += body.orbitSpeed * dt;
        body.x = body.orbit * Math.cos(body.orbitAngle);
        body.y = body.orbit * Math.sin(body.orbitAngle);
      }
    }
    for (const rock of state.asteroids) rock.rotation += rock.spin * dt;

    // The scan pulse charts whatever it passes over.
    if (controls.scan && state.scanCooldown <= 0) {
      state.scanPulse = { x: ship.x, y: ship.y, r: 30, max: SURVEY.scanRange };
      state.scanCooldown = SURVEY.scanCooldown;
      events |= EVENT_SCAN;
    }
    if (state.scanCooldown > 0) state.scanCooldown -= dt;
    if (state.scanPulse) {
      state.scanPulse.r += 900 * dt;
      for (const body of state.bodies) {
        if (!body.charted && Math.hypot(body.x - state.scanPulse.x, body.y - state.scanPulse.y) <= state.scanPulse.r) {
          body.charted = true;
        }
      }
      if (state.scanPulse.r >= state.scanPulse.max) state.scanPulse = null;
    }

    // Surveying: hold the beam on a body to read it.
    const target = surveyable();
    if (target && target === state.surveyTarget) {
      state.surveyProgress += dt;
    } else {
      state.surveyTarget = target;
      state.surveyProgress = target ? dt : 0;
    }
    if (state.surveyTarget && state.surveyProgress >= SURVEY.holdSeconds) {
      const body = state.surveyTarget;
      body.surveyed = true;
      const payout = Math.round(body.value * RING_MULTIPLIER[body.ring]);
      state.lumen += payout;
      state.surveyed += 1;
      state.surveyTarget = null;
      state.surveyProgress = 0;
      state.banner = { title: body.name, sub: `${body.kind} — surveyed. +${payout} lumen`, t: 3.2 };
      log('discover', `${body.name} (${body.kind}): ${body.blurb} +${payout} lumen.`);
      burst(body.x, body.y, '#ffd166', 26, 160);
      events |= EVENT_DISCOVER;
    }
    if (state.banner) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }

    // Fuel cells: fly through one to take it.
    for (const cell of state.cells) {
      if (cell.taken) continue;
      if (Math.hypot(cell.x - ship.x, cell.y - ship.y) < FUEL_CELL.radius + SHIP.radius) {
        cell.taken = true;
        ship.fuel = Math.min(100, ship.fuel + FUEL_CELL.fuel);
        state.cellsTaken += 1;
        log('fuel', `Fuel cell recovered. +${FUEL_CELL.fuel} fuel.`);
        burst(cell.x, cell.y, '#7dffb0', 12, 110);
        events |= EVENT_PICKUP;
      }
    }

    // Depots refuel a slow skiff that comes alongside.
    let docked = null;
    for (const depot of state.depots) {
      if (Math.hypot(depot.x - ship.x, depot.y - ship.y) < 150 && speed < 130) {
        docked = depot;
        if (ship.fuel < 100) ship.fuel = Math.min(100, ship.fuel + 55 * dt);
      }
    }
    if (docked && state.docked !== docked) log('fuel', `Docked at ${docked.name}. Tanks refilling.`);
    state.docked = docked;

    // Asteroids: a hit costs hull and throws the skiff off course.
    if (ship.invulnerable <= 0) {
      for (const rock of state.asteroids) {
        const dx = ship.x - rock.x;
        const dy = ship.y - rock.y;
        const dist = Math.hypot(dx, dy);
        if (dist < rock.radius + SHIP.radius) {
          const nx = dx / (dist || 1);
          const ny = dy / (dist || 1);
          const into = ship.vx * nx + ship.vy * ny;
          if (into < 0) {
            ship.vx -= 2 * into * nx;
            ship.vy -= 2 * into * ny;
          }
          ship.x = rock.x + nx * (rock.radius + SHIP.radius + 1);
          ship.y = rock.y + ny * (rock.radius + SHIP.radius + 1);
          ship.hull -= ASTEROID.damage;
          ship.invulnerable = ASTEROID.invulnerableSeconds;
          state.shake = 1;
          burst(ship.x, ship.y, '#ff7d6b', 18, 180);
          log('danger', `Hull strike — asteroid impact. Hull ${Math.max(0, Math.round(ship.hull))}%.`);
          events |= EVENT_HIT;
          break;
        }
      }
    }

    // Particles age out.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    if (ship.hull <= 0) {
      state.over = true;
      state.won = false;
      burst(ship.x, ship.y, '#ff7d6b', 40, 260);
      burst(ship.x, ship.y, '#ffd166', 24, 200);
      events |= EVENT_OVER;
    } else if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      state.won = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, drift };
}

/** The playfield's logical size, for the renderer to scale against. */
export { FIELD };
