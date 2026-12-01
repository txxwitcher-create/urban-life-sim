import * as THREE from 'three';
import type { WorldTextureSet } from './textures';

export interface WorldMaterialLibrary {
  // Ground & Outdoor
  grass: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  roadStripe: THREE.MeshStandardMaterial;
  sidewalkConcrete: THREE.MeshStandardMaterial;
  stonePaver: THREE.MeshStandardMaterial;
  curbConcrete: THREE.MeshStandardMaterial;
  darkSoil: THREE.MeshStandardMaterial;
  cedarFence: THREE.MeshStandardMaterial;
  ironMetal: THREE.MeshStandardMaterial;
  gutterMetal: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  warmBrass: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  foliageBase: THREE.MeshStandardMaterial;
  hedgeLeaf: THREE.MeshStandardMaterial;
  flowerLavender: THREE.MeshStandardMaterial;
  flowerRose: THREE.MeshStandardMaterial;
  flowerMarigold: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  groundAoSkirt: THREE.MeshBasicMaterial;

  // Architectural Exteriors (3 Distinct Building Identities)
  b1Plaster: THREE.MeshStandardMaterial;
  b1Cedar: THREE.MeshStandardMaterial;
  b1RoofZinc: THREE.MeshStandardMaterial;
  b1TrimCharcoal: THREE.MeshStandardMaterial;

  b2LimeStucco: THREE.MeshStandardMaterial;
  b2TerracottaTrim: THREE.MeshStandardMaterial;
  b2BronzeRoof: THREE.MeshStandardMaterial;
  b2WarmTimber: THREE.MeshStandardMaterial;

  b3Brick: THREE.MeshStandardMaterial;
  b3CharcoalCladding: THREE.MeshStandardMaterial;
  b3SlateRoof: THREE.MeshStandardMaterial;
  b3WarmOakDeck: THREE.MeshStandardMaterial;

  plaque12: THREE.MeshStandardMaterial;
  plaque14: THREE.MeshStandardMaterial;
  plaque15: THREE.MeshStandardMaterial;

  // Glass & Emissive Lighting
  windowGlass: THREE.MeshPhysicalMaterial;
  showerGlass: THREE.MeshPhysicalMaterial;
  mirrorGlass: THREE.MeshStandardMaterial;
  interiorLampGlow: THREE.MeshStandardMaterial;
  exteriorLampGlow: THREE.MeshStandardMaterial;
  streetLampGlow: THREE.MeshStandardMaterial;

  // Interior Surfaces (Varied Palettes per House)
  floorOak: THREE.MeshPhysicalMaterial;
  floorOakLight: THREE.MeshPhysicalMaterial;
  floorWalnut: THREE.MeshPhysicalMaterial;
  floorLimestoneTile: THREE.MeshPhysicalMaterial;
  floorTerrazzo: THREE.MeshPhysicalMaterial;

  b1WallInterior: THREE.MeshStandardMaterial;
  b1AccentWall: THREE.MeshStandardMaterial;
  b2WallInterior: THREE.MeshStandardMaterial;
  b2AccentWall: THREE.MeshStandardMaterial;
  b3WallInterior: THREE.MeshStandardMaterial;
  b3BedroomAWall: THREE.MeshStandardMaterial;
  b3BedroomBWall: THREE.MeshStandardMaterial;
  ceilingWhite: THREE.MeshStandardMaterial;
  baseboardTrim: THREE.MeshStandardMaterial;

  // Furniture, Curtains & Curated Artwork
  walnutWood: THREE.MeshStandardMaterial;
  honeyOakWood: THREE.MeshStandardMaterial;
  matteWhiteCabinet: THREE.MeshStandardMaterial;
  matteSlateCabinet: THREE.MeshStandardMaterial;
  sageCabinet: THREE.MeshStandardMaterial;
  quartzCounter: THREE.MeshPhysicalMaterial;
  porcelain: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshStandardMaterial;

  fabricCharcoal: THREE.MeshPhysicalMaterial;
  fabricCream: THREE.MeshPhysicalMaterial;
  fabricNavy: THREE.MeshPhysicalMaterial;
  fabricDustyRose: THREE.MeshPhysicalMaterial;
  fabricOchre: THREE.MeshPhysicalMaterial;
  fabricEucalyptus: THREE.MeshPhysicalMaterial;
  leatherCognac: THREE.MeshPhysicalMaterial;
  curtainLinen: THREE.MeshPhysicalMaterial;
  curtainWarm: THREE.MeshPhysicalMaterial;
  rugNeutral: THREE.MeshStandardMaterial;
  rugWarm: THREE.MeshStandardMaterial;
  rugSlate: THREE.MeshStandardMaterial;
  screenBlack: THREE.MeshStandardMaterial;

  artCoastal: THREE.MeshStandardMaterial;
  artBotanical: THREE.MeshStandardMaterial;
  artAbstractWarm: THREE.MeshStandardMaterial;

  // Vehicles
  carPaintGraphite: THREE.MeshPhysicalMaterial;
  carPaintPearl: THREE.MeshPhysicalMaterial;
  carPaintNavy: THREE.MeshPhysicalMaterial;
  carGlass: THREE.MeshPhysicalMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  alloyWheel: THREE.MeshStandardMaterial;
  headlightGlass: THREE.MeshStandardMaterial;
  taillightRed: THREE.MeshStandardMaterial;
  licensePlate: THREE.MeshStandardMaterial;

  dispose: () => void;
}

export function createWorldMaterials(
  textures: WorldTextureSet,
  isSoftwareGl: boolean,
): WorldMaterialLibrary {
  const all: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    all.push(m);
    return m;
  };

  // Helper for physically calibrated woven upholstery fabrics with soft sheen
  const makeFabric = (hex: number, roughness = 0.9): THREE.MeshPhysicalMaterial =>
    reg(
      new THREE.MeshPhysicalMaterial({
        color: hex,
        normalMap: textures.fabricNormal,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughness,
        metalness: 0.0,
        sheen: isSoftwareGl ? 0.16 : 0.42,
        sheenRoughness: 0.82,
        sheenColor: new THREE.Color(hex).lerp(new THREE.Color(0xf7f2e8), 0.35),
      }),
    );

  // Outdoor ground & landscape
  const grass = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.grassAlbedo,
      normalMap: textures.grassNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const asphalt = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.asphaltAlbedo,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.94,
      metalness: 0.04,
    }),
  );

  const roadStripe = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd8d3c6,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );

  const sidewalkConcrete = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.concreteAlbedo,
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: textures.concreteRoughness,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const stonePaver = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.stonePavers,
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: textures.concreteRoughness,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  const curbConcrete = reg(
    new THREE.MeshStandardMaterial({
      color: 0xbab8b1,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: textures.plasterRoughness,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const darkSoil = reg(
    new THREE.MeshStandardMaterial({
      color: 0x3a2e23,
      normalMap: textures.grassNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.96,
      metalness: 0.0,
    }),
  );

  const cedarFence = reg(
    new THREE.MeshStandardMaterial({
      color: 0x9b714c,
      normalMap: textures.woodGrainNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.76,
      metalness: 0.0,
    }),
  );

  const ironMetal = reg(
    new THREE.MeshStandardMaterial({
      color: 0x262a2f,
      roughness: 0.4,
      metalness: 0.8,
    }),
  );

  const gutterMetal = reg(
    new THREE.MeshStandardMaterial({
      color: 0x2d3238,
      roughness: 0.36,
      metalness: 0.72,
    }),
  );

  const brushedSteel = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc9cdd2,
      roughness: 0.26,
      metalness: 0.88,
    }),
  );

  const warmBrass = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc9a462,
      roughness: 0.24,
      metalness: 0.88,
    }),
  );

  const bark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4b3b2f,
      normalMap: textures.woodGrainNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const foliageBase = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff, // Tinted per instance with setColorAt
      map: textures.foliageAlbedo,
      normalMap: textures.foliageNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const hedgeLeaf = reg(
    new THREE.MeshStandardMaterial({
      color: 0x587a45,
      map: textures.foliageAlbedo,
      normalMap: textures.foliageNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const flowerLavender = reg(
    new THREE.MeshStandardMaterial({
      color: 0x8976b0,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const flowerRose = reg(
    new THREE.MeshStandardMaterial({
      color: 0xcf7b78,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );

  const flowerMarigold = reg(
    new THREE.MeshStandardMaterial({
      color: 0xdba54b,
      roughness: 0.8,
      metalness: 0.0,
    }),
  );

  const contactShadow = reg(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const groundAoSkirt = reg(
    new THREE.MeshBasicMaterial({
      map: textures.groundAoSkirt,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  // Building 1 — Modern Off-White Plaster + Warm Cedar + Dark Zinc
  const b1Plaster = reg(
    new THREE.MeshStandardMaterial({
      color: 0xeae6de,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughnessMap: textures.plasterRoughness,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const b1Cedar = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.cedarSiding,
      normalMap: textures.cedarNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.7,
      metalness: 0.0,
    }),
  );

  const b1RoofZinc = reg(
    new THREE.MeshStandardMaterial({
      color: 0x2c3036,
      roughness: 0.42,
      metalness: 0.62,
    }),
  );

  const b1TrimCharcoal = reg(
    new THREE.MeshStandardMaterial({
      color: 0x23272c,
      roughness: 0.34,
      metalness: 0.68,
    }),
  );

  // Building 2 — Warm Ivory Lime-Wash Stucco + Honey Timber + Standing-Seam Bronze Roof
  const b2LimeStucco = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe6dbc9,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughnessMap: textures.plasterRoughness,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const b2TerracottaTrim = reg(
    new THREE.MeshStandardMaterial({
      color: 0x9b664f,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.72,
      metalness: 0.06,
    }),
  );

  const b2BronzeRoof = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5c4b3f,
      roughness: 0.4,
      metalness: 0.58,
    }),
  );

  const b2WarmTimber = reg(
    new THREE.MeshStandardMaterial({
      color: 0xb08456,
      normalMap: textures.woodGrainNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.64,
      metalness: 0.0,
    }),
  );

  // Building 3 — Architectural Brick + Charcoal Cladding + Slate Gable Roof
  const b3Brick = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.architecturalBrick,
      normalMap: textures.brickNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: textures.brickRoughness,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const b3CharcoalCladding = reg(
    new THREE.MeshStandardMaterial({
      color: 0x353b42,
      normalMap: textures.woodGrainNormal,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughness: 0.64,
      metalness: 0.16,
    }),
  );

  const b3SlateRoof = reg(
    new THREE.MeshStandardMaterial({
      color: 0x393f47,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.6,
      metalness: 0.25,
    }),
  );

  const b3WarmOakDeck = reg(
    new THREE.MeshStandardMaterial({
      color: 0x8d6949,
      normalMap: textures.woodGrainNormal,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughness: 0.74,
      metalness: 0.0,
    }),
  );

  const plaque12 = reg(
    new THREE.MeshStandardMaterial({
      map: textures.plaque12,
      roughness: 0.32,
      metalness: 0.35,
    }),
  );
  const plaque14 = reg(
    new THREE.MeshStandardMaterial({
      map: textures.plaque14,
      roughness: 0.32,
      metalness: 0.35,
    }),
  );
  const plaque15 = reg(
    new THREE.MeshStandardMaterial({
      map: textures.plaque15,
      roughness: 0.32,
      metalness: 0.35,
    }),
  );

  // Glass & Emissives
  const windowGlass = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9e9f4,
      roughness: 0.05,
      metalness: 0.14,
      clearcoat: isSoftwareGl ? 0.45 : 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 0.96,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 0.28,
      depthWrite: false,
      envMapIntensity: 1.75,
    }),
  );

  const showerGlass = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2f0f4,
      roughness: 0.12,
      metalness: 0.06,
      clearcoat: isSoftwareGl ? 0.3 : 0.75,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );

  const mirrorGlass = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe6ecef,
      roughness: 0.04,
      metalness: 0.96,
      envMapIntensity: 1.75,
    }),
  );

  const interiorLampGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfff5e4,
      emissive: 0xffc87a,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    }),
  );

  const exteriorLampGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfff2dc,
      emissive: 0xffba63,
      emissiveIntensity: 0.1,
      roughness: 0.3,
    }),
  );

  const streetLampGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfff4df,
      emissive: 0xffc36d,
      emissiveIntensity: 0.0,
      roughness: 0.25,
    }),
  );

  // Interior Floors & Walls — satin sealed hardwood & stone finishes with normal + roughness maps
  const floorOak = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.hardwoodOak,
      normalMap: textures.woodGrainNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: textures.hardwoodRoughness,
      roughness: 0.88,
      metalness: 0.02,
      clearcoat: isSoftwareGl ? 0.14 : 0.3,
      clearcoatRoughness: 0.4,
    }),
  );

  const floorOakLight = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4eadc,
      map: textures.hardwoodOak,
      normalMap: textures.woodGrainNormal,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughnessMap: textures.hardwoodRoughness,
      roughness: 0.9,
      metalness: 0.02,
      clearcoat: isSoftwareGl ? 0.12 : 0.26,
      clearcoatRoughness: 0.44,
    }),
  );

  const floorWalnut = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xb99d83,
      map: textures.hardwoodOak,
      normalMap: textures.woodGrainNormal,
      normalScale: new THREE.Vector2(0.34, 0.34),
      roughnessMap: textures.hardwoodRoughness,
      roughness: 0.82,
      metalness: 0.04,
      clearcoat: isSoftwareGl ? 0.16 : 0.34,
      clearcoatRoughness: 0.36,
    }),
  );

  const floorLimestoneTile = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.tileFloor,
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.44,
      metalness: 0.04,
      clearcoat: isSoftwareGl ? 0.12 : 0.28,
      clearcoatRoughness: 0.34,
    }),
  );

  const floorTerrazzo = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.terrazzoFloor,
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: isSoftwareGl ? 0.14 : 0.36,
      clearcoatRoughness: 0.28,
    }),
  );

  const b1WallInterior = reg(
    new THREE.MeshStandardMaterial({
      color: 0xeae8e3,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const b1AccentWall = reg(
    new THREE.MeshStandardMaterial({
      color: 0x434a52,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const b2WallInterior = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf2ece1,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const b2AccentWall = reg(
    new THREE.MeshStandardMaterial({
      color: 0x9baa96,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const b3WallInterior = reg(
    new THREE.MeshStandardMaterial({
      color: 0xede8df,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const b3BedroomAWall = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd9c2a6,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.2, 0.2),
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const b3BedroomBWall = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc5d0c9,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.2, 0.2),
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const ceilingWhite = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf4f2ee,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const baseboardTrim = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf0ede6,
      roughness: 0.44,
      metalness: 0.02,
    }),
  );

  // Furniture Materials
  const walnutWood = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5c3f2b,
      normalMap: textures.woodGrainNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.48,
      metalness: 0.02,
    }),
  );

  const honeyOakWood = reg(
    new THREE.MeshStandardMaterial({
      color: 0xb88f60,
      normalMap: textures.woodGrainNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.52,
      metalness: 0.0,
    }),
  );

  const matteWhiteCabinet = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf1efe9,
      roughness: 0.4,
      metalness: 0.04,
    }),
  );

  const matteSlateCabinet = reg(
    new THREE.MeshStandardMaterial({
      color: 0x3b4149,
      roughness: 0.44,
      metalness: 0.06,
    }),
  );

  const sageCabinet = reg(
    new THREE.MeshStandardMaterial({
      color: 0x7c8f7a,
      roughness: 0.5,
      metalness: 0.02,
    }),
  );

  const quartzCounter = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.quartzAlbedo,
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: isSoftwareGl ? 0.25 : 0.65,
      clearcoatRoughness: 0.12,
    }),
  );

  const porcelain = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xf6f6f4,
      roughness: 0.14,
      metalness: 0.04,
      clearcoat: isSoftwareGl ? 0.3 : 0.72,
      clearcoatRoughness: 0.1,
    }),
  );

  const chrome = reg(
    new THREE.MeshStandardMaterial({
      color: 0xdce0e4,
      roughness: 0.12,
      metalness: 0.94,
    }),
  );

  const fabricCharcoal = makeFabric(0x3a3e44, 0.9);
  const fabricCream = makeFabric(0xe9e2d5, 0.92);
  const fabricNavy = makeFabric(0x2c3c52, 0.88);
  const fabricDustyRose = makeFabric(0xc59a92, 0.9);
  const fabricOchre = makeFabric(0xb8864c, 0.88);
  const fabricEucalyptus = makeFabric(0x7f9789, 0.88);

  const leatherCognac = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x8b4f2b,
      normalMap: textures.plasterNormal,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: isSoftwareGl ? 0.12 : 0.28,
      clearcoatRoughness: 0.38,
    }),
  );

  const curtainLinen = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xefeae0,
      normalMap: textures.fabricNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.92,
      metalness: 0.0,
      sheen: isSoftwareGl ? 0.12 : 0.32,
      sheenRoughness: 0.85,
      side: THREE.DoubleSide,
    }),
  );

  const curtainWarm = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xe3d6c4,
      normalMap: textures.fabricNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.92,
      metalness: 0.0,
      sheen: isSoftwareGl ? 0.12 : 0.32,
      sheenRoughness: 0.85,
      side: THREE.DoubleSide,
    }),
  );

  const rugNeutral = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd9d3c8,
      map: textures.rugWeave,
      normalMap: textures.fabricNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const rugWarm = reg(
    new THREE.MeshStandardMaterial({
      color: 0xcab8a2,
      map: textures.rugWeave,
      normalMap: textures.fabricNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const rugSlate = reg(
    new THREE.MeshStandardMaterial({
      color: 0x676f78,
      map: textures.rugWeave,
      normalMap: textures.fabricNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const screenBlack = reg(
    new THREE.MeshStandardMaterial({
      color: 0x111316,
      roughness: 0.14,
      metalness: 0.25,
    }),
  );

  const artCoastal = reg(
    new THREE.MeshStandardMaterial({
      map: textures.artCoastal,
      roughness: 0.68,
      metalness: 0.0,
    }),
  );
  const artBotanical = reg(
    new THREE.MeshStandardMaterial({
      map: textures.artBotanical,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );
  const artAbstractWarm = reg(
    new THREE.MeshStandardMaterial({
      map: textures.artAbstractWarm,
      roughness: 0.66,
      metalness: 0.0,
    }),
  );

  // Vehicles
  const carPaintGraphite = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x2f353d,
      roughness: 0.22,
      metalness: 0.74,
      clearcoat: isSoftwareGl ? 0.5 : 1.0,
      clearcoatRoughness: 0.08,
    }),
  );

  const carPaintPearl = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8dce0,
      roughness: 0.2,
      metalness: 0.56,
      clearcoat: isSoftwareGl ? 0.5 : 1.0,
      clearcoatRoughness: 0.07,
    }),
  );

  const carPaintNavy = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x22324a,
      roughness: 0.23,
      metalness: 0.7,
      clearcoat: isSoftwareGl ? 0.5 : 1.0,
      clearcoatRoughness: 0.09,
    }),
  );

  const carGlass = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x1a222b,
      roughness: 0.06,
      metalness: 0.18,
      clearcoat: 1.0,
      envMapIntensity: 1.5,
    }),
  );

  const tireRubber = reg(
    new THREE.MeshStandardMaterial({
      color: 0x1c1e21,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const alloyWheel = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc4c9cf,
      roughness: 0.2,
      metalness: 0.9,
    }),
  );

  const headlightGlass = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      emissive: 0xfff0d4,
      emissiveIntensity: 0.1,
      roughness: 0.1,
      metalness: 0.22,
    }),
  );

  const taillightRed = reg(
    new THREE.MeshStandardMaterial({
      color: 0x8f1e1e,
      emissive: 0xaa1a1a,
      emissiveIntensity: 0.14,
      roughness: 0.18,
      metalness: 0.15,
    }),
  );

  const licensePlate = reg(
    new THREE.MeshStandardMaterial({
      color: 0xedece6,
      roughness: 0.45,
      metalness: 0.12,
    }),
  );

  return {
    grass,
    asphalt,
    roadStripe,
    sidewalkConcrete,
    stonePaver,
    curbConcrete,
    darkSoil,
    cedarFence,
    ironMetal,
    gutterMetal,
    brushedSteel,
    warmBrass,
    bark,
    foliageBase,
    hedgeLeaf,
    flowerLavender,
    flowerRose,
    flowerMarigold,
    contactShadow,
    groundAoSkirt,
    b1Plaster,
    b1Cedar,
    b1RoofZinc,
    b1TrimCharcoal,
    b2LimeStucco,
    b2TerracottaTrim,
    b2BronzeRoof,
    b2WarmTimber,
    b3Brick,
    b3CharcoalCladding,
    b3SlateRoof,
    b3WarmOakDeck,
    plaque12,
    plaque14,
    plaque15,
    windowGlass,
    showerGlass,
    mirrorGlass,
    interiorLampGlow,
    exteriorLampGlow,
    streetLampGlow,
    floorOak,
    floorOakLight,
    floorWalnut,
    floorLimestoneTile,
    floorTerrazzo,
    b1WallInterior,
    b1AccentWall,
    b2WallInterior,
    b2AccentWall,
    b3WallInterior,
    b3BedroomAWall,
    b3BedroomBWall,
    ceilingWhite,
    baseboardTrim,
    walnutWood,
    honeyOakWood,
    matteWhiteCabinet,
    matteSlateCabinet,
    sageCabinet,
    quartzCounter,
    porcelain,
    chrome,
    fabricCharcoal,
    fabricCream,
    fabricNavy,
    fabricDustyRose,
    fabricOchre,
    fabricEucalyptus,
    leatherCognac,
    curtainLinen,
    curtainWarm,
    rugNeutral,
    rugWarm,
    rugSlate,
    screenBlack,
    artCoastal,
    artBotanical,
    artAbstractWarm,
    carPaintGraphite,
    carPaintPearl,
    carPaintNavy,
    carGlass,
    tireRubber,
    alloyWheel,
    headlightGlass,
    taillightRed,
    licensePlate,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}
