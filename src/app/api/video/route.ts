import { NextRequest, NextResponse } from 'next/server';
import { createGeminiClient, parseDataUrl, resolveApiKey } from '@/lib/gemini-server';
import { VIDEO_MOTION_PRESETS } from '@/lib/styles-catalog';

const VEO_MODELS = [
  'veo-3.1-generate-preview',
  'veo-3.1-fast-generate-preview',
  'veo-3.0-generate-preview',
  'veo-2.0-generate-001',
];

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return NextResponse.json(
        {
          error: 'MISSING_API_KEY',
          message: 'Connect your Google Gemini API key first to generate Veo AI video tours.',
        },
        { status: 401 }
      );
    }

    const {
      imageDataUrl,
      motionPresetId = 'dolly-in',
      customMotionPrompt = '',
      aspectRatio = '16:9',
    } = (await req.json()) as {
      imageDataUrl: string;
      motionPresetId?: string;
      customMotionPrompt?: string;
      aspectRatio?: '16:9' | '9:16';
    };

    if (!imageDataUrl) {
      return NextResponse.json({ error: 'Source room image is required.' }, { status: 400 });
    }

    const parsed = parseDataUrl(imageDataUrl);
    const preset = VIDEO_MOTION_PRESETS.find((m) => m.id === motionPresetId);

    const prompt = [
      preset?.veoPrompt ||
        'Smooth stabilized real estate walkthrough camera gliding gently into the luxury styled room, natural window lighting.',
      customMotionPrompt.trim() ? `Additional camera/scene direction: ${customMotionPrompt.trim()}` : '',
      'Keep architectural walls, windows, and furniture geometry rock-solid and photorealistic.',
    ]
      .filter(Boolean)
      .join(' ');

    const ai = createGeminiClient(apiKey);
    let lastError: unknown = null;

    for (const modelName of VEO_MODELS) {
      try {
        const operation = await ai.models.generateVideos({
          model: modelName,
          prompt,
          image: {
            imageBytes: parsed.base64,
            mimeType: parsed.mimeType,
          },
          config: {
            aspectRatio,
            numberOfVideos: 1,
          },
        });

        if (operation?.name) {
          return NextResponse.json({
            operationName: operation.name,
            modelUsed: modelName,
          });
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
        error: 'VEO_START_FAILED',
        message:
          lastError instanceof Error
            ? lastError.message
            : 'Unable to start Veo video generation. Ensure your Gemini API key has Veo access enabled, or use Instant 3D Video Reel export.',
      },
      { status: 500 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    return NextResponse.json({ error: 'SERVER_ERROR', message }, { status: 500 });
  }
}
