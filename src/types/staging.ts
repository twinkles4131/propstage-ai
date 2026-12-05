export type RoomType =
  | 'living_room'
  | 'bedroom'
  | 'dining_room'
  | 'kitchen'
  | 'home_office'
  | 'balcony'
  | 'bathroom';

export interface StagingStylePreset {
  id: string;
  name: string;
  category: 'Contemporary' | 'Warm & Natural' | 'Luxury & Classic' | 'Utility';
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
  panoramaUrl?: string;
  aiNotes?: string;
}

export interface VideoMockup {
  id: string;
  createdAt: string;
  variantId: string;
  title: string;
  motionPresetId: string;
  videoUrl: string;
  source: 'veo-ai' | 'instant-3d-reel';
  aspectRatio: '16:9' | '9:16';
}

export interface RoomPhoto {
  id: string;
  name: string;
  roomType: RoomType;
  originalImageUrl: string;
  unstagedPanoramaUrl?: string;
  variants: StagedVariant[];
  activeVariantId: string | null;
  videos: VideoMockup[];
}

export interface PropertyListing {
  id: string;
  title: string;
  address: string;
  specs: string;
  rooms: RoomPhoto[];
  combinedVideos?: VideoMockup[];
}

export type ActiveStudioTab = 'staging' | 'view3d' | 'video';
