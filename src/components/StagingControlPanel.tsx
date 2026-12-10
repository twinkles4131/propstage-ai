'use client';

import React, { useRef } from 'react';
import {
  Check,
  ChevronDown,
  Flame,
  ImagePlus,
  Loader2,
  Palette,
  PenLine,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  getPresetsForSector,
  getRoomTypesForSector,
  isOtherSubType,
  PROPERTY_SECTORS,
  PROPERTY_SUBTYPES,
} from '@/lib/styles-catalog';
import {
  CameraAngleView,
  PropertySector,
  PropertySubType,
  RoomType,
} from '@/types/staging';

interface StagingControlPanelProps {
  sector: PropertySector;
  subType: PropertySubType;
  customSubTypeLabel: string;
  onChangeSectorAndSubType: (sector: PropertySector, subType: PropertySubType) => void;
  onChangeCustomSubTypeLabel: (val: string) => void;
  roomType: RoomType;
  onChangeRoomType: (rt: RoomType) => void;
  selectedPresetId: string;
  onChangePresetId: (id: string) => void;
  customPrompt: string;
  onChangeCustomPrompt: (val: string) => void;
  referenceImageUrl: string;
  onChangeReferenceImage: (dataUrl: string) => void;
  cameraAngle: CameraAngleView;
  onChangeCameraAngle: (angle: CameraAngleView) => void;
  isGenerating: boolean;
  onGenerateStaging: () => void;
  errorMessage: string | null;
  onOpenApiKeyModal: () => void;
}

interface TrendChip {
  label: string;
  promptPhrase: string;
  hot?: boolean;
}

const SOCIAL_TREND_CHIPS_BY_SECTOR: Record<PropertySector, TrendChip[]> = {
  residential: [
    {
      label: 'Creamy Wabi-Sabi (奶油风)',
      promptPhrase: 'creamy wabi-sabi aesthetic with soft beige limewash warmth',
      hot: true,
    },
    {
      label: 'Japandi Warm Wood',
      promptPhrase: 'Japandi warm oak & walnut natural timber finishes',
      hot: true,
    },
    {
      label: 'Quiet Luxury Hotel',
      promptPhrase: '5-star quiet luxury boutique hotel suite styling',
      hot: true,
    },
    {
      label: 'Modern Muji Minimal',
      promptPhrase: 'clean Muji-inspired airy minimalist layout',
    },
    {
      label: 'Microcement & Soft Arches',
      promptPhrase: 'warm microcement textures and subtle curved silhouettes',
    },
    {
      label: 'Fluted Wood Feature Wall',
      promptPhrase: 'vertical fluted timber accent wall paneling',
      hot: true,
    },
    {
      label: 'Hidden Cove Lighting',
      promptPhrase: 'warm 2700K concealed ceiling & cabinetry cove lighting',
    },
    {
      label: 'Curved Bouclé Sofa',
      promptPhrase: 'sculptural cream curved bouclé sofa & travertine table',
    },
    {
      label: 'Cozy Evening Glow',
      promptPhrase: 'warm golden-hour evening glow with glowing floor and table lamps',
      hot: true,
    },
    {
      label: 'Resort Tropical Zen',
      promptPhrase: 'resort tropical teak, woven rattan & lush indoor palms',
    },
    {
      label: 'Space-Smart Built-Ins',
      promptPhrase: 'space-saving sleek built-in cabinetry & clean walkways',
    },
    {
      label: 'Indoor Olive Tree',
      promptPhrase: 'statement indoor olive tree in handcrafted ceramic planter',
    },
  ],
  commercial: [
    {
      label: 'Aesthetic Cafe / Matcha Bar',
      promptPhrase: 'Instagrammable minimalist cafe vibe with warm oak & stone counter',
      hot: true,
    },
    {
      label: 'Quiet Luxury Clinic / Studio',
      promptPhrase: 'calm luxury boutique clinic & wellness reception aesthetic',
      hot: true,
    },
    {
      label: 'Apple-Style Minimal Retail',
      promptPhrase: 'ultra-clean flagship minimalist retail display plinths & spotlights',
    },
    {
      label: 'Biophilic Glass Office',
      promptPhrase: 'biophilic modern office with lush planters and natural timber',
      hot: true,
    },
    {
      label: 'Acoustic Wood Slats',
      promptPhrase: 'architectural acoustic oak slat wall & warm track lighting',
    },
    {
      label: 'Collaborative Lounge Nook',
      promptPhrase: 'inviting client breakout lounge nook with designer armchairs',
    },
    {
      label: 'Executive Dark Walnut',
      promptPhrase: 'prestige CBD executive dark walnut & brushed bronze finishes',
    },
    {
      label: 'Warm Track Spotlights',
      promptPhrase: 'gallery-grade warm architectural track spotlights',
    },
  ],
  industrial: [
    {
      label: 'Clean High-Tech R&D Lab',
      promptPhrase: 'spotless high-tech R&D & robotics studio fit-out',
      hot: true,
    },
    {
      label: 'Industrial Loft Showroom',
      promptPhrase: 'modern industrial loft showroom with matte black steel & oak',
      hot: true,
    },
    {
      label: 'Spotless Grey Epoxy Floor',
      promptPhrase: 'clean satin-grey industrial epoxy flooring',
    },
    {
      label: '5000K LED High-Bay Lights',
      promptPhrase: 'bright crisp 5000K daylight LED high-bay lighting',
    },
    {
      label: 'ESD Modular Workbenches',
      promptPhrase: 'neat ESD-safe modular engineering workbenches & storage',
    },
    {
      label: 'Selective Pallet Racks',
      promptPhrase: 'organized heavy-duty selective pallet racking rows',
    },
    {
      label: 'Yellow Safety Walkway Lines',
      promptPhrase: 'crisp yellow floor safety aisle demarcation lines',
    },
    {
      label: 'Glass Mezzanine Office',
      promptPhrase: 'sleek glass-fronted operations & management office zone',
    },
  ],
  others: [
    {
      label: 'Boutique Pilates / Wellness',
      promptPhrase: 'serene cream-toned boutique Pilates & wellness studio aesthetic',
      hot: true,
    },
    {
      label: 'Creamy Wabi-Sabi (奶油风)',
      promptPhrase: 'creamy wabi-sabi organic curves and warm limewash tones',
      hot: true,
    },
    {
      label: 'Warm Cove Lighting',
      promptPhrase: 'inviting warm architectural cove and pendant lighting',
    },
    {
      label: 'Natural Oak & Travertine',
      promptPhrase: 'natural pale oak wood & honed travertine stone accents',
    },
    {
      label: 'Clean Minimalist Fit-Out',
      promptPhrase: 'clutter-free contemporary minimalist interior styling',
    },
    {
      label: 'Biophilic Greenery',
      promptPhrase: 'lush curated indoor botanicals and greenery',
    },
  ],
};

export default function StagingControlPanel({
  sector,
  subType,
  customSubTypeLabel,
  onChangeSectorAndSubType,
  onChangeCustomSubTypeLabel,
  roomType,
  onChangeRoomType,
  selectedPresetId,
  onChangePresetId,
  customPrompt,
  onChangeCustomPrompt,
  referenceImageUrl,
  onChangeReferenceImage,
  cameraAngle,
  onChangeCameraAngle,
  isGenerating,
  onGenerateStaging,
  errorMessage,
  onOpenApiKeyModal,
}: StagingControlPanelProps) {
  const refInputRef = useRef<HTMLInputElement | null>(null);

  const sectorPresets = getPresetsForSector(sector);
  const sectorSpaces = getRoomTypesForSector(sector);
  const categories = Array.from(new Set(sectorPresets.map((p) => p.category)));
  const selectedPreset = sectorPresets.find((p) => p.id === selectedPresetId);

  const sectorLabel = PROPERTY_SECTORS.find((s) => s.id === sector)?.label || sector;
  const subTypeLabel =
    PROPERTY_SUBTYPES[sector]?.find((st) => st.id === subType)?.label || subType;

  const handleRefFile = (file?: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeReferenceImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const trendChips = SOCIAL_TREND_CHIPS_BY_SECTOR[sector] || SOCIAL_TREND_CHIPS_BY_SECTOR.residential;

  const isTrendSelected = (phrase: string) =>
    customPrompt.toLowerCase().includes(phrase.toLowerCase());

  const handleToggleTrendChip = (phrase: string) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (isTrendSelected(phrase)) {
      const cleaned = customPrompt
        .replace(new RegExp(`(?:,\\s*)?${escaped}(?:\\s*,)?`, 'gi'), (m) =>
          m.startsWith(',') && m.endsWith(',') ? ', ' : ''
        )
        .replace(/^,\s*|\s*,\s*$/g, '')
        .replace(/,\s*,+/g, ', ')
        .trim();
      onChangeCustomPrompt(cleaned);
    } else {
      const next = customPrompt.trim() ? `${customPrompt.trim()}, ${phrase}` : phrase;
      onChangeCustomPrompt(next);
    }
  };

  const selectedTrendsCount = trendChips.filter((c) => isTrendSelected(c.promptPhrase)).length;

  return (
    <aside className="space-y-3.5 rounded-2xl border border-white/10 bg-[#12151b] p-4 h-full overflow-y-auto">
      <div className="flex items-center justify-between border-b border-white/8 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#d4af7a]/15 text-[#d4af7a]">
            <Palette className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Virtual Staging Studio</h2>
            <p className="text-[11px] text-[#e6c896]">
              {sectorLabel} · {subTypeLabel}
            </p>
          </div>
        </div>
      </div>

      {/* Property Category & Sub-Category Dropdowns (Directly editable here too!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-white/8 bg-[#171b23]/70 p-2.5">
        <div>
          <label className="block text-[10px] font-medium text-neutral-400 mb-1">
            Property Category
          </label>
          <div className="relative">
            <select
              value={sector}
              onChange={(e) => {
                const nextSec = e.target.value as PropertySector;
                onChangeSectorAndSubType(nextSec, PROPERTY_SUBTYPES[nextSec][0].id);
              }}
              className="w-full appearance-none rounded-lg border border-white/12 bg-[#0b0d10] py-2 pl-2.5 pr-7 text-xs font-medium text-white focus:border-[#d4af7a] focus:outline-none"
            >
              {PROPERTY_SECTORS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#d4af7a]" />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-medium text-neutral-400 mb-1">
            Sub-Category
          </label>
          <div className="relative">
            <select
              value={subType}
              onChange={(e) =>
                onChangeSectorAndSubType(sector, e.target.value as PropertySubType)
              }
              className="w-full appearance-none rounded-lg border border-white/12 bg-[#0b0d10] py-2 pl-2.5 pr-7 text-xs font-medium text-white focus:border-[#d4af7a] focus:outline-none"
            >
              {(PROPERTY_SUBTYPES[sector] || []).map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#d4af7a]" />
          </div>
        </div>

        {isOtherSubType(subType) && (
          <div className="sm:col-span-2">
            <input
              type="text"
              value={customSubTypeLabel}
              onChange={(e) => onChangeCustomSubTypeLabel(e.target.value)}
              placeholder="Specify custom property type (e.g. Pilates Studio, Boutique Hotel, Food Factory)..."
              className="w-full rounded-lg border border-[#d4af7a]/45 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Space / Zone Type + Architectural Camera Viewpoint */}
      <div className="space-y-2.5">
        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
            Space / Zone Function
          </label>
          <div className="relative">
            <select
              value={roomType}
              onChange={(e) => onChangeRoomType(e.target.value as RoomType)}
              className="w-full appearance-none rounded-xl border border-white/12 bg-[#0b0d10] py-2.5 pl-3.5 pr-9 text-xs font-medium text-white focus:border-[#d4af7a] focus:outline-none"
            >
              {sectorSpaces.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-neutral-300 mb-1">
            Staging Camera Viewpoint
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                {
                  id: 'eye-level',
                  label: 'Eye-Level',
                  sub: 'Front View',
                },
                {
                  id: 'top-view',
                  label: 'Top View',
                  sub: 'Dollhouse',
                },
                {
                  id: 'side-view',
                  label: 'Side View',
                  sub: 'Elevation',
                },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onChangeCameraAngle(v.id)}
                className={`rounded-xl border px-2 py-1.5 text-center transition cursor-pointer ${
                  cameraAngle === v.id
                    ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#eed4aa]'
                    : 'border-white/10 bg-[#0b0d10] text-neutral-400 hover:text-white'
                }`}
              >
                <div className="text-[11px] font-semibold leading-tight">{v.label}</div>
                <div className="text-[9px] opacity-75">{v.sub}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 1. DROPDOWN LIST SELECTION OF STAGING STYLES */}
      <div className="space-y-2.5 rounded-xl border border-white/8 bg-[#171b23]/70 p-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-white flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#d4af7a]/20 text-[10px] font-bold text-[#d4af7a]">
              1
            </span>
            Select {sectorLabel} Style
          </label>
          <span className="text-[10px] text-neutral-400">{sectorPresets.length} Presets</span>
        </div>

        <div className="relative">
          <select
            value={selectedPresetId}
            onChange={(e) => onChangePresetId(e.target.value)}
            className="w-full appearance-none rounded-xl border border-[#d4af7a]/35 bg-[#0b0d10] py-2.5 pl-3.5 pr-9 text-xs font-medium text-white focus:border-[#d4af7a] focus:outline-none"
          >
            <option value="custom">✨ Custom Prompt / Example Photo Only (No Preset)</option>
            {categories.map((category) => (
              <optgroup key={category} label={`── ${category} ──`}>
                {sectorPresets
                  .filter((p) => p.category === category)
                  .map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name} — {preset.tagline}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#d4af7a]" />
        </div>

        {selectedPreset && selectedPresetId !== 'custom' && (
          <div className="rounded-lg border border-white/6 bg-[#0b0d10]/80 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-neutral-200">
                {selectedPreset.tagline}
              </span>
              <div className="flex items-center -space-x-1 shrink-0">
                {selectedPreset.palette.map((hex, i) => (
                  <span
                    key={i}
                    className="h-4 w-4 rounded-full border border-black/60 shadow-sm"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {selectedPreset.highlights.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-white/6 px-2 py-0.5 text-[10px] text-neutral-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. MULTI-CHOICE TOP SOCIAL MEDIA TRENDS + TYPE YOUR OWN CUSTOMIZATION */}
      <div className="space-y-2.5 rounded-xl border border-white/8 bg-[#171b23]/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-white flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#d4af7a]/20 text-[10px] font-bold text-[#d4af7a]">
              2
            </span>
            Trending Styles (Multi-Choice) &amp; Custom
          </label>
          <div className="flex items-center gap-1.5">
            {selectedTrendsCount > 0 && (
              <span className="rounded-full bg-[#d4af7a]/20 px-2 py-0.5 text-[10px] font-semibold text-[#eed4aa]">
                {selectedTrendsCount} selected
              </span>
            )}
            {customPrompt.trim() && (
              <button
                type="button"
                onClick={() => onChangeCustomPrompt('')}
                className="text-[10px] text-neutral-400 hover:text-white transition"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <p className="text-[10px] text-neutral-400 flex items-center gap-1">
          <Flame className="h-3 w-3 text-[#d4af7a] shrink-0" />
          Tap multiple TikTok / IG / Xiaohongshu trends to blend, or type your own below:
        </p>

        <div className="flex flex-wrap gap-1.5">
          {trendChips.map((chip) => {
            const active = isTrendSelected(chip.promptPhrase);
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => handleToggleTrendChip(chip.promptPhrase)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium transition cursor-pointer ${
                  active
                    ? 'border-[#d4af7a] bg-[#d4af7a] text-[#0b0d10] shadow-sm'
                    : 'border-white/12 bg-[#0b0d10] text-neutral-200 hover:border-[#d4af7a]/60 hover:text-white'
                }`}
              >
                {active ? (
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                ) : chip.hot ? (
                  <span className="text-[9px] text-[#d4af7a]">★</span>
                ) : (
                  <span>+</span>
                )}
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="relative">
          <textarea
            rows={3}
            value={customPrompt}
            onChange={(e) => onChangeCustomPrompt(e.target.value)}
            placeholder={
              sector === 'commercial'
                ? 'Add any extra custom instructions (e.g. 12-pax boardroom table, warm brass pendant, glass partitions)...'
                : sector === 'industrial'
                  ? 'Add any extra custom instructions (e.g. robotics assembly line, clean safety walkways)...'
                  : 'Add any extra custom instructions (e.g. platform bed, walnut dining table for 6, marble island stools)...'
            }
            className="w-full resize-none rounded-xl border border-white/10 bg-[#0b0d10] p-2.5 pr-8 text-xs text-white placeholder:text-neutral-500 focus:border-[#d4af7a] focus:outline-none leading-relaxed"
          />
          <PenLine className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 text-neutral-500" />
        </div>
      </div>

      {/* 3. UPLOAD EXAMPLE / REFERENCE PHOTO TO FOLLOW */}
      <div className="space-y-2 rounded-xl border border-white/8 bg-[#171b23]/70 p-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-white flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#d4af7a]/20 text-[10px] font-bold text-[#d4af7a]">
              3
            </span>
            Upload Example Style Photo
          </label>
          <span className="text-[10px] text-[#d4af7a]">Style Transfer</span>
        </div>

        <input
          ref={refInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            handleRefFile(e.target.files?.[0]);
            e.target.value = '';
          }}
          className="hidden"
        />

        {referenceImageUrl ? (
          <div className="relative overflow-hidden rounded-xl border border-[#d4af7a]/45 bg-[#0b0d10]">
            <img
              src={referenceImageUrl}
              alt="Style Reference Example"
              className="h-28 w-full object-cover"
            />
            <div className="flex items-center justify-between bg-black/75 px-2.5 py-1.5 text-[11px]">
              <span className="text-[#e6c896] font-medium truncate">
                ✓ Matching example design &amp; palette
              </span>
              <button
                type="button"
                onClick={() => onChangeReferenceImage('')}
                className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 shrink-0 ml-2"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        ) : (
          <div
            onClick={() => refInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleRefFile(e.dataTransfer.files?.[0]);
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/15 bg-[#0b0d10]/70 px-3 py-4 text-center hover:border-[#d4af7a]/60 hover:bg-[#d4af7a]/5 transition"
          >
            <ImagePlus className="h-5 w-5 text-[#d4af7a]" />
            <p className="text-xs font-medium text-neutral-200">
              Drop or upload an inspiration / reference photo
            </p>
            <p className="text-[10px] text-neutral-500">
              AI will match its furniture/fit-out style, colors &amp; materials
            </p>
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200 space-y-2">
          <p className="leading-relaxed">{errorMessage}</p>
          {errorMessage.toLowerCase().includes('api key') && (
            <button
              type="button"
              onClick={onOpenApiKeyModal}
              className="rounded-lg bg-rose-500/25 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500/40 transition"
            >
              Connect Gemini API Key →
            </button>
          )}
        </div>
      )}

      <div className="mt-auto pt-1">
        <button
          type="button"
          disabled={isGenerating}
          onClick={onGenerateStaging}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af7a] via-[#e5c799] to-[#c99e63] px-4 py-3 text-sm font-semibold text-[#0b0d10] shadow-lg shadow-[#d4af7a]/15 hover:brightness-105 disabled:opacity-60 transition cursor-pointer"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Staging {sectorLabel} Space...
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4" />
              Generate Virtual Staging
            </>
          )}
        </button>
        <p className="mt-2 flex items-center justify-center gap-1 text-[10px] text-neutral-500">
          <Sparkles className="h-3 w-3 text-[#d4af7a]" />
          Preserves exact windows, walls, flooring &amp; left/right orientation
        </p>
      </div>
    </aside>
  );
}
