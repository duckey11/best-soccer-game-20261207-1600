// Draft and half-time tactics: one formation plus one captain spark, chosen before
// kickoff, changeable once at half-time. Each choice changes how the team plays.
export const FORMATIONS = [
  { id: '4-4-2', name: '4-4-2', style: 'Balanced', desc: 'Two strikers, solid shape. Nothing fancy, nothing open.' },
  { id: '3-5-2', name: '3-5-2', style: 'Attacking', desc: 'Five in midfield. Own the ball, push both wing backs high.' },
  { id: '5-3-2', name: '5-3-2', style: 'Defensive', desc: 'Five at the back. Hard to break down, quick to counter.' },
  { id: '4-3-3', name: '4-3-3', style: 'Wide', desc: 'Three forwards stretch the pitch. Wingers hug the touchline.' },
];

export const SPARKS = [
  { id: 'iron', name: 'Iron Wall', desc: 'Tackles stronger, fouls rarer. Win the ball clean.' },
  { id: 'counter', name: 'Counter Lightning', desc: 'Counter attacks faster. Sprint after winning the ball.' },
  { id: 'tiki', name: 'Tiki Thread', desc: 'Short passes sharper. Pass chains build the crowd faster.' },
  { id: 'thunder', name: 'Long Thunder', desc: 'Long shots harder. Shoot from distance and mean it.' },
];

export function createDraft() {
  return { formation: '4-4-2', spark: 'tiki', formationChanged: false, sparkChanged: false };
}

export function sparkModifiers(sparkId) {
  switch (sparkId) {
    case 'iron': return { tackle: 1.45, foul: 0.45, pass: 1, shot: 1, sprint: 1, crowd: 1 };
    case 'counter': return { tackle: 1, foul: 1, pass: 1, shot: 1, sprint: 1.22, crowd: 1 };
    case 'tiki': return { tackle: 1, foul: 1, pass: 1.18, shot: 0.95, sprint: 1, crowd: 1.35 };
    case 'thunder': return { tackle: 1, foul: 1, pass: 1, shot: 1.25, sprint: 1, crowd: 1 };
    default: return { tackle: 1, foul: 1, pass: 1, shot: 1, sprint: 1, crowd: 1 };
  }
}

export function formationStyle(id) {
  const f = FORMATIONS.find((x) => x.id === id);
  return f ? f.style : 'Balanced';
}

export function sparkById(id) { return SPARKS.find((s) => s.id === id) || SPARKS[2]; }
export function formationById(id) { return FORMATIONS.find((f) => f.id === id) || FORMATIONS[0]; }
