/**
 * Entry point: initializes HTML5 Canvas, game loop, HUD sync, and keyboard/mouse controls.
 */

import {
  GAME_MODES,
  LEVEL_CATALOG,
  activateLatch,
  advanceToNextLevel,
  bendStrip,
  canAccessLevel,
  checkTokenCollection,
  createInitialState,
  createProgression,
  getSelectedStrip,
  levelStrip,
  loadProgression,
  markLevelCompleted,
  movePlayerWithCollisions,
  rotateStrip,
  saveProgression,
  selectNextStrip,
  setGameMode,
  setHudHint,
  updateSimulation,
} from './state.js';
import { renderScene } from './renderer.js';
import {
  playCompleteSound,
  playFailSound,
  playLatchErrorSound,
  playLatchSuccessSound,
  playPlasmaSound,
} from './audio.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// HUD elements
const statusBeacon = document.getElementById('statusBeacon');
const heatCard = document.getElementById('heatCard');
const heatValue = document.getElementById('heatValue');
const heatBar = document.getElementById('heatBar');
const voltageValue = document.getElementById('voltageValue');
const voltageBar = document.getElementById('voltageBar');
const levelValue = document.getElementById('levelValue');
const levelStatusBadge = document.getElementById('levelStatusBadge');
const tokensValue = document.getElementById('tokensValue');
const hudHintEl = document.getElementById('hudHint');

// Overlays & buttons
const startOverlay = document.getElementById('startOverlay');
const pauseOverlay = document.getElementById('pauseOverlay');
const restartConfirmOverlay = document.getElementById('restartConfirmOverlay');
const failOverlay = document.getElementById('failOverlay');
const completeOverlay = document.getElementById('completeOverlay');
const completeTitleEl = document.getElementById('completeTitle');
const completeStatsEl = document.getElementById('completeStats');
const completeRetryBtn = document.getElementById('completeRetryBtn');
const failReasonEl = document.getElementById('failReason');
const failStatsEl = document.getElementById('failStats');
const failLevelsBtn = document.getElementById('failLevelsBtn');
const startBtn = document.getElementById('startBtn');
const menuLevelsBtn = document.getElementById('menuLevelsBtn');
const menuHelpBtn = document.getElementById('menuHelpBtn');
const instructionsOverlay = document.getElementById('instructionsOverlay');
const closeHelpBtn = document.getElementById('closeHelpBtn');
const resumeBtn = document.getElementById('resumeBtn');
const instantRestartBtn = document.getElementById('instantRestartBtn');
const resetBtn = document.getElementById('resetBtn');
const confirmRestartBtn = document.getElementById('confirmRestartBtn');
const cancelRestartBtn = document.getElementById('cancelRestartBtn');
const failResetBtn = document.getElementById('failResetBtn');
const completeResetBtn = document.getElementById('completeResetBtn');
const hudLevelsBtn = document.getElementById('hudLevelsBtn');
const hudPauseBtn = document.getElementById('hudPauseBtn');
const hudResetBtn = document.getElementById('hudResetBtn');
const levelSelectOverlay = document.getElementById('levelSelectOverlay');
const levelGrid = document.getElementById('levelGrid');
const closeLevelSelectBtn = document.getElementById('closeLevelSelectBtn');

const progression = loadProgression();
let state = createInitialState(1);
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
  if (heatCard) {
    heatCard.classList.toggle('warn', heatRounded >= 55 && heatRounded < 85);
    heatCard.classList.toggle('critical', heatRounded >= 85);
  }

  const voltRounded = Math.round(state.voltage);
  const voltPercent = Math.round((state.voltage / state.maxVoltage) * 100);
  voltageValue.textContent = `${voltRounded} kV`;
  voltageBar.style.width = `${voltPercent}%`;

  const engaged = state.latches.filter((l) => l.active).length;
  levelValue.textContent = `LVL 0${state.level}`;
  levelStatusBadge.textContent = state.levelStatus;
  levelStatusBadge.classList.toggle('active', state.mode === GAME_MODES.PLAYING);
  levelStatusBadge.classList.toggle('paused', state.mode === GAME_MODES.PAUSED);

  if (tokensValue) {
    tokensValue.textContent = `L ${engaged}/${state.requiredLatches || 1} · TK ${state.tokensCollected}/${state.tokens.length}`;
  }
  statusBeacon.classList.toggle('paused', state.mode === GAME_MODES.PAUSED);

  startOverlay.classList.toggle('hidden', state.mode !== GAME_MODES.TITLE);
  pauseOverlay.classList.toggle('hidden', state.mode !== GAME_MODES.PAUSED);
  const statsSummary = `SCORE ${state.score || 0} · TOKENS ${state.tokensCollected}/${state.tokens.length} (LOST ${state.tokensLost}) · LATCHES ${engaged}/${state.requiredLatches || 1} · ${state.elapsedTime.toFixed(1)}s`;
  failOverlay.classList.toggle('hidden', state.mode !== GAME_MODES.FAILED);
  if (state.mode === GAME_MODES.FAILED && failStatsEl) {
    failStatsEl.textContent = statsSummary;
  }
  if (state.mode === GAME_MODES.LEVEL_COMPLETE) {
    markLevelCompleted(progression, state.level, state.score, state.tokensCollected);
    saveProgression(progression);
  }
  if (completeOverlay) {
    completeOverlay.classList.toggle('hidden', state.mode !== GAME_MODES.LEVEL_COMPLETE);
    if (completeStatsEl) {
      completeStatsEl.textContent = statsSummary;
    }
    if (completeTitleEl) {
      completeTitleEl.textContent = state.level >= 5
        ? 'SUBSTATION STABILIZED!'
        : `LEVEL ${String(state.level).padStart(2, '0')} CLEARED`;
    }
    if (completeResetBtn) {
      completeResetBtn.textContent = state.level < 5 ? 'NEXT LEVEL' : 'PLAY AGAIN';
    }
  }
  if (state.failureReason && failReasonEl) {
    failReasonEl.textContent = state.failureReason;
  }
  hudPauseBtn.textContent = state.mode === GAME_MODES.PAUSED ? 'RESUME' : 'PAUSE';

  if (state.hudHint) {
    hudHintEl.textContent = state.hudHint;
    hudHintEl.classList.remove('hidden');
  } else {
    hudHintEl.classList.add('hidden');
  }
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
  const currentLevel = state.level || 1;
  state = createInitialState(currentLevel);
  setGameMode(state, GAME_MODES.PLAYING);
  if (restartConfirmOverlay) restartConfirmOverlay.classList.add('hidden');
  syncHUD();
}

function openRestartConfirm() {
  if (state.mode === GAME_MODES.PLAYING) {
    setGameMode(state, GAME_MODES.PAUSED);
  }
  if (restartConfirmOverlay) restartConfirmOverlay.classList.remove('hidden');
  syncHUD();
}

function closeRestartConfirm() {
  if (restartConfirmOverlay) restartConfirmOverlay.classList.add('hidden');
  syncHUD();
}

function getCanvasPointer(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function hitTestStrip(px, py) {
  const hitRadius = 42;
  for (const strip of state.thermalStrips) {
    const sx = strip.x * viewportWidth;
    const sy = strip.y * viewportHeight;
    const dist = Math.hypot(px - sx, py - sy);
    if (dist <= hitRadius) {
      return strip;
    }
  }
  return null;
}

function hitTestLatch(px, py) {
  for (const latch of state.latches) {
    const lx = latch.x * viewportWidth;
    const ly = latch.y * viewportHeight;
    if (Math.abs(px - lx) <= 38 && Math.abs(py - ly) <= 20) {
      return latch;
    }
  }
  return null;
}

const PLAYER_SPEED = 0.42;
const keysPressed = new Set();
let prevMode = state.mode;

function updatePlayerMovement(dt) {
  if (state.mode !== GAME_MODES.PLAYING) return;
  let moveX = 0;
  let moveY = 0;
  if (keysPressed.has('KeyA')) moveX -= 1;
  if (keysPressed.has('KeyD')) moveX += 1;
  if (keysPressed.has('KeyW')) moveY -= 1;
  if (keysPressed.has('KeyS')) moveY += 1;

  if (moveX !== 0 || moveY !== 0) {
    const len = Math.hypot(moveX, moveY);
    const dx = (moveX / len) * PLAYER_SPEED * dt;
    const dy = (moveY / len) * PLAYER_SPEED * dt;
    movePlayerWithCollisions(state, dx, dy);
    checkTokenCollection(state);
  }
}

function gameLoop(now) {
  const rawDt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;
  const dt = Math.min(rawDt, 0.05); // clamp dt for stability

  updatePlayerMovement(dt);
  updateSimulation(state, dt);
  if (state.mode !== prevMode) {
    if (state.mode === GAME_MODES.LEVEL_COMPLETE) playCompleteSound();
    if (state.mode === GAME_MODES.FAILED) playFailSound();
    prevMode = state.mode;
  }
  renderScene(ctx, viewportWidth, viewportHeight, state);
  syncHUD();

  requestAnimationFrame(gameLoop);
}

// Button bindings
startBtn.addEventListener('click', () => {
  playPlasmaSound();
  setGameMode(state, GAME_MODES.PLAYING);
  syncHUD();
});
resumeBtn.addEventListener('click', togglePause);
hudPauseBtn.addEventListener('click', togglePause);
if (instantRestartBtn) instantRestartBtn.addEventListener('click', resetGame);
resetBtn.addEventListener('click', openRestartConfirm);
if (confirmRestartBtn) confirmRestartBtn.addEventListener('click', resetGame);
if (cancelRestartBtn) cancelRestartBtn.addEventListener('click', closeRestartConfirm);
failResetBtn.addEventListener('click', resetGame);
if (failLevelsBtn && levelSelectOverlay) {
  failLevelsBtn.addEventListener('click', () => {
    renderLevelSelect();
    levelSelectOverlay.classList.remove('hidden');
  });
}
if (completeRetryBtn) completeRetryBtn.addEventListener('click', resetGame);
if (completeResetBtn) {
  completeResetBtn.addEventListener('click', () => {
    if (state.level < 5) {
      state = advanceToNextLevel(state);
    } else {
      state = createInitialState(1);
      setGameMode(state, GAME_MODES.PLAYING);
    }
    syncHUD();
  });
}
hudResetBtn.addEventListener('click', openRestartConfirm);

// Mouse controls on canvas
canvas.addEventListener('mousemove', (event) => {
  const { x, y } = getCanvasPointer(event);
  const hit = hitTestStrip(x, y);
  state.hoveredStripId = hit ? hit.id : null;
  canvas.style.cursor = hit ? 'pointer' : 'default';
});

canvas.addEventListener('mouseleave', () => {
  state.hoveredStripId = null;
  canvas.style.cursor = 'default';
});

canvas.addEventListener('click', (event) => {
  if (state.mode !== GAME_MODES.PLAYING) {
    setHudHint(state, 'GRID PAUSED: Resume to adjust thermal strips');
    return;
  }
  const { x, y } = getCanvasPointer(event);

  const latchHit = hitTestLatch(x, y);
  if (latchHit) {
    const res = activateLatch(state, latchHit.id);
    if (res.ok) playLatchSuccessSound();
    else playLatchErrorSound();
    setHudHint(state, res.ok ? res.message : res.reason);
    return;
  }

  const hit = hitTestStrip(x, y);
  if (!hit) {
    setHudHint(state, 'INVALID TARGET: Click directly on a thermal strip or latch');
    return;
  }

  if (state.selectedStripId === hit.id) {
    const res = rotateStrip(hit, 90);
    if (!res.ok) setHudHint(state, res.reason);
  } else {
    state.selectedStripId = hit.id;
  }
});

canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  if (state.mode !== GAME_MODES.PLAYING) {
    setHudHint(state, 'GRID PAUSED: Resume to adjust thermal strips');
    return;
  }
  const { x, y } = getCanvasPointer(event);
  const hit = hitTestStrip(x, y);
  if (!hit) {
    setHudHint(state, 'INVALID TARGET: Right-click a thermal strip to rotate');
    return;
  }

  state.selectedStripId = hit.id;
  const res = rotateStrip(hit, -90);
  if (!res.ok) setHudHint(state, res.reason);
});

canvas.addEventListener(
  'wheel',
  (event) => {
    if (state.mode !== GAME_MODES.PLAYING) return;
    const { x, y } = getCanvasPointer(event);
    const target = hitTestStrip(x, y) || getSelectedStrip(state);
    if (!target) {
      setHudHint(state, 'NO STRIP SELECTED: Select a thermal strip to level');
      return;
    }

    event.preventDefault();
    state.selectedStripId = target.id;
    const res = levelStrip(target, event.deltaY < 0 ? 1 : -1);
    if (!res.ok) setHudHint(state, res.reason);
  },
  { passive: false }
);

// Keyboard controls
window.addEventListener('keyup', (event) => {
  keysPressed.delete(event.code);
});

window.addEventListener('blur', () => {
  keysPressed.clear();
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyW' || event.code === 'KeyA' || event.code === 'KeyS' || event.code === 'KeyD') {
    keysPressed.add(event.code);
    return;
  }

  if (event.code === 'Space') {
    event.preventDefault();
    if (state.mode === GAME_MODES.TITLE) {
      setGameMode(state, GAME_MODES.PLAYING);
      syncHUD();
    } else {
      togglePause();
    }
    return;
  }

  if (event.code === 'KeyR' && event.shiftKey) {
    resetGame();
    return;
  }

  if (state.mode !== GAME_MODES.PLAYING) return;

  const selected = getSelectedStrip(state);
  switch (event.code) {
    case 'Tab':
    case 'ArrowRight':
      event.preventDefault();
      selectNextStrip(state, 1);
      break;
    case 'ArrowLeft':
      event.preventDefault();
      selectNextStrip(state, -1);
      break;
    case 'KeyE':
    case 'KeyR': {
      const res = rotateStrip(selected, 90);
      if (!res.ok) setHudHint(state, res.reason);
      break;
    }
    case 'KeyQ': {
      const res = rotateStrip(selected, -90);
      if (!res.ok) setHudHint(state, res.reason);
      break;
    }
    case 'ArrowUp': {
      event.preventDefault();
      const res = levelStrip(selected, 1);
      if (!res.ok) setHudHint(state, res.reason);
      break;
    }
    case 'ArrowDown': {
      event.preventDefault();
      const res = levelStrip(selected, -1);
      if (!res.ok) setHudHint(state, res.reason);
      break;
    }
    case 'KeyZ': {
      const res = bendStrip(selected, -5);
      if (!res.ok) setHudHint(state, res.reason);
      break;
    }
    case 'KeyC': {
      const res = bendStrip(selected, 5);
      if (!res.ok) setHudHint(state, res.reason);
      break;
    }
    case 'Digit1':
    case 'Digit2':
    case 'Digit3':
    case 'Digit4': {
      const idx = Number(event.code.replace('Digit', '')) - 1;
      if (state.thermalStrips[idx]) {
        state.selectedStripId = state.thermalStrips[idx].id;
      }
      break;
    }
    default:
      break;
  }
});

function renderLevelSelect() {
  if (!levelGrid) return;
  levelGrid.innerHTML = '';
  for (const item of LEVEL_CATALOG) {
    const unlocked = canAccessLevel(progression, item.level);
    const cleared = progression.completedLevels.includes(item.level);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `level-tile${cleared ? ' cleared' : ''}`;
    btn.disabled = !unlocked;
    const badge = cleared ? 'CLEARED' : (unlocked ? 'OPEN' : 'LOCKED');
    btn.innerHTML = `
      <div class="level-tile-head"><span>LVL 0${item.level}</span><span>${badge}</span></div>
      <div class="level-tile-title">${item.title}</div>
      <div class="level-tile-desc">${item.desc}</div>
    `;
    btn.addEventListener('click', () => {
      if (!unlocked) return;
      state = createInitialState(item.level);
      setGameMode(state, GAME_MODES.PLAYING);
      levelSelectOverlay.classList.add('hidden');
      syncHUD();
    });
    levelGrid.appendChild(btn);
  }
}

if (menuLevelsBtn && levelSelectOverlay) {
  menuLevelsBtn.addEventListener('click', () => {
    renderLevelSelect();
    levelSelectOverlay.classList.remove('hidden');
  });
}
if (menuHelpBtn && instructionsOverlay) {
  menuHelpBtn.addEventListener('click', () => {
    instructionsOverlay.classList.remove('hidden');
  });
}
if (closeHelpBtn && instructionsOverlay) {
  closeHelpBtn.addEventListener('click', () => {
    instructionsOverlay.classList.add('hidden');
  });
}
if (hudLevelsBtn && levelSelectOverlay) {
  hudLevelsBtn.addEventListener('click', () => {
    renderLevelSelect();
    levelSelectOverlay.classList.remove('hidden');
  });
}
if (closeLevelSelectBtn && levelSelectOverlay) {
  closeLevelSelectBtn.addEventListener('click', () => {
    levelSelectOverlay.classList.add('hidden');
  });
}

window.addEventListener('resize', resizeCanvas);

// Bootstrap
resizeCanvas();
syncHUD();
requestAnimationFrame(gameLoop);
