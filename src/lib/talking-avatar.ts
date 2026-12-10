import { AvatarFrameStyle, AvatarOption, AvatarPosition, PropertySector } from '@/types/staging';

export const DEFAULT_AVATARS: AvatarOption[] = [
  {
    id: 'avatar-female-default',
    name: 'Female Agent',
    role: 'Default Female Presenter',
    imageUrl: '/avatars/default-female-headshot.webp',
    fullBodyImageUrl: '/avatars/default-female-fullbody.webp',
  },
  {
    id: 'avatar-male-default',
    name: 'Male Agent',
    role: 'Default Male Presenter',
    imageUrl: '/avatars/default-male-headshot.webp',
    fullBodyImageUrl: '/avatars/default-male-fullbody.webp',
  },
];

/**
 * Removes only the exterior border-connected white background of a full-body studio cutout
 * so white shirts/collars inside the silhouette remain 100% intact.
 */
export function prepareStandingCutoutCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const maxH = 720;
  const scale = Math.min(1, maxH / Math.max(1, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Check if corners are near-white studio background
  const isNearWhite = (idx: number) =>
    data[idx] > 236 && data[idx + 1] > 236 && data[idx + 2] > 236;

  if (!isNearWhite(0) && !isNearWhite((w - 1) * 4)) {
    return canvas;
  }

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const enqueueIfWhite = (x: number, y: number) => {
    const pos = y * w + x;
    if (visited[pos]) return;
    const p4 = pos * 4;
    if (data[p4] > 228 && data[p4 + 1] > 228 && data[p4 + 2] > 228) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueueIfWhite(x, 0);
    enqueueIfWhite(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueueIfWhite(0, y);
    enqueueIfWhite(w - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const x = pos % w;
    const y = (pos - x) / w;
    const p4 = pos * 4;
    data[p4 + 3] = 0;

    if (x > 0) enqueueIfWhite(x - 1, y);
    if (x < w - 1) enqueueIfWhite(x + 1, y);
    if (y > 0) enqueueIfWhite(x, y - 1);
    if (y < h - 1) enqueueIfWhite(x, y + 1);
  }

  // Soft 1px feathering on boundary pixels touching transparent background
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const pos = y * w + x;
      if (visited[pos]) continue;
      if (
        visited[pos - 1] ||
        visited[pos + 1] ||
        visited[pos - w] ||
        visited[pos + w]
      ) {
        const p4 = pos * 4;
        const lum = (data[p4] + data[p4 + 1] + data[p4 + 2]) / 3;
        if (lum > 200) {
          data[p4 + 3] = Math.round(data[p4 + 3] * 0.45);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Extracts a smooth 0..1 per-frame speech energy envelope from a decoded AudioBuffer.
 * Works identically for user-recorded mic voice, uploaded audio files, and Gemini AI TTS.
 */
export function extractSpeechEnvelope(audioBuffer: AudioBuffer, fps = 60): Float32Array {
  const channelData = audioBuffer.getChannelData(0);
  const sampleRate = audioBuffer.sampleRate;
  const totalFrames = Math.max(1, Math.ceil(audioBuffer.duration * fps));
  const samplesPerFrame = Math.max(1, Math.floor(sampleRate / fps));

  const raw = new Float32Array(totalFrames);
  let peakRms = 0.001;

  for (let f = 0; f < totalFrames; f++) {
    const start = f * samplesPerFrame;
    const end = Math.min(channelData.length, start + samplesPerFrame);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const s = channelData[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    raw[f] = rms;
    if (rms > peakRms) peakRms = rms;
  }

  const smoothed = new Float32Array(totalFrames);
  let prev = 0;
  for (let f = 0; f < totalFrames; f++) {
    const normalized = Math.min(1, raw[f] / Math.max(0.08, peakRms * 0.72));
    const gated = normalized < 0.08 ? 0 : (normalized - 0.08) / 0.92;
    const alpha = gated > prev ? 0.36 : 0.16;
    prev = prev + alpha * (gated - prev);
    smoothed[f] = prev;
  }

  return smoothed;
}

/**
 * Draws a broadcast-grade Talking Presenter Picture-in-Picture overlay synced to speech amplitude.
 * Supports Studio Circle, Presenter Card, and Standing Full-Body Cutout modes.
 */
export function drawTalkingAvatarOverlay(
  ctx: CanvasRenderingContext2D,
  opts: {
    avatarSource: HTMLImageElement | HTMLCanvasElement;
    presenterLabel: string;
    voiceTag?: string;
    frameStyle: AvatarFrameStyle;
    position: AvatarPosition;
    outW: number;
    outH: number;
    timeSec: number;
    speechLevel: number; // 0..1
  }
) {
  const {
    avatarSource,
    presenterLabel,
    voiceTag,
    frameStyle,
    position,
    outW,
    outH,
    timeSec,
    speechLevel,
  } = opts;

  const isPortrait = outH > outW;
  const isSpeaking = speechLevel > 0.06;

  // ── STANDING FULL-BODY PRESENTER MODE ──
  if (frameStyle === 'standing') {
    const targetH = isPortrait ? 390 : 340;
    const ratio = avatarSource.width / Math.max(1, avatarSource.height);
    const targetW = Math.round(targetH * ratio);
    const marginX = isPortrait ? 18 : 28;
    const x = position === 'bottom-right' ? outW - targetW - marginX : marginX;
    const y = outH - targetH - 36;
    const cx = x + targetW / 2;
    const baseY = y + targetH;

    const breathScale = 1.0 + Math.sin(timeSec * 1.9) * 0.006 + speechLevel * 0.018;
    const swayAngle = Math.sin(timeSec * 3.4) * (0.005 + speechLevel * 0.014);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    ctx.translate(cx, baseY);
    ctx.rotate(swayAngle);
    ctx.scale(breathScale, breathScale);
    ctx.drawImage(avatarSource, -targetW / 2, -targetH, targetW, targetH);
    ctx.restore();

    // Name + live equalizer pill at feet
    const displayName = (presenterLabel || 'Property Advisor').trim().slice(0, 24);
    const subTag = voiceTag ? voiceTag.trim().slice(0, 20) : '';
    const pillText = subTag && subTag !== displayName ? `${displayName} · ${subTag}` : displayName;

    ctx.save();
    ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
    const textW = ctx.measureText(pillText).width;
    const pillW = Math.min(240, Math.max(120, textW + 46));
    const pillH = 26;
    const pillX = Math.max(16, Math.min(outW - pillW - 16, cx - pillW / 2));
    const pillY = outH - 34;

    ctx.fillStyle = 'rgba(11, 13, 18, 0.88)';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 13);
    ctx.fill();
    ctx.strokeStyle = isSpeaking ? '#e5c799' : 'rgba(212, 175, 122, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Mini 3-bar equalizer inside pill
    for (let b = 0; b < 3; b++) {
      const hBar = isSpeaking
        ? Math.max(3, Math.min(13, 3 + speechLevel * 12 * (0.55 + 0.45 * Math.sin(timeSec * 14 + b * 1.4))))
        : 3;
      ctx.fillStyle = isSpeaking ? '#34d399' : '#d4af7a';
      ctx.fillRect(pillX + 12 + b * 5, pillY + pillH / 2 - hBar / 2, 3, hBar);
    }

    ctx.fillStyle = '#f5f3ee';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, pillX + 32, pillY + pillH / 2 + 0.5, pillW - 40);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
    return;
  }

  // ── CIRCLE BUBBLE / ROUNDED PRESENTER CARD MODE ──
  const size =
    frameStyle === 'circle'
      ? isPortrait
        ? 176
        : 196
      : isPortrait
        ? 182
        : 206;
  const cardH = frameStyle === 'circle' ? size : Math.round(size * 1.18);

  const marginX = isPortrait ? 24 : 34;
  const marginBottom = isPortrait ? 128 : 96;

  const x = position === 'bottom-right' ? outW - size - marginX : marginX;
  const y = outH - cardH - marginBottom;
  const cx = x + size / 2;
  const cy = y + cardH / 2;

  ctx.save();

  // 1. Speech-reactive outer gold studio halo
  if (isSpeaking) {
    const pulseSpread = 6 + speechLevel * 16;
    ctx.save();
    ctx.globalAlpha = 0.22 + speechLevel * 0.42;
    ctx.strokeStyle = '#e5c799';
    ctx.lineWidth = 3 + speechLevel * 3.5;
    ctx.beginPath();
    if (frameStyle === 'circle') {
      ctx.arc(cx, cy, size / 2 + pulseSpread * 0.55, 0, Math.PI * 2);
    } else {
      ctx.roundRect(
        x - pulseSpread * 0.45,
        y - pulseSpread * 0.45,
        size + pulseSpread * 0.9,
        cardH + pulseSpread * 0.9,
        24
      );
    }
    ctx.stroke();
    ctx.restore();
  }

  // 2. Drop shadow container
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#0e1118';
  ctx.beginPath();
  if (frameStyle === 'circle') {
    ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  } else {
    ctx.roundRect(x, y, size, cardH, 20);
  }
  ctx.fill();
  ctx.restore();

  // 3. Clipped portrait with natural speaking micro-motion
  ctx.save();
  ctx.beginPath();
  if (frameStyle === 'circle') {
    ctx.arc(cx, cy, size / 2 - 2, 0, Math.PI * 2);
  } else {
    ctx.roundRect(x + 2, y + 2, size - 4, cardH - 4, 18);
  }
  ctx.clip();

  const breathScale = 1.03 + Math.sin(timeSec * 1.9) * 0.008;
  const talkScale = speechLevel * 0.036;
  const totalScale = breathScale + talkScale;
  const talkTilt = Math.sin(timeSec * 4.2) * (0.006 + speechLevel * 0.022);
  const talkBobY = Math.sin(timeSec * 2.4) * 1.5 - speechLevel * 3.5;

  const imgRatio = avatarSource.width / Math.max(1, avatarSource.height);
  const boxRatio = size / cardH;
  let drawW = size;
  let drawH = cardH;
  if (imgRatio > boxRatio) {
    drawH = cardH * totalScale;
    drawW = drawH * imgRatio;
  } else {
    drawW = size * totalScale;
    drawH = drawW / imgRatio;
  }

  ctx.translate(cx, cy + talkBobY);
  ctx.rotate(talkTilt);
  ctx.drawImage(avatarSource, -drawW / 2, -drawH / 2, drawW, drawH);

  const innerGrad = ctx.createLinearGradient(0, cardH * 0.12, 0, cardH / 2);
  innerGrad.addColorStop(0, 'rgba(0,0,0,0)');
  innerGrad.addColorStop(1, 'rgba(8,10,16,0.72)');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(-size, 0, size * 2, cardH);

  ctx.restore();

  // 4. Crisp gold studio border ring
  ctx.save();
  ctx.strokeStyle = isSpeaking ? '#e5c799' : 'rgba(212, 175, 122, 0.72)';
  ctx.lineWidth = isSpeaking ? 3.5 : 2.5;
  ctx.beginPath();
  if (frameStyle === 'circle') {
    ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  } else {
    ctx.roundRect(x, y, size, cardH, 20);
  }
  ctx.stroke();
  ctx.restore();

  // 5. Real-time 5-bar voice equalizer inside bottom center of avatar
  const barCount = 5;
  const barW = 4;
  const barGap = 4;
  const eqTotalW = barCount * barW + (barCount - 1) * barGap;
  const eqStartX = cx - eqTotalW / 2;
  const eqBaseY = y + cardH - (frameStyle === 'circle' ? 18 : 14);

  for (let b = 0; b < barCount; b++) {
    const phase = timeSec * 14 + b * 1.25;
    const harmonic = 0.55 + 0.45 * Math.sin(phase);
    const barH = isSpeaking
      ? Math.max(4, Math.min(20, 4 + speechLevel * 18 * harmonic))
      : 3.5;
    ctx.fillStyle = isSpeaking ? '#f1d7a8' : 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.roundRect(eqStartX + b * (barW + barGap), eqBaseY - barH, barW, barH, 2);
    ctx.fill();
  }

  // 6. Presenter Name / Voice Label Pill directly below the avatar
  const displayName = (presenterLabel || 'Property Advisor').trim().slice(0, 26);
  const subTag = voiceTag ? voiceTag.trim().slice(0, 22) : '';
  const pillText = subTag && subTag !== displayName ? `${displayName} · ${subTag}` : displayName;

  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
  const textW = ctx.measureText(pillText).width;
  const pillW = Math.min(size + 42, Math.max(106, textW + 28));
  const pillH = 26;
  const pillX = Math.max(16, Math.min(outW - pillW - 16, cx - pillW / 2));
  const pillY = y + cardH + 8;

  ctx.fillStyle = 'rgba(11, 13, 18, 0.88)';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 175, 122, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = isSpeaking ? '#34d399' : '#d4af7a';
  ctx.beginPath();
  ctx.arc(pillX + 12, pillY + pillH / 2, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f5f3ee';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, pillX + 21, pillY + pillH / 2 + 0.5, pillW - 28);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

/**
 * Draws clean, broadcast-style lower-third captions synced across the video duration
 * using the user's typed or AI-generated narrative script.
 */
export function drawSubtitleCaption(
  ctx: CanvasRenderingContext2D,
  opts: {
    script: string;
    progress: number;
    outW: number;
    outH: number;
    avatarActive: boolean;
    avatarPosition: AvatarPosition;
  }
) {
  const { script, progress, outW, outH, avatarActive, avatarPosition } = opts;
  const clean = script.replace(/\s+/g, ' ').trim();
  if (!clean) return;

  const words = clean.split(' ');
  const chunkSize = outW >= 1000 ? 12 : 8;
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' '));
  }
  if (chunks.length === 0) return;

  const idx = Math.min(chunks.length - 1, Math.floor(progress * chunks.length));
  const text = chunks[idx];

  ctx.save();
  const fontSize = outW >= 1000 ? 18 : 15;
  ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;

  const maxBoxW = avatarActive ? outW - 280 : outW - 100;
  const measuredW = ctx.measureText(text).width;
  const boxW = Math.min(maxBoxW, measuredW + 34);
  const boxH = fontSize + 20;

  let boxX = (outW - boxW) / 2;
  if (avatarActive) {
    boxX = avatarPosition === 'bottom-right' ? 32 : outW - boxW - 32;
  }
  const boxY = outH - 122;

  ctx.fillStyle = 'rgba(9, 11, 16, 0.80)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, boxX + 17, boxY + boxH / 2 + 0.5, boxW - 34);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Generates an instant, zero-cost editable property walkthrough narrative script
 * based on the property's real details (works even without any AI API key!).
 */
export function buildFreeTemplateScript(opts: {
  propertyTitle: string;
  address: string;
  sector: PropertySector;
  subTypeLabel: string;
  specs: string;
  roomNames: string[];
  facilityNames: string[];
  includeFloorPlan: boolean;
}): string {
  const {
    propertyTitle,
    address,
    sector,
    subTypeLabel,
    specs,
    roomNames,
    facilityNames,
    includeFloorPlan,
  } = opts;

  const locPhrase = address.trim() ? ` located at ${address.trim()}` : '';
  const specsPhrase = specs.trim() ? `, featuring ${specs.trim()}` : '';
  const intro =
    sector === 'residential'
      ? `Welcome to ${propertyTitle}${locPhrase} — an exceptional ${subTypeLabel} residence${specsPhrase}.`
      : `Welcome to ${propertyTitle}${locPhrase} — a versatile ${subTypeLabel} space${specsPhrase}, designed for modern operations.`;

  const fpLine = includeFloorPlan
    ? ` Starting with the floor plan, notice how efficiently every square foot is laid out.`
    : '';

  const roomsLine =
    roomNames.length > 0
      ? ` As we step through ${roomNames.slice(0, 5).join(', ')}, see how virtual staging transforms each space with balanced proportions, warm natural light, and timeless finishes.`
      : ` Step inside to experience the spacious layout and thoughtfully styled interiors.`;

  const facLine =
    facilityNames.length > 0
      ? ` Beyond the unit, enjoy curated facilities including ${facilityNames.slice(0, 4).join(', ')}.`
      : '';

  const outro = ` Contact me today to arrange your private viewing of ${propertyTitle}.`;

  return `${intro}${fpLine}${roomsLine}${facLine}${outro}`.replace(/\s+/g, ' ').trim();
}
