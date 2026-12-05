'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Building2,
  CheckCircle2,
  Film,
  FolderPlus,
  ImagePlus,
  KeyRound,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ActiveStudioTab,
  PropertyListing,
  RoomPhoto,
  RoomType,
  StagedVariant,
  VideoMockup,
} from '@/types/staging';
import { ROOM_TYPES, STAGING_STYLE_PRESETS } from '@/lib/styles-catalog';
import { alignOrientationToOriginal, ensureImageDataUrl } from '@/lib/image-utils';
import ApiKeyModal from '@/components/ApiKeyModal';
import BeforeAfterSlider from '@/components/BeforeAfterSlider';
import StagingControlPanel from '@/components/StagingControlPanel';
import Room3DViewer from '@/components/Room3DViewer';
import VideoMockupStudio from '@/components/VideoMockupStudio';

/**
 * Downscales high-res smartphone property photos to max 1600px width/height
 * so Gemini & Veo API payloads stay crisp, fast, and within payload limits.
 */
async function normalizeUploadedImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const rawUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export default function PropertyAgentStudioPage() {
  const [listings, setListings] = useState<PropertyListing[]>([]);
  const [activeListingId, setActiveListingId] = useState<string>('');
  const [activeRoomId, setActiveRoomId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ActiveStudioTab>('staging');

  // Staging controls state
  const [selectedPresetId, setSelectedPresetId] = useState<string>('modern-minimalist');
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [referenceImageUrl, setReferenceImageUrl] = useState<string>('');
  const [isStaging, setIsStaging] = useState<boolean>(false);
  const [stagingError, setStagingError] = useState<string | null>(null);

  // 3D AI asset state
  const [isGenerating3DAsset, setIsGenerating3DAsset] = useState<'depth' | 'panorama' | null>(
    null
  );

  // API key state
  const [apiKey, setApiKey] = useState<string>('');
  const [hasServerKey, setHasServerKey] = useState<boolean>(false);
  const [isKeyModalOpen, setIsKeyModalOpen] = useState<boolean>(false);

  // New Listing creation state
  const [isAddingListing, setIsAddingListing] = useState<boolean>(false);
  const [newListingTitle, setNewListingTitle] = useState<string>('');
  const [newListingSpecs, setNewListingSpecs] = useState<string>('');

  const roomUploadInputRef = useRef<HTMLInputElement | null>(null);

  // Initialize sample property & check API key on client mount
  useEffect(() => {
    const savedKey = window.localStorage.getItem('propstage_gemini_api_key') || '';
    setApiKey(savedKey);

    fetch('/api/status')
      .then((r) => r.json())
      .then((d) => setHasServerKey(Boolean(d.hasServerKey)))
      .catch(() => {});

    const starterListing: PropertyListing = {
      id: 'listing-marina-38',
      title: 'Marina Bay Residences #38-02',
      address: '18 Marina Boulevard',
      specs: '3 Bed · 3 Bath · 1,980 sqft',
      rooms: [
        {
          id: 'room-living-1',
          name: 'Living Hall & Balcony',
          roomType: 'living_room',
          originalImageUrl: '/samples/sg-condo-living.png',
          variants: [],
          activeVariantId: null,
          videos: [],
        },
        {
          id: 'room-master-2',
          name: 'Master Bedroom Suite',
          roomType: 'bedroom',
          originalImageUrl: '/samples/sg-condo-bedroom.png',
          variants: [],
          activeVariantId: null,
          videos: [],
        },
        {
          id: 'room-dining-3',
          name: 'Dining & Dry Kitchen',
          roomType: 'dining_room',
          originalImageUrl: '/samples/sg-condo-dining.png',
          variants: [],
          activeVariantId: null,
          videos: [],
        },
      ],
    };

    setListings([starterListing]);
    setActiveListingId(starterListing.id);
    setActiveRoomId(starterListing.rooms[0].id);
  }, []);

  const handleSaveApiKey = (nextKey: string) => {
    setApiKey(nextKey);
    if (nextKey) {
      window.localStorage.setItem('propstage_gemini_api_key', nextKey);
    } else {
      window.localStorage.removeItem('propstage_gemini_api_key');
    }
  };

  const activeListing =
    listings.find((l) => l.id === activeListingId) || listings[0] || null;
  const activeRoom =
    activeListing?.rooms.find((r) => r.id === activeRoomId) ||
    activeListing?.rooms[0] ||
    null;
  const activeVariant =
    activeRoom?.variants.find((v) => v.id === activeRoom.activeVariantId) ||
    activeRoom?.variants[0] ||
    null;

  const isApiConnected = Boolean(apiKey || hasServerKey);

  // Helper to update the active room immutably
  const updateActiveRoom = (updater: (room: RoomPhoto) => RoomPhoto) => {
    if (!activeListing || !activeRoom) return;
    setListings((prev) =>
      prev.map((listing) =>
        listing.id !== activeListing.id
          ? listing
          : {
              ...listing,
              rooms: listing.rooms.map((r) => (r.id === activeRoom.id ? updater(r) : r)),
            }
      )
    );
  };

  // Multi-photo property upload handler
  const handleUploadPropertyPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0 || !activeListing) return;
    const newRooms: RoomPhoto[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await normalizeUploadedImage(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
      const lower = cleanName.toLowerCase();

      let guessedType: RoomType = 'living_room';
      if (lower.includes('bed') || lower.includes('master')) guessedType = 'bedroom';
      else if (lower.includes('din')) guessedType = 'dining_room';
      else if (lower.includes('kitch')) guessedType = 'kitchen';
      else if (lower.includes('stud') || lower.includes('office')) guessedType = 'home_office';
      else if (lower.includes('balc') || lower.includes('patio')) guessedType = 'balcony';
      else if (lower.includes('bath') || lower.includes('toilet')) guessedType = 'bathroom';

      newRooms.push({
        id: `room-${Date.now()}-${i}`,
        name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
        roomType: guessedType,
        originalImageUrl: dataUrl,
        variants: [],
        activeVariantId: null,
        videos: [],
      });
    }

    if (newRooms.length === 0) return;

    setListings((prev) =>
      prev.map((l) =>
        l.id !== activeListing.id ? l : { ...l, rooms: [...newRooms, ...l.rooms] }
      )
    );
    setActiveRoomId(newRooms[0].id);
    setActiveTab('staging');
  };

  // Create new property listing
  const handleCreateListing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListingTitle.trim()) return;
    const id = `listing-${Date.now()}`;
    const created: PropertyListing = {
      id,
      title: newListingTitle.trim(),
      address: '',
      specs: newListingSpecs.trim() || 'Residential Property',
      rooms: [],
    };
    setListings((prev) => [created, ...prev]);
    setActiveListingId(id);
    setActiveRoomId('');
    setNewListingTitle('');
    setNewListingSpecs('');
    setIsAddingListing(false);
  };

  // Generate AI Virtual Staging
  const handleGenerateStaging = async () => {
    if (!activeRoom) return;
    setStagingError(null);
    setIsStaging(true);

    try {
      const encodedRoomImage = await ensureImageDataUrl(activeRoom.originalImageUrl);
      const res = await fetch('/api/stage', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({
          roomImageDataUrl: encodedRoomImage,
          roomType: activeRoom.roomType,
          stylePresetId: selectedPresetId,
          customStylePrompt: customPrompt,
          referenceImageDataUrl: referenceImageUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Virtual staging request failed.');
      }

      const presetObj = STAGING_STYLE_PRESETS.find((p) => p.id === selectedPresetId);
      const labelParts: string[] = [];
      if (presetObj && selectedPresetId !== 'custom') {
        labelParts.push(presetObj.name);
      }
      if (referenceImageUrl) {
        labelParts.push(labelParts.length ? '+ Ref Photo' : 'Example Style Match');
      }
      if (!labelParts.length && customPrompt.trim()) {
        labelParts.push(
          customPrompt.trim().length > 24
            ? `${customPrompt.trim().slice(0, 24)}…`
            : customPrompt.trim()
        );
      }

      const alignedStagedImage = await alignOrientationToOriginal(
        activeRoom.originalImageUrl,
        data.stagedImageDataUrl
      );

      const newVariant: StagedVariant = {
        id: `var-${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        stylePresetId: selectedPresetId,
        styleLabel: labelParts.join(' ') || 'Custom Staged',
        customPrompt: customPrompt.trim() || undefined,
        referenceImageDataUrl: referenceImageUrl || undefined,
        imageUrl: alignedStagedImage,
        aiNotes: data.notes,
      };

      updateActiveRoom((r) => ({
        ...r,
        variants: [newVariant, ...r.variants],
        activeVariantId: newVariant.id,
      }));
    } catch (err: unknown) {
      setStagingError(err instanceof Error ? err.message : 'Unexpected staging error.');
    } finally {
      setIsStaging(false);
    }
  };

  // Generate a true Gemini 360° panorama for any room by ID (used in both 3D view & Multi-Room 360° Video Tour)
  const handleGenerateRoomPanorama = async (roomId: string): Promise<string | null> => {
    if (!activeListing) return null;
    const room = activeListing.rooms.find((r) => r.id === roomId);
    if (!room) return null;

    const currentVar =
      room.variants.find((v) => v.id === room.activeVariantId) || room.variants[0] || null;
    const targetImg = currentVar?.imageUrl || room.originalImageUrl;

    const encodedTargetImg = await ensureImageDataUrl(targetImg);
    const res = await fetch('/api/depth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
      },
      body: JSON.stringify({
        imageDataUrl: encodedTargetImg,
        mode: 'panorama',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Failed to generate 360° room panorama.');
    }

    const panoDataUrl: string = data.resultDataUrl;

    setListings((prev) =>
      prev.map((listing) =>
        listing.id !== activeListing.id
          ? listing
          : {
              ...listing,
              rooms: listing.rooms.map((r) => {
                if (r.id !== roomId) return r;
                const existingVar =
                  r.variants.find((v) => v.id === r.activeVariantId) || r.variants[0] || null;
                if (existingVar) {
                  return {
                    ...r,
                    variants: r.variants.map((v) =>
                      v.id === existingVar.id ? { ...v, panoramaUrl: panoDataUrl } : v
                    ),
                  };
                }
                const newVar: StagedVariant = {
                  id: `var-${Date.now()}-${roomId}`,
                  createdAt: new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                  stylePresetId: 'original',
                  styleLabel: 'Original Room (360° Ready)',
                  imageUrl: r.originalImageUrl,
                  panoramaUrl: panoDataUrl,
                };
                return {
                  ...r,
                  variants: [newVar, ...r.variants],
                  activeVariantId: newVar.id,
                };
              }),
            }
      )
    );

    return panoDataUrl;
  };

  // Generate AI Depth Map or 360° Panorama for the active 3D view
  const handleGenerateAi3DAsset = async (mode: 'depth' | 'panorama') => {
    if (!activeRoom) return;
    const targetImg = activeVariant?.imageUrl || activeRoom.originalImageUrl;
    setIsGenerating3DAsset(mode);
    setStagingError(null);

    try {
      if (mode === 'panorama') {
        await handleGenerateRoomPanorama(activeRoom.id);
        return;
      }

      const encodedTargetImg = await ensureImageDataUrl(targetImg);
      const res = await fetch('/api/depth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({
          imageDataUrl: encodedTargetImg,
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || `Failed to generate ${mode}.`);
      }

      if (activeVariant) {
        updateActiveRoom((r) => ({
          ...r,
          variants: r.variants.map((v) =>
            v.id === activeVariant.id
              ? {
                  ...v,
                  depthMapUrl: data.resultDataUrl,
                }
              : v
          ),
        }));
      } else {
        const baseVar: StagedVariant = {
          id: `var-${Date.now()}`,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          stylePresetId: 'original',
          styleLabel: 'Original Room (3D Enhanced)',
          imageUrl: activeRoom.originalImageUrl,
          depthMapUrl: data.resultDataUrl,
        };
        updateActiveRoom((r) => ({
          ...r,
          variants: [baseVar, ...r.variants],
          activeVariantId: baseVar.id,
        }));
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to generate AI 3D asset.');
    } finally {
      setIsGenerating3DAsset(null);
    }
  };

  const handleAddRoomVideo = (roomId: string, video: VideoMockup) => {
    if (!activeListing) return;
    setListings((prev) =>
      prev.map((l) =>
        l.id !== activeListing.id
          ? l
          : {
              ...l,
              rooms: l.rooms.map((r) =>
                r.id === roomId ? { ...r, videos: [video, ...r.videos] } : r
              ),
            }
      )
    );
  };

  const handleAddCombinedVideo = (video: VideoMockup) => {
    if (!activeListing) return;
    setListings((prev) =>
      prev.map((l) =>
        l.id !== activeListing.id
          ? l
          : {
              ...l,
              combinedVideos: [video, ...(l.combinedVideos || [])],
            }
      )
    );
  };

  const handleDeleteRoom = (roomId: string) => {
    if (!activeListing) return;
    const remaining = activeListing.rooms.filter((r) => r.id !== roomId);
    setListings((prev) =>
      prev.map((l) => (l.id === activeListing.id ? { ...l, rooms: remaining } : l))
    );
    if (activeRoomId === roomId) {
      setActiveRoomId(remaining[0]?.id || '');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0d10]">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 bg-[#0e1116]/90 backdrop-blur-xl px-5 py-3">
        {/* Brand + Listing Switcher */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#e4c696] to-[#b5894c] text-[#0b0d10] shadow-md shadow-[#d4af7a]/20">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-white">PropStage AI</span>
                <span className="rounded-full border border-[#d4af7a]/35 bg-[#d4af7a]/10 px-2 py-0.5 text-[10px] font-medium text-[#e6c896]">
                  Agent Studio
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 hidden sm:block">
                Virtual Staging · Interactive 3D · Veo Video Tours
              </p>
            </div>
          </div>

          <div className="h-6 w-px bg-white/10 hidden md:block" />

          {/* Active Property Selector */}
          {listings.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={activeListing?.id || ''}
                onChange={(e) => {
                  const next = listings.find((l) => l.id === e.target.value);
                  setActiveListingId(e.target.value);
                  setActiveRoomId(next?.rooms[0]?.id || '');
                }}
                className="rounded-xl border border-white/12 bg-[#141820] px-3 py-1.5 text-xs font-medium text-white focus:border-[#d4af7a] focus:outline-none"
              >
                {listings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} ({l.rooms.length} {l.rooms.length === 1 ? 'room' : 'rooms'})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setIsAddingListing((v) => !v)}
                title="Create New Property Listing"
                className="inline-flex items-center gap-1 rounded-xl border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-neutral-200 hover:border-[#d4af7a]/50 hover:text-white transition"
              >
                <FolderPlus className="h-3.5 w-3.5 text-[#d4af7a]" />
                <span className="hidden xl:inline">New Listing</span>
              </button>
            </div>
          )}
        </div>

        {/* Center 3-Mode Studio Switcher */}
        <nav className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#141820] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('staging')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'staging'
                ? 'bg-[#d4af7a] text-[#0b0d10] shadow'
                : 'text-neutral-300 hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            1. Mockup Styling
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('view3d')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'view3d'
                ? 'bg-[#d4af7a] text-[#0b0d10] shadow'
                : 'text-neutral-300 hover:text-white'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            2. 3D Room View
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('video')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'video'
                ? 'bg-[#d4af7a] text-[#0b0d10] shadow'
                : 'text-neutral-300 hover:text-white'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            3. Video Mockup
          </button>
        </nav>

        {/* Right API Key Connection Button */}
        <button
          type="button"
          onClick={() => setIsKeyModalOpen(true)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-medium transition ${
            isApiConnected
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
              : 'border-amber-400/45 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20'
          }`}
        >
          {isApiConnected ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Gemini API Ready
            </>
          ) : (
            <>
              <KeyRound className="h-3.5 w-3.5 text-amber-300" />
              Connect API Key
            </>
          )}
        </button>
      </header>

      {/* Quick Inline New Property Banner */}
      {isAddingListing && (
        <form
          onSubmit={handleCreateListing}
          className="flex flex-wrap items-center gap-3 border-b border-[#d4af7a]/25 bg-[#151922] px-5 py-3"
        >
          <span className="text-xs font-semibold text-[#e6c896]">New Property Listing:</span>
          <input
            type="text"
            required
            value={newListingTitle}
            onChange={(e) => setNewListingTitle(e.target.value)}
            placeholder="Property Name (e.g. Sentosa Cove Villa #08)"
            className="rounded-lg border border-white/15 bg-[#0b0d10] px-3 py-1.5 text-xs text-white focus:border-[#d4af7a] focus:outline-none w-64"
          />
          <input
            type="text"
            value={newListingSpecs}
            onChange={(e) => setNewListingSpecs(e.target.value)}
            placeholder="Specs (e.g. 4 Bed · 3,200 sqft)"
            className="rounded-lg border border-white/15 bg-[#0b0d10] px-3 py-1.5 text-xs text-white focus:border-[#d4af7a] focus:outline-none w-52"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#d4af7a] px-3.5 py-1.5 text-xs font-semibold text-[#0b0d10] hover:bg-[#e5c799]"
          >
            Create Listing
          </button>
          <button
            type="button"
            onClick={() => setIsAddingListing(false)}
            className="text-xs text-neutral-400 hover:text-white"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Main Studio Body */}
      <main className="flex flex-1 flex-col lg:flex-row gap-4 p-4 max-w-[1680px] w-full mx-auto">
        {/* Left Sidebar: Property Rooms & Upload */}
        <section className="w-full lg:w-64 shrink-0 flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#12151b] p-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                Property Rooms
              </h2>
              {activeListing && (
                <p className="text-[11px] text-neutral-500 truncate max-w-[180px]">
                  {activeListing.specs}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => roomUploadInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#d4af7a]/15 px-2.5 py-1 text-xs font-semibold text-[#e6c896] hover:bg-[#d4af7a]/25 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Upload
            </button>
          </div>

          <input
            ref={roomUploadInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              handleUploadPropertyPhotos(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />

          {/* Dropzone for Property Photos */}
          <div
            onClick={() => roomUploadInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleUploadPropertyPhotos(e.dataTransfer.files);
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#d4af7a]/35 bg-[#0b0d10]/70 px-3 py-3 text-center hover:border-[#d4af7a] hover:bg-[#d4af7a]/5 transition"
          >
            <Upload className="h-4 w-4 text-[#d4af7a]" />
            <span className="text-xs font-medium text-neutral-200">
              Upload Property Photos
            </span>
            <span className="text-[10px] text-neutral-500">JPG, PNG, WebP (Multiple OK)</span>
          </div>

          {/* Room Cards List */}
          <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto flex-1 pr-0.5">
            {activeListing?.rooms.map((room) => {
              const isSelected = room.id === activeRoom?.id;
              const previewSrc =
                room.variants.find((v) => v.id === room.activeVariantId)?.imageUrl ||
                room.variants[0]?.imageUrl ||
                room.originalImageUrl;
              const roomTypeLabel =
                ROOM_TYPES.find((rt) => rt.id === room.roomType)?.label || room.roomType;

              return (
                <div
                  key={room.id}
                  onClick={() => setActiveRoomId(room.id)}
                  className={`group relative flex lg:flex-row items-center gap-2.5 rounded-xl border p-2 cursor-pointer shrink-0 w-56 lg:w-full transition ${
                    isSelected
                      ? 'border-[#d4af7a] bg-[#d4af7a]/10'
                      : 'border-white/8 bg-[#0b0d10]/60 hover:border-white/20'
                  }`}
                >
                  <img
                    src={previewSrc}
                    alt={room.name}
                    className="h-14 w-18 rounded-lg object-cover shrink-0 border border-white/10"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-white truncate">{room.name}</div>
                    <div className="text-[10px] text-neutral-400 truncate">{roomTypeLabel}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px]">
                      <span className="rounded bg-white/8 px-1.5 py-0.5 text-neutral-300">
                        {room.variants.length} styled
                      </span>
                      {room.videos.length > 0 && (
                        <span className="rounded bg-[#d4af7a]/20 px-1.5 py-0.5 text-[#e6c896]">
                          {room.videos.length} video
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteRoom(room.id);
                    }}
                    title="Remove room"
                    className="opacity-0 group-hover:opacity-100 rounded-md p-1 text-neutral-500 hover:text-rose-400 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Main Workspace Stage */}
        {!activeRoom ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#12151b]/60 p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#d4af7a]/15 text-[#d4af7a] mb-4">
              <ImagePlus className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-semibold text-white">
              Upload your first property room photo
            </h2>
            <p className="mt-1 max-w-md text-xs text-neutral-400 leading-relaxed">
              Upload empty, cluttered, or under-construction listing photos to generate virtual
              staging mockups, interactive Three.js 3D views, and video walkthroughs.
            </p>
            <button
              type="button"
              onClick={() => roomUploadInputRef.current?.click()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#d4af7a] px-5 py-2.5 text-xs font-semibold text-[#0b0d10] hover:bg-[#e5c799] transition"
            >
              <Upload className="h-4 w-4" />
              Select Property Images
            </button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-4 min-w-0">
            {/* Active Variation Switcher Bar (shared across Staging, 3D, and Video tabs) */}
            {activeRoom.variants.length > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#12151b] px-3.5 py-2 overflow-x-auto">
                <div className="flex items-center gap-2 shrink-0">
                  <Layers className="h-3.5 w-3.5 text-[#d4af7a]" />
                  <span className="text-xs font-medium text-neutral-300">Staged Styles:</span>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {activeRoom.variants.map((variant) => {
                    const selected = activeVariant?.id === variant.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() =>
                          updateActiveRoom((r) => ({ ...r, activeVariantId: variant.id }))
                        }
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-medium shrink-0 transition ${
                          selected
                            ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                            : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
                        }`}
                      >
                        <img
                          src={variant.imageUrl}
                          alt={variant.styleLabel}
                          className="h-5 w-7 rounded object-cover"
                        />
                        <span>{variant.styleLabel}</span>
                        <span className="text-[10px] text-neutral-500">{variant.createdAt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 1: 2D STAGING + 3-WAY STYLE SELECTOR */}
            {activeTab === 'staging' && (
              <div className="grid flex-1 grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-8 flex flex-col">
                  <BeforeAfterSlider
                    beforeUrl={activeRoom.originalImageUrl}
                    afterUrl={activeVariant?.imageUrl}
                    afterLabel={activeVariant?.styleLabel}
                    roomName={activeRoom.name}
                  />
                </div>
                <div className="xl:col-span-4">
                  <StagingControlPanel
                    roomType={activeRoom.roomType}
                    onChangeRoomType={(rt) =>
                      updateActiveRoom((r) => ({ ...r, roomType: rt }))
                    }
                    selectedPresetId={selectedPresetId}
                    onChangePresetId={setSelectedPresetId}
                    customPrompt={customPrompt}
                    onChangeCustomPrompt={setCustomPrompt}
                    referenceImageUrl={referenceImageUrl}
                    onChangeReferenceImage={setReferenceImageUrl}
                    isGenerating={isStaging}
                    onGenerateStaging={handleGenerateStaging}
                    errorMessage={stagingError}
                    onOpenApiKeyModal={() => setIsKeyModalOpen(true)}
                  />
                </div>
              </div>
            )}

            {/* TAB 2: INTERACTIVE THREE.JS 3D SPATIAL VIEW */}
            {activeTab === 'view3d' && (
              <div className="flex-1 flex flex-col">
                <Room3DViewer
                  imageUrl={activeVariant?.imageUrl || activeRoom.originalImageUrl}
                  styleLabel={activeVariant?.styleLabel || 'Original Unstaged Photo'}
                  aiDepthMapUrl={activeVariant?.depthMapUrl}
                  aiPanoramaUrl={activeVariant?.panoramaUrl}
                  onGenerateAiAsset={handleGenerateAi3DAsset}
                  isGeneratingAsset={isGenerating3DAsset}
                />
              </div>
            )}

            {/* TAB 3: VEO AI & 360° INSIDE-ROOM VIDEO MOCKUP STUDIO */}
            {activeTab === 'video' && (
              <div className="flex-1">
                <VideoMockupStudio
                  activeRoom={activeRoom}
                  allRooms={activeListing?.rooms || [activeRoom]}
                  combinedVideos={activeListing?.combinedVideos || []}
                  originalImageUrl={activeRoom.originalImageUrl}
                  stagedImageUrl={activeVariant?.imageUrl || activeRoom.originalImageUrl}
                  styleLabel={activeVariant?.styleLabel || 'Original Unstaged'}
                  propertyTitle={activeListing?.title || 'Featured Property'}
                  onSelectRoom={setActiveRoomId}
                  onAddRoomVideo={handleAddRoomVideo}
                  onAddCombinedVideo={handleAddCombinedVideo}
                  onGenerateRoomPanorama={handleGenerateRoomPanorama}
                  apiKey={apiKey}
                  onOpenApiKeyModal={() => setIsKeyModalOpen(true)}
                />
              </div>
            )}
          </div>
        )}
      </main>

      {/* Gemini API Key Configuration Modal */}
      <ApiKeyModal
        isOpen={isKeyModalOpen}
        onClose={() => setIsKeyModalOpen(false)}
        apiKey={apiKey}
        hasServerKey={hasServerKey}
        onSaveKey={handleSaveApiKey}
      />
    </div>
  );
}
