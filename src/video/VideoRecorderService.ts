import { VideoFpsOption, VideoResolutionOption } from '../types/camera';

class VideoRecorderService {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startTime = 0;

  isRecording(): boolean {
    return this.recorder?.state === 'recording';
  }

  startRecording(
    canvas: HTMLCanvasElement,
    fps: VideoFpsOption,
    resolution: VideoResolutionOption
  ): void {
    if (this.isRecording()) return;

    const stream = canvas.captureStream(fps);
    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

    const bitrate =
      resolution === '4K' ? 12_000_000 : resolution === '2K' ? 8_000_000 : 5_000_000;

    this.chunks = [];
    this.startTime = Date.now();
    this.recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate })
      : new MediaRecorder(stream);

    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };
    this.recorder.start(250);
  }

  stopRecording(thumbnailCanvas: HTMLCanvasElement): Promise<{
    dataUrl: string;
    thumbnailUrl: string;
    durationSec: number;
  }> {
    return new Promise((resolve, reject) => {
      const rec = this.recorder;
      if (!rec) {
        reject(new Error('No active video recorder'));
        return;
      }

      rec.onstop = () => {
        const blob = new Blob(this.chunks, {
          type: rec.mimeType || 'video/webm',
        });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          const thumbnailUrl = thumbnailCanvas.toDataURL('image/jpeg', 0.8);
          const durationSec = Math.max(1, Math.round((Date.now() - this.startTime) / 1000));
          this.recorder = null;
          this.chunks = [];
          resolve({ dataUrl, thumbnailUrl, durationSec });
        };
        reader.readAsDataURL(blob);
      };

      rec.stop();
    });
  }
}

export const videoRecorderService = new VideoRecorderService();
