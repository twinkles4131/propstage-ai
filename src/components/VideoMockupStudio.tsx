'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  Camera,
  Captions,
  CheckCircle2,
  Clapperboard,
  Compass,
  Download,
  FileSpreadsheet,
  Film,
  Gauge,
  Layers,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Monitor,
  Music,
  Pause,
  Play,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  Trees,
  Upload,
  UserCircle2,
  Video,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  PROPERTY_SECTORS,
  PROPERTY_SUBTYPES,
  VIDEO_MOTION_PRESETS,
} from '@/lib/styles-catalog';
import { ensureImageDataUrl } from '@/lib/image-utils';
import { AMBIENT_MUSIC_OPTIONS, startAmbientMusicBed } from '@/lib/ambient-music';
import {
  drawCoverInRect as drawCoverMediaInRect,
  drawCurtainWipeFrame,
  drawSideBySideFrame,
} from '@/lib/video-reveals';
import {
  buildFreeTemplateScript,
  DEFAULT_AVATARS,
  drawSubtitleCaption,
  drawTalkingAvatarOverlay,
  extractSpeechEnvelope,
  prepareStandingCutoutCanvas,
} from '@/lib/talking-avatar';
import {
  CTA_HEADLINE_PRESETS,
  drawAgentCtaEndCard,
  drawKaraokeCaptions,
  drawPollOverlay,
  drawSpecCalloutPills,
  drawViralHookOverlay,
  POLL_PROMPT_PRESETS,
  VIRAL_HOOK_PRESETS,
} from '@/lib/reels-overlays';
import {
  AmbientMusicPreset,
  AvatarFrameStyle,
  AvatarOption,
  AvatarPosition,
  CaptionStyle,
  CustomVoiceTrack,
  FacilityPhoto,
  NarrationSource,
  NarrationTone,
  PropertyListing,
  RawVideoStop,
  ReelsCreativeConfig,
  RoomPhoto,
  SuggestedScript,
  VideoCameraAngle,
  VideoMockup,
  VideoRevealStyle,
  VoiceGender,
  VoiceOption,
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
  onChangeAddress: (address: string) => void;
  onSelectRoom: (roomId: string) => void;
  onToggleRoomInTour: (roomId: string, include: boolean) => void;
  onToggleFacilityInTour: (facId: string, include: boolean) => void;
  onReorderRoom: (roomId: string, direction: 'up' | 'down') => void;
  onAutoSortRoomsForTour: () => void;
  onAddRoomVideo: (roomId: string, video: VideoMockup) => void;
  onAddCombinedVideo: (video: VideoMockup) => void;
  onSetRawWalkthroughVideo: (videoUrl?: string, fileName?: string) => void;
  onUpdateRawVideoStops: (stops: RawVideoStop[]) => void;
  onStageCapturedVideoFrame: (stopId: string, label: string, frameDataUrl: string) => void;
  apiKey: string;
  onOpenApiKeyModal: () => void;
}

type SpinSpeedPreset = 'calm-3d' | 'ultra-slow' | 'gentle-pan';

const SPIN_SPEED_OPTIONS: {
  id: SpinSpeedPreset;
  label: string;
  msPerRoomShowcase: number;
  desc: string;
}[] = [
  {
    id: 'calm-3d',
    label: 'Calm Slow (14s)',
    msPerRoomShowcase: 14000,
    desc: 'Calm architectural showcase pace matching 2. 3D Room View',
  },
  {
    id: 'ultra-slow',
    label: 'Ultra-Slow (20s)',
    msPerRoomShowcase: 20000,
    desc: 'Unhurried luxury showroom pace',
  },
  {
    id: 'gentle-pan',
    label: 'Crisp Social (9s)',
    msPerRoomShowcase: 9000,
    desc: 'Concise social-media walkthrough pace',
  },
];

const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: 'Kore',
    name: 'Kore — Warm & Polished Consultant',
    gender: 'female',
    description: 'Clear, poised female voice ideal for condos, HDBs & offices',
  },
  {
    id: 'Aoede',
    name: 'Aoede — Luxury Showcase Host',
    gender: 'female',
    description: 'Refined, expressive female voice for luxury & penthouse listings',
  },
  {
    id: 'Zephyr',
    name: 'Zephyr — Bright & Friendly Host',
    gender: 'female',
    description: 'Inviting, upbeat female voice great for social Reels & family homes',
  },
  {
    id: 'Charon',
    name: 'Charon — Deep Prestige & CBD',
    gender: 'male',
    description: 'Rich, resonant male baritone for luxury villas & corporate suites',
  },
  {
    id: 'Fenrir',
    name: 'Fenrir — Calm Executive Advisor',
    gender: 'male',
    description: 'Steady, authoritative male voice for commercial & industrial',
  },
  {
    id: 'Puck',
    name: 'Puck — Energetic Modern Agent',
    gender: 'male',
    description: 'Dynamic, engaging male voice for high-energy walkthroughs',
  },
];

const TONE_OPTIONS: { id: NarrationTone; label: string }[] = [
  { id: 'luxury', label: 'Luxury & Prestigious' },
  { id: 'warm', label: 'Warm & Inviting Home' },
  { id: 'energetic', label: 'Energetic Social Reel' },
  { id: 'executive', label: 'Executive & Investment' },
  { id: 'calm', label: 'Calm Architectural' },
];

function getRoomActiveMedia(room: RoomPhoto) {
  const realStagedVariants = room.variants.filter((v) => v.stylePresetId !== 'original');
  const activeVar =
    realStagedVariants.find((v) => v.id === room.activeVariantId) ||
    realStagedVariants[0] ||
    null;

  return {
    imageUrl: activeVar?.imageUrl || room.originalImageUrl,
    original360Url: room.original360Url || null,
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

function formatDuration(sec?: number): string {
  if (!sec || !Number.isFinite(sec)) return '0:00';
  const total = Math.max(0, Math.round(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

async function measureAudioDuration(url: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration)) {
        resolve(audio.duration);
      } else {
        resolve(undefined);
      }
    };
    audio.onerror = () => resolve(undefined);
    audio.src = url;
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
  onChangeAddress,
  onSelectRoom,
  onToggleRoomInTour,
  onToggleFacilityInTour,
  onReorderRoom,
  onAutoSortRoomsForTour,
  onAddRoomVideo,
  onAddCombinedVideo,
  onSetRawWalkthroughVideo,
  onUpdateRawVideoStops,
  onStageCapturedVideoFrame,
  apiKey,
  onOpenApiKeyModal,
}: VideoMockupStudioProps) {
  const [tourScope, setTourScope] = useState<'single-room' | 'all-rooms'>('single-room');
  const [spinSpeed, setSpinSpeed] = useState<SpinSpeedPreset>('calm-3d');
  const [revealStyle, setRevealStyle] = useState<VideoRevealStyle>('curtain-wipe');
  const [videoCameraAngle, setVideoCameraAngle] = useState<VideoCameraAngle>('eye-level');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');

  // Granular Video Item Selection Controls
  const [includeFloorPlanSlide, setIncludeFloorPlanSlide] = useState(true);
  const [includeRawVideo, setIncludeRawVideo] = useState(true);
  const [includeBeforeAfter, setIncludeBeforeAfter] = useState(true);
  const [includeRoomShowcase, setIncludeRoomShowcase] = useState(true);
  const [includeFacilitiesFinale, setIncludeFacilitiesFinale] = useState(true);
  const [includeWatermark, setIncludeWatermark] = useState(true);
  const [includeSubtitles, setIncludeSubtitles] = useState(false);

  // Ambient Background Music State
  const [musicPreset, setMusicPreset] = useState<AmbientMusicPreset>('luxury-lounge');
  const [isPreviewingMusic, setIsPreviewingMusic] = useState(false);
  const previewMusicCtxRef = useRef<AudioContext | null>(null);
  const previewMusicStopRef = useRef<(() => void) | null>(null);
  const previewMusicTimeoutRef = useRef<number | null>(null);

  // Raw Uploaded Walkthrough Video Controls
  const rawVideoFileInputRef = useRef<HTMLInputElement | null>(null);
  const rawVideoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const [rawStopLabelDraft, setRawStopLabelDraft] = useState<string>('Living Hall');

  // TikTok / IG Reels Creative Viral Kit (Choose Preset OR Type Your Own!)
  const [showReelsKit, setShowReelsKit] = useState<boolean>(false);
  const [reelsConfig, setReelsConfig] = useState<ReelsCreativeConfig>({
    enableHook: false,
    hookText: VIRAL_HOOK_PRESETS[0].text,
    enableSpecBadges: false,
    priceTag: '',
    mrtOrLocationTag: '',
    customHighlightTag: '',
    enablePollOverlay: false,
    pollPromptText: POLL_PROMPT_PRESETS[0].text,
    captionStyle: 'tiktok-karaoke',
    enableAgentEndCard: false,
    agentName: '',
    agencyAndCea: '',
    contactNumber: '',
    ctaHeadline: CTA_HEADLINE_PRESETS[0].text,
  });

  const updateReels = (patch: Partial<ReelsCreativeConfig>) => {
    setReelsConfig((prev) => ({ ...prev, ...patch }));
  };

  // Voice & Narrative Studio State
  const [narrationSource, setNarrationSource] = useState<NarrationSource>('my-voice');
  const [voiceGender, setVoiceGender] = useState<VoiceGender>('female');
  const [voiceName, setVoiceName] = useState<string>('Kore');
  const [narrationTone, setNarrationTone] = useState<NarrationTone>('luxury');
  const [narrationScript, setNarrationScript] = useState<string>('');
  const [suggestedScripts, setSuggestedScripts] = useState<SuggestedScript[]>([]);
  const [isSuggestingScript, setIsSuggestingScript] = useState<boolean>(false);
  const [isGeneratingVoice, setIsGeneratingVoice] = useState<boolean>(false);
  const [narrationAudioUrl, setNarrationAudioUrl] = useState<string>('');
  const [cachedAudioKey, setCachedAudioKey] = useState<string>('');

  // Custom "My Voice" Recorder & Upload Library State
  const [customVoiceLabelDraft, setCustomVoiceLabelDraft] = useState<string>('My Agent Voice');
  const [customVoices, setCustomVoices] = useState<CustomVoiceTrack[]>([]);
  const [activeCustomVoiceId, setActiveCustomVoiceId] = useState<string | null>(null);
  const [isMicRecording, setIsMicRecording] = useState<boolean>(false);
  const [micElapsedSec, setMicElapsedSec] = useState<number>(0);
  const [micLevel, setMicLevel] = useState<number>(0);

  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micChunksRef = useRef<BlobPart[]>([]);
  const micTimerRef = useRef<number | null>(null);
  const micRafRef = useRef<number | null>(null);
  const micAudioCtxRef = useRef<AudioContext | null>(null);
  const voiceFileInputRef = useRef<HTMLInputElement | null>(null);

  // Talking Avatar Studio State
  const [enableAvatar, setEnableAvatar] = useState<boolean>(false);
  const [avatarOptions, setAvatarOptions] = useState<AvatarOption[]>(DEFAULT_AVATARS);
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(DEFAULT_AVATARS[0].id);
  const [avatarPresenterLabel, setAvatarPresenterLabel] = useState<string>(DEFAULT_AVATARS[0].name);
  const [avatarFrameStyle, setAvatarFrameStyle] = useState<AvatarFrameStyle>('circle');
  const [avatarPosition, setAvatarPosition] = useState<AvatarPosition>('bottom-right');
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);

  // Video Generation & Playback State
  const [isVeoGenerating, setIsVeoGenerating] = useState(false);
  const [veoStatusText, setVeoStatusText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState('');
  const [recordingProgress, setRecordingProgress] = useState(0);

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

  useEffect(() => {
    const genderVoices = VOICE_OPTIONS.filter((v) => v.gender === voiceGender);
    if (!genderVoices.some((v) => v.id === voiceName)) {
      setVoiceName(genderVoices[0].id);
    }
  }, [voiceGender, voiceName]);

  // Cleanup microphone & preview music streams on unmount
  useEffect(() => {
    return () => {
      if (micTimerRef.current) window.clearInterval(micTimerRef.current);
      if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (micAudioCtxRef.current) {
        micAudioCtxRef.current.close().catch(() => {});
      }
      if (previewMusicTimeoutRef.current) {
        window.clearTimeout(previewMusicTimeoutRef.current);
      }
      if (previewMusicStopRef.current) previewMusicStopRef.current();
      if (previewMusicCtxRef.current) {
        previewMusicCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const activeCustomVoice =
    customVoices.find((v) => v.id === activeCustomVoiceId) || customVoices[0] || null;

  const selectedAvatar =
    avatarOptions.find((a) => a.id === selectedAvatarId) || avatarOptions[0];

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

  const roomsWithPhotos = allRooms.filter((r) => Boolean(r.originalImageUrl));
  const checkedTourRooms = roomsWithPhotos.filter((r) => r.includeInTour !== false);
  const checkedFacilities = facilities.filter((f) => f.includeInTour !== false);

  const sectorLabel =
    PROPERTY_SECTORS.find((s) => s.id === listing.sector)?.label || listing.sector;
  const subTypeLabel =
    PROPERTY_SUBTYPES[listing.sector]?.find((st) => st.id === listing.subType)?.label ||
    listing.subType;

  const genderVoiceList = VOICE_OPTIONS.filter((v) => v.gender === voiceGender);

  // ── MICROPHONE VOICE RECORDING (MY VOICE) ──
  const stopMicHardware = () => {
    if (micTimerRef.current) {
      window.clearInterval(micTimerRef.current);
      micTimerRef.current = null;
    }
    if (micRafRef.current) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micAudioCtxRef.current) {
      micAudioCtxRef.current.close().catch(() => {});
      micAudioCtxRef.current = null;
    }
    setMicLevel(0);
  };

  const handleStartMicRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Microphone recording is not supported in this browser. Try uploading an audio file instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const mimeOptions = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime = mimeOptions.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = new MediaRecorder(
        stream,
        chosenMime ? { mimeType: chosenMime } : undefined
      );
      micRecorderRef.current = recorder;
      micChunksRef.current = [];

      const startedAt = Date.now();
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) micChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const elapsedSec = Math.max(1, (Date.now() - startedAt) / 1000);
        const blob = new Blob(micChunksRef.current, { type: chosenMime || 'audio/webm' });
        const audioUrl = URL.createObjectURL(blob);
        const measuredDur = await measureAudioDuration(audioUrl);
        const cleanLabel =
          customVoiceLabelDraft.trim() || `My Voice #${customVoices.length + 1}`;
        const newTrack: CustomVoiceTrack = {
          id: `myvoice-${Date.now()}`,
          label: cleanLabel,
          audioUrl,
          source: 'recorded',
          durationSec: measuredDur || elapsedSec,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setCustomVoices((prev) => [newTrack, ...prev]);
        setActiveCustomVoiceId(newTrack.id);
        setNarrationSource('my-voice');
        stopMicHardware();
        setIsMicRecording(false);
        setMicElapsedSec(0);
      };

      // Live mic level meter
      try {
        const AudioContextCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const aCtx = new AudioContextCtor();
        micAudioCtxRef.current = aCtx;
        const src = aCtx.createMediaStreamSource(stream);
        const analyser = aCtx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const dataArr = new Uint8Array(analyser.frequencyBinCount);
        const tickMeter = () => {
          analyser.getByteTimeDomainData(dataArr);
          let sum = 0;
          for (let i = 0; i < dataArr.length; i++) {
            const v = (dataArr[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / dataArr.length);
          setMicLevel(Math.min(1, rms * 4.5));
          micRafRef.current = requestAnimationFrame(tickMeter);
        };
        tickMeter();
      } catch {
        // Meter is decorative; recording still works
      }

      recorder.start();
      setIsMicRecording(true);
      setMicElapsedSec(0);
      micTimerRef.current = window.setInterval(() => {
        setMicElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch (err: unknown) {
      stopMicHardware();
      setIsMicRecording(false);
      const rawMsg = err instanceof Error ? err.message : '';
      const isDenied =
        rawMsg.toLowerCase().includes('permission') ||
        rawMsg.toLowerCase().includes('denied') ||
        rawMsg.toLowerCase().includes('notallowed');
      setErrorMsg(
        isDenied
          ? 'Microphone permission was blocked by this browser window. To record live, open the link in Chrome or Safari and click Allow Microphone — or click "Upload Voice File" below to attach a Voice Memo (M4A / MP3 / WAV).'
          : rawMsg
            ? `Microphone access error: ${rawMsg}`
            : 'Could not access microphone. Open in Chrome/Safari to allow mic access, or upload an audio file instead.'
      );
    }
  };

  const handleStopMicRecording = () => {
    if (micRecorderRef.current && micRecorderRef.current.state !== 'inactive') {
      micRecorderRef.current.stop();
    } else {
      stopMicHardware();
      setIsMicRecording(false);
    }
  };

  const handleUploadCustomVoiceFile = async (file: File) => {
    setErrorMsg(null);
    if (!file.type.startsWith('audio/') && !file.name.match(/\.(mp3|wav|m4a|webm|ogg|aac)$/i)) {
      setErrorMsg('Please upload a valid audio file (MP3, WAV, M4A, WebM, or OGG).');
      return;
    }
    const audioUrl = URL.createObjectURL(file);
    const durationSec = await measureAudioDuration(audioUrl);
    const fileBaseName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
    const cleanLabel =
      customVoiceLabelDraft.trim() && customVoiceLabelDraft.trim() !== 'My Agent Voice'
        ? customVoiceLabelDraft.trim()
        : fileBaseName || `Uploaded Voice #${customVoices.length + 1}`;

    const newTrack: CustomVoiceTrack = {
      id: `myvoice-${Date.now()}`,
      label: cleanLabel,
      audioUrl,
      source: 'uploaded',
      durationSec,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setCustomVoices((prev) => [newTrack, ...prev]);
    setActiveCustomVoiceId(newTrack.id);
    setNarrationSource('my-voice');
  };

  const handleRenameCustomVoice = (id: string, newLabel: string) => {
    setCustomVoices((prev) =>
      prev.map((v) => (v.id === id ? { ...v, label: newLabel } : v))
    );
  };

  const handleDeleteCustomVoice = (id: string) => {
    setCustomVoices((prev) => {
      const remaining = prev.filter((v) => v.id !== id);
      if (activeCustomVoiceId === id) {
        setActiveCustomVoiceId(remaining[0]?.id || null);
      }
      return remaining;
    });
  };

  // ── CUSTOM AVATAR PHOTO UPLOAD ──
  const handleUploadCustomAvatar = async (file: File) => {
    setErrorMsg(null);
    try {
      const rawUrl = URL.createObjectURL(file);
      const img = await loadImage(rawUrl);
      URL.revokeObjectURL(rawUrl);

      const maxDim = 768;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const cctx = c.getContext('2d');
      if (!cctx) throw new Error('Canvas unavailable');
      cctx.drawImage(img, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL('image/jpeg', 0.92);

      const rawName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
      const niceName =
        rawName.length > 0
          ? rawName.charAt(0).toUpperCase() + rawName.slice(1)
          : 'My Agent Photo';
      const newAvatar: AvatarOption = {
        id: `custom-avatar-${Date.now()}`,
        name: niceName,
        role: 'Custom Agent Photo',
        imageUrl: dataUrl,
        isCustom: true,
      };
      setAvatarOptions((prev) => [newAvatar, ...prev]);
      setSelectedAvatarId(newAvatar.id);
      setAvatarPresenterLabel(niceName);
      setEnableAvatar(true);
    } catch {
      setErrorMsg('Could not read uploaded avatar photo. Please use JPG, PNG, or WebP.');
    }
  };

  // ── AMBIENT BACKGROUND MUSIC PREVIEW ──
  const stopMusicPreview = () => {
    if (previewMusicTimeoutRef.current) {
      window.clearTimeout(previewMusicTimeoutRef.current);
      previewMusicTimeoutRef.current = null;
    }
    if (previewMusicStopRef.current) {
      previewMusicStopRef.current();
      previewMusicStopRef.current = null;
    }
    if (previewMusicCtxRef.current) {
      previewMusicCtxRef.current.close().catch(() => {});
      previewMusicCtxRef.current = null;
    }
    setIsPreviewingMusic(false);
  };

  const handleToggleMusicPreview = async () => {
    if (isPreviewingMusic) {
      stopMusicPreview();
      return;
    }
    if (musicPreset === 'none') return;
    try {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const aCtx = new AudioContextCtor();
      if (aCtx.state === 'suspended') await aCtx.resume();
      previewMusicCtxRef.current = aCtx;
      const stopFn = startAmbientMusicBed(aCtx, aCtx.destination, musicPreset, 12, false);
      previewMusicStopRef.current = stopFn;
      setIsPreviewingMusic(true);
      previewMusicTimeoutRef.current = window.setTimeout(() => {
        stopMusicPreview();
      }, 12200);
    } catch {
      stopMusicPreview();
    }
  };

  // ── RAW WALKTHROUGH VIDEO UPLOAD & FREEZE-FRAME ROOM CAPTURE ──
  const rawVideoStops = listing.rawVideoStops || [];

  const handleUploadRawVideo = (file: File) => {
    setErrorMsg(null);
    if (!file.type.startsWith('video/') && !file.name.match(/\.(mp4|mov|webm|m4v)$/i)) {
      setErrorMsg('Please upload a valid video file (MP4, MOV, or WebM).');
      return;
    }
    const videoUrl = URL.createObjectURL(file);
    onSetRawWalkthroughVideo(videoUrl, file.name);
    setIncludeRawVideo(true);
  };

  const handleCaptureRawVideoStop = () => {
    const vid = rawVideoPreviewRef.current;
    if (!vid || !vid.videoWidth || !vid.videoHeight) {
      setErrorMsg('Wait for the uploaded video to load, then scrub to a room angle and capture.');
      return;
    }
    vid.pause();
    const maxW = 1280;
    const scale = Math.min(1, maxW / vid.videoWidth);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(vid.videoWidth * scale));
    c.height = Math.max(1, Math.round(vid.videoHeight * scale));
    const cctx = c.getContext('2d');
    if (!cctx) return;
    cctx.drawImage(vid, 0, 0, c.width, c.height);
    const frameDataUrl = c.toDataURL('image/jpeg', 0.92);

    const stopLabel =
      rawStopLabelDraft.trim() || `Room Stop ${rawVideoStops.length + 1}`;
    const newStop: RawVideoStop = {
      id: `stop-${Date.now()}`,
      timestampSec: Number(vid.currentTime.toFixed(2)),
      label: stopLabel,
      rawFrameDataUrl: frameDataUrl,
    };
    const nextStops = [...rawVideoStops, newStop].sort(
      (a, b) => a.timestampSec - b.timestampSec
    );
    onUpdateRawVideoStops(nextStops);
    setRawStopLabelDraft(`Room Stop ${nextStops.length + 1}`);
  };

  const handleUpdateRawStop = (stopId: string, patch: Partial<RawVideoStop>) => {
    onUpdateRawVideoStops(
      rawVideoStops.map((s) => (s.id === stopId ? { ...s, ...patch } : s))
    );
  };

  const handleUploadAfterForStop = async (stopId: string, file: File) => {
    try {
      const rawUrl = URL.createObjectURL(file);
      const img = await loadImage(rawUrl);
      URL.revokeObjectURL(rawUrl);
      const maxW = 1440;
      const scale = Math.min(1, maxW / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const cctx = c.getContext('2d');
      if (!cctx) return;
      cctx.drawImage(img, 0, 0, c.width, c.height);
      handleUpdateRawStop(stopId, { customAfterImageUrl: c.toDataURL('image/jpeg', 0.92) });
    } catch {
      setErrorMsg('Could not read uploaded After image for that video stop.');
    }
  };

  const handleDeleteRawStop = (stopId: string) => {
    onUpdateRawVideoStops(rawVideoStops.filter((s) => s.id !== stopId));
  };

  const resolveStopAfterMedia = (stop: RawVideoStop): { imageUrl: string; styleLabel: string } | null => {
    if (stop.customAfterImageUrl) {
      return { imageUrl: stop.customAfterImageUrl, styleLabel: 'Custom Staged' };
    }
    if (stop.linkedRoomId) {
      const room = allRooms.find((r) => r.id === stop.linkedRoomId);
      if (room) {
        const media = getRoomActiveMedia(room);
        if (media.isStaged) {
          return { imageUrl: media.imageUrl, styleLabel: media.styleLabel };
        }
      }
    }
    return null;
  };

  // ── NARRATIVE SCRIPT HELPERS (FREE TEMPLATE + AI SUGGESTIONS) ──
  const handleAutoDraftFreeScript = () => {
    setErrorMsg(null);
    const targetRooms = tourScope === 'all-rooms' ? checkedTourRooms : [activeRoom];
    const draft = buildFreeTemplateScript({
      propertyTitle,
      address: listing.address,
      sector: listing.sector,
      subTypeLabel,
      specs: listing.specs,
      roomNames: targetRooms.map((r) => r.name),
      facilityNames:
        includeFacilitiesFinale ? checkedFacilities.map((f) => f.name) : [],
      includeFloorPlan: Boolean(includeFloorPlanSlide && listing.floorPlanImageUrl),
    });
    setNarrationScript(draft);
  };

  const handleSuggestNarratives = async () => {
    setErrorMsg(null);
    setIsSuggestingScript(true);

    try {
      const targetRoomsForScript =
        tourScope === 'all-rooms' ? checkedTourRooms : [activeRoom];
      const approxSec =
        tourScope === 'all-rooms'
          ? Math.min(75, Math.max(24, targetRoomsForScript.length * 16))
          : 20;

      const res = await fetch('/api/narration/script', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({
          propertyTitle,
          address: listing.address,
          sector: listing.sector,
          subType: listing.subType,
          specs: listing.specs,
          roomCount: listing.roomCount,
          toiletCount: listing.toiletCount,
          roomNames: targetRoomsForScript.map((r) => r.name),
          facilityNames:
            includeFacilitiesFinale ? checkedFacilities.map((f) => f.name) : [],
          tone: narrationTone,
          tourScope,
          targetDurationSec: approxSec,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to generate suggested scripts.');
      }

      const list: SuggestedScript[] = data.suggestions || [];
      setSuggestedScripts(list);
      if (list[0]?.script) {
        setNarrationScript(list[0].script);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to suggest narrative.');
    } finally {
      setIsSuggestingScript(false);
    }
  };

  const synthesizeVoiceAudio = async (): Promise<string> => {
    const cleanScript = narrationScript.trim();
    if (!cleanScript) {
      throw new Error(
        'Enter a narration script or click "Auto-Draft Free" / "Suggest Script (AI)" first.'
      );
    }

    const wantedCacheKey = `${voiceName}::${narrationTone}::${cleanScript}`;
    if (narrationAudioUrl && cachedAudioKey === wantedCacheKey) {
      return narrationAudioUrl;
    }

    setIsGeneratingVoice(true);
    try {
      const res = await fetch('/api/narration/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({
          scriptText: cleanScript,
          voiceName,
          tone: narrationTone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Voice synthesis failed.');
      }
      setNarrationAudioUrl(data.audioDataUrl);
      setCachedAudioKey(wantedCacheKey);
      return data.audioDataUrl as string;
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handlePreviewVoice = async () => {
    setErrorMsg(null);
    try {
      await synthesizeVoiceAudio();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Voice generation error.');
    }
  };

  /**
   * Authentic Modular Property Walkthrough Compiler (ZERO fake walls, ZERO synthetic doors!):
   * User selects exactly what to include:
   * 1. Floor Plan Intro Slide (if uploaded & checked)
   * 2. Each Selected Room / Space:
   *    - Before & After Staging split-screen (if checked)
   *    - Real 360° Rotation (ONLY if room has uploaded real 360°) OR Authentic Staged Spatial Glide (if checked)
   * 3. Each Selected Facility & Exterior photo (if checked)
   * + Synchronized Custom User Voice (Recorded/Uploaded) OR Gemini AI Voice
   * + Optional Talking Avatar Presenter synced in real time to speech amplitude
   * + Optional Subtitles / Captions
   */
  const recordWalkthroughSequence = async (opts: {
    targetRooms: RoomPhoto[];
    showFloorPlan: boolean;
    showRawVideo: boolean;
    showBeforeAfter: boolean;
    showRoomShowcase: boolean;
    selectedFacilities: FacilityPhoto[];
    progressPrefix: string;
  }): Promise<{
    videoBlobUrl: string;
    hasNarration: boolean;
    hasAvatar: boolean;
    voiceLabel?: string;
  }> => {
    const {
      targetRooms,
      showFloorPlan,
      showRawVideo,
      showBeforeAfter,
      showRoomShowcase,
      selectedFacilities,
      progressPrefix,
    } = opts;

    stopMusicPreview();

    const validRooms = targetRooms.filter((r) => Boolean(r.originalImageUrl));
    const willShowFloorPlan = Boolean(showFloorPlan && listing.floorPlanImageUrl);
    const willShowRawVideo = Boolean(showRawVideo && listing.rawWalkthroughVideoUrl);
    const willShowRooms = validRooms.length > 0 && (showBeforeAfter || showRoomShowcase);
    const willShowFacilities = selectedFacilities.length > 0;

    if (!willShowFloorPlan && !willShowRawVideo && !willShowRooms && !willShowFacilities) {
      throw new Error(
        'Select at least one item to show in the video (Floor Plan, Uploaded Video, Before/After, 360°/Glide, or Facilities).'
      );
    }

    // Resolve Voice Audio Source (My Voice vs AI Voice vs Silent)
    let voiceAudioUrl: string | null = null;
    let activeVoiceLabel: string | undefined;

    if (narrationSource === 'my-voice') {
      if (activeCustomVoice) {
        voiceAudioUrl = activeCustomVoice.audioUrl;
        activeVoiceLabel = activeCustomVoice.label || 'My Voice';
      }
    } else if (narrationSource === 'ai-voice' && narrationScript.trim()) {
      setRecordingStatus(`${progressPrefix}Synthesizing ${voiceName} AI voice narration...`);
      voiceAudioUrl = await synthesizeVoiceAudio();
      activeVoiceLabel = `${voiceName} AI`;
    }

    const preparedRooms = willShowRooms
      ? validRooms.map((room) => {
          const media = getRoomActiveMedia(room);
          const allStagedVars = room.variants
            .filter((v) => v.stylePresetId !== 'original')
            .slice(0, 4)
            .map((v) => ({ styleLabel: v.styleLabel, imageUrl: v.imageUrl }));
          return {
            id: room.id,
            name: room.name,
            styleLabel: media.styleLabel,
            originalImageUrl: room.originalImageUrl,
            imageUrl: media.imageUrl,
            original360Url: media.original360Url,
            allStagedVars,
          };
        })
      : [];

    const outW = aspectRatio === '16:9' ? 1280 : 720;
    const outH = aspectRatio === '16:9' ? 720 : 1280;

    // Offscreen WebGLRenderer only used for rooms that have a real uploaded 360° photo
    const hasAnyReal360 =
      showRoomShowcase && preparedRooms.some((r) => Boolean(r.original360Url));
    const renderer = hasAnyReal360
      ? new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      : null;
    if (renderer) {
      renderer.setSize(outW, outH);
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    const camera360 = new THREE.PerspectiveCamera(
      aspectRatio === '16:9' ? 56 : 66,
      outW / outH,
      0.1,
      100
    );
    camera360.position.set(0, 0, 0);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    const floorPlanImg = willShowFloorPlan && listing.floorPlanImageUrl
      ? await loadImage(listing.floorPlanImageUrl).catch(() => null)
      : null;

    let avatarSource: HTMLImageElement | HTMLCanvasElement | null = null;
    let endCardAvatarImg: HTMLImageElement | null = null;
    if (selectedAvatar) {
      if (reelsConfig.enableAgentEndCard && selectedAvatar.imageUrl) {
        endCardAvatarImg = await loadImage(selectedAvatar.imageUrl).catch(() => null);
      }
      if (enableAvatar) {
        const wantedSrc =
          avatarFrameStyle === 'standing' && selectedAvatar.fullBodyImageUrl
            ? selectedAvatar.fullBodyImageUrl
            : selectedAvatar.imageUrl;
        const loadedAv = await loadImage(wantedSrc).catch(() => null);
        if (loadedAv) {
          avatarSource =
            avatarFrameStyle === 'standing'
              ? prepareStandingCutoutCanvas(loadedAv)
              : loadedAv;
        }
      }
    }

    const roomAssets: Array<{
      beforeImg: HTMLImageElement;
      afterImg: HTMLImageElement;
      extraStyleImgs: Array<{ styleLabel: string; img: HTMLImageElement }>;
      scene360: THREE.Scene | null;
      dispose360: (() => void) | null;
    }> = [];

    for (const pr of preparedRooms) {
      const beforeImg = await loadImage(pr.originalImageUrl);
      const afterImg = await loadImage(pr.imageUrl);

      const extraStyleImgs: Array<{ styleLabel: string; img: HTMLImageElement }> = [];
      if (revealStyle === 'multi-style-flip' && pr.allStagedVars.length > 1) {
        for (const sv of pr.allStagedVars) {
          const loadedSv = await loadImage(sv.imageUrl).catch(() => null);
          if (loadedSv) {
            extraStyleImgs.push({ styleLabel: sv.styleLabel, img: loadedSv });
          }
        }
      }

      let scene360: THREE.Scene | null = null;
      let dispose360: (() => void) | null = null;

      if (showRoomShowcase && pr.original360Url) {
        const img360 = await loadImage(pr.original360Url);
        const tex = new THREE.Texture(img360);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;

        const geo = new THREE.SphereGeometry(20, 80, 56);
        geo.scale(-1, 1, 1);
        const mat = new THREE.MeshBasicMaterial({ map: tex });
        const mesh = new THREE.Mesh(geo, mat);

        scene360 = new THREE.Scene();
        scene360.add(mesh);
        dispose360 = () => {
          geo.dispose();
          mat.dispose();
          tex.dispose();
        };
      }

      roomAssets.push({ beforeImg, afterImg, extraStyleImgs, scene360, dispose360 });
    }

    // Prepare uploaded raw walkthrough video + its staged freeze-frame reveals
    let rawVideoEl: HTMLVideoElement | null = null;
    let rawVideoDurationSec = 0;
    const loadedRawStops: Array<{
      timestampSec: number;
      label: string;
      beforeImg: HTMLImageElement;
      afterImg: HTMLImageElement;
      styleLabel: string;
    }> = [];

    if (willShowRawVideo && listing.rawWalkthroughVideoUrl) {
      rawVideoEl = document.createElement('video');
      rawVideoEl.src = listing.rawWalkthroughVideoUrl;
      rawVideoEl.muted = true;
      rawVideoEl.playsInline = true;
      rawVideoEl.crossOrigin = 'anonymous';
      await new Promise<void>((resolveVid) => {
        if (!rawVideoEl) return resolveVid();
        rawVideoEl.onloadedmetadata = () => resolveVid();
        rawVideoEl.onerror = () => resolveVid();
      });
      rawVideoDurationSec =
        rawVideoEl.duration && Number.isFinite(rawVideoEl.duration)
          ? Math.min(90, rawVideoEl.duration)
          : 0;

      for (const st of rawVideoStops) {
        const afterInfo = resolveStopAfterMedia(st);
        if (!afterInfo) continue;
        const bImg = await loadImage(st.rawFrameDataUrl).catch(() => null);
        const aImg = await loadImage(afterInfo.imageUrl).catch(() => null);
        if (bImg && aImg) {
          loadedRawStops.push({
            timestampSec: st.timestampSec,
            label: st.label,
            beforeImg: bImg,
            afterImg: aImg,
            styleLabel: afterInfo.styleLabel,
          });
        }
      }
      loadedRawStops.sort((a, b) => a.timestampSec - b.timestampSec);
    }

    const loadedFacilities: Array<{ name: string; img: HTMLImageElement }> = [];
    if (willShowFacilities) {
      for (const fac of selectedFacilities) {
        const fImg = await loadImage(fac.imageUrl).catch(() => null);
        if (fImg) loadedFacilities.push({ name: fac.name, img: fImg });
      }
    }

    // Decode voice audio AND/OR spin up AudioContext for ambient background music
    let audioCtx: AudioContext | null = null;
    let decodedVoiceBuffer: AudioBuffer | null = null;
    let audioStreamDest: MediaStreamAudioDestinationNode | null = null;
    let speechEnvelope: Float32Array | null = null;
    const wantsMusic = musicPreset !== 'none';

    if (voiceAudioUrl || wantsMusic) {
      try {
        const AudioContextCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioContextCtor();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
        audioStreamDest = audioCtx.createMediaStreamDestination();

        if (voiceAudioUrl) {
          const audioRes = await fetch(voiceAudioUrl);
          const audioArrayBuf = await audioRes.arrayBuffer();
          decodedVoiceBuffer = await audioCtx.decodeAudioData(audioArrayBuf);
          speechEnvelope = extractSpeechEnvelope(decodedVoiceBuffer, 60);
        }
      } catch {
        decodedVoiceBuffer = null;
        speechEnvelope = null;
      }
    }

    const videoStream = outCanvas.captureStream(60);
    const hasAudioTrack = Boolean(audioStreamDest && (decodedVoiceBuffer || wantsMusic));
    const combinedStream = hasAudioTrack && audioStreamDest
      ? new MediaStream([
          ...videoStream.getVideoTracks(),
          ...audioStreamDest.stream.getAudioTracks(),
        ])
      : videoStream;

    const hasAudio = Boolean(decodedVoiceBuffer);
    const mimeCandidates = hasAudioTrack
      ? [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm',
          'video/mp4',
        ]
      : [
          'video/webm;codecs=vp9',
          'video/webm;codecs=vp8',
          'video/webm',
          'video/mp4',
        ];
    const supportedMime =
      mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    const recorder = new MediaRecorder(
      combinedStream,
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
      zoom: number,
      panXRatio = 0,
      panYRatio = 0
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
      const maxPanX = Math.max(0, (dw - rw) / 2);
      const maxPanY = Math.max(0, (dh - rh) / 2);
      const dx = rx + (rw - dw) / 2 + panXRatio * maxPanX;
      const dy = ry + (rh - dh) / 2 + panYRatio * maxPanY;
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

      const textLeft =
        avatarSource && avatarPosition === 'bottom-left' ? 248 : 32;

      ctx.fillStyle = '#d4af7a';
      ctx.font = '600 13px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(subtitle, textLeft, outH - 56);

      ctx.fillStyle = '#ffffff';
      ctx.font = '600 22px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(mainTitle, textLeft, outH - 26);
    };

    // Timing calculations
    let floorPlanMs = floorPlanImg ? 4200 : 0;
    const freezeRevealMs = 4400;
    const rawVideoTotalMs =
      rawVideoEl && rawVideoDurationSec > 0
        ? rawVideoDurationSec * 1000 + loadedRawStops.length * freezeRevealMs
        : 0;
    let sideBySideMs =
      showBeforeAfter && preparedRooms.length > 0
        ? revealStyle === 'multi-style-flip'
          ? 6400
          : 4800
        : 0;
    let showcaseMs =
      showRoomShowcase && preparedRooms.length > 0 ? speedConfig.msPerRoomShowcase : 0;
    let facilityEachMs = loadedFacilities.length > 0 ? 3800 : 0;
    const endCardMs = reelsConfig.enableAgentEndCard ? 3600 : 0;

    const baseTotalMs =
      floorPlanMs +
      rawVideoTotalMs +
      (sideBySideMs + showcaseMs) * preparedRooms.length +
      loadedFacilities.length * facilityEachMs +
      endCardMs;

    const voiceDelaySec = 0.35;
    const voiceTotalMs = decodedVoiceBuffer
      ? decodedVoiceBuffer.duration * 1000 + voiceDelaySec * 1000 + 800
      : 0;

    // Stretch timeline cleanly if the user's voice narration is longer than the visual slides
    if (voiceTotalMs > baseTotalMs) {
      const deficit = voiceTotalMs - baseTotalMs;
      if (showcaseMs > 0 && preparedRooms.length > 0) {
        showcaseMs += Math.ceil(deficit / preparedRooms.length);
      } else if (sideBySideMs > 0 && preparedRooms.length > 0) {
        sideBySideMs += Math.ceil(deficit / preparedRooms.length);
      } else if (facilityEachMs > 0 && loadedFacilities.length > 0) {
        facilityEachMs += Math.ceil(deficit / loadedFacilities.length);
      } else if (floorPlanMs > 0) {
        floorPlanMs += deficit;
      }
    }

    const perRoomTotalMs = sideBySideMs + showcaseMs;
    const grandTotalMs = Math.max(
      1000,
      floorPlanMs +
        rawVideoTotalMs +
        perRoomTotalMs * preparedRooms.length +
        loadedFacilities.length * facilityEachMs +
        endCardMs
    );

    const drawForegroundOverlays = (globalElapsedMs: number) => {
      const globalSec = globalElapsedMs / 1000;
      const globalProgress = Math.min(1, globalElapsedMs / grandTotalMs);

      if (reelsConfig.enableHook && reelsConfig.hookText.trim()) {
        drawViralHookOverlay(ctx, {
          hookText: reelsConfig.hookText,
          globalSec,
          outW,
          outH,
        });
      }

      if (reelsConfig.enableSpecBadges) {
        drawSpecCalloutPills(ctx, {
          priceTag: reelsConfig.priceTag,
          mrtOrLocationTag: reelsConfig.mrtOrLocationTag,
          customHighlightTag: reelsConfig.customHighlightTag,
          specs: listing.specs,
          globalSec,
          outW,
          outH,
        });
      }

      if (reelsConfig.enablePollOverlay && reelsConfig.pollPromptText.trim()) {
        drawPollOverlay(ctx, {
          pollPromptText: reelsConfig.pollPromptText,
          outW,
          outH,
          avatarActive: Boolean(avatarSource),
          avatarPosition,
        });
      }

      if (includeSubtitles && narrationScript.trim()) {
        if (reelsConfig.captionStyle === 'tiktok-karaoke') {
          drawKaraokeCaptions(ctx, {
            script: narrationScript,
            progress: globalProgress,
            outW,
            outH,
            avatarActive: Boolean(avatarSource),
            avatarPosition,
          });
        } else {
          drawSubtitleCaption(ctx, {
            script: narrationScript,
            progress: globalProgress,
            outW,
            outH,
            avatarActive: Boolean(avatarSource),
            avatarPosition,
          });
        }
      }

      if (avatarSource) {
        let speechLevel = 0;
        if (speechEnvelope) {
          const audioTimeSec = globalSec - voiceDelaySec;
          if (audioTimeSec >= 0) {
            const envIdx = Math.floor(audioTimeSec * 60);
            if (envIdx >= 0 && envIdx < speechEnvelope.length) {
              speechLevel = speechEnvelope[envIdx];
            }
          }
        } else if (narrationScript.trim()) {
          // Gentle cadence animation if avatar is used with captions-only (no audio)
          const wave = Math.sin(globalSec * 5.2) * Math.sin(globalSec * 2.1);
          speechLevel = Math.max(0, wave * 0.55);
        }

        drawTalkingAvatarOverlay(ctx, {
          avatarSource,
          presenterLabel: avatarPresenterLabel || selectedAvatar?.name || 'Property Advisor',
          voiceTag: activeVoiceLabel,
          frameStyle: avatarFrameStyle,
          position: avatarPosition,
          outW,
          outH,
          timeSec: globalSec,
          speechLevel,
        });
      }
    };

    let cumulativeMs = 0;
    const recordingWallStart = performance.now();
    recorder.start();

    let voiceSourceNode: AudioBufferSourceNode | null = null;
    if (audioCtx && decodedVoiceBuffer && audioStreamDest) {
      voiceSourceNode = audioCtx.createBufferSource();
      voiceSourceNode.buffer = decodedVoiceBuffer;
      voiceSourceNode.connect(audioStreamDest);
      voiceSourceNode.start(audioCtx.currentTime + voiceDelaySec);
    }

    let stopAmbientMusic: (() => void) | null = null;
    if (audioCtx && audioStreamDest && wantsMusic) {
      stopAmbientMusic = startAmbientMusicBed(
        audioCtx,
        audioStreamDest,
        musicPreset,
        grandTotalMs / 1000,
        Boolean(decodedVoiceBuffer)
      );
    }

    // ── SECTION 1: FLOOR PLAN INTRO SLIDE ──
    if (floorPlanImg && floorPlanMs > 0) {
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

          drawForegroundOverlays(performance.now() - recordingWallStart);

          if (p < 1) setTimeout(tickFp, 16);
          else resolveFp();
        };
        tickFp();
      });
      cumulativeMs += floorPlanMs;
    }

    // ── SECTION 1B: UPLOADED RAW WALKTHROUGH VIDEO + FREEZE-FRAME STAGING REVEALS ──
    if (rawVideoEl && rawVideoDurationSec > 0) {
      setRecordingStatus(
        `${progressPrefix}Playing uploaded walkthrough video${
          loadedRawStops.length > 0
            ? ` with ${loadedRawStops.length} Before→After staging reveals...`
            : '...'
        }`
      );
      rawVideoEl.currentTime = 0;
      let nextStopIdx = 0;
      const rawStartWall = performance.now();

      await rawVideoEl.play().catch(() => {});

      await new Promise<void>((resolveRaw) => {
        let isFreezing = false;

        const runFreezeReveal = async (stop: (typeof loadedRawStops)[number]) => {
          isFreezing = true;
          rawVideoEl?.pause();
          setRecordingStatus(
            `${progressPrefix}Magic Staging Reveal: ${stop.label} (${stop.styleLabel})...`
          );

          const fStart = performance.now();
          await new Promise<void>((resolveFreeze) => {
            const tickFreeze = () => {
              const el = performance.now() - fStart;
              const p = Math.min(1, el / freezeRevealMs);
              const zoom = 1.01 + p * 0.04;

              setRecordingProgress(
                Math.min(
                  99,
                  Math.round(
                    ((cumulativeMs + (performance.now() - rawStartWall)) / grandTotalMs) * 100
                  )
                )
              );

              if (revealStyle === 'side-by-side') {
                drawSideBySideFrame(ctx, {
                  beforeImg: stop.beforeImg,
                  afterImg: stop.afterImg,
                  afterStyleLabel: stop.styleLabel,
                  aspectRatio,
                  zoom,
                  outW,
                  outH,
                });
              } else {
                // Smooth pause on Before (0..0.14), Golden Curtain Sweep (0.14..0.72), Hold on After (0.72..1.0)
                const rawWipe =
                  p < 0.14 ? 0 : p > 0.72 ? 1 : (p - 0.14) / (0.72 - 0.14);
                const easedWipe = 0.5 - 0.5 * Math.cos(rawWipe * Math.PI);
                drawCurtainWipeFrame(ctx, {
                  beforeImg: stop.beforeImg,
                  afterImg: stop.afterImg,
                  beforeLabel: 'BEFORE · ORIGINAL VIDEO',
                  afterLabel: `AFTER · ${stop.styleLabel}`,
                  wipeProgress: easedWipe,
                  zoom,
                  outW,
                  outH,
                });
              }

              drawBrandingOverlay(
                `MAGIC VIDEO STAGING · ${stop.styleLabel.toUpperCase()}`,
                `${propertyTitle} — ${stop.label}`
              );
              drawForegroundOverlays(performance.now() - recordingWallStart);

              if (p < 1) setTimeout(tickFreeze, 16);
              else resolveFreeze();
            };
            tickFreeze();
          });

          isFreezing = false;
          if (rawVideoEl && !rawVideoEl.ended && rawVideoEl.currentTime < rawVideoDurationSec - 0.08) {
            await rawVideoEl.play().catch(() => {});
          }
        };

        const tickRaw = () => {
          if (!rawVideoEl) {
            resolveRaw();
            return;
          }
          if (isFreezing) {
            setTimeout(tickRaw, 24);
            return;
          }

          if (
            nextStopIdx < loadedRawStops.length &&
            rawVideoEl.currentTime >= loadedRawStops[nextStopIdx].timestampSec
          ) {
            const stopToRun = loadedRawStops[nextStopIdx++];
            runFreezeReveal(stopToRun).then(() => {
              setTimeout(tickRaw, 16);
            });
            return;
          }

          const elapsedRaw = performance.now() - rawStartWall;
          setRecordingProgress(
            Math.min(99, Math.round(((cumulativeMs + elapsedRaw) / grandTotalMs) * 100))
          );

          ctx.fillStyle = '#090b0f';
          ctx.fillRect(0, 0, outW, outH);
          drawCoverMediaInRect(ctx, rawVideoEl, 0, 0, outW, outH, 1.0);

          ctx.fillStyle = 'rgba(11, 13, 16, 0.78)';
          ctx.beginPath();
          ctx.roundRect(24, 24, 245, 34, 17);
          ctx.fill();
          ctx.fillStyle = '#d4af7a';
          ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillText('LIVE PROPERTY WALKTHROUGH', 40, 45);

          drawBrandingOverlay('REAL WALKTHROUGH FOOTAGE', propertyTitle);
          drawForegroundOverlays(performance.now() - recordingWallStart);

          if (rawVideoEl.ended || rawVideoEl.currentTime >= rawVideoDurationSec - 0.05) {
            rawVideoEl.pause();
            resolveRaw();
          } else {
            setTimeout(tickRaw, 16);
          }
        };

        tickRaw();
      });

      cumulativeMs += rawVideoTotalMs;
    }

    // ── SECTION 2: EACH SELECTED ROOM (CREATIVE BEFORE→AFTER + REAL 360° OR STAGED GLIDE) ──
    for (let rIdx = 0; rIdx < preparedRooms.length; rIdx++) {
      const roomMeta = preparedRooms[rIdx];
      const assets = roomAssets[rIdx];

      // Phase 2A: Creative Before & After Reveal (Curtain Wipe / Side-by-Side / Multi-Style Flip)
      if (sideBySideMs > 0) {
        const revealLabel =
          revealStyle === 'side-by-side'
            ? 'Before & After Split'
            : revealStyle === 'multi-style-flip'
              ? 'Multi-Style Design Flip'
              : 'Magic Curtain Wipe';
        setRecordingStatus(
          `${progressPrefix}${roomMeta.name} (${rIdx + 1}/${preparedRooms.length}) — ${revealLabel}...`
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

            if (revealStyle === 'side-by-side') {
              drawSideBySideFrame(ctx, {
                beforeImg: assets.beforeImg,
                afterImg: assets.afterImg,
                afterStyleLabel: roomMeta.styleLabel,
                aspectRatio,
                zoom,
                outW,
                outH,
              });
            } else if (
              revealStyle === 'multi-style-flip' &&
              assets.extraStyleImgs.length > 1
            ) {
              // Flip sequentially: Original -> Style 1 -> Style 2 -> ...
              const steps = [
                { label: 'Original Space', img: assets.beforeImg },
                ...assets.extraStyleImgs.map((sv) => ({
                  label: sv.styleLabel,
                  img: sv.img,
                })),
              ];
              const transitions = steps.length - 1;
              const segFloat = p * transitions;
              const segIdx = Math.min(transitions - 1, Math.floor(segFloat));
              const localP = segFloat - segIdx;
              const wipeRaw =
                localP < 0.12 ? 0 : localP > 0.78 ? 1 : (localP - 0.12) / (0.78 - 0.12);
              const wipeEase = 0.5 - 0.5 * Math.cos(wipeRaw * Math.PI);

              const optionLetters = ['A', 'B', 'C', 'D'];
              const optionPrefix = reelsConfig.enablePollOverlay
                ? `OPTION ${optionLetters[segIdx] || segIdx + 1}`
                : `STYLE ${segIdx + 1}/${transitions}`;
              drawCurtainWipeFrame(ctx, {
                beforeImg: steps[segIdx].img,
                afterImg: steps[segIdx + 1].img,
                beforeLabel: steps[segIdx].label,
                afterLabel: `${optionPrefix} · ${steps[segIdx + 1].label}`,
                wipeProgress: wipeEase,
                zoom,
                outW,
                outH,
              });
            } else {
              // Animated Magic Curtain Wipe: Hold Before (0..0.14), Sweep (0.14..0.72), Hold After (0.72..1)
              const wipeRaw =
                p < 0.14 ? 0 : p > 0.72 ? 1 : (p - 0.14) / (0.72 - 0.14);
              const wipeEase = 0.5 - 0.5 * Math.cos(wipeRaw * Math.PI);
              drawCurtainWipeFrame(ctx, {
                beforeImg: assets.beforeImg,
                afterImg: assets.afterImg,
                beforeLabel: 'BEFORE · ORIGINAL',
                afterLabel: `AFTER · ${roomMeta.styleLabel}`,
                wipeProgress: wipeEase,
                zoom,
                outW,
                outH,
              });
            }

            drawBrandingOverlay(
              `${revealLabel.toUpperCase()} · SPACE ${rIdx + 1}/${preparedRooms.length}`,
              `${propertyTitle} — ${roomMeta.name}`
            );

            let fadeAlpha = 0;
            if (p < 0.08) fadeAlpha = 1 - p / 0.08;
            else if (p > 0.92) fadeAlpha = (p - 0.92) / 0.08;
            if (fadeAlpha > 0) {
              ctx.fillStyle = `rgba(9, 11, 15, ${fadeAlpha})`;
              ctx.fillRect(0, 0, outW, outH);
            }

            drawForegroundOverlays(performance.now() - recordingWallStart);

            if (p < 1) setTimeout(tickPhase1, 16);
            else resolvePhase1();
          };
          tickPhase1();
        });
        cumulativeMs += sideBySideMs;
      }

      // Phase 2B: Real 360° Rotation (ONLY if real 360° uploaded) OR Authentic Staged Spatial Glide
      if (showcaseMs > 0) {
        const isReal360 = Boolean(assets.scene360 && renderer);
        setRecordingStatus(
          `${progressPrefix}${roomMeta.name} (${rIdx + 1}/${preparedRooms.length}) — ${
            isReal360 ? 'Original 360° Tour...' : 'Staged Spatial Glide...'
          }`
        );
        const roomStart = performance.now();
        await new Promise<void>((resolveRoom) => {
          const tick = () => {
            const elapsed = performance.now() - roomStart;
            const p = Math.min(1, elapsed / showcaseMs);

            setRecordingProgress(
              Math.min(99, Math.round(((cumulativeMs + elapsed) / grandTotalMs) * 100))
            );

            const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);

            if (isReal360 && assets.scene360 && renderer) {
              const gentleProgress = 0.82 * p + 0.18 * ease;
              const yaw = -Math.PI / 2 - gentleProgress * Math.PI * 2;
              camera360.lookAt(Math.cos(yaw), 0, Math.sin(yaw));
              renderer.render(assets.scene360, camera360);
              ctx.drawImage(renderer.domElement, 0, 0, outW, outH);

              const degrees = Math.round(gentleProgress * 360);
              ctx.fillStyle = 'rgba(11, 13, 16, 0.78)';
              ctx.beginPath();
              ctx.roundRect(24, 24, 245, 34, 17);
              ctx.fill();
              ctx.fillStyle = '#d4af7a';
              ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
              ctx.fillText(
                `360° VIEW · ${degrees}°  (${rIdx + 1}/${preparedRooms.length})`,
                40,
                45
              );
            } else {
              // Strictly within the real staged photograph — choreographed by chosen Video Camera View!
              ctx.fillStyle = '#090b0f';
              ctx.fillRect(0, 0, outW, outH);

              let zoom = 1.06 + ease * 0.1;
              let panX = Math.sin(p * Math.PI) * 0.75 * (rIdx % 2 === 0 ? 1 : -1);
              let panY = Math.sin(p * Math.PI) * -0.15;
              let cameraBadge = 'EYE-LEVEL WALKTHROUGH';

              if (videoCameraAngle === 'detail-zoom') {
                zoom = 1.02 + ease * 0.28;
                panX = (p - 0.5) * 0.45;
                panY = ease * 0.22;
                cameraBadge = 'DETAIL ZOOM-IN';
              } else if (videoCameraAngle === 'top-reveal') {
                zoom = 1.24 - ease * 0.16;
                panX = Math.sin(p * Math.PI) * 0.25;
                panY = -0.85 + ease * 1.45;
                cameraBadge = 'TOP-TO-FLOOR REVEAL';
              } else if (videoCameraAngle === 'side-pan') {
                zoom = 1.22;
                panX = -0.92 + ease * 1.84;
                panY = 0;
                cameraBadge = 'SIDE ELEVATION PAN';
              }

              drawCoverInRect(assets.afterImg, 0, 0, outW, outH, zoom, panX, panY);

              ctx.fillStyle = 'rgba(11, 13, 16, 0.78)';
              ctx.beginPath();
              ctx.roundRect(24, 24, 275, 34, 17);
              ctx.fill();
              ctx.fillStyle = '#d4af7a';
              ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
              ctx.fillText(
                `${cameraBadge} (${rIdx + 1}/${preparedRooms.length})`,
                40,
                45
              );
            }

            drawBrandingOverlay(
              `VIRTUAL STAGING · ${roomMeta.styleLabel.toUpperCase()}`,
              `${propertyTitle} — ${roomMeta.name}`
            );

            let fadeAlpha = 0;
            if (p < 0.06) fadeAlpha = 1 - p / 0.06;
            else if (p > 0.94) fadeAlpha = (p - 0.94) / 0.06;
            if (fadeAlpha > 0) {
              ctx.fillStyle = `rgba(9, 11, 15, ${fadeAlpha})`;
              ctx.fillRect(0, 0, outW, outH);
            }

            drawForegroundOverlays(performance.now() - recordingWallStart);

            if (p < 1) setTimeout(tick, 16);
            else resolveRoom();
          };
          tick();
        });
        cumulativeMs += showcaseMs;
      }
    }

    // ── SECTION 3: SELECTED FACILITIES & EXTERIOR FINALE ──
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

          drawForegroundOverlays(performance.now() - recordingWallStart);

          if (p < 1) setTimeout(tickFac, 16);
          else resolveFac();
        };
        tickFac();
      });
      cumulativeMs += facilityEachMs;
    }

    // ── SECTION 4: LUXURY AGENT CTA END-CARD (OPTIONAL) ──
    if (endCardMs > 0) {
      setRecordingStatus(`${progressPrefix}Closing: Agent Contact & CTA Card...`);
      const endStart = performance.now();
      await new Promise<void>((resolveEnd) => {
        const tickEnd = () => {
          const elapsed = performance.now() - endStart;
          const p = Math.min(1, elapsed / endCardMs);

          setRecordingProgress(
            Math.min(99, Math.round(((cumulativeMs + elapsed) / grandTotalMs) * 100))
          );

          drawAgentCtaEndCard(ctx, {
            config: {
              ...reelsConfig,
              agentName:
                reelsConfig.agentName.trim() ||
                avatarPresenterLabel ||
                selectedAvatar?.name ||
                'Property Advisor',
            },
            propertyTitle,
            address: listing.address,
            avatarImg: endCardAvatarImg,
            progress: p,
            outW,
            outH,
          });

          if (p < 1) setTimeout(tickEnd, 16);
          else resolveEnd();
        };
        tickEnd();
      });
      cumulativeMs += endCardMs;
    }

    setRecordingProgress(100);
    if (stopAmbientMusic) {
      stopAmbientMusic();
    }
    if (voiceSourceNode) {
      try {
        voiceSourceNode.stop();
      } catch {
        // already ended
      }
    }
    recorder.stop();
    const videoBlobUrl = await donePromise;

    if (audioCtx) {
      audioCtx.close().catch(() => {});
    }
    roomAssets.forEach((a) => {
      if (a.dispose360) a.dispose360();
    });
    if (renderer) renderer.dispose();

    return {
      videoBlobUrl,
      hasNarration: hasAudio,
      hasAvatar: Boolean(avatarSource),
      voiceLabel: activeVoiceLabel,
    };
  };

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
      const { videoBlobUrl, hasNarration, hasAvatar, voiceLabel } =
        await recordWalkthroughSequence({
          targetRooms: [roomToRecord],
          showFloorPlan: includeFloorPlanSlide && Boolean(listing.floorPlanImageUrl),
          showRawVideo: includeRawVideo && Boolean(listing.rawWalkthroughVideoUrl),
          showBeforeAfter: includeBeforeAfter,
          showRoomShowcase: includeRoomShowcase,
          selectedFacilities: includeFacilitiesFinale ? checkedFacilities : [],
          progressPrefix: '',
        });

      const tags: string[] = [];
      if (hasNarration && voiceLabel) tags.push(voiceLabel);
      if (hasAvatar) tags.push('Avatar');

      const newVid: VideoMockup = {
        id: `loc360-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        variantId: media.styleLabel,
        title: `${roomToRecord.name}${tags.length > 0 ? ` · ${tags.join(' + ')}` : ''}`,
        motionPresetId: 'inside-360',
        videoUrl: videoBlobUrl,
        hasNarration,
        hasAvatar,
        voiceLabel,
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

  const handleRecordAllRooms = async () => {
    setErrorMsg(null);
    setIsRecording(true);
    setRecordingProgress(0);
    setTourScope('all-rooms');

    try {
      const { videoBlobUrl, hasNarration, hasAvatar, voiceLabel } =
        await recordWalkthroughSequence({
          targetRooms: checkedTourRooms,
          showFloorPlan: includeFloorPlanSlide && Boolean(listing.floorPlanImageUrl),
          showRawVideo: includeRawVideo && Boolean(listing.rawWalkthroughVideoUrl),
          showBeforeAfter: includeBeforeAfter,
          showRoomShowcase: includeRoomShowcase,
          selectedFacilities: includeFacilitiesFinale ? checkedFacilities : [],
          progressPrefix: '[All Rooms Tour] ',
        });

      const parts: string[] = [];
      if (includeFloorPlanSlide && listing.floorPlanImageUrl) parts.push('Floor Plan');
      if (includeRawVideo && listing.rawWalkthroughVideoUrl) parts.push('Raw Video');
      if (checkedTourRooms.length > 0 && (includeBeforeAfter || includeRoomShowcase)) {
        parts.push(`${checkedTourRooms.length} Spaces`);
      }
      if (includeFacilitiesFinale && checkedFacilities.length > 0) {
        parts.push(`${checkedFacilities.length} Facilities`);
      }
      if (hasNarration && voiceLabel) parts.push(voiceLabel);
      if (hasAvatar) parts.push('Avatar');

      const newVid: VideoMockup = {
        id: `combined360-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        variantId: 'All Rooms Tour',
        title: `Tour (${parts.join(' + ')})`,
        motionPresetId: 'inside-360',
        videoUrl: videoBlobUrl,
        hasNarration,
        hasAvatar,
        voiceLabel,
        source: 'instant-3d-reel',
        aspectRatio,
      };
      onAddCombinedVideo(newVid);
      setSelectedCombinedVideoId(newVid.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record All Rooms tour.');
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
          motionPresetId: 'dolly-in',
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
            const presetName = VIDEO_MOTION_PRESETS[1]?.name || 'Veo Walkthrough';
            const newVid: VideoMockup = {
              id: `vid-${Date.now()}`,
              createdAt: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
              variantId: styleLabel,
              title: `Veo AI · ${presetName}`,
              motionPresetId: 'dolly-in',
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
    isVeoGenerating ||
    isRecording ||
    isSuggestingScript ||
    isGeneratingVoice ||
    isMicRecording;

  const activeVoiceSummary =
    narrationSource === 'my-voice' && activeCustomVoice
      ? `My Voice (${activeCustomVoice.label})`
      : narrationSource === 'ai-voice' && narrationScript.trim()
        ? `${voiceName} AI Voice`
        : null;

  const hasAnySelectedContent =
    (includeFloorPlanSlide && Boolean(listing.floorPlanImageUrl)) ||
    (includeRawVideo && Boolean(listing.rawWalkthroughVideoUrl)) ||
    ((tourScope === 'all-rooms'
      ? checkedTourRooms.length > 0
      : Boolean(activeRoom.originalImageUrl)) &&
      (includeBeforeAfter || includeRoomShowcase)) ||
    (includeFacilitiesFinale && checkedFacilities.length > 0);

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left Video, Voice & Talking Avatar Controls (5 cols) */}
      <div className="lg:col-span-5 space-y-3 rounded-2xl border border-white/10 bg-[#12151b] p-4 max-h-[calc(100vh-140px)] overflow-y-auto">
        <div className="flex items-center gap-2.5 border-b border-white/8 pb-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#d4af7a]/15 text-[#d4af7a]">
            <Clapperboard className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Walkthrough &amp; AI Voiceover Studio</h3>
            <p className="text-[11px] text-neutral-400">
              Floor Plan → Before/After + Real Staged Glide (or Original 360°) → Facilities
            </p>
          </div>
        </div>

        {/* Walkthrough Tour Scope */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTourScope('single-room')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 px-3 text-xs font-semibold transition ${
              tourScope === 'single-room'
                ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Current Room Tour
          </button>
          <button
            type="button"
            onClick={() => setTourScope('all-rooms')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 px-3 text-xs font-semibold transition ${
              tourScope === 'all-rooms'
                ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            All Rooms Tour
          </button>
        </div>

        {/* ── VOICE & NARRATIVE STUDIO (MY VOICE + LABEL OR AI VOICE) ── */}
        <div className="rounded-xl border border-[#d4af7a]/30 bg-[#161a24] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <Mic className="h-3.5 w-3.5 text-[#d4af7a]" />
              Voiceover Narration
            </span>

            {/* Voice Mode Tabs */}
            <div className="flex items-center rounded-lg border border-white/10 bg-[#0b0d10] p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setNarrationSource('my-voice')}
                className={`rounded-md px-2 py-0.5 font-semibold transition ${
                  narrationSource === 'my-voice'
                    ? 'bg-[#d4af7a] text-[#0b0d10]'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                My Voice
              </button>
              <button
                type="button"
                onClick={() => setNarrationSource('ai-voice')}
                className={`rounded-md px-2 py-0.5 font-semibold transition ${
                  narrationSource === 'ai-voice'
                    ? 'bg-[#d4af7a] text-[#0b0d10]'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                AI Voice
              </button>
              <button
                type="button"
                onClick={() => setNarrationSource('none')}
                className={`rounded-md px-2 py-0.5 font-semibold transition ${
                  narrationSource === 'none'
                    ? 'bg-white/20 text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Silent
              </button>
            </div>
          </div>

          {/* MY VOICE RECORDER / UPLOADER + LABELING */}
          {narrationSource === 'my-voice' && (
            <div className="space-y-2 rounded-lg border border-white/10 bg-[#0b0d10]/80 p-2.5">
              <div>
                <label className="block text-[10px] font-medium text-neutral-400 mb-1">
                  Voice Label (shown on track &amp; avatar badge)
                </label>
                <input
                  type="text"
                  value={customVoiceLabelDraft}
                  onChange={(e) => setCustomVoiceLabelDraft(e.target.value)}
                  placeholder="e.g. Giselle – Condo Pitch / English Walkthrough"
                  className="w-full rounded-lg border border-white/12 bg-[#12151b] px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {!isMicRecording ? (
                  <button
                    type="button"
                    disabled={isRecording || isVeoGenerating}
                    onClick={handleStartMicRecording}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50 transition"
                  >
                    <Mic className="h-3.5 w-3.5 text-rose-400" />
                    Record My Voice
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopMicRecording}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-500 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-400 transition animate-pulse"
                  >
                    <Square className="h-3 w-3 fill-white" />
                    Stop ({formatDuration(micElapsedSec)})
                  </button>
                )}

                <button
                  type="button"
                  disabled={isMicRecording || isRecording}
                  onClick={() => voiceFileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1.5 text-[11px] font-medium text-neutral-200 hover:border-[#d4af7a] hover:text-white disabled:opacity-50 transition"
                >
                  <Upload className="h-3.5 w-3.5 text-[#d4af7a]" />
                  Upload Voice File
                </button>
                <input
                  ref={voiceFileInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadCustomVoiceFile(f);
                    e.target.value = '';
                  }}
                />
              </div>

              {isMicRecording && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-rose-300">
                    <span>Recording live — read your script below as a teleprompter</span>
                    <span>{formatDuration(micElapsedSec)}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-rose-400 transition-all duration-75"
                      style={{ width: `${Math.max(6, Math.round(micLevel * 100))}%` }}
                    />
                  </div>
                </div>
              )}

              {customVoices.length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] font-medium text-neutral-400">
                    Saved Labeled Voices ({customVoices.length}) — click to select or rename
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {customVoices.map((track) => {
                      const isActive = activeCustomVoice?.id === track.id;
                      return (
                        <div
                          key={track.id}
                          onClick={() => setActiveCustomVoiceId(track.id)}
                          className={`rounded-lg border p-2 space-y-1.5 cursor-pointer transition ${
                            isActive
                              ? 'border-[#d4af7a] bg-[#d4af7a]/10'
                              : 'border-white/10 bg-[#141820] hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              checked={isActive}
                              onChange={() => setActiveCustomVoiceId(track.id)}
                              className="accent-[#d4af7a] shrink-0"
                            />
                            <input
                              type="text"
                              value={track.label}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                handleRenameCustomVoice(track.id, e.target.value)
                              }
                              className="flex-1 min-w-0 bg-transparent text-[11px] font-semibold text-white border-b border-transparent focus:border-[#d4af7a] focus:outline-none"
                              title="Click to rename voice label"
                            />
                            <span className="text-[9px] rounded bg-white/10 px-1.5 py-0.5 text-neutral-300 shrink-0">
                              {track.source === 'recorded' ? 'Mic' : 'File'} ·{' '}
                              {formatDuration(track.durationSec)}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteCustomVoice(track.id);
                              }}
                              className="text-neutral-400 hover:text-rose-400 p-0.5"
                              title="Remove voice track"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                          <audio
                            src={track.audioUrl}
                            controls
                            onClick={(e) => e.stopPropagation()}
                            className="h-7 w-full"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-[10px] text-neutral-400">
                  Record directly with your mic or upload an MP3/WAV/M4A voiceover (100% free, no API credits needed).
                </p>
              )}
            </div>
          )}

          {/* AI VOICE CONTROLS (GEMINI TTS) */}
          {narrationSource === 'ai-voice' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-neutral-400">Gemini AI Voice Gender</span>
                <div className="flex items-center rounded-lg border border-white/10 bg-[#0b0d10] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setVoiceGender('female')}
                    className={`rounded-md px-2.5 py-0.5 font-medium transition ${
                      voiceGender === 'female'
                        ? 'bg-[#d4af7a] text-[#0b0d10]'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Female
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceGender('male')}
                    className={`rounded-md px-2.5 py-0.5 font-medium transition ${
                      voiceGender === 'male'
                        ? 'bg-[#d4af7a] text-[#0b0d10]'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Male
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-neutral-400 mb-1">
                    Voice Persona
                  </label>
                  <select
                    value={voiceName}
                    onChange={(e) => setVoiceName(e.target.value)}
                    className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-white focus:border-[#d4af7a] focus:outline-none"
                  >
                    {genderVoiceList.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-medium text-neutral-400 mb-1">
                    Speaking Tone
                  </label>
                  <select
                    value={narrationTone}
                    onChange={(e) => setNarrationTone(e.target.value as NarrationTone)}
                    className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-white focus:border-[#d4af7a] focus:outline-none"
                  >
                    {TONE_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* NARRATIVE SCRIPT EDITOR (TYPE OWN OR AUTO-DRAFT FREE OR AI SUGGEST) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <span className="text-[10px] font-medium text-neutral-300">
                {narrationSource === 'my-voice'
                  ? 'Narrative Script (Teleprompter & Captions)'
                  : 'Narrative Script (Type Own or AI Generate)'}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleAutoDraftFreeScript}
                  className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/8 px-2 py-0.5 text-[10px] font-medium text-neutral-200 hover:border-[#d4af7a] hover:text-white disabled:opacity-50 transition"
                >
                  <Wand2 className="h-2.5 w-2.5 text-[#d4af7a]" />
                  Auto-Draft Free
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleSuggestNarratives}
                  className="inline-flex items-center gap-1 rounded-md border border-[#d4af7a]/45 bg-[#d4af7a]/15 px-2 py-0.5 text-[10px] font-semibold text-[#eed4aa] hover:bg-[#d4af7a]/25 disabled:opacity-50 transition"
                >
                  {isSuggestingScript ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-2.5 w-2.5 text-[#d4af7a]" />
                  )}
                  AI Suggest
                </button>
              </div>
            </div>

            <input
              type="text"
              value={listing.address}
              onChange={(e) => onChangeAddress(e.target.value)}
              placeholder="Property Address (e.g. 18 Marina Blvd / Tampines St 61)"
              className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-2.5 py-1.5 text-[11px] text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
            />

            {suggestedScripts.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {suggestedScripts.map((sug) => {
                  const isActiveScript = narrationScript.trim() === sug.script.trim();
                  return (
                    <button
                      key={sug.id}
                      type="button"
                      onClick={() => setNarrationScript(sug.script)}
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition ${
                        isActiveScript
                          ? 'border-[#d4af7a] bg-[#d4af7a] text-[#0b0d10]'
                          : 'border-white/12 bg-[#0b0d10] text-neutral-300 hover:border-[#d4af7a]/50 hover:text-white'
                      }`}
                    >
                      {sug.label}
                    </button>
                  );
                })}
              </div>
            )}

            <textarea
              rows={3}
              value={narrationScript}
              onChange={(e) => setNarrationScript(e.target.value)}
              placeholder="Type your own narrative script, click 'Auto-Draft Free', or 'AI Suggest'..."
              className={`w-full resize-none rounded-lg border p-2 text-xs text-white placeholder:text-neutral-500 focus:outline-none leading-relaxed ${
                isMicRecording
                  ? 'border-rose-400/70 bg-rose-950/20'
                  : 'border-white/10 bg-[#0b0d10] focus:border-[#d4af7a]'
              }`}
            />

            {narrationSource === 'ai-voice' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isBusy || !narrationScript.trim()}
                  onClick={handlePreviewVoice}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1.5 text-[11px] font-medium text-white hover:border-[#d4af7a] hover:bg-[#d4af7a]/15 disabled:opacity-45 transition"
                >
                  {isGeneratingVoice ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d4af7a]" />
                      Synthesizing {voiceName}...
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-[#d4af7a]" />
                      Preview {voiceName} AI Voice
                    </>
                  )}
                </button>

                {narrationAudioUrl && (
                  <audio
                    src={narrationAudioUrl}
                    controls
                    className="h-7 flex-1 min-w-[150px]"
                  />
                )}
              </div>
            )}
          </div>

          {/* Soft Ambient Background Music Bed (Auto-ducks under voiceover) */}
          <div className="flex items-center gap-1.5 border-t border-white/8 pt-2">
            <Music className="h-3.5 w-3.5 text-[#d4af7a] shrink-0" />
            <select
              value={musicPreset}
              onChange={(e) => {
                stopMusicPreview();
                setMusicPreset(e.target.value as AmbientMusicPreset);
              }}
              className="flex-1 rounded-lg border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white focus:border-[#d4af7a] focus:outline-none"
              title="Optional soft background music (automatically lowers volume while voiceover speaks)"
            >
              {AMBIENT_MUSIC_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  Music: {m.label}
                </option>
              ))}
            </select>
            {musicPreset !== 'none' && (
              <button
                type="button"
                onClick={handleToggleMusicPreview}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2 py-1 text-[10px] font-medium text-neutral-200 hover:border-[#d4af7a] hover:text-white shrink-0 transition"
              >
                {isPreviewingMusic ? (
                  <>
                    <Pause className="h-3 w-3 text-[#d4af7a]" />
                    Stop
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 text-[#d4af7a]" />
                    Preview
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* ── TALKING AVATAR PRESENTER (1 FEMALE + 1 MALE DEFAULT OR UPLOAD OWN PHOTO) ── */}
        <div className="rounded-xl border border-white/10 bg-[#161a24] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
              <input
                type="checkbox"
                checked={enableAvatar}
                onChange={(e) => setEnableAvatar(e.target.checked)}
                className="accent-[#d4af7a]"
              />
              <UserCircle2 className="h-3.5 w-3.5 text-[#d4af7a]" />
              <span>Talking Avatar Presenter</span>
            </label>
            <span className="text-[10px] text-neutral-400">
              {enableAvatar ? 'Synced to Voice' : 'Off (No Avatar)'}
            </span>
          </div>

          {enableAvatar && (
            <div className="space-y-2.5">
              {/* Avatar Picker Grid: Default Female, Default Male + Upload My Photo */}
              <div className="grid grid-cols-3 gap-2">
                {avatarOptions.map((av) => {
                  const active = selectedAvatar?.id === av.id;
                  const thumbSrc =
                    avatarFrameStyle === 'standing' && av.fullBodyImageUrl
                      ? av.fullBodyImageUrl
                      : av.imageUrl;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => {
                        setSelectedAvatarId(av.id);
                        setAvatarPresenterLabel(av.name);
                      }}
                      className={`group flex flex-col items-center gap-1 rounded-lg border p-1.5 transition ${
                        active
                          ? 'border-[#d4af7a] bg-[#d4af7a]/15'
                          : 'border-white/10 bg-[#0b0d10] hover:border-white/25'
                      }`}
                    >
                      <img
                        src={thumbSrc}
                        alt={av.name}
                        className={`h-12 w-12 object-cover border border-white/15 ${
                          avatarFrameStyle === 'standing'
                            ? 'rounded-lg bg-white object-top'
                            : 'rounded-full'
                        }`}
                      />
                      <span className="text-[10px] font-medium text-neutral-200 truncate w-full text-center">
                        {av.name}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => avatarFileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#d4af7a]/50 bg-[#0b0d10] p-1.5 text-[#eed4aa] hover:bg-[#d4af7a]/10 transition"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#d4af7a]/15">
                    <Upload className="h-4 w-4 text-[#d4af7a]" />
                  </div>
                  <span className="text-[10px] font-semibold">Upload Photo</span>
                </button>
                <input
                  ref={avatarFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadCustomAvatar(f);
                    e.target.value = '';
                  }}
                />
              </div>

              {/* Presenter Badge Label + Style & Position */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-neutral-400 mb-1">
                    Presenter Name / Badge
                  </label>
                  <input
                    type="text"
                    value={avatarPresenterLabel}
                    onChange={(e) => setAvatarPresenterLabel(e.target.value)}
                    placeholder="e.g. Giselle · Property Advisor"
                    className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-white focus:border-[#d4af7a] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[10px] font-medium text-neutral-400 mb-1">
                      Style
                    </label>
                    <select
                      value={avatarFrameStyle}
                      onChange={(e) =>
                        setAvatarFrameStyle(e.target.value as AvatarFrameStyle)
                      }
                      className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-1.5 py-1.5 text-[11px] text-white focus:border-[#d4af7a] focus:outline-none"
                    >
                      <option value="circle">Circle</option>
                      <option value="card">Card</option>
                      <option value="standing">Full Body</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-neutral-400 mb-1">
                      Corner
                    </label>
                    <select
                      value={avatarPosition}
                      onChange={(e) =>
                        setAvatarPosition(e.target.value as AvatarPosition)
                      }
                      className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-1.5 py-1.5 text-[11px] text-white focus:border-[#d4af7a] focus:outline-none"
                    >
                      <option value="bottom-right">Right</option>
                      <option value="bottom-left">Left</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Creative Reveal Style + Camera Pace */}
        <div className="space-y-2">
          <div>
            <label className="text-xs font-medium text-neutral-300 mb-1 flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[#d4af7a]" />
              Before → After Creative Reveal Style
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  {
                    id: 'curtain-wipe',
                    label: 'Magic Wipe',
                    desc: 'Full-screen golden curtain sweeping Empty → Staged',
                  },
                  {
                    id: 'side-by-side',
                    label: 'Side-by-Side',
                    desc: 'Classic Before & After split-screen view',
                  },
                  {
                    id: 'multi-style-flip',
                    label: 'Multi-Style Flip',
                    desc: 'Sweeps across all staged styles for each room',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRevealStyle(opt.id)}
                  title={opt.desc}
                  className={`rounded-xl border py-1.5 px-2 text-[11px] font-medium transition text-center ${
                    revealStyle === opt.id
                      ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                      : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-300 mb-1 flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5 text-[#d4af7a]" />
              Video Camera Motion &amp; View
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'eye-level', label: 'Eye-Level', desc: 'Front walkthrough glide' },
                  { id: 'detail-zoom', label: 'Zoom-In', desc: 'Smooth macro zoom into staging details' },
                  { id: 'top-reveal', label: 'Top Reveal', desc: 'High ceiling-down architectural tilt' },
                  { id: 'side-pan', label: 'Side Pan', desc: 'Left-to-right architectural elevation sweep' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVideoCameraAngle(opt.id)}
                  title={opt.desc}
                  className={`rounded-xl border py-1.5 px-1.5 text-[10px] font-medium transition text-center ${
                    videoCameraAngle === opt.id
                      ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                      : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-300 mb-1 flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5 text-[#d4af7a]" />
              Walkthrough Pace
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {SPIN_SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSpinSpeed(opt.id)}
                  title={opt.desc}
                  className={`rounded-xl border py-1.5 px-2 text-[11px] font-medium transition text-center ${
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
        </div>

        {/* COMPILATION SEQUENCE BUILDER (SELECT ITEMS TO SHOW IN VIDEO) */}
        <div className="rounded-xl border border-white/8 bg-[#0b0d10]/80 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#d4af7a]" />
              {tourScope === 'all-rooms'
                ? `Compilation Sequence (${checkedTourRooms.length}/${roomsWithPhotos.length} spaces)`
                : `Select Video Items (${activeRoom.name})`}
            </span>
            {tourScope === 'all-rooms' && (
              <button
                type="button"
                onClick={onAutoSortRoomsForTour}
                className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-2 py-0.5 text-[10px] font-medium text-neutral-200 hover:bg-[#d4af7a]/20 hover:text-[#eed4aa] transition"
              >
                <ArrowUpDown className="h-3 w-3" />
                Auto-Order
              </button>
            )}
          </div>

          {/* Per-Room Display Mode Checkboxes */}
          <div className="grid grid-cols-2 gap-1.5">
            <label className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141820] px-2.5 py-1.5 text-[11px] text-neutral-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includeBeforeAfter}
                onChange={(e) => setIncludeBeforeAfter(e.target.checked)}
                className="accent-[#d4af7a]"
              />
              <span>Before &amp; After Split</span>
            </label>
            <label className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141820] px-2.5 py-1.5 text-[11px] text-neutral-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includeRoomShowcase}
                onChange={(e) => setIncludeRoomShowcase(e.target.checked)}
                className="accent-[#d4af7a]"
              />
              <span>360° / Staged Glide</span>
            </label>
          </div>

          {/* Floor Plan Intro Toggle */}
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

          {/* Optional Uploaded Raw Walkthrough Video (Freeze-Frame Before → After Staging) */}
          <div className="rounded-lg border border-white/10 bg-[#141820] p-2 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-[11px] font-medium text-neutral-200 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!listing.rawWalkthroughVideoUrl}
                  checked={Boolean(listing.rawWalkthroughVideoUrl && includeRawVideo)}
                  onChange={(e) => setIncludeRawVideo(e.target.checked)}
                  className="accent-[#d4af7a]"
                />
                <Film className="h-3.5 w-3.5 text-[#d4af7a]" />
                <span>Raw Walkthrough Video</span>
              </label>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => rawVideoFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md border border-[#d4af7a]/40 bg-[#d4af7a]/15 px-2 py-0.5 text-[10px] font-semibold text-[#eed4aa] hover:bg-[#d4af7a]/25 transition"
                >
                  <Upload className="h-2.5 w-2.5" />
                  {listing.rawWalkthroughVideoUrl ? 'Replace' : 'Upload MP4/MOV'}
                </button>
                {listing.rawWalkthroughVideoUrl && (
                  <button
                    type="button"
                    onClick={() => onSetRawWalkthroughVideo(undefined, undefined)}
                    className="rounded-md p-1 text-neutral-400 hover:text-rose-400"
                    title="Remove uploaded walkthrough video"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
              <input
                ref={rawVideoFileInputRef}
                type="file"
                accept="video/*,.mp4,.mov,.webm"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadRawVideo(f);
                  e.target.value = '';
                }}
              />
            </div>

            {listing.rawWalkthroughVideoUrl ? (
              <div className="space-y-2">
                <video
                  ref={rawVideoPreviewRef}
                  src={listing.rawWalkthroughVideoUrl}
                  controls
                  playsInline
                  className="max-h-36 w-full rounded-lg bg-black object-contain"
                />

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={rawStopLabelDraft}
                    onChange={(e) => setRawStopLabelDraft(e.target.value)}
                    placeholder="Room name (e.g. Living Hall)"
                    className="flex-1 min-w-0 rounded-md border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white focus:border-[#d4af7a] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCaptureRawVideoStop}
                    className="inline-flex items-center gap-1 rounded-md bg-[#d4af7a] px-2.5 py-1 text-[10px] font-semibold text-[#0b0d10] hover:bg-[#e5c799] shrink-0 transition"
                  >
                    <Camera className="h-3 w-3" />
                    Capture Room Moment
                  </button>
                </div>

                {rawVideoStops.length > 0 ? (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {rawVideoStops.map((stop) => {
                      const resolvedAfter = resolveStopAfterMedia(stop);
                      return (
                        <div
                          key={stop.id}
                          className="rounded-md border border-white/10 bg-[#0b0d10]/90 p-1.5 space-y-1.5"
                        >
                          <div className="flex items-center gap-1.5">
                            <img
                              src={stop.rawFrameDataUrl}
                              alt={stop.label}
                              className="h-8 w-12 rounded object-cover border border-white/10 shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={stop.label}
                                onChange={(e) =>
                                  handleUpdateRawStop(stop.id, { label: e.target.value })
                                }
                                className="w-full bg-transparent text-[11px] font-semibold text-white focus:outline-none border-b border-transparent focus:border-[#d4af7a]"
                              />
                              <div className="text-[9px] text-neutral-400">
                                At {formatDuration(stop.timestampSec)} ·{' '}
                                {resolvedAfter ? (
                                  <span className="text-emerald-300">
                                    Ready: {resolvedAfter.styleLabel}
                                  </span>
                                ) : (
                                  <span className="text-amber-300">Needs staged After image</span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteRawStop(stop.id)}
                              className="p-0.5 text-neutral-400 hover:text-rose-400"
                              title="Remove stop"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onStageCapturedVideoFrame(
                                  stop.id,
                                  stop.label,
                                  stop.rawFrameDataUrl
                                )
                              }
                              className="inline-flex items-center gap-1 rounded bg-[#d4af7a]/20 px-2 py-0.5 text-[10px] font-semibold text-[#eed4aa] hover:bg-[#d4af7a] hover:text-[#0b0d10] transition"
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              Stage Frame →
                            </button>

                            <select
                              value={stop.linkedRoomId || ''}
                              onChange={(e) =>
                                handleUpdateRawStop(stop.id, {
                                  linkedRoomId: e.target.value || undefined,
                                  customAfterImageUrl: undefined,
                                })
                              }
                              className="flex-1 min-w-[110px] rounded border border-white/10 bg-[#141820] px-1.5 py-0.5 text-[10px] text-neutral-200 focus:border-[#d4af7a] focus:outline-none"
                            >
                              <option value="">Link to staged room...</option>
                              {allRooms
                                .filter((r) =>
                                  r.variants.some((v) => v.stylePresetId !== 'original')
                                )
                                .map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.name}
                                  </option>
                                ))}
                            </select>

                            <label className="rounded border border-white/12 bg-white/5 px-1.5 py-0.5 text-[10px] text-neutral-300 hover:text-white cursor-pointer">
                              Upload After
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUploadAfterForStop(stop.id, f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[10px] text-neutral-400">
                    Scrub to any room angle in your video and click <strong>Capture Room Moment</strong> to freeze &amp; wipe Before → After right inside your real walkthrough!
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[10px] text-neutral-400">
                Optional: Upload a raw phone walkthrough video to freeze on key rooms and sweep Before → After staging reveals.
              </p>
            )}
          </div>

          {/* Rooms / Spaces Individual Checklist */}
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
            {allRooms.map((room, idx) => {
              const hasPhoto = Boolean(room.originalImageUrl);
              const media = getRoomActiveMedia(room);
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
                          : media.original360Url
                            ? 'Before/After + Original 360°'
                            : media.isStaged
                              ? `Before/After (${media.styleLabel}) + Glide`
                              : 'Original Photo + Glide'}
                      </div>
                    </div>
                  </div>

                  {hasPhoto && (
                    <div className="flex items-center gap-1 shrink-0">
                      {media.original360Url && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-medium text-emerald-300">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          360°
                        </span>
                      )}
                      {tourScope === 'all-rooms' ? (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onReorderRoom(room.id, 'up')}
                            className="rounded p-0.5 text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === allRooms.length - 1}
                            onClick={() => onReorderRoom(room.id, 'down')}
                            className="rounded p-0.5 text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRecordCurrentRoom(room)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#d4af7a]/20 px-2 py-0.5 text-[10px] font-semibold text-[#eed4aa] hover:bg-[#d4af7a] hover:text-[#0b0d10]"
                        >
                          <Play className="h-2.5 w-2.5" />
                          Record
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Facilities Master + Individual Selection */}
          <div
            className={`rounded-lg border p-2 space-y-1.5 ${
              facilities.length > 0
                ? 'border-[#d4af7a]/30 bg-[#141820]'
                : 'border-white/5 bg-[#11141b]/50'
            }`}
          >
            <label
              className={`flex items-center justify-between text-[11px] ${
                facilities.length > 0 ? 'text-neutral-200 cursor-pointer' : 'text-neutral-500'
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
                {facilities.length > 0
                  ? `${checkedFacilities.length}/${facilities.length} selected`
                  : 'None uploaded'}
              </span>
            </label>

            {facilities.length > 0 && includeFacilitiesFinale && (
              <div className="space-y-1 pl-5 max-h-24 overflow-y-auto">
                {facilities.map((fac) => (
                  <label
                    key={fac.id}
                    className="flex items-center gap-2 text-[11px] text-neutral-300 cursor-pointer hover:text-white"
                  >
                    <input
                      type="checkbox"
                      checked={fac.includeInTour !== false}
                      onChange={(e) => onToggleFacilityInTour(fac.id, e.target.checked)}
                      className="accent-[#d4af7a]"
                    />
                    <img
                      src={fac.imageUrl}
                      alt={fac.name}
                      className="h-5 w-7 rounded object-cover border border-white/10 shrink-0"
                    />
                    <span className="truncate">{fac.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── TIKTOK / IG REELS VIRAL KIT (MULTI-CHOICE TRENDS + TYPE YOUR OWN) ── */}
        <div className="rounded-xl border border-[#d4af7a]/25 bg-[#161a24] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <Sparkles className="h-3.5 w-3.5 text-[#d4af7a]" />
              <span>TikTok / IG Viral Trends (Multi-Choice)</span>
            </span>
            <button
              type="button"
              onClick={() => setShowReelsKit((prev) => !prev)}
              className="text-[10px] text-[#eed4aa] hover:text-white transition"
            >
              {showReelsKit ? 'Hide Text Fields ▲' : 'Customize Text ▼'}
            </button>
          </div>

          {/* Multi-choice quick-toggle trend chips */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                {
                  id: 'hook',
                  label: 'Viral Hook Intro',
                  active: reelsConfig.enableHook,
                  toggle: () => {
                    const next = !reelsConfig.enableHook;
                    updateReels({ enableHook: next });
                    if (next) setShowReelsKit(true);
                  },
                },
                {
                  id: 'specs',
                  label: 'Price & MRT Pills',
                  active: reelsConfig.enableSpecBadges,
                  toggle: () => {
                    const next = !reelsConfig.enableSpecBadges;
                    updateReels({ enableSpecBadges: next });
                    if (next) setShowReelsKit(true);
                  },
                },
                {
                  id: 'poll',
                  label: 'A / B / C Style Poll',
                  active: reelsConfig.enablePollOverlay,
                  toggle: () => {
                    const next = !reelsConfig.enablePollOverlay;
                    updateReels({ enablePollOverlay: next });
                    if (next) setShowReelsKit(true);
                  },
                },
                {
                  id: 'karaoke',
                  label: 'TikTok Bold Captions',
                  active: includeSubtitles && reelsConfig.captionStyle === 'tiktok-karaoke',
                  toggle: () => {
                    if (includeSubtitles && reelsConfig.captionStyle === 'tiktok-karaoke') {
                      setIncludeSubtitles(false);
                    } else {
                      setIncludeSubtitles(true);
                      updateReels({ captionStyle: 'tiktok-karaoke' });
                    }
                  },
                },
                {
                  id: 'endcard',
                  label: 'Agent CEA End-Card',
                  active: reelsConfig.enableAgentEndCard,
                  toggle: () => {
                    const next = !reelsConfig.enableAgentEndCard;
                    updateReels({ enableAgentEndCard: next });
                    if (next) setShowReelsKit(true);
                  },
                },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={chip.toggle}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium transition cursor-pointer ${
                  chip.active
                    ? 'border-[#d4af7a] bg-[#d4af7a] text-[#0b0d10]'
                    : 'border-white/12 bg-[#0b0d10] text-neutral-300 hover:border-[#d4af7a]/60 hover:text-white'
                }`}
              >
                <span>{chip.active ? '✓' : '+'}</span>
                {chip.label}
              </button>
            ))}
          </div>

          {showReelsKit && (
            <div className="space-y-3 pt-1 border-t border-white/8">
              {/* 1. Viral Hook Opener */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-[11px] font-medium text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reelsConfig.enableHook}
                    onChange={(e) => updateReels({ enableHook: e.target.checked })}
                    className="accent-[#d4af7a]"
                  />
                  <span>1. Viral Opening Hook (First 2.5s)</span>
                </label>
                {reelsConfig.enableHook && (
                  <div className="space-y-1 pl-5">
                    <select
                      value={
                        VIRAL_HOOK_PRESETS.some((p) => p.text === reelsConfig.hookText)
                          ? reelsConfig.hookText
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          updateReels({ hookText: e.target.value });
                        }
                      }}
                      className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white focus:border-[#d4af7a] focus:outline-none"
                    >
                      {VIRAL_HOOK_PRESETS.map((p) => (
                        <option key={p.id} value={p.text}>
                          Preset: {p.label}
                        </option>
                      ))}
                      <option value="__custom__">Custom Hook (Typed Below)</option>
                    </select>
                    <input
                      type="text"
                      value={reelsConfig.hookText}
                      onChange={(e) => updateReels({ hookText: e.target.value })}
                      placeholder="Or type your own scroll-stopping hook..."
                      className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2.5 py-1.5 text-[11px] text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* 2. Floating Property Spec / Price / MRT Callouts */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-[11px] font-medium text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reelsConfig.enableSpecBadges}
                    onChange={(e) => updateReels({ enableSpecBadges: e.target.checked })}
                    className="accent-[#d4af7a]"
                  />
                  <span>2. Floating Price / MRT / Highlight Pills</span>
                </label>
                {reelsConfig.enableSpecBadges && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pl-5">
                    <input
                      type="text"
                      value={reelsConfig.priceTag}
                      onChange={(e) => updateReels({ priceTag: e.target.value })}
                      placeholder="Price (e.g. $2.1M)"
                      className="rounded-lg border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={reelsConfig.mrtOrLocationTag}
                      onChange={(e) => updateReels({ mrtOrLocationTag: e.target.value })}
                      placeholder="MRT (e.g. 3m MRT)"
                      className="rounded-lg border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={reelsConfig.customHighlightTag}
                      onChange={(e) => updateReels({ customHighlightTag: e.target.value })}
                      placeholder="Tag (e.g. High Floor)"
                      className="rounded-lg border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* 3. A / B / C Style Poll Overlay */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-[11px] font-medium text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reelsConfig.enablePollOverlay}
                    onChange={(e) => updateReels({ enablePollOverlay: e.target.checked })}
                    className="accent-[#d4af7a]"
                  />
                  <span>3. &ldquo;A / B / C&rdquo; Comment Poll Overlay</span>
                </label>
                {reelsConfig.enablePollOverlay && (
                  <div className="space-y-1 pl-5">
                    <select
                      value={
                        POLL_PROMPT_PRESETS.some((p) => p.text === reelsConfig.pollPromptText)
                          ? reelsConfig.pollPromptText
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          updateReels({ pollPromptText: e.target.value });
                        }
                      }}
                      className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white focus:border-[#d4af7a] focus:outline-none"
                    >
                      {POLL_PROMPT_PRESETS.map((p) => (
                        <option key={p.id} value={p.text}>
                          Preset: {p.label}
                        </option>
                      ))}
                      <option value="__custom__">Custom Poll Question (Typed Below)</option>
                    </select>
                    <input
                      type="text"
                      value={reelsConfig.pollPromptText}
                      onChange={(e) => updateReels({ pollPromptText: e.target.value })}
                      placeholder="Or type your own comment-poll question..."
                      className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2.5 py-1.5 text-[11px] text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* 4. Luxury Agent CTA End-Card */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-[11px] font-medium text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reelsConfig.enableAgentEndCard}
                    onChange={(e) => updateReels({ enableAgentEndCard: e.target.checked })}
                    className="accent-[#d4af7a]"
                  />
                  <span>4. Agent Business End-Card (CEA &amp; WhatsApp CTA)</span>
                </label>
                {reelsConfig.enableAgentEndCard && (
                  <div className="space-y-1.5 pl-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={reelsConfig.agentName}
                        onChange={(e) => updateReels({ agentName: e.target.value })}
                        placeholder="Agent Name (e.g. Giselle Lim)"
                        className="rounded-lg border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={reelsConfig.agencyAndCea}
                        onChange={(e) => updateReels({ agencyAndCea: e.target.value })}
                        placeholder="Agency & CEA (e.g. ERA · R012345A)"
                        className="rounded-lg border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      value={reelsConfig.contactNumber}
                      onChange={(e) => updateReels({ contactNumber: e.target.value })}
                      placeholder="WhatsApp / Contact (e.g. +65 9123 4567)"
                      className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
                    />
                    <select
                      value={
                        CTA_HEADLINE_PRESETS.some((p) => p.text === reelsConfig.ctaHeadline)
                          ? reelsConfig.ctaHeadline
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          updateReels({ ctaHeadline: e.target.value });
                        }
                      }}
                      className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2 py-1 text-[11px] text-white focus:border-[#d4af7a] focus:outline-none"
                    >
                      {CTA_HEADLINE_PRESETS.map((p) => (
                        <option key={p.id} value={p.text}>
                          Preset CTA: {p.label}
                        </option>
                      ))}
                      <option value="__custom__">Custom CTA (Typed Below)</option>
                    </select>
                    <input
                      type="text"
                      value={reelsConfig.ctaHeadline}
                      onChange={(e) => updateReels({ ctaHeadline: e.target.value })}
                      placeholder="Or type your own call-to-action..."
                      className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2.5 py-1.5 text-[11px] text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Aspect Ratio + Titles & Captions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAspectRatio('16:9')}
              className={`inline-flex items-center gap-1.5 rounded-lg border py-1.5 px-2.5 text-[11px] font-medium transition ${
                aspectRatio === '16:9'
                  ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                  : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
              }`}
            >
              <Monitor className="h-3 w-3" />
              16:9
            </button>
            <button
              type="button"
              onClick={() => setAspectRatio('9:16')}
              className={`inline-flex items-center gap-1.5 rounded-lg border py-1.5 px-2.5 text-[11px] font-medium transition ${
                aspectRatio === '9:16'
                  ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                  : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
              }`}
            >
              <Smartphone className="h-3 w-3" />
              9:16 Reels
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1 text-[11px] text-neutral-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeWatermark}
                onChange={(e) => setIncludeWatermark(e.target.checked)}
                className="accent-[#d4af7a]"
              />
              Show Room Titles
            </label>
            <label className="flex items-center gap-1 text-[11px] text-neutral-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSubtitles}
                onChange={(e) => setIncludeSubtitles(e.target.checked)}
                className="accent-[#d4af7a]"
              />
              <Captions className="h-3 w-3 text-[#d4af7a]" />
              Captions
            </label>
            {includeSubtitles && (
              <select
                value={reelsConfig.captionStyle}
                onChange={(e) =>
                  updateReels({ captionStyle: e.target.value as CaptionStyle })
                }
                className="rounded-md border border-white/12 bg-[#0b0d10] px-1.5 py-0.5 text-[10px] text-[#eed4aa] focus:border-[#d4af7a] focus:outline-none"
              >
                <option value="tiktok-karaoke">TikTok Bold</option>
                <option value="classic">Classic Bar</option>
              </select>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs text-rose-200 space-y-2">
            <p className="leading-relaxed">{errorMsg}</p>
            <div className="flex flex-wrap items-center gap-2">
              {errorMsg.toLowerCase().includes('api key') && (
                <button
                  type="button"
                  onClick={onOpenApiKeyModal}
                  className="rounded-lg bg-rose-500/25 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500/40"
                >
                  Connect Gemini API Key →
                </button>
              )}
              {errorMsg.toLowerCase().includes('microphone') && (
                <>
                  <button
                    type="button"
                    onClick={() => voiceFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#d4af7a] px-2.5 py-1 text-[11px] font-semibold text-[#0b0d10] hover:bg-[#e5c799]"
                  >
                    <Upload className="h-3 w-3" />
                    Upload Voice File (M4A / MP3 / WAV)
                  </button>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-neutral-200 hover:text-white"
                  >
                    Dismiss
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="space-y-2 pt-1">
          {tourScope === 'single-room' ? (
            <button
              type="button"
              disabled={isBusy || !hasAnySelectedContent}
              onClick={() => handleRecordCurrentRoom(activeRoom)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af7a] via-[#e5c799] to-[#c99e63] px-4 py-3 text-xs font-semibold text-[#0b0d10] shadow-lg hover:brightness-105 disabled:opacity-55 transition cursor-pointer"
            >
              <Compass className="h-4 w-4" />
              Record Room Video
              {activeVoiceSummary ? ` + ${activeVoiceSummary}` : ''}
              {enableAvatar ? ' + Avatar' : ''}
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy || !hasAnySelectedContent}
              onClick={handleRecordAllRooms}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af7a] via-[#e5c799] to-[#c99e63] px-4 py-3 text-xs font-semibold text-[#0b0d10] shadow-lg hover:brightness-105 disabled:opacity-55 transition cursor-pointer"
            >
              <Building2 className="h-4 w-4" />
              Compile Selected Video Tour
              {activeVoiceSummary ? ` + Voice` : ''}
              {enableAvatar ? ' + Avatar' : ''}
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
              Current Room ({activeRoom.videos.length})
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
              All Rooms Tour ({combinedVideos.length})
            </button>
          </div>

          {displayedVideo && (
            <a
              href={displayedVideo.videoUrl}
              download={`${
                tourScope === 'all-rooms'
                  ? `${propertyTitle.toLowerCase().replace(/\s+/g, '-')}-tour`
                  : `${activeRoom.name.toLowerCase().replace(/\s+/g, '-')}-walkthrough`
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
                  : 'Compiling Authentic Walkthrough'}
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
                <div className="relative h-36 w-60 overflow-hidden rounded-xl border border-white/15">
                  <img
                    src={sourceImageForVideo}
                    alt="Source Frame"
                    className="h-full w-full object-cover opacity-75"
                  />
                  {enableAvatar && selectedAvatar && (
                    <div
                      className={`absolute bottom-2 ${
                        avatarPosition === 'bottom-right' ? 'right-2' : 'left-2'
                      } flex flex-col items-center`}
                    >
                      <img
                        src={
                          avatarFrameStyle === 'standing' && selectedAvatar.fullBodyImageUrl
                            ? selectedAvatar.fullBodyImageUrl
                            : selectedAvatar.imageUrl
                        }
                        alt={avatarPresenterLabel}
                        className={`object-cover border-2 border-[#d4af7a] shadow-lg ${
                          avatarFrameStyle === 'circle'
                            ? 'h-12 w-12 rounded-full'
                            : avatarFrameStyle === 'standing'
                              ? 'h-16 w-10 rounded-lg bg-white/95 object-top'
                              : 'h-12 w-12 rounded-lg'
                        }`}
                      />
                      <span className="mt-0.5 rounded-full bg-black/80 px-1.5 py-0.5 text-[8px] font-medium text-[#eed4aa] max-w-[80px] truncate">
                        {avatarPresenterLabel}
                      </span>
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none">
                    {tourScope === 'all-rooms' ? (
                      <Building2 className="h-8 w-8 text-[#d4af7a]" />
                    ) : (
                      <Video className="h-8 w-8 text-[#d4af7a]" />
                    )}
                  </div>
                </div>
              ) : null}

              <p className="text-sm font-medium text-neutral-200">
                Ready to compile your custom{' '}
                <strong>
                  {tourScope === 'all-rooms' ? 'Property Video Tour' : activeRoom.name}
                </strong>
              </p>

              {/* Live summary pills of everything the user selected */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px]">
                {includeFloorPlanSlide && listing.floorPlanImageUrl && (
                  <span className="rounded-full border border-[#d4af7a]/35 bg-[#d4af7a]/10 px-2 py-0.5 text-[#eed4aa]">
                    Floor Plan
                  </span>
                )}
                {includeBeforeAfter && (
                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-neutral-200">
                    Before &amp; After
                  </span>
                )}
                {includeRoomShowcase && (
                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-neutral-200">
                    360° / Staged Glide
                  </span>
                )}
                {tourScope === 'all-rooms' && checkedTourRooms.length > 0 && (
                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-neutral-200">
                    {checkedTourRooms.length} Spaces
                  </span>
                )}
                {includeFacilitiesFinale && checkedFacilities.length > 0 && (
                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-neutral-200">
                    {checkedFacilities.length} Facilities
                  </span>
                )}
                {activeVoiceSummary ? (
                  <span className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 text-emerald-200">
                    🎙 {activeVoiceSummary}
                  </span>
                ) : (
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-neutral-400 inline-flex items-center gap-1">
                    <MicOff className="h-2.5 w-2.5" /> Silent
                  </span>
                )}
                {enableAvatar && (
                  <span className="rounded-full border border-[#d4af7a]/45 bg-[#d4af7a]/15 px-2 py-0.5 text-[#eed4aa]">
                    Talking Avatar ({avatarPresenterLabel})
                  </span>
                )}
              </div>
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
                  {v.hasNarration ? (
                    <Mic className="h-3.5 w-3.5 text-[#d4af7a] shrink-0" />
                  ) : (
                    <Film className="h-3.5 w-3.5 text-[#d4af7a] shrink-0" />
                  )}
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
              All Rooms Master Tours ({combinedVideos.length})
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
                  {v.hasNarration ? (
                    <Mic className="h-3.5 w-3.5 text-[#d4af7a] shrink-0" />
                  ) : (
                    <Building2 className="h-3.5 w-3.5 text-[#d4af7a] shrink-0" />
                  )}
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
