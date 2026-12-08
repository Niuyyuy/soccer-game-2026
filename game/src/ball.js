// The ball: free physics, dribbling, goals and kickoff resets.
import { PITCH, BALL_RADIUS } from './config.js';
import { clamp, dist } from './rng.js';

export function createBall() {
  return { x: 480, y: 312, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: -1, spin: 0, postHits: 0, postFlash: 0 };
}

export function resetBallForKickoff(ball) {
  ball.x = 480;
  ball.y = 312;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = -1;
  ball.spin = 0;
  ball.postHits = 0;
  ball.postFlash = 0;
}

// Move a free ball one step. Returns 'home-goal' | 'away-goal' | null.
export function stepBall(ball, dt) {
  if (ball.owner) return null;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 620 * dt;
  if (ball.z <= 0) {
    // A hard-hit ball bounces once off the turf instead of dying flat.
    if (ball.vz < -170) {
      ball.z = 0.5;
      ball.vz = -ball.vz * 0.42;
    } else {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  if (ball.postFlash > 0) ball.postFlash -= dt;
  const drag = Math.pow(0.32, dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  ball.spin += (Math.abs(ball.vx) + Math.abs(ball.vy)) * dt * 0.02;

  // A goal counts only once the ball is fully inside the net's depth;
  // outside the mouth the frame bounces it back.
  const inMouth = ball.y > PITCH.goalTop + 2 && ball.y < PITCH.goalBottom - 2;
  // Clipping the woodwork counts as a post hit: the match loop turns it
  // into an "OFF THE POST!" moment with a clang.
  const nearPost =
    (Math.abs(ball.x - PITCH.left) < BALL_RADIUS + 4 || Math.abs(ball.x - PITCH.right) < BALL_RADIUS + 4) &&
    (Math.abs(ball.y - PITCH.goalTop) < 10 || Math.abs(ball.y - PITCH.goalBottom) < 10);
  if (nearPost && ball.postFlash <= 0 && Math.hypot(ball.vx, ball.vy) > 180) {
    ball.postHits += 1;
    ball.postFlash = 0.6;
  }
  if (ball.x - BALL_RADIUS <= PITCH.left - PITCH.goalDepth) {
    if (inMouth) return 'away-goal';
    ball.x = PITCH.left - PITCH.goalDepth + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + BALL_RADIUS >= PITCH.right + PITCH.goalDepth) {
    if (inMouth) return 'home-goal';
    ball.x = PITCH.right + PITCH.goalDepth - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - BALL_RADIUS <= PITCH.top) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL_RADIUS >= PITCH.bottom) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  // Goal posts: the ball bounces off the frame outside the mouth.
  if (!inMouth) {
    if (ball.x < PITCH.left + BALL_RADIUS && ball.y > PITCH.goalTop - 6 && ball.y < PITCH.goalBottom + 6) {
      ball.x = PITCH.left + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.5;
    }
    if (ball.x > PITCH.right - BALL_RADIUS && ball.y > PITCH.goalTop - 6 && ball.y < PITCH.goalBottom + 6) {
      ball.x = PITCH.right - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.5;
    }
  }
  return null;
}

export function kickBall(ball, angle, power, lift, teamId) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = lift;
  ball.lastTouch = teamId;
}

export function ballScreenPos(ball) {
  return { x: ball.x, y: ball.y - ball.z * 0.55, r: BALL_RADIUS + ball.z * 0.03 };
}

export function nearestPlayerToBall(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, distance: bestD };
}
