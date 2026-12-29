/**
 * Central game state management for Conduit Bimetallic.
 */

export const GAME_MODES = Object.freeze({
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
});

export function createInitialState() {
  return {
    mode: GAME_MODES.TITLE,
    elapsedTime: 0,
    level: 1,
    levelStatus: 'STANDBY',
    heat: 28,          // 0 - 100 (%)
    voltage: 420,      // 0 - 600 (kV)
    maxVoltage: 600,

    // Currently selected & hovered thermal strip IDs
    selectedStripId: 'T-01',
    hoveredStripId: null,

    // Invalid interaction HUD hint state
    hudHint: '',
    hintTimer: 0,

    // Placeholder: Player Area (operator platform in substation)
    // Coordinates are normalized (0..1) relative to canvas viewport
    playerArea: {
      x: 0.5,
      y: 0.8,
      width: 0.28,
      height: 0.14,
      label: 'PLAYER AREA',
      sublabel: 'OPERATOR CONSOLE BAY',
    },

    // Placeholder: Plasma Conduits (high-energy channels)
    conduits: [
      {
        id: 'C-01',
        label: 'PLASMA CONDUIT A',
        x1: 0.16,
        y1: 0.22,
        x2: 0.42,
        y2: 0.22,
        charge: 0.85,
        phase: 0.0,
      },
      {
        id: 'C-02',
        label: 'PLASMA CONDUIT B',
        x1: 0.58,
        y1: 0.22,
        x2: 0.84,
        y2: 0.22,
        charge: 0.72,
        phase: 1.4,
      },
      {
        id: 'C-03',
        label: 'CORE FEED LINE',
        x1: 0.5,
        y1: 0.3,
        x2: 0.5,
        y2: 0.66,
        charge: 0.92,
        phase: 2.2,
      },
      {
        id: 'C-04',
        label: 'CROSS-LINK BUS',
        x1: 0.24,
        y1: 0.48,
        x2: 0.76,
        y2: 0.48,
        charge: 0.64,
        phase: 0.7,
      },
    ],

    // Placeholder: Circuit Relays (bimetallic switch nodes)
    relays: [
      { id: 'R-01', x: 0.24, y: 0.48, active: true, temp: 0.35 },
      { id: 'R-02', x: 0.5, y: 0.22, active: true, temp: 0.48 },
      { id: 'R-03', x: 0.76, y: 0.48, active: false, temp: 0.22 },
      { id: 'R-04', x: 0.5, y: 0.48, active: true, temp: 0.62 },
    ],

    // Interactive Bimetallic Thermal Strips (player can rotate & level them)
    thermalStrips: [
      { id: 'T-01', x: 0.36, y: 0.48, angle: 0, targetAngle: 0, balance: -1, displayBalance: -1, requiredAxis: 'horizontal', aligned: false, alignFlash: 0 },
      { id: 'T-02', x: 0.64, y: 0.48, angle: 90, targetAngle: 90, balance: 1, displayBalance: 1, requiredAxis: 'horizontal', aligned: false, alignFlash: 0 },
      { id: 'T-03', x: 0.5, y: 0.35, angle: 0, targetAngle: 0, balance: 0, displayBalance: 0, requiredAxis: 'vertical', aligned: false, alignFlash: 0 },
      { id: 'T-04', x: 0.5, y: 0.61, angle: 270, targetAngle: 270, balance: -2, displayBalance: -2, requiredAxis: 'vertical', aligned: false, alignFlash: 0 },
    ],
  };
}

export function setGameMode(state, mode) {
  state.mode = mode;
  if (mode === GAME_MODES.PLAYING) {
    state.levelStatus = 'ACTIVE';
  } else if (mode === GAME_MODES.PAUSED) {
    state.levelStatus = 'PAUSED';
  } else {
    state.levelStatus = 'STANDBY';
  }
}

export function getSelectedStrip(state) {
  return state.thermalStrips.find((s) => s.id === state.selectedStripId) || null;
}

export function selectNextStrip(state, delta = 1) {
  const count = state.thermalStrips.length;
  if (!count) return;
  const idx = state.thermalStrips.findIndex((s) => s.id === state.selectedStripId);
  const next = (idx + delta + count) % count;
  state.selectedStripId = state.thermalStrips[next].id;
}

export function setHudHint(state, message, duration = 2.2) {
  state.hudHint = message;
  state.hintTimer = duration;
}

export function rotateStrip(strip, deltaDegrees) {
  if (!strip) {
    return { ok: false, reason: 'NO STRIP SELECTED: Select a thermal strip first' };
  }
  strip.targetAngle += deltaDegrees;
  return { ok: true };
}

export function levelStrip(strip, delta) {
  if (!strip) {
    return { ok: false, reason: 'NO STRIP SELECTED: Select a thermal strip first' };
  }
  const next = strip.balance + delta;
  if (next > 2) {
    strip.balance = 2;
    return { ok: false, reason: `${strip.id} AT MAX LEVEL (+2): Scroll/press S to lower` };
  }
  if (next < -2) {
    strip.balance = -2;
    return { ok: false, reason: `${strip.id} AT MIN LEVEL (-2): Scroll/press W to raise` };
  }
  strip.balance = next;
  return { ok: true };
}

export function isStripAngleAligned(strip) {
  const norm = ((Math.round(strip.targetAngle) % 180) + 180) % 180;
  return strip.requiredAxis === 'horizontal' ? norm === 0 : norm === 90;
}

export function updateSimulation(state, dt) {
  if (state.hintTimer > 0) {
    state.hintTimer = Math.max(0, state.hintTimer - dt);
    if (state.hintTimer === 0) {
      state.hudHint = '';
    }
  }

  if (state.mode !== GAME_MODES.PLAYING) {
    return;
  }

  state.elapsedTime += dt;

  // Smoothly interpolate thermal strip rotation, level, and alignment feedback
  let alignedCount = 0;
  for (const strip of state.thermalStrips) {
    const angleDiff = strip.targetAngle - strip.angle;
    strip.angle += angleDiff * Math.min(1, dt * 10);

    const balDiff = strip.balance - strip.displayBalance;
    strip.displayBalance += balDiff * Math.min(1, dt * 12);

    const nowAligned = isStripAngleAligned(strip) && strip.balance === 0;
    if (nowAligned && !strip.aligned) {
      strip.alignFlash = 1.0; // trigger lock-in pulse
    }
    strip.aligned = nowAligned;
    if (strip.aligned) alignedCount++;

    if (strip.alignFlash > 0) {
      strip.alignFlash = Math.max(0, strip.alignFlash - dt * 1.8);
    }
  }

  const balancedRatio = alignedCount / state.thermalStrips.length;

  // Subtle ambient telemetry oscillation influenced by strip balance
  const wave = Math.sin(state.elapsedTime * 1.4);
  const pulse = Math.cos(state.elapsedTime * 0.9);

  const targetHeat = 22 + (1 - balancedRatio) * 48 + wave * 3;
  const targetVoltage = 360 + balancedRatio * 180 + pulse * 14;

  state.heat = Math.max(0, Math.min(100, state.heat + (targetHeat - state.heat) * Math.min(1, dt * 3)));
  state.voltage = Math.max(
    0,
    Math.min(state.maxVoltage, state.voltage + (targetVoltage - state.voltage) * Math.min(1, dt * 3))
  );

  for (const conduit of state.conduits) {
    conduit.phase += dt * 1.8;
  }
}
