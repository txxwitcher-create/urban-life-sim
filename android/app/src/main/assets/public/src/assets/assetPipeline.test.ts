import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTER_ASSET_ORDER,
  CHARACTER_ASSET_REQUIREMENTS,
  computeModelNormalization,
  createInitialAssetStatusMap,
  parseAssetManifest,
  resolveAnimationClipNames,
  resolveFacialMorphTargets,
  resolveHumanoidBones,
} from './assetPipeline';
import {
  ASSET_DIRECTORY_LAYOUT,
  ENVIRONMENT_ASSET_ORDER,
  ENVIRONMENT_ASSET_SPECS,
  computeEnvironmentNormalization,
  createInitialEnvironmentAssetStatusMap,
  parseEnvironmentManifest,
} from './environmentAssetPipeline';

test('asset manifest preserves canonical locked character ages (26 / 35 / 35 / 30) and never silently fabricates GLBs', () => {
  const parsed = parseAssetManifest({
    schemaVersion: 1,
    characters: {
      protagonist: { lockedAge: 99, url: null },
      neighbor: { lockedAge: 24, url: null },
      resident: { lockedAge: 28, url: null },
      housekeeper: { lockedAge: 32, url: null },
    },
  });

  // Reference-sheet ages (24/28/32) must NEVER override canonical project ages
  assert.equal(parsed.characters.protagonist?.lockedAge, 26);
  assert.equal(parsed.characters.neighbor?.lockedAge, 35);
  assert.equal(parsed.characters.resident?.lockedAge, 35);
  assert.equal(parsed.characters.housekeeper?.lockedAge, 30);

  // Missing GLB URLs stay null and initial statuses honestly report procedural fallback
  for (const id of CHARACTER_ASSET_ORDER) {
    assert.equal(parsed.characters[id]?.url, null);
  }
  const statuses = createInitialAssetStatusMap();
  assert.equal(statuses.protagonist.state, 'procedural_fallback');
  assert.equal(CHARACTER_ASSET_REQUIREMENTS.neighbor.lockedAge, 35);
});

test('humanoid bone resolver matches Mixamo, ReadyPlayerMe, and Rigify conventions', () => {
  const mixamo = resolveHumanoidBones([
    'mixamorigHips',
    'mixamorigSpine',
    'mixamorigSpine2',
    'mixamorigNeck',
    'mixamorigHead',
    'LeftEye',
    'RightEye',
  ]);
  assert.equal(mixamo.hips, 'mixamorigHips');
  assert.equal(mixamo.chest, 'mixamorigSpine2');
  assert.equal(mixamo.neck, 'mixamorigNeck');
  assert.equal(mixamo.head, 'mixamorigHead');
  assert.equal(mixamo.leftEye, 'LeftEye');
  assert.equal(mixamo.rightEye, 'RightEye');

  const vrm = resolveHumanoidBones(['J_Bip_C_Hips', 'J_Bip_C_Chest', 'J_Bip_C_Head']);
  assert.equal(vrm.hips, 'J_Bip_C_Hips');
  assert.equal(vrm.chest, 'J_Bip_C_Chest');
  assert.equal(vrm.head, 'J_Bip_C_Head');
});

test('animation clip resolver classifies standard Idle, Walk, Run, Sit, Talk, and Gesture clips', () => {
  const resolved = resolveAnimationClipNames([
    'Breathing_Idle',
    'Standard_Walking',
    'Athletic_Running',
    'Chair_Sitting',
    'Casual_Talking',
    'Friendly_Wave',
  ]);
  assert.equal(resolved.idle, 'Breathing_Idle');
  assert.equal(resolved.walk, 'Standard_Walking');
  assert.equal(resolved.run, 'Athletic_Running');
  assert.equal(resolved.sit, 'Chair_Sitting');
  assert.equal(resolved.talk, 'Casual_Talking');
  assert.equal(resolved.gesture, 'Friendly_Wave');
});

test('facial morph target resolver binds ARKit blendshapes accurately', () => {
  const bound = resolveFacialMorphTargets({
    eyeBlinkLeft: 0,
    eyeBlinkRight: 1,
    jawOpen: 2,
    mouthSmileLeft: 3,
    mouthSmileRight: 4,
    browInnerUp: 5,
    mouthFunnel: 6,
  });
  assert.equal(bound.blinkLeft, 'eyeBlinkLeft');
  assert.equal(bound.blinkRight, 'eyeBlinkRight');
  assert.equal(bound.jawOpen, 'jawOpen');
  assert.equal(bound.smileLeft, 'mouthSmileLeft');
  assert.equal(bound.smileRight, 'mouthSmileRight');
  assert.equal(bound.browInnerUp, 'browInnerUp');
  assert.equal(bound.mouthFunnel, 'mouthFunnel');
});

test('model normalization grounds feet at y = 0 and scales to exact locked real-world height', () => {
  // E.g. a Mixamo FBX->GLB exported in centimeters (minY = -2, maxY = 178)
  const norm = computeModelNormalization(-2, 178, 1.82);
  assert.ok(Math.abs(norm.scale - 1.82 / 180) < 1e-6);
  // minY * scale + yOffset === 0
  assert.ok(Math.abs(-2 * norm.scale + norm.yOffset) < 1e-6);
  // maxY * scale + yOffset === 1.82
  assert.ok(Math.abs(178 * norm.scale + norm.yOffset - 1.82) < 1e-6);
});

test('environment asset normalization fits target footprint uniformly and grounds base at y = 0', () => {
  const spec = ENVIRONMENT_ASSET_SPECS.vehicle_sedan;
  // Raw GLB exported in centimeters: width 182, height 144, depth 442, shifted off-center
  const norm = computeEnvironmentNormalization(10, 192, -5, 139, -200, 242, spec);
  assert.ok(Math.abs(norm.scale - 0.01) < 1e-6);
  // Grounded at y = 0: minY * scale + offsetY === 0
  assert.ok(Math.abs(-5 * norm.scale + norm.offsetY) < 1e-6);
  // Horizontally centered: centerX * scale + offsetX === 0 and centerZ * scale + offsetZ === 0
  assert.ok(Math.abs(101 * norm.scale + norm.offsetX) < 1e-6);
  assert.ok(Math.abs(21 * norm.scale + norm.offsetZ) < 1e-6);
});

test('environment manifest exposes clean asset directories and never fabricates missing GLB URLs', () => {
  const parsed = parseEnvironmentManifest({
    schemaVersion: 1,
    directories: ASSET_DIRECTORY_LAYOUT,
    environmentSlots: {
      vehicle_sedan: null,
      furniture_sofa: '  /assets/furniture/custom_sofa.glb  ',
      furniture_bed: '   ',
    },
  });

  assert.equal(parsed.directories.characters, '/assets/characters/');
  assert.equal(parsed.directories.buildings, '/assets/buildings/');
  assert.equal(parsed.directories.vegetation, '/assets/vegetation/');
  assert.equal(parsed.environmentSlots.vehicle_sedan, null);
  assert.equal(parsed.environmentSlots.furniture_sofa, '/assets/furniture/custom_sofa.glb');
  assert.equal(parsed.environmentSlots.furniture_bed, null);
  assert.equal(parsed.environmentSlots.vegetation_tree, null);

  const initialStatuses = createInitialEnvironmentAssetStatusMap();
  assert.equal(ENVIRONMENT_ASSET_ORDER.length, 6);
  for (const slotId of ENVIRONMENT_ASSET_ORDER) {
    assert.equal(initialStatuses[slotId].state, 'procedural_fallback');
    assert.equal(initialStatuses[slotId].meshCount, 0);
  }
});
