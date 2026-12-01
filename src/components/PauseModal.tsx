import React, { useRef, useState } from 'react';
import type { WorldHudSnapshot } from '../world/types';
import type { PlayerSettings } from '../gameplay/types';
import type { CharacterId } from '../characters/types';
import { GRAPHICS_PRESET_ORDER, GRAPHICS_PRESETS } from '../gameplay/graphics';
import {
  CHARACTER_ASSET_ORDER,
  CHARACTER_ASSET_REQUIREMENTS,
  CHARACTER_REFERENCE_SHEET_URL,
} from '../assets/assetPipeline';
import {
  ASSET_DIRECTORY_LAYOUT,
  ENVIRONMENT_ASSET_ORDER,
  ENVIRONMENT_ASSET_SPECS,
  type EnvironmentAssetSlotId,
} from '../assets/environmentAssetPipeline';
import { formatClockTime } from '../world/dayNight';

interface PauseModalProps {
  hud: WorldHudSnapshot;
  onResume: () => void;
  onSaveGame: () => void;
  onLoadGame: () => void;
  onUpdateSettings: (partial: Partial<PlayerSettings>) => void;
  onToggleMute: () => void;
  onImportCharacterGlb: (characterId: CharacterId, file: File) => void;
  onResetCharacterAsset: (characterId: CharacterId) => void;
  onImportEnvironmentGlb: (slotId: EnvironmentAssetSlotId, file: File) => void;
  onResetEnvironmentAsset: (slotId: EnvironmentAssetSlotId) => void;
  onResetPosition: () => void;
  onReturnToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onSaveGame,
  onLoadGame,
  onUpdateSettings,
  onToggleMute,
  onImportCharacterGlb,
  onResetCharacterAsset,
  onImportEnvironmentGlb,
  onResetEnvironmentAsset,
  onResetPosition,
  onReturnToTitle,
}) => {
  const [tab, setTab] = useState<'menu' | 'settings' | 'assets'>('menu');
  const [assetsSubTab, setAssetsSubTab] = useState<'characters' | 'environment'>('characters');
  const fileInputRefs = useRef<Partial<Record<CharacterId, HTMLInputElement | null>>>({});
  const envFileInputRefs = useRef<
    Partial<Record<EnvironmentAssetSlotId, HTMLInputElement | null>>
  >({});
  const activeGraphics = GRAPHICS_PRESETS[hud.settings.graphicsQuality];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 13, 17, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      data-testid="pause-modal"
    >
      <div
        className={`w-full ${tab === 'assets' ? 'max-w-2xl' : 'max-w-md'} rounded-xl border border-white/12 p-5 sm:p-6 shadow-2xl max-h-[88vh] overflow-y-auto transition-[max-width] duration-200`}
        style={{ backgroundColor: '#161a20' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 sm:gap-3">
          <div>
            <h2
              id="pause-modal-title"
              className="font-display text-xl font-semibold text-[#f5f2eb]"
            >
              Alder Lane Paused
            </h2>
            <p className="text-xs text-[#bdb7ac] mt-0.5">
              Day {hud.dayNumber} · {formatClockTime(hud.timeOfDayHours)} · {hud.roomLabel}
            </p>
          </div>
          <div className="flex items-center gap-1 p-0.5 rounded-lg border border-white/12 shrink-0 self-start">
            <button
              type="button"
              onClick={() => setTab('menu')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                tab === 'menu' ? 'bg-[#e5b869] text-[#14171c]' : 'text-[#c7c1b6] hover:text-white'
              }`}
            >
              Menu
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              data-testid="pause-settings-tab"
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                tab === 'settings'
                  ? 'bg-[#e5b869] text-[#14171c]'
                  : 'text-[#c7c1b6] hover:text-white'
              }`}
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setTab('assets')}
              data-testid="pause-assets-tab"
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                tab === 'assets'
                  ? 'bg-[#e5b869] text-[#14171c]'
                  : 'text-[#c7c1b6] hover:text-white'
              }`}
            >
              3D Assets
            </button>
          </div>
        </div>

        {tab === 'menu' ? (
          <>
            {/* Save & Load Status */}
            <div className="mt-4 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="text-[#9e988e]">Save Status</span>
                <span className="text-[#e5b869] font-mono-num" data-testid="save-status-text">
                  {hud.hasSavedGame
                    ? `Saved ${hud.lastSavedAt ?? 'locally'}`
                    : 'No save stored yet'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onSaveGame}
                  data-testid="pause-save-btn"
                  className="py-2.5 px-3 rounded-lg border border-[#e5b869]/60 bg-[#e5b869]/12 hover:bg-[#e5b869]/22 text-[#f5f2eb] font-medium text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  Save Game
                </button>
                <button
                  type="button"
                  disabled={!hud.hasSavedGame}
                  onClick={onLoadGame}
                  data-testid="pause-load-btn"
                  className={`py-2.5 px-3 rounded-lg border text-xs sm:text-sm font-medium transition-colors ${
                    hud.hasSavedGame
                      ? 'border-white/16 hover:bg-white/8 text-[#f0ece4] cursor-pointer'
                      : 'border-white/8 text-[#6e6a63] cursor-not-allowed'
                  }`}
                >
                  Load Save
                </button>
              </div>
            </div>

            {/* Concise Controls Reference */}
            <div className="mt-4 pt-4 border-t border-white/10 text-xs text-[#c7c1b6] space-y-1.5">
              <div className="flex justify-between">
                <span>Move / Sprint / Jump</span>
                <span className="font-mono-num text-[#f5f2eb]">WASD · Shift · Space</span>
              </div>
              <div className="flex justify-between">
                <span>Interact / Talk / Sit / Door</span>
                <span className="font-mono-num text-[#f5f2eb]">E</span>
              </div>
              <div className="flex justify-between">
                <span>Orbit / Reset Camera</span>
                <span className="font-mono-num text-[#f5f2eb]">Drag · Q/C · F</span>
              </div>
              <div className="flex justify-between">
                <span>Residents &amp; Bonds</span>
                <span className="font-mono-num text-[#f5f2eb]">R</span>
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-col gap-2 mt-5">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-2.5 px-4 rounded-lg bg-[#e5b869] hover:bg-[#eec67f] text-[#14171c] font-display font-semibold text-sm transition-colors cursor-pointer"
              >
                Resume Simulation
              </button>
              <button
                type="button"
                onClick={onResetPosition}
                className="w-full py-2 px-4 rounded-lg border border-white/14 hover:bg-white/6 text-[#f0ece4] font-medium text-sm transition-colors cursor-pointer"
              >
                Return to Alder Lane Street
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="w-full py-2 px-4 rounded-lg text-[#bdb7ac] hover:text-white text-sm transition-colors cursor-pointer"
              >
                Title Screen
              </button>
            </div>
          </>
        ) : tab === 'settings' ? (
          <div className="mt-4 pt-4 border-t border-white/10 space-y-4 text-xs sm:text-sm">
            {/* GRAPHICS QUALITY (Android & Desktop Performance Presets) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[#f0ece4] font-medium">Graphics Quality</span>
                <span className="text-[11px] text-[#e5b869] font-medium">
                  {activeGraphics.label}
                </span>
              </div>
              <div
                className="grid grid-cols-3 gap-1.5"
                role="group"
                aria-label="Graphics quality preset"
              >
                {GRAPHICS_PRESET_ORDER.map((presetId) => {
                  const preset = GRAPHICS_PRESETS[presetId];
                  const active = hud.settings.graphicsQuality === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`graphics-preset-${preset.id}`}
                      onClick={() => onUpdateSettings({ graphicsQuality: preset.id })}
                      className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#e5b869] text-[#14171c] font-semibold'
                          : 'border border-white/14 text-[#c7c1b6] hover:text-white hover:bg-white/6'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#9e988e] mt-1.5 leading-snug">
                {activeGraphics.description}
              </p>
            </div>

            {/* CAMERA CONTROLS */}
            <div className="pt-3 border-t border-white/10 space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="cam-sens-slider" className="text-[#f0ece4]">
                    Camera Sensitivity
                  </label>
                  <span className="font-mono-num text-[#e5b869]">
                    {hud.settings.cameraSensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  id="cam-sens-slider"
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={hud.settings.cameraSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({ cameraSensitivity: parseFloat(e.target.value) })
                  }
                  className="alder-slider w-full"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="cam-dist-slider" className="text-[#f0ece4]">
                    Camera Distance
                  </label>
                  <span className="font-mono-num text-[#e5b869]">
                    {Math.round(hud.settings.cameraDistanceScale * 100)}%
                  </span>
                </div>
                <input
                  id="cam-dist-slider"
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={hud.settings.cameraDistanceScale}
                  onChange={(e) =>
                    onUpdateSettings({ cameraDistanceScale: parseFloat(e.target.value) })
                  }
                  className="alder-slider w-full"
                />
              </div>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-[#f0ece4]">Invert Camera Vertical Drag</span>
                <input
                  type="checkbox"
                  checked={hud.settings.invertCameraY}
                  onChange={(e) => onUpdateSettings({ invertCameraY: e.target.checked })}
                  className="w-4 h-4 accent-[#e5b869]"
                />
              </label>
            </div>

            {/* AUDIO MIX (5 Independent Channels + Mute) */}
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#f0ece4] font-medium">Audio Mixer</span>
                <button
                  type="button"
                  onClick={onToggleMute}
                  data-testid="settings-mute-btn"
                  className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                    hud.isMuted
                      ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                      : 'border border-white/14 text-[#c7c1b6] hover:text-white'
                  }`}
                >
                  {hud.isMuted ? 'Audio Muted' : 'Mute All'}
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="audio-master-slider" className="text-[#f0ece4]">
                    Master Volume
                  </label>
                  <span className="font-mono-num text-[#e5b869]">
                    {Math.round(hud.settings.masterVolume * 100)}%
                  </span>
                </div>
                <input
                  id="audio-master-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={hud.settings.masterVolume}
                  onChange={(e) =>
                    onUpdateSettings({ masterVolume: parseFloat(e.target.value) })
                  }
                  className="alder-slider w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1 text-[11px]">
                    <label htmlFor="audio-music-slider" className="text-[#c7c1b6]">
                      Music
                    </label>
                    <span className="font-mono-num text-[#e5b869]">
                      {Math.round(hud.settings.musicVolume * 100)}%
                    </span>
                  </div>
                  <input
                    id="audio-music-slider"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={hud.settings.musicVolume}
                    onChange={(e) =>
                      onUpdateSettings({ musicVolume: parseFloat(e.target.value) })
                    }
                    className="alder-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1 text-[11px]">
                    <label htmlFor="audio-env-slider" className="text-[#c7c1b6]">
                      Ambient
                    </label>
                    <span className="font-mono-num text-[#e5b869]">
                      {Math.round(hud.settings.environmentVolume * 100)}%
                    </span>
                  </div>
                  <input
                    id="audio-env-slider"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={hud.settings.environmentVolume}
                    onChange={(e) =>
                      onUpdateSettings({ environmentVolume: parseFloat(e.target.value) })
                    }
                    className="alder-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1 text-[11px]">
                    <label htmlFor="audio-sfx-slider" className="text-[#c7c1b6]">
                      SFX &amp; Foley
                    </label>
                    <span className="font-mono-num text-[#e5b869]">
                      {Math.round(hud.settings.sfxVolume * 100)}%
                    </span>
                  </div>
                  <input
                    id="audio-sfx-slider"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={hud.settings.sfxVolume}
                    onChange={(e) =>
                      onUpdateSettings({ sfxVolume: parseFloat(e.target.value) })
                    }
                    className="alder-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1 text-[11px]">
                    <label htmlFor="audio-voice-slider" className="text-[#c7c1b6]">
                      Voices
                    </label>
                    <span className="font-mono-num text-[#e5b869]">
                      {Math.round(hud.settings.voiceVolume * 100)}%
                    </span>
                  </div>
                  <input
                    id="audio-voice-slider"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={hud.settings.voiceVolume}
                    onChange={(e) =>
                      onUpdateSettings({ voiceVolume: parseFloat(e.target.value) })
                    }
                    className="alder-slider w-full"
                  />
                </div>
              </div>
            </div>

            {/* GAMEPLAY & TOUCH CONTROLS */}
            <div className="pt-3 border-t border-white/10 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-[#f0ece4]">Dynamic Time &amp; Daily Routines</span>
                <input
                  type="checkbox"
                  checked={hud.settings.dynamicTimeFlow}
                  onChange={(e) => onUpdateSettings({ dynamicTimeFlow: e.target.checked })}
                  className="w-4 h-4 accent-[#e5b869]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-[#f0ece4]">Autosave Progress</span>
                <input
                  type="checkbox"
                  checked={hud.settings.autosaveEnabled}
                  onChange={(e) => onUpdateSettings({ autosaveEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#e5b869]"
                />
              </label>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[#f0ece4]">Touch Controls</span>
                <div className="flex items-center gap-1">
                  {(['auto', 'always', 'hidden'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSettings({ touchControlsMode: mode })}
                      className={`px-2.5 py-1 rounded text-xs capitalize cursor-pointer ${
                        hud.settings.touchControlsMode === mode
                          ? 'bg-[#e5b869] text-[#14171c] font-semibold'
                          : 'border border-white/14 text-[#c7c1b6]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-2.5 px-4 rounded-lg bg-[#e5b869] hover:bg-[#eec67f] text-[#14171c] font-display font-semibold text-sm transition-colors cursor-pointer"
              >
                Done &amp; Resume
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 pt-4 border-t border-white/10 space-y-4 text-xs" data-testid="pause-assets-panel">
            {/* Characters / Environment Asset Sub-Tabs */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg border border-white/12 bg-[#11151a]">
                <button
                  type="button"
                  onClick={() => setAssetsSubTab('characters')}
                  data-testid="assets-subtab-characters"
                  className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    assetsSubTab === 'characters'
                      ? 'bg-[#e5b869] text-[#14171c] font-semibold'
                      : 'text-[#c7c1b6] hover:text-white'
                  }`}
                >
                  Characters (4)
                </button>
                <button
                  type="button"
                  onClick={() => setAssetsSubTab('environment')}
                  data-testid="assets-subtab-environment"
                  className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    assetsSubTab === 'environment'
                      ? 'bg-[#e5b869] text-[#14171c] font-semibold'
                      : 'text-[#c7c1b6] hover:text-white'
                  }`}
                >
                  Environment (6)
                </button>
              </div>
              <span className="text-[11px] text-[#9e988e]">
                Manifest: <span className="font-mono-num text-[#c7c1b6]">/assets/manifest.json</span>
              </span>
            </div>

            {assetsSubTab === 'characters' ? (
              <>
            {/* Approved Visual Design Reference Sheet */}
            <div className="rounded-lg border border-white/10 bg-[#11151a] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-white/10">
                <span className="font-medium text-[#f5f2eb]">
                  Character Visual Target Reference
                </span>
                <span className="text-[11px] text-[#e5b869]">
                  Locked Project Ages: 26 · 35 · 35 · 30
                </span>
              </div>
              <img
                src={CHARACTER_REFERENCE_SHEET_URL}
                alt="Approved realistic 4-character reference sheet"
                className="w-full max-h-64 object-contain block bg-[#0c0f13]"
              />
              <p className="px-3 py-2 text-[11px] text-[#b4aea3] leading-relaxed">
                External photorealistic <span className="font-mono-num text-[#f0ece4]">.glb</span> human character files are not bundled in the repository yet, so the built-in procedural rigs remain active until compatible rigged <span className="font-mono-num text-[#f0ece4]">.glb/.gltf</span> models (Mixamo, ReadyPlayerMe, CC4, or Rigify humanoid + ARKit morphs) are placed in <span className="font-mono-num text-[#f0ece4]">/public/assets/models/characters/</span> or imported below.
              </p>
            </div>

            {/* 4 Locked Character Asset Slots */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CHARACTER_ASSET_ORDER.map((charId) => {
                const spec = CHARACTER_ASSET_REQUIREMENTS[charId];
                const status = hud.characterAssets[charId];
                const isLoaded = status?.state === 'loaded_glb';
                const isLoading = status?.state === 'loading';
                const isError = status?.state === 'error';
                const clipCount = Object.keys(status?.detectedClips ?? {}).length;

                return (
                  <div
                    key={charId}
                    data-testid={`asset-slot-${charId}`}
                    className="rounded-lg border border-white/10 bg-[#12161c] p-3 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display font-semibold text-sm text-[#f5f2eb]">
                            {spec.displayName} · {spec.lockedAge}
                          </div>
                          <div className="text-[11px] text-[#9e988e]">{spec.role}</div>
                        </div>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-medium border ${
                            isLoaded
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                              : isError
                                ? 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                                : 'border-[#e5b869]/35 bg-[#e5b869]/10 text-[#e5b869]'
                          }`}
                        >
                          {isLoaded
                            ? 'GLB Loaded'
                            : isLoading
                              ? 'Loading…'
                              : isError
                                ? 'Load Error'
                                : 'Procedural Fallback'}
                        </span>
                      </div>

                      <p className="mt-2 text-[11px] text-[#bdb7ac] leading-snug">
                        {spec.appearanceSummary}
                      </p>

                      <div className="mt-2 text-[10px] text-[#8d8880] space-y-0.5">
                        <div>
                          Static path:{' '}
                          <span className="font-mono-num text-[#c7c1b6]">{spec.expectedPath}</span>
                        </div>
                        <div>
                          Target height:{' '}
                          <span className="font-mono-num text-[#c7c1b6]">
                            {spec.targetHeightMeters.toFixed(2)}m
                          </span>{' '}
                          · {spec.recommendedPolyBudget}
                        </div>
                        {isLoaded && status && (
                          <div className="text-emerald-300/90 pt-0.5">
                            {status.sourceLabel} · {status.meshCount} meshes · {status.boneCount}{' '}
                            bones · {clipCount} clips · {status.detectedMorphCount} morphs
                          </div>
                        )}
                        {isError && status?.errorMessage && (
                          <div className="text-rose-300 pt-0.5">{status.errorMessage}</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <input
                        ref={(el) => {
                          fileInputRefs.current[charId] = el;
                        }}
                        type="file"
                        accept=".glb,.gltf"
                        className="hidden"
                        data-testid={`asset-file-input-${charId}`}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            onImportCharacterGlb(charId, file);
                          }
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => fileInputRefs.current[charId]?.click()}
                        data-testid={`asset-import-btn-${charId}`}
                        className="flex-1 py-1.5 px-2.5 rounded-md border border-[#e5b869]/55 bg-[#e5b869]/12 hover:bg-[#e5b869]/22 text-[#f5f2eb] font-medium text-[11px] transition-colors cursor-pointer"
                      >
                        {isLoaded ? 'Replace .GLB' : 'Import .GLB / .glTF'}
                      </button>
                      {isLoaded && (
                        <button
                          type="button"
                          onClick={() => onResetCharacterAsset(charId)}
                          className="py-1.5 px-2.5 rounded-md border border-white/14 hover:bg-white/8 text-[#c7c1b6] text-[11px] transition-colors cursor-pointer"
                        >
                          Revert
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
              </>
            ) : (
              <>
                {/* Clean Asset Directory Architecture */}
                <div className="rounded-lg border border-white/10 bg-[#11151a] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-[#f5f2eb]">
                      Environment &amp; World GLB Asset Structure
                    </span>
                    <span className="text-[11px] text-[#e5b869]">
                      3 Buildings · Zero External GLBs Bundled
                    </span>
                  </div>
                  <p className="text-[11px] text-[#b4aea3] leading-relaxed">
                    External prop, vehicle, furniture, and foliage{' '}
                    <span className="font-mono-num text-[#f0ece4]">.glb/.gltf</span> packs are not
                    bundled in the repository yet. Upgraded procedural architecture, bundled
                    seamless PBR textures, and instanced landscaping remain active until optional{' '}
                    <span className="font-mono-num text-[#f0ece4]">.glb</span> assets are registered
                    in <span className="font-mono-num text-[#f0ece4]">/public/assets/manifest.json</span>{' '}
                    or imported into any live slot below.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                    {Object.entries(ASSET_DIRECTORY_LAYOUT).map(([key, dir]) => (
                      <div
                        key={key}
                        className="rounded border border-white/8 bg-[#151a21] px-2 py-1 text-[10px] font-mono-num text-[#c7c1b6] truncate"
                      >
                        {dir}
                      </div>
                    ))}
                  </div>
                </div>

                {/* 6 Swappable Environment GLB Slots */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ENVIRONMENT_ASSET_ORDER.map((slotId) => {
                    const spec = ENVIRONMENT_ASSET_SPECS[slotId];
                    const status = hud.environmentAssets[slotId];
                    const isLoaded = status?.state === 'loaded_glb';
                    const isLoading = status?.state === 'loading';
                    const isError = status?.state === 'error';

                    return (
                      <div
                        key={slotId}
                        data-testid={`env-asset-slot-${slotId}`}
                        className="rounded-lg border border-white/10 bg-[#12161c] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-display font-semibold text-sm text-[#f5f2eb]">
                                {spec.displayName}
                              </div>
                              <div className="text-[11px] text-[#9e988e]">
                                {spec.locationLabel}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-medium border ${
                                isLoaded
                                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                                  : isError
                                    ? 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                                    : 'border-[#e5b869]/35 bg-[#e5b869]/10 text-[#e5b869]'
                              }`}
                            >
                              {isLoaded
                                ? 'GLB Loaded'
                                : isLoading
                                  ? 'Loading…'
                                  : isError
                                    ? 'Load Error'
                                    : 'Procedural Geometry'}
                            </span>
                          </div>

                          <p className="mt-2 text-[11px] text-[#bdb7ac] leading-snug">
                            {spec.notes}
                          </p>

                          <div className="mt-2 text-[10px] text-[#8d8880] space-y-0.5">
                            <div>
                              Static path:{' '}
                              <span className="font-mono-num text-[#c7c1b6]">
                                {spec.expectedPath}
                              </span>
                            </div>
                            <div>
                              Footprint:{' '}
                              <span className="font-mono-num text-[#c7c1b6]">
                                {spec.targetWidth.toFixed(1)}×{spec.targetHeight.toFixed(1)}×
                                {spec.targetDepth.toFixed(1)}m
                              </span>{' '}
                              · {spec.recommendedPolyBudget}
                            </div>
                            {isLoaded && status && (
                              <div className="text-emerald-300/90 pt-0.5">
                                {status.sourceLabel} · {status.meshCount} meshes · ~
                                {status.triangleEstimate.toLocaleString()} tris
                              </div>
                            )}
                            {isError && status?.errorMessage && (
                              <div className="text-rose-300 pt-0.5">{status.errorMessage}</div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <input
                            ref={(el) => {
                              envFileInputRefs.current[slotId] = el;
                            }}
                            type="file"
                            accept=".glb,.gltf"
                            className="hidden"
                            data-testid={`env-asset-file-input-${slotId}`}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                onImportEnvironmentGlb(slotId, file);
                              }
                              e.target.value = '';
                            }}
                          />
                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => envFileInputRefs.current[slotId]?.click()}
                            data-testid={`env-asset-import-btn-${slotId}`}
                            className="flex-1 py-1.5 px-2.5 rounded-md border border-[#e5b869]/55 bg-[#e5b869]/12 hover:bg-[#e5b869]/22 text-[#f5f2eb] font-medium text-[11px] transition-colors cursor-pointer"
                          >
                            {isLoaded ? 'Replace .GLB' : 'Import .GLB / .glTF'}
                          </button>
                          {isLoaded && (
                            <button
                              type="button"
                              onClick={() => onResetEnvironmentAsset(slotId)}
                              className="py-1.5 px-2.5 rounded-md border border-white/14 hover:bg-white/8 text-[#c7c1b6] text-[11px] transition-colors cursor-pointer"
                            >
                              Revert
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <div className="pt-1">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-2.5 px-4 rounded-lg bg-[#e5b869] hover:bg-[#eec67f] text-[#14171c] font-display font-semibold text-sm transition-colors cursor-pointer"
              >
                Done &amp; Resume
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
