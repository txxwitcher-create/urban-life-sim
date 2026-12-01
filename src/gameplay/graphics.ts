export type GraphicsQualityPreset = 'performance' | 'balanced' | 'high';

export interface GraphicsQualityProfile {
  id: GraphicsQualityPreset;
  label: string;
  description: string;
  pixelRatioCap: number;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  maxAnisotropy: number;
  envIntensityScale: number;
  detailDensity: 'low' | 'medium' | 'high';
  foliageWind: boolean;
  farClip: number;
  lodHighDist: number;
  lodMediumDist: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsQualityPreset, GraphicsQualityProfile> = {
  performance: {
    id: 'performance',
    label: 'Performance',
    description: 'Prioritizes smooth 60 FPS and low battery use on older Android devices.',
    pixelRatioCap: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    maxAnisotropy: 2,
    envIntensityScale: 0.78,
    detailDensity: 'low',
    foliageWind: false,
    farClip: 175,
    lodHighDist: 8,
    lodMediumDist: 17,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    description: 'Crisp shadows, reflections, and smooth frame rate for most smartphones.',
    pixelRatioCap: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    maxAnisotropy: 4,
    envIntensityScale: 1.0,
    detailDensity: 'medium',
    foliageWind: true,
    farClip: 225,
    lodHighDist: 12,
    lodMediumDist: 24,
  },
  high: {
    id: 'high',
    label: 'High',
    description: 'Maximum shadow clarity, reflections, foliage detail, and full resolution.',
    pixelRatioCap: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    maxAnisotropy: 8,
    envIntensityScale: 1.16,
    detailDensity: 'high',
    foliageWind: true,
    farClip: 260,
    lodHighDist: 16,
    lodMediumDist: 30,
  },
};

export const GRAPHICS_PRESET_ORDER: GraphicsQualityPreset[] = [
  'performance',
  'balanced',
  'high',
];

/**
 * Resolves effective renderer settings taking software WebGL fallback into account
 * without altering world layout, gameplay logic, or visible actors.
 */
export function resolveGraphicsProfile(
  preset: GraphicsQualityPreset,
  isSoftwareGl: boolean,
  devicePixelRatio = 1,
): {
  profile: GraphicsQualityProfile;
  effectivePixelRatio: number;
  effectiveShadowsEnabled: boolean;
} {
  const profile = GRAPHICS_PRESETS[preset] ?? GRAPHICS_PRESETS.balanced;
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return {
    profile,
    effectivePixelRatio: isSoftwareGl ? 1 : Math.min(safeDpr, profile.pixelRatioCap),
    effectiveShadowsEnabled: isSoftwareGl ? false : profile.shadowsEnabled,
  };
}
