export type ThemeEngine = 'xp' | 'win98';

export type AppScreen = 'camera' | 'gallery' | 'editor' | 'settings';

export type CameraMode = 'AUTO' | 'PRO' | 'NIGHT' | 'PORTRAIT' | 'RETRO' | 'NEON';

export type FlashMode = 'Auto' | 'On' | 'Off' | 'Torch';

export type TimerSeconds = 0 | 3 | 5 | 10;

export type AspectRatioOption = '4:3' | '16:9' | '1:1';

export type PhotoResolutionOption = 'Low' | 'Medium' | 'High' | 'Max Device Resolution';

export type VideoResolutionOption = '1080p' | '2K' | '4K';

export type VideoFpsOption = 30 | 60;

export type WhiteBalanceOption = 'Auto' | 'Daylight' | 'Cloudy' | 'Tungsten' | 'Fluorescent';

export type FilterFamily = 'None' | 'NeonFilter' | 'VHSFilter' | 'CCDFilter' | 'KodakFilter' | 'FujiFilter';

export type NeonSubPreset =
  | 'Magenta glow'
  | 'Purple highlights'
  | 'Blue lighting'
  | 'Electric cyan'
  | 'Blue + Purple + Pink'
  | 'Purple skies'
  | 'Pink highlights';

export type DateStampPreset = 'retro_2003' | 'live_clock';
export type DateStampColor = 'amber' | 'neon_pink' | 'classic_red';

export interface ProControls {
  iso: number; // 50 - 6400
  shutterIndex: number; // maps to SHUTTER_SPEEDS array (1/8000 to 30s)
  exposureComp: number; // -2.0 to +2.0 EV
  whiteBalance: WhiteBalanceOption;
  manualFocus: number; // 0 (near) to 100 (infinity)
}

export interface PortraitControls {
  blurStrength: number; // 0 - 100
  skinTone: number; // -50 to +50
  portraitLight: number; // 0 - 100
  faceSmooth: number; // 0 - 100
}

export interface FilterConfig {
  family: FilterFamily;
  neonPreset: NeonSubPreset;
  intensity: number; // 0 - 100
  filmGrain: number; // 0 - 100
  dateStampEnabled: boolean;
  dateStampText: string;
}

export interface EditorAdjustments {
  cropAspect: 'Original' | '4:3' | '16:9' | '1:1';
  rotation: number; // 0, 90, 180, 270
  fineRotate: number; // -15 to 15 deg
  flipHorizontal: boolean;
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  sharpness: number; // 0 to 100
  portraitBlur: number; // 0 to 100
  filmGrain: number; // 0 to 100
  retroFilter: FilterFamily;
  neonPreset: NeonSubPreset;
  filterIntensity: number; // 0 to 100
  dateStampEnabled: boolean;
  dateStampText: string;
  dateStampColor: DateStampColor;
}

export interface MediaMetadata {
  iso: number;
  shutterSpeed: string;
  aspectRatio: AspectRatioOption;
  resolutionLabel: string;
  mode: CameraMode;
  filterLabel: string;
  whiteBalance: WhiteBalanceOption;
  dateStamp?: string;
}

export interface MediaItem {
  id: string;
  fileName: string;
  folderPath: string; // e.g., Pictures/NeonCam/
  album: string;
  mediaType: 'photo' | 'video';
  dataUrl: string;
  thumbnailUrl: string;
  createdAt: number;
  favorite: boolean;
  width: number;
  height: number;
  durationSec?: number;
  metadata: MediaMetadata;
}

export interface AppSettings {
  theme: ThemeEngine;
  shutterSound: boolean;
  showGridlines: boolean;
  mirrorFrontCamera: boolean;
  dateStampEnabled: boolean;
  dateStampPreset: DateStampPreset;
  dateStampColor: DateStampColor;
  defaultQuality: PhotoResolutionOption;
  videoResolution: VideoResolutionOption;
  videoFps: VideoFpsOption;
}
