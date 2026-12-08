// Deterministic ?shot= scenes for screenshots: start, play and end.
// Every scene is frozen, so the captured frame matches the staged frame.
import { PITCH } from './config.js';
import { mulberry32, range } from './rng.js';
import { resetBallForKickoff } from './ball.js';

export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || '1') || 1;
  if (shot === 'start' || shot === 'play' || shot === 'end') return { shot, seed };
  return { shot: null, seed };
}

function scatterPlayers(game, rng) {
  const { squads, ball } = game;
  for (const team of squads) {
    for (const p of team) {
      p.x += range(rng, -70, 70);
      p.y += range(rng, -46, 46);
      p.x = Math.max(PITCH.left + 14, Math.min(PITCH.right - 14, p.x));
      p.y = Math.max(PITCH.top + 14, Math.min(PITCH.bottom - 14, p.y));
    }
  }
  void ball;
}

export function stageShot(game, shot, seed) {
  const rng = mulberry32(seed * 7919 + shot.length * 131);
  const { match, ball, squads } = game;
  game.frozen = true;

  if (shot === 'start') {
    match.state = 'title';
    match.clock = 0;
    match.score = [0, 0];
    resetBallForKickoff(ball);
    ball.owner = squads[0][4]; // forward holds the ball at kickoff
    game.controlled = squads[0][4];
    return;
  }

  if (shot === 'play') {
    match.state = 'playing';
    match.clock = 83;
    match.score = [2, 1];
    scatterPlayers(game, rng);
    // A winger drives down the right flank with the ball at his feet.
    const winger = squads[0][3];
    winger.x = 690;
    winger.y = 208;
    winger.face = 1;
    winger.faceAngle = 0;
    ball.owner = winger;
    ball.x = winger.x + 20;
    ball.y = winger.y + 2;
    // A defender closes in, the keeper shuffles across his line.
    squads[1][1].x = 742;
    squads[1][1].y = 236;
    squads[1][0].x = PITCH.right - 40;
    squads[1][0].y = 292;
    squads[0][4].x = 760;
    squads[0][4].y = 330;
    game.controlled = winger;
    return;
  }

  // end: full time, Ember Strikers take it 3-2.
  match.state = 'fulltime';
  match.clock = 120;
  match.goalTimer = 0;
  match.score = [3, 2];
  match.lastScorer = 0;
  scatterPlayers(game, rng);
  for (const p of squads[0]) p.celebrate = 2;
  ball.x = 480;
  ball.y = 312;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.owner = null;
  game.controlled = squads[0][4];
}
