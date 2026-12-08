// Match settings and team identity for Ember Strikers vs Azure Tide.
export const PITCH = {
  width: 960,
  height: 600,
  top: 64,
  bottom: 560,
  left: 48,
  right: 912,
  goalTop: 250,
  goalBottom: 350,
  goalDepth: 26,
};

// A short match on purpose: two minutes keeps a full game inside one sitting
// and makes the clock reach full time quickly in play.
export const MATCH_SECONDS = 120;

export const TEAMS = [
  {
    id: 0,
    name: 'Ember Strikers',
    short: 'EMB',
    shirt: '#e8491d',
    shorts: '#20242e',
    socks: '#e8491d',
    attacks: 1, // kicks toward the right-hand goal
    crowd: '#ff7a3c',
  },
  {
    id: 1,
    name: 'Azure Tide',
    short: 'AZU',
    shirt: '#1d7ae8',
    shorts: '#f2f5f7',
    socks: '#1d7ae8',
    attacks: -1, // kicks toward the left-hand goal
    crowd: '#3c9bff',
  },
];

// Formation spots, as fractions of the pitch, for a 5-a-side side.
// Index 0 is the goalkeeper, then defenders, midfield, forward.
export const FORMATION = [
  { x: 0.06, y: 0.5 },
  { x: 0.28, y: 0.28 },
  { x: 0.28, y: 0.72 },
  { x: 0.52, y: 0.5 },
  { x: 0.74, y: 0.5 },
];

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;
export const WALK_SPEED = 165;
export const SPRINT_SPEED = 245;
export const MAX_STAMINA = 100;
