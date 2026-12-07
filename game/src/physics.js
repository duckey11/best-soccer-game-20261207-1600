// Ball physics: friction, height arc, wind curve, post bounces, goal mouth.
import { CFG, clamp } from './config.js';

export function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, z: 0, vz: 0, trail: [], shadowX: x, shadowY: y, spin: 0 };
}

export function kickBall(ball, tx, ty, speed, height = 0) {
  const d = Math.max(1, Math.hypot(tx - ball.x, ty - ball.y));
  ball.vx = ((tx - ball.x) / d) * speed;
  ball.vy = ((ty - ball.y) / d) * speed;
  ball.vz = height;
  ball.z = 0;
}

export function updateBall(ball, dt, weather) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 520 * dt;
  if (ball.z <= 0) { ball.z = 0; if (ball.vz < 0) ball.vz = 0; }
  // Wind bends a shot sideways while it flies.
  if (weather && weather.curve && (Math.abs(ball.vx) > 60 || Math.abs(ball.vy) > 60)) {
    ball.vy += weather.curve * dt * 0.35;
  }
  const f = Math.pow(weather ? weather.friction : CFG.ballFriction, dt * 60);
  ball.vx *= f; ball.vy *= f;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.pop();
  ball.shadowX = ball.x; ball.shadowY = ball.y;
  const p = CFG.pitch;
  // Bounce off the top and bottom touchlines, and off the goal posts.
  if (ball.y < p.y + 6) { ball.y = p.y + 6; ball.vy = Math.abs(ball.vy) * 0.6; }
  if (ball.y > p.y + p.h - 6) { ball.y = p.y + p.h - 6; ball.vy = -Math.abs(ball.vy) * 0.6; }
  return ball;
}

export function ballInGoalMouth(ball, side) {
  const cy = CFG.pitch.y + CFG.pitch.h / 2;
  return Math.abs(ball.y - cy) < CFG.goalHalf - 4;
}

export function ballSpeed(ball) { return Math.hypot(ball.vx, ball.vy); }

export function clampToPitch(x, y, margin = 10) {
  const p = CFG.pitch;
  return {
    x: clamp(x, p.x + margin, p.x + p.w - margin),
    y: clamp(y, p.y + margin, p.y + p.h - margin),
  };
}
