// Tumble Yard — the physics engine. One clear job: circles and rotating boxes
// under gravity and wind, with springs, a mouse grab, and impulse collisions.
// Written from scratch for this game: no library, no copied engine.
import { WORLD } from './config.js';

let nextId = 1;

export function makeBody(kind, opts) {
  const body = {
    id: nextId,
    kind, // 'circle' | 'rect'
    x: opts.x,
    y: opts.y,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    angle: opts.angle || 0,
    av: opts.av || 0,
    r: opts.r || 0,
    w: opts.w || 0,
    h: opts.h || 0,
    rest: opts.rest ?? 0.4,
    fric: opts.fric ?? 0.5,
    pinned: false,
    label: opts.label || '',
    color: opts.color || '#888888',
    face: opts.face || false,
    scored: false,
    star: !!opts.star,
    balloon: !!opts.balloon,
    bornAt: opts.bornAt || 0,
  };
  nextId += 1;
  const density = opts.density ?? 1;
  const area = kind === 'circle' ? Math.PI * body.r * body.r : body.w * body.h;
  body.mass = Math.max(0.05, (area * density) / 1000);
  body.invMass = body.pinned ? 0 : 1 / body.mass;
  // Moment of inertia: disc (1/2 m r^2) or box (m (w^2 + h^2) / 12).
  body.inertia =
    kind === 'circle'
      ? 0.5 * body.mass * body.r * body.r
      : (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  body.invInertia = body.pinned ? 0 : 1 / body.inertia;
  return body;
}

export function setPinned(body, pinned) {
  body.pinned = pinned;
  body.invMass = pinned ? 0 : 1 / body.mass;
  body.invInertia = pinned ? 0 : 1 / body.inertia;
  if (pinned) {
    body.vx = 0;
    body.vy = 0;
    body.av = 0;
  }
}

export function bodyCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  return [
    { x: body.x + (-hw * c - -hh * s), y: body.y + (-hw * s + -hh * c) },
    { x: body.x + (hw * c - -hh * s), y: body.y + (hw * s + -hh * c) },
    { x: body.x + (hw * c - hh * s), y: body.y + (hw * s + hh * c) },
    { x: body.x + (-hw * c - hh * s), y: body.y + (-hw * s + hh * c) },
  ];
}

function cross2(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

function applyImpulse(body, jx, jy, px, py) {
  if (body.invMass === 0) return;
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.av += cross2(rx, ry, jx, jy) * body.invInertia;
}

function velocityAt(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.av * ry, y: body.vy + body.av * rx };
}

// Resolve one contact: normal impulse with restitution, tangent friction,
// and a positional correction so stacks do not sink.
function resolveContact(a, b, nx, ny, penetration, px, py, events) {
  const rv = velocityAt(b, px, py);
  const rva = velocityAt(a, px, py);
  const rvx = rv.x - rva.x;
  const rvy = rv.y - rva.y;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return;
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const rnA = cross2(rax, ray, nx, ny);
  const rnB = cross2(rbx, rby, nx, ny);
  const massSum =
    a.invMass + b.invMass + rnA * rnA * a.invInertia + rnB * rnB * b.invInertia;
  if (massSum === 0) return;
  const restitution = Math.min(a.rest, b.rest);
  const impact = -vn;
  let jn = (-(1 + restitution) * vn) / massSum;
  // Restitution only kicks in above a small speed, so resting stacks settle.
  if (impact < 40) jn = -vn / massSum;
  applyImpulse(a, -jn * nx, -jn * ny, px, py);
  applyImpulse(b, jn * nx, jn * ny, px, py);
  // Friction, clamped by Coulomb's law.
  const tx = -ny;
  const ty = nx;
  const vt = rvx * tx + rvy * ty;
  const mu = Math.sqrt(a.fric * b.fric);
  let jt = -vt / massSum;
  const maxFriction = jn * mu;
  jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
  applyImpulse(a, -jt * tx, -jt * ty, px, py);
  applyImpulse(b, jt * tx, jt * ty, px, py);
  // Positional correction (Baumgarte-style, split by inverse mass).
  const percent = 0.4;
  const slop = 0.5;
  const correction = (Math.max(penetration - slop, 0) / (a.invMass + b.invMass)) * percent;
  if (a.invMass > 0) {
    a.x -= nx * correction * a.invMass;
    a.y -= ny * correction * a.invMass;
  }
  if (b.invMass > 0) {
    b.x += nx * correction * b.invMass;
    b.y += ny * correction * b.invMass;
  }
  if (events && impact > 180) {
    events.push({ type: 'impact', x: px, y: py, speed: impact, a, b });
  }
}

function collideCircleCircle(a, b, events) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const radii = a.r + b.r;
  if (distSq >= radii * radii || distSq === 0) return;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  resolveContact(a, b, nx, ny, radii - dist, a.x + nx * a.r, a.y + ny * a.r, events);
}

function collideCircleRect(circle, rect, events) {
  // Work in the rect's local frame: clamp the circle centre to the rect.
  const c = Math.cos(-rect.angle);
  const s = Math.sin(-rect.angle);
  const dx = circle.x - rect.x;
  const dy = circle.y - rect.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = rect.w / 2;
  const hh = rect.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let nx;
  let ny;
  let penetration;
  let px;
  let py;
  if (cx === lx && cy === ly) {
    // Centre inside the rect: push out along the smallest penetration axis.
    const pxPen = hw - Math.abs(lx);
    const pyPen = hh - Math.abs(ly);
    const cos = Math.cos(rect.angle);
    const sin = Math.sin(rect.angle);
    if (pxPen < pyPen) {
      nx = (lx > 0 ? 1 : -1) * cos;
      ny = (lx > 0 ? 1 : -1) * sin;
      penetration = pxPen + circle.r;
    } else {
      nx = (ly > 0 ? 1 : -1) * -sin;
      ny = (ly > 0 ? 1 : -1) * cos;
      penetration = pyPen + circle.r;
    }
    px = circle.x;
    py = circle.y;
  } else {
    const wx = cx * Math.cos(rect.angle) - cy * Math.sin(rect.angle) + rect.x;
    const wy = cx * Math.sin(rect.angle) + cy * Math.cos(rect.angle) + rect.y;
    let ddx = circle.x - wx;
    let ddy = circle.y - wy;
    const dist = Math.hypot(ddx, ddy);
    if (dist >= circle.r) return;
    if (dist === 0) {
      ddx = 0;
      ddy = -1;
    } else {
      ddx /= dist;
      ddy /= dist;
    }
    nx = ddx;
    ny = ddy;
    penetration = circle.r - dist;
    px = wx;
    py = wy;
  }
  resolveContact(rect, circle, nx, ny, penetration, px, py, events);
}

function projectRectOntoAxis(rect, ax, ay) {
  const corners = bodyCorners(rect);
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

function collideRectRect(a, b, events) {
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let minOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectRectOntoAxis(a, axis.x, axis.y);
    const pb = projectRectOntoAxis(b, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
    }
  }
  // Normal must point from A to B.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: average of the vertices of either rect inside the other.
  const points = [];
  for (const p of bodyCorners(a)) if (pointInRect(p, b)) points.push(p);
  for (const p of bodyCorners(b)) if (pointInRect(p, a)) points.push(p);
  let px;
  let py;
  if (points.length > 0) {
    px = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    py = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  } else {
    px = (a.x + b.x) / 2;
    py = (a.y + b.y) / 2;
  }
  resolveContact(a, b, nx, ny, minOverlap, px, py, events);
}

function pointInRect(p, rect) {
  const c = Math.cos(-rect.angle);
  const s = Math.sin(-rect.angle);
  const dx = p.x - rect.x;
  const dy = p.y - rect.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= rect.w / 2 + 1 && Math.abs(ly) <= rect.h / 2 + 1;
}

function collideWithBounds(body, events) {
  const floorY = WORLD.floorY;
  if (body.kind === 'circle') {
    if (body.y + body.r > floorY) {
      body.y = floorY - body.r;
      if (body.vy > 0) {
        if (body.vy > 180 && events) events.push({ type: 'impact', x: body.x, y: floorY, speed: body.vy, a: body, b: null });
        body.vy = -body.vy * body.rest;
        if (Math.abs(body.vy) < 25) body.vy = 0;
        body.vx *= 1 - body.fric * 0.12;
        body.av *= 0.9;
      }
    }
    if (body.x - body.r < WORLD.wallLeft) {
      body.x = WORLD.wallLeft + body.r;
      if (body.vx < 0) body.vx = -body.vx * body.rest;
    }
    if (body.x + body.r > WORLD.wallRight) {
      body.x = WORLD.wallRight - body.r;
      if (body.vx > 0) body.vx = -body.vx * body.rest;
    }
    if (body.y - body.r < 0) {
      body.y = body.r;
      if (body.vy < 0) body.vy = -body.vy * body.rest;
    }
  } else {
    for (const corner of bodyCorners(body)) {
      if (corner.y > floorY) {
        const penetration = corner.y - floorY;
        body.y -= penetration;
        const v = velocityAt(body, corner.x, corner.y);
        if (v.y > 0) {
          if (v.y > 180 && events) events.push({ type: 'impact', x: corner.x, y: floorY, speed: v.y, a: body, b: null });
          applyImpulse(body, 0, -v.y * (1 + body.rest * 0.5), corner.x, corner.y);
          if (Math.abs(body.vy) < 20) body.vy = 0;
          body.av *= 0.92;
        }
      }
      if (corner.x < WORLD.wallLeft) body.x += WORLD.wallLeft - corner.x;
      if (corner.x > WORLD.wallRight) body.x -= corner.x - WORLD.wallRight;
    }
  }
}

export function createWorld() {
  return {
    bodies: [],
    springs: [],
    gravityScale: 1,
    wind: 0,
    time: 0,
  };
}

export function addSpring(world, a, b, restLength) {
  const spring = {
    a,
    b,
    rest: restLength ?? Math.hypot(b.x - a.x, b.y - a.y),
    k: 0.045,
    damping: 0.012,
  };
  world.springs.push(spring);
  return spring;
}

export function stepWorld(world, dt, events, grab) {
  world.time += dt;
  const g = WORLD.gravity * world.gravityScale;
  for (const body of world.bodies) {
    if (body.pinned) continue;
    // Balloons float up; everything else falls.
    const gy = body.balloon ? -g * 1.55 : g;
    body.vy += gy * dt;
    body.vx += world.wind * dt;
    // Balloons hover near the top instead of escaping: cap their rise so the
    // player must pop them with a throw or the eraser — no free points.
    if (body.balloon && body.y < 80) body.vy = Math.max(body.vy, -15);
    // Springs.
    for (const spring of world.springs) {
      if (spring.a !== body && spring.b !== body) continue;
      const other = spring.a === body ? spring.b : spring.a;
      const dx = other.x - body.x;
      const dy = other.y - body.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const stretch = dist - spring.rest;
      const fx = (dx / dist) * stretch * spring.k;
      const fy = (dy / dist) * stretch * spring.k;
      const rvx = other.vx - body.vx;
      const rvy = other.vy - body.vy;
      const damp = ((rvx * dx + rvy * dy) / dist) * spring.damping;
      // (dx, dy) already points from this body toward the other, so the same
      // expression pulls either end toward its partner: no sign flip.
      body.vx += (fx + (dx / dist) * damp) * dt * 60;
      body.vy += (fy + (dy / dist) * damp) * dt * 60;
    }
    // Mouse grab: a stiff spring to the pointer.
    if (grab && grab.body === body) {
      const dx = grab.x - body.x;
      const dy = grab.y - body.y;
      body.vx += dx * 0.9 * dt * 60 * 0.12;
      body.vy += dy * 0.9 * dt * 60 * 0.12;
      body.vx += (grab.vx - body.vx) * 0.25;
      body.vy += (grab.vy - body.vy) * 0.25;
      body.av *= 0.9;
    }
    // Light air drag keeps chaos fair.
    body.vx *= 0.999;
    body.vy *= 0.9995;
    body.av *= 0.995;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.av * dt;
  }
  // Collisions, a couple of solver passes for stable stacks.
  for (let iter = 0; iter < WORLD.solverIterations; iter += 1) {
    const bodies = world.bodies;
    for (let i = 0; i < bodies.length; i += 1) {
      for (let j = i + 1; j < bodies.length; j += 1) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.pinned && b.pinned) continue;
        if (a.kind === 'circle' && b.kind === 'circle') collideCircleCircle(a, b, iter === 0 ? events : null);
        else if (a.kind === 'circle' && b.kind === 'rect') collideCircleRect(a, b, iter === 0 ? events : null);
        else if (a.kind === 'rect' && b.kind === 'circle') collideCircleRect(b, a, iter === 0 ? events : null);
        else collideRectRect(a, b, iter === 0 ? events : null);
      }
    }
    for (const body of world.bodies) collideWithBounds(body, iter === 0 ? events : null);
  }
}
