// Match state, the game loop and the user-controlled player.
import { PITCH, MATCH_SECONDS, OVERTIME_SECONDS, WALK_SPEED, SPRINT_SPEED, MAX_STAMINA, PLAYER_RADIUS, TACKLE_RANGE } from './config.js';
import { clamp, dist, angleTo } from './rng.js';
import { createBall, stepBall, kickBall, resetBallForKickoff } from './ball.js';
import { buildSquads, allPlayers, stepAi, stepPlayer, bestPassTarget, passAimPoint, dribbleBall, tryControlBall, separatePlayers } from './players.js';
import { createInput } from './input.js';
import { createSound } from './audio.js';
import { render } from './render.js';
import { readShotParams, stageShot } from './shots.js';

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);
  const sound = createSound();
  const ball = createBall();
  const squads = buildSquads();

  const game = {
    canvas,
    ctx,
    input,
    sound,
    ball,
    squads,
    controlled: squads[0][4],
    frozen: false,
    time: 0,
    // Match feed, toast banner and crowd excitement (0 quiet … 1 roaring).
    events: [],
    lastEvent: '',
    toast: null,
    excitement: 0.25,
    seenPostHits: 0,
    switchLock: 0, // seconds during which auto-switch leaves control alone
    match: {
      state: 'title', // title | playing | goal | fulltime
      clock: 0,
      score: [0, 0],
      lastScorer: 0,
      lastScorerName: '',
      goalTimer: 0,
      overtime: false,
    },
  };
  return game;
}

function addEvent(game, text) {
  const minute = Math.floor(game.match.clock / 60) + 1;
  game.lastEvent = `${minute}' ${text}`;
  game.events.push(game.lastEvent);
  if (game.events.length > 4) game.events.shift();
}

function showToast(game, text, seconds = 1.6) {
  game.toast = { text, timer: seconds };
}

function kickoff(game, scorerTeam) {
  const { ball, squads, match } = game;
  const fresh = buildSquads();
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 5; i++) {
      squads[t][i].x = fresh[t][i].x;
      squads[t][i].y = fresh[t][i].y;
      squads[t][i].vx = 0;
      squads[t][i].vy = 0;
      squads[t][i].stamina = MAX_STAMINA;
      squads[t][i].celebrate = 0;
    }
  }
  resetBallForKickoff(ball);
  // The team that conceded kicks off.
  const taker = scorerTeam === 0 ? squads[1][4] : squads[0][4];
  ball.owner = taker;
  game.controlled = taker;
  match.state = 'playing';
  if (!match.overtime) addEvent(game, 'Kick-off — Ember Strikers vs Azure Tide');
}

function celebrateGoal(game, scorerTeam) {
  const { match, sound, squads } = game;
  match.score[scorerTeam] += 1;
  match.lastScorer = scorerTeam;
  const goalX = scorerTeam === 0 ? PITCH.right : PITCH.left;
  const goalY = (PITCH.goalTop + PITCH.goalBottom) / 2;
  const scorer = squads[scorerTeam].reduce((best, p) => (dist(p.x, p.y, goalX, goalY) < dist(best.x, best.y, goalX, goalY) ? p : best), squads[scorerTeam][0]);
  match.lastScorerName = scorer.name;
  match.state = 'goal';
  match.goalTimer = 2.4;
  for (const p of squads[scorerTeam]) p.celebrate = 2.4;
  game.excitement = 1;
  sound.cheer();
  addEvent(game, `GOAL — ${scorer.name} scores for ${scorerTeam === 0 ? 'Ember' : 'Azure'}!`);
}

function endMatch(game) {
  const { match, sound } = game;
  match.state = 'fulltime';
  match.clock = MATCH_SECONDS;
  sound.whistle(3);
  sound.stopCrowd();
}

function switchControlToNearest(game, exclude = null) {
  const { ball, squads } = game;
  const mine = squads[0];
  let best = null;
  let bestD = Infinity;
  for (const p of mine) {
    if (p === exclude) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) game.controlled = best;
}

function stepUser(game, dt) {
  const { input, controlled, ball, squads, sound } = game;
  const p = controlled;
  if (!p) return;

  // Q cycles control to the next teammate, nearest the ball first.
  if (input.switchPressed) {
    const mine = [...squads[0]].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const idx = mine.indexOf(p);
    game.controlled = mine[(idx + 1) % mine.length];
    // Hold the choice for a beat: without this, the player just left
    // takes over as AI, shoots, and auto-switch snaps control straight back.
    game.switchLock = 0.6;
    return;
  }
  // Mouse: click a teammate to take them, click the pitch to run there.
  if (input.click) {
    const c = input.click;
    let clickedMate = null;
    let cd = Infinity;
    for (const mate of squads[0]) {
      const d = dist(mate.x, mate.y, c.x, c.y);
      if (d < PLAYER_RADIUS + 8 && d < cd) {
        cd = d;
        clickedMate = mate;
      }
    }
    if (clickedMate) {
      game.controlled = clickedMate;
    } else if (c.y > PITCH.top && c.y < PITCH.bottom && c.x > PITCH.left && c.x < PITCH.right) {
      p.moveTarget = { x: c.x, y: c.y };
    }
  }

  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (dx !== 0 || dy !== 0) p.moveTarget = null;
  if (p.moveTarget) {
    dx = p.moveTarget.x - p.x;
    dy = p.moveTarget.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) {
      p.moveTarget = null;
      dx = 0;
      dy = 0;
    } else {
      dx /= d;
      dy /= d;
    }
  }
  const len = Math.hypot(dx, dy);
  const moving = len > 0.01;
  const wantSprint = input.sprint && p.stamina > 1 && moving;
  const speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
  if (moving) {
    p.vx = (dx / len) * speed;
    p.vy = (dy / len) * speed;
    p.face = p.vx >= 0 ? 1 : -1;
    p.faceAngle = Math.atan2(p.vy, p.vx);
    p.x = clamp(p.x + p.vx * dt, PITCH.left - 20, PITCH.right + 20);
    p.y = clamp(p.y + p.vy * dt, PITCH.top + 6, PITCH.bottom - 6);
  } else {
    p.vx = 0;
    p.vy = 0;
  }
  p.sprinting = wantSprint;
  if (wantSprint) {
    p.stamina = Math.max(0, p.stamina - 26 * dt);
  } else {
    p.stamina = Math.min(MAX_STAMINA, p.stamina + 13 * dt);
  }

  if (ball.owner === p) {
    dribbleBall(p, ball, dt);
    if (input.passPressed && p.kickCooldown <= 0) {
      const mate = bestPassTarget(p, squads[0]);
      if (mate) {
        // Lead the receiver down his run, then hand control to him so the
        // move keeps flowing instead of stopping with the passer.
        const aim = passAimPoint(p, mate);
        kickBall(ball, angleTo(p.x, p.y, aim.x, aim.y), 400, 0, 0);
        p.kickCooldown = 0.5;
        sound.pass();
        game.controlled = mate;
      }
    } else if (input.shootPressed && p.kickCooldown <= 0) {
      // Shoot at the far corner from the keeper, with lift so it rises.
      const keeper = squads[1][0];
      const goalY = keeper.y < 312 ? PITCH.goalBottom - 16 : PITCH.goalTop + 16;
      kickBall(ball, angleTo(p.x, p.y, PITCH.right, goalY), 620, 150, 0);
      p.kickCooldown = 0.9;
      sound.kick(1);
      switchControlToNearest(game, p);
    }
  }
}

// ------------------------------------------------------------------ match tick

function update(game, dt) {
  const { match, ball, squads, input, sound } = game;
  game.time += dt;

  if (match.state === 'title') {
    if (input.startPressed || input.click) {
      sound.unlock();
      sound.startCrowd();
      sound.whistle(1);
      kickoff(game, 1);
    }
    input.endFrame();
    return;
  }

  if (match.state === 'fulltime') {
    if (input.restartPressed || input.startPressed) {
      match.score = [0, 0];
      match.clock = 0;
      match.overtime = false;
      game.events = [];
      game.lastEvent = '';
      game.seenPostHits = 0;
      game.excitement = 0.25;
      sound.unlock();
      sound.startCrowd();
      sound.whistle(1);
      kickoff(game, 1);
    }
    input.endFrame();
    return;
  }

  if (match.state === 'goal') {
    match.goalTimer -= dt;
    for (const p of allPlayers(squads)) stepPlayer(p, dt);
    if (match.goalTimer <= 0) {
      if (match.overtime) {
        // Golden goal: the first goal of overtime wins the match outright.
        endMatch(game);
      } else {
        kickoff(game, match.lastScorer);
      }
    }
    input.endFrame();
    return;
  }

  // Playing.
  match.clock += dt;
  if (match.clock >= MATCH_SECONDS && !match.overtime) {
    if (match.score[0] === match.score[1]) {
      // Level at full time: golden goal — next goal wins, up to a minute.
      match.overtime = true;
      showToast(game, 'GOLDEN GOAL — next goal wins!', 2.2);
      addEvent(game, 'Full time, all square — golden goal!');
      sound.whistle(1);
    } else {
      endMatch(game);
      input.endFrame();
      return;
    }
  }
  if (match.overtime && match.clock >= MATCH_SECONDS + OVERTIME_SECONDS) {
    endMatch(game);
    input.endFrame();
    return;
  }

  stepUser(game, dt);
  for (const p of allPlayers(squads)) {
    if (p === game.controlled) {
      stepPlayer(p, dt);
      continue;
    }
    const acted = stepAi(p, ball, squads, dt);
    if (acted === 'shot') sound.kick(1);
    if (acted === 'pass') sound.pass();
    stepPlayer(p, dt);
  }
  separatePlayers(squads);

  // The ball rides with its carrier — whoever has it, user or AI. (The
  // floor build only glued it to the user-controlled player, so an AI
  // carrier used to run off and leave the ball behind.)
  if (ball.owner) dribbleBall(ball.owner, ball, dt);

  // Crowd excitement follows the danger: it swells as the ball nears a
  // goal and peaks on a goal, then settles back down.
  const nearGoal = Math.min(Math.abs(ball.x - PITCH.left), Math.abs(ball.x - PITCH.right));
  const danger = nearGoal < 220 ? 1 - nearGoal / 220 : 0;
  const targetExcitement = match.state === 'goal' ? 1 : 0.25 + danger * 0.55;
  game.excitement += (targetExcitement - game.excitement) * Math.min(1, dt * 1.5);
  sound.setCrowdLevel(game.excitement);
  if (game.toast && game.toast.timer > 0) game.toast.timer -= dt;
  if (game.switchLock > 0) game.switchLock -= dt;

  // The ball: owned (dribbled) or free.
  if (ball.owner) {
    const owner = ball.owner;
    // Tackles: a defender closing in on the carrier can win it with a
    // timed challenge. The carrier stumbles for a beat, so the ball is not
    // instantly won straight back.
    if (owner.kickCooldown <= 0) {
      const foes = squads[1 - owner.team];
      for (const f of foes) {
        const closing = Math.hypot(f.vx, f.vy) > 50;
        if (closing && dist(f.x, f.y, ball.x, ball.y) < TACKLE_RANGE && Math.random() < dt * 2.6) {
          ball.owner = f;
          f.kickCooldown = 0.5;
          owner.kickCooldown = 0.5;
          if (f.team === 0) game.controlled = f;
          addEvent(game, `${f.name} wins it back for ${f.team === 0 ? 'Ember' : 'Azure'}`);
          break;
        }
      }
    }
  } else {
    const goal = stepBall(ball, dt);
    if (goal === 'home-goal') {
      celebrateGoal(game, 0);
    } else if (goal === 'away-goal') {
      celebrateGoal(game, 1);
    } else {
      // Off the woodwork: a clang, a groan from the crowd and a banner.
      if (ball.postHits > game.seenPostHits) {
        game.seenPostHits = ball.postHits;
        showToast(game, 'OFF THE POST!', 1.4);
        addEvent(game, 'Off the woodwork — so close!');
        sound.clang();
        sound.groan();
      }
      // Anyone close to a slow loose ball traps it.
      if (Math.hypot(ball.vx, ball.vy) < 240) {
        for (const p of allPlayers(squads)) {
          if (tryControlBall(p, ball)) {
            if (p.team === 0 && p !== game.controlled && dist(p.x, p.y, ball.x, ball.y) < 60) {
              game.controlled = p;
            }
            break;
          }
        }
      }
    }
  }

  // Auto-switch control to the home player nearest the ball when defending.
  // Never fight a deliberate Q switch made a moment ago.
  if (game.switchLock <= 0 && (!ball.owner || ball.owner.team === 1)) {
    const nearest = squads[0].reduce((best, p) => (dist(p.x, p.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? p : best), squads[0][0]);
    if (nearest !== game.controlled && dist(nearest.x, nearest.y, ball.x, ball.y) < dist(game.controlled.x, game.controlled.y, ball.x, ball.y) - 40) {
      game.controlled = nearest;
    }
  }

  input.endFrame();
}

// ------------------------------------------------------------------ boot

export function boot(canvas) {
  const game = createGame(canvas);
  const { shot, seed } = readShotParams();
  if (shot) {
    stageShot(game, shot, seed);
    render(game.ctx, game);
    return game;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!game.frozen) update(game, dt);
    render(game.ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}
