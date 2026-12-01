import * as THREE from 'three';
import type { CharacterProfile, CharacterOutfitSpec } from './types';

export interface CharacterTextureBundle {
  faceAlbedo: THREE.CanvasTexture;
  faceRoughness: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  eyeMap: THREE.CanvasTexture;
  hairAlbedo: THREE.CanvasTexture;
  hairBump: THREE.CanvasTexture;
  dispose: () => void;
}

export interface SharedFabricTextures {
  cottonBump: THREE.CanvasTexture;
  cottonAlbedo: THREE.CanvasTexture;
  denimAlbedo: THREE.CanvasTexture;
  denimBump: THREE.CanvasTexture;
  ribbedKnitBump: THREE.CanvasTexture;
  ribbedKnitAlbedo: THREE.CanvasTexture;
  linenBump: THREE.CanvasTexture;
  linenAlbedo: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  dispose: () => void;
}

function makeRng(seed: number): () => number {
  let s = Math.max(1, Math.floor(Math.abs(seed)) % 2147483640);
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

function rgbaStr(c: { r: number; g: number; b: number }, a: number): string {
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates shared procedural fabric PBR maps (cotton jersey, denim twill, ribbed knit,
 * woven linen, and grained leather) reused across all character outfits for mobile efficiency.
 */
export function createSharedFabricTextures(renderer: THREE.WebGLRenderer): SharedFabricTextures {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Fine Cotton Jersey Albedo (subtle neutral weave) + Bump
  const cottonColCanvas = document.createElement('canvas');
  cottonColCanvas.width = 256;
  cottonColCanvas.height = 256;
  const ccCtx = cottonColCanvas.getContext('2d')!;
  ccCtx.fillStyle = '#e9e9e9';
  ccCtx.fillRect(0, 0, 256, 256);

  const cottonCanvas = document.createElement('canvas');
  cottonCanvas.width = 256;
  cottonCanvas.height = 256;
  const cCtx = cottonCanvas.getContext('2d')!;
  cCtx.fillStyle = '#808080';
  cCtx.fillRect(0, 0, 256, 256);
  const cRng = makeRng(101);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const micro = ((x + y) % 4 === 0 ? 11 : -8) + (cRng() - 0.5) * 18;
      const v = Math.max(0, Math.min(255, Math.floor(124 + micro)));
      cCtx.fillStyle = `rgb(${v},${v},${v})`;
      cCtx.fillRect(x, y, 2, 2);

      const cv = Math.max(218, Math.min(252, Math.floor(236 + micro * 0.45)));
      ccCtx.fillStyle = `rgb(${cv},${cv},${cv})`;
      ccCtx.fillRect(x, y, 2, 2);
    }
  }
  // Subtle heathering fibers
  for (let i = 0; i < 180; i++) {
    const x = cRng() * 256;
    const y = cRng() * 256;
    ccCtx.fillStyle = cRng() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(120,120,120,0.09)';
    ccCtx.fillRect(x, y, 3 + cRng() * 7, 1);
  }
  const cottonAlbedo = configureTexture(new THREE.CanvasTexture(cottonColCanvas), true, maxAniso, 5, 5);
  const cottonBump = configureTexture(new THREE.CanvasTexture(cottonCanvas), false, maxAniso, 6, 6);

  // 2. Selvedge Denim Twill Albedo + Bump (neutral tinted so material color controls indigo shade)
  const denimColorCanvas = document.createElement('canvas');
  denimColorCanvas.width = 256;
  denimColorCanvas.height = 256;
  const dCtx = denimColorCanvas.getContext('2d')!;
  dCtx.fillStyle = '#d7dbe2';
  dCtx.fillRect(0, 0, 256, 256);

  const denimBumpCanvas = document.createElement('canvas');
  denimBumpCanvas.width = 256;
  denimBumpCanvas.height = 256;
  const dbCtx = denimBumpCanvas.getContext('2d')!;
  dbCtx.fillStyle = '#808080';
  dbCtx.fillRect(0, 0, 256, 256);

  const dRng = makeRng(202);
  for (let i = -256; i < 512; i += 3) {
    dCtx.strokeStyle = i % 6 === 0 ? 'rgba(255,255,255,0.17)' : 'rgba(20,25,36,0.14)';
    dCtx.lineWidth = 1.3;
    dCtx.beginPath();
    dCtx.moveTo(i, 0);
    dCtx.lineTo(i + 256, 256);
    dCtx.stroke();

    dbCtx.strokeStyle = i % 6 === 0 ? 'rgba(220,220,220,0.44)' : 'rgba(60,60,60,0.44)';
    dbCtx.lineWidth = 1.4;
    dbCtx.beginPath();
    dbCtx.moveTo(i, 0);
    dbCtx.lineTo(i + 256, 256);
    dbCtx.stroke();
  }
  // Vertical warp fade & subtle slub weft threads
  for (let y = 0; y < 256; y += 3) {
    if (dRng() > 0.4) {
      dCtx.fillStyle = `rgba(255,255,255,${0.05 + dRng() * 0.08})`;
      dCtx.fillRect(0, y, 256, 1);
    }
  }
  for (let x = 0; x < 256; x += 6) {
    if (dRng() > 0.55) {
      dCtx.fillStyle = `rgba(18,22,32,${0.04 + dRng() * 0.05})`;
      dCtx.fillRect(x, 0, 2, 256);
    }
  }
  const denimAlbedo = configureTexture(new THREE.CanvasTexture(denimColorCanvas), true, maxAniso, 4, 5);
  const denimBump = configureTexture(new THREE.CanvasTexture(denimBumpCanvas), false, maxAniso, 4, 5);

  // 3. Fine Ribbed Knit Albedo + Bump (Cardigans & Knitwear)
  const ribColCanvas = document.createElement('canvas');
  ribColCanvas.width = 256;
  ribColCanvas.height = 256;
  const rcCtx = ribColCanvas.getContext('2d')!;
  rcCtx.fillStyle = '#e8e8e8';
  rcCtx.fillRect(0, 0, 256, 256);

  const ribCanvas = document.createElement('canvas');
  ribCanvas.width = 256;
  ribCanvas.height = 256;
  const rCtx = ribCanvas.getContext('2d')!;
  rCtx.fillStyle = '#808080';
  rCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    const grad = rCtx.createLinearGradient(x, 0, x + 8, 0);
    grad.addColorStop(0, '#444444');
    grad.addColorStop(0.5, '#d8d8d8');
    grad.addColorStop(1, '#444444');
    rCtx.fillStyle = grad;
    rCtx.fillRect(x, 0, 8, 256);

    const cGrad = rcCtx.createLinearGradient(x, 0, x + 8, 0);
    cGrad.addColorStop(0, '#cecece');
    cGrad.addColorStop(0.5, '#f2f2f2');
    cGrad.addColorStop(1, '#cecece');
    rcCtx.fillStyle = cGrad;
    rcCtx.fillRect(x, 0, 8, 256);
  }
  for (let y = 0; y < 256; y += 5) {
    rCtx.fillStyle = 'rgba(35,35,35,0.22)';
    rCtx.fillRect(0, y, 256, 1.5);
    rcCtx.fillStyle = 'rgba(110,110,110,0.08)';
    rcCtx.fillRect(0, y, 256, 1);
  }
  const ribbedKnitAlbedo = configureTexture(new THREE.CanvasTexture(ribColCanvas), true, maxAniso, 6, 5);
  const ribbedKnitBump = configureTexture(new THREE.CanvasTexture(ribCanvas), false, maxAniso, 6, 5);

  // 4. Tailored Woven Linen / Suiting Albedo + Bump
  const linenColCanvas = document.createElement('canvas');
  linenColCanvas.width = 256;
  linenColCanvas.height = 256;
  const lcCtx = linenColCanvas.getContext('2d')!;
  lcCtx.fillStyle = '#ecebe8';
  lcCtx.fillRect(0, 0, 256, 256);

  const linenCanvas = document.createElement('canvas');
  linenCanvas.width = 256;
  linenCanvas.height = 256;
  const lCtx = linenCanvas.getContext('2d')!;
  lCtx.fillStyle = '#808080';
  lCtx.fillRect(0, 0, 256, 256);
  const lRng = makeRng(404);
  for (let i = 0; i < 256; i += 2) {
    const a1 = 0.14 + lRng() * 0.16;
    const a2 = 0.14 + lRng() * 0.16;
    lCtx.fillStyle = `rgba(218,218,218,${a1})`;
    lCtx.fillRect(i, 0, 1, 256);
    lCtx.fillStyle = `rgba(52,52,52,${a2})`;
    lCtx.fillRect(0, i, 256, 1);

    lcCtx.fillStyle = `rgba(255,255,255,${a1 * 0.35})`;
    lcCtx.fillRect(i, 0, 1, 256);
    lcCtx.fillStyle = `rgba(115,112,106,${a2 * 0.25})`;
    lcCtx.fillRect(0, i, 256, 1);
  }
  const linenAlbedo = configureTexture(new THREE.CanvasTexture(linenColCanvas), true, maxAniso, 6, 6);
  const linenBump = configureTexture(new THREE.CanvasTexture(linenCanvas), false, maxAniso, 7, 7);

  // 5. Fine Grained Leather Bump
  const leatherCanvas = document.createElement('canvas');
  leatherCanvas.width = 256;
  leatherCanvas.height = 256;
  const leCtx = leatherCanvas.getContext('2d')!;
  leCtx.fillStyle = '#808080';
  leCtx.fillRect(0, 0, 256, 256);
  const leRng = makeRng(505);
  for (let i = 0; i < 1600; i++) {
    const px = leRng() * 256;
    const py = leRng() * 256;
    const pr = 1.0 + leRng() * 2.2;
    const shade = Math.floor(86 + leRng() * 82);
    leCtx.fillStyle = `rgba(${shade},${shade},${shade},0.46)`;
    leCtx.beginPath();
    leCtx.arc(px, py, pr, 0, Math.PI * 2);
    leCtx.fill();
  }
  const leatherBump = configureTexture(new THREE.CanvasTexture(leatherCanvas), false, maxAniso, 4, 4);

  return {
    cottonBump,
    cottonAlbedo,
    denimAlbedo,
    denimBump,
    ribbedKnitBump,
    ribbedKnitAlbedo,
    linenBump,
    linenAlbedo,
    leatherBump,
    dispose: () => {
      cottonBump.dispose();
      cottonAlbedo.dispose();
      denimAlbedo.dispose();
      denimBump.dispose();
      ribbedKnitBump.dispose();
      ribbedKnitAlbedo.dispose();
      linenBump.dispose();
      linenAlbedo.dispose();
      leatherBump.dispose();
    },
  };
}

/**
 * Generates high-fidelity locked-identity procedural PBR textures for a character:
 * - 1024x1024 anatomical face albedo (aligned to SphereGeometry with phiStart = -PI/2 so u=0.5 is front +Z)
 *   featuring hemoglobin/melanin color zones, subsurface cheek/nose/ear warmth, orbital socket AO,
 *   painted brow micro-hairs, soft lashline shading, micro-pores, natural freckles, and groomed stubble
 * - 512x512 anatomical face roughness map (natural specular T-zone vs matte cheeks/jaw)
 * - 512x512 micro-pore skin bump map
 * - 512x512 photorealistic iris + limbal ring + sclera + corneal catchlight eye texture
 * - 512x512 multi-tonal hair strand albedo + anisotropic-feel bump map
 */
export function createCharacterTextures(
  profile: CharacterProfile,
  renderer: THREE.WebGLRenderer,
): CharacterTextureBundle {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const seedBase = profile.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17);
  const rng = makeRng(seedBase);

  const skinBase = hexToRgb(profile.face.skinBaseHex);
  const skinWarm = hexToRgb(profile.face.skinWarmthHex);
  const skinShadow = hexToRgb(profile.face.skinShadowHex);
  const lipColor = hexToRgb(profile.face.lipHex);
  const browColor = hexToRgb(profile.face.eyebrowHex);
  const hairBase = hexToRgb(profile.hair.baseHex);
  const hairHi = hexToRgb(profile.hair.highlightHex);
  const hairRoot = hexToRgb(profile.hair.rootShadowHex);

  // =========================================================================
  // 1. HIGH-RES FACE ALBEDO TEXTURE (1024 x 1024) — front centered at u = 0.5
  // =========================================================================
  const fW = 1024;
  const fH = 1024;
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = fW;
  faceCanvas.height = fH;
  const ctx = faceCanvas.getContext('2d')!;

  // Base skin tone
  ctx.fillStyle = profile.face.skinBaseHex;
  ctx.fillRect(0, 0, fW, fH);

  // Classic facial color-zone realism:
  // Upper forehead slightly golden, mid-face rosy hemoglobin, lower jaw cooler olive/shadow
  const zoneGrad = ctx.createLinearGradient(0, fH * 0.18, 0, fH * 0.88);
  zoneGrad.addColorStop(0, 'rgba(245, 214, 170, 0.08)');
  zoneGrad.addColorStop(0.36, rgbaStr(skinWarm, 0.14));
  zoneGrad.addColorStop(0.6, rgbaStr(skinWarm, 0.1));
  zoneGrad.addColorStop(0.82, rgbaStr(skinShadow, 0.14));
  zoneGrad.addColorStop(1, rgbaStr(skinShadow, 0.28));
  ctx.fillStyle = zoneGrad;
  ctx.fillRect(0, 0, fW, fH);

  // Temple & lateral cheek sculptural shadow for natural 3D depth
  for (const side of [-1, 1]) {
    const tx = fW * (0.5 + side * 0.16);
    const ty = fH * 0.52;
    const tempGrad = ctx.createRadialGradient(tx, ty, 12, tx, ty, 130);
    tempGrad.addColorStop(0, rgbaStr(skinShadow, 0.22));
    tempGrad.addColorStop(1, rgbaStr(skinShadow, 0));
    ctx.fillStyle = tempGrad;
    ctx.beginPath();
    ctx.ellipse(tx, ty, 110, 175, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subsurface cheek warmth / natural blush
  const blushAlpha = 0.11 + profile.face.blushIntensity * 0.24;
  for (const side of [-1, 1]) {
    const cx = fW * (0.5 + side * 0.082);
    const cy = fH * 0.562;
    const rad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 102);
    rad.addColorStop(0, rgbaStr(skinWarm, blushAlpha));
    rad.addColorStop(0.65, rgbaStr(skinWarm, blushAlpha * 0.42));
    rad.addColorStop(1, rgbaStr(skinWarm, 0));
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 104, 66, side * -0.14, 0, Math.PI * 2);
    ctx.fill();

    // Subtle cheekbone highlight just above blush
    const hiX = fW * (0.5 + side * 0.086);
    const hiY = fH * 0.532;
    const hiGrad = ctx.createRadialGradient(hiX, hiY, 4, hiX, hiY, 54);
    hiGrad.addColorStop(0, 'rgba(255, 246, 236, 0.14)');
    hiGrad.addColorStop(1, 'rgba(255, 246, 236, 0)');
    ctx.fillStyle = hiGrad;
    ctx.beginPath();
    ctx.ellipse(hiX, hiY, 56, 28, side * -0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose subsurface warmth, nasal bridge highlight & nostril alae contour
  const noseGlow = ctx.createRadialGradient(fW * 0.5, fH * 0.555, 4, fW * 0.5, fH * 0.555, 52);
  noseGlow.addColorStop(0, rgbaStr(skinWarm, 0.22));
  noseGlow.addColorStop(1, rgbaStr(skinWarm, 0));
  ctx.fillStyle = noseGlow;
  ctx.fillRect(fW * 0.43, fH * 0.48, fW * 0.14, fH * 0.14);

  const bridgeGrad = ctx.createLinearGradient(fW * 0.485, fH * 0.44, fW * 0.515, fH * 0.565);
  bridgeGrad.addColorStop(0, 'rgba(255, 246, 236, 0.15)');
  bridgeGrad.addColorStop(0.7, 'rgba(255, 246, 236, 0.1)');
  bridgeGrad.addColorStop(1, 'rgba(255, 246, 236, 0.02)');
  ctx.fillStyle = bridgeGrad;
  ctx.beginPath();
  ctx.ellipse(fW * 0.5, fH * 0.505, 11, 58, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle side-of-nose contour shading & soft nostril alae shadow
  for (const side of [-1, 1]) {
    const nx = fW * (0.5 + side * 0.022);
    const nShadow = ctx.createRadialGradient(nx, fH * 0.525, 2, nx, fH * 0.525, 28);
    nShadow.addColorStop(0, rgbaStr(skinShadow, 0.24));
    nShadow.addColorStop(1, rgbaStr(skinShadow, 0));
    ctx.fillStyle = nShadow;
    ctx.beginPath();
    ctx.ellipse(nx, fH * 0.525, 16, 46, 0, 0, Math.PI * 2);
    ctx.fill();

    // Delicate nostril shadow beneath nose tip
    const nostX = fW * (0.5 + side * 0.015);
    const nostY = fH * 0.579;
    const nostGrad = ctx.createRadialGradient(nostX, nostY, 1, nostX, nostY, 11);
    nostGrad.addColorStop(0, rgbaStr(skinShadow, 0.56));
    nostGrad.addColorStop(1, rgbaStr(skinShadow, 0));
    ctx.fillStyle = nostGrad;
    ctx.beginPath();
    ctx.ellipse(nostX, nostY, 10, 5.5, side * -0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbital eye socket AO, tear-trough subtlety, and soft realistic lashline shading
  for (const side of [-1, 1]) {
    const ex = fW * (0.5 + side * 0.056);
    const ey = fH * 0.478;
    const eyeAO = ctx.createRadialGradient(ex, ey, 8, ex, ey, 68);
    eyeAO.addColorStop(0, rgbaStr(skinShadow, 0.44));
    eyeAO.addColorStop(0.58, rgbaStr(skinShadow, 0.2));
    eyeAO.addColorStop(1, rgbaStr(skinShadow, 0));
    ctx.fillStyle = eyeAO;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 68, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle upper crease / eyelid fold shadow
    ctx.strokeStyle = rgbaStr(skinShadow, 0.34);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ex, ey + 6, 32, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Soft feathered brow bed painted onto skin so 3D eyebrows sit naturally
    const bx = fW * (0.5 + side * 0.058);
    const by = fH * 0.422;
    for (let h = 0; h < 68; h++) {
      const t = h / 67;
      const hx = bx + side * (-28 + t * 56);
      const arch = Math.sin(t * Math.PI) * (profile.face.eyebrowArch * 7 + 3);
      const hy = by - arch + (rng() - 0.5) * (6 * (1 - t * 0.45));
      ctx.strokeStyle = rgbaStr(browColor, (0.28 + rng() * 0.26) * (1 - t * 0.22));
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(hx, hy + 2);
      ctx.lineTo(hx + side * 5, hy - 2.5);
      ctx.stroke();
    }
  }

  // Subtle under-nose philtrum & delicate nasolabial folds
  const philtrumAO = ctx.createRadialGradient(fW * 0.5, fH * 0.59, 4, fW * 0.5, fH * 0.59, 36);
  philtrumAO.addColorStop(0, rgbaStr(skinShadow, 0.3));
  philtrumAO.addColorStop(1, rgbaStr(skinShadow, 0));
  ctx.fillStyle = philtrumAO;
  ctx.beginPath();
  ctx.ellipse(fW * 0.5, fH * 0.59, 44, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    ctx.strokeStyle = rgbaStr(skinShadow, profile.age >= 30 ? 0.18 : 0.11);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fW * (0.5 + side * 0.032), fH * 0.575);
    ctx.quadraticCurveTo(
      fW * (0.5 + side * 0.064),
      fH * 0.625,
      fW * (0.5 + side * 0.058),
      fH * 0.672,
    );
    ctx.stroke();
  }

  // Soft vermilion lip foundation blended seamlessly into surrounding skin
  const lipGrad = ctx.createRadialGradient(fW * 0.5, fH * 0.654, 6, fW * 0.5, fH * 0.654, 54);
  lipGrad.addColorStop(0, rgbaStr(lipColor, 0.68));
  lipGrad.addColorStop(0.58, rgbaStr(lipColor, 0.28));
  lipGrad.addColorStop(1, rgbaStr(lipColor, 0));
  ctx.fillStyle = lipGrad;
  ctx.beginPath();
  ctx.ellipse(fW * 0.5, fH * 0.654, 54, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle mouth corner ambient shadow
  for (const side of [-1, 1]) {
    const mcx = fW * (0.5 + side * 0.044);
    const mcGrad = ctx.createRadialGradient(mcx, fH * 0.654, 1, mcx, fH * 0.654, 14);
    mcGrad.addColorStop(0, rgbaStr(skinShadow, 0.32));
    mcGrad.addColorStop(1, rgbaStr(skinShadow, 0));
    ctx.fillStyle = mcGrad;
    ctx.beginPath();
    ctx.arc(mcx, fH * 0.654, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Under-lip chin shadow & gentle chin highlight
  const chinAO = ctx.createRadialGradient(fW * 0.5, fH * 0.692, 4, fW * 0.5, fH * 0.692, 38);
  chinAO.addColorStop(0, rgbaStr(skinShadow, 0.3));
  chinAO.addColorStop(1, rgbaStr(skinShadow, 0));
  ctx.fillStyle = chinAO;
  ctx.beginPath();
  ctx.ellipse(fW * 0.5, fH * 0.692, 46, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fine natural skin micro-mottling & capillary variation across entire face
  const mottleCount = Math.floor(2400 * (0.55 + profile.face.poreDetail));
  for (let i = 0; i < mottleCount; i++) {
    const x = fW * (0.22 + rng() * 0.56);
    const y = fH * (0.18 + rng() * 0.68);
    const r = 1.0 + rng() * 3.6;
    const pick = rng();
    if (pick > 0.55) {
      ctx.fillStyle = rgbaStr(skinWarm, 0.028 + rng() * 0.045);
    } else if (pick > 0.18) {
      ctx.fillStyle = rgbaStr(skinShadow, 0.022 + rng() * 0.04);
    } else {
      ctx.fillStyle = `rgba(255, 248, 238, ${0.02 + rng() * 0.032})`;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Natural freckles & delicate imperfections (character-specific)
  const freckleCount = Math.floor(profile.face.freckleIntensity * 320);
  for (let i = 0; i < freckleCount; i++) {
    const spreadX = (rng() - 0.5) * 0.24;
    const spreadY = (rng() - 0.5) * 0.11;
    const fx = fW * (0.5 + spreadX);
    const fy = fH * (0.542 + spreadY + Math.abs(spreadX) * 0.12);
    const fr = 1.0 + rng() * 2.4;
    ctx.fillStyle = `rgba(130, 72, 44, ${0.15 + rng() * 0.24})`;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Groomed Male Short Stubble / Designer Beard (Daniel Cole)
  if (profile.face.stubbleIntensity > 0.05) {
    const sInt = profile.face.stubbleIntensity;
    const beardGrad = ctx.createRadialGradient(
      fW * 0.5,
      fH * 0.72,
      26,
      fW * 0.5,
      fH * 0.7,
      196,
    );
    beardGrad.addColorStop(0, `rgba(38, 30, 24, ${0.24 * sInt})`);
    beardGrad.addColorStop(0.58, `rgba(44, 36, 28, ${0.15 * sInt})`);
    beardGrad.addColorStop(1, 'rgba(44, 36, 28, 0)');
    ctx.fillStyle = beardGrad;
    ctx.beginPath();
    ctx.ellipse(fW * 0.5, fH * 0.704, 206, 124, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(36, 28, 22, ${0.2 * sInt})`;
    ctx.beginPath();
    ctx.ellipse(fW * 0.5, fH * 0.614, 58, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    const follicleCount = Math.floor(4600 * sInt);
    for (let i = 0; i < follicleCount; i++) {
      const a = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng());
      const nx = Math.cos(a) * rad * 0.178;
      const ny = Math.sin(a) * rad * 0.118;
      // Keep lips & immediate mouth perimeter clean
      if (Math.abs(nx) < 0.056 && ny > -0.062 && ny < -0.006) continue;
      if (ny < -0.068 && Math.abs(nx) < 0.105) continue;
      const px = fW * (0.5 + nx);
      const py = fH * (0.702 + ny);
      const alpha = (0.2 + rng() * 0.3) * sInt * (1 - rad * 0.45);
      ctx.fillStyle = `rgba(26, 20, 16, ${alpha})`;
      ctx.fillRect(px, py, 1.8, 3.0);
    }

    for (const side of [-1, 1]) {
      for (let i = 0; i < 320; i++) {
        const px = fW * (0.5 + side * (0.165 + (rng() - 0.5) * 0.032));
        const py = fH * (0.45 + rng() * 0.19);
        ctx.fillStyle = `rgba(28, 22, 18, ${(0.2 + rng() * 0.28) * sInt})`;
        ctx.fillRect(px, py, 2.0, 3.4);
      }
    }
  }

  // Soft natural hairline shadow along upper forehead & nape
  const hairlineGrad = ctx.createLinearGradient(0, 0, 0, fH * 0.35);
  hairlineGrad.addColorStop(0, rgbaStr(hairRoot, 0.78));
  hairlineGrad.addColorStop(0.62, rgbaStr(hairRoot, 0.28));
  hairlineGrad.addColorStop(1, rgbaStr(hairRoot, 0));
  ctx.fillStyle = hairlineGrad;
  ctx.fillRect(0, 0, fW, fH * 0.35);

  // Subtle under-jaw / neck transition shadow
  const neckShadow = ctx.createLinearGradient(0, fH * 0.8, 0, fH);
  neckShadow.addColorStop(0, rgbaStr(skinShadow, 0));
  neckShadow.addColorStop(1, rgbaStr(skinShadow, 0.35));
  ctx.fillStyle = neckShadow;
  ctx.fillRect(0, fH * 0.8, fW, fH * 0.2);

  const faceAlbedo = configureTexture(new THREE.CanvasTexture(faceCanvas), true, maxAniso, 1, 1);

  // =========================================================================
  // 2. ANATOMICAL FACE ROUGHNESS MAP (512 x 512)
  //    Lower values = natural T-zone skin sheen (nose, forehead, cheekbones, lips)
  //    Higher values = velvety matte cheeks, temples, and beard zone
  // =========================================================================
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = 'rgb(154, 154, 154)'; // ~0.60 matte base
  rCtx.fillRect(0, 0, 512, 512);

  // Slightly oilier / dewier T-zone (forehead + nose bridge + tip)
  const drawSoftRoughZone = (x: number, y: number, rx: number, ry: number, value: number, alpha: number) => {
    const g = rCtx.createRadialGradient(x, y, 2, x, y, Math.max(rx, ry));
    g.addColorStop(0, `rgba(${value},${value},${value},${alpha})`);
    g.addColorStop(1, `rgba(${value},${value},${value},0)`);
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    rCtx.fill();
  };
  drawSoftRoughZone(256, 204, 62, 34, 108, 0.65); // Forehead natural sheen
  drawSoftRoughZone(256, 265, 16, 46, 98, 0.78); // Nose bridge & tip
  drawSoftRoughZone(212, 274, 34, 22, 114, 0.55); // Left cheekbone
  drawSoftRoughZone(300, 274, 34, 22, 114, 0.55); // Right cheekbone
  drawSoftRoughZone(256, 336, 34, 14, 92, 0.72); // Lip region sheen
  if (profile.face.stubbleIntensity > 0.05) {
    drawSoftRoughZone(256, 360, 104, 64, 198, 0.65 * profile.face.stubbleIntensity); // Matte stubble
  }
  const faceRoughness = configureTexture(new THREE.CanvasTexture(rCanvas), false, maxAniso, 1, 1);

  // =========================================================================
  // 3. SKIN MICRO-PORE BUMP MAP (512 x 512)
  // =========================================================================
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 512;
  sCanvas.height = 512;
  const sCtx = sCanvas.getContext('2d')!;
  sCtx.fillStyle = '#808080';
  sCtx.fillRect(0, 0, 512, 512);
  const poreCount = Math.floor(6200 * (0.55 + profile.face.poreDetail));
  for (let i = 0; i < poreCount; i++) {
    const px = rng() * 512;
    const py = rng() * 512;
    const shade = Math.floor(96 + rng() * 64);
    sCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    sCtx.fillRect(px, py, 1.5, 1.5);
  }
  const skinBump = configureTexture(new THREE.CanvasTexture(sCanvas), false, maxAniso, 2, 2);

  // =========================================================================
  // 4. PHOTOREALISTIC EYE TEXTURE (512 x 512) — front cornea centered at (256, 256)
  // =========================================================================
  const eyeCanvas = document.createElement('canvas');
  eyeCanvas.width = 512;
  eyeCanvas.height = 512;
  const eCtx = eyeCanvas.getContext('2d')!;

  const scleraGrad = eCtx.createRadialGradient(256, 256, 28, 256, 256, 248);
  scleraGrad.addColorStop(0, '#f8f6f2');
  scleraGrad.addColorStop(0.52, '#f1ece5');
  scleraGrad.addColorStop(0.82, '#e2cfc6');
  scleraGrad.addColorStop(1, '#cca89d');
  eCtx.fillStyle = scleraGrad;
  eCtx.fillRect(0, 0, 512, 512);

  // Subtle sclera micro-vessels far from iris
  for (let i = 0; i < 20; i++) {
    const ang = rng() * Math.PI * 2;
    const r0 = 86 + rng() * 38;
    const r1 = r0 + 36 + rng() * 44;
    eCtx.strokeStyle = 'rgba(182, 106, 98, 0.14)';
    eCtx.lineWidth = 1.1;
    eCtx.beginPath();
    eCtx.moveTo(256 + Math.cos(ang) * r0, 256 + Math.sin(ang) * r0);
    eCtx.quadraticCurveTo(
      256 + Math.cos(ang + 0.04) * ((r0 + r1) * 0.5),
      256 + Math.sin(ang + 0.04) * ((r0 + r1) * 0.5),
      256 + Math.cos(ang + 0.1) * r1,
      256 + Math.sin(ang + 0.1) * r1,
    );
    eCtx.stroke();
  }

  // Exact equirectangular aspect compensation (2:1 in V vs U)
  const irisRx = 31;
  const irisRy = 62;
  eCtx.save();
  eCtx.translate(256, 256);
  eCtx.scale(irisRx, irisRy);

  const irisRgb = hexToRgb(profile.face.eyeIrisHex);
  const limbRgb = hexToRgb(profile.face.eyeLimbalHex);

  // Multi-ring photorealistic iris with collarette ring & crisp dark limbal rim
  const irisGrad = eCtx.createRadialGradient(0, 0, 0.28, 0, 0, 1.0);
  irisGrad.addColorStop(0, rgbaStr(limbRgb, 0.96));
  irisGrad.addColorStop(0.38, rgbaStr({
    r: Math.min(255, irisRgb.r + 42),
    g: Math.min(255, irisRgb.g + 34),
    b: Math.min(255, irisRgb.b + 20),
  }, 1));
  irisGrad.addColorStop(0.7, rgbaStr(irisRgb, 1));
  irisGrad.addColorStop(0.88, rgbaStr(limbRgb, 0.98));
  irisGrad.addColorStop(1, rgbaStr(limbRgb, 0));
  eCtx.fillStyle = irisGrad;
  eCtx.beginPath();
  eCtx.arc(0, 0, 1.0, 0, Math.PI * 2);
  eCtx.fill();

  // Dense layered radial stroma fibers + amber/gold inner collarette flecks
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * Math.PI * 2 + (rng() - 0.5) * 0.04;
    eCtx.strokeStyle =
      i % 3 === 0
        ? `rgba(255, 246, 224, ${0.22 + rng() * 0.18})`
        : i % 3 === 1
          ? rgbaStr(irisRgb, 0.36 + rng() * 0.2)
          : rgbaStr(limbRgb, 0.28 + rng() * 0.16);
    eCtx.lineWidth = 0.026;
    eCtx.beginPath();
    eCtx.moveTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34);
    eCtx.lineTo(Math.cos(a) * 0.87, Math.sin(a) * 0.87);
    eCtx.stroke();
  }

  // Deep realistic pupil
  eCtx.fillStyle = '#070709';
  eCtx.beginPath();
  eCtx.arc(0, 0, 0.37, 0, Math.PI * 2);
  eCtx.fill();

  // Subtle upper eyelid cast shadow across top of iris for depth
  const upperEyeShade = eCtx.createLinearGradient(0, -1, 0, 0.15);
  upperEyeShade.addColorStop(0, 'rgba(18, 12, 10, 0.42)');
  upperEyeShade.addColorStop(1, 'rgba(18, 12, 10, 0)');
  eCtx.fillStyle = upperEyeShade;
  eCtx.beginPath();
  eCtx.arc(0, 0, 1.0, 0, Math.PI * 2);
  eCtx.fill();

  // Primary & secondary crisp corneal window catchlights
  eCtx.fillStyle = 'rgba(255, 253, 248, 0.92)';
  eCtx.beginPath();
  eCtx.arc(0.28, -0.25, 0.145, 0, Math.PI * 2);
  eCtx.fill();
  eCtx.fillStyle = 'rgba(225, 240, 255, 0.45)';
  eCtx.beginPath();
  eCtx.arc(-0.32, 0.32, 0.075, 0, Math.PI * 2);
  eCtx.fill();
  eCtx.restore();

  const eyeMap = configureTexture(new THREE.CanvasTexture(eyeCanvas), true, maxAniso, 1, 1);

  // =========================================================================
  // 5. HIGH-RES LAYERED HAIR STRAND ALBEDO + ANISOTROPIC BUMP (512 x 512)
  // =========================================================================
  const hCanvas = document.createElement('canvas');
  hCanvas.width = 512;
  hCanvas.height = 512;
  const hCtx = hCanvas.getContext('2d')!;

  const hbCanvas = document.createElement('canvas');
  hbCanvas.width = 512;
  hbCanvas.height = 512;
  const hbCtx = hbCanvas.getContext('2d')!;

  const rootGrad = hCtx.createLinearGradient(0, 0, 0, 512);
  rootGrad.addColorStop(0, profile.hair.rootShadowHex);
  rootGrad.addColorStop(0.22, profile.hair.baseHex);
  rootGrad.addColorStop(0.76, profile.hair.baseHex);
  rootGrad.addColorStop(1, profile.hair.highlightHex);
  hCtx.fillStyle = rootGrad;
  hCtx.fillRect(0, 0, 512, 512);

  hbCtx.fillStyle = '#808080';
  hbCtx.fillRect(0, 0, 512, 512);

  // Nearly 1,000 fine flowing dimensional hair fibers
  for (let i = 0; i < 920; i++) {
    const x = rng() * 512;
    const wave = (rng() - 0.5) * 16;
    const isHi = rng() > 0.54;
    hCtx.strokeStyle = isHi
      ? rgbaStr(hairHi, 0.24 + rng() * 0.34)
      : rgbaStr(hairRoot, 0.22 + rng() * 0.3);
    hCtx.lineWidth = 0.9 + rng() * 1.8;
    hCtx.beginPath();
    hCtx.moveTo(x, 0);
    hCtx.bezierCurveTo(x + wave, 170, x - wave * 0.7, 340, x + wave * 0.25, 512);
    hCtx.stroke();

    const bv = isHi ? 172 + Math.floor(rng() * 58) : 48 + Math.floor(rng() * 48);
    hbCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.56)`;
    hbCtx.lineWidth = 1.1 + rng() * 1.4;
    hbCtx.beginPath();
    hbCtx.moveTo(x, 0);
    hbCtx.bezierCurveTo(x + wave, 170, x - wave * 0.7, 340, x + wave * 0.25, 512);
    hbCtx.stroke();
  }

  // Dual anisotropic crown sheen bands (mimics natural hair specular ring)
  const sheenGrad = hCtx.createLinearGradient(0, 128, 0, 290);
  sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
  sheenGrad.addColorStop(0.45, rgbaStr(hairHi, 0.28));
  sheenGrad.addColorStop(0.65, rgbaStr(hairBase, 0.08));
  sheenGrad.addColorStop(0.85, rgbaStr(hairHi, 0.14));
  sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
  hCtx.fillStyle = sheenGrad;
  hCtx.fillRect(0, 128, 512, 162);

  const hairAlbedo = configureTexture(new THREE.CanvasTexture(hCanvas), true, maxAniso, 2, 1);
  const hairBump = configureTexture(new THREE.CanvasTexture(hbCanvas), false, maxAniso, 2, 1);

  return {
    faceAlbedo,
    faceRoughness,
    skinBump,
    eyeMap,
    hairAlbedo,
    hairBump,
    dispose: () => {
      faceAlbedo.dispose();
      faceRoughness.dispose();
      skinBump.dispose();
      eyeMap.dispose();
      hairAlbedo.dispose();
      hairBump.dispose();
    },
  };
}

export function pickFabricBump(
  fabric: CharacterOutfitSpec['topFabric'] | CharacterOutfitSpec['bottomFabric'],
  shared: SharedFabricTextures,
): THREE.CanvasTexture {
  switch (fabric) {
    case 'denim':
      return shared.denimBump;
    case 'ribbed_knit':
      return shared.ribbedKnitBump;
    case 'linen_weave':
    case 'tailored_linen':
    case 'tailored_cloth':
      return shared.linenBump;
    case 'cotton_jersey':
    case 'soft_blouse':
    default:
      return shared.cottonBump;
  }
}

export function pickFabricAlbedo(
  fabric: CharacterOutfitSpec['topFabric'] | CharacterOutfitSpec['bottomFabric'],
  shared: SharedFabricTextures,
): THREE.CanvasTexture {
  switch (fabric) {
    case 'denim':
      return shared.denimAlbedo;
    case 'ribbed_knit':
      return shared.ribbedKnitAlbedo;
    case 'linen_weave':
    case 'tailored_linen':
    case 'tailored_cloth':
      return shared.linenAlbedo;
    case 'cotton_jersey':
    case 'soft_blouse':
    default:
      return shared.cottonAlbedo;
  }
}
