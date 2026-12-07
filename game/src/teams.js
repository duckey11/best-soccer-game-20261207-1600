// Eight fictional clubs, their kits and traits, plus formation spot maps.
export const CLUBS = [
  { id: 'ember', name: 'EMBER', full: 'Ember FC', shirt: '#e8491d', shorts: '#7a1f0a', trim: '#ffb347', trait: 'Fast wings', attack: 82, defence: 74, speed: 86 },
  { id: 'tide', name: 'TIDE', full: 'Tide United', shirt: '#0e8a8a', shorts: '#f2f7f7', trim: '#ffffff', trait: 'Patient passing', attack: 78, defence: 80, speed: 76 },
  { id: 'forge', name: 'FORGE', full: 'Forge Athletic', shirt: '#3b3b4d', shorts: '#c8a24a', trim: '#f5d76e', trait: 'Iron defence', attack: 70, defence: 90, speed: 68 },
  { id: 'harbor', name: 'HARBOR', full: 'Harbor City', shirt: '#1d5fc4', shorts: '#ffffff', trim: '#9fd0ff', trait: 'Long balls', attack: 76, defence: 76, speed: 74 },
  { id: 'storm', name: 'STORM', full: 'Storm Rovers', shirt: '#6a1fb0', shorts: '#1a1a2e', trim: '#e0aaff', trait: 'Counter attack', attack: 84, defence: 70, speed: 88 },
  { id: 'vale', name: 'VALE', full: 'Vale Town', shirt: '#1f8a3d', shorts: '#f2f2f2', trim: '#b8e986', trait: 'High press', attack: 75, defence: 78, speed: 80 },
  { id: 'comet', name: 'COMET', full: 'Comet Stars', shirt: '#f2c200', shorts: '#22223a', trim: '#22223a', trait: 'Long shots', attack: 86, defence: 68, speed: 82 },
  { id: 'grove', name: 'GROVE', full: 'Grove Albion', shirt: '#8a5a2b', shorts: '#e8dcc8', trim: '#ffffff', trait: 'Set pieces', attack: 72, defence: 82, speed: 70 },
];

export function clubById(id) { return CLUBS.find((c) => c.id === id) || CLUBS[0]; }

// Spots are fractions across the pitch from the team's own goal (0) to the far goal (1),
// and down the pitch (0 top, 1 bottom). Index 0 is always the goalkeeper.
export const FORMATION_SPOTS = {
  '4-4-2': [
    [0.04, 0.5], [0.24, 0.16], [0.24, 0.38], [0.24, 0.62], [0.24, 0.84],
    [0.52, 0.12], [0.5, 0.38], [0.5, 0.62], [0.52, 0.88],
    [0.78, 0.35], [0.78, 0.65],
  ],
  '3-5-2': [
    [0.04, 0.5], [0.24, 0.28], [0.22, 0.5], [0.24, 0.72],
    [0.5, 0.08], [0.48, 0.32], [0.46, 0.5], [0.48, 0.68], [0.5, 0.92],
    [0.78, 0.35], [0.78, 0.65],
  ],
  '5-3-2': [
    [0.04, 0.5], [0.22, 0.12], [0.22, 0.32], [0.22, 0.5], [0.22, 0.68], [0.22, 0.88],
    [0.5, 0.3], [0.48, 0.5], [0.5, 0.7],
    [0.78, 0.35], [0.78, 0.65],
  ],
  '4-3-3': [
    [0.04, 0.5], [0.24, 0.16], [0.24, 0.38], [0.24, 0.62], [0.24, 0.84],
    [0.5, 0.3], [0.48, 0.5], [0.5, 0.7],
    [0.76, 0.18], [0.8, 0.5], [0.76, 0.82],
  ],
};

export function formationSpots(name) { return FORMATION_SPOTS[name] || FORMATION_SPOTS['4-4-2']; }

export function makePlayer(team, index, spot, attackingRight) {
  return {
    team, index, number: index + 1,
    role: index === 0 ? 'GK' : index >= 9 ? 'FW' : index >= 5 ? 'MF' : 'DF',
    homeFx: spot[0], homeFy: spot[1],
    x: 0, y: 0, vx: 0, vy: 0,
    stamina: 100, sprinting: false, tired: false,
    hasBall: false, dive: 0, diveX: 0, diveY: 0,
    attackingRight,
  };
}

export function placeTeam(players, attackingRight) {
  const p = { x: 80, y: 118, w: 1120, h: 564 };
  for (const pl of players) {
    const fx = attackingRight ? pl.homeFx : 1 - pl.homeFx;
    // Small per-player jitter so a mirrored formation never stacks two
    // opponents exactly on top of each other at kickoff.
    const jx = (((pl.index * 37) % 3) - 1) * 16;
    const jy = (((pl.index * 53) % 5) - 2) * 14;
    pl.x = p.x + fx * p.w + jx;
    pl.y = p.y + pl.homeFy * p.h + jy;
    pl.vx = 0; pl.vy = 0; pl.dive = 0;
  }
}
