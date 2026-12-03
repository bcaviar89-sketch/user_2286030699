import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  FlipHorizontal2,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
} from 'lucide-react';
import { imageProcessingRepository } from '../../camera/ImageProcessingRepository';
import { FILTER_DEFINITIONS, NEON_PRESETS } from '../../filters/filterDefinitions';
import {
  AppSettings,
  DateStampColor,
  EditorAdjustments,
  MediaItem,
} from '../../types/camera';
import { formatTimestampForStamp, getFilterLabel } from '../../utils/formatters';
import { RetroButton, RetroPanel } from '../ThemePrimitives';

interface EditorScreenProps {
  settings: AppSettings;
  activeItem: MediaItem | null;
  availablePhotos: MediaItem[];
  onSelectPhoto: (item: MediaItem) => void;
  onSaveEdited: (item: MediaItem, overwrite: boolean) => Promise<void>;
  onBackToGallery: () => void;
}

const DEFAULT_ADJUSTMENTS = (settings: AppSettings): EditorAdjustments => ({
  cropAspect: 'Original',
  rotation: 0,
  fineRotate: 0,
  flipHorizontal: false,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  sharpness: 12,
  portraitBlur: 0,
  filmGrain: 10,
  retroFilter: 'None',
  neonPreset: 'Magenta glow',
  filterIntensity: 80,
  dateStampEnabled: false,
  dateStampText: formatTimestampForStamp(settings.dateStampPreset),
  dateStampColor: settings.dateStampColor,
});

export const EditorScreen: React.FC<EditorScreenProps> = ({
  settings,
  activeItem,
  availablePhotos,
  onSelectPhoto,
  onSaveEdited,
  onBackToGallery,
}) => {
  const theme = settings.theme;
  const isXp = theme === 'xp';
  const [adj, setAdj] = useState<EditorAdjustments>(() =>
    DEFAULT_ADJUSTMENTS(settings)
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const renderTimerRef = useRef<number | null>(null);

  // Reset adjustments when switching active photo
  useEffect(() => {
    setAdj(DEFAULT_ADJUSTMENTS(settings));
    setPreviewUrl(activeItem?.dataUrl ?? null);
  }, [activeItem?.id, settings]);

  // Live preview processing pipeline
  useEffect(() => {
    if (!activeItem) return;
    if (renderTimerRef.current) {
      window.clearTimeout(renderTimerRef.current);
    }
    renderTimerRef.current = window.setTimeout(() => {
      void imageProcessingRepository
        .processEditedPhoto(activeItem.dataUrl, adj, 960)
        .then((res) => {
          setPreviewUrl(res.dataUrl);
        })
        .catch(() => {
          // Retain previous preview frame on transient error
        });
    }, 65);

    return () => {
      if (renderTimerRef.current) {
        window.clearTimeout(renderTimerRef.current);
      }
    };
  }, [activeItem, adj]);

  const updateAdj = (patch: Partial<EditorAdjustments>) => {
    setAdj((prev) => ({ ...prev, ...patch }));
  };

  const handleSave = async (overwrite: boolean) => {
    if (!activeItem) return;
    setSaving(true);
    try {
      const processed = await imageProcessingRepository.processEditedPhoto(
        activeItem.dataUrl,
        adj,
        2000
      );
      const now = new Date();
      const stampSuffix = `${String(now.getHours()).padStart(2, '0')}${String(
        now.getMinutes()
      ).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;

      const savedItem: MediaItem = overwrite
        ? {
            ...activeItem,
            dataUrl: processed.dataUrl,
            thumbnailUrl: processed.thumbnailUrl,
            width: processed.width,
            height: processed.height,
            metadata: {
              ...activeItem.metadata,
              filterLabel: getFilterLabel(adj.retroFilter, adj.neonPreset),
              dateStamp: adj.dateStampEnabled ? adj.dateStampText : undefined,
            },
          }
        : {
            ...activeItem,
            id: `nc-edit-${Date.now()}`,
            fileName: activeItem.fileName.replace(/(\.\w+)?$/, `_EDIT_${stampSuffix}.jpg`),
            album: 'Edited',
            dataUrl: processed.dataUrl,
            thumbnailUrl: processed.thumbnailUrl,
            createdAt: Date.now(),
            width: processed.width,
            height: processed.height,
            metadata: {
              ...activeItem.metadata,
              filterLabel: getFilterLabel(adj.retroFilter, adj.neonPreset),
              dateStamp: adj.dateStampEnabled ? adj.dateStampText : undefined,
            },
          };

      await onSaveEdited(savedItem, overwrite);
      setStatusMsg(
        overwrite
          ? `Updated ${savedItem.fileName}`
          : `Saved copy ${savedItem.fileName} to Pictures/NeonCam/`
      );
      window.setTimeout(() => setStatusMsg(null), 2800);
    } finally {
      setSaving(false);
    }
  };

  const handleExportDownload = () => {
    if (!activeItem || !previewUrl) return;
    const link = document.createElement('a');
    link.href = previewUrl;
    link.download = activeItem.fileName.replace(/(\.\w+)?$/, '_edited.jpg');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!activeItem) {
    return (
      <RetroPanel theme={theme} className="p-6 text-center space-y-3">
        <p className="text-sm font-bold text-[#111111]">
          Select a photo from Pictures/NeonCam/ to start editing
        </p>
        {availablePhotos.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto pt-2">
            {availablePhotos.slice(0, 8).map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => onSelectPhoto(photo)}
                className="border border-[#777777] bg-black aspect-[4/3] overflow-hidden cursor-pointer hover:border-[#245EDB]"
              >
                <img
                  src={photo.thumbnailUrl}
                  alt={photo.fileName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        ) : (
          <RetroButton theme={theme} variant="primary" onClick={onBackToGallery}>
            Go to Gallery
          </RetroButton>
        )}
      </RetroPanel>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* LEFT: Photo Canvas & Action Bar */}
      <div className="lg:col-span-7 flex flex-col gap-3">
        <RetroPanel theme={theme}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="text-xs font-bold truncate">
              Editing: <span className="font-lcd">{activeItem.fileName}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <RetroButton
                theme={theme}
                onMouseDown={() => setShowOriginal(true)}
                onMouseUp={() => setShowOriginal(false)}
                onMouseLeave={() => setShowOriginal(false)}
                onClick={() => setShowOriginal((v) => !v)}
                className="!min-h-[32px]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  {showOriginal ? 'Showing Original' : 'Compare Original'}
                </span>
              </RetroButton>

              <RetroButton
                theme={theme}
                onClick={() => setAdj(DEFAULT_ADJUSTMENTS(settings))}
                className="!min-h-[32px]"
              >
                Reset
              </RetroButton>
            </div>
          </div>

          <div className="bg-[#111319] p-3 border border-[#404452] flex items-center justify-center min-h-[300px] md:min-h-[420px]">
            <img
              src={showOriginal ? activeItem.dataUrl : previewUrl ?? activeItem.dataUrl}
              alt={activeItem.fileName}
              referrerPolicy="no-referrer"
              className="max-h-[460px] w-auto object-contain"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <RetroButton
                theme={theme}
                variant="primary"
                disabled={saving}
                onClick={() => void handleSave(false)}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Processing...' : 'Save Copy'}
                </span>
              </RetroButton>

              <RetroButton
                theme={theme}
                disabled={saving}
                onClick={() => void handleSave(true)}
              >
                Overwrite
              </RetroButton>

              <RetroButton theme={theme} onClick={handleExportDownload}>
                <span className="inline-flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5" />
                  Export JPG
                </span>
              </RetroButton>
            </div>

            {availablePhotos.length > 1 && (
              <select
                aria-label="Switch edited photo"
                value={activeItem.id}
                onChange={(e) => {
                  const found = availablePhotos.find((p) => p.id === e.target.value);
                  if (found) onSelectPhoto(found);
                }}
                className={`text-xs px-2 py-1.5 border ${
                  isXp ? 'bg-white border-[#7F9DB9]' : 'bg-white border-[#808080]'
                }`}
              >
                {availablePhotos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fileName}
                  </option>
                ))}
              </select>
            )}
          </div>

          {statusMsg && (
            <div className="mt-2.5 px-3 py-1.5 text-xs font-semibold bg-[#E6F2FF] border border-[#3C7FF0] text-[#10307A]">
              {statusMsg}
            </div>
          )}
        </RetroPanel>
      </div>

      {/* RIGHT: Crop, Rotate, Tone, Retro/Neon Effects, Portrait Blur, Date Stamp, Grain */}
      <div className="lg:col-span-5 flex flex-col gap-3">
        {/* Crop & Rotate */}
        <RetroPanel theme={theme} title="Crop & Rotate">
          <div className="space-y-2.5 text-xs">
            <div>
              <div className="font-semibold mb-1">Crop Aspect</div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['Original', '4:3', '16:9', '1:1'] as const).map((aspect) => (
                  <RetroButton
                    key={aspect}
                    theme={theme}
                    variant={adj.cropAspect === aspect ? 'primary' : 'default'}
                    onClick={() => updateAdj({ cropAspect: aspect })}
                    className="!min-h-[32px] !px-2"
                  >
                    {aspect}
                  </RetroButton>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <RetroButton
                theme={theme}
                onClick={() =>
                  updateAdj({ rotation: (adj.rotation + 270) % 360 })
                }
                className="!min-h-[32px]"
              >
                <span className="inline-flex items-center gap-1">
                  <RotateCcw className="w-3.5 h-3.5" />
                  -90°
                </span>
              </RetroButton>
              <RetroButton
                theme={theme}
                onClick={() =>
                  updateAdj({ rotation: (adj.rotation + 90) % 360 })
                }
                className="!min-h-[32px]"
              >
                <span className="inline-flex items-center gap-1">
                  <RotateCw className="w-3.5 h-3.5" />
                  +90°
                </span>
              </RetroButton>
              <RetroButton
                theme={theme}
                variant={adj.flipHorizontal ? 'active' : 'default'}
                onClick={() => updateAdj({ flipHorizontal: !adj.flipHorizontal })}
                className="!min-h-[32px]"
              >
                <span className="inline-flex items-center gap-1">
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  Flip
                </span>
              </RetroButton>
            </div>

            <div>
              <div className="flex justify-between font-semibold mb-1">
                <span>Straighten</span>
                <span className="font-lcd">{adj.fineRotate}°</span>
              </div>
              <input
                type="range"
                min={-15}
                max={15}
                step={1}
                value={adj.fineRotate}
                onChange={(e) => updateAdj({ fineRotate: Number(e.target.value) })}
                className="retro-slider w-full"
              />
            </div>
          </div>
        </RetroPanel>

        {/* Brightness, Contrast, Saturation, Sharpness */}
        <RetroPanel theme={theme} title="Color & Tone">
          <div className="space-y-2 text-xs">
            {(
              [
                ['Brightness', 'brightness', -100, 100],
                ['Contrast', 'contrast', -100, 100],
                ['Saturation', 'saturation', -100, 100],
                ['Sharpness', 'sharpness', 0, 100],
                ['Portrait Blur', 'portraitBlur', 0, 100],
                ['Film Grain', 'filmGrain', 0, 100],
              ] as const
            ).map(([label, key, min, max]) => (
              <div key={key}>
                <div className="flex justify-between font-semibold mb-0.5">
                  <span>{label}</span>
                  <span className="font-lcd">{adj[key]}</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={adj[key]}
                  onChange={(e) =>
                    updateAdj({ [key]: Number(e.target.value) } as Partial<EditorAdjustments>)
                  }
                  className="retro-slider w-full"
                />
              </div>
            ))}
          </div>
        </RetroPanel>

        {/* Retro & Neon Effects + Date Stamp */}
        <RetroPanel theme={theme} title="Retro, Neon & Date Stamp">
          <div className="grid grid-cols-3 gap-1.5 mb-2.5">
            {FILTER_DEFINITIONS.map((def) => (
              <RetroButton
                key={def.family}
                theme={theme}
                variant={adj.retroFilter === def.family ? 'primary' : 'default'}
                onClick={() => updateAdj({ retroFilter: def.family })}
                className="!min-h-[32px] !px-2"
              >
                {def.label}
              </RetroButton>
            ))}
          </div>

          {adj.retroFilter === 'NeonFilter' && (
            <div className="mb-2.5 pt-2 border-t border-black/15">
              <div className="text-[11px] font-bold mb-1.5 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#A855F7]" />
                Neon Effects
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {NEON_PRESETS.map((preset) => (
                  <RetroButton
                    key={preset.id}
                    theme={theme}
                    variant={adj.neonPreset === preset.id ? 'primary' : 'default'}
                    onClick={() => updateAdj({ neonPreset: preset.id })}
                    className="!min-h-[30px] !px-2 text-left"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate w-full">
                      <span
                        className="w-2.5 h-2.5 shrink-0 border border-black/30"
                        style={{ background: preset.swatchGradient }}
                      />
                      <span className="truncate text-[11px]">{preset.id}</span>
                    </span>
                  </RetroButton>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 text-xs pt-1 border-t border-black/15">
            <div>
              <div className="flex justify-between font-semibold mb-0.5">
                <span>Effect Intensity</span>
                <span className="font-lcd">{adj.filterIntensity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={adj.filterIntensity}
                onChange={(e) => updateAdj({ filterIntensity: Number(e.target.value) })}
                className="retro-slider w-full"
              />
            </div>

            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="font-semibold">Burn-in Date Stamp</span>
              <input
                type="checkbox"
                checked={adj.dateStampEnabled}
                onChange={(e) => updateAdj({ dateStampEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#245EDB]"
              />
            </label>

            {adj.dateStampEnabled && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={adj.dateStampText}
                  onChange={(e) => updateAdj({ dateStampText: e.target.value })}
                  aria-label="Date stamp text"
                  className="flex-1 px-2 py-1 text-xs font-lcd bg-white border border-[#808080]"
                />
                <select
                  aria-label="Date stamp color"
                  value={adj.dateStampColor}
                  onChange={(e) =>
                    updateAdj({ dateStampColor: e.target.value as DateStampColor })
                  }
                  className="px-2 py-1 text-xs bg-white border border-[#808080]"
                >
                  <option value="amber">Amber</option>
                  <option value="neon_pink">Neon Pink</option>
                  <option value="classic_red">Red</option>
                </select>
              </div>
            )}
          </div>
        </RetroPanel>
      </div>
    </div>
  );
};
