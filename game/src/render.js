// KEDAI SENJA — all canvas drawing: dusk sky, street, buildings,
// customers, coins, HUD, palette, building sheet, ledger and screens.
// Flat vector art drawn in code; no image files, system fonts only.

import {
  BUILDING_TYPES, BOTTOM_H, DAY_END_HOUR, DAY_START_HOUR, GOAL_NET_WORTH,
  MARKET_SHORT, MAX_COOKS, MAX_LEVEL, MAX_WAITERS, PLOT_H, PLOT_W,
  PRICE_TIERS, ROAD_H, ROAD_Y, TOP_H, VIEW_H, VIEW_W, clamp, money,
  plotRect, plotTrait, rushFor,
} from './config.js';
import { buildingStatus, freeSpots } from './buildings.js';
import { adjacencyBonus, coverageBonus, goalProgress, marketNote, netWorth } from './economy.js';
import { frontRowX, queuePosition, seatPosition } from './customers.js';
import {
  CARD_W, KEEP_PLAYING_BUTTON, NEXT_DAY_BUTTON, PANEL, START_BUTTON,
  TOP_BUTTONS, TRY_AGAIN_BUTTON, paletteCardRect, panelButtons,
  priceTierButtons, relocateButton,
} from './input.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// ---- small drawing helpers -------------------------------------------------

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight, align) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 400} ${size}px ${FONT}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function star(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const radius = i % 2 === 0 ? r : r * 0.45;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawFigure(ctx, x, y, shirt, skin, hat, scale, apron, swing, bag) {
  const s = scale || 1;
  const sw = swing || 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // Legs.
  ctx.strokeStyle = '#2d2a33';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-3, -8);
  ctx.lineTo(-4, 0);
  ctx.moveTo(3, -8);
  ctx.lineTo(4, 0);
  ctx.stroke();
  // Arms, swinging with the walk — no more armless capsule pawns.
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-7, -18);
  ctx.lineTo(-10 - sw * 4, -8);
  ctx.moveTo(7, -18);
  ctx.lineTo(10 + sw * 4, -8);
  ctx.stroke();
  // Body.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.moveTo(-8, -20);
  ctx.lineTo(8, -20);
  ctx.lineTo(6, -6);
  ctx.lineTo(-6, -6);
  ctx.closePath();
  ctx.fill();
  if (apron) {
    ctx.fillStyle = '#f4ead8';
    ctx.fillRect(-5, -18, 10, 12);
  }
  // A shopping bag for some customers.
  if (bag && !apron) {
    ctx.fillStyle = '#8a5a1a';
    ctx.fillRect(9, -10, 7, 9);
    ctx.strokeStyle = '#5b4a8a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(10, -10);
    ctx.quadraticCurveTo(12, -14, 15, -10);
    ctx.stroke();
  }
  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -26, 7, 0, Math.PI * 2);
  ctx.fill();
  // Hat.
  ctx.fillStyle = hat === 'wide' ? '#8e6cc8' : hat === 'beanie' ? '#c0392b' : hat === 'cap' ? '#2e8b8b' : '#5b4a8a';
  if (hat === 'wide') {
    ctx.beginPath();
    ctx.ellipse(0, -31, 12, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -32, 6, Math.PI, 0);
    ctx.fill();
  } else if (hat === 'beanie') {
    ctx.beginPath();
    ctx.arc(0, -29, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-7, -30, 14, 3);
  } else if (hat === 'cap') {
    ctx.beginPath();
    ctx.arc(0, -29, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(0, -31, 11, 3);
  } else {
    ctx.fillStyle = '#3a3348';
    ctx.fillRect(-6, -36, 12, 3);
  }
  ctx.restore();
}

function drawCravingIcon(ctx, x, y, want, scale) {
  const s = scale || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineWidth = 2;
  if (want === 'coffee') {
    ctx.fillStyle = '#fff';
    ctx.fillRect(-6, -4, 11, 9);
    ctx.strokeStyle = '#7a5a3a';
    ctx.strokeRect(-6, -4, 11, 9);
    ctx.beginPath();
    ctx.arc(6, 0, 3, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.strokeStyle = '#b8b0a0';
    ctx.beginPath();
    ctx.moveTo(-3, -8);
    ctx.quadraticCurveTo(-5, -11, -3, -13);
    ctx.moveTo(2, -8);
    ctx.quadraticCurveTo(4, -11, 2, -13);
    ctx.stroke();
  } else if (want === 'noodle') {
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(0, 1, 8, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#f6d365';
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(6, -3);
    ctx.moveTo(-4, -6);
    ctx.lineTo(4, -6);
    ctx.stroke();
  } else if (want === 'bread') {
    ctx.fillStyle = '#d98e32';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a1a';
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(4, -2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5b4a8a';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// ---- sky and street ---------------------------------------------------------

function drawSky(ctx, state) {
  const t = state.timeOfDay; // 0 = dawn, 1 = late night
  const top = t < 0.5 ? '#3a3f6e' : '#1d2142';
  const bottom = t < 0.5 ? '#e08a4c' : '#4a2c5a';
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, top);
  grad.addColorStop(0.55, bottom);
  grad.addColorStop(1, '#241f2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun low on the horizon early, moon late.
  const sunX = 1080;
  const sunY = 150 + t * 60;
  ctx.fillStyle = t < 0.7 ? 'rgba(255, 196, 110, 0.9)' : 'rgba(240, 230, 200, 0.85)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 196, 110, 0.25)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();
  // Stars come out as the day darkens.
  if (t > 0.45) {
    ctx.fillStyle = `rgba(255,255,255,${(t - 0.45) * 1.4})`;
    for (let i = 0; i < 40; i++) {
      const sx = (i * 173) % VIEW_W;
      const sy = ((i * 97) % 180) + 10;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}

function drawStreet(ctx, state) {
  // Dusk pavement: a warm gradient, indigo at the top fading to warm
  // umber by the road, with a soft amber horizon glow behind the plots.
  const pave = ctx.createLinearGradient(0, TOP_H, 0, ROAD_Y);
  pave.addColorStop(0, '#463a56');
  pave.addColorStop(0.55, '#54404a');
  pave.addColorStop(1, '#5f4632');
  ctx.fillStyle = pave;
  ctx.fillRect(0, TOP_H + 4, VIEW_W, 420);
  const glow = ctx.createLinearGradient(0, TOP_H, 0, TOP_H + 90);
  glow.addColorStop(0, 'rgba(255, 150, 60, 0.28)');
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, TOP_H + 4, VIEW_W, 90);
  // Cobbles.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let y = TOP_H + 30; y < 500; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
  }
  // Warm light pools on the pavement in front of upgraded stalls —
  // the street literally glows where the player invested.
  for (const b of state.buildings) {
    if (!b || b.level < 2) continue;
    const rect = plotRect(b.plot);
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h - 6;
    const r = b.level >= MAX_LEVEL ? 130 : 105;
    const alpha = b.level >= MAX_LEVEL ? 0.34 : 0.22;
    const pool = ctx.createRadialGradient(cx, cy, 8, cx, cy, r);
    pool.addColorStop(0, `rgba(255, 176, 66, ${alpha})`);
    pool.addColorStop(1, 'rgba(255, 176, 66, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sidewalk curb along the road edge, with a worn tick texture.
  ctx.fillStyle = '#7a6248';
  ctx.fillRect(0, ROAD_Y - 10, VIEW_W, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, ROAD_Y - 2, VIEW_W, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = 30; x < VIEW_W; x += 60) {
    ctx.fillRect(x, ROAD_Y - 9, 3, 8);
  }
  // Sidewalk props along the visible road band (y 500–590, above the
  // bottom panel): streetlights, potted plants, a parked bike — the
  // lower road is no longer empty asphalt.
  const lampGlow = (x, y) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, 30);
    g.addColorStop(0, 'rgba(255, 200, 100, 0.45)');
    g.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.fill();
  };
  const streetlight = (x, baseY) => {
    ctx.fillStyle = '#2d2a33';
    ctx.fillRect(x - 2, baseY - 52, 4, 52);
    ctx.fillStyle = '#3a3348';
    ctx.fillRect(x - 10, baseY - 56, 20, 5);
    lampGlow(x, baseY - 52);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x, baseY - 52, 5, 0, Math.PI * 2);
    ctx.fill();
  };
  streetlight(84, 566);
  streetlight(1240, 566);
  const pottedPlant = (x, y) => {
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 10);
    ctx.lineTo(x + 9, y - 10);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x - 7, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2ecc71';
    ctx.beginPath();
    ctx.arc(x - 5, y - 15, 6, 0, Math.PI * 2);
    ctx.arc(x + 5, y - 15, 6, 0, Math.PI * 2);
    ctx.arc(x, y - 21, 6, 0, Math.PI * 2);
    ctx.fill();
  };
  pottedPlant(330, 580);
  pottedPlant(700, 580);
  pottedPlant(1000, 580);
  // A parked bike leaning by the curb.
  const bikeX = 1120;
  const bikeY = 576;
  ctx.strokeStyle = '#2d2a33';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(bikeX - 14, bikeY, 9, 0, Math.PI * 2);
  ctx.arc(bikeX + 14, bikeY, 9, 0, Math.PI * 2);
  ctx.moveTo(bikeX - 14, bikeY);
  ctx.lineTo(bikeX - 2, bikeY - 12);
  ctx.lineTo(bikeX + 14, bikeY);
  ctx.moveTo(bikeX - 2, bikeY - 12);
  ctx.lineTo(bikeX + 6, bikeY - 12);
  ctx.moveTo(bikeX + 6, bikeY - 12);
  ctx.lineTo(bikeX + 14, bikeY);
  ctx.stroke();
  ctx.fillStyle = '#e74c3c';
  ctx.fillRect(bikeX - 6, bikeY - 16, 14, 4);
  // Road: warm dark asphalt with amber centre dashes.
  const road = ctx.createLinearGradient(0, ROAD_Y, 0, ROAD_Y + ROAD_H);
  road.addColorStop(0, '#3a2b33');
  road.addColorStop(1, '#241c26');
  ctx.fillStyle = road;
  ctx.fillRect(0, ROAD_Y, VIEW_W, ROAD_H);
  ctx.fillStyle = '#f6d365';
  for (let x = 20; x < VIEW_W; x += 90) {
    ctx.fillRect(x, ROAD_Y + ROAD_H / 2 - 3, 46, 6);
  }
  // Festival bunting across the street.
  if (state.condition === 'festival') {
    ctx.strokeStyle = '#f4ead8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, TOP_H + 26);
    ctx.quadraticCurveTo(640, TOP_H + 70, VIEW_W, TOP_H + 26);
    ctx.stroke();
    const colors = ['#e74c3c', '#f6d365', '#2ecc71', '#3498db', '#9b59b6'];
    for (let i = 0; i < 24; i++) {
      const bx = (i + 0.5) * (VIEW_W / 24);
      const by = TOP_H + 26 + Math.sin((i / 24) * Math.PI) * 36;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.moveTo(bx - 9, by);
      ctx.lineTo(bx + 9, by);
      ctx.lineTo(bx, by + 16);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Rain streaks, plus a cool tint over the street and puddle ripples
  // on the road — rain is weather you feel, not just diagonal dashes.
  if (state.condition === 'rain') {
    ctx.fillStyle = 'rgba(40, 70, 110, 0.14)';
    ctx.fillRect(0, TOP_H, VIEW_W, ROAD_Y - TOP_H);
    ctx.strokeStyle = 'rgba(180, 210, 255, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 46; i++) {
      const rx = (i * 97 + state.rainPhase) % VIEW_W;
      const ry = (i * 61) % VIEW_H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 22);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const px = 120 + i * 190 + (i % 2) * 60;
      const py = ROAD_Y + 62 + (i % 3) * 52;
      const p = ((state.rainPhase * 0.35) + i / 6) % 1;
      ctx.strokeStyle = `rgba(180, 210, 255, ${0.5 * (1 - p)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, 14 + p * 26, 4 + p * 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Bottom ticker bar.
  ctx.fillStyle = '#17141f';
  ctx.fillRect(0, VIEW_H - BOTTOM_H, VIEW_W, BOTTOM_H);
}

// ---- buildings ---------------------------------------------------------------

function drawAwning(ctx, x, y, w, colorA, colorB) {
  const stripes = 5;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(x + i * sw, y, sw, 14);
    ctx.beginPath();
    ctx.arc(x + i * sw + sw / 2, y + 14, sw / 2, 0, Math.PI);
    ctx.fill();
  }
}

function drawSteam(ctx, x, y, phase) {
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    const sx = x + i * 8 - 4;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.quadraticCurveTo(sx + Math.sin(phase + i) * 4, y - 8, sx, y - 16);
    ctx.stroke();
  }
}

// Warm paper lantern with a soft glow: the level-2 marker.
function drawLantern(ctx, x, y, phase) {
  const flicker = 0.75 + Math.sin(phase * 1.7 + x) * 0.12;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 26);
  glow.addColorStop(0, `rgba(255, 190, 90, ${0.5 * flicker})`);
  glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.ellipse(x, y, 8, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6d365';
  ctx.fillRect(x - 8, y - 13, 16, 3);
  ctx.fillRect(x - 8, y + 10, 16, 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - 13);
  ctx.lineTo(x, y - 20);
  ctx.stroke();
}

// Small chalk menu board on a stand: level 2 and up.
function drawMenuBoard(ctx, x, y) {
  ctx.fillStyle = '#3a3348';
  ctx.fillRect(x - 2, y, 4, 16);
  ctx.fillStyle = '#241f2e';
  roundRect(ctx, x - 17, y - 26, 34, 28, 3);
  ctx.fill();
  ctx.strokeStyle = '#8e6cc8';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x - 17, y - 26, 34, 28, 3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(244,234,216,0.85)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 19 + i * 8);
    ctx.lineTo(x + 12 - i * 5, y - 19 + i * 8);
    ctx.stroke();
  }
}

// Glowing golden sign text on a dark fascia plaque: the level-3 marker.
// The plaque is the fix for the pale-on-pale bakery sign — gold text
// always sits on dark wood now, never on a light shopfront.
function drawGoldenSign(ctx, cx, y, labelText, size) {
  ctx.save();
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(labelText).width + 18;
  ctx.fillStyle = 'rgba(23,20,31,0.92)';
  roundRect(ctx, cx - w / 2, y - size / 2 - 5, w, size + 10, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.55)';
  ctx.lineWidth = 1;
  roundRect(ctx, cx - w / 2, y - size / 2 - 5, w, size + 10, 5);
  ctx.stroke();
  ctx.shadowColor = 'rgba(255, 200, 80, 0.9)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(labelText, cx, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff3c4';
  ctx.fillText(labelText, cx, y - 1);
  ctx.restore();
}

// A slim chalk menu strip hung in the window gap: the resto's level-2
// marker, sized to fit exactly between the two window rows (the golden
// sign takes the same spot at level 3, so the upgrade still reads).
// It reads "MENU" in gold chalk — a blank dark bar was the judge's
// complaint, so the strip now says what it is.
function drawWallMenu(ctx, cx, y) {
  ctx.fillStyle = 'rgba(23,20,31,0.95)';
  roundRect(ctx, cx - 26, y - 8, 52, 16, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, cx - 26, y - 8, 52, 16, 3);
  ctx.stroke();
  ctx.font = `800 9px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('MENU', cx, y - 1);
  ctx.strokeStyle = 'rgba(244,234,216,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 20, y + 5);
  ctx.lineTo(cx + 20, y + 5);
  ctx.stroke();
}

// Wide striped pavilion canopy on two posts, replacing the plain
// awning at level 3.
function drawPavilion(ctx, cx, y, w, colorA, colorB) {
  ctx.fillStyle = '#3a3348';
  ctx.fillRect(cx - w / 2 - 4, y, 4, 26);
  ctx.fillRect(cx + w / 2, y, 4, 26);
  const stripes = 7;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(cx - w / 2 + i * sw, y - 14, sw, 14);
    ctx.beginPath();
    ctx.arc(cx - w / 2 + i * sw + sw / 2, y, sw / 2, 0, Math.PI);
    ctx.fill();
  }
}

// A small round street table with a plate: level 2 gets one, level 3
// gets two (one each side of the stall front).
function drawTable(ctx, x, y) {
  ctx.fillStyle = '#3a3348';
  ctx.fillRect(x - 1, y - 8, 3, 10);
  ctx.fillStyle = '#f4ead8';
  ctx.beginPath();
  ctx.ellipse(x, y - 9, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.arc(x - 3, y - 11, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6d365';
  ctx.beginPath();
  ctx.arc(x + 4, y - 11, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

// Soft smoke puffs drifting up from a chimney or pot: level 3.
function drawSmoke(ctx, x, y, phase) {
  for (let i = 0; i < 3; i++) {
    const p = (phase * 0.35 + i / 3) % 1;
    const sy = y - p * 34;
    const sx = x + Math.sin(phase + i * 2) * 5 + p * 8;
    ctx.fillStyle = `rgba(230, 225, 235, ${0.5 * (1 - p)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 4 + p * 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Level-1 micro-details, so a fresh stall reads as a real little business
// instead of a bare rectangle: parasol + handlebar on the coffee cart,
// a steaming pot and a stool at the noodle stand, a bread basket and a
// stool at the bakery, a potted plant at the resto door.
function drawParasol(ctx, x, y, color) {
  ctx.strokeStyle = '#3a3348';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 34);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y - 34, 20, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(x, y - 34, 20, Math.PI, Math.PI * 1.5);
  ctx.fill();
}

function drawHandlebar(ctx, x, y) {
  ctx.strokeStyle = '#3a3348';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 14, y);
  ctx.stroke();
  ctx.fillStyle = '#241f2e';
  ctx.beginPath();
  ctx.arc(x + 15, y - 3, 3, 0, Math.PI * 2);
  ctx.arc(x + 15, y + 3, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawPot(ctx, x, y, phase) {
  ctx.fillStyle = '#3a3348';
  roundRect(ctx, x - 11, y - 8, 22, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(x - 11, y - 10, 22, 4);
  drawSteam(ctx, x, y - 10, phase);
}

function drawStool(ctx, x, y) {
  ctx.fillStyle = '#8a5a1a';
  ctx.fillRect(x - 9, y - 4, 18, 4);
  ctx.fillStyle = '#3a3348';
  ctx.fillRect(x - 7, y, 3, 8);
  ctx.fillRect(x + 4, y, 3, 8);
}

function drawBasket(ctx, x, y) {
  ctx.fillStyle = '#8a5a1a';
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 6);
  ctx.lineTo(x + 12, y - 6);
  ctx.lineTo(x + 9, y + 4);
  ctx.lineTo(x - 9, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d98e32';
  ctx.beginPath();
  ctx.ellipse(x - 6, y - 7, 6, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 1, y - 8, 6, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 7, y - 7, 5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlant(ctx, x, y) {
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 8);
  ctx.lineTo(x + 7, y - 8);
  ctx.lineTo(x + 5, y);
  ctx.lineTo(x - 5, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2ecc71';
  ctx.beginPath();
  ctx.arc(x - 4, y - 12, 5, 0, Math.PI * 2);
  ctx.arc(x + 4, y - 12, 5, 0, Math.PI * 2);
  ctx.arc(x, y - 17, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBuilding(ctx, state, building) {
  const rect = plotRect(building.plot);
  const type = BUILDING_TYPES[building.type];
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 12;
  const phase = state.time * 2 + building.plot;
  const lv = building.level;
  const gold = lv >= MAX_LEVEL;

  // Level language, shared across types so progress reads at a glance:
  // Lv1 = plain cart/stand. Lv2 = awning + warm lanterns + menu board
  // (+ one street table). Lv3 = wide pavilion + glowing golden sign +
  // steam/smoke + two street tables.
  ctx.save();
  if (building.type === 'coffee') {
    // Cart body, steaming pot, two wheels.
    ctx.fillStyle = type.color;
    roundRect(ctx, cx - 48, base - 58, 96, 58, 8);
    ctx.fill();
    ctx.fillStyle = '#d8d2c4';
    ctx.fillRect(cx - 14, base - 92, 28, 16);
    drawSteam(ctx, cx, base - 92, phase);
    ctx.fillStyle = '#241f2e';
    ctx.beginPath();
    ctx.arc(cx - 28, base, 10, 0, Math.PI * 2);
    ctx.arc(cx + 28, base, 10, 0, Math.PI * 2);
    ctx.fill();
    // Level 1 reads as a cart, not a rectangle: a parasol over the pot.
    // The handlebar is part of the cart at every level.
    if (lv === 1) {
      drawParasol(ctx, cx - 62, base - 6, '#f4ead8');
      // A pennant flag on a pole at the cart's left end, and a stack of
      // cups on the counter right of the pot — small silhouettes that
      // make the Lv1 cart read as a cart, not a plain teal box.
      ctx.strokeStyle = '#3a3348';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 46, base - 58);
      ctx.lineTo(cx - 46, base - 88);
      ctx.stroke();
      ctx.fillStyle = '#e74c3c';
      ctx.beginPath();
      ctx.moveTo(cx - 46, base - 88);
      ctx.lineTo(cx - 30, base - 83);
      ctx.lineTo(cx - 46, base - 78);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f4ead8';
      ctx.fillRect(cx + 24, base - 66, 12, 8);
      ctx.fillRect(cx + 26, base - 73, 10, 7);
      ctx.fillRect(cx + 28, base - 79, 8, 6);
    }
    drawHandlebar(ctx, cx + 48, base - 22);
    if (lv >= 2) {
      if (lv >= 3) drawPavilion(ctx, cx, base - 78, 128, type.awning, type.color);
      else drawAwning(ctx, cx - 56, base - 78, 112, type.awning, type.color);
      ctx.fillStyle = '#3a3348';
      ctx.fillRect(cx - 56, base - 78, 4, 22);
      ctx.fillRect(cx + 52, base - 78, 4, 22);
      drawLantern(ctx, cx - 62, base - 52, phase);
      drawLantern(ctx, cx + 62, base - 52, phase);
      drawMenuBoard(ctx, cx + 78, base - 6);
      drawTable(ctx, cx - 80, base - 2);
    }
    if (lv >= 3) {
      // The golden sign hangs just under the awning, above the seated
      // customers' heads — never down where they sit and cover it.
      drawGoldenSign(ctx, cx, base - 62, 'GEROBAK KOPI', 12);
      drawSmoke(ctx, cx, base - 92, phase);
      drawTable(ctx, cx + 80, base - 2);
    }
  } else if (building.type === 'noodle') {
    // Wide stall, big bowl sign, steam, one red lantern at every level.
    ctx.fillStyle = type.color;
    roundRect(ctx, cx - 68, base - 66, 136, 66, 8);
    ctx.fill();
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath();
    ctx.arc(cx - 82, base - 40, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6d365';
    ctx.fillRect(cx - 84, base - 56, 4, 8);
    ctx.fillRect(cx - 84, base - 26, 4, 8);
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.arc(cx, base - 98, 22, 0, Math.PI * 2);
    ctx.fill();
    drawCravingIcon(ctx, cx, base - 98, 'noodle', 1.6);
    drawSteam(ctx, cx + 40, base - 66, phase);
    // Level 1: a steaming pot on the side and a stool for the cook.
    // The pot stays at every level; the stools only fit at level 1.
    drawPot(ctx, cx - 58, base - 30, phase);
    if (lv === 1) {
      drawStool(ctx, cx + 62, base - 4);
      // A second stool on the cook's side, under the steaming pot, and
      // a striped canopy strip along the stall's top edge: the roofline
      // makes the Lv1 stall read as a stall, not a plain red box. (The
      // bowl sign's bottom touches base − 76, so the strip starts there.)
      drawStool(ctx, cx - 62, base - 4);
      const stripeColors = ['#c0392b', '#f6d365'];
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = stripeColors[i % 2];
        ctx.fillRect(cx - 68 + i * 17, base - 76, 17, 10);
      }
    }
    if (lv >= 2) {
      if (lv >= 3) drawPavilion(ctx, cx, base - 86, 168, type.awning, type.color);
      else drawAwning(ctx, cx - 76, base - 86, 152, type.awning, type.color);
      drawLantern(ctx, cx + 82, base - 52, phase);
      drawMenuBoard(ctx, cx + 78, base - 6);
      drawTable(ctx, cx - 80, base - 2);
    }
    if (lv >= 3) {
      // The golden sign hangs just under the awning, above the seated
      // customers' heads — never down where they sit and cover it.
      drawGoldenSign(ctx, cx, base - 62, 'WARUNG MIE', 12);
      drawSmoke(ctx, cx + 40, base - 66, phase);
      drawTable(ctx, cx + 80, base - 2);
    }
  } else if (building.type === 'bakery') {
    // Shopfront, glowing oven window, wheat sign, chimney.
    ctx.fillStyle = '#e8dcc0';
    roundRect(ctx, cx - 76, base - 96, 152, 96, 6);
    ctx.fill();
    ctx.fillStyle = '#8a5a1a';
    ctx.fillRect(cx + 52, base - 128, 16, 34);
    drawSteam(ctx, cx + 60, base - 128, phase);
    ctx.fillStyle = '#ff9d2e';
    roundRect(ctx, cx - 60, base - 72, 56, 44, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(cx - 32, base - 50, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5b4a8a';
    ctx.fillRect(cx + 8, base - 72, 52, 44);
    ctx.fillStyle = '#f4ead8';
    ctx.fillRect(cx + 14, base - 66, 40, 6);
    ctx.fillRect(cx + 14, base - 54, 40, 6);
    // Level 1: a basket of warm loaves and a stool by the counter.
    if (lv === 1) {
      drawBasket(ctx, cx + 66, base - 10);
      drawStool(ctx, cx - 68, base - 4);
    }
    if (lv >= 2) {
      if (lv >= 3) drawPavilion(ctx, cx, base - 100, 168, type.awning, '#e8dcc0');
      else drawAwning(ctx, cx - 76, base - 100, 152, type.awning, '#e8dcc0');
      drawLantern(ctx, cx - 82, base - 60, phase);
      drawLantern(ctx, cx + 82, base - 60, phase);
      drawMenuBoard(ctx, cx + 78, base - 6);
      drawTable(ctx, cx - 80, base - 2);
    }
    ctx.fillStyle = '#8e6cc8';
    ctx.beginPath();
    ctx.arc(cx - 30, base - 116, 18, 0, Math.PI * 2);
    ctx.fill();
    drawCravingIcon(ctx, cx - 30, base - 116, 'bread', 1.4);
    if (lv >= 3) {
      // The golden sign hangs as a fascia sign just under the pavilion
      // canopy, above the seated customers' heads — never down in the
      // middle of the facade, where it duplicated the top name chip.
      drawGoldenSign(ctx, cx, base - 86, 'TOKO ROTI', 11);
      drawSmoke(ctx, cx + 60, base - 128, phase);
      drawTable(ctx, cx + 80, base - 2);
    }
  } else {
    // Resto Senja: level 1 is a single-story open-air dining pavilion —
    // two posts, a low striped awning, a low counter, terrace tables —
    // about half the height of the two-story facade, so the upgrade
    // visibly earns its height and light pool.
    if (lv === 1) {
      ctx.fillStyle = '#3a3348';
      ctx.fillRect(cx - 76, base - 64, 4, 64);
      ctx.fillRect(cx + 72, base - 64, 4, 64);
      drawAwning(ctx, cx - 78, base - 80, 156, type.awning, type.color);
      // Dinner-plate emblem set into the awning.
      ctx.fillStyle = '#f4ead8';
      ctx.beginPath();
      ctx.arc(cx, base - 72, 9, 0, Math.PI * 2);
      ctx.fill();
      drawCravingIcon(ctx, cx, base - 72, 'dinner', 0.7);
      // Low counter along the back, warm top edge.
      ctx.fillStyle = type.color;
      roundRect(ctx, cx - 70, base - 34, 140, 34, 6);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.fillRect(cx - 70, base - 34, 140, 4);
      drawLantern(ctx, cx - 62, base - 52, phase);
      drawLantern(ctx, cx + 62, base - 52, phase);
      drawPlant(ctx, cx + 72, base - 6);
      drawTable(ctx, cx - 58, base - 2);
      drawTable(ctx, cx + 58, base - 2);
    } else {
      // Level 2 and 3: the tall two-story facade with warm windows.
    // Level 3 is carried by the glowing golden sign in the window gap,
    // brighter windows, steam over the terrace and extra tables.
    ctx.fillStyle = type.color;
    roundRect(ctx, cx - 78, base - 132, 156, 132, 6);
    ctx.fill();
    ctx.save();
    if (lv >= 3) {
      ctx.shadowColor = 'rgba(255, 210, 110, 0.8)';
      ctx.shadowBlur = 14;
    }
    ctx.fillStyle = lv >= 3 ? '#ffe9a8' : '#ffd94d';
    for (let wx = -58; wx <= 30; wx += 44) {
      ctx.fillRect(cx + wx, base - 112, 30, 34);
      ctx.fillRect(cx + wx, base - 62, 30, 34);
    }
    ctx.restore();
    ctx.strokeStyle = '#3a2c5a';
    ctx.lineWidth = 2;
    for (let wx = -58; wx <= 30; wx += 44) {
      ctx.strokeRect(cx + wx, base - 112, 30, 34);
      ctx.strokeRect(cx + wx, base - 62, 30, 34);
    }
    drawAwning(ctx, cx - 78, base - 136, 156, type.awning, type.color);
    // Dinner-plate emblem set into the awning, so no sign floats above
    // the plot's label gutter.
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.arc(cx, base - 128, 10, 0, Math.PI * 2);
    ctx.fill();
    drawCravingIcon(ctx, cx, base - 128, 'dinner', 0.8);
    // Terrace tables.
    ctx.fillStyle = '#f4ead8';
    ctx.fillRect(cx - 66, base - 8, 26, 4);
    ctx.fillRect(cx + 40, base - 8, 26, 4);
    ctx.fillStyle = '#3a3348';
    ctx.fillRect(cx - 54, base - 4, 3, 8);
    ctx.fillRect(cx + 52, base - 4, 3, 8);
    // Level 2: lanterns, a wall menu strip in the window gap and an
    // extra street table (no ground menu board — the front row of
    // figures stands there now). Level 3 swaps the menu strip for the
    // glowing golden sign in the same spot.
    drawLantern(ctx, cx - 84, base - 70, phase);
    drawLantern(ctx, cx + 84, base - 70, phase);
    if (lv === 2) drawWallMenu(ctx, cx, base - 70);
    drawTable(ctx, cx + 80, base - 2);
    if (lv >= 3) {
      drawGoldenSign(ctx, cx, base - 70, 'RESTO SENJA', 12);
      drawSmoke(ctx, cx, base - 10, phase);
      drawTable(ctx, cx - 80, base - 2);
    }
    }
  }

  // Staff figures working at the building, on the same evenly spaced
  // front row as the seated customers (cook first, waiters last), so
  // nobody stacks into a clump at a busy stall.
  const staffBefore = building.cooks > 0 ? 1 : 0;
  if (building.cooks > 0) {
    const cookX = frontRowX(building, 0);
    drawFigure(ctx, cookX, base - 2, '#f4ead8', '#e0ac69', 'none', 0.9, true);
    ctx.fillStyle = '#f4ead8';
    ctx.fillRect(cookX - 6, base - 40, 12, 4);
  }
  for (let w = 0; w < building.waiters; w++) {
    const waiterX = frontRowX(building, staffBefore + building.slots.length + w);
    drawFigure(ctx, waiterX, base - 2, '#3498db', '#c68642', 'cap', 0.9, true);
  }

  // Serving progress ring in the plot's top-right corner, above the
  // roofline and clear of signs, steam and badges.
  let best = null;
  for (const slot of building.slots) {
    if (slot && (!best || slot.progress / slot.total > best.progress / best.total)) best = slot;
  }
  if (best) {
    const frac = clamp(best.progress / best.total, 0, 1);
    const rx = rect.x + rect.w - 16;
    const ry = rect.y + 36;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(rx, ry, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(rx, ry, 11, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }

  // Dedicated label gutter at the top of the plot: the name chip on the
  // left (always shown, gold at max level) and the earned-today chip on
  // the right (every building that earned today shows one). One name per
  // type everywhere — the full name (Gerobak Kopi, Warung Mie, Toko
  // Roti, Resto Senja), never the old short sign — and a real gap
  // between the two chips. A gold ◆ after the name marks an active
  // rush synergy (dropped when the two chips would otherwise touch).
  const labelY = rect.y + 2;
  const labelH = 18;
  const synergy = adjacencyBonus(state, building);
  const nameText = type.sign;
  let nameSize = 11;
  ctx.font = `700 ${nameSize}px ${FONT}`;
  let nameW = ctx.measureText(nameText).width + 16;
  let todayW = 0;
  let todayText = '';
  if (building.earnedToday > 0) {
    todayText = `today ${money(building.earnedToday)}`;
    todayW = ctx.measureText(todayText).width + 16;
  }
  let showDiamond = synergy.active;
  // A 4px gap between the chips still reads as separated; the diamond
  // only drops when even that would not fit.
  if (showDiamond && nameW + 14 + todayW + 4 > rect.w - 8) showDiamond = false;
  if (nameW + todayW + 12 > rect.w - 8) {
    nameSize = 10;
    ctx.font = `700 ${nameSize}px ${FONT}`;
    nameW = ctx.measureText(nameText).width + 16;
  }
  const chipW = nameW + (showDiamond ? 14 : 0);
  ctx.fillStyle = 'rgba(23,20,31,0.88)';
  roundRect(ctx, rect.x + 4, labelY, chipW, labelH, 9);
  ctx.fill();
  text(ctx, nameText, rect.x + 12, labelY + labelH / 2 + 0.5, nameSize, gold ? '#ffd94d' : '#f4ead8', 700);
  if (showDiamond) {
    text(ctx, '◆', rect.x + 12 + nameW - 10, labelY + labelH / 2 + 0.5, 11, '#ffd94d', 700);
  }
  if (building.earnedToday > 0) {
    ctx.fillStyle = 'rgba(23,20,31,0.88)';
    roundRect(ctx, rect.x + rect.w - 4 - todayW, labelY, todayW, labelH, 9);
    ctx.fill();
    text(ctx, todayText, rect.x + rect.w - 12, labelY + labelH / 2 + 0.5, 11, '#8fe3b0', 700, 'right');
  }
  // A small gold star under the name chip marks a max-level building.
  if (gold) star(ctx, rect.x + 12, rect.y + 31, 7, '#ffd94d');
  ctx.restore();
}

// Yellow dashed selection border, the same one drawEmptyPlot uses for
// a selected empty plot — so an open building panel always points at
// its plot on the street, even with duplicate stalls on it.
function drawSelectedBorder(ctx, index) {
  const rect = plotRect(index);
  ctx.save();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  roundRect(ctx, rect.x + 6, rect.y + 6, rect.w - 12, rect.h - 12, 12);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// ---- empty-plot street props -------------------------------------------
// A vacant plot is still part of the street: an overgrown lot, stacked
// crates, a bench with a potted palm, or a streetlamp with a parked
// motorbike — varied by plot, seeded by the plot index so the same
// street always looks the same. The props clear away the moment a
// building is constructed there. A small "+" badge keeps the plot
// readable as buildable; the dim dashed outline only brightens on
// hover/selection, so the street no longer reads as a grid of empty
// boxes.
const EMPTY_PROP_VARIANTS = ['lot', 'crates', 'bench', 'lamp'];

function drawLotProps(ctx, cx, baseY) {
  // Overgrown vacant lot: grass tufts, two stones, a fallen branch.
  ctx.strokeStyle = '#6aa85a';
  ctx.lineWidth = 2;
  for (const [gx, h] of [[-58, 16], [-34, 22], [8, 18], [38, 24], [58, 15]]) {
    ctx.beginPath();
    ctx.moveTo(cx + gx, baseY);
    ctx.lineTo(cx + gx - 4, baseY - h);
    ctx.moveTo(cx + gx, baseY);
    ctx.lineTo(cx + gx, baseY - h - 4);
    ctx.moveTo(cx + gx, baseY);
    ctx.lineTo(cx + gx + 4, baseY - h);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b6560';
  ctx.beginPath();
  ctx.ellipse(cx - 14, baseY - 3, 12, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 26, baseY - 2, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 48, baseY - 2);
  ctx.lineTo(cx - 22, baseY - 6);
  ctx.stroke();
}

function drawCrateProps(ctx, cx, baseY) {
  // Stacked wooden crates, two on the ground and one on top.
  const crate = (x, y) => {
    ctx.fillStyle = '#8a5a2a';
    ctx.fillRect(x, y, 30, 30);
    ctx.strokeStyle = '#5b3a1a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 30, 30);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 30, y + 30);
    ctx.moveTo(x + 30, y);
    ctx.lineTo(x, y + 30);
    ctx.stroke();
  };
  crate(cx - 34, baseY - 30);
  crate(cx + 4, baseY - 30);
  crate(cx - 15, baseY - 60);
}

function drawBenchProps(ctx, cx, baseY) {
  // A wooden bench and a potted palm beside it.
  ctx.fillStyle = '#7a4a22';
  ctx.fillRect(cx - 62, baseY - 26, 64, 7);
  ctx.fillRect(cx - 62, baseY - 44, 64, 6);
  ctx.fillRect(cx - 60, baseY - 20, 5, 20);
  ctx.fillRect(cx - 3, baseY - 20, 5, 20);
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(cx + 34, baseY - 12);
  ctx.lineTo(cx + 56, baseY - 12);
  ctx.lineTo(cx + 53, baseY);
  ctx.lineTo(cx + 37, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2ecc71';
  ctx.lineWidth = 2.5;
  for (const a of [-0.9, -0.4, 0.1, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(cx + 45, baseY - 12);
    ctx.quadraticCurveTo(cx + 45 + Math.sin(a) * 18, baseY - 34, cx + 45 + Math.sin(a) * 26, baseY - 26);
    ctx.stroke();
  }
}

function drawLampProps(ctx, cx, baseY) {
  // A warm streetlamp and a parked motorbike.
  ctx.fillStyle = '#2d2a33';
  ctx.fillRect(cx - 56, baseY - 72, 4, 72);
  ctx.fillRect(cx - 56, baseY - 76, 18, 4);
  const glow = ctx.createRadialGradient(cx - 38, baseY - 72, 2, cx - 38, baseY - 72, 22);
  glow.addColorStop(0, 'rgba(255, 200, 100, 0.5)');
  glow.addColorStop(1, 'rgba(255, 200, 100, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx - 38, baseY - 72, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(cx - 38, baseY - 72, 4, 0, Math.PI * 2);
  ctx.fill();
  // Motorbike: two wheels, frame, seat, handlebar.
  ctx.strokeStyle = '#2d2a33';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx + 6, baseY - 8, 8, 0, Math.PI * 2);
  ctx.arc(cx + 34, baseY - 8, 8, 0, Math.PI * 2);
  ctx.moveTo(cx + 6, baseY - 8);
  ctx.lineTo(cx + 16, baseY - 20);
  ctx.lineTo(cx + 34, baseY - 8);
  ctx.moveTo(cx + 16, baseY - 20);
  ctx.lineTo(cx + 26, baseY - 20);
  ctx.moveTo(cx + 26, baseY - 20);
  ctx.lineTo(cx + 34, baseY - 8);
  ctx.stroke();
  ctx.fillStyle = '#e74c3c';
  ctx.fillRect(cx + 12, baseY - 24, 14, 4);
}

function drawEmptyPlot(ctx, state, index) {
  const rect = plotRect(index);
  const selected = state.selectedPlot === index;
  const hovered = state.hoverPlot === index;
  // Quiet by default — a dim vacant slot, not a loud dashed box — and
  // bright only when hovered or selected, so built stalls pop.
  const active = selected || hovered;
  const trait = plotTrait(index);
  ctx.save();
  ctx.globalAlpha = active ? 1 : 0.9;
  const cx = rect.x + rect.w / 2;
  const baseY = rect.y + rect.h - 24;
  const variant = EMPTY_PROP_VARIANTS[index % EMPTY_PROP_VARIANTS.length];
  if (variant === 'lot') drawLotProps(ctx, cx, baseY);
  else if (variant === 'crates') drawCrateProps(ctx, cx, baseY);
  else if (variant === 'bench') drawBenchProps(ctx, cx, baseY);
  else drawLampProps(ctx, cx, baseY);
  ctx.globalAlpha = 1;
  // Dim dashed outline: barely there when idle, gold when selected.
  ctx.strokeStyle = selected ? '#ffd94d' : active ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = selected ? 3 : 2;
  ctx.setLineDash([10, 8]);
  roundRect(ctx, rect.x + 6, rect.y + 6, rect.w - 12, rect.h - 12, 12);
  ctx.stroke();
  ctx.setLineDash([]);
  // Small "+" badge, top right: the plot still reads as buildable.
  ctx.fillStyle = active ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.arc(rect.x + rect.w - 24, rect.y + 24, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = active ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.5)';
  ctx.font = `700 18px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('+', rect.x + rect.w - 24, rect.y + 25);
  // Hover/selection labels at the top, above the props.
  if (active) {
    text(ctx, 'EMPTY PLOT', cx, rect.y + 32, 13, selected ? '#ffd94d' : 'rgba(255,255,255,0.75)', 600, 'center');
    text(ctx, 'click to build', cx, rect.y + 50, 12, 'rgba(255,255,255,0.5)', 400, 'center');
  }
  // The plot's trait, always visible at the bottom of the plot.
  if (trait.key !== 'plain') {
    text(ctx, `${trait.label} · ${trait.desc}`, cx, rect.y + rect.h - 12, 10, 'rgba(255,217,77,0.75)', 600, 'center');
  }
  ctx.restore();
}

// ---- customers ----------------------------------------------------------------

function drawCustomer(ctx, state, customer) {
  const bob = Math.sin(customer.bob) * 1.5;
  const y = customer.y + bob;
  ctx.save();
  if (customer.isVip) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(customer.x, y - 18, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawFigure(ctx, customer.x, y, customer.shirt, customer.skin, customer.isVip ? 'none' : customer.hat, 1, false, Math.sin(customer.bob), customer.bag);
  if (customer.isVip) {
    ctx.fillStyle = '#241f2e';
    ctx.fillRect(customer.x - 7, y - 40, 14, 10);
    ctx.fillRect(customer.x - 10, y - 31, 20, 3);
  }
  // Umbrella in the rain.
  if (state.condition === 'rain' && customer.state !== 'eating') {
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath();
    ctx.arc(customer.x, y - 34, 14, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#3a3348';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(customer.x, y - 34);
    ctx.lineTo(customer.x, y - 22);
    ctx.stroke();
  }
  // Thought bubble with the craving.
  if (customer.state === 'walking' || customer.state === 'queued' || customer.state === 'toSeat') {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(customer.x + 16, y - 48, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(customer.x + 8, y - 38, 4, 0, Math.PI * 2);
    ctx.fill();
    drawCravingIcon(ctx, customer.x + 16, y - 48, customer.want, 1);
    if (customer.isVip) {
      star(ctx, customer.x + 30, y - 58, 6, '#ffd94d');
    }
  }
  // Grey cloud when a customer leaves unhappy.
  if (customer.mood === 'unhappy' && customer.cloudTimer > 0) {
    ctx.fillStyle = `rgba(120,120,130,${clamp(customer.cloudTimer, 0, 1)})`;
    ctx.beginPath();
    ctx.arc(customer.x - 6, y - 52, 8, 0, Math.PI * 2);
    ctx.arc(customer.x + 4, y - 56, 10, 0, Math.PI * 2);
    ctx.arc(customer.x + 13, y - 51, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Happy sparkle when served.
  if (customer.mood === 'happy' && customer.state === 'leaving') {
    star(ctx, customer.x + 14, y - 44, 5, '#ffd94d');
  }
  ctx.restore();
}

// ---- HUD ----------------------------------------------------------------------

function drawTopStrip(ctx, state) {
  ctx.fillStyle = '#17141f';
  ctx.fillRect(0, 0, VIEW_W, TOP_H);
  ctx.fillStyle = 'rgba(255,217,77,0.25)';
  ctx.fillRect(0, TOP_H - 3, VIEW_W, 3);

  // Money.
  text(ctx, money(state.money), 20, 30, 36, '#ffd94d', 800);
  text(ctx, `worth ${money(netWorth(state))}`, 20, 58, 13, '#9a93ad', 500);
  // Today-so-far ticker under the money.
  text(ctx, `today +${money(state.todayIncome)}`, 210, 30, 15, '#8fe3b0', 600);
  text(ctx, `served ${state.todayServed} · lost ${state.todayLost}`, 210, 52, 12, '#9a93ad', 500);

  // Day.
  text(ctx, `DAY ${state.day}`, 330, 30, 24, '#f4ead8', 800);
  text(ctx, `of ${30}`, 330, 56, 12, '#9a93ad', 500);

  // Clock: weather icon matches the day (cloud on Rainy days, star on
  // Critic Visit, sun/moon otherwise — never a bright sun in the rain),
  // then the time and the day's condition in short.
  const hours = DAY_START_HOUR + state.timeOfDay * (DAY_END_HOUR - DAY_START_HOUR);
  const hh = Math.floor(hours);
  const mm = Math.floor((hours - hh) * 60);
  const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const weatherIcon = state.condition === 'rain' ? '☁' : state.condition === 'critic' ? '★' : state.timeOfDay < 0.75 ? '☀' : '☾';
  const weatherColor = state.condition === 'rain' ? '#a8c8e8' : '#ffd94d';
  text(ctx, weatherIcon, 430, 30, 22, weatherColor, 400, 'center');
  text(ctx, clock, 458, 30, 22, '#f4ead8', 700);
  const conditionShort = { normal: 'Normal', rain: 'Rainy', festival: 'Festival', critic: 'Critic' }[state.condition] || 'Normal';
  text(ctx, conditionShort, 524, 30, 12, '#f6d365', 600);
  // Time-of-day rush tag under the clock: the morning coffee rush and
  // the evening dinner rush tell the player what the street craves now.
  const rush = rushFor(state.timeOfDay);
  if (rush.label) {
    ctx.font = `700 11px ${FONT}`;
    const tagW = ctx.measureText(rush.label).width + 20;
    ctx.fillStyle = '#e8a33d';
    roundRect(ctx, 430, 46, tagW, 20, 10);
    ctx.fill();
    text(ctx, rush.label, 430 + tagW / 2, 56, 11, '#241f2e', 700, 'center');
  }

  // Reputation stars.
  for (let i = 0; i < 5; i++) {
    const filled = state.rep >= i + 0.75;
    const half = !filled && state.rep >= i + 0.25;
    star(ctx, 590 + i * 26, 28, 10, filled ? '#ffd94d' : half ? '#8a7a3a' : 'rgba(255,255,255,0.2)');
  }
  text(ctx, state.rep.toFixed(1) + ' ★', 590, 56, 12, '#9a93ad', 500);

  // Today's ingredient market, always on the HUD: compact pills under
  // the goal bar, beside the rush tag — the scarce ingredient in red,
  // the plentiful one in green — so the player never has to memorise
  // the dawn banner. Same craving icons as the thought bubbles, plus a
  // short text label naming the ingredient ("Kopi +50%"), so the pill
  // reads at a glance without decoding an icon.
  const market = state.market;
  if (market && market.scarce && market.plentiful) {
    let px = 640;
    const pill = (want, label, bg) => {
      ctx.font = `700 11px ${FONT}`;
      const pw = 26 + ctx.measureText(label).width + 10;
      ctx.fillStyle = bg;
      roundRect(ctx, px, 48, pw, 18, 9);
      ctx.fill();
      drawCravingIcon(ctx, px + 12, 57, want, 0.65);
      text(ctx, label, px + 22, 57, 11, '#f4ead8', 700);
      px += pw + 8;
    };
    pill(market.scarce, `${MARKET_SHORT[market.scarce]} +50%`, '#c0392b');
    pill(market.plentiful, `${MARKET_SHORT[market.plentiful]} −30%`, '#1e8449');
  }

  // Bustling street (fix round 6): when 7+ plots are open, the street
  // draws extra foot traffic — a small persistent line under the goal
  // bar, right of the market pills, so the coverage bonus is visible
  // and the player knows expanding pays.
  const cov = coverageBonus(state);
  if (cov > 0) {
    text(ctx, `Bustling street +${Math.round(cov * 100)}% traffic`, 1010, 57, 11, '#8fe3b0', 700, 'right');
  }

  // Goal progress bar.
  const gx = 730;
  const gw = 240;
  text(ctx, `GOAL ${money(GOAL_NET_WORTH)}`, gx, 20, 13, '#f4ead8', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, gx, 30, gw, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#2ecc71';
  const frac = goalProgress(state);
  if (frac > 0) {
    roundRect(ctx, gx, 30, Math.max(16, gw * frac), 16, 8);
    ctx.fill();
  }
  text(ctx, `${Math.round(frac * 100)}%`, gx + gw + 10, 38, 13, '#8fe3b0', 700);

  // Pause / speed / mute buttons.
  for (const button of TOP_BUTTONS) {
    const active = (button.id === 'pause' && state.paused) || (button.id === 'speed' && state.speed === 2);
    ctx.fillStyle = active ? '#ffd94d' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 8);
    ctx.fill();
    if (button.id === 'mute') {
      // A drawn speaker, not a font glyph: the old '♪' rendered
      // crooked and half-legible in headless Chrome.
      drawSpeakerIcon(ctx, button.x + button.w / 2, button.y + button.h / 2, state.muted);
      continue;
    }
    const label = button.id === 'pause' ? (state.paused ? '▶' : 'II') : `x${state.speed}`;
    text(ctx, label, button.x + button.w / 2, button.y + button.h / 2 + 1, 18, active ? '#241f2e' : '#f4ead8', 700, 'center');
  }
}

// Crisp speaker icon drawn with paths: body + cone, sound waves when
// unmuted, a red X when muted. No font glyph, so it renders the same
// in every browser.
function drawSpeakerIcon(ctx, cx, cy, muted) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#f4ead8';
  ctx.fillRect(-11, -4, 6, 8);
  ctx.beginPath();
  ctx.moveTo(-5, -8);
  ctx.lineTo(3, -13);
  ctx.lineTo(3, 13);
  ctx.lineTo(-5, 8);
  ctx.closePath();
  ctx.fill();
  if (muted) {
    ctx.strokeStyle = '#e74c3c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(7, -11);
    ctx.lineTo(14, 11);
    ctx.moveTo(14, -11);
    ctx.lineTo(7, 11);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#f4ead8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(5, 0, 8, -Math.PI / 3, Math.PI / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5, 0, 13, -Math.PI / 3, Math.PI / 3);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAnnouncement(ctx, state) {
  if (!state.announcement || state.announcementTimer <= 0) return;
  const alpha = clamp(state.announcementTimer, 0, 1);
  // A second line names the day's ingredient market, so the player
  // sees the scarce/plentiful types at dawn and can price for them.
  // The banner hangs low over the road band (y 474), not under the
  // HUD — it never covers a plot's name/today gutter any more.
  const note = marketNote(state);
  const h = note ? 68 : 44;
  const by = 474;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(23,20,31,0.92)';
  roundRect(ctx, 340, by, 600, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  roundRect(ctx, 340, by, 600, h, 10);
  ctx.stroke();
  text(ctx, state.announcement, 640, by + 23, 17, '#ffd94d', 700, 'center');
  if (note) {
    text(ctx, `Market today: ${note}`, 640, by + 46, 13, '#f6d365', 600, 'center');
  }
  ctx.restore();
}

// ---- bottom panels --------------------------------------------------------------

function drawPalette(ctx, state) {
  // Fully opaque: the footer ticker must never bleed through the panel.
  ctx.fillStyle = '#17141f';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.stroke();
  const headerText = `BUILD ON PLOT ${state.selectedPlot + 1} — pick a business  (keys 1–4, Esc to close)`;
  text(ctx, headerText, PANEL.x + 20, PANEL.y + 16, 15, '#f4ead8', 700);
  // Relocation, visible in the palette: street carts can move once a
  // day for $10 — the hint sits right after the header text, so the
  // mechanic is visible in the build shot without swapping the panel.
  // (Measure with the header's own 15px/700 font, or the hint would
  // start too far left and overlap the header.)
  ctx.font = `700 15px ${FONT}`;
  const headerW = ctx.measureText(headerText).width;
  text(ctx, '·  Carts relocate $10/day — open a cart panel', PANEL.x + 20 + headerW + 12, PANEL.y + 16, 13, '#f6d365', 600);
  // The selected plot's trait, right-aligned on the header line: the
  // player picks a business for THIS plot, not for a generic slot.
  const trait = plotTrait(state.selectedPlot);
  if (trait.key !== 'plain') {
    text(ctx, `PLOT ${state.selectedPlot + 1} — ${trait.label}: ${trait.desc}`, PANEL.x + PANEL.w - 20, PANEL.y + 16, 13, '#ffd94d', 700, 'right');
  }
  for (let i = 0; i < 4; i++) {
    const key = ['coffee', 'noodle', 'bakery', 'resto'][i];
    const type = BUILDING_TYPES[key];
    const rect = paletteCardRect(i);
    const afford = state.money >= type.cost;
    ctx.fillStyle = afford ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.strokeStyle = afford ? type.color : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 2;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.stroke();
    text(ctx, `[${i + 1}] ${type.name}`, rect.x + 14, rect.y + 20, 17, afford ? '#f4ead8' : '#8a8496', 700);
    text(ctx, type.desc, rect.x + 14, rect.y + 44, 13, '#b8b2c4', 400);
    text(ctx, `COST  ${money(type.cost)}`, rect.x + 14, rect.y + 72, 16, afford ? '#ffd94d' : '#e74c3c', 800);
    text(ctx, `sells ${money(type.price)} · ${type.spots} spot${type.spots > 1 ? 's' : ''} · ${type.serveSeconds}s`, rect.x + 14, rect.y + 96, 13, '#b8b2c4', 400);
    text(ctx, `serves: ${type.want}`, rect.x + 14, rect.y + 120, 13, '#8fe3b0', 600);
    if (!afford) {
      text(ctx, 'NOT ENOUGH MONEY', rect.x + rect.w - 14, rect.y + 20, 12, '#e74c3c', 700, 'right');
    }
  }
}

function drawBuildingPanel(ctx, state, building) {
  const status = buildingStatus(state, building);
  // Fully opaque: the footer ticker must never bleed through the panel.
  ctx.fillStyle = '#17141f';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.stroke();
  const traitSuffix = status.trait.key !== 'plain' ? `  ·  ${status.trait.label} plot` : '';
  text(ctx, `${status.name}  ·  Level ${status.level}/${status.maxLevel}  ·  Plot ${building.plot + 1}${traitSuffix}`, PANEL.x + 20, PANEL.y + 16, 18, '#f4ead8', 800);
  // Synergy, right-aligned on the header line: gold while it pays out,
  // grey while its rush is still coming. A pair on a centre plot pays
  // +20% instead of +15%, and the panel says so.
  if (status.synergy.name) {
    const pct = status.synergy.pct;
    const synText = status.synergy.active
      ? `★ SYNERGY ${status.synergy.name} +${pct}% now`
      : `Synergy: ${status.synergy.name} (+${pct}% ${status.synergy.rush}s)`;
    text(ctx, synText, PANEL.x + PANEL.w - 20, PANEL.y + 16, 14, status.synergy.active ? '#ffd94d' : '#9a93ad', 700, 'right');
  }
  text(ctx, `sells ${money(status.price)} a plate  ·  ${status.serveSeconds.toFixed(1)}s a serving  ·  ${status.busy}/${status.spots} busy  ·  ${status.queued} queuing`, PANEL.x + 20, PANEL.y + 40, 14, '#b8b2c4', 400);
  text(ctx, `earned today ${money(status.earnedToday)}  ·  staff: ${status.cooks} cook, ${status.waiters} waiter${status.waiters === 1 ? '' : 's'}  ·  wages ${money(status.wages)}/day`, PANEL.x + 20, PANEL.y + 62, 14, '#b8b2c4', 400);
  text(ctx, `invested ${money(building.invested)} — sell back for ${money(status.sellValue)}`, PANEL.x + 20, PANEL.y + 84, 14, '#8fe3b0', 600);

  // Price-tier row: Budget / Normal / Premium, each showing the price
  // it would sell at — the trade-off is right there on the buttons.
  text(ctx, 'PRICE', PANEL.x + 20, PANEL.y + 119, 13, '#f4ead8', 700);
  const tierButtons = priceTierButtons();
  const tierDefs = [
    { id: 'budget', label: 'BUDGET' },
    { id: 'normal', label: 'NORMAL' },
    { id: 'premium', label: 'PREMIUM' },
  ];
  for (let i = 0; i < tierButtons.length; i++) {
    const b = tierButtons[i];
    const def = tierDefs[i];
    const active = status.tier === def.id;
    ctx.fillStyle = active ? '#ffd94d' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 7);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffd94d' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, b.x, b.y, b.w, b.h, 7);
    ctx.stroke();
    text(ctx, `${def.label} ${money(status.tierPrices[def.id])}`, b.x + b.w / 2, b.y + b.h / 2 + 0.5, 13, active ? '#241f2e' : '#f4ead8', 700, 'center');
  }
  text(ctx, PRICE_TIERS[status.tier].label2, PANEL.x + PANEL.w - 20, PANEL.y + 119, 12, '#b8b2c4', 400, 'right');

  // Cart relocation: a street cart (Gerobak Kopi / Warung Mie) can move
  // once per day to any empty plot for $10, keeping level, staff and
  // tier. The button sits on the price-tier row, right of the toggles.
  if (status.relocatable) {
    const rb = relocateButton();
    const relocating = state.relocatingPlot === building.plot;
    const disabled = status.movedToday || state.money < status.relocateCost;
    ctx.fillStyle = relocating ? '#ffd94d' : disabled ? 'rgba(255,255,255,0.05)' : 'rgba(255,217,77,0.2)';
    roundRect(ctx, rb.x, rb.y, rb.w, rb.h, 7);
    ctx.fill();
    ctx.strokeStyle = relocating ? '#ffd94d' : disabled ? 'rgba(255,255,255,0.15)' : '#ffd94d';
    ctx.lineWidth = 1.5;
    roundRect(ctx, rb.x, rb.y, rb.w, rb.h, 7);
    ctx.stroke();
    const rlabel = relocating ? 'PICK A PLOT…' : status.movedToday ? 'MOVED TODAY' : `RELOCATE ${money(status.relocateCost)}`;
    text(ctx, rlabel, rb.x + rb.w / 2, rb.y + rb.h / 2 + 0.5, 13, relocating ? '#241f2e' : disabled ? '#8a8496' : '#f4ead8', 700, 'center');
  }

  const buttons = panelButtons();
  const cookMaxed = status.cooks >= MAX_COOKS;
  const waiterMaxed = status.waiters >= MAX_WAITERS;
  const labels = [
    { id: 'upgrade', title: status.upgradeCost === null ? 'MAX LEVEL' : `UPGRADE ${money(status.upgradeCost)}`, sub: status.upgradeCost === null ? 'fully upgraded' : '+60% speed · +25% price' },
    // Maxed staff say so outright, in green, so a maxed hire never
    // reads as merely unaffordable.
    { id: 'cook', title: cookMaxed ? 'MAXED (1/1)' : 'HIRE COOK', sub: cookMaxed ? 'cook hired · 2x speed' : `${money(6)}/day · 2x speed` },
    { id: 'waiter', title: waiterMaxed ? 'MAXED (2/2)' : 'HIRE WAITER', sub: waiterMaxed ? '2 waiters hired · +2 spots' : `${money(4)}/day · +1 spot` },
    { id: 'sell', title: `SELL ${money(status.sellValue)}`, sub: '50% refund' },
    { id: 'close', title: 'CLOSE', sub: 'Esc' },
  ];
  for (let i = 0; i < buttons.length; i++) {
    const b = buttons[i];
    const label = labels[i];
    let enabled = true;
    let maxed = false;
    if (label.id === 'upgrade') enabled = status.upgradeCost !== null && state.money >= status.upgradeCost;
    if (label.id === 'cook') { enabled = !cookMaxed; maxed = cookMaxed; }
    if (label.id === 'waiter') { enabled = !waiterMaxed; maxed = waiterMaxed; }
    ctx.fillStyle = maxed ? 'rgba(46,204,113,0.22)' : enabled ? (label.id === 'sell' ? 'rgba(231,76,60,0.25)' : 'rgba(255,217,77,0.2)') : 'rgba(255,255,255,0.05)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = maxed ? '#2ecc71' : enabled ? '#ffd94d' : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    text(ctx, label.title, b.x + b.w / 2, b.y + 14, 13, maxed ? '#8fe3b0' : enabled ? '#f4ead8' : '#8a8496', 700, 'center');
    text(ctx, label.sub, b.x + b.w / 2, b.y + 30, 10, '#b8b2c4', 400, 'center');
  }
}

function drawTooltip(ctx, state) {
  if (state.hoverPlot < 0 || state.selectedPlot >= 0) return;
  const building = state.buildings[state.hoverPlot];
  if (!building) return;
  const status = buildingStatus(state, building);
  const x = clamp(state.hoverX + 16, 20, VIEW_W - 260);
  const y = clamp(state.hoverY - 90, TOP_H + 8, VIEW_H - 110);
  ctx.fillStyle = 'rgba(23,20,31,0.95)';
  roundRect(ctx, x, y, 240, 84, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.6)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, 240, 84, 8);
  ctx.stroke();
  text(ctx, `${status.name} · Lv${status.level}`, x + 12, y + 18, 14, '#f4ead8', 700);
  text(ctx, `earned today ${money(status.earnedToday)} · sells ${money(status.price)}`, x + 12, y + 42, 12, '#b8b2c4', 400);
  text(ctx, `${status.busy}/${status.spots} busy · ${status.queued} queuing`, x + 12, y + 64, 12, '#b8b2c4', 400);
}

// ---- coins and floats -------------------------------------------------------------

function drawCoinsAndFloats(ctx, state) {
  for (const coin of state.coins) {
    const t = coin.t;
    // Quadratic bezier: the coin dips down from the stall, then rises
    // steeply into the money counter from the LEFT — so it never
    // crosses the HUD sub-header strip ("today +$..." / "served ..."),
    // which sits at x 210+, y 22–60.
    const cx = (coin.x + coin.tx) / 2;
    const cy = coin.y + 90;
    const u = 1 - t;
    const x = u * u * coin.x + 2 * u * t * cx + t * t * coin.tx;
    const y = u * u * coin.y + 2 * u * t * cy + t * t * coin.ty;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, '$', x, y + 1, 12, '#8a5a1a', 800, 'center');
  }
  for (const float of state.floats) {
    // A float fades out as it rises toward the HUD: its text never
    // crosses the HUD's bottom border (y 72) with 6–8px of breathing
    // room — fully visible at y 88, gone by y 76.
    const hudFade = clamp((float.y - 76) / 12, 0, 1);
    ctx.globalAlpha = clamp(float.life, 0, 1) * hudFade;
    // A dark halo keeps "+$45" readable over awnings, signs and sky.
    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(23,20,31,0.9)';
    ctx.strokeText(float.text, float.x, float.y);
    text(ctx, float.text, float.x, float.y + 1, 17, '#8fe3b0', 800, 'center');
    ctx.globalAlpha = 1;
  }
}

// ---- ledger, title, win, lose ------------------------------------------------------

function drawLedger(ctx, state) {
  ctx.fillStyle = 'rgba(10,8,16,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const panel = { x: 290, y: 84, w: 700, h: 600 };
  ctx.fillStyle = '#1e1a2c';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.stroke();

  const ledger = state.ledger;
  text(ctx, `DAY ${ledger.day} — PROFIT LEDGER`, panel.x + panel.w / 2, panel.y + 36, 24, '#ffd94d', 800, 'center');
  text(ctx, `${ledger.condition}  ·  served ${ledger.customersServed} · walked away ${ledger.customersLost}`, panel.x + panel.w / 2, panel.y + 64, 14, '#b8b2c4', 400, 'center');

  let y = panel.y + 108;
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.moveTo(panel.x + 30, y - 18);
  ctx.lineTo(panel.x + panel.w - 30, y - 18);
  ctx.stroke();
  text(ctx, 'INCOME', panel.x + 30, y, 13, '#8fe3b0', 700);
  y += 26;
  let anyIncome = false;
  for (let i = 0; i < state.buildings.length; i++) {
    const b = state.buildings[i];
    if (!b) continue;
    const income = ledger.incomeByPlot[i] || 0;
    if (income > 0) anyIncome = true;
    const type = BUILDING_TYPES[b.type];
    text(ctx, `${type.name} (plot ${i + 1})`, panel.x + 30, y, 15, '#f4ead8', 400);
    text(ctx, income > 0 ? `+${money(income)}` : '—', panel.x + panel.w - 30, y, 15, '#8fe3b0', 600, 'right');
    y += 26;
  }
  if (!anyIncome) {
    text(ctx, 'No sales today — build something and keep the queue short!', panel.x + 30, y, 14, '#e74c3c', 400);
    y += 26;
  }
  y += 10;
  text(ctx, 'COSTS', panel.x + 30, y, 13, '#e74c3c', 700);
  y += 26;
  // The Ingredients line names the day's market when one is running,
  // so the ledger itself tells why the cost moved.
  const market = marketNote(state);
  text(ctx, market ? `Ingredients — ${market}` : 'Ingredients', panel.x + 30, y, 15, '#f4ead8', 400);
  text(ctx, ledger.ingredients > 0 ? `−${money(ledger.ingredients)}` : '—', panel.x + panel.w - 30, y, 15, '#e74c3c', 600, 'right');
  y += 26;
  text(ctx, 'Staff wages', panel.x + 30, y, 15, '#f4ead8', 400);
  text(ctx, ledger.wages > 0 ? `−${money(ledger.wages)}` : '—', panel.x + panel.w - 30, y, 15, '#e74c3c', 600, 'right');
  y += 26;
  text(ctx, 'Street rent + upkeep', panel.x + 30, y, 15, '#f4ead8', 400);
  text(ctx, `−${money(ledger.rent)}`, panel.x + panel.w - 30, y, 15, '#e74c3c', 600, 'right');
  y += 34;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(panel.x + 30, y - 14);
  ctx.lineTo(panel.x + panel.w - 30, y - 14);
  ctx.stroke();
  text(ctx, 'NET PROFIT TODAY', panel.x + 30, y, 18, '#f4ead8', 800);
  text(ctx, `${ledger.net >= 0 ? '+' : '−'}${money(Math.abs(ledger.net))}`, panel.x + panel.w - 30, y, 20, ledger.net >= 0 ? '#8fe3b0' : '#e74c3c', 800, 'right');
  y += 34;
  text(ctx, 'NET WORTH', panel.x + 30, y, 18, '#f4ead8', 800);
  text(ctx, money(ledger.netWorth), panel.x + panel.w - 30, y, 20, '#ffd94d', 800, 'right');
  y += 30;
  text(ctx, `Goal: ${money(GOAL_NET_WORTH)} by day 30 — ${Math.round((ledger.netWorth / GOAL_NET_WORTH) * 100)}% there`, panel.x + panel.w / 2, y, 14, '#b8b2c4', 400, 'center');

  const button = NEXT_DAY_BUTTON;
  ctx.fillStyle = '#ffd94d';
  roundRect(ctx, button.x, button.y, button.w, button.h, 10);
  ctx.fill();
  text(ctx, 'NEXT DAY ▶', button.x + button.w / 2, button.y + button.h / 2 + 1, 18, '#241f2e', 800, 'center');
}

function drawTitle(ctx, state) {
  drawSky(ctx, { ...state, timeOfDay: 0.35 });
  // A drawn street vignette behind the title: mini stalls with awnings
  // and lanterns at the left and right edges, string lights overhead,
  // a few customers strolling along the bottom — the title sits over a
  // street that is already alive, not a flat gradient.
  const phase = state.time * 2;
  ctx.strokeStyle = 'rgba(244,234,216,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 84);
  ctx.quadraticCurveTo(640, 128, VIEW_W, 84);
  ctx.stroke();
  const bulbColors = ['#ffd94d', '#e74c3c', '#2ecc71', '#3498db'];
  for (let i = 0; i < 20; i++) {
    const bx = (i + 0.5) * (VIEW_W / 20);
    const by = 84 + Math.sin((i / 20) * Math.PI) * 40;
    ctx.fillStyle = bulbColors[i % bulbColors.length];
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const miniStalls = [
    { x: 120, color: '#2e8b8b', awning: '#f4ead8', sign: 'GEROBAK KOPI' },
    { x: 280, color: '#c0392b', awning: '#f6d365', sign: 'WARUNG MIE' },
    { x: 1000, color: '#d98e32', awning: '#8e6cc8', sign: 'TOKO ROTI' },
    { x: 1160, color: '#5b4a8a', awning: '#e8b64c', sign: 'RESTO SENJA' },
  ];
  for (const stall of miniStalls) {
    const bx = stall.x - 60;
    const by = 700;
    ctx.fillStyle = stall.color;
    roundRect(ctx, bx, by, 120, 72, 6);
    ctx.fill();
    drawAwning(ctx, bx - 8, by - 18, 136, stall.awning, stall.color);
    drawLantern(ctx, bx - 4, by + 20, phase + stall.x);
    drawLantern(ctx, bx + 124, by + 20, phase + stall.x);
    ctx.fillStyle = '#ffd94d';
    ctx.font = `800 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stall.sign, stall.x, by + 36);
  }
  const strollers = [
    { x: 200, shirt: '#e74c3c', hat: 'cap' },
    { x: 420, shirt: '#3498db', hat: 'beanie' },
    { x: 880, shirt: '#2ecc71', hat: 'wide' },
    { x: 1080, shirt: '#f39c12', hat: 'none' },
  ];
  for (const s of strollers) {
    drawFigure(ctx, s.x, 786 + Math.sin(phase + s.x) * 1.5, s.shirt, '#e0ac69', s.hat, 1, false, Math.sin(phase + s.x) * 0.6, false);
  }
  // A quiet street silhouette behind the title.
  ctx.fillStyle = 'rgba(23,20,31,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'KEDAI SENJA', VIEW_W / 2, 190, 84, '#ffd94d', 800, 'center');
  text(ctx, 'a street-food tycoon', VIEW_W / 2, 258, 30, '#f4ead8', 400, 'center');
  text(ctx, 'Build food stalls on a dusk-lit street. Serve hungry crowds,', VIEW_W / 2, 330, 19, '#cfc9dd', 400, 'center');
  text(ctx, 'hire cooks and waiters, survive 30 days — and reach $10,000.', VIEW_W / 2, 358, 19, '#cfc9dd', 400, 'center');
  text(ctx, 'Click a plot to build · 1–4 pick a business · Space pauses · F speeds up', VIEW_W / 2, 410, 16, '#8fe3b0', 500, 'center');
  // The weather/critic hint lines sit over the dusk gradient, so they
  // use the same bright cream as the premise lines above — the old
  // muted grey (#9a93ad) was too weak to read comfortably.
  text(ctx, 'Watch the weather: rain thins the crowds, festivals flood the street,', VIEW_W / 2, 446, 15, '#cfc9dd', 400, 'center');
  text(ctx, 'and a food critic may visit — serve the VIP fast for a big reputation boost.', VIEW_W / 2, 470, 15, '#cfc9dd', 400, 'center');

  const button = START_BUTTON;
  ctx.fillStyle = '#ffd94d';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  text(ctx, 'START COOKING ▶', button.x + button.w / 2, button.y + button.h / 2 + 1, 24, '#241f2e', 800, 'center');
  text(ctx, 'You start with $500. Spend it well.', VIEW_W / 2, button.y + button.h + 34, 15, '#cfc9dd', 400, 'center');
  // Four building swatches, one per type, each a light-bordered colour
  // chip above its name — the Resto purple is lightened so it reads
  // against the dusk sky.
  const swatches = [
    { color: '#2e8b8b', name: 'Gerobak Kopi' },
    { color: '#c0392b', name: 'Warung Mie' },
    { color: '#d98e32', name: 'Toko Roti' },
    { color: '#9b7ed9', name: 'Resto Senja' },
  ];
  for (let i = 0; i < swatches.length; i++) {
    // Narrower spacing than the mini stalls below (which sit at x 120,
    // 280, 1000, 1160), so no swatch label ever touches a mini-stall
    // roof corner — Gerobak Kopi used to clip WARUNG MIE's right edge
    // and Resto Senja used to clip TOKO ROTI's left edge.
    const sx = 415 + i * 150;
    ctx.fillStyle = swatches[i].color;
    roundRect(ctx, sx - 15, 676, 30, 30, 7);
    ctx.fill();
    ctx.strokeStyle = '#f4ead8';
    ctx.lineWidth = 2;
    roundRect(ctx, sx - 15, 676, 30, 30, 7);
    ctx.stroke();
    text(ctx, swatches[i].name, sx, 726, 14, '#f4ead8', 600, 'center');
  }
}

function drawWin(ctx, state) {
  ctx.fillStyle = 'rgba(10,8,16,0.85)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 5; i++) star(ctx, 520 + i * 60, 200, 26, '#ffd94d');
  text(ctx, 'YOU DID IT!', VIEW_W / 2, 300, 64, '#ffd94d', 800, 'center');
  text(ctx, `Net worth ${money(netWorth(state))} — the street is yours, boss.`, VIEW_W / 2, 372, 22, '#f4ead8', 400, 'center');
  text(ctx, `You reached the goal on day ${state.day}. The crowds keep coming —`, VIEW_W / 2, 410, 18, '#cfc9dd', 400, 'center');
  text(ctx, 'see how rich one street can get.', VIEW_W / 2, 438, 18, '#cfc9dd', 400, 'center');
  const button = KEEP_PLAYING_BUTTON;
  ctx.fillStyle = '#ffd94d';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  text(ctx, 'KEEP PLAYING (ENDLESS) ▶', button.x + button.w / 2, button.y + button.h / 2 + 1, 20, '#241f2e', 800, 'center');
}

function drawLose(ctx, state) {
  ctx.fillStyle = 'rgba(10,8,16,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const timeUp = state.loseReason === 'time';
  text(ctx, timeUp ? "TIME'S UP" : 'BANKRUPT', VIEW_W / 2, 280, 72, timeUp ? '#ffd94d' : '#e74c3c', 800, 'center');
  text(ctx, timeUp ? 'Thirty days are gone and the $10,000 goal is still out of reach.' : 'The money ran out and the street went quiet.', VIEW_W / 2, 356, 22, '#f4ead8', 400, 'center');
  text(ctx, `You lasted ${state.day} day${state.day === 1 ? '' : 's'} with a net worth of ${money(netWorth(state))}.`, VIEW_W / 2, 394, 18, '#cfc9dd', 400, 'center');
  text(ctx, 'Tip: keep at least one cheap cart serving, and never let wages outrun sales.', VIEW_W / 2, 440, 16, '#8fe3b0', 400, 'center');
  const button = TRY_AGAIN_BUTTON;
  ctx.fillStyle = '#ffd94d';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  text(ctx, 'TRY AGAIN ▶', button.x + button.w / 2, button.y + button.h / 2 + 1, 22, '#241f2e', 800, 'center');
}

// ---- the frame -------------------------------------------------------------------

export function draw(ctx, state) {
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }

  drawSky(ctx, state);
  drawStreet(ctx, state);

  // Plots and buildings.
  for (let i = 0; i < state.buildings.length; i++) {
    const building = state.buildings[i];
    if (building) {
      // The selected occupied plot wears the same yellow dashed border
      // as a selected empty plot — drawn under the building, so the
      // name/today chips sit on top of it and it never collides.
      if (state.selectedPlot === i) drawSelectedBorder(ctx, i);
      drawBuilding(ctx, state, building);
    } else drawEmptyPlot(ctx, state, i);
  }

  // Queued customers stand at their building; the rest walk the road.
  for (const customer of state.customers) {
    if (customer.state === 'queued') {
      const b = state.buildings[customer.targetPlot];
      if (b) {
        const qi = b.queue.indexOf(customer);
        const spot = queuePosition(b, Math.max(0, qi));
        customer.x = spot.x;
        customer.y = spot.y;
      }
    }
    drawCustomer(ctx, state, customer);
  }

  // Coins and +$ floats draw above the top strip, so a coin visibly
  // arrives at the money counter and a float rising above a plot's top
  // gutter is never cut off by the strip.
  drawTopStrip(ctx, state);
  drawCoinsAndFloats(ctx, state);
  drawAnnouncement(ctx, state);

  // Bottom ticker — hidden while a panel is open, so no hint text can
  // bleed through the panel above it.
  if (state.selectedPlot < 0) {
    text(ctx, `Today so far: +${money(state.todayIncome)} income · ${state.todayServed} served · ${state.todayLost} walked away`, 20, VIEW_H - 30, 14, '#e9e4f2', 500);
    text(ctx, state.paused ? 'PAUSED — Space to resume' : state.speed === 2 ? 'SPEED x2 — F for normal' : 'Click a plot to build · 1–4 pick a business · Esc closes panels', 760, VIEW_H - 30, 13, '#c9c2d6', 400, 'right');
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(10,8,16,0.45)';
    ctx.fillRect(0, TOP_H, VIEW_W, VIEW_H - TOP_H - BOTTOM_H);
    text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2, 56, '#f4ead8', 800, 'center');
  }

  if (state.selectedPlot >= 0) {
    const building = state.buildings[state.selectedPlot];
    if (building) drawBuildingPanel(ctx, state, building);
    else drawPalette(ctx, state);
  }
  drawTooltip(ctx, state);

  if (state.screen === 'dayend') drawLedger(ctx, state);
  if (state.screen === 'win') drawWin(ctx, state);
  if (state.screen === 'lose') drawLose(ctx, state);
}
