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

type SpinSpeedPreset = 'ultra-slow' | 'slow' | 'medium';

const SPIN_SPEED_OPTIONS: {
  id: SpinSpeedPreset;
  label: string;
  msPer360: number;
  desc: string;
}[] = [
  {
    id: 'slow',
    label: 'Slow Smooth (14s)',
    msPer360: 14000,
    desc: '~25°/sec calm real-estate sweep',
  },
  {
    id: 'ultra-slow',
    label: 'Ultra-Slow Luxury (18s)',
    msPer360: 18000,
    desc: '~20°/sec cinematic showroom pace',
  },
  {
    id: 'medium',
    label: 'Moderate (10s)',
    msPer360: 10000,
    desc: '~36°/sec social preview pace',
  },
];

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

function buildFallbackEquirectangularCanvas(sourceImg: HTMLImageElement): HTMLCanvasElement {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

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
  // Player view tab: 'location' (current room's videos) vs 'combined' (all-rooms master walkthrough)
  const [playerTab, setPlayerTab] = useState<'location' | 'combined'>('location');
  const [spinSpeed, setSpinSpeed] = useState<SpinSpeedPreset>('slow');
  const [includeBeforeAfterInCombined, setIncludeBeforeAfterInCombined] = useState(true);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [motionPresetId, setMotionPresetId] = useState<string>('inside-360');
  const [customMotion, setCustomMotion] = useState('');
  const [includeWatermark, setIncludeWatermark] = useState(true);
  const [autoEnsure360, setAutoEnsure360] = useState(true);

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

  // Sync selected room video when switching rooms in left sidebar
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
    playerTab === 'combined' ? activeCombinedVideo : activeLocationVideo;

  const sourceImageForVideo = stagedImageUrl || originalImageUrl;
  const roomsWith360Count = allRooms.filter((r) => Boolean(getRoomActiveMedia(r).panoramaUrl)).length;
  const spinMs = SPIN_SPEED_OPTIONS.find((s) => s.id === spinSpeed)?.msPer360 || 14000;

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
   * Core Three.js + Canvas Walkthrough Video Engine:
   * Renders a list of rooms (either 1 specific room OR all rooms in the property) with:
   * - Side-by-Side Before & After Staging Showcase (~4.4s per room)
   * - Slow-Motion 360° Inside-Room Spherical Sweep (`spinMs` = 14s or 18s per room!)
   * Uses timer-backed frame loop (`setTimeout(16)`) so recording continues smoothly even if browser tab is unfocused.
   */
  const recordRoomsWalkthrough = async (
    targetRooms: RoomPhoto[],
    includeBeforeAfter: boolean,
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
          `${progressPrefix}Building 360° inside-room view for "${room.name}" (${i + 1}/${targetRooms.length})...`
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

    // Natural 54° cinema lens FOV in 16:9 keeps ceiling lines calm & architectural during slow 360° rotation
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(outW, outH);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      aspectRatio === '16:9' ? 54 : 66,
      outW / outH,
      0.1,
      100
    );
    camera.position.set(0, 0, 0);

    const sphereGeo = new THREE.SphereGeometry(20, 80, 56);
    sphereGeo.scale(-1, 1, 1);
    const sphereMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
    scene.add(sphereMesh);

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

    const sideBySideMs = includeBeforeAfter ? 4400 : 0;
    const perRoomTotalMs = sideBySideMs + spinMs;
    const grandTotalMs = perRoomTotalMs * preparedRooms.length;

    recorder.start();

    for (let rIdx = 0; rIdx < preparedRooms.length; rIdx++) {
      const roomMeta = preparedRooms[rIdx];
      const assets = roomAssets[rIdx];
      sphereMat.map = assets.panoTex;
      sphereMat.needsUpdate = true;

      // --- PHASE 1: SIDE-BY-SIDE BEFORE & AFTER STAGING ---
      if (includeBeforeAfter) {
        setRecordingStatus(
          `${progressPrefix}Location ${rIdx + 1}/${preparedRooms.length}: "${roomMeta.name}" — Before & After Staging...`
        );
        const sbsStart = performance.now();
        await new Promise<void>((resolvePhase1) => {
          const tickPhase1 = () => {
            const elapsed = performance.now() - sbsStart;
            const p = Math.min(1, elapsed / sideBySideMs);
            const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
            const zoom = 1.01 + ease * 0.045;

            const overallDoneMs = rIdx * perRoomTotalMs + elapsed;
            setRecordingProgress(Math.min(99, Math.round((overallDoneMs / grandTotalMs) * 100)));

            ctx.fillStyle = '#090b0f';
            ctx.fillRect(0, 0, outW, outH);

            if (aspectRatio === '16:9') {
              const halfW = Math.floor(outW / 2);
              drawCoverInRect(assets.beforeImg, 0, 0, halfW - 2, outH, zoom);
              drawCoverInRect(assets.afterImg, halfW + 2, 0, outW - halfW - 2, outH, zoom);

              ctx.fillStyle = '#d4af7a';
              ctx.fillRect(halfW - 2, 0, 4, outH);

              ctx.fillStyle = 'rgba(11, 13, 16, 0.8)';
              ctx.beginPath();
              ctx.roundRect(24, 24, 184, 34, 17);
              ctx.fill();
              ctx.fillStyle = '#f4f2ed';
              ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
              ctx.fillText('BEFORE · ORIGINAL', 42, 45);

              ctx.fillStyle = '#d4af7a';
              ctx.beginPath();
              ctx.roundRect(halfW + 24, 24, 260, 34, 17);
              ctx.fill();
              ctx.fillStyle = '#0b0d10';
              ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
              const afterBadge = `AFTER · ${roomMeta.styleLabel.toUpperCase()}`.slice(0, 31);
              ctx.fillText(afterBadge, halfW + 40, 45);
            } else {
              const halfH = Math.floor(outH / 2);
              drawCoverInRect(assets.beforeImg, 0, 0, outW, halfH - 2, zoom);
              drawCoverInRect(assets.afterImg, 0, halfH + 2, outW, outH - halfH - 2, zoom);

              ctx.fillStyle = '#d4af7a';
              ctx.fillRect(0, halfH - 2, outW, 4);

              ctx.fillStyle = 'rgba(11, 13, 16, 0.8)';
              ctx.beginPath();
              ctx.roundRect(24, 24, 184, 34, 17);
              ctx.fill();
              ctx.fillStyle = '#f4f2ed';
              ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
              ctx.fillText('BEFORE · ORIGINAL', 42, 45);

              ctx.fillStyle = '#d4af7a';
              ctx.beginPath();
              ctx.roundRect(24, halfH + 24, 260, 34, 17);
              ctx.fill();
              ctx.fillStyle = '#0b0d10';
              ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
              const afterBadge = `AFTER · ${roomMeta.styleLabel.toUpperCase()}`.slice(0, 31);
              ctx.fillText(afterBadge, 40, halfH + 45);
            }

            drawBrandingOverlay(
              `BEFORE & AFTER STAGING · LOCATION ${rIdx + 1}/${preparedRooms.length}`,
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
      }

      // --- PHASE 2: SLOW-MOTION 360° INSIDE-ROOM SWEEP ---
      setRecordingStatus(
        `${progressPrefix}Location ${rIdx + 1}/${preparedRooms.length}: "${roomMeta.name}" — Slow 360° Inside Sweep...`
      );
      const roomStart = performance.now();
      await new Promise<void>((resolveRoom) => {
        const tick = () => {
          const elapsed = performance.now() - roomStart;
          const p = Math.min(1, elapsed / spinMs);

          const overallDoneMs = rIdx * perRoomTotalMs + sideBySideMs + elapsed;
          setRecordingProgress(Math.min(99, Math.round((overallDoneMs / grandTotalMs) * 100)));

          // Gentle acceleration/deceleration at ends, ultra-steady constant slow pan through the middle
          const smoothP =
            p < 0.12
              ? 0.5 * (p / 0.12) * p
              : p > 0.88
                ? 1 - 0.5 * ((1 - p) / 0.12) * (1 - p)
                : p;
          // Normalize smoothP to [0..1] using blended cosine + linear so the middle doesn't rush!
          const gentleEase = 0.72 * p + 0.28 * (0.5 - 0.5 * Math.cos(p * Math.PI));
          void smoothP;

          const yaw = -Math.PI / 2 - gentleEase * Math.PI * 2;
          const pitch = Math.sin(p * Math.PI * 2) * 0.025; // very calm horizontal level

          const lookX = Math.cos(pitch) * Math.cos(yaw);
          const lookY = Math.sin(pitch);
          const lookZ = Math.cos(pitch) * Math.sin(yaw);
          camera.lookAt(lookX, lookY, lookZ);

          renderer.render(scene, camera);
          ctx.drawImage(renderer.domElement, 0, 0, outW, outH);

          const degrees = Math.round(gentleEase * 360);
          ctx.fillStyle = 'rgba(11, 13, 16, 0.78)';
          ctx.beginPath();
          ctx.roundRect(24, 24, 275, 34, 17);
          ctx.fill();
          ctx.fillStyle = '#d4af7a';
          ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillText(
            `SLOW 360° VIEW · ${degrees}°  (LOC ${rIdx + 1}/${preparedRooms.length})`,
            40,
            45
          );

          drawBrandingOverlay(
            `360° INSIDE WALKTHROUGH · ${roomMeta.styleLabel.toUpperCase()}`,
            roomMeta.name
          );

          let fadeAlpha = 0;
          if (p < 0.06) fadeAlpha = 1 - p / 0.06;
          else if (p > 0.94) fadeAlpha = (p - 0.94) / 0.06;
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

    roomAssets.forEach((a) => a.panoTex.dispose());
    sphereGeo.dispose();
    sphereMat.dispose();
    renderer.dispose();

    return videoBlobUrl;
  };

  /**
   * Record Single Location Video (Before & After Staging + Slow 360° View)
   */
  const handleRecordSingleLocationVideo = async (roomToRecord: RoomPhoto = activeRoom) => {
    setErrorMsg(null);
    setIsRecording(true);
    setRecordingProgress(0);
    setPlayerTab('location');
    if (roomToRecord.id !== activeRoom.id) {
      onSelectRoom(roomToRecord.id);
    }

    try {
      const media = getRoomActiveMedia(roomToRecord);
      const url = await recordRoomsWalkthrough([roomToRecord], true, '');
      const newVid: VideoMockup = {
        id: `loc360-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        variantId: media.styleLabel,
        title: `Before/After + Slow 360° · ${roomToRecord.name}`,
        motionPresetId: 'inside-360',
        videoUrl: url,
        source: 'instant-3d-reel',
        aspectRatio,
      };
      onAddRoomVideo(roomToRecord.id, newVid);
      setSelectedRoomVideoId(newVid.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record location video.');
    } finally {
      setIsRecording(false);
      setRecordingStatus('');
      setRecordingProgress(0);
    }
  };

  /**
   * Record Combined All-Locations Master Tour (All Rooms + Slow-Motion 360° View)
   */
  const handleRecordCombinedAllRoomsTour = async () => {
    setErrorMsg(null);
    setIsRecording(true);
    setRecordingProgress(0);
    setPlayerTab('combined');

    try {
      const url = await recordRoomsWalkthrough(
        allRooms,
        includeBeforeAfterInCombined,
        '[Combined Tour] '
      );
      const newVid: VideoMockup = {
        id: `combined360-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        variantId: `${allRooms.length} Locations`,
        title: `Combined All ${allRooms.length} Rooms · ${
          includeBeforeAfterInCombined ? 'Before/After + Slow 360°' : 'Slow 360° Tour'
        }`,
        motionPresetId: 'inside-360',
        videoUrl: url,
        source: 'instant-3d-reel',
        aspectRatio,
      };
      onAddCombinedVideo(newVid);
      setSelectedCombinedVideoId(newVid.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record combined tour.');
    } finally {
      setIsRecording(false);
      setRecordingStatus('');
      setRecordingProgress(0);
    }
  };

  /**
   * Batch-build Every Individual Location Video + Combined All-Locations Master Tour in 1 click!
   */
  const handleBuildAllLocationsAndCombined = async () => {
    setErrorMsg(null);
    setIsRecording(true);
    setRecordingProgress(0);

    try {
      for (let i = 0; i < allRooms.length; i++) {
        const rm = allRooms[i];
        const media = getRoomActiveMedia(rm);
        const url = await recordRoomsWalkthrough(
          [rm],
          true,
          `[Room ${i + 1}/${allRooms.length}] `
        );
        const roomVid: VideoMockup = {
          id: `loc360-${Date.now()}-${i}`,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          variantId: media.styleLabel,
          title: `Before/After + Slow 360° · ${rm.name}`,
          motionPresetId: 'inside-360',
          videoUrl: url,
          source: 'instant-3d-reel',
          aspectRatio,
        };
        onAddRoomVideo(rm.id, roomVid);
      }

      // Now build the Combined All-Locations Tour
      setPlayerTab('combined');
      const combinedUrl = await recordRoomsWalkthrough(
        allRooms,
        includeBeforeAfterInCombined,
        `[Final Combined Tour] `
      );
      const combVid: VideoMockup = {
        id: `combined360-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        variantId: `${allRooms.length} Locations`,
        title: `Combined All ${allRooms.length} Rooms · ${
          includeBeforeAfterInCombined ? 'Before/After + Slow 360°' : 'Slow 360° Tour'
        }`,
        motionPresetId: 'inside-360',
        videoUrl: combinedUrl,
        source: 'instant-3d-reel',
        aspectRatio,
      };
      onAddCombinedVideo(combVid);
      setSelectedCombinedVideoId(combVid.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Batch walkthrough recording failed.');
    } finally {
      setIsRecording(false);
      setRecordingStatus('');
      setRecordingProgress(0);
    }
  };

  /**
   * Optional Cloud Google Veo AI Video Generation
   */
  const handleGenerateVeoVideo = async () => {
    setErrorMsg(null);
    setIsVeoGenerating(true);
    setPlayerTab('location');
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
              Per-location Before/After + Slow 360° &amp; Combined Property Tour
            </p>
          </div>
        </div>

        {/* 360° Scroll Speed Control */}
        <div>
          <label className="text-xs font-medium text-neutral-300 mb-1.5 flex items-center gap-1.5">
            <Gauge className="h-3.5 w-3.5 text-[#d4af7a]" />
            360° Inside-Room Scroll Speed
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

        {/* Per-Location Checklist (360° Ready + Quick Per-Location Video Record/Play) */}
        <div className="rounded-xl border border-white/8 bg-[#0b0d10]/80 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#d4af7a]" />
              Property Locations ({roomsWith360Count}/{allRooms.length} 360° Ready)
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
                Build All 360°
              </button>
            )}
          </div>

          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {allRooms.map((room) => {
              const media = getRoomActiveMedia(room);
              const isGenThis = generatingPanoRoomId === room.id;
              const hasRoomVid = room.videos.length > 0;
              return (
                <div
                  key={room.id}
                  onClick={() => {
                    onSelectRoom(room.id);
                    setPlayerTab('location');
                  }}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 cursor-pointer transition ${
                    room.id === activeRoom.id && playerTab === 'location'
                      ? 'border-[#d4af7a]/50 bg-[#1a1f2b]'
                      : 'border-white/6 bg-[#141820]/80 hover:border-white/20'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-neutral-200 truncate">
                      {room.name}
                    </div>
                    <div className="text-[10px] text-neutral-500 truncate">
                      {media.styleLabel} · {hasRoomVid ? `${room.videos.length} video` : 'no video yet'}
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
                        className="inline-flex items-center gap-1 rounded-md border border-[#d4af7a]/35 bg-[#d4af7a]/10 px-2 py-0.5 text-[10px] font-medium text-[#e6c896] hover:bg-[#d4af7a]/20 disabled:opacity-50"
                      >
                        {isGenThis ? <Loader2 className="h-3 w-3 animate-spin" /> : '360°'}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRecordSingleLocationVideo(room);
                      }}
                      title="Record Before/After + Slow 360° Video for this location"
                      className="inline-flex items-center gap-1 rounded-md bg-white/8 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-[#d4af7a] hover:text-[#0b0d10] disabled:opacity-45 transition"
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
              checked={includeBeforeAfterInCombined}
              onChange={(e) => setIncludeBeforeAfterInCombined(e.target.checked)}
              className="accent-[#d4af7a] rounded"
            />
            Include Before &amp; After split before each room&apos;s 360° in Combined Tour
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoEnsure360}
              onChange={(e) => setAutoEnsure360(e.target.checked)}
              className="accent-[#d4af7a] rounded"
            />
            Auto-generate missing Gemini 360° views before recording
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeWatermark}
              onChange={(e) => setIncludeWatermark(e.target.checked)}
              className="accent-[#d4af7a] rounded"
            />
            Include property &amp; location title overlay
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
          {/* 1. Per-Location Video: Before/After + Slow 360° */}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleRecordSingleLocationVideo(activeRoom)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af7a] via-[#e5c799] to-[#c99e63] px-4 py-2.5 text-xs font-semibold text-[#0b0d10] shadow-lg hover:brightness-105 disabled:opacity-55 transition cursor-pointer"
          >
            <Compass className="h-4 w-4" />
            Record This Location: Before/After + Slow 360° ({activeRoom.name})
          </button>

          {/* 2. Combined All-Locations Master Tour (Slow-Motion 360°) */}
          <button
            type="button"
            disabled={isBusy}
            onClick={handleRecordCombinedAllRoomsTour}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#d4af7a]/55 bg-[#d4af7a]/15 px-4 py-2.5 text-xs font-semibold text-[#eed4aa] hover:bg-[#d4af7a]/25 disabled:opacity-55 transition cursor-pointer"
          >
            <Building2 className="h-4 w-4 text-[#d4af7a]" />
            Record Combined View: All {allRooms.length} Locations (Slow 360°)
          </button>

          {/* 3. Secondary row: Build All Individual + Combined OR Veo AI */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleBuildAllLocationsAndCombined}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-2.5 py-2 text-[11px] font-medium text-neutral-200 hover:border-[#d4af7a]/45 hover:text-white disabled:opacity-50 transition cursor-pointer"
            >
              <Film className="h-3.5 w-3.5 text-[#d4af7a]" />
              Build All + Combined
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={handleGenerateVeoVideo}
              title={
                VIDEO_MOTION_PRESETS.find((p) => p.id === motionPresetId)?.name || 'Google Veo AI'
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-2.5 py-2 text-[11px] font-medium text-neutral-200 hover:border-[#d4af7a]/45 hover:text-white disabled:opacity-50 transition cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#d4af7a]" />
              Google Veo AI Clip
            </button>
          </div>
          {/* Hidden/compact Veo prompt customizer only if needed */}
          <div className="hidden">
            <input
              value={customMotion}
              onChange={(e) => setCustomMotion(e.target.value)}
            />
            <select
              value={motionPresetId}
              onChange={(e) => setMotionPresetId(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Right Video Player & Location / Combined Tabs (7 cols) */}
      <div className="lg:col-span-7 flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#12151b] p-4">
        {/* Top Switcher: Individual Location Video vs Combined All-Locations Tour */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#0b0d10] p-1">
            <button
              type="button"
              onClick={() => setPlayerTab('location')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                playerTab === 'location'
                  ? 'bg-[#d4af7a] text-[#0b0d10]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              Location Video: {activeRoom.name} ({activeRoom.videos.length})
            </button>
            <button
              type="button"
              onClick={() => setPlayerTab('combined')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                playerTab === 'combined'
                  ? 'bg-[#d4af7a] text-[#0b0d10]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Combined All-Locations View ({combinedVideos.length})
            </button>
          </div>

          {displayedVideo && (
            <a
              href={displayedVideo.videoUrl}
              download={`${
                playerTab === 'combined'
                  ? `${propertyTitle.toLowerCase().replace(/\s+/g, '-')}-combined-360-tour`
                  : `${activeRoom.name.toLowerCase().replace(/\s+/g, '-')}-before-after-360`
              }.${displayedVideo.source === 'veo-ai' ? 'mp4' : 'webm'}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:border-[#d4af7a] hover:bg-[#d4af7a]/15 transition"
            >
              <Download className="h-3.5 w-3.5 text-[#d4af7a]" />
              Download {playerTab === 'combined' ? 'Combined Tour' : 'Location Video'}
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
                  : 'Rendering Slow-Motion 360° Walkthrough'}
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
                  {playerTab === 'combined' ? (
                    <Building2 className="h-8 w-8 text-[#d4af7a]" />
                  ) : (
                    <Video className="h-8 w-8 text-[#d4af7a]" />
                  )}
                </div>
              </div>
              {playerTab === 'combined' ? (
                <>
                  <p className="text-sm font-medium text-neutral-200">
                    No Combined Property Walkthrough recorded yet
                  </p>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Click <strong>Record Combined View: All {allRooms.length} Locations</strong> to
                    stitch every room&apos;s Before/After + slow-motion 360° sweep into one master
                    property tour.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-neutral-200">
                    Ready to record{' '}
                    <span className="text-[#e6c896]">{activeRoom.name}</span>
                  </p>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Click <strong>Record This Location: Before/After + Slow 360°</strong> to generate
                    this room&apos;s Before &amp; After staging + slow-motion 360° inside video.
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {/* Clip History Strip for the Active Tab */}
        {playerTab === 'location' && activeRoom.videos.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-neutral-400">
              {activeRoom.name} Clips ({activeRoom.videos.length})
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

        {playerTab === 'combined' && combinedVideos.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-neutral-400">
              Combined All-Locations Master Tours ({combinedVideos.length})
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
