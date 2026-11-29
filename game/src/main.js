// Tumble Yard — game orchestration. One clear job: own the game state, run the
// fixed-step loop, wire the toolbar / sliders / challenge panel, apply score
// events, and stage the scripted ?shot= scenes for screenshots.
import { CHALLENGES, COMBO_WINDOW, TOOLS, WORLD } from './config.js';
import { makeRng } from './random.js';
import { createWorld, stepWorld } from './physics.js';
import { addPopup, createParticles, stepParticles } from './particles.js';
import { createAudio, playBoing, playChime, playFanfare, playPop, playThud } from './audio.js';
import { attachInput } from './input.js';
import { createRenderer, render } from './render.js';
import { checkChallenges, clearWorld, createChallenges, handleImpact, loadPreset } from './world.js';
import { stageShot } from './shots.js';

function $(id) {
  return document.getElementById(id);
}

function loadBest() {
  try {
    return Number(window.localStorage.getItem('tumble-yard-best') || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem('tumble-yard-best', String(score));
  } catch {
    // Private mode or blocked storage: best score just lives for the session.
  }
}

export function createGame(canvas) {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 7);
  const game = {
    canvas,
    renderer: createRenderer(canvas),
    world: createWorld(),
    particles: createParticles(makeRng(seed + 101)),
    rng: makeRng(seed),
    audio: createAudio(),
    challenges: createChallenges(),
    tool: 'grab',
    tools: TOOLS,
    score: 0,
    best: loadBest(),
    combo: 1,
    comboTimer: 0,
    lastScoreAt: -100,
    paused: false,
    muted: false,
    shake: 0,
    grab: null,
    ghost: null,
    springFirst: null,
    pendingScores: [],
    shotMode: false,
    shotBanner: '',
    presetName: 'starter',
    timeScale: 1,
    pointerVel: null,
    lastSpawn: null,
    seed,
  };
  game.world.gravityScale = 1;
  game.world.wind = 0;
  return game;
}

function applyScore(game, score, silent) {
  const now = game.world.time;
  if (now - game.lastScoreAt < COMBO_WINDOW) game.combo = Math.min(5, game.combo + 1);
  else game.combo = 1;
  game.lastScoreAt = now;
  game.comboTimer = COMBO_WINDOW;
  const gained = score.points * game.combo;
  game.score += gained;
  if (game.score > game.best) {
    game.best = game.score;
    saveBest(game.best);
  }
  const text = gained !== score.points ? `${score.text} x${game.combo}` : score.text;
  addPopup(game.particles, score.x, score.y, text, score.banner ? '#b35400' : '#1d7a2e');
  if (score.banner) game.banner = { text: score.text, until: now + 3 };
  if (silent) return;
  if (score.sound === 'chime') playChime(game.audio);
  else if (score.sound === 'fanfare') playFanfare(game.audio);
  else if (score.sound === 'pop') playPop(game.audio);
  else if (score.sound === 'boing') playBoing(game.audio);
}

function onImpact(game, event, silent) {
  handleImpact(game, event);
  if (!silent && event.speed > 220) playThud(game.audio, event.speed);
}

function buildToolbar(game) {
  const bar = $('toolbar');
  bar.innerHTML = '';
  for (const tool of TOOLS) {
    const button = document.createElement('button');
    button.className = 'tool';
    button.dataset.tool = tool.id;
    button.innerHTML = `<span class="tool-key">${tool.key.toUpperCase()}</span><span class="tool-name">${tool.name}</span>`;
    button.title = tool.hint;
    button.addEventListener('click', () => game.setTool(tool.id));
    bar.appendChild(button);
  }
}

function buildPresets(game) {
  const bar = $('presets');
  bar.innerHTML = '';
  const presets = [
    ['tower', 'Menara'],
    ['domino', 'Domino'],
    ['bridge', 'Jembatan'],
    ['catapult', 'Katapel'],
    ['starter', 'Awal'],
  ];
  for (const [id, name] of presets) {
    const button = document.createElement('button');
    button.className = 'preset';
    button.textContent = name;
    button.addEventListener('click', () => {
      loadPreset(game, id);
      game.banner = { text: `Adegan ${name} siap — jatuhkan!`, until: game.world.time + 2.5 };
    });
    bar.appendChild(button);
  }
}

function updateHud(game) {
  $('score').textContent = game.score.toLocaleString('id-ID');
  $('best').textContent = game.best.toLocaleString('id-ID');
  $('combo').textContent = game.combo > 1 ? `x${game.combo} KOMBO!` : '';
  $('objects').textContent = String(game.world.bodies.length);
  const list = $('challenges');
  list.innerHTML = '';
  for (const def of CHALLENGES) {
    const state = game.challenges[def.id];
    const row = document.createElement('div');
    row.className = `challenge${state.progress >= def.target ? ' done' : ''}`;
    const mark = state.progress >= def.target ? '✓' : '○';
    row.innerHTML =
      `<span class="challenge-mark">${mark}</span>` +
      `<span class="challenge-body"><b>${def.name}</b><i>${def.desc}</i></span>` +
      `<span class="challenge-count">${state.progress}/${def.target}</span>`;
    list.appendChild(row);
  }
  const tool = TOOLS.find((t) => t.id === game.tool);
  $('hint').textContent = tool ? tool.hint : '';
  for (const button of document.querySelectorAll('.tool')) {
    button.classList.toggle('active', button.dataset.tool === game.tool);
  }
  $('pause-btn').textContent = game.paused ? '▶ Lanjut' : '⏸ Jeda';
  $('mute-btn').textContent = game.muted ? '🔇 Suara Mati' : '🔊 Suara Nyala';
}

function drawBanner(game) {
  const { ctx } = game.renderer;
  if (!game.banner || game.world.time > game.banner.until) return;
  const text = game.banner.text;
  ctx.save();
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 56;
  const x = (WORLD.width - w) / 2;
  const y = 96;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.strokeStyle = '#ffb020';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 58, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#b35400';
  ctx.fillText(text, WORLD.width / 2, y + 39);
  ctx.restore();
}

export function startGame() {
  const canvas = $('game-canvas');
  const game = createGame(canvas);
  game.applyScore = (score, silent) => applyScore(game, score, silent);
  game.onImpact = (event, silent) => onImpact(game, event, silent);
  game.setTool = (id) => {
    game.tool = id;
    game.springFirst = null;
    game.ghost = null;
    updateHud(game);
  };
  game.togglePause = () => {
    game.paused = !game.paused;
    updateHud(game);
  };
  game.toggleMute = () => {
    game.muted = !game.muted;
    game.audio.muted = game.muted;
    updateHud(game);
  };
  game.resetScene = () => {
    loadPreset(game, game.presetName);
  };
  game.clearScene = () => {
    clearWorld(game);
  };

  buildToolbar(game);
  buildPresets(game);
  attachInput(game);

  $('pause-btn').addEventListener('click', () => game.togglePause());
  $('reset-btn').addEventListener('click', () => game.resetScene());
  $('clear-btn').addEventListener('click', () => game.clearScene());
  $('mute-btn').addEventListener('click', () => game.toggleMute());
  $('help-btn').addEventListener('click', () => {
    $('help-card').classList.toggle('open');
  });
  $('gravity').addEventListener('input', (event) => {
    game.world.gravityScale = Number(event.target.value);
    $('gravity-val').textContent = `${game.world.gravityScale.toFixed(1)}x`;
  });
  $('wind').addEventListener('input', (event) => {
    game.world.wind = Number(event.target.value);
    $('wind-val').textContent = game.world.wind === 0 ? 'tenang' : game.world.wind > 0 ? `→ ${game.world.wind}` : `← ${-game.world.wind}`;
  });
  $('speed').addEventListener('input', (event) => {
    game.timeScale = Number(event.target.value);
    $('speed-val').textContent = `${game.timeScale.toFixed(1)}x`;
  });

  // Fit the canvas backing store to its displayed size once.
  function fitCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = game.renderer.ctx;
    ctx.setTransform((canvas.width / WORLD.width) * 1, 0, 0, (canvas.height / WORLD.height) * 1, 0, 0);
  }
  window.addEventListener('resize', fitCanvas);

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    fitCanvas();
    loadPreset(game, 'starter');
    game.shotBanner = stageShot(game, shot);
    if (game.shotBanner) game.banner = { text: game.shotBanner, until: 1e9 };
    // A shot frame stands on its own: its best is its own score, never a
    // best left in this browser's storage by an earlier play session.
    game.best = game.score;
    render(game);
    drawBanner(game);
    updateHud(game);
    window.__ready = true;
    window.__game = game;
    return game;
  }

  loadPreset(game, 'starter');
  fitCanvas();
  updateHud(game);
  window.__game = game;

  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(100, now - last);
    last = now;
    if (!game.paused) {
      accumulator += (elapsed / 1000) * game.timeScale;
      const events = [];
      while (accumulator >= WORLD.stepDt) {
        accumulator -= WORLD.stepDt;
        const dt = WORLD.stepDt / WORLD.substeps;
        for (let s = 0; s < WORLD.substeps; s += 1) stepWorld(game.world, dt, events, game.grab);
        for (const score of checkChallenges(game)) applyScore(game, score, false);
        for (const score of game.pendingScores.splice(0)) applyScore(game, score, false);
        for (const event of events.splice(0)) onImpact(game, event, false);
        stepParticles(game.particles, WORLD.stepDt);
      }
      if (game.comboTimer > 0) {
        game.comboTimer -= elapsed / 1000;
        if (game.comboTimer <= 0) game.combo = 1;
      }
    }
    render(game);
    drawBanner(game);
    updateHud(game);
    if (!window.__ready) window.__ready = true;
  }
  requestAnimationFrame(frame);
  return game;
}

document.addEventListener('DOMContentLoaded', () => {
  startGame();
});
