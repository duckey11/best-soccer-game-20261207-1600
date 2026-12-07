// Crowd meter and Surge: chained passes fill the stands, a full meter unlocks
// ten seconds of faster, sharper play, and goals set off a wave.
export function createCrowd() {
  return { meter: 0, surge: 0, surgeActive: false, wave: 0, waveT: 0, standing: 0, cheer: 0 };
}

export function crowdPass(crowd, mods) {
  crowd.meter = Math.min(100, crowd.meter + 9 * (mods ? mods.crowd : 1));
  crowd.cheer = Math.max(crowd.cheer, 0.4);
}

export function crowdGoal(crowd) {
  crowd.wave = 1; crowd.waveT = 2.5; crowd.standing = 3; crowd.cheer = 1;
  crowd.meter = Math.min(100, crowd.meter + 30);
}

export function trySurge(crowd) {
  if (crowd.meter >= 100 && !crowd.surgeActive) {
    crowd.surgeActive = true; crowd.surge = 10; crowd.meter = 0;
    return true;
  }
  return false;
}

export function updateCrowd(crowd, dt) {
  if (crowd.surgeActive) {
    crowd.surge -= dt;
    if (crowd.surge <= 0) { crowd.surgeActive = false; crowd.surge = 0; }
  }
  if (crowd.waveT > 0) crowd.waveT -= dt;
  if (crowd.wave > 0 && crowd.waveT <= 0) { crowd.wave = 0; }
  if (crowd.standing > 0) crowd.standing -= dt;
  if (crowd.cheer > 0) crowd.cheer = Math.max(0, crowd.cheer - dt * 0.35);
}

export function surgeMultiplier(crowd) { return crowd.surgeActive ? 1.18 : 1; }
