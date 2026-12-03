import { AppSettings, MediaItem } from '../types/camera';

const DB_NAME = 'NeonCamDB';
const DB_VERSION = 1;
const STORE_MEDIA = 'media_items';
const SETTINGS_KEY = 'neoncam_settings_v1';
const SEEDED_KEY = 'neoncam_seeded_v1';

export const SAMPLE_SCENE_URLS = {
  street: '/src/assets/images/sample_neon_street_1796279247052.jpg',
  portrait: '/src/assets/images/sample_portrait_flash_1796279247687.jpg',
  arcade: '/src/assets/images/sample_cyber_arcade_1796279246247.jpg',
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'xp',
  shutterSound: true,
  showGridlines: true,
  mirrorFrontCamera: true,
  dateStampEnabled: true,
  dateStampPreset: 'retro_2003',
  dateStampColor: 'amber',
  defaultQuality: 'High',
  videoResolution: '1080p',
  videoFps: 30,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open DB'));
  });
}

function createInitialSamples(): MediaItem[] {
  const baseTime = new Date('2003-12-03T18:42:00').getTime();
  return [
    {
      id: 'sample-neon-street',
      fileName: 'NC_20031203_1842.jpg',
      folderPath: 'Pictures/NeonCam/',
      album: 'Neon Nights',
      mediaType: 'photo',
      dataUrl: SAMPLE_SCENE_URLS.street,
      thumbnailUrl: SAMPLE_SCENE_URLS.street,
      createdAt: baseTime + 120000,
      favorite: true,
      width: 1200,
      height: 900,
      metadata: {
        iso: 400,
        shutterSpeed: '1/60',
        aspectRatio: '4:3',
        resolutionLabel: 'High (1600x1200)',
        mode: 'NEON',
        filterLabel: 'Neon · Magenta glow',
        whiteBalance: 'Auto',
        dateStamp: '12/03/2003  18:42',
      },
    },
    {
      id: 'sample-portrait-flash',
      fileName: 'NC_20031203_1839.jpg',
      folderPath: 'Pictures/NeonCam/',
      album: 'Portraits',
      mediaType: 'photo',
      dataUrl: SAMPLE_SCENE_URLS.portrait,
      thumbnailUrl: SAMPLE_SCENE_URLS.portrait,
      createdAt: baseTime + 60000,
      favorite: false,
      width: 1200,
      height: 900,
      metadata: {
        iso: 200,
        shutterSpeed: '1/125',
        aspectRatio: '4:3',
        resolutionLabel: 'High (1600x1200)',
        mode: 'PORTRAIT',
        filterLabel: 'CCD 2003',
        whiteBalance: 'Daylight',
        dateStamp: '12/03/2003  18:39',
      },
    },
    {
      id: 'sample-cyber-arcade',
      fileName: 'NC_20031203_1831.jpg',
      folderPath: 'Pictures/NeonCam/',
      album: 'Retro 2003',
      mediaType: 'photo',
      dataUrl: SAMPLE_SCENE_URLS.arcade,
      thumbnailUrl: SAMPLE_SCENE_URLS.arcade,
      createdAt: baseTime,
      favorite: true,
      width: 1200,
      height: 900,
      metadata: {
        iso: 800,
        shutterSpeed: '1/30',
        aspectRatio: '4:3',
        resolutionLabel: 'High (1600x1200)',
        mode: 'NIGHT',
        filterLabel: 'Neon · Blue + Purple + Pink',
        whiteBalance: 'Fluorescent',
        dateStamp: '12/03/2003  18:31',
      },
    },
  ];
}

class StorageRepository {
  async loadSettings(): Promise<AppSettings> {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return DEFAULT_SETTINGS;
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }

  async listMedia(): Promise<MediaItem[]> {
    try {
      const db = await openDatabase();
      const items = await new Promise<MediaItem[]>((resolve, reject) => {
        const tx = db.transaction(STORE_MEDIA, 'readonly');
        const store = tx.objectStore(STORE_MEDIA);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as MediaItem[]) ?? []);
        req.onerror = () => reject(req.error);
      });

      const alreadySeeded = localStorage.getItem(SEEDED_KEY) === 'true';
      if (items.length === 0 && !alreadySeeded) {
        const samples = createInitialSamples();
        for (const sample of samples) {
          await this.saveMedia(sample);
        }
        localStorage.setItem(SEEDED_KEY, 'true');
        return samples.sort((a, b) => b.createdAt - a.createdAt);
      }

      return items.sort((a, b) => b.createdAt - a.createdAt);
    } catch {
      return createInitialSamples();
    }
  }

  async saveMedia(item: MediaItem): Promise<void> {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async deleteMedia(id: string): Promise<void> {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clearAllMedia(): Promise<void> {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async restoreSamplePhotos(): Promise<MediaItem[]> {
    const samples = createInitialSamples();
    for (const sample of samples) {
      await this.saveMedia(sample);
    }
    localStorage.setItem(SEEDED_KEY, 'true');
    return this.listMedia();
  }
}

export const storageRepository = new StorageRepository();
