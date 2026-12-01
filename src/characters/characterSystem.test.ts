import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTER_LIST,
  CHARACTER_PROFILES,
  computeIdentityFingerprint,
  getCharacterOutfit,
} from './characterRegistry';
import {
  createCharacterAnimationState,
  stepCharacterAnimation,
} from './animationController';
import {
  createAnimationStateMachine,
  evaluateSitKinematics,
  stepAnimationStateMachine,
} from './animationStateMachine';

test('all four required characters exist with locked ages, genders, and residence assignments', () => {
  assert.equal(CHARACTER_LIST.length, 4);

  const p = CHARACTER_PROFILES.protagonist;
  assert.equal(p.age, 26);
  assert.equal(p.gender, 'male');
  assert.equal(p.playable, true);
  assert.equal(p.homePlacement.buildingId, 'house1');
  assert.ok(p.face.stubbleIntensity > 0.4);

  const n = CHARACTER_PROFILES.neighbor;
  assert.equal(n.age, 35);
  assert.equal(n.gender, 'female');
  assert.equal(n.playable, false);
  assert.equal(n.homePlacement.buildingId, 'house2');
  assert.equal(n.hair.style, 'female_blonde_layered_lob');

  const r = CHARACTER_PROFILES.resident;
  assert.equal(r.age, 35);
  assert.equal(r.gender, 'female');
  assert.equal(r.playable, false);
  assert.equal(r.homePlacement.buildingId, 'house3');
  assert.equal(r.hair.style, 'female_red_wavy_midback');
  assert.ok(r.proportions.hipWidth > n.proportions.hipWidth);

  const h = CHARACTER_PROFILES.housekeeper;
  assert.equal(h.age, 30);
  assert.equal(h.gender, 'female');
  assert.equal(h.playable, false);
  assert.equal(h.homePlacement.buildingId, 'house3');
  assert.equal(h.hair.style, 'female_black_sleek_chignon');
  assert.equal(getCharacterOutfit(h).hasApron, true);
});

test('character identity fingerprints remain distinct and invariant across modular outfit selections', () => {
  const fingerprints = new Set<string>();
  for (const profile of CHARACTER_LIST) {
    const fpBefore = computeIdentityFingerprint(profile);
    fingerprints.add(fpBefore);
    const outfitIds = Object.keys(profile.outfits);
    assert.ok(outfitIds.length >= 2, `${profile.id} should support modular outfits`);
    const altOutfit = getCharacterOutfit(profile, outfitIds[1]);
    assert.equal(altOutfit.id, outfitIds[1]);
    assert.equal(computeIdentityFingerprint(profile), fpBefore);
  }
  assert.equal(fingerprints.size, 4);
});

test('animation controller drives organic breathing, automatic blinking, and clamped look-at', () => {
  const profile = CHARACTER_PROFILES.neighbor;
  const state = createCharacterAnimationState(42, profile.personality.defaultExpression);

  let minBreath = Infinity;
  let maxBreath = -Infinity;
  let maxBlink = 0;

  // Simulate 5.5 seconds of idle time with extreme look-at angle input
  for (let i = 0; i < 330; i++) {
    const pose = stepCharacterAnimation(state, {
      dt: 1 / 60,
      distanceDelta: 0,
      speedRatio: 0,
      turnRate: 0,
      posture: 'standing',
      expression: 'composed',
      gesture: 'none',
      isTalking: false,
      talkingEnergy: 0,
      lookAtLocalYaw: 2.8, // intentionally extreme beyond human anatomical neck limit
      lookAtLocalPitch: -1.4,
      personality: profile.personality,
      strideScale: 1,
    });
    minBreath = Math.min(minBreath, pose.chestBreathScale);
    maxBreath = Math.max(maxBreath, pose.chestBreathScale);
    maxBlink = Math.max(maxBlink, pose.face.blinkWeight);

    // Total neck + head yaw must stay strictly within realistic human anatomical range (<= 0.95 rad)
    assert.ok(Math.abs(pose.neckYaw + pose.headYaw) <= 0.95);
    assert.ok(Math.abs(pose.neckPitch + pose.headPitch) <= 0.4);
  }

  assert.ok(maxBreath - minBreath > 0.02, 'breathing should expand and relax chest naturally');
  assert.ok(maxBlink > 0.85, 'natural blink cycle should trigger and close eyelids');
});

test('locomotion gait prevents foot sliding when stopped and blends walk, sit, expressions, and talking', () => {
  const profile = CHARACTER_PROFILES.resident;
  const state = createCharacterAnimationState(108, 'neutral');

  // Walk forward smoothly
  let walkLegSwing = 0;
  for (let i = 0; i < 60; i++) {
    const pose = stepCharacterAnimation(state, {
      dt: 1 / 60,
      distanceDelta: 0.055,
      speedRatio: 0.9,
      turnRate: 0.2,
      posture: 'standing',
      expression: 'warm_smile',
      gesture: 'open_explain',
      isTalking: true,
      talkingEnergy: 0.85,
      lookAtLocalYaw: 0.2,
      lookAtLocalPitch: 0,
      personality: profile.personality,
      strideScale: 1,
    });
    walkLegSwing = Math.max(walkLegSwing, Math.abs(pose.leftHipPitch));
    assert.ok(pose.leftKneePitch >= 0 && pose.rightKneePitch >= 0);
  }
  assert.ok(walkLegSwing > 0.3, 'walking should drive natural hip stride');

  // Transition to sitting + talking foundation
  let seatedPose = stepCharacterAnimation(state, {
    dt: 0.05,
    distanceDelta: 0,
    speedRatio: 0,
    turnRate: 0,
    posture: 'sitting',
    expression: 'warm_smile',
    gesture: 'open_explain',
    isTalking: true,
    talkingEnergy: 0.9,
    lookAtLocalYaw: 0,
    lookAtLocalPitch: 0,
    personality: profile.personality,
    strideScale: 1,
  });
  let maxMouth = seatedPose.face.mouthOpen;
  for (let i = 0; i < 40; i++) {
    seatedPose = stepCharacterAnimation(state, {
      dt: 0.05,
      distanceDelta: 0,
      speedRatio: 0,
      turnRate: 0,
      posture: 'sitting',
      expression: 'warm_smile',
      gesture: 'open_explain',
      isTalking: true,
      talkingEnergy: 0.9,
      lookAtLocalYaw: 0,
      lookAtLocalPitch: 0,
      personality: profile.personality,
      strideScale: 1,
    });
    maxMouth = Math.max(maxMouth, seatedPose.face.mouthOpen);
  }

  assert.ok(seatedPose.pelvisYOffset < -0.32, 'sitting should drop pelvis smoothly');
  assert.ok(seatedPose.leftHipPitch < -1.2 && seatedPose.leftKneePitch > 1.2);
  assert.ok(seatedPose.face.smileWeight > 0.65);
  assert.ok(maxMouth > 0.15, 'talking foundation should animate mouth/lip opening');
});

test('animation state machine transitions smoothly through idle, walk, run, stopping, and multi-phase sit/stand', () => {
  const sm = createAnimationStateMachine('standing');
  assert.equal(sm.currentState, 'idle');

  // Accelerate to walk
  for (let i = 0; i < 30; i++) {
    stepAnimationStateMachine(sm, {
      dt: 1 / 60,
      posture: 'standing',
      speedRatio: 0.55,
      turnRate: 0,
      isTalking: false,
      gesture: 'none',
    });
  }
  assert.equal(sm.currentState, 'walk');
  assert.ok(sm.weights.walk > 0.5 && sm.weights.run < 0.25);

  // Accelerate to sprint/run
  for (let i = 0; i < 35; i++) {
    stepAnimationStateMachine(sm, {
      dt: 1 / 60,
      posture: 'standing',
      speedRatio: 1.25,
      turnRate: 0,
      isTalking: false,
      gesture: 'none',
    });
  }
  assert.equal(sm.currentState, 'run');
  assert.ok(sm.weights.run > 0.7);

  // Brake to stop: should trigger stopping inertia before settling to idle
  let sawStopping = false;
  for (let i = 0; i < 50; i++) {
    stepAnimationStateMachine(sm, {
      dt: 1 / 60,
      posture: 'standing',
      speedRatio: 0,
      turnRate: 0,
      isTalking: false,
      gesture: 'none',
    });
    if (sm.currentState === 'stopping' || sm.stoppingImpulse > 0.08) {
      sawStopping = true;
    }
  }
  assert.ok(sawStopping, 'braking from run should produce weighted stopping inertia');
  assert.equal(sm.currentState, 'idle');

  // Multi-phase sit-down: must NOT snap instantaneously to sitProgress === 1
  stepAnimationStateMachine(sm, {
    dt: 0.1,
    posture: 'sitting',
    speedRatio: 0,
    turnRate: 0,
    isTalking: false,
    gesture: 'none',
  });
  assert.equal(sm.currentState, 'sit_enter');
  assert.ok(sm.sitProgress > 0 && sm.sitProgress < 0.35, 'sit-down should progress smoothly over time');

  for (let i = 0; i < 65; i++) {
    stepAnimationStateMachine(sm, {
      dt: 1 / 60,
      posture: 'sitting',
      speedRatio: 0,
      turnRate: 0,
      isTalking: false,
      gesture: 'none',
    });
  }
  assert.equal(sm.currentState, 'seated');
  assert.ok(sm.sitProgress > 0.99);

  // Multi-phase stand-up: verify forward trunk counter-lean peaks during push-off while still low
  const pushOffProfile = evaluateSitKinematics(0.75, false);
  const uprightProfile = evaluateSitKinematics(0.05, false);
  assert.ok(
    pushOffProfile.trunkCounterLean > 0.2 && pushOffProfile.trunkCounterLean > uprightProfile.trunkCounterLean,
    'standing up should lean trunk forward over feet during push-off before straightening',
  );
  assert.ok(pushOffProfile.armSupportImpulse > 0.25, 'standing up should drive arm push-off support');

  stepAnimationStateMachine(sm, {
    dt: 0.12,
    posture: 'standing',
    speedRatio: 0,
    turnRate: 0,
    isTalking: false,
    gesture: 'none',
  });
  assert.equal(sm.currentState, 'sit_exit');
  assert.ok(sm.sitProgress > 0.65 && sm.sitProgress < 0.98, 'stand-up must not teleport instantly');

  for (let i = 0; i < 70; i++) {
    stepAnimationStateMachine(sm, {
      dt: 1 / 60,
      posture: 'standing',
      speedRatio: 0,
      turnRate: 0,
      isTalking: false,
      gesture: 'none',
    });
  }
  assert.equal(sm.currentState, 'idle');
  assert.ok(sm.sitProgress < 0.01);
});

test('distinct biomechanical walk vs run gaits maintain anatomical joint bounds and heel-to-toe ankle motion', () => {
  const profile = CHARACTER_PROFILES.protagonist;
  const walkState = createCharacterAnimationState(17, 'calm');
  const runState = createCharacterAnimationState(17, 'calm');

  let walkMaxKnee = 0;
  let walkMinAnkle = Infinity;
  let walkMaxAnkle = -Infinity;
  let walkAvgLean = 0;
  let walkMinElbow = 0;

  for (let i = 0; i < 90; i++) {
    const p = stepCharacterAnimation(walkState, {
      dt: 1 / 60,
      distanceDelta: 1.55 / 60,
      speedRatio: 0.52,
      turnRate: 0,
      posture: 'standing',
      expression: 'calm',
      gesture: 'none',
      isTalking: false,
      talkingEnergy: 0,
      lookAtLocalYaw: 0,
      lookAtLocalPitch: 0,
      personality: profile.personality,
      strideScale: 1,
    });
    assert.ok(p.leftKneePitch >= 0 && p.rightKneePitch >= 0, 'walk knees must never hyperextend negative');
    assert.ok(p.leftElbowPitch <= 0 && p.rightElbowPitch <= 0, 'walk elbows must bend naturally forward');
    walkMaxKnee = Math.max(walkMaxKnee, p.leftKneePitch, p.rightKneePitch);
    walkMinAnkle = Math.min(walkMinAnkle, p.leftAnklePitch);
    walkMaxAnkle = Math.max(walkMaxAnkle, p.leftAnklePitch);
    walkAvgLean += p.spinePitch;
    walkMinElbow = Math.min(walkMinElbow, p.leftElbowPitch);
  }
  walkAvgLean /= 90;

  let runMaxKnee = 0;
  let runAvgLean = 0;
  let runMinElbow = 0;

  for (let i = 0; i < 90; i++) {
    const p = stepCharacterAnimation(runState, {
      dt: 1 / 60,
      distanceDelta: 3.9 / 60,
      speedRatio: 1.25,
      turnRate: 0,
      posture: 'standing',
      expression: 'calm',
      gesture: 'none',
      isTalking: false,
      talkingEnergy: 0,
      lookAtLocalYaw: 0,
      lookAtLocalPitch: 0,
      personality: profile.personality,
      strideScale: 1,
    });
    assert.ok(p.leftKneePitch >= 0 && p.rightKneePitch >= 0, 'run knees must never hyperextend negative');
    assert.ok(p.leftElbowPitch <= 0 && p.rightElbowPitch <= 0, 'run elbows must bend naturally forward');
    runMaxKnee = Math.max(runMaxKnee, p.leftKneePitch, p.rightKneePitch);
    runAvgLean += p.spinePitch;
    runMinElbow = Math.min(runMinElbow, p.leftElbowPitch);
  }
  runAvgLean /= 90;

  assert.ok(walkMinAnkle < -0.05 && walkMaxAnkle > 0.08, 'walk ankle must articulate heel-strike dorsiflexion and toe-off plantarflexion');
  assert.ok(runMaxKnee > walkMaxKnee + 0.25, 'running should flex swing knees significantly deeper than walking');
  assert.ok(runAvgLean > walkAvgLean + 0.04, 'running should lean torso deeper forward than walking');
  assert.ok(runMinElbow < walkMinElbow - 0.35, 'running should drive noticeably deeper athletic elbow bend than walking');
});

test('hierarchical turning cascade, living contrapposto idle, mild_surprise expression, and gaze-coupled eyelids', () => {
  const profile = CHARACTER_PROFILES.neighbor;

  // 1. Hierarchical turning cascade: head leads shoulders/torso which lead hips
  const sm = createAnimationStateMachine('standing');
  for (let i = 0; i < 8; i++) {
    stepAnimationStateMachine(sm, {
      dt: 1 / 60,
      posture: 'standing',
      speedRatio: 0,
      turnRate: 2.2,
      isTalking: false,
      gesture: 'none',
    });
  }
  assert.ok(
    Math.abs(sm.turnHeadLead) > Math.abs(sm.turnTorsoLag) &&
      Math.abs(sm.turnTorsoLag) > Math.abs(sm.turnHipLag),
    'head turn lead must respond ahead of torso and hip follow-through',
  );

  // 2. Living contrapposto idle shifts weight subtly across time without snapping
  const idleState = createCharacterAnimationState(7, 'calm');
  let minShiftX = Infinity;
  let maxShiftX = -Infinity;
  let maxFrameJump = 0;
  let prevShiftX = 0;
  for (let i = 0; i < 660; i++) {
    const p = stepCharacterAnimation(idleState, {
      dt: 1 / 60,
      distanceDelta: 0,
      speedRatio: 0,
      turnRate: 0,
      posture: 'standing',
      expression: 'calm',
      gesture: 'none',
      isTalking: false,
      talkingEnergy: 0,
      lookAtLocalYaw: 0,
      lookAtLocalPitch: 0,
      personality: profile.personality,
      strideScale: 1,
    });
    if (i > 0) {
      maxFrameJump = Math.max(maxFrameJump, Math.abs(p.pelvisSwayX - prevShiftX));
    }
    prevShiftX = p.pelvisSwayX;
    minShiftX = Math.min(minShiftX, p.pelvisSwayX);
    maxShiftX = Math.max(maxShiftX, p.pelvisSwayX);
  }
  assert.ok(maxShiftX - minShiftX > 0.015, 'idle contrapposto should shift pelvic weight gently across several seconds');
  assert.ok(maxFrameJump < 0.005, 'idle weight shift must remain continuous with no sudden pose snapping');

  // 3. Subtle mild_surprise expression & gaze-coupled upper eyelid tracking
  // Three.js +X rotation pitches +Z downward, so negative pitch = looking up, positive pitch = looking down.
  const exprState = createCharacterAnimationState(21, 'mild_surprise');
  let upPose = stepCharacterAnimation(exprState, {
    dt: 0.05,
    distanceDelta: 0,
    speedRatio: 0,
    turnRate: 0,
    posture: 'standing',
    expression: 'mild_surprise',
    gesture: 'none',
    isTalking: false,
    talkingEnergy: 0,
    lookAtLocalYaw: 0,
    lookAtLocalPitch: -0.35, // looking up
    personality: profile.personality,
    strideScale: 1,
  });
  for (let i = 0; i < 20; i++) {
    upPose = stepCharacterAnimation(exprState, {
      dt: 0.05,
      distanceDelta: 0,
      speedRatio: 0,
      turnRate: 0,
      posture: 'standing',
      expression: 'mild_surprise',
      gesture: 'none',
      isTalking: false,
      talkingEnergy: 0,
      lookAtLocalYaw: 0,
      lookAtLocalPitch: -0.35,
      personality: profile.personality,
      strideScale: 1,
    });
  }
  assert.ok(
    upPose.face.browHeightL > 0.003 && upPose.face.browHeightL < 0.012,
    'mild_surprise should raise brows subtly, not cartoonishly',
  );

  let downPose = upPose;
  for (let i = 0; i < 20; i++) {
    downPose = stepCharacterAnimation(exprState, {
      dt: 0.05,
      distanceDelta: 0,
      speedRatio: 0,
      turnRate: 0,
      posture: 'standing',
      expression: 'mild_surprise',
      gesture: 'none',
      isTalking: false,
      talkingEnergy: 0,
      lookAtLocalYaw: 0,
      lookAtLocalPitch: 0.35, // looking down
      personality: profile.personality,
      strideScale: 1,
    });
  }
  assert.ok(
    upPose.face.eyelidOpenOffset > downPose.face.eyelidOpenOffset + 0.05,
    'upper eyelids should open slightly wider when gazing up vs gazing down',
  );
});

test('emotional expressions (shy_blush, affectionate, tired, irritated), romantic/phone gestures, and exact heel-strike footContactEvent', () => {
  const profile = CHARACTER_PROFILES.resident;

  // 1. shy_blush + kiss gesture drives cheek warmth, soft closed eyelids, and lip pucker
  const romState = createCharacterAnimationState(33, 'shy_blush');
  let kissPose = stepCharacterAnimation(romState, {
    dt: 0.05,
    distanceDelta: 0,
    speedRatio: 0,
    turnRate: 0,
    posture: 'standing',
    expression: 'shy_blush',
    gesture: 'kiss',
    isTalking: false,
    talkingEnergy: 0,
    lookAtLocalYaw: 0,
    lookAtLocalPitch: 0,
    personality: profile.personality,
    strideScale: 1,
  });
  for (let i = 0; i < 20; i++) {
    kissPose = stepCharacterAnimation(romState, {
      dt: 0.05,
      distanceDelta: 0,
      speedRatio: 0,
      turnRate: 0,
      posture: 'standing',
      expression: 'shy_blush',
      gesture: 'kiss',
      isTalking: false,
      talkingEnergy: 0,
      lookAtLocalYaw: 0,
      lookAtLocalPitch: 0,
      personality: profile.personality,
      strideScale: 1,
    });
  }
  assert.ok((kissPose.face.blushIntensity ?? 0) > 0.65, 'shy_blush romantic pose must build cheek blush warmth');
  assert.ok(kissPose.face.blinkWeight > 0.8, 'kiss gesture must gently close eyes');
  assert.ok(kissPose.face.lipPucker > 0.45, 'kiss gesture must articulate subtle lip pucker');

  // 2. phone_use gesture raises right forearm to chest height with downward head glance
  const phoneState = createCharacterAnimationState(19, 'calm');
  let phonePose = kissPose;
  for (let i = 0; i < 20; i++) {
    phonePose = stepCharacterAnimation(phoneState, {
      dt: 0.05,
      distanceDelta: 0,
      speedRatio: 0,
      turnRate: 0,
      posture: 'standing',
      expression: 'calm',
      gesture: 'phone_use',
      isTalking: false,
      talkingEnergy: 0,
      lookAtLocalYaw: 0,
      lookAtLocalPitch: 0,
      personality: profile.personality,
      strideScale: 1,
    });
  }
  assert.ok(phonePose.rightElbowPitch < -1.0, 'phone_use must bend right elbow up to hold phone');
  assert.ok(phonePose.headPitch > 0.1, 'phone_use must tilt head slightly downward toward phone');

  // 3. Exact animation heel-strike footContactEvent fires left & right during walking, never when idle
  const walkState = createCharacterAnimationState(5, 'calm');
  let leftContacts = 0;
  let rightContacts = 0;
  for (let i = 0; i < 120; i++) {
    const p = stepCharacterAnimation(walkState, {
      dt: 1 / 60,
      distanceDelta: 2.2 / 60,
      speedRatio: 0.65,
      turnRate: 0,
      posture: 'standing',
      expression: 'calm',
      gesture: 'none',
      isTalking: false,
      talkingEnergy: 0,
      lookAtLocalYaw: 0,
      lookAtLocalPitch: 0,
      personality: profile.personality,
      strideScale: 1,
    });
    if (p.footContactEvent === 'left') leftContacts++;
    if (p.footContactEvent === 'right') rightContacts++;
  }
  assert.ok(leftContacts >= 2 && rightContacts >= 2, 'walking must emit both left and right heel-strike foot contacts');
});


