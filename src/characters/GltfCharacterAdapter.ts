import * as THREE from 'three';
import type { SkeletalPose } from './types';
import {
  resolveFacialMorphTargets,
  type CanonicalAnimationSlot,
  type FacialMorphBinding,
  type LoadedGltfCharacterAsset,
} from '../assets/assetPipeline';

interface BoundMorphMesh {
  mesh: THREE.Mesh;
  binding: FacialMorphBinding;
}

/**
 * Runtime adapter that binds a genuinely imported rigged GLB/glTF human model
 * onto an existing CharacterRig, driving THREE.AnimationMixer clip blending,
 * procedural head/eye tracking, breathing, and ARKit/Oculus facial morph targets
 * without breaking any existing gameplay, dialogue, routines, or collision logic.
 */
export class GltfCharacterAdapter {
  public readonly asset: LoadedGltfCharacterAsset;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Partial<Record<CanonicalAnimationSlot, THREE.AnimationAction>> = {};
  private activeSlot: CanonicalAnimationSlot | null = null;

  private readonly headBone: THREE.Object3D | null;
  private readonly neckBone: THREE.Object3D | null;
  private readonly spineBone: THREE.Object3D | null;
  private readonly leftEyeBone: THREE.Object3D | null;
  private readonly rightEyeBone: THREE.Object3D | null;
  private readonly morphMeshes: BoundMorphMesh[] = [];

  private readonly baseHeadRot = new THREE.Euler();
  private readonly baseNeckRot = new THREE.Euler();
  private readonly baseLeftEyeRot = new THREE.Euler();
  private readonly baseRightEyeRot = new THREE.Euler();

  constructor(asset: LoadedGltfCharacterAsset) {
    this.asset = asset;
    this.mixer = new THREE.AnimationMixer(asset.scene);

    // Prepare AnimationActions for every matched canonical animation slot
    (Object.keys(asset.clipMap) as CanonicalAnimationSlot[]).forEach((slot) => {
      const clip = asset.clipMap[slot];
      if (!clip) return;
      const action = this.mixer.clipAction(clip);
      action.loop = slot === 'gesture' ? THREE.LoopOnce : THREE.LoopRepeat;
      action.clampWhenFinished = slot === 'sit';
      action.enabled = true;
      action.setEffectiveWeight(slot === 'idle' ? 1 : 0);
      action.play();
      this.actions[slot] = action;
    });

    // Start idle clip immediately if present, or first clip if unnamed
    if (this.actions.idle) {
      this.activeSlot = 'idle';
    } else if (asset.animations.length > 0) {
      const firstAction = this.mixer.clipAction(asset.animations[0]);
      firstAction.play();
    }

    // Locate humanoid bones for live look-at, breathing, and eye tracking overlays
    this.headBone = asset.boneMap.head ? asset.scene.getObjectByName(asset.boneMap.head) ?? null : null;
    this.neckBone = asset.boneMap.neck ? asset.scene.getObjectByName(asset.boneMap.neck) ?? null : null;
    this.spineBone =
      (asset.boneMap.chest ? asset.scene.getObjectByName(asset.boneMap.chest) : null) ??
      (asset.boneMap.spine ? asset.scene.getObjectByName(asset.boneMap.spine) : null) ??
      null;
    this.leftEyeBone = asset.boneMap.leftEye
      ? asset.scene.getObjectByName(asset.boneMap.leftEye) ?? null
      : null;
    this.rightEyeBone = asset.boneMap.rightEye
      ? asset.scene.getObjectByName(asset.boneMap.rightEye) ?? null
      : null;

    if (this.headBone) this.baseHeadRot.copy(this.headBone.rotation);
    if (this.neckBone) this.baseNeckRot.copy(this.neckBone.rotation);
    if (this.leftEyeBone) this.baseLeftEyeRot.copy(this.leftEyeBone.rotation);
    if (this.rightEyeBone) this.baseRightEyeRot.copy(this.rightEyeBone.rotation);

    // Bind facial morph targets (ARKit / Oculus / ReadyPlayerMe / CC4)
    asset.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        const binding = resolveFacialMorphTargets(mesh.morphTargetDictionary);
        if (Object.values(binding).some(Boolean)) {
          this.morphMeshes.push({ mesh, binding });
        }
      }
    });
  }

  public update(
    dt: number,
    pose: SkeletalPose,
    speedRatio: number,
    isSitting: boolean,
    isTalking: boolean,
    hasActiveGesture: boolean,
  ): void {
    // 1. Continuous AnimationMixer weight blending driven by AnimationStateMachine weights
    const w = pose.stateWeights;
    const hasWalk = Boolean(this.actions.walk);
    const hasRun = Boolean(this.actions.run);
    const hasSit = Boolean(this.actions.sit);
    const hasTalk = Boolean(this.actions.talk);
    const hasGesture = Boolean(this.actions.gesture);

    // Fallback allocation when optional clips (e.g. run or talk) are absent in an imported GLB
    const sitW = hasSit ? w.sit : 0;
    const rawRunW = hasRun ? w.run : 0;
    const rawWalkW = hasWalk ? w.walk + (hasRun ? 0 : w.run) : 0;
    const talkW = hasTalk && isTalking ? w.talk * (1 - rawWalkW - rawRunW) : 0;
    const gestW = hasGesture && hasActiveGesture ? w.gesture * (1 - rawWalkW - rawRunW) : 0;
    const idleW = Math.max(0, 1 - sitW - rawWalkW - rawRunW - talkW - gestW);

    if (this.actions.idle) this.actions.idle.setEffectiveWeight(idleW);
    if (this.actions.walk) {
      this.actions.walk.setEffectiveWeight(rawWalkW);
      // Sync clip playback speed smoothly to ground velocity to eliminate foot sliding
      this.actions.walk.timeScale = Math.max(0.55, Math.min(1.55, Math.max(0.35, speedRatio) * 1.38));
    }
    if (this.actions.run) {
      this.actions.run.setEffectiveWeight(rawRunW);
      this.actions.run.timeScale = Math.max(0.72, Math.min(1.42, Math.max(0.65, speedRatio) * 1.08));
    }
    if (this.actions.sit) {
      this.actions.sit.setEffectiveWeight(sitW);
      this.actions.sit.timeScale = isSitting ? 1.0 : -1.0;
    }
    if (this.actions.talk) this.actions.talk.setEffectiveWeight(talkW);
    if (this.actions.gesture) {
      if (hasActiveGesture && this.activeSlot !== 'gesture') {
        this.actions.gesture.reset().play();
      }
      this.actions.gesture.setEffectiveWeight(gestW);
    }

    this.activeSlot =
      sitW > 0.5
        ? 'sit'
        : rawRunW > 0.45
          ? 'run'
          : rawWalkW > 0.25
            ? 'walk'
            : gestW > 0.35
              ? 'gesture'
              : talkW > 0.35
                ? 'talk'
                : 'idle';

    this.mixer.update(dt);

    // 2. Subtle additive procedural life overlays (head/neck turning lead, eye tracking, breathing)
    const hasClips = this.asset.animations.length > 0;
    if (this.headBone) {
      if (hasClips) {
        this.headBone.rotation.y += pose.headYaw * 0.65;
        this.headBone.rotation.x += pose.headPitch * 0.55;
        this.headBone.rotation.z += pose.headRoll * 0.5;
      } else {
        this.headBone.rotation.set(
          this.baseHeadRot.x + pose.headPitch,
          this.baseHeadRot.y + pose.headYaw,
          this.baseHeadRot.z + pose.headRoll,
        );
      }
    }
    if (this.neckBone) {
      if (hasClips) {
        this.neckBone.rotation.y += pose.neckYaw * 0.45;
        this.neckBone.rotation.x += pose.neckPitch * 0.35;
      } else {
        this.neckBone.rotation.set(
          this.baseNeckRot.x + pose.neckPitch,
          this.baseNeckRot.y + pose.neckYaw,
          this.baseNeckRot.z,
        );
      }
    }
    if (this.spineBone && !hasClips) {
      this.spineBone.scale.set(
        1 + (pose.chestBreathScale - 1) * 0.45,
        1,
        pose.chestBreathScale,
      );
    }
    if (this.leftEyeBone) {
      this.leftEyeBone.rotation.set(
        this.baseLeftEyeRot.x + pose.face.eyePitch,
        this.baseLeftEyeRot.y + pose.face.eyeYaw,
        this.baseLeftEyeRot.z,
      );
    }
    if (this.rightEyeBone) {
      this.rightEyeBone.rotation.set(
        this.baseRightEyeRot.x + pose.face.eyePitch,
        this.baseRightEyeRot.y + pose.face.eyeYaw,
        this.baseRightEyeRot.z,
      );
    }

    // 3. Drive ARKit/Oculus facial blendshapes (blinking, expressions, lip-sync)
    const f = pose.face;
    const smile = Math.max(0, f.smileWeight);
    const frown = Math.max(0, -f.smileWeight);
    const browUp = Math.max(0, ((f.browHeightL + f.browHeightR) * 0.5) / 0.012);

    for (const { mesh, binding } of this.morphMeshes) {
      const dict = mesh.morphTargetDictionary!;
      const inf = mesh.morphTargetInfluences!;
      const setMorph = (name: string | undefined, val: number) => {
        if (!name) return;
        const idx = dict[name];
        if (idx !== undefined && idx < inf.length) {
          inf[idx] = Math.max(0, Math.min(1, val));
        }
      };

      setMorph(binding.blinkLeft, f.blinkWeight);
      setMorph(binding.blinkRight, f.blinkWeight);
      setMorph(binding.smileLeft, smile * 0.85);
      setMorph(binding.smileRight, smile * 0.85);
      setMorph(binding.mouthFrownLeft, frown * 0.65);
      setMorph(binding.mouthFrownRight, frown * 0.65);
      setMorph(binding.jawOpen, f.mouthOpen * 0.9);
      setMorph(binding.browInnerUp, browUp * 0.75);
      setMorph(binding.mouthFunnel, f.lipPucker * 0.6);
    }
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.asset.scene);
    this.asset.dispose();
  }
}
