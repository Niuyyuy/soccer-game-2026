// All canvas drawing: pitch, stands, players, ball, HUD and banners.
import { PITCH, TEAMS, PLAYER_RADIUS } from './config.js';
import { ballScreenPos } from './ball.js';
import { bestPassTarget } from './players.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx, time, excitement) {
  // Stands and crowd ring. The crowd bobs with the match: a slow ripple
  // normally, a jump when the excitement peaks after a goal or a near miss.
  ctx.fillStyle = '#274b33';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  const crowdCols = ['#d8d3c8', '#e8b64c', '#7fb3d5', '#e07856', '#a3d9a5', '#c9a0dc'];
  const jump = excitement * excitement * 3.5;
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 64; i++) {
      const x = 14 + i * 14.6 + (row % 2) * 7;
      const y = 8 + row * 11;
      const bob = Math.sin(time * 2.4 + i * 0.9 + row * 1.7) * (0.6 + jump);
      ctx.fillStyle = crowdCols[(i * 7 + row * 3) % crowdCols.length];
      ctx.fillRect(x, y + bob, 6, 7);
      ctx.fillRect(x, PITCH.height - 26 + row * 11 + bob, 6, 7);
    }
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 34; i++) {
      const y = 74 + i * 13.4;
      const bob = Math.sin(time * 2.4 + i * 1.1 + row * 2.1) * (0.6 + jump);
      ctx.fillStyle = crowdCols[(i * 5 + row) % crowdCols.length];
      ctx.fillRect(6 + row * 10, y + bob, 7, 6);
      ctx.fillRect(PITCH.width - 36 + row * 10, y + bob, 7, 6);
    }
  }

  // Grass with mowing stripes.
  const stripeCount = 12;
  const stripeW = (PITCH.right - PITCH.left) / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379145';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(480, PITCH.top);
  ctx.lineTo(480, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(480, 312, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(480, 312, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(gx, 182, 118 * dir, 260);
    ctx.strokeRect(gx, 232, 52 * dir, 160);
    ctx.beginPath();
    ctx.arc(gx + 118 * dir, 312, 52, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
  }
  // Corner arcs, one in each corner of the pitch.
  for (const [cx, cy, a0, a1] of [
    [PITCH.left, PITCH.top, 0, Math.PI / 2],
    [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
    [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a1);
    ctx.stroke();
  }
  // Goals and nets.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? -1 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx + (dir === -1 ? -PITCH.goalDepth : 0), PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx + (dir === -1 ? -PITCH.goalDepth : 0), PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const ny = PITCH.goalTop + ((PITCH.goalBottom - PITCH.goalTop) / 4) * i;
      ctx.beginPath();
      ctx.moveTo(gx + (dir === -1 ? -PITCH.goalDepth : 0), ny);
      ctx.lineTo(gx + (dir === -1 ? 0 : PITCH.goalDepth), ny);
      ctx.stroke();
    }
  }
  void time;
}

function drawPlayer(ctx, p, isControlled, isCarrier, time) {
  const team = TEAMS[p.team];
  const bob = p.celebrate > 0 ? Math.sin(p.celebrate * 14) * 4 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 1, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Running legs: two feet that scissor while the player moves, so a
  // sprint reads as a sprint instead of a sliding disc.
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 40) {
    const stride = Math.sin(time * 15 + p.id * 1.7) * 6;
    const ang = Math.atan2(p.vy, p.vx);
    const px = Math.cos(ang);
    const py = Math.sin(ang);
    ctx.fillStyle = 'rgba(20,20,24,0.85)';
    ctx.beginPath();
    ctx.arc(p.x + px * stride, p.y + PLAYER_RADIUS - 3 + py * stride * 0.4, 3.2, 0, Math.PI * 2);
    ctx.arc(p.x - px * stride, p.y + PLAYER_RADIUS - 3 - py * stride * 0.4, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Selection ring for the user-controlled player.
  if (isControlled) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, PLAYER_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: shirt circle with number, shorts hint and head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.role + 1), p.x, p.y + bob + 0.5);
  // Stamina bar under the controlled player.
  if (isControlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - 16, p.y + PLAYER_RADIUS + 8, 32, 5);
    ctx.fillStyle = p.stamina > 30 ? '#7be382' : '#ffb347';
    ctx.fillRect(p.x - 15, p.y + PLAYER_RADIUS + 9, 30 * (p.stamina / 100), 3);
  }
  if (isCarrier) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, PLAYER_RADIUS + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  // A short tick shows which way the player faces, so a dribble reads.
  const fa = p.faceAngle ?? 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(fa) * (PLAYER_RADIUS - 2), p.y + bob + Math.sin(fa) * (PLAYER_RADIUS - 2));
  ctx.lineTo(p.x + Math.cos(fa) * (PLAYER_RADIUS + 4), p.y + bob + Math.sin(fa) * (PLAYER_RADIUS + 4));
  ctx.stroke();
}

function drawBall(ctx, ball) {
  const pos = ballScreenPos(ball);
  if (ball.z > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 4, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f8f8f8';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, pos.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(pos.x + Math.cos(ball.spin) * 3, pos.y + Math.sin(ball.spin) * 3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail when the ball is flying.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 320) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(pos.x - (ball.vx / speed) * 26, pos.y - (ball.vy / speed) * 26);
    ctx.stroke();
  }
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function drawScoreboard(ctx, match, lastEvent) {
  const { score, clock, state } = match;
  ctx.fillStyle = 'rgba(12,20,16,0.88)';
  roundRect(ctx, 250, 8, 460, 46, 10);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(262, 20, 14, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${TEAMS[0].short}  ${score[0]}`, 284, 28);
  ctx.textAlign = 'right';
  ctx.fillText(`${score[1]}  ${TEAMS[1].short}`, 676, 28);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(684, 20, 14, 14);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(formatClock(clock), 480, 28);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px sans-serif';
  const label = state === 'fulltime' ? 'FULL TIME' : state === 'goal' ? 'GOAL!' : match.overtime ? 'GOLDEN GOAL' : state === 'title' ? 'KICK OFF' : '2ND HALF';
  ctx.fillText(label, 480, 46);
  // Match feed: the latest moment, one line under the scoreboard.
  if (lastEvent) {
    ctx.fillStyle = 'rgba(10,16,12,0.66)';
    const w = ctx.measureText(lastEvent).width + 20;
    roundRect(ctx, 480 - w / 2, 58, w, 20, 9);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lastEvent, 480, 68);
  }
}

function drawBanner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(10,16,12,0.72)';
  ctx.fillRect(0, 218, PITCH.width, 120);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 480, 262);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText(sub, 480, 306);
  }
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,16,12,0.75)';
  roundRect(ctx, 180, 470, 600, 76, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Move: WASD / arrows  •  Sprint: Shift  •  Pass: Space  •  Shoot: X  •  Switch player: Q', 480, 494);
  ctx.fillText('Mouse: click a teammate to control them, click the pitch to run there', 480, 518);
  ctx.fillText('Press Enter or click to kick off  •  R restarts after full time', 480, 540);
}

// ------------------------------------------------------------------ main render

export function render(ctx, game) {
  const { match, ball, squads, controlled, time, excitement, lastEvent, toast } = game;
  ctx.clearRect(0, 0, PITCH.width, PITCH.height);
  drawPitch(ctx, time, excitement);

  const players = squads[0].concat(squads[1]);
  const carrier = ball.owner;
  // Show the pass target: a gold marker over the teammate a pass would
  // find, so the player can shape a move at a glance.
  if (carrier && carrier.team === 0 && carrier === controlled && match.state === 'playing') {
    const mate = bestPassTarget(carrier, squads[0]);
    if (mate) {
      const pulse = 5 + Math.sin(time * 6) * 1.5;
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mate.x, mate.y, PLAYER_RADIUS + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(255,217,77,0.5)';
      ctx.beginPath();
      ctx.moveTo(carrier.x, carrier.y);
      ctx.lineTo(mate.x, mate.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Draw the ball under the players when it is on the ground behind them.
  const sorted = [...players].sort((a, b) => a.y - b.y);
  let ballDrawn = false;
  for (const p of sorted) {
    if (!ballDrawn && ball.y < p.y) {
      drawBall(ctx, ball);
      ballDrawn = true;
    }
    drawPlayer(ctx, p, p === controlled, p === carrier, time);
  }
  if (!ballDrawn) drawBall(ctx, ball);

  drawScoreboard(ctx, match, lastEvent);

  // Toast banner for big moments: off the post, golden goal.
  if (toast && toast.timer > 0) {
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    ctx.fillRect(0, 140, PITCH.width, 52);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(toast.text, 480, 166);
  }

  if (match.state === 'title') {
    drawBanner(ctx, 'EMBER STRIKERS vs AZURE TIDE', 'First to the final whistle wins — press Enter or click to kick off');
    drawHelp(ctx);
  } else if (match.state === 'goal') {
    const scorer = TEAMS[match.lastScorer];
    const who = match.lastScorerName ? `${match.lastScorerName} scores for ${scorer.name}` : `${scorer.name} score`;
    drawBanner(ctx, 'GOAL!', `${who} — ${match.score[0]} : ${match.score[1]}`);
  } else if (match.state === 'fulltime') {
    const [h, a] = match.score;
    const result = h > a ? 'Ember Strikers win!' : a > h ? 'Azure Tide win!' : 'It ends level — a draw!';
    drawBanner(ctx, 'FULL TIME', `${TEAMS[0].short} ${h} — ${a} ${TEAMS[1].short}  •  ${result}  Press R to play again`);
  }
}
