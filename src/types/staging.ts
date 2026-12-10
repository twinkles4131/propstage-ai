export type PropertySector = 'residential' | 'commercial' | 'industrial' | 'others';

export type ResidentialSubType = 'hdb' | 'condo' | 'landed' | 'resi_others';
export type CommercialSubType =
  | 'office'
  | 'retail'
  | 'fnb'
  | 'shophouse'
  | 'medical'
  | 'comm_others';
export type IndustrialSubType =
  | 'b1_light'
  | 'b2_heavy'
  | 'warehouse'
  | 'rnd_lab'
  | 'showroom'
  | 'ind_others';
export type OtherSectorSubType = 'other_custom';

export type PropertySubType =
  | ResidentialSubType
  | CommercialSubType
  | IndustrialSubType
  | OtherSectorSubType;

export type RoomType =
  // Residential spaces
  | 'living_room'
  | 'bedroom'
  | 'common_bedroom'
  | 'dining_room'
  | 'kitchen'
  | 'home_office'
  | 'balcony'
  | 'bathroom'
  | 'utility'
  // Commercial spaces
  | 'reception'
  | 'open_office'
  | 'director_office'
  | 'boardroom'
  | 'retail_floor'
  | 'fnb_dining'
  | 'pantry'
  // Industrial spaces
  | 'b1_production'
  | 'warehouse_floor'
  | 'rnd_cleanroom'
  | 'mezzanine_office'
  | 'industrial_showroom'
  | 'loading_bay'
  | 'other_space';

export interface StagingStylePreset {
  id: string;
  name: string;
  sectors: PropertySector[]; // Which property sectors show this preset
  category: string;
  tagline: string;
  promptDirective: string;
  palette: [string, string, string, string];
  highlights: string[];
}

export interface StagedVariant {
  id: string;
  createdAt: string;
  stylePresetId: string;
  styleLabel: string;
  customPrompt?: string;
  referenceImageDataUrl?: string;
  imageUrl: string;
  depthMapUrl?: string;
  aiNotes?: string;
}

export type VoiceGender = 'female' | 'male';

export type NarrationTone =
  | 'luxury'
  | 'warm'
  | 'energetic'
  | 'executive'
  | 'calm';

export interface VoiceOption {
  id: string;
  name: string;
  gender: VoiceGender;
  description: string;
}

export interface SuggestedScript {
  id: string;
  label: string;
  script: string;
}

export type NarrationSource = 'none' | 'my-voice' | 'ai-voice';

export type VideoRevealStyle =
  | 'curtain-wipe'
  | 'side-by-side'
  | 'multi-style-flip';

export type CameraAngleView = 'eye-level' | 'top-view' | 'side-view';

export type VideoCameraAngle =
  | 'eye-level'
  | 'detail-zoom'
  | 'top-reveal'
  | 'side-pan';

export type AmbientMusicPreset =
  | 'none'
  | 'luxury-lounge'
  | 'warm-acoustic'
  | 'modern-minimal';

export type CaptionStyle = 'classic' | 'tiktok-karaoke';

export interface ReelsCreativeConfig {
  enableHook: boolean;
  hookText: string;
  enableSpecBadges: boolean;
  priceTag: string;
  mrtOrLocationTag: string;
  customHighlightTag: string;
  enablePollOverlay: boolean;
  pollPromptText: string;
  captionStyle: CaptionStyle;
  enableAgentEndCard: boolean;
  agentName: string;
  agencyAndCea: string;
  contactNumber: string;
  ctaHeadline: string;
}

export interface RawVideoStop {
  id: string;
  timestampSec: number;
  label: string;
  rawFrameDataUrl: string;
  linkedRoomId?: string;
  customAfterImageUrl?: string;
}

export interface CustomVoiceTrack {
  id: string;
  label: string;
  audioUrl: string;
  source: 'recorded' | 'uploaded';
  durationSec?: number;
  createdAt: string;
}

export type AvatarFrameStyle = 'circle' | 'card' | 'standing';
export type AvatarPosition = 'bottom-right' | 'bottom-left';

export interface AvatarOption {
  id: string;
  name: string;
  role: string;
  imageUrl: string;
  fullBodyImageUrl?: string;
  isCustom?: boolean;
}

export interface VideoMockup {
  id: string;
  createdAt: string;
  variantId: string;
  title: string;
  motionPresetId: string;
  videoUrl: string;
  hasNarration?: boolean;
  hasAvatar?: boolean;
  voiceLabel?: string;
  source: 'veo-ai' | 'instant-3d-reel';
  aspectRatio: '16:9' | '9:16';
}

export interface RoomPhoto {
  id: string;
  name: string;
  roomType: RoomType;
  /** Empty string "" when created as a floor-plan / room-count placeholder slot awaiting photo upload */
  originalImageUrl: string;
  /** Optional real 360° equirectangular photo uploaded from a 360° camera (Ricoh Theta / Insta360) */
  original360Url?: string;
  includeInTour?: boolean;
  variants: StagedVariant[];
  activeVariantId: string | null;
  videos: VideoMockup[];
}

export interface FacilityPhoto {
  id: string;
  name: string;
  imageUrl: string;
  includeInTour: boolean;
}

export interface PropertyListing {
  id: string;
  title: string;
  sector: PropertySector;
  subType: PropertySubType;
  customSubTypeLabel?: string;
  address: string;
  specs: string;
  roomCount: number;
  toiletCount: number;
  floorPlanImageUrl?: string;
  floorPlanSummary?: string;
  rooms: RoomPhoto[];
  facilities: FacilityPhoto[];
  combinedVideos?: VideoMockup[];
  /** Optional raw phone walkthrough video uploaded by the agent for freeze-frame Before→After staging reveals */
  rawWalkthroughVideoUrl?: string;
  rawWalkthroughVideoName?: string;
  rawVideoStops?: RawVideoStop[];
}

export type ActiveStudioTab = 'staging' | 'view3d' | 'video';
