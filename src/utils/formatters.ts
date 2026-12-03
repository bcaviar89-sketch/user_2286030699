import {
  AspectRatioOption,
  DateStampColor,
  FilterFamily,
  NeonSubPreset,
  WhiteBalanceOption,
} from '../types/camera';

export const SHUTTER_SPEEDS: { label: string; evOffset: number; blurTrail: number }[] = [
  { label: '1/8000', evOffset: -1.4, blurTrail: 0 },
  { label: '1/4000', evOffset: -1.1, blurTrail: 0 },
  { label: '1/2000', evOffset: -0.8, blurTrail: 0 },
  { label: '1/1000', evOffset: -0.5, blurTrail: 0 },
  { label: '1/500', evOffset: -0.3, blurTrail: 0 },
  { label: '1/250', evOffset: -0.15, blurTrail: 0 },
  { label: '1/125', evOffset: 0, blurTrail: 0 },
  { label: '1/60', evOffset: 0.15, blurTrail: 0.05 },
  { label: '1/30', evOffset: 0.3, blurTrail: 0.12 },
  { label: '1/15', evOffset: 0.45, blurTrail: 0.2 },
  { label: '1/4', evOffset: 0.65, blurTrail: 0.32 },
  { label: '1s', evOffset: 0.85, blurTrail: 0.45 },
  { label: '4s', evOffset: 1.05, blurTrail: 0.6 },
  { label: '15s', evOffset: 1.25, blurTrail: 0.75 },
  { label: '30s', evOffset: 1.45, blurTrail: 0.9 },
];

export function formatTimestampForStamp(preset: 'retro_2003' | 'live_clock'): string {
  if (preset === 'retro_2003') {
    return '12/03/2003  18:42';
  }
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${mm}/${dd}/${yyyy}  ${hh}:${min}`;
}

export function getStampFillColor(color: DateStampColor): string {
  switch (color) {
    case 'neon_pink':
      return '#ff5ec4';
    case 'classic_red':
      return '#ff3b30';
    case 'amber':
    default:
      return '#ff9914';
  }
}

export function getWhiteBalanceTint(wb: WhiteBalanceOption): [number, number, number] {
  switch (wb) {
    case 'Daylight':
      return [1.04, 1.0, 0.95];
    case 'Cloudy':
      return [1.1, 1.02, 0.88];
    case 'Tungsten':
      return [0.85, 0.96, 1.18];
    case 'Fluorescent':
      return [0.95, 1.08, 1.04];
    case 'Auto':
    default:
      return [1.0, 1.0, 1.0];
  }
}

export function getAspectDimensions(
  aspect: AspectRatioOption,
  maxWidth: number
): { width: number; height: number } {
  switch (aspect) {
    case '16:9':
      return { width: maxWidth, height: Math.round((maxWidth * 9) / 16) };
    case '1:1':
      return { width: maxWidth, height: maxWidth };
    case '4:3':
    default:
      return { width: maxWidth, height: Math.round((maxWidth * 3) / 4) };
  }
}

export function getFilterLabel(family: FilterFamily, neonPreset: NeonSubPreset): string {
  if (family === 'NeonFilter') {
    return `Neon · ${neonPreset}`;
  }
  return family === 'None' ? 'Natural' : family.replace('Filter', '');
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
