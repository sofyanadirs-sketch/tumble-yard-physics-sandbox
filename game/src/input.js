// Tumble Yard — mouse, touch and keyboard input. One clear job: turn pointer
// actions into tool actions (spawn, grab and throw, spring, pin, erase) and
// keep the ghost preview of the object about to be placed.
import { MATERIALS, WORLD } from './config.js';
import { pick, range } from './random.js';
import { addSpring, makeBody, setPinned } from './physics.js';
import { popBalloon, removeBody } from './world.js';
import { playBoing, playClick, playPop, unlockAudio } from './audio.js';

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * WORLD.width;
  const y = ((event.clientY - rect.top) / rect.height) * WORLD.height;
  return { x, y };
}

function bodyAt(world, x, y) {
  // Topmost body first: later bodies were drawn on top.
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const body = world.bodies[i];
    if (body.kind === 'circle') {
      if (Math.hypot(x - body.x, y - body.y) <= body.r + 4) return body;
    } else {
      const c = Math.cos(-body.angle);
      const s = Math.sin(-body.angle);
      const dx = x - body.x;
      const dy = y - body.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= body.w / 2 + 4 && Math.abs(ly) <= body.h / 2 + 4) return body;
    }
  }
  return null;
}

function spawnSizeFor(tool, rng) {
  if (tool === 'ball' || tool === 'bouncy') return { r: tool === 'bouncy' ? 20 : 16 + rng() * 12 };
  if (tool === 'box') return { w: 58, h: 40 };
  if (tool === 'plank') return { w: 150, h: 16 };
  if (tool === 'wheel') return { r: 26 };
  if (tool === 'balloon') return { r: 24 };
  if (tool === 'star') return { r: 17 };
  return null;
}

export function ghostFor(tool, rng, x, y) {
  const size = spawnSizeFor(tool, rng);
  if (!size) return null;
  const mat = MATERIALS[tool === 'bouncy' ? 'bouncy' : tool === 'ball' ? 'ball' : tool];
  const color = mat ? pick(rng, mat.colors) : '#ffd23f';
  return { kind: size.r ? 'circle' : 'rect', x, y, r: size.r, w: size.w, h: size.h, angle: 0, color };
}

function spawnBody(game, tool, x, y, angle) {
  const { world, rng } = game;
  if (world.bodies.length >= WORLD.maxBodies) {
    // Make room by removing the oldest unpinned toy.
    const old = world.bodies.find((b) => !b.pinned);
    if (old) removeBody(game, old);
  }
  const yClamped = Math.min(y, WORLD.floorY - 30);
  const xClamped = Math.max(30, Math.min(WORLD.width - 30, x));
  let body = null;
  if (tool === 'ball' || tool === 'bouncy') {
    const mat = MATERIALS[tool];
    body = makeBody('circle', {
      x: xClamped, y: yClamped, r: tool === 'bouncy' ? 20 : 16 + rng() * 12,
      rest: mat.rest, fric: mat.fric, density: mat.density,
      color: pick(rng, mat.colors), face: true,
    });
  } else if (tool === 'box') {
    const mat = MATERIALS.box;
    body = makeBody('rect', {
      x: xClamped, y: yClamped, w: 58, h: 40, angle: angle || 0,
      rest: mat.rest, fric: mat.fric, density: mat.density, color: pick(rng, mat.colors),
    });
  } else if (tool === 'plank') {
    const mat = MATERIALS.plank;
    body = makeBody('rect', {
      x: xClamped, y: yClamped, w: 150, h: 16, angle: angle || 0,
      rest: mat.rest, fric: mat.fric, density: mat.density, color: pick(rng, mat.colors),
    });
  } else if (tool === 'wheel') {
    const mat = MATERIALS.wheel;
    body = makeBody('circle', {
      x: xClamped, y: yClamped, r: 26,
      rest: mat.rest, fric: mat.fric, density: mat.density, color: pick(rng, mat.colors),
    });
  } else if (tool === 'balloon') {
    const mat = MATERIALS.balloon;
    body = makeBody('circle', {
      x: xClamped, y: yClamped, r: 24,
      rest: mat.rest, fric: mat.fric, density: mat.density,
      color: pick(rng, mat.colors), balloon: true,
    });
  } else if (tool === 'star') {
    body = makeBody('circle', {
      x: xClamped, y: yClamped, r: 17,
      rest: MATERIALS.star.rest, fric: MATERIALS.star.fric, density: MATERIALS.star.density,
      color: '#ffd23f', star: true,
    });
  }
  if (!body) return null;
  body.bornAt = game.world.time;
  world.bodies.push(body);
  return body;
}

export function attachInput(game) {
  const { canvas, audio } = game;
  let dragging = false;
  let dragStart = null;
  let lastPoint = null;
  let springFirst = null;
  let plankAngle = 0;

  function updateGhost(event) {
    const p = canvasPoint(canvas, event);
    game.ghost = ghostFor(game.tool, game.rng, p.x, p.y);
    if (game.ghost && game.tool === 'plank' && dragStart) {
      game.ghost.angle = Math.atan2(p.y - dragStart.y, p.x - dragStart.x);
    }
  }

  canvas.addEventListener('pointerdown', (event) => {
    unlockAudio(audio);
    canvas.setPointerCapture(event.pointerId);
    const p = canvasPoint(canvas, event);
    lastPoint = { ...p, t: performance.now() };
    dragging = true;
    const tool = game.tool;
    if (tool === 'grab') {
      const body = bodyAt(game.world, p.x, p.y);
      if (body && !body.pinned) {
        game.grab = { body, x: p.x, y: p.y, vx: 0, vy: 0 };
        playClick(audio);
      }
    } else if (tool === 'eraser') {
      const body = bodyAt(game.world, p.x, p.y);
      if (body) {
        if (body.balloon) popBalloon(game, body, game.pendingScores, false);
        else {
          removeBody(game, body);
          playPop(audio);
        }
      }
    } else if (tool === 'pin') {
      const body = bodyAt(game.world, p.x, p.y);
      if (body) {
        setPinned(body, !body.pinned);
        playClick(audio);
      }
    } else if (tool === 'spring') {
      const body = bodyAt(game.world, p.x, p.y);
      if (body) {
        if (!springFirst) {
          springFirst = body;
          game.springFirst = body;
          playClick(audio);
        } else if (body !== springFirst) {
          addSpring(game.world, springFirst, body);
          springFirst = null;
          game.springFirst = null;
          playBoing(audio);
        }
      }
    } else {
      dragStart = { ...p };
      plankAngle = 0;
      const body = spawnBody(game, tool, p.x, p.y, 0);
      if (body) {
        if (tool === 'bouncy') playBoing(audio);
        else playClick(audio);
        game.lastSpawn = body;
      }
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(canvas, event);
    const now = performance.now();
    if (lastPoint) {
      const dt = Math.max(1, now - lastPoint.t) / 1000;
      game.pointerVel = { x: (p.x - lastPoint.x) / dt, y: (p.y - lastPoint.y) / dt };
    }
    lastPoint = { ...p, t: now };
    if (game.grab) {
      game.grab.x = p.x;
      game.grab.y = p.y;
      if (game.pointerVel) {
        game.grab.vx = game.pointerVel.x;
        game.grab.vy = game.pointerVel.y;
      }
    }
    if (dragging && dragStart && (game.tool === 'plank' || game.tool === 'box') && game.lastSpawn) {
      const angle = Math.atan2(p.y - dragStart.y, p.x - dragStart.x);
      plankAngle = angle;
      game.lastSpawn.angle = angle;
      game.lastSpawn.x = (p.x + dragStart.x) / 2;
      game.lastSpawn.y = (p.y + dragStart.y) / 2;
      if (game.tool === 'plank') game.lastSpawn.w = Math.max(60, Math.hypot(p.x - dragStart.x, p.y - dragStart.y));
    }
    updateGhost(event);
  });

  canvas.addEventListener('pointerup', (event) => {
    dragging = false;
    if (game.grab) {
      // Fling: hand the pointer velocity to the thrown body.
      if (game.pointerVel) {
        const body = game.grab.body;
        const speed = Math.hypot(game.pointerVel.x, game.pointerVel.y);
        if (speed > 120) {
          body.vx = Math.max(-900, Math.min(900, game.pointerVel.x));
          body.vy = Math.max(-900, Math.min(900, game.pointerVel.y));
        }
      }
      game.grab = null;
    }
    if (dragStart && game.lastSpawn && game.tool === 'plank') {
      const p = canvasPoint(canvas, event);
      const len = Math.hypot(p.x - dragStart.x, p.y - dragStart.y);
      if (len > 30) {
        game.lastSpawn.w = Math.max(60, Math.min(320, len));
        game.lastSpawn.angle = plankAngle;
      }
    }
    dragStart = null;
    game.lastSpawn = null;
    void event;
  });

  canvas.addEventListener('pointerleave', () => {
    game.ghost = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const key = event.key.toLowerCase();
    const tool = game.tools.find((t) => t.key === key);
    if (tool) {
      game.setTool(tool.id);
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      game.togglePause();
    } else if (key === 'r') {
      game.resetScene();
    } else if (key === 'c') {
      game.clearScene();
    } else if (key === 'm') {
      game.toggleMute();
    }
  });
}
