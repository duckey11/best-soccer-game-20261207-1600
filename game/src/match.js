// Match state: clock, score, halves, kickoff, goals, free kicks, shootouts, Cup Run.
import { CFG, clamp } from './config.js';
import { makeBall } from './physics.js';
import { clubById, formationSpots, makePlayer, placeTeam } from './teams.js';
import { sparkModifiers } from './tactics.js';
import { weatherFor } from './config.js';

export function createMatch(opts) {
  const homeClub = clubById(opts.homeId || 'ember');
  const awayClub = clubById(opts.awayId || 'tide');
  const weather = weatherFor(opts.seed || 1);
  const spots = formationSpots(opts.formation || '4-4-2');
  const home = spots.map((s, i) => makePlayer('home', i, s, true));
  const awaySpots = formationSpots(opts.awayFormation || '4-4-2');
  const away = awaySpots.map((s, i) => makePlayer('away', i, s, false));
  placeTeam(home, true);
  placeTeam(away, false);
  const state = {
    mode: opts.mode || 'quick',
    homeClub, awayClub, weather,
    formation: opts.formation || '4-4-2',
    spark: opts.spark || 'tiki',
    mods: sparkModifiers(opts.spark || 'tiki'),
    home, away,
    ball: makeBall(640, 400),
    minute: 0, second: 0, half: 1,
    scoreHome: 0, scoreAway: 0,
    phase: 'play', // play | halftime | fulltime | shootout | cupwin
    possession: 'home',
    controlled: home[9],
    lastTouch: 'home',
    events: [],
    crowd: 0, surge: 0, surgeReady: false,
    passChain: 0,
    fouls: 0, shots: 0, saves: 0,
    seed: opts.seed || 1,
    cupRound: opts.cupRound || 1,
    cupWins: opts.cupWins || 0,
    shootout: null,
    banner: null, bannerT: 0,
    goalFlash: 0,
    kickoffT: 0,
  };
  state.controlled.hasBall = true;
  state.controlled.x = 640; state.controlled.y = 400;
  state.ball.x = 640; state.ball.y = 400;
  return state;
}

export function resetKickoff(state, scorerTeam) {
  placeTeam(state.home, true);
  placeTeam(state.away, false);
  for (const pl of [...state.home, ...state.away]) pl.hasBall = false;
  const starter = scorerTeam === 'away' ? state.away[9] : state.home[9];
  starter.x = 640; starter.y = 400;
  state.ball.x = 640; state.ball.y = 400;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0; state.ball.trail = [];
  starter.hasBall = true;
  state.possession = starter.team;
  state.lastTouch = starter.team;
  if (starter.team === 'home') state.controlled = starter;
  state.kickoffT = 1.2;
}

export function onGoal(state, team) {
  if (team === 'home') state.scoreHome++; else state.scoreAway++;
  state.goalFlash = 2.2;
  state.crowd = Math.min(100, state.crowd + 30);
  state.banner = team === 'home' ? 'GOAL! EMBERLINE ROARS' : 'GOAL FOR THE VISITORS';
  state.bannerT = 2.4;
  state.events.push({ type: 'goal', team, minute: state.minute, score: [state.scoreHome, state.scoreAway] });
  state.passChain = 0;
  resetKickoff(state, team === 'home' ? 'away' : 'home');
}

export function awardFreeKick(state, team, x, y, reason) {
  state.phase = 'freekick';
  state.fouls++;
  state.banner = 'FREE KICK: ' + reason;
  state.bannerT = 2;
  state.ball.x = clamp(x, 140, 1140); state.ball.y = clamp(y, 180, 620);
  state.ball.vx = 0; state.ball.vy = 0;
  for (const pl of [...state.home, ...state.away]) pl.hasBall = false;
  const taker = team === 'home' ? state.home[7] : state.away[7];
  taker.x = state.ball.x - (team === 'home' ? 30 : -30); taker.y = state.ball.y + 20;
  taker.hasBall = true;
  state.possession = team;
  if (team === 'home') state.controlled = taker;
  state.events.push({ type: 'freekick', team, minute: state.minute, reason });
}

export function startShootout(state) {
  state.phase = 'shootout';
  state.shootout = { homeKicks: 0, awayKicks: 0, homeScored: 0, awayScored: 0, turn: 'home', result: null, kickT: 0 };
  state.banner = 'PENALTY SHOOTOUT: 5 KICKS EACH';
  state.bannerT = 2.5;
}

export function shootoutKick(state, aimY, rng) {
  const s = state.shootout;
  if (!s || s.result) return;
  const gkGuess = rng ? rng.range(0, 1) : 0.5;
  const scored = Math.abs(aimY - gkGuess) > 0.22;
  if (s.turn === 'home') { s.homeKicks++; if (scored) s.homeScored++; }
  else { s.awayKicks++; if (scored) s.awayScored++; }
  state.events.push({ type: 'penalty', team: s.turn, scored, minute: state.minute });
  s.turn = s.turn === 'home' ? 'away' : 'home';
  // Early decision after 3 kicks each, or after 5 each.
  if (s.homeKicks >= 3 && s.awayKicks >= 3) {
    if (s.homeScored > s.awayScored + (5 - s.awayKicks)) s.result = 'home';
    if (s.awayScored > s.homeScored + (5 - s.homeKicks)) s.result = 'away';
  }
  if (s.homeKicks >= 5 && s.awayKicks >= 5) s.result = s.homeScored === s.awayScored ? 'draw' : (s.homeScored > s.awayScored ? 'home' : 'away');
  if (s.result) {
    state.banner = s.result === 'home' ? 'EMBERLINE WINS THE SHOOTOUT' : 'VISITORS WIN THE SHOOTOUT';
    state.bannerT = 3;
  }
}

export function advanceClock(state, dt, fast) {
  if (state.phase !== 'play') return;
  const rate = fast ? 12 : 1;
  state.second += dt * rate;
  while (state.second >= CFG.secondsPerGameMinute) {
    state.second -= CFG.secondsPerGameMinute;
    state.minute++;
    if (state.minute === CFG.halfMinutes && state.half === 1) {
      state.half = 2; state.phase = 'halftime';
      state.banner = 'HALF TIME: change formation once';
      state.bannerT = 3;
      state.events.push({ type: 'halftime', minute: 45 });
      return;
    }
    if (state.minute >= CFG.fullMinutes) {
      state.minute = CFG.fullMinutes;
      if (state.mode === 'cup' && state.scoreHome === state.scoreAway) { startShootout(state); return; }
      state.phase = 'fulltime';
      state.banner = state.scoreHome > state.scoreAway ? 'FULL TIME: EMBERLINE WIN' : state.scoreHome < state.scoreAway ? 'FULL TIME: VISITORS WIN' : 'FULL TIME: DRAW';
      state.bannerT = 4;
      state.events.push({ type: 'fulltime', minute: 90, score: [state.scoreHome, state.scoreAway] });
      return;
    }
  }
}

export function resumeAfterHalftime(state, newFormation) {
  if (newFormation) {
    state.formation = newFormation;
    const spots = formationSpots(newFormation);
    state.home.forEach((pl, i) => { pl.homeFx = spots[i][0]; pl.homeFy = spots[i][1]; });
  }
  state.phase = 'play';
  resetKickoff(state, 'away');
  state.events.push({ type: 'second-half', minute: 45 });
}

export function clockText(state) {
  const m = String(state.minute).padStart(2, '0');
  const s = String(Math.floor(state.second / CFG.secondsPerGameMinute * 60)).padStart(2, '0');
  return m + ':' + s;
}
