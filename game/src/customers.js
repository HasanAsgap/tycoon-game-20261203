// KEDAI SENJA — customers: spawning, walking, queuing, moods, walk-aways.
// A customer wants one thing, walks in from a street end, finds the
// cheapest building that serves it with a free spot, pays, and leaves
// happy — or waits, gives up, and leaves with a grey cloud.

import {
  BUILDING_TYPES, CRAVINGS, MAX_QUEUE_PER_BUILDING,
  PREMIUM_WALK_REP_EXTRA, QUEUE_PATIENCE, ROAD_Y, SERVE_WALK_SPEED,
  WALK_SPEED, clamp, cravingWeight, pickWeighted, plotRect, plotTrafficMult,
} from './config.js';
import { freeSpots, seatCustomer } from './buildings.js';
import { queuePatience, recordWalkAway, salePrice } from './economy.js';

// The road band customers walk in. When a bottom panel is open the lane
// shrinks to the visible strip above the panel (y 545–585), so an open
// drawer never slices a customer's umbrella or thought bubble.
export const WALK_LANE_OPEN = { min: 545, max: 585 };
export const WALK_LANE_CLOSED = { min: ROAD_Y + 40, max: ROAD_Y + 190 };

const HATS = ['cap', 'beanie', 'wide', 'none'];
const SHIRT_COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#e67e22', '#fd79a8'];
const SKIN_COLORS = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];

let nextId = 1;

export function createCustomer(rng, want, isVip) {
  const fromLeft = rng() < 0.5;
  const id = nextId++;
  return {
    id,
    want, // 'coffee' | 'noodle' | 'bread' | 'dinner'
    isVip: !!isVip,
    x: fromLeft ? -30 : 1310,
    y: ROAD_Y + 40 + rng() * 150,
    dir: fromLeft ? 1 : -1,
    speed: WALK_SPEED * (0.85 + rng() * 0.3),
    bob: rng() * Math.PI * 2,
    hat: HATS[Math.floor(rng() * HATS.length)],
    shirt: SHIRT_COLORS[Math.floor(rng() * SHIRT_COLORS.length)],
    skin: SKIN_COLORS[Math.floor(rng() * SKIN_COLORS.length)],
    state: 'walking', // walking | toSeat | eating | leaving | gone
    targetPlot: -1,
    queueWait: 0,
    patience: QUEUE_PATIENCE,
    queuedTier: null, // price tier of the building this customer queued at
    // Deterministic from the id — no extra RNG draw, so the seeded
    // spawn/craving stream stays exactly as the round-2 balance was
    // verified on. Some customers carry a shopping bag.
    bag: id % 5 < 2,
    servingAt: null,
    servingSlot: -1,
    mood: 'neutral', // neutral | happy | unhappy
    cloudTimer: 0,
    paid: 0,
  };
}

// Pick a craving. Only foods the street already sells are craved —
// nobody walks in dreaming of a Resto Senja dinner on day 4 before
// any resto exists. The weights follow the time of day (morning
// coffee/bread rush, evening noodle/dinner rush), so the mix visibly
// shifts as the clock moves and a balanced street sells into every
// rush. When nothing is built yet, any craving may appear.
export function rollCraving(rng, state) {
  const sold = new Set();
  for (const b of state.buildings) if (b) sold.add(BUILDING_TYPES[b.type].want);
  const entries = Object.keys(CRAVINGS).map((key) => ({ key, weight: cravingWeight(key, state.timeOfDay) }));
  if (sold.size === 0) return pickWeighted(rng, entries);
  return pickWeighted(rng, entries.filter((e) => sold.has(e.key)));
}

// Cheapest building serving this craving with a free spot; null when none.
// "Cheapest" means the effective sale price per unit of foot traffic —
// a Budget stall undercuts a Premium one of the same type, and a stall
// on a corner plot draws walkers away from a plain one, so pricing AND
// placement really move the queue.
export function findOpenBuilding(state, want) {
  let best = null;
  let bestScore = Infinity;
  for (const b of state.buildings) {
    if (!b) continue;
    if (BUILDING_TYPES[b.type].want !== want) continue;
    if (freeSpots(b) <= 0) continue;
    const score = salePrice(state, b) / plotTrafficMult(state, b.plot);
    if (score < bestScore) {
      bestScore = score;
      best = b;
    }
  }
  return best;
}

// Cheapest building serving this craving at all (even when full), for queuing.
export function findAnyBuilding(state, want) {
  let best = null;
  let bestScore = Infinity;
  for (const b of state.buildings) {
    if (!b) continue;
    if (BUILDING_TYPES[b.type].want !== want) continue;
    const score = salePrice(state, b) / plotTrafficMult(state, b.plot);
    if (score < bestScore) {
      bestScore = score;
      best = b;
    }
  }
  return best;
}

// Where a customer stands while being served at a building. Seats and
// staff share one evenly spaced front row across the plot front, so a
// busy stall never stacks into a clump of overlapping figures: index 0
// is the cook (when hired), then the serving seats, then the waiters.
export function frontRowCount(building) {
  return building.slots.length + (building.cooks > 0 ? 1 : 0) + building.waiters;
}

export function frontRowX(building, index) {
  const rect = plotRect(building.plot);
  const total = frontRowCount(building);
  const spread = Math.min(168, rect.w - 24);
  const step = total > 1 ? spread / (total - 1) : 0;
  return rect.x + rect.w / 2 - spread / 2 + step * index;
}

export function seatPosition(building, slotIndex) {
  const rect = plotRect(building.plot);
  const staffBefore = building.cooks > 0 ? 1 : 0;
  return { x: frontRowX(building, staffBefore + slotIndex), y: rect.y + rect.h - 34 };
}

// Where a queued customer waits, in line outside the building.
export function queuePosition(building, queueIndex) {
  const rect = plotRect(building.plot);
  return { x: rect.x + rect.w / 2 - 30 + queueIndex * 26, y: rect.y + rect.h + 8 + queueIndex * 4 };
}

export function spawnCustomer(state, isVip) {
  const want = isVip ? 'dinner' : rollCraving(state.rng, state);
  const customer = createCustomer(state.rng, want, isVip);
  // Spawn in the visible walking lane: above the bottom panel when one
  // is open, anywhere on the road otherwise.
  if (state.selectedPlot >= 0) {
    customer.y = WALK_LANE_OPEN.min + state.rng() * (WALK_LANE_OPEN.max - WALK_LANE_OPEN.min);
  }
  state.customers.push(customer);
  // Decide at the street end, not mid-street: the customer walks straight
  // to the stall it wants instead of wandering first.
  chooseDestination(state, customer);
  return customer;
}

// Send a customer home unhappy: grey cloud, reputation dip, ledger note.
export function leaveUnhappy(state, customer, reason) {
  if (customer.state === 'gone' || customer.state === 'leaving') return;
  if (customer.servingAt) {
    const b = customer.servingAt;
    if (customer.servingSlot >= 0 && b.slots[customer.servingSlot]) {
      b.slots[customer.servingSlot] = null;
    }
    customer.servingAt = null;
    customer.servingSlot = -1;
  }
  if (customer.targetPlot >= 0) {
    const b = state.buildings[customer.targetPlot];
    if (b) {
      const qi = b.queue.indexOf(customer);
      if (qi >= 0) b.queue.splice(qi, 1);
    }
    customer.targetPlot = -1;
  }
  customer.state = 'leaving';
  customer.mood = 'unhappy';
  customer.cloudTimer = 2.5;
  customer.dir = customer.x < 640 ? -1 : 1;
  // A customer who gave up queuing at a Premium stall costs extra
  // reputation — the price-tier trade-off, paid in stars.
  let repDelta = customer.isVip ? -0.5 : -0.05;
  if (reason === 'impatient' && customer.queuedTier === 'premium') repDelta += PREMIUM_WALK_REP_EXTRA;
  state.rep = clamp(state.rep + repDelta, 1, 5);
  customer.queuedTier = null;
  recordWalkAway(state);
}

export function leaveHappy(state, customer) {
  customer.state = 'leaving';
  customer.mood = 'happy';
  customer.dir = customer.x < 640 ? -1 : 1;
  state.rep = clamp(state.rep + (customer.isVip ? 0.5 : 0.02), 1, 5);
}

// Decide where a walking customer is headed, once it reaches mid-street.
function chooseDestination(state, customer) {
  const open = findOpenBuilding(state, customer.want);
  if (open) {
    customer.targetPlot = open.plot;
    customer.state = 'toSeat';
    seatCustomer(open, customer);
    return;
  }
  const any = findAnyBuilding(state, customer.want);
  if (any && any.queue.length < MAX_QUEUE_PER_BUILDING) {
    customer.targetPlot = any.plot;
    any.queue.push(customer);
    customer.queueWait = 0;
    // Patience follows the stall's price tier: Budget queues wait
    // longer, Premium queues give up sooner.
    customer.patience = queuePatience(any);
    customer.queuedTier = any.tier || 'normal';
    customer.state = 'queued';
    return;
  }
  // Nothing serves this craving, or every queue is full: walk on, then go.
  customer.targetPlot = -1;
  customer.state = 'passing';
}

export function updateCustomer(state, customer, dt) {
  customer.bob += dt * 8;
  if (customer.cloudTimer > 0) customer.cloudTimer -= dt;
  // While a bottom panel is open, walking customers ease up into the
  // visible lane above the panel instead of walking behind it.
  if (state.selectedPlot >= 0 && (customer.state === 'walking' || customer.state === 'passing' || customer.state === 'leaving')) {
    const laneY = clamp(customer.y, WALK_LANE_OPEN.min, WALK_LANE_OPEN.max);
    customer.y += (laneY - customer.y) * Math.min(1, dt * 3);
  }

  switch (customer.state) {
    case 'walking': {
      customer.x += customer.dir * customer.speed * dt;
      // Decide once roughly mid-street, or at the far end if undecided.
      const mid = customer.dir === 1 ? customer.x > 420 : customer.x < 860;
      const pastEnd = customer.x < -40 || customer.x > 1320;
      if (mid) chooseDestination(state, customer);
      else if (pastEnd) leaveUnhappy(state, customer, 'no-stop');
      break;
    }
    case 'toSeat': {
      const b = customer.servingAt;
      if (!b) {
        customer.state = 'walking';
        break;
      }
      const seat = seatPosition(b, customer.servingSlot);
      const dx = seat.x - customer.x;
      const dy = seat.y - customer.y;
      const dist = Math.hypot(dx, dy);
      const step = SERVE_WALK_SPEED * dt;
      if (dist <= step) {
        customer.x = seat.x;
        customer.y = seat.y;
        customer.state = 'eating';
      } else {
        customer.x += (dx / dist) * step;
        customer.y += (dy / dist) * step;
        customer.dir = dx >= 0 ? 1 : -1;
      }
      break;
    }
    case 'eating': {
      // Progress is ticked by buildings.tickServing; the customer just
      // bobs at the table until the slot frees them.
      break;
    }
    case 'queued': {
      const b = state.buildings[customer.targetPlot];
      if (!b) {
        leaveUnhappy(state, customer, 'closed');
        break;
      }
      const qi = b.queue.indexOf(customer);
      const spot = queuePosition(b, Math.max(0, qi));
      customer.x += (spot.x - customer.x) * Math.min(1, dt * 4);
      customer.y = spot.y;
      customer.queueWait += dt;
      if (customer.queueWait > (customer.patience || QUEUE_PATIENCE)) {
        leaveUnhappy(state, customer, 'impatient');
      }
      break;
    }
    case 'passing': {
      customer.x += customer.dir * customer.speed * dt;
      // A passing customer glances at the stalls: if a spot for their
      // craving just opened up, they turn around and head for it.
      customer.recheck = (customer.recheck || 0) + dt;
      if (customer.recheck > 1) {
        customer.recheck = 0;
        if (findOpenBuilding(state, customer.want)) {
          chooseDestination(state, customer);
          break;
        }
      }
      if (customer.x < -40 || customer.x > 1320) {
        leaveUnhappy(state, customer, 'no-stop');
      }
      break;
    }
    case 'leaving': {
      customer.x += customer.dir * customer.speed * 1.4 * dt;
      if (customer.x < -50 || customer.x > 1330) customer.state = 'gone';
      break;
    }
    default:
      break;
  }
}

// Drop finished / walked-off customers from the list.
export function sweepCustomers(state) {
  state.customers = state.customers.filter((c) => c.state !== 'gone');
}
