import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FolderOpen,
  Heart,
  ImagePlus,
  Pencil,
  Play,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { MediaItem, ThemeEngine } from '../../types/camera';
import { formatDuration } from '../../utils/formatters';
import { RetroButton, RetroPanel } from '../ThemePrimitives';

interface GalleryScreenProps {
  theme: ThemeEngine;
  items: MediaItem[];
  onToggleFavorite: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (item: MediaItem) => void;
  onImportPhoto: (item: MediaItem) => Promise<void>;
  onBackToCamera: () => void;
}

type GalleryTab = 'recent' | 'albums' | 'favorites';

export const GalleryScreen: React.FC<GalleryScreenProps> = ({
  theme,
  items,
  onToggleFavorite,
  onDelete,
  onEdit,
  onImportPhoto,
  onBackToCamera,
}) => {
  const [activeTab, setActiveTab] = useState<GalleryTab>('recent');
  const [selectedAlbum, setSelectedAlbum] = useState<string>('All');
  const [lightboxItem, setLightboxItem] = useState<MediaItem | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isXp = theme === 'xp';

  const albums = useMemo(() => {
    const names = new Set<string>(['All']);
    items.forEach((item) => names.add(item.album || 'Recent'));
    return Array.from(names);
  }, [items]);

  const filteredItems = useMemo(() => {
    if (activeTab === 'favorites') {
      return items.filter((item) => item.favorite);
    }
    if (activeTab === 'albums' && selectedAlbum !== 'All') {
      return items.filter((item) => (item.album || 'Recent') === selectedAlbum);
    }
    return items;
  }, [activeTab, items, selectedAlbum]);

  const handleDownload = (item: MediaItem) => {
    const link = document.createElement('a');
    link.href = item.dataUrl;
    link.download = item.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleShare = async (item: MediaItem) => {
    try {
      const response = await fetch(item.dataUrl);
      const blob = await response.blob();
      const file = new File([blob], item.fileName, {
        type: item.mediaType === 'video' ? 'video/webm' : 'image/jpeg',
      });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: item.fileName,
          text: `Captured with NeonCam.exe (${item.metadata.filterLabel})`,
          files: [file],
        });
        setShareMessage(`Shared ${item.fileName}`);
      } else {
        handleDownload(item);
        setShareMessage(`Saved ${item.fileName} to downloads for sharing.`);
      }
    } catch {
      handleDownload(item);
      setShareMessage(`Downloaded ${item.fileName}`);
    }
    window.setTimeout(() => setShareMessage(null), 2600);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      const img = new Image();
      img.onload = async () => {
        const newItem: MediaItem = {
          id: `nc-imp-${Date.now()}`,
          fileName: file.name,
          folderPath: 'Pictures/NeonCam/',
          album: 'Imported',
          mediaType: 'photo',
          dataUrl,
          thumbnailUrl: dataUrl,
          createdAt: Date.now(),
          favorite: false,
          width: img.naturalWidth,
          height: img.naturalHeight,
          metadata: {
            iso: 100,
            shutterSpeed: '1/125',
            aspectRatio: '4:3',
            resolutionLabel: `${img.naturalWidth}x${img.naturalHeight}`,
            mode: 'AUTO',
            filterLabel: 'Imported',
            whiteBalance: 'Auto',
          },
        };
        await onImportPhoto(newItem);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileImport}
      />

      {/* Explorer Path & Navigation Header */}
      <RetroPanel theme={theme}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <FolderOpen className="w-4 h-4 text-[#D97706] shrink-0" />
            <span className="font-bold shrink-0">Address:</span>
            <span
              className={`px-2.5 py-1 font-lcd text-[11px] truncate border ${
                isXp
                  ? 'bg-white border-[#9E9E9E] text-[#111111]'
                  : 'bg-white border-t-[#808080] border-l-[#808080] border-r-[#FFFFFF] border-b-[#FFFFFF] text-black'
              }`}
            >
              C:\Users\User\Pictures\NeonCam\
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <RetroButton
              theme={theme}
              variant={activeTab === 'recent' ? 'primary' : 'default'}
              onClick={() => setActiveTab('recent')}
            >
              Recent Photos ({items.length})
            </RetroButton>
            <RetroButton
              theme={theme}
              variant={activeTab === 'albums' ? 'primary' : 'default'}
              onClick={() => setActiveTab('albums')}
            >
              Albums ({albums.length - 1})
            </RetroButton>
            <RetroButton
              theme={theme}
              variant={activeTab === 'favorites' ? 'primary' : 'default'}
              onClick={() => setActiveTab('favorites')}
            >
              Favorites ({items.filter((i) => i.favorite).length})
            </RetroButton>
            <RetroButton
              theme={theme}
              onClick={() => fileInputRef.current?.click()}
            >
              <span className="inline-flex items-center gap-1.5">
                <ImagePlus className="w-3.5 h-3.5" />
                Import
              </span>
            </RetroButton>
          </div>
        </div>

        {/* Album Sub-filter Row */}
        {activeTab === 'albums' && (
          <div className="mt-3 pt-2.5 border-t border-black/15 flex flex-wrap items-center gap-1.5">
            {albums.map((alb) => (
              <RetroButton
                key={alb}
                theme={theme}
                variant={selectedAlbum === alb ? 'active' : 'default'}
                onClick={() => setSelectedAlbum(alb)}
                className="!min-h-[30px] !px-2.5 !py-1"
              >
                {alb}
              </RetroButton>
            ))}
          </div>
        )}
      </RetroPanel>

      {shareMessage && (
        <div className="px-3 py-2 text-xs font-semibold bg-[#E6F2FF] border border-[#3C7FF0] text-[#10307A]">
          {shareMessage}
        </div>
      )}

      {/* Gallery Media Grid */}
      {filteredItems.length === 0 ? (
        <RetroPanel theme={theme} className="py-12 text-center">
          <p className="text-sm font-semibold text-[#333333] mb-2">
            No items in this view inside Pictures/NeonCam/
          </p>
          <p className="text-xs text-[#555555] mb-4">
            Capture a photo or video with NeonCam, or switch tabs to view all captures.
          </p>
          <RetroButton theme={theme} variant="primary" onClick={onBackToCamera}>
            Open Camera Viewfinder
          </RetroButton>
        </RetroPanel>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className={`${
                isXp ? 'xp-panel' : 'win98-raised'
              } p-2.5 flex flex-col gap-2`}
            >
              {/* Thumbnail */}
              <button
                type="button"
                onClick={() => setLightboxItem(item)}
                className="relative w-full aspect-[4/3] bg-black overflow-hidden border border-[#555555] cursor-pointer group block"
              >
                <img
                  src={item.thumbnailUrl}
                  alt={item.fileName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                />
                {item.mediaType === 'video' && (
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <div className="px-2.5 py-1 bg-black/75 text-white text-xs font-lcd flex items-center gap-1.5">
                      <Play className="w-3.5 h-3.5 fill-white" />
                      {formatDuration(item.durationSec ?? 0)}
                    </div>
                  </div>
                )}
              </button>

              {/* Title + Clean Unboxed Metadata */}
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-[#111111] truncate">
                    {item.fileName}
                  </h4>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    aria-label={
                      item.favorite ? 'Remove from favorites' : 'Add to favorites'
                    }
                    className="p-1 cursor-pointer shrink-0"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        item.favorite
                          ? 'fill-[#E11D48] text-[#E11D48]'
                          : 'text-[#666666]'
                      }`}
                    />
                  </button>
                </div>

                <div className="text-[11px] text-[#4A4A4A] font-lcd truncate mt-0.5">
                  <span>{item.album}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{item.metadata.filterLabel}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{item.metadata.aspectRatio}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1.5 pt-1 border-t border-black/10">
                {item.mediaType === 'photo' && (
                  <RetroButton
                    theme={theme}
                    variant="primary"
                    onClick={() => onEdit(item)}
                    className="flex-1 !min-h-[34px]"
                  >
                    <span className="inline-flex items-center justify-center gap-1.5">
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </span>
                  </RetroButton>
                )}

                <RetroButton
                  theme={theme}
                  onClick={() => void handleShare(item)}
                  className="flex-1 !min-h-[34px]"
                >
                  <span className="inline-flex items-center justify-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5" />
                    Share
                  </span>
                </RetroButton>

                <RetroButton
                  theme={theme}
                  onClick={() => onDelete(item.id)}
                  title="Delete photo"
                  aria-label={`Delete ${item.fileName}`}
                  className="!min-h-[34px] !px-2.5"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#B91C1C]" />
                </RetroButton>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.fileName}
        >
          <div
            className={`w-full max-w-4xl ${
              isXp ? 'xp-window' : 'win98-window'
            }`}
          >
            <div
              className={`flex items-center justify-between px-3 py-1.5 ${
                isXp ? 'xp-titlebar rounded-t-[6px]' : 'win98-titlebar'
              }`}
            >
              <span className="text-xs font-bold truncate">
                {lightboxItem.folderPath}
                {lightboxItem.fileName}
              </span>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close preview"
                className={`w-6 h-6 flex items-center justify-center cursor-pointer ${
                  isXp
                    ? 'bg-[#D94A38] text-white border border-white/60 rounded-[3px]'
                    : 'win98-btn'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-3 bg-[#111319]">
              {lightboxItem.mediaType === 'video' ? (
                <video
                  src={lightboxItem.dataUrl}
                  controls
                  autoPlay
                  className="max-h-[65vh] w-full object-contain mx-auto bg-black"
                />
              ) : (
                <img
                  src={lightboxItem.dataUrl}
                  alt={lightboxItem.fileName}
                  referrerPolicy="no-referrer"
                  className="max-h-[65vh] w-auto mx-auto object-contain"
                />
              )}
            </div>

            <div
              className={`p-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
                isXp ? 'bg-[#D6D6D6]' : 'bg-[#C0C0C0]'
              }`}
            >
              <div className="font-lcd text-[#222222] space-x-2">
                <span>Mode: {lightboxItem.metadata.mode}</span>
                <span>·</span>
                <span>ISO {lightboxItem.metadata.iso}</span>
                <span>·</span>
                <span>{lightboxItem.metadata.shutterSpeed}</span>
                <span>·</span>
                <span>{lightboxItem.metadata.resolutionLabel}</span>
                <span>·</span>
                <span>{lightboxItem.metadata.filterLabel}</span>
              </div>
              <div className="flex items-center gap-2">
                <RetroButton
                  theme={theme}
                  onClick={() => handleDownload(lightboxItem)}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </span>
                </RetroButton>
                {lightboxItem.mediaType === 'photo' && (
                  <RetroButton
                    theme={theme}
                    variant="primary"
                    onClick={() => {
                      const target = lightboxItem;
                      setLightboxItem(null);
                      onEdit(target);
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Pencil className="w-3.5 h-3.5" />
                      Open in Editor
                    </span>
                  </RetroButton>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
