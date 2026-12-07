// All canvas drawing: pitch, stands, players, ball, scoreboard, menus, banners.
import { CFG } from './config.js';
import { clockText } from './match.js';
import { FORMATIONS, SPARKS } from './tactics.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPitch(ctx, state, time) {
  const p = CFG.pitch;
  ctx.fillStyle = '#2f7a33';
  ctx.fillRect(p.x, p.y, p.w, p.h);
  // Mow stripes.
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(p.x + i * p.w / 8, p.y, p.w / 8, p.h); }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(p.x, p.y, p.w, p.h);
  ctx.beginPath(); ctx.moveTo(p.x + p.w / 2, p.y); ctx.lineTo(p.x + p.w / 2, p.y + p.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 86, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 5, 0, Math.PI * 2); ctx.fill();
  const cy = p.y + p.h / 2;
  // Penalty boxes, six-yard boxes, arcs, penalty spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? p.x : p.x + p.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), cy - 190, 150, 380);
    ctx.strokeRect(Math.min(x0, x0 + dir * 58), cy - 110, 58, 220);
    ctx.beginPath(); ctx.arc(x0 + dir * 108, cy, 78, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(x0 + dir * 108, cy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x0, cy, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Goals.
  for (const side of [0, 1]) {
    const gx = side === 0 ? p.x - CFG.goalDepth : p.x + p.w;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx, cy - CFG.goalHalf, CFG.goalDepth, CFG.goalHalf * 2);
    ctx.strokeStyle = '#c8c8c8'; ctx.lineWidth = 2;
    for (let y = cy - CFG.goalHalf; y < cy + CFG.goalHalf; y += 14) { ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + CFG.goalDepth, y); ctx.stroke(); }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.strokeRect(gx, cy - CFG.goalHalf, CFG.goalDepth, CFG.goalHalf * 2);
  }
}

export function drawStands(ctx, state, time) {
  const p = CFG.pitch;
  const crowd = state.crowdState;
  const standing = crowd && crowd.standing > 0;
  // Stands ring the pitch on all four sides.
  ctx.fillStyle = '#3a2f5a';
  ctx.fillRect(0, 96, CFG.width, 22);
  ctx.fillRect(0, p.y + p.h, CFG.width, 118);
  ctx.fillRect(0, 96, 80, p.h + 22);
  ctx.fillRect(p.x + p.w, 96, 80, p.h + 22);
  const waveX = crowd && crowd.wave ? ((time * 320) % (CFG.width + 200)) - 100 : -999;
  for (let x = 8; x < CFG.width - 8; x += 14) {
    const nearWave = Math.abs(x - waveX) < 70;
    const jump = standing || nearWave ? -6 - Math.sin(time * 6 + x * 0.05) * 4 : 0;
    const hue = (x * 7) % 360;
    ctx.fillStyle = `hsl(${hue},55%,${nearWave ? 72 : 55}%)`;
    ctx.fillRect(x, 100 + jump, 9, 13);
    ctx.fillRect(x, p.y + p.h + 8 + jump, 9, 13);
  }
  for (let y = p.y + 8; y < p.y + p.h; y += 14) {
    ctx.fillStyle = `hsl(${(y * 5) % 360},55%,55%)`;
    ctx.fillRect(8, y, 9, 9);
    ctx.fillRect(p.x + p.w + 62, y, 9, 9);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERLINE STAND  -  22,400 FANS  -  ' + state.weather.label, CFG.width / 2, p.y + p.h + 108);
}

export function drawPlayer(ctx, pl, club, controlled, time) {
  const tired = pl.stamina < 30;
  ctx.save();
  ctx.translate(pl.x, pl.y);
  if (pl.dive > 0) ctx.rotate(pl.team === 'home' ? -0.7 : 0.7);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 11, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Kit circle with number.
  ctx.fillStyle = club.shirt;
  ctx.strokeStyle = controlled === pl ? '#ffe14d' : club.trim;
  ctx.lineWidth = controlled === pl ? 4 : 2;
  ctx.beginPath(); ctx.arc(0, 0, CFG.playerRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = club.shorts === '#f2f7f7' || club.shorts === '#ffffff' ? '#123' : '#ffffff';
  if (club.shirt === '#f2c200') ctx.fillStyle = '#22223a';
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(pl.number), 0, 1);
  if (pl.hasBall) {
    ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 19 + Math.sin(time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  if (tired) {
    ctx.fillStyle = '#ffb347'; ctx.font = 'bold 10px sans-serif';
    ctx.fillText('TIRED', 0, -24);
  }
  ctx.restore();
}

export function drawBall(ctx, ball, state) {
  // Trail.
  for (let i = ball.trail.length - 1; i >= 1; i--) {
    const t = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.28 * (1 - i / ball.trail.length)})`;
    ctx.beginPath(); ctx.arc(t.x, t.y - (t.z || 0) * 0.5, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Shadow lags behind a rising ball.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(ball.shadowX, ball.shadowY + 6, 10 - Math.min(6, ball.z * 0.06), 4, 0, 0, Math.PI * 2); ctx.fill();
  const lift = ball.z * 0.55;
  const r = CFG.ballRadius + Math.min(7, ball.z * 0.09);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(ball.x - 2, ball.y - lift - 1, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x + 3, ball.y - lift + 2, 1.8, 0, Math.PI * 2); ctx.fill();
  // Pass line.
  if (state.passLine && state.passLine.t > 0) {
    ctx.strokeStyle = 'rgba(255,225,77,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(state.passLine.x1, state.passLine.y1); ctx.lineTo(state.passLine.x2, state.passLine.y2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawScoreboard(ctx, state) {
  ctx.fillStyle = 'rgba(10,16,32,0.92)';
  roundRect(ctx, 300, 8, 680, 76, 12); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(state.homeClub.name + '  ' + state.scoreHome + ' - ' + state.scoreAway + '  ' + state.awayClub.name, 640, 32);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#ffe14d';
  const extra = state.phase === 'shootout' ? '  PENALTIES' : state.phase === 'halftime' ? '  HALF TIME' : state.phase === 'fulltime' ? '  FULL TIME' : '';
  ctx.fillText(clockText(state) + '  ' + state.weather.label + extra, 640, 62);
  // Crowd meter.
  const crowd = state.crowdState;
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, 1010, 22, 180, 16, 8); ctx.fill();
  ctx.fillStyle = crowd && crowd.surgeActive ? '#ffe14d' : '#4dd0e1';
  roundRect(ctx, 1010, 22, 180 * ((crowd ? crowd.meter : 0) / 100), 16, 8); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('CROWD ' + Math.round(crowd ? crowd.meter : 0) + '%', 1010, 54);
  if (crowd && crowd.meter >= 100) { ctx.fillStyle = '#ffe14d'; ctx.fillText('SURGE READY: press C', 1010, 72); }
  if (crowd && crowd.surgeActive) { ctx.fillStyle = '#ffe14d'; ctx.font = 'bold 15px sans-serif'; ctx.fillText('SURGE ' + Math.ceil(crowd.surge) + 's', 1010, 72); }
  ctx.textAlign = 'left'; ctx.font = 'bold 13px sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('MODE: ' + state.mode.toUpperCase() + (state.mode === 'cup' ? '  ROUND ' + state.cupRound + '/7' : ''), 90, 30);
  ctx.fillText(state.formation + '  +  ' + state.spark.toUpperCase(), 90, 52);
  ctx.fillText('SHOTS ' + state.shots + '   FOULS ' + state.fouls, 90, 72);
}

export function drawHud(ctx, state) {
  const pl = state.controlled;
  if (!pl) return;
  ctx.fillStyle = 'rgba(10,16,32,0.85)';
  roundRect(ctx, 90, 700, 340, 52, 10); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('YOU: #' + pl.number + ' ' + pl.role + '   STAMINA', 104, 716);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, 104, 730, 220, 10, 5); ctx.fill();
  ctx.fillStyle = pl.stamina < 30 ? '#ff7043' : '#7ed957';
  roundRect(ctx, 104, 730, 220 * (pl.stamina / 100), 10, 5); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(Math.round(pl.stamina) + '%', 332, 735);
  ctx.fillStyle = '#ffffff'; ctx.font = '13px sans-serif';
  ctx.fillText('ARROWS/WASD move  -  SPACE pass  -  SHIFT shoot  -  S sprint  -  C Surge  -  click to pass/shoot', 460, 726);
}

export function drawBanner(ctx, state) {
  if (!state.banner || state.bannerT <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.bannerT);
  ctx.fillStyle = state.goalFlash > 0 ? '#ffe14d' : 'rgba(10,16,32,0.9)';
  roundRect(ctx, 340, 330, 600, 64, 14); ctx.fill();
  ctx.fillStyle = state.goalFlash > 0 ? '#111' : '#ffffff';
  ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(state.banner, 640, 362);
  ctx.restore();
}

export function drawMenu(ctx, state, time) {
  ctx.fillStyle = 'rgba(8,14,30,0.88)';
  ctx.fillRect(0, 0, CFG.width, CFG.height);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d'; ctx.font = 'bold 54px sans-serif';
  ctx.fillText('EMBERLINE CUP', 640, 110);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 22px sans-serif';
  ctx.fillText('8 clubs, 4 formations, 4 captain sparks, 90 minutes, one golden boot', 640, 152);
  ctx.font = '16px sans-serif'; ctx.fillStyle = '#bfe3ff';
  ctx.fillText('You are the player who glows. Pass where you run, shoot where you aim.', 640, 184);
  ctx.fillText('SPACE pass  -  SHIFT shoot  -  S sprint (drains stamina)  -  C Surge when the crowd is full', 640, 208);
  // Mode buttons.
  const modes = [
    { id: 'quick', label: '1  QUICK MATCH', desc: 'One match, Ember vs Tide' },
    { id: 'cup', label: '2  CUP RUN', desc: 'Beat all 7 clubs, lift the cup' },
    { id: 'shootout', label: '3  SHOOTOUT PRACTICE', desc: '5 penalties, beat the keeper' },
  ];
  modes.forEach((m, i) => {
    const y = 250 + i * 62;
    ctx.fillStyle = state.menuChoice === i ? '#e8491d' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, 380, y, 520, 48, 10); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 19px sans-serif';
    ctx.fillText(m.label + '   -   ' + m.desc, 640, y + 24);
  });
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px sans-serif';
  ctx.fillText('CHOOSE A FORMATION  (keys 1-4)', 640, 470);
  FORMATIONS.forEach((f, i) => {
    const x = 200 + i * 230;
    ctx.fillStyle = state.draft.formation === f.id ? '#e8491d' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, 492, 210, 74, 10); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px sans-serif';
    ctx.fillText((i + 1) + '  ' + f.name + ' ' + f.style, x + 105, 516);
    ctx.font = '13px sans-serif'; ctx.fillStyle = '#dfeaff';
    ctx.fillText(f.desc, x + 105, 542);
  });
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px sans-serif';
  ctx.fillText('CHOOSE A CAPTAIN SPARK  (keys Q W E R)', 640, 596);
  SPARKS.forEach((s, i) => {
    const x = 200 + i * 230;
    ctx.fillStyle = state.draft.spark === s.id ? '#0e8a8a' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, 618, 210, 74, 10); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 17px sans-serif';
    ctx.fillText(s.name, x + 105, 642);
    ctx.font = '13px sans-serif'; ctx.fillStyle = '#dfeaff';
    ctx.fillText(s.desc, x + 105, 668);
  });
  ctx.fillStyle = '#ffe14d'; ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Click a mode, or press UP / DOWN then ENTER to kick off. Weather today: ' + state.weather.label + ' - ' + state.weather.note, 640, 730);
}

export function drawHalftime(ctx, state) {
  ctx.fillStyle = 'rgba(8,14,30,0.82)';
  ctx.fillRect(0, 0, CFG.width, CFG.height);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d'; ctx.font = 'bold 44px sans-serif';
  ctx.fillText('HALF TIME  ' + state.scoreHome + ' - ' + state.scoreAway, 640, 180);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Change formation once: press 1-4, then ENTER to start the second half', 640, 240);
  FORMATIONS.forEach((f, i) => {
    const x = 200 + i * 230;
    ctx.fillStyle = state.draft.formation === f.id ? '#e8491d' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, 300, 210, 80, 10); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px sans-serif';
    ctx.fillText((i + 1) + '  ' + f.name, x + 105, 326);
    ctx.font = '14px sans-serif'; ctx.fillText(f.style, x + 105, 354);
  });
}

export function drawFulltime(ctx, state) {
  ctx.fillStyle = 'rgba(8,14,30,0.86)';
  ctx.fillRect(0, 0, CFG.width, CFG.height);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const win = state.scoreHome > state.scoreAway;
  ctx.fillStyle = '#ffe14d'; ctx.font = 'bold 48px sans-serif';
  ctx.fillText('FULL TIME', 640, 150);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px sans-serif';
  ctx.fillText(state.homeClub.name + '  ' + state.scoreHome + ' - ' + state.scoreAway + '  ' + state.awayClub.name, 640, 210);
  ctx.font = 'bold 22px sans-serif'; ctx.fillStyle = '#bfe3ff';
  ctx.fillText(win ? 'EMBERLINE WIN THE MATCH' : state.scoreHome === state.scoreAway ? 'A DRAW AT THE EMBERLINE' : 'THE VISITORS TAKE IT', 640, 258);
  if (state.mode === 'cup' && win) ctx.fillText('CUP RUN: round ' + state.cupRound + ' of 7 cleared', 640, 292);
  // Trophy.
  ctx.fillStyle = '#ffd54d';
  ctx.beginPath(); ctx.moveTo(590, 360); ctx.lineTo(690, 360); ctx.lineTo(675, 430); ctx.lineTo(605, 430); ctx.closePath(); ctx.fill();
  ctx.fillRect(620, 430, 40, 26); ctx.fillRect(600, 456, 80, 14);
  ctx.strokeStyle = '#ffd54d'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(590, 385, 22, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(690, 385, 22, Math.PI * 1.5, Math.PI * 0.5); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = '18px sans-serif';
  ctx.fillText('Shots ' + state.shots + '   Fouls ' + state.fouls + '   Goals ' + (state.scoreHome + state.scoreAway), 640, 510);
  ctx.fillText('Press R to play again, or M for the menu', 640, 548);
}

export function drawGame(ctx, state, time) {
  ctx.fillStyle = '#241d3d';
  ctx.fillRect(0, 0, CFG.width, CFG.height);
  drawStands(ctx, state, time);
  drawPitch(ctx, state, time);
  if (state.weather.tint) { ctx.fillStyle = state.weather.tint; ctx.fillRect(CFG.pitch.x, CFG.pitch.y, CFG.pitch.w, CFG.pitch.h); }
  for (const pl of state.away) drawPlayer(ctx, pl, state.awayClub, null, time);
  for (const pl of state.home) drawPlayer(ctx, pl, state.homeClub, state.controlled, time);
  drawBall(ctx, state.ball, state);
  drawScoreboard(ctx, state);
  drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'halftime') drawHalftime(ctx, state);
  if (state.phase === 'fulltime') drawFulltime(ctx, state);
  if (state.phase === 'shootout' && state.shootout && state.shootout.result) drawFulltime(ctx, state);
}
