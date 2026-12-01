import type {
  CharacterGestureId,
  CharacterId,
  CharacterPosture,
  FacialExpressionId,
} from '../characters/types';
import type { BuildingId, CameraMode } from '../world/types';

export type NpcId = 'neighbor' | 'resident' | 'housekeeper';

export type RelationshipLevel = 1 | 2 | 3;

export type CharacterMood =
  | 'happy'
  | 'relaxed'
  | 'shy'
  | 'curious'
  | 'tired'
  | 'irritated'
  | 'embarrassed'
  | 'affectionate'
  | 'lonely';

export type SocialActivityId =
  | 'coffee_tea'
  | 'sit_together'
  | 'watch_tv'
  | 'gardening'
  | 'neighborhood_walk'
  | 'household_help'
  | 'shared_meal'
  | 'visit_home'
  | 'evening_talk'
  | 'flirt_compliment'
  | 'hold_hands'
  | 'warm_hug'
  | 'romantic_kiss'
  | 'cuddle_sofa'
  | 'private_evening';

export interface RelationshipRecord {
  npcId: NpcId;
  points: number; // 0..100
  level: RelationshipLevel;
  trustScore: number; // 0..100
  respectScore: number; // 0..100
  attractionScore: number; // 0..100
  affectionScore: number; // 0..100
  friendshipScore: number; // 0..100
  currentMood: CharacterMood;
  conversationsCompleted: number;
  activitiesCompleted: number;
  usedDialogueIds: string[];
  unlockedActivities: SocialActivityId[];
  memories: string[];
  lastInteractionHour: number | null;
}

export type RelationshipMap = Record<NpcId, RelationshipRecord>;

export interface RelationshipStageInfo {
  level: RelationshipLevel;
  title: string;
  subtitle: string;
  minPoints: number;
  nextLevelPoints: number | null;
}

export type RoutineActivityKind =
  | 'morning_coffee'
  | 'gardening'
  | 'relaxing'
  | 'patio_lounging'
  | 'household_work'
  | 'kitchen_prep'
  | 'neighborhood_stroll'
  | 'watching_tv'
  | 'evening_unwind'
  | 'sleeping'
  | 'phone_check'
  | 'cleaning'
  | 'socializing'
  | 'eating';

export interface Waypoint2D {
  x: number;
  z: number;
}

export interface DailyRoutineSlot {
  id: string;
  npcId: NpcId;
  startHour: number; // 0..24
  endHour: number; // 0..24 (can wrap past 24 if endHour < startHour)
  label: string;
  buildingId: BuildingId;
  roomLabel: string;
  x: number;
  z: number;
  floorY: number;
  yaw: number;
  posture: CharacterPosture;
  expression: FacialExpressionId;
  gesture: CharacterGestureId;
  activityKind: RoutineActivityKind;
}

export interface DialogueChoice {
  id: string;
  text: string;
  tone: 'warm' | 'respectful' | 'curious' | 'playful' | 'direct' | 'pushy';
  minLevel?: RelationshipLevel;
  pointsDelta: number;
  trustDelta: number;
  respectDelta: number;
  npcResponse: string;
  npcExpression: FacialExpressionId;
  npcGesture: CharacterGestureId;
  memoryNote?: string;
  followUpNodeId?: string;
  triggerActivityId?: SocialActivityId;
}

export interface DialogueNode {
  id: string;
  npcId: NpcId;
  minLevel: RelationshipLevel;
  maxLevel?: RelationshipLevel;
  timeWindow?: 'morning' | 'day' | 'evening' | 'night' | 'any';
  repeatable?: boolean;
  topicTitle: string;
  npcLine: string;
  npcExpression: FacialExpressionId;
  npcGesture: CharacterGestureId;
  choices: DialogueChoice[];
}

export interface DialogueHistoryEntry {
  speaker: string;
  text: string;
  isPlayer: boolean;
}

export interface ActiveDialogueState {
  npcId: NpcId;
  npcName: string;
  npcRole: string;
  npcMood: CharacterMood;
  npcMoodLabel: string;
  nodeId: string;
  topicTitle: string;
  npcLine: string;
  npcExpression: FacialExpressionId;
  choices: DialogueChoice[];
  history: DialogueHistoryEntry[];
  lastFeedback: string | null;
  isConcluding: boolean;
  availableActivities: SocialActivityDefinition[];
  availableRomanticActions: SocialActivityDefinition[];
}

export interface SocialActivityDefinition {
  id: SocialActivityId;
  label: string;
  shortDescription: string;
  durationHours: number;
  minLevel: RelationshipLevel;
  allowedNpcs: NpcId[];
  pointsReward: number;
  trustReward: number;
  respectReward: number;
  attractionReward?: number;
  affectionReward?: number;
  isRomantic?: boolean;
  minAttraction?: number;
  minTrust?: number;
  timePeriods: Array<'morning' | 'afternoon' | 'sunset' | 'night'>;
  requiresOutdoors?: boolean;
  requiresBuilding?: BuildingId;
}

export interface ActiveCinematicMoment {
  npcId: NpcId;
  title: string;
  subtitle: string;
  /** 0..1 progress through gentle non-graphic warm fade & evening/morning transition */
  progress: number;
}

export type InteractableKind = 'door' | 'character' | 'seat' | 'object';

export type ObjectActionType =
  | 'sit'
  | 'watch_tv'
  | 'brew_coffee'
  | 'tend_garden'
  | 'rest_bed'
  | 'inspect_note'
  | 'inspect_mailbox'
  | 'prep_kitchen';

export interface WorldInteractableDef {
  id: string;
  kind: 'seat' | 'object';
  actionType: ObjectActionType;
  label: string;
  verb: string;
  buildingId: BuildingId;
  roomLabel: string;
  x: number;
  z: number;
  radius: number;
  /** Target position & yaw for Daniel when seated or performing the action */
  actorX: number;
  actorY: number;
  actorZ: number;
  actorYaw: number;
  /** Safe unobstructed exit point when leaving a seat */
  exitX: number;
  exitZ: number;
  inspectText?: string;
}

export interface ContextualPrompt {
  id: string;
  kind: InteractableKind;
  verb: string;
  label: string;
  subtitle?: string;
  npcId?: NpcId;
  doorId?: string;
  objectId?: string;
}

export interface ActivePlayerInteraction {
  kind: 'sitting' | 'activity' | 'inspecting' | 'companion_walk';
  label: string;
  subtitle?: string;
  objectId?: string;
  npcId?: NpcId;
  activityId?: SocialActivityId;
  exitX: number;
  exitZ: number;
  remainingSeconds?: number;
}

export interface PlayerSettings {
  cameraSensitivity: number; // 0.5 .. 2.0
  cameraDistanceScale: number; // 0.75 .. 1.35
  invertCameraY: boolean;
  dynamicTimeFlow: boolean;
  autosaveEnabled: boolean;
  touchControlsMode: 'auto' | 'always' | 'hidden';
  graphicsQuality: 'performance' | 'balanced' | 'high';
  masterVolume: number; // 0 .. 1
  musicVolume: number; // 0 .. 1
  environmentVolume: number; // 0 .. 1
  sfxVolume: number; // 0 .. 1
  voiceVolume: number; // 0 .. 1
}

export interface ToastNotification {
  id: number;
  title: string;
  detail?: string;
  accent?: 'gold' | 'green' | 'neutral';
}

export interface NpcStatusSummary {
  npcId: NpcId;
  fullName: string;
  shortName: string;
  age: number;
  roleLabel: string;
  homeLabel: string;
  currentRoom: string;
  currentActivity: string;
  currentMood: CharacterMood;
  moodLabel: string;
  relationship: RelationshipRecord;
  stageInfo: RelationshipStageInfo;
  nextUnlockHint: string;
}

export interface GameSaveData {
  version: 1;
  savedAtIso: string;
  isAutosave: boolean;
  timeOfDayHours: number;
  dayNumber: number;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    camYaw: number;
    camPitch: number;
    cameraMode: CameraMode;
  };
  openDoorIds: string[];
  relationships: RelationshipMap;
  characterOutfits: Partial<Record<CharacterId, string>>;
  settings: PlayerSettings;
}
