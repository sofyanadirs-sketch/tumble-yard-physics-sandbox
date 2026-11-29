// Tumble Yard — configuration: world size, materials, tools, challenges, tuning.
// One clear job: every number the rest of the game shares lives here.
export const WORLD = {
  width: 1280,
  height: 800,
  floorY: 740,
  wallLeft: 0,
  wallRight: 1280,
  gravity: 900,
  maxBodies: 140,
  stepDt: 1 / 60,
  substeps: 2,
  solverIterations: 2,
};

export const GOAL_ZONE = { x: 1115, y: 560, w: 145, h: 180, label: 'ZONA GOL' };
export const TOWER_LINE_Y = 430;

export const MATERIALS = {
  ball: { rest: 0.55, fric: 0.35, density: 1.0, colors: ['#ff5d5d', '#ffb020', '#3fa7ff', '#7ed957', '#c77dff'] },
  bouncy: { rest: 0.92, fric: 0.15, density: 0.8, colors: ['#ff4fd8', '#00e5c7', '#ffe14d'] },
  box: { rest: 0.15, fric: 0.7, density: 1.1, colors: ['#c98f4e', '#a9713a', '#d9a866'] },
  plank: { rest: 0.2, fric: 0.6, density: 0.9, colors: ['#e0a458', '#c98a3e'] },
  wheel: { rest: 0.45, fric: 0.08, density: 1.2, colors: ['#3a3f4a', '#565d6b'] },
  balloon: { rest: 0.4, fric: 0.2, density: 0.2, colors: ['#ff6b81', '#4fc3ff', '#ffd23f', '#9d6bff'] },
  star: { rest: 0.3, fric: 0.4, density: 0.9, colors: ['#ffd23f'] },
  metal: { rest: 0.25, fric: 0.4, density: 2.2, colors: ['#9aa7b5', '#7c8a99'] },
};

// Tools in toolbar order. `key` is the keyboard shortcut, `spawn` names what a
// click creates (null for tools that act on existing bodies instead).
export const TOOLS = [
  { id: 'grab', name: 'Pegang', key: '1', hint: 'Seret benda, lempar dengan flick. Klik bintang untuk memungutnya.' },
  { id: 'ball', name: 'Bola', key: '2', hint: 'Klik untuk menjatuhkan bola karet. Bola memantul dan menggelinding.' },
  { id: 'bouncy', name: 'Bola Super', key: '3', hint: 'Bola super kenyal — memantul sangat tinggi, hati-hati!' },
  { id: 'box', name: 'Kotak', key: '4', hint: 'Klik untuk menaruh kotak kayu. Tumpuk 5 balok di atas garis menara!' },
  { id: 'plank', name: 'Papan', key: '5', hint: 'Klik untuk papan panjang. Seret sambil tahan untuk memiringkan papan.' },
  { id: 'wheel', name: 'Roda', key: '6', hint: 'Roda menggelinding jauh dengan gesekan kecil. Cocok untuk gol!' },
  { id: 'balloon', name: 'Balon', key: '7', hint: 'Balon naik ke atas. Letuskan dengan benturan keras atau penghapus.' },
  { id: 'spring', name: 'Pegas', key: '8', hint: 'Klik dua benda untuk menghubungkannya dengan pegas.' },
  { id: 'star', name: 'Bintang', key: '9', hint: 'Taruh bintang di atas menara, lalu jatuhkan ke tanah untuk poin!' },
  { id: 'pin', name: 'Paku', key: '0', hint: 'Klik benda untuk memaku / melepas pakunya. Benda terpaku tidak jatuh.' },
  { id: 'eraser', name: 'Hapus', key: 'x', hint: 'Klik benda untuk menghapusnya. Balon langsung meletus.' },
];

export const CHALLENGES = [
  { id: 'stars', name: 'Jatuhkan Bintang', target: 3, points: 150, desc: 'Jatuhkan 3 bintang ke tanah' },
  { id: 'tower', name: 'Menara Tinggi', target: 5, points: 200, desc: 'Tumpuk 5 balok di atas garis kuning' },
  { id: 'balloons', name: 'Letuskan Balon', target: 5, points: 100, desc: 'Letuskan 5 balon' },
  { id: 'goal', name: 'Gol!', target: 1, points: 250, desc: 'Gulingkan bola ke Zona Gol' },
];

export const SCORE_POPUP_LIFE = 1.4;
export const COMBO_WINDOW = 2.5;
