import * as THREE from 'three';
import type {
  CharacterGestureId,
  CharacterLodTier,
  CharacterOutfitSpec,
  CharacterPosture,
  CharacterProfile,
  FacialExpressionId,
  SkeletalPose,
} from './types';
import { getCharacterOutfit } from './characterRegistry';
import {
  createCharacterAnimationState,
  stepCharacterAnimation,
  type CharacterAnimationState,
} from './animationController';
import {
  createCharacterTextures,
  pickFabricAlbedo,
  pickFabricBump,
  type CharacterTextureBundle,
  type SharedFabricTextures,
} from './characterTextures';
import {
  createAnatomicalPelvisGeometry,
  createAnatomicalTorsoGeometry,
  createHairAssembly,
  createSculptedEarGeometry,
  createSculptedEyebrowGeometry,
  createSculptedHand,
  createSculptedHeadGeometry,
  createSculptedLimbGeometry,
  createSculptedLipGeometry,
  createSculptedShoe,
} from './sculptedGeometry';
import { GltfCharacterAdapter } from './GltfCharacterAdapter';
import type { LoadedGltfCharacterAsset } from '../assets/assetPipeline';

const _worldPos = new THREE.Vector3();
const _localTarget = new THREE.Vector3();

/**
 * Modular, animation-ready realistic 3D character rig with locked identity,
 * full anatomical hierarchy, facial rig (eyes, eyelids, brows, lips/jaw),
 * mobile distance LOD, and swappable outfit architecture.
 */
export class CharacterRig {
  public readonly profile: CharacterProfile;
  public readonly root: THREE.Group;

  private currentOutfitId: string;
  private animState: CharacterAnimationState;

  // Commanded high-level animation inputs (ready for Step 3 AI/Player/Dialogue)
  private posture: CharacterPosture = 'standing';
  private expression: FacialExpressionId;
  private gesture: CharacterGestureId = 'none';
  private isTalking = false;
  private talkingEnergy = 0;
  private lookAtWorldTarget: THREE.Vector3 | null = null;
  private pendingDistanceDelta = 0;
  private pendingSpeedRatio = 0;
  private pendingTurnRate = 0;

  // Skeletal hierarchy bones
  private pelvisBone: THREE.Group;
  private spineBone: THREE.Group;
  private chestBreathGroup: THREE.Group;
  private neckBone: THREE.Group;
  private headBone: THREE.Group;
  private hairSwayGroup: THREE.Group;

  private leftShoulderBone: THREE.Group;
  private leftElbowBone: THREE.Group;
  private leftWristBone: THREE.Group;
  private rightShoulderBone: THREE.Group;
  private rightElbowBone: THREE.Group;
  private rightWristBone: THREE.Group;

  private leftHipBone: THREE.Group;
  private leftKneeBone: THREE.Group;
  private leftAnkleBone: THREE.Group;
  private rightHipBone: THREE.Group;
  private rightKneeBone: THREE.Group;
  private rightAnkleBone: THREE.Group;

  // Facial rig bones & sub-meshes (culled at far LOD for Android performance)
  private facialDetailGroup: THREE.Group;
  private leftEyeBone: THREE.Group;
  private rightEyeBone: THREE.Group;
  private leftUpperEyelid: THREE.Mesh;
  private rightUpperEyelid: THREE.Mesh;
  private leftBrowBone: THREE.Group;
  private rightBrowBone: THREE.Group;
  private upperLipGroup: THREE.Group;
  private jawLipGroup: THREE.Group;
  private mouthInteriorMesh: THREE.Mesh;
  private cheekBlushMat: THREE.MeshStandardMaterial;
  private phonePropGroup: THREE.Group | null = null;
  private browBaseY = 0.028;
  private lastFootContactEvent: 'left' | 'right' | null = null;

  // Outfit material handles for live modular outfit swapping without rebuilding character
  private topMat: THREE.MeshPhysicalMaterial;
  private topAccentMat: THREE.MeshPhysicalMaterial;
  private bottomMat: THREE.MeshPhysicalMaterial;
  private shoeUpperMat: THREE.MeshStandardMaterial;
  private shoeSoleMat: THREE.MeshStandardMaterial;
  private apronMat: THREE.MeshPhysicalMaterial;
  private beltMat: THREE.MeshStandardMaterial;
  private apronMeshGroup: THREE.Group | null = null;
  private beltMeshGroup: THREE.Group | null = null;
  private pendantMeshGroup: THREE.Group | null = null;
  private sharedFabrics: SharedFabricTextures;

  // Mobile LOD tracking
  private lodTier: CharacterLodTier = 'high';
  private lodFrameCounter = 0;
  private hipBaseY = 0.9;

  // Optional live imported GLB/glTF character adapter (replaces procedural fallback seamlessly)
  private gltfAdapter: GltfCharacterAdapter | null = null;

  // Owned GPU resources for clean disposal
  private textures: CharacterTextureBundle;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(
    profile: CharacterProfile,
    renderer: THREE.WebGLRenderer,
    sharedFabrics: SharedFabricTextures,
    contactShadowMat: THREE.Material,
    isSoftwareGl: boolean,
  ) {
    this.profile = profile;
    this.sharedFabrics = sharedFabrics;
    this.currentOutfitId = profile.defaultOutfitId;
    this.expression = profile.personality.defaultExpression;

    const seed = profile.id.split('').reduce((acc, c) => acc * 41 + c.charCodeAt(0), 73);
    this.animState = createCharacterAnimationState(seed, this.expression);

    this.root = new THREE.Group();
    this.root.name = `Character_${profile.id}_${profile.shortName}`;

    // 1. Procedural PBR Character Textures (locked per identity)
    this.textures = createCharacterTextures(profile, renderer);
    const outfit = getCharacterOutfit(profile, this.currentOutfitId);

    // 2. Physically-Calibrated Character Materials (subsurface-feel skin sheen + T-zone roughness,
    //    wet cornea clearcoat, dimensional hair sheen, and realistic woven fabrics with cloth sheen)
    const skinSheenTint = new THREE.Color(profile.face.skinWarmthHex).lerp(
      new THREE.Color(0xffd7c2),
      0.35,
    );
    const faceSkinMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.faceAlbedo,
      roughnessMap: this.textures.faceRoughness,
      bumpMap: this.textures.skinBump,
      bumpScale: 0.0018,
      roughness: 0.88, // Multiplied by faceRoughness map (~0.38 T-zone, ~0.58 cheeks)
      metalness: 0.0,
      sheen: isSoftwareGl ? 0.14 : 0.28,
      sheenRoughness: 0.72,
      sheenColor: skinSheenTint,
    });
    const bodySkinMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(profile.face.skinBaseHex),
      bumpMap: this.textures.skinBump,
      bumpScale: 0.0015,
      roughness: 0.56,
      metalness: 0.0,
      sheen: isSoftwareGl ? 0.12 : 0.22,
      sheenRoughness: 0.76,
      sheenColor: skinSheenTint,
    });
    const lipMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(profile.face.lipHex),
      roughness: 0.42,
      metalness: 0.0,
      clearcoat: isSoftwareGl ? 0.18 : 0.34,
      clearcoatRoughness: 0.36,
    });
    const mouthCavityMat = new THREE.MeshStandardMaterial({
      color: 0x241012,
      roughness: 0.92,
      metalness: 0.0,
    });
    const eyeMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.eyeMap,
      roughness: 0.05,
      metalness: 0.0,
      clearcoat: isSoftwareGl ? 0.55 : 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.96,
    });
    const browMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(profile.face.eyebrowHex),
      roughness: 0.82,
      metalness: 0.0,
    });
    const lashMat = new THREE.MeshStandardMaterial({
      color: profile.hair.style === 'female_blonde_layered_lob' ? 0x3b2f24 : 0x151211,
      roughness: 0.78,
      metalness: 0.0,
    });
    const hairSheenTint = new THREE.Color(profile.hair.highlightHex).lerp(
      new THREE.Color(0xfff5e8),
      0.22,
    );
    const hairMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.hairAlbedo,
      bumpMap: this.textures.hairBump,
      bumpScale: 0.0048,
      roughness: Math.max(0.36, profile.hair.roughness - 0.05),
      metalness: 0.04,
      sheen: isSoftwareGl ? 0.2 : 0.38,
      sheenRoughness: 0.48,
      sheenColor: hairSheenTint,
      clearcoat: isSoftwareGl ? 0.06 : 0.16,
      clearcoatRoughness: 0.42,
    });
    const hairHighlightMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.hairAlbedo,
      color: new THREE.Color(profile.hair.highlightHex).lerp(new THREE.Color(0xffffff), 0.14),
      bumpMap: this.textures.hairBump,
      bumpScale: 0.0052,
      roughness: Math.max(0.32, profile.hair.roughness - 0.1),
      metalness: 0.05,
      sheen: isSoftwareGl ? 0.24 : 0.44,
      sheenRoughness: 0.42,
      sheenColor: hairSheenTint,
      clearcoat: isSoftwareGl ? 0.08 : 0.2,
      clearcoatRoughness: 0.38,
    });

    this.topMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(outfit.topColorHex),
      map: pickFabricAlbedo(outfit.topFabric, sharedFabrics),
      bumpMap: pickFabricBump(outfit.topFabric, sharedFabrics),
      bumpScale: outfit.topFabric === 'ribbed_knit' ? 0.0065 : 0.0036,
      roughness: outfit.topFabric === 'soft_blouse' ? 0.74 : 0.86,
      metalness: 0.0,
      sheen: isSoftwareGl ? 0.18 : 0.36,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color(outfit.topColorHex).lerp(new THREE.Color(0xffffff), 0.35),
    });
    this.topAccentMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(outfit.topAccentHex),
      map: pickFabricAlbedo(outfit.topFabric, sharedFabrics),
      bumpMap: pickFabricBump(outfit.topFabric, sharedFabrics),
      bumpScale: 0.0032,
      roughness: 0.84,
      metalness: 0.0,
      sheen: isSoftwareGl ? 0.15 : 0.3,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color(outfit.topAccentHex).lerp(new THREE.Color(0xffffff), 0.3),
    });
    this.bottomMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(outfit.bottomColorHex),
      map: pickFabricAlbedo(outfit.bottomFabric, sharedFabrics),
      bumpMap: pickFabricBump(outfit.bottomFabric, sharedFabrics),
      bumpScale: outfit.bottomFabric === 'denim' ? 0.0058 : 0.0036,
      roughness: outfit.bottomFabric === 'denim' ? 0.88 : 0.82,
      metalness: 0.0,
      sheen: isSoftwareGl ? 0.14 : 0.28,
      sheenRoughness: 0.84,
      sheenColor: new THREE.Color(outfit.bottomColorHex).lerp(new THREE.Color(0xdce2ec), 0.28),
    });
    this.shoeUpperMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(outfit.footwearColorHex),
      bumpMap: sharedFabrics.leatherBump,
      bumpScale: 0.0028,
      roughness: outfit.footwearStyle === 'suede_loafers' ? 0.84 : 0.44,
      metalness: 0.04,
    });
    this.shoeSoleMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(outfit.soleColorHex),
      roughness: 0.68,
      metalness: 0.02,
    });
    this.apronMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(outfit.apronColorHex ?? '#dcd5c7'),
      map: sharedFabrics.linenAlbedo,
      bumpMap: sharedFabrics.linenBump,
      bumpScale: 0.0045,
      roughness: 0.88,
      metalness: 0.0,
      sheen: isSoftwareGl ? 0.16 : 0.32,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color(0xf4f0e8),
      side: THREE.DoubleSide,
    });
    this.beltMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(outfit.beltColorHex ?? '#2b221d'),
      bumpMap: sharedFabrics.leatherBump,
      bumpScale: 0.0024,
      roughness: 0.42,
      metalness: 0.06,
    });
    const metalAccentMat = new THREE.MeshStandardMaterial({
      color: profile.gender === 'male' ? 0x9aa1a8 : 0xd6b16a,
      roughness: 0.24,
      metalness: 0.9,
    });
    this.cheekBlushMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xd96e68),
      roughness: 0.85,
      metalness: 0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    this.materials.push(
      faceSkinMat,
      bodySkinMat,
      lipMat,
      mouthCavityMat,
      eyeMat,
      browMat,
      lashMat,
      hairMat,
      hairHighlightMat,
      this.topMat,
      this.topAccentMat,
      this.bottomMat,
      this.shoeUpperMat,
      this.shoeSoleMat,
      this.apronMat,
      this.beltMat,
      metalAccentMat,
      this.cheekBlushMat,
    );

    // Grounded Contact Shadow Disc (y = 0.015)
    const shadowGeo = new THREE.CircleGeometry(0.38, 18);
    this.geometries.push(shadowGeo);
    const shadowDisc = new THREE.Mesh(shadowGeo, contactShadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    this.root.add(shadowDisc);

    // 3. Anatomical Dimensions Derived Strictly From Locked Proportions
    const p = profile.proportions;
    const H = p.height;
    const footHeight = 0.07 * (H / 1.75);
    const shinLen = H * 0.236;
    const thighLen = H * 0.242;
    this.hipBaseY = footHeight + shinLen + thighLen;
    const pelvisH = H * 0.115;
    const torsoH = H * 0.275;
    const upperArmLen = H * 0.168;
    const forearmLen = H * 0.15;
    const neckLen = H * 0.042;

    // 4. Pelvis & Lower Body Hierarchy
    this.pelvisBone = new THREE.Group();
    this.pelvisBone.name = 'Pelvis';
    this.pelvisBone.position.set(0, this.hipBaseY, 0);
    this.root.add(this.pelvisBone);

    const pelvisGeo = createAnatomicalPelvisGeometry(profile);
    this.geometries.push(pelvisGeo);
    const pelvisMesh = new THREE.Mesh(pelvisGeo, this.bottomMat);
    pelvisMesh.position.y = -pelvisH * 0.36;
    pelvisMesh.castShadow = true;
    pelvisMesh.receiveShadow = true;
    this.pelvisBone.add(pelvisMesh);

    // Optional Belt (Daniel) — seated cleanly on jeans waistband with zero back-hem clipping
    if (outfit.hasBelt) {
      const beltGroup = new THREE.Group();
      const beltGeo = new THREE.CylinderGeometry(
        p.waistWidth * 0.495,
        p.waistWidth * 0.508,
        0.034,
        20,
      );
      this.geometries.push(beltGeo);
      const belt = new THREE.Mesh(beltGeo, this.beltMat);
      belt.scale.set(1, 1, (p.waistDepth / p.waistWidth) * 1.0);
      belt.position.set(0, pelvisH * 0.44, 0.002);
      beltGroup.add(belt);

      const buckleGeo = new THREE.BoxGeometry(0.05, 0.04, 0.014);
      this.geometries.push(buckleGeo);
      const buckle = new THREE.Mesh(buckleGeo, metalAccentMat);
      buckle.position.set(0, pelvisH * 0.44, p.waistDepth * 0.51);
      beltGroup.add(buckle);

      this.pelvisBone.add(beltGroup);
      this.beltMeshGroup = beltGroup;
    }

    // Optional Modern Linen Housekeeping Waist Apron (Nadia)
    if (outfit.hasApron) {
      const apronGroup = new THREE.Group();
      // Waist tie band
      const bandGeo = new THREE.CylinderGeometry(
        p.waistWidth * 0.53,
        p.waistWidth * 0.54,
        0.038,
        20,
      );
      this.geometries.push(bandGeo);
      const band = new THREE.Mesh(bandGeo, this.apronMat);
      band.scale.set(1, 1, (p.waistDepth / p.waistWidth) * 1.04);
      band.position.set(0, pelvisH * 0.56, 0);
      apronGroup.add(band);

      // Draped front-and-side tailored linen apron panel fitted snugly to waist/hips
      const apronPts = [
        new THREE.Vector2(p.hipWidth * 0.56, -0.34),
        new THREE.Vector2(p.hipWidth * 0.545, -0.14),
        new THREE.Vector2(p.hipWidth * 0.525, 0.03),
        new THREE.Vector2(p.waistWidth * 0.535, pelvisH * 0.58),
      ];
      const panelGeo = new THREE.LatheGeometry(apronPts, 16, -Math.PI * 0.14, Math.PI * 1.28);
      this.geometries.push(panelGeo);
      const panel = new THREE.Mesh(panelGeo, this.apronMat);
      panel.scale.set(1, 1, (p.hipDepth / p.hipWidth) * 1.05);
      panel.castShadow = true;
      panel.receiveShadow = true;
      apronGroup.add(panel);

      // Clean front stitched utility pocket on apron
      const pocketGeo = new THREE.BoxGeometry(0.14, 0.12, 0.01);
      this.geometries.push(pocketGeo);
      const pocket = new THREE.Mesh(pocketGeo, this.apronMat);
      pocket.position.set(0, -0.05, p.hipDepth * 0.59);
      apronGroup.add(pocket);

      this.pelvisBone.add(apronGroup);
      this.apronMeshGroup = apronGroup;
    }

    // Legs (Left & Right)
    const hipSpacingX = p.hipWidth * 0.285;
    const isWideTrouser = outfit.bottomStyle === 'tailored_wide_trousers';
    const footLen = H * 0.138;
    const footWid = profile.gender === 'male' ? 0.098 : 0.084;

    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.name = side < 0 ? 'LeftHip' : 'RightHip';
      hip.position.set(side * hipSpacingX, -0.015, 0);
      this.pelvisBone.add(hip);

      const thighGeo = createSculptedLimbGeometry(
        p.thighRadius * 1.06,
        p.thighRadius * 1.0,
        p.thighRadius * 0.82,
        p.calfRadius * (isWideTrouser ? 1.38 : 1.15),
        thighLen,
        20,
      );
      this.geometries.push(thighGeo);
      const thighMesh = new THREE.Mesh(thighGeo, this.bottomMat);
      thighMesh.castShadow = true;
      thighMesh.receiveShadow = true;
      hip.add(thighMesh);

      const knee = new THREE.Group();
      knee.name = side < 0 ? 'LeftKnee' : 'RightKnee';
      knee.position.set(0, -thighLen, 0);
      hip.add(knee);

      // Subtle knee joint cap prevents gap when sitting or walking
      const kneeCapGeo = new THREE.SphereGeometry(
        p.calfRadius * (isWideTrouser ? 1.32 : 1.12),
        14,
        10,
      );
      this.geometries.push(kneeCapGeo);
      const kneeCap = new THREE.Mesh(kneeCapGeo, this.bottomMat);
      knee.add(kneeCap);

      const shinTopR = p.calfRadius * (isWideTrouser ? 1.35 : 1.12);
      const shinBotR = p.calfRadius * (isWideTrouser ? 1.44 : 0.84);
      const shinGeo = createSculptedLimbGeometry(
        shinTopR,
        p.calfRadius * (isWideTrouser ? 1.38 : 1.16),
        p.calfRadius * (isWideTrouser ? 1.42 : 0.96),
        shinBotR,
        shinLen * 0.94,
        20,
      );
      this.geometries.push(shinGeo);
      const shinMesh = new THREE.Mesh(shinGeo, this.bottomMat);
      shinMesh.castShadow = true;
      shinMesh.receiveShadow = true;
      knee.add(shinMesh);

      // Visible ankle skin cuff for flats/loafers
      if (outfit.footwearStyle !== 'minimal_sneakers') {
        const ankleSkinGeo = new THREE.CylinderGeometry(
          p.calfRadius * 0.64,
          p.calfRadius * 0.6,
          0.065,
          10,
        );
        this.geometries.push(ankleSkinGeo);
        const ankleSkin = new THREE.Mesh(ankleSkinGeo, bodySkinMat);
        ankleSkin.position.y = -shinLen + 0.02;
        knee.add(ankleSkin);
      }

      const ankle = new THREE.Group();
      ankle.name = side < 0 ? 'LeftAnkle' : 'RightAnkle';
      ankle.position.set(0, -shinLen, 0);
      knee.add(ankle);

      const shoe = createSculptedShoe(
        outfit.footwearStyle,
        this.shoeUpperMat,
        this.shoeSoleMat,
        footLen,
        footWid,
        this.geometries,
      );
      shoe.position.y = -footHeight;
      ankle.add(shoe);

      return { hip, knee, ankle };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    this.leftHipBone = leftLeg.hip;
    this.leftKneeBone = leftLeg.knee;
    this.leftAnkleBone = leftLeg.ankle;
    this.rightHipBone = rightLeg.hip;
    this.rightKneeBone = rightLeg.knee;
    this.rightAnkleBone = rightLeg.ankle;

    // 5. Spine, Anatomical Torso & Breathing Chest
    this.spineBone = new THREE.Group();
    this.spineBone.name = 'Spine';
    this.spineBone.position.set(0, pelvisH * 0.42, 0);
    this.pelvisBone.add(this.spineBone);

    this.chestBreathGroup = new THREE.Group();
    this.spineBone.add(this.chestBreathGroup);

    const torsoGeo = createAnatomicalTorsoGeometry(profile);
    this.geometries.push(torsoGeo);
    const torsoMesh = new THREE.Mesh(torsoGeo, this.topMat);
    torsoMesh.position.y = -0.025;
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.chestBreathGroup.add(torsoMesh);

    // Collar / Neckline Architectural Tailoring Detail
    if (outfit.topStyle === 'fitted_tshirt') {
      const collarGeo = new THREE.TorusGeometry(p.neckRadius * 1.15, 0.011, 10, 22);
      this.geometries.push(collarGeo);
      const collar = new THREE.Mesh(collarGeo, this.topAccentMat);
      collar.rotation.x = Math.PI / 2 + 0.06;
      collar.position.set(0, torsoH - 0.026, -0.001);
      this.chestBreathGroup.add(collar);

      // Tailored lower shirt hem draping smoothly over the waistband (prevents back-gap and z-fighting)
      const shirtHemGeo = new THREE.CylinderGeometry(
        p.waistWidth * 0.562,
        p.waistWidth * 0.578,
        0.056,
        24,
      );
      this.geometries.push(shirtHemGeo);
      const shirtHem = new THREE.Mesh(shirtHemGeo, this.topMat);
      shirtHem.scale.set(1, 1, (p.waistDepth / p.waistWidth) * 1.11);
      shirtHem.position.set(0, -0.002, 0.001);
      shirtHem.castShadow = true;
      shirtHem.receiveShadow = true;
      this.chestBreathGroup.add(shirtHem);
    } else if (outfit.topStyle === 'ribbed_wrap_knit' || outfit.topStyle === 'draped_casual_blouse') {
      // Flush sculpted crewneck rib trim wrapping cleanly around neck base
      const neckTrimGeo = new THREE.TorusGeometry(p.neckRadius * 1.12, 0.01, 10, 22);
      this.geometries.push(neckTrimGeo);
      const neckTrim = new THREE.Mesh(neckTrimGeo, this.topAccentMat);
      neckTrim.rotation.x = Math.PI / 2 + 0.06;
      neckTrim.position.set(0, torsoH - 0.025, -0.002);
      this.chestBreathGroup.add(neckTrim);

      // Subtle hem band at waist
      const hemGeo = new THREE.CylinderGeometry(
        p.waistWidth * 0.535,
        p.waistWidth * 0.55,
        0.042,
        22,
      );
      this.geometries.push(hemGeo);
      const hem = new THREE.Mesh(hemGeo, this.topAccentMat);
      hem.scale.set(1, 1, (p.waistDepth / p.waistWidth) * 1.03);
      hem.position.set(0, 0.02, 0.002);
      this.chestBreathGroup.add(hem);
    } else if (outfit.topStyle === 'tailored_tunic_apron') {
      // Crisp tailored mandarin / folded collar on housekeeper tunic
      const collarGeo = new THREE.CylinderGeometry(
        p.neckRadius * 1.16,
        p.neckRadius * 1.24,
        0.042,
        20,
      );
      this.geometries.push(collarGeo);
      const collar = new THREE.Mesh(collarGeo, this.topAccentMat);
      collar.position.set(0, torsoH - 0.015, -0.002);
      this.chestBreathGroup.add(collar);
    }

    // Subtle delicate pendant necklace (Claire / Hannah)
    if (outfit.hasPendant) {
      const pendGroup = new THREE.Group();
      const chainGeo = new THREE.TorusGeometry(p.neckRadius * 1.18, 0.0024, 6, 22);
      this.geometries.push(chainGeo);
      const chain = new THREE.Mesh(chainGeo, metalAccentMat);
      chain.rotation.x = Math.PI / 2 + 0.24;
      chain.position.set(0, torsoH - 0.036, 0.008);
      pendGroup.add(chain);

      const charmGeo = new THREE.OctahedronGeometry(0.0075, 0);
      this.geometries.push(charmGeo);
      const charm = new THREE.Mesh(charmGeo, metalAccentMat);
      charm.position.set(0, torsoH - 0.084, p.chestDepth * 0.45);
      pendGroup.add(charm);

      this.chestBreathGroup.add(pendGroup);
      this.pendantMeshGroup = pendGroup;
    }

    // 6. Arms (Shoulders, Sleeves, Sculpted Skin Forearms & Detailed Hands)
    const shoulderY = torsoH * 0.822 - 0.028;
    const shoulderX = p.shoulderWidth * 0.392;
    const isShortSleeve = outfit.topStyle === 'fitted_tshirt';
    const isThreeQuarter =
      outfit.topStyle === 'draped_casual_blouse' || outfit.topStyle === 'tailored_tunic_apron';

    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.name = side < 0 ? 'LeftShoulder' : 'RightShoulder';
      shoulder.position.set(side * shoulderX, shoulderY, -0.004);
      this.chestBreathGroup.add(shoulder);

      // Smooth blended anatomical deltoid cap overlapping cleanly into upper-chest yoke (zero doll-joint crease)
      const capGeo = new THREE.SphereGeometry(p.upperArmRadius * (isShortSleeve ? 1.06 : 1.12), 18, 14);
      this.geometries.push(capGeo);
      const cap = new THREE.Mesh(capGeo, this.topMat);
      cap.scale.set(1.06, 1.08, 1.04);
      cap.position.set(-side * 0.01, 0.004, 0);
      cap.castShadow = true;
      cap.receiveShadow = true;
      shoulder.add(cap);

      if (isShortSleeve) {
        // Fitted cotton T-shirt sleeve + smooth muscular bare skin bicep below
        const sleeveLen = upperArmLen * 0.56;
        const sleeveGeo = createSculptedLimbGeometry(
          p.upperArmRadius * 0.94,
          p.upperArmRadius * 0.98,
          p.upperArmRadius * 0.96,
          p.upperArmRadius * 0.94,
          sleeveLen,
          20,
        );
        this.geometries.push(sleeveGeo);
        const sleeve = new THREE.Mesh(sleeveGeo, this.topMat);
        sleeve.position.y = -0.006;
        sleeve.castShadow = true;
        shoulder.add(sleeve);

        const lowerUpperGeo = createSculptedLimbGeometry(
          p.upperArmRadius * 0.91,
          p.upperArmRadius * 0.89,
          p.upperArmRadius * 0.83,
          p.forearmRadius * 0.98,
          upperArmLen - sleeveLen + 0.018,
          20,
        );
        this.geometries.push(lowerUpperGeo);
        const lowerUpper = new THREE.Mesh(lowerUpperGeo, bodySkinMat);
        lowerUpper.position.y = -sleeveLen + 0.012;
        lowerUpper.castShadow = true;
        shoulder.add(lowerUpper);
      } else {
        // Full sleeved upper arm tucked cleanly inside the rounded deltoid sphere
        const upperGeo = createSculptedLimbGeometry(
          p.upperArmRadius * 0.96,
          p.upperArmRadius * 1.03,
          p.upperArmRadius * 0.97,
          p.forearmRadius * 1.08,
          upperArmLen,
          20,
        );
        this.geometries.push(upperGeo);
        const upper = new THREE.Mesh(upperGeo, this.topMat);
        upper.position.y = -0.006;
        upper.castShadow = true;
        shoulder.add(upper);
      }

      const elbow = new THREE.Group();
      elbow.name = side < 0 ? 'LeftElbow' : 'RightElbow';
      elbow.position.set(0, -upperArmLen, 0);
      shoulder.add(elbow);

      // Smooth elbow joint filler
      const elbowMat = isShortSleeve ? bodySkinMat : this.topMat;
      const elbowGeo = new THREE.SphereGeometry(p.forearmRadius * 1.02, 14, 10);
      this.geometries.push(elbowGeo);
      elbow.add(new THREE.Mesh(elbowGeo, elbowMat));

      if (isShortSleeve) {
        const foreGeo = createSculptedLimbGeometry(
          p.forearmRadius * 1.0,
          p.forearmRadius * 1.04,
          p.forearmRadius * 0.87,
          p.forearmRadius * 0.72,
          forearmLen,
          20,
        );
        this.geometries.push(foreGeo);
        const fore = new THREE.Mesh(foreGeo, bodySkinMat);
        fore.castShadow = true;
        elbow.add(fore);
      } else if (isThreeQuarter) {
        const cuffLen = forearmLen * 0.45;
        const sleeveForeGeo = createSculptedLimbGeometry(
          p.forearmRadius * 1.08,
          p.forearmRadius * 1.07,
          p.forearmRadius * 1.04,
          p.forearmRadius * 1.04,
          cuffLen,
          20,
        );
        this.geometries.push(sleeveForeGeo);
        const sleeveFore = new THREE.Mesh(sleeveForeGeo, this.topMat);
        sleeveFore.castShadow = true;
        elbow.add(sleeveFore);

        const skinForeGeo = createSculptedLimbGeometry(
          p.forearmRadius * 0.92,
          p.forearmRadius * 0.87,
          p.forearmRadius * 0.78,
          p.forearmRadius * 0.68,
          forearmLen - cuffLen + 0.015,
          20,
        );
        this.geometries.push(skinForeGeo);
        const skinFore = new THREE.Mesh(skinForeGeo, bodySkinMat);
        skinFore.position.y = -cuffLen + 0.015;
        skinFore.castShadow = true;
        elbow.add(skinFore);
      } else {
        const foreGeo = createSculptedLimbGeometry(
          p.forearmRadius * 1.08,
          p.forearmRadius * 1.04,
          p.forearmRadius * 0.94,
          p.forearmRadius * 0.86,
          forearmLen * 0.92,
          20,
        );
        this.geometries.push(foreGeo);
        const fore = new THREE.Mesh(foreGeo, this.topMat);
        fore.castShadow = true;
        elbow.add(fore);
      }

      const wrist = new THREE.Group();
      wrist.name = side < 0 ? 'LeftWrist' : 'RightWrist';
      wrist.position.set(0, -forearmLen, 0);
      elbow.add(wrist);

      const handScale = H / 1.74;
      const hand = createSculptedHand(bodySkinMat, handScale, side, this.geometries);
      wrist.add(hand);

      return { shoulder, elbow, wrist };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    this.leftShoulderBone = leftArm.shoulder;
    this.leftElbowBone = leftArm.elbow;
    this.leftWristBone = leftArm.wrist;
    this.rightShoulderBone = rightArm.shoulder;
    this.rightElbowBone = rightArm.elbow;
    this.rightWristBone = rightArm.wrist;

    // Sleek personal smartphone prop attached to right hand (shown only during phone_use gesture)
    const phoneGroup = new THREE.Group();
    const phoneBodyGeo = new THREE.BoxGeometry(0.068, 0.138, 0.008);
    const phoneScreenGeo = new THREE.PlaneGeometry(0.061, 0.128);
    const phoneBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e2228,
      roughness: 0.34,
      metalness: 0.62,
    });
    const phoneScreenMat = new THREE.MeshStandardMaterial({
      color: 0x243448,
      emissive: new THREE.Color(0x5b7fa6),
      emissiveIntensity: 0.48,
      roughness: 0.15,
      metalness: 0.1,
    });
    this.geometries.push(phoneBodyGeo, phoneScreenGeo);
    this.materials.push(phoneBodyMat, phoneScreenMat);
    const phoneBody = new THREE.Mesh(phoneBodyGeo, phoneBodyMat);
    const phoneScreen = new THREE.Mesh(phoneScreenGeo, phoneScreenMat);
    phoneScreen.position.z = 0.0044;
    phoneGroup.add(phoneBody, phoneScreen);
    phoneGroup.position.set(-0.02, -0.072, 0.042);
    phoneGroup.rotation.set(-0.42, -0.25, 0.08);
    phoneGroup.visible = false;
    this.rightWristBone.add(phoneGroup);
    this.phonePropGroup = phoneGroup;

    // 7. Neck, Sculpted Adult Head, Articulated Facial Rig & Layered Hair
    this.neckBone = new THREE.Group();
    this.neckBone.name = 'Neck';
    this.neckBone.position.set(0, torsoH - 0.028, -0.002);
    this.spineBone.add(this.neckBone);

    const neckGeo = new THREE.CylinderGeometry(
      p.neckRadius * 0.92,
      p.neckRadius * 1.06,
      neckLen + 0.04,
      14,
    );
    this.geometries.push(neckGeo);
    const neckMesh = new THREE.Mesh(neckGeo, bodySkinMat);
    neckMesh.position.y = neckLen * 0.5;
    neckMesh.castShadow = true;
    this.neckBone.add(neckMesh);

    this.headBone = new THREE.Group();
    this.headBone.name = 'Head';
    this.headBone.position.set(0, neckLen + 0.072, 0.008);
    this.neckBone.add(this.headBone);

    // Sculpted Realistic Anatomical Head
    const headGeo = createSculptedHeadGeometry(profile);
    this.geometries.push(headGeo);
    const headMesh = new THREE.Mesh(headGeo, faceSkinMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    this.headBone.add(headMesh);

    // Sculpted Anatomical Ears (helix + concha + lobe)
    for (const side of [-1, 1] as const) {
      const earGeo = createSculptedEarGeometry(side);
      this.geometries.push(earGeo);
      const ear = new THREE.Mesh(earGeo, bodySkinMat);
      ear.position.set(side * 0.096 * p.headScaleX, -0.004, -0.008);
      ear.rotation.y = side * 0.24;
      ear.castShadow = true;
      this.headBone.add(ear);
    }

    // Articulated Facial Detail Group (eyes, wet cornea, eyelids, lashes, brows, sculpted lips/jaw)
    this.facialDetailGroup = new THREE.Group();
    this.facialDetailGroup.name = 'FacialRig';
    this.headBone.add(this.facialDetailGroup);

    const eyeOffsetX = 0.0325 * (p.headScaleX / 0.94);
    const eyeY = 0.0075;
    const eyeZ = 0.084 * p.headScaleZ;
    const eyeRadius = 0.0138;

    const buildEyeUnit = (side: -1 | 1) => {
      const socket = new THREE.Group();
      socket.position.set(side * eyeOffsetX, eyeY, eyeZ);
      this.facialDetailGroup.add(socket);

      const eyeBone = new THREE.Group();
      socket.add(eyeBone);

      // Eyeball oriented with phiStart = -PI/2 so pupil/iris faces +Z
      const ballGeo = new THREE.SphereGeometry(eyeRadius, 16, 12, -Math.PI / 2, Math.PI * 2);
      this.geometries.push(ballGeo);
      const ball = new THREE.Mesh(ballGeo, eyeMat);
      eyeBone.add(ball);

      // Upper articulating eyelid shell (rotates downward smoothly during blink)
      const upperLidGeo = new THREE.SphereGeometry(
        eyeRadius + 0.0012,
        14,
        10,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.46,
      );
      this.geometries.push(upperLidGeo);
      const upperLid = new THREE.Mesh(upperLidGeo, bodySkinMat);
      upperLid.rotation.x = -0.35; // crisp, alert adult upper eyelid resting naturally above upper iris rim
      socket.add(upperLid);

      // Delicate upper eyelash accent attached to upper eyelid edge
      const lashGeo = new THREE.TorusGeometry(eyeRadius + 0.0015, 0.0009, 6, 14, Math.PI * 0.68);
      this.geometries.push(lashGeo);
      const lash = new THREE.Mesh(lashGeo, lashMat);
      lash.rotation.x = Math.PI * 0.5;
      lash.rotation.z = Math.PI * 0.16;
      upperLid.add(lash);

      // Subtle lower eyelid rim
      const lowerLidGeo = new THREE.SphereGeometry(
        eyeRadius + 0.001,
        12,
        6,
        0,
        Math.PI * 2,
        Math.PI * 0.72,
        Math.PI * 0.28,
      );
      this.geometries.push(lowerLidGeo);
      const lowerLid = new THREE.Mesh(lowerLidGeo, bodySkinMat);
      socket.add(lowerLid);

      return { eyeBone, upperLid };
    };

    const leftEye = buildEyeUnit(-1);
    const rightEye = buildEyeUnit(1);
    this.leftEyeBone = leftEye.eyeBone;
    this.rightEyeBone = rightEye.eyeBone;
    this.leftUpperEyelid = leftEye.upperLid;
    this.rightUpperEyelid = rightEye.upperLid;

    // Articulated Tapered Organic 3D Eyebrows hugging the brow arch
    this.browBaseY = 0.0252;
    const buildBrow = (side: -1 | 1): THREE.Group => {
      const browBone = new THREE.Group();
      browBone.position.set(side * (eyeOffsetX + 0.001), this.browBaseY, eyeZ + 0.0132);
      this.facialDetailGroup.add(browBone);

      const arch = profile.face.eyebrowArch * 0.0046;
      const browGeo = createSculptedEyebrowGeometry(
        side,
        arch,
        profile.face.eyebrowThickness * 0.58,
      );
      this.geometries.push(browGeo);
      const browMesh = new THREE.Mesh(browGeo, browMat);
      browBone.add(browMesh);
      return browBone;
    };
    this.leftBrowBone = buildBrow(-1);
    this.rightBrowBone = buildBrow(1);

    // Articulated Tapered Cupid's-Bow Upper Lip, Sculpted Lower Lip & Jaw Talking Foundation
    // Placed right on the outer sculpted mouth barrel contour so real light catches the 3D lips
    const mouthY = -0.0445 * p.headScaleY;
    const mouthZ = 0.0955 * p.headScaleZ + 0.0045;
    const lipWidth = profile.gender === 'male' ? 0.0235 : 0.022;

    // Dark oral cavity backing (revealed subtly only when talking/smiling open)
    const cavityGeo = new THREE.SphereGeometry(0.0145, 10, 8);
    this.geometries.push(cavityGeo);
    this.mouthInteriorMesh = new THREE.Mesh(cavityGeo, mouthCavityMat);
    this.mouthInteriorMesh.scale.set(1.22, 0.42, 0.44);
    this.mouthInteriorMesh.position.set(0, mouthY - 0.0025, mouthZ - 0.0045);
    this.mouthInteriorMesh.visible = false;
    this.facialDetailGroup.add(this.mouthInteriorMesh);

    this.upperLipGroup = new THREE.Group();
    this.upperLipGroup.position.set(0, mouthY + 0.0022, mouthZ);
    const upperLipGeo = createSculptedLipGeometry(
      lipWidth,
      profile.gender === 'male' ? 0.0038 : 0.0045,
      true,
    );
    this.geometries.push(upperLipGeo);
    this.upperLipGroup.add(new THREE.Mesh(upperLipGeo, lipMat));
    this.facialDetailGroup.add(this.upperLipGroup);

    this.jawLipGroup = new THREE.Group();
    this.jawLipGroup.position.set(0, mouthY - 0.0034, mouthZ);
    const lowerLipGeo = createSculptedLipGeometry(
      lipWidth * 0.94,
      profile.gender === 'male' ? 0.0044 : 0.0052,
      false,
    );
    this.geometries.push(lowerLipGeo);
    this.jawLipGroup.add(new THREE.Mesh(lowerLipGeo, lipMat));
    this.facialDetailGroup.add(this.jawLipGroup);

    // Subtle soft cheek warmth overlays modulated dynamically during shy_blush & affectionate expressions
    const blushGeo = new THREE.CircleGeometry(0.022, 12);
    this.geometries.push(blushGeo);
    for (const side of [-1, 1] as const) {
      const blushMesh = new THREE.Mesh(blushGeo, this.cheekBlushMat);
      blushMesh.position.set(
        side * 0.048 * p.headScaleX,
        -0.017 * p.headScaleY,
        0.0845 * p.headScaleZ,
      );
      blushMesh.rotation.y = side * 0.44;
      this.facialDetailGroup.add(blushMesh);
    }

    // Multi-layered Sculpted Hair Assembly
    const hairAssembly = createHairAssembly(profile, hairMat, hairHighlightMat, this.geometries);
    this.hairSwayGroup = hairAssembly.swayGroup;
    this.headBone.add(hairAssembly.root);

    // Apply initial natural resting pose immediately
    this.applyPose(
      stepCharacterAnimation(this.animState, {
        dt: 0.016,
        distanceDelta: 0,
        speedRatio: 0,
        turnRate: 0,
        posture: this.posture,
        expression: this.expression,
        gesture: this.gesture,
        isTalking: false,
        talkingEnergy: 0,
        lookAtLocalYaw: null,
        lookAtLocalPitch: null,
        personality: profile.personality,
        strideScale: H / 1.75,
      }),
    );
  }

  public setLocomotion(distanceDelta: number, speedRatio: number, turnRate = 0): void {
    this.pendingDistanceDelta += distanceDelta;
    this.pendingSpeedRatio = speedRatio;
    this.pendingTurnRate = turnRate;
  }

  public setPosture(posture: CharacterPosture): void {
    this.posture = posture;
  }

  public getPosture(): CharacterPosture {
    return this.posture;
  }

  public getSitBlend(): number {
    return this.animState.sitBlend;
  }

  public getAnimationState(): string {
    return this.animState.stateMachine.currentState;
  }

  public setExpression(expression: FacialExpressionId): void {
    this.expression = expression;
  }

  public getExpression(): FacialExpressionId {
    return this.expression;
  }

  public setGesture(gesture: CharacterGestureId): void {
    this.gesture = gesture;
  }

  public getGesture(): CharacterGestureId {
    return this.gesture;
  }

  /** Consumes exact animation heel-strike contact event for zero-drift footstep audio sync */
  public consumeFootContactEvent(): 'left' | 'right' | null {
    const ev = this.lastFootContactEvent;
    this.lastFootContactEvent = null;
    return ev;
  }

  public setTalking(isTalking: boolean, energy = 0.72): void {
    this.isTalking = isTalking;
    this.talkingEnergy = isTalking ? energy : 0;
  }

  public setLookAtTarget(worldTarget: THREE.Vector3 | null): void {
    this.lookAtWorldTarget = worldTarget;
  }

  /**
   * Modularly swaps outfit colors, fabric textures, and accessories without
   * rebuilding the skeleton or mutating the character's locked face/hair/proportions.
   */
  public equipOutfit(outfitId: string): boolean {
    const nextOutfit: CharacterOutfitSpec | undefined = this.profile.outfits[outfitId];
    if (!nextOutfit) return false;
    this.currentOutfitId = outfitId;

    this.topMat.color.set(nextOutfit.topColorHex);
    this.topMat.map = pickFabricAlbedo(nextOutfit.topFabric, this.sharedFabrics);
    this.topMat.bumpMap = pickFabricBump(nextOutfit.topFabric, this.sharedFabrics);
    this.topMat.bumpScale = nextOutfit.topFabric === 'ribbed_knit' ? 0.0065 : 0.0036;
    this.topMat.sheenColor
      .set(nextOutfit.topColorHex)
      .lerp(new THREE.Color(0xffffff), 0.35);
    this.topMat.needsUpdate = true;

    this.topAccentMat.color.set(nextOutfit.topAccentHex);
    this.topAccentMat.map = pickFabricAlbedo(nextOutfit.topFabric, this.sharedFabrics);
    this.topAccentMat.needsUpdate = true;

    this.bottomMat.color.set(nextOutfit.bottomColorHex);
    this.bottomMat.map = pickFabricAlbedo(nextOutfit.bottomFabric, this.sharedFabrics);
    this.bottomMat.bumpMap = pickFabricBump(nextOutfit.bottomFabric, this.sharedFabrics);
    this.bottomMat.sheenColor
      .set(nextOutfit.bottomColorHex)
      .lerp(new THREE.Color(0xdce2ec), 0.28);
    this.bottomMat.needsUpdate = true;

    this.shoeUpperMat.color.set(nextOutfit.footwearColorHex);
    this.shoeSoleMat.color.set(nextOutfit.soleColorHex);

    if (this.apronMeshGroup) {
      this.apronMeshGroup.visible = Boolean(nextOutfit.hasApron);
      if (nextOutfit.apronColorHex) {
        this.apronMat.color.set(nextOutfit.apronColorHex);
      }
    }
    if (this.beltMeshGroup) {
      this.beltMeshGroup.visible = Boolean(nextOutfit.hasBelt);
    }
    if (this.pendantMeshGroup) {
      this.pendantMeshGroup.visible = Boolean(nextOutfit.hasPendant);
    }
    return true;
  }

  public getCurrentOutfitId(): string {
    return this.currentOutfitId;
  }

  public getLodTier(): CharacterLodTier {
    return this.lodTier;
  }

  public getHeadWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    if (this.gltfAdapter) {
      this.root.getWorldPosition(out);
      out.y += this.profile.proportions.height - 0.14;
      return out;
    }
    this.headBone.getWorldPosition(out);
    return out;
  }

  public attachGltfAsset(asset: LoadedGltfCharacterAsset): void {
    this.detachGltfAsset();
    this.gltfAdapter = new GltfCharacterAdapter(asset);
    this.root.add(asset.scene);
    // Hide fallback procedural hierarchy while keeping grounded contact shadow disc active
    this.pelvisBone.visible = false;
  }

  public detachGltfAsset(): void {
    if (this.gltfAdapter) {
      this.root.remove(this.gltfAdapter.asset.scene);
      this.gltfAdapter.dispose();
      this.gltfAdapter = null;
    }
    this.pelvisBone.visible = true;
  }

  public hasGltfAsset(): boolean {
    return this.gltfAdapter !== null;
  }

  /**
   * Advances character skeletal & facial animation with distance-aware mobile LOD throttling.
   */
  public update(dt: number, cameraWorldPos: THREE.Vector3): void {
    this.root.getWorldPosition(_worldPos);
    const camDistSq = _worldPos.distanceToSquared(cameraWorldPos);

    if (camDistSq < 11 * 11) {
      this.lodTier = 'high';
      this.facialDetailGroup.visible = true;
    } else if (camDistSq < 23 * 23) {
      this.lodTier = 'medium';
      this.facialDetailGroup.visible = true;
    } else {
      this.lodTier = 'far';
      this.facialDetailGroup.visible = false;
    }

    // Throttle distant NPC animation ticks on mobile while keeping protagonist always smooth
    if (!this.profile.playable && this.lodTier === 'far') {
      this.lodFrameCounter = (this.lodFrameCounter + 1) % 3;
      if (this.lodFrameCounter !== 0) {
        return;
      }
    }

    // Convert optional world look-at point into character local yaw/pitch
    let localLookYaw: number | null = null;
    let localLookPitch: number | null = null;
    if (this.lookAtWorldTarget && this.lodTier !== 'far') {
      _localTarget.copy(this.lookAtWorldTarget).sub(_worldPos);
      // Rotate into character local frame (character faces +Z at rotation.y = 0)
      const yaw = this.root.rotation.y;
      const cosY = Math.cos(-yaw);
      const sinY = Math.sin(-yaw);
      const lx = _localTarget.x * cosY + _localTarget.z * sinY;
      const lz = -_localTarget.x * sinY + _localTarget.z * cosY;
      const headHeight = this.profile.proportions.height - 0.14;
      const ly = this.lookAtWorldTarget.y - (_worldPos.y + headHeight);
      const horiz = Math.hypot(lx, lz);
      if (horiz > 0.25 && lz > -0.35) {
        localLookYaw = Math.atan2(lx, Math.max(0.05, lz));
        localLookPitch = Math.atan2(-ly, horiz);
      }
    }

    const pose = stepCharacterAnimation(this.animState, {
      dt,
      distanceDelta: this.pendingDistanceDelta,
      speedRatio: this.pendingSpeedRatio,
      turnRate: this.pendingTurnRate,
      posture: this.posture,
      expression: this.expression,
      gesture: this.gesture,
      isTalking: this.isTalking,
      talkingEnergy: this.talkingEnergy,
      lookAtLocalYaw: localLookYaw,
      lookAtLocalPitch: localLookPitch,
      personality: this.profile.personality,
      strideScale: this.profile.proportions.height / 1.75,
    });

    this.pendingDistanceDelta = 0;
    this.pendingTurnRate = 0;
    if (pose.footContactEvent) {
      this.lastFootContactEvent = pose.footContactEvent;
    }
    if (this.phonePropGroup) {
      this.phonePropGroup.visible = this.gesture === 'phone_use';
    }

    if (this.gltfAdapter) {
      this.gltfAdapter.update(
        dt,
        pose,
        this.pendingSpeedRatio,
        this.posture === 'sitting',
        this.isTalking,
        this.gesture !== 'none',
      );
    } else {
      this.applyPose(pose);
    }
  }

  private applyPose(pose: SkeletalPose): void {
    // Pelvis & Root Grounding (includes physical forward/back shift during sit/stand weight transfer)
    this.pelvisBone.position.y = this.hipBaseY + pose.pelvisYOffset;
    this.pelvisBone.position.x = pose.pelvisSwayX;
    this.pelvisBone.position.z = pose.pelvisShiftZ;
    this.pelvisBone.rotation.set(pose.pelvisPitch, pose.pelvisYaw, pose.pelvisRoll);

    // Spine & Breathing Chest
    this.spineBone.rotation.set(pose.spinePitch, pose.spineYaw, pose.spineRoll);
    this.chestBreathGroup.scale.set(
      1 + (pose.chestBreathScale - 1) * 0.55,
      1,
      pose.chestBreathScale,
    );

    // Neck & Head
    this.neckBone.rotation.set(pose.neckPitch, pose.neckYaw, 0);
    this.headBone.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll);

    // Secondary Hair Sway
    this.hairSwayGroup.rotation.set(pose.hairSwayZ, 0, pose.hairSwayX);

    // Arms (full 3-axis shoulder swing + anatomical elbow + relaxed wrist pitch/roll follow-through)
    this.leftShoulderBone.rotation.set(
      pose.leftShoulderPitch,
      pose.leftShoulderYaw,
      pose.leftShoulderRoll,
    );
    this.leftElbowBone.rotation.set(pose.leftElbowPitch, 0, 0);
    this.leftWristBone.rotation.set(pose.leftWristPitch, 0, pose.leftWristRoll);

    this.rightShoulderBone.rotation.set(
      pose.rightShoulderPitch,
      pose.rightShoulderYaw,
      pose.rightShoulderRoll,
    );
    this.rightElbowBone.rotation.set(pose.rightElbowPitch, 0, 0);
    this.rightWristBone.rotation.set(pose.rightWristPitch, 0, pose.rightWristRoll);

    // Legs
    this.leftHipBone.rotation.set(pose.leftHipPitch, 0, pose.leftHipRoll);
    this.leftKneeBone.rotation.set(pose.leftKneePitch, 0, 0);
    this.leftAnkleBone.rotation.set(pose.leftAnklePitch, 0, 0);

    this.rightHipBone.rotation.set(pose.rightHipPitch, 0, pose.rightHipRoll);
    this.rightKneeBone.rotation.set(pose.rightKneePitch, 0, 0);
    this.rightAnkleBone.rotation.set(pose.rightAnklePitch, 0, 0);

    // Facial Rig (skipped when far LOD)
    if (this.facialDetailGroup.visible) {
      const f = pose.face;
      this.leftEyeBone.rotation.set(f.eyePitch, f.eyeYaw, 0);
      this.rightEyeBone.rotation.set(f.eyePitch, f.eyeYaw, 0);

      // Eyelid blink + gaze-coupled upper lid (positive eyelidOpenOffset lifts lid upward -> negative X rotation)
      const smileSquint = Math.max(0, f.smileWeight) * 0.045;
      const lidCloseAngle = -0.35 - f.eyelidOpenOffset + f.blinkWeight * 0.94 + smileSquint;
      this.leftUpperEyelid.rotation.x = lidCloseAngle;
      this.rightUpperEyelid.rotation.x = lidCloseAngle;

      this.leftBrowBone.position.y = this.browBaseY + f.browHeightL;
      this.rightBrowBone.position.y = this.browBaseY + f.browHeightR;
      this.leftBrowBone.rotation.z = f.browTiltL;
      this.rightBrowBone.rotation.z = f.browTiltR;

      // Upper/Lower Lip expression + talking lip movement foundation
      const smileStretch = 1 + f.smileWeight * 0.14 - f.lipPucker * 0.16;
      this.upperLipGroup.scale.set(smileStretch, 1 + f.smileWeight * 0.12, 1 + f.lipPucker * 0.18);
      this.upperLipGroup.position.y = -0.0425 + f.smileWeight * 0.0022;

      const jawDrop = f.mouthOpen * 0.011;
      this.jawLipGroup.position.y = -0.0495 - jawDrop;
      this.jawLipGroup.scale.set(smileStretch, 1, 1 + f.lipPucker * 0.18);

      this.mouthInteriorMesh.visible = f.mouthOpen > 0.06;
      if (this.mouthInteriorMesh.visible) {
        this.mouthInteriorMesh.scale.y = 0.25 + f.mouthOpen * 0.65;
      }

      // Subtle physiological cheek warmth during shy/affectionate moments
      this.cheekBlushMat.opacity = Math.min(0.24, Math.max(0, (f.blushIntensity ?? 0) * 0.24));
    }
  }

  public dispose(): void {
    this.detachGltfAsset();
    this.textures.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
