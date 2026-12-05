'use client';

import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Clapperboard,
  Compass,
  Download,
  FileSpreadsheet,
  Film,
  Gauge,
  Loader2,
  MapPin,
  Monitor,
  Play,
  Smartphone,
  Sparkles,
  Trees,
  Video,
} from 'lucide-react';
import {
  getWalkthroughPriority,
  PROPERTY_SECTORS,
  PROPERTY_SUBTYPES,
  VIDEO_MOTION_PRESETS,
} from '@/lib/styles-catalog';
import { ensureImageDataUrl } from '@/lib/image-utils';
import { buildSquarishRoomBoxMesh } from '@/lib/squarish-room-360';
import {
  FacilityPhoto,
  PropertyListing,
  RoomPhoto,
  VideoMockup,
} from '@/types/staging';

interface VideoMockupStudioProps {
  listing: PropertyListing;
  activeRoom: RoomPhoto;
  allRooms: RoomPhoto[];
  facilities: FacilityPhoto[];
  combinedVideos: VideoMockup[];
  originalImageUrl: string;
  stagedImageUrl: string;
  styleLabel: string;
  propertyTitle: string;
  onSelectRoom: (roomId: string) => void;
  onToggleRoomInTour: (roomId: string, include: boolean) => void;
  onReorderRoom: (roomId: string, direction: 'up' | 'down') => void;
  onAutoSortRoomsForTour: () => void;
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

function getRoomActiveMedia(room: RoomPhoto) {
  const realStagedVariants = room.variants.filter((v) => v.stylePresetId !== 'original');
  const activeVar =
    realStagedVariants.find((v) => v.id === room.activeVariantId) ||
    realStagedVariants[0] ||
    null;

  return {
    imageUrl: activeVar?.imageUrl || room.originalImageUrl,
    panoramaUrl: activeVar?.panoramaUrl || room.unstagedPanoramaUrl || null,
    styleLabel: activeVar?.styleLabel || 'Original Space',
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
  listing,
  activeRoom,
  allRooms,
  facilities,
  combinedVideos,
  originalImageUrl,
  stagedImageUrl,
  styleLabel,
  propertyTitle,
  onSelectRoom,
  onToggleRoomInTour,
  onReorderRoom,
  onAutoSortRoomsForTour,
  onAddRoomVideo,
  onAddCombinedVideo,
  onGenerateRoomPanorama,
  apiKey,
  onOpenApiKeyModal,
}: VideoMockupStudioProps) {
  const [tourScope, setTourScope] = useState<'single-room' | 'all-rooms'>('single-room');
  const [spinSpeed, setSpinSpeed] = useState<SpinSpeedPreset>('calm-3d');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [includeFloorPlanSlide, setIncludeFloorPlanSlide] = useState(true);
  const [includeFacilitiesFinale, setIncludeFacilitiesFinale] = useState(true);
  const [includeWatermark, setIncludeWatermark] = useState(true);
  const [autoEnsure360, setAutoEnsure360] = useState(false);

  const [isVeoGenerating, setIsVeoGenerating] = useState(false);
  const [veoStatusText, setVeoStatusText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState('');
  const [recordingProgress, setRecordingProgress] = useState(0);
  const [generatingPanoRoomId, setGeneratingPanoRoomId] = useState<string | null>(null);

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
  const speedConfig =
    SPIN_SPEED_OPTIONS.find((s) => s.id === spinSpeed) || SPIN_SPEED_OPTIONS[0];

  // Rooms that actually have uploaded photos
  const roomsWithPhotos = allRooms.filter((r) => Boolean(r.originalImageUrl));
  const checkedTourRooms = roomsWithPhotos.filter((r) => r.includeInTour !== false);

  const sectorLabel =
    PROPERTY_SECTORS.find((s) => s.id === listing.sector)?.label || listing.sector;
  const subTypeLabel =
    PROPERTY_SUBTYPES[listing.sector]?.find((st) => st.id === listing.subType)?.label ||
    listing.subType;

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

  /**
   * Complete Master Video Walkthrough Compiler:
   * 1. Floor Plan Intro Slide (if `showFloorPlan` && `listing.floorPlanImageUrl`)
   * 2. Each Selected Room:
   *    - Before & After Staging Side-by-Side (4.6s)
   *    - Calm Slow Squarish 360° Inside-Room View (24s / 32s / 14s)
   * 3. Property Facilities & Exterior Finale (if `showFacilities` && `facilities.length > 0`)
   */
  const recordWalkthroughSequence = async (opts: {
    targetRooms: RoomPhoto[];
    showFloorPlan: boolean;
    showFacilities: boolean;
    progressPrefix: string;
  }): Promise<string> => {
    const { targetRooms, showFloorPlan, showFacilities, progressPrefix } = opts;

    const validRooms = targetRooms.filter((r) => Boolean(r.originalImageUrl));
    if (validRooms.length === 0) {
      throw new Error('Please upload at least one room photo to record a walkthrough.');
    }

    const preparedRooms: Array<{
      id: string;
      name: string;
      styleLabel: string;
      originalImageUrl: string;
      imageUrl: string;
      panoramaUrl: string | null;
    }> = [];

    for (let i = 0; i < validRooms.length; i++) {
      const room = validRooms[i];
      const media = getRoomActiveMedia(room);
      let panoUrl = media.panoramaUrl;

      if (!panoUrl && autoEnsure360) {
        setRecordingStatus(
          `${progressPrefix}Generating AI rear wall for "${room.name}" (${i + 1}/${validRooms.length})...`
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

    // Preload Floor Plan (optional)
    const floorPlanImg =
      showFloorPlan && listing.floorPlanImageUrl
        ? await loadImage(listing.floorPlanImageUrl).catch(() => null)
        : null;

    // Preload Squarish 3D Room Scenes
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

    // Preload Facility Images (optional)
    const loadedFacilities: Array<{ name: string; img: HTMLImageElement }> = [];
    if (showFacilities && facilities.length > 0) {
      for (const fac of facilities) {
        const fImg = await loadImage(fac.imageUrl).catch(() => null);
        if (fImg) loadedFacilities.push({ name: fac.name, img: fImg });
      }
    }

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

    const drawContainInRect = (
      img: HTMLImageElement,
      rx: number,
      ry: number,
      rw: number,
      rh: number,
      zoom: number
    ) => {
      const imgRatio = img.width / img.height;
      const rectRatio = rw / rh;
      let dw = rw;
      let dh = rh;
      if (imgRatio > rectRatio) {
        dw = rw * zoom;
        dh = dw / imgRatio;
      } else {
        dh = rh * zoom;
        dw = dh * imgRatio;
      }
      const dx = rx + (rw - dw) / 2;
      const dy = ry + (rh - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    };

    const drawBrandingOverlay = (subtitle: string, mainTitle: string) => {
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
      ctx.fillText(mainTitle, 32, outH - 26);
    };

    const floorPlanMs = floorPlanImg ? 4200 : 0;
    const sideBySideMs = 4600;
    const spinMs = speedConfig.msPerRoom360;
    const perRoomTotalMs = sideBySideMs + spinMs;
    const facilityEachMs = 3800;
    const facilitiesTotalMs = loadedFacilities.length * facilityEachMs;
    const grandTotalMs =
      floorPlanMs + perRoomTotalMs * preparedRooms.length + facilitiesTotalMs;

    let cumulativeMs = 0;
    recorder.start();

    // ── SECTION 1: FLOOR PLAN INTRO SLIDE (IF PRESENT) ──
    if (floorPlanImg) {
      setRecordingStatus(`${progressPrefix}Intro: Property Floor Plan & Layout...`);
      const fpStart = performance.now();
      await new Promise<void>((resolveFp) => {
        const tickFp = () => {
          const elapsed = performance.now() - fpStart;
          const p = Math.min(1, elapsed / floorPlanMs);
          const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);

          setRecordingProgress(
            Math.min(99, Math.round(((cumulativeMs + elapsed) / grandTotalMs) * 100))
          );

          ctx.fillStyle = '#0d1016';
          ctx.fillRect(0, 0, outW, outH);

          // Crisp architectural white card framing the floor plan
          const padX = aspectRatio === '16:9' ? 110 : 40;
          const padTop = 82;
          const padBottom = 140;
          const cardW = outW - padX * 2;
          const cardH = outH - padTop - padBottom;

          ctx.fillStyle = '#f8f7f4';
          ctx.beginPath();
          ctx.roundRect(padX, padTop, cardW, cardH, 16);
          ctx.fill();

          drawContainInRect(
            floorPlanImg,
            padX + 24,
            padTop + 20,
            cardW - 48,
            cardH - 40,
            0.96 + ease * 0.04
          );

          // Top badge: Sector + Sub-Type + Counts
          ctx.fillStyle = '#d4af7a';
          ctx.beginPath();
          ctx.roundRect(32, 24, 340, 36, 18);
          ctx.fill();
          ctx.fillStyle = '#0b0d10';
          ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillText(
            `FLOOR PLAN · ${sectorLabel.toUpperCase()} (${subTypeLabel.split(' ')[0].toUpperCase()})`,
            50,
            46
          );

          drawBrandingOverlay(
            `${listing.roomCount} ${
              listing.sector === 'residential' ? 'ROOMS' : 'ZONES'
            } · ${listing.toiletCount} TOILETS · ${listing.specs.toUpperCase()}`,
            propertyTitle
          );

          let fadeAlpha = 0;
          if (p < 0.12) fadeAlpha = 1 - p / 0.12;
          else if (p > 0.88) fadeAlpha = (p - 0.88) / 0.12;
          if (fadeAlpha > 0) {
            ctx.fillStyle = `rgba(9, 11, 15, ${fadeAlpha})`;
            ctx.fillRect(0, 0, outW, outH);
          }

          if (p < 1) setTimeout(tickFp, 16);
          else resolveFp();
        };
        tickFp();
      });
      cumulativeMs += floorPlanMs;
    }

    // ── SECTION 2: EACH ROOM (BEFORE & AFTER STAGING + SLOW SQUARISH 360° VIEW) ──
    for (let rIdx = 0; rIdx < preparedRooms.length; rIdx++) {
      const roomMeta = preparedRooms[rIdx];
      const rScene = roomScenes[rIdx];

      // Phase 2A: Side-by-Side Before & After Staging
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

          setRecordingProgress(
            Math.min(99, Math.round(((cumulativeMs + elapsed) / grandTotalMs) * 100))
          );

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
            `BEFORE & AFTER STAGING · SPACE ${rIdx + 1}/${preparedRooms.length}`,
            `${propertyTitle} — ${roomMeta.name}`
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
      cumulativeMs += sideBySideMs;

      // Phase 2B: Calm Slow Squarish 360° Inside-Room View
      setRecordingStatus(
        `${progressPrefix}${roomMeta.name} (${rIdx + 1}/${preparedRooms.length}) — Slow 360° Inside Room...`
      );
      const roomStart = performance.now();
      await new Promise<void>((resolveRoom) => {
        const tick = () => {
          const elapsed = performance.now() - roomStart;
          const p = Math.min(1, elapsed / spinMs);

          setRecordingProgress(
            Math.min(99, Math.round(((cumulativeMs + elapsed) / grandTotalMs) * 100))
          );

          const gentleProgress = 0.82 * p + 0.18 * (0.5 - 0.5 * Math.cos(p * Math.PI));

          let yaw: number;
          if (speedConfig.id === 'gentle-pan') {
            const halfSweep = speedConfig.sweepRadians / 2;
            yaw = -Math.PI / 2 + halfSweep - gentleProgress * speedConfig.sweepRadians;
          } else {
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
            `${propertyTitle} — ${roomMeta.name}`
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
      cumulativeMs += spinMs;
    }

    // ── SECTION 3: FACILITIES & EXTERIOR FINALE (IF ANY) ──
    for (let fIdx = 0; fIdx < loadedFacilities.length; fIdx++) {
      const fac = loadedFacilities[fIdx];
      setRecordingStatus(
        `${progressPrefix}Facilities (${fIdx + 1}/${loadedFacilities.length}): ${fac.name}...`
      );
      const facStart = performance.now();
      await new Promise<void>((resolveFac) => {
        const tickFac = () => {
          const elapsed = performance.now() - facStart;
          const p = Math.min(1, elapsed / facilityEachMs);
          const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
          const zoom = 1.02 + ease * 0.06;

          setRecordingProgress(
            Math.min(99, Math.round(((cumulativeMs + elapsed) / grandTotalMs) * 100))
          );

          ctx.fillStyle = '#090b0f';
          ctx.fillRect(0, 0, outW, outH);

          drawCoverInRect(fac.img, 0, 0, outW, outH, zoom);

          ctx.fillStyle = '#d4af7a';
          ctx.beginPath();
          ctx.roundRect(24, 24, 285, 34, 17);
          ctx.fill();
          ctx.fillStyle = '#0b0d10';
          ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillText(
            `FACILITIES & AMENITIES (${fIdx + 1}/${loadedFacilities.length})`,
            42,
            45
          );

          drawBrandingOverlay(
            `${sectorLabel.toUpperCase()} FACILITIES & EXTERIOR`,
            `${propertyTitle} — ${fac.name}`
          );

          let fadeAlpha = 0;
          if (p < 0.1) fadeAlpha = 1 - p / 0.1;
          else if (p > 0.9) fadeAlpha = (p - 0.9) / 0.1;
          if (fadeAlpha > 0) {
            ctx.fillStyle = `rgba(9, 11, 15, ${fadeAlpha})`;
            ctx.fillRect(0, 0, outW, outH);
          }

          if (p < 1) setTimeout(tickFac, 16);
          else resolveFac();
        };
        tickFac();
      });
      cumulativeMs += facilityEachMs;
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
      const url = await recordWalkthroughSequence({
        targetRooms: [roomToRecord],
        showFloorPlan: false,
        showFacilities: false,
        progressPrefix: '',
      });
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
   * Record Master Compilation ("All Rooms 360°": Floor Plan -> Checked Rooms -> Facilities)
   */
  const handleRecordAllRooms = async () => {
    if (checkedTourRooms.length === 0) {
      setErrorMsg('Tick at least one room with an uploaded photo to compile All Rooms 360°.');
      return;
    }
    setErrorMsg(null);
    setIsRecording(true);
    setRecordingProgress(0);
    setTourScope('all-rooms');

    try {
      const url = await recordWalkthroughSequence({
        targetRooms: checkedTourRooms,
        showFloorPlan: includeFloorPlanSlide && Boolean(listing.floorPlanImageUrl),
        showFacilities: includeFacilitiesFinale && facilities.length > 0,
        progressPrefix: '[All Rooms 360°] ',
      });
      const parts: string[] = [];
      if (includeFloorPlanSlide && listing.floorPlanImageUrl) parts.push('Floor Plan');
      parts.push(`${checkedTourRooms.length} Spaces`);
      if (includeFacilitiesFinale && facilities.length > 0) parts.push('Facilities');

      const newVid: VideoMockup = {
        id: `combined360-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        variantId: 'All Rooms 360°',
        title: `All Rooms 360° (${parts.join(' + ')})`,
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
          motionPresetId: 'inside-360',
          customMotionPrompt: '',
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
              VIDEO_MOTION_PRESETS[0]?.name || 'Veo Walkthrough';
            const newVid: VideoMockup = {
              id: `vid-${Date.now()}`,
              createdAt: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
              variantId: styleLabel,
              title: `Veo AI · ${presetName}`,
              motionPresetId: 'inside-360',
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

  const isBusy = isVeoGenerating || isRecording || generatingPanoRoomId !== null;
  // Silence unused import lint check if getWalkthroughPriority is only referenced by parent
  void getWalkthroughPriority;

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left Video Director Controls (5 cols) */}
      <div className="lg:col-span-5 flex flex-col gap-3.5 rounded-2xl border border-white/10 bg-[#12151b] p-4 overflow-y-auto">
        <div className="flex items-center gap-2.5 border-b border-white/8 pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#d4af7a]/15 text-[#d4af7a]">
            <Clapperboard className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">360° & Video Walkthrough Compiler</h3>
            <p className="text-[11px] text-neutral-400">
              Floor Plan → Each Space Before/After + Slow 360° → Facilities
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

        {/* COMPILATION SEQUENCE BUILDER */}
        <div className="rounded-xl border border-white/8 bg-[#0b0d10]/80 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#d4af7a]" />
              {tourScope === 'all-rooms'
                ? `Compilation Sequence (${checkedTourRooms.length}/${roomsWithPhotos.length} spaces)`
                : `Spaces & Toilets (${roomsWithPhotos.length} uploaded)`}
            </span>
            {tourScope === 'all-rooms' && (
              <button
                type="button"
                onClick={onAutoSortRoomsForTour}
                title="Auto-sort in natural Entrance → Living → Kitchen → Bedrooms → Toilets order"
                className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-2 py-1 text-[10px] font-medium text-neutral-200 hover:bg-[#d4af7a]/20 hover:text-[#eed4aa] transition"
              >
                <ArrowUpDown className="h-3 w-3" />
                Auto-Order
              </button>
            )}
          </div>

          {/* Step 1 in All Rooms: Floor Plan Intro */}
          {tourScope === 'all-rooms' && (
            <label
              className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] ${
                listing.floorPlanImageUrl
                  ? 'border-[#d4af7a]/30 bg-[#141820] text-neutral-200 cursor-pointer'
                  : 'border-white/5 bg-[#11141b]/50 text-neutral-500'
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!listing.floorPlanImageUrl}
                  checked={Boolean(listing.floorPlanImageUrl && includeFloorPlanSlide)}
                  onChange={(e) => setIncludeFloorPlanSlide(e.target.checked)}
                  className="accent-[#d4af7a]"
                />
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#d4af7a]" />
                <span>1. Floor Plan Intro Card</span>
              </span>
              <span className="text-[10px] text-neutral-400">
                {listing.floorPlanImageUrl ? 'Ready' : 'Not uploaded'}
              </span>
            </label>
          )}

          {/* Step 2: Ordered Rooms & Toilets List */}
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
            {allRooms.map((room, idx) => {
              const hasPhoto = Boolean(room.originalImageUrl);
              const media = getRoomActiveMedia(room);
              const isGenThis = generatingPanoRoomId === room.id;
              const included = hasPhoto && room.includeInTour !== false;

              return (
                <div
                  key={room.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 transition ${
                    !hasPhoto
                      ? 'border-dashed border-white/8 opacity-50'
                      : room.id === activeRoom.id && tourScope === 'single-room'
                        ? 'border-[#d4af7a]/50 bg-[#1a1f2b]'
                        : 'border-white/6 bg-[#141820]/80'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {tourScope === 'all-rooms' && (
                      <input
                        type="checkbox"
                        disabled={!hasPhoto}
                        checked={included}
                        onChange={(e) => onToggleRoomInTour(room.id, e.target.checked)}
                        className="accent-[#d4af7a] shrink-0"
                      />
                    )}
                    <div
                      onClick={() => {
                        if (hasPhoto) onSelectRoom(room.id);
                      }}
                      className="min-w-0 cursor-pointer"
                    >
                      <div className="text-[11px] font-medium text-neutral-200 truncate">
                        {room.name}
                      </div>
                      <div className="text-[10px] text-neutral-400 truncate">
                        {!hasPhoto
                          ? 'No photo uploaded yet'
                          : media.isStaged
                            ? `Before/After (${media.styleLabel}) + 360°`
                            : 'Original + 360°'}
                      </div>
                    </div>
                  </div>

                  {hasPhoto && (
                    <div className="flex items-center gap-1 shrink-0">
                      {tourScope === 'all-rooms' ? (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onReorderRoom(room.id, 'up')}
                            className="rounded p-0.5 text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                            title="Move earlier in video"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === allRooms.length - 1}
                            onClick={() => onReorderRoom(room.id, 'down')}
                            className="rounded p-0.5 text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                            title="Move later in video"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </>
                      ) : (
                        <>
                          {media.panoramaUrl ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-medium text-emerald-300">
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              Rear AI
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSingleRoom360(room.id)}
                              className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] text-neutral-300 hover:text-white"
                            >
                              {isGenThis ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : '+ Rear'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRecordCurrentRoom(room)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#d4af7a]/20 px-2 py-0.5 text-[10px] font-semibold text-[#eed4aa] hover:bg-[#d4af7a] hover:text-[#0b0d10]"
                          >
                            <Play className="h-2.5 w-2.5" />
                            Record
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Step 3 in All Rooms: Facilities Finale */}
          {tourScope === 'all-rooms' && (
            <label
              className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] ${
                facilities.length > 0
                  ? 'border-[#d4af7a]/30 bg-[#141820] text-neutral-200 cursor-pointer'
                  : 'border-white/5 bg-[#11141b]/50 text-neutral-500'
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={facilities.length === 0}
                  checked={facilities.length > 0 && includeFacilitiesFinale}
                  onChange={(e) => setIncludeFacilitiesFinale(e.target.checked)}
                  className="accent-[#d4af7a]"
                />
                <Trees className="h-3.5 w-3.5 text-[#d4af7a]" />
                <span>3. Facilities &amp; Exterior Finale</span>
              </span>
              <span className="text-[10px] text-neutral-400">
                {facilities.length > 0 ? `${facilities.length} uploaded` : 'None uploaded'}
              </span>
            </label>
          )}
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

        <div className="space-y-1">
          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoEnsure360}
              onChange={(e) => setAutoEnsure360(e.target.checked)}
              className="accent-[#d4af7a] rounded"
            />
            Also generate Gemini AI rear entry wall before recording (optional)
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeWatermark}
              onChange={(e) => setIncludeWatermark(e.target.checked)}
              className="accent-[#d4af7a] rounded"
            />
            Include property &amp; space title overlay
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
              disabled={isBusy || !activeRoom.originalImageUrl}
              onClick={() => handleRecordCurrentRoom(activeRoom)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af7a] via-[#e5c799] to-[#c99e63] px-4 py-3 text-xs font-semibold text-[#0b0d10] shadow-lg hover:brightness-105 disabled:opacity-55 transition cursor-pointer"
            >
              <Compass className="h-4 w-4" />
              Record Current Room 360° ({activeRoom.name})
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy || checkedTourRooms.length === 0}
              onClick={handleRecordAllRooms}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af7a] via-[#e5c799] to-[#c99e63] px-4 py-3 text-xs font-semibold text-[#0b0d10] shadow-lg hover:brightness-105 disabled:opacity-55 transition cursor-pointer"
            >
              <Building2 className="h-4 w-4" />
              Compile All Rooms 360° Walkthrough
            </button>
          )}

          <button
            type="button"
            disabled={isBusy || !activeRoom.originalImageUrl}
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
                  : 'Compiling Property Walkthrough Video'}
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
              {sourceImageForVideo ? (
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
              ) : null}
              {tourScope === 'all-rooms' ? (
                <>
                  <p className="text-sm font-medium text-neutral-200">
                    Ready to compile <strong>All Rooms 360°</strong>
                  </p>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Compiles:{' '}
                    {listing.floorPlanImageUrl && includeFloorPlanSlide ? (
                      <strong>Floor Plan → </strong>
                    ) : null}
                    <strong>{checkedTourRooms.length} Checked Spaces</strong> (Before/After + Slow
                    360°)
                    {facilities.length > 0 && includeFacilitiesFinale ? (
                      <strong> → {facilities.length} Facilities</strong>
                    ) : null}
                    .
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
                    squarish 360° inside-room tour matching 2. 3D Room View.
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
