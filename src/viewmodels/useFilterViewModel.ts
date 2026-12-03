import { useCallback, useState } from 'react';
import {
  CameraMode,
  FilterConfig,
  FilterFamily,
  NeonSubPreset,
} from '../types/camera';
import { formatTimestampForStamp } from '../utils/formatters';

export function useFilterViewModel() {
  const [filterConfig, setFilterConfig] = useState<FilterConfig>({
    family: 'NeonFilter',
    neonPreset: 'Magenta glow',
    intensity: 78,
    filmGrain: 18,
    dateStampEnabled: true,
    dateStampText: formatTimestampForStamp('retro_2003'),
  });

  const setFilterFamily = useCallback((family: FilterFamily) => {
    setFilterConfig((prev) => ({
      ...prev,
      family,
      intensity: family === 'None' ? 0 : prev.intensity === 0 ? 78 : prev.intensity,
    }));
  }, []);

  const setNeonPreset = useCallback((neonPreset: NeonSubPreset) => {
    setFilterConfig((prev) => ({
      ...prev,
      family: 'NeonFilter',
      neonPreset,
      intensity: prev.intensity === 0 ? 80 : prev.intensity,
    }));
  }, []);

  const setIntensity = useCallback((intensity: number) => {
    setFilterConfig((prev) => ({ ...prev, intensity }));
  }, []);

  const setFilmGrain = useCallback((filmGrain: number) => {
    setFilterConfig((prev) => ({ ...prev, filmGrain }));
  }, []);

  const applyModeFilterDefaults = useCallback((mode: CameraMode) => {
    setFilterConfig((prev) => {
      if (mode === 'NEON') {
        return {
          ...prev,
          family: 'NeonFilter',
          intensity: 85,
          filmGrain: 16,
        };
      }
      if (mode === 'RETRO') {
        return {
          ...prev,
          family: prev.family === 'VHSFilter' || prev.family === 'KodakFilter' || prev.family === 'FujiFilter'
            ? prev.family
            : 'CCDFilter',
          intensity: 82,
          filmGrain: 34,
        };
      }
      if (mode === 'AUTO') {
        return {
          ...prev,
          family: 'None',
          intensity: 0,
          filmGrain: 8,
        };
      }
      if (mode === 'NIGHT') {
        return {
          ...prev,
          family: prev.family === 'None' ? 'NeonFilter' : prev.family,
          neonPreset: prev.family === 'None' ? 'Blue + Purple + Pink' : prev.neonPreset,
          intensity: prev.family === 'None' ? 68 : prev.intensity,
          filmGrain: 24,
        };
      }
      return prev;
    });
  }, []);

  return {
    filterConfig,
    setFilterConfig,
    setFilterFamily,
    setNeonPreset,
    setIntensity,
    setFilmGrain,
    applyModeFilterDefaults,
  };
}
