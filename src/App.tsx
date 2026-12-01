import { useCallback, useEffect, useRef, useState } from 'react';
import { WorldEngine } from './world/WorldEngine';
import { TIME_PRESET_HOURS } from './world/dayNight';
import type { GamePhase, TimeOfDayPreset, WorldHudSnapshot } from './world/types';
import type { CharacterId } from './characters/types';
import type { CharacterInspectPoseId } from './characters/CharacterManager';
import {
  createInitialRelationships,
  type RomanticInteractionId,
} from './gameplay/relationships';
import { DEFAULT_PLAYER_SETTINGS } from './gameplay/saveSystem';
import type { NpcId, PlayerSettings, SocialActivityId } from './gameplay/types';
import { TitleScreen } from './components/TitleScreen';
import { WorldHud } from './components/WorldHud';
import { PauseModal } from './components/PauseModal';
import { DialogueOverlay } from './components/DialogueOverlay';
import { RelationshipsModal } from './components/RelationshipsModal';
import { createInitialAssetStatusMap } from './assets/assetPipeline';
import {
  createInitialEnvironmentAssetStatusMap,
  type EnvironmentAssetSlotId,
} from './assets/environmentAssetPipeline';

function shouldAutostart(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  } catch {
    return false;
  }
}

const INITIAL_HUD: WorldHudSnapshot = {
  buildingId: 'exterior',
  buildingLabel: 'Alder Lane',
  roomLabel: 'Alder Lane Road',
  isIndoor: false,
  nearbyDoor: null,
  contextualPrompt: null,
  activeInteraction: null,
  activeDialogue: null,
  activeCinematicMoment: null,
  relationships: createInitialRelationships(),
  npcStatuses: [],
  inspectedCharacter: null,
  timeOfDayHours: TIME_PRESET_HOURS.afternoon,
  dayNumber: 1,
  timePreset: 'afternoon',
  cameraMode: 'third-person',
  playerX: -1.5,
  playerZ: 8.6,
  playerYaw: Math.PI * 0.88,
  isSprinting: false,
  isMuted: false,
  settings: { ...DEFAULT_PLAYER_SETTINGS },
  hasSavedGame: false,
  lastSavedAt: null,
  toast: null,
  characterAssets: createInitialAssetStatusMap(),
  environmentAssets: createInitialEnvironmentAssetStatusMap(),
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WorldEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>(() =>
    shouldAutostart() ? 'playing' : 'title',
  );
  const [hud, setHud] = useState<WorldHudSnapshot>(INITIAL_HUD);
  const [relationshipsOpen, setRelationshipsOpen] = useState(false);

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const relOpenRef = useRef<boolean>(relationshipsOpen);
  relOpenRef.current = relationshipsOpen;
  const dialogueOpenRef = useRef<boolean>(Boolean(hud.activeDialogue));
  dialogueOpenRef.current = Boolean(hud.activeDialogue);

  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  // Mount Three.js WebGLRenderer & scene ONCE inside isolated ref container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = shouldAutostart() ? 'playing' : 'title';
    document.body.dataset.state = initial;

    const engine = new WorldEngine(container, initial, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    engineRef.current?.startFreshGame();
    document.body.dataset.state = 'playing';
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, []);

  const handleContinue = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    engineRef.current?.loadSavedGame();
    document.body.dataset.state = 'playing';
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, []);

  const handlePause = useCallback(() => {
    setRelationshipsOpen(false);
    document.body.dataset.state = 'paused';
    setPhase('paused');
    engineRef.current?.setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    document.body.dataset.state = 'playing';
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, []);

  const handleSaveGame = useCallback(() => {
    engineRef.current?.saveGame(false);
  }, []);

  const handleLoadGame = useCallback(() => {
    if (engineRef.current?.loadSavedGame()) {
      document.body.dataset.state = 'playing';
      setPhase('playing');
      engineRef.current?.setPhase('playing');
    }
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<PlayerSettings>) => {
    engineRef.current?.updateSettings(partial);
  }, []);

  const handleImportCharacterGlb = useCallback((characterId: CharacterId, file: File) => {
    void engineRef.current?.importCharacterGlbFile(characterId, file);
  }, []);

  const handleResetCharacterAsset = useCallback((characterId: CharacterId) => {
    engineRef.current?.resetCharacterAsset(characterId);
  }, []);

  const handleImportEnvironmentGlb = useCallback(
    (slotId: EnvironmentAssetSlotId, file: File) => {
      void engineRef.current?.importEnvironmentGlbFile(slotId, file);
    },
    [],
  );

  const handleResetEnvironmentAsset = useCallback((slotId: EnvironmentAssetSlotId) => {
    engineRef.current?.resetEnvironmentAsset(slotId);
  }, []);

  const handleResetPosition = useCallback(() => {
    engineRef.current?.resetToStreet();
    document.body.dataset.state = 'playing';
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setRelationshipsOpen(false);
    engineRef.current?.leaveDialogue();
    document.body.dataset.state = 'title';
    setPhase('title');
    engineRef.current?.setPhase('title');
  }, []);

  const handleSelectTimePreset = useCallback((preset: TimeOfDayPreset) => {
    engineRef.current?.setTimePreset(preset);
  }, []);

  const handleScrubTimeHours = useCallback((hours: number) => {
    engineRef.current?.setTimeOfDayHours(hours);
  }, []);

  const handleQuickTravel = useCallback((pointId: string) => {
    engineRef.current?.quickTravel(pointId);
  }, []);

  const handlePrimaryInteract = useCallback(() => {
    engineRef.current?.triggerPrimaryInteraction();
  }, []);

  const handleToggleSprint = useCallback(() => {
    engineRef.current?.toggleSprint();
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleResetCamera = useCallback(() => {
    engineRef.current?.resetCameraBehindPlayer();
  }, []);

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCameraMode();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  }, []);

  const handleInspectCharacter = useCallback((id: CharacterId | null) => {
    engineRef.current?.inspectCharacter(id);
  }, []);

  const handleToggleInspectCloseFace = useCallback(() => {
    engineRef.current?.toggleInspectCloseFace();
  }, []);

  const handleSetInspectPose = useCallback((pose: CharacterInspectPoseId) => {
    engineRef.current?.setInspectPose(pose);
  }, []);

  const handleCycleOutfit = useCallback(() => {
    engineRef.current?.cycleInspectedOutfit();
  }, []);

  const handleSelectDialogueChoice = useCallback((choiceId: string) => {
    engineRef.current?.selectDialogueChoice(choiceId);
  }, []);

  const handleStartActivity = useCallback(
    (npcId: NpcId, activityId: SocialActivityId) => {
      engineRef.current?.startSocialActivity(npcId, activityId);
    },
    [],
  );

  const handlePerformRomanticAction = useCallback(
    (npcId: NpcId, actionId: RomanticInteractionId) => {
      engineRef.current?.performRomanticAction(npcId, actionId);
    },
    [],
  );

  const handleLeaveDialogue = useCallback(() => {
    engineRef.current?.leaveDialogue();
  }, []);

  const handleVisitNpc = useCallback((npcId: NpcId) => {
    engineRef.current?.visitNpc(npcId);
  }, []);

  // Global keyboard shortcuts for Title Start, Relationships [R], Dialogue Exit & Pause [Esc]
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (e.code === 'KeyR' && phaseRef.current === 'playing' && !dialogueOpenRef.current) {
        e.preventDefault();
        setRelationshipsOpen((prev) => !prev);
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (relOpenRef.current) {
          setRelationshipsOpen(false);
          return;
        }
        if (dialogueOpenRef.current && e.code === 'Escape') {
          engineRef.current?.leaveDialogue();
          return;
        }
        if (phaseRef.current === 'playing') {
          handlePause();
        } else if (phaseRef.current === 'paused') {
          handleResume();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStart, handlePause, handleResume]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0e1114]">
      {/* Isolated WebGL canvas mount — React HUD updates never unmount or reset the 3D world */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {phase === 'title' && (
        <TitleScreen
          currentPreset={hud.timePreset}
          hasSavedGame={hud.hasSavedGame}
          lastSavedAt={hud.lastSavedAt}
          onSelectPreset={handleSelectTimePreset}
          onContinue={handleContinue}
          onStart={handleStart}
        />
      )}

      {phase === 'playing' && (
        <WorldHud
          hud={hud}
          onSelectTimePreset={handleSelectTimePreset}
          onScrubTimeHours={handleScrubTimeHours}
          onQuickTravel={handleQuickTravel}
          onPrimaryInteract={handlePrimaryInteract}
          onToggleSprint={handleToggleSprint}
          onJump={handleJump}
          onResetCamera={handleResetCamera}
          onToggleCamera={handleToggleCamera}
          onOpenRelationships={() => setRelationshipsOpen(true)}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onTouchMove={handleTouchMove}
          onInspectCharacter={handleInspectCharacter}
          onToggleInspectCloseFace={handleToggleInspectCloseFace}
          onSetInspectPose={handleSetInspectPose}
          onCycleOutfit={handleCycleOutfit}
        />
      )}

      {phase === 'playing' && hud.activeDialogue && (
        <DialogueOverlay
          dialogue={hud.activeDialogue}
          relationship={hud.relationships[hud.activeDialogue.npcId]}
          onSelectChoice={handleSelectDialogueChoice}
          onStartActivity={handleStartActivity}
          onPerformRomanticAction={handlePerformRomanticAction}
          onLeave={handleLeaveDialogue}
        />
      )}

      {phase === 'playing' && hud.activeCinematicMoment && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-6 pointer-events-none transition-opacity duration-700"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(44, 28, 22, 0.88), rgba(11, 13, 17, 0.96))',
            opacity:
              hud.activeCinematicMoment.progress < 0.16
                ? hud.activeCinematicMoment.progress / 0.16
                : hud.activeCinematicMoment.progress > 0.82
                  ? Math.max(0, (1 - hud.activeCinematicMoment.progress) / 0.18)
                  : 1,
          }}
          data-testid="cinematic-moment-overlay"
        >
          <div className="max-w-lg text-center space-y-3">
            <div className="text-[11px] uppercase tracking-[0.22em] text-[#e5b869]">
              Alder Lane · Evening Moment
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f5f2eb]">
              {hud.activeCinematicMoment.title}
            </h2>
            <p className="text-sm text-[#d6cfc4] leading-relaxed">
              {hud.activeCinematicMoment.subtitle}
            </p>
          </div>
        </div>
      )}

      {phase === 'playing' && relationshipsOpen && !hud.activeDialogue && (
        <RelationshipsModal
          statuses={hud.npcStatuses}
          dayNumber={hud.dayNumber}
          onVisitNpc={handleVisitNpc}
          onClose={() => setRelationshipsOpen(false)}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={handleResume}
          onSaveGame={handleSaveGame}
          onLoadGame={handleLoadGame}
          onUpdateSettings={handleUpdateSettings}
          onToggleMute={handleToggleMute}
          onImportCharacterGlb={handleImportCharacterGlb}
          onResetCharacterAsset={handleResetCharacterAsset}
          onImportEnvironmentGlb={handleImportEnvironmentGlb}
          onResetEnvironmentAsset={handleResetEnvironmentAsset}
          onResetPosition={handleResetPosition}
          onReturnToTitle={handleReturnToTitle}
        />
      )}
    </main>
  );
}
