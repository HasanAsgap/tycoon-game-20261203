// KEDAI SENJA — day conditions: rain, festival and the critic's visit.
// Each dawn rolls one condition from the seeded generator; it shapes
// foot traffic for the whole day and is announced on screen.

export const CONDITIONS = {
  normal: {
    key: 'normal',
    name: 'Normal Day',
    traffic: 1.0,
    note: 'A steady evening on the street.',
  },
  rain: {
    key: 'rain',
    name: 'Rainy Evening',
    traffic: 0.6,
    note: 'Rain keeps folks home — 40% fewer customers.',
  },
  festival: {
    key: 'festival',
    name: 'Street Festival!',
    traffic: 1.8,
    note: 'Bunting, music, crowds — 80% more customers!',
  },
  critic: {
    key: 'critic',
    name: 'Critic Visit',
    traffic: 1.1,
    note: 'A food critic is coming today. Serve the VIP fast!',
  },
};

// Roll the day's condition. Weights: mostly normal, rain and festival
// sometimes, the critic rarely.
export function rollCondition(rng) {
  const roll = rng();
  if (roll < 0.55) return 'normal';
  if (roll < 0.73) return 'rain';
  if (roll < 0.90) return 'festival';
  return 'critic';
}

// Traffic multiplier for spawning, from the day's condition.
export function trafficMultiplier(condition) {
  return CONDITIONS[condition].traffic;
}

// Daily ingredient market: one scarce want (COGS x1.5), one plentiful
// want (COGS x0.7), never the same want, never on a Critic day. The
// pick is seeded, so the same seed replays the same market week.
// Rain delays the coffee-bean delivery (coffee scarce); a Festival
// buys noodles in bulk (noodles plentiful); other days roll both picks.
export function rollMarket(rng, condition) {
  if (condition === 'critic') return { scarce: null, plentiful: null };
  const rest = ['coffee', 'noodle', 'bread', 'dinner'];
  let scarce = null;
  let plentiful = null;
  if (condition === 'rain') scarce = 'coffee';
  if (condition === 'festival') plentiful = 'noodle';
  const pool = rest.filter((w) => w !== scarce && w !== plentiful);
  if (!scarce) {
    scarce = pool.splice(Math.floor(rng() * pool.length), 1)[0];
  }
  if (!plentiful) {
    plentiful = pool.splice(Math.floor(rng() * pool.length), 1)[0];
  }
  return { scarce, plentiful };
}

// Human-readable dawn announcement for the day's condition.
export function dawnAnnouncement(condition) {
  const c = CONDITIONS[condition];
  return `${c.name} — ${c.note}`;
}
