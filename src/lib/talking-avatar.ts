import { AvatarFrameStyle, AvatarOption, AvatarPosition, PropertySector } from '@/types/staging';

export const DEFAULT_AVATARS: AvatarOption[] = [
  {
    id: 'avatar-chloe',
    name: 'Chloe Tan',
    role: 'Luxury Condo Specialist',
    imageUrl: '/avatars/agent-female-luxury.jpg',
  },
  {
    id: 'avatar-marcus',
    name: 'Marcus Lim',
    role: 'Property Director',
    imageUrl: '/avatars/agent-male-director.jpg',
  },
  {
    id: 'avatar-hannah',
    name: 'Hannah Ong',
    role: 'Residential Advisor',
    imageUrl: '/avatars/agent-female-advisor.jpg',
  },
];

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

  // Normalize and apply smooth attack/release envelope so avatar motion feels natural & organic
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
 * Uses subtle organic head-nod, breathing zoom, reactive gold audio halo, and live 5-bar voice equalizer.
 */
export function drawTalkingAvatarOverlay(
  ctx: CanvasRenderingContext2D,
  opts: {
    avatarImg: HTMLImageElement;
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
    avatarImg,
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
  const size = frameStyle === 'circle'
    ? (isPortrait ? 176 : 196)
    : (isPortrait ? 182 : 206);
  const cardH = frameStyle === 'circle' ? size : Math.round(size * 1.18);

  const marginX = isPortrait ? 24 : 34;
  const marginBottom = isPortrait ? 128 : 96;

  const x = position === 'bottom-right' ? outW - size - marginX : marginX;
  const y = outH - cardH - marginBottom;
  const cx = x + size / 2;
  const cy = y + cardH / 2;

  const isSpeaking = speechLevel > 0.06;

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

  // 3. Clipped portrait with natural speaking micro-motion (breathing + subtle head tilt & cadence scale)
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
  const talkTilt =
    Math.sin(timeSec * 4.2) * (0.006 + speechLevel * 0.022);
  const talkBobY =
    Math.sin(timeSec * 2.4) * 1.5 - speechLevel * 3.5;

  const imgRatio = avatarImg.width / avatarImg.height;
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
  ctx.drawImage(avatarImg, -drawW / 2, -drawH / 2, drawW, drawH);

  // Subtle lower vignette inside portrait for equalizer legibility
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

  // Live green/gold speaking dot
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
    progress: number; // 0..1 across full video
    outW: number;
    outH: number;
    avatarActive: boolean;
    avatarPosition: AvatarPosition;
  }
) {
  const { script, progress, outW, outH, avatarActive, avatarPosition } = opts;
  const clean = script.replace(/\s+/g, ' ').trim();
  if (!clean) return;

  // Split into digestible ~10-12 word caption chunks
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
