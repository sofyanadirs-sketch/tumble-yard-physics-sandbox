// Tumble Yard — scripted screenshot scenes behind ?shot=...&seed=....
// Each scene plays the real rules forward from a fresh preset for a fixed
// number of steps, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { WORLD } from './config.js';
import { loadPreset } from './world.js';
import { stepWorld } from './physics.js';
import { checkChallenges } from './world.js';
import { confetti, stepParticles } from './particles.js';

// Seconds of simulation each scene runs before its frame is taken.
const SCENES = {
  start: { preset: 'tower', seconds: 1.1 },
  play: { preset: 'domino', seconds: 4.2 },
  play2: { preset: 'catapult', seconds: 2.2 },
  end: { preset: 'bridge', seconds: 3.4 },
};

/**
 * Set the game to the named scene and freeze it mid-action. Returns the
 * banner text to show over the frozen frame ('' when none).
 */
export function stageShot(game, name) {
  const scene = SCENES[name] || SCENES.start;
  loadPreset(game, scene.preset);
  const steps = Math.round(scene.seconds / WORLD.stepDt);
  const events = [];
  for (let i = 0; i < steps; i += 1) {
    const dt = WORLD.stepDt / WORLD.substeps;
    for (let s = 0; s < WORLD.substeps; s += 1) stepWorld(game.world, dt, events, null);
    // Score events still apply (stars landing, goals) so the frame shows
    // real results, but sounds stay off in shot mode.
    const scores = checkChallenges(game);
    for (const score of scores) game.applyScore(score, true);
    for (const event of events.splice(0)) game.onImpact(event, true);
    stepParticles(game.particles, WORLD.stepDt);
  }
  game.paused = true;
  game.shotMode = true;
  if (name === 'end') {
    // A celebration frame: confetti over a finished bridge scene.
    confetti(game.particles, 640, 300);
    confetti(game.particles, 320, 200);
    confetti(game.particles, 960, 200);
    stepParticles(game.particles, 0.35);
    return 'TANTANGAN SELESAI!';
  }
  if (name === 'start') return '';
  return '';
}
