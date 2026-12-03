/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Camera, FolderOpen, Settings as SettingsIcon, Sliders } from 'lucide-react';
import { storageRepository } from './storage/StorageRepository';
import { AppScreen, MediaItem } from './types/camera';
import { CameraScreen } from './ui/camera/CameraScreen';
import { EditorScreen } from './ui/editor/EditorScreen';
import { GalleryScreen } from './ui/gallery/GalleryScreen';
import { SettingsScreen } from './ui/settings/SettingsScreen';
import { DesktopWindowFrame, RetroButton } from './ui/ThemePrimitives';
import { useCameraViewModel } from './viewmodels/useCameraViewModel';
import { useFilterViewModel } from './viewmodels/useFilterViewModel';
import { useSettingsViewModel } from './viewmodels/useSettingsViewModel';

export default function App() {
  const { settings, loaded, updateSettings, resetSettings } = useSettingsViewModel();
  const cameraVm = useCameraViewModel(settings.defaultQuality);
  const filterVm = useFilterViewModel();

  const [screen, setScreen] = useState<AppScreen>('camera');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);

  // Sync camera defaults once persisted settings finish loading
  useEffect(() => {
    if (!loaded) return;
    cameraVm.setResolution(settings.defaultQuality);
    cameraVm.setVideoResolution(settings.videoResolution);
    cameraVm.setVideoFps(settings.videoFps);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  useEffect(() => {
    void storageRepository.listMedia().then((items) => {
      setMediaItems(items);
    });
  }, []);

  const handleMediaCaptured = useCallback(async (item: MediaItem) => {
    await storageRepository.saveMedia(item);
    setMediaItems((prev) => [item, ...prev]);
  }, []);

  const handleToggleFavorite = useCallback(async (id: string) => {
    setMediaItems((prev) => {
      const updated = prev.map((item) =>
        item.id === id ? { ...item, favorite: !item.favorite } : item
      );
      const changed = updated.find((i) => i.id === id);
      if (changed) {
        void storageRepository.saveMedia(changed);
      }
      return updated;
    });
  }, []);

  const handleDeleteMedia = useCallback(
    async (id: string) => {
      await storageRepository.deleteMedia(id);
      setMediaItems((prev) => prev.filter((item) => item.id !== id));
      if (editingItem?.id === id) {
        setEditingItem(null);
      }
    },
    [editingItem]
  );

  const handleSaveEdited = useCallback(
    async (item: MediaItem, overwrite: boolean) => {
      await storageRepository.saveMedia(item);
      setMediaItems((prev) => {
        if (overwrite) {
          return prev.map((m) => (m.id === item.id ? item : m));
        }
        return [item, ...prev];
      });
      setEditingItem(item);
    },
    []
  );

  const handleOpenEditor = useCallback(
    (item?: MediaItem) => {
      const target =
        item ?? mediaItems.find((m) => m.mediaType === 'photo') ?? null;
      setEditingItem(target);
      setScreen('editor');
    },
    [mediaItems]
  );

  const isXp = settings.theme === 'xp';
  const availablePhotos = mediaItems.filter((m) => m.mediaType === 'photo');

  return (
    <div
      className={`min-h-screen w-full transition-colors ${
        isFullscreen ? 'p-0' : 'p-2 sm:p-4 md:p-6'
      }`}
      style={{
        background: isXp
          ? 'linear-gradient(180deg, #1E4BA8 0%, #2D6FD8 48%, #387B34 48.3%, #4C9A43 100%)'
          : '#008080',
      }}
    >
      <DesktopWindowFrame
        theme={settings.theme}
        title="NeonCam.exe"
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((f) => !f)}
        onResetApp={() => setScreen('camera')}
      >
        {/* Top Window Toolbar: [Camera] [Gallery] [Editor] [Settings] + Theme Switch */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b ${
            isXp ? 'border-[#A7A7A7]' : 'border-[#808080]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <RetroButton
              theme={settings.theme}
              variant={screen === 'camera' ? 'primary' : 'default'}
              onClick={() => setScreen('camera')}
            >
              <span className="inline-flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5" />
                Camera
              </span>
            </RetroButton>

            <RetroButton
              theme={settings.theme}
              variant={screen === 'gallery' ? 'primary' : 'default'}
              onClick={() => setScreen('gallery')}
            >
              <span className="inline-flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5" />
                Gallery ({mediaItems.length})
              </span>
            </RetroButton>

            <RetroButton
              theme={settings.theme}
              variant={screen === 'editor' ? 'primary' : 'default'}
              onClick={() => handleOpenEditor(editingItem ?? undefined)}
            >
              <span className="inline-flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                Editor
              </span>
            </RetroButton>

            <RetroButton
              theme={settings.theme}
              variant={screen === 'settings' ? 'primary' : 'default'}
              onClick={() => setScreen('settings')}
            >
              <span className="inline-flex items-center gap-1.5">
                <SettingsIcon className="w-3.5 h-3.5" />
                Settings
              </span>
            </RetroButton>
          </div>

          {/* Quick Theme Engine Toggle */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[#222222] hidden sm:inline">
              Theme:
            </span>
            <RetroButton
              theme={settings.theme}
              variant={settings.theme === 'xp' ? 'active' : 'default'}
              onClick={() => updateSettings({ theme: 'xp' })}
              className="!min-h-[32px] !px-2.5 !py-1"
            >
              XP
            </RetroButton>
            <RetroButton
              theme={settings.theme}
              variant={settings.theme === 'win98' ? 'active' : 'default'}
              onClick={() => updateSettings({ theme: 'win98' })}
              className="!min-h-[32px] !px-2.5 !py-1"
            >
              Win98
            </RetroButton>
          </div>
        </div>

        {/* Active Screen */}
        {screen === 'camera' && (
          <CameraScreen
            settings={settings}
            cameraVm={cameraVm}
            filterConfig={filterVm.filterConfig}
            onSelectFilterFamily={filterVm.setFilterFamily}
            onSelectNeonPreset={filterVm.setNeonPreset}
            onFilterIntensityChange={filterVm.setIntensity}
            onFilmGrainChange={filterVm.setFilmGrain}
            onToggleDateStamp={(enabled) => {
              updateSettings({ dateStampEnabled: enabled });
              filterVm.setFilterConfig((prev) => ({
                ...prev,
                dateStampEnabled: enabled,
              }));
            }}
            onApplyModeFilterDefaults={filterVm.applyModeFilterDefaults}
            onMediaCaptured={handleMediaCaptured}
            latestMedia={mediaItems[0]}
            onOpenGallery={() => setScreen('gallery')}
            onEditMedia={(item) => handleOpenEditor(item)}
          />
        )}

        {screen === 'gallery' && (
          <GalleryScreen
            theme={settings.theme}
            items={mediaItems}
            onToggleFavorite={(id) => void handleToggleFavorite(id)}
            onDelete={(id) => void handleDeleteMedia(id)}
            onEdit={(item) => handleOpenEditor(item)}
            onImportPhoto={handleMediaCaptured}
            onBackToCamera={() => setScreen('camera')}
          />
        )}

        {screen === 'editor' && (
          <EditorScreen
            settings={settings}
            activeItem={editingItem ?? availablePhotos[0] ?? null}
            availablePhotos={availablePhotos}
            onSelectPhoto={(item) => setEditingItem(item)}
            onSaveEdited={handleSaveEdited}
            onBackToGallery={() => setScreen('gallery')}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            settings={settings}
            mediaCount={mediaItems.length}
            onUpdateSettings={updateSettings}
            onResetSettings={resetSettings}
            onRestoreSamples={async () => {
              const restored = await storageRepository.restoreSamplePhotos();
              setMediaItems(restored);
            }}
            onClearAllMedia={async () => {
              await storageRepository.clearAllMedia();
              setMediaItems([]);
              setEditingItem(null);
            }}
          />
        )}
      </DesktopWindowFrame>
    </div>
  );
}
