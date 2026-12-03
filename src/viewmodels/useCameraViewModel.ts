import { useCallback, useState } from 'react';
import { CameraFacing, cameraRepository, InputFeedType } from '../camera/CameraRepository';
import {
  AspectRatioOption,
  CameraMode,
  FlashMode,
  PhotoResolutionOption,
  PortraitControls,
  ProControls,
  TimerSeconds,
  VideoFpsOption,
  VideoResolutionOption,
} from '../types/camera';

export type DemoSceneKey = 'street' | 'portrait' | 'arcade';

export function useCameraViewModel(initialQuality: PhotoResolutionOption = 'High') {
  const [mode, setMode] = useState<CameraMode>('NEON');
  const [isVideoMode, setIsVideoMode] = useState(false);
  const [flash, setFlash] = useState<FlashMode>('Auto');
  const [timer, setTimer] = useState<TimerSeconds>(0);
  const [aspect, setAspect] = useState<AspectRatioOption>('4:3');
  const [resolution, setResolution] = useState<PhotoResolutionOption>(initialQuality);
  const [videoResolution, setVideoResolution] = useState<VideoResolutionOption>('1080p');
  const [videoFps, setVideoFps] = useState<VideoFpsOption>(30);
  const [zoom, setZoom] = useState<number>(1.0);
  const [facing, setFacing] = useState<CameraFacing>('environment');
  const [feedType, setFeedType] = useState<InputFeedType>('demo');
  const [demoScene, setDemoScene] = useState<DemoSceneKey>('street');
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [hasTorch, setHasTorch] = useState(false);

  const [proControls, setProControls] = useState<ProControls>({
    iso: 400,
    shutterIndex: 6, // 1/125
    exposureComp: 0.0,
    whiteBalance: 'Auto',
    manualFocus: 85,
  });

  const [portraitControls, setPortraitControls] = useState<PortraitControls>({
    blurStrength: 62,
    skinTone: 12,
    portraitLight: 35,
    faceSmooth: 40,
  });

  const cycleFlash = useCallback(() => {
    const order: FlashMode[] = ['Auto', 'On', 'Off', 'Torch'];
    setFlash((prev) => {
      const next = order[(order.indexOf(prev) + 1) % order.length];
      if (feedType === 'webcam') {
        void cameraRepository.setTorch(next === 'Torch');
      }
      return next;
    });
  }, [feedType]);

  const cycleTimer = useCallback(() => {
    const order: TimerSeconds[] = [0, 3, 5, 10];
    setTimer((prev) => order[(order.indexOf(prev) + 1) % order.length]);
  }, []);

  const cycleAspect = useCallback(() => {
    const order: AspectRatioOption[] = ['4:3', '16:9', '1:1'];
    setAspect((prev) => order[(order.indexOf(prev) + 1) % order.length]);
  }, []);

  const cycleResolution = useCallback(() => {
    const order: PhotoResolutionOption[] = ['Low', 'Medium', 'High', 'Max Device Resolution'];
    setResolution((prev) => order[(order.indexOf(prev) + 1) % order.length]);
  }, []);

  const updatePro = useCallback((patch: Partial<ProControls>) => {
    setProControls((prev) => ({ ...prev, ...patch }));
  }, []);

  const updatePortrait = useCallback((patch: Partial<PortraitControls>) => {
    setPortraitControls((prev) => ({ ...prev, ...patch }));
  }, []);

  const adjustZoom = useCallback((delta: number) => {
    setZoom((prev) => Math.min(4.0, Math.max(1.0, Number((prev + delta).toFixed(2)))));
  }, []);

  return {
    mode,
    setMode,
    isVideoMode,
    setIsVideoMode,
    flash,
    setFlash,
    cycleFlash,
    timer,
    setTimer,
    cycleTimer,
    aspect,
    setAspect,
    cycleAspect,
    resolution,
    setResolution,
    cycleResolution,
    videoResolution,
    setVideoResolution,
    videoFps,
    setVideoFps,
    zoom,
    setZoom,
    adjustZoom,
    facing,
    setFacing,
    feedType,
    setFeedType,
    demoScene,
    setDemoScene,
    uploadedPreviewUrl,
    setUploadedPreviewUrl,
    cameraError,
    setCameraError,
    hasTorch,
    setHasTorch,
    proControls,
    updatePro,
    portraitControls,
    updatePortrait,
  };
}
