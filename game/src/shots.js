// Deterministic screenshot states: ?shot=kickoff|pass|shot|fulltime&seed=1 sets the
// exact same scene every time, so the four screenshots are repeatable.
import { CFG } from './config.js';
import { createMatch, onGoal } from './match.js';
import { crowdGoal } from './crowd.js';
import { createCrowd } from './crowd.js';

export function applyShot(state, shot) {
  const p = CFG.pitch; const cy = p.y + p.h / 2;
  if (shot === 'kickoff') {
    state.minute = 0; state.second = 0; state.phase = 'play';
    state.scoreHome = 0; state.scoreAway = 0;
    state.ball.x = 640; state.ball.y = 400; state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0;
    state.controlled = state.home[9];
    state.controlled.x = 640; state.controlled.y = 400; state.controlled.hasBall = true;
    state.banner = 'KICKOFF: EMBER vs TIDE'; state.bannerT = 2;
    return;
  }
  if (shot === 'pass') {
    state.minute = 23; state.phase = 'play';
    state.scoreHome = 1; state.scoreAway = 0;
    state.shots = 3;
    const carrier = state.home[7];
    carrier.x = 520; carrier.y = 360; carrier.hasBall = true; carrier.stamina = 62;
    state.controlled = carrier;
    state.home[9].x = 900; state.home[9].y = 470;
    const target = state.home[10];
    target.x = 860; target.y = 300;
    state.ball.x = 690; state.ball.y = 330; state.ball.vx = 480; state.ball.vy = -60; state.ball.z = 0;
    state.ball.trail = [{ x: 520, y: 360, z: 0 }, { x: 580, y: 350, z: 0 }, { x: 640, y: 340, z: 0 }];
    state.passLine = { x1: 520, y1: 360, x2: 860, y2: 300, t: 3 };
    state.crowdState.meter = 64;
    state.banner = 'THROUGH BALL: TIKI THREAD FINDS THE RUNNER'; state.bannerT = 2;
    return;
  }
  if (shot === 'shot') {
    state.minute = 67; state.phase = 'play';
    state.scoreHome = 2; state.scoreAway = 1;
    state.shots = 6;
    const shooter = state.home[10];
    shooter.x = 950; shooter.y = 380; shooter.hasBall = false;
    state.controlled = shooter;
    state.home[9].x = 880; state.home[9].y = 480;
    state.ball.x = 1080; state.ball.y = 390; state.ball.vx = 620; state.ball.vy = -40;
    state.ball.z = 46; state.ball.vz = 60;
    state.ball.trail = [{ x: 950, y: 380, z: 20 }, { x: 1010, y: 385, z: 34 }, { x: 1050, y: 388, z: 42 }];
    const gk = state.away[0];
    gk.dive = 0.5; gk.diveX = 1150; gk.diveY = 340; gk.x = 1120; gk.y = 360;
    state.crowdState.standing = 3; state.crowdState.meter = 88;
    state.banner = 'LONG THUNDER: THE SHOT RISES'; state.bannerT = 2;
    return;
  }
  if (shot === 'fulltime') {
    state.minute = 90; state.phase = 'fulltime';
    state.scoreHome = 3; state.scoreAway = 1;
    state.shots = 9; state.fouls = 2;
    state.ball.x = 640; state.ball.y = 400; state.ball.vx = 0; state.ball.vy = 0;
    state.crowdState.standing = 3; state.crowdState.wave = 1; state.crowdState.meter = 100;
    state.banner = 'FULL TIME: EMBERLINE WIN 3-1'; state.bannerT = 4;
    return;
  }
}

export function makeShotMatch(shot, seed) {
  const match = createMatch({ homeId: 'ember', awayId: 'tide', formation: '4-3-3', spark: 'thunder', seed: seed || 1, mode: 'quick' });
  match.crowdState = createCrowd();
  match.passLine = null;
  match.menuChoice = 0;
  match.draft = { formation: '4-3-3', spark: 'thunder' };
  applyShot(match, shot);
  return match;
}
