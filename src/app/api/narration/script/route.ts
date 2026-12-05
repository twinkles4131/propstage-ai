import { NextRequest, NextResponse } from 'next/server';
import { createGeminiClient, resolveApiKey } from '@/lib/gemini-server';
import { NarrationTone, PropertySector, PropertySubType } from '@/types/staging';

const TEXT_MODELS = [
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];

const TONE_DESCRIPTIONS: Record<NarrationTone, string> = {
  luxury:
    'Poised, aspirational Sotheby’s / prestige real-estate tone with refined sensory vocabulary',
  warm:
    'Warm, welcoming, heartfelt home & lifestyle storytelling tone that feels personal and inviting',
  energetic:
    'Upbeat, engaging, modern social-media property tour host tone (punchy & dynamic)',
  executive:
    'Articulate, data-savvy corporate & investment real-estate advisor tone highlighting layout efficiency and connectivity',
  calm:
    'Serene, architectural digest & quiet-luxury minimalist tone with unhurried pacing',
};

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return NextResponse.json(
        {
          error: 'MISSING_API_KEY',
          message: 'Connect your Google Gemini API key first to generate AI voice scripts.',
        },
        { status: 401 }
      );
    }

    const {
      propertyTitle = '',
      address = '',
      sector = 'residential',
      subType = 'condo',
      specs = '',
      roomCount = 3,
      toiletCount = 2,
      roomNames = [],
      facilityNames = [],
      tone = 'luxury',
      tourScope = 'all-rooms',
      targetDurationSec = 28,
    } = (await req.json()) as {
      propertyTitle?: string;
      address?: string;
      sector?: PropertySector;
      subType?: PropertySubType;
      specs?: string;
      roomCount?: number;
      toiletCount?: number;
      roomNames?: string[];
      facilityNames?: string[];
      tone?: NarrationTone;
      tourScope?: 'single-room' | 'all-rooms';
      targetDurationSec?: number;
    };

    // Approx 2.3 spoken words per second for natural unhurried real estate voiceover
    const targetWords = Math.max(30, Math.min(160, Math.round(targetDurationSec * 2.2)));

    const prompt = [
      `You are an elite real-estate video scriptwriter crafting spoken voiceover scripts for a property virtual tour.`,
      ``,
      `PROPERTY DETAILS:`,
      `- Property Name: ${propertyTitle || 'Featured Listing'}`,
      `- Address / Location: ${address || 'Prime Location'}`,
      `- Property Type: ${sector.toUpperCase()} (${subType.toUpperCase()})`,
      `- Layout Specs: ${specs} (${roomCount} rooms/zones, ${toiletCount} toilets/washrooms)`,
      `- Tour Mode: ${tourScope === 'all-rooms' ? 'Full Multi-Space Property Walkthrough' : 'Single Space Highlight'}`,
      `- Featured Spaces in Video: ${roomNames.length > 0 ? roomNames.join(', ') : 'Main Interior'}`,
      facilityNames.length > 0 ? `- Featured Facilities: ${facilityNames.join(', ')}` : '',
      ``,
      `REQUESTED VOICEOVER TONE: ${TONE_DESCRIPTIONS[tone] || TONE_DESCRIPTIONS.luxury}`,
      `TARGET SPOKEN LENGTH: ~${targetWords} words per script (spoken smoothly in ~${targetDurationSec} seconds).`,
      ``,
      `INSTRUCTIONS:`,
      `1. Use your real-world knowledge of the address/neighborhood ("${address || propertyTitle}") to weave in authentic location appeal (nearby lifestyle, MRT/transport connectivity, district prestige, or business hub advantages — keep factual and natural).`,
      `2. Guide the viewer smoothly through the spaces (${roomNames.join(' -> ')}) and mention the virtual staging transformation${facilityNames.length ? ' and facilities' : ''}.`,
      `3. Write clean spoken prose ONLY — NO stage directions like "[upbeat music]", NO speaker labels like "Narrator:", NO markdown asterisks or bullet points.`,
      `4. Generate 3 distinct suggested script angles so the property agent can pick their favorite:`,
      `   - Option 1: Location & Lifestyle Prestige`,
      `   - Option 2: Spatial Flow & Interior Design Walkthrough`,
      `   - Option 3: Concise High-Impact Buyer/Tenant Pitch`,
      ``,
      `Return ONLY valid JSON in this exact format:`,
      `{`,
      `  "suggestions": [`,
      `    { "id": "opt-1", "label": "Location & Lifestyle", "script": "..." },`,
      `    { "id": "opt-2", "label": "Interior Walkthrough", "script": "..." },`,
      `    { "id": "opt-3", "label": "High-Impact Pitch", "script": "..." }`,
      `  ]`,
      `}`,
    ]
      .filter(Boolean)
      .join('\n');

    const ai = createGeminiClient(apiKey);
    let lastError: unknown = null;

    for (const modelName of TEXT_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        });

        const raw = (response.text || '').replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        const parsed = JSON.parse(raw) as {
          suggestions?: { id?: string; label?: string; script?: string }[];
        };

        if (parsed.suggestions && parsed.suggestions.length > 0) {
          return NextResponse.json({
            suggestions: parsed.suggestions.map((s, i) => ({
              id: s.id || `opt-${i + 1}`,
              label: s.label || `Option ${i + 1}`,
              script: (s.script || '').trim(),
            })),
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
        error: 'SCRIPT_GENERATION_FAILED',
        message:
          lastError instanceof Error ? lastError.message : 'Failed to generate suggested scripts.',
      },
      { status: 500 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    return NextResponse.json({ error: 'SERVER_ERROR', message }, { status: 500 });
  }
}
