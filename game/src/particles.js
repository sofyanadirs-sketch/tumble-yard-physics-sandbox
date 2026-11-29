// Tumble Yard — particles and floating score text. One clear job: the visual
// feedback for impacts, pops, goals and challenge completions.
export function createParticles(rng) {
  return { list: [], popups: [], rng };
}

export function burst(particles, x, y, opts) {
  const count = opts.count || 14;
  const colors = opts.colors || ['#ffcf3f', '#ff8a5c', '#ffffff'];
  for (let i = 0; i < count; i += 1) {
    const angle = particles.rng() * Math.PI * 2;
    const speed = 60 + particles.rng() * (opts.speed || 220);
    particles.list.push({
      kind: opts.kind || 'dot',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.5 + particles.rng() * 0.6,
      age: 0,
      size: 3 + particles.rng() * (opts.size || 5),
      color: colors[Math.floor(particles.rng() * colors.length) % colors.length],
      rot: particles.rng() * Math.PI * 2,
      vr: (particles.rng() - 0.5) * 12,
      gravity: opts.gravity ?? 500,
    });
  }
}

export function confetti(particles, x, y) {
  burst(particles, x, y, {
    count: 60,
    kind: 'confetti',
    speed: 380,
    size: 7,
    colors: ['#ff5d5d', '#ffb020', '#3fa7ff', '#7ed957', '#c77dff', '#ffe14d'],
    gravity: 420,
  });
}

export function sparkle(particles, x, y) {
  burst(particles, x, y, {
    count: 18,
    kind: 'star',
    speed: 140,
    size: 6,
    colors: ['#ffd23f', '#fff3a0', '#ffffff'],
    gravity: 120,
  });
}

export function dust(particles, x, y) {
  burst(particles, x, y, {
    count: 8,
    kind: 'dot',
    speed: 90,
    size: 4,
    colors: ['#d8c49a', '#cbb37e', '#ffffff'],
    gravity: 60,
  });
}

export function addPopup(particles, x, y, text, color) {
  particles.popups.push({ x, y, text, color: color || '#1d7a2e', age: 0, life: 1.4 });
}

export function stepParticles(particles, dt) {
  for (const p of particles.list) {
    p.age += dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.99;
    p.rot += p.vr * dt;
  }
  particles.list = particles.list.filter((p) => p.age < p.life && p.y < 900);
  for (const popup of particles.popups) popup.age += dt;
  particles.popups = particles.popups.filter((popup) => popup.age < popup.life);
}
