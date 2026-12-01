import * as THREE from 'three';
import type { WorldMaterialLibrary } from './materials';

export interface PlayerRig {
  group: THREE.Group;
  updateAnimation: (distanceDelta: number, speedRatio: number, dt: number) => void;
  dispose: () => void;
}

/**
 * Clean, realistically proportioned articulated third-person male protagonist rig
 * (bottom-center grounded pivot, distance-synced walk/jog gait, contact shadow disc).
 * Architected as a modular slot ready to be upgraded with full character rigs in Step 2.
 */
export function createPlayerRig(mats: WorldMaterialLibrary): PlayerRig {
  const root = new THREE.Group();
  root.name = 'ProtagonistRig_Step1';

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Dedicated character materials (muted, realistic casual attire)
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd8b194, roughness: 0.68, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.82, metalness: 0.0 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x2f3b47, roughness: 0.82, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.85, metalness: 0.0 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x33373d, roughness: 0.86, metalness: 0.0 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x232528, roughness: 0.55, metalness: 0.06 });

  const localMaterials = [skinMat, hairMat, jacketMat, shirtMat, trouserMat, shoeMat];
  const localGeometries: THREE.BufferGeometry[] = [];
  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh => {
    localGeometries.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Contact shadow disc grounded at y = 0.015
  const shadowGeo = new THREE.CircleGeometry(0.42, 18);
  localGeometries.push(shadowGeo);
  const shadowMesh = new THREE.Mesh(shadowGeo, mats.contactShadow);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.016;
  root.add(shadowMesh);

  // Pelvis / Torso / Jacket / Inner Shirt (human ~1.78m total height)
  bodyGroup.add(makeMesh(new THREE.BoxGeometry(0.35, 0.16, 0.21), trouserMat, 0, 0.9, 0));
  bodyGroup.add(makeMesh(new THREE.BoxGeometry(0.42, 0.49, 0.23), jacketMat, 0, 1.2, 0));
  // Inner shirt sits flush on chest front (+Z) and never pokes through jacket back
  bodyGroup.add(makeMesh(new THREE.BoxGeometry(0.13, 0.44, 0.06), shirtMat, 0, 1.21, 0.095));
  // Collar & Neck
  bodyGroup.add(makeMesh(new THREE.CylinderGeometry(0.06, 0.072, 0.11, 10), skinMat, 0, 1.48, 0));

  // Head & sculpted short hair cap
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.62, 0);
  headGroup.add(makeMesh(new THREE.SphereGeometry(0.115, 14, 12), skinMat, 0, 0, 0));
  const hair = makeMesh(new THREE.SphereGeometry(0.121, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat, 0, 0.015, -0.01);
  hair.rotation.x = -0.18;
  headGroup.add(hair);
  bodyGroup.add(headGroup);

  // Left & Right Arms (pivoted at shoulder y = 1.38 with rounded shoulder cap)
  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.255, 1.38, 0);
    arm.add(makeMesh(new THREE.SphereGeometry(0.062, 10, 8), jacketMat, 0, 0.01, 0));
    arm.add(makeMesh(new THREE.CylinderGeometry(0.056, 0.048, 0.31, 10), jacketMat, 0, -0.155, 0));
    arm.add(makeMesh(new THREE.CylinderGeometry(0.046, 0.038, 0.26, 10), jacketMat, 0, -0.415, 0));
    arm.add(makeMesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat, 0, -0.56, 0));
    bodyGroup.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Left & Right Legs (pivoted at hip y = 0.86)
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.105, 0.86, 0);
    leg.add(makeMesh(new THREE.CylinderGeometry(0.072, 0.056, 0.44, 10), trouserMat, 0, -0.22, 0));
    leg.add(makeMesh(new THREE.CylinderGeometry(0.055, 0.046, 0.36, 10), trouserMat, 0, -0.6, 0));
    leg.add(makeMesh(new THREE.BoxGeometry(0.1, 0.08, 0.22), shoeMat, 0, -0.82, 0.04));
    bodyGroup.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  let gaitPhase = 0;

  const updateAnimation = (distanceDelta: number, speedRatio: number, dt: number) => {
    if (distanceDelta > 0.0002) {
      gaitPhase += distanceDelta * 3.1;
    }

    const activeAmp = THREE.MathUtils.clamp(speedRatio, 0, 1.25);
    const targetLegAngle = Math.sin(gaitPhase) * 0.52 * activeAmp;
    const targetArmAngle = -Math.sin(gaitPhase) * 0.42 * activeAmp;
    const targetBob = Math.abs(Math.sin(gaitPhase)) * 0.038 * activeAmp;

    const damp = 1 - Math.exp(-14 * dt);
    leftLeg.rotation.x += (targetLegAngle - leftLeg.rotation.x) * damp;
    rightLeg.rotation.x += (-targetLegAngle - rightLeg.rotation.x) * damp;
    leftArm.rotation.x += (targetArmAngle - leftArm.rotation.x) * damp;
    rightArm.rotation.x += (-targetArmAngle - rightArm.rotation.x) * damp;
    bodyGroup.position.y += (targetBob - bodyGroup.position.y) * damp;
  };

  return {
    group: root,
    updateAnimation,
    dispose: () => {
      localGeometries.forEach((g) => g.dispose());
      localMaterials.forEach((m) => m.dispose());
    },
  };
}
