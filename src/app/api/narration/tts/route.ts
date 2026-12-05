import { NextRequest, NextResponse } from 'next/server';
import { createGeminiClient, resolveApiKey } from '@/lib/gemini-server';
import { NarrationTone } from '@/types/staging';

const TTS_MODELS = [
  'gemini-2.5-flash-preview-tts',
  'gemini-2.5-pro-preview-tts',
];

const TONE_VOICE_DIRECTION: Record<NarrationTone, string> = {
  luxury: 'Speak in a polished, warm, sophisticated luxury real-estate presenter voice at an unhurried, graceful pace',
  warm: 'Speak in a friendly, warm, inviting, and heartfelt home-tour presenter voice',
  energetic: 'Speak in an upbeat, engaging, confident, modern real-estate host voice',
  executive: 'Speak in a clear, poised, authoritative corporate commercial real-estate advisor voice',
  calm: 'Speak in a serene, calm, soothing architectural narrator voice with gentle pauses',
};

/**
 * Wraps raw 24 kHz 16-bit signed little-endian mono PCM bytes in a standard 44-byte RIFF/WAVE header
 * so browsers and WebAudio decodeAudioData can play and mux it natively.
 */
function pcm16ToWavBuffer(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1): Buffer {
  const byteRate = sampleRate * numChannels * 2;
  const blockAlign = numChannels * 2;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20);  // AudioFormat = 1 (Linear PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34); // BitsPerSample = 16
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return NextResponse.json(
        {
          error: 'MISSING_API_KEY',
          message: 'Connect your Google Gemini API key first to synthesize AI voice narration.',
        },
        { status: 401 }
      );
    }

    const {
      scriptText = '',
      voiceName = 'Kore',
      tone = 'luxury',
    } = (await req.json()) as {
      scriptText: string;
      voiceName?: string;
      tone?: NarrationTone;
    };

    if (!scriptText.trim()) {
      return NextResponse.json(
        { error: 'EMPTY_SCRIPT', message: 'Please enter or generate a narration script first.' },
        { status: 400 }
      );
    }

    const direction = TONE_VOICE_DIRECTION[tone] || TONE_VOICE_DIRECTION.luxury;
    const ttsPrompt = `${direction}:\n\n${scriptText.trim()}`;

    const ai = createGeminiClient(apiKey);
    let lastError: unknown = null;

    for (const modelName of TTS_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: ttsPrompt,
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName,
                },
              },
            },
          },
        });

        const parts = response.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if (part.inlineData?.data) {
            const mime = (part.inlineData.mimeType || '').toLowerCase();
            const rawBytes = Buffer.from(part.inlineData.data, 'base64');

            // If Gemini returned already-containerized audio (wav/mp3/ogg), pass directly;
            // if raw PCM (audio/L16;codec=pcm;rate=24000 or empty), wrap in WAV header!
            if (mime.includes('wav') || mime.includes('mpeg') || mime.includes('mp3') || mime.includes('ogg')) {
              return NextResponse.json({
                audioDataUrl: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`,
                modelUsed: modelName,
              });
            }

            const rateMatch = mime.match(/rate=(\d+)/);
            const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
            const wavBuffer = pcm16ToWavBuffer(rawBytes, sampleRate, 1);

            return NextResponse.json({
              audioDataUrl: `data:audio/wav;base64,${wavBuffer.toString('base64')}`,
              durationEstimateSec: Number((rawBytes.length / (sampleRate * 2)).toFixed(1)),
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
        error: 'TTS_FAILED',
        message:
          lastError instanceof Error
            ? lastError.message
            : 'Gemini TTS did not return audio. Check your API key quota.',
      },
      { status: 500 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unexpected TTS error';
    return NextResponse.json({ error: 'SERVER_ERROR', message }, { status: 500 });
  }
}
