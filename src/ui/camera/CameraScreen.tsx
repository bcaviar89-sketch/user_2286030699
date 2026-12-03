import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  FlipHorizontal2,
  ImagePlus,
  Minus,
  Plus,
  Sparkles,
  SwitchCamera,
  Timer,
  Video,
  Zap,
} from 'lucide-react';
import { cameraRepository } from '../../camera/CameraRepository';
import { imageProcessingRepository } from '../../camera/ImageProcessingRepository';
import { FILTER_DEFINITIONS, NEON_PRESETS } from '../../filters/filterDefinitions';
import { ShaderParams } from '../../filters/WebGLShaderEngine';
import { SAMPLE_SCENE_URLS } from '../../storage/StorageRepository';
import {
  AppSettings,
  CameraMode,
  FilterConfig,
  MediaItem,
  VideoFpsOption,
  VideoResolutionOption,
  WhiteBalanceOption,
} from '../../types/camera';
import { audioSynth } from '../../utils/audioSynth';
import {
  formatDuration,
  formatTimestampForStamp,
  getAspectDimensions,
  getFilterLabel,
} from '../../utils/formatters';
import { SHUTTER_SPEEDS } from '../../utils/formatters';
import { DemoSceneKey, useCameraViewModel } from '../../viewmodels/useCameraViewModel';
import { videoRecorderService } from '../../video/VideoRecorderService';
import { RetroButton, RetroPanel } from '../ThemePrimitives';

interface CameraScreenProps {
  settings: AppSettings;
  cameraVm: ReturnType<typeof useCameraViewModel>;
  filterConfig: FilterConfig;
  onSelectFilterFamily: (family: FilterConfig['family']) => void;
  onSelectNeonPreset: (preset: FilterConfig['neonPreset']) => void;
  onFilterIntensityChange: (val: number) => void;
  onFilmGrainChange: (val: number) => void;
  onToggleDateStamp: (enabled: boolean) => void;
  onApplyModeFilterDefaults: (mode: CameraMode) => void;
  onMediaCaptured: (item: MediaItem) => Promise<void>;
  latestMedia?: MediaItem;
  onOpenGallery: () => void;
  onEditMedia: (item: MediaItem) => void;
}

const MODES: CameraMode[] = ['AUTO', 'PRO', 'NIGHT', 'PORTRAIT', 'RETRO', 'NEON'];
const WHITE_BALANCES: WhiteBalanceOption[] = [
  'Auto',
  'Daylight',
  'Cloudy',
  'Tungsten',
  'Fluorescent',
];
const VIDEO_RESOLUTIONS: VideoResolutionOption[] = ['1080p', '2K', '4K'];
const VIDEO_FPS: VideoFpsOption[] = [30, 60];

export const CameraScreen: React.FC<CameraScreenProps> = ({
  settings,
  cameraVm,
  filterConfig,
  onSelectFilterFamily,
  onSelectNeonPreset,
  onFilterIntensityChange,
  onFilmGrainChange,
  onToggleDateStamp,
  onApplyModeFilterDefaults,
  onMediaCaptured,
  latestMedia,
  onOpenGallery,
  onEditMedia,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const demoImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [countdownLeft, setCountdownLeft] = useState<number | null>(null);
  const [flashBurst, setFlashBurst] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [captureNotice, setCaptureNotice] = useState<string | null>(null);

  const isXp = settings.theme === 'xp';
  const theme = settings.theme;

  // Sync demo/uploaded image element whenever source changes
  useEffect(() => {
    const src =
      cameraVm.feedType === 'uploaded' && cameraVm.uploadedPreviewUrl
        ? cameraVm.uploadedPreviewUrl
        : SAMPLE_SCENE_URLS[cameraVm.demoScene];

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      demoImageRef.current = img;
    };
    img.src = src;
  }, [cameraVm.feedType, cameraVm.demoScene, cameraVm.uploadedPreviewUrl]);

  // Clean up webcam stream on unmount
  useEffect(() => {
    return () => {
      cameraRepository.stopWebcam();
    };
  }, []);

  const activateWebcam = useCallback(
    async (facingOverride?: 'environment' | 'user') => {
      const targetFacing = facingOverride ?? cameraVm.facing;
      try {
        cameraVm.setCameraError(null);
        const res = await cameraRepository.startWebcam(targetFacing);
        cameraVm.setHasTorch(res.hasTorch);
        cameraVm.setFeedType('webcam');
        if (videoRef.current) {
          videoRef.current.srcObject = res.stream;
          await videoRef.current.play();
        }
      } catch (err) {
        cameraVm.setCameraError(
          err instanceof Error
            ? err.message
            : 'Camera access denied or unavailable. Using Demo Viewfinder.'
        );
        cameraVm.setFeedType('demo');
      }
    },
    [cameraVm]
  );

  const switchToDemoFeed = useCallback(
    (scene?: DemoSceneKey) => {
      cameraRepository.stopWebcam();
      cameraVm.setCameraError(null);
      if (scene) cameraVm.setDemoScene(scene);
      cameraVm.setFeedType('demo');
    },
    [cameraVm]
  );

  const handleFlipCamera = useCallback(() => {
    const nextFacing = cameraVm.facing === 'environment' ? 'user' : 'environment';
    cameraVm.setFacing(nextFacing);
    if (cameraVm.feedType === 'webcam') {
      void activateWebcam(nextFacing);
    }
  }, [activateWebcam, cameraVm]);

  const handleModeSelect = (nextMode: CameraMode) => {
    cameraVm.setMode(nextMode);
    onApplyModeFilterDefaults(nextMode);
  };

  const buildShaderParams = useCallback(
    (timeSec: number): ShaderParams => {
      const shutter = SHUTTER_SPEEDS[cameraVm.proControls.shutterIndex] ?? SHUTTER_SPEEDS[6];
      const isoEv = Math.log2(cameraVm.proControls.iso / 400) * 0.45;
      const isoNoise = Math.max(0, (cameraVm.proControls.iso - 400) / 6000);
      const isNight = cameraVm.mode === 'NIGHT';
      const isPortrait = cameraVm.mode === 'PORTRAIT';
      const isPro = cameraVm.mode === 'PRO';

      const dateText = formatTimestampForStamp(settings.dateStampPreset);

      return {
        filterFamily: filterConfig.family,
        neonPreset: filterConfig.neonPreset,
        filterIntensity: filterConfig.intensity,
        brightness: 0,
        contrast: 0,
        saturation: 0,
        sharpness: filterConfig.family === 'CCDFilter' ? 28 : 10,
        exposureEv: isPro
          ? cameraVm.proControls.exposureComp + shutter.evOffset * 0.55 + isoEv
          : isNight
          ? 0.35
          : 0,
        isoNoise: isPro ? isoNoise : isNight ? 0.25 : 0.04,
        whiteBalance: isPro ? cameraVm.proControls.whiteBalance : 'Auto',
        focusBlur: isPro ? Math.max(0, (85 - cameraVm.proControls.manualFocus) / 100) : 0,
        portraitBlur: isPortrait ? cameraVm.portraitControls.blurStrength / 100 : 0,
        skinTone: isPortrait ? cameraVm.portraitControls.skinTone / 50 : 0,
        portraitLight: isPortrait ? cameraVm.portraitControls.portraitLight / 100 : 0,
        faceSmooth: isPortrait ? cameraVm.portraitControls.faceSmooth / 100 : 0,
        filmGrain: filterConfig.filmGrain / 100,
        zoom: cameraVm.zoom,
        mirrorHorizontal:
          cameraVm.feedType === 'webcam' &&
          cameraVm.facing === 'user' &&
          settings.mirrorFrontCamera,
        nightBoost: isNight ? 0.65 : 0,
        dateStampEnabled: settings.dateStampEnabled && filterConfig.dateStampEnabled,
        dateStampText: dateText,
        dateStampColor: settings.dateStampColor,
        timeSec,
      };
    },
    [cameraVm, filterConfig, settings]
  );

  // Live viewfinder animation loop -> Preview Frame -> GPU Shader -> Live Preview
  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now();

    const loop = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const targetDims = getAspectDimensions(cameraVm.aspect, 760);
        if (canvas.width !== targetDims.width || canvas.height !== targetDims.height) {
          canvas.width = targetDims.width;
          canvas.height = targetDims.height;
        }

        const timeSec = (now - startTime) / 1000;
        const params = buildShaderParams(timeSec);

        if (
          cameraVm.feedType === 'webcam' &&
          videoRef.current &&
          videoRef.current.readyState >= 2
        ) {
          imageProcessingRepository.renderPreviewFrame(videoRef.current, canvas, params);
        } else if (demoImageRef.current && demoImageRef.current.complete) {
          imageProcessingRepository.renderPreviewFrame(
            demoImageRef.current,
            canvas,
            params
          );
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [buildShaderParams, cameraVm.aspect, cameraVm.feedType]);

  // Video recording elapsed clock
  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const interval = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRecording]);

  const executePhotoCapture = useCallback(async () => {
    const source =
      cameraVm.feedType === 'webcam' &&
      videoRef.current &&
      videoRef.current.readyState >= 2
        ? videoRef.current
        : demoImageRef.current;

    if (!source) return;

    audioSynth.playShutter(settings.shutterSound);

    if (cameraVm.flash === 'On' || (cameraVm.flash === 'Auto' && cameraVm.mode === 'NIGHT')) {
      setFlashBurst(true);
      window.setTimeout(() => setFlashBurst(false), 180);
    }

    const params = buildShaderParams(performance.now() / 1000);
    const { dataUrl, thumbnailUrl, width, height } =
      imageProcessingRepository.processFullResolutionCapture(
        source,
        cameraVm.aspect,
        cameraVm.resolution,
        params
      );

    const stamp = formatTimestampForStamp(settings.dateStampPreset);
    const now = new Date();
    const id = `nc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const fileName = `NC_${now.getFullYear()}${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(
      2,
      '0'
    )}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(
      2,
      '0'
    )}.jpg`;

    const shutter = SHUTTER_SPEEDS[cameraVm.proControls.shutterIndex] ?? SHUTTER_SPEEDS[6];
    const item: MediaItem = {
      id,
      fileName,
      folderPath: 'Pictures/NeonCam/',
      album:
        cameraVm.mode === 'NEON'
          ? 'Neon Nights'
          : cameraVm.mode === 'PORTRAIT'
          ? 'Portraits'
          : cameraVm.mode === 'RETRO'
          ? 'Retro 2003'
          : 'Recent',
      mediaType: 'photo',
      dataUrl,
      thumbnailUrl,
      createdAt: Date.now(),
      favorite: false,
      width,
      height,
      metadata: {
        iso: cameraVm.proControls.iso,
        shutterSpeed: shutter.label,
        aspectRatio: cameraVm.aspect,
        resolutionLabel: `${cameraVm.resolution} (${width}x${height})`,
        mode: cameraVm.mode,
        filterLabel: getFilterLabel(filterConfig.family, filterConfig.neonPreset),
        whiteBalance: cameraVm.proControls.whiteBalance,
        dateStamp: params.dateStampEnabled ? stamp : undefined,
      },
    };

    await onMediaCaptured(item);
    setCaptureNotice(`Saved ${fileName} to Pictures/NeonCam/`);
    window.setTimeout(() => setCaptureNotice(null), 2600);
  }, [buildShaderParams, cameraVm, filterConfig, onMediaCaptured, settings]);

  const handleToggleVideoRecord = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!isRecording) {
      try {
        videoRecorderService.startRecording(
          canvas,
          cameraVm.videoFps,
          cameraVm.videoResolution
        );
        setIsRecording(true);
        audioSynth.playTimerBeep(settings.shutterSound, true);
      } catch {
        setCaptureNotice('Video recording is not supported in this browser.');
        window.setTimeout(() => setCaptureNotice(null), 2600);
      }
    } else {
      const result = await videoRecorderService.stopRecording(canvas);
      setIsRecording(false);
      audioSynth.playShutter(settings.shutterSound);

      const now = new Date();
      const fileName = `NC_VID_${now.getFullYear()}${String(
        now.getMonth() + 1
      ).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(
        now.getHours()
      ).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}.webm`;

      const item: MediaItem = {
        id: `nc-vid-${Date.now()}`,
        fileName,
        folderPath: 'Pictures/NeonCam/',
        album: 'Videos',
        mediaType: 'video',
        dataUrl: result.dataUrl,
        thumbnailUrl: result.thumbnailUrl,
        createdAt: Date.now(),
        favorite: false,
        width: canvas.width,
        height: canvas.height,
        durationSec: result.durationSec,
        metadata: {
          iso: cameraVm.proControls.iso,
          shutterSpeed: `${cameraVm.videoFps}fps`,
          aspectRatio: cameraVm.aspect,
          resolutionLabel: `${cameraVm.videoResolution} · ${cameraVm.videoFps}fps`,
          mode: cameraVm.mode,
          filterLabel: getFilterLabel(filterConfig.family, filterConfig.neonPreset),
          whiteBalance: cameraVm.proControls.whiteBalance,
        },
      };

      await onMediaCaptured(item);
      setCaptureNotice(`Saved ${fileName} (${formatDuration(result.durationSec)})`);
      window.setTimeout(() => setCaptureNotice(null), 2800);
    }
  }, [
    cameraVm.aspect,
    cameraVm.mode,
    cameraVm.proControls.iso,
    cameraVm.proControls.whiteBalance,
    cameraVm.videoFps,
    cameraVm.videoResolution,
    filterConfig.family,
    filterConfig.neonPreset,
    isRecording,
    onMediaCaptured,
    settings.shutterSound,
  ]);

  const handleShutterPress = () => {
    if (cameraVm.isVideoMode) {
      void handleToggleVideoRecord();
      return;
    }

    if (countdownLeft !== null) return;

    if (cameraVm.timer === 0) {
      void executePhotoCapture();
      return;
    }

    let remaining = cameraVm.timer;
    setCountdownLeft(remaining);
    audioSynth.playTimerBeep(settings.shutterSound, false);

    const interval = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(interval);
        setCountdownLeft(null);
        void executePhotoCapture();
      } else {
        setCountdownLeft(remaining);
        audioSynth.playTimerBeep(settings.shutterSound, remaining === 1);
      }
    }, 1000);
  };

  const handleUploadSource = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        cameraRepository.stopWebcam();
        cameraVm.setUploadedPreviewUrl(reader.result);
        cameraVm.setFeedType('uploaded');
      }
    };
    reader.readAsDataURL(file);
  };

  const currentShutter =
    SHUTTER_SPEEDS[cameraVm.proControls.shutterIndex] ?? SHUTTER_SPEEDS[6];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Hidden native video and upload input */}
      <video ref={videoRef} playsInline muted className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUploadSource}
      />

      {/* LEFT COLUMN: Silver Digicam Body & Retro LCD Preview */}
      <div className="lg:col-span-7 flex flex-col gap-3">
        <div
          className={`digicam-chassis p-3 md:p-4 border ${
            isXp ? 'border-[#808080] rounded-lg' : 'border-black rounded-none'
          }`}
        >
          {/* Top Camera Body Strip: Lens Emblem + Source Switcher + Flash Window */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-black/15">
            <div className="flex items-center gap-3">
              {/* Neon Purple Lens Glow Emblem */}
              <div
                className="w-10 h-10 rounded-full bg-[#141020] border-2 border-[#7C3AED] lens-neon-ring flex items-center justify-center shrink-0"
                title="NeonCam Optical Shader Lens"
              >
                <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-[#245EDB] via-[#A855F7] to-[#EC4899] opacity-90 flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-[#090710]" />
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-[#1A1A1A] tracking-tight">
                  NEONCAM CCD-2003
                </div>
                <div className="text-[11px] text-[#4A4A4A] font-lcd">
                  {cameraVm.feedType === 'webcam'
                    ? `Live Camera (${cameraVm.facing === 'user' ? 'Front' : 'Rear'})`
                    : cameraVm.feedType === 'uploaded'
                    ? 'Imported Frame'
                    : `Sample Viewfinder · ${cameraVm.demoScene}`}
                </div>
              </div>
            </div>

            {/* Feed Source Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <RetroButton
                theme={theme}
                variant={cameraVm.feedType === 'webcam' ? 'primary' : 'default'}
                onClick={() => void activateWebcam()}
                className="!min-h-[32px] !px-2.5 !py-1"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" />
                  Live Camera
                </span>
              </RetroButton>

              {(['street', 'portrait', 'arcade'] as DemoSceneKey[]).map((scene) => (
                <RetroButton
                  key={scene}
                  theme={theme}
                  variant={
                    cameraVm.feedType === 'demo' && cameraVm.demoScene === scene
                      ? 'active'
                      : 'default'
                  }
                  onClick={() => switchToDemoFeed(scene)}
                  className="!min-h-[32px] !px-2 !py-1 capitalize"
                >
                  {scene}
                </RetroButton>
              ))}

              <RetroButton
                theme={theme}
                onClick={() => fileInputRef.current?.click()}
                className="!min-h-[32px] !px-2 !py-1"
                title="Load a test photo into viewfinder"
              >
                <span className="inline-flex items-center gap-1">
                  <ImagePlus className="w-3.5 h-3.5" />
                  Load
                </span>
              </RetroButton>
            </div>
          </div>

          {cameraVm.cameraError && (
            <div className="mb-2 px-2.5 py-1.5 text-xs bg-[#FFF4CE] border border-[#9E7B16] text-[#4A3800]">
              {cameraVm.cameraError}
            </div>
          )}

          {/* Retro LCD Camera Preview Bezel */}
          <div className="bg-[#111319] p-2.5 md:p-3 border-2 border-[#2A2D36] shadow-inner">
            <div className="relative w-full flex items-center justify-center bg-black overflow-hidden min-h-[260px] md:min-h-[360px]">
              <canvas
                ref={canvasRef}
                className="max-w-full max-h-[460px] w-auto h-auto block object-contain"
              />

              {/* Rule-of-thirds viewfinder gridlines */}
              {settings.showGridlines && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
                >
                  <div className="border-r border-b border-white/15" />
                  <div className="border-r border-b border-white/15" />
                  <div className="border-b border-white/15" />
                  <div className="border-r border-b border-white/15" />
                  <div className="border-r border-b border-white/15" />
                  <div className="border-b border-white/15" />
                  <div className="border-r border-white/15" />
                  <div className="border-r border-white/15" />
                  <div />
                </div>
              )}

              {/* Top-left LCD telemetry overlay */}
              <div className="pointer-events-none absolute top-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-lcd text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                <div className="flex items-center gap-2 bg-black/55 px-2 py-0.5">
                  <span className="text-[#38BDF8] font-bold">{cameraVm.mode}</span>
                  <span>·</span>
                  <span>{cameraVm.aspect}</span>
                  <span>·</span>
                  <span>{cameraVm.zoom.toFixed(1)}x</span>
                </div>
                <div className="flex items-center gap-2 bg-black/55 px-2 py-0.5">
                  {isRecording ? (
                    <span className="text-[#F87171] font-bold">
                      REC {formatDuration(recordSeconds)}
                    </span>
                  ) : (
                    <span>
                      ISO {cameraVm.proControls.iso} · {currentShutter.label}
                    </span>
                  )}
                </div>
              </div>

              {/* Timer Countdown Overlay */}
              {countdownLeft !== null && (
                <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                  <span className="font-lcd text-7xl font-bold text-[#FF9914] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                    {countdownLeft}
                  </span>
                </div>
              )}

              {/* Simulated Flash Burst */}
              {flashBurst && (
                <div className="pointer-events-none absolute inset-0 bg-white/85" />
              )}
            </div>

            {/* LCD Bottom Bar */}
            <div className="mt-2 flex items-center justify-between text-[11px] font-lcd text-[#A1A8B8]">
              <span>
                Filter: {getFilterLabel(filterConfig.family, filterConfig.neonPreset)}
              </span>
              <span>
                {cameraVm.isVideoMode
                  ? `${cameraVm.videoResolution} · ${cameraVm.videoFps}fps`
                  : cameraVm.resolution}
              </span>
            </div>
          </div>

          {/* Zoom Bar: [-] ======== [+] */}
          <div className="mt-3 flex items-center gap-2.5 px-1">
            <span className="text-xs font-bold text-[#222222] shrink-0">Zoom:</span>
            <RetroButton
              theme={theme}
              onClick={() => cameraVm.adjustZoom(-0.25)}
              aria-label="Zoom out"
              className="!min-h-[32px] !px-2.5 !py-1"
            >
              <Minus className="w-3.5 h-3.5" />
            </RetroButton>
            <input
              type="range"
              min={1}
              max={4}
              step={0.05}
              value={cameraVm.zoom}
              onChange={(e) => cameraVm.setZoom(parseFloat(e.target.value))}
              aria-label="Optical zoom"
              className="retro-slider flex-1 h-2"
            />
            <RetroButton
              theme={theme}
              onClick={() => cameraVm.adjustZoom(0.25)}
              aria-label="Zoom in"
              className="!min-h-[32px] !px-2.5 !py-1"
            >
              <Plus className="w-3.5 h-3.5" />
            </RetroButton>
            <span className="font-lcd text-xs font-bold text-[#1941A5] w-12 text-right">
              {cameraVm.zoom.toFixed(1)}x
            </span>
          </div>

          {/* Shutter / Camera Toggle Dock */}
          <div className="mt-3 pt-3 border-t border-black/15 flex flex-wrap items-center justify-between gap-3">
            {/* Latest Thumbnail / Quick Edit */}
            <div className="flex items-center gap-2">
              {latestMedia ? (
                <button
                  type="button"
                  onClick={() => onEditMedia(latestMedia)}
                  title="Edit latest capture"
                  className="w-12 h-12 border-2 border-[#4B4B4B] bg-black overflow-hidden cursor-pointer hover:border-[#245EDB] shrink-0"
                >
                  <img
                    src={latestMedia.thumbnailUrl}
                    alt={latestMedia.fileName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenGallery}
                  className="w-12 h-12 border-2 border-[#808080] bg-[#1E1E1E] text-white/70 text-[10px] font-lcd flex items-center justify-center cursor-pointer"
                >
                  Empty
                </button>
              )}
              <div className="text-[11px] text-[#333333] hidden sm:block">
                <div className="font-bold">Pictures/NeonCam/</div>
                <button
                  type="button"
                  onClick={onOpenGallery}
                  className="underline text-[#1941A5] cursor-pointer"
                >
                  Open Folder
                </button>
              </div>
            </div>

            {/* Central Capture / Record Button */}
            <button
              type="button"
              onClick={handleShutterPress}
              className={`min-h-[54px] px-7 py-2.5 rounded-full font-bold text-sm text-white shadow-md cursor-pointer transition-transform active:scale-95 flex items-center gap-2.5 border-2 ${
                cameraVm.isVideoMode
                  ? isRecording
                    ? 'bg-[#B91C1C] border-[#FCA5A5]'
                    : 'bg-[#DC2626] border-white/80 hover:bg-[#EF4444]'
                  : 'bg-gradient-to-b from-[#5D9BFF] via-[#3C7FF0] to-[#245EDB] border-[#163D96] hover:brightness-105'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full ${
                  cameraVm.isVideoMode
                    ? isRecording
                      ? 'bg-white rounded-xs'
                      : 'bg-white'
                    : 'bg-white/95 border border-[#1941A5]'
                }`}
              />
              {cameraVm.isVideoMode
                ? isRecording
                  ? `Stop (${formatDuration(recordSeconds)})`
                  : 'Record Video'
                : countdownLeft !== null
                ? `Timer ${countdownLeft}s`
                : 'Capture Photo'}
            </button>

            {/* Front/Rear Camera & Photo/Video Toggle */}
            <div className="flex items-center gap-1.5">
              <RetroButton
                theme={theme}
                onClick={handleFlipCamera}
                title="Switch Front / Rear Camera"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SwitchCamera className="w-4 h-4" />
                  {cameraVm.facing === 'user' ? 'Front' : 'Rear'}
                </span>
              </RetroButton>

              <RetroButton
                theme={theme}
                variant={cameraVm.isVideoMode ? 'primary' : 'default'}
                onClick={() => {
                  if (!isRecording) {
                    cameraVm.setIsVideoMode(!cameraVm.isVideoMode);
                  }
                }}
                title="Toggle Photo / Video Mode"
              >
                <span className="inline-flex items-center gap-1.5">
                  {cameraVm.isVideoMode ? (
                    <>
                      <Video className="w-4 h-4" />
                      Video
                    </>
                  ) : (
                    <>
                      <FlipHorizontal2 className="w-4 h-4" />
                      Photo
                    </>
                  )}
                </span>
              </RetroButton>
            </div>
          </div>

          {captureNotice && (
            <div className="mt-2.5 px-3 py-1.5 text-xs font-semibold bg-[#E6F2FF] border border-[#3C7FF0] text-[#10307A]">
              {captureNotice}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: Hardware Toggles, Modes, Filters & Pro/Portrait Controls */}
      <div className="lg:col-span-5 flex flex-col gap-3">
        {/* Quick Camera Toggles: [Flash] [Timer] [Aspect] [Resolution] */}
        <RetroPanel theme={theme} title="Camera Quick Settings">
          <div className="grid grid-cols-2 gap-2">
            <RetroButton theme={theme} onClick={cameraVm.cycleFlash}>
              <span className="inline-flex items-center justify-between w-full gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" />
                  Flash:
                </span>
                <span className="font-lcd">{cameraVm.flash}</span>
              </span>
            </RetroButton>

            <RetroButton theme={theme} onClick={cameraVm.cycleTimer}>
              <span className="inline-flex items-center justify-between w-full gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5" />
                  Timer:
                </span>
                <span className="font-lcd">
                  {cameraVm.timer === 0 ? 'Off' : `${cameraVm.timer}s`}
                </span>
              </span>
            </RetroButton>

            <RetroButton theme={theme} onClick={cameraVm.cycleAspect}>
              <span className="inline-flex items-center justify-between w-full gap-2">
                <span>Aspect:</span>
                <span className="font-lcd">{cameraVm.aspect}</span>
              </span>
            </RetroButton>

            <RetroButton theme={theme} onClick={cameraVm.cycleResolution}>
              <span className="inline-flex items-center justify-between w-full gap-2 truncate">
                <span>Quality:</span>
                <span className="font-lcd truncate">
                  {cameraVm.resolution === 'Max Device Resolution'
                    ? 'Max'
                    : cameraVm.resolution}
                </span>
              </span>
            </RetroButton>
          </div>

          {/* Video resolution & FPS controls when Video mode is selected */}
          {cameraVm.isVideoMode && (
            <div className="mt-2.5 pt-2.5 border-t border-black/15 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {VIDEO_RESOLUTIONS.map((res) => (
                  <RetroButton
                    key={res}
                    theme={theme}
                    variant={cameraVm.videoResolution === res ? 'primary' : 'default'}
                    onClick={() => cameraVm.setVideoResolution(res)}
                    className="!min-h-[30px] !px-2.5 !py-1"
                  >
                    {res}
                  </RetroButton>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {VIDEO_FPS.map((fps) => (
                  <RetroButton
                    key={fps}
                    theme={theme}
                    variant={cameraVm.videoFps === fps ? 'primary' : 'default'}
                    onClick={() => cameraVm.setVideoFps(fps)}
                    className="!min-h-[30px] !px-2.5 !py-1"
                  >
                    {fps}fps
                  </RetroButton>
                ))}
              </div>
            </div>
          )}
        </RetroPanel>

        {/* Camera Modes */}
        <RetroPanel theme={theme} title="Shooting Modes">
          <div className="grid grid-cols-3 gap-1.5">
            {MODES.map((m) => (
              <RetroButton
                key={m}
                theme={theme}
                variant={cameraVm.mode === m ? 'primary' : 'default'}
                onClick={() => handleModeSelect(m)}
                className="font-lcd"
              >
                {m}
              </RetroButton>
            ))}
          </div>
        </RetroPanel>

        {/* Contextual PRO Mode Controls */}
        {cameraVm.mode === 'PRO' && (
          <RetroPanel theme={theme} title="PRO Manual Controls">
            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>ISO Sensitivity</span>
                  <span className="font-lcd">{cameraVm.proControls.iso}</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={6400}
                  step={50}
                  value={cameraVm.proControls.iso}
                  onChange={(e) =>
                    cameraVm.updatePro({ iso: Number(e.target.value) })
                  }
                  className="retro-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Shutter Speed</span>
                  <span className="font-lcd">{currentShutter.label}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={SHUTTER_SPEEDS.length - 1}
                  step={1}
                  value={cameraVm.proControls.shutterIndex}
                  onChange={(e) =>
                    cameraVm.updatePro({ shutterIndex: Number(e.target.value) })
                  }
                  className="retro-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Exposure Compensation</span>
                  <span className="font-lcd">
                    {cameraVm.proControls.exposureComp > 0 ? '+' : ''}
                    {cameraVm.proControls.exposureComp.toFixed(1)} EV
                  </span>
                </div>
                <input
                  type="range"
                  min={-2.0}
                  max={2.0}
                  step={0.2}
                  value={cameraVm.proControls.exposureComp}
                  onChange={(e) =>
                    cameraVm.updatePro({ exposureComp: parseFloat(e.target.value) })
                  }
                  className="retro-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Manual Focus</span>
                  <span className="font-lcd">{cameraVm.proControls.manualFocus}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={cameraVm.proControls.manualFocus}
                  onChange={(e) =>
                    cameraVm.updatePro({ manualFocus: Number(e.target.value) })
                  }
                  className="retro-slider w-full"
                />
              </div>

              <div>
                <div className="font-semibold mb-1">White Balance</div>
                <div className="flex flex-wrap gap-1">
                  {WHITE_BALANCES.map((wb) => (
                    <RetroButton
                      key={wb}
                      theme={theme}
                      variant={
                        cameraVm.proControls.whiteBalance === wb ? 'primary' : 'default'
                      }
                      onClick={() => cameraVm.updatePro({ whiteBalance: wb })}
                      className="!min-h-[30px] !px-2 !py-1 text-[11px]"
                    >
                      {wb}
                    </RetroButton>
                  ))}
                </div>
              </div>
            </div>
          </RetroPanel>
        )}

        {/* Contextual PORTRAIT Mode Controls */}
        {cameraVm.mode === 'PORTRAIT' && (
          <RetroPanel theme={theme} title="Portrait Studio Controls">
            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Blur Strength</span>
                  <span className="font-lcd">
                    {cameraVm.portraitControls.blurStrength}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cameraVm.portraitControls.blurStrength}
                  onChange={(e) =>
                    cameraVm.updatePortrait({ blurStrength: Number(e.target.value) })
                  }
                  className="retro-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Skin Tone</span>
                  <span className="font-lcd">
                    {cameraVm.portraitControls.skinTone > 0 ? '+' : ''}
                    {cameraVm.portraitControls.skinTone}
                  </span>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  value={cameraVm.portraitControls.skinTone}
                  onChange={(e) =>
                    cameraVm.updatePortrait({ skinTone: Number(e.target.value) })
                  }
                  className="retro-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Portrait Light</span>
                  <span className="font-lcd">
                    {cameraVm.portraitControls.portraitLight}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cameraVm.portraitControls.portraitLight}
                  onChange={(e) =>
                    cameraVm.updatePortrait({ portraitLight: Number(e.target.value) })
                  }
                  className="retro-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Face Smooth</span>
                  <span className="font-lcd">
                    {cameraVm.portraitControls.faceSmooth}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cameraVm.portraitControls.faceSmooth}
                  onChange={(e) =>
                    cameraVm.updatePortrait({ faceSmooth: Number(e.target.value) })
                  }
                  className="retro-slider w-full"
                />
              </div>
            </div>
          </RetroPanel>
        )}

        {/* GPU Shader Filters: Neon, CCD, VHS, Kodak, Fuji */}
        <RetroPanel theme={theme} title="Real-Time Shader Filters">
          <div className="grid grid-cols-3 gap-1.5 mb-2.5">
            {FILTER_DEFINITIONS.map((def) => (
              <RetroButton
                key={def.family}
                theme={theme}
                variant={filterConfig.family === def.family ? 'primary' : 'default'}
                onClick={() => onSelectFilterFamily(def.family)}
                title={def.shortDesc}
              >
                {def.label}
              </RetroButton>
            ))}
          </div>

          {filterConfig.family === 'NeonFilter' && (
            <div className="mb-3 pt-2 border-t border-black/15">
              <div className="text-[11px] font-bold mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#A855F7]" />
                <span>Neon Look Presets</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {NEON_PRESETS.map((preset) => (
                  <RetroButton
                    key={preset.id}
                    theme={theme}
                    variant={
                      filterConfig.neonPreset === preset.id ? 'primary' : 'default'
                    }
                    onClick={() => onSelectNeonPreset(preset.id)}
                    className="!min-h-[32px] !px-2 !py-1 text-left"
                  >
                    <span className="inline-flex items-center gap-2 w-full truncate">
                      <span
                        className="w-3 h-3 rounded-xs shrink-0 border border-black/30"
                        style={{ background: preset.swatchGradient }}
                      />
                      <span className="truncate text-[11px]">{preset.id}</span>
                    </span>
                  </RetroButton>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 text-xs">
            <div>
              <div className="flex justify-between font-semibold mb-1">
                <span>Filter Intensity</span>
                <span className="font-lcd">{filterConfig.intensity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={filterConfig.intensity}
                onChange={(e) => onFilterIntensityChange(Number(e.target.value))}
                className="retro-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between font-semibold mb-1">
                <span>Film Grain</span>
                <span className="font-lcd">{filterConfig.filmGrain}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={filterConfig.filmGrain}
                onChange={(e) => onFilmGrainChange(Number(e.target.value))}
                className="retro-slider w-full"
              />
            </div>

            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="font-semibold">
                Date Stamp ({formatTimestampForStamp(settings.dateStampPreset)})
              </span>
              <input
                type="checkbox"
                checked={settings.dateStampEnabled && filterConfig.dateStampEnabled}
                onChange={(e) => onToggleDateStamp(e.target.checked)}
                className="w-4 h-4 accent-[#245EDB]"
              />
            </label>
          </div>
        </RetroPanel>
      </div>
    </div>
  );
};
