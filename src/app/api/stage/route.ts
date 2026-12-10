import { NextRequest, NextResponse } from 'next/server';
import { createGeminiClient, parseDataUrl, resolveApiKey } from '@/lib/gemini-server';
import {
  PROPERTY_SUBTYPES,
  ROOM_FURNITURE_GUIDES,
  ROOM_TYPES,
  STAGING_STYLE_PRESETS,
} from '@/lib/styles-catalog';
import {
  CameraAngleView,
  PropertySector,
  PropertySubType,
  RoomType,
} from '@/types/staging';

const IMAGE_MODELS = [
  'gemini-3-pro-image-preview',
  'gemini-2.5-flash-image',
];

function formatFriendlyGeminiError(rawMsg: string): string {
  const lower = rawMsg.toLowerCase();
  if (lower.includes('prepayment') || lower.includes('"code":402') || lower.includes('402')) {
    return 'Gemini API billing has $0 prepay balance (402). Add a minimum prepay credit in Google AI Studio (https://aistudio.google.com/billing) under your Property staging project to unlock image staging.';
  }
  if (
    (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) &&
    (lower.includes('limit: 0') || lower.includes('free_tier'))
  ) {
    return 'Gemini image generation has 0 free-tier quota on this API key (429). Connect an API key from a paid/prepay project in Google AI Studio (https://aistudio.google.com/billing).';
  }
  return rawMsg;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return NextResponse.json(
        {
          error: 'MISSING_API_KEY',
          message:
            'No Google Gemini API key found. Click "API Key" in the top bar to paste your key, or set GEMINI_API_KEY in .env.local.',
        },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      roomImageDataUrl,
      sector = 'residential',
      subType = 'condo',
      customSubTypeLabel = '',
      roomType = 'living_room',
      stylePresetId = 'modern-minimalist',
      customStylePrompt = '',
      referenceImageDataUrl = '',
      cameraAngle = 'eye-level',
    } = body as {
      roomImageDataUrl: string;
      sector?: PropertySector;
      subType?: PropertySubType;
      customSubTypeLabel?: string;
      roomType?: RoomType;
      stylePresetId?: string;
      customStylePrompt?: string;
      referenceImageDataUrl?: string;
      cameraAngle?: CameraAngleView;
    };

    if (!roomImageDataUrl) {
      return NextResponse.json({ error: 'Room image is required.' }, { status: 400 });
    }

    const roomImage = parseDataUrl(roomImageDataUrl);
    const roomLabel = ROOM_TYPES.find((r) => r.id === roomType)?.label || 'Interior Space';
    const subTypeContext = customSubTypeLabel.trim()
      ? `${sector} property (${customSubTypeLabel.trim()})`
      : PROPERTY_SUBTYPES[sector]?.find((st) => st.id === subType)?.contextHint ||
        `${sector} property`;
    const roomFurnitureGuide =
      stylePresetId === 'declutter-empty'
        ? 'Remove all movable furniture and clutter to reveal a clean, empty room.'
        : ROOM_FURNITURE_GUIDES[roomType] || ROOM_FURNITURE_GUIDES.living_room;
    const preset = STAGING_STYLE_PRESETS.find((s) => s.id === stylePresetId);

    const styleInstructions: string[] = [];
    if (preset && stylePresetId !== 'custom') {
      styleInstructions.push(`Selected Interior Style (${preset.name}): ${preset.promptDirective}`);
    }
    if (customStylePrompt.trim()) {
      styleInstructions.push(
        `Custom Agent Styling Instructions: ${customStylePrompt.trim()}`
      );
    }
    if (referenceImageDataUrl) {
      styleInstructions.push(
        `Reference Example Image Provided (Image 2): Closely match the interior design aesthetic, material textures, color palette, lighting mood, and decor language shown in Image 2, adapting it naturally to furnish Image 1 as a ${roomLabel}. Do NOT copy the room architecture or window placement of Image 2.`
      );
    }

    if (styleInstructions.length === 0) {
      styleInstructions.push(
        'Style the room in a contemporary luxury real-estate staging aesthetic with cohesive neutral furniture and warm natural daylight.'
      );
    }

    const angleRules =
      cameraAngle === 'top-view'
        ? [
            `CAMERA VIEWPOINT — TOP VIEW / ISOMETRIC DOLLHOUSE CUTAWAY:`,
            `1. Render a crisp, photorealistic 3D architectural TOP-DOWN / HIGH ISOMETRIC DOLLHOUSE CUTAWAY VIEW (ceiling removed, looking down at ~55-65 degrees from above) of this EXACT room staged in the requested interior style.`,
            `2. Preserve the EXACT room proportions, flooring material/color, window wall side, built-in wardrobes/cabinetry positions, and architectural layout from Image 1 so buyers can clearly see the full staged furniture layout from above.`,
            `3. Clean neutral dark architectural backdrop around the exterior walls of the cutaway room, realistic daylight shadows from the exact window side.`,
          ]
        : cameraAngle === 'side-view'
          ? [
              `CAMERA VIEWPOINT — ARCHITECTURAL SIDE ELEVATION / PROFILE VIEW:`,
              `1. Render a clean, photorealistic interior designer SIDE ELEVATION / STRAIGHT-ON ARCHITECTURAL PROFILE VIEW showing the full length of the main wall, ceiling height, flooring line, and staged furniture proportions of this exact room.`,
              `2. Match the EXACT wall color, flooring finish, lighting fixtures, window frames, and built-in carpentry style from Image 1, staged in the requested interior style.`,
              `3. Keep vertical lines 100% straight and level with balanced editorial architectural photography lighting.`,
            ]
          : [
              `MANDATORY ORIENTATION & PIXEL-LOCK RULES (CRITICAL — DO NOT VIOLATE):`,
              `1. NEVER flip, mirror, reverse, or rotate Image 1 horizontally or vertically!`,
              `2. Every fixed architectural element MUST remain on the EXACT SAME LEFT/RIGHT SIDE and pixel position as in Image 1:`,
              `   - If windows or balcony doors are on the RIGHT side of Image 1, they MUST stay on the RIGHT side.`,
              `   - If built-in wardrobes, cabinetry, aircon vents, or doors are on the LEFT side of Image 1, they MUST stay on the LEFT side.`,
              `   - Keep the exact ceiling height, recessed lights, aircon grilles, baseboards, floor material/plank direction, window frames, exterior skyline/trees view, and exact camera angle/focal length identical to Image 1.`,
              `3. Edit Image 1 in-place by adding furniture, rugs, curtains, lamps, and decor directly onto the existing empty floor and walls with realistic grounded contact shadows and natural window light coming from the exact window side of Image 1.`,
            ];

    const prompt = [
      cameraAngle === 'eye-level'
        ? `You are an elite real-estate virtual staging photo editor performing IN-PLACE image editing on Image 1.`
        : `You are an elite architectural visualizer and interior designer rendering a multi-angle staged view of Image 1.`,
      `Property Classification: ${subTypeContext}.`,
      `Image 1 is the real property listing photograph of a ${roomLabel}.`,
      referenceImageDataUrl
        ? `Image 2 is ONLY a style moodboard/reference for furniture style, colors, and materials.`
        : '',
      ``,
      ...angleRules,
      ``,
      `ROOM FUNCTION REQUIREMENT (${roomLabel}):`,
      roomFurnitureGuide,
      ``,
      `INTERIOR STYLING DIRECTION:`,
      ...styleInstructions,
      ``,
      cameraAngle === 'eye-level'
        ? `Output a single photorealistic high-resolution photograph matching Image 1's exact framing and left-to-right orientation.`
        : `Output a single photorealistic high-resolution architectural visualization clearly illustrating this staged room from the requested camera angle.`,
    ]
      .filter(Boolean)
      .join('\n');

    const parts: Array<
      | { inlineData: { mimeType: string; data: string } }
      | { text: string }
    > = [
      {
        inlineData: {
          mimeType: roomImage.mimeType,
          data: roomImage.base64,
        },
      },
    ];

    if (referenceImageDataUrl) {
      const refImage = parseDataUrl(referenceImageDataUrl);
      parts.push({
        inlineData: {
          mimeType: refImage.mimeType,
          data: refImage.base64,
        },
      });
    }

    parts.push({ text: prompt });

    const ai = createGeminiClient(apiKey);
    let lastError: unknown = null;
    let primaryBillingOrQuotaError: string | null = null;

    for (const modelName of IMAGE_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: parts,
          config: {
            responseModalities: ['TEXT', 'IMAGE'],
          },
        });

        const candidateParts = response.candidates?.[0]?.content?.parts || [];
        let outputBase64: string | null = null;
        let outputMime = 'image/png';
        let textNotes = '';

        for (const part of candidateParts) {
          if (part.inlineData?.data) {
            outputBase64 = part.inlineData.data;
            outputMime = part.inlineData.mimeType || 'image/png';
          } else if (part.text) {
            textNotes += part.text;
          }
        }

        if (outputBase64) {
          return NextResponse.json({
            stagedImageDataUrl: `data:${outputMime};base64,${outputBase64}`,
            notes: textNotes.trim() || undefined,
            modelUsed: modelName,
          });
        }
      } catch (err: unknown) {
        lastError = err;
        const rawMsg = err instanceof Error ? err.message : String(err);
        const msg = rawMsg.toLowerCase();
        if (
          !primaryBillingOrQuotaError &&
          (msg.includes('402') ||
            msg.includes('429') ||
            msg.includes('prepayment') ||
            msg.includes('resource_exhausted') ||
            msg.includes('quota'))
        ) {
          primaryBillingOrQuotaError = rawMsg;
        }
        const canFallback =
          msg.includes('404') ||
          msg.includes('429') ||
          msg.includes('resource_exhausted') ||
          msg.includes('quota') ||
          msg.includes('not found') ||
          msg.includes('not supported');
        if (!canFallback) {
          break;
        }
      }
    }

    const rawErrMsg =
      primaryBillingOrQuotaError ||
      (lastError instanceof Error
        ? lastError.message
        : 'Gemini did not return an edited image. Check your API key permissions and quota.');
    return NextResponse.json(
      { error: 'GENERATION_FAILED', message: formatFriendlyGeminiError(rawErrMsg) },
      { status: 500 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    return NextResponse.json({ error: 'SERVER_ERROR', message }, { status: 500 });
  }
}
