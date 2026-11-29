// Tumble Yard — canvas rendering. One clear job: draw the bright daytime yard,
// every body with its material look, springs, particles, goal zone and HUD
// overlays, at the world's 1280x800 logical size.
import { GOAL_ZONE, TOWER_LINE_Y, WORLD } from './config.js';
import { bodyCorners } from './physics.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStarPath(ctx, x, y, r, points) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

export function createRenderer(canvas) {
  return { canvas, ctx: canvas.getContext('2d'), clouds: null };
}

function initClouds(renderer, rng) {
  if (renderer.clouds) return;
  renderer.clouds = [];
  for (let i = 0; i < 6; i += 1) {
    renderer.clouds.push({
      x: rng() * WORLD.width,
      y: 40 + rng() * 130,
      scale: 0.7 + rng() * 0.9,
      speed: 6 + rng() * 10,
    });
  }
}

function drawSky(ctx, game, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  sky.addColorStop(0, '#5db8f5');
  sky.addColorStop(0.55, '#a5dcf7');
  sky.addColorStop(0.8, '#d8f1e4');
  sky.addColorStop(1, '#cdeec8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Sun with rays.
  const sx = 1120;
  const sy = 90;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = 'rgba(255, 214, 64, 0.55)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + time * 0.05;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 52, Math.sin(a) * 52);
    ctx.lineTo(Math.cos(a) * 66, Math.sin(a) * 66);
    ctx.stroke();
  }
  const sun = ctx.createRadialGradient(0, 0, 8, 0, 0, 48);
  sun.addColorStop(0, '#fff7ae');
  sun.addColorStop(0.6, '#ffd94d');
  sun.addColorStop(1, '#ffb020');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const cloud of game.renderer.clouds) {
    const cx = ((cloud.x + time * cloud.speed) % (WORLD.width + 240)) - 120;
    const cy = cloud.y;
    const s = cloud.scale;
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 28 * s, cy - 10 * s, 30 * s, 0, Math.PI * 2);
    ctx.arc(cx + 60 * s, cy, 24 * s, 0, Math.PI * 2);
    ctx.arc(cx + 30 * s, cy + 8 * s, 26 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#8ecf7a';
  ctx.beginPath();
  ctx.moveTo(0, WORLD.floorY);
  ctx.quadraticCurveTo(220, WORLD.floorY - 150, 480, WORLD.floorY);
  ctx.quadraticCurveTo(760, WORLD.floorY - 110, 1020, WORLD.floorY);
  ctx.quadraticCurveTo(1180, WORLD.floorY - 60, WORLD.width, WORLD.floorY);
  ctx.lineTo(WORLD.width, WORLD.floorY);
  ctx.lineTo(0, WORLD.floorY);
  ctx.fill();
  ctx.fillStyle = '#a5dd8e';
  ctx.beginPath();
  ctx.moveTo(0, WORLD.floorY);
  ctx.quadraticCurveTo(340, WORLD.floorY - 90, 700, WORLD.floorY);
  ctx.quadraticCurveTo(1000, WORLD.floorY - 70, WORLD.width, WORLD.floorY);
  ctx.lineTo(WORLD.width, WORLD.floorY);
  ctx.lineTo(0, WORLD.floorY);
  ctx.fill();
  // Grass strip with mowing stripes.
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#69bd4f' : '#5cb244';
    ctx.fillRect(i * 80, WORLD.floorY, 80, WORLD.height - WORLD.floorY);
  }
  ctx.fillStyle = '#4c9a38';
  ctx.fillRect(0, WORLD.floorY, WORLD.width, 6);
  // Tower line: stack five calm bodies above it.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 190, 0, 0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(0, TOWER_LINE_Y);
  ctx.lineTo(WORLD.width, TOWER_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#8a6100';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GARIS MENARA — tumpuk 5 balok di atas garis ini', 16, TOWER_LINE_Y - 10);
  ctx.restore();
}

function drawGoalZone(ctx, time) {
  const pulse = 0.5 + Math.sin(time * 3) * 0.2;
  ctx.save();
  ctx.fillStyle = `rgba(255, 210, 63, ${0.16 + pulse * 0.1})`;
  roundRect(ctx, GOAL_ZONE.x, GOAL_ZONE.y, GOAL_ZONE.w, GOAL_ZONE.h, 16);
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 170, 0, ${0.65 + pulse * 0.35})`;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.lineDashOffset = -time * 30;
  roundRect(ctx, GOAL_ZONE.x, GOAL_ZONE.y, GOAL_ZONE.w, GOAL_ZONE.h, 16);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#8a6100';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ZONA GOL', GOAL_ZONE.x + GOAL_ZONE.w / 2, GOAL_ZONE.y + 30);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('★', GOAL_ZONE.x + GOAL_ZONE.w / 2, GOAL_ZONE.y + 64);
  ctx.restore();
}

function drawSpring(ctx, spring) {
  const { a, b } = spring;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  const coils = 7;
  const nx = -dy / dist;
  const ny = dx / dist;
  ctx.save();
  ctx.strokeStyle = '#e2543e';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i < coils; i += 1) {
    const t = i / coils;
    const off = (i % 2 === 0 ? 1 : -1) * 9;
    ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

function drawBody(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  if (body.kind === 'circle') {
    if (body.balloon) {
      // String first, then the balloon.
      ctx.strokeStyle = 'rgba(90, 60, 40, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, body.r * 0.7);
      ctx.quadraticCurveTo(8, body.r + 22, -4, body.r + 44);
      ctx.stroke();
    }
    const grad = ctx.createRadialGradient(-body.r * 0.35, -body.r * 0.4, body.r * 0.15, 0, 0, body.r);
    grad.addColorStop(0, shade(body.color, 70));
    grad.addColorStop(0.6, body.color);
    grad.addColorStop(1, shade(body.color, -45));
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (body.star) drawStarPath(ctx, 0, 0, body.r + 3, 5);
    else ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 40, 20, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (body.star) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      drawStarPath(ctx, -body.r * 0.25, -body.r * 0.3, body.r * 0.28, 4);
      ctx.fill();
    } else if (body.face) {
      // A simple cheerful face that spins with the ball.
      ctx.rotate(body.angle);
      ctx.fillStyle = '#2b2b2b';
      ctx.beginPath();
      ctx.arc(-body.r * 0.32, -body.r * 0.18, Math.max(2, body.r * 0.09), 0, Math.PI * 2);
      ctx.arc(body.r * 0.32, -body.r * 0.18, Math.max(2, body.r * 0.09), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2b2b2b';
      ctx.lineWidth = Math.max(2, body.r * 0.08);
      ctx.beginPath();
      ctx.arc(0, body.r * 0.1, body.r * 0.32, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (body.balloon) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(-body.r * 0.35, -body.r * 0.4, body.r * 0.22, body.r * 0.32, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Wheel spokes.
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 3;
      ctx.rotate(body.angle);
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * body.r * 0.8, Math.sin(a) * body.r * 0.8);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(0, 0, body.r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.rotate(body.angle);
    const hw = body.w / 2;
    const hh = body.h / 2;
    const grad = ctx.createLinearGradient(0, -hh, 0, hh);
    grad.addColorStop(0, shade(body.color, 45));
    grad.addColorStop(1, shade(body.color, -35));
    ctx.fillStyle = grad;
    roundRect(ctx, -hw, -hh, body.w, body.h, Math.min(6, hh));
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 40, 20, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (body.h <= 18) {
      // Plank grain.
      ctx.strokeStyle = 'rgba(90, 55, 20, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-hw + 6, 0);
      ctx.lineTo(hw - 6, 0);
      ctx.stroke();
      ctx.fillStyle = 'rgba(90, 55, 20, 0.55)';
      ctx.beginPath();
      ctx.arc(-hw + 8, 0, 2.5, 0, Math.PI * 2);
      ctx.arc(hw - 8, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Crate cross + nails.
      ctx.strokeStyle = 'rgba(90, 55, 20, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw + 4, -hh + 4);
      ctx.lineTo(hw - 4, hh - 4);
      ctx.moveTo(hw - 4, -hh + 4);
      ctx.lineTo(-hw + 4, hh - 4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(90, 55, 20, 0.5)';
      for (const [nx, ny] of [[-hw + 7, -hh + 7], [hw - 7, -hh + 7], [-hw + 7, hh - 7], [hw - 7, hh - 7]]) {
        ctx.beginPath();
        ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (body.pinned) {
    ctx.rotate(-body.angle);
    ctx.fillStyle = '#e2543e';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles.list) {
    const alpha = Math.max(0, 1 - p.age / p.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else if (p.kind === 'star') {
      ctx.translate(p.x, p.y);
      drawStarPath(ctx, 0, 0, p.size, 4);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - p.age / p.life * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px system-ui, sans-serif';
  for (const popup of particles.popups) {
    const alpha = Math.max(0, 1 - popup.age / popup.life);
    const rise = popup.age * 46;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.strokeText(popup.text, popup.x, popup.y - rise);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x, popup.y - rise);
  }
  ctx.restore();
}

export function render(game) {
  const { ctx } = game.renderer;
  const time = game.world.time;
  initClouds(game.renderer, game.rng);
  ctx.save();
  if (game.shake > 0.3) {
    ctx.translate((game.rng() - 0.5) * game.shake, (game.rng() - 0.5) * game.shake);
    game.shake *= 0.86;
  }
  drawSky(ctx, game, time);
  drawGoalZone(ctx, time);
  for (const spring of game.world.springs) drawSpring(ctx, spring);
  // Pinned platforms first, then the rest, so stacks read cleanly.
  const sorted = [...game.world.bodies].sort((a, b) => (a.pinned ? -1 : 0) - (b.pinned ? -1 : 0));
  for (const body of sorted) drawBody(ctx, body, time);
  drawParticles(ctx, game.particles);
  // Grab line + spawn ghost.
  if (game.grab) {
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 90, 160, 0.8)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(game.grab.body.x, game.grab.body.y);
    ctx.lineTo(game.grab.x, game.grab.y);
    ctx.stroke();
    ctx.restore();
  }
  if (game.ghost) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(game.ghost.x, game.ghost.y);
    if (game.ghost.kind === 'circle') {
      ctx.fillStyle = game.ghost.color;
      ctx.beginPath();
      ctx.arc(0, 0, game.ghost.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(game.ghost.angle || 0);
      ctx.fillStyle = game.ghost.color;
      ctx.fillRect(-game.ghost.w / 2, -game.ghost.h / 2, game.ghost.w, game.ghost.h);
    }
    ctx.restore();
  }
  ctx.restore();
}
