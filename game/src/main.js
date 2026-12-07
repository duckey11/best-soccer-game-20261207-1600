// Emberline Cup: game loop and wiring. Menu and draft, then a full 90 minute match.
import { CFG, clamp, dist } from './config.js';
import { makeRng, hashSeed } from './random.js';
import { updateBall, kickBall, ballInGoalMouth, ballSpeed } from './physics.js';
import { CLUBS } from './teams.js';
import { FORMATIONS, SPARKS, createDraft, sparkModifiers } from './tactics.js';
import { updateTeammates, updateOpponents, updateGoalkeeper, choosePassTarget, nearestPlayer, moveToward } from './ai.js';
import { createMatch, resetKickoff, onGoal, awardFreeKick, advanceClock, resumeAfterHalftime, startShootout, shootoutKick } from './match.js';
import { createCrowd, crowdPass, crowdGoal, trySurge, updateCrowd, surgeMultiplier } from './crowd.js';
import { drawGame, drawMenu } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeShotMatch } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shotName = params.get('shot');
const simMode = params.get('sim') === '1';
const fastMode = params.get('fast') === '1' || simMode;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const rng = makeRng(seed * 7919 + hashSeed('emberline'));

let screen = 'menu';
let match = null;
let draft = createDraft();
let menuChoice = 0;
let time = 0;
let last = performance.now();
let switchT = 0;
let simT = 0;

function startMatch(mode) {
  const opponents = CLUBS.filter((c) => c.id !== 'ember');
  const away = mode === 'cup' ? opponents[0] : opponents[1];
  match = createMatch({
    homeId: 'ember', awayId: away.id,
    formation: draft.formation, spark: draft.spark,
    seed, mode: mode === 'shootout' ? 'quick' : mode,
  });
  match.crowdState = createCrowd();
  match.passLine = null;
  match.menuChoice = menuChoice;
  match.draft = draft;
  if (mode === 'shootout') startShootout(match);
  screen = 'match';
  audio.unlock(); audio.whistle(false);
}

function startShotMatch() {
  match = makeShotMatch(shotName, seed);
  screen = 'match';
}

if (shotName) startShotMatch();

function doPass(state, dirX, dirY) {
  const carrier = state.controlled;
  if (!carrier || !carrier.hasBall) return false;
  const target = choosePassTarget(carrier, state.home, dirX, dirY);
  if (!target) return false;
  const err = carrier.stamina < 30 ? 40 : 14;
  const tx = target.x + (rng.next() - 0.5) * err * 2 / state.mods.pass;
  const ty = target.y + (rng.next() - 0.5) * err * 2 / state.mods.pass;
  kickBall(state.ball, tx, ty, CFG.passSpeed * state.mods.pass, 30);
  carrier.hasBall = false;
  state.possession = 'loose';
  state.lastTouch = 'home';
  state.passTarget = target;
  state.passLine = { x1: carrier.x, y1: carrier.y, x2: target.x, y2: target.y, t: 0.7 };
  audio.pass();
  return true;
}

function doShoot(state) {
  const carrier = state.controlled;
  if (!carrier || !carrier.hasBall) return false;
  const p = CFG.pitch; const cy = p.y + p.h / 2;
  const aimY = cy + (rng.next() - 0.5) * 110;
  kickBall(state.ball, p.x + p.w + 60, aimY, CFG.shotSpeed * state.mods.shot, 190);
  carrier.hasBall = false;
  state.possession = 'loose';
  state.lastTouch = 'home';
  state.shots++;
  state.events.push({ type: 'shot', team: 'home', minute: state.minute });
  audio.kick();
  return true;
}

function tryTackle(state) {
  const carrier = state.away.find((p) => p.hasBall);
  if (!carrier) return;
  const me = state.controlled;
  if (!me || dist(me.x, me.y, carrier.x, carrier.y) > CFG.tackleRadius + 6) return;
  const win = rng.next() < 0.62 * state.mods.tackle;
  if (win) {
    carrier.hasBall = false;
    me.hasBall = true; state.possession = 'home'; state.lastTouch = 'home';
    state.ball.x = me.x; state.ball.y = me.y; state.ball.vx = 0; state.ball.vy = 0;
    state.events.push({ type: 'tackle', team: 'home', minute: state.minute });
  } else if (rng.next() < 0.35 * state.mods.foul) {
    awardFreeKick(state, 'away', carrier.x, carrier.y, 'Late tackle');
    audio.foul(); audio.whistle(false);
  }
}

function receiveBall(state) {
  const ball = state.ball;
  if (ballSpeed(ball) > 620) return;
  for (const pl of [...state.home, ...state.away]) {
    if (pl.role === 'GK' && dist(pl.x, pl.y, ball.x, ball.y) < 30) continue;
    if (dist(pl.x, pl.y, ball.x, ball.y) < CFG.possessRadius + 6) {
      if (state.passTarget && pl !== state.passTarget && pl.team === 'home') continue;
      // A completed pass builds the crowd chain.
      if (state.possession === 'loose' && state.lastTouch === 'home' && pl.team === 'home') {
        state.passChain++;
        crowdPass(state.crowdState, state.mods);
      }
      pl.hasBall = true;
      state.possession = pl.team;
      state.lastTouch = pl.team;
      state.passTarget = null;
      ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
      if (pl.team === 'home') state.controlled = pl;
      return;
    }
  }
}

function checkGoalAndBounds(state) {
  const ball = state.ball; const p = CFG.pitch;
  if (ball.x > p.x + p.w + 4 && ballInGoalMouth(ball, 'right')) { onGoal(state, 'home'); crowdGoal(state.crowdState); audio.cheer(); return; }
  if (ball.x < p.x - 4 && ballInGoalMouth(ball, 'left')) { onGoal(state, 'away'); crowdGoal(state.crowdState); audio.cheer(); return; }
  // Out past the goal line outside the mouth: goal kick, ball back to a keeper.
  if (ball.x > p.x + p.w + 24 || ball.x < p.x - 24) {
    const defendingHome = ball.x > p.x + p.w;
    for (const pl of [...state.home, ...state.away]) pl.hasBall = false;
    const gk = defendingHome ? state.home[0] : state.away[0];
    ball.x = defendingHome ? p.x + 40 : p.x + p.w - 40;
    ball.y = p.y + p.h / 2; ball.vx = 0; ball.vy = 0; ball.z = 0;
    gk.x = ball.x; gk.y = ball.y; gk.hasBall = true;
    state.possession = gk.team;
    if (gk.team === 'home') state.controlled = gk;
    state.events.push({ type: 'goalkick', team: gk.team, minute: state.minute });
  }
}

function updateControlled(state, dt) {
  const me = state.controlled;
  if (!me) return;
  const axis = input.axis();
  const sprinting = input.keys.has('KeyS') && axis.active && me.stamina > 1;
  me.sprinting = sprinting;
  let speed = sprinting ? CFG.sprintSpeed : CFG.walkSpeed;
  speed *= surgeMultiplier(state.crowdState);
  if (me.stamina < CFG.tiredThreshold) speed *= 0.72;
  if (axis.active) { me.x += axis.x * speed * dt; me.y += axis.y * speed * dt; }
  me.stamina = clamp(me.stamina + (sprinting ? -CFG.sprintDrain * dt : CFG.staminaRecover * dt * (me.hasBall ? 0.6 : 1)), 0, CFG.staminaMax);
  me.tired = me.stamina < CFG.tiredThreshold;
  const p = CFG.pitch;
  me.x = clamp(me.x, p.x + 8, p.x + p.w - 8);
  me.y = clamp(me.y, p.y + 8, p.y + p.h - 8);
  if (me.hasBall) { state.ball.x = me.x + 16; state.ball.y = me.y + 6; state.ball.vx = 0; state.ball.vy = 0; }
  // Control follows the ball carrier on our team, or the nearest player when loose.
  switchT -= dt;
  if (switchT <= 0) {
    switchT = 0.4;
    const carrier = state.home.find((p2) => p2.hasBall);
    if (carrier && carrier !== me) state.controlled = carrier;
    else if (!me.hasBall && state.possession !== 'home') {
      const near = nearestPlayer(state.home, state.ball.x, state.ball.y);
      if (near && near.role !== 'GK') state.controlled = near;
    }
  }
}

function simPilot(state, dt) {
  // Autopilot for ?sim=1: chase, pass forward, shoot in range, use Surge when full.
  simT -= dt;
  const me = state.controlled;
  if (!me) return;
  if (state.crowdState.meter >= 100) { if (trySurge(state.crowdState)) state.events.push({ type: 'surge', team: 'home', minute: state.minute }); }
  if (me.hasBall) {
    const p = CFG.pitch;
    // A goalkeeper with the ball plays it out at once instead of dribbling.
    if (me.role === 'GK') { doPass(state, 1, 0); return; }
    const goalX = p.x + p.w; const goalY = p.y + p.h / 2;
    const dGoal = dist(me.x, me.y, goalX, goalY);
    if (dGoal < 320) { doShoot(state); return; }
    if (simT <= 0) { simT = 1.6; doPass(state, 1, me.y < goalY ? 0.3 : -0.3); return; }
    // Dribble toward goal.
    me.x += ((goalX - me.x) / Math.max(dGoal, 1)) * CFG.walkSpeed * dt;
    me.y += ((goalY - me.y) / Math.max(dGoal, 1)) * CFG.walkSpeed * dt * 0.7;
    state.ball.x = me.x + 16; state.ball.y = me.y + 6;
  } else {
    moveToward(me, state.ball.x, state.ball.y, CFG.sprintSpeed, dt);
    tryTackle(state);
  }
}

function updateMatch(state, dt) {
  if (state.bannerT > 0) state.bannerT -= dt;
  if (state.goalFlash > 0) state.goalFlash -= dt;
  if (state.passLine && state.passLine.t > 0) state.passLine.t -= dt;
  updateCrowd(state.crowdState, dt);
  if (state.phase === 'halftime') {
    for (let i = 0; i < FORMATIONS.length; i++) {
      if (input.consumePressed('Digit' + (i + 1))) { draft.formation = FORMATIONS[i].id; audio.click(); }
    }
    if (simMode) {
      state.halftimeT = (state.halftimeT || 0) + dt;
      if (state.halftimeT > 1.5) { state.halftimeT = 0; resumeAfterHalftime(state, draft.formation); }
      return;
    }
    if (input.consumePressed('Enter')) { resumeAfterHalftime(state, draft.formation); audio.whistle(false); }
    return;
  }
  if (state.phase === 'fulltime') {
    if (input.consumePressed('KeyR')) startMatch('quick');
    if (input.consumePressed('KeyM')) screen = 'menu';
    return;
  }
  if (state.phase === 'shootout') {
    if (input.consumePressed('Space') || input.consumeClick()) {
      const aim = clamp((input.mouseY - 200) / 400, 0, 1);
      shootoutKick(state, aim, rng);
      audio.kick();
      if (state.shootout.result) {
        state.phase = 'fulltime';
        state.scoreHome = state.shootout.homeScored;
        state.scoreAway = state.shootout.awayScored;
      }
    }
    return;
  }
  if (state.phase === 'freekick') {
    const takeIt = () => {
      const taker = state.home.find((p) => p.hasBall) || state.away.find((p) => p.hasBall);
      if (taker && taker.team === 'home') { state.phase = 'play'; state.controlled = taker; doShoot(state); }
      else if (taker) {
        state.phase = 'play';
        kickBall(state.ball, CFG.pitch.x + CFG.pitch.w / 2, CFG.pitch.y + CFG.pitch.h / 2, CFG.passSpeed, 20);
        taker.hasBall = false; state.possession = 'loose';
      } else state.phase = 'play';
    };
    if (simMode) {
      state.fkT = (state.fkT || 0) + dt;
      if (state.fkT > 1) { state.fkT = 0; takeIt(); }
      return;
    }
    if (input.consumePressed('Space')) takeIt();
    return;
  }
  // Play phase.
  advanceClock(state, dt, fastMode);
  if (state.phase !== 'play') return;
  if (simMode) simPilot(state, dt); else updateControlled(state, dt);
  if (input.consumePressed('Space')) {
    const carrier = state.away.find((p) => p.hasBall);
    if (state.controlled && state.controlled.hasBall) {
      const axis = input.axis();
      doPass(state, axis.active ? axis.x : 1, axis.active ? axis.y : 0);
    } else if (carrier) tryTackle(state);
  }
  if (input.consumePressed('ShiftLeft') || input.consumePressed('ShiftRight')) doShoot(state);
  if (input.consumePressed('KeyC')) {
    if (trySurge(state.crowdState)) { state.events.push({ type: 'surge', team: 'home', minute: state.minute }); audio.cheer(); }
  }
  const click = input.consumeClick();
  if (click && state.controlled && state.controlled.hasBall) {
    const p = CFG.pitch; const cy = p.y + p.h / 2;
    if (click.x > p.x + p.w - 120 && Math.abs(click.y - cy) < 130) doShoot(state);
    else {
      const dx = click.x - state.controlled.x; const dy = click.y - state.controlled.y;
      const len = Math.hypot(dx, dy) || 1;
      doPass(state, dx / len, dy / len);
    }
  }
  updateTeammates(state, dt);
  updateOpponents(state, dt, rng);
  updateGoalkeeper(state, dt);
  // Away carrier dribbles with the ball.
  const awayCarrier = state.away.find((p) => p.hasBall);
  if (awayCarrier) { state.ball.x = awayCarrier.x - 16; state.ball.y = awayCarrier.y + 6; }
  updateBall(state.ball, dt, state.weather);
  receiveBall(state);
  checkGoalAndBounds(state);
  // Away free kick taker passes after a beat.
  if (state.phase === 'freekick') return;
}

function updateMenu(dt) {
  if (input.consumePressed('ArrowUp')) { menuChoice = (menuChoice + 2) % 3; audio.click(); }
  if (input.consumePressed('ArrowDown')) { menuChoice = (menuChoice + 1) % 3; audio.click(); }
  if (input.consumePressed('Enter')) { audio.click(); startMatch(['quick', 'cup', 'shootout'][menuChoice]); return; }
  for (let i = 0; i < FORMATIONS.length; i++) {
    if (input.consumePressed('Digit' + (i + 1))) { draft.formation = FORMATIONS[i].id; audio.click(); }
  }
  const sparkKeys = ['KeyQ', 'KeyW', 'KeyE', 'KeyR'];
  sparkKeys.forEach((k, i) => { if (input.consumePressed(k)) { draft.spark = SPARKS[i].id; audio.click(); } });
  const click = input.consumeClick();
  if (click) {
    const modes = ['quick', 'cup', 'shootout'];
    modes.forEach((m, i) => {
      const y = 250 + i * 62;
      if (click.x >= 380 && click.x <= 900 && click.y >= y && click.y <= y + 48) startMatch(m);
    });
    FORMATIONS.forEach((f, i) => {
      const x = 200 + i * 230;
      if (click.x >= x && click.x <= x + 210 && click.y >= 492 && click.y <= 566) draft.formation = f.id;
    });
    SPARKS.forEach((s, i) => {
      const x = 200 + i * 230;
      if (click.x >= x && click.x <= x + 210 && click.y >= 618 && click.y <= 692) draft.spark = s.id;
    });
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  if (screen === 'menu') {
    updateMenu(dt);
    // Menu needs a match behind it for the weather label.
    if (!match) {
      match = createMatch({ homeId: 'ember', awayId: 'tide', formation: draft.formation, spark: draft.spark, seed, mode: 'quick' });
      match.crowdState = createCrowd();
      match.passLine = null;
      match.draft = draft;
    }
    match.draft = draft;
    match.menuChoice = menuChoice;
    drawMenu(ctx, match, time);
  } else if (match) {
    if (!shotName) updateMatch(match, dt);
    else if (match.bannerT > 0) match.bannerT -= dt;
    drawGame(ctx, match, time);
  }
  requestAnimationFrame(frame);
}

window.__EMBERLINE__ = {
  get state() { return match; },
  get screen() { return screen; },
  get draft() { return draft; },
  startMatch,
  version: 'emberline-cup-1',
};
requestAnimationFrame(frame);
