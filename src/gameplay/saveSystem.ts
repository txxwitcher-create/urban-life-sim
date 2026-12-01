import {
  createInitialRelationships,
  getUnlockedActivitiesForNpc,
  NPC_IDS,
} from './relationships';
import type { GameSaveData, PlayerSettings, RelationshipMap } from './types';

export const SAVE_STORAGE_KEY = 'alder_lane_save_v1';
export const SETTINGS_STORAGE_KEY = 'alder_lane_settings_v1';

export const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  cameraSensitivity: 1.0,
  cameraDistanceScale: 1.0,
  invertCameraY: false,
  dynamicTimeFlow: true,
  autosaveEnabled: true,
  touchControlsMode: 'auto',
  graphicsQuality: 'balanced',
  masterVolume: 0.85,
  musicVolume: 0.45,
  environmentVolume: 0.65,
  sfxVolume: 0.85,
  voiceVolume: 0.85,
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserStorage(override?: StorageLike): StorageLike | null {
  if (override) return override;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function clampUnit(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : fallback;
}

export function sanitizeSettings(raw: Partial<PlayerSettings> | null | undefined): PlayerSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PLAYER_SETTINGS };
  const sens =
    typeof raw.cameraSensitivity === 'number' && Number.isFinite(raw.cameraSensitivity)
      ? Math.max(0.5, Math.min(2.0, raw.cameraSensitivity))
      : DEFAULT_PLAYER_SETTINGS.cameraSensitivity;
  const distScale =
    typeof raw.cameraDistanceScale === 'number' && Number.isFinite(raw.cameraDistanceScale)
      ? Math.max(0.75, Math.min(1.35, raw.cameraDistanceScale))
      : DEFAULT_PLAYER_SETTINGS.cameraDistanceScale;
  const touchMode =
    raw.touchControlsMode === 'auto' ||
    raw.touchControlsMode === 'always' ||
    raw.touchControlsMode === 'hidden'
      ? raw.touchControlsMode
      : DEFAULT_PLAYER_SETTINGS.touchControlsMode;
  const graphicsQuality =
    raw.graphicsQuality === 'performance' ||
    raw.graphicsQuality === 'balanced' ||
    raw.graphicsQuality === 'high'
      ? raw.graphicsQuality
      : DEFAULT_PLAYER_SETTINGS.graphicsQuality;

  return {
    cameraSensitivity: sens,
    cameraDistanceScale: distScale,
    invertCameraY: Boolean(raw.invertCameraY),
    dynamicTimeFlow:
      typeof raw.dynamicTimeFlow === 'boolean'
        ? raw.dynamicTimeFlow
        : DEFAULT_PLAYER_SETTINGS.dynamicTimeFlow,
    autosaveEnabled:
      typeof raw.autosaveEnabled === 'boolean'
        ? raw.autosaveEnabled
        : DEFAULT_PLAYER_SETTINGS.autosaveEnabled,
    touchControlsMode: touchMode,
    graphicsQuality,
    masterVolume: clampUnit(raw.masterVolume, DEFAULT_PLAYER_SETTINGS.masterVolume),
    musicVolume: clampUnit(raw.musicVolume, DEFAULT_PLAYER_SETTINGS.musicVolume),
    environmentVolume: clampUnit(raw.environmentVolume, DEFAULT_PLAYER_SETTINGS.environmentVolume),
    sfxVolume: clampUnit(raw.sfxVolume, DEFAULT_PLAYER_SETTINGS.sfxVolume),
    voiceVolume: clampUnit(raw.voiceVolume, DEFAULT_PLAYER_SETTINGS.voiceVolume),
  };
}

export function loadPlayerSettings(storageOverride?: StorageLike): PlayerSettings {
  const store = getBrowserStorage(storageOverride);
  if (!store) return { ...DEFAULT_PLAYER_SETTINGS };
  try {
    const raw = store.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PLAYER_SETTINGS };
    return sanitizeSettings(JSON.parse(raw) as Partial<PlayerSettings>);
  } catch {
    return { ...DEFAULT_PLAYER_SETTINGS };
  }
}

export function savePlayerSettings(
  settings: PlayerSettings,
  storageOverride?: StorageLike,
): boolean {
  const store = getBrowserStorage(storageOverride);
  if (!store) return false;
  try {
    store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
    return true;
  } catch {
    return false;
  }
}

function sanitizeRelationships(raw: unknown): RelationshipMap {
  const defaults = createInitialRelationships();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, Record<string, unknown>>;

  for (const id of NPC_IDS) {
    const rec = obj[id];
    if (!rec || typeof rec !== 'object') continue;
    const levelRaw = Number(rec.level);
    const level: 1 | 2 | 3 = levelRaw === 3 ? 3 : levelRaw === 2 ? 2 : 1;
    const validMoods = new Set([
      'happy',
      'relaxed',
      'shy',
      'curious',
      'tired',
      'irritated',
      'embarrassed',
      'affectionate',
      'lonely',
    ]);
    defaults[id] = {
      npcId: id,
      points: Math.max(0, Math.min(100, Number(rec.points) || defaults[id].points)),
      level,
      trustScore: Math.max(0, Math.min(100, Number(rec.trustScore) || defaults[id].trustScore)),
      respectScore: Math.max(
        0,
        Math.min(100, Number(rec.respectScore) || defaults[id].respectScore),
      ),
      attractionScore: Math.max(
        0,
        Math.min(100, Number(rec.attractionScore) || defaults[id].attractionScore),
      ),
      affectionScore: Math.max(
        0,
        Math.min(100, Number(rec.affectionScore) || defaults[id].affectionScore),
      ),
      friendshipScore: Math.max(
        0,
        Math.min(100, Number(rec.friendshipScore) || defaults[id].friendshipScore),
      ),
      currentMood:
        typeof rec.currentMood === 'string' && validMoods.has(rec.currentMood)
          ? (rec.currentMood as typeof defaults[typeof id]['currentMood'])
          : defaults[id].currentMood,
      conversationsCompleted: Math.max(0, Number(rec.conversationsCompleted) || 0),
      activitiesCompleted: Math.max(0, Number(rec.activitiesCompleted) || 0),
      usedDialogueIds: Array.isArray(rec.usedDialogueIds)
        ? rec.usedDialogueIds.filter((v): v is string => typeof v === 'string')
        : [],
      unlockedActivities: getUnlockedActivitiesForNpc(id, level),
      memories: Array.isArray(rec.memories)
        ? rec.memories.filter((v): v is string => typeof v === 'string').slice(0, 10)
        : [],
      lastInteractionHour:
        typeof rec.lastInteractionHour === 'number' && Number.isFinite(rec.lastInteractionHour)
          ? rec.lastInteractionHour
          : null,
    };
  }
  return defaults;
}

export function validateSaveData(raw: unknown): GameSaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return null;
  const p = obj.player as Record<string, unknown> | undefined;
  if (!p || typeof p.x !== 'number' || typeof p.z !== 'number') return null;

  return {
    version: 1,
    savedAtIso:
      typeof obj.savedAtIso === 'string' ? obj.savedAtIso : new Date().toISOString(),
    isAutosave: Boolean(obj.isAutosave),
    timeOfDayHours:
      typeof obj.timeOfDayHours === 'number' && Number.isFinite(obj.timeOfDayHours)
        ? ((obj.timeOfDayHours % 24) + 24) % 24
        : 14.0,
    dayNumber:
      typeof obj.dayNumber === 'number' && obj.dayNumber >= 1
        ? Math.floor(obj.dayNumber)
        : 1,
    player: {
      x: Number.isFinite(p.x) ? p.x : -1.5,
      y: typeof p.y === 'number' && Number.isFinite(p.y) ? p.y : 0.025,
      z: Number.isFinite(p.z) ? p.z : 8.6,
      yaw: typeof p.yaw === 'number' && Number.isFinite(p.yaw) ? p.yaw : Math.PI * 0.88,
      camYaw:
        typeof p.camYaw === 'number' && Number.isFinite(p.camYaw)
          ? p.camYaw
          : Math.PI * 0.88,
      camPitch:
        typeof p.camPitch === 'number' && Number.isFinite(p.camPitch)
          ? Math.max(-0.08, Math.min(0.72, p.camPitch))
          : 0.28,
      cameraMode: p.cameraMode === 'close-shoulder' ? 'close-shoulder' : 'third-person',
    },
    openDoorIds: Array.isArray(obj.openDoorIds)
      ? obj.openDoorIds.filter((v): v is string => typeof v === 'string')
      : [],
    relationships: sanitizeRelationships(obj.relationships),
    characterOutfits:
      obj.characterOutfits && typeof obj.characterOutfits === 'object'
        ? (obj.characterOutfits as GameSaveData['characterOutfits'])
        : {},
    settings: sanitizeSettings(obj.settings as Partial<PlayerSettings>),
  };
}

export function saveGameData(
  data: GameSaveData,
  storageOverride?: StorageLike,
): boolean {
  const store = getBrowserStorage(storageOverride);
  if (!store) return false;
  try {
    store.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
    store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeSettings(data.settings)));
    return true;
  } catch {
    return false;
  }
}

export function loadGameData(storageOverride?: StorageLike): GameSaveData | null {
  const store = getBrowserStorage(storageOverride);
  if (!store) return null;
  try {
    const raw = store.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    return validateSaveData(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearGameSave(storageOverride?: StorageLike): void {
  const store = getBrowserStorage(storageOverride);
  if (!store) return;
  try {
    store.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function formatSavedTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Recently';
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return 'Recently';
  }
}
