import { GoogleGenAI } from '@google/genai';
import { NextRequest } from 'next/server';

export function resolveApiKey(req: NextRequest): string | null {
  const headerKey = req.headers.get('x-gemini-api-key')?.trim();
  if (headerKey) return headerKey;
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (envKey) return envKey;
  return null;
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey });
}

export function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid image data URL format.');
  }
  return {
    mimeType: match[1],
    base64: match[2],
  };
}
