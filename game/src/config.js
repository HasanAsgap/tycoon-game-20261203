// KEDAI SENJA — tuning numbers, layout and the seeded random generator.
// Every number the game balances on lives here so the economy can be
// retuned without touching game logic.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TOP_H = 72;
export const BOTTOM_H = 58;

// One day of play, in real seconds, and how the clock maps onto it.
export const DAY_SECONDS = 75;
export const DAY_START_HOUR = 6;
export const DAY_END_HOUR = 22;

export const START_MONEY = 500;
export const DAILY_RENT = 15; // base street rent; upkeep adds per building
export const RENT_PER_BUILDING = 4; // upkeep per open building, per day
export const GOAL_NET_WORTH = 10000;
export const MAX_DAYS = 30;
export const SELL_REFUND = 0.5;

// Reputation: starts at 3 stars, drifts 1..5 with happy / unhappy customers.
export const START_REP = 3;
export const REP_PER_STAR_PRICE = 0.08; // +8% price per star
export const REP_PER_STAR_SPAWN = 0.10; // +10% spawn rate per star
export const REP_HAPPY = 0.02;
export const REP_WALK_AWAY = -0.05;
export const REP_CRITIC_GOOD = 0.5;
export const REP_CRITIC_BAD = -0.5;

// Customer flow.
export const SPAWN_INTERVAL = 2.4; // seconds between spawns at rep 3, normal day
export const QUEUE_PATIENCE = 9; // seconds a customer waits before leaving
export const MAX_QUEUE_PER_BUILDING = 2;
export const WALK_SPEED = 55; // pixels per second on the road
export const SERVE_WALK_SPEED = 90;

// Staff wages, paid at day end.
export const COOK_WAGE = 6;
export const WAITER_WAGE = 4;
export const MAX_COOKS = 1;
export const MAX_WAITERS = 2;

// Upgrade: cost is ~1.5x base price per level step, speed +60%, price +25%.
export const UPGRADE_COST_MULT = 1.5;
export const UPGRADE_SPEED_MULT = 1.6;
export const UPGRADE_PRICE_MULT = 1.25;
export const MAX_LEVEL = 3;

// The street: two rows of six plots, a road below, a ticker at the bottom.
export const PLOT_COLS = 6;
export const PLOT_ROWS = 2;
export const PLOT_W = 195;
export const PLOT_H = 170;
export const PLOT_GAP_X = 14;
export const PLOT_GAP_Y = 38;
export const PLOT_X0 = 20;
export const PLOT_Y0 = 92;
export const ROAD_Y = 500;
export const ROAD_H = 236;

export function plotRect(index) {
  const col = index % PLOT_COLS;
  const row = Math.floor(index / PLOT_COLS);
  return {
    x: PLOT_X0 + col * (PLOT_W + PLOT_GAP_X),
    y: PLOT_Y0 + row * (PLOT_H + PLOT_GAP_Y),
    w: PLOT_W,
    h: PLOT_H,
  };
}

// Building types: distinct silhouette, colour, price, speed and appetite.
export const BUILDING_TYPES = {
  coffee: {
    key: 'coffee',
    name: 'Gerobak Kopi',
    short: 'Coffee Cart',
    sign: 'KOPI',
    want: 'coffee',
    cost: 80,
    price: 4,
    cogs: 1, // ingredient cost per cup served
    serveSeconds: 6,
    spots: 1,
    color: '#2e8b8b',
    awning: '#f4ead8',
    desc: 'Cheap cart, slow cups',
  },
  noodle: {
    key: 'noodle',
    name: 'Warung Mie',
    short: 'Noodle Stall',
    sign: 'MIE AYAM',
    want: 'noodle',
    cost: 200,
    price: 9,
    cogs: 2, // ingredient cost per bowl served
    serveSeconds: 7,
    spots: 2,
    color: '#c0392b',
    awning: '#f6d365',
    desc: 'Two bowls at once',
  },
  bakery: {
    key: 'bakery',
    name: 'Toko Roti',
    short: 'Bakery',
    sign: 'ROTI HANGAT',
    want: 'bread',
    cost: 500,
    price: 18,
    cogs: 4, // ingredient cost per loaf served
    serveSeconds: 9,
    spots: 3,
    color: '#d98e32',
    awning: '#8e6cc8',
    desc: 'Warm loaves, three ovens',
  },
  resto: {
    key: 'resto',
    name: 'Resto Senja',
    short: 'Evening Restaurant',
    sign: 'RESTO SENJA',
    want: 'dinner',
    cost: 1400,
    price: 45,
    cogs: 10, // ingredient cost per dinner served
    serveSeconds: 12,
    spots: 5,
    color: '#5b4a8a',
    awning: '#e8b64c',
    desc: 'Five tables, big dinners',
  },
};

export const BUILD_ORDER = ['coffee', 'noodle', 'bakery', 'resto'];

export const CRAVINGS = {
  coffee: { label: 'coffee', weight: 0.3 },
  noodle: { label: 'noodles', weight: 0.3 },
  bread: { label: 'bread', weight: 0.22 },
  dinner: { label: 'dinner', weight: 0.18 },
};

// Seeded generator (mulberry32): same seed, same spawn order and same
// day-condition rolls, so a run can be replayed exactly.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickWeighted(rng, entries) {
  let total = 0;
  for (const e of entries) total += e.weight;
  let roll = rng() * total;
  for (const e of entries) {
    roll -= e.weight;
    if (roll <= 0) return e.key;
  }
  return entries[entries.length - 1].key;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function money(n) {
  const v = Math.round(n);
  return '$' + v.toLocaleString('en-US');
}
