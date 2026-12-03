// KEDAI SENJA — money, prices, wages, rent, ledger and net worth.
// Pure arithmetic over the game state; no drawing, no input here.

import {
  BUILDING_TYPES, COOK_WAGE, COVERAGE_FREE_PLOTS, COVERAGE_MAX_BONUS,
  COVERAGE_PER_PLOT, DAILY_RENT, GOAL_NET_WORTH, MARKET_LABELS,
  MARKET_PLENTIFUL_MULT, MARKET_SCARCE_MULT, MAX_LEVEL, PRICE_TIERS,
  QUEUE_PATIENCE, RENT_PER_BUILDING, REP_PER_STAR_PRICE, SELL_REFUND,
  SYNERGY_BONUS, SYNERGY_CENTER_BONUS, SYNERGY_PAIRS, UPGRADE_COST_MULT,
  UPGRADE_PRICE_MULT, UPGRADE_SPEED_MULT, WAITER_WAGE, clamp, money,
  plotTrait, rushFor,
} from './config.js';

// Adjacency synergy for this building right now: the paired type must sit
// on a neighbouring plot in the same row, and the matching rush must be
// running. Returns { active, name, rush, mult } — when the pair exists
// but its rush is not running, active is false and name/rush still say
// which synergy is waiting, so the panel can show it in grey. When both
// neighbours are the paired type, the better payout wins (a pair on a
// centre plot pays +20% instead of +15%).
export function adjacencyBonus(state, building) {
  const none = { active: false, name: '', rush: '', mult: 1, pct: 0 };
  const rush = rushFor(state.timeOfDay);
  let waiting = null;
  for (const pair of SYNERGY_PAIRS) {
    if (building.type !== pair.a && building.type !== pair.b) continue;
    const otherType = building.type === pair.a ? pair.b : pair.a;
    const col = building.plot % 6;
    for (const d of [-1, 1]) {
      const nc = col + d;
      if (nc < 0 || nc > 5) continue;
      const neighbour = state.buildings[building.plot + d];
      if (neighbour && neighbour.type === otherType) {
        const centre = plotTrait(building.plot).key === 'center'
          || plotTrait(neighbour.plot).key === 'center';
        const mult = centre ? SYNERGY_CENTER_BONUS : SYNERGY_BONUS;
        const pct = Math.round((mult - 1) * 100);
        if (pair.rush === rush.key) {
          return { active: true, name: pair.name, rush: pair.rush, mult, pct };
        }
        // Waiting: the price multiplier stays 1 (the synergy is NOT
        // paying out yet) but pct remembers what it will pay, so the
        // panel can say "+20% evenings" without charging +20% now.
        if (!waiting) waiting = { active: false, name: pair.name, rush: pair.rush, mult: 1, pct };
      }
    }
  }
  return waiting || none;
}

// A building's selling price right now: base price, +25% per level above 1,
// +8% per reputation star above the first, times the price tier
// (Budget 0.8x / Normal 1x / Premium 1.25x) and any active rush synergy
// (+15%), rounded to whole dollars.
export function salePrice(state, building) {
  return priceWithTier(state, building, building.tier || 'normal');
}

export function priceWithTier(state, building, tier) {
  const type = BUILDING_TYPES[building.type];
  const levelBonus = Math.pow(UPGRADE_PRICE_MULT, building.level - 1);
  const repBonus = 1 + (state.rep - 1) * REP_PER_STAR_PRICE;
  const tierMult = (PRICE_TIERS[tier] || PRICE_TIERS.normal).mult;
  const synergy = adjacencyBonus(state, building);
  return Math.max(1, Math.round(type.price * levelBonus * repBonus * tierMult * synergy.mult));
}

// How patient a customer queuing at this building is: Premium customers
// give up sooner, Budget customers wait longer. Normal is the round-2
// behaviour (9 seconds).
export function queuePatience(building) {
  const tier = PRICE_TIERS[building.tier || 'normal'] || PRICE_TIERS.normal;
  return QUEUE_PATIENCE * tier.patienceMult;
}

// How long one serving takes at this building, in seconds.
export function serveSeconds(building) {
  const type = BUILDING_TYPES[building.type];
  const levelSpeed = Math.pow(UPGRADE_SPEED_MULT, building.level - 1);
  const cookSpeed = building.cooks > 0 ? 2 : 1;
  return type.serveSeconds / levelSpeed / cookSpeed;
}

// Serving spots: base spots plus one per waiter.
export function servingSpots(building) {
  return BUILDING_TYPES[building.type].spots + building.waiters;
}

// Bustling street (fix round 6): how much extra foot traffic the
// street draws from its coverage — +3% spawn rate per occupied plot
// beyond the 6th, capped at +18% when all 12 plots are open. A street
// with 6 or fewer stalls draws no bonus, so the first stalls cost the
// same as ever and the bonus only rewards expanding past the core.
export function coverageBonus(state) {
  let open = 0;
  for (const b of state.buildings) if (b) open++;
  const extra = Math.max(0, open - COVERAGE_FREE_PLOTS);
  return Math.min(COVERAGE_MAX_BONUS, extra * COVERAGE_PER_PLOT);
}

// Cost to raise this building one level (null when already maxed).
export function upgradeCost(building) {
  if (building.level >= MAX_LEVEL) return null;
  const type = BUILDING_TYPES[building.type];
  return Math.round(type.cost * UPGRADE_COST_MULT * building.level);
}

// What the player gets back for selling the building (50% of all money
// sunk into it: base price plus every upgrade paid so far).
export function sellValue(building) {
  return Math.round(building.invested * SELL_REFUND);
}

// The day's ingredient market, as a multiplier on one serving's
// ingredient cost: scarce x1.5, plentiful x0.7, anything else x1.
// A state without a market (old saves, unit checks) pays standard cost.
export function marketMultiplier(state, want) {
  const m = state.market;
  if (!m) return 1;
  if (m.scarce === want) return MARKET_SCARCE_MULT;
  if (m.plentiful === want) return MARKET_PLENTIFUL_MULT;
  return 1;
}

// Ingredient (COGS) cost of one serving at this building, market-adjusted.
export function ingredientCost(state, building) {
  const type = BUILDING_TYPES[building.type];
  return (type.cogs || 0) * marketMultiplier(state, type.want);
}

// One-line market note for the banner and the ledger, or '' when the
// market is off (Critic days) or unknown.
export function marketNote(state) {
  const m = state.market;
  if (!m || !m.scarce || !m.plentiful) return '';
  return `${MARKET_LABELS[m.scarce]} scarce +50% · ${MARKET_LABELS[m.plentiful]} cheap −30%`;
}

// Street rent for one day: $15 base plus $4 upkeep per open building,
// plus $3 for each open building on a corner plot (the entrance plots
// draw more walkers, and the landlord knows it).
export function rentFor(state) {
  let open = 0;
  let cornerRent = 0;
  for (const b of state.buildings) {
    if (!b) continue;
    open += 1;
    cornerRent += plotTrait(b.plot).rentExtra;
  }
  return DAILY_RENT + RENT_PER_BUILDING * open + cornerRent;
}

// Wages owed for one day of staff at this building.
export function dailyWages(building) {
  return building.cooks * COOK_WAGE + building.waiters * WAITER_WAGE;
}

// A building's resale value for net-worth purposes.
export function buildingValue(building) {
  return sellValue(building);
}

// Net worth: cash on hand plus what every building would sell for.
export function netWorth(state) {
  let worth = state.money;
  for (const b of state.buildings) {
    if (b) worth += buildingValue(b);
  }
  return Math.round(worth);
}

export function goalProgress(state) {
  return clamp(netWorth(state) / GOAL_NET_WORTH, 0, 1);
}

// Start a fresh day ledger. Income is recorded per plot as sales land.
export function newDayLedger(day, condition) {
  return {
    day,
    condition,
    incomeByPlot: {},
    incomeTotal: 0,
    ingredients: 0,
    wages: 0,
    rent: DAILY_RENT,
    eventNote: '',
    net: 0,
    netWorth: 0,
    customersServed: 0,
    customersLost: 0,
  };
}

export function recordSale(state, building, amount) {
  const ledger = state.ledger;
  const plotIndex = building.plot;
  ledger.incomeByPlot[plotIndex] = (ledger.incomeByPlot[plotIndex] || 0) + amount;
  ledger.incomeTotal += amount;
  ledger.ingredients += ingredientCost(state, building);
  ledger.customersServed += 1;
  state.todayIncome += amount;
}

export function recordWalkAway(state) {
  state.ledger.customersLost += 1;
  state.todayLost += 1;
}

// Close the day: pay ingredients already netted at sale time, then wages
// and rent, compute net profit and net worth. Money never goes below zero
// here; a broke owner with no buildings left faces bankruptcy in main.js.
export function closeDay(state) {
  const ledger = state.ledger;
  let wages = 0;
  for (const b of state.buildings) {
    if (b) wages += dailyWages(b);
  }
  ledger.wages = wages;
  ledger.rent = rentFor(state);
  ledger.net = ledger.incomeTotal - ledger.ingredients - wages - ledger.rent;
  state.money = Math.max(0, state.money - wages - ledger.rent);
  ledger.netWorth = netWorth(state);
  return ledger;
}

// One-line summary of the finished day, for the ledger screen.
export function ledgerLines(state, ledger) {
  const lines = [];
  for (let i = 0; i < state.buildings.length; i++) {
    const b = state.buildings[i];
    const income = ledger.incomeByPlot[i] || 0;
    if (!b) continue;
    const type = BUILDING_TYPES[b.type];
    lines.push({
      label: `${type.name}  ·  Lv${b.level}  ·  plot ${i + 1}`,
      amount: income,
      kind: 'income',
    });
  }
  if (lines.length === 0) {
    lines.push({ label: 'No buildings open today', amount: 0, kind: 'income' });
  }
  let staff = 0;
  for (const b of state.buildings) {
    if (b) staff += b.cooks + b.waiters;
  }
  lines.push({ label: 'Ingredients', amount: -ledger.ingredients, kind: 'cost' });
  lines.push({ label: `Staff wages (${staff} staff)`, amount: -ledger.wages, kind: 'cost' });
  lines.push({ label: 'Street rent + upkeep', amount: -ledger.rent, kind: 'cost' });
  if (ledger.eventNote) {
    lines.push({ label: ledger.eventNote, amount: 0, kind: 'note' });
  }
  return lines;
}

export function formatLedgerAmount(amount) {
  if (amount === 0) return '—';
  return (amount > 0 ? '+' : '−') + money(Math.abs(amount)).slice(0);
}
