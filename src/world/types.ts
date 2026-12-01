import type { CharacterId } from '../characters/types';
import type { CharacterInspectPoseId } from '../characters/CharacterManager';
import type {
  ActiveCinematicMoment,
  ActiveDialogueState,
  ActivePlayerInteraction,
  ContextualPrompt,
  NpcStatusSummary,
  PlayerSettings,
  RelationshipMap,
  ToastNotification,
} from '../gameplay/types';
import type { CharacterAssetStatus } from '../assets/assetPipeline';
import type {
  EnvironmentAssetSlotId,
  EnvironmentAssetStatus,
} from '../assets/environmentAssetPipeline';

export type GamePhase = 'title' | 'playing' | 'paused';

export type TimeOfDayPreset = 'morning' | 'afternoon' | 'sunset' | 'night';

export type BuildingId = 'exterior' | 'house1' | 'house2' | 'house3';

export type CameraMode = 'third-person' | 'close-shoulder';

export type SurfaceType = 'grass' | 'asphalt' | 'concrete' | 'wood' | 'tile';

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Optional door ID so collision dynamically disables while open */
  doorId?: string;
  category: 'wall' | 'furniture' | 'vehicle' | 'fence' | 'tree' | 'door';
}

export interface RoomZone {
  id: string;
  buildingId: BuildingId;
  buildingLabel: string;
  roomLabel: string;
  surface: SurfaceType;
  floorY: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  isIndoor: boolean;
}

export interface DoorDefinition {
  id: string;
  label: string;
  buildingId: BuildingId;
  /** World-space pivot (hinge) coordinate */
  hingeX: number;
  hingeZ: number;
  /** Interaction center when closed */
  centerX: number;
  centerZ: number;
  width: number;
  /** Orientation along X or Z when closed */
  axis: 'x' | 'z';
  /** Base closed yaw in radians */
  closedAngle: number;
  /** Target open yaw in radians */
  openAngle: number;
  isExterior: boolean;
}

export interface DoorRuntimeState {
  def: DoorDefinition;
  isOpen: boolean;
  currentAngle: number;
  targetAngle: number;
}

export interface QuickTravelPoint {
  id: string;
  label: string;
  shortLabel: string;
  x: number;
  z: number;
  yaw: number;
  buildingId: BuildingId;
}

export interface WorldHudSnapshot {
  buildingId: BuildingId;
  buildingLabel: string;
  roomLabel: string;
  isIndoor: boolean;
  nearbyDoor: {
    id: string;
    label: string;
    isOpen: boolean;
  } | null;
  contextualPrompt: ContextualPrompt | null;
  activeInteraction: ActivePlayerInteraction | null;
  activeDialogue: ActiveDialogueState | null;
  activeCinematicMoment: ActiveCinematicMoment | null;
  relationships: RelationshipMap;
  npcStatuses: NpcStatusSummary[];
  inspectedCharacter: {
    id: CharacterId;
    fullName: string;
    roleLabel: string;
    age: number;
    outfitLabel: string;
    pose: CharacterInspectPoseId;
    closeFace: boolean;
  } | null;
  timeOfDayHours: number;
  dayNumber: number;
  timePreset: TimeOfDayPreset;
  cameraMode: CameraMode;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  isSprinting: boolean;
  isMuted: boolean;
  settings: PlayerSettings;
  hasSavedGame: boolean;
  lastSavedAt: string | null;
  toast: ToastNotification | null;
  characterAssets: Record<CharacterId, CharacterAssetStatus>;
  environmentAssets: Record<EnvironmentAssetSlotId, EnvironmentAssetStatus>;
}
