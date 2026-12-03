import { FilterFamily, NeonSubPreset } from '../types/camera';

export interface FilterDefinition {
  family: FilterFamily;
  label: string;
  shortDesc: string;
  shaderId: number;
}

export const FILTER_DEFINITIONS: FilterDefinition[] = [
  {
    family: 'None',
    label: 'Natural',
    shortDesc: 'Clean unprocessed sensor output',
    shaderId: 0,
  },
  {
    family: 'NeonFilter',
    label: 'Neon Shader',
    shortDesc: 'Magenta, purple, cyan & electric highlights',
    shaderId: 1,
  },
  {
    family: 'CCDFilter',
    label: 'CCD 2003',
    shortDesc: 'Crisp early-2000s compact digicam tone',
    shaderId: 2,
  },
  {
    family: 'VHSFilter',
    label: 'VHS Tape',
    shortDesc: 'Scanlines, chroma drift & analog warmth',
    shaderId: 3,
  },
  {
    family: 'KodakFilter',
    label: 'Kodak Gold',
    shortDesc: 'Golden amber midtones & nostalgic lift',
    shaderId: 4,
  },
  {
    family: 'FujiFilter',
    label: 'Fuji Superia',
    shortDesc: 'Cool emerald shadows & vivid highlights',
    shaderId: 5,
  },
];

export interface NeonPresetSpec {
  id: NeonSubPreset;
  index: number;
  shadowTint: [number, number, number];
  midTint: [number, number, number];
  highlightTint: [number, number, number];
  glowAmount: number;
  swatchGradient: string;
}

export const NEON_PRESETS: NeonPresetSpec[] = [
  {
    id: 'Magenta glow',
    index: 0,
    shadowTint: [0.16, 0.04, 0.22],
    midTint: [0.95, 0.25, 0.72],
    highlightTint: [1.0, 0.55, 0.92],
    glowAmount: 0.42,
    swatchGradient: 'linear-gradient(135deg, #2b0938, #e11d98)',
  },
  {
    id: 'Purple highlights',
    index: 1,
    shadowTint: [0.06, 0.05, 0.18],
    midTint: [0.58, 0.35, 0.95],
    highlightTint: [0.86, 0.58, 1.0],
    glowAmount: 0.35,
    swatchGradient: 'linear-gradient(135deg, #17123b, #a855f7)',
  },
  {
    id: 'Blue lighting',
    index: 2,
    shadowTint: [0.03, 0.1, 0.28],
    midTint: [0.18, 0.52, 0.98],
    highlightTint: [0.58, 0.82, 1.0],
    glowAmount: 0.32,
    swatchGradient: 'linear-gradient(135deg, #071946, #3b82f6)',
  },
  {
    id: 'Electric cyan',
    index: 3,
    shadowTint: [0.02, 0.12, 0.22],
    midTint: [0.08, 0.85, 0.95],
    highlightTint: [0.62, 1.0, 1.0],
    glowAmount: 0.36,
    swatchGradient: 'linear-gradient(135deg, #052034, #06b6d4)',
  },
  {
    id: 'Blue + Purple + Pink',
    index: 4,
    shadowTint: [0.05, 0.16, 0.44],
    midTint: [0.55, 0.28, 0.88],
    highlightTint: [1.0, 0.44, 0.78],
    glowAmount: 0.44,
    swatchGradient: 'linear-gradient(135deg, #2563eb, #9333ea, #ec4899)',
  },
  {
    id: 'Purple skies',
    index: 5,
    shadowTint: [0.12, 0.06, 0.24],
    midTint: [0.5, 0.3, 0.78],
    highlightTint: [0.78, 0.62, 1.0],
    glowAmount: 0.28,
    swatchGradient: 'linear-gradient(135deg, #211042, #7c3aed)',
  },
  {
    id: 'Pink highlights',
    index: 6,
    shadowTint: [0.12, 0.06, 0.16],
    midTint: [0.85, 0.4, 0.68],
    highlightTint: [1.0, 0.68, 0.86],
    glowAmount: 0.38,
    swatchGradient: 'linear-gradient(135deg, #2d1128, #f472b6)',
  },
];

export function getNeonPresetSpec(preset: NeonSubPreset): NeonPresetSpec {
  return NEON_PRESETS.find((item) => item.id === preset) ?? NEON_PRESETS[0];
}
