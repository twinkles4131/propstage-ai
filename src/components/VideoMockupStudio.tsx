'use client';

import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import {
  Building2,
  CheckCircle2,
  Clapperboard,
  Compass,
  Download,
  Film,
  Gauge,
  Loader2,
  MapPin,
  Monitor,
  Play,
  Smartphone,
  Sparkles,
  Video,
} from 'lucide-react';
import { VIDEO_MOTION_PRESETS } from '@/lib/styles-catalog';
import { ensureImageDataUrl } from '@/lib/image-utils';
import { buildSquarishRoomBoxMesh } from '@/lib/squarish-room-360';
import { RoomPhoto, VideoMockup } from '@/types/staging';

interface VideoMockupStudioProps {
  activeRoom: RoomPhoto;
  allRooms: RoomPhoto[];
  combinedVideos: VideoMockup[];
  originalImageUrl: string;
  stagedImageUrl: string;
  styleLabel: string;
  propertyTitle: string;
  onSelectRoom: (roomId: string) => void;
  onAddRoomVideo: (roomId: string, video: VideoMockup) => void;
  onAddCombinedVideo: (video: VideoMockup) => void;
  onGenerateRoomPanorama: (roomId: string) => Promise<string | null>;
  apiKey: string;
  onOpenApiKeyModal: () => void;
}

type SpinSpeedPreset = 'calm-3d' | 'ultra-slow' | 'gentle-pan';

const SPIN_SPEED_OPTIONS: {
  id: SpinSpeedPreset;
  label: string;
  msPerRoom360: number;
  sweepRadians: number;
  desc: string;
}[] = [
  {
    id: 'calm-3d',
    label: 'Calm Slow 360° (24s)',
    msPerRoom360: 24000,
    sweepRadians: Math.PI * 2,
    desc: '~15°/sec calm pace matching 2. 3D Room View across all 4 walls',
  },
  {
    id: 'ultra-slow',
    label: 'Ultra-Slow 360° (32s)',
    msPerRoom360: 32000,
    sweepRadians: Math.PI * 2,
    desc: '~11°/sec ultra-serene luxury showroom 360° rotation',
  },
  {
    id: 'gentle-pan',
    label: 'Slow Front Sweep (14s)',
    msPerRoom360: 14000,
    sweepRadians: Math.PI * 0.72,
    desc: '~9°/sec gentle left-to-right architectural sweep across the staged room',
  },
];

/**
 * Always selects the real staged variant first (ignoring any legacy 'original' placeholder)
 * so the "AFTER" side of Before & After ALWAYS displays the staged room design!
 */
function getRoomActiveMedia(room: RoomPhoto) {
  const realStagedVariants = room.variants.filter((v) => v.stylePresetId !== 'original');
  const activeVar =
    realStagedVariants.find((v) => v.id === room.activeVariantId) ||
    realStagedVariants[0] ||
    null;

  return {
    imageUrl: activeVar?.imageUrl || room.originalImageUrl,
    panoramaUrl: activeVar?.panoramaUrl || room.unstagedPanoramaUrl || null,
    styleLabel: activeVar?.styleLabel || 'Unstaged (Stage in Tab 1 first)',
    isStaged: Boolean(activeVar),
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

export default function VideoMockupStudio({
  activeRoom,
  allRooms,
  combinedVideos,
  originalImageUrl,
  stagedImageUrl,
  styleLabel,
  propertyTitle,
  onSelectRoom,
  onAddRoomVideo,
  onAddCombinedVideo,
  onGenerateRoomPanorama,
  apiKey,
  onOpenApiKeyModal,
}: VideoMockupStudioProps) {
  // Walkthrough Tour Scope: 'single-room' ("Current Room 360°") vs 'all-rooms' ("All Rooms 360°")
  const [tourScope, setTourScope] = useState<'single-room' | 'all-rooms'>('single-room');
  const [spinSpeed, setSpinSpeed] = useState<SpinSpeedPreset>('calm-3d');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [motionPresetId] = useState<string>('inside-360');
  const [customMotion] = useState('');
  const [includeWatermark, setIncludeWatermark] = useState(true);
  const [autoEnsure360, setAutoEnsure360] = useState(false);

  const [isVeoGenerating, setIsVeoGenerating] = useState(false);
  const [veoStatusText, setVeoStatusText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState('');
  const [recordingProgress, setRecordingProgress] = useState(0);
  const [generatingPanoRoomId, setGeneratingPanoRoomId] = useState<string | null>(null);
  const [isBatchGenerating360, setIsBatchGenerating360] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedRoomVideoId, setSelectedRoomVideoId] = useState<string | null>(
    activeRoom.videos[0]?.id || null
  );
  const [selectedCombinedVideoId, setSelectedCombinedVideoId] = useState<string | null>(
    combinedVideos[0]?.id || null
  );

  useEffect(() => {
    setSelectedRoomVideoId(activeRoom.videos[0]?.id || null);
  }, [activeRoom.id, activeRoom.videos]);

  useEffect(() => {
    if (!selectedCombinedVideoId && combinedVideos[0]?.id) {
      setSelectedCombinedVideoId(combinedVideos[0].id);
    }
  }, [combinedVideos, selectedCombinedVideoId]);

  const activeLocationVideo =
    activeRoom.videos.find((v) => v.id === selectedRoomVideoId) ||
    activeRoom.videos[0] ||
    null;
  const activeCombinedVideo =
    combinedVideos.find((v) => v.id === selectedCombinedVideoId) ||
    combinedVideos[0] ||
    null;

  const displayedVideo =
    tourScope === 'all-rooms' ? activeCombinedVideo : activeLocationVideo;

  const sourceImageForVideo = stagedImageUrl || originalImageUrl;
  const roomsWith360Count = allRooms.filter((r) => Boolean(getRoomActiveMedia(r).panoramaUrl)).length;
  const speedConfig =
    SPIN_SPEED_OPTIONS.find((s) => s.id === spinSpeed) || SPIN_SPEED_OPTIONS[0];

  const handleSingleRoom360 = async (roomId: string) => {
    setErrorMsg(null);
    setGeneratingPanoRoomId(roomId);
    try {
      await onGenerateRoomPanorama(roomId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate 360° rear wall.');
    } finally {
      setGeneratingPanoRoomId(null);
    }
  };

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
   * Core Squarish 3D Room + Before/After Video Walkthrough Engine:
   * For every room in `targetRooms`:
   * 1. Side-by-Side Before & After Staging Showcase (4.6s)
   * 2. Ultra-Slow Squarish 360° Inside-Room View (matching 2. 3D Room View pace, flat walls, zero double cupboards!)
   */
  const recordRoomsWalkthrough = async (
    targetRooms: RoomPhoto[],
    progressPrefix: string
  ): Promise<string> => {
    const preparedRooms: Array<{
      id: string;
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
          `${progressPrefix}Generating AI rear wall for "${room.name}" (${i + 1}/${targetRooms.length})...`
        );
        try {
          panoUrl = await onGenerateRoomPanorama(room.id);
        } catch {
          panoUrl = null;
        }
      }

      preparedRooms.push({
        id: room.id,
        name: room.name,
        styleLabel: media.styleLabel,
        originalImageUrl: room.originalImageUrl,
        imageUrl: media.imageUrl,
        panoramaUrl: panoUrl,
      });
    }

    const outW = aspectRatio === '16:9' ? 1280 : 720;
    const outH = aspectRatio === '16:9' ? 720 : 1280;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(outW, outH);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const camera = new THREE.PerspectiveCamera(
      aspectRatio === '16:9' ? 52 : 64,
      outW / outH,
      0.1,
      100
    );
    camera.position.set(0, 0, 0);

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
      supportedMime ? { mimeType: supportedMime, videoBitsPerSecond: 7_500_000 } : undefined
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

    // Build squarish 3D room scenes for all included rooms upfront
    const roomScenes: Array<{
      beforeImg: HTMLImageElement;
      afterImg: HTMLImageElement;
      scene: THREE.Scene;
      disposeBox: () => void;
    }> = [];

    for (const pr of preparedRooms) {
      const beforeImg = await loadImage(pr.originalImageUrl);
      const afterImg = await loadImage(pr.imageUrl);
      const rearImg = pr.panoramaUrl ? await loadImage(pr.panoramaUrl).catch(() => null) : null;

      const roomScene = new THREE.Scene();
      const builtBox = buildSquarishRoomBoxMesh(afterImg, rearImg);
      roomScene.add(builtBox.mesh);

      roomScenes.push({
        beforeImg,
        afterImg,
        scene: roomScene,
        disposeBox: builtBox.dispose,
      });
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

    const sideBySideMs = 4600;
    const spinMs = speedConfig.msPerRoom360;
    const perRoomTotalMs = sideBySideMs + spinMs;
    const grandTotalMs = perRoomTotalMs * preparedRooms.length;

    recorder.start();

    for (let rIdx = 0; rIdx < preparedRooms.length; rIdx++) {
      const roomMeta = preparedRooms[rIdx];
      const rScene = roomScenes[rIdx];

      // --- PHASE 1: SIDE-BY-SIDE BEFORE & AFTER STAGING FOR THIS ROOM ---
      setRecordingStatus(
        `${progressPrefix}${roomMeta.name} (${rIdx + 1}/${preparedRooms.length}) — Before & After Staging...`
      );
      const sbsStart = performance.now();
      await new Promise<void>((resolvePhase1) => {
        const tickPhase1 = () => {
          const elapsed = performance.now() - sbsStart;
          const p = Math.min(1, elapsed / sideBySideMs);
          const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
          const zoom = 1.01 + ease * 0.04;

          const overallDoneMs = rIdx * perRoomTotalMs + elapsed;
          setRecordingProgress(Math.min(99, Math.round((overallDoneMs / grandTotalMs) * 100)));

          ctx.fillStyle = '#090b0f';
          ctx.fillRect(0, 0, outW, outH);

          if (aspectRatio === '16:9') {
            const halfW = Math.floor(outW / 2);
            drawCoverInRect(rScene.beforeImg, 0, 0, halfW - 2, outH, zoom);
            drawCoverInRect(rScene.afterImg, halfW + 2, 0, outW - halfW - 2, outH, zoom);

            ctx.fillStyle = '#d4af7a';
            ctx.fillRect(halfW - 2, 0, 4, outH);

            ctx.fillStyle = 'rgba(11, 13, 16, 0.82)';
            ctx.beginPath();
            ctx.roundRect(24, 24, 184, 34, 17);
            ctx.fill();
            ctx.fillStyle = '#f4f2ed';
            ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
            ctx.fillText('BEFORE · ORIGINAL', 42, 45);

            ctx.fillStyle = '#d4af7a';
            ctx.beginPath();
            ctx.roundRect(halfW + 24, 24, 270, 34, 17);
            ctx.fill();
            ctx.fillStyle = '#0b0d10';
            ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
            const afterBadge = `AFTER · ${roomMeta.styleLabel.toUpperCase()}`.slice(0, 32);
            ctx.fillText(afterBadge, halfW + 40, 45);
          } else {
            const halfH = Math.floor(outH / 2);
            drawCoverInRect(rScene.beforeImg, 0, 0, outW, halfH - 2, zoom);
            drawCoverInRect(rScene.afterImg, 0, halfH + 2, outW, outH - halfH - 2, zoom);

            ctx.fillStyle = '#d4af7a';
            ctx.fillRect(0, halfH - 2, outW, 4);

            ctx.fillStyle = 'rgba(11, 13, 16, 0.82)';
            ctx.beginPath();
            ctx.roundRect(24, 24, 184, 34, 17);
            ctx.fill();
            ctx.fillStyle = '#f4f2ed';
            ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
            ctx.fillText('BEFORE · ORIGINAL', 42, 45);

            ctx.fillStyle = '#d4af7a';
            ctx.beginPath();
            ctx.roundRect(24, halfH + 24, 270, 34, 17);
            ctx.fill();
            ctx.fillStyle = '#0b0d10';
            ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
            const afterBadge = `AFTER · ${roomMeta.styleLabel.toUpperCase()}`.slice(0, 32);
            ctx.fillText(afterBadge, 40, halfH + 45);
          }

          drawBrandingOverlay(
            `BEFORE & AFTER STAGING · ROOM ${rIdx + 1}/${preparedRooms.length}`,
            roomMeta.name
          );

          let fadeAlpha = 0;
          if (p < 0.1) fadeAlpha = 1 - p / 0.1;
          else if (p > 0.88) fadeAlpha = (p - 0.88) / 0.12;
          if (fadeAlpha > 0) {
            ctx.fillStyle = `rgba(9, 11, 15, ${fadeAlpha})`;
            ctx.fillRect(0, 0, outW, outH);
          }

          if (p < 1) setTimeout(tickPhase1, 16);
          else resolvePhase1();
        };
        tickPhase1();
      });

      // --- PHASE 2: CALM, SLOW SQUARISH 360° INSIDE-ROOM VIEW (LIKE 2. 3D ROOM VIEW) ---
      setRecordingStatus(
        `${progressPrefix}${roomMeta.name} (${rIdx + 1}/${preparedRooms.length}) — Slow 360° Inside Room...`
      );
      const roomStart = performance.now();
      await new Promise<void>((resolveRoom) => {
        const tick = () => {
          const elapsed = performance.now() - roomStart;
          const p = Math.min(1, elapsed / spinMs);

          const overallDoneMs = rIdx * perRoomTotalMs + sideBySideMs + elapsed;
          setRecordingProgress(Math.min(99, Math.round((overallDoneMs / grandTotalMs) * 100)));

          // Ultra-steady, gentle movement matching 2. 3D Room View
          const gentleProgress = 0.82 * p + 0.18 * (0.5 - 0.5 * Math.cos(p * Math.PI));

          let yaw: number;
          if (speedConfig.id === 'gentle-pan') {
            // Sweep smoothly from left wall across the front staged wall to right window wall
            const halfSweep = speedConfig.sweepRadians / 2;
            yaw = -Math.PI / 2 + halfSweep - gentleProgress * speedConfig.sweepRadians;
          } else {
            // Full slow 360° turn starting centered on the Front Staged Wall (-Math.PI / 2)
            yaw = -Math.PI / 2 - gentleProgress * Math.PI * 2;
          }

          camera.lookAt(Math.cos(yaw), 0, Math.sin(yaw));
          renderer.render(rScene.scene, camera);
          ctx.drawImage(renderer.domElement, 0, 0, outW, outH);

          const degrees =
            speedConfig.id === 'gentle-pan'
              ? Math.round(gentleProgress * 130)
              : Math.round(gentleProgress * 360);

          ctx.fillStyle = 'rgba(11, 13, 16, 0.78)';
          ctx.beginPath();
          ctx.roundRect(24, 24, 265, 34, 17);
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
          if (p < 0.05) fadeAlpha = 1 - p / 0.05;
          else if (p > 0.95) fadeAlpha = (p - 0.95) / 0.05;
          if (fadeAlpha > 0) {
            ctx.fillStyle = `rgba(9, 11, 15, ${fadeAlpha})`;
            ctx.fillRect(0, 0, outW, outH);
          }

          if (p < 1) setTimeout(tick, 16);
          else resolveRoom();
        };
        tick();
      });
    }

    setRecordingProgress(100);
    recorder.stop();
    const videoBlobUrl = await donePromise;

    roomScenes.forEach((s) => s.disposeBox());
    renderer.dispose();

    return videoBlobUrl;
  };

  /**
   * Record Single Room ("Current Room 360°")
   */
  const handleRecordCurrentRoom = async (roomToRecord: RoomPhoto = activeRoom) => {
    setErrorMsg(null);
    setIsRecording(true);
    setRecordingProgress(0);
    setTourScope('single-room');
    if (roomToRecord.id !== activeRoom.id) {
      onSelectRoom(roomToRecord.id);
    }

    try {
      const media = getRoomActiveMedia(roomToRecord);
      const url = await recordRoomsWalkthrough([roomToRecord], '');
      const newVid: VideoMockup = {
        id: `loc360-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        variantId: media.styleLabel,
        title: `Before/After + 360° · ${roomToRecord.name}`,
        motionPresetId: 'inside-360',
        videoUrl: url,
        source: 'instant-3d-reel',
        aspectRatio,
      };
      onAddRoomVideo(roomToRecord.id, newVid);
      setSelectedRoomVideoId(newVid.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record room walkthrough.');
    } finally {
      setIsRecording(false);
      setRecordingStatus('');
      setRecordingProgress(0);
    }
  };

  /**
   * Record Combined Property Tour ("All Rooms 360°")
   */
  const handleRecordAllRooms = async () => {
    setErrorMsg(null);
    setIsRecording(true);
    setRecordingProgress(0);
    setTourScope('all-rooms');

    try {
      const url = await recordRoomsWalkthrough(allRooms, '[All Rooms 360°] ');
      const newVid: VideoMockup = {
        id: `combined360-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        variantId: 'All Rooms 360°',
        title: `All Rooms 360° · Before/After + Slow 360°`,
        motionPresetId: 'inside-360',
        videoUrl: url,
        source: 'instant-3d-reel',
        aspectRatio,
      };
      onAddCombinedVideo(newVid);
      setSelectedCombinedVideoId(newVid.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record All Rooms 360° tour.');
    } finally {
      setIsRecording(false);
      setRecordingStatus('');
      setRecordingProgress(0);
    }
  };

  const handleGenerateVeoVideo = async () => {
    setErrorMsg(null);
    setIsVeoGenerating(true);
    setTourScope('single-room');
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
          if (pollData.error) throw new Error(pollData.error);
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
            onAddRoomVideo(activeRoom.id, newVid);
            setSelectedRoomVideoId(newVid.id);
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

  const isBusy =
    isVeoGenerating || isRecording || isBatchGenerating360 || generatingPanoRoomId !== null;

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
              Before &amp; After staging + slow squarish 360° tour for any property
            </p>
          </div>
        </div>

        {/* Walkthrough Tour Scope: Current Room 360° vs All Rooms 360° */}
        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
            Walkthrough Tour Scope
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTourScope('single-room')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 px-3 text-xs font-semibold transition ${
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
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 px-3 text-xs font-semibold transition ${
                tourScope === 'all-rooms'
                  ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                  : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              All Rooms 360°
            </button>
          </div>
        </div>

        {/* 360° Camera Speed Control */}
        <div>
          <label className="text-xs font-medium text-neutral-300 mb-1.5 flex items-center gap-1.5">
            <Gauge className="h-3.5 w-3.5 text-[#d4af7a]" />
            360° Camera Speed (Slow Like 3D Room View)
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {SPIN_SPEED_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSpinSpeed(opt.id)}
                title={opt.desc}
                className={`rounded-xl border py-2 px-2 text-[11px] font-medium transition text-center ${
                  spinSpeed === opt.id
                    ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                    : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Per-Room Status & Quick Record List */}
        <div className="rounded-xl border border-white/8 bg-[#0b0d10]/80 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#d4af7a]" />
              Rooms &amp; Locations ({allRooms.length})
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
                AI Rear Walls
              </button>
            )}
          </div>

          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {allRooms.map((room) => {
              const media = getRoomActiveMedia(room);
              const isGenThis = generatingPanoRoomId === room.id;
              return (
                <div
                  key={room.id}
                  onClick={() => {
                    onSelectRoom(room.id);
                    setTourScope('single-room');
                  }}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 cursor-pointer transition ${
                    room.id === activeRoom.id && tourScope === 'single-room'
                      ? 'border-[#d4af7a]/50 bg-[#1a1f2b]'
                      : 'border-white/6 bg-[#141820]/80 hover:border-white/20'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-neutral-200 truncate">
                      {room.name}
                    </div>
                    <div className="text-[10px] text-neutral-400 truncate">
                      {media.isStaged ? `Staged: ${media.styleLabel}` : 'Not staged yet'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {media.panoramaUrl ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        360°
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSingleRoom360(room.id);
                        }}
                        title="Optional: Generate AI Rear Entry Wall with Gemini"
                        className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-neutral-300 hover:border-[#d4af7a]/40 hover:text-white disabled:opacity-50"
                      >
                        {isGenThis ? <Loader2 className="h-3 w-3 animate-spin" /> : '+ Rear AI'}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRecordCurrentRoom(room);
                      }}
                      title="Record Before & After + Slow 360° Video for this room"
                      className="inline-flex items-center gap-1 rounded-md bg-[#d4af7a]/20 px-2 py-0.5 text-[10px] font-semibold text-[#eed4aa] hover:bg-[#d4af7a] hover:text-[#0b0d10] disabled:opacity-45 transition"
                    >
                      <Play className="h-2.5 w-2.5" />
                      Record
                    </button>
                  </div>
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

        {/* Options */}
        <div className="space-y-1.5">
          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoEnsure360}
              onChange={(e) => setAutoEnsure360(e.target.checked)}
              className="accent-[#d4af7a] rounded"
            />
            Also generate Gemini AI rear wall before recording (optional)
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeWatermark}
              onChange={(e) => setIncludeWatermark(e.target.checked)}
              className="accent-[#d4af7a] rounded"
            />
            Include property &amp; room title overlay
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
          {tourScope === 'single-room' ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleRecordCurrentRoom(activeRoom)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af7a] via-[#e5c799] to-[#c99e63] px-4 py-3 text-xs font-semibold text-[#0b0d10] shadow-lg hover:brightness-105 disabled:opacity-55 transition cursor-pointer"
            >
              <Compass className="h-4 w-4" />
              Record Current Room 360° ({activeRoom.name})
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleRecordAllRooms}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af7a] via-[#e5c799] to-[#c99e63] px-4 py-3 text-xs font-semibold text-[#0b0d10] shadow-lg hover:brightness-105 disabled:opacity-55 transition cursor-pointer"
            >
              <Building2 className="h-4 w-4" />
              Record All Rooms 360° Walkthrough
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={handleGenerateVeoVideo}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-xs font-medium text-neutral-200 hover:border-[#d4af7a]/45 hover:text-white disabled:opacity-50 transition cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#d4af7a]" />
            Generate Cloud AI Clip (Google Veo)
          </button>
        </div>
      </div>

      {/* Right Video Player (7 cols) */}
      <div className="lg:col-span-7 flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#12151b] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#0b0d10] p-1">
            <button
              type="button"
              onClick={() => setTourScope('single-room')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tourScope === 'single-room'
                  ? 'bg-[#d4af7a] text-[#0b0d10]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              Current Room 360° ({activeRoom.videos.length})
            </button>
            <button
              type="button"
              onClick={() => setTourScope('all-rooms')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tourScope === 'all-rooms'
                  ? 'bg-[#d4af7a] text-[#0b0d10]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              All Rooms 360° ({combinedVideos.length})
            </button>
          </div>

          {displayedVideo && (
            <a
              href={displayedVideo.videoUrl}
              download={`${
                tourScope === 'all-rooms'
                  ? `${propertyTitle.toLowerCase().replace(/\s+/g, '-')}-all-rooms-360`
                  : `${activeRoom.name.toLowerCase().replace(/\s+/g, '-')}-before-after-360`
              }.${displayedVideo.source === 'veo-ai' ? 'mp4' : 'webm'}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:border-[#d4af7a] hover:bg-[#d4af7a]/15 transition"
            >
              <Download className="h-3.5 w-3.5 text-[#d4af7a]" />
              Download Video
            </a>
          )}
        </div>

        {/* Video Viewport */}
        <div className="relative flex-1 min-h-[370px] rounded-xl border border-white/8 bg-[#090b0f] flex items-center justify-center overflow-hidden">
          {isVeoGenerating || isRecording ? (
            <div className="flex flex-col items-center gap-3.5 p-6 text-center max-w-md w-full">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#d4af7a]/15 text-[#d4af7a]">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
              <p className="text-sm font-semibold text-white">
                {isVeoGenerating
                  ? 'Google Veo 3.1 Video Synthesis'
                  : 'Recording Before/After + Slow Squarish 360°'}
              </p>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {isVeoGenerating ? veoStatusText : recordingStatus}
              </p>
              {isRecording && (
                <div className="w-full max-w-xs space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-[#d4af7a] transition-all duration-200"
                      style={{ width: `${recordingProgress}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-medium text-[#e6c896]">
                    {recordingProgress}% complete
                  </div>
                </div>
              )}
            </div>
          ) : displayedVideo ? (
            <video
              key={displayedVideo.id}
              src={displayedVideo.videoUrl}
              controls
              autoPlay
              loop
              playsInline
              className="max-h-[460px] w-full object-contain"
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
                  {tourScope === 'all-rooms' ? (
                    <Building2 className="h-8 w-8 text-[#d4af7a]" />
                  ) : (
                    <Video className="h-8 w-8 text-[#d4af7a]" />
                  )}
                </div>
              </div>
              {tourScope === 'all-rooms' ? (
                <>
                  <p className="text-sm font-medium text-neutral-200">
                    Ready to record <strong>All Rooms 360°</strong>
                  </p>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Shows every room&apos;s <strong>Before &amp; After Staging</strong> followed by a
                    calm, slow-motion squarish 360° inside-room walkthrough.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-neutral-200">
                    Ready to record{' '}
                    <span className="text-[#e6c896]">{activeRoom.name}</span>
                  </p>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Shows <strong>Before &amp; After Staging</strong> followed by a calm, slow
                    squarish 360° inside-room tour matching the pace of 2. 3D Room View.
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {/* Clip History Strip */}
        {tourScope === 'single-room' && activeRoom.videos.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-neutral-400">
              {activeRoom.name} Videos ({activeRoom.videos.length})
            </span>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {activeRoom.videos.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelectedRoomVideoId(v.id)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left shrink-0 transition ${
                    activeLocationVideo?.id === v.id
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

        {tourScope === 'all-rooms' && combinedVideos.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-neutral-400">
              All Rooms 360° Master Tours ({combinedVideos.length})
            </span>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {combinedVideos.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelectedCombinedVideoId(v.id)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left shrink-0 transition ${
                    activeCombinedVideo?.id === v.id
                      ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-white'
                      : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5 text-[#d4af7a] shrink-0" />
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
