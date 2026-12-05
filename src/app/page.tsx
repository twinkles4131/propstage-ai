'use client';

import React, { useEffect, useState } from 'react';
import {
  Box,
  Building2,
  Camera,
  CheckCircle2,
  Film,
  FolderPlus,
  ImagePlus,
  KeyRound,
  Layers,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  ActiveStudioTab,
  FacilityPhoto,
  PropertyListing,
  PropertySector,
  PropertySubType,
  RoomPhoto,
  RoomType,
  StagedVariant,
  VideoMockup,
} from '@/types/staging';
import {
  getPresetsForSector,
  getRoomTypesForSector,
  getWalkthroughPriority,
  PROPERTY_SECTORS,
  PROPERTY_SUBTYPES,
  STAGING_STYLE_PRESETS,
} from '@/lib/styles-catalog';
import { alignOrientationToOriginal, ensureImageDataUrl } from '@/lib/image-utils';
import ApiKeyModal from '@/components/ApiKeyModal';
import PropertySidebar from '@/components/PropertySidebar';
import BeforeAfterSlider from '@/components/BeforeAfterSlider';
import StagingControlPanel from '@/components/StagingControlPanel';
import Room3DViewer from '@/components/Room3DViewer';
import VideoMockupStudio from '@/components/VideoMockupStudio';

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

function guessRoomTypeFromFilename(filename: string, sector: PropertySector): RoomType {
  const lower = filename.toLowerCase();
  if (lower.includes('bath') || lower.includes('toilet') || lower.includes('wc') || lower.includes('wash')) {
    return 'bathroom';
  }
  if (sector === 'commercial') {
    if (lower.includes('recep') || lower.includes('lobby')) return 'reception';
    if (lower.includes('board') || lower.includes('meet') || lower.includes('conf')) return 'boardroom';
    if (lower.includes('dir') || lower.includes('ceo') || lower.includes('exec')) return 'director_office';
    if (lower.includes('retail') || lower.includes('shop')) return 'retail_floor';
    if (lower.includes('cafe') || lower.includes('fnb') || lower.includes('din')) return 'fnb_dining';
    if (lower.includes('pantry') || lower.includes('break')) return 'pantry';
    return 'open_office';
  }
  if (sector === 'industrial') {
    if (lower.includes('ware') || lower.includes('rack')) return 'warehouse_floor';
    if (lower.includes('lab') || lower.includes('clean') || lower.includes('rnd')) return 'rnd_cleanroom';
    if (lower.includes('mezz') || lower.includes('office')) return 'mezzanine_office';
    if (lower.includes('show')) return 'industrial_showroom';
    if (lower.includes('load') || lower.includes('bay')) return 'loading_bay';
    return 'b1_production';
  }
  // Residential
  if (lower.includes('master')) return 'bedroom';
  if (lower.includes('bed') || lower.includes('guest')) return 'common_bedroom';
  if (lower.includes('din')) return 'dining_room';
  if (lower.includes('kitch') || lower.includes('yard')) return 'kitchen';
  if (lower.includes('stud') || lower.includes('office')) return 'home_office';
  if (lower.includes('balc') || lower.includes('patio') || lower.includes('pes')) return 'balcony';
  if (lower.includes('util') || lower.includes('bomb') || lower.includes('shelter')) return 'utility';
  return 'living_room';
}

function buildDefaultSlotsForCounts(
  sector: PropertySector,
  roomCount: number,
  toiletCount: number
): RoomPhoto[] {
  const slots: RoomPhoto[] = [];
  const stamp = Date.now();

  if (sector === 'residential') {
    slots.push({
      id: `slot-living-${stamp}`,
      name: 'Living & Dining Hall',
      roomType: 'living_room',
      originalImageUrl: '',
      includeInTour: true,
      variants: [],
      activeVariantId: null,
      videos: [],
    });
    slots.push({
      id: `slot-kitchen-${stamp}`,
      name: 'Kitchen',
      roomType: 'kitchen',
      originalImageUrl: '',
      includeInTour: true,
      variants: [],
      activeVariantId: null,
      videos: [],
    });
    for (let i = 1; i <= roomCount; i++) {
      slots.push({
        id: `slot-bed-${stamp}-${i}`,
        name: i === 1 ? 'Master Bedroom' : `Bedroom ${i}`,
        roomType: i === 1 ? 'bedroom' : 'common_bedroom',
        originalImageUrl: '',
        includeInTour: true,
        variants: [],
        activeVariantId: null,
        videos: [],
      });
    }
  } else if (sector === 'commercial') {
    for (let i = 1; i <= Math.max(1, roomCount); i++) {
      const defaults: { name: string; rt: RoomType }[] = [
        { name: 'Reception & Lounge', rt: 'reception' },
        { name: 'Main Open Workspace', rt: 'open_office' },
        { name: 'Boardroom / Meeting Room', rt: 'boardroom' },
        { name: 'Director Suite', rt: 'director_office' },
        { name: 'Pantry & Breakout', rt: 'pantry' },
      ];
      const pick = defaults[i - 1] || { name: `Zone ${i}`, rt: 'open_office' };
      slots.push({
        id: `slot-comm-${stamp}-${i}`,
        name: pick.name,
        roomType: pick.rt,
        originalImageUrl: '',
        includeInTour: true,
        variants: [],
        activeVariantId: null,
        videos: [],
      });
    }
  } else {
    for (let i = 1; i <= Math.max(1, roomCount); i++) {
      const defaults: { name: string; rt: RoomType }[] = [
        { name: 'Main Production / Warehouse Floor', rt: 'b1_production' },
        { name: 'Ancillary Mezzanine Office', rt: 'mezzanine_office' },
        { name: 'Showroom / R&D Zone', rt: 'industrial_showroom' },
        { name: 'Loading & Staging Bay', rt: 'loading_bay' },
      ];
      const pick = defaults[i - 1] || { name: `Industrial Zone ${i}`, rt: 'warehouse_floor' };
      slots.push({
        id: `slot-ind-${stamp}-${i}`,
        name: pick.name,
        roomType: pick.rt,
        originalImageUrl: '',
        includeInTour: true,
        variants: [],
        activeVariantId: null,
        videos: [],
      });
    }
  }

  for (let t = 1; t <= toiletCount; t++) {
    slots.push({
      id: `slot-bath-${stamp}-${t}`,
      name:
        sector === 'residential' && t === 1
          ? 'Master Bathroom'
          : sector === 'residential'
            ? `Common Toilet ${t}`
            : `Washroom ${t}`,
      roomType: 'bathroom',
      originalImageUrl: '',
      includeInTour: true,
      variants: [],
      activeVariantId: null,
      videos: [],
    });
  }

  return slots;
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
  const [isAnalyzingFloorPlan, setIsAnalyzingFloorPlan] = useState<boolean>(false);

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
  const [newSector, setNewSector] = useState<PropertySector>('residential');
  const [newSubType, setNewSubType] = useState<PropertySubType>('hdb');
  const [newRoomCount, setNewRoomCount] = useState<number>(3);
  const [newToiletCount, setNewToiletCount] = useState<number>(2);
  const [newListingSpecs, setNewListingSpecs] = useState<string>('');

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
      sector: 'residential',
      subType: 'condo',
      address: '18 Marina Boulevard',
      specs: '3 Bed · 2 Bath · 1,980 sqft',
      roomCount: 3,
      toiletCount: 2,
      rooms: [
        {
          id: 'room-living-1',
          name: 'Living Hall & Balcony',
          roomType: 'living_room',
          originalImageUrl: '/samples/sg-condo-living.png',
          includeInTour: true,
          variants: [],
          activeVariantId: null,
          videos: [],
        },
        {
          id: 'room-dining-3',
          name: 'Dining & Dry Kitchen',
          roomType: 'dining_room',
          originalImageUrl: '/samples/sg-condo-dining.png',
          includeInTour: true,
          variants: [],
          activeVariantId: null,
          videos: [],
        },
        {
          id: 'room-master-2',
          name: 'Master Bedroom Suite',
          roomType: 'bedroom',
          originalImageUrl: '/samples/sg-condo-bedroom.png',
          includeInTour: true,
          variants: [],
          activeVariantId: null,
          videos: [],
        },
      ],
      facilities: [],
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

  // Prefer an uploaded room when activeRoomId is unset
  const activeRoom =
    activeListing?.rooms.find((r) => r.id === activeRoomId) ||
    activeListing?.rooms.find((r) => Boolean(r.originalImageUrl)) ||
    activeListing?.rooms[0] ||
    null;

  const realVariants = activeRoom?.variants.filter((v) => v.stylePresetId !== 'original') || [];
  const activeVariant =
    realVariants.find((v) => v.id === activeRoom?.activeVariantId) ||
    realVariants[0] ||
    null;

  // Keep selectedPresetId valid when switching sectors
  useEffect(() => {
    if (!activeListing) return;
    if (selectedPresetId === 'custom') return;
    const presets = getPresetsForSector(activeListing.sector);
    if (!presets.some((p) => p.id === selectedPresetId)) {
      setSelectedPresetId(presets[0]?.id || 'custom');
    }
  }, [activeListing, selectedPresetId]);

  const isApiConnected = Boolean(apiKey || hasServerKey);

  const updateActiveListing = (updater: (l: PropertyListing) => PropertyListing) => {
    if (!activeListing) return;
    setListings((prev) =>
      prev.map((l) => (l.id === activeListing.id ? updater(l) : l))
    );
  };

  const updateActiveRoom = (updater: (room: RoomPhoto) => RoomPhoto) => {
    if (!activeListing || !activeRoom) return;
    updateActiveListing((listing) => ({
      ...listing,
      rooms: listing.rooms.map((r) => (r.id === activeRoom.id ? updater(r) : r)),
    }));
  };

  const handleChangeAddress = (address: string) => {
    updateActiveListing((l) => ({ ...l, address }));
  };

  const handleChangeCustomSubTypeLabel = (val: string) => {
    updateActiveListing((l) => ({ ...l, customSubTypeLabel: val }));
  };

  // Change sector & subtype on active listing (maps space types smartly, never turning rooms into toilets!)
  const handleChangeSectorAndSubType = (sector: PropertySector, subType: PropertySubType) => {
    const validRoomTypes = getRoomTypesForSector(sector);
    const primarySpaces = validRoomTypes.filter((r) => !r.isToilet && r.id !== 'other_space');
    const validIds = new Set(validRoomTypes.map((r) => r.id));

    updateActiveListing((l) => ({
      ...l,
      sector,
      subType,
      rooms: l.rooms.map((r, idx) => {
        if (validIds.has(r.roomType)) return r;
        const smartFallback =
          primarySpaces[idx % Math.max(1, primarySpaces.length)]?.id ||
          validRoomTypes[0]?.id ||
          'living_room';
        return { ...r, roomType: smartFallback };
      }),
    }));
  };

  // Update room & toilet counts (and optionally sync empty placeholder slots!)
  const handleChangeCounts = (
    roomCount: number,
    toiletCount: number,
    syncSlots: boolean
  ) => {
    if (!activeListing) return;
    updateActiveListing((l) => {
      if (!syncSlots) {
        return { ...l, roomCount, toiletCount };
      }

      // Keep existing uploaded rooms, then append missing room / toilet slots up to requested counts
      const existingNonToilets = l.rooms.filter((r) => r.roomType !== 'bathroom');
      const existingToilets = l.rooms.filter((r) => r.roomType === 'bathroom');

      const nextRooms = [...l.rooms];
      const stamp = Date.now();

      const currentPrimaryCount =
        l.sector === 'residential'
          ? existingNonToilets.filter(
              (r) => r.roomType === 'bedroom' || r.roomType === 'common_bedroom'
            ).length
          : existingNonToilets.length;

      for (let i = currentPrimaryCount + 1; i <= roomCount; i++) {
        nextRooms.push({
          id: `sync-room-${stamp}-${i}`,
          name:
            l.sector === 'residential'
              ? i === 1
                ? 'Master Bedroom'
                : `Bedroom ${i}`
              : `Zone ${i}`,
          roomType:
            l.sector === 'residential'
              ? i === 1
                ? 'bedroom'
                : 'common_bedroom'
              : l.sector === 'commercial'
                ? 'open_office'
                : 'b1_production',
          originalImageUrl: '',
          includeInTour: true,
          variants: [],
          activeVariantId: null,
          videos: [],
        });
      }

      for (let t = existingToilets.length + 1; t <= toiletCount; t++) {
        nextRooms.push({
          id: `sync-bath-${stamp}-${t}`,
          name:
            l.sector === 'residential' && t === 1
              ? 'Master Bathroom'
              : `Bathroom / Toilet ${t}`,
          roomType: 'bathroom',
          originalImageUrl: '',
          includeInTour: true,
          variants: [],
          activeVariantId: null,
          videos: [],
        });
      }

      return {
        ...l,
        roomCount,
        toiletCount,
        specs: `${roomCount} ${
          l.sector === 'residential' ? 'Bed' : 'Zones'
        } · ${toiletCount} Bath`,
        rooms: nextRooms,
      };
    });
  };

  // Floor Plan Upload & AI Auto-Detection
  const handleUploadFloorPlan = async (file: File) => {
    const dataUrl = await normalizeUploadedImage(file);
    updateActiveListing((l) => ({
      ...l,
      floorPlanImageUrl: dataUrl,
      floorPlanSummary: undefined,
    }));
  };

  const handleRemoveFloorPlan = () => {
    updateActiveListing((l) => ({
      ...l,
      floorPlanImageUrl: undefined,
      floorPlanSummary: undefined,
    }));
  };

  const handleAnalyzeFloorPlan = async () => {
    if (!activeListing?.floorPlanImageUrl) return;
    setIsAnalyzingFloorPlan(true);
    setStagingError(null);

    try {
      const encodedPlan = await ensureImageDataUrl(activeListing.floorPlanImageUrl);
      const res = await fetch('/api/floorplan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({
          floorPlanDataUrl: encodedPlan,
          sector: activeListing.sector,
          subType: activeListing.subType,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Floor plan analysis failed.');
      }

      const detectedSpaces: { name: string; roomType: RoomType }[] = data.spaces || [];

      updateActiveListing((l) => {
        // Match already-uploaded photos into the detected floor-plan slots by roomType so no work is lost!
        const pool = [...l.rooms.filter((r) => Boolean(r.originalImageUrl))];
        const mergedRooms: RoomPhoto[] = detectedSpaces.map((sp, idx) => {
          const matchIdx = pool.findIndex((p) => p.roomType === sp.roomType);
          if (matchIdx !== -1) {
            const matched = pool.splice(matchIdx, 1)[0];
            return { ...matched, name: sp.name };
          }
          return {
            id: `fp-slot-${Date.now()}-${idx}`,
            name: sp.name,
            roomType: sp.roomType,
            originalImageUrl: '',
            includeInTour: true,
            variants: [],
            activeVariantId: null,
            videos: [],
          };
        });

        // Keep any leftover uploaded rooms at the end so nothing ever gets deleted
        const finalRooms = [...mergedRooms, ...pool];

        return {
          ...l,
          roomCount: data.roomCount ?? l.roomCount,
          toiletCount: data.toiletCount ?? l.toiletCount,
          specs: data.summarySpecs || l.specs,
          floorPlanSummary: `Detected ${detectedSpaces.length} spaces (${data.roomCount} rooms/zones, ${data.toiletCount} toilets)`,
          rooms: finalRooms.length > 0 ? finalRooms : l.rooms,
        };
      });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Floor plan analysis error.');
    } finally {
      setIsAnalyzingFloorPlan(false);
    }
  };

  // Single-slot photo upload
  const handleUploadPhotoForSlot = async (roomId: string, file: File) => {
    const dataUrl = await normalizeUploadedImage(file);
    updateActiveListing((l) => ({
      ...l,
      rooms: l.rooms.map((r) =>
        r.id === roomId ? { ...r, originalImageUrl: dataUrl, includeInTour: true } : r
      ),
    }));
    setActiveRoomId(roomId);
    setActiveTab('staging');
  };

  // Bulk multi-photo property upload (fills empty slots of matching type first, then adds new cards!)
  const handleUploadPropertyPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0 || !activeListing) return;
    const uploadedItems: { name: string; roomType: RoomType; dataUrl: string }[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await normalizeUploadedImage(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
      const guessedType = guessRoomTypeFromFilename(cleanName, activeListing.sector);
      uploadedItems.push({
        name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
        roomType: guessedType,
        dataUrl,
      });
    }

    if (uploadedItems.length === 0) return;

    let firstAssignedId = '';
    updateActiveListing((l) => {
      const updatedRooms = [...l.rooms];
      const extraRooms: RoomPhoto[] = [];

      uploadedItems.forEach((item, idx) => {
        // First try an empty slot with matching roomType, else any empty slot
        let emptyIdx = updatedRooms.findIndex(
          (r) => !r.originalImageUrl && r.roomType === item.roomType
        );
        if (emptyIdx === -1) {
          emptyIdx = updatedRooms.findIndex((r) => !r.originalImageUrl);
        }

        if (emptyIdx !== -1) {
          updatedRooms[emptyIdx] = {
            ...updatedRooms[emptyIdx],
            originalImageUrl: item.dataUrl,
            includeInTour: true,
          };
          if (!firstAssignedId) firstAssignedId = updatedRooms[emptyIdx].id;
        } else {
          const newId = `room-${Date.now()}-${idx}`;
          if (!firstAssignedId) firstAssignedId = newId;
          extraRooms.push({
            id: newId,
            name: item.name,
            roomType: item.roomType,
            originalImageUrl: item.dataUrl,
            includeInTour: true,
            variants: [],
            activeVariantId: null,
            videos: [],
          });
        }
      });

      return { ...l, rooms: [...updatedRooms, ...extraRooms] };
    });

    if (firstAssignedId) setActiveRoomId(firstAssignedId);
    setActiveTab('staging');
  };

  const handleAddEmptyRoomSlot = (isToilet = false) => {
    if (!activeListing) return;
    if (isToilet) {
      const toiletNum =
        activeListing.rooms.filter((r) => r.roomType === 'bathroom').length + 1;
      const newToilet: RoomPhoto = {
        id: `slot-bath-${Date.now()}`,
        name:
          activeListing.sector === 'residential'
            ? `Bathroom / Toilet ${toiletNum}`
            : `Washroom ${toiletNum}`,
        roomType: 'bathroom',
        originalImageUrl: '',
        includeInTour: true,
        variants: [],
        activeVariantId: null,
        videos: [],
      };
      updateActiveListing((l) => ({
        ...l,
        toiletCount: l.toiletCount + 1,
        rooms: [...l.rooms, newToilet],
      }));
      setActiveRoomId(newToilet.id);
      return;
    }

    // Smartly cycle space types instead of repeating "Living Hall" every time!
    const nonToilets = getRoomTypesForSector(activeListing.sector).filter(
      (r) => !r.isToilet && r.id !== 'other_space'
    );
    const existingCount = activeListing.rooms.filter(
      (r) => r.roomType !== 'bathroom'
    ).length;
    const pickedMeta =
      activeListing.sector === 'residential' && existingCount >= 3
        ? nonToilets.find((r) => r.id === 'common_bedroom') || nonToilets[0]
        : nonToilets[existingCount % Math.max(1, nonToilets.length)];

    const newSlot: RoomPhoto = {
      id: `slot-${Date.now()}`,
      name:
        activeListing.sector === 'residential' && pickedMeta?.id === 'common_bedroom'
          ? `Bedroom ${
              activeListing.rooms.filter(
                (r) => r.roomType === 'bedroom' || r.roomType === 'common_bedroom'
              ).length + 1
            }`
          : pickedMeta?.label || `Space ${existingCount + 1}`,
      roomType: pickedMeta?.id || 'living_room',
      originalImageUrl: '',
      includeInTour: true,
      variants: [],
      activeVariantId: null,
      videos: [],
    };
    updateActiveListing((l) => ({ ...l, rooms: [...l.rooms, newSlot] }));
    setActiveRoomId(newSlot.id);
  };

  const handleRenameRoom = (roomId: string, newName: string) => {
    updateActiveListing((l) => ({
      ...l,
      rooms: l.rooms.map((r) => (r.id === roomId ? { ...r, name: newName } : r)),
    }));
  };

  const handleChangeRoomTypeForSlot = (roomId: string, newType: RoomType) => {
    updateActiveListing((l) => ({
      ...l,
      rooms: l.rooms.map((r) => (r.id === roomId ? { ...r, roomType: newType } : r)),
    }));
  };

  // Facilities upload & delete
  const handleUploadFacilities = async (files: FileList | null) => {
    if (!files || files.length === 0 || !activeListing) return;
    const newFacs: FacilityPhoto[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.type.startsWith('image/')) continue;
      const dataUrl = await normalizeUploadedImage(f);
      const rawName = f.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
      newFacs.push({
        id: `fac-${Date.now()}-${i}`,
        name: rawName.charAt(0).toUpperCase() + rawName.slice(1),
        imageUrl: dataUrl,
        includeInTour: true,
      });
    }
    if (newFacs.length === 0) return;
    updateActiveListing((l) => ({
      ...l,
      facilities: [...l.facilities, ...newFacs],
    }));
  };

  const handleRenameFacility = (facId: string, name: string) => {
    updateActiveListing((l) => ({
      ...l,
      facilities: l.facilities.map((f) => (f.id === facId ? { ...f, name } : f)),
    }));
  };

  const handleDeleteFacility = (facId: string) => {
    updateActiveListing((l) => ({
      ...l,
      facilities: l.facilities.filter((f) => f.id !== facId),
    }));
  };

  // Tour compilation controls (checkbox + reorder + auto-sort)
  const handleToggleRoomInTour = (roomId: string, include: boolean) => {
    updateActiveListing((l) => ({
      ...l,
      rooms: l.rooms.map((r) => (r.id === roomId ? { ...r, includeInTour: include } : r)),
    }));
  };

  const handleReorderRoom = (roomId: string, direction: 'up' | 'down') => {
    updateActiveListing((l) => {
      const idx = l.rooms.findIndex((r) => r.id === roomId);
      if (idx === -1) return l;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= l.rooms.length) return l;
      const copy = [...l.rooms];
      const [moved] = copy.splice(idx, 1);
      copy.splice(swapIdx, 0, moved);
      return { ...l, rooms: copy };
    });
  };

  const handleAutoSortRoomsForTour = () => {
    updateActiveListing((l) => ({
      ...l,
      rooms: [...l.rooms].sort(
        (a, b) => getWalkthroughPriority(a.roomType) - getWalkthroughPriority(b.roomType)
      ),
    }));
  };

  // Create new property listing (with Sector, Sub-Type, Room & Toilet slots!)
  const handleCreateListing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListingTitle.trim()) return;
    const id = `listing-${Date.now()}`;
    const starterSlots = buildDefaultSlotsForCounts(
      newSector,
      newRoomCount,
      newToiletCount
    );
    const created: PropertyListing = {
      id,
      title: newListingTitle.trim(),
      sector: newSector,
      subType: newSubType,
      address: '',
      specs:
        newListingSpecs.trim() ||
        `${newRoomCount} ${
          newSector === 'residential' ? 'Bed' : 'Zones'
        } · ${newToiletCount} Bath`,
      roomCount: newRoomCount,
      toiletCount: newToiletCount,
      rooms: starterSlots,
      facilities: [],
    };
    setListings((prev) => [created, ...prev]);
    setActiveListingId(id);
    setActiveRoomId(starterSlots[0]?.id || '');
    setNewListingTitle('');
    setNewListingSpecs('');
    setIsAddingListing(false);
  };

  // Generate AI Virtual Staging
  const handleGenerateStaging = async () => {
    if (!activeRoom || !activeRoom.originalImageUrl || !activeListing) return;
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
          sector: activeListing.sector,
          subType: activeListing.subType,
          customSubTypeLabel: activeListing.customSubTypeLabel || '',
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

  // Generate Gemini 360° Rear Wall for a room
  const handleGenerateRoomPanorama = async (roomId: string): Promise<string | null> => {
    if (!activeListing) return null;
    const room = activeListing.rooms.find((r) => r.id === roomId);
    if (!room || !room.originalImageUrl) return null;

    const realRoomVars = room.variants.filter((v) => v.stylePresetId !== 'original');
    const currentVar =
      realRoomVars.find((v) => v.id === room.activeVariantId) || realRoomVars[0] || null;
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
      throw new Error(data.message || 'Failed to generate 360° rear wall.');
    }

    const panoDataUrl: string = data.resultDataUrl;

    updateActiveListing((listing) => ({
      ...listing,
      rooms: listing.rooms.map((r) => {
        if (r.id !== roomId) return r;
        const stagedVars = r.variants.filter((v) => v.stylePresetId !== 'original');
        const existingVar =
          stagedVars.find((v) => v.id === r.activeVariantId) || stagedVars[0] || null;
        if (existingVar) {
          return {
            ...r,
            variants: r.variants.map((v) =>
              v.id === existingVar.id ? { ...v, panoramaUrl: panoDataUrl } : v
            ),
          };
        }
        return {
          ...r,
          unstagedPanoramaUrl: panoDataUrl,
        };
      }),
    }));

    return panoDataUrl;
  };

  const handleGenerateAi3DAsset = async (mode: 'depth' | 'panorama') => {
    if (!activeRoom || !activeRoom.originalImageUrl) return;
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
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to generate AI 3D asset.');
    } finally {
      setIsGenerating3DAsset(null);
    }
  };

  const handleAddRoomVideo = (roomId: string, video: VideoMockup) => {
    updateActiveListing((l) => ({
      ...l,
      rooms: l.rooms.map((r) =>
        r.id === roomId ? { ...r, videos: [video, ...r.videos] } : r
      ),
    }));
  };

  const handleAddCombinedVideo = (video: VideoMockup) => {
    updateActiveListing((l) => ({
      ...l,
      combinedVideos: [video, ...(l.combinedVideos || [])],
    }));
  };

  const handleDeleteRoom = (roomId: string) => {
    if (!activeListing) return;
    const remaining = activeListing.rooms.filter((r) => r.id !== roomId);
    updateActiveListing((l) => ({ ...l, rooms: remaining }));
    if (activeRoomId === roomId) {
      setActiveRoomId(remaining[0]?.id || '');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0d10]">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 bg-[#0e1116]/90 backdrop-blur-xl px-5 py-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#e4c696] to-[#b5894c] text-[#0b0d10] shadow-md shadow-[#d4af7a]/20">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-white">PropStage AI</span>
                <span className="rounded-full border border-[#d4af7a]/35 bg-[#d4af7a]/10 px-2 py-0.5 text-[10px] font-medium text-[#e6c896]">
                  Resi · Comm · Ind
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 hidden sm:block">
                Floor Plan · Virtual Staging · 3D · 360° Tours
              </p>
            </div>
          </div>

          <div className="h-6 w-px bg-white/10 hidden md:block" />

          {listings.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={activeListing?.id || ''}
                onChange={(e) => {
                  const next = listings.find((l) => l.id === e.target.value);
                  setActiveListingId(e.target.value);
                  setActiveRoomId(
                    next?.rooms.find((r) => Boolean(r.originalImageUrl))?.id ||
                      next?.rooms[0]?.id ||
                      ''
                  );
                }}
                className="rounded-xl border border-white/12 bg-[#141820] px-3 py-1.5 text-xs font-medium text-white focus:border-[#d4af7a] focus:outline-none"
              >
                {listings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} ({l.subType.toUpperCase()})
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
                <span className="hidden xl:inline">New Property</span>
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

      {/* New Property Listing Creator Drawer */}
      {isAddingListing && (
        <form
          onSubmit={handleCreateListing}
          className="flex flex-wrap items-center gap-2.5 border-b border-[#d4af7a]/25 bg-[#151922] px-5 py-3"
        >
          <span className="text-xs font-semibold text-[#e6c896]">New Property:</span>
          <input
            type="text"
            required
            value={newListingTitle}
            onChange={(e) => setNewListingTitle(e.target.value)}
            placeholder="Name (e.g. Blk 412B Bidadari 4-Room / Suntec Office)"
            className="rounded-lg border border-white/15 bg-[#0b0d10] px-3 py-1.5 text-xs text-white focus:border-[#d4af7a] focus:outline-none w-64"
          />
          <select
            value={newSector}
            onChange={(e) => {
              const sec = e.target.value as PropertySector;
              setNewSector(sec);
              setNewSubType(PROPERTY_SUBTYPES[sec][0].id);
            }}
            className="rounded-lg border border-white/15 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-white focus:border-[#d4af7a] focus:outline-none"
          >
            {PROPERTY_SECTORS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            value={newSubType}
            onChange={(e) => setNewSubType(e.target.value as PropertySubType)}
            className="rounded-lg border border-white/15 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-white focus:border-[#d4af7a] focus:outline-none"
          >
            {PROPERTY_SUBTYPES[newSector].map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1 text-xs text-neutral-300 bg-[#0b0d10] border border-white/12 rounded-lg px-2 py-1">
            <span>{newSector === 'residential' ? 'Beds:' : 'Zones:'}</span>
            <input
              type="number"
              min={0}
              max={15}
              value={newRoomCount}
              onChange={(e) => setNewRoomCount(Math.max(0, parseInt(e.target.value || '0', 10)))}
              className="w-8 bg-transparent text-center font-semibold text-white focus:outline-none"
            />
            <span className="text-neutral-500">|</span>
            <span>Toilets:</span>
            <input
              type="number"
              min={0}
              max={10}
              value={newToiletCount}
              onChange={(e) =>
                setNewToiletCount(Math.max(0, parseInt(e.target.value || '0', 10)))
              }
              className="w-8 bg-transparent text-center font-semibold text-white focus:outline-none"
            />
          </div>
          <input
            type="text"
            value={newListingSpecs}
            onChange={(e) => setNewListingSpecs(e.target.value)}
            placeholder="Area / Notes (e.g. 1,001 sqft)"
            className="rounded-lg border border-white/15 bg-[#0b0d10] px-3 py-1.5 text-xs text-white focus:border-[#d4af7a] focus:outline-none w-40"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#d4af7a] px-3.5 py-1.5 text-xs font-semibold text-[#0b0d10] hover:bg-[#e5c799]"
          >
            Create &amp; Generate Slots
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
      <main className="flex flex-1 flex-col lg:flex-row gap-4 p-4 max-w-[1720px] w-full mx-auto">
        {activeListing && (
          <PropertySidebar
            listing={activeListing}
            activeRoomId={activeRoom?.id || ''}
            onSelectRoom={setActiveRoomId}
            onChangeAddress={handleChangeAddress}
            onChangeSectorAndSubType={handleChangeSectorAndSubType}
            onChangeCustomSubTypeLabel={handleChangeCustomSubTypeLabel}
            onChangeCounts={handleChangeCounts}
            onUploadFloorPlan={handleUploadFloorPlan}
            onRemoveFloorPlan={handleRemoveFloorPlan}
            onAnalyzeFloorPlan={handleAnalyzeFloorPlan}
            isAnalyzingFloorPlan={isAnalyzingFloorPlan}
            onUploadRoomPhotos={handleUploadPropertyPhotos}
            onUploadPhotoForSlot={handleUploadPhotoForSlot}
            onAddEmptyRoomSlot={handleAddEmptyRoomSlot}
            onRenameRoom={handleRenameRoom}
            onChangeRoomTypeForSlot={handleChangeRoomTypeForSlot}
            onDeleteRoom={handleDeleteRoom}
            onUploadFacilities={handleUploadFacilities}
            onRenameFacility={handleRenameFacility}
            onDeleteFacility={handleDeleteFacility}
          />
        )}

        {/* Main Workspace Stage */}
        {!activeListing || !activeRoom ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#12151b]/60 p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#d4af7a]/15 text-[#d4af7a] mb-4">
              <ImagePlus className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-semibold text-white">
              Add a space or upload your Floor Plan to begin
            </h2>
            <p className="mt-1 max-w-md text-xs text-neutral-400 leading-relaxed">
              Upload a floor plan in the left panel to auto-detect room &amp; toilet slots, or bulk
              upload your Residential, Commercial, or Industrial photos directly.
            </p>
          </div>
        ) : !activeRoom.originalImageUrl && activeTab !== 'video' ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#d4af7a]/35 bg-[#12151b]/60 p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#d4af7a]/15 text-[#d4af7a] mb-4">
              <Camera className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-semibold text-white">
              Upload photo for <span className="text-[#e6c896]">{activeRoom.name}</span>
            </h2>
            <p className="mt-1 max-w-md text-xs text-neutral-400 leading-relaxed">
              Click the slot card on the left or choose an image below to stage this space in 2D,
              3D, and 360° video.
            </p>
            <label className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#d4af7a] px-5 py-2.5 text-xs font-semibold text-[#0b0d10] hover:bg-[#e5c799] transition cursor-pointer">
              <Upload className="h-4 w-4" />
              Select Photo for {activeRoom.name}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadPhotoForSlot(activeRoom.id, f);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-4 min-w-0">
            {/* Active Variation Switcher Bar */}
            {realVariants.length > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#12151b] px-3.5 py-2 overflow-x-auto">
                <div className="flex items-center gap-2 shrink-0">
                  <Layers className="h-3.5 w-3.5 text-[#d4af7a]" />
                  <span className="text-xs font-medium text-neutral-300">Staged Styles:</span>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {realVariants.map((variant) => {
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

            {/* TAB 1: 2D STAGING + SECTOR-AWARE 3-WAY STYLE SELECTOR */}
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
                    sector={activeListing.sector}
                    subType={activeListing.subType}
                    customSubTypeLabel={activeListing.customSubTypeLabel || ''}
                    onChangeSectorAndSubType={handleChangeSectorAndSubType}
                    onChangeCustomSubTypeLabel={handleChangeCustomSubTypeLabel}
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
                  aiPanoramaUrl={activeVariant?.panoramaUrl || activeRoom.unstagedPanoramaUrl}
                  onGenerateAiAsset={handleGenerateAi3DAsset}
                  isGeneratingAsset={isGenerating3DAsset}
                />
              </div>
            )}

            {/* TAB 3: WALKTHROUGH COMPILER (FLOOR PLAN + ROOMS BEFORE/AFTER + SLOW 360° + FACILITIES) */}
            {activeTab === 'video' && (
              <div className="flex-1">
                <VideoMockupStudio
                  listing={activeListing}
                  activeRoom={activeRoom}
                  allRooms={activeListing.rooms}
                  facilities={activeListing.facilities}
                  combinedVideos={activeListing.combinedVideos || []}
                  originalImageUrl={activeRoom.originalImageUrl}
                  stagedImageUrl={activeVariant?.imageUrl || activeRoom.originalImageUrl}
                  styleLabel={activeVariant?.styleLabel || 'Original Unstaged'}
                  propertyTitle={activeListing.title}
                  onChangeAddress={handleChangeAddress}
                  onSelectRoom={setActiveRoomId}
                  onToggleRoomInTour={handleToggleRoomInTour}
                  onReorderRoom={handleReorderRoom}
                  onAutoSortRoomsForTour={handleAutoSortRoomsForTour}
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
