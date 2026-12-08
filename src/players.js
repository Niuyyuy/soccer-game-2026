// Players: squads, movement, simple team AI, passing and shooting.
import { PITCH, TEAMS, FORMATION, PLAYER_RADIUS, WALK_SPEED, SPRINT_SPEED, MAX_STAMINA } from './config.js';
import { clamp, dist, angleTo } from './rng.js';
import { kickBall } from './ball.js';

const NAMES = [
  ['Ravi Ember', 'Milo Ash', 'Kiko Flame', 'Dara Coal', 'Sena Spark'],
  ['Luna Wave', 'Finn Coral', 'Mara Reef', 'Timo Surf', 'Nia Pearl'],
];

export function buildSquads() {
  const squads = [[], []];
  for (let t = 0; t < 2; t++) {
    const dir = TEAMS[t].attacks;
    for (let i = 0; i < 5; i++) {
      const spot = FORMATION[i];
      const fx = dir === 1 ? spot.x : 1 - spot.x;
      squads[t].push({
        id: t * 10 + i,
        team: t,
        role: i,
        name: NAMES[t][i],
        x: PITCH.left + fx * (PITCH.right - PITCH.left),
        y: PITCH.top + spot.y * (PITCH.bottom - PITCH.top),
        vx: 0,
        vy: 0,
        face: dir,
        stamina: MAX_STAMINA,
        sprinting: false,
        faceAngle: dir === 1 ? 0 : Math.PI,
        moveTarget: null,
        kickCooldown: 0,
        celebrate: 0,
      });
    }
  }
  return squads;
}

export function allPlayers(squads) {
  return squads[0].concat(squads[1]);
}

function homeSpot(p, ball) {
  const dir = TEAMS[p.team].attacks;
  const spot = FORMATION[p.role];
  const fx = dir === 1 ? spot.x : 1 - spot.x;
  let hx = PITCH.left + fx * (PITCH.right - PITCH.left);
  let hy = PITCH.top + spot.y * (PITCH.bottom - PITCH.top);
  // Drift the shape toward the ball so the team stays compact.
  const pull = p.role === 0 ? 0.08 : 0.22;
  hx += (ball.x - 480) * pull * (p.role === 4 ? 0.6 : 1);
  hy += (ball.y - 312) * pull * 0.5;
  if (p.role === 0) {
    // The keeper guards the mouth and tracks the ball's height.
    const gx = TEAMS[p.team].attacks === 1 ? PITCH.left + 26 : PITCH.right - 26;
    hx = gx;
    hy = clamp(ball.y, PITCH.goalTop + 14, PITCH.goalBottom - 14);
  }
  return { x: clamp(hx, PITCH.left + 10, PITCH.right - 10), y: clamp(hy, PITCH.top + 10, PITCH.bottom - 10) };
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 2) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const sp = Math.min(speed, d / Math.max(dt, 0.001) * 0.9);
  p.vx = (dx / d) * sp;
  p.vy = (dy / d) * sp;
  p.face = dx !== 0 ? Math.sign(dx) : p.face;
  p.faceAngle = Math.atan2(p.vy, p.vx);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

export function stepPlayer(p, dt) {
  p.x = clamp(p.x, PITCH.left - PITCH.goalDepth + 6, PITCH.right + PITCH.goalDepth - 6);
  p.y = clamp(p.y, PITCH.top + 6, PITCH.bottom - 6);
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  if (p.celebrate > 0) p.celebrate -= dt;
}

// One AI tick for a player who is not user-controlled.
export function stepAi(p, ball, squads, dt) {
  const myTeam = squads[p.team];
  const foeTeam = squads[1 - p.team];
  const ballOwnedByMe = ball.owner && ball.owner.team === p.team;
  const ballOwnedByFoe = ball.owner && ball.owner.team !== p.team;
  const myGoalX = TEAMS[p.team].attacks === 1 ? PITCH.left : PITCH.right;
  const foeGoalX = TEAMS[p.team].attacks === 1 ? PITCH.right : PITCH.left;
  const goalY = (PITCH.goalTop + PITCH.goalBottom) / 2;

  let speed = WALK_SPEED * (p.role === 4 ? 1.05 : 0.95);
  let target = homeSpot(p, ball);

  if (ball.owner === p) {
    // Dribble upfield, veering away from the nearest opponent.
    let nearest = null;
    let nd = Infinity;
    for (const f of foeTeam) {
      const d = dist(p.x, p.y, f.x, f.y);
      if (d < nd) { nd = d; nearest = f; }
    }
    let ty = p.y;
    if (nearest && nd < 70) ty = p.y + (p.y < nearest.y ? -46 : 46);
    target = { x: p.x + TEAMS[p.team].attacks * 130, y: clamp(ty, PITCH.top + 16, PITCH.bottom - 16) };
    // Shoot when close enough to the goal.
    const gd = dist(p.x, p.y, foeGoalX, goalY);
    if (gd < 260 && p.kickCooldown <= 0) {
      const aimY = goalY + (p.y < goalY ? -34 : 34);
      kickBall(ball, angleTo(p.x, p.y, foeGoalX, aimY), 560, 130, p.team);
      p.kickCooldown = 0.9;
      return 'shot';
    }
    // Pass when crowded.
    if (nearest && nd < 42 && p.kickCooldown <= 0) {
      const mate = bestPassTarget(p, myTeam);
      if (mate) {
        kickBall(ball, angleTo(p.x, p.y, mate.x, mate.y), 380, 0, p.team);
        p.kickCooldown = 0.7;
        return 'pass';
      }
    }
  } else if (ballOwnedByMe) {
    // Support the carrier: push into space ahead of the ball.
    target = {
      x: clamp(ball.x + TEAMS[p.team].attacks * 110, PITCH.left + 20, PITCH.right - 20),
      y: clamp(homeSpot(p, ball).y + (ball.y - 312) * 0.25, PITCH.top + 16, PITCH.bottom - 16),
    };
    if (p.role === 0) target = homeSpot(p, ball);
  } else if (ballOwnedByFoe) {
    // Press: the closest two outfielders chase, the rest hold shape.
    const sorted = [...myTeam].filter((q) => q.role !== 0).sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (sorted[0] === p || sorted[1] === p) {
      target = { x: ball.owner.x, y: ball.owner.y };
      speed *= 1.12;
    }
  } else {
    // Loose ball: nearest outfielder of each side goes for it.
    const mine = [...myTeam].filter((q) => q.role !== 0).sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (mine[0] === p) {
      target = { x: ball.x, y: ball.y };
      speed *= 1.15;
    }
    if (p.role === 0) {
      // Keeper comes off the line only for a ball rolling close.
      if (Math.abs(ball.x - myGoalX) < 130 && Math.abs(ball.vx) < 260) {
        target = { x: ball.x, y: ball.y };
      } else {
        target = homeSpot(p, ball);
      }
    }
  }

  moveToward(p, target.x, target.y, speed, dt);
  return null;
}

export function bestPassTarget(carrier, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier) continue;
    const ahead = (mate.x - carrier.x) * TEAMS[carrier.team].attacks;
    const d = dist(carrier.x, carrier.y, mate.x, mate.y);
    const score = ahead * 0.9 - Math.abs(mate.y - carrier.y) * 0.4 - d * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function tryControlBall(p, ball) {
  if (ball.owner) return false;
  if (dist(p.x, p.y, ball.x, ball.y) < PLAYER_RADIUS + 10 && ball.z < 26) {
    ball.owner = p;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.lastTouch = p.team;
    return true;
  }
  return false;
}

export function dribbleBall(p, ball) {
  // Keep the ball glued just ahead of the carrier, in the direction faced.
  const ang = p.faceAngle ?? (p.face === 1 ? 0 : Math.PI);
  ball.x = p.x + Math.cos(ang) * (PLAYER_RADIUS + 7);
  ball.y = p.y + Math.sin(ang) * (PLAYER_RADIUS + 7);
  ball.z = 0;
}
