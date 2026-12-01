import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

export type EnvironmentAssetSlotId =
  | 'vehicle_sedan'
  | 'vehicle_hatchback'
  | 'vehicle_suv'
  | 'furniture_sofa'
  | 'furniture_bed'
  | 'vegetation_tree';

export type EnvironmentAssetCategory = 'vehicles' | 'furniture' | 'vegetation';

export type EnvironmentAssetLoadState =
  | 'procedural_fallback'
  | 'loading'
  | 'loaded_glb'
  | 'error';

export interface EnvironmentAssetSpec {
  slotId: EnvironmentAssetSlotId;
  category: EnvironmentAssetCategory;
  displayName: string;
  locationLabel: string;
  expectedPath: string;
  targetWidth: number;
  targetHeight: number;
  targetDepth: number;
  recommendedPolyBudget: string;
  notes: string;
}

export interface EnvironmentAssetStatus {
  slotId: EnvironmentAssetSlotId;
  state: EnvironmentAssetLoadState;
  sourceLabel: string;
  meshCount: number;
  triangleEstimate: number;
  errorMessage?: string;
}

export interface EnvironmentModelNormalization {
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
}

export interface EnvironmentAssetManifest {
  schemaVersion: number;
  directories: {
    characters: string;
    buildings: string;
    interiors: string;
    furniture: string;
    vegetation: string;
    textures: string;
    animations: string;
  };
  environmentSlots: Partial<Record<EnvironmentAssetSlotId, string | null>>;
}

export interface LoadedEnvironmentAsset {
  slotId: EnvironmentAssetSlotId;
  sourceLabel: string;
  scene: THREE.Group;
  meshCount: number;
  triangleEstimate: number;
  dispose: () => void;
}

export interface EnvironmentAnchorBinding {
  slotId: EnvironmentAssetSlotId;
  anchorGroup: THREE.Group;
  fallbackObject: THREE.Object3D;
}

export const ASSET_DIRECTORY_LAYOUT = {
  characters: '/assets/characters/',
  buildings: '/assets/buildings/',
  interiors: '/assets/interiors/',
  furniture: '/assets/furniture/',
  vegetation: '/assets/vegetation/',
  textures: '/assets/textures/',
  animations: '/assets/animations/',
} as const;

export const ENVIRONMENT_ASSET_ORDER: EnvironmentAssetSlotId[] = [
  'vehicle_sedan',
  'vehicle_hatchback',
  'vehicle_suv',
  'furniture_sofa',
  'furniture_bed',
  'vegetation_tree',
];

export const ENVIRONMENT_ASSET_SPECS: Record<EnvironmentAssetSlotId, EnvironmentAssetSpec> = {
  vehicle_sedan: {
    slotId: 'vehicle_sedan',
    category: 'vehicles',
    displayName: 'Parked Modern Sedan',
    locationLabel: '12 Alder Ln Driveway',
    expectedPath: '/assets/furniture/vehicle_sedan.glb',
    targetWidth: 1.82,
    targetHeight: 1.44,
    targetDepth: 4.42,
    recommendedPolyBudget: '10k–30k triangles (metallic clearcoat PBR)',
    notes: 'Oriented facing +Z (forward). Preserves existing driveway collider.',
  },
  vehicle_hatchback: {
    slotId: 'vehicle_hatchback',
    category: 'vehicles',
    displayName: 'Compact Hatchback',
    locationLabel: '14 Alder Ln Driveway',
    expectedPath: '/assets/furniture/vehicle_hatchback.glb',
    targetWidth: 1.78,
    targetHeight: 1.46,
    targetDepth: 3.92,
    recommendedPolyBudget: '10k–25k triangles (pearl clearcoat PBR)',
    notes: 'Oriented facing +Z (forward). Preserves existing parking apron collider.',
  },
  vehicle_suv: {
    slotId: 'vehicle_suv',
    category: 'vehicles',
    displayName: 'Residential Crossover SUV',
    locationLabel: '15 Alder Ln Driveway',
    expectedPath: '/assets/furniture/vehicle_suv.glb',
    targetWidth: 1.9,
    targetHeight: 1.66,
    targetDepth: 4.5,
    recommendedPolyBudget: '12k–32k triangles (navy clearcoat PBR)',
    notes: 'Oriented facing +Z (forward). Preserves existing driveway collider.',
  },
  furniture_sofa: {
    slotId: 'furniture_sofa',
    category: 'furniture',
    displayName: 'Living Room 3-Seat Sofa',
    locationLabel: '12 Alder Ln Living Room',
    expectedPath: '/assets/furniture/living_sofa.glb',
    targetWidth: 2.18,
    targetHeight: 0.86,
    targetDepth: 0.92,
    recommendedPolyBudget: '5k–18k triangles (woven cloth + normal/roughness)',
    notes: 'Front seats facing +Z. Keeps existing sit interaction marker intact.',
  },
  furniture_bed: {
    slotId: 'furniture_bed',
    category: 'furniture',
    displayName: 'Queen Upholstered Bed',
    locationLabel: '12 Alder Ln Bedroom',
    expectedPath: '/assets/furniture/master_bed.glb',
    targetWidth: 1.74,
    targetHeight: 1.12,
    targetDepth: 2.15,
    recommendedPolyBudget: '6k–20k triangles (fabric + wood PBR)',
    notes: 'Headboard at -Z, foot of bed toward +Z. Keeps existing room bounds.',
  },
  vegetation_tree: {
    slotId: 'vegetation_tree',
    category: 'vegetation',
    displayName: 'Specimen Broadleaf Tree',
    locationLabel: 'Alder Lane Lawn Specimen',
    expectedPath: '/assets/vegetation/specimen_tree.glb',
    targetWidth: 4.6,
    targetHeight: 5.8,
    targetDepth: 4.6,
    recommendedPolyBudget: '4k–14k triangles (alpha-tested leaf cards + bark)',
    notes: 'Grounded at trunk base y = 0. Replaces central lawn hero specimen.',
  },
};

/**
 * Pure uniform bounding-box normalizer that fits any imported environment GLB
 * into its real-world target footprint without stretching proportions and
 * grounds its lowest vertex flush on y = 0.
 */
export function computeEnvironmentNormalization(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  spec: Pick<EnvironmentAssetSpec, 'targetWidth' | 'targetHeight' | 'targetDepth'>,
): EnvironmentModelNormalization {
  const sizeX = Math.max(0.01, maxX - minX);
  const sizeY = Math.max(0.01, maxY - minY);
  const sizeZ = Math.max(0.01, maxZ - minZ);

  const scaleX = spec.targetWidth / sizeX;
  const scaleY = spec.targetHeight / sizeY;
  const scaleZ = spec.targetDepth / sizeZ;
  // Uniform scale preserves exact sculpted proportions while fitting the slot footprint
  const scale = Math.min(scaleX, scaleY, scaleZ);

  return {
    scale,
    offsetX: -((minX + maxX) * 0.5) * scale,
    offsetY: -minY * scale,
    offsetZ: -((minZ + maxZ) * 0.5) * scale,
  };
}

/**
 * Parses environment override entries from manifest JSON without inventing URLs.
 */
export function parseEnvironmentManifest(raw: unknown): EnvironmentAssetManifest {
  const slots: Partial<Record<EnvironmentAssetSlotId, string | null>> = {};
  for (const id of ENVIRONMENT_ASSET_ORDER) {
    slots[id] = null;
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const envRaw =
      obj.environmentSlots && typeof obj.environmentSlots === 'object'
        ? (obj.environmentSlots as Record<string, unknown>)
        : obj.environmentOverrides && typeof obj.environmentOverrides === 'object'
          ? (obj.environmentOverrides as Record<string, unknown>)
          : {};

    for (const id of ENVIRONMENT_ASSET_ORDER) {
      const entry = envRaw[id];
      if (typeof entry === 'string' && entry.trim()) {
        slots[id] = entry.trim();
      } else if (
        entry &&
        typeof entry === 'object' &&
        typeof (entry as { url?: unknown }).url === 'string' &&
        (entry as { url: string }).url.trim()
      ) {
        slots[id] = (entry as { url: string }).url.trim();
      }
    }
  }

  return {
    schemaVersion: 2,
    directories: { ...ASSET_DIRECTORY_LAYOUT },
    environmentSlots: slots,
  };
}

export function createInitialEnvironmentAssetStatusMap(): Record<
  EnvironmentAssetSlotId,
  EnvironmentAssetStatus
> {
  const out = {} as Record<EnvironmentAssetSlotId, EnvironmentAssetStatus>;
  for (const id of ENVIRONMENT_ASSET_ORDER) {
    out[id] = {
      slotId: id,
      state: 'procedural_fallback',
      sourceLabel: 'Procedural Geometry (GLB Optional)',
      meshCount: 0,
      triangleEstimate: 0,
    };
  }
  return out;
}

/**
 * Reusable Environment GLB/glTF Asset Pipeline.
 * Binds live scene anchor groups (vehicles, furniture, vegetation) to optional external
 * GLB assets with real-world bounding-box grounding, PBR texture anisotropy calibration,
 * shadow flags, and clean GPU disposal on swap or revert.
 */
export class EnvironmentAssetPipeline {
  private readonly loader: GLTFLoader;
  private readonly maxAnisotropy: number;
  private readonly anchors = new Map<EnvironmentAssetSlotId, EnvironmentAnchorBinding>();
  private readonly activeAssets = new Map<EnvironmentAssetSlotId, LoadedEnvironmentAsset>();

  constructor(renderer: THREE.WebGLRenderer) {
    this.loader = new GLTFLoader();
    this.maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  public registerAnchor(binding: EnvironmentAnchorBinding): void {
    this.anchors.set(binding.slotId, binding);
  }

  public async loadManifest(url = '/assets/manifest.json'): Promise<EnvironmentAssetManifest> {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) return parseEnvironmentManifest(null);
      const data: unknown = await res.json();
      return parseEnvironmentManifest(data);
    } catch {
      return parseEnvironmentManifest(null);
    }
  }

  public async loadSlotFromUrl(
    slotId: EnvironmentAssetSlotId,
    url: string,
    sourceLabel?: string,
  ): Promise<LoadedEnvironmentAsset> {
    const gltf = await this.loader.loadAsync(url);
    const prepared = this.prepareEnvironmentGltf(slotId, gltf, sourceLabel ?? url);
    this.attachToAnchor(slotId, prepared);
    return prepared;
  }

  public async loadSlotFromFile(
    slotId: EnvironmentAssetSlotId,
    file: File,
  ): Promise<LoadedEnvironmentAsset> {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
      throw new Error('Please choose a .glb or .gltf 3D environment asset file.');
    }
    const buffer = await file.arrayBuffer();
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      this.loader.parse(buffer, '', resolve, reject);
    });
    const prepared = this.prepareEnvironmentGltf(slotId, gltf, file.name);
    this.attachToAnchor(slotId, prepared);
    return prepared;
  }

  public revertSlot(slotId: EnvironmentAssetSlotId): void {
    const existing = this.activeAssets.get(slotId);
    const binding = this.anchors.get(slotId);
    if (existing) {
      if (binding && existing.scene.parent === binding.anchorGroup) {
        binding.anchorGroup.remove(existing.scene);
      }
      existing.dispose();
      this.activeAssets.delete(slotId);
    }
    if (binding) {
      binding.fallbackObject.visible = true;
    }
  }

  private attachToAnchor(slotId: EnvironmentAssetSlotId, asset: LoadedEnvironmentAsset): void {
    this.revertSlot(slotId);
    const binding = this.anchors.get(slotId);
    if (binding) {
      binding.fallbackObject.visible = false;
      binding.anchorGroup.add(asset.scene);
    }
    this.activeAssets.set(slotId, asset);
  }

  private prepareEnvironmentGltf(
    slotId: EnvironmentAssetSlotId,
    gltf: GLTF,
    sourceLabel: string,
  ): LoadedEnvironmentAsset {
    const spec = ENVIRONMENT_ASSET_SPECS[slotId];
    const root = gltf.scene;
    let meshCount = 0;
    let triangleEstimate = 0;
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      meshCount++;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (mesh.geometry) {
        geometries.add(mesh.geometry);
        const index = mesh.geometry.index;
        const pos = mesh.geometry.attributes.position;
        if (index) triangleEstimate += Math.floor(index.count / 3);
        else if (pos) triangleEstimate += Math.floor(pos.count / 3);
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) continue;
        materials.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        if (std.isMeshStandardMaterial) {
          for (const tex of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.aoMap]) {
            if (tex) tex.anisotropy = this.maxAnisotropy;
          }
          if (spec.category === 'vegetation' && (std.alphaMap || std.transparent)) {
            std.alphaTest = Math.max(std.alphaTest, 0.35);
            std.side = THREE.DoubleSide;
          }
        }
      }
    });

    if (meshCount === 0) {
      throw new Error(`No renderable meshes were found inside "${sourceLabel}".`);
    }

    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const norm = computeEnvironmentNormalization(
      box.min.x,
      box.max.x,
      box.min.y,
      box.max.y,
      box.min.z,
      box.max.z,
      spec,
    );

    const wrapper = new THREE.Group();
    wrapper.name = `GltfEnv_${slotId}`;
    root.scale.setScalar(norm.scale);
    root.position.set(norm.offsetX, norm.offsetY, norm.offsetZ);
    wrapper.add(root);

    return {
      slotId,
      sourceLabel,
      scene: wrapper,
      meshCount,
      triangleEstimate,
      dispose: () => {
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => {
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

  public dispose(): void {
    for (const slotId of Array.from(this.activeAssets.keys())) {
      this.revertSlot(slotId);
    }
    this.anchors.clear();
  }
}
