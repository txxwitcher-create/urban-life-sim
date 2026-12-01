import type { BuildingId } from '../world/types';

export type CharacterId = 'protagonist' | 'neighbor' | 'resident' | 'housekeeper';

export type CharacterGender = 'male' | 'female';

export type HairstyleId =
  | 'male_short_textured'
  | 'female_blonde_layered_lob'
  | 'female_red_wavy_midback'
  | 'female_black_sleek_chignon';

export type FacialExpressionId =
  | 'neutral'
  | 'calm'
  | 'composed'
  | 'warm_smile'
  | 'attentive'
  | 'curious'
  | 'thoughtful'
  | 'mild_surprise'
  | 'shy_blush'
  | 'affectionate'
  | 'tired'
  | 'irritated';

export type CharacterPosture = 'standing' | 'sitting';

export type CharacterGestureId =
  | 'none'
  | 'subtle_wave'
  | 'open_explain'
  | 'thoughtful_nod'
  | 'phone_use'
  | 'hold_hands'
  | 'hug'
  | 'kiss'
  | 'cuddle'
  | 'romantic_flirt';

export type CharacterLodTier = 'high' | 'medium' | 'far';

export type CharacterAnimationStateId =
  | 'idle'
  | 'turn_in_place'
  | 'walk'
  | 'run'
  | 'stopping'
  | 'sit_enter'
  | 'seated'
  | 'sit_exit'
  | 'interact'
  | 'talk';

export interface AnimationBlendWeights {
  idle: number;
  walk: number;
  run: number;
  sit: number;
  talk: number;
  gesture: number;
}

export interface BodyProportions {
  /** Total standing height in meters (feet sole at y=0 to crown of head) */
  height: number;
  shoulderWidth: number;
  chestWidth: number;
  chestDepth: number;
  bustFullness: number; // 0 for male athletic pecs, >0 for natural adult female contour
  waistWidth: number;
  waistDepth: number;
  hipWidth: number;
  hipDepth: number;
  thighRadius: number;
  calfRadius: number;
  upperArmRadius: number;
  forearmRadius: number;
  neckRadius: number;
  headScaleX: number;
  headScaleY: number;
  headScaleZ: number;
  jawStrength: number; // 0..1 angularity
  cheekboneProminence: number; // 0..1
}

export interface FacialAppearance {
  skinBaseHex: string;
  skinWarmthHex: string;
  skinShadowHex: string;
  lipHex: string;
  eyeIrisHex: string;
  eyeLimbalHex: string;
  eyebrowHex: string;
  eyebrowThickness: number;
  eyebrowArch: number;
  freckleIntensity: number; // 0..1 natural skin freckles
  stubbleIntensity: number; // 0..1 groomed facial stubble/beard
  poreDetail: number; // 0..1 subtle micro-imperfection strength
  blushIntensity: number; // 0..1 natural cheek circulation warmth
}

export interface HairAppearance {
  style: HairstyleId;
  baseHex: string;
  highlightHex: string;
  rootShadowHex: string;
  roughness: number;
  volumeScale: number;
}

export type TopGarmentStyle =
  | 'fitted_tshirt'
  | 'ribbed_wrap_knit'
  | 'draped_casual_blouse'
  | 'tailored_tunic_apron';

export type BottomGarmentStyle =
  | 'slim_jeans'
  | 'tailored_wide_trousers'
  | 'fitted_casual_trousers'
  | 'tailored_straight_trousers';

export type FootwearStyle = 'minimal_sneakers' | 'suede_loafers' | 'leather_flats';

export interface CharacterOutfitSpec {
  id: string;
  label: string;
  topStyle: TopGarmentStyle;
  topColorHex: string;
  topAccentHex: string;
  topFabric: 'cotton_jersey' | 'ribbed_knit' | 'soft_blouse' | 'tailored_linen';
  bottomStyle: BottomGarmentStyle;
  bottomColorHex: string;
  bottomFabric: 'denim' | 'linen_weave' | 'tailored_cloth';
  footwearStyle: FootwearStyle;
  footwearColorHex: string;
  soleColorHex: string;
  hasBelt?: boolean;
  beltColorHex?: string;
  hasApron?: boolean;
  apronColorHex?: string;
  hasPendant?: boolean;
}

export interface CharacterPersonalityFoundation {
  traits: readonly string[];
  defaultExpression: FacialExpressionId;
  /** Subtle ambient eye-contact & head-turn responsiveness (0..1) */
  expressiveness: number;
  /** Initial warmth bias before future Step 3+ relationship systems modify it */
  initialWarmth: number;
  /** Resting arm stance style */
  idleStance: 'relaxed_athletic' | 'poised_reserved' | 'open_warm' | 'attentive_clasped';
}

export interface CharacterHomePlacement {
  buildingId: BuildingId;
  roomLabel: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface CharacterProfile {
  readonly id: CharacterId;
  readonly fullName: string;
  readonly shortName: string;
  readonly roleLabel: string;
  readonly age: number;
  readonly gender: CharacterGender;
  readonly playable: boolean;
  /** Locked identity fingerprint so face/hair/proportions remain strictly immutable */
  readonly identityLockVersion: string;
  readonly proportions: Readonly<BodyProportions>;
  readonly face: Readonly<FacialAppearance>;
  readonly hair: Readonly<HairAppearance>;
  readonly defaultOutfitId: string;
  readonly outfits: Readonly<Record<string, Readonly<CharacterOutfitSpec>>>;
  readonly personality: Readonly<CharacterPersonalityFoundation>;
  readonly homePlacement: Readonly<CharacterHomePlacement>;
}

export interface FacialRigPose {
  blinkWeight: number; // 0 = open, 1 = closed
  /** Subtle eyelid lift/lower from gaze pitch or mild surprise (-0.12..+0.12 rad) */
  eyelidOpenOffset: number;
  browHeightL: number; // -0.008..+0.012 m
  browHeightR: number;
  browTiltL: number; // radians
  browTiltR: number;
  eyeYaw: number; // radians
  eyePitch: number; // radians
  smileWeight: number; // -0.2..+1.0
  mouthOpen: number; // 0..1 lip/jaw opening foundation
  lipPucker: number; // 0..1 speech articulation
  /** Subtle dynamic cheek warmth / blush reaction (0..1) */
  blushIntensity?: number;
}

export interface SkeletalPose {
  animationState: CharacterAnimationStateId;
  stateWeights: AnimationBlendWeights;
  /** Emitted on exact heel-strike crossing so footsteps synchronize with ground contact */
  footContactEvent: 'left' | 'right' | null;
  pelvisYOffset: number;
  pelvisSwayX: number;
  pelvisShiftZ: number;
  pelvisYaw: number;
  pelvisPitch: number;
  pelvisRoll: number;
  spinePitch: number;
  spineYaw: number;
  spineRoll: number;
  chestBreathScale: number;
  neckYaw: number;
  neckPitch: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  leftShoulderPitch: number;
  leftShoulderYaw: number;
  leftShoulderRoll: number;
  leftElbowPitch: number;
  leftWristPitch: number;
  leftWristRoll: number;
  rightShoulderPitch: number;
  rightShoulderYaw: number;
  rightShoulderRoll: number;
  rightElbowPitch: number;
  rightWristPitch: number;
  rightWristRoll: number;
  leftHipPitch: number;
  leftHipRoll: number;
  leftKneePitch: number;
  leftAnklePitch: number;
  rightHipPitch: number;
  rightHipRoll: number;
  rightKneePitch: number;
  rightAnklePitch: number;
  hairSwayX: number;
  hairSwayZ: number;
  face: FacialRigPose;
}
