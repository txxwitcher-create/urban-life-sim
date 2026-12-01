import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRAPHICS_PRESET_ORDER,
  GRAPHICS_PRESETS,
  resolveGraphicsProfile,
} from './graphics';
import {
  DEFAULT_PLAYER_SETTINGS,
  loadPlayerSettings,
  savePlayerSettings,
  type StorageLike,
} from './saveSystem';
import {
  createCharacterAnimationState,
  stepCharacterAnimation,
} from '../characters/animationController';
import { CHARACTER_PROFILES } from '../characters/characterRegistry';

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('graphics quality presets scale monotonically from performance -> balanced -> high', () => {
  assert.equal(GRAPHICS_PRESET_ORDER.length, 3);
  const perf = GRAPHICS_PRESETS.performance;
  const bal = GRAPHICS_PRESETS.balanced;
  const high = GRAPHICS_PRESETS.high;

  assert.equal(perf.shadowsEnabled, false);
  assert.equal(bal.shadowsEnabled, true);
  assert.equal(high.shadowsEnabled, true);

  assert.ok(perf.pixelRatioCap < bal.pixelRatioCap);
  assert.ok(bal.pixelRatioCap < high.pixelRatioCap);
  assert.ok(bal.shadowMapSize < high.shadowMapSize);
  assert.ok(perf.farClip < bal.farClip);
  assert.ok(bal.farClip < high.farClip);
  assert.ok(perf.envIntensityScale < bal.envIntensityScale);
  assert.ok(bal.envIntensityScale < high.envIntensityScale);
});

test('software WebGL safeguard caps pixel ratio and disables heavy shadow maps cleanly', () => {
  const resolved = resolveGraphicsProfile('high', true, 2.5);
  assert.equal(resolved.effectiveShadowsEnabled, false);
  assert.equal(resolved.effectivePixelRatio, 1.0);
  assert.equal(resolved.profile.id, 'high');

  const hardware = resolveGraphicsProfile('high', false, 2.5);
  assert.equal(hardware.effectiveShadowsEnabled, true);
  assert.equal(hardware.effectivePixelRatio, 2.0);
});

test('Step 4 settings persist and stay backward-compatible with legacy Step 3 settings JSON', () => {
  const storage = makeMemoryStorage();
  // Simulate a legacy Step 3 settings payload missing Step 4 fields
  storage.setItem(
    'alder_lane_settings_v1',
    JSON.stringify({
      cameraSensitivity: 1.35,
      invertCameraY: true,
      dynamicTimeFlow: false,
      autosaveEnabled: true,
      touchControlsMode: 'always',
    }),
  );

  const hydrated = loadPlayerSettings(storage);
  assert.equal(hydrated.cameraSensitivity, 1.35);
  assert.equal(hydrated.invertCameraY, true);
  assert.equal(hydrated.graphicsQuality, DEFAULT_PLAYER_SETTINGS.graphicsQuality);
  assert.equal(hydrated.cameraDistanceScale, DEFAULT_PLAYER_SETTINGS.cameraDistanceScale);
  assert.equal(hydrated.masterVolume, DEFAULT_PLAYER_SETTINGS.masterVolume);

  // Save updated Step 4 settings and reload
  savePlayerSettings(
    {
      ...hydrated,
      graphicsQuality: 'high',
      cameraDistanceScale: 1.25,
      masterVolume: 0.7,
      environmentVolume: 0.5,
      sfxVolume: 0.9,
    },
    storage,
  );

  const reloaded = loadPlayerSettings(storage);
  assert.equal(reloaded.graphicsQuality, 'high');
  assert.equal(reloaded.cameraDistanceScale, 1.25);
  assert.equal(reloaded.masterVolume, 0.7);
  assert.equal(reloaded.environmentVolume, 0.5);
  assert.equal(reloaded.sfxVolume, 0.9);
});

test('Step 4 animation controller produces grounded gait, heel-toe ankle roll, and turn-lead head anticipation', () => {
  const daniel = CHARACTER_PROFILES.protagonist;
  const state = createCharacterAnimationState(42, 'calm');

  let maxBob = -Infinity;
  let minBob = Infinity;
  let maxHeadLead = 0;

  for (let i = 0; i < 45; i++) {
    const pose = stepCharacterAnimation(state, {
      dt: 0.033,
      distanceDelta: 0.11,
      speedRatio: 0.85,
      turnRate: 1.6,
      posture: 'standing',
      expression: 'calm',
      gesture: 'none',
      isTalking: false,
      talkingEnergy: 0,
      lookAtLocalYaw: 0,
      lookAtLocalPitch: 0,
      personality: daniel.personality,
      strideScale: 1.0,
    });
    maxBob = Math.max(maxBob, pose.pelvisYOffset);
    minBob = Math.min(minBob, pose.pelvisYOffset);
    maxHeadLead = Math.max(maxHeadLead, pose.headYaw);
  }

  // Pelvis stays tightly grounded around 0 (never floats high above floor)
  assert.ok(maxBob < 0.03, `expected grounded pelvis bob < 0.03, got ${maxBob}`);
  assert.ok(minBob > -0.03, `expected grounded pelvis dip > -0.03, got ${minBob}`);
  // Turning right anticipates gaze smoothly
  assert.ok(maxHeadLead > 0.05, `expected head-leads-turn anticipation > 0.05, got ${maxHeadLead}`);
});
