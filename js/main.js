/**
 * Entry point: initializes HTML5 Canvas, game loop, HUD sync, and controls.
 */

import {
  GAME_MODES,
  createInitialState,
  setGameMode,
  updateSimulation,
} from './state.js';
import { renderScene } from './renderer.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// HUD elements
const statusBeacon = document.getElementById('statusBeacon');
const heatValue = document.getElementById('heatValue');
const heatBar = document.getElementById('heatBar');
const voltageValue = document.getElementById('voltageValue');
const voltageBar = document.getElementById('voltageBar');
const levelValue = document.getElementById('levelValue');
const levelStatusBadge = document.getElementById('levelStatusBadge');
const gameModeLabel = document.getElementById('gameModeLabel');

// Overlays & buttons
const startOverlay = document.getElementById('startOverlay');
const pauseOverlay = document.getElementById('pauseOverlay');
const startBtn = document.getElementById('startBtn');
const resumeBtn = document.getElementById('resumeBtn');
const resetBtn = document.getElementById('resetBtn');
const hudPauseBtn = document.getElementById('hudPauseBtn');
const hudResetBtn = document.getElementById('hudResetBtn');

let state = createInitialState();
let viewportWidth = 800;
let viewportHeight = 450;
let lastFrameTime = performance.now();

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  viewportWidth = Math.max(1, Math.floor(rect.width));
  viewportHeight = Math.max(1, Math.floor(rect.height));

  canvas.width = Math.floor(viewportWidth * dpr);
  canvas.height = Math.floor(viewportHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function syncHUD() {
  const heatRounded = Math.round(state.heat);
  heatValue.textContent = `${heatRounded}%`;
  heatBar.style.width = `${heatRounded}%`;

  const voltRounded = Math.round(state.voltage);
  const voltPercent = Math.round((state.voltage / state.maxVoltage) * 100);
  voltageValue.textContent = `${voltRounded} kV`;
  voltageBar.style.width = `${voltPercent}%`;

  levelValue.textContent = `LVL ${String(state.level).padStart(2, '0')}`;
  levelStatusBadge.textContent = state.levelStatus;
  levelStatusBadge.classList.toggle('active', state.mode === GAME_MODES.PLAYING);
  levelStatusBadge.classList.toggle('paused', state.mode === GAME_MODES.PAUSED);

  gameModeLabel.textContent = state.mode === GAME_MODES.PLAYING ? 'ONLINE' : state.mode;
  statusBeacon.classList.toggle('paused', state.mode === GAME_MODES.PAUSED);

  startOverlay.classList.toggle('hidden', state.mode !== GAME_MODES.TITLE);
  pauseOverlay.classList.toggle('hidden', state.mode !== GAME_MODES.PAUSED);
  hudPauseBtn.textContent = state.mode === GAME_MODES.PAUSED ? 'RESUME' : 'PAUSE';
}

function togglePause() {
  if (state.mode === GAME_MODES.PLAYING) {
    setGameMode(state, GAME_MODES.PAUSED);
  } else if (state.mode === GAME_MODES.PAUSED) {
    setGameMode(state, GAME_MODES.PLAYING);
  }
  syncHUD();
}

function resetGame() {
  state = createInitialState();
  setGameMode(state, GAME_MODES.PLAYING);
  syncHUD();
}

function gameLoop(now) {
  const rawDt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;
  const dt = Math.min(rawDt, 0.05); // clamp dt for stability

  updateSimulation(state, dt);
  renderScene(ctx, viewportWidth, viewportHeight, state);
  syncHUD();

  requestAnimationFrame(gameLoop);
}

// Event bindings
startBtn.addEventListener('click', () => {
  setGameMode(state, GAME_MODES.PLAYING);
  syncHUD();
});
resumeBtn.addEventListener('click', togglePause);
hudPauseBtn.addEventListener('click', togglePause);
resetBtn.addEventListener('click', resetGame);
hudResetBtn.addEventListener('click', resetGame);

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    if (state.mode === GAME_MODES.TITLE) {
      setGameMode(state, GAME_MODES.PLAYING);
      syncHUD();
    } else {
      togglePause();
    }
  } else if (event.code === 'KeyR') {
    resetGame();
  }
});

window.addEventListener('resize', resizeCanvas);

// Bootstrap
resizeCanvas();
syncHUD();
requestAnimationFrame(gameLoop);
