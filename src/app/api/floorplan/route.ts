import { NextRequest, NextResponse } from 'next/server';
import { createGeminiClient, parseDataUrl, resolveApiKey } from '@/lib/gemini-server';
import { getRoomTypesForSector } from '@/lib/styles-catalog';
import { PropertySector, PropertySubType, RoomType } from '@/types/staging';

const VISION_MODELS = [
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return NextResponse.json(
        {
          error: 'MISSING_API_KEY',
          message:
            'Connect your Google Gemini API key first to auto-analyze floor plans (or adjust room & toilet counts manually).',
        },
        { status: 401 }
      );
    }

    const {
      floorPlanDataUrl,
      sector = 'residential',
      subType = 'condo',
    } = (await req.json()) as {
      floorPlanDataUrl: string;
      sector?: PropertySector;
      subType?: PropertySubType;
    };

    if (!floorPlanDataUrl) {
      return NextResponse.json({ error: 'Floor plan image is required.' }, { status: 400 });
    }

    const parsed = parseDataUrl(floorPlanDataUrl);
    const allowedRoomTypes = getRoomTypesForSector(sector).map((r) => r.id);

    const prompt = [
      `Analyze this ${sector} (${subType}) property floor plan image carefully.`,
      `Identify every labeled room, functional zone, and bathroom/toilet/WC shown on the floor plan, and arrange them in a natural real-estate video walkthrough order (starting from entrance/living/reception -> dining/kitchen/main floor -> master/primary rooms -> secondary rooms -> balconies/yards -> bathrooms/toilets).`,
      ``,
      `Return ONLY valid JSON matching this exact schema:`,
      `{`,
      `  "roomCount": number, // count of bedrooms (for residential) or main functional zones/offices (for commercial/industrial), excluding toilets`,
      `  "toiletCount": number, // count of bathrooms, ensuties, powder rooms, WCs, or washrooms`,
      `  "summarySpecs": string, // concise 1-line summary e.g. "3 Bed · 2 Bath · 93 sqm" or "Reception · 2 Meeting Rooms · Open Office"`,
      `  "spaces": [`,
      `    {`,
      `      "name": string, // exact or clean readable name from floor plan e.g. "Living & Dining", "Master Bedroom", "Bedroom 2", "Master Bath", "Common Toilet"`,
      `      "roomType": string // MUST be one of: ${allowedRoomTypes.join(', ')}`,
      `    }`,
      `  ]`,
      `}`,
    ].join('\n');

    const ai = createGeminiClient(apiKey);
    let lastError: unknown = null;

    for (const modelName of VISION_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [
            { inlineData: { mimeType: parsed.mimeType, data: parsed.base64 } },
            { text: prompt },
          ],
          config: {
            responseMimeType: 'application/json',
          },
        });

        const rawText = response.text?.trim() || '';
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        const parsedJson = JSON.parse(cleaned) as {
          roomCount?: number;
          toiletCount?: number;
          summarySpecs?: string;
          spaces?: { name: string; roomType: string }[];
        };

        const fallbackType: RoomType = allowedRoomTypes[0] || 'living_room';
        const validSet = new Set<string>(allowedRoomTypes);

        const normalizedSpaces = (parsedJson.spaces || []).map((sp, idx) => ({
          name: sp.name?.trim() || `Space ${idx + 1}`,
          roomType: (validSet.has(sp.roomType) ? sp.roomType : fallbackType) as RoomType,
        }));

        return NextResponse.json({
          roomCount: Math.max(0, Number(parsedJson.roomCount ?? 0)),
          toiletCount: Math.max(0, Number(parsedJson.toiletCount ?? 0)),
          summarySpecs: parsedJson.summarySpecs || '',
          spaces: normalizedSpaces,
          modelUsed: modelName,
        });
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
        error: 'FLOORPLAN_ANALYSIS_FAILED',
        message:
          lastError instanceof Error
            ? lastError.message
            : 'Unable to parse floor plan automatically. You can still set room & toilet counts manually.',
      },
      { status: 500 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    return NextResponse.json({ error: 'SERVER_ERROR', message }, { status: 500 });
  }
}
