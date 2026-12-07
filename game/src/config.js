// Emberline Cup tuning: every number the match balances on lives here.
export const CFG = {
  width: 1280,
  height: 800,
  pitch: { x: 80, y: 118, w: 1120, h: 564 },
  goalHalf: 72,
  goalDepth: 26,
  playerRadius: 13,
  ballRadius: 8,
  // One full match is about six real minutes: 90 game minutes at 4 seconds each.
  secondsPerGameMinute: 4,
  halfMinutes: 45,
  fullMinutes: 90,
  walkSpeed: 165,
  sprintSpeed: 265,
  aiSpeed: 185,
  passSpeed: 560,
  shotSpeed: 780,
  ballFriction: 0.985,
  staminaMax: 100,
  sprintDrain: 16,
  staminaRecover: 7,
  tiredThreshold: 30,
  crowdPerPass: 9,
  surgeSeconds: 10,
  tackleRadius: 30,
  possessRadius: 26,
};

export const WEATHERS = [
  { id: 'sunny', label: 'SUNNY', friction: 0.985, curve: 0, tint: null, note: 'Dry pitch, true bounce' },
  { id: 'rain', label: 'RAIN', friction: 0.994, curve: 0, tint: 'rgba(90,130,200,0.10)', note: 'Wet ball slides further' },
  { id: 'wind', label: 'WIND', friction: 0.985, curve: 90, tint: 'rgba(200,200,160,0.07)', note: 'Shots bend in the wind' },
  { id: 'night', label: 'NIGHT', friction: 0.985, curve: 0, tint: 'rgba(10,20,60,0.16)', note: 'Under the floodlights' },
  { id: 'snow', label: 'LIGHT SNOW', friction: 0.978, curve: 0, tint: 'rgba(255,255,255,0.10)', note: 'Soft pitch, slower ball' },
  { id: 'fog', label: 'THIN FOG', friction: 0.985, curve: 0, tint: 'rgba(220,230,230,0.10)', note: 'Far touchline fades in fog' },
];

export function weatherFor(seed) {
  return WEATHERS[((seed % WEATHERS.length) + WEATHERS.length) % WEATHERS.length];
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function lerp(a, b, t) { return a + (b - a) * t; }
