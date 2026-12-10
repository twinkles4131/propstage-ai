import { AvatarPosition, ReelsCreativeConfig } from '@/types/staging';

export const VIRAL_HOOK_PRESETS: { id: string; label: string; text: string }[] = [
  {
    id: 'wait-transform',
    label: 'Wait till you see this transform...',
    text: 'Wait till you see this empty room transform...',
  },
  {
    id: 'empty-to-dream',
    label: 'Empty Unit → Dream Home',
    text: 'Empty Unit → Dream Home in 3 Seconds',
  },
  {
    id: 'which-design',
    label: '3 Ways to Style — A, B or C?',
    text: 'Which design would you move into? A, B, or C?',
  },
  {
    id: 'pov-tour',
    label: 'POV: Stepping Into Your Next Home',
    text: 'POV: Stepping inside your dream home',
  },
  {
    id: 'commercial-makeover',
    label: 'Blank Space → Ready-to-Move HQ',
    text: 'Bare unit → Move-in ready showcase space',
  },
];

export const POLL_PROMPT_PRESETS: { id: string; label: string; text: string }[] = [
  {
    id: 'abc-vote',
    label: 'Comment A, B, or C!',
    text: 'Comment A, B, or C — which design would you choose?',
  },
  {
    id: 'before-after-rate',
    label: 'Rate This Makeover 1–10',
    text: 'Rate this before & after makeover 1 to 10 below!',
  },
  {
    id: 'would-you-live',
    label: 'Would You Move In?',
    text: 'Save this for renovation inspo — would you live here?',
  },
];

export const CTA_HEADLINE_PRESETS: { id: string; label: string; text: string }[] = [
  {
    id: 'dm-floorplan',
    label: "DM 'FLOORPLAN' for Brochure",
    text: "DM 'FLOORPLAN' or WhatsApp for Full Brochure & Price",
  },
  {
    id: 'private-viewing',
    label: 'WhatsApp for Private Viewing',
    text: 'WhatsApp Today to Arrange Your Exclusive Private Viewing',
  },
  {
    id: 'free-staging',
    label: 'Book a Listing Consultation',
    text: 'Selling or Renting? Contact Me for a Free Property Valuation',
  },
];

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Draws the bold "Stop-the-Scroll" Viral Hook Opener pill during the first 2.6 seconds of the video.
 */
export function drawViralHookOverlay(
  ctx: CanvasRenderingContext2D,
  opts: {
    hookText: string;
    globalSec: number;
    outW: number;
    outH: number;
  }
) {
  const { hookText, globalSec, outW, outH } = opts;
  const clean = hookText.trim();
  if (!clean || globalSec > 2.8) return;

  let alpha = 1;
  let slideY = 0;
  if (globalSec < 0.35) {
    const t = globalSec / 0.35;
    alpha = t;
    slideY = (1 - t) * 18;
  } else if (globalSec > 2.35) {
    alpha = Math.max(0, 1 - (globalSec - 2.35) / 0.45);
  }
  if (alpha <= 0.01) return;

  const isPortrait = outH > outW;
  const fontSize = isPortrait ? 30 : 34;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
  const maxTextW = outW - (isPortrait ? 88 : 220);
  const lines = wrapTextLines(ctx, clean, maxTextW).slice(0, 3);
  const lineH = fontSize + 10;

  let maxLineW = 0;
  lines.forEach((l) => {
    const w = ctx.measureText(l).width;
    if (w > maxLineW) maxLineW = w;
  });

  const padX = 28;
  const padY = 18;
  const boxW = Math.min(outW - 48, maxLineW + padX * 2);
  const boxH = lines.length * lineH + padY * 2 - 4;
  const boxX = (outW - boxW) / 2;
  const boxY = Math.round(outH * (isPortrait ? 0.16 : 0.14) + slideY);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = 'rgba(10, 12, 18, 0.86)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 18);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#e5c799';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, idx) => {
    const ly = boxY + padY + idx * lineH + lineH / 2 - 2;
    ctx.fillText(line, outW / 2, ly, boxW - padX * 1.4);
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Draws sleek floating Spec / Price / MRT Callout Pills along the top-right corner
 * (StackedHomes / TikTok Reels style).
 */
export function drawSpecCalloutPills(
  ctx: CanvasRenderingContext2D,
  opts: {
    priceTag: string;
    mrtOrLocationTag: string;
    customHighlightTag: string;
    specs: string;
    globalSec: number;
    outW: number;
    outH: number;
  }
) {
  const {
    priceTag,
    mrtOrLocationTag,
    customHighlightTag,
    specs,
    globalSec,
    outW,
  } = opts;

  const pills: Array<{ text: string; accent?: boolean }> = [];
  if (priceTag.trim()) pills.push({ text: priceTag.trim(), accent: true });
  if (mrtOrLocationTag.trim()) pills.push({ text: mrtOrLocationTag.trim() });
  if (customHighlightTag.trim()) pills.push({ text: customHighlightTag.trim() });
  if (pills.length === 0 && specs.trim()) pills.push({ text: specs.trim() });

  if (pills.length === 0) return;

  ctx.save();
  ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
  let curY = 72;

  pills.forEach((pill, idx) => {
    const delay = 0.2 + idx * 0.25;
    if (globalSec < delay) return;
    const appear = Math.min(1, (globalSec - delay) / 0.35);
    const slideX = (1 - appear) * 20;

    const label = pill.text.slice(0, 34);
    const w = Math.min(290, Math.max(96, ctx.measureText(label).width + 28));
    const h = 30;
    const x = outW - w - 24 + slideX;

    ctx.save();
    ctx.globalAlpha = appear;
    ctx.fillStyle = pill.accent ? '#d4af7a' : 'rgba(11, 13, 18, 0.84)';
    ctx.beginPath();
    ctx.roundRect(x, curY, w, h, 15);
    ctx.fill();

    if (!pill.accent) {
      ctx.strokeStyle = 'rgba(212, 175, 122, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.fillStyle = pill.accent ? '#0b0d10' : '#f5f3ee';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 14, curY + h / 2 + 0.5, w - 24);
    ctx.restore();

    curY += h + 8;
  });

  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Draws the engagement Poll prompt ("Comment A, B, or C — which design wins?").
 */
export function drawPollOverlay(
  ctx: CanvasRenderingContext2D,
  opts: {
    pollPromptText: string;
    outW: number;
    outH: number;
    avatarActive: boolean;
    avatarPosition: AvatarPosition;
  }
) {
  const { pollPromptText, outW, outH, avatarActive, avatarPosition } = opts;
  const clean = pollPromptText.trim();
  if (!clean) return;

  ctx.save();
  const fontSize = outW >= 1000 ? 15 : 13;
  ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
  const maxW = avatarActive ? outW - 280 : outW - 64;
  const w = Math.min(maxW, Math.max(210, ctx.measureText(clean).width + 38));
  const h = 36;

  let x = (outW - w) / 2;
  if (avatarActive) {
    x = avatarPosition === 'bottom-right' ? 32 : outW - w - 32;
  }
  const y = outH - 166;

  ctx.fillStyle = 'rgba(212, 175, 122, 0.94)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();

  ctx.fillStyle = '#0b0d10';
  ctx.textBaseline = 'middle';
  ctx.fillText(clean, x + 19, y + h / 2 + 0.5, w - 32);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Bold TikTok / IG Reels word-by-word karaoke captions with gold highlighted active word.
 */
export function drawKaraokeCaptions(
  ctx: CanvasRenderingContext2D,
  opts: {
    script: string;
    progress: number; // 0..1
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
  if (words.length === 0) return;

  const wordsPerGroup = outW >= 1000 ? 5 : 4;
  const activeWordIdx = Math.min(words.length - 1, Math.floor(progress * words.length));
  const groupIdx = Math.floor(activeWordIdx / wordsPerGroup);
  const groupStart = groupIdx * wordsPerGroup;
  const groupWords = words.slice(groupStart, groupStart + wordsPerGroup);
  const localActiveIdx = activeWordIdx - groupStart;

  ctx.save();
  const fontSize = outW >= 1000 ? 30 : 24;
  ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;

  const spaceW = ctx.measureText(' ').width;
  const wordWidths = groupWords.map((w) => ctx.measureText(w.toUpperCase()).width);
  const totalW =
    wordWidths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, groupWords.length - 1);

  const boxW = Math.min(outW - 56, totalW + 40);
  const boxH = fontSize + 24;

  let centerX = outW / 2;
  if (avatarActive) {
    centerX = avatarPosition === 'bottom-right' ? outW * 0.41 : outW * 0.59;
  }
  const boxX = Math.max(24, Math.min(outW - boxW - 24, centerX - boxW / 2));
  const boxY = outH - 178;

  ctx.fillStyle = 'rgba(8, 10, 15, 0.80)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 14);
  ctx.fill();

  // Draw words left-to-right centered inside the box, highlighting active word in gold
  let curX = boxX + (boxW - Math.min(boxW - 24, totalW)) / 2;
  const midY = boxY + boxH / 2 + 1;
  ctx.textBaseline = 'middle';

  groupWords.forEach((word, i) => {
    const upper = word.toUpperCase();
    const isCurrent = i === localActiveIdx;

    if (isCurrent) {
      ctx.fillStyle = '#d4af7a';
      ctx.beginPath();
      ctx.roundRect(curX - 6, boxY + 6, wordWidths[i] + 12, boxH - 12, 8);
      ctx.fill();
      ctx.fillStyle = '#0b0d10';
    } else {
      ctx.fillStyle = '#ffffff';
    }
    ctx.fillText(upper, curX, midY);
    curX += wordWidths[i] + spaceW;
  });

  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Draws a luxury 3.5-second closing Agent Contact / CEA End-Card to convert viewers into leads.
 */
export function drawAgentCtaEndCard(
  ctx: CanvasRenderingContext2D,
  opts: {
    config: ReelsCreativeConfig;
    propertyTitle: string;
    address: string;
    avatarImg: HTMLImageElement | null;
    progress: number; // 0..1
    outW: number;
    outH: number;
  }
) {
  const { config, propertyTitle, address, avatarImg, progress, outW, outH } = opts;
  const isPortrait = outH > outW;

  // Deep luxury charcoal-gold radial gradient backdrop
  const bg = ctx.createRadialGradient(
    outW / 2,
    outH * 0.35,
    40,
    outW / 2,
    outH / 2,
    Math.max(outW, outH) * 0.85
  );
  bg.addColorStop(0, '#1d2230');
  bg.addColorStop(1, '#090b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, outW, outH);

  // Elegant gold border frame
  const pad = isPortrait ? 32 : 48;
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 175, 122, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(pad, pad, outW - pad * 2, outH - pad * 2, 24);
  ctx.stroke();

  const ease = Math.min(1, progress / 0.22);
  const riseY = (1 - ease) * 18;
  ctx.globalAlpha = ease;

  const cx = outW / 2;
  let curY = Math.round(outH * (isPortrait ? 0.22 : 0.21) + riseY);

  // Agent Portrait Circle
  if (avatarImg) {
    const r = isPortrait ? 78 : 74;
    ctx.save();
    ctx.shadowColor = 'rgba(212, 175, 122, 0.35)';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(cx, curY + r, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    const ratio = avatarImg.width / Math.max(1, avatarImg.height);
    let dw = r * 2;
    let dh = r * 2;
    if (ratio > 1) dw = dh * ratio;
    else dh = dw / ratio;
    ctx.drawImage(avatarImg, cx - dw / 2, curY + r - dh / 2, dw, dh);
    ctx.restore();

    ctx.strokeStyle = '#e5c799';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, curY + r, r + 2, 0, Math.PI * 2);
    ctx.stroke();

    curY += r * 2 + 34;
  } else {
    curY += 40;
  }

  ctx.textAlign = 'center';

  // Property Title & Address
  ctx.fillStyle = '#d4af7a';
  ctx.font = '700 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(
    `${propertyTitle.toUpperCase()}${address.trim() ? ` · ${address.trim().toUpperCase()}` : ''}`.slice(
      0,
      62
    ),
    cx,
    curY
  );
  curY += 38;

  // Agent Name
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${isPortrait ? 34 : 38}px -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.fillText(config.agentName.trim() || 'Your Property Advisor', cx, curY);
  curY += 34;

  // Agency & CEA Registration
  if (config.agencyAndCea.trim()) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 17px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(config.agencyAndCea.trim(), cx, curY);
    curY += 36;
  }

  // Contact / WhatsApp Pill
  if (config.contactNumber.trim()) {
    const phoneText = `WhatsApp / Call: ${config.contactNumber.trim()}`;
    ctx.font = '700 19px -apple-system, BlinkMacSystemFont, sans-serif';
    const pw = Math.min(outW - 100, Math.max(280, ctx.measureText(phoneText).width + 52));
    const ph = 48;
    ctx.fillStyle = '#d4af7a';
    ctx.beginPath();
    ctx.roundRect(cx - pw / 2, curY, pw, ph, 24);
    ctx.fill();
    ctx.fillStyle = '#0b0d10';
    ctx.textBaseline = 'middle';
    ctx.fillText(phoneText, cx, curY + ph / 2 + 1);
    ctx.textBaseline = 'alphabetic';
    curY += ph + 34;
  }

  // CTA Headline
  if (config.ctaHeadline.trim()) {
    ctx.fillStyle = '#f1d7a8';
    ctx.font = `600 ${isPortrait ? 18 : 20}px -apple-system, BlinkMacSystemFont, sans-serif`;
    const lines = wrapTextLines(ctx, config.ctaHeadline.trim(), outW - 120).slice(0, 2);
    lines.forEach((line, idx) => {
      ctx.fillText(line, cx, curY + idx * 28);
    });
  }

  ctx.textAlign = 'left';
  ctx.restore();

  // Gentle fade-in & fade-out
  let fadeAlpha = 0;
  if (progress < 0.1) fadeAlpha = 1 - progress / 0.1;
  else if (progress > 0.9) fadeAlpha = (progress - 0.9) / 0.1;
  if (fadeAlpha > 0) {
    ctx.fillStyle = `rgba(9, 11, 15, ${fadeAlpha})`;
    ctx.fillRect(0, 0, outW, outH);
  }
}
