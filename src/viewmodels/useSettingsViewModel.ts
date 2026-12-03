import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SETTINGS, storageRepository } from '../storage/StorageRepository';
import { AppSettings } from '../types/camera';

export function useSettingsViewModel() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    storageRepository.loadSettings().then((saved) => {
      if (mounted) {
        setSettings(saved);
        setLoaded(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void storageRepository.saveSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    void storageRepository.saveSettings(DEFAULT_SETTINGS);
  }, []);

  return {
    settings,
    loaded,
    updateSettings,
    resetSettings,
  };
}
