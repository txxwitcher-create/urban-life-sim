import * as THREE from 'three';
import type { CharacterProfile, FootwearStyle } from './types';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Sculpts a high-resolution realistic anatomical adult human head BufferGeometry from a 36x28 sphere
 * oriented with phiStart = -PI/2 so u = 0.5 faces directly +Z (front of face)
 * and the UV seam rests cleanly at -Z under the hair.
 * Features: natural adult cranial oval, temple planes, subtle brow ridge & glabella,
 * recessed bilateral orbital eye sockets, sculpted cheekbones & subtle cheek hollow,
 * refined nasal bridge/tip/nostril wings, philtrum & mouth barrel, tapered jawline & chin.
 */
export function createSculptedHeadGeometry(profile: CharacterProfile): THREE.BufferGeometry {
  const p = profile.proportions;
  const isMale = profile.gender === 'male';
  const baseRadius = 0.104;

  const geo = new THREE.SphereGeometry(baseRadius, 36, 28, -Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;

    // Base adult cranial proportions
    x *= p.headScaleX;
    y *= p.headScaleY;
    z *= p.headScaleZ;

    // Subtle parietal fullness and realistic occipital curve at back of skull
    if (nz < -0.12 && ny > -0.18) {
      z -= Math.abs(nz) * 0.012 * smoothstep(-0.25, 0.35, ny);
    }

    // Subtle planar flattening at temples (eliminates balloon-sphere head look!)
    const templeMask =
      Math.exp(-Math.pow((Math.abs(nx) - 0.86) / 0.18, 2)) *
      Math.exp(-Math.pow((ny - 0.18) / 0.24, 2)) *
      smoothstep(-0.15, 0.55, nz);
    x -= Math.sign(nx) * templeMask * 0.0055;

    // Taper lower face into realistic adult jawline, mandibular corners & chin
    if (ny < 0.02) {
      const lowerT = Math.min(1, Math.max(0, -ny));
      const jawTaper = isMale
        ? 1 - lowerT * (0.20 - p.jawStrength * 0.045)
        : 1 - lowerT * (0.29 - p.jawStrength * 0.05);
      x *= jawTaper;

      // Mandibular angle (stronger square jaw on Daniel, softer oval/heart contour on female characters)
      const jawCorner =
        Math.exp(-Math.pow((ny + 0.44) / 0.2, 2)) *
        Math.exp(-Math.pow((Math.abs(nx) - 0.62) / 0.2, 2));
      x += Math.sign(nx) * jawCorner * (isMale ? 0.0085 : 0.0032);

      // Subtle sub-malar cheek hollow beneath cheekbones for mature adult face structure
      const hollow =
        Math.exp(-Math.pow((Math.abs(nx) - 0.44) / 0.17, 2)) *
        Math.exp(-Math.pow((ny + 0.34) / 0.16, 2)) *
        smoothstep(0.12, 0.65, nz);
      x -= Math.sign(nx) * hollow * (isMale ? 0.0042 : 0.0035);
      z -= hollow * 0.0025;

      // Forward chin projection (mentum)
      const chinMask =
        Math.exp(-Math.pow((ny + 0.78) / 0.2, 2)) *
        Math.exp(-Math.pow(nx / 0.3, 2)) *
        smoothstep(0.18, 0.68, nz);
      z += chinMask * (isMale ? 0.0155 : 0.0118);
      y -= chinMask * 0.0065;
    }

    // Front facial plane refinement (+Z)
    if (nz > 0.08) {
      const frontMask = smoothstep(0.08, 0.62, nz);

      // Brow ridge with subtle central glabella dip
      const browArch =
        Math.exp(-Math.pow((ny - 0.22) / 0.11, 2)) *
        Math.exp(-Math.pow(nx / 0.54, 2)) *
        frontMask;
      const glabellaDip =
        Math.exp(-Math.pow(nx / 0.11, 2)) *
        Math.exp(-Math.pow((ny - 0.16) / 0.08, 2)) *
        frontMask;
      z += browArch * (isMale ? 0.0105 : 0.0048) - glabellaDip * 0.0024;

      // Deeply seated bilateral orbital eye sockets
      for (const side of [-1, 1]) {
        const dx = (nx - side * 0.325) / 0.185;
        const dy = (ny - 0.06) / 0.13;
        const socket = Math.exp(-(dx * dx + dy * dy)) * frontMask;
        z -= socket * 0.0128;
      }

      // Sculpted zygomatic cheekbones
      for (const side of [-1, 1]) {
        const dx = (nx - side * 0.49) / 0.2;
        const dy = (ny + 0.11) / 0.16;
        const cheek = Math.exp(-(dx * dx + dy * dy)) * frontMask;
        x += side * cheek * 0.006 * p.cheekboneProminence;
        z += cheek * 0.0068 * p.cheekboneProminence;
      }

      // Refined straight nasal bridge, delicate tip & sculpted nostril alae
      const noseBridge =
        Math.exp(-Math.pow(nx / 0.105, 2)) *
        smoothstep(-0.27, -0.02, ny) *
        (1 - smoothstep(0.09, 0.23, ny)) *
        frontMask;
      const noseTip =
        Math.exp(-Math.pow(nx / 0.125, 2)) *
        Math.exp(-Math.pow((ny + 0.175) / 0.095, 2)) *
        frontMask;
      z += noseBridge * (isMale ? 0.0165 : 0.0132) + noseTip * (isMale ? 0.0172 : 0.0142);

      // Subtle nostril wing contour + under-nose septum recess
      const wing =
        Math.exp(-Math.pow((Math.abs(nx) - 0.115) / 0.068, 2)) *
        Math.exp(-Math.pow((ny + 0.215) / 0.06, 2)) *
        frontMask;
      const underNose =
        Math.exp(-Math.pow(nx / 0.16, 2)) *
        Math.exp(-Math.pow((ny + 0.275) / 0.055, 2)) *
        frontMask;
      z += wing * 0.0065 - underNose * 0.0038;

      // Natural curved mouth barrel & labiomental groove
      const mouthBarrel =
        Math.exp(-Math.pow(nx / 0.27, 2)) *
        Math.exp(-Math.pow((ny + 0.435) / 0.14, 2)) *
        frontMask;
      const labioGroove =
        Math.exp(-Math.pow(nx / 0.2, 2)) *
        Math.exp(-Math.pow((ny + 0.6) / 0.065, 2)) *
        frontMask;
      z += mouthBarrel * 0.0085 - labioGroove * 0.0036;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a tapered, organic 3D eyebrow ribbon (fuller at medial head, tapering cleanly
 * toward the lateral tail) so eyebrows look natural rather than uniform-thickness tubes.
 */
export function createSculptedEyebrowGeometry(
  side: -1 | 1,
  archHeight: number,
  thickness: number,
): THREE.BufferGeometry {
  const segs = 12;
  const ring = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-side * 0.017, -0.001, 0.0025),
    new THREE.Vector3(side * 0.002, archHeight, 0.0015),
    new THREE.Vector3(side * 0.0195, -0.0028, -0.0075),
  );

  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPoint(t, pt);
    curve.getTangent(t, tangent).normalize();
    binormal.crossVectors(tangent, up).normalize();
    normal.crossVectors(binormal, tangent).normalize();

    // Organic brow taper: soft rounded medial head, fuller mid-brow, fine lateral tail
    const headFade = smoothstep(0, 0.16, t);
    const tailFade = 1 - smoothstep(0.45, 1.0, t) * 0.88;
    const ry = thickness * 0.52 * headFade * tailFade;
    const rz = thickness * 0.26 * headFade * tailFade;

    for (let j = 0; j <= ring; j++) {
      const a = (j / ring) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const vx = pt.x + normal.x * sa * ry + binormal.x * ca * rz;
      const vy = pt.y + normal.y * sa * ry + binormal.y * ca * rz;
      const vz = pt.z + normal.z * sa * ry + binormal.z * ca * rz;
      positions.push(vx, vy, vz);
      uvs.push(t, j / ring);
    }
  }

  const cols = ring + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < ring; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts realistic tapered upper (with subtle cupid's bow) or fuller lower lip geometry
 * that pinches smoothly into the mouth corners instead of looking like blunt tubes.
 */
export function createSculptedLipGeometry(
  width: number,
  maxRadius: number,
  isUpper: boolean,
): THREE.BufferGeometry {
  const segs = 16;
  const ring = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = left corner, 0.5 = center, 1 = right corner
    const s = (t - 0.5) * 2; // -1 .. +1
    const absS = Math.abs(s);

    const x = s * width;
    // Subtle cupid's bow dip on upper lip center, gentle pillow fullness on lower lip center
    const bowWave = isUpper
      ? Math.cos(absS * Math.PI * 1.45) * 0.0012 * (1 - absS) +
        (1 - absS * absS) * 0.0022
      : -(1 - absS * absS) * 0.0026;
    const zCurve = (1 - absS * absS) * 0.0055 - 0.0045;

    // Smooth pinch to near-zero radius at mouth corners
    const taper = Math.pow(Math.max(0.06, Math.cos(absS * Math.PI * 0.49)), 0.85);
    const ry = maxRadius * taper * (isUpper ? 0.88 : 1.05);
    const rz = maxRadius * taper * 0.92;

    for (let j = 0; j <= ring; j++) {
      const a = (j / ring) * Math.PI * 2;
      const vy = bowWave + Math.sin(a) * ry;
      const vz = zCurve + Math.cos(a) * rz;
      positions.push(x, vy, vz);
      uvs.push(t, j / ring);
    }
  }

  const cols = ring + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < ring; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts an anatomical adult ear with curved helix rim, slight concha recess, and tapered earlobe.
 */
export function createSculptedEarGeometry(side: -1 | 1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.022, 12, 10);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const ny = y / len;
    const nz = z / len;

    // Flatten ear depth, elongate vertically, taper bottom earlobe
    x *= 0.34;
    y *= 1.24;
    z *= 0.68;
    if (ny < 0) {
      z *= 1 - Math.abs(ny) * 0.35;
    }
    // Slight outward flare at outer rim, slight inner bowl concha
    const centerBowl = Math.exp(-Math.pow(ny / 0.42, 2)) * Math.exp(-Math.pow((nz - 0.1) / 0.45, 2));
    x -= side * centerBowl * 0.0032;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth elliptical multi-slice lofted torso BufferGeometry (from waist/hip base to collarbone).
 * Replaces boxy torsos with anatomically realistic male V-taper or female natural curves.
 */
export function createAnatomicalTorsoGeometry(profile: CharacterProfile): THREE.BufferGeometry {
  const p = profile.proportions;
  const isMale = profile.gender === 'male';
  const torsoHeight = p.height * 0.275;

  interface Slice {
    t: number;
    rx: number;
    rzFront: number;
    rzBack: number;
    zOffset: number;
    bustLift?: number;
  }

  const slices: Slice[] = [
    {
      t: 0.0,
      rx: p.hipWidth * 0.47,
      rzFront: p.hipDepth * 0.48,
      rzBack: p.hipDepth * 0.54,
      zOffset: -0.005,
    },
    {
      t: 0.16,
      rx: p.waistWidth * 0.51,
      rzFront: p.waistDepth * 0.48,
      rzBack: p.waistDepth * 0.5,
      zOffset: 0.0,
    },
    {
      t: 0.34,
      rx: p.waistWidth * 0.48,
      rzFront: p.waistDepth * 0.47,
      rzBack: p.waistDepth * 0.48,
      zOffset: 0.004,
    },
    {
      t: 0.56,
      rx: p.chestWidth * 0.485,
      rzFront: p.chestDepth * (isMale ? 0.54 : 0.55 + p.bustFullness * 0.145),
      rzBack: p.chestDepth * 0.48,
      zOffset: 0.008,
      bustLift: isMale ? 0.009 : 0.023 * p.bustFullness,
    },
    {
      t: 0.78,
      rx: p.chestWidth * (isMale ? 0.545 : 0.5),
      rzFront: p.chestDepth * (isMale ? 0.535 : 0.46 + p.bustFullness * 0.05),
      rzBack: p.chestDepth * 0.49,
      zOffset: 0.003,
      bustLift: isMale ? 0.008 : 0.006 * p.bustFullness,
    },
    {
      t: 0.91,
      rx: p.shoulderWidth * 0.445,
      rzFront: p.chestDepth * 0.37,
      rzBack: p.chestDepth * 0.38,
      zOffset: -0.002,
    },
    {
      t: 1.0,
      rx: p.neckRadius * 1.32,
      rzFront: p.neckRadius * 1.08,
      rzBack: p.neckRadius * 1.08,
      zOffset: -0.003,
    },
  ];

  return buildLoftedTube(slices, torsoHeight, 26);
}

/**
 * Builds a smooth sculpted pelvis / hip / upper-trouser block with natural glute & hip curves.
 */
export function createAnatomicalPelvisGeometry(profile: CharacterProfile): THREE.BufferGeometry {
  const p = profile.proportions;
  const height = p.height * 0.115;

  const slices = [
    {
      t: 0.0,
      rx: p.hipWidth * 0.47,
      rzFront: p.hipDepth * 0.46,
      rzBack: p.hipDepth * (profile.gender === 'female' ? 0.58 : 0.52),
      zOffset: -0.004,
    },
    {
      t: 0.38,
      rx: p.hipWidth * 0.52,
      rzFront: p.hipDepth * 0.5,
      rzBack: p.hipDepth * (profile.gender === 'female' ? 0.62 : 0.54),
      zOffset: -0.006,
    },
    {
      t: 0.78,
      rx: p.hipWidth * 0.49,
      rzFront: p.hipDepth * 0.48,
      rzBack: p.hipDepth * 0.53,
      zOffset: -0.004,
    },
    {
      t: 1.0,
      rx: p.waistWidth * 0.51,
      rzFront: p.waistDepth * 0.48,
      rzBack: p.waistDepth * 0.5,
      zOffset: 0.0,
    },
  ];

  return buildLoftedTube(slices, height, 24);
}

function buildLoftedTube(
  slices: Array<{
    t: number;
    rx: number;
    rzFront: number;
    rzBack: number;
    zOffset: number;
    bustLift?: number;
  }>,
  totalHeight: number,
  radialSegs: number,
): THREE.BufferGeometry {
  const rows = slices.length;
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const s = slices[r];
    const y = s.t * totalHeight;
    for (let c = 0; c < cols; c++) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const x = cosT * s.rx;
      let z = (sinT >= 0 ? s.rzFront : s.rzBack) * sinT + s.zOffset;

      if (s.bustLift && sinT > 0.2) {
        const bilateral = Math.exp(-Math.pow((Math.abs(cosT) - 0.44) / 0.36, 2));
        z += bilateral * Math.pow(sinT, 1.5) * s.bustLift;
      }

      positions.push(x, y, z);
      uvs.push(u, s.t);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth continuous anatomical limb segment (arm or leg) via LatheGeometry,
 * pivoted at top joint y = 0 extending downward to y = -length.
 */
export function createSculptedLimbGeometry(
  rTop: number,
  rMidUpper: number,
  rMidLower: number,
  rBottom: number,
  length: number,
  radialSegments = 16,
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rBottom * 0.98, -length),
    new THREE.Vector2(rBottom, -length * 0.92),
    new THREE.Vector2(rMidLower, -length * 0.62),
    new THREE.Vector2(rMidUpper, -length * 0.28),
    new THREE.Vector2(rTop, -length * 0.06),
    new THREE.Vector2(rTop * 0.98, 0),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an anatomically detailed adult hand with rounded palm, opposable thumb,
 * and 4 individually proportioned & gently curled fingers (index, middle, ring, pinky),
 * pivoted at the wrist (y = 0).
 */
export function createSculptedHand(
  skinMat: THREE.Material,
  scale: number,
  side: -1 | 1,
  geometriesOut: THREE.BufferGeometry[],
): THREE.Group {
  const hand = new THREE.Group();

  // Rounded anatomical wrist-to-palm metacarpal base
  const palmGeo = new THREE.SphereGeometry(0.036 * scale, 10, 8);
  geometriesOut.push(palmGeo);
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.position.set(0, -0.04 * scale, 0.005 * scale);
  palm.scale.set(0.48, 1.18, 1.02);
  palm.castShadow = true;
  hand.add(palm);

  // 4 individually proportioned fingers with natural relaxed ergonomic curl
  const fingerSpecs = [
    { z: 0.025, len: 0.056, r: 0.0068, curl: 0.16, spread: 0.06 }, // Index
    { z: 0.009, len: 0.064, r: 0.007, curl: 0.22, spread: 0.01 }, // Middle
    { z: -0.008, len: 0.058, r: 0.0066, curl: 0.28, spread: -0.03 }, // Ring
    { z: -0.023, len: 0.046, r: 0.0058, curl: 0.34, spread: -0.08 }, // Pinky
  ];

  for (const spec of fingerSpecs) {
    // Proximal phalanx
    const proxGeo = new THREE.CapsuleGeometry(spec.r * scale, spec.len * 0.45 * scale, 3, 6);
    geometriesOut.push(proxGeo);
    const prox = new THREE.Mesh(proxGeo, skinMat);
    prox.position.set(
      -side * 0.003 * scale,
      (-0.074 - spec.len * 0.22) * scale,
      spec.z * scale,
    );
    prox.rotation.z = -side * spec.curl;
    prox.rotation.x = spec.spread;
    prox.castShadow = true;
    hand.add(prox);

    // Distal tapered fingertip segment curving naturally inward
    const distGeo = new THREE.CapsuleGeometry(spec.r * 0.84 * scale, spec.len * 0.38 * scale, 3, 6);
    geometriesOut.push(distGeo);
    const dist = new THREE.Mesh(distGeo, skinMat);
    dist.position.set(
      -side * (0.006 + spec.curl * 0.032) * scale,
      (-0.076 - spec.len * 0.68) * scale,
      spec.z * scale,
    );
    dist.rotation.z = -side * (spec.curl + 0.26);
    dist.castShadow = true;
    hand.add(dist);
  }

  // Anatomical opposable thumb with basal pad
  const thumbPadGeo = new THREE.SphereGeometry(0.014 * scale, 8, 6);
  geometriesOut.push(thumbPadGeo);
  const thumbPad = new THREE.Mesh(thumbPadGeo, skinMat);
  thumbPad.position.set(-side * 0.008 * scale, -0.044 * scale, 0.028 * scale);
  thumbPad.scale.set(0.85, 1.15, 0.9);
  hand.add(thumbPad);

  const thumbGeo = new THREE.CapsuleGeometry(0.008 * scale, 0.036 * scale, 3, 6);
  geometriesOut.push(thumbGeo);
  const thumb = new THREE.Mesh(thumbGeo, skinMat);
  thumb.position.set(-side * 0.014 * scale, -0.062 * scale, 0.04 * scale);
  thumb.rotation.x = 0.42;
  thumb.rotation.z = -side * 0.28;
  thumb.castShadow = true;
  hand.add(thumb);

  return hand;
}

/**
 * Builds realistic composite footwear (sneakers with sculpted midsole, heel collar & tongue,
 * or tailored suede loafers / leather flats) with grounded sole bottom at y = 0.
 */
export function createSculptedShoe(
  style: FootwearStyle,
  upperMat: THREE.Material,
  soleMat: THREE.Material,
  footLength: number,
  footWidth: number,
  geometriesOut: THREE.BufferGeometry[],
): THREE.Group {
  const shoe = new THREE.Group();
  const soleH = style === 'minimal_sneakers' ? 0.026 : 0.015;
  const upperH = style === 'minimal_sneakers' ? 0.052 : 0.036;

  // Sculpted rounded outsole
  const soleGeo = new THREE.BoxGeometry(footWidth * 0.96, soleH, footLength * 0.86);
  geometriesOut.push(soleGeo);
  const sole = new THREE.Mesh(soleGeo, soleMat);
  sole.position.set(0, soleH / 2, footLength * 0.12);
  sole.castShadow = true;
  sole.receiveShadow = true;
  shoe.add(sole);

  // Rounded toe sole cap
  const soleToeGeo = new THREE.CylinderGeometry(footWidth * 0.48, footWidth * 0.49, soleH, 12);
  geometriesOut.push(soleToeGeo);
  const soleToe = new THREE.Mesh(soleToeGeo, soleMat);
  soleToe.position.set(0, soleH / 2, footLength * 0.51);
  soleToe.scale.set(1, 1, 0.65);
  shoe.add(soleToe);

  // Sculpted upper vamp + heel counter
  const upperGeo = new THREE.BoxGeometry(footWidth * 0.92, upperH, footLength * 0.66);
  geometriesOut.push(upperGeo);
  const upper = new THREE.Mesh(upperGeo, upperMat);
  upper.position.set(0, soleH + upperH * 0.46, footLength * 0.06);
  upper.castShadow = true;
  shoe.add(upper);

  const toeGeo = new THREE.SphereGeometry(footWidth * 0.47, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  geometriesOut.push(toeGeo);
  const toe = new THREE.Mesh(toeGeo, upperMat);
  toe.position.set(0, soleH + 0.002, footLength * 0.42);
  toe.scale.set(0.98, 0.72, 1.38);
  toe.castShadow = true;
  shoe.add(toe);

  if (style === 'minimal_sneakers') {
    // Subtle padded collar rim and tongue detail
    const collarGeo = new THREE.TorusGeometry(footWidth * 0.42, 0.011, 6, 12);
    geometriesOut.push(collarGeo);
    const collar = new THREE.Mesh(collarGeo, upperMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, soleH + upperH * 0.92, -footLength * 0.05);
    collar.scale.set(0.96, 1.32, 1);
    shoe.add(collar);
  } else {
    const heelGeo = new THREE.BoxGeometry(footWidth * 0.76, 0.014, footLength * 0.24);
    geometriesOut.push(heelGeo);
    const heel = new THREE.Mesh(heelGeo, soleMat);
    heel.position.set(0, 0.007, -footLength * 0.21);
    shoe.add(heel);
  }

  return shoe;
}

/**
 * Sculpts a tapered, softly curved hair lock ribbon that flows naturally from root to feathery tip
 * (replaces blobby uniform capsules with realistic hair volume & organic silhouette).
 */
function createTaperedHairLockGeometry(
  length: number,
  maxWidth: number,
  maxThickness: number,
  curveBack: number,
  waveAmp: number,
  waveFreq = 1.6,
): THREE.BufferGeometry {
  const segs = 12;
  const ring = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = root, 1 = feathery tip
    const y = -t * length;
    const xCenter = Math.sin(t * Math.PI * waveFreq) * waveAmp * t;
    const zCenter = Math.sin(t * Math.PI * 0.85) * curveBack;

    // Taper smoothly at root and delicately to a feathered tip
    const rootTaper = smoothstep(0, 0.14, t) * 0.45 + 0.55;
    const tipTaper = 1 - Math.pow(t, 2.1) * 0.84;
    const w = maxWidth * rootTaper * tipTaper;
    const th = maxThickness * rootTaper * tipTaper;

    for (let j = 0; j <= ring; j++) {
      const u = j / ring;
      const a = u * Math.PI * 2;
      const vx = xCenter + Math.cos(a) * w;
      const vz = zCenter + Math.sin(a) * th;
      positions.push(vx, y, vz);
      uvs.push(u, t);
    }
  }

  const cols = ring + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < ring; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a realistic cranial hair cap whose hairline sits cleanly ABOVE the forehead
 * and eyebrows on the front (+Z) while sweeping naturally down to the nape at the back (-Z).
 */
function createAnatomicalHairCap(
  radius: number,
  scaleX: number,
  scaleY: number,
  scaleZ: number,
  frontHairlineY: number,
  backNapeY: number,
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 28, 20, -Math.PI / 2, Math.PI * 2, 0, Math.PI * 0.74);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const nz = z / len;

    x *= scaleX;
    y *= scaleY;
    z *= scaleZ;

    // Subtle natural crown ridge & realistic hairline curve
    const frontFactor = smoothstep(-0.18, 0.45, nz);
    const templeDip = Math.exp(-Math.pow((Math.abs(nx) - 0.85) / 0.24, 2)) * 0.024;
    const hairlineY = backNapeY + (frontHairlineY - backNapeY) * frontFactor - templeDip;

    if (y < hairlineY) {
      const excess = hairlineY - y;
      y = hairlineY;
      const tuck = Math.max(0.93, 1 - excess * 0.85);
      x *= tuck;
      z *= tuck;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a skull-hugging curved crown/fringe lock that follows the cranial dome
 * smoothly from the part line around the forehead/temple contour (never sticking out).
 */
function createSkullHuggingSweepGeometry(
  rx: number,
  ry: number,
  rz: number,
  angleStart: number,
  angleEnd: number,
  thickness: number,
  width: number,
  zShift: number,
): THREE.BufferGeometry {
  const segs = 12;
  const ring = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = angleStart + (angleEnd - angleStart) * t;
    // Arch across the cranial dome: ang=0 is crown top, ±PI/2 is temple sides
    const cx = Math.sin(ang) * rx;
    const cy = Math.cos(ang) * ry;
    const cz = zShift - Math.pow(Math.sin(ang), 2) * rz * 0.42;

    // Outward radial normal in XY plane for thickness, Z axis for ribbon width
    const nx = Math.sin(ang);
    const ny = Math.cos(ang);

    const taper = Math.sin(t * Math.PI) * 0.65 + 0.35;
    const rOut = thickness * taper;
    const rZ = width * (0.45 + 0.55 * Math.sin(t * Math.PI));

    for (let j = 0; j <= ring; j++) {
      const u = j / ring;
      const a = u * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const vx = cx + nx * ca * rOut;
      const vy = cy + ny * ca * rOut;
      const vz = cz + sa * rZ;
      positions.push(vx, vy, vz);
      uvs.push(t, u);
    }
  }

  const cols = ring + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < ring; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a multi-layered sculpted 3D hair assembly locked to each character's exact hairstyle
 * using skull-hugging cranial curves and smoothly tucked tapered locks for high visual realism.
 */
export function createHairAssembly(
  profile: CharacterProfile,
  hairMat: THREE.Material,
  highlightMat: THREE.Material,
  geometriesOut: THREE.BufferGeometry[],
): { root: THREE.Group; swayGroup: THREE.Group } {
  const root = new THREE.Group();
  const swayGroup = new THREE.Group();
  root.add(swayGroup);

  const p = profile.proportions;
  const vol = profile.hair.volumeScale;
  const addPart = (
    parent: THREE.Group,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    geometriesOut.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  if (profile.hair.style === 'male_short_textured') {
    // Daniel Cole — sculpted short modern textured dark hair hugging the skull cleanly
    addPart(
      root,
      createAnatomicalHairCap(
        0.109,
        p.headScaleX * 1.03,
        p.headScaleY * 1.03,
        p.headScaleZ * 1.04,
        0.056,
        -0.068,
      ),
      hairMat,
      0,
      0.006,
      -0.004,
    );
    // Natural layered crown fullness seated directly on the skull (zero floating gap)
    addPart(
      root,
      new THREE.SphereGeometry(0.088, 20, 14),
      highlightMat,
      0.006,
      0.072,
      0.004,
      1.04,
      0.56,
      1.1,
      -0.06,
      0.08,
      -0.04,
    );
    // Subtle skull-hugging textured front quiff ridges along the natural hairline
    addPart(
      root,
      createSkullHuggingSweepGeometry(
        0.094 * p.headScaleX,
        0.104 * p.headScaleY,
        0.092 * p.headScaleZ,
        -0.68,
        0.74,
        0.015,
        0.026,
        0.044,
      ),
      hairMat,
      0,
      0.006,
      0,
    );
    addPart(
      root,
      createSkullHuggingSweepGeometry(
        0.096 * p.headScaleX,
        0.106 * p.headScaleY,
        0.092 * p.headScaleZ,
        -0.52,
        0.64,
        0.014,
        0.028,
        0.018,
      ),
      highlightMat,
      0.004,
      0.009,
      0,
    );
    // Clean tapered temple fades tucked closely to sides
    for (const side of [-1, 1]) {
      addPart(
        root,
        createTaperedHairLockGeometry(0.084, 0.022, 0.012, -0.006, 0, 1.0),
        hairMat,
        side * 0.091 * p.headScaleX,
        0.056,
        -0.012,
        1,
        1,
        1,
        -0.1,
        side * 0.1,
        side * 0.04,
      );
    }
  } else if (profile.hair.style === 'female_blonde_layered_lob') {
    // Claire Bennett — chic honey-blonde shoulder-grazing layered lob with smooth skull-hugging crown
    addPart(
      root,
      createAnatomicalHairCap(
        0.111 * vol,
        p.headScaleX * 1.07,
        p.headScaleY * 1.06,
        p.headScaleZ * 1.06,
        0.054,
        -0.075,
      ),
      hairMat,
      0,
      0.008,
      -0.004,
    );
    // Side-parted smooth cranial crown waves hugging the forehead & temples seamlessly
    addPart(
      root,
      createSkullHuggingSweepGeometry(
        0.106 * p.headScaleX * vol,
        0.114 * p.headScaleY,
        0.098 * p.headScaleZ,
        -0.15,
        1.18,
        0.019,
        0.036,
        0.032,
      ),
      highlightMat,
      0,
      0.006,
      0,
    );
    addPart(
      root,
      createSkullHuggingSweepGeometry(
        0.104 * p.headScaleX * vol,
        0.112 * p.headScaleY,
        0.096 * p.headScaleZ,
        -1.15,
        -0.1,
        0.018,
        0.034,
        0.03,
      ),
      hairMat,
      0,
      0.006,
      0,
    );

    // Multi-layered face-framing blonde tapered side locks tucked cleanly into crown cap
    for (const side of [-1, 1]) {
      addPart(
        swayGroup,
        createTaperedHairLockGeometry(0.24, 0.034, 0.022, -0.012, side * 0.01, 1.25),
        side === 1 ? highlightMat : hairMat,
        side * 0.094 * p.headScaleX,
        0.056,
        0.004,
        1,
        1,
        1,
        0.04,
        side * 0.14,
        side * 0.06,
      );
      addPart(
        swayGroup,
        createTaperedHairLockGeometry(0.258, 0.04, 0.026, -0.016, side * 0.008, 1.2),
        hairMat,
        side * 0.086 * p.headScaleX,
        0.048,
        -0.04,
        1,
        1,
        1,
        -0.06,
        side * 0.08,
        side * 0.06,
      );
      addPart(
        swayGroup,
        createTaperedHairLockGeometry(0.22, 0.026, 0.016, -0.01, side * 0.012, 1.35),
        highlightMat,
        side * 0.1 * p.headScaleX,
        0.044,
        -0.018,
        1,
        1,
        1,
        0.0,
        side * 0.1,
        side * 0.08,
      );
    }

    // Layered back lob veil composed of 5 softly overlapping tapered panels
    const backOffsets = [-0.064, -0.032, 0, 0.032, 0.064];
    backOffsets.forEach((bx, idx) => {
      addPart(
        swayGroup,
        createTaperedHairLockGeometry(
          0.254 - Math.abs(bx) * 0.25,
          0.042,
          0.026,
          -0.02,
          (idx % 2 === 0 ? 1 : -1) * 0.007,
          1.2,
        ),
        idx % 2 === 1 ? highlightMat : hairMat,
        bx,
        0.052,
        -0.07 - (1 - Math.abs(bx) * 6) * 0.012,
        1,
        1,
        1,
        -0.12,
        0,
        bx * 0.5,
      );
    });
  } else if (profile.hair.style === 'female_red_wavy_midback') {
    // Hannah Mercer — voluminous copper-red mid-back wavy hair with smooth cranial crown
    addPart(
      root,
      createAnatomicalHairCap(
        0.112 * vol,
        p.headScaleX * 1.09,
        p.headScaleY * 1.07,
        p.headScaleZ * 1.07,
        0.054,
        -0.08,
      ),
      hairMat,
      0,
      0.009,
      -0.004,
    );
    // Smooth parted copper-red crown arches hugging the skull cleanly
    addPart(
      root,
      createSkullHuggingSweepGeometry(
        0.108 * p.headScaleX * vol,
        0.116 * p.headScaleY,
        0.1 * p.headScaleZ,
        -1.2,
        -0.06,
        0.02,
        0.038,
        0.032,
      ),
      highlightMat,
      0,
      0.007,
      0,
    );
    addPart(
      root,
      createSkullHuggingSweepGeometry(
        0.107 * p.headScaleX * vol,
        0.115 * p.headScaleY,
        0.098 * p.headScaleZ,
        0.06,
        1.2,
        0.019,
        0.036,
        0.03,
      ),
      hairMat,
      0,
      0.007,
      0,
    );

    // Flowing wavy copper-red side curtains tucked cleanly into crown
    for (const side of [-1, 1]) {
      addPart(
        swayGroup,
        createTaperedHairLockGeometry(0.315, 0.038, 0.024, -0.014, side * 0.016, 2.0),
        side === -1 ? highlightMat : hairMat,
        side * 0.098 * p.headScaleX,
        0.056,
        -0.002,
        1,
        1,
        1,
        0.03,
        side * 0.12,
        side * 0.08,
      );
      addPart(
        swayGroup,
        createTaperedHairLockGeometry(0.345, 0.044, 0.028, -0.018, side * 0.014, 2.2),
        hairMat,
        side * 0.088 * p.headScaleX,
        0.048,
        -0.046,
        1,
        1,
        1,
        -0.07,
        side * 0.07,
        side * 0.07,
      );
      addPart(
        swayGroup,
        createTaperedHairLockGeometry(0.275, 0.03, 0.018, -0.012, side * 0.018, 2.1),
        highlightMat,
        side * 0.104 * p.headScaleX,
        0.042,
        -0.024,
        1,
        1,
        1,
        -0.02,
        side * 0.09,
        side * 0.09,
      );
    }

    // Lush layered wavy mid-back locks
    const backOffsets = [-0.072, -0.036, 0, 0.036, 0.072];
    backOffsets.forEach((bx, idx) => {
      addPart(
        swayGroup,
        createTaperedHairLockGeometry(
          0.36 - Math.abs(bx) * 0.3,
          0.046,
          0.028,
          -0.024,
          (idx % 2 === 0 ? 1 : -1) * 0.013,
          2.1,
        ),
        idx % 2 === 1 ? highlightMat : hairMat,
        bx,
        0.054,
        -0.074 - (1 - Math.abs(bx) * 6) * 0.014,
        1,
        1,
        1,
        -0.16,
        0,
        bx * 0.5,
      );
    });
  } else {
    // Nadia Lin — sleek glossy jet-black parted hair pulled cleanly back into a sculpted low chignon
    addPart(
      root,
      createAnatomicalHairCap(
        0.109,
        p.headScaleX * 1.04,
        p.headScaleY * 1.04,
        p.headScaleZ * 1.05,
        0.054,
        -0.072,
      ),
      hairMat,
      0,
      0.008,
      -0.004,
    );
    // Sleek skull-hugging parted hairline panels pulled neatly back toward the chignon
    addPart(
      root,
      createSkullHuggingSweepGeometry(
        0.102 * p.headScaleX,
        0.109 * p.headScaleY,
        0.095 * p.headScaleZ,
        -1.15,
        -0.05,
        0.013,
        0.028,
        0.028,
      ),
      highlightMat,
      0,
      0.007,
      0,
    );
    addPart(
      root,
      createSkullHuggingSweepGeometry(
        0.102 * p.headScaleX,
        0.109 * p.headScaleY,
        0.095 * p.headScaleZ,
        0.05,
        1.15,
        0.013,
        0.028,
        0.028,
      ),
      highlightMat,
      0,
      0.007,
      0,
    );
    for (const side of [-1, 1]) {
      addPart(
        root,
        createTaperedHairLockGeometry(0.118, 0.022, 0.012, -0.022, 0, 1.0),
        hairMat,
        side * 0.088 * p.headScaleX,
        0.05,
        -0.014,
        1,
        1,
        1,
        -0.42,
        0,
        side * 0.04,
      );
    }
    // Sculpted elegant braided/wrapped low chignon bun at nape
    addPart(
      root,
      new THREE.SphereGeometry(0.054, 18, 14),
      hairMat,
      0,
      -0.036,
      -0.114,
      1.1,
      0.92,
      0.92,
    );
    addPart(
      root,
      new THREE.TorusGeometry(0.04, 0.014, 10, 18),
      highlightMat,
      0,
      -0.036,
      -0.11,
      1.04,
      1.0,
      0.85,
      0.2,
      0,
      0,
    );
  }

  return { root, swayGroup };
}
