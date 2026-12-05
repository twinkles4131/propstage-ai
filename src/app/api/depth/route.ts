import { NextRequest, NextResponse } from 'next/server';
import { createGeminiClient, parseDataUrl, resolveApiKey } from '@/lib/gemini-server';

const IMAGE_MODELS = [
  'gemini-3-pro-image-preview',
  'gemini-2.5-flash-image',
  'gemini-2.0-flash-exp-image-generation',
];

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return NextResponse.json(
        {
          error: 'MISSING_API_KEY',
          message: 'Connect your Google Gemini API key first.',
        },
        { status: 401 }
      );
    }

    const { imageDataUrl, mode = 'depth' } = (await req.json()) as {
      imageDataUrl: string;
      mode?: 'depth' | 'panorama';
    };

    if (!imageDataUrl) {
      return NextResponse.json({ error: 'Image is required.' }, { status: 400 });
    }

    const parsed = parseDataUrl(imageDataUrl);
    const ai = createGeminiClient(apiKey);

    const prompt =
      mode === 'panorama'
        ? [
            `Generate a clean, rectilinear 16:9 architectural interior photograph showing the OPPOSITE / REAR ENTRY WALL of this exact squarish room (as seen if the photographer turned 180 degrees around inside the same room).`,
            `CRITICAL ARCHITECTURAL RULES:`,
            `1. The room MUST be a normal squarish/rectangular condominium room with flat straight walls, a flat horizontal ceiling, straight baseboards, and 90-degree corners — NEVER curved, circular, or fisheye!`,
            `2. Match the EXACT flooring material/color, matte wall paint color, ceiling recessed downlights, and interior design aesthetic of the input photo.`,
            `3. Show a tasteful modern condo wooden entrance door, light switch, and minimal cohesive wall art or console sideboard, with zero duplicated beds/sofas or wardrobes from the front wall.`,
          ].join(' ')
        : [
            `Generate a clean, smooth, high-precision monocular grayscale depth map strictly aligned pixel-for-pixel with this interior room photograph.`,
            `Rules: Pure grayscale image only. Bright white (255) represents surfaces closest to the camera lens (foreground floor and nearest furniture edges); mid-tones (100-180) represent mid-room seating, tables, and walls; dark grey/black (0-50) represents the farthest background wall and exterior view beyond windows.`,
            `Ensure smooth continuous depth gradients along floor and walls without texture noise, text, or borders.`,
          ].join(' ');

    let lastError: unknown = null;
    for (const modelName of IMAGE_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [
            { inlineData: { mimeType: parsed.mimeType, data: parsed.base64 } },
            { text: prompt },
          ],
          config: {
            responseModalities: ['TEXT', 'IMAGE'],
          },
        });

        const parts = response.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if (part.inlineData?.data) {
            const mime = part.inlineData.mimeType || 'image/png';
            return NextResponse.json({
              resultDataUrl: `data:${mime};base64,${part.inlineData.data}`,
              mode,
              modelUsed: modelName,
            });
          }
        }
      } catch (err: unknown) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          !msg.includes('404') &&
          !msg.toLowerCase().includes('not found') &&
          !msg.toLowerCase().includes('not supported')
        ) {
          break;
        }
      }
    }

    return NextResponse.json(
      {
        error: 'GENERATION_FAILED',
        message:
          lastError instanceof Error
            ? lastError.message
            : `Failed to generate ${mode} asset with Gemini.`,
      },
      { status: 500 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    return NextResponse.json({ error: 'SERVER_ERROR', message }, { status: 500 });
  }
}
