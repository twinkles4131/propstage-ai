import {
  PropertySector,
  PropertySubType,
  RoomType,
  StagingStylePreset,
} from '@/types/staging';

export const PROPERTY_SECTORS: {
  id: PropertySector;
  label: string;
  shortDesc: string;
}[] = [
  { id: 'residential', label: 'Residential', shortDesc: 'HDB · Condo · Landed · Others' },
  { id: 'commercial', label: 'Commercial', shortDesc: 'Office · Retail · F&B · Others' },
  { id: 'industrial', label: 'Industrial', shortDesc: 'B1 · B2 · Warehouse · Others' },
  { id: 'others', label: 'Others', shortDesc: 'Hospitality · Event · Custom' },
];

export const PROPERTY_SUBTYPES: Record<
  PropertySector,
  { id: PropertySubType; label: string; contextHint: string }[]
> = {
  residential: [
    {
      id: 'hdb',
      label: 'HDB Flat (BTO / Resale)',
      contextHint: 'Singapore HDB flat (smart space-efficient urban residential proportions)',
    },
    {
      id: 'condo',
      label: 'Condo / Private Apartment',
      contextHint: 'Modern private condominium apartment',
    },
    {
      id: 'landed',
      label: 'Landed (Terrace / Semi-D / Bungalow)',
      contextHint: 'Spacious landed residential home (Terrace, Semi-Detached, or Bungalow)',
    },
    {
      id: 'resi_others',
      label: 'Others (Walk-up / Co-Living / Serviced Apt)',
      contextHint: 'Specialized residential living space',
    },
  ],
  commercial: [
    {
      id: 'office',
      label: 'Corporate / Tech Office',
      contextHint: 'Commercial office workspace',
    },
    {
      id: 'retail',
      label: 'Retail Shop / Boutique',
      contextHint: 'Commercial retail storefront / boutique interior',
    },
    {
      id: 'fnb',
      label: 'F&B / Cafe & Restaurant',
      contextHint: 'Commercial F&B dining cafe or restaurant space',
    },
    {
      id: 'shophouse',
      label: 'Heritage / Conservation Shophouse',
      contextHint: 'Singapore conservation commercial shophouse interior',
    },
    {
      id: 'medical',
      label: 'Medical / Wellness / Aesthetic Clinic',
      contextHint: 'Commercial healthcare, dental, or wellness aesthetic clinic',
    },
    {
      id: 'comm_others',
      label: 'Others (Fitness / Tuition / Event / Salon)',
      contextHint: 'Specialized commercial business space',
    },
  ],
  industrial: [
    {
      id: 'b1_light',
      label: 'B1 Light Industrial / Clean Tech',
      contextHint: 'Singapore B1 clean light industrial & tech workspace',
    },
    {
      id: 'b2_heavy',
      label: 'B2 General / Heavy Industrial',
      contextHint: 'B2 industrial production & engineering facility',
    },
    {
      id: 'warehouse',
      label: 'Warehouse & Logistics Hub',
      contextHint: 'High-clearance logistics & storage warehouse',
    },
    {
      id: 'rnd_lab',
      label: 'R&D Lab / Life Sciences',
      contextHint: 'Clean R&D laboratory and technical testing suite',
    },
    {
      id: 'showroom',
      label: 'Industrial Showroom / Studio Loft',
      contextHint: 'B1 industrial client showroom & creative studio',
    },
    {
      id: 'ind_others',
      label: 'Others (Food Factory / Cold Room / Workshop)',
      contextHint: 'Specialized industrial facility',
    },
  ],
  others: [
    {
      id: 'other_custom',
      label: 'Others (Hospitality / Mixed-Use / Custom)',
      contextHint: 'Custom specialized property space',
    },
  ],
};

export function isOtherSubType(subType: PropertySubType): boolean {
  return (
    subType === 'resi_others' ||
    subType === 'comm_others' ||
    subType === 'ind_others' ||
    subType === 'other_custom'
  );
}

export interface SpaceTypeMeta {
  id: RoomType;
  label: string;
  sectors: PropertySector[];
  /** Lower number = earlier in natural real-estate video walkthrough compilation */
  walkthroughOrder: number;
  isToilet?: boolean;
}

export const ROOM_TYPES: SpaceTypeMeta[] = [
  // Residential
  { id: 'living_room', label: 'Living Hall', sectors: ['residential'], walkthroughOrder: 10 },
  { id: 'dining_room', label: 'Dining Area', sectors: ['residential'], walkthroughOrder: 20 },
  { id: 'kitchen', label: 'Kitchen / Service Yard', sectors: ['residential'], walkthroughOrder: 30 },
  { id: 'bedroom', label: 'Master Bedroom', sectors: ['residential'], walkthroughOrder: 40 },
  { id: 'common_bedroom', label: 'Common / Guest Bedroom', sectors: ['residential'], walkthroughOrder: 50 },
  { id: 'home_office', label: 'Study / Home Office', sectors: ['residential'], walkthroughOrder: 60 },
  { id: 'balcony', label: 'Balcony / PES / Patio', sectors: ['residential'], walkthroughOrder: 70 },
  { id: 'utility', label: 'Household Shelter / Utility', sectors: ['residential'], walkthroughOrder: 80 },

  // Commercial
  { id: 'reception', label: 'Reception & Waiting Lounge', sectors: ['commercial'], walkthroughOrder: 10 },
  { id: 'open_office', label: 'Open-Plan Workspace', sectors: ['commercial'], walkthroughOrder: 20 },
  { id: 'retail_floor', label: 'Retail Display Floor', sectors: ['commercial'], walkthroughOrder: 22 },
  { id: 'fnb_dining', label: 'F&B / Cafe Dining Hall', sectors: ['commercial'], walkthroughOrder: 24 },
  { id: 'boardroom', label: 'Boardroom / Meeting Room', sectors: ['commercial'], walkthroughOrder: 35 },
  { id: 'director_office', label: 'Director / Private Suite', sectors: ['commercial'], walkthroughOrder: 45 },
  { id: 'pantry', label: 'Pantry & Breakout Lounge', sectors: ['commercial'], walkthroughOrder: 65 },

  // Industrial
  { id: 'b1_production', label: 'B1 Clean Production / Tech Floor', sectors: ['industrial'], walkthroughOrder: 12 },
  { id: 'warehouse_floor', label: 'Warehouse & Racking Floor', sectors: ['industrial'], walkthroughOrder: 20 },
  { id: 'industrial_showroom', label: 'Industrial Showroom / Gallery', sectors: ['industrial'], walkthroughOrder: 25 },
  { id: 'rnd_cleanroom', label: 'R&D / Technical Lab', sectors: ['industrial'], walkthroughOrder: 30 },
  { id: 'mezzanine_office', label: 'Mezzanine / Ancillary Office', sectors: ['industrial'], walkthroughOrder: 45 },
  { id: 'loading_bay', label: 'Loading & Staging Bay', sectors: ['industrial'], walkthroughOrder: 75 },

  // Shared across all sectors (placed at end so primary room/zone is always index 0!)
  {
    id: 'bathroom',
    label: 'Bathroom / Toilet / Washroom',
    sectors: ['residential', 'commercial', 'industrial', 'others'],
    walkthroughOrder: 90,
    isToilet: true,
  },
  {
    id: 'other_space',
    label: 'Others / Custom Space',
    sectors: ['residential', 'commercial', 'industrial', 'others'],
    walkthroughOrder: 68,
  },
];

export function getRoomTypesForSector(sector: PropertySector): SpaceTypeMeta[] {
  if (sector === 'others') return ROOM_TYPES;
  return ROOM_TYPES.filter((r) => r.sectors.includes(sector));
}

export function getWalkthroughPriority(roomType: RoomType): number {
  return ROOM_TYPES.find((r) => r.id === roomType)?.walkthroughOrder ?? 55;
}

export const ROOM_FURNITURE_GUIDES: Record<RoomType, string> = {
  living_room:
    'Furnish strictly as a Residential Living Room: appropriately scaled sofa or sectional, coffee table, accent lounge chair, textured area rug, tasteful media console or framed wall art, floor lamp, and subtle indoor greenery. Keep clear walkways to windows/balconies.',
  bedroom:
    'Furnish strictly as a Master Bedroom: properly scaled queen or king bed with headboard against the main solid wall (NEVER blocking windows or built-in wardrobe doors), crisp layered bedding & pillows, matching bedside nightstands with warm table lamps, soft area rug under the bed, and curtains. Do NOT place a living-room sofa set.',
  common_bedroom:
    'Furnish strictly as a Common / Guest Bedroom: neat queen or super-single bed with cozy bedding against the solid wall, compact bedside table with lamp, optional compact study desk or wardrobe clearance, soft rug. Do NOT block windows or doors.',
  dining_room:
    'Furnish strictly as a Dining Area: properly scaled dining table with matching dining chairs in the open dining zone, tasteful centerpiece tableware, subtle pendant/rug accents, keeping existing built-in kitchen cabinetry untouched.',
  kitchen:
    'Stage strictly as a Kitchen: add tidy counter bar stools if an island is present, minimal upscale countertop styling (ceramic bowl, espresso machine, wooden board, small herb planter). Keep ALL existing cabinets, appliances, and tiles untouched.',
  home_office:
    'Furnish strictly as a Study / Home Office: sleek work desk, ergonomic designer chair, task lamp, organized shelving/framed art, and woven area rug.',
  balcony:
    'Furnish strictly as an Outdoor Balcony / Patio: weather-resistant teak or woven lounge chairs, compact side table, and lush potted tropical plants.',
  bathroom:
    'Stage strictly as a clean Bathroom / Restroom: neatly folded spa towels, minimalist stone vanity tray with soap dispensers, subtle botanical stem, keeping all fixed tiles, mirrors, WC, and sanitary fixtures completely untouched.',
  utility:
    'Stage strictly as a neat organized Utility / Household Storage room: clean modular white/oak storage shelving with tidy woven baskets and bright clean lighting.',

  // Commercial
  reception:
    'Furnish strictly as a Commercial Reception & Client Waiting Lounge: sleek architectural reception desk, plush client waiting lounge chairs with low coffee table, warm accent lighting, indoor planter, and clean unbranded architectural feature wall.',
  open_office:
    'Furnish strictly as a Commercial Open-Plan Office: modular modern workstation desks in neat rows with ergonomic task chairs, sleek monitors, acoustic pendant lighting, collaborative breakout nook, and biophilic planters.',
  director_office:
    'Furnish strictly as an Executive Director Suite: executive timber/stone desk with leather task chair, two client visitor armchairs, low credenza bookshelf, and refined artwork.',
  boardroom:
    'Furnish strictly as a Corporate Boardroom / Meeting Room: long architectural conference table centered in the room with 8-to-12 matching ergonomic conference chairs, linear pendant light, and wall-mounted presentation screen.',
  retail_floor:
    'Furnish strictly as a Boutique Retail Display Floor: curated minimalist display plinths, perimeter clothing/product shelving racks with warm spotlighting, central feature display table, and clean customer circulation space.',
  fnb_dining:
    'Furnish strictly as a Commercial Cafe / F&B Restaurant Dining Hall: tasteful bistro/dining tables with designer chairs, banquette seating along one wall, warm pendant lamps, and service counter accents.',
  pantry:
    'Furnish strictly as an Office Pantry & Breakout Lounge: high-top island bar table with stools, cozy breakout booth seating, espresso/beverage station styling, and warm pendant lights.',

  // Industrial
  b1_production:
    'Stage strictly as a clean Singapore B1 Light Industrial & Tech Assembly space: ESD-safe modular technical workbenches, ergonomic lab stools, organized tool/component shelving racks, clean floor demarcation, and bright LED high-bay lighting.',
  warehouse_floor:
    'Stage strictly as a modern Logistics & Warehouse Floor: neat heavy-duty selective pallet racking rows with shrink-wrapped neutral pallets, clear safety walkway lines on clean epoxied concrete floor, and bright industrial lighting.',
  rnd_cleanroom:
    'Stage strictly as an R&D Technical Laboratory: clean stainless/white laboratory island benches, precision analytical instrument mockups, lab stools, and spotless bright clinical lighting.',
  mezzanine_office:
    'Furnish strictly as an Industrial Mezzanine Ancillary Office: clean modern desks, ergonomic chairs, meeting table, and glass/industrial steel accents.',
  industrial_showroom:
    'Furnish strictly as an Industrial Loft Client Showroom: architectural display pedestals, collaborative client lounge table & seating, track spotlighting, and polished industrial concrete/epoxy appeal.',
  loading_bay:
    'Stage strictly as a clean, well-organized Industrial Staging & Loading Area: neat pallet staging zone, clean safety floor markings, and clear vehicular/roller-shutter access.',
  other_space:
    'Furnish and stage appropriately for the uploaded architectural space and custom property description while strictly preserving all walls, windows, flooring, and camera orientation.',
};

export const STAGING_STYLE_PRESETS: StagingStylePreset[] = [
  // ── RESIDENTIAL PRESETS ──
  {
    id: 'hdb-bto-scandi',
    name: 'HDB Space-Smart Scandi',
    sectors: ['residential'],
    category: 'HDB & Compact Favorites',
    tagline: 'Bright space-maximizing light oak, built-in look & airy tones',
    promptDirective:
      'Singapore HDB Space-Smart Scandinavian styling: compact, airy light-oak and matte-white furniture scaled smartly to maximize floor space, slim-leg silhouettes, neutral beige linen, warm concealed cove mood, uncluttered practical elegance.',
    palette: ['#F8F7F3', '#E3DDD3', '#C5B39B', '#48443E'],
    highlights: ['Space-Saving Scale', 'Light Oak & White', 'Bright & Airy'],
  },
  {
    id: 'modern-minimalist',
    name: 'Modern Minimalist',
    sectors: ['residential'],
    category: 'Contemporary',
    tagline: 'Clean architectural lines, warm boucle & oak accents',
    promptDirective:
      'Modern Minimalist aesthetic: clean contemporary silhouettes, cream boucle & warm neutral textiles, sculpted travertine stone accents, pale white oak timber finishes, gallery-minimalist art, uncluttered airy daylight.',
    palette: ['#F5F2EB', '#D8CFC2', '#8C7A6B', '#2C2A29'],
    highlights: ['Warm Neutrals', 'Travertine & Oak', 'Clean Silhouettes'],
  },
  {
    id: 'japandi-zen',
    name: 'Japandi Serene',
    sectors: ['residential'],
    category: 'Warm & Natural',
    tagline: 'Japanese wabi-sabi meets Scandinavian functional warmth',
    promptDirective:
      'Japandi Zen aesthetic: low-profile natural ash and warm walnut timber furniture, oatmeal & sand linen upholstery/bedding, handcrafted wabi-sabi stoneware ceramics, woven paper/linen lighting, organic wool-jute rug.',
    palette: ['#EDE8DF', '#C9B99F', '#7D634B', '#3B3632'],
    highlights: ['Ash & Walnut Timber', 'Oatmeal Linen', 'Wabi-Sabi Ceramics'],
  },
  {
    id: 'cozy-evening-glow',
    name: 'Cozy Evening Glow (Day → Night)',
    sectors: ['residential', 'commercial', 'others'],
    category: 'Warm & Natural',
    tagline: 'Golden-hour sunset mood, warm cove lighting & glowing table lamps',
    promptDirective:
      'Cozy Evening Glow Day-to-Night staging aesthetic: warm golden-hour sunset & twilight ambiance outside the windows, inviting 2700K warm glowing floor and table lamps switched on, subtle warm concealed ceiling cove lighting, plush layered neutral textiles, warm timber tones, and luxurious hotel-lounge evening coziness while keeping exact wall/window geometry intact.',
    palette: ['#F6E7D4', '#D9A76C', '#6A4A35', '#1C1816'],
    highlights: ['Golden-Hour Twilight', 'Warm 2700K Lamps', 'Cozy Hotel Glow'],
  },
  {
    id: 'quiet-luxury-penthouse',
    name: 'Quiet Luxury Condo / Penthouse',
    sectors: ['residential'],
    category: 'Luxury & Landed',
    tagline: 'Bespoke Italian silhouettes, veined marble & brushed bronze',
    promptDirective:
      'Ultra-prime Quiet Luxury aesthetic: bespoke Italian designer forms, taupe/ivory plush upholstery, Calacatta Viola marble accents, brushed champagne bronze lighting, cashmere throws, curated abstract art, five-star hotel refinement.',
    palette: ['#EFECE6', '#B8A99A', '#6E5A4F', '#1E1B18'],
    highlights: ['Italian Designer Forms', 'Calacatta Marble', 'Champagne Bronze'],
  },
  {
    id: 'resort-tropical',
    name: 'Resort Tropical Landed Villa',
    sectors: ['residential'],
    category: 'Luxury & Landed',
    tagline: 'Lush Singapore GCB / Sentosa resort living with teak & rattan',
    promptDirective:
      'Luxury Tropical Resort Modern aesthetic: solid Burmese teak wood furniture, natural woven cane and rattan details, crisp white organic linen fabrics, lush indoor Kentia palms in stone planters, breezy Southeast Asian luxury.',
    palette: ['#F4F1EA', '#B6956B', '#3E6248', '#2A2118'],
    highlights: ['Burmese Teak', 'Woven Cane & Linen', 'Tropical Greenery'],
  },
  {
    id: 'scandinavian-hygge',
    name: 'Scandinavian Nordic',
    sectors: ['residential'],
    category: 'Warm & Natural',
    tagline: 'Bright airy birch wood, soft pastels & cozy layered textiles',
    promptDirective:
      'Scandinavian Nordic aesthetic: pale birch and light oak furniture, soft dove-grey and muted sage layered textiles & throws, plush neutral area rug, minimalist matte-white lighting, fresh indoor greenery.',
    palette: ['#F8F9FA', '#DFE4E0', '#B5C2B7', '#4A524D'],
    highlights: ['Pale Birch Wood', 'Cozy Layered Knits', 'Indoor Greenery'],
  },
  {
    id: 'mid-century-modern',
    name: 'Mid-Century Modern',
    sectors: ['residential'],
    category: 'Contemporary',
    tagline: 'Iconic tapered walnut silhouettes, cognac leather & brass',
    promptDirective:
      'Mid-Century Modern aesthetic: rich American walnut timber with iconic tapered legs, cognac leather & warm olive/terracotta woven accents, brushed brass mid-century lighting, geometric wool rug.',
    palette: ['#F3ECE1', '#C87D4B', '#5D7052', '#3D261A'],
    highlights: ['Tapered Walnut', 'Cognac & Olive Tones', 'Warm Brass'],
  },
  {
    id: 'coastal-hamptons',
    name: 'Coastal Hamptons',
    sectors: ['residential'],
    category: 'Warm & Natural',
    tagline: 'Breezy white slipcovers, driftwood & soft ocean blues',
    promptDirective:
      'Coastal Hamptons aesthetic: crisp white linen textiles, light bleached driftwood & whitewashed oak furniture, natural sisal woven rug, soft coastal blue and sand accents, bright airy coastal light.',
    palette: ['#FFFFFF', '#E6DFD3', '#8CA8BE', '#34495E'],
    highlights: ['Crisp White Linen', 'Bleached Driftwood', 'Soft Ocean Blues'],
  },
  {
    id: 'modern-farmhouse',
    name: 'Modern Farmhouse',
    sectors: ['residential'],
    category: 'Warm & Natural',
    tagline: 'Cozy organic linen, reclaimed oak & matte black iron',
    promptDirective:
      'Elevated Modern Farmhouse aesthetic: warm natural reclaimed oak wood furniture, cozy cream & oatmeal organic linen fabrics, matte black wrought-iron accent lamps, woven jute rug, handcrafted stoneware ceramics.',
    palette: ['#F6F4F0', '#CBBBA0', '#6E5D4F', '#252422'],
    highlights: ['Reclaimed Oak', 'Organic Linen', 'Matte Iron Accents'],
  },
  {
    id: 'parisian-classic',
    name: 'Neoclassical Luxury',
    sectors: ['residential'],
    category: 'Luxury & Landed',
    tagline: 'Timeless European elegance, curved velvet & gilded accents',
    promptDirective:
      'Neoclassical Luxury aesthetic: sculptural ivory velvet upholstery, antique brushed brass and marble accents, subtle gilded frame detailing, refined neutral drapery, alabaster lighting.',
    palette: ['#F7F4EF', '#D5C7B2', '#A6895B', '#2B2927'],
    highlights: ['Ivory Velvet', 'Antique Brass', 'Alabaster Lighting'],
  },

  // ── COMMERCIAL PRESETS ──
  {
    id: 'comm-tech-office',
    name: 'Modern Tech & Creative HQ',
    sectors: ['commercial'],
    category: 'Office & Workspace',
    tagline: 'Biophilic light oak desks, acoustic felt & collaborative energy',
    promptDirective:
      'Modern Singapore CBD Tech & Creative HQ styling: clean white and natural oak modular workstations, charcoal ergonomic task chairs, architectural linear LED pendants, acoustic wood-slat & felt accents, indoor greenery planters, bright productive daylight.',
    palette: ['#F4F5F6', '#D7CFC2', '#4B5563', '#1E293B'],
    highlights: ['Light Oak & White', 'Acoustic Accents', 'Biophilic Greenery'],
  },
  {
    id: 'comm-executive-suite',
    name: 'Grade-A Corporate Executive',
    sectors: ['commercial'],
    category: 'Office & Workspace',
    tagline: 'Prestigious dark walnut, saddle leather & CBD boardroom polish',
    promptDirective:
      'Grade-A CBD Law / Finance Executive Office styling: rich smoked walnut timber tables/desks, cognac/espresso leather seating, brushed bronze architectural lighting, neutral tailored carpet tiles, understated prestigious corporate authority.',
    palette: ['#ECE9E2', '#9C7A5B', '#4A433D', '#1C1917'],
    highlights: ['Smoked Walnut', 'Executive Leather', 'CBD Prestige'],
  },
  {
    id: 'comm-luxury-retail',
    name: 'Minimalist Luxury Boutique',
    sectors: ['commercial'],
    category: 'Retail & Shophouse',
    tagline: 'Sculptural travertine plinths, brushed steel & gallery lighting',
    promptDirective:
      'Minimalist Luxury Retail Flagship styling: architectural travertine and microcement display plinths, slim brushed stainless-steel perimeter racks, warm museum-grade track spotlighting, spacious curated gallery floor.',
    palette: ['#F6F4EF', '#DDD6CA', '#8F877C', '#262523'],
    highlights: ['Travertine Plinths', 'Track Spotlights', 'Gallery Retail'],
  },
  {
    id: 'comm-artisan-cafe',
    name: 'Artisan Specialty Cafe & Bistro',
    sectors: ['commercial'],
    category: 'F&B & Hospitality',
    tagline: 'Warm bentwood seating, terrazzo tables & inviting cafe glow',
    promptDirective:
      'Contemporary Specialty Cafe & Bistro styling: warm oak and terrazzo bistro tables, curved timber and olive leather banquette seating, warm globe pendant lighting, specialty espresso bar counter styling, cozy hospitality vibe.',
    palette: ['#F3EFE6', '#C9A882', '#526354', '#2C241E'],
    highlights: ['Terrazzo & Oak', 'Banquette Seating', 'Warm Cafe Lighting'],
  },
  {
    id: 'comm-medical-wellness',
    name: 'Medical & Aesthetic Wellness Clinic',
    sectors: ['commercial'],
    category: 'Healthcare & Wellness',
    tagline: 'Calming alabaster curves, hygienic surfaces & spa-clinic trust',
    promptDirective:
      'Upscale Medical & Aesthetic Wellness Clinic styling: serene warm-white and soft sand palette, curved minimalist reception/consultation furniture, soft indirect cove lighting, hygienic stone & pale oak surfaces, calm reassuring atmosphere.',
    palette: ['#FAF9F6', '#EAE3D7', '#C5B8A5', '#4B4843'],
    highlights: ['Calm Spa-Clinic Tone', 'Soft Curved Forms', 'Hygienic Stone'],
  },

  // ── INDUSTRIAL PRESETS ──
  {
    id: 'ind-b1-clean-tech',
    name: 'B1 Clean-Tech & Robotics Lab',
    sectors: ['industrial'],
    category: 'B1 Tech & R&D',
    tagline: 'ESD modular workbenches, crisp epoxy floor & high-tech precision',
    promptDirective:
      'Singapore B1 Clean-Tech & Electronics/Robotics Innovation Lab styling: sleek white and anodized-aluminum modular technical workbenches, ergonomic lab chairs, organized component shelving, spotless light-grey epoxy floor, crisp 5000K high-bay LED lighting.',
    palette: ['#F3F5F7', '#CBD5E1', '#64748B', '#1E293B'],
    highlights: ['Modular Tech Benches', 'Clean Grey Epoxy', 'High-Bay LED'],
  },
  {
    id: 'ind-warehouse-racking',
    name: 'Modern Logistics & Pallet Racking',
    sectors: ['industrial'],
    category: 'Warehouse & B2',
    tagline: 'High-clearance selective racking, safety aisles & organized storage',
    promptDirective:
      'Modern Logistics & Distribution Warehouse staging: heavy-duty industrial selective pallet racking neatly aligned with uniform shrink-wrapped pallets, crisp yellow/white safety walkway floor markings, clean polished concrete/epoxy floor, clear forklift aisle.',
    palette: ['#E5E7EB', '#9CA3AF', '#F59E0B', '#1F2937'],
    highlights: ['Selective Pallet Racks', 'Safety Floor Lines', 'Clear Aisleways'],
  },
  {
    id: 'ind-showroom-loft',
    name: 'Industrial Showroom & Creative Studio',
    sectors: ['industrial'],
    category: 'Showroom & Ancillary',
    tagline: 'Matte black steel, polished concrete & architectural track lights',
    promptDirective:
      'B1 Industrial Client Showroom & Design Studio styling: matte black steel framing, warm timber collaboration table, architectural product display plinths, track spotlighting, polished concrete industrial-chic character.',
    palette: ['#E6E4E0', '#A68059', '#4B4B49', '#191919'],
    highlights: ['Blackened Steel', 'Display Plinths', 'Studio Track Lights'],
  },

  // ── UNIVERSAL UTILITY PRESET (ALL SECTORS) ──
  {
    id: 'declutter-empty',
    name: 'Declutter & Bare Handover Shell',
    sectors: ['residential', 'commercial', 'industrial'],
    category: 'Handover & Declutter',
    tagline: 'Remove existing furniture/equipment to show clean bare handover space',
    promptDirective:
      'Virtual Declutter & Bare Handover Shell preparation: cleanly remove all movable furniture, desks, racks, boxes, equipment, cables, and clutter while restoring seamless flooring, clean walls, columns, windows, and natural lighting.',
    palette: ['#FAFAFA', '#EAE6DF', '#C4BCB0', '#66625E'],
    highlights: ['Zero Clutter', 'Clean Bare Shell', 'True Floorplate'],
  },
];

export function getPresetsForSector(sector: PropertySector): StagingStylePreset[] {
  if (sector === 'others') return STAGING_STYLE_PRESETS;
  return STAGING_STYLE_PRESETS.filter((p) => p.sectors.includes(sector));
}

export interface VideoMotionPreset {
  id: string;
  name: string;
  description: string;
  veoPrompt: string;
}

export const VIDEO_MOTION_PRESETS: VideoMotionPreset[] = [
  {
    id: 'inside-360',
    name: '360° Inside-Room Walkthrough',
    description: 'Full 360° spherical camera sweep standing inside the space',
    veoPrompt:
      'Smooth stabilized 360-degree interior real estate camera standing inside the center of the staged space, slowly rotating horizontally around the room to showcase windows, layout, walls, and ceiling with natural daylight.',
  },
  {
    id: 'dolly-in',
    name: 'Architectural Dolly Push-In',
    description: 'Smooth stabilized gimbal glide forward into the styled space',
    veoPrompt:
      'Smooth cinematic real estate gimbal camera slowly pushing forward into the staged property space, natural daylight subtly shifting across textures, photorealistic 4k architectural showcase.',
  },
  {
    id: 'pan-reveal',
    name: 'Wide Luxury Pan Reveal',
    description: 'Gentle horizontal sweep showcasing the full floorplate width',
    veoPrompt:
      'Slow stabilized wide-angle real estate camera panning smoothly across the staged property space, highlighting spatial flow and natural light.',
  },
  {
    id: 'sunlight-breeze',
    name: 'Natural Light & Atmosphere',
    description: 'Subtle daylight movement across architectural surfaces',
    veoPrompt:
      'Subtle locked-off drifting real estate shot where warm sunlight gently moves across the staged interior space, calm high-end property commercial.',
  },
];
