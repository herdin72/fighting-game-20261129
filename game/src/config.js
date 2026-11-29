// Every tuning number, colour and move in one place. The arena is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A round lasts 60 seconds; first to 2 round wins takes the match. */
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;

/** Small deterministic PRNG (mulberry32) for particles and the shot autopilot. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const FIGHTER = {
  width: 64,
  height: 150,
  walkSpeed: 330,
  jumpVelocity: 950,
  gravity: 2600,
  maxHp: 100,
  maxMeter: 100,
  specialCost: 50,
};

/**
 * The move table. Each move has a reach (pixels from the attacker's centre),
 * damage, startup / active / recovery frames, the stun it deals, and the
 * knockback it applies. Jab is quick and short, the roundhouse kick reaches
 * further but recovers slowly, and the special throws a projectile.
 */
export const MOVES = {
  jab: { reach: 78, damage: 6, startup: 5, active: 3, recovery: 9, hitstun: 12, blockstun: 7, knockback: 140, meter: 10 },
  kick: { reach: 112, damage: 10, startup: 9, active: 4, recovery: 16, hitstun: 18, blockstun: 10, knockback: 260, meter: 14 },
  special: { reach: 60, damage: 12, startup: 12, active: 2, recovery: 18, hitstun: 20, blockstun: 12, knockback: 200, meter: 0 },
};

export const PROJECTILE = { speed: 620, width: 34, height: 26, damage: 12, hitstun: 20, knockback: 220 };

/** The two original fighters. Nothing here copies a commercial game. */
export const FIGHTERS = [
  {
    id: 'pyra',
    name: 'PYRA',
    title: 'the Ember Fox',
    body: '#e8641f',
    dark: '#a83c0c',
    light: '#ffb347',
    accent: '#ffd23e',
    skin: '#f7c08a',
    speed: 350,
  },
  {
    id: 'grom',
    name: 'GROM',
    title: 'the Stone Warden',
    body: '#5d7a99',
    dark: '#33475c',
    light: '#9fc3e0',
    accent: '#7fe0c3',
    skin: '#8fa8bd',
    speed: 300,
  },
];

export const ARENA = {
  skyTop: '#2b1055',
  skyMid: '#7597de',
  skyLow: '#ff9a5c',
  sun: '#ffd23e',
  mountainFar: '#4a2b6b',
  mountainNear: '#33204a',
  floorTop: '#6b4a2f',
  floor: '#4a3120',
  floorLine: '#2e1d12',
  torch: '#ff8c1a',
};
