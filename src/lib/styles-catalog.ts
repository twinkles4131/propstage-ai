import { RoomType, StagingStylePreset } from '@/types/staging';

export const ROOM_TYPES: { id: RoomType; label: string }[] = [
  { id: 'living_room', label: 'Living Room' },
  { id: 'bedroom', label: 'Master / Guest Bedroom' },
  { id: 'dining_room', label: 'Dining Area' },
  { id: 'kitchen', label: 'Kitchen & Island' },
  { id: 'home_office', label: 'Study / Home Office' },
  { id: 'balcony', label: 'Balcony / Patio Terrace' },
  { id: 'bathroom', label: 'Bathroom / Ensuite' },
];

export const ROOM_FURNITURE_GUIDES: Record<RoomType, string> = {
  living_room:
    'Furnish strictly as a Living Room: appropriately scaled sofa or sectional, coffee table, accent lounge chair, textured area rug, tasteful media console or framed wall art, floor lamp, and subtle indoor greenery. Keep clear walkways to sliding doors/balconies.',
  bedroom:
    'Furnish strictly as a Bedroom: a properly scaled queen or king bed with headboard positioned against the main solid wall (NEVER blocking windows or built-in wardrobe doors), crisp layered luxury bedding & throw pillows, matching bedside nightstands with warm table lamps, soft area rug extending beneath the bed, and subtle wall art/curtains. Do NOT place a living room sofa set or coffee table in the bedroom.',
  dining_room:
    'Furnish strictly as a Dining Area: a properly scaled 6-to-8-seater dining table with matching dining chairs positioned in the open dining zone, tasteful centerpiece tableware, optional area rug beneath the dining table, and cohesive pendant/ambient accents. Keep any existing built-in kitchen islands and cabinets untouched.',
  kitchen:
    'Stage strictly as a Kitchen & Island: add stylish counter bar stools neatly tucked along the existing island, minimal high-end countertop styling (ceramic fruit bowl, espresso/kettle accents, wooden cutting board, small herb planter). Keep ALL existing cabinetry, countertops, appliances, and walls completely unchanged.',
  home_office:
    'Furnish strictly as a Study / Home Office: sleek architectural work desk, designer ergonomic chair, minimal desk lamp, framed art, subtle credenza/bookshelf styling, and woven area rug.',
  balcony:
    'Furnish strictly as a Balcony / Patio Terrace: outdoor teak or woven lounge chairs, small outdoor side table, potted tropical palms/plants, and subtle warm exterior lighting.',
  bathroom:
    'Stage strictly as a luxury spa Bathroom: neatly rolled cotton towels, minimalist stone vanity tray with amber glass dispensers, small botanical stem, keeping all fixed tiles, mirrors, and sanitary fixtures completely untouched.',
};

export const STAGING_STYLE_PRESETS: StagingStylePreset[] = [
  {
    id: 'modern-minimalist',
    name: 'Modern Minimalist',
    category: 'Contemporary',
    tagline: 'Clean architectural lines, warm boucle & oak accents',
    promptDirective:
      'Modern Minimalist aesthetic: clean contemporary silhouettes, cream boucle & warm neutral textiles, sculpted travertine stone accents, pale white oak timber finishes, matte off-white ceramics, gallery-minimalist art, uncluttered airy daylight.',
    palette: ['#F5F2EB', '#D8CFC2', '#8C7A6B', '#2C2A29'],
    highlights: ['Warm Neutrals', 'Travertine & Oak', 'Clean Silhouettes'],
  },
  {
    id: 'japandi-zen',
    name: 'Japandi Serene',
    category: 'Warm & Natural',
    tagline: 'Japanese wabi-sabi meets Scandinavian functional warmth',
    promptDirective:
      'Japandi Zen aesthetic: low-profile natural ash and warm walnut timber furniture, oatmeal & sand linen upholstery/bedding, handcrafted wabi-sabi stoneware ceramics with minimalist branches, woven paper/linen lighting, organic textured wool-jute rug, tranquil sunlit harmony.',
    palette: ['#EDE8DF', '#C9B99F', '#7D634B', '#3B3632'],
    highlights: ['Ash & Walnut Timber', 'Oatmeal Linen', 'Wabi-Sabi Ceramics'],
  },
  {
    id: 'quiet-luxury-penthouse',
    name: 'Quiet Luxury Penthouse',
    category: 'Luxury & Classic',
    tagline: 'Bespoke Italian silhouettes, veined marble & brushed bronze',
    promptDirective:
      'Ultra-prime Quiet Luxury Penthouse aesthetic: bespoke Italian designer forms, taupe/ivory plush upholstery, Calacatta Viola marble accents, brushed champagne bronze hardware & lighting, cashmere throws, curated abstract art, five-star luxury hotel refinement.',
    palette: ['#EFECE6', '#B8A99A', '#6E5A4F', '#1E1B18'],
    highlights: ['Italian Designer Forms', 'Calacatta Marble', 'Champagne Bronze'],
  },
  {
    id: 'scandinavian-hygge',
    name: 'Scandinavian Nordic',
    category: 'Warm & Natural',
    tagline: 'Bright airy birch wood, soft pastels & cozy layered textiles',
    promptDirective:
      'Scandinavian Nordic aesthetic: pale birch and light oak furniture, soft dove-grey and muted sage layered textiles & throws, plush neutral area rug, minimalist matte-white Nordic lighting, fresh indoor greenery, bright cozy hygge atmosphere.',
    palette: ['#F8F9FA', '#DFE4E0', '#B5C2B7', '#4A524D'],
    highlights: ['Pale Birch Wood', 'Cozy Layered Knits', 'Indoor Greenery'],
  },
  {
    id: 'mid-century-modern',
    name: 'Mid-Century Modern',
    category: 'Contemporary',
    tagline: 'Iconic tapered walnut silhouettes, cognac leather & brass',
    promptDirective:
      'Mid-Century Modern aesthetic: rich American walnut timber with iconic tapered legs, cognac leather & warm olive/terracotta woven accents, brushed brass mid-century lighting, geometric wool rug, Architectural Digest warmth.',
    palette: ['#F3ECE1', '#C87D4B', '#5D7052', '#3D261A'],
    highlights: ['Tapered Walnut', 'Cognac & Olive Tones', 'Warm Brass'],
  },
  {
    id: 'resort-tropical',
    name: 'Resort Tropical Villa',
    category: 'Warm & Natural',
    tagline: 'Lush Singapore / Bali luxury resort living with teak & rattan',
    promptDirective:
      'Luxury Tropical Resort Modern aesthetic: solid Burmese teak wood furniture, natural woven cane and rattan details, crisp white organic linen fabrics, lush indoor Kentia palms in stone planters, breezy Southeast Asian resort elegance.',
    palette: ['#F4F1EA', '#B6956B', '#3E6248', '#2A2118'],
    highlights: ['Burmese Teak', 'Woven Cane & Linen', 'Tropical Greenery'],
  },
  {
    id: 'coastal-hamptons',
    name: 'Coastal Hamptons',
    category: 'Warm & Natural',
    tagline: 'Breezy white slipcovers, driftwood & soft ocean blues',
    promptDirective:
      'Coastal Hamptons aesthetic: crisp white linen textiles, light bleached driftwood & whitewashed oak furniture, natural sisal woven rug, soft coastal blue and sand striped accents, clear glass/ceramic table lamps, bright airy coastal light.',
    palette: ['#FFFFFF', '#E6DFD3', '#8CA8BE', '#34495E'],
    highlights: ['Crisp White Linen', 'Bleached Driftwood', 'Soft Ocean Blues'],
  },
  {
    id: 'industrial-loft',
    name: 'Urban Industrial Loft',
    category: 'Contemporary',
    tagline: 'Matte black steel, distressed leather & Soho gallery edge',
    promptDirective:
      'Manhattan Soho Industrial Loft aesthetic: rich saddle-brown leather, reclaimed dark timber paired with matte black steel framing, warm architectural black metal lamps, vintage muted rug, curated monochrome framed art.',
    palette: ['#E2DED9', '#9E6238', '#4A4A48', '#1A1A1A'],
    highlights: ['Saddle Leather', 'Matte Black Steel', 'Gallery Art'],
  },
  {
    id: 'parisian-classic',
    name: 'Neoclassical Parisian',
    category: 'Luxury & Classic',
    tagline: 'Timeless Haussmann elegance, curved velvet & gilded accents',
    promptDirective:
      'Parisian Haussmann Neoclassical aesthetic: sculptural ivory velvet upholstery, antique brushed brass and marble accents, subtle gilded frame detailing, refined neutral drapery, alabaster lighting, timeless European grace.',
    palette: ['#F7F4EF', '#D5C7B2', '#A6895B', '#2B2927'],
    highlights: ['Ivory Velvet', 'Antique Brass', 'Alabaster Lighting'],
  },
  {
    id: 'art-deco-glam',
    name: 'Art Deco Revival',
    category: 'Luxury & Classic',
    tagline: 'Fluted timber, emerald velvet & geometric brass glamour',
    promptDirective:
      'Contemporary Art Deco aesthetic: channel-tufted emerald or deep navy velvet accents, fluted walnut wood and polished brass details, tiered frosted glass lighting, cream-and-gold geometric rug, boutique luxury allure.',
    palette: ['#F2ECE1', '#C59B5F', '#1B4D3E', '#1F1B24'],
    highlights: ['Channel Velvet', 'Fluted Walnut', 'Geometric Brass'],
  },
  {
    id: 'modern-farmhouse',
    name: 'Modern Farmhouse',
    category: 'Warm & Natural',
    tagline: 'Cozy organic linen, reclaimed oak & matte black iron',
    promptDirective:
      'Elevated Modern Farmhouse aesthetic: warm natural reclaimed oak wood furniture, cozy cream & oatmeal organic linen fabrics, subtle plaid or textured neutral throws, matte black wrought-iron accent lamps, woven jute rug, handcrafted stoneware ceramics.',
    palette: ['#F6F4F0', '#CBBBA0', '#6E5D4F', '#252422'],
    highlights: ['Reclaimed Oak', 'Organic Linen', 'Matte Iron Accents'],
  },
  {
    id: 'declutter-empty',
    name: 'Declutter & Virtual Empty',
    category: 'Utility',
    tagline: 'Remove existing clutter/furniture to showcase clean bare bones',
    promptDirective:
      'Virtual Declutter & Empty Room preparation: cleanly remove all movable furniture, boxes, clutter, cables, and personal items while keeping and restoring seamless flooring, clean painted walls, baseboards, windows, built-in wardrobes/cabinets, and natural room lighting.',
    palette: ['#FAFAFA', '#EAE6DF', '#C4BCB0', '#66625E'],
    highlights: ['Zero Movable Clutter', 'Clean Walls & Floors', 'True Proportions'],
  },
];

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
    description: 'Full 360° spherical camera sweep standing inside the room',
    veoPrompt:
      'Smooth stabilized 360-degree interior real estate camera standing inside the center of the luxury staged room, slowly rotating horizontally around the entire room to showcase the windows, seating/bed, walls, doorway, and ceiling with natural daylight and photorealistic architectural accuracy.',
  },
  {
    id: 'dolly-in',
    name: 'Architectural Dolly Push-In',
    description: 'Smooth stabilized gimbal glide forward into the styled room',
    veoPrompt:
      'Smooth cinematic real estate gimbal camera slowly pushing forward into the luxury staged room, natural daylight subtly shifting across the floor and furniture textures, photorealistic 4k architectural showcase, ultra steady.',
  },
  {
    id: 'pan-reveal',
    name: 'Wide Luxury Pan Reveal',
    description: 'Gentle horizontal sweep showcasing the full room width & layout',
    veoPrompt:
      'Slow stabilized wide-angle real estate camera panning smoothly across the beautifully staged room, highlighting spatial flow, natural window light, and interior design details, photorealistic luxury property video.',
  },
  {
    id: 'sunlight-breeze',
    name: 'Golden Hour & Sheer Breeze',
    description: 'Subtle sheer curtain movement & warm afternoon sunbeams',
    veoPrompt:
      'Subtle locked-off drifting luxury real estate shot where warm golden-hour sunlight gently moves across the room, sheer window curtains softly billow in a light breeze, calm high-end property commercial.',
  },
  {
    id: 'orbit-showcase',
    name: 'Parallax Orbit Showcase',
    description: '3D spatial arc around the centerpiece seating & architecture',
    veoPrompt:
      'Smooth cinematic arc shot gently orbiting around the centerpiece furniture of the staged property interior, revealing rich 3D depth between foreground decor and background architecture, steady real estate tour.',
  },
];
