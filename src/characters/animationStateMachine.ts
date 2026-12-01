import type {
  AnimationBlendWeights,
  CharacterAnimationStateId,
  CharacterGestureId,
  CharacterPosture,
} from './types';

export interface AnimationStateMachineRuntime {
  currentState: CharacterAnimationStateId;
  previousState: CharacterAnimationStateId;
  stateTime: number;
  /** 0 = fully standing, 1 = fully seated (advances along non-linear physical curves) */
  sitProgress: number;
  /** True while actively sitting down (0 -> 1); false while standing up (1 -> 0) */
  sitDirectionEntering: boolean;
  /** 0..1 momentary forward-lean momentum impulse during sit-enter and sit-exit */
  sitMomentumLean: number;
  /** 0..1 stopping deceleration impulse when braking from walk/run to idle */
  stoppingImpulse: number;
  /** Smoothed locomotion speed ratio (0..1.35) */
  smoothedSpeed: number;
  /** Smoothed linear acceleration (positive = accelerating, negative = braking) */
  smoothedAccel: number;
  /** Hierarchical turning cascade lags (head leads -> torso follows -> hips catch up) */
  turnHeadLead: number;
  turnTorsoLag: number;
  turnHipLag: number;
  /** Continuous blend weights consumed by both procedural rig and GLTF AnimationMixer */
  weights: AnimationBlendWeights;
}

export interface AnimationStateMachineInput {
  dt: number;
  posture: CharacterPosture;
  speedRatio: number;
  turnRate: number;
  isTalking: boolean;
  gesture: CharacterGestureId;
}

export interface SitKinematicsProfile {
  /** 0..1 final seated depth (pelvis drop, thigh pitch, knee bend) */
  seatDepth: number;
  /** Forward trunk counter-lean (radians, >0 leans forward) during sit-enter & stand push-off */
  trunkCounterLean: number;
  /** Forward pelvis Z shift (meters) as center of mass passes over feet */
  pelvisForwardShift: number;
  /** Slight forward arm counter-balance / thigh push-off (0..1) */
  armSupportImpulse: number;
  /** Subtle seated posture settling once fully seated (0..1) */
  seatedRelaxation: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function createAnimationStateMachine(
  initialPosture: CharacterPosture = 'standing',
): AnimationStateMachineRuntime {
  const seated = initialPosture === 'sitting';
  return {
    currentState: seated ? 'seated' : 'idle',
    previousState: seated ? 'seated' : 'idle',
    stateTime: 0,
    sitProgress: seated ? 1 : 0,
    sitDirectionEntering: seated,
    sitMomentumLean: 0,
    stoppingImpulse: 0,
    smoothedSpeed: 0,
    smoothedAccel: 0,
    turnHeadLead: 0,
    turnTorsoLag: 0,
    turnHipLag: 0,
    weights: {
      idle: seated ? 0 : 1,
      walk: 0,
      run: 0,
      sit: seated ? 1 : 0,
      talk: 0,
      gesture: 0,
    },
  };
}

/**
 * Evaluates physically sequenced Sit-Down and Stand-Up kinematics from sitProgress (0..1)
 * and transition direction:
 *
 * Sitting down (0 -> 1):
 *   1. Pre-sit preparation (0.00..0.22): torso leans forward over toes, knees start unlocking
 *   2. Controlled lowering (0.18..0.82): hips & knees flex smoothly, pelvis drops & moves back onto seat
 *   3. Seated settle (0.78..1.00): torso returns upright against backrest, weight settles comfortably
 *
 * Standing up (1 -> 0):
 *   1. Forward weight shift (1.00..0.68): torso leans strongly forward shifting center of mass over feet,
 *      arms push subtly off thighs/seat before hips lift!
 *   2. Push upward (0.72..0.18): legs straighten lifting pelvis cleanly upward & forward
 *   3. Balance recovery (0.22..0.00): torso straightens smoothly into upright idle/walk stance
 */
export function evaluateSitKinematics(
  sitProgress: number,
  entering: boolean,
): SitKinematicsProfile {
  const p = clamp(sitProgress, 0, 1);
  if (p <= 0.001) {
    return {
      seatDepth: 0,
      trunkCounterLean: 0,
      pelvisForwardShift: 0,
      armSupportImpulse: 0,
      seatedRelaxation: 0,
    };
  }
  if (p >= 0.999) {
    return {
      seatDepth: 1,
      trunkCounterLean: 0,
      pelvisForwardShift: 0,
      armSupportImpulse: 0,
      seatedRelaxation: 1,
    };
  }

  if (entering) {
    // Phase 1: pre-sit forward lean; Phase 2: smooth controlled descent; Phase 3: upright settle
    const seatDepth = smoothstep(0.14, 0.86, p);
    const leanBell = Math.sin(clamp((p - 0.04) / 0.84, 0, 1) * Math.PI);
    const trunkCounterLean = leanBell * 0.24;
    // Pelvis shifts slightly back toward cushion during descent
    const pelvisForwardShift = -Math.sin(p * Math.PI) * 0.035;
    const armSupportImpulse = leanBell * 0.55;
    const seatedRelaxation = smoothstep(0.76, 1.0, p);
    return {
      seatDepth,
      trunkCounterLean,
      pelvisForwardShift,
      armSupportImpulse,
      seatedRelaxation,
    };
  } else {
    // Standing up (p goes 1 -> 0): first shift weight FORWARD over feet before lifting hips!
    const riseProgress = 1 - p; // 0 at start of stand-up, 1 when fully upright
    // Seat stays deep during initial 0..0.28 weight-shift phase, then lifts cleanly 0.24..0.88
    const seatDepth = 1 - smoothstep(0.24, 0.88, riseProgress);
    // Pronounced forward momentum lean peaking at ~0.34 of riseProgress
    const leanBell = Math.sin(clamp(riseProgress / 0.78, 0, 1) * Math.PI);
    const trunkCounterLean = leanBell * 0.34;
    // Pelvis shifts forward over the balls of the feet as body rises
    const pelvisForwardShift = Math.sin(clamp(riseProgress / 0.88, 0, 1) * Math.PI) * 0.075;
    // Subtle push-off support impulse during the lift initiation
    const armSupportImpulse = Math.sin(clamp(riseProgress / 0.65, 0, 1) * Math.PI) * 0.78;
    const seatedRelaxation = 1 - smoothstep(0, 0.2, riseProgress);
    return {
      seatDepth,
      trunkCounterLean,
      pelvisForwardShift,
      armSupportImpulse,
      seatedRelaxation,
    };
  }
}

/**
 * Advances the reusable character animation state machine by one frame.
 * Guarantees smooth state transitions, non-instant sit/stand sequencing,
 * hierarchical turning cascade (head -> shoulders -> hips), and normalized clip weights.
 */
export function stepAnimationStateMachine(
  sm: AnimationStateMachineRuntime,
  input: AnimationStateMachineInput,
): SitKinematicsProfile {
  const dt = clamp(input.dt, 0.0005, 0.08);
  sm.stateTime += dt;

  // 1. Multi-phase Sitting / Standing progression (deliberate physical duration ~0.82s sit, ~0.78s stand)
  const wantsSit = input.posture === 'sitting';
  if (wantsSit && sm.sitProgress < 1) {
    sm.sitDirectionEntering = true;
    sm.sitProgress = clamp(sm.sitProgress + dt / 0.82, 0, 1);
  } else if (!wantsSit && sm.sitProgress > 0) {
    sm.sitDirectionEntering = false;
    sm.sitProgress = clamp(sm.sitProgress - dt / 0.78, 0, 1);
  }
  const sitKinematics = evaluateSitKinematics(sm.sitProgress, sm.sitDirectionEntering);
  sm.sitMomentumLean = damp(sm.sitMomentumLean, sitKinematics.trunkCounterLean, 14, dt);

  // 2. Smooth locomotion velocity & acceleration/deceleration impulse
  const targetSpeed = sm.sitProgress > 0.15 ? 0 : clamp(input.speedRatio, 0, 1.35);
  const prevSpeed = sm.smoothedSpeed;
  // Slightly faster response when accelerating from walk, natural inertia when stopping
  const speedLambda = targetSpeed > prevSpeed ? 9.2 : 7.8;
  sm.smoothedSpeed = damp(sm.smoothedSpeed, targetSpeed, speedLambda, dt);
  const rawAccel = (sm.smoothedSpeed - prevSpeed) / dt;
  sm.smoothedAccel = damp(sm.smoothedAccel, clamp(rawAccel, -4.5, 4.5), 10, dt);

  // Stopping deceleration impulse triggers when braking sharply from walk/run toward standstill
  const isDecelerating = targetSpeed < 0.05 && sm.smoothedSpeed > 0.06 && sm.smoothedAccel < -0.35;
  const targetStopImpulse = isDecelerating
    ? clamp((-sm.smoothedAccel / 2.6) * clamp(sm.smoothedSpeed, 0.2, 1.1), 0, 1)
    : 0;
  sm.stoppingImpulse = damp(sm.stoppingImpulse, targetStopImpulse, targetStopImpulse > 0 ? 14 : 6.5, dt);

  // 3. Hierarchical Turning Cascade: Head leads quickly -> Torso/Shoulders follow -> Hips settle
  const clampedTurn = clamp(input.turnRate, -4.8, 4.8);
  sm.turnHeadLead = damp(sm.turnHeadLead, clampedTurn, 13.5, dt);
  sm.turnTorsoLag = damp(sm.turnTorsoLag, sm.turnHeadLead, 7.2, dt);
  sm.turnHipLag = damp(sm.turnHipLag, sm.turnTorsoLag, 4.6, dt);

  // 4. Determine canonical high-level Animation State
  let nextState: CharacterAnimationStateId;
  if (sm.sitProgress > 0.02 && sm.sitProgress < 0.98) {
    nextState = sm.sitDirectionEntering ? 'sit_enter' : 'sit_exit';
  } else if (sm.sitProgress >= 0.98) {
    nextState = 'seated';
  } else if (sm.smoothedSpeed >= 0.82) {
    nextState = 'run';
  } else if (sm.smoothedSpeed >= 0.12) {
    nextState = sm.stoppingImpulse > 0.34 ? 'stopping' : 'walk';
  } else if (sm.stoppingImpulse > 0.22) {
    nextState = 'stopping';
  } else if (Math.abs(sm.turnHeadLead) > 0.55) {
    nextState = 'turn_in_place';
  } else if (input.isTalking) {
    nextState = 'talk';
  } else if (input.gesture !== 'none') {
    nextState = 'interact';
  } else {
    nextState = 'idle';
  }

  if (nextState !== sm.currentState) {
    sm.previousState = sm.currentState;
    sm.currentState = nextState;
    sm.stateTime = 0;
  }

  // 5. Continuous normalized blend weights for both procedural kinematics & GLTF AnimationMixer
  const sitW = sitKinematics.seatDepth;
  const locoActive = 1 - sitW;
  const runRatio = smoothstep(0.68, 1.08, sm.smoothedSpeed);
  const movePresence = smoothstep(0.03, 0.28, sm.smoothedSpeed);

  const targetWalkW = locoActive * movePresence * (1 - runRatio);
  const targetRunW = locoActive * movePresence * runRatio;
  const targetIdleW = locoActive * (1 - movePresence);
  const targetTalkW = input.isTalking ? 1 : 0;
  const targetGestW = input.gesture !== 'none' ? 1 : 0;

  sm.weights.sit = damp(sm.weights.sit, sitW, 12, dt);
  sm.weights.walk = damp(sm.weights.walk, targetWalkW, 10, dt);
  sm.weights.run = damp(sm.weights.run, targetRunW, 10, dt);
  sm.weights.idle = damp(sm.weights.idle, targetIdleW, 10, dt);
  sm.weights.talk = damp(sm.weights.talk, targetTalkW, 8.5, dt);
  sm.weights.gesture = damp(sm.weights.gesture, targetGestW, 6.5, dt);

  return sitKinematics;
}
