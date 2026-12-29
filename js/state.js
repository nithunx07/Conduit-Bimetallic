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

    // Placeholder: Player Area (operator platform in substation)
    // Coordinates are normalized (0..1) relative to canvas viewport
    playerArea: {
      x: 0.5,
      y: 0.78,
      width: 0.24,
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

export function updateSimulation(state, dt) {
  if (state.mode !== GAME_MODES.PLAYING) {
    return;
  }

  state.elapsedTime += dt;

  // Subtle ambient telemetry oscillation for live placeholder feedback
  const wave = Math.sin(state.elapsedTime * 1.4);
  const pulse = Math.cos(state.elapsedTime * 0.9);

  state.heat = Math.max(0, Math.min(100, 32 + wave * 6 + pulse * 3));
  state.voltage = Math.max(0, Math.min(state.maxVoltage, 430 + pulse * 28));

  for (const conduit of state.conduits) {
    conduit.phase += dt * 1.8;
  }
}
