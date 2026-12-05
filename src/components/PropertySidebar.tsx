'use client';

import React, { useRef, useState } from 'react';
import {
  Bath,
  BedDouble,
  Camera,
  ChevronDown,
  Expand,
  FileSpreadsheet,
  Loader2,
  Plus,
  Sparkles,
  Trees,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  getRoomTypesForSector,
  isOtherSubType,
  PROPERTY_SECTORS,
  PROPERTY_SUBTYPES,
} from '@/lib/styles-catalog';
import {
  FacilityPhoto,
  PropertyListing,
  PropertySector,
  PropertySubType,
  RoomPhoto,
  RoomType,
} from '@/types/staging';

interface PropertySidebarProps {
  listing: PropertyListing;
  activeRoomId: string;
  onSelectRoom: (roomId: string) => void;
  onChangeAddress: (address: string) => void;
  onChangeSectorAndSubType: (sector: PropertySector, subType: PropertySubType) => void;
  onChangeCustomSubTypeLabel: (val: string) => void;
  onChangeCounts: (roomCount: number, toiletCount: number, syncSlots: boolean) => void;
  onUploadFloorPlan: (file: File) => Promise<void>;
  onRemoveFloorPlan: () => void;
  onAnalyzeFloorPlan: () => Promise<void>;
  isAnalyzingFloorPlan: boolean;
  onUploadRoomPhotos: (files: FileList | null) => Promise<void>;
  onUploadPhotoForSlot: (roomId: string, file: File) => Promise<void>;
  onAddEmptyRoomSlot: (isToilet?: boolean) => void;
  onRenameRoom: (roomId: string, newName: string) => void;
  onChangeRoomTypeForSlot: (roomId: string, newType: RoomType) => void;
  onDeleteRoom: (roomId: string) => void;
  onUploadFacilities: (files: FileList | null) => Promise<void>;
  onRenameFacility: (facilityId: string, name: string) => void;
  onDeleteFacility: (facilityId: string) => void;
}

export default function PropertySidebar({
  listing,
  activeRoomId,
  onSelectRoom,
  onChangeAddress,
  onChangeSectorAndSubType,
  onChangeCustomSubTypeLabel,
  onChangeCounts,
  onUploadFloorPlan,
  onRemoveFloorPlan,
  onAnalyzeFloorPlan,
  isAnalyzingFloorPlan,
  onUploadRoomPhotos,
  onUploadPhotoForSlot,
  onAddEmptyRoomSlot,
  onRenameRoom,
  onChangeRoomTypeForSlot,
  onDeleteRoom,
  onUploadFacilities,
  onRenameFacility,
  onDeleteFacility,
}: PropertySidebarProps) {
  const floorPlanInputRef = useRef<HTMLInputElement | null>(null);
  const bulkRoomInputRef = useRef<HTMLInputElement | null>(null);
  const slotInputRef = useRef<HTMLInputElement | null>(null);
  const facilityInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingSlotId, setPendingSlotId] = useState<string | null>(null);
  const [showFloorPlanLightbox, setShowFloorPlanLightbox] = useState(false);

  const subTypes = PROPERTY_SUBTYPES[listing.sector] || PROPERTY_SUBTYPES.residential;
  const sectorSpaceOptions = getRoomTypesForSector(listing.sector);

  return (
    <section className="w-full lg:w-80 shrink-0 space-y-3.5 rounded-2xl border border-white/10 bg-[#12151b] p-3.5 lg:max-h-[calc(100vh-88px)] lg:overflow-y-auto">
      {/* 1. PROPERTY CATEGORY & SUB-CATEGORY DROPDOWNS */}
      <div className="space-y-2.5 rounded-xl border border-[#d4af7a]/30 bg-[#171b23] p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">
            Property Category &amp; Type
          </span>
          <span className="text-[10px] text-[#e6c896] font-medium truncate max-w-[120px]">
            {listing.specs}
          </span>
        </div>

        {/* Dropdown 1: Main Category (Residential / Commercial / Industrial) */}
        <div>
          <label className="block text-[10px] font-medium text-neutral-400 mb-1">
            1. Category (Residential / Commercial / Industrial)
          </label>
          <div className="relative">
            <select
              value={listing.sector}
              onChange={(e) => {
                const nextSector = e.target.value as PropertySector;
                const defaultSub = PROPERTY_SUBTYPES[nextSector][0].id;
                onChangeSectorAndSubType(nextSector, defaultSub);
              }}
              className="w-full appearance-none rounded-lg border border-[#d4af7a]/40 bg-[#0b0d10] py-2 pl-3 pr-8 text-xs font-semibold text-white focus:border-[#d4af7a] focus:outline-none"
            >
              {PROPERTY_SECTORS.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.label} ({sec.shortDesc})
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#d4af7a]" />
          </div>
        </div>

        {/* Dropdown 2: Sub-Category */}
        <div>
          <label className="block text-[10px] font-medium text-neutral-400 mb-1">
            2. Sub-Category ({PROPERTY_SECTORS.find((s) => s.id === listing.sector)?.label})
          </label>
          <div className="relative">
            <select
              value={listing.subType}
              onChange={(e) =>
                onChangeSectorAndSubType(listing.sector, e.target.value as PropertySubType)
              }
              className="w-full appearance-none rounded-lg border border-white/15 bg-[#0b0d10] py-2 pl-3 pr-8 text-xs font-medium text-white focus:border-[#d4af7a] focus:outline-none"
            >
              {subTypes.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#d4af7a]" />
          </div>
        </div>

        {/* Custom Type Input when "Others" is selected */}
        {isOtherSubType(listing.subType) && (
          <div>
            <input
              type="text"
              value={listing.customSubTypeLabel || ''}
              onChange={(e) => onChangeCustomSubTypeLabel(e.target.value)}
              placeholder="Specify type (e.g. Pilates Studio, Co-Living, Food Factory...)"
              className="w-full rounded-lg border border-[#d4af7a]/45 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
            />
          </div>
        )}

        {/* Property Address Input (used by AI Voice Narration & Listing Context) */}
        <div>
          <input
            type="text"
            value={listing.address}
            onChange={(e) => onChangeAddress(e.target.value)}
            placeholder="Property Address / Area (e.g. 18 Marina Blvd / Bidadari)"
            className="w-full rounded-lg border border-white/12 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
          />
        </div>

        {/* Room / Zone & Toilet Counters + Sync Slots */}
        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          <div className="flex items-center gap-1.5 rounded-lg border border-white/8 bg-[#0b0d10] px-2 py-1">
            <BedDouble className="h-3.5 w-3.5 text-[#d4af7a]" />
            <span className="text-[10px] text-neutral-400">
              {listing.sector === 'residential' ? 'Rooms' : 'Zones'}
            </span>
            <input
              type="number"
              min={0}
              max={20}
              value={listing.roomCount}
              onChange={(e) =>
                onChangeCounts(
                  Math.max(0, parseInt(e.target.value || '0', 10)),
                  listing.toiletCount,
                  false
                )
              }
              className="w-8 bg-transparent text-center text-xs font-semibold text-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-white/8 bg-[#0b0d10] px-2 py-1">
            <Bath className="h-3.5 w-3.5 text-[#d4af7a]" />
            <span className="text-[10px] text-neutral-400">Toilets</span>
            <input
              type="number"
              min={0}
              max={15}
              value={listing.toiletCount}
              onChange={(e) =>
                onChangeCounts(
                  listing.roomCount,
                  Math.max(0, parseInt(e.target.value || '0', 10)),
                  false
                )
              }
              className="w-8 bg-transparent text-center text-xs font-semibold text-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => onChangeCounts(listing.roomCount, listing.toiletCount, true)}
            title="Create upload slots matching the room & toilet counts"
            className="rounded-lg border border-[#d4af7a]/40 bg-[#d4af7a]/15 px-2 py-1 text-[10px] font-semibold text-[#eed4aa] hover:bg-[#d4af7a]/25 transition shrink-0"
          >
            Sync Slots
          </button>
        </div>
      </div>

      {/* 2. FLOOR PLAN UPLOAD & GEMINI AI ROOM/TOILET DETECTOR */}
      <div className="space-y-2 rounded-xl border border-white/8 bg-[#171b23]/80 p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white flex items-center gap-1.5">
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#d4af7a]" />
            Property Floor Plan
          </span>
          {listing.floorPlanImageUrl && (
            <button
              type="button"
              onClick={() => setShowFloorPlanLightbox(true)}
              className="inline-flex items-center gap-1 text-[10px] text-[#e6c896] hover:underline"
            >
              <Expand className="h-3 w-3" />
              Enlarge
            </button>
          )}
        </div>

        <input
          ref={floorPlanInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadFloorPlan(f);
            e.target.value = '';
          }}
          className="hidden"
        />

        {listing.floorPlanImageUrl ? (
          <div className="space-y-2">
            <div className="relative overflow-hidden rounded-lg border border-[#d4af7a]/35 bg-white/95">
              <img
                src={listing.floorPlanImageUrl}
                alt="Property Floor Plan"
                onClick={() => setShowFloorPlanLightbox(true)}
                className="h-28 w-full object-contain cursor-zoom-in p-1"
              />
              <button
                type="button"
                onClick={onRemoveFloorPlan}
                title="Remove floor plan"
                className="absolute right-1.5 top-1.5 rounded-md bg-black/75 p-1 text-rose-300 hover:text-rose-200"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>

            {listing.floorPlanSummary && (
              <p className="text-[10px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-2 py-1">
                ✓ {listing.floorPlanSummary}
              </p>
            )}

            <button
              type="button"
              disabled={isAnalyzingFloorPlan}
              onClick={onAnalyzeFloorPlan}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#d4af7a]/45 bg-[#d4af7a]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#eed4aa] hover:bg-[#d4af7a]/25 disabled:opacity-50 transition"
            >
              {isAnalyzingFloorPlan ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Reading Floor Plan with Gemini...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[#d4af7a]" />
                  Auto-Detect Rooms &amp; Toilets (AI)
                </>
              )}
            </button>
          </div>
        ) : (
          <div
            onClick={() => floorPlanInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) onUploadFloorPlan(f);
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-white/15 bg-[#0b0d10]/70 px-3 py-3 text-center hover:border-[#d4af7a]/60 hover:bg-[#d4af7a]/5 transition"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#d4af7a]" />
            <span className="text-[11px] font-medium text-neutral-200">
              Upload Floor Plan Image
            </span>
            <span className="text-[10px] text-neutral-500">
              AI auto-detects rooms, toilets &amp; video order
            </span>
          </div>
        )}
      </div>

      {/* 3. ROOMS, ZONES & TOILETS SLOTS */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
            Spaces &amp; Toilets ({listing.rooms.length})
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAddEmptyRoomSlot(false)}
              title="Add a new Room / Zone slot"
              className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium text-neutral-300 hover:border-[#d4af7a]/45 hover:text-white transition"
            >
              + Space
            </button>
            <button
              type="button"
              onClick={() => onAddEmptyRoomSlot(true)}
              title="Add a new Bathroom / Toilet slot"
              className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium text-neutral-300 hover:border-[#d4af7a]/45 hover:text-white transition"
            >
              + Toilet
            </button>
            <button
              type="button"
              onClick={() => bulkRoomInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#d4af7a]/15 px-2 py-1 text-[10px] font-semibold text-[#e6c896] hover:bg-[#d4af7a]/25 transition"
            >
              <Upload className="h-3 w-3" />
              Bulk
            </button>
          </div>
        </div>

        <p className="text-[10px] text-neutral-500">
          Click any name or type below to rename or change space category.
        </p>

        <input
          ref={bulkRoomInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            onUploadRoomPhotos(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />

        {/* Single-slot photo input */}
        <input
          ref={slotInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f && pendingSlotId) {
              onUploadPhotoForSlot(pendingSlotId, f);
            }
            setPendingSlotId(null);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div className="space-y-1.5">
          {listing.rooms.map((room) => {
            const hasPhoto = Boolean(room.originalImageUrl);
            const isSelected = room.id === activeRoomId;
            const realVars = room.variants.filter((v) => v.stylePresetId !== 'original');
            const previewSrc =
              realVars.find((v) => v.id === room.activeVariantId)?.imageUrl ||
              realVars[0]?.imageUrl ||
              room.originalImageUrl;

            return (
              <div
                key={room.id}
                onClick={() => onSelectRoom(room.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) onUploadPhotoForSlot(room.id, f);
                }}
                className={`group relative flex items-center gap-2.5 rounded-xl border p-2 cursor-pointer transition ${
                  isSelected
                    ? 'border-[#d4af7a] bg-[#d4af7a]/10'
                    : hasPhoto
                      ? 'border-white/8 bg-[#0b0d10]/60 hover:border-white/20'
                      : 'border-dashed border-[#d4af7a]/30 bg-[#0b0d10]/40 hover:border-[#d4af7a]'
                }`}
              >
                {hasPhoto ? (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRoom(room.id);
                    }}
                    className="relative h-14 w-16 shrink-0"
                  >
                    <img
                      src={previewSrc}
                      alt={room.name}
                      className="h-14 w-16 rounded-lg object-cover border border-white/10"
                    />
                    <button
                      type="button"
                      title="Replace photo"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingSlotId(room.id);
                        slotInputRef.current?.click();
                      }}
                      className="opacity-0 group-hover:opacity-100 absolute bottom-0.5 right-0.5 rounded bg-black/80 p-0.5 text-[#d4af7a] hover:text-white transition"
                    >
                      <Camera className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingSlotId(room.id);
                      slotInputRef.current?.click();
                    }}
                    className="flex h-14 w-16 flex-col items-center justify-center rounded-lg border border-dashed border-[#d4af7a]/45 bg-[#d4af7a]/8 text-[#d4af7a] hover:bg-[#d4af7a]/20 shrink-0 transition cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    <span className="text-[9px] font-semibold mt-0.5">Upload</span>
                  </button>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  {/* Inline Editable Slot / Room Name */}
                  <input
                    type="text"
                    value={room.name}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onRenameRoom(room.id, e.target.value)}
                    placeholder="Enter space name..."
                    className="w-full rounded border border-transparent hover:border-white/15 focus:border-[#d4af7a] bg-transparent focus:bg-[#0b0d10] px-1 py-0.5 text-xs font-semibold text-white focus:outline-none truncate"
                  />

                  {/* Inline Space Category Selector */}
                  <select
                    value={room.roomType}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      onChangeRoomTypeForSlot(room.id, e.target.value as RoomType)
                    }
                    className="w-full rounded border border-white/8 bg-[#0b0d10]/85 px-1.5 py-0.5 text-[10px] text-neutral-300 focus:border-[#d4af7a] focus:text-white focus:outline-none"
                  >
                    {sectorSpaceOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {hasPhoto && (
                    <div className="flex items-center gap-1.5 text-[10px] pl-0.5">
                      <span className="rounded bg-white/8 px-1.5 py-0.2 text-neutral-300">
                        {realVars.length} styled
                      </span>
                      {room.videos.length > 0 && (
                        <span className="rounded bg-[#d4af7a]/20 px-1.5 py-0.2 text-[#e6c896]">
                          {room.videos.length} video
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteRoom(room.id);
                  }}
                  title="Remove space"
                  className="opacity-0 group-hover:opacity-100 rounded-md p-1 text-neutral-500 hover:text-rose-400 transition shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. PROPERTY FACILITIES & AMENITIES (POOL, GYM, LOBBY, LOADING BAY...) */}
      <div className="space-y-2 rounded-xl border border-white/8 bg-[#171b23]/80 p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Trees className="h-3.5 w-3.5 text-[#d4af7a]" />
            Facilities &amp; Exterior ({listing.facilities.length})
          </span>
          <button
            type="button"
            onClick={() => facilityInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg bg-[#d4af7a]/15 px-2 py-0.5 text-[10px] font-semibold text-[#e6c896] hover:bg-[#d4af7a]/25 transition"
          >
            <Plus className="h-3 w-3" />
            Upload
          </button>
        </div>

        <input
          ref={facilityInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            onUploadFacilities(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />

        {listing.facilities.length === 0 ? (
          <div
            onClick={() => facilityInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              onUploadFacilities(e.dataTransfer.files);
            }}
            className="cursor-pointer rounded-lg border border-dashed border-white/12 bg-[#0b0d10]/60 px-2.5 py-2.5 text-center text-[10px] text-neutral-400 hover:border-[#d4af7a]/50 hover:text-neutral-200 transition"
          >
            Optional: Upload pool, gym, clubhouse, lobby, or loading bay photos for the All Rooms
            360° video
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              {listing.facilities.map((fac) => (
                <div
                  key={fac.id}
                  className="group relative overflow-hidden rounded-lg border border-white/10 bg-[#0b0d10]"
                >
                  <img src={fac.imageUrl} alt={fac.name} className="h-14 w-full object-cover" />
                  <input
                    type="text"
                    value={fac.name}
                    onChange={(e) => onRenameFacility(fac.id, e.target.value)}
                    placeholder="e.g. Infinity Pool"
                    className="w-full bg-black/85 px-1.5 py-1 text-[10px] text-neutral-100 focus:bg-black focus:text-[#eed4aa] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onDeleteFacility(fac.id)}
                    className="opacity-0 group-hover:opacity-100 absolute right-1 top-1 rounded bg-black/75 p-0.5 text-rose-300 hover:text-rose-200 transition"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-neutral-500">
              Tip: Click any facility label above to rename it for the video tour overlay.
            </p>
          </div>
        )}
      </div>

      {/* Floor Plan Fullscreen Lightbox Modal */}
      {showFloorPlanLightbox && listing.floorPlanImageUrl && (
        <div
          onClick={() => setShowFloorPlanLightbox(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-white p-3 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setShowFloorPlanLightbox(false)}
              className="absolute right-3 top-3 rounded-full bg-black/80 p-2 text-white hover:bg-black"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={listing.floorPlanImageUrl}
              alt="Enlarged Floor Plan"
              className="max-h-[82vh] w-auto object-contain mx-auto"
            />
          </div>
        </div>
      )}
    </section>
  );
}
