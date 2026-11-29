// Tumble Yard — preset scenes and challenge rules. One clear job: build the
// starting scenes (tower, domino run, bridge, catapult) and decide when the
// player scores: stars hitting the ground, balloons popping, balls rolling
// into the goal zone, and a tall stack above the tower line.
import { CHALLENGES, GOAL_ZONE, MATERIALS, TOWER_LINE_Y, WORLD } from './config.js';
import { pick, range } from './random.js';
import { addSpring, makeBody, setPinned } from './physics.js';
import { burst, confetti, dust, sparkle } from './particles.js';

function addBall(world, rng, x, y, kind) {
  const mat = MATERIALS[kind];
  const r = kind === 'bouncy' ? 20 : 16 + rng() * 12;
  const body = makeBody('circle', {
    x,
    y,
    r,
    rest: mat.rest,
    fric: mat.fric,
    density: mat.density,
    color: pick(rng, mat.colors),
    face: true,
  });
  world.bodies.push(body);
  return body;
}

function addBox(world, rng, x, y, w, h, angle) {
  const mat = MATERIALS.box;
  const body = makeBody('rect', {
    x,
    y,
    w,
    h,
    angle: angle || 0,
    rest: mat.rest,
    fric: mat.fric,
    density: mat.density,
    color: pick(rng, mat.colors),
  });
  world.bodies.push(body);
  return body;
}

function addPlank(world, rng, x, y, w, angle) {
  const mat = MATERIALS.plank;
  const body = makeBody('rect', {
    x,
    y,
    w,
    h: 16,
    angle: angle || 0,
    rest: mat.rest,
    fric: mat.fric,
    density: mat.density,
    color: pick(rng, mat.colors),
  });
  world.bodies.push(body);
  return body;
}

function addStar(world, x, y) {
  const body = makeBody('circle', {
    x,
    y,
    r: 17,
    rest: MATERIALS.star.rest,
    fric: MATERIALS.star.fric,
    density: MATERIALS.star.density,
    color: '#ffd23f',
    star: true,
  });
  world.bodies.push(body);
  return body;
}

function addBalloon(world, rng, x, y) {
  const mat = MATERIALS.balloon;
  const body = makeBody('circle', {
    x,
    y,
    r: 24,
    rest: mat.rest,
    fric: mat.fric,
    density: mat.density,
    color: pick(rng, mat.colors),
    balloon: true,
  });
  world.bodies.push(body);
  return body;
}

// A crate pyramid with stars on top and balls parked beside it.
export function presetTower(world, rng) {
  const cx = 640;
  const baseY = WORLD.floorY;
  const widths = [300, 240, 180, 120];
  widths.forEach((w, row) => {
    const y = baseY - 21 - row * 42;
    const count = Math.max(1, Math.floor(w / 62));
    for (let i = 0; i < count; i += 1) {
      const x = cx + (i - (count - 1) / 2) * 62;
      addBox(world, rng, x, y, 58, 40, (rng() - 0.5) * 0.04);
    }
    if (row < widths.length - 1) addPlank(world, rng, cx, y - 28, w + 20, 0);
  });
  addStar(world, cx, baseY - 21 - widths.length * 42 - 40);
  // Side stars sit on a single crate each: the player must knock the crate
  // (or the star) down before the star can be collected on the grass.
  for (const side of [-190, 190]) {
    addBox(world, rng, cx + side, baseY - 21, 58, 40, 0);
    addStar(world, cx + side, baseY - 21 - 40 - 17);
  }
  addBall(world, rng, cx - 320, baseY - 120, 'ball');
  addBall(world, rng, cx + 320, baseY - 100, 'bouncy');
  addBalloon(world, rng, 200, 300);
  addBalloon(world, rng, 1080, 260);
}

// A row of domino planks with a rolling ball set to knock the first one.
export function presetDomino(world, rng) {
  const startX = 220;
  const gap = 58;
  for (let i = 0; i < 11; i += 1) {
    const x = startX + i * gap;
    const body = makeBody('rect', {
      x,
      y: WORLD.floorY - 40,
      w: 14,
      h: 80,
      angle: 0,
      rest: 0.25,
      fric: 0.45,
      density: 0.9,
      color: i % 2 === 0 ? '#ff5d5d' : '#3fa7ff',
    });
    world.bodies.push(body);
  }
  const ball = addBall(world, rng, startX - 80, WORLD.floorY - 130, 'ball');
  ball.vx = 450;
  ball.vy = 0;
  // A little staircase of crates at the end for the last domino to hit.
  addBox(world, rng, 1000, WORLD.floorY - 21, 58, 40, 0);
  addBox(world, rng, 1000, WORLD.floorY - 63, 58, 40, 0);
  addBox(world, rng, 1058, WORLD.floorY - 21, 58, 40, 0);
  addStar(world, 1029, WORLD.floorY - 130);
  addBalloon(world, rng, 500, 200);
  addBalloon(world, rng, 760, 160);
}

// Two pinned platforms over a gap, with planks and balls to bridge across.
export function presetBridge(world, rng) {
  const left = makeBody('rect', {
    x: 330, y: WORLD.floorY - 90, w: 420, h: 24, angle: 0,
    rest: 0.2, fric: 0.7, density: 1, color: '#8a6d4b',
  });
  setPinned(left, true);
  world.bodies.push(left);
  const right = makeBody('rect', {
    x: 950, y: WORLD.floorY - 90, w: 420, h: 24, angle: 0,
    rest: 0.2, fric: 0.7, density: 1, color: '#8a6d4b',
  });
  setPinned(right, true);
  world.bodies.push(right);
  for (let i = 0; i < 3; i += 1) addPlank(world, rng, 180 + i * 90, WORLD.floorY - 160 - i * 30, 120, (rng() - 0.5) * 0.3);
  addBall(world, rng, 300, WORLD.floorY - 200, 'ball');
  addBall(world, rng, 380, WORLD.floorY - 240, 'bouncy');
  addBox(world, rng, 950, WORLD.floorY - 150, 58, 40, 0);
  addBox(world, rng, 950, WORLD.floorY - 192, 58, 40, 0);
  addStar(world, 950, WORLD.floorY - 260);
  addBalloon(world, rng, 640, 220);
}

// A seesaw catapult: a heavy crate drops on one end and flings a ball at the goal.
export function presetCatapult(world, rng) {
  const fulcrum = makeBody('circle', {
    x: 480, y: WORLD.floorY - 34, r: 34, rest: 0.3, fric: 0.5, density: 3, color: '#565d6b',
  });
  setPinned(fulcrum, true);
  world.bodies.push(fulcrum);
  const arm = addPlank(world, rng, 480, WORLD.floorY - 80, 340, -0.12);
  const ball = addBall(world, rng, 610, WORLD.floorY - 130, 'bouncy');
  ball.vx = 0;
  addBox(world, rng, 330, 180, 70, 70, 0.2);
  addBox(world, rng, 820, WORLD.floorY - 21, 58, 40, 0);
  addBox(world, rng, 820, WORLD.floorY - 63, 58, 40, 0);
  addStar(world, 820, WORLD.floorY - 130);
  addBalloon(world, rng, 180, 240);
  addBalloon(world, rng, 1080, 200);
}

// A light starter scene: a few toys already bouncing, room to build.
export function presetStarter(world, rng) {
  addBall(world, rng, 300, 300, 'ball');
  addBall(world, rng, 420, 200, 'bouncy');
  addBox(world, rng, 640, WORLD.floorY - 21, 58, 40, 0);
  addBox(world, rng, 640, WORLD.floorY - 63, 58, 40, 0);
  addPlank(world, rng, 640, WORLD.floorY - 92, 150, 0);
  addStar(world, 640, WORLD.floorY - 160);
  addBall(world, rng, 980, 260, 'ball');
  addBalloon(world, rng, 180, 280);
  addBalloon(world, rng, 1120, 240);
}

export const PRESETS = {
  tower: { name: 'Menara', fn: presetTower },
  domino: { name: 'Domino', fn: presetDomino },
  bridge: { name: 'Jembatan', fn: presetBridge },
  catapult: { name: 'Katapel', fn: presetCatapult },
  starter: { name: 'Awal', fn: presetStarter },
};

export function createChallenges() {
  const state = {};
  for (const c of CHALLENGES) {
    state[c.id] = { progress: 0, done: false, everDone: false };
  }
  return state;
}

// Score events come back as { points, x, y, text, sound } for the game to play.
export function checkChallenges(game) {
  const { world, challenges, particles } = game;
  const out = [];
  // Stars: a star resting on the grass is collected.
  for (const body of [...world.bodies]) {
    if (body.star && body.y + body.r >= WORLD.floorY - 2 && Math.abs(body.vy) < 120) {
      removeBody(game, body);
      sparkle(particles, body.x, body.y - 10);
      challenges.stars.progress = Math.min(3, challenges.stars.progress + 1);
      out.push({ points: 150, x: body.x, y: body.y - 30, text: '+150 BINTANG!', sound: 'chime' });
      maybeComplete(game, 'stars', out, body.x, body.y);
    }
  }
  // Balls rolling into the goal zone score once each.
  for (const body of world.bodies) {
    if (
      body.kind === 'circle' && !body.balloon && !body.star && !body.scored &&
      body.x > GOAL_ZONE.x && body.x < GOAL_ZONE.x + GOAL_ZONE.w &&
      body.y > GOAL_ZONE.y && body.y < GOAL_ZONE.y + GOAL_ZONE.h
    ) {
      body.scored = true;
      confetti(particles, body.x, body.y - 20);
      challenges.goal.progress = 1;
      out.push({ points: 250, x: body.x, y: body.y - 40, text: 'GOL! +250', sound: 'fanfare' });
      maybeComplete(game, 'goal', out, body.x, body.y);
    }
  }
  // Tower: count calm bodies stacked above the yellow line.
  let high = 0;
  for (const body of world.bodies) {
    if (body.star || body.balloon || body.pinned) continue;
    const speed = Math.hypot(body.vx, body.vy);
    if (body.y < TOWER_LINE_Y && speed < 60) high += 1;
  }
  challenges.tower.progress = Math.min(5, high);
  if (high >= 5 && !challenges.tower.done) {
    challenges.tower.done = true;
    out.push({ points: 200, x: 640, y: TOWER_LINE_Y - 30, text: 'MENARA! +200', sound: 'fanfare' });
    confetti(particles, 640, TOWER_LINE_Y - 20);
    maybeComplete(game, 'tower', out, 640, TOWER_LINE_Y);
  } else if (high < 3) {
    challenges.tower.done = false;
  }
  return out;
}

function maybeComplete(game, id, out, x, y) {
  const challenge = game.challenges[id];
  const def = CHALLENGES.find((c) => c.id === id);
  if (challenge.progress >= def.target && !challenge.everDone) {
    challenge.everDone = true;
    out.push({ points: 0, x, y: y - 50, text: `TANTANGAN SELESAI: ${def.name.toUpperCase()}!`, sound: 'fanfare', banner: true });
  }
}

export function popBalloon(game, body, out, byImpact) {
  removeBody(game, body);
  burst(game.particles, body.x, body.y, {
    count: 16, kind: 'dot', speed: 260, size: 5,
    colors: [body.color, '#ffffff', '#ffd23f'],
  });
  game.challenges.balloons.progress = Math.min(5, game.challenges.balloons.progress + 1);
  out.push({ points: 100, x: body.x, y: body.y - 20, text: '+100 POP!', sound: 'pop' });
  maybeComplete(game, 'balloons', out, body.x, body.y);
  void byImpact;
}

export function removeBody(game, body) {
  const { world } = game;
  world.bodies = world.bodies.filter((b) => b !== body);
  world.springs = world.springs.filter((s) => s.a !== body && s.b !== body);
  if (game.grab && game.grab.body === body) game.grab = null;
}

export function clearWorld(game) {
  game.world.bodies = [];
  game.world.springs = [];
  game.grab = null;
  game.challenges = createChallenges();
}

export function loadPreset(game, name) {
  clearWorld(game);
  const preset = PRESETS[name] || PRESETS.starter;
  preset.fn(game.world, game.rng);
  game.presetName = name;
}

// Impact events from the engine become dust, sound and balloon pops.
export function handleImpact(game, event) {
  const { audio, particles } = game;
  void audio;
  if (event.speed > 500) dust(particles, event.x, event.y);
  const body = event.a && event.a.balloon ? event.a : event.b && event.b.balloon ? event.b : null;
  if (body && event.speed > 260) {
    popBalloon(game, body, game.pendingScores, true);
  }
  if (event.speed > 700) {
    // A hard hit shakes the view a little.
    game.shake = Math.min(9, event.speed / 120);
  }
}
