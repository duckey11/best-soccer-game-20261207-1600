// Emberline Cup play-test: serves game/, loads menu + each ?shot=, plays a full
// simulated match to full time, records console errors and external requests,
// and takes the four entry screenshots at 1280x800.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { chromium } from '/home/hatch/workspace/makefun/.playtest/node_modules/playwright-core/index.mjs';

const ROOT = '/home/hatch/workspace/makefun/best-soccer-game-20261207-1600';
const GAME = join(ROOT, 'game');
const SHOTS = join(ROOT, 'screenshots');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };

const server = createServer((req, res) => {
  const path = req.url.split('?')[0].split('#')[0];
  const file = join(GAME, path === '/' ? 'index.html' : path);
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const base = 'http://127.0.0.1:' + port + '/index.html';

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = []; const failed = []; const external = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('requestfailed', (r) => failed.push(r.url()));
page.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:')) external.push(u); });

function check(name, ok, detail = '') { console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' -- ' + detail : '')); }

// Menu loads.
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
check('menu renders Emberline', await page.evaluate(() => !!window.__EMBERLINE__));
await page.screenshot({ path: '/tmp/ember-menu.png' });

// Start a quick match with Enter, then play a bit manually.
await page.keyboard.press('Enter');
await page.waitForTimeout(1000);
let st = await page.evaluate(() => { const s = window.__EMBERLINE__.state; return { screen: window.__EMBERLINE__.screen, phase: s.phase, minute: s.minute, score: [s.scoreHome, s.scoreAway] }; });
check('match starts in play phase', st.phase === 'play', JSON.stringify(st));
await page.keyboard.down('ArrowRight'); await page.waitForTimeout(800); await page.keyboard.up('ArrowRight');
await page.keyboard.press('Space'); await page.waitForTimeout(600);
await page.keyboard.press('Shift'); await page.waitForTimeout(600);

// Full simulated match to full time (fast clock, autopilot).
await page.goto(base + '?sim=1&fast=1&seed=1', { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.keyboard.press('Enter');
let full = null;
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(1000);
  full = await page.evaluate(() => {
    const s = window.__EMBERLINE__.state;
    return { phase: s.phase, minute: s.minute, score: [s.scoreHome, s.scoreAway], events: s.events.map((e) => e.type), crowd: Math.round(s.crowdState.meter), surge: s.events.some((e) => e.type === 'surge') };
  });
  if (full.phase === 'fulltime' || full.phase === 'shootout') break;
}
console.log('SIM END', JSON.stringify(full));
check('full match reaches fulltime', full.phase === 'fulltime', JSON.stringify(full));
check('sim produced goals or shots', full.events.includes('goal') || full.events.includes('shot'), full.events.join(','));
check('sim events include a shot', full.events.includes('shot'), full.events.join(','));

// Free kick path: fresh early sim match, force a free kick, autopilot must take it.
await page.goto(base + '?sim=1&fast=1&seed=1', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.keyboard.press('Enter');
await page.waitForTimeout(2000);
await page.evaluate(() => {
  const s = window.__EMBERLINE__.state;
  for (const p of [...s.home, ...s.away]) p.hasBall = false;
  s.phase = 'freekick'; s.home[7].hasBall = true; s.home[7].x = 500; s.home[7].y = 400;
  s.ball.x = 500; s.ball.y = 400; s.ball.vx = 0; s.ball.vy = 0;
});
await page.waitForTimeout(2500);
const fk = await page.evaluate(() => { const s = window.__EMBERLINE__.state; return { phase: s.phase, minute: s.minute, shots: s.shots }; });
check('sim takes a free kick and returns to play', fk.phase === 'play', JSON.stringify(fk));
const extra = await page.evaluate(() => {
  const s = window.__EMBERLINE__.state;
  return { surgeEvents: s.events.filter((e) => e.type === 'surge').length };
});
console.log('EXTRA', JSON.stringify(extra));

// Screenshots via ?shot=.
const shots = [
  ['1-kickoff.jpg', '?shot=kickoff&seed=1'],
  ['2-pass.jpg', '?shot=pass&seed=1'],
  ['3-shot.jpg', '?shot=shot&seed=1'],
  ['4-fulltime.jpg', '?shot=fulltime&seed=1'],
];
for (const [name, q] of shots) {
  await page.goto(base + q, { waitUntil: 'networkidle' });
  // Let the centre banner fade (2s, 4s on full time) so the pitch reads clean.
  await page.waitForTimeout(name === '4-fulltime.jpg' ? 4600 : 2600);
  const info = await page.evaluate(() => { const s = window.__EMBERLINE__.state; return { phase: s.phase, minute: s.minute, score: [s.scoreHome, s.scoreAway] }; });
  await page.locator('#game').screenshot({ path: join(SHOTS, name), type: 'jpeg', quality: 82 });
  console.log('SHOT', name, JSON.stringify(info), statSync(join(SHOTS, name)).size + ' bytes');
}

console.log('CONSOLE ERRORS', errors.length, errors);
console.log('FAILED REQUESTS', failed.length, failed);
console.log('EXTERNAL REQUESTS', external.length, external);
await browser.close();
server.close();
process.exit(errors.length || external.length ? 1 : 0);
