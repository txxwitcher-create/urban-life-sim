import * as THREE from 'three';
import hardwoodOakUrl from '../assets/images/tex_hardwood_oak_1795937762423.jpg';
import architecturalBrickUrl from '../assets/images/tex_architectural_brick_1795937764433.jpg';
import stonePaversUrl from '../assets/images/tex_stone_pavers_1795937763396.jpg';

export interface WorldTextureSet {
  hardwoodOak: THREE.Texture;
  hardwoodRoughness: THREE.CanvasTexture;
  architecturalBrick: THREE.Texture;
  brickNormal: THREE.CanvasTexture;
  brickRoughness: THREE.CanvasTexture;
  stonePavers: THREE.Texture;
  grassAlbedo: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  foliageAlbedo: THREE.CanvasTexture;
  foliageBump: THREE.CanvasTexture;
  foliageNormal: THREE.CanvasTexture;
  asphaltAlbedo: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  plasterNormal: THREE.CanvasTexture;
  plasterRoughness: THREE.CanvasTexture;
  cedarSiding: THREE.CanvasTexture;
  cedarNormal: THREE.CanvasTexture;
  tileFloor: THREE.CanvasTexture;
  terrazzoFloor: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  concreteRoughness: THREE.CanvasTexture;
  woodGrainBump: THREE.CanvasTexture;
  woodGrainNormal: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  quartzAlbedo: THREE.CanvasTexture;
  rugWeave: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  groundAoSkirt: THREE.CanvasTexture;
  artCoastal: THREE.CanvasTexture;
  artBotanical: THREE.CanvasTexture;
  artAbstractWarm: THREE.CanvasTexture;
  plaque12: THREE.CanvasTexture;
  plaque14: THREE.CanvasTexture;
  plaque15: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTexture(
  tex: THREE.Texture,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isColor: boolean,
  isCanvas = true,
): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (isCanvas) {
    tex.needsUpdate = true;
  }
  return tex;
}

/**
 * Generates a tileable tangent-space normal map from a grayscale height canvas
 * using a wrapped 3x3 Sobel filter.
 */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
  strength = 1.6,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  configureTexture(tex, repeatX, repeatY, maxAniso, false);
  return tex;
}

function createGrassTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(4102);

  // Natural muted olive-meadow base (never neon green)
  ctx.fillStyle = '#4e633a';
  ctx.fillRect(0, 0, size, size);

  // Organic soil, moss & clover tonal variation patches
  for (let i = 0; i < 520; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 34;
    const g = Math.floor(80 + rand() * 36);
    const rv = Math.floor(62 + rand() * 28);
    const b = Math.floor(40 + rand() * 20);
    ctx.fillStyle = `rgba(${rv},${g},${b},0.17)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine layered grass blades
  for (let i = 0; i < 7200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 8;
    const ang = -Math.PI * 0.5 + (rand() - 0.5) * 0.95;
    const shade = rand();
    ctx.strokeStyle =
      shade > 0.68
        ? 'rgba(122, 144, 84, 0.48)'
        : shade > 0.25
          ? 'rgba(65, 88, 46, 0.56)'
          : 'rgba(86, 78, 50, 0.36)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Height map -> bump & normal
  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4800; i++) {
    const v = Math.floor(75 + rand() * 115);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(rand() * 256, rand() * 256, 2, 3);
  }

  const albedo = new THREE.CanvasTexture(c);
  configureTexture(albedo, 18, 18, maxAniso, true);
  const bump = new THREE.CanvasTexture(bc);
  configureTexture(bump, 18, 18, maxAniso, false);
  const normal = heightCanvasToNormalTexture(bc, 18, 18, maxAniso, 1.35);
  return { albedo, bump, normal };
}

function createAsphaltTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(8821);

  ctx.fillStyle = '#363a3e';
  ctx.fillRect(0, 0, size, size);

  // Subtle mineral aggregate stone speckles
  for (let i = 0; i < 18000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(38 + rand() * 48);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.65)`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Subtle weathered tire tracks horizontally
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, 'rgba(20,22,25,0.2)');
  grad.addColorStop(0.24, 'rgba(78,82,88,0.13)');
  grad.addColorStop(0.5, 'rgba(26,28,31,0.15)');
  grad.addColorStop(0.76, 'rgba(78,82,88,0.13)');
  grad.addColorStop(1.0, 'rgba(20,22,25,0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine micro-tar seam cracks
  ctx.strokeStyle = 'rgba(22,24,27,0.45)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 38;
      cy += (rand() - 0.5) * 28;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 10000; i++) {
    const v = Math.floor(65 + rand() * 125);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  // Physically calibrated asphalt roughness: worn tire tracks slightly smoother (0.72), shoulders rougher (0.94)
  const rc = document.createElement('canvas');
  rc.width = 256;
  rc.height = 256;
  const rctx = rc.getContext('2d')!;
  const rGrad = rctx.createLinearGradient(0, 0, 0, 256);
  rGrad.addColorStop(0.0, '#ededed');
  rGrad.addColorStop(0.24, '#bababa');
  rGrad.addColorStop(0.5, '#dfdfdf');
  rGrad.addColorStop(0.76, '#bcbcbc');
  rGrad.addColorStop(1.0, '#ededed');
  rctx.fillStyle = rGrad;
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = Math.floor(175 + rand() * 68);
    rctx.fillStyle = `rgba(${v},${v},${v},0.38)`;
    rctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  const albedo = new THREE.CanvasTexture(c);
  configureTexture(albedo, 10, 2, maxAniso, true);
  const bump = new THREE.CanvasTexture(bc);
  configureTexture(bump, 10, 2, maxAniso, false);
  const normal = heightCanvasToNormalTexture(bc, 10, 2, maxAniso, 1.5);
  const roughness = new THREE.CanvasTexture(rc);
  configureTexture(roughness, 10, 2, maxAniso, false);
  return { albedo, bump, normal, roughness };
}

function createPlasterTextures(maxAniso: number): {
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(1933);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 7200; i++) {
    const v = Math.floor(104 + rand() * 48);
    ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 4, 2 + rand() * 4);
  }

  // Subtle troweled mineral stucco roughness variation (0.76 - 0.94)
  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 180; i++) {
    const v = Math.floor(194 + rand() * 48);
    rctx.fillStyle = `rgba(${v},${v},${v},0.25)`;
    rctx.beginPath();
    rctx.arc(rand() * size, rand() * size, 12 + rand() * 26, 0, Math.PI * 2);
    rctx.fill();
  }

  const bump = new THREE.CanvasTexture(c);
  configureTexture(bump, 4, 4, maxAniso, false);
  const normal = heightCanvasToNormalTexture(c, 4, 4, maxAniso, 1.05);
  const roughness = new THREE.CanvasTexture(rc);
  configureTexture(roughness, 4, 4, maxAniso, false);
  return { bump, normal, roughness };
}

function createBrickSurfaceMaps(maxAniso: number): {
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(7741);

  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;

  // Recessed chalky matte mortar background
  ctx.fillStyle = '#484848';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#f2f2f2';
  rctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 4;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * colW + offset;
      const by = r * rowH;
      const shade = Math.floor(178 + rand() * 42);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(bx + mortar * 0.5, by + mortar * 0.5, colW - mortar, rowH - mortar);
      const rShade = Math.floor(186 + rand() * 34);
      rctx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
      rctx.fillRect(bx + mortar * 0.5, by + mortar * 0.5, colW - mortar, rowH - mortar);
      // Subtle pitted clay micro-texture on each brick face
      for (let p = 0; p < 18; p++) {
        const pv = Math.floor(135 + rand() * 75);
        ctx.fillStyle = `rgba(${pv},${pv},${pv},0.45)`;
        ctx.fillRect(
          bx + mortar + rand() * (colW - mortar * 2),
          by + mortar + rand() * (rowH - mortar * 2),
          3,
          2,
        );
      }
    }
  }
  const normal = heightCanvasToNormalTexture(c, 3.2, 1.4, maxAniso, 2.2);
  const roughness = new THREE.CanvasTexture(rc);
  configureTexture(roughness, 3.2, 1.4, maxAniso, false);
  return { normal, roughness };
}

function createCedarSidingTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const hc = document.createElement('canvas');
  hc.width = 256;
  hc.height = 256;
  const hctx = hc.getContext('2d')!;
  hctx.fillStyle = '#c8c8c8';
  hctx.fillRect(0, 0, 256, 256);

  const rand = seededRand(7155);
  const slats = 12;
  const slatW = size / slats;
  const hSlatW = 256 / slats;

  for (let i = 0; i < slats; i++) {
    const x = i * slatW;
    const tone = rand();
    const r = Math.floor(138 + tone * 32);
    const g = Math.floor(92 + tone * 24);
    const b = Math.floor(60 + tone * 16);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, 0, slatW - 3, size);

    // Fine vertical wood grain
    for (let j = 0; j < 28; j++) {
      const gx = x + rand() * (slatW - 4);
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(65,38,20,0.16)' : 'rgba(195,148,104,0.12)';
      ctx.fillRect(gx, 0, 1.2, size);
    }

    // Shadow reveal gap between cedar slats
    ctx.fillStyle = '#2d1e14';
    ctx.fillRect(x + slatW - 3, 0, 3, size);

    // Deep slat channel in height map
    hctx.fillStyle = '#262626';
    hctx.fillRect(i * hSlatW + hSlatW - 2.5, 0, 2.5, 256);
  }

  const albedo = new THREE.CanvasTexture(c);
  configureTexture(albedo, 2, 1.5, maxAniso, true);
  const normal = heightCanvasToNormalTexture(hc, 2, 1.5, maxAniso, 2.0);
  return { albedo, normal };
}

function createTileFloorTexture(
  maxAniso: number,
  baseHex: string,
  groutHex: string,
  gridCount: number,
  speckle: boolean,
): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(speckle ? 9211 : 5412);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const step = size / gridCount;
  for (let gx = 0; gx < gridCount; gx++) {
    for (let gy = 0; gy < gridCount; gy++) {
      const delta = (rand() - 0.5) * 10;
      ctx.fillStyle = `rgba(${delta > 0 ? 255 : 0},${delta > 0 ? 255 : 0},${delta > 0 ? 255 : 0},${Math.abs(delta) / 255})`;
      ctx.fillRect(gx * step, gy * step, step, step);
    }
  }

  if (speckle) {
    const palette = ['#b8a898', '#8a7f74', '#d8cfc4', '#6b6763', '#c49d7e'];
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 1 + rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 2000; i++) {
      const v = Math.floor(180 + rand() * 45);
      ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.12)`;
      ctx.fillRect(rand() * size, rand() * size, 4, 2);
    }
  }

  ctx.strokeStyle = groutHex;
  ctx.lineWidth = 3;
  for (let i = 0; i <= gridCount; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  configureTexture(tex, 3, 3, maxAniso, true);
  return tex;
}

function createConcreteTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(3309);

  ctx.fillStyle = '#c4c2bc';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 7200; i++) {
    const v = Math.floor(155 + rand() * 55);
    ctx.fillStyle = `rgba(${v},${v},${v - 3},0.28)`;
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 4, 2 + rand() * 4);
  }

  // Subtle expansion joints
  ctx.strokeStyle = 'rgba(90,88,83,0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.stroke();

  const hc = document.createElement('canvas');
  hc.width = 256;
  hc.height = 256;
  const hctx = hc.getContext('2d')!;
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const v = Math.floor(115 + rand() * 48);
    hctx.fillStyle = `rgb(${v},${v},${v})`;
    hctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  hctx.strokeStyle = '#383838';
  hctx.lineWidth = 2;
  hctx.strokeRect(0, 0, 256, 128);
  hctx.strokeRect(0, 0, 128, 256);

  const rc = document.createElement('canvas');
  rc.width = 256;
  rc.height = 256;
  const rctx = rc.getContext('2d')!;
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const v = Math.floor(182 + rand() * 56);
    rctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
    rctx.beginPath();
    rctx.arc(rand() * 256, rand() * 256, 10 + rand() * 28, 0, Math.PI * 2);
    rctx.fill();
  }
  rctx.strokeStyle = '#f5f5f5';
  rctx.lineWidth = 3;
  rctx.strokeRect(0, 0, 256, 128);
  rctx.strokeRect(0, 0, 128, 256);

  const albedo = new THREE.CanvasTexture(c);
  configureTexture(albedo, 8, 2, maxAniso, true);
  const normal = heightCanvasToNormalTexture(hc, 8, 2, maxAniso, 1.3);
  const roughness = new THREE.CanvasTexture(rc);
  configureTexture(roughness, 8, 2, maxAniso, false);
  return { albedo, normal, roughness };
}

function createWoodGrainTextures(maxAniso: number): {
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(6123);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 280; i++) {
    const y = rand() * size;
    const v = Math.floor(94 + rand() * 68);
    ctx.strokeStyle = `rgba(${v},${v},${v},0.48)`;
    ctx.lineWidth = 1 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      size * 0.33,
      y + (rand() - 0.5) * 6,
      size * 0.66,
      y + (rand() - 0.5) * 6,
      size,
      y,
    );
    ctx.stroke();
  }

  // Plank-to-plank satin floor roughness variation (0.42 - 0.66 range)
  const rc = document.createElement('canvas');
  rc.width = 256;
  rc.height = 256;
  const rctx = rc.getContext('2d')!;
  const planks = 6;
  const ph = 256 / planks;
  for (let p = 0; p < planks; p++) {
    const v = Math.floor(118 + rand() * 44);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(0, p * ph, 256, ph - 1);
    rctx.fillStyle = '#e0e0e0';
    rctx.fillRect(0, p * ph + ph - 1, 256, 1);
  }

  const bump = new THREE.CanvasTexture(c);
  configureTexture(bump, 2, 2, maxAniso, false);
  const normal = heightCanvasToNormalTexture(c, 2, 2, maxAniso, 1.35);
  const roughness = new THREE.CanvasTexture(rc);
  configureTexture(roughness, 3.5, 3.5, maxAniso, false);
  return { bump, normal, roughness };
}

function createFabricNormal(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = alt ? '#a8a8a8' : '#585858';
      ctx.fillRect(x, y, 2, 3);
      ctx.fillStyle = alt ? '#5e5e5e' : '#9c9c9c';
      ctx.fillRect(x + 2, y, 2, 3);
    }
  }
  return heightCanvasToNormalTexture(c, 8, 8, maxAniso, 1.25);
}

function createQuartzAlbedo(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(4488);

  ctx.fillStyle = '#f3f1ec';
  ctx.fillRect(0, 0, size, size);

  // Soft Carrara quartz veining
  for (let i = 0; i < 18; i++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.strokeStyle = `rgba(176, 171, 162, ${0.12 + rand() * 0.14})`;
    ctx.lineWidth = 1.2 + rand() * 2.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += 35 + rand() * 55;
      y += (rand() - 0.5) * 42;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 1800; i++) {
    const v = Math.floor(210 + rand() * 38);
    ctx.fillStyle = `rgba(${v},${v - 1},${v - 4},0.25)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  configureTexture(tex, 2, 1, maxAniso, true);
  return tex;
}

function createRugWeaveTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#dedad2';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, y, size, 3);
  }
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, 0, 3, size);
  }
  const tex = new THREE.CanvasTexture(c);
  configureTexture(tex, 6, 4, maxAniso, true);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(10, 12, 16, 0.65)');
  grad.addColorStop(0.55, 'rgba(10, 12, 16, 0.28)');
  grad.addColorStop(1, 'rgba(10, 12, 16, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFoliageTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(5249);

  ctx.fillStyle = '#9aa88f';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1150; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 5 + rand() * 8;
    const ry = 2.8 + rand() * 4.5;
    const ang = rand() * Math.PI * 2;
    const lum = Math.floor(125 + rand() * 120);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = `rgb(${Math.floor(lum * 0.91)},${lum},${Math.floor(lum * 0.82)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#5c5c5c';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = Math.floor(85 + rand() * 160);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.beginPath();
    bctx.arc(x, y, 3 + rand() * 5, 0, Math.PI * 2);
    bctx.fill();
  }

  const albedo = new THREE.CanvasTexture(c);
  configureTexture(albedo, 3, 3, maxAniso, true, true);
  const bump = new THREE.CanvasTexture(bc);
  configureTexture(bump, 3, 3, maxAniso, false, true);
  const normal = heightCanvasToNormalTexture(bc, 3, 3, maxAniso, 1.75);
  return { albedo, bump, normal };
}

/** Procedural framed gallery artwork canvases so interior walls look genuinely curated. */
function createGalleryArtTexture(
  variant: 'coastal' | 'botanical' | 'abstract_warm',
  maxAniso: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(variant === 'coastal' ? 201 : variant === 'botanical' ? 309 : 417);

  if (variant === 'coastal') {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#4d6c87');
    sky.addColorStop(0.55, '#9db4c4');
    sky.addColorStop(1, '#e6d7c1');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.62);

    // Distant headland silhouette
    ctx.fillStyle = '#52626d';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.6);
    ctx.quadraticCurveTo(w * 0.25, h * 0.48, w * 0.56, h * 0.58);
    ctx.lineTo(w * 0.72, h * 0.61);
    ctx.lineTo(0, h * 0.61);
    ctx.fill();

    // Sea + golden reflection strokes
    const sea = ctx.createLinearGradient(0, h * 0.6, 0, h);
    sea.addColorStop(0, '#375468');
    sea.addColorStop(0.6, '#2a4152');
    sea.addColorStop(1, '#c8b8a2');
    ctx.fillStyle = sea;
    ctx.fillRect(0, h * 0.6, w, h * 0.4);

    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = rand() > 0.4 ? 'rgba(244,225,194,0.28)' : 'rgba(255,255,255,0.18)';
      ctx.fillRect(rand() * w, h * 0.62 + rand() * h * 0.28, 14 + rand() * 44, 2 + rand() * 3);
    }
  } else if (variant === 'botanical') {
    ctx.fillStyle = '#ece5d8';
    ctx.fillRect(0, 0, w, h);

    // Soft terracotta & sage architectural arches
    ctx.fillStyle = 'rgba(176, 128, 104, 0.34)';
    ctx.beginPath();
    ctx.arc(w * 0.38, h * 0.56, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(130, 152, 128, 0.36)';
    ctx.beginPath();
    ctx.arc(w * 0.66, h * 0.45, 92, 0, Math.PI * 2);
    ctx.fill();

    // Botanical olive branch silhouette
    ctx.strokeStyle = '#3a4b39';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.28, h * 0.88);
    ctx.quadraticCurveTo(w * 0.46, h * 0.52, w * 0.64, h * 0.18);
    ctx.stroke();

    for (let i = 0; i < 14; i++) {
      const t = 0.16 + (i / 14) * 0.72;
      const bx = w * (0.28 + t * 0.36);
      const by = h * (0.88 - t * 0.7);
      const side = i % 2 === 0 ? 1 : -1;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(side * 0.62 - 0.35);
      ctx.fillStyle = i % 3 === 0 ? '#5d7357' : '#3f533d';
      ctx.beginPath();
      ctx.ellipse(side * 22, 0, 26, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Warm modern mid-century abstract impasto
    ctx.fillStyle = '#e7dfd2';
    ctx.fillRect(0, 0, w, h);

    const blocks: Array<[number, number, number, number, string]> = [
      [40, 36, 210, 210, '#2c3d52'],
      [220, 74, 240, 175, '#b87f47'],
      [110, 210, 275, 130, '#8d5342'],
      [320, 42, 145, 120, '#d8c2a0'],
    ];
    for (const [x, y, bw, bh, col] of blocks) {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, bw, bh);
    }
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = `rgba(255,250,242,${0.05 + rand() * 0.08})`;
      ctx.fillRect(rand() * w, rand() * h, 18 + rand() * 34, 3);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHouseNumberPlaqueTexture(
  num: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#20242a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#c8a363';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 112);

  ctx.fillStyle = '#f4efe6';
  ctx.font = '700 68px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 128, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGroundAoSkirtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  // Linear alpha fade from dark foundation edge (y=0) to clean transparent grass (y=64)
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0.0, 'rgba(12, 14, 12, 0.52)');
  g.addColorStop(0.35, 'rgba(12, 14, 12, 0.22)');
  g.addColorStop(1.0, 'rgba(12, 14, 12, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createWorldTextures(renderer: THREE.WebGLRenderer): WorldTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const loader = new THREE.TextureLoader();

  // Static ES imports ensure Vite hashes & bundles all photographic textures in dev AND production
  const hardwoodOak = loader.load(hardwoodOakUrl);
  configureTexture(hardwoodOak, 3.5, 3.5, maxAniso, true, false);

  const architecturalBrick = loader.load(architecturalBrickUrl);
  configureTexture(architecturalBrick, 3.2, 1.4, maxAniso, true, false);

  const stonePavers = loader.load(stonePaversUrl);
  configureTexture(stonePavers, 4, 4, maxAniso, true, false);

  const grass = createGrassTextures(maxAniso);
  const foliage = createFoliageTextures(maxAniso);
  const asphalt = createAsphaltTextures(maxAniso);
  const plaster = createPlasterTextures(maxAniso);
  const brickMaps = createBrickSurfaceMaps(maxAniso);
  const cedar = createCedarSidingTextures(maxAniso);
  const tileFloor = createTileFloorTexture(maxAniso, '#dcdad3', '#a8a59e', 4, false);
  const terrazzoFloor = createTileFloorTexture(maxAniso, '#e6dfd5', '#c7beb2', 4, true);
  const concrete = createConcreteTextures(maxAniso);
  const wood = createWoodGrainTextures(maxAniso);
  const fabricNormal = createFabricNormal(maxAniso);
  const quartzAlbedo = createQuartzAlbedo(maxAniso);
  const rugWeave = createRugWeaveTexture(maxAniso);
  const contactShadow = createContactShadowTexture();
  const groundAoSkirt = createGroundAoSkirtTexture();
  const artCoastal = createGalleryArtTexture('coastal', maxAniso);
  const artBotanical = createGalleryArtTexture('botanical', maxAniso);
  const artAbstractWarm = createGalleryArtTexture('abstract_warm', maxAniso);
  const plaque12 = createHouseNumberPlaqueTexture('12', maxAniso);
  const plaque14 = createHouseNumberPlaqueTexture('14', maxAniso);
  const plaque15 = createHouseNumberPlaqueTexture('15', maxAniso);

  const all: THREE.Texture[] = [
    hardwoodOak,
    wood.roughness,
    architecturalBrick,
    brickMaps.normal,
    brickMaps.roughness,
    stonePavers,
    grass.albedo,
    grass.bump,
    grass.normal,
    foliage.albedo,
    foliage.bump,
    foliage.normal,
    asphalt.albedo,
    asphalt.bump,
    asphalt.normal,
    asphalt.roughness,
    plaster.bump,
    plaster.normal,
    plaster.roughness,
    cedar.albedo,
    cedar.normal,
    tileFloor,
    terrazzoFloor,
    concrete.albedo,
    concrete.normal,
    concrete.roughness,
    wood.bump,
    wood.normal,
    fabricNormal,
    quartzAlbedo,
    rugWeave,
    contactShadow,
    groundAoSkirt,
    artCoastal,
    artBotanical,
    artAbstractWarm,
    plaque12,
    plaque14,
    plaque15,
  ];

  return {
    hardwoodOak,
    hardwoodRoughness: wood.roughness,
    architecturalBrick,
    brickNormal: brickMaps.normal,
    brickRoughness: brickMaps.roughness,
    stonePavers,
    grassAlbedo: grass.albedo,
    grassBump: grass.bump,
    grassNormal: grass.normal,
    foliageAlbedo: foliage.albedo,
    foliageBump: foliage.bump,
    foliageNormal: foliage.normal,
    asphaltAlbedo: asphalt.albedo,
    asphaltBump: asphalt.bump,
    asphaltNormal: asphalt.normal,
    asphaltRoughness: asphalt.roughness,
    plasterBump: plaster.bump,
    plasterNormal: plaster.normal,
    plasterRoughness: plaster.roughness,
    cedarSiding: cedar.albedo,
    cedarNormal: cedar.normal,
    tileFloor,
    terrazzoFloor,
    concreteAlbedo: concrete.albedo,
    concreteNormal: concrete.normal,
    concreteRoughness: concrete.roughness,
    woodGrainBump: wood.bump,
    woodGrainNormal: wood.normal,
    fabricNormal,
    quartzAlbedo,
    rugWeave,
    contactShadow,
    groundAoSkirt,
    artCoastal,
    artBotanical,
    artAbstractWarm,
    plaque12,
    plaque14,
    plaque15,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
