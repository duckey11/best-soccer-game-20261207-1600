// Team AI: teammates hold formation and make runs off the ball, opponents press the
// carrier, and the goalkeeper dives at shots. Nobody crowds the ball.
import { CFG, clamp, dist } from './config.js';
import { kickBall } from './physics.js';

export function moveToward(pl, tx, ty, speed, dt) {
  const d = dist(pl.x, pl.y, tx, ty);
  if (d < 4) return;
  const s = Math.min(speed, d / Math.max(dt, 0.001));
  pl.x += ((tx - pl.x) / d) * s * dt;
  pl.y += ((ty - pl.y) / d) * s * dt;
}

export function nearestPlayer(players, x, y, exclude) {
  let best = null; let bd = Infinity;
  for (const p of players) {
    if (exclude && p === exclude) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

export function choosePassTarget(carrier, teammates, dirX, dirY) {
  let best = null; let bestScore = -Infinity;
  for (const t of teammates) {
    if (t === carrier || t.role === 'GK') continue;
    const dx = t.x - carrier.x; const dy = t.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const along = (dx * dirX + dy * dirY) / Math.max(d, 1);
    const score = along * 2 - d / 900 + (t.role === 'FW' ? 0.35 : 0);
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}

export function updateTeammates(state, dt) {
  const p = CFG.pitch;
  const home = state.home;
  const ball = state.ball;
  const mods = state.mods;
  for (const pl of home) {
    if (pl === state.controlled || pl.hasBall) continue;
    if (pl.role === 'GK') continue;
    // The intended pass receiver runs to meet the ball instead of holding shape.
    if (state.passTarget === pl) {
      moveToward(pl, ball.x, ball.y, CFG.sprintSpeed, dt);
      continue;
    }
    // Formation spot, pulled toward the ball but never abandoning shape.
    const fx = pl.homeFx;
    const spotX = p.x + fx * p.w;
    const spotY = p.y + pl.homeFy * p.h;
    const pull = 0.28;
    const tx = spotX + (ball.x - spotX) * pull;
    const ty = spotY + (ball.y - spotY) * pull * 0.6;
    // Forwards make runs ahead of the ball when we own it.
    let runX = tx; let runY = ty;
    if (state.possession === 'home' && pl.role === 'FW') {
      runX = tx + 70; runY = ty + (ball.y < p.y + p.h / 2 ? -30 : 30);
    }
    moveToward(pl, runX, runY, CFG.aiSpeed * mods.sprint * 0.75, dt);
    pl.x = clamp(pl.x, p.x + 8, p.x + p.w - 8);
    pl.y = clamp(pl.y, p.y + 8, p.y + p.h - 8);
  }
}

export function updateOpponents(state, dt, rng) {
  const p = CFG.pitch;
  const away = state.away;
  const ball = state.ball;
  const oppGoalX = p.x + p.w;
  for (const pl of away) {
    if (pl.role === 'GK') continue;
    if (pl.hasBall) {
      // Carry toward the home goal, dribble past the nearest defender.
      const targetX = p.x - 20;
      const targetY = p.y + p.h / 2 + (pl.index % 3 - 1) * 90;
      moveToward(pl, targetX, targetY, CFG.aiSpeed * 0.9, dt);
      // Shoot when close, pass when pressed.
      if (pl.x < p.x + 260 && Math.abs(pl.y - (p.y + p.h / 2)) < 170) {
        const gy = p.y + p.h / 2 + (rng.next() - 0.5) * 100;
        kickBall(ball, p.x - 40, gy, CFG.shotSpeed * 0.9, 150);
        pl.hasBall = false; state.possession = 'loose'; state.lastTouch = 'away';
        state.events.push({ type: 'shot', team: 'away', minute: state.minute });
      }
      continue;
    }
    if (state.possession === 'home' || state.possession === 'loose') {
      // Two nearest press the carrier, the rest hold shape.
      const sorted = [...away].filter((q) => q.role !== 'GK').sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
      const pressing = sorted.indexOf(pl) < 2;
      if (pressing) {
        moveToward(pl, ball.x, ball.y, CFG.aiSpeed * 1.02, dt);
      } else {
        const spotX = p.x + (1 - pl.homeFx) * p.w;
        const spotY = p.y + pl.homeFy * p.h;
        moveToward(pl, spotX, spotY, CFG.aiSpeed * 0.7, dt);
      }
    } else {
      // We have the ball: support the carrier, spread wide.
      const spotX = p.x + (1 - pl.homeFx) * p.w;
      const spotY = p.y + pl.homeFy * p.h;
      moveToward(pl, spotX + 40, spotY, CFG.aiSpeed * 0.7, dt);
    }
    pl.x = clamp(pl.x, p.x + 8, p.x + p.w - 8);
    pl.y = clamp(pl.y, p.y + 8, p.y + p.h - 8);
  }
}

export function updateGoalkeeper(state, dt) {
  const p = CFG.pitch; const cy = p.y + p.h / 2;
  for (const team of ['home', 'away']) {
    const players = team === 'home' ? state.home : state.away;
    const gk = players[0];
    const ownX = team === 'home' ? p.x + 14 : p.x + p.w - 14;
    const ball = state.ball;
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const incoming = team === 'home'
      ? ball.vx < -260 && ball.x < p.x + 220
      : ball.vx > 260 && ball.x > p.x + p.w - 220;
    if (incoming && gk.dive === 0) {
      // Dive at the shot: keeper reads the ball line and commits.
      gk.dive = 0.55; gk.diveX = ball.x; gk.diveY = ball.y;
      state.events.push({ type: 'dive', team, minute: state.minute });
    }
    if (gk.dive > 0) {
      gk.dive -= dt;
      gk.x += (gk.diveX - gk.x) * dt * 3.2;
      gk.y += (gk.diveY - gk.y) * dt * 3.2;
      // A rising shot (high z) beats the keeper; only a low ball can be parried.
      if (dist(gk.x, gk.y, ball.x, ball.y) < 24 && ballSpeed > 100 && ball.z < 28) {
        // Save: parry the ball away from goal.
        ball.vx = team === 'home' ? Math.abs(ball.vx) * 0.7 + 120 : -Math.abs(ball.vx) * 0.7 - 120;
        ball.vy = (ball.y < cy ? -1 : 1) * 220;
        ball.vz = 90;
        state.events.push({ type: 'save', team, minute: state.minute });
        state.possession = 'loose';
      }
      continue;
    }
    const tx = ownX;
    const ty = cy + (ball.y - cy) * 0.32;
    moveToward(gk, tx, clamp(ty, cy - CFG.goalHalf, cy + CFG.goalHalf), 150, dt);
  }
}
