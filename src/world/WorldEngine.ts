import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CameraMode,
  GamePhase,
  QuickTravelPoint,
  TimeOfDayPreset,
  WorldHudSnapshot,
} from './types';
import {
  createNeighborhoodZones,
  findActiveZone,
  resolveCircleCollisions,
} from './collision';
import { evaluateDayNight, TIME_PRESET_HOURS } from './dayNight';
import { createWorldTextures, type WorldTextureSet } from './textures';
import { createWorldMaterials, type WorldMaterialLibrary } from './materials';
import { buildAllThreeBuildings, type DoorSceneObject } from './buildings';
import { buildNeighborhoodEnvironment } from './neighborhood';
import {
  CharacterManager,
  type CharacterAudioCueEvent,
  type CharacterInspectPoseId,
} from '../characters/CharacterManager';
import { CHARACTER_PROFILES } from '../characters/characterRegistry';
import type { CharacterId } from '../characters/types';
import { WorldAudio } from './audio';
import { findNearestInteractable, WORLD_INTERACTABLES } from '../gameplay/interactables';
import {
  applyRelationshipDelta,
  createInitialRelationships,
  getRelationshipStageInfo,
  type RomanticInteractionId,
} from '../gameplay/relationships';
import {
  resolveDialogueChoice,
  resolveRomanticDialogueAction,
  startDialogueSession,
} from '../gameplay/dialogueEngine';
import {
  getActivityOutcomeSummary,
  SOCIAL_ACTIVITIES,
} from '../gameplay/activities';
import {
  clearGameSave,
  formatSavedTimestamp,
  loadGameData,
  loadPlayerSettings,
  saveGameData,
  savePlayerSettings,
} from '../gameplay/saveSystem';
import { resolveGraphicsProfile } from '../gameplay/graphics';
import type {
  ActiveCinematicMoment,
  ActiveDialogueState,
  ActivePlayerInteraction,
  ContextualPrompt,
  GameSaveData,
  NpcId,
  PlayerSettings,
  RelationshipMap,
  SocialActivityId,
  ToastNotification,
  WorldInteractableDef,
} from '../gameplay/types';
import {
  CHARACTER_ASSET_ORDER,
  CHARACTER_ASSET_REQUIREMENTS,
  createInitialAssetStatusMap,
  GltfAssetPipeline,
  type CanonicalAnimationSlot,
  type CharacterAssetStatus,
} from '../assets/assetPipeline';
import {
  ENVIRONMENT_ASSET_ORDER,
  ENVIRONMENT_ASSET_SPECS,
  EnvironmentAssetPipeline,
  createInitialEnvironmentAssetStatusMap,
  type EnvironmentAssetSlotId,
  type EnvironmentAssetStatus,
} from '../assets/environmentAssetPipeline';

export const QUICK_TRAVEL_POINTS: QuickTravelPoint[] = [
  {
    id: 'street',
    label: 'Alder Lane Street',
    shortLabel: 'Street',
    x: -1.5,
    z: 8.6,
    yaw: Math.PI * 0.88,
    buildingId: 'exterior',
  },
  {
    id: 'house1',
    label: '12 Alder Ln · Your House',
    shortLabel: '12 Alder',
    x: -13.0,
    z: 0.72,
    yaw: Math.PI,
    buildingId: 'house1',
  },
  {
    id: 'house2',
    label: '14 Alder Ln · Neighbor',
    shortLabel: '14 Alder',
    x: 13.0,
    z: 0.72,
    yaw: Math.PI,
    buildingId: 'house2',
  },
  {
    id: 'house3',
    label: '15 Alder Ln · Shared',
    shortLabel: '15 Alder',
    x: -1.2,
    z: 13.85,
    yaw: 0,
    buildingId: 'house3',
  },
];

// Reusable zero-GC math scratch objects outside the render loop
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camAnchor = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camRayDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _skyTop = new THREE.Color();
const _skyHorizon = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    topColor: { value: THREE.Color };
    horizonColor: { value: THREE.Color };
    sunDir: { value: THREE.Vector3 };
    sunGlow: { value: number };
    cloudOpacity: { value: number };
    uTime: { value: number };
  };
} {
  const uniforms = {
    topColor: { value: new THREE.Color(0x3e8ae0) },
    horizonColor: { value: new THREE.Color(0xc4dcef) },
    sunDir: { value: new THREE.Vector3(0.5, 0.6, 0.5).normalize() },
    sunGlow: { value: 1.0 },
    cloudOpacity: { value: 0.34 },
    uTime: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform float sunGlow;
      uniform float cloudOpacity;
      uniform float uTime;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, topColor, pow(h, 0.52));

        // Subtle atmospheric horizon Mie haze & sun corona
        vec3 sDir = normalize(sunDir);
        float sunAmt = max(dot(dir, sDir), 0.0);
        col += mix(horizonColor, vec3(1.0, 0.86, 0.64), 0.5) * pow(1.0 - h, 4.5) * 0.22 * sunGlow;
        col += vec3(1.0, 0.84, 0.58) * pow(sunAmt, 24.0) * 0.42 * sunGlow;
        col += vec3(1.0, 0.96, 0.86) * pow(sunAmt, 380.0) * 0.92 * sunGlow;

        // Soft high-altitude wispy clouds (fade smoothly toward horizon)
        if (dir.y > 0.04 && cloudOpacity > 0.01) {
          vec2 uv = dir.xz / (dir.y + 0.28) * 1.45 + vec2(uTime * 0.008, uTime * 0.003);
          float c1 = vnoise(uv * 1.6);
          float c2 = vnoise(uv * 3.4 + vec2(4.2, 1.7));
          float wisp = smoothstep(0.52, 0.84, c1 * 0.68 + c2 * 0.32);
          float horizonFade = smoothstep(0.05, 0.28, dir.y);
          vec3 cloudCol = mix(horizonColor * 1.08, vec3(1.0, 0.98, 0.95), 0.65);
          cloudCol += vec3(1.0, 0.78, 0.52) * pow(sunAmt, 6.0) * 0.32 * sunGlow;
          col = mix(col, cloudCol, wisp * horizonFade * cloudOpacity);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(165, 28, 18), mat);
  return { mesh, uniforms };
}

function createStarfield(): { points: THREE.Points; material: THREE.PointsMaterial } {
  const count = 260;
  const positions = new Float32Array(count * 3);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(0.18 + rand() * 0.82);
    const r = 152;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xe6eefc,
    size: 1.2,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  return { points: new THREE.Points(geo, material), material };
}

export class WorldEngine {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: WorldTextureSet;
  private materials: WorldMaterialLibrary;
  private audio: WorldAudio;
  private characters: CharacterManager;
  private assetPipeline: GltfAssetPipeline;
  private envAssetPipeline: EnvironmentAssetPipeline;
  private characterAssetStatuses: Record<CharacterId, CharacterAssetStatus> =
    createInitialAssetStatusMap();
  private environmentAssetStatuses: Record<EnvironmentAssetSlotId, EnvironmentAssetStatus> =
    createInitialEnvironmentAssetStatusMap();

  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private interiorLights: THREE.PointLight[] = [];
  private streetLights: THREE.PointLight[] = [];
  private skyDome: ReturnType<typeof createSkyDome>;
  private stars: ReturnType<typeof createStarfield>;
  private fog: THREE.Fog;
  private indoorLightBlend = 0;
  private baseEnvIntensity = 1.0;
  private baseExposure = 1.06;
  private baseFogFar = 165;
  private envMapTexture: THREE.Texture | null = null;

  private zones = createNeighborhoodZones();
  private colliders: ReturnType<typeof buildAllThreeBuildings>['colliders'] = [];
  private doors: DoorSceneObject[] = [];
  private openDoorIds = new Set<string>();
  private cameraOccluders: THREE.Object3D[] = [];

  private phase: GamePhase = 'title';
  private timeOfDayHours = TIME_PRESET_HOURS.afternoon;
  private dayNumber = 1;
  private cameraMode: CameraMode = 'third-person';
  private inspectCloseFace = false;
  private inspectOrbitOffset = 0;
  private hudCallback: (snapshot: WorldHudSnapshot) => void;

  // Step 3/4 Gameplay State: relationships, dialogue, activities, cinematic fade, settings, saves
  private relationships: RelationshipMap = createInitialRelationships();
  private activeDialogue: ActiveDialogueState | null = null;
  private activeInteraction: ActivePlayerInteraction | null = null;
  private activeCinematicMoment: ActiveCinematicMoment | null = null;
  private cinematicTimer = 0;
  private settings: PlayerSettings = loadPlayerSettings();
  private hasSavedGame = false;
  private lastSavedAt: string | null = null;
  private toast: ToastNotification | null = null;
  private toastSeq = 0;
  private toastTimer = 0;
  private autosaveAccum = 0;
  private lightingSyncAccum = 0;

  // Player physics, momentum, jumping & orientation state
  private playerX = -1.5;
  private playerY = 0.025;
  private playerZ = 8.6;
  private playerYaw = Math.PI * 0.88;
  private velX = 0;
  private velZ = 0;
  private jumpOffsetY = 0;
  private jumpVelY = 0;
  private playerGestureTimer = 0;
  /** Physical approach -> align -> sit / lean -> rise transition (eliminates teleporting!) */
  private seatTransition:
    | {
        mode: 'entering';
        stage: 'approach' | 'align' | 'lower';
        obj: WorldInteractableDef;
        timer: number;
      }
    | {
        mode: 'exiting';
        fromX: number;
        fromY: number;
        fromZ: number;
        toX: number;
        toY: number;
        toZ: number;
        progress: number;
      }
    | null = null;
  /** Smooth bounded orientation target for furniture/conversation facing (eliminates instant yaw snapping) */
  private desiredFaceYaw: number | null = null;
  private camYaw = Math.PI * 0.88;
  private camPitch = 0.24;
  private currentCamDist = 5.2;
  private footstepAccum = 0;
  private sprintToggled = false;
  // Adaptive mobile thermal guard (only active on real hardware GPUs)
  private slowFrameAccumSec = 0;
  private adaptiveScaleStep = 0;

  // Input state
  private keysHeld = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private isDraggingCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activeLookTouchId: number | null = null;

  // Loop & timing state
  private disposed = false;
  private frameId = 0;
  private lastTimeMs = 0;
  private titleTourTime = 0;
  private hudEmitAccum = 0;
  private lastHudKey = '';

  constructor(
    container: HTMLElement,
    initialPhase: GamePhase,
    onHudUpdate: (snapshot: WorldHudSnapshot) => void,
  ) {
    this.container = container;
    this.phase = initialPhase;
    this.hudCallback = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.audio = new WorldAudio();

    const existingSave = loadGameData();
    if (existingSave) {
      this.hasSavedGame = true;
      this.lastSavedAt = formatSavedTimestamp(existingSave.savedAtIso);
    }

    // Renderer configured per Three.js & Software-WebGL guidelines
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'world-canvas';
    container.appendChild(this.renderer.domElement);

    // Scene, Fog & Procedural RoomEnvironment IBL Reflections
    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog(0xc3d7e6, 48, 165);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMapTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMapTexture;
    pmrem.dispose();

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.12, 260);

    // Sky Dome + Night Starfield
    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome.mesh);
    this.stars = createStarfield();
    this.scene.add(this.stars.points);

    // Primary Sun/Moon Key Light + Cool Sky/Ground Hemisphere Fill + Opposing Atmospheric Bounce Rim
    this.hemiLight = new THREE.HemisphereLight(0x94c7fa, 0x616b52, 0.85);
    this.scene.add(this.hemiLight);

    this.fillLight = new THREE.DirectionalLight(0xc2d8f8, 0.36);
    this.fillLight.position.set(-22, 16, -24);
    this.fillLight.castShadow = false;
    this.scene.add(this.fillLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e3, 2.6);
    this.sunLight.position.set(24, 38, 28);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 110;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.024;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Textures & Materials
    this.textures = createWorldTextures(this.renderer);
    this.materials = createWorldMaterials(this.textures, this.isSoftwareGl);

    // Build Compact Outdoor Neighborhood + EXACTLY THREE Residential Buildings
    const outdoor = buildNeighborhoodEnvironment(this.materials);
    this.scene.add(outdoor.group);
    this.streetLights = outdoor.streetLights;

    const buildings = buildAllThreeBuildings(this.materials);
    this.scene.add(buildings.group);
    this.doors = buildings.doors;
    this.interiorLights = buildings.interiorLights;
    this.cameraOccluders = buildings.cameraOccluders;

    // Step 2, 3 & 4 Premium 3D Character Cast with autonomous daily schedules, doorway awareness & audio cues
    this.characters = new CharacterManager(
      this.renderer,
      this.materials.contactShadow,
      this.isSoftwareGl,
      this.timeOfDayHours,
      (nx, nz) => this.autoOpenDoorForNpc(nx, nz),
      (cue) => this.handleCharacterAudioCue(cue),
    );
    this.scene.add(this.characters.group);
    this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.characters.protagonist.root.rotation.y = this.playerYaw;

    this.colliders = [
      ...outdoor.colliders,
      ...buildings.colliders,
      ...this.characters.getColliders(),
    ];

    this.assetPipeline = new GltfAssetPipeline(this.renderer, this.isSoftwareGl);
    this.envAssetPipeline = new EnvironmentAssetPipeline(this.renderer);
    for (const anchor of [...outdoor.envAnchors, ...buildings.envAnchors]) {
      this.envAssetPipeline.registerAnchor(anchor);
    }

    // Apply saved audio mix levels & graphics quality preset immediately
    this.applyAudioSettings();
    this.applyGraphicsQuality();
    void this.bootstrapManifestAssets();

    // Apply initial afternoon lighting & place initial camera
    this.applyDayNight(this.timeOfDayHours);
    if (this.phase === 'title') {
      this.updateTitleCamera(0);
    } else {
      this.snapGameplayCamera();
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHudSnapshot(true);

    this.renderer.render(this.scene, this.camera);

    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private autoOpenDoorForNpc(nx: number, nz: number): void {
    for (let i = 0; i < this.doors.length; i++) {
      const door = this.doors[i];
      if (door.state.isOpen) continue;
      const dx = nx - door.state.def.centerX;
      const dz = nz - door.state.def.centerZ;
      if (dx * dx + dz * dz < 1.55 * 1.55) {
        door.state.isOpen = true;
        door.state.targetAngle = door.state.def.openAngle;
        this.openDoorIds.add(door.state.def.id);
      }
    }
  }

  private handleCharacterAudioCue(cue: CharacterAudioCueEvent): void {
    if (this.phase !== 'playing') return;
    if (cue.kind === 'greeting' || cue.kind === 'surprise') {
      this.audio.playCharacterVoice(cue.npcId, cue.kind, cue.distance);
    } else if (cue.kind === 'cooking' || cue.kind === 'cleaning' || cue.kind === 'phone') {
      this.audio.playFurnitureAction(cue.kind);
    }
  }

  private showToast(
    title: string,
    detail?: string,
    accent: ToastNotification['accent'] = 'gold',
    duration = 4.2,
  ): void {
    this.toastSeq += 1;
    this.toast = { id: this.toastSeq, title, detail, accent };
    this.toastTimer = duration;
    this.emitHudSnapshot(true);
  }

  private async bootstrapManifestAssets(): Promise<void> {
    const manifest = await this.assetPipeline.loadManifest();
    if (this.disposed) return;

    for (const id of CHARACTER_ASSET_ORDER) {
      const entry = manifest.characters[id];
      if (!entry?.url) continue;
      this.characterAssetStatuses[id] = {
        ...this.characterAssetStatuses[id],
        state: 'loading',
        sourceLabel: entry.url,
        errorMessage: undefined,
      };
      this.emitHudSnapshot(true);

      try {
        const loaded = await this.assetPipeline.loadCharacterFromUrl(id, entry.url);
        if (this.disposed) {
          loaded.dispose();
          return;
        }
        this.applyLoadedCharacterAsset(id, loaded);
      } catch (err) {
        this.characterAssetStatuses[id] = {
          ...this.characterAssetStatuses[id],
          state: 'error',
          sourceLabel: 'Procedural Fallback (Manifest Load Failed)',
          errorMessage: err instanceof Error ? err.message : 'Unable to load GLB asset',
        };
        this.emitHudSnapshot(true);
      }
    }

    const envManifest = await this.envAssetPipeline.loadManifest();
    if (this.disposed) return;

    for (const slotId of ENVIRONMENT_ASSET_ORDER) {
      const url = envManifest.environmentSlots[slotId];
      if (!url) continue;
      this.environmentAssetStatuses[slotId] = {
        ...this.environmentAssetStatuses[slotId],
        state: 'loading',
        sourceLabel: url,
        errorMessage: undefined,
      };
      this.emitHudSnapshot(true);

      try {
        const loaded = await this.envAssetPipeline.loadSlotFromUrl(slotId, url);
        if (this.disposed) {
          loaded.dispose();
          return;
        }
        this.environmentAssetStatuses[slotId] = {
          slotId,
          state: 'loaded_glb',
          sourceLabel: loaded.sourceLabel,
          meshCount: loaded.meshCount,
          triangleEstimate: loaded.triangleEstimate,
        };
        this.emitHudSnapshot(true);
        this.renderer.render(this.scene, this.camera);
      } catch (err) {
        this.environmentAssetStatuses[slotId] = {
          ...this.environmentAssetStatuses[slotId],
          state: 'error',
          sourceLabel: 'Procedural Geometry (Manifest Load Failed)',
          errorMessage: err instanceof Error ? err.message : 'Unable to load environment GLB',
        };
        this.emitHudSnapshot(true);
      }
    }
  }

  private applyLoadedCharacterAsset(
    characterId: CharacterId,
    loaded: Awaited<ReturnType<GltfAssetPipeline['loadCharacterFromFile']>>,
  ): void {
    this.characters.attachGltfCharacterAsset(characterId, loaded);
    const detectedClips: Partial<Record<CanonicalAnimationSlot, string>> = {};
    (Object.keys(loaded.clipMap) as CanonicalAnimationSlot[]).forEach((slot) => {
      const clip = loaded.clipMap[slot];
      if (clip) detectedClips[slot] = clip.name;
    });
    this.characterAssetStatuses[characterId] = {
      characterId,
      state: 'loaded_glb',
      sourceLabel: loaded.sourceLabel,
      meshCount: loaded.meshCount,
      skinnedMeshCount: loaded.skinnedMeshCount,
      boneCount: loaded.boneCount,
      detectedClips,
      detectedMorphCount: loaded.morphTargetCount,
    };
    this.characters.update(0.016, this.camera.position, this.timeOfDayHours, this.zones);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public async importCharacterGlbFile(characterId: CharacterId, file: File): Promise<void> {
    const spec = CHARACTER_ASSET_REQUIREMENTS[characterId];
    this.characterAssetStatuses[characterId] = {
      ...this.characterAssetStatuses[characterId],
      state: 'loading',
      sourceLabel: file.name,
      errorMessage: undefined,
    };
    this.emitHudSnapshot(true);

    try {
      const loaded = await this.assetPipeline.loadCharacterFromFile(characterId, file);
      if (this.disposed) {
        loaded.dispose();
        return;
      }
      this.applyLoadedCharacterAsset(characterId, loaded);
      this.audio.playUiCue('confirm');
      this.showToast(
        `${spec.displayName} 3D Asset Loaded`,
        `${file.name} (${loaded.meshCount} meshes, ${loaded.boneCount} bones, ${Object.keys(loaded.clipMap).length} clips)`,
        'green',
        5.0,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid GLB/glTF file';
      this.characterAssetStatuses[characterId] = {
        ...this.characterAssetStatuses[characterId],
        state: 'error',
        sourceLabel: 'Procedural Fallback (Import Error)',
        errorMessage: msg,
      };
      this.emitHudSnapshot(true);
      this.showToast(`${spec.displayName} Import Failed`, msg, 'neutral', 5.0);
    }
  }

  public resetCharacterAsset(characterId: CharacterId): void {
    this.characters.detachGltfCharacterAsset(characterId);
    this.characterAssetStatuses[characterId] = {
      characterId,
      state: 'procedural_fallback',
      sourceLabel: 'Procedural Fallback (GLB Required)',
      meshCount: 0,
      skinnedMeshCount: 0,
      boneCount: 0,
      detectedClips: {},
      detectedMorphCount: 0,
    };
    this.characters.update(0.016, this.camera.position, this.timeOfDayHours, this.zones);
    this.audio.playUiCue('tap');
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public async importEnvironmentGlbFile(
    slotId: EnvironmentAssetSlotId,
    file: File,
  ): Promise<void> {
    const spec = ENVIRONMENT_ASSET_SPECS[slotId];
    this.environmentAssetStatuses[slotId] = {
      ...this.environmentAssetStatuses[slotId],
      state: 'loading',
      sourceLabel: file.name,
      errorMessage: undefined,
    };
    this.emitHudSnapshot(true);

    try {
      const loaded = await this.envAssetPipeline.loadSlotFromFile(slotId, file);
      if (this.disposed) {
        loaded.dispose();
        return;
      }
      this.environmentAssetStatuses[slotId] = {
        slotId,
        state: 'loaded_glb',
        sourceLabel: loaded.sourceLabel,
        meshCount: loaded.meshCount,
        triangleEstimate: loaded.triangleEstimate,
      };
      this.audio.playUiCue('confirm');
      this.showToast(
        `${spec.displayName} Loaded`,
        `${file.name} (${loaded.meshCount} meshes, ~${loaded.triangleEstimate.toLocaleString()} tris)`,
        'green',
        4.6,
      );
      this.emitHudSnapshot(true);
      this.renderer.render(this.scene, this.camera);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid GLB/glTF file';
      this.environmentAssetStatuses[slotId] = {
        ...this.environmentAssetStatuses[slotId],
        state: 'error',
        sourceLabel: 'Procedural Geometry (Import Error)',
        errorMessage: msg,
      };
      this.emitHudSnapshot(true);
      this.showToast(`${spec.displayName} Import Failed`, msg, 'neutral', 5.0);
    }
  }

  public resetEnvironmentAsset(slotId: EnvironmentAssetSlotId): void {
    this.envAssetPipeline.revertSlot(slotId);
    this.environmentAssetStatuses[slotId] = {
      slotId,
      state: 'procedural_fallback',
      sourceLabel: 'Procedural Geometry (GLB Optional)',
      meshCount: 0,
      triangleEstimate: 0,
    };
    this.audio.playUiCue('tap');
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public setPhase(phase: GamePhase): void {
    const prev = this.phase;
    this.phase = phase;
    this.keysHeld.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.isDraggingCamera = false;

    if (phase === 'playing') {
      this.audio.unlock();
      if (prev === 'title') {
        this.snapGameplayCamera();
      }
    }
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public setTimePreset(preset: TimeOfDayPreset): void {
    this.setTimeOfDayHours(TIME_PRESET_HOURS[preset]);
  }

  public setTimeOfDayHours(hours: number): void {
    const normalized = ((hours % 24) + 24) % 24;
    this.timeOfDayHours = normalized;
    this.applyDayNight(normalized);
    this.characters.snapNpcsToSchedule(normalized);
    this.characters.update(0.016, this.camera.position, this.timeOfDayHours, this.zones);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public toggleCameraMode(): void {
    this.cameraMode =
      this.cameraMode === 'third-person' ? 'close-shoulder' : 'third-person';
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public resetCameraBehindPlayer(): void {
    this.camYaw = this.playerYaw;
    this.camPitch = 0.26;
    this.inspectOrbitOffset = 0;
    this.snapGameplayCamera();
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public toggleSprint(): void {
    this.sprintToggled = !this.sprintToggled;
    this.emitHudSnapshot(true);
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    if (this.activeDialogue || this.activeInteraction || this.characters.getInspectedCharacter()) {
      return;
    }
    const zone = findActiveZone(this.playerX, this.playerZ, this.zones);
    // Keep jumping grounded & outdoors only so Daniel never clips ceilings indoors
    if (zone.isIndoor || this.jumpOffsetY > 0.02) return;
    this.jumpVelY = 3.55;
    this.audio.unlock();
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.emitHudSnapshot(true);
    return muted;
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  private applyAudioSettings(): void {
    this.audio.setMixLevels({
      masterVolume: this.settings.masterVolume,
      musicVolume: this.settings.musicVolume,
      environmentVolume: this.settings.environmentVolume,
      sfxVolume: this.settings.sfxVolume,
      voiceVolume: this.settings.voiceVolume,
    });
  }

  private applyGraphicsQuality(): void {
    const { profile, effectivePixelRatio, effectiveShadowsEnabled } =
      resolveGraphicsProfile(
        this.settings.graphicsQuality,
        this.isSoftwareGl,
        window.devicePixelRatio || 1,
      );
    this.adaptiveScaleStep = 0;
    this.slowFrameAccumSec = 0;
    this.renderer.setPixelRatio(effectivePixelRatio);

    this.renderer.shadowMap.enabled = effectiveShadowsEnabled;
    this.sunLight.castShadow = effectiveShadowsEnabled;
    if (
      effectiveShadowsEnabled &&
      this.sunLight.shadow.mapSize.width !== profile.shadowMapSize
    ) {
      this.sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
      this.sunLight.shadow.needsUpdate = true;
    }

    const d = profile.detailDensity === 'high' ? 44 : 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.updateProjectionMatrix();

    this.materials.windowGlass.envMapIntensity =
      1.65 * profile.envIntensityScale;
    this.materials.mirrorGlass.envMapIntensity =
      1.7 * profile.envIntensityScale;

    this.camera.far = profile.farClip;
    this.camera.updateProjectionMatrix();
    this.fog.far = Math.min(this.baseFogFar, profile.farClip * 0.72);
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
  }

  public updateSettings(partial: Partial<PlayerSettings>): void {
    const prevQuality = this.settings.graphicsQuality;
    this.settings = { ...this.settings, ...partial };
    savePlayerSettings(this.settings);
    this.applyAudioSettings();
    if (partial.graphicsQuality && partial.graphicsQuality !== prevQuality) {
      this.applyGraphicsQuality();
      this.applyDayNight(this.timeOfDayHours);
    }
    this.audio.playUiCue('tap');
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public quickTravel(pointId: string): void {
    const target = QUICK_TRAVEL_POINTS.find((p) => p.id === pointId);
    if (!target) return;
    this.leaveDialogue();
    this.leaveActiveInteraction(true);
    this.seatTransition = null;
    this.desiredFaceYaw = null;
    this.characters.setInspectedCharacter(null);
    this.inspectCloseFace = false;
    this.inspectOrbitOffset = 0;
    this.playerX = target.x;
    this.playerZ = target.z;
    this.playerYaw = target.yaw;
    this.camYaw = target.yaw;
    this.camPitch = 0.25;
    this.velX = 0;
    this.velZ = 0;
    this.jumpOffsetY = 0;
    this.jumpVelY = 0;
    const zone = findActiveZone(this.playerX, this.playerZ, this.zones);
    this.playerY = zone.floorY;
    this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.characters.protagonist.root.rotation.y = this.playerYaw;
    this.snapGameplayCamera();
    this.characters.update(0.016, this.camera.position, this.timeOfDayHours, this.zones);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Moves Daniel right outside the selected character's room (opening doors if needed)
   * or frames them directly for Step 2 inspection preview.
   */
  public inspectCharacter(id: CharacterId | null): void {
    this.leaveDialogue();
    this.characters.setInspectedCharacter(id);
    this.inspectCloseFace = false;
    this.inspectOrbitOffset = 0;
    if (id === null) {
      this.snapGameplayCamera();
    } else {
      const framing = this.characters.getInspectionFraming(id, false);
      if (framing) {
        this.camera.position.copy(framing.cameraPosition);
        this.camera.lookAt(framing.lookTarget);
      }
    }
    this.characters.update(0.016, this.camera.position, this.timeOfDayHours, this.zones);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public toggleInspectCloseFace(): void {
    const id = this.characters.getInspectedCharacter();
    if (!id) return;
    this.inspectCloseFace = !this.inspectCloseFace;
    const framing = this.characters.getInspectionFraming(id, this.inspectCloseFace);
    if (framing) {
      this.camera.position.copy(framing.cameraPosition);
      this.camera.lookAt(framing.lookTarget);
    }
    this.characters.update(0.016, this.camera.position, this.timeOfDayHours, this.zones);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public setInspectPose(pose: CharacterInspectPoseId): void {
    if (!this.characters.getInspectedCharacter()) return;
    this.characters.setInspectPose(pose);
    for (let i = 0; i < 6; i++) {
      this.characters.update(0.04, this.camera.position, this.timeOfDayHours, this.zones);
    }
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public cycleInspectedOutfit(): void {
    const id = this.characters.getInspectedCharacter();
    if (!id) return;
    this.characters.cycleOutfit(id);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Walks/visits right up to an NPC so the player can meet them directly from the Relationships panel.
   */
  public visitNpc(npcId: NpcId): void {
    this.leaveDialogue();
    this.leaveActiveInteraction(true);
    this.characters.setInspectedCharacter(null);

    const rig = this.characters.getRig(npcId);
    const nx = rig.root.position.x;
    const nz = rig.root.position.z;
    const nyaw = rig.root.rotation.y;

    // Auto-open building front/bedroom doors if NPC is inside so Daniel enters cleanly
    const npcZone = findActiveZone(nx, nz, this.zones);
    if (npcZone.buildingId === 'house2') {
      this.setDoorOpenState('b2-front', true);
      if (nz < -6.8) this.setDoorOpenState('b2-bedroom-door', true);
    } else if (npcZone.buildingId === 'house3') {
      this.setDoorOpenState('b3-front', true);
      if (nz > 21.2) {
        this.setDoorOpenState(nx < 0 ? 'b3-bedA-door' : 'b3-bedB-door', true);
      }
    }

    // Place Daniel 1.45m in front of the NPC, validated against walls/furniture
    const candidateAngles = [nyaw, nyaw + 0.55, nyaw - 0.55, nyaw + Math.PI, 0, Math.PI / 2, -Math.PI / 2];
    let placedX = nx;
    let placedZ = nz + 1.35;
    for (const ang of candidateAngles) {
      const tx = nx + Math.sin(ang) * 1.45;
      const tz = nz + Math.cos(ang) * 1.45;
      const res = resolveCircleCollisions({
        x: tx,
        z: tz,
        radius: 0.34,
        colliders: this.colliders,
        openDoorIds: this.openDoorIds,
      });
      const dToNpc = Math.hypot(res.x - nx, res.z - nz);
      if (!res.collided && dToNpc >= 0.9 && dToNpc <= 2.2) {
        placedX = res.x;
        placedZ = res.z;
        break;
      }
    }

    this.playerX = placedX;
    this.playerZ = placedZ;
    this.playerYaw = Math.atan2(nx - placedX, nz - placedZ);
    this.camYaw = this.playerYaw;
    this.camPitch = 0.22;
    this.velX = 0;
    this.velZ = 0;
    const zInfo = findActiveZone(this.playerX, this.playerZ, this.zones);
    this.playerY = zInfo.floorY;
    this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.characters.protagonist.root.rotation.y = this.playerYaw;
    this.snapGameplayCamera();
    this.characters.update(0.016, this.camera.position, this.timeOfDayHours, this.zones);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  private setDoorOpenState(doorId: string, open: boolean): void {
    const door = this.doors.find((d) => d.state.def.id === doorId);
    if (!door) return;
    door.state.isOpen = open;
    door.state.targetAngle = open ? door.state.def.openAngle : door.state.def.closedAngle;
    door.state.currentAngle = door.state.targetAngle;
    door.pivotGroup.rotation.y = door.state.currentAngle;
    if (open) {
      this.openDoorIds.add(doorId);
    } else {
      this.openDoorIds.delete(doorId);
    }
  }

  // =========================================================================
  // UNIVERSAL INTERACTION, DIALOGUE & ACTIVITY EXECUTION
  // =========================================================================

  private computeContextualPrompt(): ContextualPrompt | null {
    if (this.activeDialogue || this.characters.getInspectedCharacter()) return null;

    if (this.activeInteraction) {
      if (this.activeInteraction.kind === 'sitting') {
        return {
          id: 'leave-seat',
          kind: 'seat',
          verb: 'Stand Up',
          label: `from ${this.activeInteraction.label}`,
        };
      }
      if (this.activeInteraction.kind === 'companion_walk') {
        return {
          id: 'finish-walk',
          kind: 'character',
          verb: 'Finish Walk',
          label: this.activeInteraction.label,
          npcId: this.activeInteraction.npcId,
        };
      }
      return {
        id: 'leave-activity',
        kind: 'object',
        verb: 'Leave',
        label: this.activeInteraction.label,
      };
    }

    // 1. Prioritize nearby talkable character
    const nearNpc = this.characters.findNearestTalkableNpc(this.playerX, this.playerZ, 2.75);
    if (nearNpc) {
      const profile = CHARACTER_PROFILES[nearNpc.npcId];
      const rel = this.relationships[nearNpc.npcId];
      const stage = getRelationshipStageInfo(nearNpc.npcId, rel.level);
      return {
        id: `talk-${nearNpc.npcId}`,
        kind: 'character',
        verb: 'Talk to',
        label: profile.fullName,
        subtitle: `Lv ${rel.level} ${stage.title} · ${nearNpc.routineLabel}`,
        npcId: nearNpc.npcId,
      };
    }

    // 2. Nearby openable door
    const nearDoor = this.findNearestDoor();
    if (nearDoor) {
      return {
        id: `door-${nearDoor.state.def.id}`,
        kind: 'door',
        verb: nearDoor.state.isOpen ? 'Close' : 'Open',
        label: nearDoor.state.def.label,
        doorId: nearDoor.state.def.id,
      };
    }

    // 3. Nearby interactive furniture or neighborhood object
    const nearObj = findNearestInteractable(this.playerX, this.playerZ);
    if (nearObj) {
      return {
        id: `obj-${nearObj.id}`,
        kind: nearObj.kind,
        verb: nearObj.verb,
        label: nearObj.label,
        subtitle: nearObj.roomLabel,
        objectId: nearObj.id,
      };
    }

    return null;
  }

  public triggerPrimaryInteraction(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.activeDialogue) return false;

    if (this.activeInteraction) {
      this.leaveActiveInteraction(false);
      return true;
    }

    const prompt = this.computeContextualPrompt();
    if (!prompt) return false;

    if (prompt.kind === 'character' && prompt.npcId) {
      this.startConversation(prompt.npcId);
      return true;
    }

    if (prompt.kind === 'door') {
      return this.interactNearestDoor();
    }

    if (prompt.objectId) {
      const obj = WORLD_INTERACTABLES.find((o) => o.id === prompt.objectId);
      if (obj) {
        this.executeObjectInteraction(obj);
        return true;
      }
    }

    return false;
  }

  private executeObjectInteraction(obj: WorldInteractableDef): void {
    this.audio.unlock();
    this.velX = 0;
    this.velZ = 0;
    this.jumpOffsetY = 0;
    this.jumpVelY = 0;
    this.desiredFaceYaw = null;

    if (obj.actionType === 'sit' || obj.actionType === 'watch_tv') {
      // Physical multi-step sitting choreography: approach seat -> align orientation -> bend knees & lower
      this.seatTransition = {
        mode: 'entering',
        stage: 'approach',
        obj,
        timer: 0,
      };
      this.characters.protagonist.setExpression('calm');
      this.activeInteraction = {
        kind: 'sitting',
        label: obj.label,
        subtitle: obj.actionType === 'watch_tv' ? 'Watching television' : 'Seated comfortably',
        objectId: obj.id,
        exitX: obj.exitX,
        exitZ: obj.exitZ,
      };
      if (obj.actionType === 'watch_tv') {
        this.advanceWorldClock(0.35);
        this.showToast('Watching Television', obj.inspectText, 'neutral');
      }
      this.audio.playFurnitureAction('seat');
    } else if (obj.actionType === 'rest_bed') {
      this.advanceWorldClock(2.0);
      this.characters.snapNpcsToSchedule(this.timeOfDayHours);
      this.showToast('Rested at 12 Alder Lane', obj.inspectText, 'gold');
      this.audio.playFurnitureAction('soft');
      this.maybeAutosave();
    } else {
      // Coffee, gardening, kitchen prep, mailbox, study desk — smoothly turn toward target & gesture
      this.desiredFaceYaw = obj.actorYaw;
      this.characters.protagonist.setGesture('open_explain');
      this.playerGestureTimer = 1.8;
      if (
        obj.actionType === 'brew_coffee' ||
        obj.actionType === 'tend_garden' ||
        obj.actionType === 'prep_kitchen'
      ) {
        this.advanceWorldClock(0.25);
      }
      const soundKind =
        obj.actionType === 'brew_coffee' || obj.actionType === 'prep_kitchen'
          ? 'ceramic'
          : obj.actionType === 'tend_garden'
            ? 'garden'
            : 'soft';
      this.audio.playFurnitureAction(soundKind);
      this.showToast(obj.label, obj.inspectText, 'gold');
    }

    this.characters.update(0.03, this.camera.position, this.timeOfDayHours, this.zones);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public startConversation(npcId: NpcId): void {
    this.audio.unlock();
    this.leaveActiveInteraction(true);
    this.seatTransition = null;
    this.characters.setInspectedCharacter(null);
    this.velX = 0;
    this.velZ = 0;

    const npcRig = this.characters.getRig(npcId);
    const zone = findActiveZone(
      npcRig.root.position.x,
      npcRig.root.position.z,
      this.zones,
    );
    const dayNight = evaluateDayNight(this.timeOfDayHours);

    // Maintain natural adult social personal space (1.28m minimum so bodies never intersect)
    const sepX = this.playerX - npcRig.root.position.x;
    const sepZ = this.playerZ - npcRig.root.position.z;
    const sepDist = Math.hypot(sepX, sepZ);
    if (sepDist < 1.24) {
      const nx = sepDist > 0.04 ? sepX / sepDist : Math.sin(npcRig.root.rotation.y);
      const nz = sepDist > 0.04 ? sepZ / sepDist : Math.cos(npcRig.root.rotation.y);
      const spaced = resolveCircleCollisions({
        x: npcRig.root.position.x + nx * 1.32,
        z: npcRig.root.position.z + nz * 1.32,
        radius: 0.32,
        colliders: this.colliders,
        openDoorIds: this.openDoorIds,
      });
      this.playerX = spaced.x;
      this.playerZ = spaced.z;
      this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
    }

    // Smoothly turn Daniel toward the NPC rather than instant 180-degree snap
    this.desiredFaceYaw = Math.atan2(
      npcRig.root.position.x - this.playerX,
      npcRig.root.position.z - this.playerZ,
    );
    this.characters.protagonist.setPosture('standing');
    this.characters.protagonist.setLocomotion(0, 0, 0);

    const session = startDialogueSession({
      npcId,
      relationship: this.relationships[npcId],
      timePreset: dayNight.preset,
      buildingId: zone.buildingId,
      currentHour: this.timeOfDayHours,
    });

    this.activeDialogue = session;
    this.characters.setDialogueNpc(npcId, session.npcExpression, 'open_explain', 3.4);
    this.audio.playCharacterVoice(npcId, 'greeting', 1.25);
    this.audio.speakDialogueLine(npcId, session.npcLine);

    // Frame live 3D conversation camera cleanly immediately
    const framing = this.characters.getDialogueFraming(npcId);
    if (framing) {
      this.applyClampedDialogueCamera(framing.cameraPosition, framing.lookTarget, 1.0);
    }

    for (let i = 0; i < 4; i++) {
      this.characters.update(0.03, this.camera.position, this.timeOfDayHours, this.zones);
    }
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public selectDialogueChoice(choiceId: string): void {
    if (!this.activeDialogue) return;
    const npcId = this.activeDialogue.npcId;
    const npcRig = this.characters.getRig(npcId);
    const zone = findActiveZone(
      npcRig.root.position.x,
      npcRig.root.position.z,
      this.zones,
    );
    const dayNight = evaluateDayNight(this.timeOfDayHours);

    const outcome = resolveDialogueChoice({
      session: this.activeDialogue,
      choiceId,
      relationship: this.relationships[npcId],
      timePreset: dayNight.preset,
      buildingId: zone.buildingId,
      currentHour: this.timeOfDayHours,
    });
    if (!outcome) return;

    this.relationships = {
      ...this.relationships,
      [npcId]: outcome.relationshipResult.record,
    };
    this.activeDialogue = outcome.nextDialogue;
    this.characters.pulseDialogueReaction(
      outcome.chosenChoice.npcExpression,
      outcome.chosenChoice.npcGesture,
      3.8,
    );

    const voiceTone =
      outcome.chosenChoice.pointsDelta >= 10
        ? 'warm_reaction'
        : outcome.chosenChoice.pointsDelta < 0
          ? 'frustration'
          : 'conversation';
    this.audio.playCharacterVoice(npcId, voiceTone, 1.2);
    this.audio.speakDialogueLine(npcId, outcome.chosenChoice.npcResponse);

    if (outcome.relationshipResult.leveledUp) {
      const profile = CHARACTER_PROFILES[npcId];
      const stage = getRelationshipStageInfo(npcId, outcome.relationshipResult.newLevel);
      this.audio.playUiCue('milestone');
      this.showToast(
        `${profile.shortName} · Level ${stage.level}: ${stage.title}`,
        stage.subtitle,
        'green',
        5.5,
      );
    } else {
      this.audio.playUiCue('confirm');
    }

    this.advanceWorldClock(0.12);
    this.maybeAutosave();

    for (let i = 0; i < 4; i++) {
      this.characters.update(0.03, this.camera.position, this.timeOfDayHours, this.zones);
    }
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public performRomanticAction(npcId: NpcId, actionId: RomanticInteractionId): void {
    if (!this.activeDialogue || this.activeDialogue.npcId !== npcId) return;
    this.audio.unlock();
    const def = SOCIAL_ACTIVITIES[actionId];
    const npcRig = this.characters.getRig(npcId);
    const zone = findActiveZone(
      npcRig.root.position.x,
      npcRig.root.position.z,
      this.zones,
    );
    const dayNight = evaluateDayNight(this.timeOfDayHours);

    const outcome = resolveRomanticDialogueAction({
      session: this.activeDialogue,
      actionId,
      actionLabel: def?.label ?? actionId,
      relationship: this.relationships[npcId],
      timePreset: dayNight.preset,
      buildingId: zone.buildingId,
      currentHour: this.timeOfDayHours,
    });

    this.relationships = {
      ...this.relationships,
      [npcId]: outcome.relationshipResult.record,
    };
    this.activeDialogue = outcome.nextDialogue;
    const ev = outcome.evaluation;
    const profile = CHARACTER_PROFILES[npcId];

    // Play character-specific emotional voice reaction + spoken delivery
    this.audio.playCharacterVoice(npcId, ev.voiceEvent, ev.accepted ? 0.65 : 1.25);
    this.audio.speakDialogueLine(npcId, ev.npcReply);

    if (ev.accepted) {
      this.audio.triggerRomanticAmbience();
      const separation =
        ev.npcGesture === 'kiss'
          ? 0.48
          : ev.npcGesture === 'hug'
            ? 0.54
            : ev.npcGesture === 'cuddle'
              ? 0.62
              : ev.npcGesture === 'hold_hands'
                ? 0.78
                : 1.1;
      this.characters.playPairedRomanticPose(
        npcId,
        ev.playerGesture,
        ev.npcGesture,
        ev.npcExpression,
        separation,
        3.6,
      );
      this.playerX = this.characters.protagonist.root.position.x;
      this.playerZ = this.characters.protagonist.root.position.z;
      this.playerYaw = this.characters.protagonist.root.rotation.y;

      if (ev.triggersCinematicEvening) {
        // Tasteful, non-graphic warm fade transition for an unhurried adult private evening
        this.activeDialogue = null;
        this.characters.setDialogueNpc(null);
        this.activeCinematicMoment = {
          npcId,
          title: `A Quiet Night with ${profile.shortName}`,
          subtitle:
            'Porch lights dim along Alder Lane as the two of you share an unhurried, deeply affectionate evening together.',
          progress: 0,
        };
        this.cinematicTimer = 4.4;
        this.advanceWorldClock(5.5);
        this.characters.snapNpcsToSchedule(this.timeOfDayHours);
        this.audio.playUiCue('milestone');
        this.showToast(
          `Private Evening with ${profile.shortName}`,
          'Your bond deepened with quiet warmth and mutual trust.',
          'green',
          5.2,
        );
      } else if (outcome.relationshipResult.leveledUp) {
        const stage = getRelationshipStageInfo(npcId, outcome.relationshipResult.newLevel);
        this.audio.playUiCue('milestone');
        this.showToast(
          `${profile.shortName} · Level ${stage.level}: ${stage.title}`,
          stage.subtitle,
          'green',
          5.5,
        );
      } else {
        this.audio.playUiCue('confirm');
      }
      this.advanceWorldClock(def ? def.durationHours : 0.25);
    } else {
      // Respectful boundary response — gentle facial & voice feedback without advancing intimacy
      this.characters.pulseDialogueReaction(ev.npcExpression, ev.npcGesture, 3.0);
      this.audio.playUiCue('tap');
    }

    this.maybeAutosave();
    for (let i = 0; i < 4; i++) {
      this.characters.update(0.03, this.camera.position, this.timeOfDayHours, this.zones);
    }
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public leaveDialogue(): void {
    if (!this.activeDialogue) return;
    this.activeDialogue = null;
    this.characters.clearPairedRomanticPose();
    this.characters.setDialogueNpc(null);
    this.snapGameplayCamera();
    this.characters.update(0.016, this.camera.position, this.timeOfDayHours, this.zones);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public startSocialActivity(npcId: NpcId, activityId: SocialActivityId): void {
    const def = SOCIAL_ACTIVITIES[activityId];
    if (!def) return;

    this.activeDialogue = null;
    this.seatTransition = null;
    this.desiredFaceYaw = null;
    this.characters.setDialogueNpc(null);

    const profile = CHARACTER_PROFILES[npcId];
    const npcRig = this.characters.getRig(npcId);

    if (activityId === 'neighborhood_walk') {
      // Launch interactive live companion walk along Alder Lane sidewalk!
      this.playerX = -1.5;
      this.playerZ = 5.0;
      this.playerY = 0.08;
      this.playerYaw = Math.PI * 0.5;
      this.camYaw = this.playerYaw;
      this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.characters.protagonist.root.rotation.y = this.playerYaw;

      npcRig.root.position.set(-1.5, 0.08, 4.15);
      npcRig.root.rotation.y = this.playerYaw;
      this.characters.setCompanionNpc(npcId);

      this.activeInteraction = {
        kind: 'companion_walk',
        label: `Walk with ${profile.shortName}`,
        subtitle: 'Walk along Alder Lane together — press Finish Walk when ready',
        npcId,
        activityId,
        exitX: this.playerX,
        exitZ: this.playerZ,
      };
      this.snapGameplayCamera();
      this.showToast(
        `Walking with ${profile.shortName}`,
        'Stroll together along Alder Lane, then select Finish Walk to complete.',
        'gold',
      );
      this.characters.update(0.016, this.camera.position, this.timeOfDayHours, this.zones);
      this.emitHudSnapshot(true);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Position both characters cleanly at the appropriate real 3D activity scene
    if (activityId === 'visit_home') {
      // Host her in Daniel's Living Room at 12 Alder Lane (sitting together on sofa / nearby)
      this.setDoorOpenState('b1-front', true);
      this.playerX = -15.12;
      this.playerY = 0.24;
      this.playerZ = -2.85;
      this.playerYaw = -Math.PI / 2;
      this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.characters.protagonist.root.rotation.y = this.playerYaw;
      this.characters.protagonist.setPosture('sitting');
      this.characters.setNpcActivityOverride(npcId, {
        x: -15.12,
        y: 0.24,
        z: -3.75,
        yaw: -Math.PI / 2 + 0.28,
        posture: 'sitting',
        expression: 'warm_smile',
        gesture: 'open_explain',
        talking: true,
      });
      this.activeInteraction = {
        kind: 'activity',
        label: `Hosting ${profile.shortName} at 12 Alder`,
        subtitle: def.shortDescription,
        npcId,
        activityId,
        exitX: -14.0,
        exitZ: -3.3,
      };
    } else if (activityId === 'sit_together' || activityId === 'watch_tv' || activityId === 'evening_talk') {
      const targetSeat =
        npcId === 'neighbor'
          ? WORLD_INTERACTABLES.find((w) => w.id === 'b2-sofa')!
          : WORLD_INTERACTABLES.find((w) => w.id === 'b3-sofa')!;
      this.playerX = targetSeat.actorX;
      this.playerY = targetSeat.actorY;
      this.playerZ = targetSeat.actorZ;
      this.playerYaw = targetSeat.actorYaw;
      this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.characters.protagonist.root.rotation.y = this.playerYaw;
      this.characters.protagonist.setPosture('sitting');

      const partnerZ = npcId === 'neighbor' ? -3.75 : 18.25;
      this.characters.setNpcActivityOverride(npcId, {
        x: targetSeat.actorX,
        y: targetSeat.actorY,
        z: partnerZ,
        yaw: targetSeat.actorYaw + (npcId === 'neighbor' ? -0.25 : 0.25),
        posture: 'sitting',
        expression: 'warm_smile',
        gesture: activityId === 'evening_talk' ? 'open_explain' : 'none',
        talking: activityId === 'evening_talk',
      });
      this.activeInteraction = {
        kind: 'activity',
        label: `${def.label} with ${profile.shortName}`,
        subtitle: def.shortDescription,
        npcId,
        activityId,
        exitX: targetSeat.exitX,
        exitZ: targetSeat.exitZ,
      };
    } else {
      // Coffee/Tea, Gardening, Household Help, Shared Meal — stand side-by-side in lively conversation
      this.playerYaw = Math.atan2(
        npcRig.root.position.x - this.playerX,
        npcRig.root.position.z - this.playerZ,
      );
      this.characters.protagonist.root.rotation.y = this.playerYaw;
      this.characters.protagonist.setGesture('open_explain');
      this.playerGestureTimer = 3.0;
      this.characters.setNpcActivityOverride(npcId, {
        x: npcRig.root.position.x,
        y: npcRig.root.position.y,
        z: npcRig.root.position.z,
        yaw: Math.atan2(this.playerX - npcRig.root.position.x, this.playerZ - npcRig.root.position.z),
        posture: 'standing',
        expression: 'warm_smile',
        gesture: 'open_explain',
        talking: true,
      });
      this.activeInteraction = {
        kind: 'activity',
        label: `${def.label} with ${profile.shortName}`,
        subtitle: def.shortDescription,
        npcId,
        activityId,
        exitX: this.playerX,
        exitZ: this.playerZ,
      };
    }

    // Apply real activity progression, clock advance, memory, and notification
    this.completeActivityReward(npcId, activityId);
    this.snapGameplayCamera();
    for (let i = 0; i < 6; i++) {
      this.characters.update(0.04, this.camera.position, this.timeOfDayHours, this.zones);
    }
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  private completeActivityReward(npcId: NpcId, activityId: SocialActivityId): void {
    const def = SOCIAL_ACTIVITIES[activityId];
    const profile = CHARACTER_PROFILES[npcId];
    const outcome = getActivityOutcomeSummary(profile.shortName, activityId);

    this.advanceWorldClock(def.durationHours);
    const res = applyRelationshipDelta(this.relationships[npcId], {
      pointsDelta: def.pointsReward,
      trustDelta: def.trustReward,
      respectDelta: def.respectReward,
      memoryNote: outcome.memory,
      completedActivity: true,
      currentHour: this.timeOfDayHours,
    });

    this.relationships = {
      ...this.relationships,
      [npcId]: res.record,
    };

    if (res.leveledUp) {
      const stage = getRelationshipStageInfo(npcId, res.newLevel);
      this.audio.playUiCue('milestone');
      this.showToast(
        `${profile.shortName} · Level ${stage.level}: ${stage.title}`,
        `${outcome.title} — ${stage.subtitle}`,
        'green',
        5.5,
      );
    } else {
      this.audio.playUiCue('confirm');
      this.showToast(outcome.title, outcome.detail, 'gold', 4.6);
    }

    this.maybeAutosave();
  }

  public leaveActiveInteraction(silent = false): void {
    if (!this.activeInteraction) return;
    const prev = this.activeInteraction;
    this.activeInteraction = null;

    if (prev.kind === 'companion_walk' && prev.npcId && prev.activityId) {
      this.characters.setCompanionNpc(null);
      if (!silent) {
        this.completeActivityReward(prev.npcId, prev.activityId);
      }
    }

    if (prev.kind === 'sitting' || prev.kind === 'activity') {
      const zInfo = findActiveZone(prev.exitX, prev.exitZ, this.zones);
      this.characters.protagonist.setPosture('standing');
      this.characters.protagonist.setGesture('none');
      this.characters.clearAllActivityOverrides();

      if (silent || prev.kind === 'activity' || this.characters.protagonist.getSitBlend() < 0.15) {
        // Immediate clean exit for silent transitions (save/load/quick-travel) or before seated
        this.seatTransition = null;
        if (silent || prev.kind === 'activity') {
          this.playerX = prev.exitX;
          this.playerZ = prev.exitZ;
          this.playerY = zInfo.floorY;
          this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
        }
      } else {
        // Physical stand-up sequence: forward weight shift -> push upward -> step forward smoothly
        this.seatTransition = {
          mode: 'exiting',
          fromX: this.playerX,
          fromY: this.playerY,
          fromZ: this.playerZ,
          toX: prev.exitX,
          toY: zInfo.floorY,
          toZ: prev.exitZ,
          progress: 0,
        };
      }

      if (!silent) {
        this.audio.playFurnitureAction('stand');
      }
    }

    this.characters.update(0.03, this.camera.position, this.timeOfDayHours, this.zones);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  private advanceWorldClock(deltaHours: number): void {
    const raw = this.timeOfDayHours + deltaHours;
    if (raw >= 24) {
      this.dayNumber += Math.floor(raw / 24);
    }
    this.timeOfDayHours = ((raw % 24) + 24) % 24;
    this.applyDayNight(this.timeOfDayHours);
  }

  // =========================================================================
  // SAVE / LOAD / AUTOSAVE SYSTEM
  // =========================================================================

  public saveGame(isAutosave = false): boolean {
    const data: GameSaveData = {
      version: 1,
      savedAtIso: new Date().toISOString(),
      isAutosave,
      timeOfDayHours: this.timeOfDayHours,
      dayNumber: this.dayNumber,
      player: {
        x: this.playerX,
        y: this.playerY,
        z: this.playerZ,
        yaw: this.playerYaw,
        camYaw: this.camYaw,
        camPitch: this.camPitch,
        cameraMode: this.cameraMode,
      },
      openDoorIds: Array.from(this.openDoorIds),
      relationships: this.relationships,
      characterOutfits: this.characters.getOutfitSnapshot(),
      settings: this.settings,
    };

    const ok = saveGameData(data);
    if (ok) {
      this.hasSavedGame = true;
      this.lastSavedAt = formatSavedTimestamp(data.savedAtIso);
      if (!isAutosave) {
        this.audio.playUiCue('confirm');
        this.showToast('Game Saved', `Saved at ${this.lastSavedAt} · Day ${this.dayNumber}`, 'green', 3.4);
      }
      this.emitHudSnapshot(true);
    }
    return ok;
  }

  private maybeAutosave(): void {
    if (!this.settings.autosaveEnabled) return;
    this.saveGame(true);
  }

  public loadSavedGame(): boolean {
    const data = loadGameData();
    if (!data) return false;

    this.leaveDialogue();
    this.leaveActiveInteraction(true);
    this.seatTransition = null;
    this.desiredFaceYaw = null;
    this.characters.setInspectedCharacter(null);

    this.timeOfDayHours = data.timeOfDayHours;
    this.dayNumber = data.dayNumber;
    this.playerX = data.player.x;
    this.playerY = data.player.y;
    this.playerZ = data.player.z;
    this.playerYaw = data.player.yaw;
    this.camYaw = data.player.camYaw;
    this.camPitch = data.player.camPitch;
    this.cameraMode = data.player.cameraMode;
    this.velX = 0;
    this.velZ = 0;
    this.jumpOffsetY = 0;
    this.jumpVelY = 0;

    // Restore open doors
    this.openDoorIds.clear();
    const savedDoors = new Set(data.openDoorIds);
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const open = savedDoors.has(d.state.def.id);
      this.setDoorOpenState(d.state.def.id, open);
    }

    this.relationships = data.relationships;
    this.settings = data.settings;
    this.applyAudioSettings();
    this.applyGraphicsQuality();
    this.characters.applyOutfitSnapshot(data.characterOutfits);

    this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.characters.protagonist.root.rotation.y = this.playerYaw;
    this.applyDayNight(this.timeOfDayHours);
    this.characters.snapNpcsToSchedule(this.timeOfDayHours);
    this.snapGameplayCamera();

    this.hasSavedGame = true;
    this.lastSavedAt = formatSavedTimestamp(data.savedAtIso);
    this.audio.playUiCue('confirm');
    this.showToast('Progress Restored', `Day ${this.dayNumber} loaded cleanly`, 'green', 3.4);
    this.characters.update(0.016, this.camera.position, this.timeOfDayHours, this.zones);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
    return true;
  }

  public startFreshGame(): void {
    clearGameSave();
    this.hasSavedGame = false;
    this.lastSavedAt = null;
    this.relationships = createInitialRelationships();
    this.dayNumber = 1;
    this.timeOfDayHours = TIME_PRESET_HOURS.afternoon;
    this.openDoorIds.clear();
    for (let i = 0; i < this.doors.length; i++) {
      this.setDoorOpenState(this.doors[i].state.def.id, false);
    }
    this.quickTravel('street');
    this.applyDayNight(this.timeOfDayHours);
    this.characters.snapNpcsToSchedule(this.timeOfDayHours);
    this.emitHudSnapshot(true);
    this.renderer.render(this.scene, this.camera);
  }

  public resetToStreet(): void {
    this.quickTravel('street');
  }

  public interactNearestDoor(): boolean {
    const nearest = this.findNearestDoor();
    if (!nearest) return false;

    this.audio.unlock();
    nearest.state.isOpen = !nearest.state.isOpen;
    nearest.state.targetAngle = nearest.state.isOpen
      ? nearest.state.def.openAngle
      : nearest.state.def.closedAngle;

    if (nearest.state.isOpen) {
      this.openDoorIds.add(nearest.state.def.id);
    } else {
      this.openDoorIds.delete(nearest.state.def.id);
    }

    // Play Daniel's brief door-opening reach gesture
    this.characters.protagonist.setGesture('subtle_wave');
    this.playerGestureTimer = 0.7;

    this.audio.playDoorToggle(nearest.state.isOpen);
    this.emitHudSnapshot(true);
    return true;
  }

  private findNearestDoor(): DoorSceneObject | null {
    let best: DoorSceneObject | null = null;
    let bestDistSq = 2.4 * 2.4;
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const dx = this.playerX - d.state.def.centerX;
      const dz = this.playerZ - d.state.def.centerZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = d;
      }
    }
    return best;
  }

  private applyDayNight(hours: number): void {
    const state = evaluateDayNight(hours);
    const { profile: gfx } = resolveGraphicsProfile(
      this.settings.graphicsQuality,
      this.isSoftwareGl,
      window.devicePixelRatio || 1,
    );

    this.sunLight.position.set(
      state.sunPosition.x,
      state.sunPosition.y,
      state.sunPosition.z,
    );
    this.sunLight.color.setRGB(state.sunColor.r, state.sunColor.g, state.sunColor.b);
    this.sunLight.intensity = state.sunIntensity;

    // Opposing cool/warm atmospheric bounce light for three-point sculptural depth
    this.fillLight.position.set(
      -state.sunPosition.x * 0.65,
      Math.max(12, state.sunPosition.y * 0.55),
      -state.sunPosition.z * 0.65,
    );
    this.fillLight.color.setRGB(
      state.hemiSkyColor.r * 0.95,
      state.hemiSkyColor.g * 0.98,
      Math.min(1, state.hemiSkyColor.b * 1.05),
    );
    this.fillLight.intensity =
      state.preset === 'night'
        ? 0.22
        : state.preset === 'sunset'
          ? 0.34
          : 0.42;

    this.hemiLight.color.setRGB(
      state.hemiSkyColor.r,
      state.hemiSkyColor.g,
      state.hemiSkyColor.b,
    );
    this.hemiLight.groundColor.setRGB(
      state.hemiGroundColor.r,
      state.hemiGroundColor.g,
      state.hemiGroundColor.b,
    );
    this.hemiLight.intensity = state.hemiIntensity;

    _skyTop.setRGB(state.skyTopColor.r, state.skyTopColor.g, state.skyTopColor.b);
    _skyHorizon.setRGB(
      state.skyHorizonColor.r,
      state.skyHorizonColor.g,
      state.skyHorizonColor.b,
    );
    this.skyDome.uniforms.topColor.value.copy(_skyTop);
    this.skyDome.uniforms.horizonColor.value.copy(_skyHorizon);
    this.skyDome.uniforms.sunDir.value
      .set(state.sunPosition.x, state.sunPosition.y, state.sunPosition.z)
      .normalize();
    this.skyDome.uniforms.sunGlow.value = state.preset === 'night' ? 0.14 : 1.0;
    this.skyDome.uniforms.cloudOpacity.value =
      state.preset === 'night' ? 0.08 : state.preset === 'sunset' ? 0.42 : 0.32;

    this.fog.color.setRGB(state.fogColor.r, state.fogColor.g, state.fogColor.b);
    this.fog.near = state.fogNear;
    this.baseFogFar = state.fogFar;
    this.fog.far = Math.min(state.fogFar, gfx.farClip * 0.72);
    this.baseExposure = state.exposure;

    const envTarget =
      (state.preset === 'night'
        ? 0.22
        : state.preset === 'sunset'
          ? 0.62
          : state.preset === 'morning'
            ? 0.9
            : 0.98) * gfx.envIntensityScale;
    this.baseEnvIntensity = envTarget;
    this.applyIndoorLightingAdaptation();

    this.stars.material.opacity = state.starOpacity;

    const intStrength = 0.78 + state.interiorLightFactor * 2.85;
    for (let i = 0; i < this.interiorLights.length; i++) {
      this.interiorLights[i].intensity = intStrength;
    }
    this.materials.interiorLampGlow.emissiveIntensity =
      0.34 + state.interiorLightFactor * 1.8;
    this.materials.exteriorLampGlow.emissiveIntensity =
      0.1 + state.exteriorLampFactor * 2.15;
    this.materials.streetLampGlow.emissiveIntensity =
      state.exteriorLampFactor * 2.6;

    const streetIntensity = state.exteriorLampFactor * 4.4;
    for (let i = 0; i < this.streetLights.length; i++) {
      this.streetLights[i].intensity = streetIntensity;
    }

    const zone = findActiveZone(this.playerX, this.playerZ, this.zones);
    this.audio.updateAmbience(0, zone.isIndoor, state.preset);
  }

  private applyIndoorLightingAdaptation(): void {
    // Subtly ground indoor reflections & lift cozy interior exposure slightly
    const envScale = 1 - this.indoorLightBlend * 0.28;
    this.scene.environmentIntensity = this.baseEnvIntensity * envScale;
    this.renderer.toneMappingExposure =
      this.baseExposure + this.indoorLightBlend * 0.05;
  }

  private updateTitleCamera(dt: number): void {
    this.titleTourTime += dt * 0.14;
    const sway = Math.sin(this.titleTourTime) * 4.5;
    const cx = -18.5 + sway;
    const cz = 17.5 + Math.cos(this.titleTourTime * 0.8) * 2.5;
    const cy = 8.4 + Math.sin(this.titleTourTime * 1.1) * 0.45;

    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(1.5, 2.1, 1.0);
  }

  private snapGameplayCamera(): void {
    const zone = findActiveZone(this.playerX, this.playerZ, this.zones);
    const distScale = this.settings.cameraDistanceScale;
    const baseDist = zone.isIndoor
      ? 2.05
      : this.cameraMode === 'close-shoulder'
        ? 2.35
        : 5.2;
    this.currentCamDist = baseDist * (zone.isIndoor ? Math.min(1.08, distScale) : distScale);
    this.updateGameplayCamera(1.0, zone.isIndoor);
  }

  private applyClampedDialogueCamera(
    desiredPos: THREE.Vector3,
    lookTarget: THREE.Vector3,
    lerpAlpha: number,
  ): void {
    _camAnchor.copy(desiredPos);
    _camRayDir.subVectors(_camAnchor, lookTarget);
    const desiredLen = _camRayDir.length();
    if (desiredLen > 0.1) {
      _camRayDir.divideScalar(desiredLen);
      _raycaster.set(lookTarget, _camRayDir);
      _raycaster.near = 0.08;
      _raycaster.far = desiredLen;
      const hits = _raycaster.intersectObjects(this.cameraOccluders, false);
      if (hits.length > 0) {
        const safeDist = Math.max(0.75, hits[0].distance - 0.18);
        _camAnchor.copy(lookTarget).addScaledVector(_camRayDir, safeDist);
      }
    }
    this.camera.position.lerp(_camAnchor, lerpAlpha);
    this.camera.lookAt(lookTarget);
  }

  private updateGameplayCamera(dt: number, isIndoor: boolean): void {
    const distScale = this.settings.cameraDistanceScale;
    const baseDist =
      isIndoor
        ? 2.02
        : this.cameraMode === 'close-shoulder'
          ? 2.35
          : 5.2;
    const targetDist = baseDist * (isIndoor ? Math.min(1.08, distScale) : distScale);

    // Smooth camera drop coupled directly to physical sitBlend (zero sudden jump!)
    const sitDrop = -0.34 * this.characters.protagonist.getSitBlend();
    const anchorY = this.playerY + this.jumpOffsetY * 0.45 + (isIndoor ? 1.52 : 1.62) + sitDrop;
    const shoulderOffset = isIndoor || this.cameraMode === 'close-shoulder' ? 0.34 : 0.16;

    _camAnchor.set(
      this.playerX + Math.cos(this.camYaw) * shoulderOffset,
      anchorY,
      this.playerZ - Math.sin(this.camYaw) * shoulderOffset,
    );

    const horizDist = Math.cos(this.camPitch) * targetDist;
    const vertDist = Math.sin(this.camPitch) * targetDist;

    _camDesired.set(
      _camAnchor.x - Math.sin(this.camYaw) * horizDist,
      Math.max(this.playerY + 0.55, _camAnchor.y + vertDist),
      _camAnchor.z - Math.cos(this.camYaw) * horizDist,
    );

    _camRayDir.subVectors(_camDesired, _camAnchor);
    const desiredLen = _camRayDir.length();
    let allowedLen = desiredLen;
    if (desiredLen > 0.05) {
      _camRayDir.divideScalar(desiredLen);
      _raycaster.set(_camAnchor, _camRayDir);
      _raycaster.near = 0.1;
      _raycaster.far = desiredLen;
      const hits = _raycaster.intersectObjects(this.cameraOccluders, false);
      if (hits.length > 0) {
        allowedLen = Math.max(0.55, hits[0].distance - 0.24);
      }
    }

    const damp = 1 - Math.exp(-11 * dt);
    this.currentCamDist += (allowedLen - this.currentCamDist) * damp;

    _camDesired.copy(_camAnchor).addScaledVector(_camRayDir, this.currentCamDist);
    if (isIndoor) {
      _camDesired.y = Math.min(_camDesired.y, this.playerY + 2.68);
    }

    this.camera.position.lerp(_camDesired, Math.min(1, 1 - Math.exp(-13 * dt)));
    this.camera.lookAt(_camAnchor.x, _camAnchor.y + 0.08, _camAnchor.z);
  }

  private stepSimulation(dt: number): void {
    // Advance subtle sky cloud drift
    this.skyDome.uniforms.uTime.value += dt;

    // Animate all hinged doors smoothly regardless of movement
    const doorDamp = 1 - Math.exp(-10 * dt);
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const diff = d.state.targetAngle - d.state.currentAngle;
      if (Math.abs(diff) > 0.002) {
        d.state.currentAngle += diff * doorDamp;
        d.pivotGroup.rotation.y = d.state.currentAngle;
      }
    }

    // Tasteful non-graphic evening cinematic fade timer
    if (this.cinematicTimer > 0 && this.activeCinematicMoment) {
      this.cinematicTimer = Math.max(0, this.cinematicTimer - dt);
      this.activeCinematicMoment = {
        ...this.activeCinematicMoment,
        progress: Math.min(1, 1 - this.cinematicTimer / 4.4),
      };
      if (this.cinematicTimer === 0) {
        this.activeCinematicMoment = null;
        this.snapGameplayCamera();
      }
      this.emitHudSnapshot(true);
    }

    // Toast expiry timer
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0 && this.toast) {
        this.toast = null;
        this.emitHudSnapshot(true);
      }
    }

    if (this.phase === 'title') {
      this.updateTitleCamera(dt);
      this.characters.update(dt, this.camera.position, this.timeOfDayHours, this.zones);
      return;
    }

    if (this.phase === 'paused') {
      return;
    }

    // Gentle real-time clock flow during exploration (pauses during dialogue)
    if (this.settings.dynamicTimeFlow && !this.activeDialogue && !this.characters.getInspectedCharacter()) {
      const prevHours = this.timeOfDayHours;
      this.timeOfDayHours += dt / 150; // ~1 game hour every 2.5 minutes
      if (this.timeOfDayHours >= 24) {
        this.timeOfDayHours -= 24;
        this.dayNumber += 1;
      }
      this.lightingSyncAccum += dt;
      if (this.lightingSyncAccum >= 0.45 || Math.floor(prevHours * 12) !== Math.floor(this.timeOfDayHours * 12)) {
        this.lightingSyncAccum = 0;
        this.applyDayNight(this.timeOfDayHours);
      }
    }

    // Periodic autosave (every 60s during exploration)
    if (this.settings.autosaveEnabled && !this.activeDialogue) {
      this.autosaveAccum += dt;
      if (this.autosaveAccum >= 60) {
        this.autosaveAccum = 0;
        this.saveGame(true);
      }
    }

    // Active Live 3D Conversation Mode
    if (this.activeDialogue) {
      let dialogueTurnRate = 0;
      if (this.desiredFaceYaw !== null) {
        let dy = this.desiredFaceYaw - this.playerYaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        if (Math.abs(dy) < 0.025) {
          this.playerYaw = this.desiredFaceYaw;
          this.desiredFaceYaw = null;
        } else {
          const step = Math.sign(dy) * Math.min(Math.abs(dy), 4.2 * dt);
          this.playerYaw += step;
          dialogueTurnRate = step / Math.max(dt, 0.004);
        }
        this.characters.protagonist.root.rotation.y = this.playerYaw;
      }
      this.characters.protagonist.setLocomotion(0, 0, dialogueTurnRate);
      const framing = this.characters.getDialogueFraming(this.activeDialogue.npcId);
      if (framing) {
        this.applyClampedDialogueCamera(
          framing.cameraPosition,
          framing.lookTarget,
          Math.min(1, 1 - Math.exp(-7 * dt)),
        );
      }
      this.characters.update(dt, this.camera.position, this.timeOfDayHours, this.zones);
      return;
    }

    const inspectedId = this.characters.getInspectedCharacter();

    // Movement intent from keyboard + mobile analog joystick
    let inputX = this.touchMoveX;
    let inputZ = this.touchMoveY;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) inputZ += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) inputZ -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) inputX += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) inputX -= 1;

    const inputMag = Math.hypot(inputX, inputZ);
    if (inspectedId && inputMag > 0.12) {
      this.characters.setInspectedCharacter(null);
      this.inspectCloseFace = false;
      this.inspectOrbitOffset = 0;
      this.snapGameplayCamera();
      this.emitHudSnapshot(true);
    }

    const activeInspectedId = this.characters.getInspectedCharacter();
    if (activeInspectedId) {
      this.characters.update(dt, this.camera.position, this.timeOfDayHours, this.zones);
      this.updateInspectionCamera(dt, activeInspectedId);
      return;
    }

    // Moving smoothly initiates stand-up from a seat or stationary activity (no teleport!)
    if (
      this.activeInteraction &&
      (this.activeInteraction.kind === 'sitting' || this.activeInteraction.kind === 'activity') &&
      inputMag > 0.25 &&
      !(this.seatTransition?.mode === 'entering' && this.seatTransition.timer < 0.35)
    ) {
      this.leaveActiveInteraction(false);
    }

    // Keyboard camera yaw rotate (Q / C)
    const orbitSpeed = 1.9 * this.settings.cameraSensitivity;
    if (this.keysHeld.has('KeyQ')) this.camYaw += orbitSpeed * dt;
    if (this.keysHeld.has('KeyC')) this.camYaw -= orbitSpeed * dt;

    // Brief protagonist gesture decay (door reach / gardening / coffee)
    if (this.playerGestureTimer > 0) {
      this.playerGestureTimer = Math.max(0, this.playerGestureTimer - dt);
      if (this.playerGestureTimer === 0) {
        this.characters.protagonist.setGesture('none');
      }
    }

    const activeZoneNow = findActiveZone(this.playerX, this.playerZ, this.zones);

    // 1. Physical Multi-Phase Sit-Down / Stand-Up Choreography (no teleporting or pose snapping)
    if (this.seatTransition) {
      if (this.seatTransition.mode === 'entering') {
        const st = this.seatTransition;
        st.timer += dt;
        const obj = st.obj;
        if (st.stage === 'approach') {
          const dx = obj.exitX - this.playerX;
          const dz = obj.exitZ - this.playerZ;
          const dist = Math.hypot(dx, dz);
          if (dist <= 0.14 || st.timer > 1.35) {
            st.stage = 'align';
            st.timer = 0;
            this.characters.protagonist.setLocomotion(0, 0, 0);
          } else {
            const walkSpeed = Math.min(1.65, 0.7 + dist * 1.4);
            const step = Math.min(dist, walkSpeed * dt);
            this.playerX += (dx / dist) * step;
            this.playerZ += (dz / dist) * step;
            const zInfo = findActiveZone(this.playerX, this.playerZ, this.zones);
            this.playerY += (zInfo.floorY - this.playerY) * (1 - Math.exp(-12 * dt));

            const targetYaw = Math.atan2(dx, dz);
            let dy = targetYaw - this.playerYaw;
            while (dy > Math.PI) dy -= Math.PI * 2;
            while (dy < -Math.PI) dy += Math.PI * 2;
            const maxStepYaw = 5.4 * dt;
            const appliedYaw = Math.max(-maxStepYaw, Math.min(maxStepYaw, dy * (1 - Math.exp(-9 * dt))));
            this.playerYaw += appliedYaw;

            this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
            this.characters.protagonist.root.rotation.y = this.playerYaw;
            this.characters.protagonist.setLocomotion(
              step,
              Math.min(0.65, walkSpeed / 3.0),
              appliedYaw / Math.max(dt, 0.001),
            );
          }
        } else if (st.stage === 'align') {
          // Turn cleanly toward seat facing angle while easing gently into seat footprint
          let dy = obj.actorYaw - this.playerYaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          const maxStepYaw = 5.8 * dt;
          const appliedYaw = Math.max(-maxStepYaw, Math.min(maxStepYaw, dy * (1 - Math.exp(-8.5 * dt))));
          this.playerYaw += appliedYaw;

          const easeAlpha = 1 - Math.exp(-5.5 * dt);
          this.playerX += (obj.actorX - this.playerX) * easeAlpha;
          this.playerZ += (obj.actorZ - this.playerZ) * easeAlpha;
          this.playerY += (obj.actorY - this.playerY) * easeAlpha;

          this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
          this.characters.protagonist.root.rotation.y = this.playerYaw;
          this.characters.protagonist.setLocomotion(0, 0, appliedYaw / Math.max(dt, 0.001));

          if (Math.abs(dy) < 0.11 || st.timer > 0.65) {
            st.stage = 'lower';
            st.timer = 0;
            this.characters.protagonist.setPosture('sitting');
          }
        } else {
          // Stage 'lower': finish centering smoothly onto cushion while knees & hips bend
          const settleAlpha = 1 - Math.exp(-9.0 * dt);
          this.playerX += (obj.actorX - this.playerX) * settleAlpha;
          this.playerY += (obj.actorY - this.playerY) * settleAlpha;
          this.playerZ += (obj.actorZ - this.playerZ) * settleAlpha;
          let dy = obj.actorYaw - this.playerYaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          this.playerYaw += dy * settleAlpha;

          this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
          this.characters.protagonist.root.rotation.y = this.playerYaw;
          this.characters.protagonist.setLocomotion(0, 0, 0);

          if (this.characters.protagonist.getSitBlend() >= 0.98 || st.timer > 0.95) {
            this.playerX = obj.actorX;
            this.playerY = obj.actorY;
            this.playerZ = obj.actorZ;
            this.playerYaw = obj.actorYaw;
            this.seatTransition = null;
          }
        }
      } else {
        // Exiting seat: torso leans forward first (0..0.28), then lifts & shifts forward smoothly onto exitX/Z
        const ex = this.seatTransition;
        ex.progress = Math.min(1, ex.progress + dt / 0.78);
        const moveT = Math.max(0, Math.min(1, (ex.progress - 0.22) / 0.68));
        const smoothMove = moveT * moveT * (3 - 2 * moveT);
        this.playerX = ex.fromX + (ex.toX - ex.fromX) * smoothMove;
        this.playerY = ex.fromY + (ex.toY - ex.fromY) * smoothMove;
        this.playerZ = ex.fromZ + (ex.toZ - ex.fromZ) * smoothMove;
        this.characters.protagonist.root.position.set(this.playerX, this.playerY, this.playerZ);
        this.characters.protagonist.root.rotation.y = this.playerYaw;
        this.characters.protagonist.setLocomotion(0, 0, 0);
        if (ex.progress >= 0.96) {
          this.playerX = ex.toX;
          this.playerY = ex.toY;
          this.playerZ = ex.toZ;
          this.seatTransition = null;
        }
      }

      this.updateGameplayCamera(dt, activeZoneNow.isIndoor);
      this.characters.update(dt, this.camera.position, this.timeOfDayHours, this.zones);
      const dayNightNow = evaluateDayNight(this.timeOfDayHours);
      this.audio.updateAmbience(dt, activeZoneNow.isIndoor, dayNightNow.preset);
      return;
    }

    const isSeated =
      this.activeInteraction?.kind === 'sitting' || this.activeInteraction?.kind === 'activity';

    let movedDist = 0;
    let turnRate = 0;
    const isSprinting =
      this.sprintToggled ||
      this.keysHeld.has('ShiftLeft') ||
      this.keysHeld.has('ShiftRight');

    const zoneBefore = activeZoneNow;

    if (!isSeated) {
      let targetVelX = 0;
      let targetVelZ = 0;

      if (inputMag > 0.06) {
        this.desiredFaceYaw = null;
        const clampedMag = Math.min(1, inputMag);
        const nx = inputX / inputMag;
        const nz = inputZ / inputMag;

        // Analog Walk -> Run -> Sprint speed curve calibrated to realistic human stride speeds
        let maxSpeed: number;
        if (zoneBefore.isIndoor) {
          maxSpeed = isSprinting ? 3.15 : 2.25;
        } else if (isSprinting) {
          maxSpeed = 5.35;
        } else if (clampedMag > 0.72) {
          maxSpeed = 3.55;
        } else {
          maxSpeed = 2.35;
        }

        _forward.set(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)).normalize();
        _right.set(-_forward.z, 0, _forward.x).normalize();

        _moveDir
          .set(0, 0, 0)
          .addScaledVector(_forward, nz)
          .addScaledVector(_right, nx);
        if (_moveDir.lengthSq() > 1e-6) {
          _moveDir.normalize();
        }

        const speedScale = clampedMag > 0.72 ? 1.0 : Math.max(0.35, clampedMag / 0.72);
        targetVelX = _moveDir.x * maxSpeed * speedScale;
        targetVelZ = _moveDir.z * maxSpeed * speedScale;
      }

      // Weighted human acceleration & deceleration momentum (distinct start inertia + smooth stopping stride)
      const prevSpeed = Math.hypot(this.velX, this.velZ);
      const accelLambda =
        inputMag > 0.06
          ? prevSpeed < 0.35
            ? 7.4 // natural weighted push-off from standstill
            : 9.6
          : 9.2; // natural deceleration carry so stopping feels physical, not brick-wall
      const velAlpha = 1 - Math.exp(-accelLambda * dt);
      this.velX += (targetVelX - this.velX) * velAlpha;
      this.velZ += (targetVelZ - this.velZ) * velAlpha;

      const curSpeed = Math.hypot(this.velX, this.velZ);
      if (curSpeed > 0.025) {
        const proposedX = this.playerX + this.velX * dt;
        const proposedZ = this.playerZ + this.velZ * dt;

        const resolved = resolveCircleCollisions({
          x: proposedX,
          z: proposedZ,
          radius: 0.32,
          colliders: this.colliders,
          openDoorIds: this.openDoorIds,
        });

        movedDist = Math.hypot(resolved.x - this.playerX, resolved.z - this.playerZ);
        this.playerX = resolved.x;
        this.playerZ = resolved.z;

        // Speed-dependent natural turning rate (wider momentum arc when sprinting, smooth head-first turn walking)
        if (inputMag > 0.06) {
          const targetYaw = Math.atan2(this.velX, this.velZ);
          let deltaYaw = targetYaw - this.playerYaw;
          while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
          while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
          const runRatio = Math.max(0, Math.min(1, (curSpeed - 2.6) / 2.6));
          const turnLambda = 8.4 - runRatio * 2.2;
          const maxAngSpeed = 5.6 - runRatio * 1.4; // rad/s — prevents instant 180-deg snapping!
          const rawApplied = deltaYaw * (1 - Math.exp(-turnLambda * dt));
          const maxStep = maxAngSpeed * dt;
          const appliedYaw = Math.max(-maxStep, Math.min(maxStep, rawApplied));
          this.playerYaw += appliedYaw;
          turnRate = appliedYaw / Math.max(dt, 0.001);
        }

        // Footstep fallback counter kept at zero; exact audio fires on animation heel-strike event below
        this.footstepAccum = curSpeed;
      } else {
        this.velX = 0;
        this.velZ = 0;
        // Smoothly orient toward any interaction/conversation target when stationary
        if (this.desiredFaceYaw !== null) {
          let dy = this.desiredFaceYaw - this.playerYaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          if (Math.abs(dy) < 0.02) {
            this.playerYaw = this.desiredFaceYaw;
            this.desiredFaceYaw = null;
          } else {
            const maxStep = 5.4 * dt;
            const appliedYaw = Math.max(-maxStep, Math.min(maxStep, dy * (1 - Math.exp(-8.0 * dt))));
            this.playerYaw += appliedYaw;
            turnRate = appliedYaw / Math.max(dt, 0.001);
          }
        }
      }

      // Grounded Jump physics
      if (this.jumpOffsetY > 0 || this.jumpVelY !== 0) {
        this.jumpOffsetY += this.jumpVelY * dt;
        this.jumpVelY -= 12.8 * dt;
        if (this.jumpOffsetY <= 0) {
          this.jumpOffsetY = 0;
          this.jumpVelY = 0;
          this.audio.playFootstep(zoneBefore.surface, false);
        }
      }

      const activeZone = findActiveZone(this.playerX, this.playerZ, this.zones);
      const floorDamp = 1 - Math.exp(-15 * dt);
      this.playerY += (activeZone.floorY - this.playerY) * floorDamp;

      this.characters.protagonist.root.position.set(
        this.playerX,
        this.playerY + this.jumpOffsetY,
        this.playerZ,
      );
      this.characters.protagonist.root.rotation.y = this.playerYaw;
      this.characters.protagonist.setLocomotion(
        this.jumpOffsetY > 0.04 ? 0 : movedDist,
        this.jumpOffsetY > 0.04
          ? 0.25
          : movedDist > 0.0004
            ? Math.min(1.32, movedDist / Math.max(dt, 0.001) / 3.8)
            : 0,
        turnRate,
      );

      this.updateGameplayCamera(dt, activeZone.isIndoor);
    } else {
      const activeZone = findActiveZone(this.playerX, this.playerZ, this.zones);
      this.characters.protagonist.setLocomotion(0, 0, 0);
      this.updateGameplayCamera(dt, activeZone.isIndoor);
    }

    this.characters.update(dt, this.camera.position, this.timeOfDayHours, this.zones);

    // Exact animation-synced footsteps: trigger right on skeletal heel-strike contact!
    const footContact = this.characters.protagonist.consumeFootContactEvent();
    const currentZone = findActiveZone(this.playerX, this.playerZ, this.zones);
    if (footContact && this.jumpOffsetY <= 0.02) {
      const speedNow = Math.hypot(this.velX, this.velZ);
      this.audio.playFootstep(currentZone.surface, speedNow > 3.45);
    }

    // Smooth indoor/outdoor lighting & environmental sound adaptation
    const targetIndoor = currentZone.isIndoor ? 1 : 0;
    if (Math.abs(targetIndoor - this.indoorLightBlend) > 0.004) {
      this.indoorLightBlend += (targetIndoor - this.indoorLightBlend) * (1 - Math.exp(-5.5 * dt));
      this.applyIndoorLightingAdaptation();
    }
    const dayNightNow = evaluateDayNight(this.timeOfDayHours);
    this.audio.updateAmbience(dt, currentZone.isIndoor, dayNightNow.preset);

    // Throttled HUD state emission (~8Hz or immediate on prompt/zone/dialogue change)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.12) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot(false);
    }
  }

  private updateInspectionCamera(dt: number, characterId: CharacterId): void {
    const framing = this.characters.getInspectionFraming(characterId, this.inspectCloseFace);
    if (!framing) return;

    _camDesired.subVectors(framing.cameraPosition, framing.lookTarget);
    const cosO = Math.cos(this.inspectOrbitOffset);
    const sinO = Math.sin(this.inspectOrbitOffset);
    const rx = _camDesired.x * cosO + _camDesired.z * sinO;
    const rz = -_camDesired.x * sinO + _camDesired.z * cosO;
    _camDesired.x = rx;
    _camDesired.z = rz;
    _camAnchor.copy(framing.lookTarget).add(_camDesired);

    _camRayDir.subVectors(_camAnchor, framing.lookTarget);
    const desiredLen = _camRayDir.length();
    if (desiredLen > 0.1) {
      _camRayDir.divideScalar(desiredLen);
      _raycaster.set(framing.lookTarget, _camRayDir);
      _raycaster.near = 0.08;
      _raycaster.far = desiredLen;
      const hits = _raycaster.intersectObjects(this.cameraOccluders, false);
      if (hits.length > 0) {
        const safeDist = Math.max(0.68, hits[0].distance - 0.18);
        _camAnchor.copy(framing.lookTarget).addScaledVector(_camRayDir, safeDist);
      }
    }

    const damp = 1 - Math.exp(-9 * dt);
    this.camera.position.lerp(_camAnchor, damp);
    this.camera.lookAt(framing.lookTarget);
  }

  private emitHudSnapshot(force: boolean): void {
    const zone = findActiveZone(this.playerX, this.playerZ, this.zones);
    const door = this.findNearestDoor();
    const prompt = this.computeContextualPrompt();
    const dayNight = evaluateDayNight(this.timeOfDayHours);
    const inspectedId = this.characters.getInspectedCharacter();
    const inspectedRig = inspectedId ? this.characters.getRig(inspectedId) : null;
    const inspectedOutfitId = inspectedRig ? inspectedRig.getCurrentOutfitId() : '';
    const inspectPose = this.characters.getInspectPose();
    const isSprinting =
      this.sprintToggled ||
      this.keysHeld.has('ShiftLeft') ||
      this.keysHeld.has('ShiftRight');

    const key = [
      zone.id,
      prompt ? `${prompt.id}:${prompt.verb}` : 'none',
      this.activeInteraction ? this.activeInteraction.label : 'free',
      this.activeDialogue
        ? `${this.activeDialogue.npcId}:${this.activeDialogue.nodeId}:${this.activeDialogue.isConcluding}:${this.activeDialogue.history.length}`
        : 'nodlg',
      this.activeCinematicMoment ? `${this.activeCinematicMoment.npcId}:${this.activeCinematicMoment.progress.toFixed(2)}` : 'nocin',
      `${inspectedId ?? 'none'}:${inspectPose}:${this.inspectCloseFace}:${inspectedOutfitId}`,
      `${dayNight.preset}:${this.dayNumber}:${this.timeOfDayHours.toFixed(1)}`,
      `${this.cameraMode}:${isSprinting}:${this.audio.isMuted()}:${this.settings.graphicsQuality}`,
      `${this.toast?.id ?? 0}:${this.lastSavedAt ?? ''}`,
      CHARACTER_ASSET_ORDER.map(
        (cid) => `${this.characterAssetStatuses[cid].state}:${this.characterAssetStatuses[cid].sourceLabel}`,
      ).join(','),
    ].join('|');

    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.hudCallback({
      buildingId: zone.buildingId,
      buildingLabel: zone.buildingLabel,
      roomLabel: zone.roomLabel,
      isIndoor: zone.isIndoor,
      nearbyDoor:
        inspectedId || this.activeDialogue
          ? null
          : door
            ? {
                id: door.state.def.id,
                label: door.state.def.label,
                isOpen: door.state.isOpen,
              }
            : null,
      contextualPrompt: prompt,
      activeInteraction: this.activeInteraction,
      activeDialogue: this.activeDialogue,
      activeCinematicMoment: this.activeCinematicMoment,
      relationships: this.relationships,
      npcStatuses: this.characters.getNpcStatuses(this.relationships, this.timeOfDayHours),
      inspectedCharacter: inspectedRig
        ? {
            id: inspectedRig.profile.id,
            fullName: inspectedRig.profile.fullName,
            roleLabel: inspectedRig.profile.roleLabel,
            age: inspectedRig.profile.age,
            outfitLabel: inspectedRig.profile.outfits[inspectedOutfitId]?.label ?? '',
            pose: inspectPose,
            closeFace: this.inspectCloseFace,
          }
        : null,
      timeOfDayHours: this.timeOfDayHours,
      dayNumber: this.dayNumber,
      timePreset: dayNight.preset,
      cameraMode: this.cameraMode,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      isSprinting,
      isMuted: this.audio.isMuted(),
      settings: this.settings,
      hasSavedGame: this.hasSavedGame,
      lastSavedAt: this.lastSavedAt,
      toast: this.toast,
      characterAssets: { ...this.characterAssetStatuses },
      environmentAssets: { ...this.environmentAssetStatuses },
    });
  }

  // Software-WebGL GPU-sync pacing
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    this.frameId = window.requestAnimationFrame(this.tick);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    // Lightweight adaptive pixel-ratio guard for sustained frame drops on real mobile GPUs
    if (!this.isSoftwareGl && this.phase === 'playing' && this.adaptiveScaleStep < 2) {
      if (rawDt > 0.042 && rawDt < 0.3) {
        this.slowFrameAccumSec += rawDt;
        if (this.slowFrameAccumSec >= 3.0) {
          this.slowFrameAccumSec = 0;
          this.adaptiveScaleStep += 1;
          const nextPr = Math.max(1.0, this.renderer.getPixelRatio() - 0.25);
          this.renderer.setPixelRatio(nextPr);
        }
      } else {
        this.slowFrameAccumSec = Math.max(0, this.slowFrameAccumSec - rawDt * 0.5);
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  };

  // --- Event Listeners ---
  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing') return;
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    const isRepeat = this.keysHeld.has(e.code);
    this.keysHeld.add(e.code);

    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }

    if (!isRepeat) {
      if (this.activeDialogue) {
        // Number keys 1-3 pick dialogue choices directly on keyboard
        if (e.code === 'Digit1' && this.activeDialogue.choices[0]) {
          this.selectDialogueChoice(this.activeDialogue.choices[0].id);
        } else if (e.code === 'Digit2' && this.activeDialogue.choices[1]) {
          this.selectDialogueChoice(this.activeDialogue.choices[1].id);
        } else if (e.code === 'Digit3' && this.activeDialogue.choices[2]) {
          this.selectDialogueChoice(this.activeDialogue.choices[2].id);
        }
        return;
      }

      if (e.code === 'KeyE') {
        this.triggerPrimaryInteraction();
      } else if (e.code === 'Space') {
        const prompt = this.computeContextualPrompt();
        if (prompt && prompt.kind === 'door') {
          this.interactNearestDoor();
        } else {
          this.triggerJump();
        }
      } else if (e.code === 'KeyV') {
        this.toggleCameraMode();
      } else if (e.code === 'KeyF') {
        this.resetCameraBehindPlayer();
      } else if (e.code === 'KeyM') {
        this.toggleMute();
      } else if (e.code === 'Digit1') {
        this.setTimePreset('morning');
      } else if (e.code === 'Digit2') {
        this.setTimePreset('afternoon');
      } else if (e.code === 'Digit3') {
        this.setTimePreset('sunset');
      } else if (e.code === 'Digit4') {
        this.setTimePreset('night');
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onBlur = (): void => {
    this.keysHeld.clear();
    this.isDraggingCamera = false;
    this.activeLookTouchId = null;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.activeDialogue) return;
    if (e.button !== 0 && e.button !== 2) return;
    this.audio.unlock();
    this.isDraggingCamera = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.isDraggingCamera || this.phase !== 'playing' || this.activeDialogue) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const sens = this.settings.cameraSensitivity;
    const ySign = this.settings.invertCameraY ? -1 : 1;

    if (this.characters.getInspectedCharacter()) {
      this.inspectOrbitOffset = THREE.MathUtils.clamp(
        this.inspectOrbitOffset - dx * 0.006 * sens,
        -0.85,
        0.85,
      );
      return;
    }
    this.camYaw -= dx * 0.0055 * sens;
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch + dy * 0.0045 * sens * ySign,
      -0.08,
      0.72,
    );
  };

  private onMouseUp = (): void => {
    this.isDraggingCamera = false;
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (this.phase !== 'playing' || this.activeDialogue) return;
    this.audio.unlock();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (this.activeLookTouchId === null) {
        this.activeLookTouchId = t.identifier;
        this.lastPointerX = t.clientX;
        this.lastPointerY = t.clientY;
      }
    }
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (this.phase !== 'playing' || this.activeDialogue || this.activeLookTouchId === null) {
      return;
    }
    const sens = this.settings.cameraSensitivity;
    const ySign = this.settings.invertCameraY ? -1 : 1;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeLookTouchId) {
        const dx = t.clientX - this.lastPointerX;
        const dy = t.clientY - this.lastPointerY;
        this.lastPointerX = t.clientX;
        this.lastPointerY = t.clientY;
        if (this.characters.getInspectedCharacter()) {
          this.inspectOrbitOffset = THREE.MathUtils.clamp(
            this.inspectOrbitOffset - dx * 0.007 * sens,
            -0.85,
            0.85,
          );
          return;
        }
        this.camYaw -= dx * 0.0065 * sens;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + dy * 0.005 * sens * ySign,
          -0.08,
          0.72,
        );
      }
    }
  };

  private onTouchEnd = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.activeLookTouchId) {
        this.activeLookTouchId = null;
      }
    }
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
    window.addEventListener('resize', this.onResize);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    dom.addEventListener('touchstart', this.onTouchStart, { passive: true });
    dom.addEventListener('touchmove', this.onTouchMove, { passive: true });
    dom.addEventListener('touchend', this.onTouchEnd, { passive: true });
    dom.addEventListener('touchcancel', this.onTouchEnd, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    window.removeEventListener('resize', this.onResize);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    dom.removeEventListener('touchstart', this.onTouchStart);
    dom.removeEventListener('touchmove', this.onTouchMove);
    dom.removeEventListener('touchend', this.onTouchEnd);
    dom.removeEventListener('touchcancel', this.onTouchEnd);
    dom.removeEventListener('webglcontextlost', this.onContextLost);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
      }
    });
    this.skyDome.mesh.material instanceof THREE.Material &&
      this.skyDome.mesh.material.dispose();
    this.stars.material.dispose();
    this.envMapTexture?.dispose();
    this.envAssetPipeline.dispose();
    this.characters.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
