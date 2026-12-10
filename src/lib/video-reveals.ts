/**
 * High-resolution canvas helpers for creative real-estate Before → After video transitions.
 */

export function drawCoverInRect(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource & { width?: number; height?: number; videoWidth?: number; videoHeight?: number },
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  zoom = 1,
  panXRatio = 0,
  panYRatio = 0
) {
  const srcW =
    ('videoWidth' in img && img.videoWidth) ||
    ('width' in img && typeof img.width === 'number' ? img.width : rw);
  const srcH =
    ('videoHeight' in img && img.videoHeight) ||
    ('height' in img && typeof img.height === 'number' ? img.height : rh);

  if (!srcW || !srcH) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();

  const imgRatio = srcW / srcH;
  const rectRatio = rw / rh;
  let dw = rw;
  let dh = rh;
  if (imgRatio > rectRatio) {
    dh = rh * zoom;
    dw = dh * imgRatio;
  } else {
    dw = rw * zoom;
    dh = dw / imgRatio;
  }

  const maxPanX = Math.max(0, (dw - rw) / 2);
  const maxPanY = Math.max(0, (dh - rh) / 2);
  const dx = rx + (rw - dw) / 2 + panXRatio * maxPanX;
  const dy = ry + (rh - dh) / 2 + panYRatio * maxPanY;

  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

/**
 * Draws an animated full-screen Magic Curtain Wipe transforming `beforeImg` into `afterImg`
 * with a glowing gold vertical sweep handle and crisp Before/After labels.
 */
export function drawCurtainWipeFrame(
  ctx: CanvasRenderingContext2D,
  opts: {
    beforeImg: HTMLImageElement;
    afterImg: HTMLImageElement;
    beforeLabel: string;
    afterLabel: string;
    wipeProgress: number; // 0 = 100% before, 1 = 100% after
    zoom: number;
    outW: number;
    outH: number;
  }
) {
  const { beforeImg, afterImg, beforeLabel, afterLabel, wipeProgress, zoom, outW, outH } = opts;
  const clamped = Math.max(0, Math.min(1, wipeProgress));
  const splitX = Math.round(outW * clamped);

  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, outW, outH);

  // Full background = BEFORE (original / previous style)
  drawCoverInRect(ctx, beforeImg, 0, 0, outW, outH, zoom);

  // Revealed left side (0..splitX) = AFTER (new staged design)
  if (splitX > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, outH);
    ctx.clip();
    drawCoverInRect(ctx, afterImg, 0, 0, outW, outH, zoom);
    ctx.restore();
  }

  // Glowing gold sweep line & center pill handle while wiping
  if (clamped > 0.01 && clamped < 0.99) {
    ctx.save();
    ctx.shadowColor = 'rgba(212, 175, 122, 0.85)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#e5c799';
    ctx.fillRect(splitX - 2, 0, 4, outH);

    // Subtle specular sheen trail just behind the bar
    const trailW = 70;
    const grad = ctx.createLinearGradient(splitX - trailW, 0, splitX, 0);
    grad.addColorStop(0, 'rgba(229, 199, 153, 0)');
    grad.addColorStop(1, 'rgba(229, 199, 153, 0.24)');
    ctx.fillStyle = grad;
    ctx.fillRect(Math.max(0, splitX - trailW), 0, Math.min(trailW, splitX), outH);

    // Circular handle
    const handleY = Math.round(outH * 0.5);
    ctx.fillStyle = '#0b0d10';
    ctx.beginPath();
    ctx.arc(splitX, handleY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e5c799';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#e5c799';
    ctx.font = '700 13px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⇄', splitX, handleY + 0.5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

  // Top-left AFTER badge (visible once wipe starts)
  if (clamped > 0.08) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (clamped - 0.08) * 5);
    const label = afterLabel.toUpperCase().slice(0, 34);
    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
    const badgeW = Math.min(340, Math.max(170, ctx.measureText(label).width + 34));
    ctx.fillStyle = '#d4af7a';
    ctx.beginPath();
    ctx.roundRect(24, 24, badgeW, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#0b0d10';
    ctx.fillText(label, 41, 45);
    ctx.restore();
  }

  // Top-right BEFORE badge (fades out once wipe finishes)
  if (clamped < 0.92) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (0.92 - clamped) * 5);
    const label = beforeLabel.toUpperCase().slice(0, 28);
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
    const badgeW = Math.min(260, Math.max(155, ctx.measureText(label).width + 32));
    ctx.fillStyle = 'rgba(11, 13, 16, 0.84)';
    ctx.beginPath();
    ctx.roundRect(outW - badgeW - 24, 24, badgeW, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#f4f2ed';
    ctx.fillText(label, outW - badgeW - 8, 45);
    ctx.restore();
  }
}

/**
 * Draws the classic crisp Side-by-Side (16:9) or Top/Bottom (9:16) Before & After Split frame.
 */
export function drawSideBySideFrame(
  ctx: CanvasRenderingContext2D,
  opts: {
    beforeImg: HTMLImageElement;
    afterImg: HTMLImageElement;
    afterStyleLabel: string;
    aspectRatio: '16:9' | '9:16';
    zoom: number;
    outW: number;
    outH: number;
  }
) {
  const { beforeImg, afterImg, afterStyleLabel, aspectRatio, zoom, outW, outH } = opts;

  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, outW, outH);

  if (aspectRatio === '16:9') {
    const halfW = Math.floor(outW / 2);
    drawCoverInRect(ctx, beforeImg, 0, 0, halfW - 2, outH, zoom);
    drawCoverInRect(ctx, afterImg, halfW + 2, 0, outW - halfW - 2, outH, zoom);

    ctx.fillStyle = '#d4af7a';
    ctx.fillRect(halfW - 2, 0, 4, outH);

    ctx.fillStyle = 'rgba(11, 13, 16, 0.82)';
    ctx.beginPath();
    ctx.roundRect(24, 24, 184, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#f4f2ed';
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('BEFORE · ORIGINAL', 42, 45);

    ctx.fillStyle = '#d4af7a';
    ctx.beginPath();
    ctx.roundRect(halfW + 24, 24, 270, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#0b0d10';
    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
    const afterBadge = `AFTER · ${afterStyleLabel.toUpperCase()}`.slice(0, 32);
    ctx.fillText(afterBadge, halfW + 40, 45);
  } else {
    const halfH = Math.floor(outH / 2);
    drawCoverInRect(ctx, beforeImg, 0, 0, outW, halfH - 2, zoom);
    drawCoverInRect(ctx, afterImg, 0, halfH + 2, outW, outH - halfH - 2, zoom);

    ctx.fillStyle = '#d4af7a';
    ctx.fillRect(0, halfH - 2, outW, 4);

    ctx.fillStyle = 'rgba(11, 13, 16, 0.82)';
    ctx.beginPath();
    ctx.roundRect(24, 24, 184, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#f4f2ed';
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('BEFORE · ORIGINAL', 42, 45);

    ctx.fillStyle = '#d4af7a';
    ctx.beginPath();
    ctx.roundRect(24, halfH + 24, 270, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#0b0d10';
    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
    const afterBadge = `AFTER · ${afterStyleLabel.toUpperCase()}`.slice(0, 32);
    ctx.fillText(afterBadge, 40, halfH + 45);
  }
}
