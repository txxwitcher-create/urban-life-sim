import * as THREE from 'three';
import type { WorldMaterialLibrary } from './materials';
import type { ColliderBox } from './types';
import type { EnvironmentAnchorBinding } from '../assets/environmentAssetPipeline';
import { createParkBench } from './furniture';

export interface BuiltNeighborhoodResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  streetLights: THREE.PointLight[];
  swayingCanopies: THREE.InstancedMesh[];
  envAnchors: EnvironmentAnchorBinding[];
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Creates a smooth organic noise-displaced botanical canopy geometry (replacing faceted dodecahedrons).
 */
function createOrganicCanopyGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 3);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    const n1 = Math.sin(dir.x * 3.7 + seed) * Math.cos(dir.y * 4.1 - seed * 0.5) * Math.sin(dir.z * 3.5 + seed * 0.3);
    const n2 = Math.sin(dir.x * 7.8 - dir.z * 6.4 + seed) * 0.45;
    const flattenBottom = dir.y < -0.25 ? 0.84 : 1.0;
    const disp = (1 + n1 * 0.17 + n2 * 0.08) * flattenBottom;
    v.multiplyScalar(disp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a realistic sculpted modern passenger vehicle using a beveled ExtrudeGeometry
 * automotive side-profile silhouette (raked windshield, sloped hood, fastback/hatch/SUV roof,
 * chrome trim, recessed dark wheel wells, 5-spoke alloy wheels, license plates, LED lamps).
 */
function createParkedCar(
  mats: WorldMaterialLibrary,
  paintMat: THREE.Material,
  style: 'sedan' | 'hatchback' | 'suv',
): THREE.Group {
  const g = new THREE.Group();
  const len = style === 'hatchback' ? 3.88 : style === 'suv' ? 4.48 : 4.4;
  const width = style === 'suv' ? 1.88 : 1.78;
  const halfL = len * 0.5;
  const wheelR = style === 'suv' ? 0.37 : 0.33;

  // Ground contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.95, len + 0.95),
    mats.contactShadow,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  g.add(shadow);

  // Sculpted side profile along X (length, +X = front, -X = rear) and Y (height)
  const hull = new THREE.Shape();
  if (style === 'suv') {
    hull.moveTo(-halfL + 0.06, 0.34);
    hull.lineTo(halfL - 0.06, 0.34);
    hull.quadraticCurveTo(halfL + 0.04, 0.56, halfL - 0.04, 0.96);
    hull.lineTo(halfL - 0.95, 1.06); // hood
    hull.lineTo(halfL - 1.52, 1.62); // raked windshield
    hull.lineTo(-halfL + 0.44, 1.64); // long SUV roofline
    hull.lineTo(-halfL + 0.1, 1.12); // rear tailgate glass
    hull.quadraticCurveTo(-halfL - 0.04, 0.72, -halfL + 0.06, 0.34);
  } else if (style === 'hatchback') {
    hull.moveTo(-halfL + 0.06, 0.3);
    hull.lineTo(halfL - 0.06, 0.3);
    hull.quadraticCurveTo(halfL + 0.04, 0.5, halfL - 0.06, 0.84);
    hull.lineTo(halfL - 0.92, 0.94); // hood
    hull.lineTo(halfL - 1.5, 1.46); // windshield
    hull.lineTo(-halfL + 0.55, 1.44); // roof
    hull.lineTo(-halfL + 0.08, 0.96); // angled hatch
    hull.quadraticCurveTo(-halfL - 0.03, 0.62, -halfL + 0.06, 0.3);
  } else {
    // Sleek modern sedan
    hull.moveTo(-halfL + 0.06, 0.28);
    hull.lineTo(halfL - 0.06, 0.28);
    hull.quadraticCurveTo(halfL + 0.05, 0.48, halfL - 0.06, 0.82);
    hull.lineTo(halfL - 1.05, 0.94); // hood
    hull.lineTo(halfL - 1.72, 1.44); // raked windshield
    hull.lineTo(-halfL + 1.25, 1.44); // roof arch
    hull.lineTo(-halfL + 0.55, 0.98); // fastback rear glass
    hull.lineTo(-halfL + 0.06, 0.92); // trunk deck
    hull.quadraticCurveTo(-halfL - 0.04, 0.62, -halfL + 0.06, 0.28);
  }

  const extrudeW = width - 0.14;
  const hullGeo = new THREE.ExtrudeGeometry(hull, {
    depth: extrudeW,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  // Center along Z and rotate so +X profile front aligns with +Z vehicle forward
  hullGeo.translate(0, 0, -extrudeW * 0.5);
  hullGeo.rotateY(-Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, paintMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  g.add(hullMesh);

  // Dark rocker skirt / underbody chassis
  addBox(g, width - 0.12, 0.14, len - 0.24, 0, 0.26, 0, mats.ironMetal, false, true);

  // Tinted panoramic greenhouse window inset slightly wider than upper cabin to cleanly wrap glass
  const glassProfile = new THREE.Shape();
  if (style === 'suv') {
    glassProfile.moveTo(halfL - 1.02, 1.06);
    glassProfile.lineTo(halfL - 1.54, 1.57);
    glassProfile.lineTo(-halfL + 0.48, 1.58);
    glassProfile.lineTo(-halfL + 0.18, 1.12);
    glassProfile.closePath();
  } else if (style === 'hatchback') {
    glassProfile.moveTo(halfL - 0.98, 0.96);
    glassProfile.lineTo(halfL - 1.52, 1.41);
    glassProfile.lineTo(-halfL + 0.58, 1.39);
    glassProfile.lineTo(-halfL + 0.18, 0.98);
    glassProfile.closePath();
  } else {
    glassProfile.moveTo(halfL - 1.1, 0.95);
    glassProfile.lineTo(halfL - 1.72, 1.39);
    glassProfile.lineTo(-halfL + 1.28, 1.39);
    glassProfile.lineTo(-halfL + 0.62, 0.98);
    glassProfile.closePath();
  }
  const glassW = width - 0.16;
  const glassGeo = new THREE.ExtrudeGeometry(glassProfile, {
    depth: glassW,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  glassGeo.translate(0, 0, -glassW * 0.5);
  glassGeo.rotateY(-Math.PI / 2);
  const glassMesh = new THREE.Mesh(glassGeo, mats.carGlass);
  g.add(glassMesh);

  // Chrome beltline accent trim along doors
  for (const side of [-1, 1]) {
    addBox(g, 0.02, 0.026, len * 0.56, side * (width * 0.5 + 0.005), style === 'suv' ? 1.03 : 0.93, -0.08, mats.chrome, false);
  }

  // Front grille, lower splitter, license plate & sleek LED headlights (+Z front)
  addBox(g, width * 0.54, 0.22, 0.05, 0, 0.55, halfL + 0.05, mats.ironMetal, false);
  addBox(g, 0.42, 0.11, 0.04, 0, 0.42, halfL + 0.07, mats.licensePlate, false);
  addBox(g, 0.38, 0.11, 0.06, -width * 0.34, style === 'suv' ? 0.78 : 0.7, halfL + 0.04, mats.headlightGlass, false);
  addBox(g, 0.38, 0.11, 0.06, width * 0.34, style === 'suv' ? 0.78 : 0.7, halfL + 0.04, mats.headlightGlass, false);

  // Rear LED light bar + rear license plate (-Z rear)
  addBox(g, width * 0.84, 0.1, 0.05, 0, style === 'suv' ? 0.86 : 0.78, -halfL - 0.04, mats.taillightRed, false);
  addBox(g, 0.42, 0.11, 0.04, 0, 0.56, -halfL - 0.06, mats.licensePlate, false);

  // Sculpted side mirrors
  for (const side of [-1, 1]) {
    addBox(g, 0.17, 0.09, 0.13, side * (width * 0.5 + 0.06), style === 'suv' ? 1.12 : 1.0, halfL - 1.28, paintMat, false);
  }

  // 4 Sculpted Wheels (recessed dark arch + wide tire + 5-spoke alloy rim + brake hub)
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.24, 20);
  const rimGeo = new THREE.CylinderGeometry(wheelR * 0.66, wheelR * 0.66, 0.255, 16);
  const wellGeo = new THREE.CylinderGeometry(wheelR + 0.04, wheelR + 0.04, 0.18, 16);
  const spokeGeo = new THREE.BoxGeometry(0.265, wheelR * 1.18, 0.036);
  wheelGeo.rotateZ(Math.PI / 2);
  rimGeo.rotateZ(Math.PI / 2);
  wellGeo.rotateZ(Math.PI / 2);

  const axZ = len * 0.31;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wx = sx * (width * 0.5 - 0.03);
      const wz = sz * axZ;

      const well = new THREE.Mesh(wellGeo, mats.tireRubber);
      well.position.set(sx * (width * 0.5 - 0.07), wheelR + 0.02, wz);
      g.add(well);

      const tire = new THREE.Mesh(wheelGeo, mats.tireRubber);
      tire.position.set(wx, wheelR, wz);
      tire.castShadow = true;
      g.add(tire);

      const rim = new THREE.Mesh(rimGeo, mats.ironMetal);
      rim.position.copy(tire.position);
      g.add(rim);

      for (let s = 0; s < 5; s++) {
        const spoke = new THREE.Mesh(spokeGeo, mats.alloyWheel);
        spoke.position.copy(tire.position);
        spoke.rotation.x = (s * Math.PI) / 5;
        g.add(spoke);
      }
    }
  }

  return g;
}

/** Low architectural garden pathway bollard light */
function addPathBollard(
  parent: THREE.Group,
  mats: WorldMaterialLibrary,
  x: number,
  z: number,
): void {
  const b = new THREE.Group();
  b.position.set(x, 0.04, z);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.44, 10), mats.ironMetal);
  post.position.y = 0.22;
  post.castShadow = true;
  b.add(post);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.09, 10), mats.exteriorLampGlow);
  lens.position.y = 0.48;
  b.add(lens);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.03, 10), mats.ironMetal);
  cap.position.y = 0.54;
  b.add(cap);
  parent.add(b);
}

/**
 * Builds an architectural residential street lamp with curved arm, glass lantern,
 * and optional active PointLight (only central lamps use PointLights to stay in mobile budget).
 */
function createStreetLamp(
  mats: WorldMaterialLibrary,
  x: number,
  z: number,
  armDirZ: number,
  withPointLight: boolean,
): { group: THREE.Group; light?: THREE.PointLight } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  // Base pedestal
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.55, 10), mats.ironMetal);
  base.position.y = 0.275;
  base.castShadow = true;
  g.add(base);

  // Tapered post
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 4.1, 10), mats.ironMetal);
  post.position.y = 2.55;
  post.castShadow = true;
  g.add(post);

  // Horizontal outreach arm
  const arm = addBox(g, 0.07, 0.07, 0.78, 0, 4.52, armDirZ * 0.36, mats.ironMetal);
  arm.castShadow = false;

  // Lantern housing & warm emissive diffuser
  const headZ = armDirZ * 0.72;
  addBox(g, 0.32, 0.08, 0.42, 0, 4.5, headZ, mats.ironMetal, false);
  const diffuser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.15, 0.22, 10),
    mats.streetLampGlow,
  );
  diffuser.position.set(0, 4.35, headZ);
  g.add(diffuser);

  let light: THREE.PointLight | undefined;
  if (withPointLight) {
    light = new THREE.PointLight(0xffcb7d, 0.0, 20, 1.55);
    light.position.set(x, 4.1, z + headZ);
  }
  return { group: g, light };
}

/**
 * Adds a slatted cedar residential garden fence run along X or Z and registers its collider.
 */
function addGardenFence(
  parent: THREE.Group,
  colliders: ColliderBox[],
  mats: WorldMaterialLibrary,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  height = 1.25,
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  if (length < 0.2) return;
  const angle = Math.atan2(dx, dz);

  const fg = new THREE.Group();
  fg.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
  fg.rotation.y = angle;

  // Posts every ~2.2m
  const segments = Math.max(1, Math.round(length / 2.2));
  for (let i = 0; i <= segments; i++) {
    const zOff = -length / 2 + (i / segments) * length;
    addBox(fg, 0.09, height + 0.06, 0.09, 0, (height + 0.06) / 2, zOff, mats.ironMetal, true, true);
  }
  // Horizontal cedar slats (modern residential privacy fence look)
  const slats = 5;
  for (let s = 0; s < slats; s++) {
    const sy = 0.22 + (s / (slats - 1)) * (height - 0.34);
    addBox(fg, 0.035, 0.16, length, 0, sy, 0, mats.cedarFence, true, true);
  }
  parent.add(fg);

  colliders.push({
    id: `col-fence-${colliders.length}`,
    minX: Math.min(x1, x2) - 0.12,
    maxX: Math.max(x1, x2) + 0.12,
    minZ: Math.min(z1, z2) - 0.12,
    maxZ: Math.max(z1, z2) + 0.12,
    category: 'fence',
  });
}

function addMailbox(
  parent: THREE.Group,
  mats: WorldMaterialLibrary,
  x: number,
  z: number,
): void {
  const mg = new THREE.Group();
  mg.position.set(x, 0.08, z);
  addBox(mg, 0.07, 1.08, 0.07, 0, 0.54, 0, mats.ironMetal, true);
  addBox(mg, 0.24, 0.22, 0.42, 0, 1.12, 0, mats.ironMetal, true);
  addBox(mg, 0.26, 0.04, 0.03, 0, 1.12, 0.21, mats.warmBrass, false);
  parent.add(mg);
}

/**
 * Builds the entire compact, lived-in residential outdoor environment around the three houses:
 * - Extended rolling grass terrain & perimeter hills (never a floating box in void)
 * - Residential asphalt road with curbs & cul-de-sac ends
 * - Walkable sidewalks, limestone entry pathways, and private driveways
 * - 3 realistic composite parked vehicles
 * - InstancedMesh trees (composite trunks + varied multi-tier canopies), bushes, flower beds
 * - Garden fences, street lamps, mailboxes, and park bench
 */
export function buildNeighborhoodEnvironment(
  mats: WorldMaterialLibrary,
): BuiltNeighborhoodResult {
  const root = new THREE.Group();
  root.name = 'AlderLane_OutdoorEnvironment';
  const colliders: ColliderBox[] = [];
  const streetLights: THREE.PointLight[] = [];
  const swayingCanopies: THREE.InstancedMesh[] = [];
  const envAnchors: EnvironmentAnchorBinding[] = [];

  // 1. Extended Ground Lawn Plane (240m x 240m so world seamlessly meets horizon fog)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mats.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  root.add(ground);

  // Subtle distant gentle perimeter terrain berms outside the neighborhood fences (natural valley feel, ZERO distant buildings!)
  const bermPositions: Array<[number, number, number, number, number]> = [
    [-58, -42, 34, 7.5, 22],
    [0, -56, 46, 9.0, 26],
    [60, -40, 36, 8.0, 24],
    [-64, 16, 26, 6.5, 36],
    [64, 18, 26, 7.0, 36],
    [-46, 62, 38, 8.5, 24],
    [16, 66, 44, 9.5, 26],
    [58, 56, 32, 7.0, 22],
  ];
  const bermGeo = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  for (const [bx, bz, sx, sy, sz] of bermPositions) {
    const berm = new THREE.Mesh(bermGeo, mats.grass);
    berm.position.set(bx, -0.4, bz);
    berm.scale.set(sx, sy, sz);
    berm.receiveShadow = true;
    root.add(berm);
  }

  // 2. Compact Residential Road (Alder Lane: X [-34, 34], Z [6.0, 12.0])
  addBox(root, 72, 0.05, 6.0, 0, 0.0, 9.0, mats.asphalt, false, true);
  // Cul-de-sac rounded turnaround pads on West & East ends so the road feels private and self-contained
  for (const endX of [-35, 35]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 0.05, 22), mats.asphalt);
    cap.position.set(endX, 0.001, 9.0);
    cap.receiveShadow = true;
    root.add(cap);
  }

  // Concrete Curbs & Walkable Sidewalks (offset cleanly on Y so zero z-fighting)
  addBox(root, 66, 0.16, 2.0, 0, 0.0, 4.9, mats.sidewalkConcrete, false, true);
  addBox(root, 66, 0.16, 1.8, 0, 0.0, 13.0, mats.sidewalkConcrete, false, true);
  // Subtle curb edges along road + storm drain grates & residential center dashes
  addBox(root, 66, 0.18, 0.16, 0, 0.01, 5.92, mats.curbConcrete, false, true);
  addBox(root, 66, 0.18, 0.16, 0, 0.01, 12.08, mats.curbConcrete, false, true);
  for (let rx = -27; rx <= 27; rx += 5.4) {
    addBox(root, 2.2, 0.008, 0.1, rx, 0.03, 9.0, mats.roadStripe, false, true);
  }
  for (const [gx, gz] of [[-16.5, 6.24], [15.8, 6.24], [-6.5, 11.76], [12.5, 11.76]]) {
    addBox(root, 0.56, 0.014, 0.34, gx, 0.03, gz, mats.ironMetal, false, true);
  }

  // 3. Entry Pathways, Pathway Bollard Lights & Private Parking Driveways (all 3 residences clearly connected)
  // Building 1 front pathway (X = -13, Z = 0.8..4.0) & West driveway (X = -21.2, Z = -3.8..6.0)
  addBox(root, 2.2, 0.09, 3.3, -13.0, 0.0, 2.45, mats.stonePaver, false, true);
  addPathBollard(root, mats, -14.25, 2.0);
  addPathBollard(root, mats, -11.75, 3.35);
  addBox(root, 3.6, 0.09, 9.8, -21.2, 0.0, 0.6, mats.sidewalkConcrete, false, true);

  // Building 2 front pathway (X = 13, Z = 0.8..4.0) & East parking apron (X = 24.4, Z = -1.5..6.0)
  addBox(root, 2.1, 0.09, 3.3, 13.0, 0.0, 2.45, mats.stonePaver, false, true);
  addPathBollard(root, mats, 11.8, 2.0);
  addPathBollard(root, mats, 14.2, 3.35);
  addBox(root, 3.6, 0.09, 7.6, 24.4, 0.0, 1.8, mats.sidewalkConcrete, false, true);

  // Building 3 front pathway (X = -1.2, Z = 13.5..14.0) & East driveway (X = 10.0, Z = 12.1..21.2)
  addBox(root, 2.3, 0.09, 1.6, -1.2, 0.0, 13.6, mats.stonePaver, false, true);
  addPathBollard(root, mats, -2.5, 13.55);
  addPathBollard(root, mats, 0.1, 13.55);
  addBox(root, 3.8, 0.09, 9.2, 10.0, 0.0, 16.9, mats.sidewalkConcrete, false, true);

  // Concrete driveway curb-cut apron lips where all 3 driveways meet Alder Lane Road
  addBox(root, 4.1, 0.055, 0.55, -21.2, 0.015, 5.78, mats.curbConcrete, false, true);
  addBox(root, 4.1, 0.055, 0.55, 24.4, 0.015, 5.78, mats.curbConcrete, false, true);
  addBox(root, 4.3, 0.055, 0.55, 10.0, 0.015, 12.22, mats.curbConcrete, false, true);

  // Natural limestone stepping stones connecting gardens & Building 2's East pergola patio
  const steppingStones: Array<[number, number, number]> = [
    [-15.2, 2.35, 0.08],
    [-16.4, 2.25, -0.05],
    [-17.6, 2.32, 0.06],
    [-18.8, 2.22, -0.04],
    [15.3, 2.4, -0.06],
    [16.5, 2.3, 0.05],
    [17.7, 2.15, -0.04],
    [18.9, 1.75, 0.14],
    [19.9, 1.15, 0.18],
  ];
  for (const [sx, sz, rot] of steppingStones) {
    const st = addBox(root, 0.72, 0.04, 0.52, sx, 0.018, sz, mats.stonePaver, false, true);
    st.rotation.y = rot;
  }

  // 4. Three Realistic Parked Vehicles (each wrapped in a reusable Environment GLB anchor)
  const car1Anchor = new THREE.Group();
  car1Anchor.position.set(-21.2, 0.045, -0.9);
  car1Anchor.rotation.y = 0.02;
  const car1Fallback = createParkedCar(mats, mats.carPaintGraphite, 'sedan');
  car1Anchor.add(car1Fallback);
  root.add(car1Anchor);
  envAnchors.push({ slotId: 'vehicle_sedan', anchorGroup: car1Anchor, fallbackObject: car1Fallback });
  colliders.push({
    id: 'col-car-1',
    minX: -22.25,
    maxX: -20.15,
    minZ: -3.25,
    maxZ: 1.45,
    category: 'vehicle',
  });

  const car2Anchor = new THREE.Group();
  car2Anchor.position.set(24.4, 0.045, 0.6);
  car2Anchor.rotation.y = -0.04;
  const car2Fallback = createParkedCar(mats, mats.carPaintPearl, 'hatchback');
  car2Anchor.add(car2Fallback);
  root.add(car2Anchor);
  envAnchors.push({ slotId: 'vehicle_hatchback', anchorGroup: car2Anchor, fallbackObject: car2Fallback });
  colliders.push({
    id: 'col-car-2',
    minX: 23.4,
    maxX: 25.4,
    minZ: -1.45,
    maxZ: 2.65,
    category: 'vehicle',
  });

  const car3Anchor = new THREE.Group();
  car3Anchor.position.set(10.0, 0.045, 17.5);
  car3Anchor.rotation.y = Math.PI - 0.03;
  const car3Fallback = createParkedCar(mats, mats.carPaintNavy, 'suv');
  car3Anchor.add(car3Fallback);
  root.add(car3Anchor);
  envAnchors.push({ slotId: 'vehicle_suv', anchorGroup: car3Anchor, fallbackObject: car3Fallback });
  colliders.push({
    id: 'col-car-3',
    minX: 8.95,
    maxX: 11.05,
    minZ: 15.1,
    maxZ: 19.9,
    category: 'vehicle',
  });

  // 5. Street Lamps (6 total along Alder Lane; 2 central lamps have real PointLights to keep GPU budget lean)
  const lampConfigs: Array<[number, number, number, boolean]> = [
    [-24.5, 4.1, 1, false],
    [-4.8, 4.1, 1, true],
    [19.5, 4.1, 1, false],
    [-16.0, 13.7, -1, false],
    [5.8, 13.7, -1, true],
    [22.5, 13.7, -1, false],
  ];
  for (const [lx, lz, dirZ, hasLight] of lampConfigs) {
    const lamp = createStreetLamp(mats, lx, lz, dirZ, hasLight);
    root.add(lamp.group);
    if (lamp.light) {
      root.add(lamp.light);
      streetLights.push(lamp.light);
    }
    colliders.push({
      id: `col-lamp-${colliders.length}`,
      minX: lx - 0.22,
      maxX: lx + 0.22,
      minZ: lz - 0.22,
      maxZ: lz + 0.22,
      category: 'fence',
    });
  }

  // 6. Mailboxes & Neighborhood Park Bench
  addMailbox(root, mats, -10.8, 4.05);
  addMailbox(root, mats, 10.8, 4.05);
  addMailbox(root, mats, -3.1, 13.65);

  // Shaded resting park bench on the green lawn between Building 1 & Building 2
  const bench = createParkBench(mats);
  bench.position.set(0.0, 0.0, 1.8);
  root.add(bench);
  colliders.push({
    id: 'col-park-bench',
    minX: -0.9,
    maxX: 0.9,
    minZ: 1.4,
    maxZ: 2.2,
    category: 'furniture',
  });

  // 7. Residential Garden Fences separating lots & framing private gardens
  // Divider between Building 1 and Building 2 lots (leaves open central green lawn pocket near street)
  addGardenFence(root, colliders, mats, -5.8, -14.5, -5.8, -2.0, 1.3);
  addGardenFence(root, colliders, mats, 5.8, -14.5, 5.8, -2.0, 1.3);
  // North back garden perimeter fence
  addGardenFence(root, colliders, mats, -26.5, -14.8, 26.5, -14.8, 1.45);
  // West & East lot fences
  addGardenFence(root, colliders, mats, -26.5, -14.8, -26.5, 3.6, 1.35);
  addGardenFence(root, colliders, mats, 26.5, -14.8, 26.5, 3.6, 1.35);
  // Building 3 side & rear garden fences
  addGardenFence(root, colliders, mats, -13.5, 14.5, -13.5, 29.0, 1.35);
  addGardenFence(root, colliders, mats, 14.2, 14.5, 14.2, 29.0, 1.35);
  addGardenFence(root, colliders, mats, -13.5, 29.0, 14.2, 29.0, 1.45);

  // 8. Landscaped Flower Beds with multi-bloom botanical clusters near all 3 houses
  const beds: Array<[number, number, number, number, 'lavender' | 'rose' | 'marigold']> = [
    [-16.4, 0.5, 3.6, 1.0, 'lavender'],
    [-9.6, 0.5, 3.6, 1.0, 'marigold'],
    [9.6, 0.5, 3.6, 1.0, 'lavender'],
    [16.4, 0.5, 3.6, 1.0, 'rose'],
    [3.5, 14.6, 4.4, 1.0, 'rose'],
    [-9.4, 16.2, 2.2, 3.4, 'marigold'],
  ];
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.24, 5);
  const bloomGeo = new THREE.SphereGeometry(0.055, 7, 6);
  for (const [bx, bz, bw, bd, kind] of beds) {
    addBox(root, bw + 0.16, 0.18, bd + 0.16, bx, 0.09, bz, mats.cedarFence, false, true);
    addBox(root, bw, 0.21, bd, bx, 0.11, bz, mats.darkSoil, false, true);

    const bloomMat =
      kind === 'lavender'
        ? mats.flowerLavender
        : kind === 'rose'
          ? mats.flowerRose
          : mats.flowerMarigold;
    const count = Math.max(8, Math.floor(bw * bd * 4));
    for (let f = 0; f < count; f++) {
      const fx = bx + ((Math.sin(f * 12.9898 + bx) * 43758.5453) % 1) * (bw * 0.42);
      const fz = bz + ((Math.cos(f * 78.233 + bz) * 19341.23) % 1) * (bd * 0.38);
      const st = new THREE.Mesh(stemGeo, mats.hedgeLeaf);
      st.position.set(fx, 0.3, fz);
      root.add(st);
      const bl = new THREE.Mesh(bloomGeo, bloomMat);
      bl.position.set(fx, 0.43 + (f % 3) * 0.03, fz);
      bl.scale.set(kind === 'lavender' ? 0.65 : 1.15, kind === 'lavender' ? 1.85 : 0.9, 1.0);
      root.add(bl);
    }
  }

  // 9. Composite Multi-Tier Trees & Natural Perimeter Groves (InstancedMesh for mobile 60 FPS!)
  const treeCoords: Array<[number, number, number]> = [
    // Playable neighborhood specimen trees (with trunk colliders)
    [-2.8, -4.5, 1.15],
    [2.8, -4.8, 1.08],
    [-24.2, -9.2, 1.25],
    [23.2, -9.6, 1.18],
    [-10.8, 21.8, 1.12],
    [12.4, 24.5, 1.05],
    [-21.5, 17.5, 1.22],
    [21.0, 18.2, 1.15],
    // Dense natural perimeter tree ring framing the neighborhood (eliminates empty horizon)
    [-34, -18, 1.4],
    [-22, -21, 1.35],
    [-10, -22, 1.45],
    [2, -21, 1.3],
    [14, -22, 1.4],
    [26, -20, 1.35],
    [35, -16, 1.45],
    [-36, -6, 1.3],
    [-38, 4, 1.35],
    [-37, 17, 1.4],
    [-32, 28, 1.35],
    [36, -5, 1.35],
    [38, 4, 1.4],
    [36, 16, 1.35],
    [31, 27, 1.4],
    [-22, 34, 1.45],
    [-10, 35, 1.35],
    [3, 36, 1.5],
    [16, 35, 1.35],
    [25, 33, 1.4],
    // Second outer woodland depth ring
    [-46, -26, 1.6],
    [-16, -32, 1.65],
    [12, -33, 1.55],
    [42, -26, 1.6],
    [-46, 26, 1.6],
    [45, 25, 1.55],
    [-28, 44, 1.65],
    [0, 46, 1.7],
    [28, 44, 1.6],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.32, 3.1, 10);
  trunkGeo.translate(0, 1.55, 0);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.bark, treeCoords.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  // 3 Angled secondary boughs emerging from upper trunk for realistic deciduous branching
  const branchGeo = new THREE.CylinderGeometry(0.05, 0.105, 1.55, 7);
  branchGeo.translate(0, 0.77, 0);
  const branchInst = new THREE.InstancedMesh(branchGeo, mats.bark, treeCoords.length * 3);
  branchInst.castShadow = true;

  // 6-lobe organic noise-displaced leafy canopy clusters per tree (zero faceted polyhedrons!)
  const canopyGeo = createOrganicCanopyGeometry(1.22, 1.7);
  const canopyInst = new THREE.InstancedMesh(
    canopyGeo,
    mats.foliageBase,
    treeCoords.length * 6,
  );
  canopyInst.castShadow = true;
  canopyInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const foliagePalette = [0x476a37, 0x5b7d45, 0x3b592e, 0x6c8a4f, 0x4b683a, 0x627c44];

  treeCoords.forEach(([tx, tz, sc], idx) => {
    // Trunk
    dummy.position.set(tx, 0, tz);
    dummy.rotation.set(0, idx * 1.13, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    // Three angled branches per tree
    for (let b = 0; b < 3; b++) {
      const bAng = idx * 1.1 + b * ((Math.PI * 2) / 3);
      dummy.position.set(tx, 2.22 * sc, tz);
      dummy.rotation.set(0.54, bAng, 0.34);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      branchInst.setMatrixAt(idx * 3 + b, dummy.matrix);
    }

    // Register collision for trees inside playable zone
    if (tx > -30 && tx < 30 && tz > -20 && tz < 32) {
      colliders.push({
        id: `col-tree-${idx}`,
        minX: tx - 0.36 * sc,
        maxX: tx + 0.36 * sc,
        minZ: tz - 0.36 * sc,
        maxZ: tz + 0.36 * sc,
        category: 'tree',
      });
    }

    // 6 organic layered crown lobes per tree with natural sunlit top & shaded under-canopy tinting
    const clusters: Array<[number, number, number, number, number, number]> = [
      [0.0, 4.35, 0.0, 1.06, 0.78, 0.05],
      [0.92, 3.45, 0.44, 0.96, 0.72, -0.02],
      [-0.88, 3.5, 0.4, 0.92, 0.74, -0.03],
      [0.24, 3.42, -0.9, 0.94, 0.72, -0.04],
      [-0.5, 3.95, -0.58, 0.86, 0.76, 0.02],
      [0.52, 4.02, 0.42, 0.82, 0.72, 0.04],
    ];
    clusters.forEach(([ox, oy, oz, cs, cy, lShift], cIdx) => {
      const rot = idx * 0.9;
      const rx = ox * Math.cos(rot) - oz * Math.sin(rot);
      const rz = ox * Math.sin(rot) + oz * Math.cos(rot);
      dummy.position.set(tx + rx * sc, oy * sc, tz + rz * sc);
      dummy.rotation.set(cIdx * 0.7, rot + cIdx, cIdx * 0.4);
      dummy.scale.set(sc * cs * 1.12, sc * cs * cy, sc * cs * 0.98);
      dummy.updateMatrix();
      const instIndex = idx * 6 + cIdx;
      canopyInst.setMatrixAt(instIndex, dummy.matrix);
      color.setHex(foliagePalette[(idx + cIdx) % foliagePalette.length]);
      color.offsetHSL(0, 0, lShift);
      canopyInst.setColorAt(instIndex, color);
    });
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  branchInst.instanceMatrix.needsUpdate = true;
  branchInst.computeBoundingSphere();
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  canopyInst.computeBoundingSphere();
  root.add(trunkInst, branchInst, canopyInst);
  swayingCanopies.push(canopyInst);

  // 10. Manicured Multi-Lobed Bushes, Hedges & Flowering Shrubs (Organic InstancedMesh)
  const bushCoords: Array<[number, number, number, number]> = [
    // Building 1 front garden shrubs
    [-17.4, 0.5, 0.62, 0x4b6e3a],
    [-15.4, 0.5, 0.54, 0x5a7c45],
    [-10.4, 0.5, 0.56, 0x4f713e],
    [-8.6, 0.5, 0.64, 0x5c7f47],
    // Building 2 private garden & lavender/blossom accents
    [8.6, 0.5, 0.6, 0x567843],
    [10.4, 0.5, 0.52, 0x8f7eb0],
    [15.4, 0.5, 0.54, 0x8f7eb0],
    [17.4, 0.5, 0.62, 0x4d6f3b],
    [22.4, 2.2, 0.68, 0x486a37],
    [20.2, 2.2, 0.58, 0x9b80b4],
    // Building 3 front & side flowering shrubs
    [2.2, 14.6, 0.54, 0x527440],
    [3.8, 14.6, 0.5, 0xd48b87],
    [5.1, 14.6, 0.6, 0x496b38],
    [-9.4, 15.2, 0.64, 0x527440],
    [-9.4, 17.2, 0.58, 0xdcb064],
    // Street corner & lawn accent hedges
    [-4.8, 1.4, 0.74, 0x456534],
    [-3.6, 1.4, 0.62, 0x547542],
    [3.6, 1.4, 0.62, 0x547542],
    [4.8, 1.4, 0.74, 0x456534],
    [-18.8, 14.6, 0.8, 0x486837],
    [-17.2, 14.6, 0.7, 0x567843],
    [16.5, 14.6, 0.78, 0x486837],
    [18.1, 14.6, 0.7, 0x567843],
  ];

  // Organic displaced multi-lobe shrubs (zero faceted polyhedrons)
  const bushGeo = createOrganicCanopyGeometry(0.58, 4.3);
  const bushInst = new THREE.InstancedMesh(bushGeo, mats.foliageBase, bushCoords.length * 3);
  bushInst.castShadow = true;
  bushInst.receiveShadow = true;

  const lobeOffsets: Array<[number, number, number, number]> = [
    [0, 0.42, 0, 1.0],
    [0.34, 0.32, 0.18, 0.76],
    [-0.32, 0.34, -0.16, 0.74],
  ];
  bushCoords.forEach(([bx, bz, sc, hex], i) => {
    lobeOffsets.forEach(([ox, oy, oz, ls], lIdx) => {
      dummy.position.set(bx + ox * sc, oy * sc, bz + oz * sc);
      dummy.rotation.set(lIdx * 0.5, i * 0.9 + lIdx, 0);
      dummy.scale.set(sc * ls * 1.15, sc * ls * 0.82, sc * ls * 1.02);
      dummy.updateMatrix();
      const idx = i * 3 + lIdx;
      bushInst.setMatrixAt(idx, dummy.matrix);
      color.setHex(hex);
      if (lIdx > 0) color.offsetHSL(0, 0, lIdx === 1 ? 0.04 : -0.04);
      bushInst.setColorAt(idx, color);
    });
  });
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  root.add(bushInst);

  // 11. Soft Ground Contact-Shadow Rings under every Playable Neighborhood Tree (grounds trunks naturally)
  const treeShadowGeo = new THREE.PlaneGeometry(3.4, 3.4);
  treeShadowGeo.rotateX(-Math.PI / 2);
  const playableTrees = treeCoords.filter(([tx, tz]) => tx > -30 && tx < 30 && tz > -20 && tz < 32);
  const treeShadowInst = new THREE.InstancedMesh(treeShadowGeo, mats.contactShadow, playableTrees.length);
  playableTrees.forEach(([tx, tz, sc], i) => {
    dummy.position.set(tx, 0.014, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sc, 1, sc);
    dummy.updateMatrix();
    treeShadowInst.setMatrixAt(i, dummy.matrix);
  });
  treeShadowInst.instanceMatrix.needsUpdate = true;
  treeShadowInst.computeBoundingSphere();
  root.add(treeShadowInst);

  // 12. Slender Architectural Italian Cypress / Evergreen Conifer Accents (breaks uniform broadleaf silhouettes)
  const cypressCoords: Array<[number, number, number]> = [
    [-25.4, -2.5, 1.05],
    [-25.4, -5.8, 1.18],
    [25.2, -5.5, 1.15],
    [25.2, -8.4, 1.0],
    [6.6, -12.6, 1.12],
    [-6.6, -12.6, 1.08],
    [-12.2, 26.8, 1.15],
    [13.0, 26.8, 1.12],
  ];
  const cypressTrunkGeo = new THREE.CylinderGeometry(0.06, 0.12, 0.9, 7);
  cypressTrunkGeo.translate(0, 0.45, 0);
  const cypressTrunkInst = new THREE.InstancedMesh(cypressTrunkGeo, mats.bark, cypressCoords.length);
  const cypressFoliageGeo = createOrganicCanopyGeometry(0.62, 9.2);
  const cypressFoliageInst = new THREE.InstancedMesh(
    cypressFoliageGeo,
    mats.foliageBase,
    cypressCoords.length * 4,
  );
  cypressFoliageInst.castShadow = true;
  cypressFoliageInst.receiveShadow = true;
  cypressCoords.forEach(([cx, cz, sc], idx) => {
    dummy.position.set(cx, 0, cz);
    dummy.rotation.set(0, idx * 0.8, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    cypressTrunkInst.setMatrixAt(idx, dummy.matrix);

    const tiers: Array<[number, number, number, number]> = [
      [1.35, 0.95, 1.55, 0x2d4a2b],
      [2.55, 0.8, 1.45, 0x345531],
      [3.65, 0.6, 1.32, 0x3b5f36],
      [4.55, 0.36, 1.05, 0x456b3d],
    ];
    tiers.forEach(([ty, rxz, ry, hex], tIdx) => {
      dummy.position.set(cx, ty * sc, cz);
      dummy.rotation.set(0, idx * 1.1 + tIdx * 0.9, 0);
      dummy.scale.set(sc * rxz, sc * ry, sc * rxz);
      dummy.updateMatrix();
      const instIdx = idx * 4 + tIdx;
      cypressFoliageInst.setMatrixAt(instIdx, dummy.matrix);
      color.setHex(hex);
      cypressFoliageInst.setColorAt(instIdx, color);
    });
  });
  cypressTrunkInst.instanceMatrix.needsUpdate = true;
  cypressTrunkInst.computeBoundingSphere();
  cypressFoliageInst.instanceMatrix.needsUpdate = true;
  if (cypressFoliageInst.instanceColor) cypressFoliageInst.instanceColor.needsUpdate = true;
  cypressFoliageInst.computeBoundingSphere();
  root.add(cypressTrunkInst, cypressFoliageInst);

  // 13. Dedicated Hero Specimen Tree Anchor on Central Green (live-swappable via Environment GLB Loader)
  const heroTreeAnchor = new THREE.Group();
  heroTreeAnchor.position.set(0.0, 0.0, -7.8);
  const heroTreeFallback = new THREE.Group();
  const hTrunk = new THREE.Mesh(trunkGeo, mats.bark);
  hTrunk.scale.setScalar(1.06);
  hTrunk.castShadow = true;
  hTrunk.receiveShadow = true;
  heroTreeFallback.add(hTrunk);
  for (let b = 0; b < 3; b++) {
    const br = new THREE.Mesh(branchGeo, mats.bark);
    br.position.y = 2.32;
    br.rotation.set(0.54, b * ((Math.PI * 2) / 3) + 0.4, 0.34);
    br.castShadow = true;
    heroTreeFallback.add(br);
  }
  const hCrownOffsets: Array<[number, number, number, number]> = [
    [0.0, 4.45, 0.0, 1.1],
    [0.85, 3.65, 0.4, 0.92],
    [-0.82, 3.6, 0.35, 0.9],
    [0.18, 3.58, -0.82, 0.92],
  ];
  for (const [ox, oy, oz, cs] of hCrownOffsets) {
    const lobe = new THREE.Mesh(canopyGeo, mats.hedgeLeaf);
    lobe.position.set(ox, oy, oz);
    lobe.scale.set(cs * 1.1, cs * 0.78, cs);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    heroTreeFallback.add(lobe);
  }
  const hShadow = new THREE.Mesh(treeShadowGeo, mats.contactShadow);
  hShadow.position.y = 0.014;
  heroTreeFallback.add(hShadow);
  heroTreeAnchor.add(heroTreeFallback);
  root.add(heroTreeAnchor);
  envAnchors.push({
    slotId: 'vegetation_tree',
    anchorGroup: heroTreeAnchor,
    fallbackObject: heroTreeFallback,
  });
  colliders.push({
    id: 'col-hero-tree',
    minX: -0.4,
    maxX: 0.4,
    minZ: -8.2,
    maxZ: -7.4,
    category: 'tree',
  });

  return {
    group: root,
    colliders,
    streetLights,
    swayingCanopies,
    envAnchors,
  };
}
