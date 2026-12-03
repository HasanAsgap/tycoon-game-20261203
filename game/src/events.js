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

// Human-readable dawn announcement for the day's condition.
export function dawnAnnouncement(condition) {
  const c = CONDITIONS[condition];
  return `${c.name} — ${c.note}`;
}
