import * as THREE from 'three';
import type { WorldMaterialLibrary } from './materials';
import type { BuildingId, ColliderBox, DoorDefinition, DoorRuntimeState } from './types';
import type { EnvironmentAnchorBinding } from '../assets/environmentAssetPipeline';
import {
  createArmchair,
  createBathroomVanity,
  createBed,
  createCoffeeTable,
  createDeskSetup,
  createDiningSet,
  createFloorLamp,
  createKitchenIsland,
  createKitchenRun,
  createMediaConsole,
  createNightstand,
  createOutdoorBistroSet,
  createPatioLoungeSet,
  createPottedPlant,
  createRefrigerator,
  createSoakingTub,
  createSofa,
  createStorageRack,
  createToilet,
  createWalkInShower,
  createWallArt,
  createWardrobe,
  createWindowCurtains,
} from './furniture';

export interface DoorSceneObject {
  state: DoorRuntimeState;
  pivotGroup: THREE.Group;
}

export interface BuiltBuildingsResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  doors: DoorSceneObject[];
  interiorLights: THREE.PointLight[];
  cameraOccluders: THREE.Object3D[];
  envAnchors: EnvironmentAnchorBinding[];
}

const WALL_H = 3.05;
const FLOOR_Y = 0.185;
const WALL_T = 0.2;
const PART_T = 0.14;

interface BuildContext {
  root: THREE.Group;
  colliders: ColliderBox[];
  doors: DoorSceneObject[];
  cameraOccluders: THREE.Object3D[];
  envAnchors: EnvironmentAnchorBinding[];
  mats: WorldMaterialLibrary;
  colliderIdx: number;
}

function addCollider(
  ctx: BuildContext,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  category: ColliderBox['category'],
  doorId?: string,
): void {
  ctx.colliders.push({
    id: `col-${category}-${ctx.colliderIdx++}`,
    minX: Math.min(minX, maxX),
    maxX: Math.max(minX, maxX),
    minZ: Math.min(minZ, maxZ),
    maxZ: Math.max(minZ, maxZ),
    category,
    doorId,
  });
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Adds a wall segment along X (fixed Z) with optional door or window openings.
 * Registers solid wall colliders and camera occlusion meshes automatically.
 */
interface WallOpening {
  type: 'door' | 'window';
  center: number; // X coordinate for horizontal walls, Z coordinate for vertical walls
  width: number;
  bottom?: number; // Window sill height above FLOOR_Y
  height?: number; // Opening height
}

function buildWallX(
  ctx: BuildContext,
  parent: THREE.Group,
  xStart: number,
  xEnd: number,
  z: number,
  thickness: number,
  mat: THREE.Material,
  frameMat: THREE.Material,
  openings: WallOpening[] = [],
  registerCameraOccluder = true,
): void {
  const sorted = [...openings].sort((a, b) => a.center - b.center);
  let cursor = xStart;

  const pushSolid = (a: number, b: number) => {
    const w = b - a;
    if (w < 0.04) return;
    const cx = (a + b) / 2;
    const m = addMesh(
      parent,
      new THREE.BoxGeometry(w, WALL_H, thickness),
      mat,
      cx,
      FLOOR_Y + WALL_H / 2,
      z,
    );
    if (registerCameraOccluder) ctx.cameraOccluders.push(m);
    addCollider(ctx, a, b, z - thickness / 2, z + thickness / 2, 'wall');
  };

  for (const op of sorted) {
    const opStart = op.center - op.width / 2;
    const opEnd = op.center + op.width / 2;
    pushSolid(cursor, opStart);

    if (op.type === 'door') {
      const doorH = op.height ?? 2.24;
      const transomH = WALL_H - doorH;
      if (transomH > 0.05) {
        const m = addMesh(
          parent,
          new THREE.BoxGeometry(op.width, transomH, thickness),
          mat,
          op.center,
          FLOOR_Y + doorH + transomH / 2,
          z,
        );
        if (registerCameraOccluder) ctx.cameraOccluders.push(m);
      }
      // Solid architectural door jambs left, right, header
      addMesh(parent, new THREE.BoxGeometry(0.06, doorH, thickness + 0.04), frameMat, opStart + 0.03, FLOOR_Y + doorH / 2, z, false);
      addMesh(parent, new THREE.BoxGeometry(0.06, doorH, thickness + 0.04), frameMat, opEnd - 0.03, FLOOR_Y + doorH / 2, z, false);
      addMesh(parent, new THREE.BoxGeometry(op.width + 0.04, 0.06, thickness + 0.04), frameMat, op.center, FLOOR_Y + doorH + 0.02, z, false);
    } else {
      // Window with lower sill wall, upper lintel wall, recessed reflective glass & mullions
      const sillH = op.bottom ?? 0.78;
      const winH = op.height ?? 1.56;
      const topH = Math.max(0.05, WALL_H - sillH - winH);

      const sill = addMesh(
        parent,
        new THREE.BoxGeometry(op.width, sillH, thickness),
        mat,
        op.center,
        FLOOR_Y + sillH / 2,
        z,
      );
      const lintel = addMesh(
        parent,
        new THREE.BoxGeometry(op.width, topH, thickness),
        mat,
        op.center,
        FLOOR_Y + sillH + winH + topH / 2,
        z,
      );
      if (registerCameraOccluder) ctx.cameraOccluders.push(sill, lintel);
      addCollider(ctx, opStart, opEnd, z - thickness / 2, z + thickness / 2, 'wall');

      // Window perimeter frame + protruding architectural sill + header drip cap + center mullion + glass
      const winCy = FLOOR_Y + sillH + winH / 2;
      addMesh(parent, new THREE.BoxGeometry(op.width, 0.06, thickness + 0.04), frameMat, op.center, FLOOR_Y + sillH + 0.03, z, false);
      addMesh(parent, new THREE.BoxGeometry(op.width + 0.14, 0.045, thickness + 0.12), frameMat, op.center, FLOOR_Y + sillH - 0.01, z, false);
      addMesh(parent, new THREE.BoxGeometry(op.width + 0.12, 0.035, thickness + 0.1), frameMat, op.center, FLOOR_Y + sillH + winH + 0.015, z, false);
      addMesh(parent, new THREE.BoxGeometry(op.width, 0.06, thickness + 0.04), frameMat, op.center, FLOOR_Y + sillH + winH - 0.03, z, false);
      addMesh(parent, new THREE.BoxGeometry(0.06, winH, thickness + 0.04), frameMat, opStart + 0.03, winCy, z, false);
      addMesh(parent, new THREE.BoxGeometry(0.06, winH, thickness + 0.04), frameMat, opEnd - 0.03, winCy, z, false);
      if (op.width > 1.7) {
        addMesh(parent, new THREE.BoxGeometry(0.045, winH, thickness * 0.7), frameMat, op.center, winCy, z, false);
      }
      const glass = addMesh(
        parent,
        new THREE.BoxGeometry(op.width - 0.1, winH - 0.1, 0.025),
        ctx.mats.windowGlass,
        op.center,
        winCy,
        z,
        false,
        false,
      );
      glass.renderOrder = 2;
    }

    cursor = opEnd;
  }

  pushSolid(cursor, xEnd);
}

/**
 * Adds a wall segment along Z (fixed X) with optional door or window openings.
 */
function buildWallZ(
  ctx: BuildContext,
  parent: THREE.Group,
  zStart: number,
  zEnd: number,
  x: number,
  thickness: number,
  mat: THREE.Material,
  frameMat: THREE.Material,
  openings: WallOpening[] = [],
  registerCameraOccluder = true,
): void {
  const sorted = [...openings].sort((a, b) => a.center - b.center);
  let cursor = zStart;

  const pushSolid = (a: number, b: number) => {
    const l = b - a;
    if (l < 0.04) return;
    const cz = (a + b) / 2;
    const m = addMesh(
      parent,
      new THREE.BoxGeometry(thickness, WALL_H, l),
      mat,
      x,
      FLOOR_Y + WALL_H / 2,
      cz,
    );
    if (registerCameraOccluder) ctx.cameraOccluders.push(m);
    addCollider(ctx, x - thickness / 2, x + thickness / 2, a, b, 'wall');
  };

  for (const op of sorted) {
    const opStart = op.center - op.width / 2;
    const opEnd = op.center + op.width / 2;
    pushSolid(cursor, opStart);

    if (op.type === 'door') {
      const doorH = op.height ?? 2.24;
      const transomH = WALL_H - doorH;
      if (transomH > 0.05) {
        const m = addMesh(
          parent,
          new THREE.BoxGeometry(thickness, transomH, op.width),
          mat,
          x,
          FLOOR_Y + doorH + transomH / 2,
          op.center,
        );
        if (registerCameraOccluder) ctx.cameraOccluders.push(m);
      }
      addMesh(parent, new THREE.BoxGeometry(thickness + 0.04, doorH, 0.06), frameMat, x, FLOOR_Y + doorH / 2, opStart + 0.03, false);
      addMesh(parent, new THREE.BoxGeometry(thickness + 0.04, doorH, 0.06), frameMat, x, FLOOR_Y + doorH / 2, opEnd - 0.03, false);
      addMesh(parent, new THREE.BoxGeometry(thickness + 0.04, 0.06, op.width + 0.04), frameMat, x, FLOOR_Y + doorH + 0.02, op.center, false);
    } else {
      const sillH = op.bottom ?? 0.78;
      const winH = op.height ?? 1.56;
      const topH = Math.max(0.05, WALL_H - sillH - winH);

      const sill = addMesh(parent, new THREE.BoxGeometry(thickness, sillH, op.width), mat, x, FLOOR_Y + sillH / 2, op.center);
      const lintel = addMesh(parent, new THREE.BoxGeometry(thickness, topH, op.width), mat, x, FLOOR_Y + sillH + winH + topH / 2, op.center);
      if (registerCameraOccluder) ctx.cameraOccluders.push(sill, lintel);
      addCollider(ctx, x - thickness / 2, x + thickness / 2, opStart, opEnd, 'wall');

      // Window perimeter frame + protruding architectural sill + header drip cap + center mullion + glass
      const winCy = FLOOR_Y + sillH + winH / 2;
      addMesh(parent, new THREE.BoxGeometry(thickness + 0.04, 0.06, op.width), frameMat, x, FLOOR_Y + sillH + 0.03, op.center, false);
      addMesh(parent, new THREE.BoxGeometry(thickness + 0.12, 0.045, op.width + 0.14), frameMat, x, FLOOR_Y + sillH - 0.01, op.center, false);
      addMesh(parent, new THREE.BoxGeometry(thickness + 0.1, 0.035, op.width + 0.12), frameMat, x, FLOOR_Y + sillH + winH + 0.015, op.center, false);
      addMesh(parent, new THREE.BoxGeometry(thickness + 0.04, 0.06, op.width), frameMat, x, FLOOR_Y + sillH + winH - 0.03, op.center, false);
      addMesh(parent, new THREE.BoxGeometry(thickness + 0.04, winH, 0.06), frameMat, x, winCy, opStart + 0.03, false);
      addMesh(parent, new THREE.BoxGeometry(thickness + 0.04, winH, 0.06), frameMat, x, winCy, opEnd - 0.03, false);
      if (op.width > 1.7) {
        addMesh(parent, new THREE.BoxGeometry(thickness * 0.7, winH, 0.045), frameMat, x, winCy, op.center, false);
      }
      const glass = addMesh(
        parent,
        new THREE.BoxGeometry(0.025, winH - 0.1, op.width - 0.1),
        ctx.mats.windowGlass,
        x,
        winCy,
        op.center,
        false,
        false,
      );
      glass.renderOrder = 2;
    }

    cursor = opEnd;
  }

  pushSolid(cursor, zEnd);
}

/**
 * Creates a physical hinged openable door with dynamic collision registration.
 */
function addOpenableDoor(
  ctx: BuildContext,
  parent: THREE.Group,
  def: DoorDefinition,
  panelMat: THREE.Material,
  handleMat: THREE.Material,
): void {
  const pivot = new THREE.Group();
  pivot.position.set(def.hingeX, FLOOR_Y, def.hingeZ);
  pivot.rotation.y = def.closedAngle;

  const doorW = def.width - 0.1;
  const doorH = 2.18;
  const doorT = 0.055;

  // Door slab anchored at hinge edge (x goes from 0 to +doorW in local pivot space)
  addMesh(pivot, new THREE.BoxGeometry(doorW, doorH, doorT), panelMat, doorW / 2, doorH / 2, 0);
  // Subtle recessed architectural trim panels
  addMesh(pivot, new THREE.BoxGeometry(doorW * 0.72, 0.76, doorT + 0.012), handleMat, doorW / 2, 1.54, 0, false);
  addMesh(pivot, new THREE.BoxGeometry(doorW * 0.66, 0.7, doorT + 0.018), panelMat, doorW / 2, 1.54, 0, false);
  // Door lever handles on both faces
  addMesh(pivot, new THREE.BoxGeometry(0.14, 0.028, 0.05), handleMat, doorW - 0.14, 1.02, 0.05, false);
  addMesh(pivot, new THREE.BoxGeometry(0.14, 0.028, 0.05), handleMat, doorW - 0.14, 1.02, -0.05, false);

  parent.add(pivot);

  // Register dynamic door collider (disabled whenever door is open)
  if (def.axis === 'x') {
    addCollider(
      ctx,
      def.centerX - def.width / 2,
      def.centerX + def.width / 2,
      def.centerZ - 0.14,
      def.centerZ + 0.14,
      'door',
      def.id,
    );
  } else {
    addCollider(
      ctx,
      def.centerX - 0.14,
      def.centerX + 0.14,
      def.centerZ - def.width / 2,
      def.centerZ + def.width / 2,
      'door',
      def.id,
    );
  }

  ctx.doors.push({
    pivotGroup: pivot,
    state: {
      def,
      isOpen: false,
      currentAngle: def.closedAngle,
      targetAngle: def.closedAngle,
    },
  });
}

function addExteriorSconce(
  parent: THREE.Group,
  mats: WorldMaterialLibrary,
  x: number,
  y: number,
  z: number,
): void {
  addMesh(parent, new THREE.BoxGeometry(0.1, 0.24, 0.1), mats.ironMetal, x, y, z, false);
  addMesh(parent, new THREE.BoxGeometry(0.075, 0.18, 0.075), mats.exteriorLampGlow, x, y, z + 0.03, false);
}

function addCeilingLightDisc(
  parent: THREE.Group,
  mats: WorldMaterialLibrary,
  x: number,
  z: number,
): void {
  // Recessed architectural bezel trim collar + frosted warm diffuser
  addMesh(
    parent,
    new THREE.CylinderGeometry(0.22, 0.22, 0.025, 16),
    mats.ironMetal,
    x,
    FLOOR_Y + WALL_H - 0.025,
    z,
    false,
    false,
  );
  addMesh(
    parent,
    new THREE.CylinderGeometry(0.17, 0.17, 0.04, 16),
    mats.interiorLampGlow,
    x,
    FLOOR_Y + WALL_H - 0.042,
    z,
    false,
    false,
  );
}

/**
 * Adds a subtle outward-fading ambient occlusion contact skirt around a building's
 * foundation footprint so the exterior walls anchor cleanly into the ground.
 */
function addFoundationAoSkirt(
  parent: THREE.Group,
  mats: WorldMaterialLibrary,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): void {
  const depth = 0.78;
  const w = maxX - minX + 0.36;
  const l = maxZ - minZ + 0.36;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const y = 0.022;

  const makeStrip = (sw: number, sd: number, x: number, z: number, rotY: number) => {
    const geo = new THREE.PlaneGeometry(sw, sd);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mats.groundAoSkirt);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.renderOrder = 1;
    parent.add(m);
  };

  // UV top (y=0 in canvas, dark edge) sits at -Z in local plane before rotY;
  // starts at +0.18 outside wall centerlines (cleanly clear of the ±0.17 slab/drip-edge)
  makeStrip(w, depth, cx, maxZ + 0.18 + depth * 0.5, 0);
  makeStrip(w, depth, cx, minZ - 0.18 - depth * 0.5, Math.PI);
  makeStrip(l, depth, maxX + 0.18 + depth * 0.5, cz, Math.PI / 2);
  makeStrip(l, depth, minX - 0.18 - depth * 0.5, cz, -Math.PI / 2);
}

/**
 * Architectural horizontal cable + timber-cap guardrail for residential porches & patios.
 */
function addDeckRailing(
  parent: THREE.Group,
  mats: WorldMaterialLibrary,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  baseY: number,
  railMat: THREE.Material,
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const rg = new THREE.Group();
  rg.position.set((x1 + x2) * 0.5, baseY, (z1 + z2) * 0.5);
  rg.rotation.y = Math.atan2(dx, dz);

  const h = 0.92;
  const posts = Math.max(2, Math.round(len / 1.45) + 1);
  for (let i = 0; i < posts; i++) {
    const pz = -len * 0.5 + (i / (posts - 1)) * len;
    addMesh(rg, new THREE.BoxGeometry(0.055, h, 0.055), mats.ironMetal, 0, h * 0.5, pz, true, true);
    addMesh(rg, new THREE.BoxGeometry(0.11, 0.03, 0.11), mats.ironMetal, 0, 0.015, pz, false, true);
  }
  // Timber top handrail
  addMesh(rg, new THREE.BoxGeometry(0.09, 0.055, len + 0.06), railMat, 0, h + 0.02, 0, true, true);
  // Three slim horizontal matte steel tension bars
  for (const ry of [0.24, 0.48, 0.72]) {
    addMesh(rg, new THREE.BoxGeometry(0.02, 0.02, len), mats.ironMetal, 0, ry, 0, false, false);
  }
  parent.add(rg);
}

function addArchitecturalGutters(
  parent: THREE.Group,
  mats: WorldMaterialLibrary,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  eaveY: number,
  fasciaWidth: number,
  fasciaMinZ: number,
  fasciaMaxZ: number,
): void {
  const cx = (minX + maxX) * 0.5;
  // Front & rear horizontal roof gutters mounted flush along outer fascia edge
  addMesh(parent, new THREE.BoxGeometry(fasciaWidth, 0.075, 0.075), mats.gutterMetal, cx, eaveY, fasciaMaxZ + 0.045, false);
  addMesh(parent, new THREE.BoxGeometry(fasciaWidth, 0.075, 0.075), mats.gutterMetal, cx, eaveY, fasciaMinZ - 0.045, false);
  // 4 Corner vertical downspouts hugging exterior wall corners + top return elbows
  const h = eaveY - 0.14;
  for (const dx of [minX - 0.14, maxX + 0.14]) {
    for (const [dz, fz] of [
      [minZ - 0.14, fasciaMinZ - 0.04],
      [maxZ + 0.14, fasciaMaxZ + 0.04],
    ] as const) {
      addMesh(parent, new THREE.CylinderGeometry(0.03, 0.03, h, 8), mats.gutterMetal, dx, 0.14 + h * 0.5, dz, false);
      const runZ = Math.abs(fz - dz);
      if (runZ > 0.04) {
        addMesh(parent, new THREE.BoxGeometry(0.055, 0.055, runZ), mats.gutterMetal, dx, eaveY - 0.03, (dz + fz) * 0.5, false);
      }
    }
  }
}

function addHouseNumberPlaque(
  parent: THREE.Group,
  plaqueMat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotY = 0,
): void {
  const p = addMesh(parent, new THREE.BoxGeometry(0.32, 0.16, 0.02), plaqueMat, x, y, z, false);
  p.rotation.y = rotY;
}

function addBaseboard(
  parent: THREE.Group,
  mats: WorldMaterialLibrary,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): void {
  const len = Math.hypot(x2 - x1, z2 - z1);
  if (len < 0.1) return;
  const m = addMesh(
    parent,
    new THREE.BoxGeometry(len, 0.095, 0.025),
    mats.baseboardTrim,
    (x1 + x2) * 0.5,
    FLOOR_Y + 0.048,
    (z1 + z2) * 0.5,
    false,
  );
  m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
}

function placeFurniture(
  ctx: BuildContext,
  parent: THREE.Group,
  obj: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  colHalfX?: number,
  colHalfZ?: number,
  y = FLOOR_Y,
): void {
  obj.position.set(x, y, z);
  obj.rotation.y = rotY;
  parent.add(obj);
  if (colHalfX && colHalfZ) {
    addCollider(ctx, x - colHalfX, x + colHalfX, z - colHalfZ, z + colHalfZ, 'furniture');
  }
}

// ============================================================================
// BUILDING 1 — 12 ALDER LANE (PLAYER'S MODERN HOUSE)
// Footprint: X [-18.5, -7.5], Z [-11.0, -1.0]
// ============================================================================
function buildHouse1(ctx: BuildContext): THREE.PointLight {
  const { mats } = ctx;
  const g = new THREE.Group();
  g.name = 'Building1_PlayersHouse';
  ctx.root.add(g);

  // Foundation slab & raised concrete front porch
  addMesh(g, new THREE.BoxGeometry(11.3, 0.18, 10.3), mats.curbConcrete, -13.0, 0.09, -6.0, false);
  addMesh(g, new THREE.BoxGeometry(5.2, 0.14, 2.0), mats.stonePaver, -13.0, 0.07, -0.05, false);
  // Subtle entry step lip
  addMesh(g, new THREE.BoxGeometry(2.8, 0.07, 0.45), mats.curbConcrete, -13.0, 0.035, 1.12, false);

  // Interior Floors (Oak hardwood throughout living/kitchen/hall/bedroom; Limestone tile in bathroom)
  addMesh(g, new THREE.BoxGeometry(10.8, 0.015, 5.4), mats.floorOak, -13.0, FLOOR_Y - 0.008, -3.8, false);
  addMesh(g, new THREE.BoxGeometry(5.6, 0.015, 4.4), mats.floorOak, -15.6, FLOOR_Y - 0.008, -8.7, false);
  addMesh(g, new THREE.BoxGeometry(5.2, 0.015, 4.4), mats.floorLimestoneTile, -10.2, FLOOR_Y - 0.008, -8.7, false);

  // Exterior Walls
  // South Front Facade (Z = -1.0) — front door at X = -13.0, large modern windows
  buildWallX(ctx, g, -18.5, -7.5, -1.0, WALL_T, mats.b1Plaster, mats.b1TrimCharcoal, [
    { type: 'window', center: -15.9, width: 2.5, bottom: 0.45, height: 2.05 },
    { type: 'door', center: -13.0, width: 1.3 },
    { type: 'window', center: -10.0, width: 2.3, bottom: 0.9, height: 1.45 },
  ]);
  // Architectural Cedar vertical cladding feature bay flanking front entrance
  addMesh(g, new THREE.BoxGeometry(1.1, WALL_H + 0.05, 0.08), mats.b1Cedar, -14.1, FLOOR_Y + WALL_H / 2, -0.88);
  addMesh(g, new THREE.BoxGeometry(1.1, WALL_H + 0.05, 0.08), mats.b1Cedar, -11.9, FLOOR_Y + WALL_H / 2, -0.88);
  // Front door architectural sconce lighting & crisp "12" house number plaque
  addExteriorSconce(g, mats, -13.9, 2.0, -0.82);
  addExteriorSconce(g, mats, -12.1, 2.0, -0.82);
  addHouseNumberPlaque(g, mats.plaque12, -12.1, 1.66, -0.83, 0);
  // Dark architectural foundation drip-edge flashing strictly below FLOOR_Y=0.18 + AO ground skirt
  addMesh(g, new THREE.BoxGeometry(11.34, 0.06, 10.34), mats.b1TrimCharcoal, -13.0, 0.135, -6.0, false);
  addFoundationAoSkirt(g, mats, -18.5, -7.5, -11.0, -1.0);
  addArchitecturalGutters(g, mats, -18.5, -7.5, -11.0, -1.0, FLOOR_Y + WALL_H + 0.03, 12.44, -11.75, 0.05);

  // North Rear Wall (Z = -11.0)
  buildWallX(ctx, g, -18.5, -7.5, -11.0, WALL_T, mats.b1Plaster, mats.b1TrimCharcoal, [
    { type: 'window', center: -15.6, width: 2.2, bottom: 0.72, height: 1.55 },
    { type: 'window', center: -10.2, width: 1.3, bottom: 1.3, height: 0.95 },
  ]);
  // West Side Wall (X = -18.5)
  buildWallZ(ctx, g, -11.0, -1.0, -18.5, WALL_T, mats.b1Plaster, mats.b1TrimCharcoal, [
    { type: 'window', center: -3.4, width: 2.1, bottom: 0.55, height: 1.85 },
    { type: 'window', center: -8.9, width: 1.5, bottom: 0.75, height: 1.5 },
  ]);
  // East Side Wall (X = -7.5)
  buildWallZ(ctx, g, -11.0, -1.0, -7.5, WALL_T, mats.b1Plaster, mats.b1TrimCharcoal, [
    { type: 'window', center: -3.4, width: 1.8, bottom: 1.05, height: 1.2 },
  ]);

  // Interior Partition Walls (Hallway Z = -5.6 & Z = -7.0, Bedroom/Bathroom split X = -12.8)
  buildWallX(ctx, g, -18.4, -7.6, -5.6, PART_T, mats.b1WallInterior, mats.b1TrimCharcoal, [
    { type: 'door', center: -13.0, width: 1.55, height: 2.4 }, // Open modern archway to hallway
  ]);
  buildWallX(ctx, g, -18.4, -7.6, -7.0, PART_T, mats.b1WallInterior, mats.b1TrimCharcoal, [
    { type: 'door', center: -14.2, width: 1.08 },
    { type: 'door', center: -11.5, width: 1.08 },
  ]);
  buildWallZ(ctx, g, -10.9, -7.0, -12.8, PART_T, mats.b1WallInterior, mats.b1TrimCharcoal, []);

  // Flat Cantilever Modern Zinc Roof + Cedar Soffit Overhang
  const roof = addMesh(g, new THREE.BoxGeometry(12.4, 0.34, 11.8), mats.b1RoofZinc, -13.0, FLOOR_Y + WALL_H + 0.17, -5.85);
  ctx.cameraOccluders.push(roof);
  // Subtle roof parapet rim
  addMesh(g, new THREE.BoxGeometry(12.5, 0.12, 0.14), mats.b1TrimCharcoal, -13.0, FLOOR_Y + WALL_H + 0.38, -0.02);
  // Interior ceiling plane
  addMesh(g, new THREE.BoxGeometry(10.8, 0.04, 9.8), mats.ceilingWhite, -13.0, FLOOR_Y + WALL_H - 0.01, -6.0, false);
  // Porch cantilever canopy + cedar underside
  addMesh(g, new THREE.BoxGeometry(4.2, 0.16, 1.85), mats.b1RoofZinc, -13.0, FLOOR_Y + 2.75, -0.05);
  addMesh(g, new THREE.BoxGeometry(4.0, 0.04, 1.7), mats.b1Cedar, -13.0, FLOOR_Y + 2.66, -0.05, false);

  // Openable Doors (Front Door, Bedroom Door, Bathroom Door)
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b1-front',
      label: 'Front Door (12 Alder Ln)',
      buildingId: 'house1',
      hingeX: -13.6,
      hingeZ: -1.0,
      centerX: -13.0,
      centerZ: -1.0,
      width: 1.3,
      axis: 'x',
      closedAngle: 0,
      openAngle: Math.PI * 0.56,
      isExterior: true,
    },
    mats.walnutWood,
    mats.brushedSteel,
  );
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b1-bedroom-door',
      label: 'Bedroom Door',
      buildingId: 'house1',
      hingeX: -14.7,
      hingeZ: -7.0,
      centerX: -14.2,
      centerZ: -7.0,
      width: 1.08,
      axis: 'x',
      closedAngle: 0,
      openAngle: Math.PI * 0.54,
      isExterior: false,
    },
    mats.matteWhiteCabinet,
    mats.brushedSteel,
  );
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b1-bathroom-door',
      label: 'Bathroom Door',
      buildingId: 'house1',
      hingeX: -12.0,
      hingeZ: -7.0,
      centerX: -11.5,
      centerZ: -7.0,
      width: 1.08,
      axis: 'x',
      closedAngle: 0,
      openAngle: Math.PI * 0.54,
      isExterior: false,
    },
    mats.matteWhiteCabinet,
    mats.brushedSteel,
  );

  // Interior Ceiling Lights
  addCeilingLightDisc(g, mats, -15.6, -3.3);
  addCeilingLightDisc(g, mats, -10.3, -3.3);
  addCeilingLightDisc(g, mats, -13.0, -6.3);
  addCeilingLightDisc(g, mats, -15.6, -8.9);
  addCeilingLightDisc(g, mats, -10.2, -8.9);

  // --- FURNITURE: LIVING ROOM ---
  // Area rug (offset +0.02 above floor to avoid z-fighting)
  addMesh(g, new THREE.BoxGeometry(3.2, 0.014, 2.3), mats.rugSlate, -15.7, FLOOR_Y + 0.012, -3.3, false);
  // Media console against West wall
  placeFurniture(ctx, g, createMediaConsole(mats, mats.walnutWood), -18.0, -3.3, Math.PI / 2, 0.28, 0.92);
  // Charcoal modern sofa facing West (registered as live-swappable Environment GLB anchor)
  const b1SofaAnchor = new THREE.Group();
  const b1SofaFallback = createSofa(mats, mats.fabricCharcoal, mats.fabricOchre, mats.walnutWood, 2.15);
  b1SofaAnchor.add(b1SofaFallback);
  placeFurniture(ctx, g, b1SofaAnchor, -14.8, -3.3, -Math.PI / 2, 0.45, 1.05);
  ctx.envAnchors.push({
    slotId: 'furniture_sofa',
    anchorGroup: b1SofaAnchor,
    fallbackObject: b1SofaFallback,
  });
  // Walnut coffee table between sofa & TV
  placeFurniture(ctx, g, createCoffeeTable(mats, mats.walnutWood, mats.ironMetal, false), -16.25, -3.3, Math.PI / 2, 0.34, 0.56);
  // Floor lamp & potted plant in corners
  placeFurniture(ctx, g, createFloorLamp(mats, mats.ironMetal), -14.7, -4.8, 0, 0.22, 0.22);
  placeFurniture(ctx, g, createPottedPlant(mats, 1.05), -17.7, -1.7, 0, 0.25, 0.25);
  // Curated framed coastal gallery painting on north living room wall
  const b1Art = createWallArt(mats, mats.artCoastal, 1.22, 0.78);
  b1Art.position.set(-15.7, FLOOR_Y + 1.65, -5.49);
  g.add(b1Art);

  // Pleated linen window curtains framing Living Room & Bedroom windows
  const b1LivCurtain = createWindowCurtains(mats, 2.5, 2.38, mats.curtainLinen);
  b1LivCurtain.position.set(-15.9, FLOOR_Y + 1.35, -1.16);
  g.add(b1LivCurtain);
  const b1BedCurtain = createWindowCurtains(mats, 2.2, 2.15, mats.curtainLinen);
  b1BedCurtain.position.set(-15.6, FLOOR_Y + 1.4, -10.84);
  g.add(b1BedCurtain);

  // Interior baseboards along primary walls
  addBaseboard(g, mats, -18.38, -5.5, -13.8, -5.5);
  addBaseboard(g, mats, -12.2, -5.5, -7.62, -5.5);
  addBaseboard(g, mats, -18.38, -1.12, -18.38, -5.5);

  // --- FURNITURE: KITCHEN ---
  placeFurniture(ctx, g, createKitchenRun(mats, mats.matteSlateCabinet, mats.quartzCounter, 3.4), -8.02, -3.1, -Math.PI / 2, 0.36, 1.7);
  placeFurniture(ctx, g, createRefrigerator(mats, mats.brushedSteel), -8.15, -5.05, -Math.PI / 2, 0.42, 0.42);
  placeFurniture(ctx, g, createKitchenIsland(mats, mats.matteSlateCabinet, mats.quartzCounter, mats.leatherCognac), -10.55, -3.2, Math.PI / 2, 0.58, 0.96);

  // --- FURNITURE: BEDROOM ---
  addMesh(g, new THREE.BoxGeometry(2.8, 0.014, 2.2), mats.rugNeutral, -15.9, FLOOR_Y + 0.012, -9.2, false);
  const b1BedAnchor = new THREE.Group();
  const b1BedFallback = createBed(mats, mats.walnutWood, mats.fabricCharcoal, mats.fabricCream, 1.68);
  b1BedAnchor.add(b1BedFallback);
  placeFurniture(ctx, g, b1BedAnchor, -16.1, -9.55, 0, 0.88, 1.05);
  ctx.envAnchors.push({
    slotId: 'furniture_bed',
    anchorGroup: b1BedAnchor,
    fallbackObject: b1BedFallback,
  });
  placeFurniture(ctx, g, createNightstand(mats, mats.walnutWood, true), -17.35, -10.35, 0, 0.28, 0.24);
  placeFurniture(ctx, g, createNightstand(mats, mats.walnutWood, true), -14.85, -10.35, 0, 0.28, 0.24);
  placeFurniture(ctx, g, createWardrobe(mats, mats.walnutWood, 1.65), -13.25, -9.4, -Math.PI / 2, 0.32, 0.82);
  placeFurniture(ctx, g, createDeskSetup(mats, mats.walnutWood, mats.fabricCharcoal), -17.7, -7.8, Math.PI / 2, 0.42, 0.68);

  // --- FURNITURE: BATHROOM ---
  placeFurniture(ctx, g, createBathroomVanity(mats, mats.walnutWood, false), -9.6, -10.55, 0, 0.54, 0.3);
  placeFurniture(ctx, g, createToilet(mats), -11.55, -10.45, 0, 0.26, 0.38);
  placeFurniture(ctx, g, createWalkInShower(mats), -8.4, -8.25, -Math.PI / 2, 0.58, 0.58);

  // Single warm central PointLight for Building 1 (budget-friendly for mobile)
  const light = new THREE.PointLight(0xffdfb0, 0.6, 15, 1.5);
  light.position.set(-13.0, FLOOR_Y + 2.55, -5.2);
  g.add(light);
  return light;
}

// ============================================================================
// BUILDING 2 — 14 ALDER LANE (NEIGHBOR'S WARM STUCCO & BRONZE HOUSE)
// Footprint: X [7.5, 18.5], Z [-11.0, -1.0] + East Patio [18.5, 22.8]
// ============================================================================
function buildHouse2(ctx: BuildContext): THREE.PointLight {
  const { mats } = ctx;
  const g = new THREE.Group();
  g.name = 'Building2_NeighborsHouse';
  ctx.root.add(g);

  // Foundation slab, porch, and private East Garden Patio
  addMesh(g, new THREE.BoxGeometry(11.3, 0.18, 10.3), mats.curbConcrete, 13.0, 0.09, -6.0, false);
  addMesh(g, new THREE.BoxGeometry(4.8, 0.14, 2.0), mats.stonePaver, 13.0, 0.07, -0.05, false);
  addMesh(g, new THREE.BoxGeometry(2.6, 0.07, 0.45), mats.curbConcrete, 13.0, 0.035, 1.12, false);
  // Private East Patio deck
  addMesh(g, new THREE.BoxGeometry(4.5, 0.12, 6.2), mats.stonePaver, 20.75, 0.06, -2.6, false);

  // Timber Pergola over Neighbor's Garden Patio + architectural patio railing along North & East edge
  for (const pz of [-5.4, 0.2]) {
    addMesh(g, new THREE.BoxGeometry(0.14, 2.7, 0.14), mats.b2WarmTimber, 22.75, 1.45, pz);
    addMesh(g, new THREE.BoxGeometry(0.24, 0.14, 0.24), mats.curbConcrete, 22.75, 0.16, pz, false);
    addCollider(ctx, 22.62, 22.88, pz - 0.12, pz + 0.12, 'fence');
  }
  addMesh(g, new THREE.BoxGeometry(0.14, 0.18, 5.9), mats.b2WarmTimber, 22.75, 2.82, -2.6);
  for (let i = 0; i < 8; i++) {
    addMesh(g, new THREE.BoxGeometry(4.4, 0.1, 0.08), mats.b2WarmTimber, 20.65, 2.94, -5.2 + i * 0.74, false);
  }
  addDeckRailing(g, mats, 18.75, -5.55, 22.75, -5.55, 0.12, mats.b2WarmTimber);
  addDeckRailing(g, mats, 22.75, -5.55, 22.75, -1.35, 0.12, mats.b2WarmTimber);
  // Patio Lounge Seating
  placeFurniture(ctx, g, createPatioLoungeSet(mats), 20.7, -2.8, Math.PI, 1.15, 0.85, 0.12);
  placeFurniture(ctx, g, createPottedPlant(mats, 1.1), 22.1, -0.4, 0, 0.28, 0.28, 0.12);

  // Interior Floors (Light honey oak + warm terrazzo bathroom tile)
  addMesh(g, new THREE.BoxGeometry(10.8, 0.015, 5.4), mats.floorOakLight, 13.0, FLOOR_Y - 0.008, -3.8, false);
  addMesh(g, new THREE.BoxGeometry(6.0, 0.015, 4.4), mats.floorOakLight, 15.4, FLOOR_Y - 0.008, -8.7, false);
  addMesh(g, new THREE.BoxGeometry(4.8, 0.015, 4.4), mats.floorTerrazzo, 10.0, FLOOR_Y - 0.008, -8.7, false);

  // Exterior Walls (Warm Ivory Lime-Wash Stucco + Terracotta/Bronze framing)
  buildWallX(ctx, g, 7.5, 18.5, -1.0, WALL_T, mats.b2LimeStucco, mats.b2BronzeRoof, [
    { type: 'window', center: 10.1, width: 2.2, bottom: 0.55, height: 1.9 },
    { type: 'door', center: 13.0, width: 1.3 },
    { type: 'window', center: 15.9, width: 2.2, bottom: 0.75, height: 1.65 },
  ]);
  // Terracotta architectural surround accent & porch posts with stone footings
  addMesh(g, new THREE.BoxGeometry(0.16, 2.75, 0.16), mats.b2WarmTimber, 10.9, 1.5, 0.75);
  addMesh(g, new THREE.BoxGeometry(0.28, 0.16, 0.28), mats.curbConcrete, 10.9, 0.18, 0.75, false);
  addMesh(g, new THREE.BoxGeometry(0.16, 2.75, 0.16), mats.b2WarmTimber, 15.1, 1.5, 0.75);
  addMesh(g, new THREE.BoxGeometry(0.28, 0.16, 0.28), mats.curbConcrete, 15.1, 0.18, 0.75, false);
  addCollider(ctx, 10.78, 11.02, 0.63, 0.87, 'fence');
  addCollider(ctx, 14.98, 15.22, 0.63, 0.87, 'fence');
  addMesh(g, new THREE.BoxGeometry(4.8, 0.16, 2.0), mats.b2BronzeRoof, 13.0, 2.94, -0.05);
  addExteriorSconce(g, mats, 12.05, 1.95, -0.84);
  addExteriorSconce(g, mats, 13.95, 1.95, -0.84);
  addHouseNumberPlaque(g, mats.plaque14, 13.95, 1.62, -0.88, 0);
  addMesh(g, new THREE.BoxGeometry(11.34, 0.06, 10.34), mats.b2BronzeRoof, 13.0, 0.135, -6.0, false);
  addFoundationAoSkirt(g, mats, 7.5, 18.5, -11.0, -1.0);
  addArchitecturalGutters(g, mats, 7.5, 18.5, -11.0, -1.0, FLOOR_Y + WALL_H + 0.01, 12.24, -11.6, -0.4);

  // North Rear Wall (Z = -11.0)
  buildWallX(ctx, g, 7.5, 18.5, -11.0, WALL_T, mats.b2LimeStucco, mats.b2BronzeRoof, [
    { type: 'window', center: 10.0, width: 1.3, bottom: 1.25, height: 1.0 },
    { type: 'window', center: 15.5, width: 2.3, bottom: 0.65, height: 1.65 },
  ]);
  // West Side Wall (X = 7.5)
  buildWallZ(ctx, g, -11.0, -1.0, 7.5, WALL_T, mats.b2LimeStucco, mats.b2BronzeRoof, [
    { type: 'window', center: -3.4, width: 2.0, bottom: 0.6, height: 1.8 },
  ]);
  // East Side Wall (X = 18.5) — with Patio Door!
  buildWallZ(ctx, g, -11.0, -1.0, 18.5, WALL_T, mats.b2LimeStucco, mats.b2BronzeRoof, [
    { type: 'door', center: -3.3, width: 1.25 },
    { type: 'window', center: -8.9, width: 1.6, bottom: 0.75, height: 1.5 },
  ]);

  // Interior Partitions
  buildWallX(ctx, g, 7.6, 18.4, -5.6, PART_T, mats.b2WallInterior, mats.b2WarmTimber, [
    { type: 'door', center: 13.0, width: 1.55, height: 2.4 },
  ]);
  buildWallX(ctx, g, 7.6, 18.4, -7.0, PART_T, mats.b2WallInterior, mats.b2WarmTimber, [
    { type: 'door', center: 11.4, width: 1.08 },
    { type: 'door', center: 14.2, width: 1.08 },
  ]);
  buildWallZ(ctx, g, -10.9, -7.0, 12.4, PART_T, mats.b2WallInterior, mats.b2WarmTimber, []);

  // Hipped Standing-Seam Bronze Roof (distinct pitched architectural profile!)
  const roofPyr = new THREE.Mesh(new THREE.ConeGeometry(8.6, 2.15, 4), mats.b2BronzeRoof);
  roofPyr.position.set(13.0, FLOOR_Y + WALL_H + 1.05, -6.0);
  roofPyr.rotation.y = Math.PI / 4;
  roofPyr.scale.set(1.06, 1, 0.96);
  roofPyr.castShadow = true;
  roofPyr.receiveShadow = true;
  g.add(roofPyr);
  ctx.cameraOccluders.push(roofPyr);
  // Roof fascia trim + ceiling
  addMesh(g, new THREE.BoxGeometry(12.2, 0.22, 11.2), mats.b2TerracottaTrim, 13.0, FLOOR_Y + WALL_H + 0.05, -6.0);
  addMesh(g, new THREE.BoxGeometry(10.8, 0.04, 9.8), mats.ceilingWhite, 13.0, FLOOR_Y + WALL_H - 0.01, -6.0, false);

  // Openable Doors (Front Door, Patio Door, Bathroom Door, Bedroom Door)
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b2-front',
      label: 'Front Door (14 Alder Ln)',
      buildingId: 'house2',
      hingeX: 12.4,
      hingeZ: -1.0,
      centerX: 13.0,
      centerZ: -1.0,
      width: 1.3,
      axis: 'x',
      closedAngle: 0,
      openAngle: Math.PI * 0.56,
      isExterior: true,
    },
    mats.b2WarmTimber,
    mats.warmBrass,
  );
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b2-patio-door',
      label: 'Garden Patio Door',
      buildingId: 'house2',
      hingeX: 18.5,
      hingeZ: -3.9,
      centerX: 18.5,
      centerZ: -3.3,
      width: 1.25,
      axis: 'z',
      closedAngle: -Math.PI / 2,
      openAngle: -Math.PI * 0.02,
      isExterior: true,
    },
    mats.b2WarmTimber,
    mats.warmBrass,
  );
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b2-bathroom-door',
      label: 'Bathroom Door',
      buildingId: 'house2',
      hingeX: 10.9,
      hingeZ: -7.0,
      centerX: 11.4,
      centerZ: -7.0,
      width: 1.08,
      axis: 'x',
      closedAngle: 0,
      openAngle: Math.PI * 0.54,
      isExterior: false,
    },
    mats.b2WallInterior,
    mats.warmBrass,
  );
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b2-bedroom-door',
      label: 'Bedroom Door',
      buildingId: 'house2',
      hingeX: 13.7,
      hingeZ: -7.0,
      centerX: 14.2,
      centerZ: -7.0,
      width: 1.08,
      axis: 'x',
      closedAngle: 0,
      openAngle: Math.PI * 0.54,
      isExterior: false,
    },
    mats.b2WallInterior,
    mats.warmBrass,
  );

  // Ceiling Lights
  addCeilingLightDisc(g, mats, 10.3, -3.3);
  addCeilingLightDisc(g, mats, 15.6, -3.3);
  addCeilingLightDisc(g, mats, 13.0, -6.3);
  addCeilingLightDisc(g, mats, 10.0, -8.9);
  addCeilingLightDisc(g, mats, 15.4, -8.9);

  // --- FURNITURE: LIVING ROOM (Cream Boucle, Sage, Brass, Honey Oak) ---
  addMesh(g, new THREE.BoxGeometry(3.1, 0.014, 2.3), mats.rugWarm, 10.2, FLOOR_Y + 0.012, -3.3, false);
  placeFurniture(ctx, g, createSofa(mats, mats.fabricCream, mats.fabricDustyRose, mats.honeyOakWood, 2.1), 8.5, -3.3, Math.PI / 2, 0.45, 1.05);
  placeFurniture(ctx, g, createCoffeeTable(mats, mats.quartzCounter, mats.warmBrass, true), 10.2, -3.3, 0, 0.52, 0.52);
  placeFurniture(ctx, g, createArmchair(mats, mats.fabricDustyRose, mats.honeyOakWood), 11.4, -4.45, -0.65, 0.42, 0.42);
  placeFurniture(ctx, g, createFloorLamp(mats, mats.warmBrass), 8.3, -4.75, 0, 0.22, 0.22);
  placeFurniture(ctx, g, createPottedPlant(mats, 1.15), 8.2, -1.7, 0, 0.28, 0.28);
  const b2Art = createWallArt(mats, mats.artBotanical, 1.15, 0.82);
  b2Art.position.set(10.2, FLOOR_Y + 1.68, -5.49);
  g.add(b2Art);

  // Pleated warm linen curtains framing Living Room & Bedroom windows
  const b2LivCurtain = createWindowCurtains(mats, 2.2, 2.32, mats.curtainWarm);
  b2LivCurtain.position.set(10.1, FLOOR_Y + 1.38, -1.16);
  g.add(b2LivCurtain);
  const b2BedCurtain = createWindowCurtains(mats, 2.3, 2.2, mats.curtainWarm);
  b2BedCurtain.position.set(15.5, FLOOR_Y + 1.38, -10.84);
  g.add(b2BedCurtain);

  addBaseboard(g, mats, 7.62, -5.5, 12.2, -5.5);
  addBaseboard(g, mats, 13.8, -5.5, 18.38, -5.5);

  // --- FURNITURE: KITCHEN (Sage Shaker Cabinets + Butcher-Block + Breakfast Dining) ---
  placeFurniture(ctx, g, createKitchenRun(mats, mats.sageCabinet, mats.honeyOakWood, 3.3), 15.7, -5.18, 0, 1.65, 0.36);
  placeFurniture(ctx, g, createRefrigerator(mats, mats.fabricCream), 17.85, -5.1, 0, 0.42, 0.38);
  placeFurniture(ctx, g, createDiningSet(mats, mats.honeyOakWood, mats.fabricCream, 3), 15.7, -2.6, 0, 0.75, 0.72);

  // --- FURNITURE: BEDROOM (Ivory & Dusty Rose Linen + Honey Oak) ---
  addMesh(g, new THREE.BoxGeometry(2.8, 0.014, 2.2), mats.rugWarm, 15.8, FLOOR_Y + 0.012, -9.2, false);
  placeFurniture(ctx, g, createBed(mats, mats.honeyOakWood, mats.fabricCream, mats.fabricDustyRose, 1.68), 16.0, -9.55, 0, 0.88, 1.05);
  placeFurniture(ctx, g, createNightstand(mats, mats.honeyOakWood, true), 17.25, -10.35, 0, 0.28, 0.24);
  placeFurniture(ctx, g, createNightstand(mats, mats.honeyOakWood, true), 14.75, -10.35, 0, 0.28, 0.24);
  placeFurniture(ctx, g, createWardrobe(mats, mats.matteWhiteCabinet, 1.6), 12.88, -9.4, Math.PI / 2, 0.32, 0.8);
  placeFurniture(ctx, g, createDeskSetup(mats, mats.honeyOakWood, mats.fabricDustyRose), 17.7, -7.8, -Math.PI / 2, 0.42, 0.68);

  // --- FURNITURE: BATHROOM (Freestanding Oval Soaking Tub + Sage Vanity) ---
  placeFurniture(ctx, g, createSoakingTub(mats), 9.0, -9.8, 0, 0.85, 0.48);
  placeFurniture(ctx, g, createBathroomVanity(mats, mats.sageCabinet, false), 11.4, -10.55, 0, 0.54, 0.3);
  placeFurniture(ctx, g, createToilet(mats), 8.2, -7.9, Math.PI / 2, 0.38, 0.26);
  placeFurniture(ctx, g, createPottedPlant(mats, 0.8), 11.9, -8.0, 0, 0.22, 0.22);

  const light = new THREE.PointLight(0xffe4be, 0.68, 16, 1.5);
  light.position.set(13.0, FLOOR_Y + 2.58, -3.4);
  g.add(light);
  return light;
}

// ============================================================================
// BUILDING 3 — 15 ALDER LANE (SHARED RESIDENCE — TWO SEPARATE BEDROOMS + STORAGE)
// Footprint: X [-7.0, 7.0], Z [15.5, 25.5], facing North toward Road (Z = 15.5)
// ============================================================================
function buildHouse3(ctx: BuildContext): THREE.PointLight {
  const { mats } = ctx;
  const g = new THREE.Group();
  g.name = 'Building3_SharedResidence';
  ctx.root.add(g);

  // Foundation slab & Warm Oak Front Porch Deck (Z = 13.8 to 15.5)
  addMesh(g, new THREE.BoxGeometry(14.3, 0.18, 10.3), mats.curbConcrete, 0, 0.09, 20.5, false);
  addMesh(g, new THREE.BoxGeometry(9.0, 0.14, 1.9), mats.b3WarmOakDeck, -2.3, 0.07, 14.55, false);
  addMesh(g, new THREE.BoxGeometry(2.6, 0.07, 0.42), mats.curbConcrete, -1.2, 0.035, 13.42, false);
  // Outdoor bistro seating on West end of front deck
  placeFurniture(ctx, g, createOutdoorBistroSet(mats), -4.9, 14.55, 0, 0.9, 0.46, 0.14);
  placeFurniture(ctx, g, createPottedPlant(mats, 1.0), -6.4, 14.3, 0, 0.25, 0.25, 0.14);

  // Interior Floors (Walnut hardwood + limestone bathroom & storage tile)
  addMesh(g, new THREE.BoxGeometry(11.3, 0.015, 5.9), mats.floorWalnut, -1.2, FLOOR_Y - 0.008, 18.55, false);
  addMesh(g, new THREE.BoxGeometry(2.6, 0.015, 4.4), mats.floorLimestoneTile, 5.5, FLOOR_Y - 0.008, 17.8, false);
  addMesh(g, new THREE.BoxGeometry(4.8, 0.015, 4.0), mats.floorWalnut, -4.4, FLOOR_Y - 0.008, 23.4, false);
  addMesh(g, new THREE.BoxGeometry(4.0, 0.015, 4.0), mats.floorLimestoneTile, 0, FLOOR_Y - 0.008, 23.4, false);
  addMesh(g, new THREE.BoxGeometry(4.8, 0.015, 4.0), mats.floorWalnut, 4.4, FLOOR_Y - 0.008, 23.4, false);

  // Exterior Walls (Architectural Brick + Charcoal Cladding accents)
  // North Front Facade (Z = 15.5) facing Alder Lane Road
  buildWallX(ctx, g, -7.0, 7.0, 15.5, WALL_T, mats.b3Brick, mats.b3CharcoalCladding, [
    { type: 'window', center: -4.2, width: 2.5, bottom: 0.5, height: 1.95 },
    { type: 'door', center: -1.2, width: 1.3 },
    { type: 'window', center: 1.9, width: 2.1, bottom: 0.95, height: 1.4 },
    { type: 'window', center: 5.5, width: 1.1, bottom: 1.3, height: 0.9 },
  ]);
  // Porch awning + dark steel columns with hardware base footings + modern deck railing framing West bistro seating
  addMesh(g, new THREE.BoxGeometry(8.8, 0.16, 1.85), mats.b3CharcoalCladding, -2.3, 2.9, 14.6);
  for (const cx of [-6.4, -2.6, 1.8]) {
    addMesh(g, new THREE.BoxGeometry(0.11, 2.75, 0.11), mats.ironMetal, cx, 1.5, 13.78);
    addMesh(g, new THREE.BoxGeometry(0.22, 0.1, 0.22), mats.ironMetal, cx, 0.18, 13.78, false);
    addCollider(ctx, cx - 0.1, cx + 0.1, 13.68, 13.88, 'fence');
  }
  addDeckRailing(g, mats, -6.5, 13.72, -2.7, 13.72, 0.14, mats.b3WarmOakDeck);
  addDeckRailing(g, mats, -6.5, 13.72, -6.5, 15.38, 0.14, mats.b3WarmOakDeck);
  addExteriorSconce(g, mats, -2.15, 2.0, 15.32);
  addExteriorSconce(g, mats, -0.25, 2.0, 15.32);
  addHouseNumberPlaque(g, mats.plaque15, -0.25, 1.65, 15.37, Math.PI);
  addMesh(g, new THREE.BoxGeometry(14.34, 0.06, 10.34), mats.b3CharcoalCladding, 0, 0.135, 20.5, false);
  addFoundationAoSkirt(g, mats, -7.0, 7.0, 15.5, 25.5);
  addArchitecturalGutters(g, mats, -7.0, 7.0, 15.5, 25.5, FLOOR_Y + WALL_H - 0.04, 14.84, 14.9, 26.1);

  // South Rear Wall (Z = 25.5)
  buildWallX(ctx, g, -7.0, 7.0, 25.5, WALL_T, mats.b3Brick, mats.b3CharcoalCladding, [
    { type: 'window', center: -4.4, width: 2.0, bottom: 0.72, height: 1.55 },
    { type: 'window', center: 0.0, width: 1.2, bottom: 1.35, height: 0.9 },
    { type: 'window', center: 4.4, width: 2.0, bottom: 0.72, height: 1.55 },
  ]);
  // West Wall (X = -7.0)
  buildWallZ(ctx, g, 15.5, 25.5, -7.0, WALL_T, mats.b3Brick, mats.b3CharcoalCladding, [
    { type: 'window', center: 17.8, width: 1.8, bottom: 0.65, height: 1.75 },
    { type: 'window', center: 23.4, width: 1.5, bottom: 0.75, height: 1.5 },
  ]);
  // East Wall (X = 7.0)
  buildWallZ(ctx, g, 15.5, 25.5, 7.0, WALL_T, mats.b3Brick, mats.b3CharcoalCladding, [
    { type: 'window', center: 23.4, width: 1.5, bottom: 0.75, height: 1.5 },
  ]);

  // Interior Partitions
  // Storage Room Partition (X = 4.2, Z = 15.6..20.0)
  buildWallZ(ctx, g, 15.6, 20.0, 4.2, PART_T, mats.b3WallInterior, mats.b3CharcoalCladding, []);
  // North Hallway Partition (Z = 20.0) — wide archway to Living/Kitchen + Storage Room Door
  buildWallX(ctx, g, -6.9, 6.9, 20.0, PART_T, mats.b3WallInterior, mats.b3CharcoalCladding, [
    { type: 'door', center: -1.2, width: 1.6, height: 2.4 }, // Open gallery archway
    { type: 'door', center: 5.5, width: 1.05 }, // Storage room door
  ]);
  // South Hallway Partition (Z = 21.5) — doors to West Bedroom, Shared Bathroom, East Bedroom
  buildWallX(ctx, g, -6.9, 6.9, 21.5, PART_T, mats.b3WallInterior, mats.b3CharcoalCladding, [
    { type: 'door', center: -3.4, width: 1.08 },
    { type: 'door', center: 0.0, width: 1.08 },
    { type: 'door', center: 3.4, width: 1.08 },
  ]);
  // Dividers between West Bedroom, Shared Bathroom, East Bedroom
  buildWallZ(ctx, g, 21.5, 25.4, -2.0, PART_T, mats.b3BedroomAWall, mats.b3CharcoalCladding, []);
  buildWallZ(ctx, g, 21.5, 25.4, 2.0, PART_T, mats.b3BedroomBWall, mats.b3CharcoalCladding, []);

  // Architectural Pitched Slate Gable Roof (ExtrudeGeometry prism for crisp gable ends!)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-5.55, 0);
  gableShape.lineTo(0, 2.45);
  gableShape.lineTo(5.55, 0);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: 14.7,
    bevelEnabled: false,
  });
  const roofMesh = new THREE.Mesh(gableGeo, mats.b3SlateRoof);
  // Rotate so extrusion runs along X (-7.35 to +7.35) and ridge spans X
  roofMesh.rotation.y = Math.PI / 2;
  roofMesh.position.set(-7.35, FLOOR_Y + WALL_H, 20.5);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);
  ctx.cameraOccluders.push(roofMesh);
  // Roof fascia trim + brick chimney stack + flat ceiling inside
  addMesh(g, new THREE.BoxGeometry(14.8, 0.2, 11.2), mats.b3CharcoalCladding, 0, FLOOR_Y + WALL_H - 0.02, 20.5);
  addMesh(g, new THREE.BoxGeometry(0.92, 1.9, 0.92), mats.b3Brick, -4.6, FLOOR_Y + WALL_H + 1.95, 19.2);
  addMesh(g, new THREE.BoxGeometry(1.04, 0.12, 1.04), mats.b3CharcoalCladding, -4.6, FLOOR_Y + WALL_H + 2.94, 19.2, false);
  addMesh(g, new THREE.BoxGeometry(13.8, 0.04, 9.8), mats.ceilingWhite, 0, FLOOR_Y + WALL_H - 0.04, 20.5, false);

  // Openable Doors (Front, Storage, West Bedroom, Shared Bathroom, East Bedroom)
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b3-front',
      label: 'Front Door (15 Alder Ln)',
      buildingId: 'house3',
      hingeX: -1.8,
      hingeZ: 15.5,
      centerX: -1.2,
      centerZ: 15.5,
      width: 1.3,
      axis: 'x',
      closedAngle: 0,
      openAngle: -Math.PI * 0.56,
      isExterior: true,
    },
    mats.b3CharcoalCladding,
    mats.warmBrass,
  );
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b3-storage-door',
      label: 'Storage Room Door',
      buildingId: 'house3',
      hingeX: 5.0,
      hingeZ: 20.0,
      centerX: 5.5,
      centerZ: 20.0,
      width: 1.05,
      axis: 'x',
      closedAngle: 0,
      openAngle: Math.PI * 0.54,
      isExterior: false,
    },
    mats.matteWhiteCabinet,
    mats.ironMetal,
  );
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b3-bedA-door',
      label: 'West Bedroom Door',
      buildingId: 'house3',
      hingeX: -3.9,
      hingeZ: 21.5,
      centerX: -3.4,
      centerZ: 21.5,
      width: 1.08,
      axis: 'x',
      closedAngle: 0,
      openAngle: -Math.PI * 0.54,
      isExterior: false,
    },
    mats.matteWhiteCabinet,
    mats.ironMetal,
  );
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b3-bath-door',
      label: 'Shared Bathroom Door',
      buildingId: 'house3',
      hingeX: -0.5,
      hingeZ: 21.5,
      centerX: 0.0,
      centerZ: 21.5,
      width: 1.08,
      axis: 'x',
      closedAngle: 0,
      openAngle: -Math.PI * 0.54,
      isExterior: false,
    },
    mats.matteWhiteCabinet,
    mats.ironMetal,
  );
  addOpenableDoor(
    ctx,
    g,
    {
      id: 'b3-bedB-door',
      label: 'East Bedroom Door',
      buildingId: 'house3',
      hingeX: 2.9,
      hingeZ: 21.5,
      centerX: 3.4,
      centerZ: 21.5,
      width: 1.08,
      axis: 'x',
      closedAngle: 0,
      openAngle: -Math.PI * 0.54,
      isExterior: false,
    },
    mats.matteWhiteCabinet,
    mats.ironMetal,
  );

  // Ceiling Lights
  addCeilingLightDisc(g, mats, -3.8, 17.8);
  addCeilingLightDisc(g, mats, 1.8, 17.8);
  addCeilingLightDisc(g, mats, 5.5, 17.8);
  addCeilingLightDisc(g, mats, 0.0, 20.75);
  addCeilingLightDisc(g, mats, -4.4, 23.4);
  addCeilingLightDisc(g, mats, 0.0, 23.4);
  addCeilingLightDisc(g, mats, 4.4, 23.4);

  // --- FURNITURE: LIVING AREA (Deep Navy Velvet + Cognac Leather + Walnut) ---
  addMesh(g, new THREE.BoxGeometry(3.4, 0.014, 2.4), mats.rugNeutral, -4.2, FLOOR_Y + 0.012, 17.8, false);
  placeFurniture(ctx, g, createMediaConsole(mats, mats.walnutWood), -6.5, 17.8, Math.PI / 2, 0.28, 0.92);
  placeFurniture(ctx, g, createSofa(mats, mats.fabricNavy, mats.fabricOchre, mats.walnutWood, 2.2), -3.2, 17.8, -Math.PI / 2, 0.45, 1.05);
  placeFurniture(ctx, g, createCoffeeTable(mats, mats.walnutWood, mats.ironMetal, false), -4.75, 17.8, Math.PI / 2, 0.34, 0.56);
  placeFurniture(ctx, g, createArmchair(mats, mats.leatherCognac, mats.walnutWood), -4.5, 19.35, Math.PI, 0.42, 0.42);
  placeFurniture(ctx, g, createFloorLamp(mats, mats.warmBrass), -6.3, 19.35, 0, 0.22, 0.22);

  // Curated warm abstract gallery art & pleated curtains in Building 3
  const b3Art = createWallArt(mats, mats.artAbstractWarm, 1.2, 0.78);
  b3Art.position.set(-4.1, FLOOR_Y + 1.66, 19.89);
  b3Art.rotation.y = Math.PI;
  g.add(b3Art);

  const b3LivCurtain = createWindowCurtains(mats, 2.5, 2.34, mats.curtainLinen);
  b3LivCurtain.position.set(-4.2, FLOOR_Y + 1.38, 15.66);
  g.add(b3LivCurtain);
  const b3BedACurtain = createWindowCurtains(mats, 2.0, 2.15, mats.curtainWarm);
  b3BedACurtain.position.set(-4.4, FLOOR_Y + 1.4, 25.34);
  g.add(b3BedACurtain);
  const b3BedBCurtain = createWindowCurtains(mats, 2.0, 2.15, mats.curtainLinen);
  b3BedBCurtain.position.set(4.4, FLOOR_Y + 1.4, 25.34);
  g.add(b3BedBCurtain);

  addBaseboard(g, mats, -6.88, 19.9, -2.05, 19.9);
  addBaseboard(g, mats, -0.35, 19.9, 4.08, 19.9);

  // --- FURNITURE: KITCHEN & DINING ---
  placeFurniture(ctx, g, createKitchenRun(mats, mats.walnutWood, mats.quartzCounter, 3.2), 3.68, 17.5, -Math.PI / 2, 0.36, 1.6);
  placeFurniture(ctx, g, createRefrigerator(mats, mats.brushedSteel), 3.6, 19.45, -Math.PI / 2, 0.42, 0.42);
  placeFurniture(ctx, g, createDiningSet(mats, mats.walnutWood, mats.fabricNavy, 4), 1.2, 17.8, Math.PI / 2, 0.85, 0.85);

  // --- FURNITURE: STORAGE & UTILITY AREA ---
  placeFurniture(ctx, g, createStorageRack(mats), 6.42, 16.9, -Math.PI / 2, 0.3, 0.65);
  placeFurniture(ctx, g, createStorageRack(mats), 6.42, 18.6, -Math.PI / 2, 0.3, 0.65);
  placeFurniture(ctx, g, createWardrobe(mats, mats.matteWhiteCabinet, 1.15), 4.65, 16.6, Math.PI / 2, 0.32, 0.58);

  // --- FURNITURE: WEST BEDROOM (Ochre & Walnut Theme) ---
  addMesh(g, new THREE.BoxGeometry(2.5, 0.014, 2.1), mats.rugWarm, -4.6, FLOOR_Y + 0.012, 23.6, false);
  placeFurniture(ctx, g, createBed(mats, mats.walnutWood, mats.fabricOchre, mats.fabricCream, 1.55), -5.0, 24.05, Math.PI, 0.82, 1.05);
  placeFurniture(ctx, g, createNightstand(mats, mats.walnutWood, true), -6.2, 24.85, Math.PI, 0.28, 0.24);
  placeFurniture(ctx, g, createDeskSetup(mats, mats.walnutWood, mats.fabricOchre), -6.35, 22.4, Math.PI / 2, 0.42, 0.68);
  placeFurniture(ctx, g, createWardrobe(mats, mats.walnutWood, 1.35), -2.45, 23.8, -Math.PI / 2, 0.32, 0.68);

  // --- FURNITURE: SHARED BATHROOM (Double Vanity + Walk-in Shower + Toilet) ---
  placeFurniture(ctx, g, createBathroomVanity(mats, mats.walnutWood, true), 0.0, 25.05, Math.PI, 0.78, 0.3);
  placeFurniture(ctx, g, createWalkInShower(mats), -1.25, 22.85, Math.PI / 2, 0.58, 0.58);
  placeFurniture(ctx, g, createToilet(mats), 1.45, 22.8, -Math.PI / 2, 0.38, 0.26);

  // --- FURNITURE: EAST BEDROOM (Eucalyptus & Linen Theme) ---
  addMesh(g, new THREE.BoxGeometry(2.5, 0.014, 2.1), mats.rugNeutral, 4.6, FLOOR_Y + 0.012, 23.6, false);
  placeFurniture(ctx, g, createBed(mats, mats.honeyOakWood, mats.fabricEucalyptus, mats.fabricCream, 1.55), 5.0, 24.05, Math.PI, 0.82, 1.05);
  placeFurniture(ctx, g, createNightstand(mats, mats.honeyOakWood, true), 6.2, 24.85, Math.PI, 0.28, 0.24);
  placeFurniture(ctx, g, createWardrobe(mats, mats.matteWhiteCabinet, 1.35), 2.45, 23.8, Math.PI / 2, 0.32, 0.68);
  placeFurniture(ctx, g, createArmchair(mats, mats.fabricEucalyptus, mats.honeyOakWood), 6.1, 22.45, -2.2, 0.42, 0.42);
  placeFurniture(ctx, g, createPottedPlant(mats, 0.9), 2.6, 22.2, 0, 0.24, 0.24);

  const light = new THREE.PointLight(0xffe4bc, 0.72, 17, 1.5);
  light.position.set(0.4, FLOOR_Y + 2.58, 17.8);
  g.add(light);
  return light;
}

/**
 * Builds EXACTLY THREE residential buildings with complete exteriors,
 * openable doors, distinct interiors, colliders, and interior lighting.
 */
export function buildAllThreeBuildings(mats: WorldMaterialLibrary): BuiltBuildingsResult {
  const root = new THREE.Group();
  root.name = 'ThreeResidentialBuildings';

  const ctx: BuildContext = {
    root,
    colliders: [],
    doors: [],
    cameraOccluders: [],
    envAnchors: [],
    mats,
    colliderIdx: 0,
  };

  const light1 = buildHouse1(ctx);
  const light2 = buildHouse2(ctx);
  const light3 = buildHouse3(ctx);

  return {
    group: root,
    colliders: ctx.colliders,
    doors: ctx.doors,
    interiorLights: [light1, light2, light3],
    cameraOccluders: ctx.cameraOccluders,
    envAnchors: ctx.envAnchors,
  };
}
