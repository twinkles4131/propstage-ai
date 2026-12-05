/**
 * Ensures any image URL (whether already a base64 data: URL or a local /samples/... path)
 * is converted into a base64 data URL before sending to Gemini or Veo API routes.
 */
export async function ensureImageDataUrl(imageUrl: string): Promise<string> {
  if (imageUrl.startsWith('data:')) {
    return imageUrl;
  }
  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error(`Could not load image from ${imageUrl}`);
  }
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode image as base64 data URL.'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Safety net against accidental AI horizontal mirroring:
 * Compares the architectural structure (upper 55% + outer left/right wall/window columns)
 * of the original room photo vs. the staged photo directly AND horizontally flipped.
 * If the AI accidentally mirrored the room (e.g., window moved from right to left),
 * automatically un-flips the staged output so windows, wardrobes, and aircon vents stay
 * strictly on the exact same side as the original photo.
 */
export async function alignOrientationToOriginal(
  originalUrl: string,
  stagedUrl: string
): Promise<string> {
  try {
    const [origImg, stagedImg] = await Promise.all([loadImg(originalUrl), loadImg(stagedUrl)]);
    const w = 64;
    const h = 36;

    const extractLuma = (img: HTMLImageElement, flipX: boolean): Float32Array => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return new Float32Array(w * h);
      if (flipX) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      const out = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) {
        out[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
      }
      return out;
    };

    const origLuma = extractLuma(origImg, false);
    const directLuma = extractLuma(stagedImg, false);
    const flippedLuma = extractLuma(stagedImg, true);

    // Weight architectural perimeter & upper half (windows, ceiling aircon, upper wardrobes)
    // heavily so added floor-level furniture doesn't skew the structural match
    let directErr = 0;
    let flippedErr = 0;
    let totalWeight = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const isUpperArch = y < h * 0.55;
        const isSideWallOrWindow = x < w * 0.28 || x > w * 0.72;
        const weight = isUpperArch && isSideWallOrWindow ? 3.0 : isUpperArch || isSideWallOrWindow ? 1.5 : 0.25;
        const idx = y * w + x;
        directErr += Math.abs(origLuma[idx] - directLuma[idx]) * weight;
        flippedErr += Math.abs(origLuma[idx] - flippedLuma[idx]) * weight;
        totalWeight += weight;
      }
    }

    const avgDirectErr = directErr / totalWeight;
    const avgFlippedErr = flippedErr / totalWeight;

    // If flipping dramatically lowers the architectural mismatch, Gemini mirrored the photo — un-flip it!
    if (avgFlippedErr + 6 < avgDirectErr) {
      const outCanvas = document.createElement('canvas');
      outCanvas.width = stagedImg.naturalWidth || stagedImg.width;
      outCanvas.height = stagedImg.naturalHeight || stagedImg.height;
      const octx = outCanvas.getContext('2d');
      if (octx) {
        octx.translate(outCanvas.width, 0);
        octx.scale(-1, 1);
        octx.drawImage(stagedImg, 0, 0);
        return outCanvas.toDataURL('image/png');
      }
    }

    return stagedUrl;
  } catch {
    return stagedUrl;
  }
}
