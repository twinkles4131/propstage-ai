/**
 * Generates clean, realistic architectural SVG/Canvas room data URLs on the client
 * so agents can test the full Staging + 3D + Video workflow out-of-the-box before uploading photos.
 */
export function createSampleUnstagedRoomDataUrl(variant: 'living' | 'bedroom' = 'living'): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Architectural perspective coordinates (back wall rectangle)
  const bx1 = 290, by1 = 140, bx2 = 990, by2 = 545;

  // 1. Ceiling with subtle warm recessed light gradient
  const ceilGrad = ctx.createLinearGradient(0, 0, 0, by1);
  ceilGrad.addColorStop(0, '#EAE6DF');
  ceilGrad.addColorStop(1, '#DCD6CC');
  ctx.fillStyle = ceilGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(1280, 0);
  ctx.lineTo(bx2, by1);
  ctx.lineTo(bx1, by1);
  ctx.closePath();
  ctx.fill();

  // 2. Left Wall (warm gallery alabaster)
  const leftGrad = ctx.createLinearGradient(0, 0, bx1, 0);
  leftGrad.addColorStop(0, '#EFECE6');
  leftGrad.addColorStop(1, '#DFD9CE');
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(bx1, by1);
  ctx.lineTo(bx1, by2);
  ctx.lineTo(0, 800);
  ctx.closePath();
  ctx.fill();

  // 3. Right Wall (bright window wall side)
  const rightGrad = ctx.createLinearGradient(bx2, 0, 1280, 0);
  rightGrad.addColorStop(0, '#E3DDD2');
  rightGrad.addColorStop(1, '#F5F2EB');
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(bx2, by1);
  ctx.lineTo(1280, 0);
  ctx.lineTo(1280, 800);
  ctx.lineTo(bx2, by2);
  ctx.closePath();
  ctx.fill();

  // 4. Back Wall
  const backGrad = ctx.createLinearGradient(bx1, by1, bx2, by2);
  backGrad.addColorStop(0, '#E7E2D8');
  backGrad.addColorStop(1, '#EFECE4');
  ctx.fillStyle = backGrad;
  ctx.fillRect(bx1, by1, bx2 - bx1, by2 - by1);

  // 5. Floor (Engineered Warm Oak Planks with perspective lines)
  const floorGrad = ctx.createLinearGradient(0, by2, 0, 800);
  floorGrad.addColorStop(0, variant === 'living' ? '#B99976' : '#C8B094');
  floorGrad.addColorStop(0.5, variant === 'living' ? '#CCA982' : '#D6BE9F');
  floorGrad.addColorStop(1, variant === 'living' ? '#A6835E' : '#B79B7A');
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(bx1, by2);
  ctx.lineTo(bx2, by2);
  ctx.lineTo(1280, 800);
  ctx.lineTo(0, 800);
  ctx.closePath();
  ctx.fill();

  // Perspective floor planks radiating from central vanishing point
  ctx.strokeStyle = 'rgba(78, 52, 28, 0.16)';
  ctx.lineWidth = 1.2;
  const vx = 640, vy = 360;
  for (let i = -14; i <= 14; i++) {
    const targetX = 640 + i * 75;
    // Clip to floor trapezoid by finding intersection with y = by2
    const t = (by2 - vy) / (800 - vy);
    const startX = vx + (targetX - vx) * t;
    if (startX >= bx1 - 10 && startX <= bx2 + 10) {
      ctx.beginPath();
      ctx.moveTo(startX, by2);
      ctx.lineTo(targetX, 800);
      ctx.stroke();
    }
  }
  // Horizontal plank joints
  for (const y of [575, 612, 658, 715, 780]) {
    ctx.beginPath();
    const ratio = (y - by2) / (800 - by2);
    const lx = bx1 * (1 - ratio);
    const rx = bx2 + (1280 - bx2) * ratio;
    ctx.moveTo(lx, y);
    ctx.lineTo(rx, y);
    ctx.stroke();
  }

  // 6. Floor-to-ceiling Window on Back/Right
  if (variant === 'living') {
    const wx = 480, wy = 175, ww = 440, wh = 345;
    const skyGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    skyGrad.addColorStop(0, '#CFE4F5');
    skyGrad.addColorStop(0.55, '#EDF4FA');
    skyGrad.addColorStop(0.7, '#D5DFDA');
    skyGrad.addColorStop(1, '#BAC7BE');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(wx, wy, ww, wh);

    // Subtle skyline / greenery silhouette outside window
    ctx.fillStyle = 'rgba(135, 152, 162, 0.35)';
    ctx.fillRect(wx + 30, wy + 185, 48, 95);
    ctx.fillRect(wx + 95, wy + 150, 62, 130);
    ctx.fillRect(wx + 185, wy + 170, 55, 110);
    ctx.fillRect(wx + 290, wy + 140, 70, 140);
    ctx.fillStyle = 'rgba(110, 138, 112, 0.42)';
    ctx.beginPath();
    ctx.arc(wx + 80, wy + 295, 55, 0, Math.PI * 2);
    ctx.arc(wx + 210, wy + 305, 70, 0, Math.PI * 2);
    ctx.arc(wx + 350, wy + 290, 65, 0, Math.PI * 2);
    ctx.fill();

    // Architectural dark bronze mullions
    ctx.strokeStyle = '#363432';
    ctx.lineWidth = 6;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.lineWidth = 4;
    for (let m = 1; m <= 3; m++) {
      ctx.beginPath();
      ctx.moveTo(wx + (ww / 4) * m, wy);
      ctx.lineTo(wx + (ww / 4) * m, wy + wh);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(wx, wy + wh * 0.72);
    ctx.lineTo(wx + ww, wy + wh * 0.72);
    ctx.stroke();

    // Sunbeam polygon cast onto floor
    const sunGrad = ctx.createLinearGradient(wx, by2, wx - 120, 790);
    sunGrad.addColorStop(0, 'rgba(255, 252, 238, 0.38)');
    sunGrad.addColorStop(1, 'rgba(255, 252, 238, 0.0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.moveTo(wx, by2);
    ctx.lineTo(wx + ww, by2);
    ctx.lineTo(wx + ww - 90, 790);
    ctx.lineTo(wx - 150, 790);
    ctx.closePath();
    ctx.fill();
  } else {
    // Master bedroom window on right wall + architectural panel molding on back wall
    ctx.strokeStyle = 'rgba(160, 152, 140, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(340, 185, 175, 300);
    ctx.strokeRect(550, 185, 180, 300);
    ctx.strokeRect(765, 185, 175, 300);

    // Right wall tall window
    ctx.fillStyle = '#E3EFF8';
    ctx.beginPath();
    ctx.moveTo(1035, 145);
    ctx.lineTo(1215, 65);
    ctx.lineTo(1215, 645);
    ctx.lineTo(1035, 535);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3C3936';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // 7. Baseboards & crisp architectural corner edges
  ctx.strokeStyle = '#F7F5F0';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 794);
  ctx.lineTo(bx1, by2 - 2);
  ctx.lineTo(bx2, by2 - 2);
  ctx.lineTo(1280, 794);
  ctx.stroke();

  // Subtle corner shadow lines
  ctx.strokeStyle = 'rgba(60, 55, 48, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bx1, by1);
  ctx.lineTo(bx1, by2);
  ctx.moveTo(bx2, by1);
  ctx.lineTo(bx2, by2);
  ctx.moveTo(0, 0);
  ctx.lineTo(bx1, by1);
  ctx.lineTo(bx2, by1);
  ctx.lineTo(1280, 0);
  ctx.stroke();

  // Ceiling recessed downlights
  for (const [lx, ly, rx, ry] of [
    [420, 82, 16, 5],
    [640, 82, 16, 5],
    [860, 82, 16, 5],
  ]) {
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.ellipse(lx, ly, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#BFB8AC';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  return canvas.toDataURL('image/jpeg', 0.92);
}
