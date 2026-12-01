import type { ColliderBox, RoomZone, SurfaceType } from './types';

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const PLAYABLE_WORLD_BOUNDS: WorldBounds = {
  minX: -30,
  maxX: 30,
  minZ: -20,
  maxZ: 32,
};

export interface CollisionInput {
  x: number;
  z: number;
  radius: number;
  colliders: readonly ColliderBox[];
  openDoorIds: ReadonlySet<string>;
  bounds?: WorldBounds;
}

export interface CollisionResult {
  x: number;
  z: number;
  collided: boolean;
  hitCategories: string[];
}

/**
 * Resolves a 2D circle (player footprint) against all active AABB colliders
 * with multi-pass iterative push-out so sliding along corners and doorways stays smooth.
 */
export function resolveCircleCollisions(input: CollisionInput): CollisionResult {
  const bounds = input.bounds ?? PLAYABLE_WORLD_BOUNDS;
  const r = input.radius;
  let x = Math.max(bounds.minX + r, Math.min(bounds.maxX - r, input.x));
  let z = Math.max(bounds.minZ + r, Math.min(bounds.maxZ - r, input.z));
  let collided = x !== input.x || z !== input.z;
  const hitCategories: string[] = [];

  for (let pass = 0; pass < 3; pass++) {
    let passHit = false;
    for (let i = 0; i < input.colliders.length; i++) {
      const box = input.colliders[i];
      if (box.doorId && input.openDoorIds.has(box.doorId)) {
        continue;
      }

      // Closest point on AABB to circle center
      const closestX = Math.max(box.minX, Math.min(x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));

      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < r * r) {
        collided = true;
        passHit = true;
        if (!hitCategories.includes(box.category)) {
          hitCategories.push(box.category);
        }

        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = r - dist;
          x += (dx / dist) * overlap;
          z += (dz / dist) * overlap;
        } else {
          // Circle center is inside the AABB: push out along shallowest axis
          const penLeft = Math.abs(x - box.minX);
          const penRight = Math.abs(box.maxX - x);
          const penTop = Math.abs(z - box.minZ);
          const penBottom = Math.abs(box.maxZ - z);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);

          if (minPen === penLeft) {
            x = box.minX - r;
          } else if (minPen === penRight) {
            x = box.maxX + r;
          } else if (minPen === penTop) {
            z = box.minZ - r;
          } else {
            z = box.maxZ + r;
          }
        }
      }
    }
    if (!passHit) break;
  }

  x = Math.max(bounds.minX + r, Math.min(bounds.maxX - r, x));
  z = Math.max(bounds.minZ + r, Math.min(bounds.maxZ - r, z));

  return { x, z, collided, hitCategories };
}

/**
 * Determines which room or outdoor area the player is currently standing in.
 * Indoor rooms take precedence over broader outdoor zones.
 */
export function findActiveZone(
  x: number,
  z: number,
  zones: readonly RoomZone[],
): RoomZone {
  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i];
    if (
      zone.isIndoor &&
      x >= zone.minX &&
      x <= zone.maxX &&
      z >= zone.minZ &&
      z <= zone.maxZ
    ) {
      return zone;
    }
  }

  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i];
    if (
      !zone.isIndoor &&
      x >= zone.minX &&
      x <= zone.maxX &&
      z >= zone.minZ &&
      z <= zone.maxZ
    ) {
      return zone;
    }
  }

  // Fallback outdoor surface detection
  const surface: SurfaceType =
    z >= 6.0 && z <= 12.0
      ? 'asphalt'
      : (z >= 3.8 && z <= 5.9) || (z >= 12.1 && z <= 14.0)
        ? 'concrete'
        : 'grass';

  const roomLabel =
    surface === 'asphalt'
      ? 'Alder Lane Road'
      : surface === 'concrete'
        ? 'Sidewalk'
        : 'Neighborhood Grounds';

  return {
    id: 'outdoor-default',
    buildingId: 'exterior',
    buildingLabel: 'Alder Lane',
    roomLabel,
    surface,
    floorY: surface === 'asphalt' ? 0.025 : surface === 'concrete' ? 0.08 : 0,
    minX: PLAYABLE_WORLD_BOUNDS.minX,
    maxX: PLAYABLE_WORLD_BOUNDS.maxX,
    minZ: PLAYABLE_WORLD_BOUNDS.minZ,
    maxZ: PLAYABLE_WORLD_BOUNDS.maxZ,
    isIndoor: false,
  };
}

/**
 * Computes exact walkable floor height at world (x, z) including porches, sidewalks, road, and interiors.
 */
export function groundHeightAt(
  x: number,
  z: number,
  zones: readonly RoomZone[],
): number {
  const zone = findActiveZone(x, z, zones);
  return zone.floorY;
}

/**
 * Canonical room & porch zones for all three buildings (pure data shared by renderer and unit tests).
 */
export function createNeighborhoodZones(): RoomZone[] {
  return [
    // --- BUILDING 1: 12 Alder Lane (Player's Modern House) ---
    // Footprint: X [-18.5, -7.5], Z [-11.0, -1.0], interior floorY = 0.185
    {
      id: 'b1-living',
      buildingId: 'house1',
      buildingLabel: '12 Alder Lane (Your House)',
      roomLabel: 'Living Room',
      surface: 'wood',
      floorY: 0.185,
      minX: -18.3,
      maxX: -13.0,
      minZ: -5.6,
      maxZ: -1.1,
      isIndoor: true,
    },
    {
      id: 'b1-kitchen',
      buildingId: 'house1',
      buildingLabel: '12 Alder Lane (Your House)',
      roomLabel: 'Kitchen',
      surface: 'wood',
      floorY: 0.185,
      minX: -13.0,
      maxX: -7.7,
      minZ: -5.6,
      maxZ: -1.1,
      isIndoor: true,
    },
    {
      id: 'b1-hallway',
      buildingId: 'house1',
      buildingLabel: '12 Alder Lane (Your House)',
      roomLabel: 'Hallway',
      surface: 'wood',
      floorY: 0.185,
      minX: -18.3,
      maxX: -7.7,
      minZ: -7.0,
      maxZ: -5.6,
      isIndoor: true,
    },
    {
      id: 'b1-bedroom',
      buildingId: 'house1',
      buildingLabel: '12 Alder Lane (Your House)',
      roomLabel: 'Bedroom',
      surface: 'wood',
      floorY: 0.185,
      minX: -18.3,
      maxX: -12.8,
      minZ: -10.8,
      maxZ: -7.0,
      isIndoor: true,
    },
    {
      id: 'b1-bathroom',
      buildingId: 'house1',
      buildingLabel: '12 Alder Lane (Your House)',
      roomLabel: 'Bathroom',
      surface: 'tile',
      floorY: 0.185,
      minX: -12.8,
      maxX: -7.7,
      minZ: -10.8,
      maxZ: -7.0,
      isIndoor: true,
    },
    {
      id: 'b1-porch',
      buildingId: 'house1',
      buildingLabel: '12 Alder Lane (Your House)',
      roomLabel: 'Front Porch',
      surface: 'concrete',
      floorY: 0.14,
      minX: -15.5,
      maxX: -10.5,
      minZ: -1.1,
      maxZ: 0.9,
      isIndoor: false,
    },

    // --- BUILDING 2: 14 Alder Lane (Neighbor's House) ---
    // Footprint: X [7.5, 18.5], Z [-11.0, -1.0], interior floorY = 0.185
    {
      id: 'b2-living',
      buildingId: 'house2',
      buildingLabel: "14 Alder Lane (Neighbor's House)",
      roomLabel: 'Living Room',
      surface: 'wood',
      floorY: 0.185,
      minX: 7.7,
      maxX: 13.0,
      minZ: -5.6,
      maxZ: -1.1,
      isIndoor: true,
    },
    {
      id: 'b2-kitchen',
      buildingId: 'house2',
      buildingLabel: "14 Alder Lane (Neighbor's House)",
      roomLabel: 'Kitchen',
      surface: 'wood',
      floorY: 0.185,
      minX: 13.0,
      maxX: 18.3,
      minZ: -5.6,
      maxZ: -1.1,
      isIndoor: true,
    },
    {
      id: 'b2-hallway',
      buildingId: 'house2',
      buildingLabel: "14 Alder Lane (Neighbor's House)",
      roomLabel: 'Hallway',
      surface: 'wood',
      floorY: 0.185,
      minX: 7.7,
      maxX: 18.3,
      minZ: -7.0,
      maxZ: -5.6,
      isIndoor: true,
    },
    {
      id: 'b2-bathroom',
      buildingId: 'house2',
      buildingLabel: "14 Alder Lane (Neighbor's House)",
      roomLabel: 'Bathroom',
      surface: 'tile',
      floorY: 0.185,
      minX: 7.7,
      maxX: 12.4,
      minZ: -10.8,
      maxZ: -7.0,
      isIndoor: true,
    },
    {
      id: 'b2-bedroom',
      buildingId: 'house2',
      buildingLabel: "14 Alder Lane (Neighbor's House)",
      roomLabel: 'Bedroom',
      surface: 'wood',
      floorY: 0.185,
      minX: 12.4,
      maxX: 18.3,
      minZ: -10.8,
      maxZ: -7.0,
      isIndoor: true,
    },
    {
      id: 'b2-patio',
      buildingId: 'house2',
      buildingLabel: "14 Alder Lane (Neighbor's House)",
      roomLabel: 'Garden Patio',
      surface: 'concrete',
      floorY: 0.12,
      minX: 18.5,
      maxX: 23.0,
      minZ: -5.8,
      maxZ: 0.6,
      isIndoor: false,
    },
    {
      id: 'b2-porch',
      buildingId: 'house2',
      buildingLabel: "14 Alder Lane (Neighbor's House)",
      roomLabel: 'Front Porch',
      surface: 'concrete',
      floorY: 0.14,
      minX: 10.5,
      maxX: 15.5,
      minZ: -1.1,
      maxZ: 0.9,
      isIndoor: false,
    },

    // --- BUILDING 3: 15 Alder Lane (Shared Residence) ---
    // Footprint: X [-7.0, 7.0], Z [15.5, 25.5], facing North (door at Z = 15.5)
    {
      id: 'b3-living',
      buildingId: 'house3',
      buildingLabel: '15 Alder Lane (Shared Residence)',
      roomLabel: 'Living Area',
      surface: 'wood',
      floorY: 0.185,
      minX: -6.8,
      maxX: -0.4,
      minZ: 15.6,
      maxZ: 20.0,
      isIndoor: true,
    },
    {
      id: 'b3-kitchen',
      buildingId: 'house3',
      buildingLabel: '15 Alder Lane (Shared Residence)',
      roomLabel: 'Kitchen',
      surface: 'wood',
      floorY: 0.185,
      minX: -0.4,
      maxX: 4.3,
      minZ: 15.6,
      maxZ: 20.0,
      isIndoor: true,
    },
    {
      id: 'b3-storage',
      buildingId: 'house3',
      buildingLabel: '15 Alder Lane (Shared Residence)',
      roomLabel: 'Storage & Utility',
      surface: 'tile',
      floorY: 0.185,
      minX: 4.3,
      maxX: 6.8,
      minZ: 15.6,
      maxZ: 20.0,
      isIndoor: true,
    },
    {
      id: 'b3-hallway',
      buildingId: 'house3',
      buildingLabel: '15 Alder Lane (Shared Residence)',
      roomLabel: 'Hallway',
      surface: 'wood',
      floorY: 0.185,
      minX: -6.8,
      maxX: 6.8,
      minZ: 20.0,
      maxZ: 21.5,
      isIndoor: true,
    },
    {
      id: 'b3-bedroom-a',
      buildingId: 'house3',
      buildingLabel: '15 Alder Lane (Shared Residence)',
      roomLabel: 'West Bedroom',
      surface: 'wood',
      floorY: 0.185,
      minX: -6.8,
      maxX: -2.0,
      minZ: 21.5,
      maxZ: 25.3,
      isIndoor: true,
    },
    {
      id: 'b3-bathroom',
      buildingId: 'house3',
      buildingLabel: '15 Alder Lane (Shared Residence)',
      roomLabel: 'Shared Bathroom',
      surface: 'tile',
      floorY: 0.185,
      minX: -2.0,
      maxX: 2.0,
      minZ: 21.5,
      maxZ: 25.3,
      isIndoor: true,
    },
    {
      id: 'b3-bedroom-b',
      buildingId: 'house3',
      buildingLabel: '15 Alder Lane (Shared Residence)',
      roomLabel: 'East Bedroom',
      surface: 'wood',
      floorY: 0.185,
      minX: 2.0,
      maxX: 6.8,
      minZ: 21.5,
      maxZ: 25.3,
      isIndoor: true,
    },
    {
      id: 'b3-porch',
      buildingId: 'house3',
      buildingLabel: '15 Alder Lane (Shared Residence)',
      roomLabel: 'Front Deck',
      surface: 'wood',
      floorY: 0.14,
      minX: -6.8,
      maxX: 2.0,
      minZ: 13.8,
      maxZ: 15.6,
      isIndoor: false,
    },
  ];
}
