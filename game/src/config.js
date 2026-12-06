// LUMEN DRIFT — tuning, palette and the star system of Veyra's Veil.
// Every number the game balances on lives here, so a tweak never hunts through logic.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One survey run lasts this long, in seconds. */
export const MISSION_SECONDS = 240;

export const SHIP = {
  radius: 13,
  turn: 3.4, // radians per second
  thrust: 260, // acceleration, world units per second squared
  drag: 0.35, // velocity kept per second is e^-drag
  maxSpeed: 540,
  fuelBurn: 4.0, // fuel per second of thrust: a tank lasts 25 s of burning, so coast
  hull: 100,
  fuel: 100,
};

/** Surveying a body: how close, and how long the beam must hold. */
export const SURVEY = {
  range: 150, // extra reach beyond the body's radius
  holdSeconds: 1.4,
  scanRange: 900, // the scan pulse charts bodies inside this radius
  scanCooldown: 2.5,
};

export const ASTEROID = {
  beltInner: 1850,
  beltOuter: 2450,
  beltCount: 64,
  scatterCount: 18,
  minRadius: 12,
  maxRadius: 34,
  damage: 9,
  invulnerableSeconds: 1.2,
};

/** Fuel cells drift in the belt; flying through one refuels the skiff. */
export const FUEL_CELL = { count: 14, radius: 11, fuel: 30 };

/** Two depots: one near the launch point, one out past the belt. */
export const DEPOTS = [
  { name: 'Relay Thren', x: 420, y: -260 },
  { name: 'Relay Halcyon', x: -2650, y: 1750 },
];

/**
 * The bodies worth reaching. `orbit` is the distance from Veyra's Heart, `value` the lumen a
 * survey pays, `ring` the distance band (0 inner, 1 mid, 2 outer) that sets the payout multiplier.
 * Further out pays more: the map rewards going further.
 */
export const PLANETS = [
  { name: 'Thren', kind: 'rust desert', orbit: 720, size: 64, angle: 0.6, speed: 0.011, value: 40, ring: 0, colours: ['#b5563a', '#7e3b28', '#d98a5f'], blurb: 'Rust dunes under a thin sky. Old rover tracks, no rover.' },
  { name: 'Ilysa', kind: 'ice world', orbit: 1180, size: 58, angle: 2.4, speed: 0.008, value: 60, ring: 0, colours: ['#bfe3f2', '#7fb3cc', '#e8f6ff'], blurb: 'A frozen ocean. Something glints beneath the shelf ice.' },
  { name: 'Ostram', kind: 'ringed giant', orbit: 1680, size: 104, angle: 4.1, speed: 0.006, value: 90, ring: 1, colours: ['#d9a75f', '#a87c3f', '#f2d49b'], ringed: true, blurb: 'A giant wearing a thin bright ring. Storms the size of moons.' },
  { name: 'Nadir', kind: 'dark rock', orbit: 2220, size: 52, angle: 5.3, speed: 0.005, value: 120, ring: 1, colours: ['#5a5560', '#38343e', '#8a8494'], blurb: 'A rock that never sees its star. Warm vents on the far side.' },
  { name: 'Halcyon', kind: 'ocean world', orbit: 2830, size: 78, angle: 1.9, speed: 0.004, value: 160, ring: 2, colours: ['#3f8fb5', '#2a6a8a', '#7fd4c9'], blurb: 'Open water, green shallows, and a reef that sings back.' },
  { name: 'The Choir', kind: 'signal source', orbit: 3350, size: 46, angle: 3.6, speed: 0.003, value: 220, ring: 2, colours: ['#c9a7ff', '#8a6fd9', '#efe6ff'], blurb: 'A signal with no sender, repeating a lullaby in primes.' },
];

/** Anomalies: one-off sites with their own stories. */
export const ANOMALIES = [
  { name: 'MSV Ardent', kind: 'derelict freighter', x: 1500, y: -900, size: 30, value: 100, blurb: 'Her crew left in a hurry. The cargo manifest ends mid-word.' },
  { name: 'Shatterfield', kind: 'crystal field', x: -1900, y: -1400, size: 40, value: 80, blurb: 'Crystals grown like frost, humming in the dark.' },
  { name: 'The Long Buoy', kind: 'old beacon', x: 900, y: 2400, size: 22, value: 70, blurb: 'A beacon older than the survey, still blinking its name.' },
];

/** Payout multiplier by distance ring: going further pays more. */
export const RING_MULTIPLIER = [1, 1.5, 2];

/** How the survey is graded when the clock runs out. */
export const RANKS = [
  { min: 900, title: 'Master Cartographer' },
  { min: 600, title: 'Veteran Surveyor' },
  { min: 350, title: 'Surveyor' },
  { min: 150, title: 'Drifter' },
  { min: 0, title: 'Tourist' },
];

export const PALETTE = {
  space: '#04060f',
  nebulaA: '#1b2a52',
  nebulaB: '#3a1f4d',
  star: '#e8f1ff',
  ship: '#8be9ff',
  shipDark: '#2a7ea8',
  flame: '#ffb347',
  flameCore: '#ffe9a8',
  lumen: '#ffd166',
  fuel: '#7dffb0',
  hull: '#ff7d6b',
  panel: 'rgba(8, 14, 28, 0.78)',
  panelEdge: 'rgba(139, 233, 255, 0.35)',
  text: '#eaf3ff',
  muted: '#93a7c4',
  scan: '#8be9ff',
  danger: '#ff6b5e',
  depot: '#7dffb0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-drift.best';
