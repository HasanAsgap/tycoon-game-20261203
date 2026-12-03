// KEDAI SENJA — building types, levels, upgrades and staff slots.
// A building is plain data; this module owns creating it and changing it.

import {
  BUILDING_TYPES, MAX_COOKS, MAX_LEVEL, MAX_WAITERS, PRICE_TIER_ORDER,
  RELOCATABLE_TYPES, RELOCATE_COST, clamp, plotTrait,
} from './config.js';
import {
  adjacencyBonus, dailyWages, priceWithTier, salePrice, serveSeconds,
  servingSpots, upgradeCost,
} from './economy.js';

export function createBuilding(typeKey, plotIndex) {
  const type = BUILDING_TYPES[typeKey];
  return {
    type: typeKey,
    plot: plotIndex,
    level: 1,
    cooks: 0,
    waiters: 0,
    tier: 'normal', // price tier: 'budget' | 'normal' | 'premium'
    invested: type.cost,
    earnedToday: 0,
    movedDay: 0, // last day this cart relocated (0 = never; one move per day)
    // Serving slots: { customer, progress, total } or null.
    slots: Array.from({ length: servingSpots({ type: typeKey, level: 1, cooks: 0, waiters: 0 }) }, () => null),
    queue: [],
  };
}

// Rebuild the slot array after a level/staff change, keeping customers
// already being served wherever they fit.
export function syncSlots(building) {
  const want = servingSpots(building);
  const serving = building.slots.filter((s) => s !== null);
  const fresh = serving.slice(0, want);
  while (fresh.length < want) fresh.push(null);
  building.slots = fresh;
}

export function canAfford(state, cost) {
  return state.money >= cost;
}

// Buy a building on an empty plot. Returns the building or null.
export function buyBuilding(state, plotIndex, typeKey) {
  if (state.buildings[plotIndex]) return null;
  const type = BUILDING_TYPES[typeKey];
  if (!type || state.money < type.cost) return null;
  state.money -= type.cost;
  const building = createBuilding(typeKey, plotIndex);
  state.buildings[plotIndex] = building;
  return building;
}

// Switch this building's price tier. Returns true when it changed.
export function setPriceTier(building, tier) {
  if (!PRICE_TIER_ORDER.includes(tier)) return false;
  if (building.tier === tier) return false;
  building.tier = tier;
  return true;
}

// Raise one level. Returns true when the upgrade happened.
export function upgradeBuilding(state, building) {
  const cost = upgradeCost(building);
  if (cost === null || state.money < cost) return false;
  state.money -= cost;
  building.invested += cost;
  building.level += 1;
  syncSlots(building);
  return true;
}

// Hire a cook (doubles serving speed) or a waiter (one extra spot).
// Returns true when the hire happened.
export function hireStaff(state, building, role) {
  if (role === 'cook') {
    if (building.cooks >= MAX_COOKS) return false;
    building.cooks += 1;
  } else if (role === 'waiter') {
    if (building.waiters >= MAX_WAITERS) return false;
    building.waiters += 1;
    syncSlots(building);
  } else {
    return false;
  }
  return true;
}

// Relocate a street cart (Gerobak Kopi / Warung Mie) to an empty plot:
// $10, once per day, keeps level, staff and price tier. Customers
// walking to the old plot are re-routed to the new one. Returns true
// when the move happened.
export function relocateBuilding(state, plotIndex, targetIndex) {
  const building = state.buildings[plotIndex];
  if (!building) return false;
  if (!RELOCATABLE_TYPES.includes(building.type)) return false;
  if (targetIndex === plotIndex || targetIndex < 0 || targetIndex >= state.buildings.length) return false;
  if (state.buildings[targetIndex]) return false;
  if (building.movedDay === state.day) return false;
  if (state.money < RELOCATE_COST) return false;
  state.money -= RELOCATE_COST;
  state.buildings[targetIndex] = building;
  state.buildings[plotIndex] = null;
  building.plot = targetIndex;
  building.movedDay = state.day;
  for (const customer of state.customers) {
    if (customer.targetPlot === plotIndex) customer.targetPlot = targetIndex;
  }
  return true;
}

// Sell for a 50% refund of everything invested. Customers in the slots
// and in the queue are sent home unhappy; the plot frees up.
export function sellBuilding(state, plotIndex) {
  const building = state.buildings[plotIndex];
  if (!building) return 0;
  const refund = Math.round(building.invested * 0.5);
  for (const slot of building.slots) {
    if (slot) slot.customer.leaveUnhappy(state, 'sold');
  }
  for (const queued of building.queue) {
    queued.leaveUnhappy(state, 'sold');
  }
  state.buildings[plotIndex] = null;
  state.money += refund;
  return refund;
}

// Free serving slots right now.
export function freeSpots(building) {
  let free = 0;
  for (const slot of building.slots) if (slot === null) free += 1;
  return free;
}

// Seat a customer in the first free slot. Returns the slot or null.
export function seatCustomer(building, customer) {
  for (let i = 0; i < building.slots.length; i++) {
    if (building.slots[i] === null) {
      const total = serveSeconds(building);
      building.slots[i] = { customer, progress: 0, total };
      customer.servingAt = building;
      customer.servingSlot = i;
      return building.slots[i];
    }
  }
  return null;
}

// Advance every serving slot by dt seconds. Finished servings pay out
// through the callback so main.js can spawn coins and floats.
export function tickServing(state, building, dt, onServed) {
  for (let i = 0; i < building.slots.length; i++) {
    const slot = building.slots[i];
    if (!slot) continue;
    // The clock only runs once the customer has sat down at the table.
    if (slot.customer.state !== 'eating') continue;
    slot.progress += dt;
    if (slot.progress >= slot.total) {
      const customer = slot.customer;
      building.slots[i] = null;
      customer.servingAt = null;
      customer.servingSlot = -1;
      // The payout (including any VIP multiplier) is settled by the
      // caller in onServed, which knows the customer.
      onServed(customer, building);
    }
  }
  // Pull the head of the queue into any slot that just freed up.
  while (building.queue.length > 0 && freeSpots(building) > 0) {
    const next = building.queue.shift();
    next.state = 'toSeat';
    seatCustomer(building, next);
  }
}

// One-line status for the building panel and tooltips.
export function buildingStatus(state, building) {
  const type = BUILDING_TYPES[building.type];
  const busy = building.slots.filter((s) => s !== null).length;
  const synergy = adjacencyBonus(state, building);
  const tierPrices = {};
  for (const t of PRICE_TIER_ORDER) tierPrices[t] = priceWithTier(state, building, t);
  return {
    name: type.name,
    level: building.level,
    maxLevel: MAX_LEVEL,
    price: salePrice(state, building),
    tier: building.tier || 'normal',
    tierPrices,
    synergy,
    trait: plotTrait(building.plot),
    relocatable: RELOCATABLE_TYPES.includes(building.type),
    relocateCost: RELOCATE_COST,
    movedToday: building.movedDay === state.day,
    serveSeconds: serveSeconds(building),
    spots: servingSpots(building),
    busy,
    queued: building.queue.length,
    cooks: building.cooks,
    waiters: building.waiters,
    wages: dailyWages(building),
    earnedToday: building.earnedToday,
    upgradeCost: upgradeCost(building),
    sellValue: Math.round(building.invested * 0.5),
    rep: clamp(state.rep, 1, 5),
  };
}
