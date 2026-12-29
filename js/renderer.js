/**
 * HTML5 Canvas 2D renderer with a futuristic substation theme.
 */

export function renderScene(ctx, width, height, state) {
  ctx.save();

  drawSubstationBackground(ctx, width, height, state.elapsedTime);
  drawPlasmaConduits(ctx, width, height, state.conduits, state.elapsedTime);
  drawCircuitRelays(ctx, width, height, state.relays, state.elapsedTime);
  drawPlayerArea(ctx, width, height, state.playerArea, state.elapsedTime);
  drawCornerTelemetry(ctx, width, height, state);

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

    // Plasma energy core glow
    const glowAlpha = 0.55 + Math.sin(time * 3 + conduit.phase) * 0.2;
    ctx.strokeStyle = `rgba(34, 211, 238, ${glowAlpha.toFixed(2)})`;
    ctx.lineWidth = 6;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Moving plasma pulse packet
    const t = ((time * 0.45 + conduit.phase * 0.2) % 1 + 1) % 1;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    ctx.fillStyle = '#e0faff';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Conduit label
    ctx.shadowBlur = 0;
    ctx.font = '600 10px "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = 'rgba(127, 155, 184, 0.85)';
    ctx.textAlign = 'center';
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5 - 18;
    ctx.fillText(conduit.label, mx, Math.max(18, my));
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
  ctx.fillText(`MODE: ${state.mode}`, 28, height - 24);
  ctx.textAlign = 'right';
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
