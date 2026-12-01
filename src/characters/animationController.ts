import type {
  CharacterAnimationStateId,
  CharacterGestureId,
  CharacterPersonalityFoundation,
  CharacterPosture,
  FacialExpressionId,
  FacialRigPose,
  SkeletalPose,
} from './types';
import {
  createAnimationStateMachine,
  stepAnimationStateMachine,
  type AnimationStateMachineRuntime,
} from './animationStateMachine';

export interface CharacterAnimationState {
  elapsedTime: number;
  gaitPhase: number;
  prevGaitU: number;
  /** Reusable hierarchical state machine (idle/walk/run/stopping/sit/stand/turn/talk) */
  stateMachine: AnimationStateMachineRuntime;
  /** Back-compat mirrored smoothed locomotion metrics */
  smoothedSpeed: number;
  smoothedTurnRate: number;
  sitBlend: number;
  /** Organic slow contrapposto idle stance shift (-1 = left leg weight, +1 = right leg weight) */
  idleShiftTimer: number;
  idleShiftTarget: number;
  idleShiftCurrent: number;
  idleBreathRateMod: number;
  /** Asymmetric blinking */
  blinkTimer: number;
  blinkProgress: number;
  nextBlinkInterval: number;
  /** Natural eye fixation + quick saccade (never random eye wandering) */
  saccadeTimer: number;
  saccadeTargetYaw: number;
  saccadeTargetPitch: number;
  microGazeTimer: number;
  microGazeYaw: number;
  microGazePitch: number;
  currentLookYaw: number;
  currentLookPitch: number;
  currentEyeYaw: number;
  currentEyePitch: number;
  /** Facial expression weights */
  currentExpression: FacialExpressionId;
  smileWeight: number;
  browHeightL: number;
  browHeightR: number;
  browTiltL: number;
  browTiltR: number;
  eyelidExprOffset: number;
  mouthOpen: number;
  lipPucker: number;
  blushIntensity: number;
  /** Gestures & speech */
  gestureId: CharacterGestureId;
  gestureTime: number;
  gestureBlend: number;
  talkingBlend: number;
  /** Secondary spring hair/cloth sway */
  hairVelX: number;
  hairVelZ: number;
  hairSwayX: number;
  hairSwayZ: number;
  rngState: number;
}

export interface CharacterAnimationInput {
  dt: number;
  /** Actual ground distance moved this step (meters) — strictly drives gait phase to prevent foot sliding */
  distanceDelta: number;
  /** Normalized locomotion speed (0 = idle, ~0.55..0.75 = walk, ~1.0..1.3 = run/sprint) */
  speedRatio: number;
  /** Angular yaw velocity (rad/s) for hierarchical head -> shoulder -> hip turning cascade */
  turnRate: number;
  posture: CharacterPosture;
  expression: FacialExpressionId;
  gesture: CharacterGestureId;
  isTalking: boolean;
  talkingEnergy: number; // 0..1
  /** Relative horizontal look-at target angle in character local space (radians), null = ambient gaze */
  lookAtLocalYaw: number | null;
  lookAtLocalPitch: number | null;
  personality: CharacterPersonalityFoundation;
  /** Stride length scale based on leg length (height / 1.75) */
  strideScale: number;
}

interface ExpressionTarget {
  smile: number;
  browHeightL: number;
  browHeightR: number;
  browTiltL: number;
  browTiltR: number;
  eyelidOffset: number; // positive lifts lid slightly wider, negative relaxes lid lower
  baseMouthOpen: number;
  blush?: number;
}

const EXPRESSION_PRESETS: Record<FacialExpressionId, ExpressionTarget> = {
  neutral: {
    smile: 0.03,
    browHeightL: 0,
    browHeightR: 0,
    browTiltL: 0,
    browTiltR: 0,
    eyelidOffset: 0,
    baseMouthOpen: 0,
    blush: 0,
  },
  calm: {
    smile: 0.16,
    browHeightL: 0.0005,
    browHeightR: 0.0005,
    browTiltL: -0.015,
    browTiltR: 0.015,
    eyelidOffset: -0.012,
    baseMouthOpen: 0,
    blush: 0,
  },
  composed: {
    smile: 0.1,
    browHeightL: 0.001,
    browHeightR: 0.0016,
    browTiltL: 0.014,
    browTiltR: -0.022,
    eyelidOffset: -0.008,
    baseMouthOpen: 0,
    blush: 0,
  },
  warm_smile: {
    smile: 0.68,
    browHeightL: 0.0032,
    browHeightR: 0.0032,
    browTiltL: 0.035,
    browTiltR: -0.035,
    eyelidOffset: -0.018,
    baseMouthOpen: 0.06,
    blush: 0.15,
  },
  attentive: {
    smile: 0.14,
    browHeightL: 0.002,
    browHeightR: 0.002,
    browTiltL: 0.01,
    browTiltR: -0.01,
    eyelidOffset: 0.022,
    baseMouthOpen: 0,
    blush: 0,
  },
  curious: {
    smile: 0.22,
    browHeightL: 0.0048,
    browHeightR: 0.0026,
    browTiltL: 0.052,
    browTiltR: -0.018,
    eyelidOffset: 0.035,
    baseMouthOpen: 0.03,
    blush: 0.05,
  },
  thoughtful: {
    smile: -0.04,
    browHeightL: -0.0016,
    browHeightR: -0.001,
    browTiltL: -0.062,
    browTiltR: 0.052,
    eyelidOffset: -0.024,
    baseMouthOpen: 0,
    blush: 0,
  },
  mild_surprise: {
    smile: 0.04,
    browHeightL: 0.0064,
    browHeightR: 0.0062,
    browTiltL: 0.045,
    browTiltR: -0.045,
    eyelidOffset: 0.075, // subtle natural widening, never cartoonish
    baseMouthOpen: 0.14,
    blush: 0.08,
  },
  shy_blush: {
    smile: 0.36,
    browHeightL: 0.0018,
    browHeightR: 0.0022,
    browTiltL: -0.032,
    browTiltR: 0.032,
    eyelidOffset: -0.035,
    baseMouthOpen: 0.02,
    blush: 0.85,
  },
  affectionate: {
    smile: 0.56,
    browHeightL: 0.0024,
    browHeightR: 0.0024,
    browTiltL: 0.024,
    browTiltR: -0.024,
    eyelidOffset: -0.042, // warm softened gaze
    baseMouthOpen: 0.04,
    blush: 0.62,
  },
  tired: {
    smile: -0.02,
    browHeightL: -0.0018,
    browHeightR: -0.0018,
    browTiltL: -0.045,
    browTiltR: 0.045,
    eyelidOffset: -0.095,
    baseMouthOpen: 0.02,
    blush: 0,
  },
  irritated: {
    smile: -0.18,
    browHeightL: -0.0032,
    browHeightR: -0.0028,
    browTiltL: -0.092,
    browTiltR: 0.088,
    eyelidOffset: -0.03,
    baseMouthOpen: 0,
    blush: 0.12,
  },
};

interface KeyframeNode {
  u: number;
  v: number;
}

// Biomechanical Walk Cycle Keyframes (0.00 = Heel Strike, 0.00..0.60 = Stance, 0.60..1.00 = Swing)
// Sign convention: hip < 0 swings forward (+Z), knee >= 0 bends backward, ankle < 0 dorsiflexes (toe up)
const WALK_HIP_KEYS: readonly KeyframeNode[] = [
  { u: 0.0, v: -0.44 }, // heel strike (lead leg forward)
  { u: 0.12, v: -0.26 }, // loading response
  { u: 0.3, v: 0.02 }, // mid-stance vault
  { u: 0.5, v: 0.34 }, // terminal stance (heel off)
  { u: 0.6, v: 0.41 }, // toe-off push
  { u: 0.78, v: -0.14 }, // mid-swing forward drive
  { u: 0.93, v: -0.48 }, // terminal swing reach
  { u: 1.0, v: -0.44 },
];

const WALK_KNEE_KEYS: readonly KeyframeNode[] = [
  { u: 0.0, v: 0.07 }, // near-straight heel contact
  { u: 0.12, v: 0.24 }, // shock-absorbing stance yield
  { u: 0.3, v: 0.07 }, // straight mid-stance vault
  { u: 0.48, v: 0.12 }, // terminal stance
  { u: 0.6, v: 0.56 }, // rapid pre-swing knee fold
  { u: 0.76, v: 1.04 }, // peak swing ground clearance (~60 deg)
  { u: 0.92, v: 0.16 }, // terminal swing extension
  { u: 1.0, v: 0.07 },
];

const WALK_ANKLE_KEYS: readonly KeyframeNode[] = [
  { u: 0.0, v: -0.14 }, // heel strike dorsiflexion (toe lifted)
  { u: 0.1, v: 0.03 }, // forefoot lowers smoothly to flat
  { u: 0.3, v: -0.08 }, // flat-foot rollover
  { u: 0.5, v: 0.12 }, // heel begins rising
  { u: 0.61, v: 0.34 }, // strong toe-off plantarflexion push
  { u: 0.78, v: -0.05 }, // neutral toe clearance in swing
  { u: 0.94, v: -0.13 }, // prepare heel strike
  { u: 1.0, v: -0.14 },
];

// Biomechanical Running Cycle Keyframes (0.00..0.38 = Stance Spring, 0.38..1.00 = Flight & Swing)
const RUN_HIP_KEYS: readonly KeyframeNode[] = [
  { u: 0.0, v: -0.64 }, // athletic forefoot/midfoot contact
  { u: 0.18, v: 0.04 }, // mid-stance absorption
  { u: 0.38, v: 0.76 }, // explosive push-off extension
  { u: 0.58, v: 0.24 }, // early recovery
  { u: 0.8, v: -0.88 }, // high front knee drive
  { u: 0.94, v: -0.74 }, // active paw-back before contact
  { u: 1.0, v: -0.64 },
];

const RUN_KNEE_KEYS: readonly KeyframeNode[] = [
  { u: 0.0, v: 0.28 }, // flexed athletic landing
  { u: 0.18, v: 0.64 }, // spring compression
  { u: 0.38, v: 0.22 }, // push-off extension
  { u: 0.6, v: 1.72 }, // dynamic back-swing heel kick (~98 deg)
  { u: 0.8, v: 1.12 }, // forward knee drive
  { u: 0.94, v: 0.42 }, // prepare landing
  { u: 1.0, v: 0.28 },
];

const RUN_ANKLE_KEYS: readonly KeyframeNode[] = [
  { u: 0.0, v: -0.06 }, // athletic midfoot landing
  { u: 0.18, v: -0.26 }, // loaded ankle dorsiflexion
  { u: 0.38, v: 0.46 }, // powerful plantarflexion launch
  { u: 0.62, v: 0.14 }, // relaxed trailing foot
  { u: 0.82, v: -0.1 }, // dorsiflexed knee drive
  { u: 1.0, v: -0.06 },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function nextDeterministicRand(state: CharacterAnimationState): number {
  state.rngState = (state.rngState * 16807) % 2147483647;
  return (state.rngState - 1) / 2147483646;
}

/** Smooth C1-continuous cosine interpolation over cyclic normalized keyframes [0..1] */
function sampleCyclicCurve(keys: readonly KeyframeNode[], uRaw: number): number {
  const u = ((uRaw % 1) + 1) % 1;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (u >= a.u && u <= b.u) {
      const span = Math.max(1e-5, b.u - a.u);
      const localT = (u - a.u) / span;
      const smoothT = 0.5 - 0.5 * Math.cos(localT * Math.PI);
      return a.v + (b.v - a.v) * smoothT;
    }
  }
  return keys[0].v;
}

export function createCharacterAnimationState(
  seed: number,
  defaultExpression: FacialExpressionId,
  initialPosture: CharacterPosture = 'standing',
): CharacterAnimationState {
  const preset = EXPRESSION_PRESETS[defaultExpression];
  const s = Math.max(1, Math.floor(Math.abs(seed)) % 2147483640);
  const initialSide = s % 2 === 0 ? 0.55 : -0.55;
  return {
    elapsedTime: (s % 100) * 0.17,
    gaitPhase: 0,
    prevGaitU: 0,
    stateMachine: createAnimationStateMachine(initialPosture),
    smoothedSpeed: 0,
    smoothedTurnRate: 0,
    sitBlend: initialPosture === 'sitting' ? 1 : 0,
    idleShiftTimer: 2.2 + (s % 19) * 0.14,
    idleShiftTarget: initialSide,
    idleShiftCurrent: initialSide,
    idleBreathRateMod: 0.94 + (s % 11) * 0.012,
    blinkTimer: 1.4 + (s % 25) * 0.12,
    blinkProgress: 0,
    nextBlinkInterval: 3.4,
    saccadeTimer: 1.8,
    saccadeTargetYaw: 0,
    saccadeTargetPitch: 0,
    microGazeTimer: 0.9,
    microGazeYaw: 0,
    microGazePitch: 0,
    currentLookYaw: 0,
    currentLookPitch: 0,
    currentEyeYaw: 0,
    currentEyePitch: 0,
    currentExpression: defaultExpression,
    smileWeight: preset.smile,
    browHeightL: preset.browHeightL,
    browHeightR: preset.browHeightR,
    browTiltL: preset.browTiltL,
    browTiltR: preset.browTiltR,
    eyelidExprOffset: preset.eyelidOffset,
    mouthOpen: preset.baseMouthOpen,
    lipPucker: 0,
    blushIntensity: preset.blush ?? 0,
    gestureId: 'none',
    gestureTime: 0,
    gestureBlend: 0,
    talkingBlend: 0,
    hairVelX: 0,
    hairVelZ: 0,
    hairSwayX: 0,
    hairSwayZ: 0,
    rngState: s,
  };
}

export function getAnimationStateId(state: CharacterAnimationState): CharacterAnimationStateId {
  return state.stateMachine.currentState;
}

/**
 * Evaluates a complete biomechanically grounded skeletal + facial pose for one frame.
 * Pure TypeScript math with zero Three.js dependency so every aspect can be unit tested.
 */
export function stepCharacterAnimation(
  state: CharacterAnimationState,
  input: CharacterAnimationInput,
): SkeletalPose {
  const dt = clamp(input.dt, 0.0005, 0.08);
  state.elapsedTime += dt;
  const t = state.elapsedTime;
  const sm = state.stateMachine;

  // 1. Advance Reusable Animation State Machine (sit/stand sequencing, stopping impulse, turn cascade)
  const sitKin = stepAnimationStateMachine(sm, {
    dt,
    posture: input.posture,
    speedRatio: input.speedRatio,
    turnRate: input.turnRate,
    isTalking: input.isTalking,
    gesture: input.gesture,
  });

  state.smoothedSpeed = sm.smoothedSpeed;
  state.smoothedTurnRate = sm.turnHeadLead;
  state.sitBlend = sitKin.seatDepth;

  const locoPresence = clamp(sm.weights.walk + sm.weights.run, 0, 1);
  const runWeight =
    locoPresence > 0.01 ? clamp(sm.weights.run / Math.max(0.01, locoPresence), 0, 1) : 0;
  const strideAmpScale = clamp(sm.smoothedSpeed / 0.68, 0, 1.18);

  // 2. Ground-Distance-Locked Gait Phase (prevents foot sliding & emits exact heel-strike audio events)
  let footContactEvent: 'left' | 'right' | null = null;
  const prevU = state.prevGaitU;
  if (input.distanceDelta > 0.0001 && sitKin.seatDepth < 0.25) {
    // Physical half-stride length grows naturally from ~0.72m walking to ~1.16m sprinting
    const halfStrideMeters = (0.72 + runWeight * 0.44) * Math.max(0.75, input.strideScale);
    const radPerMeter = Math.PI / halfStrideMeters;
    state.gaitPhase = (state.gaitPhase + input.distanceDelta * radPerMeter) % (Math.PI * 2);
    const currU = ((state.gaitPhase / (Math.PI * 2)) % 1 + 1) % 1;
    if (locoPresence > 0.14) {
      if (currU < prevU) {
        footContactEvent = 'left';
      } else if (prevU < 0.5 && currU >= 0.5) {
        footContactEvent = 'right';
      }
    }
    state.prevGaitU = currU;
  } else if (sm.currentState === 'turn_in_place' && sitKin.seatDepth < 0.2) {
    // Subtle grounded pivot step cadence when turning briskly in place
    state.gaitPhase =
      (state.gaitPhase + Math.abs(sm.turnHeadLead) * 0.85 * dt) % (Math.PI * 2);
    state.prevGaitU = ((state.gaitPhase / (Math.PI * 2)) % 1 + 1) % 1;
  } else if (sm.smoothedSpeed < 0.05) {
    // Smoothly bring feet back together into balanced standing posture without snapping
    const nearestNeutral = Math.round(state.gaitPhase / Math.PI) * Math.PI;
    state.gaitPhase = damp(state.gaitPhase, nearestNeutral, 5.4, dt);
    state.prevGaitU = ((state.gaitPhase / (Math.PI * 2)) % 1 + 1) % 1;
  }

  // 3. Organic Dual-Harmonic Respiration (subtle, slightly deeper after running)
  const exertionBreath = 1 + runWeight * 0.55;
  const bFreq = 1.38 * state.idleBreathRateMod * (1 + runWeight * 0.45);
  const breathWave =
    (Math.sin(t * bFreq) * 0.74 + Math.sin(t * bFreq * 2.0 + 0.55) * 0.16) * exertionBreath;
  const chestBreathScale = 1 + breathWave * 0.0185;
  const breathShoulderLift = breathWave * 0.015;
  const breathSpinePitch = breathWave * 0.013;

  // 4. Natural Asymmetric Blinking (fast close ~0.07s, smooth open ~0.15s, natural 2.6-6.2s intervals)
  let blinkWeight = 0;
  if (state.blinkProgress > 0) {
    state.blinkProgress += dt / 0.22;
    if (state.blinkProgress >= 1) {
      state.blinkProgress = 0;
      state.blinkTimer = 0;
      const r = nextDeterministicRand(state);
      // ~11% chance of natural double-blink; otherwise calm 2.7..6.1s interval
      state.nextBlinkInterval = r < 0.11 ? 0.36 : 2.7 + r * 3.4;
    } else {
      const p = state.blinkProgress;
      blinkWeight = p < 0.32 ? p / 0.32 : 1 - (p - 0.32) / 0.68;
      blinkWeight = clamp(blinkWeight, 0, 1);
    }
  } else {
    state.blinkTimer += dt;
    if (state.blinkTimer >= state.nextBlinkInterval) {
      state.blinkProgress = 0.01;
    }
  }

  // 5. Focused Human Gaze, Micro-Fixations & Hierarchical Head -> Shoulder -> Hip Turning Cascade
  state.saccadeTimer -= dt;
  if (state.saccadeTimer <= 0) {
    const r1 = nextDeterministicRand(state);
    const r2 = nextDeterministicRand(state);
    const r3 = nextDeterministicRand(state);
    // Calm natural fixation hold (2.2..5.4 seconds) — never jittery or randomly wandering
    state.saccadeTimer = 2.2 + r1 * 3.2;
    const scanRange = 0.18 + input.personality.expressiveness * 0.12;
    state.saccadeTargetYaw = (r2 - 0.5) * 2 * scanRange;
    state.saccadeTargetPitch = (r3 - 0.48) * 0.09;
  }

  state.microGazeTimer -= dt;
  if (state.microGazeTimer <= 0) {
    const r1 = nextDeterministicRand(state);
    const r2 = nextDeterministicRand(state);
    const r3 = nextDeterministicRand(state);
    state.microGazeTimer = 1.2 + r1 * 2.1;
    // Tiny realistic 1-3 deg fixation saccades (keeps eyes alive during conversation without losing focus)
    state.microGazeYaw = (r2 - 0.5) * 0.045;
    state.microGazePitch = (r3 - 0.5) * 0.03;
  }

  const hasExplicitLookTarget = input.lookAtLocalYaw !== null;
  const desiredLookYaw = hasExplicitLookTarget
    ? clamp(input.lookAtLocalYaw!, -0.9, 0.9)
    : state.saccadeTargetYaw * (1 - locoPresence * 0.72) + Math.sin(t * 0.34) * 0.035;

  const desiredLookPitch =
    input.lookAtLocalPitch !== null
      ? clamp(input.lookAtLocalPitch, -0.32, 0.35)
      : state.saccadeTargetPitch * (1 - locoPresence * 0.7) + Math.sin(t * 0.28 + 1.1) * 0.016;

  // Eyes move briskly to target first (authentic eye-head saccade lead), staying strictly focused
  const eyeGoalYaw = clamp(
    desiredLookYaw * 0.34 + state.microGazeYaw + sm.turnHeadLead * 0.08,
    -0.28,
    0.28,
  );
  const eyeGoalPitch = clamp(desiredLookPitch * 0.34 + state.microGazePitch, -0.18, 0.18);
  state.currentEyeYaw = damp(state.currentEyeYaw, eyeGoalYaw, 18, dt);
  state.currentEyePitch = damp(state.currentEyePitch, eyeGoalPitch, 18, dt);

  state.currentLookYaw = damp(state.currentLookYaw, desiredLookYaw, 4.6, dt);
  state.currentLookPitch = damp(state.currentLookPitch, desiredLookPitch, 5.0, dt);

  // Hierarchical Turning Cascade: Head leads turn -> Shoulders/Spine follow -> Pelvis lags behind
  const turnHeadYaw = clamp(sm.turnHeadLead * 0.17, -0.32, 0.32);
  const turnSpineYaw = clamp((sm.turnTorsoLag - sm.turnHipLag) * 0.16 + sm.turnTorsoLag * 0.06, -0.22, 0.22);
  const turnPelvisLagYaw = clamp((sm.turnHipLag - sm.turnHeadLead) * 0.09, -0.15, 0.15);

  const combinedGazeYaw = clamp(state.currentLookYaw + turnHeadYaw, -0.94, 0.94);
  const neckYaw = combinedGazeYaw * 0.38;
  const headYaw = combinedGazeYaw * 0.62;
  const neckPitch = state.currentLookPitch * 0.35;
  const headPitchBase = state.currentLookPitch * 0.65;

  // 6. Subtle Facial Expressions, Gaze-Coupled Eyelids, Cheek Blush & Speech Articulation
  const expr = EXPRESSION_PRESETS[input.expression] ?? EXPRESSION_PRESETS.neutral;
  const isKissing = input.gesture === 'kiss';
  const isRomanticGesture =
    input.gesture === 'hug' ||
    input.gesture === 'kiss' ||
    input.gesture === 'cuddle' ||
    input.gesture === 'hold_hands' ||
    input.gesture === 'romantic_flirt';
  state.currentExpression = input.expression;
  state.smileWeight = damp(state.smileWeight, isKissing ? 0.14 : expr.smile, 5.8, dt);
  state.browHeightL = damp(state.browHeightL, expr.browHeightL, 6.2, dt);
  state.browHeightR = damp(state.browHeightR, expr.browHeightR, 6.2, dt);
  state.browTiltL = damp(state.browTiltL, expr.browTiltL, 6.2, dt);
  state.browTiltR = damp(state.browTiltR, expr.browTiltR, 6.2, dt);
  state.eyelidExprOffset = damp(state.eyelidExprOffset, expr.eyelidOffset, 7.0, dt);
  const targetBlush = clamp((expr.blush ?? 0) + (isRomanticGesture ? 0.26 : 0), 0, 1);
  state.blushIntensity = damp(state.blushIntensity, targetBlush, 3.8, dt);

  state.talkingBlend = damp(state.talkingBlend, input.isTalking ? 1 : 0, 8.5, dt);
  const energy = clamp(input.talkingEnergy, 0, 1);
  const syllableWave =
    Math.max(
      0,
      Math.sin(t * 9.2) * 0.52 + Math.sin(t * 14.3 + 0.85) * 0.3 + Math.sin(t * 4.9) * 0.24,
    ) * energy;
  const targetMouthOpen = clamp(
    (isKissing ? 0.03 : expr.baseMouthOpen) + state.talkingBlend * syllableWave * 0.58,
    0,
    0.78,
  );
  const targetLipPucker = clamp(
    (isKissing ? 0.62 : 0) +
      state.talkingBlend * (0.22 + 0.48 * Math.abs(Math.sin(t * 6.5 + 0.35))) * energy,
    0,
    0.76,
  );
  state.mouthOpen = damp(state.mouthOpen, targetMouthOpen, 17, dt);
  state.lipPucker = damp(state.lipPucker, targetLipPucker, 13, dt);

  const talkBrowBoost = state.talkingBlend * Math.sin(t * 2.9) * 0.0016;
  // Upper eyelids gently lower when looking down and lift slightly when looking up
  const eyelidOpenOffset = clamp(
    state.eyelidExprOffset - state.currentEyePitch * 0.42,
    -0.14,
    0.12,
  );
  const effectiveBlinkWeight = isKissing
    ? Math.max(blinkWeight, state.gestureBlend * 0.92)
    : input.gesture === 'hug' || input.gesture === 'cuddle'
      ? Math.max(blinkWeight, state.gestureBlend * 0.38)
      : blinkWeight;

  // 7. Organic Non-Repetitive Idle Posture & Weight Shifts (Contrapposto)
  const idleFactor = clamp(sm.weights.idle, 0, 1);
  state.idleShiftTimer -= dt;
  if (state.idleShiftTimer <= 0) {
    const r1 = nextDeterministicRand(state);
    const r2 = nextDeterministicRand(state);
    // Natural 4.8..9.5s slow human posture shift — never robotic ping-pong
    state.idleShiftTimer = 4.8 + r1 * 4.7;
    // Alternate weighted leg gently with occasional centered balance
    const nextSide =
      Math.abs(state.idleShiftTarget) < 0.25
        ? r2 < 0.5
          ? -0.82
          : 0.82
        : r2 < 0.28
          ? 0.0
          : -Math.sign(state.idleShiftTarget) * (0.65 + r2 * 0.32);
    state.idleShiftTarget = nextSide;
  }
  state.idleShiftCurrent = damp(state.idleShiftCurrent, state.idleShiftTarget, 1.35, dt);

  const idleShiftSway =
    (state.idleShiftCurrent * 0.026 + Math.sin(t * 0.43) * 0.005) * idleFactor;
  const idleHipRoll = idleShiftSway * 1.55;
  // Unweighted leg relaxes its knee slightly (~4-8 deg) for believable human contrapposto
  const leftIdleKneeRelax = clamp(state.idleShiftCurrent, 0, 1) * 0.11 * idleFactor;
  const rightIdleKneeRelax = clamp(-state.idleShiftCurrent, 0, 1) * 0.11 * idleFactor;
  const leftIdleHipRelax = -leftIdleKneeRelax * 0.55;
  const rightIdleHipRelax = -rightIdleKneeRelax * 0.55;

  // Subtle idle hand/wrist micro-motion so hands never appear frozen
  const idleWristMicroL = Math.sin(t * 0.82 + 0.4) * 0.045 * idleFactor;
  const idleWristMicroR = Math.cos(t * 0.74 + 1.1) * 0.045 * idleFactor;

  // Base resting arm posture by personality foundation
  // Left shoulder is at -X (negative Z abducts outward); Right shoulder is at +X (positive Z abducts outward)
  let baseArmPitchL = 0.02;
  let baseArmYawL = 0.03;
  let baseArmRollL = -0.14;
  let baseElbowL = -0.16;
  let baseArmPitchR = 0.02;
  let baseArmYawR = -0.03;
  let baseArmRollR = 0.14;
  let baseElbowR = -0.16;

  switch (input.personality.idleStance) {
    case 'relaxed_athletic':
      baseArmPitchL = 0.02;
      baseArmRollL = -0.15;
      baseElbowL = -0.17;
      baseArmPitchR = 0.02;
      baseArmRollR = 0.15;
      baseElbowR = -0.17;
      break;
    case 'poised_reserved':
      baseArmPitchL = 0.03;
      baseArmRollL = -0.16;
      baseElbowL = -0.19;
      baseArmPitchR = -0.15;
      baseArmYawR = -0.08;
      baseArmRollR = 0.15;
      baseElbowR = -0.44;
      break;
    case 'open_warm':
      baseArmPitchL = 0.01;
      baseArmRollL = -0.19;
      baseElbowL = -0.21;
      baseArmPitchR = 0.01;
      baseArmRollR = 0.19;
      baseElbowR = -0.21;
      break;
    case 'attentive_clasped':
      baseArmPitchL = -0.21;
      baseArmYawL = 0.14;
      baseArmRollL = -0.1;
      baseElbowL = -0.52;
      baseArmPitchR = -0.21;
      baseArmYawR = -0.14;
      baseArmRollR = 0.1;
      baseElbowR = -0.52;
      break;
  }

  // 8. Asymmetric Biomechanical Walk & Run Gait (Zero Foot Slide, Distinct Walk vs Run)
  const uLeft = ((state.gaitPhase / (Math.PI * 2)) % 1 + 1) % 1;
  const uRight = (uLeft + 0.5) % 1;

  // Sample dedicated walk and run curves separately, then smoothly blend by runWeight
  const walkLeftHip = sampleCyclicCurve(WALK_HIP_KEYS, uLeft);
  const walkLeftKnee = sampleCyclicCurve(WALK_KNEE_KEYS, uLeft);
  const walkLeftAnkle = sampleCyclicCurve(WALK_ANKLE_KEYS, uLeft);

  const walkRightHip = sampleCyclicCurve(WALK_HIP_KEYS, uRight);
  const walkRightKnee = sampleCyclicCurve(WALK_KNEE_KEYS, uRight);
  const walkRightAnkle = sampleCyclicCurve(WALK_ANKLE_KEYS, uRight);

  const runLeftHip = sampleCyclicCurve(RUN_HIP_KEYS, uLeft);
  const runLeftKnee = sampleCyclicCurve(RUN_KNEE_KEYS, uLeft);
  const runLeftAnkle = sampleCyclicCurve(RUN_ANKLE_KEYS, uLeft);

  const runRightHip = sampleCyclicCurve(RUN_HIP_KEYS, uRight);
  const runRightKnee = sampleCyclicCurve(RUN_KNEE_KEYS, uRight);
  const runRightAnkle = sampleCyclicCurve(RUN_ANKLE_KEYS, uRight);

  const gaitGain = clamp(locoPresence * (0.38 + 0.62 * strideAmpScale), 0, 1.15);

  // Subtle grounded pivot step contribution when turning briskly in place
  const turnStepGain =
    sm.currentState === 'turn_in_place'
      ? clamp(Math.abs(sm.turnHeadLead) * 0.18, 0, 0.28) * (1 - locoPresence)
      : 0;
  const totalLegGain = Math.max(gaitGain, turnStepGain);

  const leftHipGait = lerp(walkLeftHip, runLeftHip, runWeight) * totalLegGain;
  const rightHipGait = lerp(walkRightHip, runRightHip, runWeight) * totalLegGain;

  const leftKneeGait = Math.max(
    0,
    lerp(walkLeftKnee, runLeftKnee, runWeight) * totalLegGain + sm.stoppingImpulse * 0.16,
  );
  const rightKneeGait = Math.max(
    0,
    lerp(walkRightKnee, runRightKnee, runWeight) * totalLegGain + sm.stoppingImpulse * 0.16,
  );

  // Stance-foot grounding: ankle adapts during stance so shoe sole stays flush on ground
  const leftAnkleGait = lerp(walkLeftAnkle, runLeftAnkle, runWeight) * totalLegGain;
  const rightAnkleGait = lerp(walkRightAnkle, runRightAnkle, runWeight) * totalLegGain;

  // Pelvis vertical trajectory:
  // Walking vaults UP at mid-stance (u=0.25/0.75) and dips at heel-strike (u=0.0/0.5)
  // Running compresses DOWN at mid-stance (u=0.18/0.68) and floats UP during aerial phase (u=0.44/0.94)
  const walkVertical = (-Math.cos(state.gaitPhase * 2) * 0.015 - 0.008) * gaitGain;
  const runVertical = (-Math.sin(state.gaitPhase * 2 - 0.35) * 0.036 - 0.012) * gaitGain;
  const stoppingDrop = -sm.stoppingImpulse * 0.022;
  const locoPelvisY = lerp(walkVertical, runVertical, runWeight) + stoppingDrop;

  // Lateral weight transfer over stance foot + pelvic axial rotation + natural hip drop
  const sinG = Math.sin(state.gaitPhase);
  const cosG = Math.cos(state.gaitPhase);
  const locoSwayX = -Math.sin(state.gaitPhase - 0.35) * (0.022 - runWeight * 0.008) * gaitGain;
  const pelvisTwist = cosG * (0.095 + runWeight * 0.045) * gaitGain;
  const spineCounterTwist = -cosG * (0.115 + runWeight * 0.065) * gaitGain;
  const pelvisStepRoll = -Math.sin(state.gaitPhase - 0.2) * (0.036 + runWeight * 0.018) * gaitGain;

  // Natural forward body lean (subtle walk lean -> athletic run lean; slight rear-lean when braking!)
  const accelPitch = clamp(sm.smoothedAccel * 0.028, -0.075, 0.08);
  const forwardLean =
    (0.045 + runWeight * 0.155) * gaitGain + accelPitch - sm.stoppingImpulse * 0.055;
  const turnBankRoll = -sm.turnTorsoLag * (0.035 + runWeight * 0.032) * clamp(locoPresence + 0.15, 0, 1);

  // Coordinated opposite arm swing with natural humeral inward cross-body yaw, dynamic elbow bend, and wrist follow-through
  const armDriveAmp = (0.36 + runWeight * 0.56) * gaitGain;
  // When left leg is forward (cosG > 0 at u=0 -> hipPitch < 0), right arm swings forward (pitch < 0) and left arm back (pitch > 0)
  const leftArmWalkPitch = cosG * armDriveAmp;
  const rightArmWalkPitch = -cosG * armDriveAmp;
  // Arms swing slightly inward across centerline on forward swing (classic natural running/walking form)
  const leftArmWalkYaw = Math.max(0, -cosG) * (0.08 + runWeight * 0.18) * gaitGain;
  const rightArmWalkYaw = -Math.max(0, cosG) * (0.08 + runWeight * 0.18) * gaitGain;
  // Elbow bends deeper during forward swing and much deeper (~85-95 deg) during running
  const leftWalkElbow =
    -(0.12 + Math.max(0, -cosG) * 0.22 + runWeight * (0.86 + Math.max(0, -cosG) * 0.24)) *
    gaitGain;
  const rightWalkElbow =
    -(0.12 + Math.max(0, cosG) * 0.22 + runWeight * (0.86 + Math.max(0, cosG) * 0.24)) *
    gaitGain;
  // Relaxed wrist pitch lag follows arm swing momentum
  const leftWalkWristPitch = -sinG * (0.08 + runWeight * 0.06) * gaitGain;
  const rightWalkWristPitch = sinG * (0.08 + runWeight * 0.06) * gaitGain;

  // 9. Hand Gestures & Conversational Body Language (understated, natural, additive)
  if (input.gesture !== state.gestureId) {
    state.gestureId = input.gesture;
    state.gestureTime = 0;
  }
  const hasGesture = input.gesture !== 'none' || input.isTalking;
  state.gestureBlend = damp(state.gestureBlend, hasGesture ? 1 : 0, 5.2, dt);
  state.gestureTime += dt;

  let gestPitchL = 0;
  let gestYawL = 0;
  let gestRollL = 0;
  let gestElbowL = 0;
  let gestWristPitchL = 0;
  let gestWristRollL = 0;
  let gestPitchR = 0;
  let gestYawR = 0;
  let gestRollR = 0;
  let gestElbowR = 0;
  let gestWristPitchR = 0;
  let gestWristRollR = 0;
  let gestHeadNod = 0;
  let gestHeadRoll = 0;
  let gestTorsoLean = 0;

  if (state.gestureBlend > 0.005) {
    const gt = state.gestureTime;
    if (input.gesture === 'subtle_wave') {
      gestPitchR = -0.78;
      gestYawR = -0.08;
      gestRollR = 0.32 + Math.sin(gt * 4.8) * 0.1;
      gestElbowR = -1.12;
      gestWristPitchR = -0.14;
      gestWristRollR = Math.sin(gt * 4.8) * 0.18;
    } else if (input.gesture === 'phone_use') {
      // Natural chest-height smartphone glance with subtle thumb/wrist micro-motion
      gestPitchR = -0.46;
      gestYawR = -0.26;
      gestRollR = 0.04;
      gestElbowR = -1.32;
      gestWristPitchR = -0.28 + Math.sin(gt * 2.6) * 0.03;
      gestWristRollR = 0.22;
      gestPitchL = -0.14;
      gestElbowL = -0.35;
      gestHeadNod = 0.22; // gentle downward glance at phone screen
      gestTorsoLean = 0.03;
    } else if (input.gesture === 'hold_hands') {
      // Warm gentle hand-in-hand reach forward
      gestPitchL = -0.38;
      gestYawL = 0.16;
      gestRollL = -0.04;
      gestElbowL = -0.34;
      gestWristPitchL = -0.08;
      gestPitchR = -0.42;
      gestYawR = -0.18;
      gestRollR = 0.04;
      gestElbowR = -0.38;
      gestWristPitchR = -0.08;
      gestHeadRoll = Math.sin(gt * 0.8) * 0.045;
      gestTorsoLean = 0.05;
    } else if (input.gesture === 'hug') {
      // Soft natural two-arm embrace with gentle breathing sway and subtle head rest
      const sway = Math.sin(gt * 1.15) * 0.025;
      gestPitchL = -0.82;
      gestYawL = 0.42;
      gestRollL = -0.26;
      gestElbowL = -1.18;
      gestWristPitchL = -0.12;
      gestPitchR = -0.76;
      gestYawR = -0.4;
      gestRollR = 0.24;
      gestElbowR = -1.12;
      gestWristPitchR = -0.1;
      gestTorsoLean = 0.095;
      gestHeadNod = 0.06;
      gestHeadRoll = 0.12 + sway;
    } else if (input.gesture === 'kiss') {
      // Tender close lean-in with soft hand on shoulder/waist and subtle head tilt
      gestPitchL = -0.62;
      gestYawL = 0.34;
      gestRollL = -0.14;
      gestElbowL = -0.98;
      gestPitchR = -0.74;
      gestYawR = -0.32;
      gestRollR = 0.12;
      gestElbowR = -1.24;
      gestWristPitchR = -0.18;
      gestTorsoLean = 0.12;
      gestHeadNod = -0.04;
      gestHeadRoll = 0.14;
    } else if (input.gesture === 'cuddle') {
      // Relaxed close sofa cuddle with warm shoulder lean and gentle arm drape
      const sway = Math.sin(gt * 0.85) * 0.02;
      gestPitchL = -0.42;
      gestYawL = 0.32;
      gestRollL = -0.14;
      gestElbowL = -0.92;
      gestPitchR = -0.34;
      gestYawR = -0.22;
      gestRollR = 0.08;
      gestElbowR = -0.78;
      gestTorsoLean = 0.04;
      gestHeadRoll = -0.14 + sway;
      gestHeadNod = 0.05;
    } else if (input.gesture === 'romantic_flirt') {
      // Poised warm flirtatious poise: slight chin/head tilt, soft hand gesture near collarbone
      gestPitchR = -0.52 + Math.sin(gt * 1.4) * 0.04;
      gestYawR = -0.24;
      gestRollR = 0.1;
      gestElbowR = -1.26;
      gestWristPitchR = -0.18 + Math.cos(gt * 1.6) * 0.06;
      gestWristRollR = 0.14;
      gestPitchL = -0.1;
      gestElbowL = -0.26;
      gestHeadRoll = -0.09 + Math.sin(gt * 1.1) * 0.03;
      gestHeadNod = 0.04;
    } else if (input.gesture === 'open_explain' || input.isTalking) {
      const talkAmp = input.isTalking ? 0.4 + 0.55 * energy : 0.72;
      gestPitchL = (-0.25 + Math.sin(gt * 2.1) * 0.12) * talkAmp;
      gestYawL = (0.06 + Math.sin(gt * 1.5) * 0.05) * talkAmp;
      gestRollL = (-0.12 - Math.cos(gt * 1.7) * 0.05) * talkAmp;
      gestElbowL = (-0.64 + Math.sin(gt * 2.1 + 0.5) * 0.16) * talkAmp;
      gestWristPitchL = Math.cos(gt * 2.2) * 0.12 * talkAmp;
      gestWristRollL = Math.sin(gt * 2.4) * 0.16 * talkAmp;

      gestPitchR = (-0.31 + Math.cos(gt * 1.9) * 0.14) * talkAmp;
      gestYawR = (-0.08 + Math.cos(gt * 1.4) * 0.05) * talkAmp;
      gestRollR = (0.14 + Math.sin(gt * 1.6) * 0.06) * talkAmp;
      gestElbowR = (-0.7 + Math.cos(gt * 1.9 + 0.55) * 0.18) * talkAmp;
      gestWristPitchR = Math.sin(gt * 2.0) * 0.12 * talkAmp;
      gestWristRollR = Math.cos(gt * 2.2) * 0.18 * talkAmp;
      // Subtle conversational nod beats
      gestHeadNod = Math.sin(gt * 2.4) * 0.032 * talkAmp;
    } else if (input.gesture === 'thoughtful_nod') {
      gestHeadNod = Math.sin(gt * 2.8) * 0.11;
      gestPitchR = -0.38;
      gestYawR = -0.1;
      gestElbowR = -0.88;
      gestRollR = -0.05;
      gestWristPitchR = -0.08;
    }
  }

  // 10. Multi-Phase Physical Sitting & Standing Kinematics (No Instant Pose Teleport!)
  const seatDepth = sitKin.seatDepth;
  const seatedRelax = sitKin.seatedRelaxation;
  // Subtle living seated posture adjustments (gentle breathing sway & weight settle)
  const seatedMicroSway = Math.sin(t * 0.42) * 0.008 * seatedRelax;
  const seatedSpineSettle = -0.05 * seatedRelax + Math.sin(t * 0.55) * 0.012 * seatedRelax;

  const sitPelvisDrop = -0.38 * seatDepth;
  const sitHipPitch = -1.42 * seatDepth - sitKin.trunkCounterLean * 0.35;
  const sitKneePitch = 1.46 * seatDepth + sitKin.armSupportImpulse * 0.12;
  // During sit/stand transitions, feet stay planted flat on the floor as shins tilt slightly!
  const sitAnklePitch = -0.04 * seatDepth - sitKin.trunkCounterLean * 0.25;

  // Arms move naturally forward for balance during sit-enter and push subtly off thighs on stand-up
  const sitArmPitch = -0.26 * seatDepth - sitKin.armSupportImpulse * 0.22;
  const sitElbowPitch = -0.52 * seatDepth - sitKin.armSupportImpulse * 0.18;

  // 11. Vestibular Head Stabilization (real humans stabilize head pitch & roll during locomotion!)
  const gB = state.gestureBlend * (1 - Math.min(locoPresence * 0.85, 0.85));
  const standFactor = 1 - seatDepth;

  const pelvisPitch = forwardLean * 0.42 + sitKin.trunkCounterLean * 0.35 + gestTorsoLean * gB * 0.35;
  const spinePitch =
    breathSpinePitch +
    forwardLean * 0.58 +
    sitKin.trunkCounterLean * 0.85 +
    seatedSpineSettle +
    gestTorsoLean * gB * 0.65;
  const pelvisRoll = idleHipRoll + pelvisStepRoll + turnBankRoll;
  const spineRoll = -idleHipRoll * 0.62 - pelvisStepRoll * 0.72 + turnBankRoll * 0.25;

  // Head counter-rotates subtly against torso lean & roll to keep gaze level on horizon
  const headStabPitch = -(pelvisPitch + spinePitch) * 0.58;
  const headStabRoll = -(pelvisRoll + spineRoll) * 0.65;
  const talkHeadTilt =
    state.talkingBlend * Math.sin(t * 1.38) * 0.042 * (0.45 + input.personality.expressiveness * 0.55);
  const headRoll = clamp(
    headStabRoll - combinedGazeYaw * 0.08 + Math.sin(t * 0.52) * 0.016 + talkHeadTilt + gestHeadRoll * gB,
    -0.32,
    0.32,
  );

  // 12. Secondary Spring Hair & Cloth Sway
  const targetHairSwayX = clamp(
    -sm.turnHeadLead * 0.045 - headYaw * 0.06 - pelvisRoll * 0.25,
    -0.15,
    0.15,
  );
  const targetHairSwayZ = clamp(
    locoPresence * (0.075 + runWeight * 0.07) + Math.abs(sinG) * locoPresence * 0.032,
    -0.05,
    0.19,
  );
  state.hairSwayX = damp(state.hairSwayX, targetHairSwayX, 7.2, dt);
  state.hairSwayZ = damp(state.hairSwayZ, targetHairSwayZ, 7.2, dt);

  const face: FacialRigPose = {
    blinkWeight: effectiveBlinkWeight,
    eyelidOpenOffset,
    browHeightL: state.browHeightL + talkBrowBoost,
    browHeightR: state.browHeightR + talkBrowBoost,
    browTiltL: state.browTiltL,
    browTiltR: state.browTiltR,
    eyeYaw: state.currentEyeYaw,
    eyePitch: state.currentEyePitch,
    smileWeight: state.smileWeight,
    mouthOpen: state.mouthOpen,
    lipPucker: state.lipPucker,
    blushIntensity: state.blushIntensity,
  };

  return {
    animationState: sm.currentState,
    stateWeights: { ...sm.weights },
    pelvisYOffset: locoPelvisY * standFactor + sitPelvisDrop,
    pelvisSwayX: idleShiftSway + locoSwayX * standFactor + seatedMicroSway,
    pelvisShiftZ: sitKin.pelvisForwardShift,
    pelvisYaw: pelvisTwist * standFactor + turnPelvisLagYaw,
    pelvisPitch,
    pelvisRoll,
    spinePitch,
    spineYaw: spineCounterTwist * standFactor + turnSpineYaw + state.currentLookYaw * 0.14,
    spineRoll,
    chestBreathScale,
    neckYaw,
    neckPitch: clamp(neckPitch + headStabPitch * 0.35, -0.22, 0.22),
    headYaw,
    headPitch: clamp(headPitchBase + headStabPitch * 0.65 + gestHeadNod * gB, -0.34, 0.38),
    headRoll,
    leftShoulderPitch:
      baseArmPitchL * standFactor + leftArmWalkPitch * standFactor + sitArmPitch + gestPitchL * gB,
    leftShoulderYaw: baseArmYawL * standFactor + leftArmWalkYaw * standFactor + gestYawL * gB,
    leftShoulderRoll:
      baseArmRollL - breathShoulderLift - sitKin.armSupportImpulse * 0.05 + gestRollL * gB,
    leftElbowPitch: clamp(
      baseElbowL * standFactor + leftWalkElbow * standFactor + sitElbowPitch + gestElbowL * gB,
      -2.25,
      -0.06,
    ),
    leftWristPitch: idleWristMicroL + leftWalkWristPitch * standFactor + gestWristPitchL * gB,
    leftWristRoll: gestWristRollL * gB,
    rightShoulderPitch:
      baseArmPitchR * standFactor +
      rightArmWalkPitch * standFactor +
      sitArmPitch +
      gestPitchR * gB,
    rightShoulderYaw: baseArmYawR * standFactor + rightArmWalkYaw * standFactor + gestYawR * gB,
    rightShoulderRoll:
      baseArmRollR + breathShoulderLift + sitKin.armSupportImpulse * 0.05 + gestRollR * gB,
    rightElbowPitch: clamp(
      baseElbowR * standFactor + rightWalkElbow * standFactor + sitElbowPitch + gestElbowR * gB,
      -2.25,
      -0.06,
    ),
    rightWristPitch: idleWristMicroR + rightWalkWristPitch * standFactor + gestWristPitchR * gB,
    rightWristRoll: gestWristRollR * gB,
    leftHipPitch: (leftHipGait + leftIdleHipRelax) * standFactor + sitHipPitch,
    leftHipRoll: -idleHipRoll * 0.42 + 0.045 * seatDepth,
    leftKneePitch: clamp((leftKneeGait + leftIdleKneeRelax) * standFactor + sitKneePitch, 0, 2.25),
    leftAnklePitch: leftAnkleGait * standFactor + sitAnklePitch,
    rightHipPitch: (rightHipGait + rightIdleHipRelax) * standFactor + sitHipPitch,
    rightHipRoll: -idleHipRoll * 0.42 - 0.045 * seatDepth,
    rightKneePitch: clamp(
      (rightKneeGait + rightIdleKneeRelax) * standFactor + sitKneePitch,
      0,
      2.25,
    ),
    rightAnklePitch: rightAnkleGait * standFactor + sitAnklePitch,
    hairSwayX: state.hairSwayX,
    hairSwayZ: state.hairSwayZ,
    footContactEvent,
    face,
  };
}
