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

// Golden-goal overtime: a drawn match at full time keeps going until the
// next goal, but never longer than this many extra seconds — a draw then
// stands and the match still ends.
export const OVERTIME_SECONDS = 60;

// How fast a keeper can dive across his line to meet a shot.
export const KEEPER_DIVE_SPEED = 305;

// How far ahead of a moving teammate a pass is aimed, in seconds of their run.
export const PASS_LEAD_SECONDS = 0.35;

// A tackle only lands when the defender is this close to the ball carrier.
export const TACKLE_RANGE = 26;
