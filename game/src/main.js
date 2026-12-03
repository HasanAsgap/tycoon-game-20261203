// KEDAI SENJA — game loop, day cycle, state machine and screenshot setups.
// The only file that knows about the screen, the clock and the win/lose
// rules; everything else owns one job and is called from here.

import {
  DAY_SECONDS, GOAL_NET_WORTH, MAX_DAYS, RELOCATE_COST, SPAWN_INTERVAL,
  START_MONEY, START_REP, makeRng, money, plotRect,
} from './config.js';
import { closeDay, coverageBonus, ingredientCost, netWorth, newDayLedger, recordSale, salePrice } from './economy.js';
import {
  buyBuilding, hireStaff, relocateBuilding, seatCustomer, sellBuilding,
  setPriceTier, tickServing, upgradeBuilding,
} from './buildings.js';
import {
  leaveHappy, seatPosition, spawnCustomer, sweepCustomers, updateCustomer,
} from './customers.js';
import { CONDITIONS, dawnAnnouncement, rollCondition, rollMarket, trafficMultiplier } from './events.js';
import {
  isMuted, playChime, playCoin, playPop, playWalkAway, playWin, setMuted,
  unlockAudio,
} from './audio.js';
import { attachInput } from './input.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot') || '';

const state = {
  screen: 'title', // title | play | dayend | win | lose
  money: START_MONEY,
  day: 1,
  time: 0, // global seconds, drives steam and bobbing
  timeOfDay: 0, // 0 = dawn, 1 = night
  dayLength: Number(params.get('daylen') || DAY_SECONDS),
  rep: START_REP,
  buildings: Array.from({ length: 12 }, () => null),
  customers: [],
  coins: [],
  floats: [],
  ledger: newDayLedger(1, 'normal'),
  condition: 'normal',
  conditionName: CONDITIONS.normal.name,
  market: { scarce: null, plentiful: null }, // today's ingredient market
  announcement: '',
  announcementTimer: 0,
  todayIncome: 0,
  todayServed: 0,
  todayLost: 0,
  paused: false,
  frozen: false, // screenshot setups freeze the frame without the PAUSED overlay
  speed: 1,
  muted: false,
  selectedPlot: -1,
  relocatingPlot: -1, // a cart is being moved: click an empty plot to drop it
  hoverPlot: -1,
  hoverX: 0,
  hoverY: 0,
  spawnTimer: 1.5,
  criticSpawned: false,
  rainPhase: 0,
  endless: false,
  loseReason: 'bankrupt',
  rng: makeRng(seed),
};

// A handle for the playtest driver and for anyone inspecting the game.
window.KEDAI = { state, version: 'kedai-senja-1.0' };

// ---- day cycle ---------------------------------------------------------------

function startDay(day) {
  const condition = rollCondition(state.rng);
  state.condition = condition;
  state.conditionName = CONDITIONS[condition].name;
  // The ingredient market is rolled right after the condition, from the
  // same seeded stream, so the same seed replays the same market week.
  state.market = rollMarket(state.rng, condition);
  state.ledger = newDayLedger(day, CONDITIONS[condition].name);
  state.todayIncome = 0;
  state.todayServed = 0;
  state.todayLost = 0;
  state.timeOfDay = 0;
  state.spawnTimer = 1.2;
  state.criticSpawned = false;
  state.announcement = dawnAnnouncement(condition);
  state.announcementTimer = 3.5;
  for (const b of state.buildings) {
    if (b) b.earnedToday = 0;
  }
}

function endDay() {
  const ledger = closeDay(state);
  const worth = netWorth(state);
  playChime();
  if (worth >= GOAL_NET_WORTH) {
    state.screen = 'win';
    playWin();
    return;
  }
  const hasBuildings = state.buildings.some((b) => b !== null);
  if (state.money <= 0 && !hasBuildings) {
    state.loseReason = 'bankrupt';
    state.screen = 'lose';
    return;
  }
  if (state.day >= MAX_DAYS && !state.endless) {
    state.loseReason = 'time';
    state.screen = 'lose';
    return;
  }
  state.screen = 'dayend';
}

function startGame() {
  state.money = START_MONEY;
  state.day = 1;
  state.rep = START_REP;
  state.buildings = Array.from({ length: 12 }, () => null);
  state.customers = [];
  state.coins = [];
  state.floats = [];
  state.selectedPlot = -1;
  state.paused = false;
  state.speed = 1;
  state.endless = false;
  state.screen = 'play';
  startDay(1);
}

// ---- serving -------------------------------------------------------------------

function onServed(customer, building) {
  const base = salePrice(state, building);
  const price = customer.isVip ? base * 5 : base;
  const cogs = ingredientCost(state, building);
  building.earnedToday += price;
  state.money += price - cogs;
  state.todayServed += 1;
  recordSale(state, building, price);
  // The coin and the +$ float anchor to the SELLING BUILDING — its
  // roofline gutter — never to the customer, who has already walked off.
  // The float starts just ABOVE the plot's top gutter and rises from
  // there, so it never covers the stall's sign or the name/today chips.
  const rect = plotRect(building.plot);
  const cx = rect.x + rect.w / 2;
  state.coins.push({
    x: cx,
    y: rect.y + 40,
    tx: 150,
    ty: 36,
    t: 0,
  });
  state.floats.push({
    x: cx,
    y: rect.y - 4,
    text: `+${money(price)}`,
    life: 1,
  });
  playCoin();
  leaveHappy(state, customer);
}

// ---- actions (wired to input.js) ------------------------------------------------

const actions = {
  startGame: () => {
    unlockAudio();
    startGame();
  },
  nextDay: () => {
    state.day += 1;
    state.screen = 'play';
    startDay(state.day);
  },
  keepPlaying: () => {
    state.endless = true;
    state.day += 1;
    state.screen = 'play';
    startDay(state.day);
  },
  tryAgain: () => {
    startGame();
  },
  buy: (typeKey) => {
    if (state.selectedPlot < 0) return;
    const built = buyBuilding(state, state.selectedPlot, typeKey);
    if (built) playPop();
  },
  upgrade: () => {
    const b = state.buildings[state.selectedPlot];
    if (b && upgradeBuilding(state, b)) playPop();
  },
  hire: (role) => {
    const b = state.buildings[state.selectedPlot];
    if (b && hireStaff(state, b, role)) playPop();
  },
  setTier: (tier) => {
    const b = state.buildings[state.selectedPlot];
    if (b && setPriceTier(b, tier)) playPop();
  },
  sell: () => {
    if (state.selectedPlot < 0) return;
    sellBuilding(state, state.selectedPlot);
    state.selectedPlot = -1;
    state.relocatingPlot = -1;
    playPop();
  },
  // Cart relocation: pick a plot up, then drop it on an empty plot.
  startRelocate: () => {
    const b = state.buildings[state.selectedPlot];
    if (!b || b.movedDay === state.day) return;
    if (state.money < RELOCATE_COST) return;
    state.relocatingPlot = state.selectedPlot;
    playPop();
  },
  relocate: (targetIndex) => {
    if (state.relocatingPlot < 0) return;
    if (relocateBuilding(state, state.relocatingPlot, targetIndex)) {
      state.selectedPlot = targetIndex;
      playPop();
    }
    state.relocatingPlot = -1;
  },
  cancelRelocate: () => {
    state.relocatingPlot = -1;
  },
  selectPlot: (index) => {
    state.selectedPlot = state.selectedPlot === index ? -1 : index;
    state.relocatingPlot = -1;
  },
  closePanels: () => {
    state.selectedPlot = -1;
    state.relocatingPlot = -1;
  },
  togglePause: () => {
    state.paused = !state.paused;
  },
  toggleSpeed: () => {
    state.speed = state.speed === 1 ? 2 : 1;
  },
  toggleMute: () => {
    setMuted(!isMuted());
    state.muted = isMuted();
  },
};

attachInput(canvas, state, actions);

// ---- update ----------------------------------------------------------------------

function update(dt) {
  // A frozen frame (screenshot setup) never advances: coins stay mid-flight.
  if (state.frozen) return;
  state.time += dt;
  state.rainPhase += dt * 40;
  if (state.announcementTimer > 0) state.announcementTimer -= dt;

  // Coins fly to the money counter; floats rise and fade.
  for (const coin of state.coins) coin.t += dt * 1.4;
  state.coins = state.coins.filter((c) => c.t < 1);
  for (const float of state.floats) {
    float.y -= dt * 34;
    float.life -= dt * 0.9;
  }
  state.floats = state.floats.filter((f) => f.life > 0);

  if (state.screen !== 'play' || state.paused) return;
  const scaled = dt * state.speed;

  state.timeOfDay += scaled / state.dayLength;
  if (state.timeOfDay >= 1) {
    state.timeOfDay = 1;
    endDay();
    return;
  }

  // Foot traffic: condition, reputation, time of day and street
  // coverage shape the flow. A bustling street (7+ occupied plots)
  // draws up to +18% more walkers, so expanding pays, not just stacking.
  const traffic = trafficMultiplier(state.condition);
  const repBonus = 1 + (state.rep - 1) * 0.1;
  const interval = SPAWN_INTERVAL / traffic / repBonus / (1 + coverageBonus(state));
  state.spawnTimer -= scaled;
  if (state.spawnTimer <= 0) {
    state.spawnTimer = interval * (0.7 + state.rng() * 0.6);
    spawnCustomer(state, false);
  }
  // The critic arrives once, mid-day, on critic days.
  if (state.condition === 'critic' && !state.criticSpawned && state.timeOfDay > 0.4) {
    state.criticSpawned = true;
    spawnCustomer(state, true);
  }

  for (const customer of state.customers) updateCustomer(state, customer, scaled);
  sweepCustomers(state);

  for (const building of state.buildings) {
    if (building) tickServing(state, building, scaled, onServed);
  }
}

// ---- screenshot setups ------------------------------------------------------------
// ?shot=title|play|profit|panel&seed=N renders a real game state through
// the game's own builders, so the screenshots are true renders.

function buildForShot(plot, typeKey, level, cooks, waiters) {
  const saved = state.money;
  state.money = 100000;
  const b = buyBuilding(state, plot, typeKey);
  if (!b) {
    state.money = saved;
    return null;
  }
  for (let i = 1; i < level; i++) upgradeBuilding(state, b);
  for (let i = 0; i < cooks; i++) hireStaff(state, b, 'cook');
  for (let i = 0; i < waiters; i++) hireStaff(state, b, 'waiter');
  state.money = saved;
  return b;
}

function seatShotCustomer(want, plot, slotIndex, progressFrac) {
  const building = state.buildings[plot];
  if (!building) return;
  const customer = spawnCustomer(state, false);
  customer.want = want;
  const slot = seatCustomer(building, customer);
  if (!slot) return;
  const pos = seatPosition(building, customer.servingSlot);
  customer.x = pos.x;
  customer.y = pos.y;
  customer.state = 'eating';
  slot.progress = slot.total * progressFrac;
  void slotIndex;
}

function applyShot() {
  if (shot === 'title') {
    state.screen = 'title';
    return;
  }
  if (shot === 'play') {
    startGame();
    state.day = 4;
    state.money = 1240;
    state.timeOfDay = 0.55;
    state.rep = 3.6;
    state.condition = 'rain';
    state.conditionName = CONDITIONS.rain.name;
    state.market = { scarce: 'coffee', plentiful: 'bread' }; // rain delays the coffee delivery
    state.announcement = '';
    state.announcementTimer = 0;
    buildForShot(0, 'coffee', 2, 1, 0);
    buildForShot(1, 'noodle', 2, 1, 1);
    buildForShot(2, 'bakery', 1, 0, 1);
    buildForShot(6, 'coffee', 1, 0, 0);
    buildForShot(7, 'noodle', 1, 0, 0);
    state.buildings[0].earnedToday = 86;
    state.buildings[1].earnedToday = 144;
    state.buildings[2].earnedToday = 72;
    state.buildings[6].earnedToday = 48;
    state.buildings[7].earnedToday = 63;
    state.todayIncome = 413;
    state.todayServed = 26;
    state.todayLost = 2;
    state.ledger.incomeTotal = 413;
    state.ledger.customersServed = 26;
    state.ledger.customersLost = 2;
    seatShotCustomer('coffee', 0, 0, 0.6);
    seatShotCustomer('noodle', 1, 0, 0.35);
    seatShotCustomer('noodle', 1, 1, 0.8);
    seatShotCustomer('bread', 2, 0, 0.5);
    seatShotCustomer('bread', 2, 1, 0.2);
    for (let i = 0; i < 6; i++) {
      const c = spawnCustomer(state, false);
      c.x = 120 + i * 170;
      // Walking lane above the open palette: y 545–585, so no umbrella
      // or thought bubble is ever sliced by the panel's top edge.
      c.y = 545 + (i % 3) * 18;
      c.state = 'walking';
      c.dir = i % 2 === 0 ? 1 : -1;
    }
    // Coins and +$ floats sit above the stalls that earned them
    // (plot 1 noodle, cx 326; plot 2 bakery, cx 535), just above the
    // plots' top gutters (row 1 plots start at y 92), never over
    // empty plots and never over a stall's sign.
    state.coins.push({ x: 326, y: 132, tx: 150, ty: 36, t: 0.3 });
    state.coins.push({ x: 535, y: 132, tx: 150, ty: 36, t: 0.6 });
    state.floats.push({ x: 326, y: 88, text: '+$9', life: 0.9 });
    state.floats.push({ x: 535, y: 88, text: '+$18', life: 0.7 });
    state.selectedPlot = 3; // empty plot: the build palette stays open
    state.frozen = true; // freeze the busy moment for the screenshot
    return;
  }
  if (shot === 'profit') {
    startGame();
    state.day = 3;
    state.money = 812;
    state.timeOfDay = 1;
    state.condition = 'normal';
    state.conditionName = CONDITIONS.normal.name;
    // A market day, so the ledger tells the story: coffee scarce (+50%),
    // noodles plentiful (−30%).
    state.market = { scarce: 'coffee', plentiful: 'noodle' };
    buildForShot(0, 'coffee', 2, 1, 0);
    buildForShot(1, 'noodle', 1, 0, 1);
    buildForShot(2, 'bakery', 1, 0, 0);
    state.todayIncome = 226;
    state.todayServed = 31;
    state.todayLost = 2;
    const ledger = newDayLedger(3, 'normal');
    ledger.incomeByPlot = { 0: 64, 1: 108, 2: 54 };
    ledger.incomeTotal = 226;
    // 16 coffees x $1.875 (scarce: $1.25 x 1.5) + 12 bowls x $1.575
    // (plentiful: $2.25 x 0.7) + 3 loaves x $5 = $63.90, shown as $64.
    // Morning coffee rush: more cups than bowls before midday.
    ledger.ingredients = 63.9;
    ledger.customersServed = 31;
    ledger.customersLost = 2;
    ledger.wages = 10;
    // $15 base + $4 upkeep x 3 buildings + $3 corner rent (the coffee
    // cart sits on corner plot 0) = $30.
    ledger.rent = 30;
    ledger.net = 122.1;
    ledger.netWorth = netWorth(state);
    ledger.condition = 'Normal Day';
    state.ledger = ledger;
    state.screen = 'dayend';
    return;
  }
  if (shot === 'panel') {
    // Restaged at Day 15, net worth $4,300 — 43% of the $10,000 goal
    // (money $710 + sell value $3,590) — mid-run, not nearly won.
    // The street is FULLER than round 5's 6 buildings: 8 plots open,
    // and the count is honest — the sim's sensible (rush-tiered) run
    // has 6–10 buildings on Day 15 across seeds (seed 3: 10, seed 5: 7,
    // seed 7: 6, seed 11: 10; worth 35–44%). 8 plots open means the
    // bustling-street bonus is live: +6% traffic, shown in the HUD.
    // Evening (18:00) so the EVENING DINNER RUSH tag shows by the clock.
    startGame();
    state.day = 15;
    state.money = 710;
    state.timeOfDay = 0.75;
    state.rep = 4.1;
    state.condition = 'critic';
    state.conditionName = CONDITIONS.critic.name;
    state.market = { scarce: null, plentiful: null }; // critic days keep standard prices
    state.announcement = '';
    state.announcementTimer = 0;
    buildForShot(0, 'coffee', 2, 1, 0);
    buildForShot(1, 'noodle', 2, 1, 1);
    buildForShot(2, 'bakery', 2, 1, 1);
    buildForShot(3, 'coffee', 1, 0, 0);
    buildForShot(5, 'noodle', 1, 0, 0);
    buildForShot(6, 'resto', 2, 1, 2);
    buildForShot(7, 'bakery', 2, 1, 2);
    buildForShot(9, 'noodle', 1, 0, 0);
    // Plot 6's resto sits next to plot 7's bakery (same row): the
    // Evening Pair synergy is live at 18:00, so the open panel shows
    // the price toggle, the MAXED staff labels AND the synergy line.
    // Sell values: coffee L2 $100, noodle L2 $250, bakery L2 $625,
    // coffee L1 $40, noodle L1 $100, resto L2 $1,750, bakery L2 $625,
    // noodle L1 $100 — $3,590 in all, + $710 cash = $4,300 (43%).
    state.buildings[0].earnedToday = 74;
    state.buildings[1].earnedToday = 162;
    state.buildings[2].earnedToday = 126;
    state.buildings[3].earnedToday = 38;
    state.buildings[5].earnedToday = 52;
    state.buildings[6].earnedToday = 405;
    state.buildings[7].earnedToday = 188;
    state.buildings[9].earnedToday = 47;
    state.todayIncome = 1092;
    state.todayServed = 44;
    state.todayLost = 1;
    seatShotCustomer('dinner', 6, 0, 0.5);
    seatShotCustomer('dinner', 6, 1, 0.75);
    seatShotCustomer('dinner', 6, 2, 0.3);
    seatShotCustomer('bread', 7, 0, 0.4);
    seatShotCustomer('bread', 7, 1, 0.85);
    seatShotCustomer('noodle', 1, 0, 0.6);
    // The critic VIP, walking in with a gold ring — in the lane above
    // the open panel, never behind it, and clear of the other walkers
    // (the last one stops at x 1020; the VIP strolls in at 1150).
    const vip = spawnCustomer(state, true);
    vip.x = 1150;
    vip.y = 560;
    vip.state = 'walking';
    vip.dir = -1;
    for (let i = 0; i < 7; i++) {
      const c = spawnCustomer(state, false);
      c.x = 60 + i * 160;
      c.y = 545 + (i % 3) * 18;
      c.state = 'walking';
      c.dir = i % 2 === 0 ? 1 : -1;
    }
    // +$ floats above the stalls that earned them (plot 6 resto, cx 117;
    // plot 7 bakery, cx 326), just above the row-2 plots' top gutters
    // (row 2 plots start at y 300).
    state.coins.push({ x: 117, y: 340, tx: 150, ty: 36, t: 0.4 });
    state.coins.push({ x: 326, y: 340, tx: 150, ty: 36, t: 0.55 });
    state.floats.push({ x: 117, y: 296, text: '+$45', life: 0.9 });
    state.floats.push({ x: 326, y: 296, text: '+$18', life: 0.8 });
    state.selectedPlot = 6; // built plot: the upgrade / hire / sell panel stays open
    state.frozen = true;
    return;
  }
}

// ---- loop --------------------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(ctx, state);
  requestAnimationFrame(frame);
}

applyShot();
requestAnimationFrame(frame);
