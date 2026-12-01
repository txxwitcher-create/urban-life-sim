import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createNeighborhoodZones,
  findActiveZone,
  groundHeightAt,
  PLAYABLE_WORLD_BOUNDS,
  resolveCircleCollisions,
} from './collision';
import type { ColliderBox } from './types';

test('resolveCircleCollisions blocks walking through walls and slides cleanly', () => {
  const wall: ColliderBox = {
    id: 'wall-1',
    minX: -5,
    maxX: 5,
    minZ: -1.2,
    maxZ: -0.8,
    category: 'wall',
  };

  const res = resolveCircleCollisions({
    x: 0,
    z: -0.65,
    radius: 0.32,
    colliders: [wall],
    openDoorIds: new Set(),
  });

  assert.equal(res.collided, true);
  assert.ok(res.z >= -0.8 + 0.319, `Expected z pushed out >= -0.48, got ${res.z}`);
  assert.deepEqual(res.hitCategories, ['wall']);
});

test('closed doors block movement while open doors allow passage', () => {
  const doorCollider: ColliderBox = {
    id: 'door-col-b1-front',
    doorId: 'b1-front',
    minX: -13.65,
    maxX: -12.35,
    minZ: -1.15,
    maxZ: -0.85,
    category: 'door',
  };

  const blocked = resolveCircleCollisions({
    x: -13,
    z: -1.0,
    radius: 0.32,
    colliders: [doorCollider],
    openDoorIds: new Set(),
  });
  assert.equal(blocked.collided, true);
  assert.ok(blocked.hitCategories.includes('door'));

  const openPass = resolveCircleCollisions({
    x: -13,
    z: -1.0,
    radius: 0.32,
    colliders: [doorCollider],
    openDoorIds: new Set(['b1-front']),
  });
  assert.equal(openPass.collided, false);
  assert.equal(openPass.x, -13);
  assert.equal(openPass.z, -1.0);
});

test('playable world bounds clamp player inside neighborhood perimeter', () => {
  const res = resolveCircleCollisions({
    x: 100,
    z: -100,
    radius: 0.35,
    colliders: [],
    openDoorIds: new Set(),
  });
  assert.equal(res.collided, true);
  assert.equal(res.x, PLAYABLE_WORLD_BOUNDS.maxX - 0.35);
  assert.equal(res.z, PLAYABLE_WORLD_BOUNDS.minZ + 0.35);
});

test('all three buildings and every required interior room are mapped in zone registry', () => {
  const zones = createNeighborhoodZones();

  // Building 1: Player's House
  assert.equal(findActiveZone(-15.5, -3.2, zones).roomLabel, 'Living Room');
  assert.equal(findActiveZone(-10.2, -3.2, zones).roomLabel, 'Kitchen');
  assert.equal(findActiveZone(-13.0, -6.2, zones).roomLabel, 'Hallway');
  assert.equal(findActiveZone(-15.5, -8.5, zones).roomLabel, 'Bedroom');
  assert.equal(findActiveZone(-10.0, -8.5, zones).roomLabel, 'Bathroom');

  // Building 2: Neighbor's House
  assert.equal(findActiveZone(10.2, -3.2, zones).roomLabel, 'Living Room');
  assert.equal(findActiveZone(15.5, -3.2, zones).roomLabel, 'Kitchen');
  assert.equal(findActiveZone(13.0, -6.2, zones).roomLabel, 'Hallway');
  assert.equal(findActiveZone(15.5, -8.5, zones).roomLabel, 'Bedroom');
  assert.equal(findActiveZone(10.0, -8.5, zones).roomLabel, 'Bathroom');
  assert.equal(findActiveZone(20.5, -2.5, zones).roomLabel, 'Garden Patio');

  // Building 3: Shared Residence (2 separate bedrooms + storage)
  assert.equal(findActiveZone(-3.5, 17.8, zones).roomLabel, 'Living Area');
  assert.equal(findActiveZone(2.0, 17.8, zones).roomLabel, 'Kitchen');
  assert.equal(findActiveZone(5.5, 17.8, zones).roomLabel, 'Storage & Utility');
  assert.equal(findActiveZone(0.0, 20.7, zones).roomLabel, 'Hallway');
  assert.equal(findActiveZone(-4.5, 23.2, zones).roomLabel, 'West Bedroom');
  assert.equal(findActiveZone(0.0, 23.2, zones).roomLabel, 'Shared Bathroom');
  assert.equal(findActiveZone(4.5, 23.2, zones).roomLabel, 'East Bedroom');

  // Outdoor street & sidewalk
  assert.equal(findActiveZone(0, 9.0, zones).roomLabel, 'Alder Lane Road');
  assert.equal(findActiveZone(0, 4.8, zones).roomLabel, 'Sidewalk');
  assert.equal(groundHeightAt(-15.5, -3.2, zones), 0.185);
  assert.equal(groundHeightAt(0, 9.0, zones), 0.025);
});
