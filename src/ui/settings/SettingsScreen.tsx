import React, { useState } from 'react';
import { Monitor, RotateCcw, Trash2 } from 'lucide-react';
import {
  AppSettings,
  DateStampColor,
  PhotoResolutionOption,
  VideoFpsOption,
  VideoResolutionOption,
} from '../../types/camera';
import { RetroButton, RetroPanel } from '../ThemePrimitives';

interface SettingsScreenProps {
  settings: AppSettings;
  mediaCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetSettings: () => void;
  onRestoreSamples: () => Promise<void>;
  onClearAllMedia: () => Promise<void>;
}

const PHOTO_QUALITIES: PhotoResolutionOption[] = [
  'Low',
  'Medium',
  'High',
  'Max Device Resolution',
];
const VIDEO_RESOLUTIONS: VideoResolutionOption[] = ['1080p', '2K', '4K'];
const VIDEO_FPS: VideoFpsOption[] = [30, 60];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  mediaCount,
  onUpdateSettings,
  onResetSettings,
  onRestoreSamples,
  onClearAllMedia,
}) => {
  const theme = settings.theme;
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      {/* Theme Engine */}
      <RetroPanel theme={theme} title="UI Theme Engine">
        <p className="text-xs text-[#333333] mb-3">
          Switch the NeonCam.exe desktop chrome between Windows XP Luna silver/blue and
          Windows 98 classic bevels.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <RetroButton
            theme={theme}
            variant={settings.theme === 'xp' ? 'primary' : 'default'}
            onClick={() => onUpdateSettings({ theme: 'xp' })}
          >
            <span className="inline-flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5" />
              XP Theme Engine
            </span>
          </RetroButton>
          <RetroButton
            theme={theme}
            variant={settings.theme === 'win98' ? 'primary' : 'default'}
            onClick={() => onUpdateSettings({ theme: 'win98' })}
          >
            <span className="inline-flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5" />
              Win98 Theme Engine
            </span>
          </RetroButton>
        </div>
      </RetroPanel>

      {/* Date Stamp Engine */}
      <RetroPanel theme={theme} title="Retro Date Stamp Engine">
        <div className="space-y-2.5 text-xs">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-semibold">Burn Date Stamp on Capture</span>
            <input
              type="checkbox"
              checked={settings.dateStampEnabled}
              onChange={(e) => onUpdateSettings({ dateStampEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#245EDB]"
            />
          </label>

          <div>
            <div className="font-semibold mb-1">Timestamp Format</div>
            <div className="grid grid-cols-2 gap-2">
              <RetroButton
                theme={theme}
                variant={settings.dateStampPreset === 'retro_2003' ? 'primary' : 'default'}
                onClick={() => onUpdateSettings({ dateStampPreset: 'retro_2003' })}
                className="font-lcd"
              >
                12/03/2003 18:42
              </RetroButton>
              <RetroButton
                theme={theme}
                variant={settings.dateStampPreset === 'live_clock' ? 'primary' : 'default'}
                onClick={() => onUpdateSettings({ dateStampPreset: 'live_clock' })}
              >
                Live System Clock
              </RetroButton>
            </div>
          </div>

          <div>
            <div className="font-semibold mb-1">LCD Ink Color</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['amber', 'Amber 2003'],
                  ['neon_pink', 'Neon Pink'],
                  ['classic_red', 'Quartz Red'],
                ] as [DateStampColor, string][]
              ).map(([id, label]) => (
                <RetroButton
                  key={id}
                  theme={theme}
                  variant={settings.dateStampColor === id ? 'primary' : 'default'}
                  onClick={() => onUpdateSettings({ dateStampColor: id })}
                >
                  {label}
                </RetroButton>
              ))}
            </div>
          </div>
        </div>
      </RetroPanel>

      {/* Camera & Video Defaults */}
      <RetroPanel theme={theme} title="Camera & Video Hardware Preferences">
        <div className="space-y-3 text-xs">
          <div>
            <div className="font-semibold mb-1">Default Capture Quality</div>
            <div className="grid grid-cols-2 gap-1.5">
              {PHOTO_QUALITIES.map((q) => (
                <RetroButton
                  key={q}
                  theme={theme}
                  variant={settings.defaultQuality === q ? 'primary' : 'default'}
                  onClick={() => onUpdateSettings({ defaultQuality: q })}
                >
                  {q}
                </RetroButton>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="font-semibold mb-1">Video Resolution</div>
              <div className="flex gap-1">
                {VIDEO_RESOLUTIONS.map((res) => (
                  <RetroButton
                    key={res}
                    theme={theme}
                    variant={settings.videoResolution === res ? 'primary' : 'default'}
                    onClick={() => onUpdateSettings({ videoResolution: res })}
                    className="flex-1 !px-2"
                  >
                    {res}
                  </RetroButton>
                ))}
              </div>
            </div>
            <div>
              <div className="font-semibold mb-1">Video Frame Rate</div>
              <div className="flex gap-1">
                {VIDEO_FPS.map((fps) => (
                  <RetroButton
                    key={fps}
                    theme={theme}
                    variant={settings.videoFps === fps ? 'primary' : 'default'}
                    onClick={() => onUpdateSettings({ videoFps: fps })}
                    className="flex-1 !px-2"
                  >
                    {fps}fps
                  </RetroButton>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-black/15">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold">Mechanical Shutter Sound</span>
              <input
                type="checkbox"
                checked={settings.shutterSound}
                onChange={(e) => onUpdateSettings({ shutterSound: e.target.checked })}
                className="w-4 h-4 accent-[#245EDB]"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold">Viewfinder Gridlines (3x3)</span>
              <input
                type="checkbox"
                checked={settings.showGridlines}
                onChange={(e) => onUpdateSettings({ showGridlines: e.target.checked })}
                className="w-4 h-4 accent-[#245EDB]"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold">Mirror Front-Facing Camera</span>
              <input
                type="checkbox"
                checked={settings.mirrorFrontCamera}
                onChange={(e) =>
                  onUpdateSettings({ mirrorFrontCamera: e.target.checked })
                }
                className="w-4 h-4 accent-[#245EDB]"
              />
            </label>
          </div>
        </div>
      </RetroPanel>

      {/* Storage Repository */}
      <RetroPanel theme={theme} title="Storage Repository (Pictures/NeonCam/)">
        <div className="space-y-3 text-xs">
          <div className="p-2.5 bg-white border border-[#9E9E9E] font-lcd space-y-1">
            <div>Folder: C:\Users\User\Pictures\NeonCam\</div>
            <div>Saved Items: {mediaCount}</div>
            <div>Package ID: com.neoncam.exe</div>
          </div>

          <div className="flex flex-wrap gap-2">
            <RetroButton
              theme={theme}
              onClick={async () => {
                await onRestoreSamples();
                flashNotice('Restored sample digicam photos to Pictures/NeonCam/');
              }}
            >
              Restore Sample Photos
            </RetroButton>

            <RetroButton
              theme={theme}
              onClick={() => {
                onResetSettings();
                flashNotice('Preferences reset to defaults.');
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Preferences
              </span>
            </RetroButton>
          </div>

          <div className="pt-2 border-t border-black/15">
            {!confirmClear ? (
              <RetroButton
                theme={theme}
                onClick={() => setConfirmClear(true)}
                className="text-[#B91C1C]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Trash2 className="w-3.5 h-3.5" />
                  Empty Pictures/NeonCam/
                </span>
              </RetroButton>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-[#B91C1C]">
                  Delete all {mediaCount} saved items?
                </span>
                <RetroButton
                  theme={theme}
                  variant="primary"
                  onClick={async () => {
                    await onClearAllMedia();
                    setConfirmClear(false);
                    flashNotice('Cleared Pictures/NeonCam/ storage.');
                  }}
                >
                  Confirm Delete
                </RetroButton>
                <RetroButton
                  theme={theme}
                  onClick={() => setConfirmClear(false)}
                >
                  Cancel
                </RetroButton>
              </div>
            )}
          </div>

          {notice && (
            <div className="px-3 py-1.5 font-semibold bg-[#E6F2FF] border border-[#3C7FF0] text-[#10307A]">
              {notice}
            </div>
          )}
        </div>
      </RetroPanel>
    </div>
  );
};
