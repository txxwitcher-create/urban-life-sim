import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { CharacterId } from '../characters/types';

export const CHARACTER_REFERENCE_SHEET_URL =
  '/assets/aistudio/file_0000000059548211946372db6cd0081e_b407657a.png';

export type CanonicalAnimationSlot =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'talk'
  | 'gesture';

export interface CharacterAssetRequirementSpec {
  characterId: CharacterId;
  displayName: string;
  role: string;
  lockedAge: number;
  appearanceSummary: string;
  targetHeightMeters: number;
  expectedPath: string;
  recommendedPolyBudget: string;
  requiredRigStandard: string;
  recommendedClips: CanonicalAnimationSlot[];
  recommendedMorphs: string[];
}

export type CharacterAssetLoadState =
  | 'procedural_fallback'
  | 'loading'
  | 'loaded_glb'
  | 'error';

export interface CharacterAssetStatus {
  characterId: CharacterId;
  state: CharacterAssetLoadState;
  sourceLabel: string;
  meshCount: number;
  skinnedMeshCount: number;
  boneCount: number;
  detectedClips: Partial<Record<CanonicalAnimationSlot, string>>;
  detectedMorphCount: number;
  errorMessage?: string;
}

export interface HumanoidBoneMap {
  hips?: string;
  spine?: string;
  chest?: string;
  neck?: string;
  head?: string;
  jaw?: string;
  leftEye?: string;
  rightEye?: string;
}

export interface FacialMorphBinding {
  blinkLeft?: string;
  blinkRight?: string;
  smileLeft?: string;
  smileRight?: string;
  jawOpen?: string;
  browInnerUp?: string;
  mouthFunnel?: string;
  mouthFrownLeft?: string;
  mouthFrownRight?: string;
}

export interface ModelNormalization {
  scale: number;
  yOffset: number;
  measuredHeight: number;
}

export interface LoadedGltfCharacterAsset {
  characterId: CharacterId;
  sourceLabel: string;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  normalization: ModelNormalization;
  boneMap: HumanoidBoneMap;
  clipMap: Partial<Record<CanonicalAnimationSlot, THREE.AnimationClip>>;
  meshCount: number;
  skinnedMeshCount: number;
  boneCount: number;
  morphTargetCount: number;
  dispose: () => void;
}

export interface AssetManifestCharacterEntry {
  displayName?: string;
  role?: string;
  lockedAge?: number;
  expectedPath?: string;
  url: string | null;
  targetHeightMeters?: number;
}

export interface AssetManifestData {
  schemaVersion: number;
  referenceSheet?: string;
  characters: Partial<Record<CharacterId, AssetManifestCharacterEntry>>;
  sharedAnimationPackUrl?: string | null;
}

/**
 * Locked character specifications preserving the project's canonical identities and ages
 * (26 / 35 / 35 / 30 — never overridden by reference-sheet labels).
 */
export const CHARACTER_ASSET_REQUIREMENTS: Record<CharacterId, CharacterAssetRequirementSpec> = {
  protagonist: {
    characterId: 'protagonist',
    displayName: 'Daniel Cole',
    role: 'Male Protagonist (12 Alder Ln)',
    lockedAge: 26,
    appearanceSummary:
      'Athletic 26-year-old adult male, short dark textured hair, groomed beard stubble, fitted dark casual T-shirt, denim jeans, minimal sneakers.',
    targetHeightMeters: 1.82,
    expectedPath: '/assets/models/characters/daniel_cole.glb',
    recommendedPolyBudget: '18k–45k triangles (mobile-ready PBR)',
    requiredRigStandard: 'Humanoid glTF 2.0 SkinnedMesh (Mixamo, ReadyPlayerMe, Rigify, or VRM)',
    recommendedClips: ['idle', 'walk', 'run', 'sit', 'talk', 'gesture'],
    recommendedMorphs: ['eyeBlinkLeft', 'eyeBlinkRight', 'jawOpen', 'mouthSmileLeft', 'mouthSmileRight', 'browInnerUp'],
  },
  neighbor: {
    characterId: 'neighbor',
    displayName: 'Claire Bennett',
    role: 'Female Neighbor (14 Alder Ln)',
    lockedAge: 35,
    appearanceSummary:
      '35-year-old adult woman, layered honey-blonde hair, green-blue eyes, refined modern residential chic attire.',
    targetHeightMeters: 1.68,
    expectedPath: '/assets/models/characters/claire_bennett.glb',
    recommendedPolyBudget: '18k–45k triangles (mobile-ready PBR)',
    requiredRigStandard: 'Humanoid glTF 2.0 SkinnedMesh (Mixamo, ReadyPlayerMe, Rigify, or VRM)',
    recommendedClips: ['idle', 'walk', 'sit', 'talk', 'gesture'],
    recommendedMorphs: ['eyeBlinkLeft', 'eyeBlinkRight', 'jawOpen', 'mouthSmileLeft', 'mouthSmileRight', 'browInnerUp'],
  },
  resident: {
    characterId: 'resident',
    displayName: 'Hannah Mercer',
    role: 'Household Member (15 Alder Ln)',
    lockedAge: 35,
    appearanceSummary:
      '35-year-old adult woman, wavy copper-red hair, natural light freckles, expressive hazel-green eyes, warm casual residential wardrobe.',
    targetHeightMeters: 1.66,
    expectedPath: '/assets/models/characters/hannah_mercer.glb',
    recommendedPolyBudget: '18k–45k triangles (mobile-ready PBR)',
    requiredRigStandard: 'Humanoid glTF 2.0 SkinnedMesh (Mixamo, ReadyPlayerMe, Rigify, or VRM)',
    recommendedClips: ['idle', 'walk', 'sit', 'talk', 'gesture'],
    recommendedMorphs: ['eyeBlinkLeft', 'eyeBlinkRight', 'jawOpen', 'mouthSmileLeft', 'mouthSmileRight', 'browInnerUp'],
  },
  housekeeper: {
    characterId: 'housekeeper',
    displayName: 'Nadia Lin',
    role: 'Housekeeper (15 Alder Ln)',
    lockedAge: 30,
    appearanceSummary:
      '30-year-old adult woman, sleek dark black hair in a neat low chignon, dark brown eyes, tailored modern housekeeping attire with linen waist apron.',
    targetHeightMeters: 1.64,
    expectedPath: '/assets/models/characters/nadia_lin.glb',
    recommendedPolyBudget: '18k–45k triangles (mobile-ready PBR)',
    requiredRigStandard: 'Humanoid glTF 2.0 SkinnedMesh (Mixamo, ReadyPlayerMe, Rigify, or VRM)',
    recommendedClips: ['idle', 'walk', 'sit', 'talk', 'gesture'],
    recommendedMorphs: ['eyeBlinkLeft', 'eyeBlinkRight', 'jawOpen', 'mouthSmileLeft', 'mouthSmileRight', 'browInnerUp'],
  },
};

export const CHARACTER_ASSET_ORDER: CharacterId[] = [
  'protagonist',
  'neighbor',
  'resident',
  'housekeeper',
];

/**
 * Pure bone resolver supporting Mixamo, ReadyPlayerMe, Blender Rigify, Unreal/CC4, and VRM naming.
 */
export function resolveHumanoidBones(boneNames: string[]): HumanoidBoneMap {
  const map: HumanoidBoneMap = {};
  const match = (patterns: RegExp[]): string | undefined => {
    for (const pat of patterns) {
      const hit = boneNames.find((n) => pat.test(n));
      if (hit) return hit;
    }
    return undefined;
  };

  map.hips = match([/^(mixamorig:?|J_Bip_C_)?hips$/i, /^pelvis$/i, /hips/i]);
  map.spine = match([/^(mixamorig:?|J_Bip_C_)?spine1?$/i, /^spine_01$/i, /^spine$/i]);
  map.chest = match([
    /^(mixamorig:?|J_Bip_C_)?(upperchest|chest|spine2)$/i,
    /^spine_0[23]$/i,
    /upper.*chest/i,
  ]);
  map.neck = match([/^(mixamorig:?|J_Bip_C_)?neck(_01)?$/i, /neck/i]);
  map.head = match([/^(mixamorig:?|J_Bip_C_)?head$/i, /^cc_base_head$/i, /\bhead\b/i]);
  map.jaw = match([/^(mixamorig:?|J_Bip_C_)?jaw$/i, /jaw/i]);
  map.leftEye = match([/^(mixamorig:?|J_Adj_L_)?left.?eye$/i, /eye[._-]?l$/i, /l_eye/i]);
  map.rightEye = match([/^(mixamorig:?|J_Adj_R_)?right.?eye$/i, /eye[._-]?r$/i, /r_eye/i]);

  return map;
}

/**
 * Pure animation clip classifier mapping real glTF clip names to canonical gameplay slots.
 */
export function resolveAnimationClipNames(
  clipNames: string[],
): Partial<Record<CanonicalAnimationSlot, string>> {
  const result: Partial<Record<CanonicalAnimationSlot, string>> = {};
  const normalized = clipNames.map((raw) => ({
    raw,
    clean: raw
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_\-./|]+/g, ' '),
  }));
  const pick = (patterns: RegExp[]): string | undefined => {
    for (const pat of patterns) {
      const hit = normalized.find((n) => pat.test(n.clean));
      if (hit) return hit.raw;
    }
    return undefined;
  };

  result.idle = pick([/\bidle\b/i, /\bbreathing\b/i, /\bstand(ing)?\b/i]);
  result.walk = pick([/\bwalk(ing)?\b/i, /\blocomotion\b/i, /\bstroll\b/i]);
  result.run = pick([/\brun(ning)?\b/i, /\bsprint(ing)?\b/i, /\bjog(ging)?\b/i]);
  result.sit = pick([/\bsit(ting)?\b/i, /\bseated\b/i, /\bchair\b/i]);
  result.talk = pick([/\btalk(ing)?\b/i, /\bspeak(ing)?\b/i, /\bconverse\b/i, /\bchat\b/i]);
  result.gesture = pick([/\bwave\b/i, /\bgesture\b/i, /\bgreet(ing)?\b/i, /\bnod\b/i, /\bexplain\b/i]);

  // Remove undefined entries for clean inspection
  (Object.keys(result) as CanonicalAnimationSlot[]).forEach((k) => {
    if (!result[k]) delete result[k];
  });
  return result;
}

/**
 * Pure facial morph target resolver supporting ARKit, ReadyPlayerMe, CC4, and Oculus Viseme keys.
 */
export function resolveFacialMorphTargets(
  dictionary: Record<string, number>,
): FacialMorphBinding {
  const keys = Object.keys(dictionary);
  const pick = (patterns: RegExp[]): string | undefined => {
    for (const pat of patterns) {
      const hit = keys.find((k) => pat.test(k));
      if (hit) return hit;
    }
    return undefined;
  };

  return {
    blinkLeft: pick([/^eyeblinkleft$/i, /blink.*l(eft)?$/i, /^blink$/i]),
    blinkRight: pick([/^eyeblinkright$/i, /blink.*r(ight)?$/i, /^blink$/i]),
    smileLeft: pick([/^mouthsmileleft$/i, /smile.*l(eft)?$/i, /^mouthsmile$/i, /^smile$/i]),
    smileRight: pick([/^mouthsmileright$/i, /smile.*r(ight)?$/i, /^mouthsmile$/i, /^smile$/i]),
    jawOpen: pick([/^jawopen$/i, /^mouthopen$/i, /^viseme_aa$/i]),
    browInnerUp: pick([/^browinnerup$/i, /brow.*up/i]),
    mouthFunnel: pick([/^mouthfunnel$/i, /^viseme_o$/i, /^mouthpucker$/i]),
    mouthFrownLeft: pick([/^mouthfrownleft$/i, /frown.*l/i]),
    mouthFrownRight: pick([/^mouthfrownright$/i, /frown.*r/i]),
  };
}

/**
 * Pure height normalization ensuring any imported GLB character stands flush on y = 0
 * at the character's locked real-world height (meters).
 */
export function computeModelNormalization(
  minY: number,
  maxY: number,
  targetHeightMeters: number,
): ModelNormalization {
  const measuredHeight = Math.max(0.01, maxY - minY);
  const safeTarget = Math.max(1.2, Math.min(2.2, targetHeightMeters));
  const scale = safeTarget / measuredHeight;
  const yOffset = -minY * scale;
  return { scale, yOffset, measuredHeight };
}

/**
 * Validates and sanitizes an asset manifest payload while preserving locked project ages.
 */
export function parseAssetManifest(raw: unknown): AssetManifestData {
  const fallback: AssetManifestData = {
    schemaVersion: 1,
    referenceSheet: CHARACTER_REFERENCE_SHEET_URL,
    characters: {},
    sharedAnimationPackUrl: null,
  };
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const charsRaw =
    obj.characters && typeof obj.characters === 'object'
      ? (obj.characters as Record<string, unknown>)
      : {};

  const characters: Partial<Record<CharacterId, AssetManifestCharacterEntry>> = {};
  for (const id of CHARACTER_ASSET_ORDER) {
    const spec = CHARACTER_ASSET_REQUIREMENTS[id];
    const entry = charsRaw[id];
    const url =
      entry && typeof entry === 'object' && typeof (entry as { url?: unknown }).url === 'string'
        ? ((entry as { url: string }).url.trim() || null)
        : null;
    characters[id] = {
      displayName: spec.displayName,
      role: spec.role,
      lockedAge: spec.lockedAge, // Always enforce canonical locked age (26/35/35/30)
      expectedPath: spec.expectedPath,
      url,
      targetHeightMeters: spec.targetHeightMeters,
    };
  }

  return {
    schemaVersion: typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1,
    referenceSheet:
      typeof obj.referenceSheet === 'string' ? obj.referenceSheet : CHARACTER_REFERENCE_SHEET_URL,
    characters,
    sharedAnimationPackUrl:
      typeof obj.sharedAnimationPackUrl === 'string' && obj.sharedAnimationPackUrl.trim()
        ? obj.sharedAnimationPackUrl.trim()
        : null,
  };
}

export function createInitialAssetStatusMap(): Record<CharacterId, CharacterAssetStatus> {
  const out = {} as Record<CharacterId, CharacterAssetStatus>;
  for (const id of CHARACTER_ASSET_ORDER) {
    out[id] = {
      characterId: id,
      state: 'procedural_fallback',
      sourceLabel: 'Procedural Fallback (GLB Required)',
      meshCount: 0,
      skinnedMeshCount: 0,
      boneCount: 0,
      detectedClips: {},
      detectedMorphCount: 0,
    };
  }
  return out;
}

/**
 * Runtime Three.js GLB/glTF Character & Environment Asset Pipeline.
 * Supports manifest-configured static GLB files (zero 404s when empty) and live
 * client-side .glb/.gltf file import with automatic PBR material enhancement,
 * humanoid rig detection, animation clip mapping, and height grounding.
 */
export class GltfAssetPipeline {
  private readonly loader: GLTFLoader;
  private readonly maxAnisotropy: number;
  private readonly isSoftwareGl: boolean;
  private sharedAnimationClips: THREE.AnimationClip[] = [];

  constructor(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean) {
    this.loader = new GLTFLoader();
    this.maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.isSoftwareGl = isSoftwareGl;
  }

  public async loadManifest(manifestUrl = '/assets/models/manifest.json'): Promise<AssetManifestData> {
    try {
      const res = await fetch(manifestUrl, { cache: 'no-cache' });
      if (!res.ok) {
        return parseAssetManifest(null);
      }
      const json: unknown = await res.json();
      const manifest = parseAssetManifest(json);
      if (manifest.sharedAnimationPackUrl) {
        try {
          const packGltf = await this.loader.loadAsync(manifest.sharedAnimationPackUrl);
          this.sharedAnimationClips = packGltf.animations ?? [];
        } catch {
          this.sharedAnimationClips = [];
        }
      }
      return manifest;
    } catch {
      return parseAssetManifest(null);
    }
  }

  public async loadCharacterFromUrl(
    characterId: CharacterId,
    url: string,
    sourceLabel?: string,
  ): Promise<LoadedGltfCharacterAsset> {
    const gltf = await this.loader.loadAsync(url);
    return this.prepareCharacterGltf(characterId, gltf, sourceLabel ?? url);
  }

  public async loadCharacterFromFile(
    characterId: CharacterId,
    file: File,
  ): Promise<LoadedGltfCharacterAsset> {
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.glb') && !ext.endsWith('.gltf')) {
      throw new Error('Please choose a .glb or .gltf 3D character model file.');
    }
    const buffer = await file.arrayBuffer();
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      this.loader.parse(buffer, '', resolve, reject);
    });
    return this.prepareCharacterGltf(characterId, gltf, file.name);
  }

  private prepareCharacterGltf(
    characterId: CharacterId,
    gltf: GLTF,
    sourceLabel: string,
  ): LoadedGltfCharacterAsset {
    const spec = CHARACTER_ASSET_REQUIREMENTS[characterId];
    const root = gltf.scene;

    let meshCount = 0;
    let skinnedMeshCount = 0;
    let morphTargetCount = 0;
    const boneNames = new Set<string>();
    const materialsToDispose = new Set<THREE.Material>();
    const geometriesToDispose = new Set<THREE.BufferGeometry>();

    root.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        boneNames.add(obj.name);
      }
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        meshCount++;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          skinnedMeshCount++;
          const skel = (mesh as THREE.SkinnedMesh).skeleton;
          if (skel) {
            for (const b of skel.bones) boneNames.add(b.name);
          }
        }
        if (mesh.morphTargetDictionary) {
          morphTargetCount = Math.max(
            morphTargetCount,
            Object.keys(mesh.morphTargetDictionary).length,
          );
        }
        if (mesh.geometry) {
          geometriesToDispose.add(mesh.geometry);
        }

        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;

        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          if (!mat) continue;
          materialsToDispose.add(mat);
          this.enhanceMaterial(mat, mesh.name);
        }
      }
    });

    if (meshCount === 0) {
      throw new Error(`No renderable 3D meshes were found inside "${sourceLabel}".`);
    }

    // Measure bounding box and normalize height + ground feet cleanly at y = 0
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const normalization = computeModelNormalization(
      box.min.y,
      box.max.y,
      spec.targetHeightMeters,
    );

    const wrapper = new THREE.Group();
    wrapper.name = `GltfCharacter_${characterId}`;
    root.scale.setScalar(normalization.scale);
    root.position.set(
      -((box.min.x + box.max.x) * 0.5) * normalization.scale,
      normalization.yOffset,
      -((box.min.z + box.max.z) * 0.5) * normalization.scale,
    );
    wrapper.add(root);

    const allClips = [...(gltf.animations ?? []), ...this.sharedAnimationClips];
    const resolvedNames = resolveAnimationClipNames(allClips.map((c) => c.name));
    const clipMap: Partial<Record<CanonicalAnimationSlot, THREE.AnimationClip>> = {};
    (Object.keys(resolvedNames) as CanonicalAnimationSlot[]).forEach((slot) => {
      const targetName = resolvedNames[slot];
      const clip = allClips.find((c) => c.name === targetName);
      if (clip) clipMap[slot] = clip;
    });

    const boneMap = resolveHumanoidBones(Array.from(boneNames));

    return {
      characterId,
      sourceLabel,
      scene: wrapper,
      animations: allClips,
      normalization,
      boneMap,
      clipMap,
      meshCount,
      skinnedMeshCount,
      boneCount: boneNames.size,
      morphTargetCount,
      dispose: () => {
        geometriesToDispose.forEach((g) => g.dispose());
        materialsToDispose.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.normalMap?.dispose();
          std.roughnessMap?.dispose();
          std.metalnessMap?.dispose();
          std.aoMap?.dispose();
          std.emissiveMap?.dispose();
          m.dispose();
        });
      },
    };
  }

  private enhanceMaterial(mat: THREE.Material, meshName: string): void {
    const std = mat as THREE.MeshStandardMaterial;
    if (!std.isMeshStandardMaterial && !(mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
      return;
    }

    const lower = `${meshName} ${mat.name}`.toLowerCase();
    const isSkin = /skin|face|head|body|hand|arm|neck/.test(lower) && !/cloth|shirt|jean|hair|eye/.test(lower);
    const isEye = /eye|cornea|iris|sclera/.test(lower) && !/brow|lash|lid/.test(lower);
    const isHair = /hair|scalp|beard|brow|lash/.test(lower);

    // Upgrade anisotropy on all embedded textures for crisp mobile/desktop grazing angles
    for (const tex of [std.map, std.normalMap, std.roughnessMap, std.aoMap]) {
      if (tex) {
        tex.anisotropy = this.maxAnisotropy;
      }
    }

    if (isEye) {
      std.roughness = Math.min(std.roughness, 0.08);
      std.metalness = 0.0;
      std.envMapIntensity = 1.25;
    } else if (isSkin) {
      // Prevent plastic overly-glossy skin while preserving natural T-zone light response
      if (!std.roughnessMap) {
        std.roughness = Math.max(0.46, Math.min(0.68, std.roughness || 0.54));
      }
      std.metalness = 0.0;
      std.envMapIntensity = 0.82;
    } else if (isHair) {
      std.roughness = Math.max(0.38, Math.min(0.66, std.roughness || 0.5));
      std.metalness = Math.min(0.08, std.metalness);
      if (std.alphaMap || std.transparent) {
        std.alphaTest = Math.max(std.alphaTest, 0.35);
        std.side = THREE.DoubleSide;
      }
    } else {
      std.envMapIntensity = this.isSoftwareGl ? 0.85 : 0.95;
    }
    std.needsUpdate = true;
  }
}
