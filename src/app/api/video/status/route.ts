import { NextRequest, NextResponse } from 'next/server';
import { resolveApiKey } from '@/lib/gemini-server';

export async function GET(req: NextRequest) {
  try {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return NextResponse.json({ error: 'MISSING_API_KEY' }, { status: 401 });
    }

    const operationName = req.nextUrl.searchParams.get('name');
    if (!operationName) {
      return NextResponse.json({ error: 'Missing operation name' }, { status: 400 });
    }

    const opUrl = `https://generativelanguage.googleapis.com/v1beta/${operationName}`;
    const opRes = await fetch(opUrl, {
      headers: {
        'x-goog-api-key': apiKey,
      },
      cache: 'no-store',
    });

    if (!opRes.ok) {
      const errText = await opRes.text();
      return NextResponse.json(
        { error: 'POLL_ERROR', message: errText || `Status ${opRes.status}` },
        { status: opRes.status }
      );
    }

    const opData = await opRes.json();
    if (!opData.done) {
      return NextResponse.json({ done: false });
    }

    if (opData.error) {
      return NextResponse.json({
        done: true,
        error: opData.error.message || 'Veo video generation returned an error.',
      });
    }

    // Support both REST and SDK response shapes for Veo operations
    const videoUri: string | undefined =
      opData.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri ||
      opData.response?.generatedVideos?.[0]?.video?.uri;

    const inlineVideoBytes: string | undefined =
      opData.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.videoBytes ||
      opData.response?.generatedVideos?.[0]?.video?.videoBytes;

    if (inlineVideoBytes) {
      return NextResponse.json({
        done: true,
        videoDataUrl: `data:video/mp4;base64,${inlineVideoBytes}`,
      });
    }

    if (!videoUri) {
      return NextResponse.json({
        done: true,
        error: 'Veo completed, but no video URI was returned (check safety filters or quota).',
      });
    }

    // Download the generated MP4 on the server using the API key so the browser has a self-contained data URL
    const videoRes = await fetch(videoUri, {
      headers: {
        'x-goog-api-key': apiKey,
      },
    });

    if (!videoRes.ok) {
      return NextResponse.json({
        done: true,
        error: `Failed to download generated video (${videoRes.status}).`,
      });
    }

    const arrayBuffer = await videoRes.arrayBuffer();
    const base64Video = Buffer.from(arrayBuffer).toString('base64');
    const contentType = videoRes.headers.get('content-type') || 'video/mp4';

    return NextResponse.json({
      done: true,
      videoDataUrl: `data:${contentType};base64,${base64Video}`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unexpected polling error';
    return NextResponse.json({ error: 'SERVER_ERROR', message }, { status: 500 });
  }
}
