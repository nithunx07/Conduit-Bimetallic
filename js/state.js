/**
 * Central game state management for Conduit Bimetallic.
 */

export const LEVEL_CATALOG = Object.freeze([
  { level: 1, title: 'THERMAL BASICS', desc: 'Align thermal strips & engage Latch L-01.' },
  { level: 2, title: 'VOLTAGE SURGE CHALLENGE', desc: 'Cycling surges active; engage 2 latches.' },
  { level: 3, title: 'WIND PRESSURE', desc: 'Strong gusts; protect or collect 1 token.' },
  { level: 4, title: 'RELAY CHALLENGE', desc: 'Activate all 4 relays & 3 latches.' },
  { level: 5, title: 'SUBSTATION FINALE', desc: 'Master every hazard & stabilize the core.' },
]);

export const GAME_MODES = Object.freeze({
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  FAILED: 'FAILED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
});

export const HEAT_ZONES = Object.freeze({
  SAFE_MAX: 55,
  WARNING_MAX: 85,
  CRITICAL_FAIL: 98,
});

export function getHeatZone(heat) {
  if (heat >= HEAT_ZONES.WARNING_MAX) return 'CRITICAL';
  if (heat >= HEAT_ZONES.SAFE_MAX) return 'WARNING';
  return 'SAFE';
}

export const DIFFICULTY_CURVE = Object.freeze({
  1: { title: 'THERMAL BASICS', surgesEnabled: false, requiredLatches: 1, requireAllRelays: false, minProtectedTokens: 0, heatMultiplier: 1.0, windStrength: 0.12, surgeSafe: 4.0, surgeWarn: 1.8, surgeDanger: 1.6 },
  2: { title: 'VOLTAGE SURGE CHALLENGE', surgesEnabled: true, requiredLatches: 2, requireAllRelays: false, minProtectedTokens: 0, heatMultiplier: 1.35, windStrength: 0.16, surgeSafe: 3.4, surgeWarn: 1.5, surgeDanger: 1.8 },
  3: { title: 'WIND PRESSURE', surgesEnabled: true, requiredLatches: 2, requireAllRelays: false, minProtectedTokens: 1, heatMultiplier: 1.55, windStrength: 0.28, surgeSafe: 3.0, surgeWarn: 1.4, surgeDanger: 1.9 },
  4: { title: 'RELAY CHALLENGE', surgesEnabled: true, requiredLatches: 3, requireAllRelays: true, minProtectedTokens: 2, heatMultiplier: 1.75, windStrength: 0.30, surgeSafe: 2.6, surgeWarn: 1.3, surgeDanger: 2.0 },
  5: { title: 'SUBSTATION FINALE', surgesEnabled: true, requiredLatches: 3, requireAllRelays: true, minProtectedTokens: 2, heatMultiplier: 1.95, windStrength: 0.34, surgeSafe: 2.2, surgeWarn: 1.2, surgeDanger: 2.2 },
});

export function createInitialState(level = 1) {
  const lvl = Math.max(1, Math.min(5, level));
  const cfg = DIFFICULTY_CURVE[lvl];
  const isLevel3 = lvl >= 3;
  return {
    mode: GAME_MODES.TITLE,
    elapsedTime: 0,
    level: lvl,
    levelTitle: cfg.title,
    levelStatus: 'STANDBY',
    surgesEnabled: cfg.surgesEnabled,
    requiredLatches: cfg.requiredLatches,
    requireAllRelays: cfg.requireAllRelays,
    minProtectedTokens: cfg.minProtectedTokens,
    heatMultiplier: cfg.heatMultiplier,
    score: 0,
    heat: 28,          // 0 - 100 (%)
    displayHeat: 28,   // smoothly interpolated gauge needle
    plasmaActive: true,
    failureReason: '',
    voltage: 420,      // 0 - 600 (kV)
    maxVoltage: 600,

    // Currently selected & hovered thermal strip IDs
    selectedStripId: 'T-01',
    hoveredStripId: null,

    // Invalid interaction HUD hint state
    hudHint: '',
    hintTimer: 0,

    // Movable operator unit for relay interaction & obstacle collision
    player: {
      x: 0.5,
      y: 0.8,
      radius: 0.022,
      health: 100,
      collisionFlash: 0,
      relayFlash: 0,
      damageFlash: 0,
    },

    // Timed electrical voltage surges on conduits (SAFE -> WARNING -> DANGER)
    surges: [
      { conduitId: 'C-01', phase: 'SAFE', timer: 0, safeDuration: cfg.surgeSafe, warnDuration: cfg.surgeWarn, dangerDuration: cfg.surgeDanger },
      { conduitId: 'C-02', phase: 'SAFE', timer: 1.5, safeDuration: cfg.surgeSafe, warnDuration: cfg.surgeWarn, dangerDuration: cfg.surgeDanger },
      { conduitId: 'C-04', phase: 'SAFE', timer: 0.8, safeDuration: cfg.surgeSafe + 0.2, warnDuration: cfg.surgeWarn, dangerDuration: cfg.surgeDanger },
    ],

    // Periodic wind gust event state (scales smoothly across levels)
    wind: {
      active: false,
      direction: 1, // 1 = right, -1 = left
      strength: cfg.windStrength,
      timer: 0,
      calmDuration: isLevel3 ? 3.0 : 5.0,
      gustDuration: isLevel3 ? 3.2 : 2.5,
    },

    // Sheltered safe positions that protect tokens from wind gusts
    safeZones: [
      { id: 'SZ-01', x: 0.12, y: 0.62, w: 0.08, h: 0.07 },
      { id: 'SZ-02', x: 0.88, y: 0.62, w: 0.08, h: 0.07 },
    ],

    // Lightweight tokens pushed across ledges by wind gusts (collectible!)
    tokens: isLevel3
      ? [
          { id: 'TK-01', x: 0.30, y: 0.62, vx: 0, radius: 0.02, protected: false, collected: false, lost: false },
          { id: 'TK-02', x: 0.70, y: 0.62, vx: 0, radius: 0.02, protected: false, collected: false, lost: false },
          { id: 'TK-03', x: 0.50, y: 0.62, vx: 0, radius: 0.02, protected: false, collected: false, lost: false },
        ]
      : [
          { id: 'TK-01', x: 0.30, y: 0.62, vx: 0, radius: 0.02, protected: false, collected: false, lost: false },
          { id: 'TK-02', x: 0.70, y: 0.62, vx: 0, radius: 0.02, protected: false, collected: false, lost: false },
        ],
    tokensCollected: 0,
    tokensLost: 0,

    // Solid substation obstacles (prevent player movement through them)
    obstacles: [
      { id: 'OBS-01', x: 0.22, y: 0.32, w: 0.08, h: 0.09, label: 'HV UNIT' },
      { id: 'OBS-02', x: 0.78, y: 0.32, w: 0.08, h: 0.09, label: 'CAP BANK' },
    ],

    lastCollision: null,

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

    // Placeholder: Plasma Conduits (high-energy channels linked to thermal strips)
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
        stripIds: ['T-01'],
        aligned: false,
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
        stripIds: ['T-02'],
        aligned: false,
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
        stripIds: ['T-03', 'T-04'],
        aligned: false,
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
        stripIds: ['T-01', 'T-02'],
        aligned: false,
      },
    ],
    alignedConduitsCount: 0,

    // Placeholder: Circuit Relays (bimetallic switch nodes)
    relays: [
      { id: 'R-01', x: 0.24, y: 0.48, active: true, temp: 0.35 },
      { id: 'R-02', x: 0.5, y: 0.22, active: true, temp: 0.48 },
      { id: 'R-03', x: 0.76, y: 0.48, active: false, temp: 0.22 },
      { id: 'R-04', x: 0.5, y: 0.48, active: true, temp: 0.62 },
    ],

    // Interactive Circuit Latches (require exact heat threshold window to activate)
    latches: [
      { id: 'L-01', x: 0.14, y: 0.72, minHeat: 20, maxHeat: 50, active: false, animProgress: 0, flash: 0, errorFlash: 0 },
      { id: 'L-02', x: 0.86, y: 0.72, minHeat: 50, maxHeat: 75, active: false, animProgress: 0, flash: 0, errorFlash: 0 },
      { id: 'L-03', x: 0.5, y: 0.12, minHeat: 75, maxHeat: 92, active: false, animProgress: 0, flash: 0, errorFlash: 0 },
    ],

    // Interactive Bimetallic Thermal Strips (player can rotate, level & bend them)
    thermalStrips: [
      { id: 'T-01', x: 0.36, y: 0.48, angle: 0, targetAngle: 0, balance: -1, displayBalance: -1, bendAngle: -10, displayBend: -10, temperature: 36, requiredAxis: 'horizontal', aligned: false, alignFlash: 0 },
      { id: 'T-02', x: 0.64, y: 0.48, angle: 90, targetAngle: 90, balance: 1, displayBalance: 1, bendAngle: 15, displayBend: 15, temperature: 42, requiredAxis: 'horizontal', aligned: false, alignFlash: 0 },
      { id: 'T-03', x: 0.5, y: 0.35, angle: 0, targetAngle: 0, balance: 0, displayBalance: 0, bendAngle: 0, displayBend: 0, temperature: 28, requiredAxis: 'vertical', aligned: false, alignFlash: 0 },
      { id: 'T-04', x: 0.5, y: 0.61, angle: 270, targetAngle: 270, balance: -2, displayBalance: -2, bendAngle: -15, displayBend: -15, temperature: 48, requiredAxis: 'vertical', aligned: false, alignFlash: 0 },
    ],
  };
}

export function setGameMode(state, mode) {
  state.mode = mode;
  if (mode === GAME_MODES.PLAYING) {
    state.levelStatus = 'ACTIVE';
  } else if (mode === GAME_MODES.PAUSED) {
    state.levelStatus = 'PAUSED';
  } else if (mode === GAME_MODES.FAILED) {
    state.levelStatus = 'OVERHEAT';
  } else if (mode === GAME_MODES.LEVEL_COMPLETE) {
    state.levelStatus = 'COMPLETE';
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

export const MIN_BEND_ANGLE = -35;
export const MAX_BEND_ANGLE = 35;

export function bendStrip(strip, deltaDegrees) {
  if (!strip) {
    return { ok: false, reason: 'NO STRIP SELECTED: Select a thermal strip to bend' };
  }
  const next = strip.bendAngle + deltaDegrees;
  if (next > MAX_BEND_ANGLE) {
    strip.bendAngle = MAX_BEND_ANGLE;
    return { ok: false, reason: `${strip.id} BEND LIMIT (+${MAX_BEND_ANGLE}°): Press Z to straighten` };
  }
  if (next < MIN_BEND_ANGLE) {
    strip.bendAngle = MIN_BEND_ANGLE;
    return { ok: false, reason: `${strip.id} BEND LIMIT (${MIN_BEND_ANGLE}°): Press C to straighten` };
  }
  strip.bendAngle = next;
  return { ok: true };
}

export function isStripAngleAligned(strip) {
  const norm = ((Math.round(strip.targetAngle) % 180) + 180) % 180;
  return strip.requiredAxis === 'horizontal' ? norm === 0 : norm === 90;
}

export function isConduitAligned(state, conduit) {
  if (!conduit.stripIds || conduit.stripIds.length === 0) return false;
  return conduit.stripIds.every((id) => {
    const strip = state.thermalStrips.find((s) => s.id === id);
    return strip && strip.aligned;
  });
}

export function checkCircleRectCollision(cx, cy, r, rect) {
  const halfW = rect.w * 0.5;
  const halfH = rect.h * 0.5;
  const closestX = Math.max(rect.x - halfW, Math.min(cx, rect.x + halfW));
  const closestY = Math.max(rect.y - halfH, Math.min(cy, rect.y + halfH));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

export function checkCircleCircleCollision(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const distSq = dx * dx + dy * dy;
  const sumR = ar + br;
  return distSq <= sumR * sumR;
}

export function movePlayerWithCollisions(state, dx, dy) {
  const p = state.player;
  const r = p.radius;

  // Try X axis
  let nextX = Math.max(r, Math.min(1 - r, p.x + dx));
  let hitObstacle = null;
  for (const obs of state.obstacles) {
    if (checkCircleRectCollision(nextX, p.y, r, obs)) {
      hitObstacle = obs;
      nextX = p.x; // block movement into solid obstacle
      break;
    }
  }
  p.x = nextX;

  // Try Y axis
  let nextY = Math.max(r, Math.min(1 - r, p.y + dy));
  for (const obs of state.obstacles) {
    if (checkCircleRectCollision(p.x, nextY, r, obs)) {
      hitObstacle = obs;
      nextY = p.y; // block movement into solid obstacle
      break;
    }
  }
  p.y = nextY;

  if (hitObstacle) {
    p.collisionFlash = 1.0;
    state.lastCollision = { type: 'OBSTACLE', id: hitObstacle.id };
    return { blocked: true, obstacleId: hitObstacle.id, relayId: null };
  }

  // Detect relay component interaction
  for (const relay of state.relays) {
    if (checkCircleCircleCollision(p.x, p.y, r, relay.x, relay.y, 0.032)) {
      p.relayFlash = 1.0;
      relay.active = true;
      state.lastCollision = { type: 'RELAY', id: relay.id };
      return { blocked: false, obstacleId: null, relayId: relay.id };
    }
  }

  return { blocked: false, obstacleId: null, relayId: null };
}

export function isPointNearSegment(px, py, x1, y1, x2, y2, threshold) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq)) : 0;
  const cx = x1 + t * vx;
  const cy = y1 + t * vy;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= threshold * threshold;
}

export function isTokenProtected(token, safeZones) {
  for (const z of safeZones) {
    if (
      token.x >= z.x - z.w * 0.5 &&
      token.x <= z.x + z.w * 0.5 &&
      token.y >= z.y - z.h * 0.5 &&
      token.y <= z.y + z.h * 0.5
    ) {
      return true;
    }
  }
  return false;
}

export function updateWind(state, dt) {
  const w = state.wind;
  w.timer += dt;
  const cycle = w.calmDuration + w.gustDuration;
  const cycleIdx = Math.floor(w.timer / cycle);
  const t = w.timer % cycle;

  w.direction = cycleIdx % 2 === 0 ? 1 : -1;
  w.active = t >= w.calmDuration;

  for (const token of state.tokens) {
    if (token.collected || token.lost) continue;
    token.protected = isTokenProtected(token, state.safeZones);
    if (w.active && !token.protected) {
      token.vx += w.direction * w.strength * dt;
    } else {
      token.vx *= Math.pow(0.05, dt); // friction
    }
    token.x += token.vx * dt;

    // Token falls off ledge and is lost if pushed past edges
    if (token.x <= 0.04 || token.x >= 0.96) {
      token.x = Math.max(0.04, Math.min(0.96, token.x));
      token.lost = true;
      token.vx = 0;
      state.tokensLost++;
    }
  }
}

export function checkTokenCollection(state) {
  for (const token of state.tokens) {
    if (token.collected || token.lost) continue;
    if (
      checkCircleCircleCollision(
        state.player.x,
        state.player.y,
        state.player.radius,
        token.x,
        token.y,
        token.radius || 0.02
      )
    ) {
      token.collected = true;
      state.tokensCollected++;
      state.score += 150;
      state.player.relayFlash = 1.0;
    }
  }
}

export function updateSurges(state, dt) {
  if (!state.surgesEnabled) return;
  for (const surge of state.surges) {
    surge.timer += dt;
    const cycle = surge.safeDuration + surge.warnDuration + surge.dangerDuration;
    const t = surge.timer % cycle;

    if (t < surge.safeDuration) {
      surge.phase = 'SAFE';
    } else if (t < surge.safeDuration + surge.warnDuration) {
      surge.phase = 'WARNING';
    } else {
      surge.phase = 'DANGER';
    }

    if (surge.phase === 'DANGER') {
      const conduit = state.conduits.find((c) => c.id === surge.conduitId);
      if (
        conduit &&
        isPointNearSegment(
          state.player.x,
          state.player.y,
          conduit.x1,
          conduit.y1,
          conduit.x2,
          conduit.y2,
          state.player.radius + 0.025
        )
      ) {
        state.player.health = Math.max(0, state.player.health - 30 * dt);
        state.player.damageFlash = 1.0;
        if (state.player.health <= 0) {
          state.failureReason = 'Electrocuted by high-voltage conduit surge';
          setGameMode(state, GAME_MODES.FAILED);
        }
      }
    }
  }
}

export function activateLatch(state, latchId) {
  const latch = state.latches.find((l) => l.id === latchId);
  if (!latch) {
    return { ok: false, reason: 'LATCH NOT FOUND' };
  }
  if (latch.active) {
    return { ok: false, reason: `${latch.id} ALREADY ENGAGED` };
  }
  if (state.heat >= latch.minHeat && state.heat <= latch.maxHeat) {
    latch.active = true;
    latch.flash = 1.0;
    state.score += 250;
    return { ok: true, message: `${latch.id} ENGAGED (+250 PTS) AT ${Math.round(state.heat)}% HEAT` };
  }
  latch.errorFlash = 1.0;
  return {
    ok: false,
    reason: `${latch.id} REQUIRES ${latch.minHeat}–${latch.maxHeat}% HEAT (NOW ${Math.round(state.heat)}%)`,
  };
}

export function getTutorialInstruction(state) {
  if (state.mode === GAME_MODES.LEVEL_COMPLETE) {
    return `LEVEL COMPLETE · SCORE ${state.score} PTS`;
  }
  if (state.mode === GAME_MODES.FAILED) {
    return `FAILED: ${state.failureReason || 'Substation unstable'}`;
  }
  const alignedStrips = state.thermalStrips.filter((s) => s.aligned).length;
  if (alignedStrips < state.thermalStrips.length) {
    return `STEP 1/2: Align thermal strips (${alignedStrips}/${state.thermalStrips.length}) — Q/E Rotate · W/S Level · Z/C Bend`;
  }
  const latchActive = state.latches.some((l) => l.active);
  if (!latchActive) {
    return 'STEP 2/2: Keep heat between 20–50% and click latch L-01 to activate!';
  }
  return 'ALL OBJECTIVES COMPLETE';
}

export const PROGRESS_STORAGE_KEY = 'conduit_bimetallic_progress_v1';

export function createProgression() {
  return {
    maxUnlockedLevel: 1,
    completedLevels: [],
    bestScores: {},
    bestTokens: {},
    totalTokensCollected: 0,
  };
}

export function saveProgression(progression, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progression));
    return true;
  } catch {
    return false;
  }
}

export function loadProgression(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const fallback = createProgression();
  if (!storage || typeof storage.getItem !== 'function') return fallback;
  try {
    const raw = storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      maxUnlockedLevel: Math.max(1, Math.min(LEVEL_CATALOG.length, Number(parsed.maxUnlockedLevel) || 1)),
      completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
      bestTokens: parsed.bestTokens && typeof parsed.bestTokens === 'object' ? parsed.bestTokens : {},
      totalTokensCollected: Number(parsed.totalTokensCollected) || 0,
    };
  } catch {
    return fallback;
  }
}

export function markLevelCompleted(progression, level, score = 0, tokensCollected = 0) {
  if (!progression.completedLevels.includes(level)) {
    progression.completedLevels.push(level);
  }
  if (level >= progression.maxUnlockedLevel && level < LEVEL_CATALOG.length) {
    progression.maxUnlockedLevel = level + 1;
  }
  const prevBest = progression.bestScores[level] || 0;
  if (score > prevBest) {
    progression.bestScores[level] = score;
  }
  const prevTokens = progression.bestTokens[level] || 0;
  if (tokensCollected > prevTokens) {
    progression.totalTokensCollected += tokensCollected - prevTokens;
    progression.bestTokens[level] = tokensCollected;
  }
  return progression;
}

export function canAccessLevel(progression, level) {
  return level >= 1 && level <= progression.maxUnlockedLevel;
}

export function advanceToNextLevel(state) {
  const nextLevel = state.level + 1;
  const carriedScore = state.score;
  const next = createInitialState(nextLevel);
  next.score = carriedScore;
  setGameMode(next, GAME_MODES.PLAYING);
  return next;
}

export function checkLevelCompletion(state) {
  if (state.mode !== GAME_MODES.PLAYING) return false;
  const allConduitsLinked = state.conduits.every((c) => c.aligned);
  const engagedCount = state.latches.filter((l) => l.active).length;
  const needed = state.requiredLatches || 1;
  const protectedOrCollected =
    state.tokensCollected + state.tokens.filter((t) => t.protected && !t.lost && !t.collected).length;
  const tokenGoalMet = protectedOrCollected >= (state.minProtectedTokens || 0);
  const relaysOk = !state.requireAllRelays || state.relays.every((r) => r.active);

  if (allConduitsLinked && engagedCount >= needed && tokenGoalMet && relaysOk) {
    setGameMode(state, GAME_MODES.LEVEL_COMPLETE);
    return true;
  }
  return false;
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

    const bendDiff = strip.bendAngle - strip.displayBend;
    strip.displayBend += bendDiff * Math.min(1, dt * 10);

    // Local heat response: misaligned/bent strips run hotter
    const thermalLoad = state.heat + Math.abs(strip.balance) * 6 + Math.abs(strip.bendAngle) * 0.4;
    const targetTemp = Math.max(15, Math.min(100, thermalLoad));
    strip.temperature += (targetTemp - strip.temperature) * Math.min(1, dt * 2.5);

    const nowAligned =
      isStripAngleAligned(strip) &&
      strip.balance === 0 &&
      Math.abs(strip.bendAngle) <= 5;
    if (nowAligned && !strip.aligned) {
      strip.alignFlash = 1.0; // trigger lock-in pulse
      state.score += 100;
    }
    strip.aligned = nowAligned;
    if (strip.aligned) alignedCount++;

    if (strip.alignFlash > 0) {
      strip.alignFlash = Math.max(0, strip.alignFlash - dt * 1.8);
    }
  }

  const balancedRatio = alignedCount / state.thermalStrips.length;

  // Heat increases during plasma activation when strips are misaligned
  const mult = state.heatMultiplier || 1.0;
  const plasmaHeatRate = state.plasmaActive
    ? (1 - balancedRatio) * 5.5 * mult - balancedRatio * 4.5
    : -6.0;
  state.heat = Math.max(15, Math.min(100, state.heat + plasmaHeatRate * dt));
  state.displayHeat += (state.heat - state.displayHeat) * Math.min(1, dt * 8);

  const pulse = Math.cos(state.elapsedTime * 0.9);
  const targetVoltage = 360 + balancedRatio * 180 + pulse * 14;
  state.voltage = Math.max(
    0,
    Math.min(state.maxVoltage, state.voltage + (targetVoltage - state.voltage) * Math.min(1, dt * 3))
  );

  // Trigger failure at critical temperature
  if (state.heat >= HEAT_ZONES.CRITICAL_FAIL) {
    state.failureReason = 'Core temperature reached critical threshold';
    setGameMode(state, GAME_MODES.FAILED);
    return;
  }

  let linkedCount = 0;
  for (const conduit of state.conduits) {
    conduit.aligned = isConduitAligned(state, conduit);
    if (conduit.aligned) linkedCount++;
    conduit.phase += dt * (conduit.aligned ? 3.2 : 1.0);
  }
  state.alignedConduitsCount = linkedCount;

  // Decay player collision/relay/damage flashes
  if (state.player.collisionFlash > 0) {
    state.player.collisionFlash = Math.max(0, state.player.collisionFlash - dt * 2.5);
  }
  if (state.player.relayFlash > 0) {
    state.player.relayFlash = Math.max(0, state.player.relayFlash - dt * 2.5);
  }
  if (state.player.damageFlash > 0) {
    state.player.damageFlash = Math.max(0, state.player.damageFlash - dt * 2.5);
  }

  // Update electrical voltage surges & contact damage
  updateSurges(state, dt);

  // Update periodic wind gusts & lightweight token physics
  updateWind(state, dt);

  // Check collectible relay token pickups
  checkTokenCollection(state);

  // Check tutorial level completion
  checkLevelCompletion(state);

  // Animate circuit latches
  for (const latch of state.latches) {
    const targetAnim = latch.active ? 1 : 0;
    latch.animProgress += (targetAnim - latch.animProgress) * Math.min(1, dt * 10);
    if (latch.flash > 0) latch.flash = Math.max(0, latch.flash - dt * 1.8);
    if (latch.errorFlash > 0) latch.errorFlash = Math.max(0, latch.errorFlash - dt * 2.2);
  }
}
