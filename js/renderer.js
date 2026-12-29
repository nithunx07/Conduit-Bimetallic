import { getHeatZone, getTutorialInstruction } from './state.js';

/**
 * HTML5 Canvas 2D renderer with a futuristic substation theme.
 */

export function renderScene(ctx, width, height, state) {
  ctx.save();

  drawSubstationBackground(ctx, width, height, state.elapsedTime);
  drawPlasmaConduits(ctx, width, height, state.conduits, state.elapsedTime);
  drawVoltageSurges(ctx, width, height, state);
  drawHeatPressureGauge(ctx, width, height, state);
  drawObstacles(ctx, width, height, state.obstacles);
  drawSafeZonesAndTokens(ctx, width, height, state);
  drawWindIndicator(ctx, width, height, state.wind, state.elapsedTime);
  drawThermalStrips(ctx, width, height, state);
  drawCircuitRelays(ctx, width, height, state.relays, state.elapsedTime);
  drawCircuitLatches(ctx, width, height, state.latches);
  drawPlayerArea(ctx, width, height, state.playerArea, state.elapsedTime);
  drawPlayerUnit(ctx, width, height, state.player);
  drawCornerTelemetry(ctx, width, height, state);

  ctx.restore();
}

function drawVoltageSurges(ctx, width, height, state) {
  if (!state.surges) return;
  for (const surge of state.surges) {
    if (surge.phase === 'SAFE') continue;
    const conduit = state.conduits.find((c) => c.id === surge.conduitId);
    if (!conduit) continue;

    const x1 = conduit.x1 * width;
    const y1 = conduit.y1 * height;
    const x2 = conduit.x2 * width;
    const y2 = conduit.y2 * height;

    ctx.save();
    if (surge.phase === 'WARNING') {
      const pulse = 0.4 + Math.sin(state.elapsedTime * 14) * 0.35;
      ctx.strokeStyle = `rgba(245, 158, 11, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 18;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (surge.phase === 'DANGER') {
      // Jagged animated lightning arc
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      const steps = 8;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const bx = x1 + (x2 - x1) * t;
        const by = y1 + (y2 - y1) * t;
        const jitter = Math.sin(state.elapsedTime * 45 + i * 7.3) * 10;
        ctx.lineTo(bx + jitter * 0.3, by + jitter);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawHeatPressureGauge(ctx, width, height, state) {
  const cx = width * 0.5;
  const cy = height * 0.48;
  const r = Math.min(width, height) * 0.135;
  const startAngle = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;

  const heat = Math.max(0, Math.min(100, state.displayHeat ?? state.heat));
  const zone = getHeatZone(state.heat);
  const zoneColor = zone === 'CRITICAL' ? '#ef4444' : (zone === 'WARNING' ? '#f59e0b' : '#10b981');

  ctx.save();
  ctx.translate(cx, cy);

  // Dark dial housing
  ctx.fillStyle = 'rgba(7, 13, 22, 0.9)';
  ctx.strokeStyle = zone === 'CRITICAL' ? 'rgba(239, 68, 68, 0.75)' : 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Zone arcs: SAFE (0-55%), WARNING (55-85%), CRITICAL (85-100%)
  const drawArcZone = (fromPct, toPct, color) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 8;
    ctx.lineCap = 'butt';
    ctx.arc(0, 0, r - 4, startAngle + sweep * fromPct, startAngle + sweep * toPct);
    ctx.stroke();
  };

  drawArcZone(0, 0.55, '#10b981');
  drawArcZone(0.55, 0.85, '#f59e0b');
  drawArcZone(0.85, 1.0, '#ef4444');

  // Needle
  const needleAngle = startAngle + sweep * (heat / 100);
  ctx.save();
  ctx.rotate(needleAngle);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = zoneColor;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(r - 12, 0);
  ctx.stroke();
  ctx.restore();

  // Center pivot
  ctx.fillStyle = zoneColor;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();

  // Digital readout
  ctx.textAlign = 'center';
  ctx.font = '700 13px "Cascadia Code", Consolas, monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`${Math.round(state.heat)}%`, 0, r * 0.52);

  ctx.font = '700 9px "Cascadia Code", Consolas, monospace';
  ctx.fillStyle = zoneColor;
  ctx.fillText(zone, 0, r * 0.72);

  ctx.restore();
}

function drawSubstationBackground(ctx, width, height, time) {
  // Base metallic gradient
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.35,
    Math.min(width, height) * 0.05,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  bg.addColorStop(0, '#0f1f30');
  bg.addColorStop(0.55, '#09121d');
  bg.addColorStop(1, '#05090f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle floor grid
  const gridStep = Math.max(36, Math.min(58, Math.floor(width / 22)));
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.075)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = gridStep; x < width; x += gridStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = gridStep; y < height; y += gridStep) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Structural overhead gantry beams & ambient floor panels
  ctx.save();
  ctx.fillStyle = 'rgba(15, 29, 44, 0.55)';
  ctx.fillRect(0, height * 0.14, width, 6);
  ctx.fillRect(0, height * 0.88, width, 6);

  // Subtle ambient lighting pools behind conduits & core gauge
  const coreLight = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    10,
    width * 0.5,
    height * 0.48,
    Math.min(width, height) * 0.32
  );
  coreLight.addColorStop(0, 'rgba(34, 211, 238, 0.11)');
  coreLight.addColorStop(0.6, 'rgba(14, 116, 144, 0.04)');
  coreLight.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = coreLight;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Structural corner framing brackets
  const pad = 18;
  const arm = 26;
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(pad, pad + arm);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + arm, pad);
  // Top-right
  ctx.moveTo(width - pad - arm, pad);
  ctx.lineTo(width - pad, pad);
  ctx.lineTo(width - pad, pad + arm);
  // Bottom-left
  ctx.moveTo(pad, height - pad - arm);
  ctx.lineTo(pad, height - pad);
  ctx.lineTo(pad + arm, height - pad);
  // Bottom-right
  ctx.moveTo(width - pad - arm, height - pad);
  ctx.lineTo(width - pad, height - pad);
  ctx.lineTo(width - pad, height - pad - arm);
  ctx.stroke();

  // Subtle scanline pulse
  const scanY = ((time * 40) % (height + 120)) - 60;
  const scanGrad = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
  scanGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
  scanGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.035)');
  scanGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = scanGrad;
  ctx.fillRect(0, scanY - 40, width, 80);
}

function drawPlasmaConduits(ctx, width, height, conduits, time) {
  for (const conduit of conduits) {
    const x1 = conduit.x1 * width;
    const y1 = conduit.y1 * height;
    const x2 = conduit.x2 * width;
    const y2 = conduit.y2 * height;

    // Outer metallic housing
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e2f42';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Inner insulated channel
    ctx.strokeStyle = '#091521';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Plasma energy core glow (brighter emerald-cyan surge when aligned)
    const isLinked = Boolean(conduit.aligned);
    const glowAlpha = (isLinked ? 0.85 : 0.45) + Math.sin(time * (isLinked ? 5 : 2.5) + conduit.phase) * 0.15;
    ctx.strokeStyle = isLinked
      ? `rgba(16, 185, 129, ${Math.min(1, glowAlpha).toFixed(2)})`
      : `rgba(34, 211, 238, ${Math.min(1, glowAlpha).toFixed(2)})`;
    ctx.lineWidth = isLinked ? 8 : 5;
    ctx.shadowColor = isLinked ? '#10b981' : '#22d3ee';
    ctx.shadowBlur = isLinked ? 24 : 12;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Animated plasma flow packets (3 packets when linked, 1 when open)
    const packetCount = isLinked ? 3 : 1;
    const speed = isLinked ? 0.75 : 0.35;
    for (let i = 0; i < packetCount; i++) {
      const t = ((time * speed + conduit.phase * 0.18 + i / packetCount) % 1 + 1) % 1;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      ctx.fillStyle = isLinked ? '#d1fae5' : '#e0faff';
      ctx.shadowBlur = isLinked ? 22 : 14;
      ctx.beginPath();
      ctx.arc(px, py, isLinked ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Conduit label & alignment status
    ctx.shadowBlur = 0;
    ctx.font = '600 10px "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = isLinked ? '#6ee7b7' : 'rgba(127, 155, 184, 0.85)';
    ctx.textAlign = 'center';
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5 - 18;
    const tag = isLinked ? 'LINKED' : 'OPEN';
    ctx.fillText(`${conduit.label} [${tag}]`, mx, Math.max(18, my));
    ctx.restore();
  }
}

function drawThermalStrips(ctx, width, height, state) {
  for (const strip of state.thermalStrips) {
    const cx = strip.x * width;
    const cy = strip.y * height;
    const isSelected = strip.id === state.selectedStripId;
    const isHovered = strip.id === state.hoveredStripId;
    const isLevel = strip.balance === 0;
    const isAligned = strip.aligned;
    const angleRad = ((strip.angle + strip.displayBalance * 4) * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);

    // Expanding lock-in flash ring when strip becomes aligned
    if (strip.alignFlash > 0) {
      const progress = 1 - strip.alignFlash;
      ctx.save();
      ctx.strokeStyle = `rgba(16, 185, 129, ${(strip.alignFlash * 0.85).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34 + progress * 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle target axis guide ticks when selected
    if (isSelected) {
      ctx.save();
      ctx.strokeStyle = isAligned ? 'rgba(16, 185, 129, 0.5)' : 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (strip.requiredAxis === 'horizontal') {
        ctx.moveTo(-48, 0);
        ctx.lineTo(-40, 0);
        ctx.moveTo(40, 0);
        ctx.lineTo(48, 0);
      } else {
        ctx.moveTo(0, -48);
        ctx.lineTo(0, -40);
        ctx.moveTo(0, 40);
        ctx.lineTo(0, 48);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Selection / hover reticle
    if (isSelected || isHovered) {
      ctx.save();
      ctx.strokeStyle = isAligned ? '#10b981' : (isSelected ? '#22d3ee' : 'rgba(56, 189, 248, 0.55)');
      ctx.lineWidth = isSelected ? 2 : 1.5;
      ctx.setLineDash(isSelected ? [6, 4] : [3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Rotate strip housing
    ctx.rotate(angleRad);

    const w = 62;
    const halfW = w / 2;
    const bendOffset = (strip.displayBend || 0) * 0.55; // curved deflection from bending/heat

    // Curved bimetallic strip housing
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = isAligned ? '#10b981' : (isLevel ? '#22d3ee' : '#f59e0b');
    ctx.lineWidth = 18;
    ctx.shadowColor = isAligned
      ? 'rgba(16, 185, 129, 0.65)'
      : (isLevel ? 'rgba(34, 211, 238, 0.4)' : 'rgba(245, 158, 11, 0.4)');
    ctx.shadowBlur = isAligned || isSelected ? 16 : 8;
    ctx.beginPath();
    ctx.moveTo(-halfW + 4, 0);
    ctx.quadraticCurveTo(0, bendOffset, halfW - 4, 0);
    ctx.stroke();

    // Inner dark core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#0d1926';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(-halfW + 4, 0);
    ctx.quadraticCurveTo(0, bendOffset, halfW - 4, 0);
    ctx.stroke();

    // Hot copper/amber band (top curve)
    ctx.strokeStyle = strip.temperature > 60 ? '#ef4444' : '#f59e0b';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-halfW + 6, -3);
    ctx.quadraticCurveTo(0, bendOffset - 3, halfW - 6, -3);
    ctx.stroke();

    // Cool cyan/steel band (bottom curve)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-halfW + 6, 3);
    ctx.quadraticCurveTo(0, bendOffset + 3, halfW - 6, 3);
    ctx.stroke();
    ctx.restore();

    // Center pivot pin
    ctx.fillStyle = isAligned ? '#d1fae5' : '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, bendOffset * 0.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Upright labels & level indicator below strip
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = isAligned ? '#34d399' : (isLevel ? '#7dd3fc' : '#fde68a');
    const angleNorm = ((Math.round(strip.targetAngle) % 360) + 360) % 360;
    const bendText = strip.bendAngle > 0 ? `+${strip.bendAngle}°` : `${strip.bendAngle}°`;
    const statusText = isAligned
      ? 'ALIGNED'
      : `BEND ${bendText}`;
    ctx.fillText(`${strip.id} ${angleNorm}° [${statusText}]`, cx, cy + 48);

    // Mini balance bar (smoothly interpolated dot)
    const barW = 44;
    const barX = cx - barW / 2;
    const barY = cy + 34;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(barX, barY, barW, 4);
    ctx.fillStyle = isAligned ? '#10b981' : (isLevel ? '#22d3ee' : '#f59e0b');
    const dotX = cx + (strip.displayBalance / 2) * (barW / 2 - 4);
    ctx.beginPath();
    ctx.arc(dotX, barY + 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSafeZonesAndTokens(ctx, width, height, state) {
  if (state.safeZones) {
    for (const z of state.safeZones) {
      const w = z.w * width;
      const h = z.h * height;
      const x = z.x * width - w * 0.5;
      const y = z.y * height - h * 0.5;
      ctx.save();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.1)';
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
      ctx.setLineDash([4, 4]);
      roundRect(ctx, x, y, w, h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 8px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = 'rgba(110, 231, 183, 0.8)';
      ctx.textAlign = 'center';
      ctx.fillText('SAFE BAY', z.x * width, y - 4);
      ctx.restore();
    }
  }

  if (state.tokens) {
    for (const token of state.tokens) {
      if (token.collected || token.lost) continue;
      const cx = token.x * width;
      const cy = token.y * height;
      ctx.save();
      ctx.fillStyle = token.protected ? '#34d399' : '#38bdf8';
      ctx.strokeStyle = token.protected ? '#ecfdf5' : '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.shadowColor = token.protected ? '#10b981' : '#38bdf8';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawWindIndicator(ctx, width, height, wind, time) {
  if (!wind) return;
  ctx.save();
  if (wind.active) {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const y = height * (0.2 + i * 0.12);
      const offset = ((time * 260 * wind.direction + i * 170) % width + width) % width;
      ctx.beginPath();
      ctx.moveTo(offset, y);
      ctx.lineTo(offset + 46 * wind.direction, y);
      ctx.stroke();
    }
  }

  // Direction badge top-right
  const label = wind.active
    ? (wind.direction > 0 ? 'WIND GUST →' : '← WIND GUST')
    : 'WIND: CALM';
  ctx.font = '700 11px "Cascadia Code", Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = wind.active ? '#7dd3fc' : 'rgba(148, 163, 184, 0.7)';
  ctx.fillText(label, width - 28, 34);
  ctx.restore();
}

function drawObstacles(ctx, width, height, obstacles) {
  if (!obstacles) return;
  for (const obs of obstacles) {
    const w = obs.w * width;
    const h = obs.h * height;
    const x = obs.x * width - w * 0.5;
    const y = obs.y * height - h * 0.5;

    ctx.save();
    ctx.fillStyle = '#142030';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.stroke();

    // Subtle hazard stripe band
    ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.fillRect(x + 4, y + 4, w - 8, 6);

    ctx.textAlign = 'center';
    ctx.font = '700 9px "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(obs.label, obs.x * width, obs.y * height + 4);
    ctx.restore();
  }
}

function drawPlayerUnit(ctx, width, height, player) {
  if (!player) return;
  const cx = player.x * width;
  const cy = player.y * height;
  const r = player.radius * Math.min(width, height);

  ctx.save();
  if (player.collisionFlash > 0) {
    ctx.strokeStyle = `rgba(239, 68, 68, ${(player.collisionFlash * 0.9).toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  } else if (player.relayFlash > 0) {
    ctx.strokeStyle = `rgba(16, 185, 129, ${(player.relayFlash * 0.9).toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCircuitLatches(ctx, width, height, latches) {
  if (!latches) return;
  for (const latch of latches) {
    const cx = latch.x * width;
    const cy = latch.y * height;
    const w = 68;
    const h = 28;

    ctx.save();
    ctx.translate(cx, cy);

    // Success / error pulse ring
    if (latch.flash > 0) {
      ctx.strokeStyle = `rgba(16, 185, 129, ${(latch.flash * 0.85).toFixed(2)})`;
      ctx.lineWidth = 3;
      roundRect(ctx, -w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 10);
      ctx.stroke();
    } else if (latch.errorFlash > 0) {
      ctx.strokeStyle = `rgba(239, 68, 68, ${(latch.errorFlash * 0.9).toFixed(2)})`;
      ctx.lineWidth = 3;
      roundRect(ctx, -w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 10);
      ctx.stroke();
    }

    // Latch housing
    ctx.fillStyle = '#0d1926';
    ctx.strokeStyle = latch.active
      ? '#10b981'
      : (latch.errorFlash > 0 ? '#ef4444' : '#38bdf8');
    ctx.lineWidth = 2;
    roundRect(ctx, -w / 2, -h / 2, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Animated sliding lever
    const leverX = -w / 2 + 10 + latch.animProgress * (w - 36);
    ctx.fillStyle = latch.active ? '#10b981' : '#f59e0b';
    roundRect(ctx, leverX, -h / 2 + 5, 16, h - 10, 4);
    ctx.fill();

    // Label below latch
    ctx.textAlign = 'center';
    ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = latch.active ? '#6ee7b7' : '#cbd5e1';
    const stateTag = latch.active ? 'LOCKED' : `${latch.minHeat}-${latch.maxHeat}%`;
    ctx.fillText(`${latch.id} [${stateTag}]`, 0, h / 2 + 14);

    ctx.restore();
  }
}

function drawCircuitRelays(ctx, width, height, relays, time) {
  for (const relay of relays) {
    const cx = relay.x * width;
    const cy = relay.y * height;
    const r = 20;

    ctx.save();
    // Outer ring
    ctx.fillStyle = '#111e2e';
    ctx.strokeStyle = relay.active ? '#f59e0b' : '#475569';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = relay.active ? 'rgba(245, 158, 11, 0.55)' : 'transparent';
    ctx.shadowBlur = relay.active ? 14 : 0;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bimetallic inner core
    ctx.shadowBlur = 0;
    const pulse = relay.active ? 0.85 + Math.sin(time * 4) * 0.15 : 0.4;
    ctx.fillStyle = relay.active
      ? `rgba(251, 191, 36, ${pulse.toFixed(2)})`
      : 'rgba(100, 116, 139, 0.5)';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();

    // Relay ID tag
    ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = relay.active ? '#fde68a' : '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(relay.id, cx, cy + r + 14);
    ctx.restore();
  }
}

function drawPlayerArea(ctx, width, height, area, time) {
  const w = area.width * width;
  const h = area.height * height;
  const x = area.x * width - w * 0.5;
  const y = area.y * height - h * 0.5;
  const radius = 10;

  ctx.save();
  // Platform surface
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(14, 116, 144, 0.28)');
  grad.addColorStop(1, 'rgba(7, 25, 40, 0.75)');
  ctx.fillStyle = grad;

  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();

  // Pulsing border
  const alpha = 0.65 + Math.sin(time * 2.5) * 0.2;
  ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 14;
  ctx.setLineDash([8, 6]);
  roundRect(ctx, x, y, w, h, radius);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;

  // Player area labels
  ctx.textAlign = 'center';
  ctx.font = '700 13px "Cascadia Code", Consolas, monospace';
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText(area.label, x + w * 0.5, y + h * 0.45);

  ctx.font = '500 10px "Cascadia Code", Consolas, monospace';
  ctx.fillStyle = 'rgba(125, 211, 252, 0.78)';
  ctx.fillText(area.sublabel, x + w * 0.5, y + h * 0.68);
  ctx.restore();
}

function drawCornerTelemetry(ctx, width, height, state) {
  ctx.save();
  ctx.font = '500 10px "Cascadia Code", Consolas, monospace';
  ctx.fillStyle = 'rgba(127, 155, 184, 0.65)';
  ctx.textAlign = 'left';
  ctx.fillText(`MODE: ${state.mode}  |  SCORE: ${state.score || 0}`, 28, height - 24);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
  ctx.fillText(getTutorialInstruction(state), width * 0.5, 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(127, 155, 184, 0.65)';
  ctx.fillText(`UPTIME: ${state.elapsedTime.toFixed(1)}s`, width - 28, height - 24);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
