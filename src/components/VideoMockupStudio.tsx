'use client';

import React, { useState } from 'react';
import * as THREE from 'three';
import {
  Building2,
  CheckCircle2,
  Clapperboard,
  Compass,
  Download,
  Film,
  Loader2,
  Monitor,
  Smartphone,
  Sparkles,
  Video,
  Zap,
} from 'lucide-react';
import { VIDEO_MOTION_PRESETS } from '@/lib/styles-catalog';
import { ensureImageDataUrl } from '@/lib/image-utils';
import { RoomPhoto, VideoMockup } from '@/types/staging';

interface VideoMockupStudioProps {
  activeRoom: RoomPhoto;
  allRooms: RoomPhoto[];
  originalImageUrl: string;
  stagedImageUrl: string;
  styleLabel: string;
  propertyTitle: string;
  videos: VideoMockup[];
  onAddVideo: (video: VideoMockup) => void;
  onGenerateRoomPanorama: (roomId: string) => Promise<string | null>;
  apiKey: string;
  onOpenApiKeyModal: () => void;
}

function getRoomActiveMedia(room: RoomPhoto) {
  const activeVar =
    room.variants.find((v) => v.id === room.activeVariantId) || room.variants[0] || null;
  return {
    imageUrl: activeVar?.imageUrl || room.originalImageUrl,
    panoramaUrl: activeVar?.panoramaUrl || null,
    styleLabel: activeVar?.styleLabel || 'Original Photo',
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
}

/**
 * Fallback wrapped 2:1 interior texture if a room has not generated a Gemini 360° equirectangular panorama yet.
 */
function buildFallbackEquirectangularCanvas(sourceImg: HTMLImageElement): HTMLCanvasElement {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Neutral dark interior surround gradient + soft ambient room-color blur (no mirror image)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#2a2824');
  bgGrad.addColorStop(0.5, '#1d1b18');
  bgGrad.addColorStop(1, '#141210');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.filter = 'blur(42px) brightness(0.65)';
  ctx.drawImage(sourceImg, 0, 0, w, h);
  ctx.restore();

  const cw = Math.round(w * 0.54);
  const ch = Math.round(h * 0.68);
  const cx = Math.round((w - cw) / 2);
  const cy = Math.round((h - ch) / 2);
  ctx.drawImage(sourceImg, cx, cy, cw, ch);
  return canvas;
}

export default function VideoMockupStudio({
  activeRoom,
  allRooms,
  originalImageUrl,
  stagedImageUrl,
  styleLabel,
  propertyTitle,
  videos,
  onAddVideo,
  onGenerateRoomPanorama,
  apiKey,
  onOpenApiKeyModal,
}: VideoMockupStudioProps) {
  const [tourScope, setTourScope] = useState<'single-room' | 'all-rooms'>('single-room');
  const [motionPresetId, setMotionPresetId] = useState<string>('inside-360');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [customMotion, setCustomMotion] = useState('');
  const [includeWatermark, setIncludeWatermark] = useState(true);
  const [autoEnsure360, setAutoEnsure360] = useState(true);

  const [isVeoGenerating, setIsVeoGenerating] = useState(false);
  const [veoStatusText, setVeoStatusText] = useState('');
  const [isRecording360, setIsRecording360] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState('');
  const [generatingPanoRoomId, setGeneratingPanoRoomId] = useState<string | null>(null);
  const [isBatchGenerating360, setIsBatchGenerating360] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(
    videos[0]?.id || null
  );

  const activeVideo =
    videos.find((v) => v.id === selectedVideoId) || videos[0] || null;

  const sourceImageForVideo = stagedImageUrl || originalImageUrl;
  const roomsWith360Count = allRooms.filter((r) => Boolean(getRoomActiveMedia(r).panoramaUrl)).length;

  /**
   * Generate true Gemini 360° inside-room panorama for a single room
   */
  const handleSingleRoom360 = async (roomId: string) => {
    setErrorMsg(null);
    setGeneratingPanoRoomId(roomId);
    try {
      await onGenerateRoomPanorama(roomId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate 360° room panorama.');
    } finally {
      setGeneratingPanoRoomId(null);
    }
  };

  /**
   * Batch generate true Gemini 360° inside-room panoramas for ALL rooms in the property listing
   */
  const handleGenerateAll360Panoramas = async () => {
    setErrorMsg(null);
    setIsBatchGenerating360(true);
    try {
      for (const room of allRooms) {
        if (!getRoomActiveMedia(room).panoramaUrl) {
          setGeneratingPanoRoomId(room.id);
          await onGenerateRoomPanorama(room.id);
        }
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed while generating 360° rooms.');
    } finally {
      setGeneratingPanoRoomId(null);
      setIsBatchGenerating360(false);
    }
  };

  /**
   * 1. Cloud Google Veo AI Video Generation (veo-3.1-generate-preview)
   */
  const handleGenerateVeoVideo = async () => {
    setErrorMsg(null);
    setIsVeoGenerating(true);
    setVeoStatusText('Submitting room frame to Google Veo 3.1...');

    try {
      const encodedSourceImage = await ensureImageDataUrl(sourceImageForVideo);
      const startRes = await fetch('/api/video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({
          imageDataUrl: encodedSourceImage,
          motionPresetId,
          customMotionPrompt: customMotion,
          aspectRatio,
        }),
      });

      const startData = await startRes.json();
      if (!startRes.ok) {
        throw new Error(startData.message || 'Failed to start Veo video generation.');
      }

      const operationName: string = startData.operationName;
      let attempts = 0;

      while (attempts < 40) {
        attempts++;
        setVeoStatusText(
          `Rendering AI video walkthrough with Google Veo (${attempts * 6}s elapsed)...`
        );
        await new Promise((r) => setTimeout(r, 6000));

        const pollRes = await fetch(
          `/api/video/status?name=${encodeURIComponent(operationName)}`,
          {
            headers: apiKey ? { 'x-gemini-api-key': apiKey } : {},
          }
        );
        const pollData = await pollRes.json();

        if (!pollRes.ok) {
          throw new Error(pollData.message || 'Error checking Veo video status.');
        }

        if (pollData.done) {
          if (pollData.error) {
            throw new Error(pollData.error);
          }
          if (pollData.videoDataUrl) {
            const presetName =
              VIDEO_MOTION_PRESETS.find((m) => m.id === motionPresetId)?.name ||
              'Veo Walkthrough';
            const newVid: VideoMockup = {
              id: `vid-${Date.now()}`,
              createdAt: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
              variantId: styleLabel,
              title: `Veo AI · ${presetName}`,
              motionPresetId,
              videoUrl: pollData.videoDataUrl,
              source: 'veo-ai',
              aspectRatio,
            };
            onAddVideo(newVid);
            setSelectedVideoId(newVid.id);
            break;
          }
        }
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unexpected Veo video generation error.'
      );
    } finally {
      setIsVeoGenerating(false);
      setVeoStatusText('');
    }
  };

  /**
   * 2. Real Three.js 360° Inside-Room Video Walkthrough Recorder
   * Supports BOTH:
   * - Current Room 360° Inside-Room Walkthrough (true spherical 360° sweep inside the room)
   * - Full Property Tour (All Rooms · 360° sweep inside EVERY room with cross-fades & room titles)
   */
  const handleRecord360WalkthroughVideo = async () => {
    setErrorMsg(null);
    setIsRecording360(true);

    try {
      const targetRooms = tourScope === 'all-rooms' ? allRooms : [activeRoom];
      if (targetRooms.length === 0) throw new Error('No rooms available to record.');

      // Prepare each room's before, after, and 360° panorama (auto-generating via Gemini if checked & missing)
      const preparedRooms: Array<{
        name: string;
        styleLabel: string;
        originalImageUrl: string;
        imageUrl: string;
        panoramaUrl: string | null;
      }> = [];

      for (let i = 0; i < targetRooms.length; i++) {
        const room = targetRooms[i];
        const media = getRoomActiveMedia(room);
        let panoUrl = media.panoramaUrl;

        if (!panoUrl && autoEnsure360) {
          setRecordingStatus(
            `Generating 360° inside-room view for "${room.name}" (${i + 1}/${targetRooms.length})...`
          );
          try {
            panoUrl = await onGenerateRoomPanorama(room.id);
          } catch {
            // Fall back cleanly if API key is missing or quota exceeded
            panoUrl = null;
          }
        }

        preparedRooms.push({
          name: room.name,
          styleLabel: media.styleLabel,
          originalImageUrl: room.originalImageUrl,
          imageUrl: media.imageUrl,
          panoramaUrl: panoUrl,
        });
      }

      setRecordingStatus(
        tourScope === 'all-rooms'
          ? `Recording Side-by-Side + 360° walkthrough across all ${preparedRooms.length} rooms...`
          : `Recording Side-by-Side Before/After + 360° walkthrough for ${activeRoom.name}...`
      );

      const outW = aspectRatio === '16:9' ? 1280 : 720;
      const outH = aspectRatio === '16:9' ? 720 : 1280;

      // Setup offscreen Three.js WebGLRenderer for true 360° inside-sphere camera rotation
      const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(outW, outH);
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(aspectRatio === '16:9' ? 68 : 78, outW / outH, 0.1, 100);
      camera.position.set(0, 0, 0);

      const sphereGeo = new THREE.SphereGeometry(20, 72, 48);
      sphereGeo.scale(-1, 1, 1);
      const sphereMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
      scene.add(sphereMesh);

      // Composite 2D canvas for crisp HUD titles, 360° compass heading & smooth crossfades
      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      const stream = outCanvas.captureStream(60);
      const mimeCandidates = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ];
      const supportedMime =
        mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

      const recorder = new MediaRecorder(
        stream,
        supportedMime ? { mimeType: supportedMime, videoBitsPerSecond: 7_000_000 } : undefined
      );

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const donePromise = new Promise<string>((resolve) => {
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: supportedMime || 'video/webm' });
          resolve(URL.createObjectURL(blob));
        };
      });

      // Preload before/after images and 360° textures for all rooms in the tour
      const roomAssets: Array<{
        beforeImg: HTMLImageElement;
        afterImg: HTMLImageElement;
        panoTex: THREE.Texture;
      }> = [];

      for (const pr of preparedRooms) {
        const beforeImg = await loadImage(pr.originalImageUrl);
        const afterImg = await loadImage(pr.imageUrl);
        let panoTex: THREE.Texture;
        if (pr.panoramaUrl) {
          const panoImg = await loadImage(pr.panoramaUrl);
          panoTex = new THREE.Texture(panoImg);
        } else {
          const fallbackCanvas = buildFallbackEquirectangularCanvas(afterImg);
          panoTex = new THREE.Texture(fallbackCanvas);
        }
        panoTex.colorSpace = THREE.SRGBColorSpace;
        panoTex.needsUpdate = true;
        roomAssets.push({ beforeImg, afterImg, panoTex });
      }

      const drawCoverInRect = (
        img: HTMLImageElement,
        rx: number,
        ry: number,
        rw: number,
        rh: number,
        zoom: number
      ) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();
        const imgRatio = img.width / img.height;
        const rectRatio = rw / rh;
        let dw = rw;
        let dh = rh;
        if (imgRatio > rectRatio) {
          dh = rh * zoom;
          dw = dh * imgRatio;
        } else {
          dw = rw * zoom;
          dh = dw / imgRatio;
        }
        const dx = rx + (rw - dw) / 2;
        const dy = ry + (rh - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
      };

      const drawBrandingOverlay = (subtitle: string, roomTitle: string) => {
        if (!includeWatermark) return;
        const grad = ctx.createLinearGradient(0, outH - 130, 0, outH);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(8,10,14,0.88)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, outH - 130, outW, 130);

        ctx.fillStyle = '#d4af7a';
        ctx.font = '600 13px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillText(subtitle, 32, outH - 56);

        ctx.fillStyle = '#ffffff';
        ctx.font = '600 23px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillText(`${propertyTitle} — ${roomTitle}`, 32, outH - 26);
      };

      recorder.start();
      const sideBySideMs = 3600; // Phase 1: 3.6s Side-by-Side Before & After Staging
      const spin360Ms = 6000;    // Phase 2: 6.0s Full 360° Inside-Room Sweep

      for (let rIdx = 0; rIdx < preparedRooms.length; rIdx++) {
        const roomMeta = preparedRooms[rIdx];
        const assets = roomAssets[rIdx];
        sphereMat.map = assets.panoTex;
        sphereMat.needsUpdate = true;

        // --- PHASE 1: SIDE-BY-SIDE BEFORE & AFTER STAGING ---
        const sbsStart = performance.now();
        await new Promise<void>((resolvePhase1) => {
          const tickPhase1 = (now: number) => {
            const elapsed = now - sbsStart;
            const p = Math.min(1, elapsed / sideBySideMs);
            const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
            const zoom = 1.02 + ease * 0.06;

            ctx.fillStyle = '#090b0f';
            ctx.fillRect(0, 0, outW, outH);

            if (aspectRatio === '16:9') {
              const halfW = Math.floor(outW / 2);
              drawCoverInRect(assets.beforeImg, 0, 0, halfW - 2, outH, zoom);
              drawCoverInRect(assets.afterImg, halfW + 2, 0, outW - halfW - 2, outH, zoom);

              // Champagne gold center divider
              ctx.fillStyle = '#d4af7a';
              ctx.fillRect(halfW - 2, 0, 4, outH);

              // BEFORE pill (top-left)
              ctx.fillStyle = 'rgba(11, 13, 16, 0.78)';
              ctx.beginPath();
              ctx.roundRect(24, 24, 180, 34, 17);
              ctx.fill();
              ctx.fillStyle = '#f4f2ed';
              ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
              ctx.fillText('BEFORE · ORIGINAL', 42, 45);

              // AFTER pill (top-right panel)
              ctx.fillStyle = '#d4af7a';
              ctx.beginPath();
              ctx.roundRect(halfW + 24, 24, 250, 34, 17);
              ctx.fill();
              ctx.fillStyle = '#0b0d10';
              ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
              const afterBadge = `AFTER · ${roomMeta.styleLabel.toUpperCase()}`.slice(0, 30);
              ctx.fillText(afterBadge, halfW + 40, 45);
            } else {
              // 9:16 Vertical split (Top = Before, Bottom = After)
              const halfH = Math.floor(outH / 2);
              drawCoverInRect(assets.beforeImg, 0, 0, outW, halfH - 2, zoom);
              drawCoverInRect(assets.afterImg, 0, halfH + 2, outW, outH - halfH - 2, zoom);

              ctx.fillStyle = '#d4af7a';
              ctx.fillRect(0, halfH - 2, outW, 4);

              ctx.fillStyle = 'rgba(11, 13, 16, 0.78)';
              ctx.beginPath();
              ctx.roundRect(24, 24, 180, 34, 17);
              ctx.fill();
              ctx.fillStyle = '#f4f2ed';
              ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
              ctx.fillText('BEFORE · ORIGINAL', 42, 45);

              ctx.fillStyle = '#d4af7a';
              ctx.beginPath();
              ctx.roundRect(24, halfH + 24, 250, 34, 17);
              ctx.fill();
              ctx.fillStyle = '#0b0d10';
              ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
              const afterBadge = `AFTER · ${roomMeta.styleLabel.toUpperCase()}`.slice(0, 30);
              ctx.fillText(afterBadge, 40, halfH + 45);
            }

            drawBrandingOverlay(
              `SIDE-BY-SIDE VIRTUAL STAGING · ROOM ${rIdx + 1}/${preparedRooms.length}`,
              roomMeta.name
            );

            // Smooth fade in & fade out into 360° view
            let fadeAlpha = 0;
            if (p < 0.1) fadeAlpha = 1 - p / 0.1;
            else if (p > 0.9) fadeAlpha = (p - 0.9) / 0.1;
            if (fadeAlpha > 0) {
              ctx.fillStyle = `rgba(9, 11, 15, ${fadeAlpha})`;
              ctx.fillRect(0, 0, outW, outH);
            }

            if (p < 1) requestAnimationFrame(tickPhase1);
            else resolvePhase1();
          };
          requestAnimationFrame(tickPhase1);
        });

        // --- PHASE 2: FULL 360° INSIDE-ROOM SPHERICAL SWEEP ---
        const roomStart = performance.now();
        await new Promise<void>((resolveRoom) => {
          const tick = (now: number) => {
            const elapsed = now - roomStart;
            const p = Math.min(1, elapsed / spin360Ms);
            const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
            const yaw = -Math.PI / 2 - ease * Math.PI * 2;
            const pitch = Math.sin(p * Math.PI * 2) * 0.06;

            const lookX = Math.cos(pitch) * Math.cos(yaw);
            const lookY = Math.sin(pitch);
            const lookZ = Math.cos(pitch) * Math.sin(yaw);
            camera.lookAt(lookX, lookY, lookZ);

            renderer.render(scene, camera);
            ctx.drawImage(renderer.domElement, 0, 0, outW, outH);

            const degrees = Math.round(ease * 360);
            ctx.fillStyle = 'rgba(11, 13, 16, 0.75)';
            ctx.beginPath();
            ctx.roundRect(24, 24, 255, 34, 17);
            ctx.fill();
            ctx.fillStyle = '#d4af7a';
            ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
            ctx.fillText(
              `360° INSIDE ROOM · ${degrees}°  (${rIdx + 1}/${preparedRooms.length})`,
              40,
              45
            );

            drawBrandingOverlay(
              `360° VIRTUAL WALKTHROUGH · ${roomMeta.styleLabel.toUpperCase()}`,
              roomMeta.name
            );

            let fadeAlpha = 0;
            if (p < 0.08) fadeAlpha = 1 - p / 0.08;
            else if (p > 0.92) fadeAlpha = (p - 0.92) / 0.08;
            if (fadeAlpha > 0) {
              ctx.fillStyle = `rgba(9, 11, 15, ${fadeAlpha})`;
              ctx.fillRect(0, 0, outW, outH);
            }

            if (p < 1) {
              requestAnimationFrame(tick);
            } else {
              resolveRoom();
            }
          };
          requestAnimationFrame(tick);
        });
      }

      recorder.stop();
      const videoBlobUrl = await donePromise;

      roomAssets.forEach((a) => a.panoTex.dispose());
      sphereGeo.dispose();
      sphereMat.dispose();
      renderer.dispose();

      const newVid: VideoMockup = {
        id: `tour360-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        variantId: styleLabel,
        title:
          tourScope === 'all-rooms'
            ? `Before/After + 360° Tour (${preparedRooms.length} Rooms)`
            : `Before/After + 360° · ${activeRoom.name}`,
        motionPresetId: 'inside-360',
        videoUrl: videoBlobUrl,
        source: 'instant-3d-reel',
        aspectRatio,
      };
      onAddVideo(newVid);
      setSelectedVideoId(newVid.id);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to record 360° inside-room video.'
      );
    } finally {
      setIsRecording360(false);
      setRecordingStatus('');
    }
  };

  /**
   * 3. Instant 60fps Before -> After Wipe Motion Reel (for quick social reveal)
   */
  const handleRecordBeforeAfterReel = async () => {
    setErrorMsg(null);
    setIsRecording360(true);
    setRecordingStatus('Recording 60fps Before→After Reveal Reel...');

    try {
      const beforeImg = await loadImage(originalImageUrl);
      const afterImg = await loadImage(sourceImageForVideo);

      const outW = aspectRatio === '16:9' ? 1280 : 720;
      const outH = aspectRatio === '16:9' ? 720 : 1280;

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      const stream = canvas.captureStream(60);
      const mimeCandidates = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ];
      const supportedMime =
        mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

      const recorder = new MediaRecorder(
        stream,
        supportedMime ? { mimeType: supportedMime, videoBitsPerSecond: 6_500_000 } : undefined
      );

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const donePromise = new Promise<string>((resolve) => {
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: supportedMime || 'video/webm' });
          resolve(URL.createObjectURL(blob));
        };
      });

      const drawCoverWithMotion = (
        img: HTMLImageElement,
        scale: number,
        panX: number,
        panY: number
      ) => {
        const imgRatio = img.width / img.height;
        const canvasRatio = outW / outH;
        let baseW = outW;
        let baseH = outH;
        if (imgRatio > canvasRatio) {
          baseH = outH;
          baseW = outH * imgRatio;
        } else {
          baseW = outW;
          baseH = outW / imgRatio;
        }
        const dw = baseW * scale;
        const dh = baseH * scale;
        const dx = (outW - dw) / 2 + panX;
        const dy = (outH - dh) / 2 + panY;
        ctx.drawImage(img, dx, dy, dw, dh);
      };

      recorder.start();
      const durationMs = 5200;
      const startTime = performance.now();

      await new Promise<void>((resolveFrameLoop) => {
        const renderTick = (now: number) => {
          const elapsed = now - startTime;
          const p = Math.min(1, elapsed / durationMs);
          const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
          const scale = 1.02 + ease * 0.1;

          ctx.fillStyle = '#0b0d10';
          ctx.fillRect(0, 0, outW, outH);

          const hasDistinctAfter = stagedImageUrl && stagedImageUrl !== originalImageUrl;

          if (hasDistinctAfter && p < 0.45) {
            const wipeProg = Math.min(1, Math.max(0, (p - 0.08) / 0.32));
            const wipeEase = 0.5 - 0.5 * Math.cos(wipeProg * Math.PI);
            const splitX = outW * (1 - wipeEase);

            drawCoverWithMotion(afterImg, scale, 0, 0);
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, splitX, outH);
            ctx.clip();
            drawCoverWithMotion(beforeImg, scale, 0, 0);
            ctx.restore();

            if (wipeProg > 0 && wipeProg < 1) {
              ctx.strokeStyle = '#d4af7a';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(splitX, 0);
              ctx.lineTo(splitX, outH);
              ctx.stroke();
            }
          } else {
            drawCoverWithMotion(afterImg, scale, 0, 0);
          }

          if (includeWatermark) {
            const grad = ctx.createLinearGradient(0, outH - 130, 0, outH);
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(1, 'rgba(8,10,14,0.82)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, outH - 130, outW, 130);

            ctx.fillStyle = '#d4af7a';
            ctx.font = '600 14px -apple-system, BlinkMacSystemFont, sans-serif';
            ctx.fillText(`BEFORE → AFTER · ${styleLabel.toUpperCase()}`, 36, outH - 58);

            ctx.fillStyle = '#ffffff';
            ctx.font = '600 24px -apple-system, BlinkMacSystemFont, sans-serif';
            ctx.fillText(`${propertyTitle} — ${activeRoom.name}`, 36, outH - 28);
          }

          if (p < 1) requestAnimationFrame(renderTick);
          else resolveFrameLoop();
        };
        requestAnimationFrame(renderTick);
      });

      recorder.stop();
      const videoBlobUrl = await donePromise;

      const newVid: VideoMockup = {
        id: `reel-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        variantId: styleLabel,
        title: `Before→After Reel · ${activeRoom.name}`,
        motionPresetId: 'dolly-in',
        videoUrl: videoBlobUrl,
        source: 'instant-3d-reel',
        aspectRatio,
      };
      onAddVideo(newVid);
      setSelectedVideoId(newVid.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record Before→After reel.');
    } finally {
      setIsRecording360(false);
      setRecordingStatus('');
    }
  };

  const isBusy = isVeoGenerating || isRecording360 || isBatchGenerating360 || generatingPanoRoomId !== null;

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left Video Director Controls (5 cols) */}
      <div className="lg:col-span-5 flex flex-col gap-3.5 rounded-2xl border border-white/10 bg-[#12151b] p-4 overflow-y-auto">
        <div className="flex items-center gap-2.5 border-b border-white/8 pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#d4af7a]/15 text-[#d4af7a]">
            <Clapperboard className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">360° & Video Walkthrough Director</h3>
            <p className="text-[11px] text-neutral-400">
              360° inside-room tours per room, full property reel, or Veo AI
            </p>
          </div>
        </div>

        {/* Tour Scope: Single Room vs Full Property Multi-Room 360° */}
        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
            Walkthrough Tour Scope
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTourScope('single-room')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 px-2.5 text-xs font-medium transition ${
                tourScope === 'single-room'
                  ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                  : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              Current Room 360°
            </button>
            <button
              type="button"
              onClick={() => setTourScope('all-rooms')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 px-2.5 text-xs font-medium transition ${
                tourScope === 'all-rooms'
                  ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                  : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              All {allRooms.length} Rooms 360°
            </button>
          </div>
        </div>

        {/* Per-Room 360° Inside-Room Panorama Readiness Checklist */}
        <div className="rounded-xl border border-white/8 bg-[#0b0d10]/80 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5 text-[#d4af7a]" />
              360° Inside-Room Views ({roomsWith360Count}/{allRooms.length})
            </span>
            {roomsWith360Count < allRooms.length && (
              <button
                type="button"
                disabled={isBusy}
                onClick={handleGenerateAll360Panoramas}
                className="inline-flex items-center gap-1 rounded-lg bg-[#d4af7a]/20 px-2 py-1 text-[10px] font-semibold text-[#eed4aa] hover:bg-[#d4af7a]/30 disabled:opacity-50 transition"
              >
                {isBatchGenerating360 ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                Generate All 360°
              </button>
            )}
          </div>

          <div className="space-y-1.5 max-h-32 overflow-y-auto pr-0.5">
            {allRooms.map((room) => {
              const media = getRoomActiveMedia(room);
              const isGenThis = generatingPanoRoomId === room.id;
              return (
                <div
                  key={room.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/6 bg-[#141820]/80 px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-neutral-200 truncate">
                      {room.name}
                    </div>
                    <div className="text-[10px] text-neutral-500 truncate">{media.styleLabel}</div>
                  </div>
                  {media.panoramaUrl ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300 shrink-0">
                      <CheckCircle2 className="h-3 w-3" />
                      360° Ready
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSingleRoom360(room.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#d4af7a]/35 bg-[#d4af7a]/10 px-2 py-0.5 text-[10px] font-medium text-[#e6c896] hover:bg-[#d4af7a]/20 disabled:opacity-50 shrink-0"
                    >
                      {isGenThis ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3" />
                      )}
                      {isGenThis ? 'Building...' : 'Build 360°'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Aspect Ratio */}
        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
            Video Format / Platform
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAspectRatio('16:9')}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2 px-3 text-xs font-medium transition ${
                aspectRatio === '16:9'
                  ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                  : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              16:9 Listing Portal
            </button>
            <button
              type="button"
              onClick={() => setAspectRatio('9:16')}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2 px-3 text-xs font-medium transition ${
                aspectRatio === '9:16'
                  ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                  : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              9:16 Reels / TikTok
            </button>
          </div>
        </div>

        {/* Camera Motion Preset (for Veo AI) */}
        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
            Veo AI Camera Motion Style
          </label>
          <select
            value={motionPresetId}
            onChange={(e) => setMotionPresetId(e.target.value)}
            className="w-full rounded-xl border border-white/12 bg-[#0b0d10] px-3 py-2 text-xs text-white focus:border-[#d4af7a] focus:outline-none"
          >
            {VIDEO_MOTION_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name} — {preset.description}
              </option>
            ))}
          </select>
        </div>

        {/* Optional Custom Camera Prompt for Veo */}
        <div>
          <input
            type="text"
            value={customMotion}
            onChange={(e) => setCustomMotion(e.target.value)}
            placeholder="Optional Veo camera note (e.g. warm afternoon sunbeams, sheer curtain breeze...)"
            className="w-full rounded-xl border border-white/10 bg-[#0b0d10] px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoEnsure360}
              onChange={(e) => setAutoEnsure360(e.target.checked)}
              className="accent-[#d4af7a] rounded"
            />
            Auto-generate Gemini 360° room views before recording walkthrough
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeWatermark}
              onChange={(e) => setIncludeWatermark(e.target.checked)}
              className="accent-[#d4af7a] rounded"
            />
            Include property title & room name overlay
          </label>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs text-rose-200 space-y-1.5">
            <p>{errorMsg}</p>
            {errorMsg.toLowerCase().includes('api key') && (
              <button
                type="button"
                onClick={onOpenApiKeyModal}
                className="rounded-lg bg-rose-500/25 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500/40"
              >
                Connect Gemini API Key →
              </button>
            )}
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="mt-auto space-y-2 pt-1">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleRecord360WalkthroughVideo}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af7a] via-[#e5c799] to-[#c99e63] px-4 py-2.5 text-xs font-semibold text-[#0b0d10] shadow-lg hover:brightness-105 disabled:opacity-55 transition cursor-pointer"
          >
            {isRecording360 ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {recordingStatus || 'Recording 360° Walkthrough...'}
              </>
            ) : (
              <>
                <Compass className="h-4 w-4" />
                {tourScope === 'all-rooms'
                  ? `Record Before/After + 360° Tour (${allRooms.length} Rooms)`
                  : `Record Before/After + 360° Video (${activeRoom.name})`}
              </>
            )}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleGenerateVeoVideo}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d4af7a]/40 bg-[#d4af7a]/10 px-3 py-2 text-xs font-semibold text-[#eed4aa] hover:bg-[#d4af7a]/20 disabled:opacity-55 transition cursor-pointer"
            >
              {isVeoGenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-[#d4af7a]" />
              )}
              Google Veo AI
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={handleRecordBeforeAfterReel}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-neutral-200 hover:border-[#d4af7a]/40 hover:text-white disabled:opacity-55 transition cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5 text-[#d4af7a]" />
              Before→After Reel
            </button>
          </div>
        </div>
      </div>

      {/* Right Video Player & Generated Clips Gallery (7 cols) */}
      <div className="lg:col-span-7 flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#12151b] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 text-[#d4af7a]" />
            <span className="text-sm font-semibold text-white">Video Walkthrough Preview</span>
          </div>
          {activeVideo && (
            <a
              href={activeVideo.videoUrl}
              download={`${activeRoom.name.toLowerCase().replace(/\s+/g, '-')}-360-walkthrough.${
                activeVideo.source === 'veo-ai' ? 'mp4' : 'webm'
              }`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:border-[#d4af7a] hover:bg-[#d4af7a]/15 transition"
            >
              <Download className="h-3.5 w-3.5 text-[#d4af7a]" />
              Download Video
            </a>
          )}
        </div>

        {/* Video Viewport */}
        <div className="relative flex-1 min-h-[360px] rounded-xl border border-white/8 bg-[#090b0f] flex items-center justify-center overflow-hidden">
          {isVeoGenerating || isRecording360 ? (
            <div className="flex flex-col items-center gap-3 p-6 text-center max-w-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#d4af7a]/15 text-[#d4af7a]">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
              <p className="text-sm font-medium text-white">
                {isVeoGenerating
                  ? 'Google Veo 3.1 Video Synthesis'
                  : '360° Inside-Room Walkthrough Recorder'}
              </p>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {isVeoGenerating ? veoStatusText : recordingStatus}
              </p>
            </div>
          ) : activeVideo ? (
            <video
              key={activeVideo.id}
              src={activeVideo.videoUrl}
              controls
              autoPlay
              loop
              playsInline
              className="max-h-[450px] w-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 p-6 text-center max-w-md">
              <div className="relative h-32 w-52 overflow-hidden rounded-xl border border-white/15">
                <img
                  src={sourceImageForVideo}
                  alt="Source Frame"
                  className="h-full w-full object-cover opacity-75"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                  <Compass className="h-8 w-8 text-[#d4af7a]" />
                </div>
              </div>
              <p className="text-sm font-medium text-neutral-200">
                360° Inside-Room Walkthrough ready for{' '}
                <span className="text-[#e6c896]">{activeRoom.name}</span>
              </p>
              <p className="text-xs text-neutral-400">
                Record a combined <strong>Side-by-Side Before &amp; After + 360° Inside-Room</strong>{' '}
                walkthrough for this room or across <strong>all {allRooms.length} rooms</strong> in one
                continuous video.
              </p>
            </div>
          )}
        </div>

        {/* Saved Video Mockups Strip */}
        {videos.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-neutral-400">
              Generated Video Clips ({videos.length})
            </span>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {videos.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelectedVideoId(v.id)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left shrink-0 transition ${
                    activeVideo?.id === v.id
                      ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-white'
                      : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
                  }`}
                >
                  <Film className="h-3.5 w-3.5 text-[#d4af7a] shrink-0" />
                  <div>
                    <div className="text-xs font-medium">{v.title}</div>
                    <div className="text-[10px] text-neutral-400">
                      {v.aspectRatio} · {v.createdAt}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
