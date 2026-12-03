export type CameraFacing = 'environment' | 'user';
export type InputFeedType = 'demo' | 'webcam' | 'uploaded';

export interface CameraStreamResult {
  stream: MediaStream;
  facing: CameraFacing;
  hasTorch: boolean;
}

class CameraRepository {
  private activeStream: MediaStream | null = null;

  async startWebcam(facing: CameraFacing): Promise<CameraStreamResult> {
    this.stopWebcam();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera hardware API is unavailable in this browser.');
    }

    const constraints: MediaStreamConstraints = {
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1920 },
        height: { ideal: 1440 },
      },
      audio: false,
    };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.activeStream = stream;

    let hasTorch = false;
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
      const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & {
        torch?: boolean;
      };
      hasTorch = Boolean(caps.torch);
    }

    return { stream, facing, hasTorch };
  }

  async setTorch(enabled: boolean): Promise<void> {
    if (!this.activeStream) return;
    const track = this.activeStream.getVideoTracks()[0];
    if (!track || typeof track.applyConstraints !== 'function') return;
    try {
      await track.applyConstraints({
        advanced: [{ torch: enabled } as MediaTrackConstraintSet],
      });
    } catch {
      // Device does not support torch constraint
    }
  }

  stopWebcam(): void {
    if (this.activeStream) {
      this.activeStream.getTracks().forEach((track) => track.stop());
      this.activeStream = null;
    }
  }
}

export const cameraRepository = new CameraRepository();
