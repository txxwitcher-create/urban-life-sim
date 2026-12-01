import * as THREE from 'three';
import type { ColliderBox, RoomZone } from '../world/types';
import { findActiveZone } from '../world/collision';
import type {
  CharacterGestureId,
  CharacterId,
  CharacterPosture,
  FacialExpressionId,
} from './types';
import { CHARACTER_LIST, CHARACTER_PROFILES } from './characterRegistry';
import { createSharedFabricTextures, type SharedFabricTextures } from './characterTextures';
import { CharacterRig } from './CharacterRig';
import type { LoadedGltfCharacterAsset } from '../assets/assetPipeline';
import { buildSafeNpcPath, getActiveRoutineSlot } from '../gameplay/routines';
import {
  deriveContextualMood,
  getNextUnlockHint,
  getRelationshipStageInfo,
  MOOD_LABELS,
  NPC_IDS,
} from '../gameplay/relationships';
import type {
  DailyRoutineSlot,
  NpcId,
  NpcStatusSummary,
  RelationshipMap,
  Waypoint2D,
} from '../gameplay/types';

export type CharacterInspectPoseId = 'idle' | 'warm_smile' | 'talking' | 'sitting';

export interface CharacterInspectionFraming {
  characterId: CharacterId;
  cameraPosition: THREE.Vector3;
  lookTarget: THREE.Vector3;
}

export interface CharacterAudioCueEvent {
  npcId: NpcId;
  kind: 'greeting' | 'surprise' | 'cooking' | 'cleaning' | 'phone';
  distance: number;
}

interface PairedRomanticRuntime {
  npcId: NpcId;
  playerGesture: CharacterGestureId;
  npcGesture: CharacterGestureId;
  npcExpression: FacialExpressionId;
  remainingSec: number;
}

interface NpcRuntimeAI {
  npcId: NpcId;
  currentSlot: DailyRoutineSlot;
  path: Waypoint2D[];
  pathIndex: number;
  currentSpeed: number;
  greetCooldown: number;
  greetActiveTimer: number;
  surpriseTimer: number;
  ambientCueTimer: number;
  overridePose: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    posture: CharacterPosture;
    expression: FacialExpressionId;
    gesture: CharacterGestureId;
    talking: boolean;
  } | null;
}

const _protagonistHead = new THREE.Vector3();
const _npcHead = new THREE.Vector3();
const _peerHead = new THREE.Vector3();
const _npcPos = new THREE.Vector3();
const _charForward = new THREE.Vector3();
const _inspectCamPos = new THREE.Vector3();
const _inspectLookTarget = new THREE.Vector3();
const _dialogueCamPos = new THREE.Vector3();
const _dialogueLookTarget = new THREE.Vector3();

function shortestAngleDiff(current: number, target: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Coordinates all four realistic Step 2/3 characters inside the Alder Lane world:
 * - Character 1 (Daniel Cole, Male Protagonist, Age 26) — playable third-person protagonist
 * - Character 2 (Claire Bennett, Neighbor, Age 35) — Building 2 (14 Alder Lane)
 * - Character 3 (Hannah Mercer, Resident, Age 35) — Building 3 (15 Alder Lane)
 * - Character 4 (Nadia Lin, Housekeeper, Age 30) — Building 3 (15 Alder Lane)
 *
 * Drives independent 24-hour daily routines, doorway-routed walking, player recognition,
 * live 3D conversation animation, companion neighborhood walks, and dynamic colliders.
 */
export class CharacterManager {
  public readonly group: THREE.Group;
  public readonly protagonist: CharacterRig;

  private rigs = new Map<CharacterId, CharacterRig>();
  private npcAI = new Map<NpcId, NpcRuntimeAI>();
  private npcColliderMap = new Map<NpcId, ColliderBox>();
  private sharedFabrics: SharedFabricTextures;
  private npcColliders: ColliderBox[] = [];

  private inspectedCharacterId: CharacterId | null = null;
  private inspectPose: CharacterInspectPoseId = 'idle';

  private dialogueNpcId: NpcId | null = null;
  private dialogueSpeakingTimer = 0;
  private dialogueExpression: FacialExpressionId = 'calm';
  private dialogueGesture: CharacterGestureId = 'open_explain';

  private companionNpcId: NpcId | null = null;
  private pairedRomantic: PairedRomanticRuntime | null = null;
  private onNpcNearDoor?: (x: number, z: number) => void;
  private onCharacterAudioCue?: (cue: CharacterAudioCueEvent) => void;

  constructor(
    renderer: THREE.WebGLRenderer,
    contactShadowMat: THREE.Material,
    isSoftwareGl: boolean,
    initialHour = 14.0,
    onNpcNearDoor?: (x: number, z: number) => void,
    onCharacterAudioCue?: (cue: CharacterAudioCueEvent) => void,
  ) {
    this.group = new THREE.Group();
    this.group.name = 'AlderLane_CharacterCast';
    this.onNpcNearDoor = onNpcNearDoor;
    this.onCharacterAudioCue = onCharacterAudioCue;

    this.sharedFabrics = createSharedFabricTextures(renderer);

    for (const profile of CHARACTER_LIST) {
      const rig = new CharacterRig(
        profile,
        renderer,
        this.sharedFabrics,
        contactShadowMat,
        isSoftwareGl,
      );

      if (profile.playable) {
        rig.root.position.set(
          profile.homePlacement.x,
          profile.homePlacement.y,
          profile.homePlacement.z,
        );
        rig.root.rotation.y = profile.homePlacement.yaw;
      } else {
        const npcId = profile.id as NpcId;
        const slot = getActiveRoutineSlot(npcId, initialHour);
        rig.root.position.set(slot.x, slot.floorY, slot.z);
        rig.root.rotation.y = slot.yaw;
        rig.setPosture(slot.posture);
        rig.setExpression(slot.expression);
        rig.setGesture(slot.gesture);

        this.npcAI.set(npcId, {
          npcId,
          currentSlot: slot,
          path: [],
          pathIndex: 0,
          currentSpeed: 0,
          greetCooldown: 0,
          greetActiveTimer: 0,
          surpriseTimer: 0,
          ambientCueTimer: 4.5,
          overridePose: null,
        });

        const r = 0.28;
        const box: ColliderBox = {
          id: `col-char-${npcId}`,
          minX: slot.x - r,
          maxX: slot.x + r,
          minZ: slot.z - r,
          maxZ: slot.z + r,
          category: 'furniture',
        };
        this.npcColliders.push(box);
        this.npcColliderMap.set(npcId, box);
      }

      this.group.add(rig.root);
      this.rigs.set(profile.id, rig);
    }

    this.protagonist = this.rigs.get('protagonist')!;
  }

  public getColliders(): ColliderBox[] {
    return this.npcColliders;
  }

  public getRig(id: CharacterId): CharacterRig {
    return this.rigs.get(id)!;
  }

  public attachGltfCharacterAsset(id: CharacterId, asset: LoadedGltfCharacterAsset): void {
    const rig = this.rigs.get(id);
    if (rig) {
      rig.attachGltfAsset(asset);
    }
  }

  public detachGltfCharacterAsset(id: CharacterId): void {
    const rig = this.rigs.get(id);
    if (rig) {
      rig.detachGltfAsset();
    }
  }

  public getOutfitSnapshot(): Partial<Record<CharacterId, string>> {
    const out: Partial<Record<CharacterId, string>> = {};
    for (const [id, rig] of this.rigs) {
      out[id] = rig.getCurrentOutfitId();
    }
    return out;
  }

  public applyOutfitSnapshot(outfits: Partial<Record<CharacterId, string>>): void {
    for (const [id, outfitId] of Object.entries(outfits)) {
      if (!outfitId) continue;
      const rig = this.rigs.get(id as CharacterId);
      if (rig) {
        rig.equipOutfit(outfitId);
      }
    }
  }

  /**
   * Immediately places all NPCs at their scheduled positions for a loaded save or large manual time jump
   * so they never get stuck walking across the map after loading a save or clicking Night/Morning.
   */
  public snapNpcsToSchedule(hour: number): void {
    for (const npcId of NPC_IDS) {
      const ai = this.npcAI.get(npcId);
      const rig = this.rigs.get(npcId);
      if (!ai || !rig) continue;
      if (this.companionNpcId === npcId || this.dialogueNpcId === npcId || ai.overridePose) {
        continue;
      }
      const slot = getActiveRoutineSlot(npcId, hour);
      ai.currentSlot = slot;
      ai.path = [];
      ai.pathIndex = 0;
      rig.root.position.set(slot.x, slot.floorY, slot.z);
      rig.root.rotation.y = slot.yaw;
      rig.setPosture(slot.posture);
      rig.setExpression(slot.expression);
      rig.setGesture(slot.gesture);
      rig.setTalking(false, 0);
      rig.setLocomotion(0, 0, 0);
      this.syncNpcCollider(npcId, slot.x, slot.z);
    }
  }

  private syncNpcCollider(npcId: NpcId, x: number, z: number): void {
    const box = this.npcColliderMap.get(npcId);
    if (!box) return;
    const r = 0.28;
    box.minX = x - r;
    box.maxX = x + r;
    box.minZ = z - r;
    box.maxZ = z + r;
  }

  public findNearestTalkableNpc(
    playerX: number,
    playerZ: number,
    maxDist = 2.85,
  ): { npcId: NpcId; distance: number; routineLabel: string } | null {
    let bestId: NpcId | null = null;
    let bestDistSq = maxDist * maxDist;

    for (const npcId of NPC_IDS) {
      const rig = this.rigs.get(npcId);
      if (!rig) continue;
      const dx = rig.root.position.x - playerX;
      const dz = rig.root.position.z - playerZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestId = npcId;
      }
    }

    if (!bestId) return null;
    const ai = this.npcAI.get(bestId);
    return {
      npcId: bestId,
      distance: Math.sqrt(bestDistSq),
      routineLabel: ai?.currentSlot.label ?? 'Relaxing',
    };
  }

  public getNpcStatuses(
    relationships: RelationshipMap,
    timeOfDayHours = 14.0,
  ): NpcStatusSummary[] {
    return NPC_IDS.map((npcId) => {
      const profile = CHARACTER_PROFILES[npcId];
      const ai = this.npcAI.get(npcId);
      const rel = relationships[npcId];
      const stageInfo = getRelationshipStageInfo(npcId, rel.level);
      const homeLabel =
        npcId === 'neighbor' ? '14 Alder Lane' : '15 Alder Lane';
      const currentActivity =
        this.companionNpcId === npcId
          ? 'Walking with You'
          : this.dialogueNpcId === npcId
            ? 'Talking with You'
            : ai?.currentSlot.label ?? 'At Home';
      const currentMood = deriveContextualMood(rel, timeOfDayHours);
      return {
        npcId,
        fullName: profile.fullName,
        shortName: profile.shortName,
        age: profile.age,
        roleLabel: profile.roleLabel,
        homeLabel,
        currentRoom: ai?.currentSlot.roomLabel ?? homeLabel,
        currentActivity,
        currentMood,
        moodLabel: MOOD_LABELS[currentMood],
        relationship: rel,
        stageInfo,
        nextUnlockHint: getNextUnlockHint(npcId, rel.level),
      };
    });
  }

  public setDialogueNpc(
    npcId: NpcId | null,
    expression: FacialExpressionId = 'calm',
    gesture: CharacterGestureId = 'open_explain',
    speakDuration = 3.2,
  ): void {
    const prev = this.dialogueNpcId;
    this.dialogueNpcId = npcId;
    this.dialogueExpression = expression;
    this.dialogueGesture = gesture;
    this.dialogueSpeakingTimer = npcId ? speakDuration : 0;

    if (prev && prev !== npcId) {
      const prevRig = this.rigs.get(prev);
      if (prevRig) {
        prevRig.setTalking(false, 0);
        prevRig.setGesture('none');
      }
    }

    if (npcId) {
      const rig = this.rigs.get(npcId);
      if (rig) {
        rig.setPosture('standing');
        rig.setExpression(expression);
        rig.setGesture(gesture);
        rig.setTalking(true, 0.78);
      }
    }
  }

  public pulseDialogueReaction(
    expression: FacialExpressionId,
    gesture: CharacterGestureId,
    speakDuration = 3.6,
  ): void {
    if (!this.dialogueNpcId) return;
    this.dialogueExpression = expression;
    this.dialogueGesture = gesture;
    this.dialogueSpeakingTimer = speakDuration;
    const rig = this.rigs.get(this.dialogueNpcId);
    if (rig) {
      rig.setExpression(expression);
      rig.setGesture(gesture);
      rig.setTalking(true, 0.82);
    }
  }

  /**
   * Coordinates a tasteful paired 3D romantic animation between Daniel and an adult NPC
   * (e.g. holding hands, warm embrace, tender kiss, sofa cuddle, or warm compliment pose).
   */
  public playPairedRomanticPose(
    npcId: NpcId,
    playerGesture: CharacterGestureId,
    npcGesture: CharacterGestureId,
    npcExpression: FacialExpressionId,
    targetSeparationMeters: number,
    durationSec = 3.4,
  ): void {
    const npcRig = this.rigs.get(npcId);
    if (!npcRig) return;

    const dx = this.protagonist.root.position.x - npcRig.root.position.x;
    const dz = this.protagonist.root.position.z - npcRig.root.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.08 && targetSeparationMeters > 0.36) {
      const nx = dx / dist;
      const nz = dz / dist;
      // Gently bring Daniel into natural comfortable personal closeness without clipping
      this.protagonist.root.position.x = npcRig.root.position.x + nx * targetSeparationMeters;
      this.protagonist.root.position.z = npcRig.root.position.z + nz * targetSeparationMeters;
    }

    const toNpcYaw = Math.atan2(
      npcRig.root.position.x - this.protagonist.root.position.x,
      npcRig.root.position.z - this.protagonist.root.position.z,
    );
    this.protagonist.root.rotation.y = toNpcYaw;
    npcRig.root.rotation.y = Math.atan2(
      this.protagonist.root.position.x - npcRig.root.position.x,
      this.protagonist.root.position.z - npcRig.root.position.z,
    );

    this.pairedRomantic = {
      npcId,
      playerGesture,
      npcGesture,
      npcExpression,
      remainingSec: durationSec,
    };
    this.dialogueExpression = npcExpression;
    this.dialogueGesture = npcGesture;
    this.dialogueSpeakingTimer = Math.max(this.dialogueSpeakingTimer, durationSec);

    this.protagonist.setExpression(
      playerGesture === 'kiss' || playerGesture === 'hug' ? 'affectionate' : 'warm_smile',
    );
    this.protagonist.setGesture(playerGesture);
    npcRig.setExpression(npcExpression);
    npcRig.setGesture(npcGesture);
  }

  public clearPairedRomanticPose(): void {
    if (this.pairedRomantic) {
      this.pairedRomantic = null;
      this.protagonist.setGesture('none');
      this.protagonist.setExpression(this.protagonist.profile.personality.defaultExpression);
    }
  }

  public setCompanionNpc(npcId: NpcId | null): void {
    if (this.companionNpcId && this.companionNpcId !== npcId) {
      const prev = this.rigs.get(this.companionNpcId);
      if (prev) {
        prev.setLocomotion(0, 0, 0);
      }
    }
    this.companionNpcId = npcId;
    if (npcId) {
      const ai = this.npcAI.get(npcId);
      if (ai) {
        ai.overridePose = null;
        ai.path = [];
      }
      const rig = this.rigs.get(npcId);
      if (rig) {
        rig.setPosture('standing');
        rig.setExpression('warm_smile');
        rig.setGesture('none');
      }
    }
  }

  public getCompanionNpc(): NpcId | null {
    return this.companionNpcId;
  }

  public setNpcActivityOverride(
    npcId: NpcId,
    override: NpcRuntimeAI['overridePose'],
  ): void {
    const ai = this.npcAI.get(npcId);
    if (!ai) return;
    ai.overridePose = override;
    const rig = this.rigs.get(npcId);
    if (override && rig) {
      rig.root.position.set(override.x, override.y, override.z);
      rig.root.rotation.y = override.yaw;
      rig.setPosture(override.posture);
      rig.setExpression(override.expression);
      rig.setGesture(override.gesture);
      rig.setTalking(override.talking, override.talking ? 0.65 : 0);
      rig.setLocomotion(0, 0, 0);
      this.syncNpcCollider(npcId, override.x, override.z);
    }
  }

  public clearAllActivityOverrides(): void {
    for (const ai of this.npcAI.values()) {
      ai.overridePose = null;
    }
  }

  /**
   * Computes a cinematic live-3D conversation framing showing the talking NPC's face, eyes,
   * expressions, and upper-body gestures cleanly in the upper half of the viewport.
   */
  public getDialogueFraming(npcId: NpcId): CharacterInspectionFraming | null {
    const rig = this.rigs.get(npcId);
    if (!rig) return null;

    const npcPos = rig.root.position;
    const pPos = this.protagonist.root.position;
    let dirX = pPos.x - npcPos.x;
    let dirZ = pPos.z - npcPos.z;
    const len = Math.hypot(dirX, dirZ);
    if (len < 0.05) {
      dirX = Math.sin(rig.root.rotation.y);
      dirZ = Math.cos(rig.root.rotation.y);
    } else {
      dirX /= len;
      dirZ /= len;
    }

    // Subtle 14-deg side offset so Daniel doesn't block the camera while framing the NPC
    const sideX = -dirZ;
    const sideZ = dirX;
    const H = rig.profile.proportions.height;
    const dist = 1.48;

    _dialogueCamPos.set(
      npcPos.x + dirX * dist + sideX * 0.32,
      npcPos.y + H - 0.14,
      npcPos.z + dirZ * dist + sideZ * 0.32,
    );
    // Aim slightly lower than nose so NPC portrait sits cleanly in upper 58% above dialogue box
    _dialogueLookTarget.set(npcPos.x, npcPos.y + H - 0.34, npcPos.z);

    return {
      characterId: npcId,
      cameraPosition: _dialogueCamPos,
      lookTarget: _dialogueLookTarget,
    };
  }

  public setInspectedCharacter(id: CharacterId | null): void {
    if (this.inspectedCharacterId && this.inspectedCharacterId !== id) {
      const prev = this.rigs.get(this.inspectedCharacterId);
      if (prev) {
        prev.setPosture('standing');
        prev.setExpression(prev.profile.personality.defaultExpression);
        prev.setGesture('none');
        prev.setTalking(false);
      }
    }
    this.inspectedCharacterId = id;
    this.inspectPose = 'idle';
    if (id) {
      this.applyInspectPose(id, 'idle');
    }
  }

  public getInspectedCharacter(): CharacterId | null {
    return this.inspectedCharacterId;
  }

  public setInspectPose(pose: CharacterInspectPoseId): void {
    this.inspectPose = pose;
    if (this.inspectedCharacterId) {
      this.applyInspectPose(this.inspectedCharacterId, pose);
    }
  }

  public getInspectPose(): CharacterInspectPoseId {
    return this.inspectPose;
  }

  public cycleOutfit(id: CharacterId): string {
    const rig = this.rigs.get(id);
    if (!rig) return '';
    const keys = Object.keys(rig.profile.outfits);
    const currentIdx = keys.indexOf(rig.getCurrentOutfitId());
    const nextKey = keys[(currentIdx + 1) % keys.length];
    rig.equipOutfit(nextKey);
    return rig.profile.outfits[nextKey].label;
  }

  private applyInspectPose(id: CharacterId, pose: CharacterInspectPoseId): void {
    const rig = this.rigs.get(id);
    if (!rig) return;

    let posture: CharacterPosture = 'standing';
    let expr: FacialExpressionId = rig.profile.personality.defaultExpression;
    let gesture: CharacterGestureId = 'none';
    let talking = false;

    if (pose === 'warm_smile') {
      expr = 'warm_smile';
      gesture = 'subtle_wave';
    } else if (pose === 'talking') {
      expr = id === 'neighbor' || id === 'housekeeper' ? 'attentive' : 'warm_smile';
      gesture = 'open_explain';
      talking = true;
    } else if (pose === 'sitting') {
      posture = 'sitting';
      expr = 'calm';
    }

    rig.setPosture(posture);
    rig.setExpression(expr);
    rig.setGesture(gesture);
    rig.setTalking(talking, talking ? 0.78 : 0);
  }

  public getInspectionFraming(
    id: CharacterId,
    closeFace = false,
  ): CharacterInspectionFraming | null {
    const rig = this.rigs.get(id);
    if (!rig) return null;

    const pos = rig.root.position;
    const yaw = rig.root.rotation.y;
    const camAngle = yaw + (id === 'housekeeper' ? 0.1 : 0.22);
    _charForward.set(Math.sin(camAngle), 0, Math.cos(camAngle));

    const H = rig.profile.proportions.height;
    const isSitting = rig.getPosture() === 'sitting';
    const sitOffset = isSitting ? -0.34 : 0;

    const dist = closeFace ? 0.88 : 2.1;
    const targetY = pos.y + (closeFace ? H - 0.16 : H * 0.56) + sitOffset;
    const camY = pos.y + (closeFace ? H - 0.14 : H * 0.67) + sitOffset;

    _inspectCamPos.set(
      pos.x + _charForward.x * dist,
      camY,
      pos.z + _charForward.z * dist,
    );
    _inspectLookTarget.set(pos.x, targetY, pos.z);

    return {
      characterId: id,
      cameraPosition: _inspectCamPos,
      lookTarget: _inspectLookTarget,
    };
  }

  /**
   * Advances all 4 characters: protagonist + autonomous NPC schedules, doorway-routed walking,
   * player proximity recognition, live conversation animation, companion walking, and mobile LOD.
   */
  public update(
    dt: number,
    cameraWorldPos: THREE.Vector3,
    timeOfDayHours = 14.0,
    zones?: readonly RoomZone[],
  ): void {
    this.protagonist.getHeadWorldPosition(_protagonistHead);

    // Advance active paired romantic pose timer cleanly
    if (this.pairedRomantic) {
      this.pairedRomantic.remainingSec -= dt;
      if (this.pairedRomantic.remainingSec <= 0 || this.dialogueNpcId !== this.pairedRomantic.npcId) {
        this.clearPairedRomanticPose();
      } else {
        this.protagonist.setGesture(this.pairedRomantic.playerGesture);
      }
    }

    // Protagonist look-at during inspection or active dialogue
    if (this.inspectedCharacterId === 'protagonist') {
      this.protagonist.setLookAtTarget(cameraWorldPos);
    } else if (this.dialogueNpcId) {
      const targetRig = this.rigs.get(this.dialogueNpcId);
      if (targetRig) {
        targetRig.getHeadWorldPosition(_npcHead);
        this.protagonist.setLookAtTarget(_npcHead);
      }
    } else {
      this.protagonist.setLookAtTarget(null);
    }
    this.protagonist.update(dt, cameraWorldPos);

    if (this.dialogueSpeakingTimer > 0) {
      this.dialogueSpeakingTimer = Math.max(0, this.dialogueSpeakingTimer - dt);
    }

    for (const npcId of NPC_IDS) {
      const rig = this.rigs.get(npcId)!;
      const ai = this.npcAI.get(npcId)!;

      // 1. Inspection Mode
      if (this.inspectedCharacterId === npcId) {
        rig.setLookAtTarget(cameraWorldPos);
        rig.update(dt, cameraWorldPos);
        continue;
      }

      // 2. Active Live 3D Conversation Mode (smooth bounded turn toward Daniel — head leads body!)
      if (this.dialogueNpcId === npcId) {
        ai.currentSpeed = 0;
        const dx = this.protagonist.root.position.x - rig.root.position.x;
        const dz = this.protagonist.root.position.z - rig.root.position.z;
        const faceYaw = Math.atan2(dx, dz);
        const dyaw = shortestAngleDiff(rig.root.rotation.y, faceYaw);
        const maxTurn = 4.6 * dt;
        const appliedYaw = Math.max(-maxTurn, Math.min(maxTurn, dyaw * Math.min(1, 6.2 * dt)));
        rig.root.rotation.y += appliedYaw;
        rig.setPosture('standing');
        rig.setLocomotion(0, 0, appliedYaw / Math.max(dt, 0.001));
        rig.setLookAtTarget(_protagonistHead);
        const activePair = this.pairedRomantic && this.pairedRomantic.npcId === npcId ? this.pairedRomantic : null;
        rig.setExpression(activePair ? activePair.npcExpression : this.dialogueExpression);
        const isSpeaking = this.dialogueSpeakingTimer > 0 && !activePair;
        rig.setTalking(isSpeaking, isSpeaking ? 0.78 : 0);
        rig.setGesture(
          activePair ? activePair.npcGesture : isSpeaking ? this.dialogueGesture : 'none',
        );
        rig.update(dt, cameraWorldPos);
        continue;
      }

      // 3. Explicit Activity Pose Override (e.g., Visit Home / Sit Together)
      if (ai.overridePose) {
        ai.currentSpeed = 0;
        rig.setLookAtTarget(_protagonistHead);
        rig.update(dt, cameraWorldPos);
        continue;
      }

      // 4. Companion Walk Mode (natural personal-space side-by-side stroll with smooth start/stop)
      if (this.companionNpcId === npcId) {
        const pYaw = this.protagonist.root.rotation.y;
        const sideX = Math.cos(pYaw) * 1.24;
        const sideZ = -Math.sin(pYaw) * 1.24;
        const targetX = this.protagonist.root.position.x + sideX;
        const targetZ = this.protagonist.root.position.z + sideZ;

        const dx = targetX - rig.root.position.x;
        const dz = targetZ - rig.root.position.z;
        const dist = Math.hypot(dx, dz);

        const desiredSpeed = dist > 0.34 ? Math.min(3.6, 0.65 + dist * 1.05) : 0;
        ai.currentSpeed += (desiredSpeed - ai.currentSpeed) * (1 - Math.exp(-6.8 * dt));

        if (ai.currentSpeed > 0.05 && dist > 0.08) {
          const step = Math.min(dist, ai.currentSpeed * dt);
          rig.root.position.x += (dx / dist) * step;
          rig.root.position.z += (dz / dist) * step;
          if (zones) {
            const zInfo = findActiveZone(rig.root.position.x, rig.root.position.z, zones);
            rig.root.position.y += (zInfo.floorY - rig.root.position.y) * Math.min(1, 10 * dt);
          }
          const walkYaw = Math.atan2(dx, dz);
          const dyaw = shortestAngleDiff(rig.root.rotation.y, walkYaw);
          const maxTurn = 4.8 * dt;
          const appliedYaw = Math.max(-maxTurn, Math.min(maxTurn, dyaw * Math.min(1, 6.8 * dt)));
          rig.root.rotation.y += appliedYaw;
          rig.setPosture('standing');
          rig.setLocomotion(
            step,
            Math.min(1.12, ai.currentSpeed / 3.4),
            appliedYaw / Math.max(dt, 0.001),
          );
          if (this.onNpcNearDoor) {
            this.onNpcNearDoor(rig.root.position.x, rig.root.position.z);
          }
          this.syncNpcCollider(npcId, rig.root.position.x, rig.root.position.z);
        } else {
          ai.currentSpeed = 0;
          const dyaw = shortestAngleDiff(rig.root.rotation.y, pYaw);
          const maxTurn = 4.2 * dt;
          const appliedYaw = Math.max(-maxTurn, Math.min(maxTurn, dyaw * Math.min(1, 4.5 * dt)));
          rig.root.rotation.y += appliedYaw;
          rig.setLocomotion(0, 0, appliedYaw / Math.max(dt, 0.001));
        }
        rig.setLookAtTarget(_protagonistHead);
        rig.setExpression('warm_smile');
        rig.setGesture('none');
        rig.update(dt, cameraWorldPos);
        continue;
      }

      // 5. Autonomous Daily Schedule AI
      const desiredSlot = getActiveRoutineSlot(npcId, timeOfDayHours);
      if (desiredSlot.id !== ai.currentSlot.id) {
        ai.currentSlot = desiredSlot;
        ai.path = buildSafeNpcPath(
          rig.root.position.x,
          rig.root.position.z,
          desiredSlot.x,
          desiredSlot.z,
          npcId,
        );
        ai.pathIndex = 0;
      }

      if (ai.greetCooldown > 0) ai.greetCooldown = Math.max(0, ai.greetCooldown - dt);
      if (ai.greetActiveTimer > 0) ai.greetActiveTimer = Math.max(0, ai.greetActiveTimer - dt);
      if (ai.surpriseTimer > 0) ai.surpriseTimer = Math.max(0, ai.surpriseTimer - dt);

      rig.root.getWorldPosition(_npcPos);
      const playerDistSq = _npcPos.distanceToSquared(this.protagonist.root.position);
      const isPlayerClose = playerDistSq < 4.2 * 4.2;

      // Walk along waypoints with realistic start-up acceleration & gentle arrival deceleration
      if (ai.pathIndex < ai.path.length) {
        // Wait for stand-up sequence before walking away from a chair/sofa!
        if (rig.getSitBlend() > 0.25) {
          rig.setPosture('standing');
          rig.setLocomotion(0, 0, 0);
          rig.setLookAtTarget(isPlayerClose ? _protagonistHead : null);
          rig.update(dt, cameraWorldPos);
          continue;
        }

        const wp = ai.path[ai.pathIndex];
        const dx = wp.x - rig.root.position.x;
        const dz = wp.z - rig.root.position.z;
        const dist = Math.hypot(dx, dz);
        const isFinalWaypoint = ai.pathIndex === ai.path.length - 1;

        if (dist <= 0.12) {
          rig.root.position.x = wp.x;
          rig.root.position.z = wp.z;
          ai.pathIndex++;
          if (ai.pathIndex >= ai.path.length) {
            ai.currentSpeed = 0;
            rig.setLocomotion(0, 0, 0);
          }
        } else {
          const arrivalSlowdown = isFinalWaypoint ? Math.min(1, Math.max(0.32, dist / 0.9)) : 1;
          const desiredSpeed = 1.44 * arrivalSlowdown;
          ai.currentSpeed += (desiredSpeed - ai.currentSpeed) * (1 - Math.exp(-5.8 * dt));
          const step = Math.min(dist, ai.currentSpeed * dt);
          rig.root.position.x += (dx / dist) * step;
          rig.root.position.z += (dz / dist) * step;
          if (zones) {
            const zInfo = findActiveZone(rig.root.position.x, rig.root.position.z, zones);
            rig.root.position.y += (zInfo.floorY - rig.root.position.y) * Math.min(1, 10 * dt);
          }
          const targetYaw = Math.atan2(dx, dz);
          const dyaw = shortestAngleDiff(rig.root.rotation.y, targetYaw);
          const maxTurn = 4.5 * dt;
          const appliedYaw = Math.max(-maxTurn, Math.min(maxTurn, dyaw * Math.min(1, 6.2 * dt)));
          rig.root.rotation.y += appliedYaw;

          rig.setPosture('standing');
          rig.setGesture('none');
          rig.setTalking(false, 0);
          rig.setLocomotion(
            step,
            Math.min(0.68, ai.currentSpeed / 2.5),
            appliedYaw / Math.max(dt, 0.001),
          );

          if (this.onNpcNearDoor) {
            this.onNpcNearDoor(rig.root.position.x, rig.root.position.z);
          }
          this.syncNpcCollider(npcId, rig.root.position.x, rig.root.position.z);
        }
        rig.setLookAtTarget(isPlayerClose ? _protagonistHead : null);
      } else {
        // Arrived at scheduled activity spot — align smoothly before sitting!
        ai.currentSpeed = 0;
        const slot = ai.currentSlot;
        rig.root.position.y += (slot.floorY - rig.root.position.y) * Math.min(1, 8 * dt);

        // Periodic realistic routine Foley cues (cooking, cleaning, phone chime) when Daniel is nearby
        ai.ambientCueTimer -= dt;
        const playerDist = Math.sqrt(playerDistSq);
        if (ai.ambientCueTimer <= 0 && playerDist < 8.5 && this.onCharacterAudioCue) {
          ai.ambientCueTimer = 7.5 + (npcId.length % 3) * 1.8;
          if (slot.activityKind === 'kitchen_prep') {
            this.onCharacterAudioCue({ npcId, kind: 'cooking', distance: playerDist });
          } else if (slot.activityKind === 'cleaning' || slot.activityKind === 'household_work') {
            this.onCharacterAudioCue({ npcId, kind: 'cleaning', distance: playerDist });
          } else if (slot.activityKind === 'phone_check') {
            this.onCharacterAudioCue({ npcId, kind: 'phone', distance: playerDist });
          }
        }

        if (isPlayerClose && slot.activityKind !== 'sleeping') {
          if (ai.greetCooldown <= 0 && playerDistSq < 3.4 * 3.4) {
            ai.greetActiveTimer = 1.65;
            ai.greetCooldown = 14.0;
            // Brief subtle surprise when Daniel walks up unexpectedly from side/behind
            const toPlayerYaw = Math.atan2(
              this.protagonist.root.position.x - rig.root.position.x,
              this.protagonist.root.position.z - rig.root.position.z,
            );
            const caughtBySurprise = Math.abs(shortestAngleDiff(rig.root.rotation.y, toPlayerYaw)) > 1.25;
            if (caughtBySurprise) {
              ai.surpriseTimer = 0.72;
            }
            if (this.onCharacterAudioCue) {
              this.onCharacterAudioCue({
                npcId,
                kind: caughtBySurprise ? 'surprise' : 'greeting',
                distance: playerDist,
              });
            }
          }
          let turnRate = 0;
          if (slot.posture === 'standing') {
            const toPlayerYaw = Math.atan2(
              this.protagonist.root.position.x - rig.root.position.x,
              this.protagonist.root.position.z - rig.root.position.z,
            );
            const dyaw = shortestAngleDiff(rig.root.rotation.y, toPlayerYaw);
            const maxTurn = 3.8 * dt;
            const appliedYaw = Math.max(-maxTurn, Math.min(maxTurn, dyaw * Math.min(1, 4.2 * dt)));
            rig.root.rotation.y += appliedYaw;
            turnRate = appliedYaw / Math.max(dt, 0.001);
          }
          rig.setLocomotion(0, 0, turnRate);
          rig.setLookAtTarget(_protagonistHead);
          rig.setPosture(slot.posture);
          if (ai.surpriseTimer > 0) {
            rig.setExpression('mild_surprise');
          } else if (npcId === 'resident') {
            rig.setExpression('warm_smile');
          } else if (npcId === 'neighbor') {
            rig.setExpression(playerDistSq < 2.8 * 2.8 ? 'curious' : 'composed');
          } else {
            rig.setExpression('attentive');
          }
          rig.setGesture(
            ai.greetActiveTimer > 0
              ? npcId === 'housekeeper'
                ? 'thoughtful_nod'
                : 'subtle_wave'
              : 'none',
          );
        } else {
          // If socializing on Alder Lane Green with another neighbor, establish natural peer eye contact
          let peerLookTarget: THREE.Vector3 | null = null;
          if (slot.activityKind === 'socializing') {
            const peerId: NpcId = npcId === 'neighbor' ? 'resident' : 'neighbor';
            const peerRig = this.rigs.get(peerId);
            const peerAi = this.npcAI.get(peerId);
            if (
              peerRig &&
              peerAi &&
              peerAi.currentSlot.activityKind === 'socializing' &&
              peerRig.root.position.distanceToSquared(rig.root.position) < 9
            ) {
              peerRig.getHeadWorldPosition(_peerHead);
              peerLookTarget = _peerHead;
            }
          }

          const dyaw = shortestAngleDiff(rig.root.rotation.y, slot.yaw);
          const maxTurn = 4.2 * dt;
          const appliedYaw = Math.max(-maxTurn, Math.min(maxTurn, dyaw * Math.min(1, 4.5 * dt)));
          rig.root.rotation.y += appliedYaw;
          rig.setLocomotion(0, 0, appliedYaw / Math.max(dt, 0.001));
          rig.setLookAtTarget(peerLookTarget);
          // Finish turning cleanly toward seat orientation before bending knees to sit
          const readyToSit = slot.posture !== 'sitting' || Math.abs(dyaw) < 0.25;
          rig.setPosture(readyToSit ? slot.posture : 'standing');
          rig.setExpression(slot.expression);
          rig.setGesture(slot.gesture);
          rig.setTalking(Boolean(peerLookTarget), peerLookTarget ? 0.52 : 0);
        }
      }

      rig.update(dt, cameraWorldPos);
    }
  }

  public dispose(): void {
    for (const rig of this.rigs.values()) {
      rig.dispose();
    }
    this.rigs.clear();
    this.sharedFabrics.dispose();
  }
}
