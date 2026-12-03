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
export const SPAWN_INTERVAL = 2.85; // seconds between spawns at rep 3, normal day
// Bustling street (fix round 6): a fuller street draws more walkers.
// Each occupied plot beyond the 6th grants +3% customer spawn rate
// (cap +18% at 12 plots), so expanding beats pure vertical stacking.
export const COVERAGE_FREE_PLOTS = 6;
export const COVERAGE_PER_PLOT = 0.03;
export const COVERAGE_MAX_BONUS = 0.18;
export const QUEUE_PATIENCE = 9; // seconds a customer waits before leaving
export const MAX_QUEUE_PER_BUILDING = 2;
export const WALK_SPEED = 55; // pixels per second on the road
export const SERVE_WALK_SPEED = 90;

// Staff wages, paid at day end.
export const COOK_WAGE = 6;
export const WAITER_WAGE = 4;
export const MAX_COOKS = 1;
export const MAX_WAITERS = 2;

// Price tiers: the per-stall pricing lever. Budget undercuts (-20%) and
// customers tolerate queues better; Premium charges +25% but customers
// are pickier (shorter patience, a bigger reputation hit when they walk
// away). Normal is the round-2 behaviour and the default.
export const PRICE_TIERS = {
  budget: { key: 'budget', label: 'Budget', mult: 0.8, patienceMult: 1.5, label2: '−20% price · patient queues' },
  normal: { key: 'normal', label: 'Normal', mult: 1, patienceMult: 1, label2: 'standard price' },
  premium: { key: 'premium', label: 'Premium', mult: 1.25, patienceMult: 0.65, label2: '+25% price · picky customers' },
};
export const PRICE_TIER_ORDER = ['budget', 'normal', 'premium'];
export const PREMIUM_WALK_REP_EXTRA = -0.03; // extra rep hit when a premium queuer walks away

// Plot adjacency: neighbours in the same row unlock a rush synergy.
// Kopi next to Warung Mie is the Morning Combo (+15% sale price in the
// morning rush); Toko Roti next to Resto Senja is the Evening Pair (+15%
// in the evening rush). Placement — not just what you build — matters.
export const SYNERGY_BONUS = 1.15;
export const SYNERGY_CENTER_BONUS = 1.2; // synergy pays +20% when the pair sits on a centre plot
export const SYNERGY_PAIRS = [
  { a: 'coffee', b: 'noodle', rush: 'morning', name: 'Morning Combo' },
  { a: 'bakery', b: 'resto', rush: 'evening', name: 'Evening Pair' },
];

// Daily ingredient market (fix round 4): each dawn one ingredient is
// scarce (COGS x1.5) and one is plentiful (COGS x0.7), so a stall's
// margin moves day to day and the price tier has to move with it.
// Never both on the same type, never all four scarce, never on a
// Critic day (the VIP's day keeps standard prices).
export const MARKET_SCARCE_MULT = 1.5;
export const MARKET_PLENTIFUL_MULT = 0.7;
export const MARKET_WANTS = ['coffee', 'noodle', 'bread', 'dinner'];
export const MARKET_LABELS = {
  coffee: 'Coffee',
  noodle: 'Noodles',
  bread: 'Bread',
  dinner: 'Dinner',
};

// Short ingredient names for the HUD market pills (fix round 6): the
// pill reads "Kopi +50%" at a glance, not just an icon and a number.
export const MARKET_SHORT = {
  coffee: 'Kopi',
  noodle: 'Mie',
  bread: 'Roti',
  dinner: 'Resto',
};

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

// Plot traits (fix round 5: where you build is a decision, not just
// what you build). Every plot has a fixed street trait by index, so
// the 12 plots are no longer interchangeable:
//  - corner plots (leftmost column: plots 0 and 6) sit by the street
//    entrance: +20% foot traffic, but +$3/day rent when built.
//  - centre plots (columns 2-3: plots 2, 3, 8, 9) boost adjacency
//    synergy: a pair on a centre plot pays +20% instead of +15%.
//  - shaded plots (column 4: plots 4 and 10) are covered stalls: they
//    ignore the Rain traffic penalty entirely.
//  - plain plots (columns 1 and 5: plots 1, 5, 7, 11) have no trait.
export const PLOT_TRAITS = {
  corner: { key: 'corner', label: 'CORNER', desc: '+20% foot traffic · +$3/day rent', trafficBonus: 0.2, rentExtra: 3 },
  center: { key: 'center', label: 'CENTRE', desc: 'synergy pays +20% here', trafficBonus: 0, rentExtra: 0 },
  shaded: { key: 'shaded', label: 'SHADED', desc: 'no Rain penalty', trafficBonus: 0, rentExtra: 0 },
  plain: { key: 'plain', label: '', desc: '', trafficBonus: 0, rentExtra: 0 },
};

export function plotTrait(index) {
  const col = index % PLOT_COLS;
  if (col === 0) return PLOT_TRAITS.corner;
  if (col === 2 || col === 3) return PLOT_TRAITS.center;
  if (col === 4) return PLOT_TRAITS.shaded;
  return PLOT_TRAITS.plain;
}

// Foot-traffic multiplier a building on this plot enjoys: corner plots
// draw 20% more walkers; a shaded plot on a Rain day draws 1/0.6x the
// traffic of an uncovered one (it simply ignores the -40% Rain penalty).
export function plotTrafficMult(state, index) {
  const trait = plotTrait(index);
  let mult = 1 + trait.trafficBonus;
  if (trait.key === 'shaded' && state.condition === 'rain') mult /= 0.6;
  return mult;
}

// Cart relocation (fix round 5: kaki lima mobility). Gerobak Kopi and
// Warung Mie are street carts: they may move once per day to any empty
// plot for $10, keeping level, staff and tier.
export const RELOCATE_COST = 10;
export const RELOCATABLE_TYPES = ['coffee', 'noodle'];

// Building types: distinct silhouette, colour, price, speed and appetite.
export const BUILDING_TYPES = {
  coffee: {
    key: 'coffee',
    name: 'Gerobak Kopi',
    short: 'Coffee Cart',
    sign: 'GEROBAK KOPI',
    want: 'coffee',
    cost: 80,
    price: 4,
    cogs: 1.25, // ingredient cost per cup served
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
    sign: 'WARUNG MIE',
    want: 'noodle',
    cost: 200,
    price: 9,
    cogs: 2.25, // ingredient cost per bowl served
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
    sign: 'TOKO ROTI',
    want: 'bread',
    cost: 500,
    price: 18,
    cogs: 5, // ingredient cost per loaf served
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
    cogs: 12, // ingredient cost per dinner served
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

// Time-of-day demand: the day runs 06:00–22:00, so timeOfDay 0..1 maps
// onto 16 hours. Morning (06:00–10:00, t < 0.25) is a coffee-and-bread
// rush; evening (17:00–22:00, t >= 0.6875) is a noodle-and-dinner rush;
// midday is even. The multipliers shape the craving MIX (spawn rate is
// untouched), so a street with only one food type wastes half its day
// while a balanced street sells into every rush.
export const RUSH = {
  morning: {
    until: 0.25,
    label: 'MORNING COFFEE RUSH',
    weights: { coffee: 1.6, bread: 1.6, noodle: 0.7, dinner: 0.7 },
  },
  midday: {
    until: 0.6875,
    label: '',
    weights: { coffee: 1, bread: 1, noodle: 1, dinner: 1 },
  },
  evening: {
    until: 1.01,
    label: 'EVENING DINNER RUSH',
    weights: { coffee: 0.8, bread: 0.8, noodle: 1.6, dinner: 1.6 },
  },
};

export function rushFor(timeOfDay) {
  if (timeOfDay < RUSH.morning.until) return { key: 'morning', ...RUSH.morning };
  if (timeOfDay < RUSH.midday.until) return { key: 'midday', ...RUSH.midday };
  return { key: 'evening', ...RUSH.evening };
}

// One craving's effective weight right now: base weight times the rush.
export function cravingWeight(want, timeOfDay) {
  return CRAVINGS[want].weight * rushFor(timeOfDay).weights[want];
}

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
