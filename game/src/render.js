// KEDAI SENJA — all canvas drawing: dusk sky, street, buildings,
// customers, coins, HUD, palette, building sheet, ledger and screens.
// Flat vector art drawn in code; no image files, system fonts only.

import {
  BUILDING_TYPES, BOTTOM_H, DAY_END_HOUR, DAY_START_HOUR, GOAL_NET_WORTH,
  MAX_LEVEL, PLOT_H, PLOT_W, ROAD_H, ROAD_Y, TOP_H, VIEW_H, VIEW_W,
  clamp, money, plotRect,
} from './config.js';
import { buildingStatus, freeSpots } from './buildings.js';
import { goalProgress, netWorth } from './economy.js';
import { queuePosition, seatPosition } from './customers.js';
import {
  CARD_W, KEEP_PLAYING_BUTTON, NEXT_DAY_BUTTON, PANEL, START_BUTTON,
  TOP_BUTTONS, TRY_AGAIN_BUTTON, paletteCardRect, panelButtons,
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

function drawFigure(ctx, x, y, shirt, skin, hat, scale, apron) {
  const s = scale || 1;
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
  // Pavement behind the plots.
  ctx.fillStyle = '#4a4457';
  ctx.fillRect(0, TOP_H + 4, VIEW_W, 420);
  // Cobbles.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let y = TOP_H + 30; y < 500; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
  }
  // Road.
  ctx.fillStyle = '#2e2a38';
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
  // Rain streaks.
  if (state.condition === 'rain') {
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

function drawBuilding(ctx, state, building) {
  const rect = plotRect(building.plot);
  const type = BUILDING_TYPES[building.type];
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 12;
  const phase = state.time * 2 + building.plot;
  const gold = building.level >= MAX_LEVEL;

  ctx.save();
  if (building.type === 'coffee') {
    // Cart body, striped awning, steaming pot, two wheels.
    ctx.fillStyle = type.color;
    roundRect(ctx, cx - 48, base - 58, 96, 58, 8);
    ctx.fill();
    drawAwning(ctx, cx - 56, base - 78, 112, type.awning, type.color);
    ctx.fillStyle = '#3a3348';
    ctx.fillRect(cx - 56, base - 78, 4, 22);
    ctx.fillRect(cx + 52, base - 78, 4, 22);
    ctx.fillStyle = '#d8d2c4';
    ctx.fillRect(cx - 14, base - 92, 28, 16);
    drawSteam(ctx, cx, base - 92, phase);
    ctx.fillStyle = '#241f2e';
    ctx.beginPath();
    ctx.arc(cx - 28, base, 10, 0, Math.PI * 2);
    ctx.arc(cx + 28, base, 10, 0, Math.PI * 2);
    ctx.fill();
    if (building.level >= 2) {
      ctx.fillStyle = '#f6d365';
      ctx.fillRect(cx - 40, base - 44, 80, 6);
      text(ctx, 'KOPI', cx, base - 30, 13, '#f4ead8', 700, 'center');
    }
    if (gold) {
      star(ctx, cx + 44, base - 96, 9, '#ffd94d');
      text(ctx, '★ BEST KOPI ★', cx, base - 112, 11, '#ffd94d', 700, 'center');
    }
  } else if (building.type === 'noodle') {
    // Wide stall, red lantern, big bowl sign, steam.
    ctx.fillStyle = type.color;
    roundRect(ctx, cx - 68, base - 66, 136, 66, 8);
    ctx.fill();
    drawAwning(ctx, cx - 76, base - 86, 152, type.awning, type.color);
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
    if (building.level >= 2) {
      ctx.fillStyle = '#f6d365';
      ctx.fillRect(cx - 60, base - 50, 120, 6);
      text(ctx, 'MIE AYAM', cx, base - 34, 13, '#fff', 700, 'center');
    }
    if (gold) {
      star(ctx, cx + 62, base - 110, 9, '#ffd94d');
      text(ctx, '★ MIE LEGEND ★', cx, base - 126, 11, '#ffd94d', 700, 'center');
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
    drawAwning(ctx, cx - 76, base - 100, 152, type.awning, '#e8dcc0');
    ctx.fillStyle = '#8e6cc8';
    ctx.beginPath();
    ctx.arc(cx - 30, base - 116, 18, 0, Math.PI * 2);
    ctx.fill();
    drawCravingIcon(ctx, cx - 30, base - 116, 'bread', 1.4);
    if (building.level >= 2) {
      ctx.fillStyle = type.color;
      ctx.fillRect(cx - 76, base - 96, 152, 10);
      text(ctx, 'ROTI HANGAT', cx, base - 20, 12, '#5b4a8a', 700, 'center');
    }
    if (gold) {
      star(ctx, cx + 58, base - 122, 9, '#ffd94d');
      text(ctx, '★ BAKERY ★', cx, base - 140, 11, '#ffd94d', 700, 'center');
    }
  } else {
    // Resto Senja: tall building, warm windows, terrace tables.
    ctx.fillStyle = type.color;
    roundRect(ctx, cx - 78, base - 132, 156, 132, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    for (let wx = -58; wx <= 30; wx += 44) {
      ctx.fillRect(cx + wx, base - 112, 30, 34);
      ctx.fillRect(cx + wx, base - 62, 30, 34);
    }
    ctx.strokeStyle = '#3a2c5a';
    ctx.lineWidth = 2;
    for (let wx = -58; wx <= 30; wx += 44) {
      ctx.strokeRect(cx + wx, base - 112, 30, 34);
      ctx.strokeRect(cx + wx, base - 62, 30, 34);
    }
    drawAwning(ctx, cx - 78, base - 136, 156, type.awning, type.color);
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.arc(cx, base - 152, 16, 0, Math.PI * 2);
    ctx.fill();
    drawCravingIcon(ctx, cx, base - 152, 'dinner', 1.3);
    // Terrace tables.
    ctx.fillStyle = '#f4ead8';
    ctx.fillRect(cx - 66, base - 8, 26, 4);
    ctx.fillRect(cx + 40, base - 8, 26, 4);
    ctx.fillStyle = '#3a3348';
    ctx.fillRect(cx - 54, base - 4, 3, 8);
    ctx.fillRect(cx + 52, base - 4, 3, 8);
    if (building.level >= 2) {
      ctx.fillStyle = '#e8b64c';
      ctx.fillRect(cx - 78, base - 132, 156, 8);
      text(ctx, 'RESTO SENJA', cx, base - 18, 12, '#f4ead8', 700, 'center');
    }
    if (gold) {
      star(ctx, cx + 62, base - 168, 9, '#ffd94d');
      text(ctx, '★ FINE DINING ★', cx, base - 184, 11, '#ffd94d', 700, 'center');
    }
  }

  // Staff figures working at the building.
  if (building.cooks > 0) {
    drawFigure(ctx, cx - 62, base - 2, '#f4ead8', '#e0ac69', 'none', 0.9, true);
    ctx.fillStyle = '#f4ead8';
    ctx.fillRect(cx - 68, base - 40, 12, 4);
  }
  for (let w = 0; w < building.waiters; w++) {
    drawFigure(ctx, cx + 62 - w * 22, base - 2, '#3498db', '#c68642', 'cap', 0.9, true);
  }

  // Serving progress ring over the busiest slot.
  let best = null;
  for (const slot of building.slots) {
    if (slot && (!best || slot.progress / slot.total > best.progress / best.total)) best = slot;
  }
  if (best) {
    const frac = clamp(best.progress / best.total, 0, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, rect.y + 16, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(cx, rect.y + 16, 13, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }

  // Level pips + earned today under the building.
  for (let i = 0; i < MAX_LEVEL; i++) {
    ctx.fillStyle = i < building.level ? '#ffd94d' : 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.arc(rect.x + 14 + i * 14, rect.y + rect.h - 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (building.earnedToday > 0) {
    text(ctx, `today ${money(building.earnedToday)}`, rect.x + rect.w - 8, rect.y + rect.h - 8, 12, '#cfe8d8', 600, 'right');
  }
  ctx.restore();
}

function drawEmptyPlot(ctx, state, index) {
  const rect = plotRect(index);
  const selected = state.selectedPlot === index;
  ctx.save();
  ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.55)';
  ctx.lineWidth = selected ? 3 : 2;
  ctx.setLineDash([10, 8]);
  roundRect(ctx, rect.x + 6, rect.y + 6, rect.w - 12, rect.h - 12, 12);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.6)';
  ctx.font = `300 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('+', rect.x + rect.w / 2, rect.y + rect.h / 2 - 12);
  text(ctx, 'EMPTY PLOT', rect.x + rect.w / 2, rect.y + rect.h / 2 + 34, 13, 'rgba(255,255,255,0.75)', 600, 'center');
  text(ctx, 'click to build', rect.x + rect.w / 2, rect.y + rect.h / 2 + 54, 12, 'rgba(255,255,255,0.5)', 400, 'center');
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
  drawFigure(ctx, customer.x, y, customer.shirt, customer.skin, customer.isVip ? 'none' : customer.hat, 1, false);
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

  // Clock: sun arc + time.
  const hours = DAY_START_HOUR + state.timeOfDay * (DAY_END_HOUR - DAY_START_HOUR);
  const hh = Math.floor(hours);
  const mm = Math.floor((hours - hh) * 60);
  const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  text(ctx, state.timeOfDay < 0.75 ? '☀' : '☾', 430, 30, 22, '#ffd94d', 400, 'center');
  text(ctx, clock, 458, 30, 22, '#f4ead8', 700);
  text(ctx, state.conditionName, 430, 56, 12, '#f6d365', 600);

  // Reputation stars.
  for (let i = 0; i < 5; i++) {
    const filled = state.rep >= i + 0.75;
    const half = !filled && state.rep >= i + 0.25;
    star(ctx, 590 + i * 26, 28, 10, filled ? '#ffd94d' : half ? '#8a7a3a' : 'rgba(255,255,255,0.2)');
  }
  text(ctx, state.rep.toFixed(1) + ' ★', 590, 56, 12, '#9a93ad', 500);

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
    const label = button.id === 'pause' ? (state.paused ? '▶' : 'II') : button.id === 'speed' ? `x${state.speed}` : state.muted ? '✕' : '♪';
    text(ctx, label, button.x + button.w / 2, button.y + button.h / 2 + 1, 18, active ? '#241f2e' : '#f4ead8', 700, 'center');
  }
}

function drawAnnouncement(ctx, state) {
  if (!state.announcement || state.announcementTimer <= 0) return;
  const alpha = clamp(state.announcementTimer, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(23,20,31,0.92)';
  roundRect(ctx, 340, TOP_H + 12, 600, 44, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  roundRect(ctx, 340, TOP_H + 12, 600, 44, 10);
  ctx.stroke();
  text(ctx, state.announcement, 640, TOP_H + 35, 17, '#ffd94d', 700, 'center');
  ctx.restore();
}

// ---- bottom panels --------------------------------------------------------------

function drawPalette(ctx, state) {
  ctx.fillStyle = 'rgba(23,20,31,0.96)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.stroke();
  text(ctx, `BUILD ON PLOT ${state.selectedPlot + 1} — pick a business  (keys 1–4, Esc to close)`, PANEL.x + 20, PANEL.y + 16, 15, '#f4ead8', 700);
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
  ctx.fillStyle = 'rgba(23,20,31,0.96)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.stroke();
  text(ctx, `${status.name}  ·  Level ${status.level}/${status.maxLevel}  ·  Plot ${building.plot + 1}`, PANEL.x + 20, PANEL.y + 18, 18, '#f4ead8', 800);
  text(ctx, `sells ${money(status.price)} a plate  ·  ${status.serveSeconds.toFixed(1)}s a serving  ·  ${status.busy}/${status.spots} busy  ·  ${status.queued} queuing`, PANEL.x + 20, PANEL.y + 44, 14, '#b8b2c4', 400);
  text(ctx, `earned today ${money(status.earnedToday)}  ·  staff: ${status.cooks} cook, ${status.waiters} waiter${status.waiters === 1 ? '' : 's'}  ·  wages ${money(status.wages)}/day`, PANEL.x + 20, PANEL.y + 66, 14, '#b8b2c4', 400);
  text(ctx, `invested ${money(building.invested)} — sell back for ${money(status.sellValue)}`, PANEL.x + 20, PANEL.y + 88, 14, '#8fe3b0', 600);

  const buttons = panelButtons();
  const labels = [
    { id: 'upgrade', title: status.upgradeCost === null ? 'MAX LEVEL' : `UPGRADE ${money(status.upgradeCost)}`, sub: status.upgradeCost === null ? 'fully upgraded' : '+60% speed · +25% price' },
    { id: 'cook', title: 'HIRE COOK', sub: `${money(6)}/day · 2x speed` },
    { id: 'waiter', title: 'HIRE WAITER', sub: `${money(4)}/day · +1 spot` },
    { id: 'sell', title: `SELL ${money(status.sellValue)}`, sub: '50% refund' },
    { id: 'close', title: 'CLOSE', sub: 'Esc' },
  ];
  for (let i = 0; i < buttons.length; i++) {
    const b = buttons[i];
    const label = labels[i];
    let enabled = true;
    if (label.id === 'upgrade') enabled = status.upgradeCost !== null && state.money >= status.upgradeCost;
    if (label.id === 'cook') enabled = status.cooks < 1;
    if (label.id === 'waiter') enabled = status.waiters < 2;
    ctx.fillStyle = enabled ? (label.id === 'sell' ? 'rgba(231,76,60,0.25)' : 'rgba(255,217,77,0.2)') : 'rgba(255,255,255,0.05)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = enabled ? '#ffd94d' : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    text(ctx, label.title, b.x + b.w / 2, b.y + 18, 14, enabled ? '#f4ead8' : '#8a8496', 700, 'center');
    text(ctx, label.sub, b.x + b.w / 2, b.y + 38, 11, '#b8b2c4', 400, 'center');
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
    const x = coin.x + (coin.tx - coin.x) * t;
    const y = coin.y + (coin.ty - coin.y) * t - Math.sin(t * Math.PI) * 60;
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
    ctx.globalAlpha = clamp(float.life, 0, 1);
    text(ctx, float.text, float.x, float.y, 17, '#8fe3b0', 800, 'center');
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
  text(ctx, 'Staff wages', panel.x + 30, y, 15, '#f4ead8', 400);
  text(ctx, ledger.wages > 0 ? `−${money(ledger.wages)}` : '—', panel.x + panel.w - 30, y, 15, '#e74c3c', 600, 'right');
  y += 26;
  text(ctx, 'Street rent', panel.x + 30, y, 15, '#f4ead8', 400);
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
  // A quiet street silhouette behind the title.
  ctx.fillStyle = 'rgba(23,20,31,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'KEDAI SENJA', VIEW_W / 2, 190, 84, '#ffd94d', 800, 'center');
  text(ctx, 'a street-food tycoon', VIEW_W / 2, 258, 30, '#f4ead8', 400, 'center');
  text(ctx, 'Build food stalls on a dusk-lit street. Serve hungry crowds,', VIEW_W / 2, 330, 19, '#cfc9dd', 400, 'center');
  text(ctx, 'hire cooks and waiters, survive 30 days — and reach $10,000.', VIEW_W / 2, 358, 19, '#cfc9dd', 400, 'center');
  text(ctx, 'Click a plot to build · 1–4 pick a business · Space pauses · F speeds up', VIEW_W / 2, 410, 16, '#8fe3b0', 500, 'center');
  text(ctx, 'Watch the weather: rain thins the crowds, festivals flood the street,', VIEW_W / 2, 446, 15, '#9a93ad', 400, 'center');
  text(ctx, 'and a food critic may visit — serve the VIP fast for a big reputation boost.', VIEW_W / 2, 470, 15, '#9a93ad', 400, 'center');

  const button = START_BUTTON;
  ctx.fillStyle = '#ffd94d';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  text(ctx, 'START COOKING ▶', button.x + button.w / 2, button.y + button.h / 2 + 1, 24, '#241f2e', 800, 'center');
  text(ctx, 'You start with $500. Spend it well.', VIEW_W / 2, button.y + button.h + 34, 15, '#cfc9dd', 400, 'center');
  // Mini preview: three tiny buildings under the button.
  for (let i = 0; i < 3; i++) {
    const bx = 560 + i * 80;
    ctx.fillStyle = ['#2e8b8b', '#c0392b', '#d98e32'][i];
    roundRect(ctx, bx, 690, 56, 40, 6);
    ctx.fill();
  }
  text(ctx, 'Gerobak Kopi · Warung Mie · Toko Roti · Resto Senja', VIEW_W / 2, 756, 14, '#9a93ad', 400, 'center');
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
    if (building) drawBuilding(ctx, state, building);
    else drawEmptyPlot(ctx, state, i);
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

  drawCoinsAndFloats(ctx, state);
  drawTopStrip(ctx, state);
  drawAnnouncement(ctx, state);

  // Bottom ticker.
  text(ctx, `Today so far: +${money(state.todayIncome)} income · ${state.todayServed} served · ${state.todayLost} walked away`, 20, VIEW_H - 30, 14, '#b8b2c4', 500);
  text(ctx, state.paused ? 'PAUSED — Space to resume' : state.speed === 2 ? 'SPEED x2 — F for normal' : 'Click a plot to build · 1–4 pick a business · Esc closes panels', 760, VIEW_H - 30, 13, '#6f6880', 400, 'right');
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
