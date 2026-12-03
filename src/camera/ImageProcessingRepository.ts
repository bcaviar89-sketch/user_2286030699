import { sharedShaderProcessor, ShaderParams } from '../filters/WebGLShaderEngine';
import {
  AspectRatioOption,
  EditorAdjustments,
  PhotoResolutionOption,
} from '../types/camera';
import { getAspectDimensions } from '../utils/formatters';

export function resolveOutputWidth(quality: PhotoResolutionOption): number {
  switch (quality) {
    case 'Low':
      return 800;
    case 'Medium':
      return 1280;
    case 'High':
      return 1920;
    case 'Max Device Resolution':
    default:
      return 2560;
  }
}

class ImageProcessingRepository {
  renderPreviewFrame(
    source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    previewCanvas: HTMLCanvasElement,
    params: ShaderParams
  ): void {
    sharedShaderProcessor.renderFrame(source, previewCanvas, params);
  }

  processFullResolutionCapture(
    source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    aspectRatio: AspectRatioOption,
    quality: PhotoResolutionOption,
    params: ShaderParams
  ): { dataUrl: string; thumbnailUrl: string; width: number; height: number } {
    const targetWidth = resolveOutputWidth(quality);
    const { width, height } = getAspectDimensions(aspectRatio, targetWidth);

    const captureCanvas = document.createElement('canvas');
    captureCanvas.width = width;
    captureCanvas.height = height;
    sharedShaderProcessor.renderFrame(source, captureCanvas, params);

    const dataUrl = captureCanvas.toDataURL('image/jpeg', quality === 'Low' ? 0.78 : 0.93);

    // Lightweight thumbnail for snappy gallery browsing
    const thumbDims = getAspectDimensions(aspectRatio, 480);
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = thumbDims.width;
    thumbCanvas.height = thumbDims.height;
    const tCtx = thumbCanvas.getContext('2d');
    tCtx?.drawImage(captureCanvas, 0, 0, thumbDims.width, thumbDims.height);
    const thumbnailUrl = thumbCanvas.toDataURL('image/jpeg', 0.82);

    return { dataUrl, thumbnailUrl, width, height };
  }

  async processEditedPhoto(
    imageSrc: string,
    adjustments: EditorAdjustments,
    maxDimension = 1800
  ): Promise<{ dataUrl: string; thumbnailUrl: string; width: number; height: number }> {
    const img = await loadHtmlImage(imageSrc);

    // Step 1: Rotate & flip into a base transformed canvas
    const rad = ((adjustments.rotation + adjustments.fineRotate) * Math.PI) / 180;
    const swapDims = adjustments.rotation % 180 !== 0;
    const baseW = swapDims ? img.naturalHeight : img.naturalWidth;
    const baseH = swapDims ? img.naturalWidth : img.naturalHeight;

    const scale = Math.min(1, maxDimension / Math.max(baseW, baseH));
    const transW = Math.max(1, Math.round(baseW * scale));
    const transH = Math.max(1, Math.round(baseH * scale));

    const transCanvas = document.createElement('canvas');
    transCanvas.width = transW;
    transCanvas.height = transH;
    const transCtx = transCanvas.getContext('2d');
    if (!transCtx) {
      throw new Error('2D context unavailable');
    }

    transCtx.save();
    transCtx.translate(transW / 2, transH / 2);
    transCtx.rotate(rad);
    if (adjustments.flipHorizontal) {
      transCtx.scale(-1, 1);
    }
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    // Slight scale compensation if fineRotate is non-zero so edges stay filled
    const fineScale =
      adjustments.fineRotate !== 0
        ? 1 + Math.abs(Math.sin((adjustments.fineRotate * Math.PI) / 180)) * 0.45
        : 1;
    transCtx.scale(fineScale, fineScale);
    transCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    transCtx.restore();

    // Step 2: Determine crop dimensions
    let outW = transW;
    let outH = transH;
    if (adjustments.cropAspect !== 'Original') {
      const targetRatio =
        adjustments.cropAspect === '16:9'
          ? 16 / 9
          : adjustments.cropAspect === '1:1'
          ? 1
          : 4 / 3;
      const currentRatio = transW / transH;
      if (currentRatio > targetRatio) {
        outW = Math.round(transH * targetRatio);
      } else {
        outH = Math.round(transW / targetRatio);
      }
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;

    const params: ShaderParams = {
      filterFamily: adjustments.retroFilter,
      neonPreset: adjustments.neonPreset,
      filterIntensity: adjustments.filterIntensity,
      brightness: adjustments.brightness,
      contrast: adjustments.contrast,
      saturation: adjustments.saturation,
      sharpness: adjustments.sharpness,
      exposureEv: 0,
      isoNoise: 0,
      whiteBalance: 'Auto',
      focusBlur: 0,
      portraitBlur: adjustments.portraitBlur / 100,
      skinTone: 0,
      portraitLight: 0,
      faceSmooth: 0,
      filmGrain: adjustments.filmGrain / 100,
      zoom: 1,
      mirrorHorizontal: false,
      nightBoost: 0,
      dateStampEnabled: adjustments.dateStampEnabled,
      dateStampText: adjustments.dateStampText,
      dateStampColor: adjustments.dateStampColor,
      timeSec: 1.5,
    };

    sharedShaderProcessor.renderFrame(transCanvas, outCanvas, params);

    const dataUrl = outCanvas.toDataURL('image/jpeg', 0.93);
    const thumbScale = Math.min(1, 480 / outW);
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = Math.round(outW * thumbScale);
    thumbCanvas.height = Math.round(outH * thumbScale);
    thumbCanvas
      .getContext('2d')
      ?.drawImage(outCanvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
    const thumbnailUrl = thumbCanvas.toDataURL('image/jpeg', 0.82);

    return { dataUrl, thumbnailUrl, width: outW, height: outH };
  }
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export const imageProcessingRepository = new ImageProcessingRepository();
