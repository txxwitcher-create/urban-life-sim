import type { TimeOfDayPreset } from './types';

export interface RGBTuple {
  r: number;
  g: number;
  b: number;
}

export interface DayNightState {
  hours: number;
  preset: TimeOfDayPreset;
  sunPosition: { x: number; y: number; z: number };
  sunColor: RGBTuple;
  sunIntensity: number;
  hemiSkyColor: RGBTuple;
  hemiGroundColor: RGBTuple;
  hemiIntensity: number;
  skyTopColor: RGBTuple;
  skyHorizonColor: RGBTuple;
  fogColor: RGBTuple;
  fogNear: number;
  fogFar: number;
  exposure: number;
  /** 0 = off (daylight), 1 = full warm interior glow (sunset/night) */
  interiorLightFactor: number;
  /** 0 = off, 1 = full streetlamp + porch sconce glow */
  exteriorLampFactor: number;
  /** 0 = invisible, 1 = crisp night stars */
  starOpacity: number;
}

export const TIME_PRESET_HOURS: Record<TimeOfDayPreset, number> = {
  morning: 8.2,
  afternoon: 14.0,
  sunset: 18.6,
  night: 22.0,
};

interface LightingKeyframe {
  hour: number;
  sunColor: RGBTuple;
  sunIntensity: number;
  hemiSky: RGBTuple;
  hemiGround: RGBTuple;
  hemiIntensity: number;
  skyTop: RGBTuple;
  skyHorizon: RGBTuple;
  fog: RGBTuple;
  fogNear: number;
  fogFar: number;
  exposure: number;
  interiorLight: number;
  exteriorLamp: number;
  starOpacity: number;
}

const KEYFRAMES: LightingKeyframe[] = [
  {
    // Midnight (0:00)
    hour: 0,
    sunColor: { r: 0.48, g: 0.58, b: 0.82 },
    sunIntensity: 0.42,
    hemiSky: { r: 0.16, g: 0.22, b: 0.36 },
    hemiGround: { r: 0.08, g: 0.09, b: 0.12 },
    hemiIntensity: 0.55,
    skyTop: { r: 0.04, g: 0.07, b: 0.14 },
    skyHorizon: { r: 0.09, g: 0.13, b: 0.22 },
    fog: { r: 0.08, g: 0.12, b: 0.20 },
    fogNear: 28,
    fogFar: 110,
    exposure: 0.92,
    interiorLight: 1.0,
    exteriorLamp: 1.0,
    starOpacity: 1.0,
  },
  {
    // Early Dawn (6:00)
    hour: 6,
    sunColor: { r: 0.98, g: 0.72, b: 0.52 },
    sunIntensity: 1.15,
    hemiSky: { r: 0.56, g: 0.66, b: 0.84 },
    hemiGround: { r: 0.28, g: 0.26, b: 0.22 },
    hemiIntensity: 0.65,
    skyTop: { r: 0.28, g: 0.46, b: 0.72 },
    skyHorizon: { r: 0.90, g: 0.70, b: 0.58 },
    fog: { r: 0.78, g: 0.72, b: 0.68 },
    fogNear: 34,
    fogFar: 125,
    exposure: 1.02,
    interiorLight: 0.45,
    exteriorLamp: 0.35,
    starOpacity: 0.15,
  },
  {
    // Morning (8:20) — crisp golden-cool early sun
    hour: 8.2,
    sunColor: { r: 1.0, g: 0.91, b: 0.78 },
    sunIntensity: 2.2,
    hemiSky: { r: 0.62, g: 0.79, b: 0.98 },
    hemiGround: { r: 0.34, g: 0.36, b: 0.28 },
    hemiIntensity: 0.8,
    skyTop: { r: 0.27, g: 0.55, b: 0.88 },
    skyHorizon: { r: 0.82, g: 0.88, b: 0.94 },
    fog: { r: 0.80, g: 0.86, b: 0.92 },
    fogNear: 44,
    fogFar: 155,
    exposure: 1.04,
    interiorLight: 0.24,
    exteriorLamp: 0.0,
    starOpacity: 0.0,
  },
  {
    // Afternoon (14:00) — balanced cinematic daylight with sculptural shadows
    hour: 14.0,
    sunColor: { r: 1.0, g: 0.95, b: 0.87 },
    sunIntensity: 2.65,
    hemiSky: { r: 0.54, g: 0.76, b: 0.98 },
    hemiGround: { r: 0.36, g: 0.39, b: 0.30 },
    hemiIntensity: 0.84,
    skyTop: { r: 0.21, g: 0.51, b: 0.86 },
    skyHorizon: { r: 0.76, g: 0.86, b: 0.94 },
    fog: { r: 0.76, g: 0.84, b: 0.91 },
    fogNear: 50,
    fogFar: 170,
    exposure: 1.06,
    interiorLight: 0.18,
    exteriorLamp: 0.0,
    starOpacity: 0.0,
  },
  {
    // Golden Sunset (18:36) — rich amber sun against violet-indigo zenith
    hour: 18.6,
    sunColor: { r: 1.0, g: 0.56, b: 0.29 },
    sunIntensity: 1.95,
    hemiSky: { r: 0.52, g: 0.44, b: 0.64 },
    hemiGround: { r: 0.30, g: 0.22, b: 0.16 },
    hemiIntensity: 0.68,
    skyTop: { r: 0.17, g: 0.24, b: 0.46 },
    skyHorizon: { r: 0.95, g: 0.54, b: 0.33 },
    fog: { r: 0.76, g: 0.52, b: 0.42 },
    fogNear: 36,
    fogFar: 135,
    exposure: 1.03,
    interiorLight: 0.9,
    exteriorLamp: 0.85,
    starOpacity: 0.24,
  },
  {
    // Night (22:00) — silver-blue moonlight with inviting warm home windows & street lamps
    hour: 22.0,
    sunColor: { r: 0.50, g: 0.62, b: 0.88 },
    sunIntensity: 0.48,
    hemiSky: { r: 0.16, g: 0.23, b: 0.39 },
    hemiGround: { r: 0.07, g: 0.08, b: 0.12 },
    hemiIntensity: 0.54,
    skyTop: { r: 0.03, g: 0.06, b: 0.14 },
    skyHorizon: { r: 0.09, g: 0.14, b: 0.24 },
    fog: { r: 0.08, g: 0.13, b: 0.22 },
    fogNear: 30,
    fogFar: 118,
    exposure: 0.95,
    interiorLight: 1.0,
    exteriorLamp: 1.0,
    starOpacity: 1.0,
  },
  {
    // Wrap Midnight (24:00)
    hour: 24.0,
    sunColor: { r: 0.48, g: 0.58, b: 0.82 },
    sunIntensity: 0.42,
    hemiSky: { r: 0.16, g: 0.22, b: 0.36 },
    hemiGround: { r: 0.08, g: 0.09, b: 0.12 },
    hemiIntensity: 0.55,
    skyTop: { r: 0.04, g: 0.07, b: 0.14 },
    skyHorizon: { r: 0.09, g: 0.13, b: 0.22 },
    fog: { r: 0.08, g: 0.12, b: 0.20 },
    fogNear: 28,
    fogFar: 110,
    exposure: 0.92,
    interiorLight: 1.0,
    exteriorLamp: 1.0,
    starOpacity: 1.0,
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRGB(a: RGBTuple, b: RGBTuple, t: number): RGBTuple {
  return {
    r: lerp(a.r, b.r, t),
    g: lerp(a.g, b.g, t),
    b: lerp(a.b, b.b, t),
  };
}

export function normalizeHours(hours: number): number {
  const mod = hours % 24;
  return mod < 0 ? mod + 24 : mod;
}

export function classifyTimePreset(hours: number): TimeOfDayPreset {
  const h = normalizeHours(hours);
  if (h >= 5.5 && h < 11.5) return 'morning';
  if (h >= 11.5 && h < 17.0) return 'afternoon';
  if (h >= 17.0 && h < 20.0) return 'sunset';
  return 'night';
}

export function formatClockTime(hours: number): string {
  const h = normalizeHours(hours);
  const wholeHours = Math.floor(h);
  const minutes = Math.floor((h - wholeHours) * 60);
  const suffix = wholeHours >= 12 ? 'PM' : 'AM';
  const displayHour = wholeHours % 12 === 0 ? 12 : wholeHours % 12;
  return `${displayHour}:${minutes.toString().padStart(2, '0')} ${suffix}`;
}

/**
 * Evaluates physically coherent lighting, sky, fog, and interior/exterior lamp curves
 * for any continuous hour in [0, 24). Designed so Step 4 can smoothly animate `hours`.
 */
export function evaluateDayNight(rawHours: number): DayNightState {
  const hours = normalizeHours(rawHours);

  let k0 = KEYFRAMES[0];
  let k1 = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (hours >= KEYFRAMES[i].hour && hours <= KEYFRAMES[i + 1].hour) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, k1.hour - k0.hour);
  const rawT = (hours - k0.hour) / span;
  // Smoothstep for organic transitions
  const t = rawT * rawT * (3 - 2 * rawT);

  // Sun / Moon arc: day (6..19.5) sweeps East (+X) to West (-X) across southern sky (+Z)
  // Night uses elevated moonlight angle so shadows & silhouettes remain readable
  const isDayArc = hours >= 5.5 && hours <= 19.6;
  let sunX: number;
  let sunY: number;
  let sunZ: number;

  if (isDayArc) {
    const dayProgress = (hours - 5.5) / (19.6 - 5.5); // 0 = sunrise East, 1 = sunset West
    const angle = dayProgress * Math.PI;
    sunX = Math.cos(angle) * 48;
    sunY = Math.max(6, Math.sin(angle) * 44);
    sunZ = 22 + Math.sin(angle) * 8;
  } else {
    // Moonlight elevated cleanly in the night sky
    sunX = -26;
    sunY = 34;
    sunZ = 20;
  }

  return {
    hours,
    preset: classifyTimePreset(hours),
    sunPosition: { x: sunX, y: sunY, z: sunZ },
    sunColor: lerpRGB(k0.sunColor, k1.sunColor, t),
    sunIntensity: lerp(k0.sunIntensity, k1.sunIntensity, t),
    hemiSkyColor: lerpRGB(k0.hemiSky, k1.hemiSky, t),
    hemiGroundColor: lerpRGB(k0.hemiGround, k1.hemiGround, t),
    hemiIntensity: lerp(k0.hemiIntensity, k1.hemiIntensity, t),
    skyTopColor: lerpRGB(k0.skyTop, k1.skyTop, t),
    skyHorizonColor: lerpRGB(k0.skyHorizon, k1.skyHorizon, t),
    fogColor: lerpRGB(k0.fog, k1.fog, t),
    fogNear: lerp(k0.fogNear, k1.fogNear, t),
    fogFar: lerp(k0.fogFar, k1.fogFar, t),
    exposure: lerp(k0.exposure, k1.exposure, t),
    interiorLightFactor: lerp(k0.interiorLight, k1.interiorLight, t),
    exteriorLampFactor: lerp(k0.exteriorLamp, k1.exteriorLamp, t),
    starOpacity: lerp(k0.starOpacity, k1.starOpacity, t),
  };
}
