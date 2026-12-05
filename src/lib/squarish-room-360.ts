import * as THREE from 'three';

interface SampledRoomPalette {
  ceiling: string;
  floor: string;
  leftWall: string;
  rightWall: string;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function adjustBrightness(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) * factor;
  const g = parseInt(clean.slice(2, 4), 16) * factor;
  const b = parseInt(clean.slice(4, 6), 16) * factor;
  return rgbToHex(r, g, b);
}

/**
 * Samples the actual ceiling, floor, left-wall, and right-wall colors from the room photo
 * so the adjacent flat walls of the 3D squarish room box match naturally with zero duplicated furniture.
 */
function sampleRoomColors(img: HTMLImageElement): SampledRoomPalette {
  const c = document.createElement('canvas');
  const w = 64;
  const h = 64;
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) {
    return {
      ceiling: '#ebe7e0',
      floor: '#b89a78',
      leftWall: '#e2ddd4',
      rightWall: '#dfd9cf',
    };
  }
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const avgRegion = (x0: number, x1: number, y0: number, y1: number): string => {
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * w + x) * 4;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        n++;
      }
    }
    if (n === 0) return '#e5e0d8';
    return rgbToHex(r / n, g / n, b / n);
  };

  return {
    ceiling: avgRegion(16, 48, 0, 7),
    floor: avgRegion(16, 48, 56, 64),
    leftWall: avgRegion(2, 10, 14, 44),
    rightWall: avgRegion(54, 62, 14, 44),
  };
}

function createSideWallTexture(
  wallColor: string,
  ceilingColor: string,
  floorColor: string,
  withArtwork: boolean
): THREE.CanvasTexture {
  const w = 1024;
  const h = 576;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Flat architectural plastered wall with gentle corner ambient occlusion (90-degree room corner feel)
  const wallGrad = ctx.createLinearGradient(0, 0, w, 0);
  wallGrad.addColorStop(0, adjustBrightness(wallColor, 0.88));
  wallGrad.addColorStop(0.12, wallColor);
  wallGrad.addColorStop(0.88, adjustBrightness(wallColor, 1.02));
  wallGrad.addColorStop(1, adjustBrightness(wallColor, 0.88));
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical light falloff from ceiling to floor
  const vertGrad = ctx.createLinearGradient(0, 0, 0, h);
  vertGrad.addColorStop(0, 'rgba(255,255,255,0.06)');
  vertGrad.addColorStop(0.85, 'rgba(0,0,0,0.02)');
  vertGrad.addColorStop(1, 'rgba(0,0,0,0.10)');
  ctx.fillStyle = vertGrad;
  ctx.fillRect(0, 0, w, h);

  // Crisp ceiling shadow line
  ctx.fillStyle = adjustBrightness(ceilingColor, 0.92);
  ctx.fillRect(0, 0, w, 10);

  // Crisp white architectural baseboard along bottom
  ctx.fillStyle = '#f3f0ea';
  ctx.fillRect(0, h - 22, w, 18);
  ctx.fillStyle = adjustBrightness(floorColor, 0.85);
  ctx.fillRect(0, h - 4, w, 4);

  if (withArtwork) {
    // Minimalist architectural gallery frame centered on the flat side wall
    const fw = 250;
    const fh = 180;
    const fx = (w - fw) / 2;
    const fy = (h - fh) / 2 - 20;

    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(fx + 5, fy + 7, fw, fh);

    ctx.fillStyle = '#f7f4ee';
    ctx.fillRect(fx, fy, fw, fh);
    ctx.strokeStyle = '#5c4b3b';
    ctx.lineWidth = 6;
    ctx.strokeRect(fx, fy, fw, fh);

    // Subtle abstract geometric mat inside frame
    ctx.fillStyle = '#e6dfd3';
    ctx.fillRect(fx + 26, fy + 24, fw - 52, fh - 48);
    ctx.fillStyle = '#c8bca9';
    ctx.fillRect(fx + 48, fy + 46, 76, 86);
    ctx.fillStyle = '#9e8f7b';
    ctx.beginPath();
    ctx.arc(fx + 162, fy + 95, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRearEntryWallTexture(
  wallColor: string,
  ceilingColor: string,
  floorColor: string
): THREE.CanvasTexture {
  const w = 1024;
  const h = 576;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const wallGrad = ctx.createLinearGradient(0, 0, w, 0);
  wallGrad.addColorStop(0, adjustBrightness(wallColor, 0.88));
  wallGrad.addColorStop(0.12, adjustBrightness(wallColor, 0.98));
  wallGrad.addColorStop(0.88, adjustBrightness(wallColor, 0.98));
  wallGrad.addColorStop(1, adjustBrightness(wallColor, 0.88));
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Ceiling trim & baseboard
  ctx.fillStyle = adjustBrightness(ceilingColor, 0.92);
  ctx.fillRect(0, 0, w, 10);
  ctx.fillStyle = '#f3f0ea';
  ctx.fillRect(0, h - 22, w, 18);
  ctx.fillStyle = adjustBrightness(floorColor, 0.85);
  ctx.fillRect(0, h - 4, w, 4);

  // Modern Singapore luxury condo flush timber entry door on rear wall
  const dw = 190;
  const dh = 430;
  const dx = Math.round(w * 0.56);
  const dy = h - dh - 4;

  // Door architrave frame
  ctx.fillStyle = '#dcd5ca';
  ctx.fillRect(dx - 10, dy - 10, dw + 20, dh + 10);

  // Warm walnut/taupe laminate condo door leaf
  const doorGrad = ctx.createLinearGradient(dx, dy, dx + dw, dy);
  doorGrad.addColorStop(0, '#7a6855');
  doorGrad.addColorStop(0.5, '#877460');
  doorGrad.addColorStop(1, '#6f5e4c');
  ctx.fillStyle = doorGrad;
  ctx.fillRect(dx, dy, dw, dh);

  // Modern brushed champagne lever handle
  ctx.fillStyle = '#c8b294';
  ctx.fillRect(dx + 22, dy + 215, 34, 7);
  ctx.fillRect(dx + 20, dy + 200, 10, 32);

  // Minimalist wall light switch plate next to door
  ctx.fillStyle = '#f8f6f2';
  ctx.fillRect(dx - 54, dy + 195, 22, 22);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(dx - 54, dy + 195, 22, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCeilingTexture(ceilingColor: string): THREE.CanvasTexture {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(s / 2, s / 2, 40, s / 2, s / 2, s * 0.72);
  grad.addColorStop(0, adjustBrightness(ceilingColor, 1.04));
  grad.addColorStop(1, adjustBrightness(ceilingColor, 0.9));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Subtle recessed architectural downlights
  for (const [lx, ly] of [
    [140, 140],
    [372, 140],
    [140, 372],
    [372, 372],
  ]) {
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.arc(lx, ly, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorTexture(floorColor: string): THREE.CanvasTexture {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(s / 2, s / 2, 30, s / 2, s / 2, s * 0.75);
  grad.addColorStop(0, adjustBrightness(floorColor, 1.05));
  grad.addColorStop(1, adjustBrightness(floorColor, 0.88));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Subtle plank/tile lines so floor reads as a flat horizontal surface
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= s; i += 64) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a complete, distortion-free 3D Squarish Room Mesh (`THREE.BoxGeometry`)
 * with 6 flat rectilinear faces (Right, Left, Ceiling, Floor, Rear Wall, Front Staged Wall).
 * Rooms stay 100% squarish with straight 90° corners and zero double cupboards!
 */
export function buildSquarishRoomBoxMesh(
  frontImg: HTMLImageElement,
  rearImg?: HTMLImageElement | null
): {
  mesh: THREE.Mesh;
  dispose: () => void;
} {
  const palette = sampleRoomColors(frontImg);

  // Squarish condo room proportions (12m x 6.75m x 12m -> exact 16:9 wall aspect ratio!)
  const geo = new THREE.BoxGeometry(12, 6.75, 12);

  const frontTex = new THREE.Texture(frontImg);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.needsUpdate = true;

  const rightTex = createSideWallTexture(palette.rightWall, palette.ceiling, palette.floor, true);
  const leftTex = createSideWallTexture(palette.leftWall, palette.ceiling, palette.floor, false);
  const ceilingTex = createCeilingTexture(palette.ceiling);
  const floorTex = createFloorTexture(palette.floor);

  let rearTex: THREE.Texture;
  if (rearImg) {
    rearTex = new THREE.Texture(rearImg);
    rearTex.colorSpace = THREE.SRGBColorSpace;
    rearTex.needsUpdate = true;
  } else {
    rearTex = createRearEntryWallTexture(palette.leftWall, palette.ceiling, palette.floor);
  }

  // Three.js BoxGeometry face order: [+X (Right), -X (Left), +Y (Top), -Y (Bottom), +Z (Rear), -Z (Front)]
  // Because we render BackSide from INSIDE the box, horizontal UVs on BackSide flip unless mirrored cleanly;
  // mirror repeat on front/rear textures keeps window & wardrobe on the EXACT right/left sides!
  for (const t of [frontTex, rearTex, rightTex, leftTex]) {
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = -1;
    t.offset.x = 1;
  }

  const materials = [
    new THREE.MeshBasicMaterial({ map: rightTex, side: THREE.BackSide }),   // +X Right wall
    new THREE.MeshBasicMaterial({ map: leftTex, side: THREE.BackSide }),    // -X Left wall
    new THREE.MeshBasicMaterial({ map: ceilingTex, side: THREE.BackSide }), // +Y Ceiling
    new THREE.MeshBasicMaterial({ map: floorTex, side: THREE.BackSide }),   // -Y Floor
    new THREE.MeshBasicMaterial({ map: rearTex, side: THREE.BackSide }),    // +Z Rear wall
    new THREE.MeshBasicMaterial({ map: frontTex, side: THREE.BackSide }),   // -Z Front Staged Wall
  ];

  const mesh = new THREE.Mesh(geo, materials);

  const dispose = () => {
    geo.dispose();
    [frontTex, rearTex, rightTex, leftTex, ceilingTex, floorTex].forEach((t) => t.dispose());
    materials.forEach((m) => m.dispose());
  };

  return { mesh, dispose };
}
