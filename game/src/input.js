// KEDAI SENJA — mouse and keyboard: plots, palette, building panels,
// top-strip buttons, ledger and title buttons, tooltips, hotkeys.
// Hit regions are computed from the same layout numbers render.js uses.

import { BUILD_ORDER, BUILDING_TYPES, RELOCATABLE_TYPES, VIEW_H, VIEW_W, plotRect } from './config.js';

// Bottom panel the palette and building sheet share.
export const PANEL = { x: 20, y: 596, w: 1240, h: 192 };
// Palette cards: four across the panel.
export const CARD_W = 290;
export const CARD_H = 150;
export const CARD_GAP = 10;

export function paletteCardRect(i) {
  const total = CARD_W * 4 + CARD_GAP * 3;
  const x0 = PANEL.x + (PANEL.w - total) / 2;
  return { x: x0 + i * (CARD_W + CARD_GAP), y: PANEL.y + 30, w: CARD_W, h: CARD_H };
}

// Building-panel buttons, laid out left to right inside the panel.
// The price-tier row sits above them, so the action row moved down.
export function panelButtons() {
  const y = PANEL.y + 140;
  return [
    { id: 'upgrade', x: 60, y, w: 190, h: 40 },
    { id: 'cook', x: 262, y, w: 190, h: 40 },
    { id: 'waiter', x: 464, y, w: 190, h: 40 },
    { id: 'sell', x: 666, y, w: 190, h: 40 },
    { id: 'close', x: 1060, y, w: 160, h: 40 },
  ];
}

// Price-tier toggles: Budget / Normal / Premium, one row above the
// action buttons, each showing its price for this building.
export function priceTierButtons() {
  const y = PANEL.y + 104;
  return [
    { id: 'budget', x: 90, y, w: 150, h: 30 },
    { id: 'normal', x: 250, y, w: 150, h: 30 },
    { id: 'premium', x: 410, y, w: 150, h: 30 },
  ];
}

// Cart relocation button: sits on the price-tier row, right of the
// tier toggles, only for Gerobak Kopi and Warung Mie.
export function relocateButton() {
  return { x: 600, y: PANEL.y + 104, w: 170, h: 30 };
}

export const TOP_BUTTONS = [
  { id: 'pause', x: 1030, y: 14, w: 56, h: 44 },
  { id: 'speed', x: 1094, y: 14, w: 56, h: 44 },
  { id: 'mute', x: 1158, y: 14, w: 56, h: 44 },
];

export const START_BUTTON = { x: 490, y: 556, w: 300, h: 64 };
export const NEXT_DAY_BUTTON = { x: 540, y: 604, w: 200, h: 52 };
export const KEEP_PLAYING_BUTTON = { x: 440, y: 556, w: 400, h: 60 };
export const TRY_AGAIN_BUTTON = { x: 490, y: 556, w: 300, h: 60 };

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function canvasPoint(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW_W,
    y: ((clientY - rect.top) / rect.height) * VIEW_H,
  };
}

// Wire up the canvas and the keyboard. `actions` is the set of verbs
// main.js provides; input never mutates game state directly.
export function attachInput(canvas, state, actions) {
  canvas.addEventListener('click', (event) => {
    const point = canvasPoint(canvas, event.clientX, event.clientY);
    handleClick(state, point.x, point.y, actions);
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(canvas, event.clientX, event.clientY);
    state.hoverX = point.x;
    state.hoverY = point.y;
    state.hoverPlot = -1;
    for (let i = 0; i < state.buildings.length; i++) {
      if (inside(plotRect(i), point.x, point.y)) {
        state.hoverPlot = i;
        break;
      }
    }
  });

  canvas.addEventListener('mouseleave', () => {
    state.hoverPlot = -1;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ') {
      event.preventDefault();
      if (state.screen === 'play') actions.togglePause();
    } else if (key === 'f') {
      if (state.screen === 'play') actions.toggleSpeed();
    } else if (key === 'm') {
      actions.toggleMute();
    } else if (key === 'escape') {
      actions.closePanels();
    } else if (key >= '1' && key <= '4') {
      const index = Number(key) - 1;
      if (state.screen === 'play' && state.selectedPlot >= 0 && !state.buildings[state.selectedPlot]) {
        actions.buy(BUILD_ORDER[index]);
      }
    } else if (key === 'enter') {
      if (state.screen === 'title') actions.startGame();
      else if (state.screen === 'dayend') actions.nextDay();
      else if (state.screen === 'win') actions.keepPlaying();
      else if (state.screen === 'lose') actions.tryAgain();
    }
  });
}

function handleClick(state, x, y, actions) {
  // Top-strip buttons always answer first while playing.
  if (state.screen === 'play') {
    for (const button of TOP_BUTTONS) {
      if (inside(button, x, y)) {
        if (button.id === 'pause') actions.togglePause();
        else if (button.id === 'speed') actions.toggleSpeed();
        else actions.toggleMute();
        return;
      }
    }
  }

  if (state.screen === 'title') {
    if (inside(START_BUTTON, x, y)) actions.startGame();
    return;
  }
  if (state.screen === 'dayend') {
    if (inside(NEXT_DAY_BUTTON, x, y)) actions.nextDay();
    return;
  }
  if (state.screen === 'win') {
    if (inside(KEEP_PLAYING_BUTTON, x, y)) actions.keepPlaying();
    return;
  }
  if (state.screen === 'lose') {
    if (inside(TRY_AGAIN_BUTTON, x, y)) actions.tryAgain();
    return;
  }
  if (state.screen !== 'play') return;

  // Relocation mode: the next click picks the cart's new home. Clicking
  // an empty plot moves it there; clicking anything else cancels.
  if (state.relocatingPlot >= 0) {
    if (inside(relocateButton(), x, y)) {
      actions.cancelRelocate();
      return;
    }
    for (let i = 0; i < state.buildings.length; i++) {
      if (inside(plotRect(i), x, y)) {
        if (!state.buildings[i]) actions.relocate(i);
        else actions.cancelRelocate();
        return;
      }
    }
    actions.cancelRelocate();
    return;
  }

  // A panel is open: its buttons and cards answer before the plots do.
  if (state.selectedPlot >= 0) {
    const building = state.buildings[state.selectedPlot];
    if (!building) {
      for (let i = 0; i < BUILD_ORDER.length; i++) {
        if (inside(paletteCardRect(i), x, y)) {
          actions.buy(BUILD_ORDER[i]);
          return;
        }
      }
      // Clicking the panel's empty space closes it; clicking elsewhere
      // on the street picks another plot instead.
      if (inside(PANEL, x, y)) {
        actions.closePanels();
        return;
      }
    } else {
      if (RELOCATABLE_TYPES.includes(building.type) && inside(relocateButton(), x, y)) {
        if (state.relocatingPlot >= 0) actions.cancelRelocate();
        else actions.startRelocate();
        return;
      }
      for (const button of priceTierButtons()) {
        if (inside(button, x, y)) {
          actions.setTier(button.id);
          return;
        }
      }
      for (const button of panelButtons()) {
        if (inside(button, x, y)) {
          if (button.id === 'upgrade') actions.upgrade();
          else if (button.id === 'cook') actions.hire('cook');
          else if (button.id === 'waiter') actions.hire('waiter');
          else if (button.id === 'sell') actions.sell();
          else actions.closePanels();
          return;
        }
      }
      if (inside(PANEL, x, y)) return; // dead space inside the sheet
    }
  }

  // Plots.
  for (let i = 0; i < state.buildings.length; i++) {
    if (inside(plotRect(i), x, y)) {
      actions.selectPlot(i);
      return;
    }
  }

  // Clicking open street closes panels.
  actions.closePanels();
}

// Palette card labels, for render.js and for tooltips.
export function cardLabel(typeKey) {
  const type = BUILDING_TYPES[typeKey];
  return {
    name: type.name,
    cost: type.cost,
    price: type.price,
    spots: type.spots,
    desc: type.desc,
  };
}
