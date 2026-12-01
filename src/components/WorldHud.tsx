import React, { useEffect, useRef, useState } from 'react';
import type { TimeOfDayPreset, WorldHudSnapshot } from '../world/types';
import type { CharacterId } from '../characters/types';
import type { CharacterInspectPoseId } from '../characters/CharacterManager';
import { CHARACTER_LIST } from '../characters/characterRegistry';
import { formatClockTime } from '../world/dayNight';
import { QUICK_TRAVEL_POINTS } from '../world/WorldEngine';

interface WorldHudProps {
  hud: WorldHudSnapshot;
  onSelectTimePreset: (preset: TimeOfDayPreset) => void;
  onScrubTimeHours: (hours: number) => void;
  onQuickTravel: (pointId: string) => void;
  onPrimaryInteract: () => void;
  onToggleSprint: () => void;
  onJump: () => void;
  onResetCamera: () => void;
  onToggleCamera: () => void;
  onOpenRelationships: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onTouchMove: (x: number, y: number) => void;
  onInspectCharacter: (id: CharacterId | null) => void;
  onToggleInspectCloseFace: () => void;
  onSetInspectPose: (pose: CharacterInspectPoseId) => void;
  onCycleOutfit: () => void;
}

const TIME_PRESETS: Array<{ id: TimeOfDayPreset; label: string }> = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

const INSPECT_POSES: Array<{ id: CharacterInspectPoseId; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'warm_smile', label: 'Smile' },
  { id: 'talking', label: 'Gesture' },
  { id: 'sitting', label: 'Sit' },
];

export const WorldHud: React.FC<WorldHudProps> = ({
  hud,
  onSelectTimePreset,
  onScrubTimeHours,
  onQuickTravel,
  onPrimaryInteract,
  onToggleSprint,
  onJump,
  onResetCamera,
  onToggleCamera,
  onOpenRelationships,
  onToggleMute,
  onPause,
  onTouchMove,
  onInspectCharacter,
  onToggleInspectCloseFace,
  onSetInspectPose,
  onCycleOutfit,
}) => {
  const [dockExpanded, setDockExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true,
  );
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const stickRef = useRef<HTMLDivElement | null>(null);
  const activeStickPointer = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 640) {
        setDockExpanded(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleStickStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeStickPointer.current = e.pointerId;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeStickPointer.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeStickPointer.current !== e.pointerId) return;
    e.stopPropagation();
    activeStickPointer.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onTouchMove(0, 0);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onTouchMove(dx / maxR, -dy / maxR);
  };

  const inDialogue = Boolean(hud.activeDialogue);
  const showTouchControls =
    !inDialogue &&
    !hud.inspectedCharacter &&
    hud.settings.touchControlsMode !== 'hidden';
  const touchVisibilityClass =
    hud.settings.touchControlsMode === 'always' ? 'flex' : 'flex sm:hidden';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* TOP BAR CLUSTER: Top-Left Location & Time | Top-Right Utility Icons */}
      <div className="flex items-start justify-between p-2.5 sm:p-5 gap-2 sm:gap-3">
        {/* Top-Left Minimalist Location / Character / Activity Plaque */}
        <div
          className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg border border-white/10 shadow-md min-w-0 flex-1 max-w-[186px] sm:max-w-xs"
          style={{ backgroundColor: 'rgba(18, 22, 27, 0.88)' }}
          data-testid="hud-location"
        >
          {hud.inspectedCharacter ? (
            <>
              <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#c7c1b6] truncate">
                <span className="truncate">{hud.inspectedCharacter.roleLabel}</span>
                <span className="font-mono-num text-[11px] text-[#e5b869] shrink-0">
                  Age {hud.inspectedCharacter.age}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 sm:gap-3 mt-0.5">
                <span className="font-display font-semibold text-xs sm:text-base text-[#f5f2eb] truncate">
                  {hud.inspectedCharacter.fullName}
                </span>
                <span className="text-[11px] text-[#c7c1b6] truncate">
                  {hud.inspectedCharacter.outfitLabel}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-[#c7c1b6] truncate">
                <span className="truncate">{hud.buildingLabel}</span>
                <span className="font-mono-num text-[10px] sm:text-[11px] text-[#9e988e] shrink-0">
                  Day {hud.dayNumber}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 sm:gap-3 mt-0.5">
                <span className="font-display font-semibold text-xs sm:text-base text-[#f5f2eb] truncate">
                  {hud.activeInteraction ? hud.activeInteraction.label : hud.roomLabel}
                </span>
                <span className="font-mono-num text-[11px] sm:text-xs text-[#e5b869] whitespace-nowrap shrink-0">
                  {formatClockTime(hud.timeOfDayHours)}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Top-Right Compact Utility Icon Buttons */}
        <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenRelationships();
            }}
            aria-label="Residents and relationships"
            title="Residents & Relationships [R]"
            data-testid="hud-relationships-btn"
            className="h-9 px-2.5 sm:h-10 sm:px-3 rounded-lg border border-white/12 flex items-center gap-1.5 text-[#f0ece4] hover:border-[#e5b869]/70 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(18, 22, 27, 0.88)' }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#e5b869]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span className="hidden sm:inline text-xs font-medium">Residents</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCamera();
            }}
            aria-label={
              hud.cameraMode === 'third-person'
                ? 'Switch to close-shoulder camera'
                : 'Switch to wide third-person camera'
            }
            title="Camera View [V]"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-white/12 flex items-center justify-center text-[#f0ece4] hover:border-[#e5b869]/70 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(18, 22, 27, 0.88)' }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-4.5 sm:h-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.isMuted ? 'Unmute audio' : 'Mute audio'}
            title={hud.isMuted ? 'Unmute [M]' : 'Mute [M]'}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-white/12 flex items-center justify-center text-[#f0ece4] hover:border-[#e5b869]/70 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(18, 22, 27, 0.88)' }}
          >
            {hud.isMuted ? (
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#c7c1b6]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-4.5 sm:h-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause, save and settings"
            title="Pause, Save & Settings [Esc]"
            data-testid="hud-pause-btn"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-white/12 flex items-center justify-center text-[#f0ece4] hover:border-[#e5b869]/70 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(18, 22, 27, 0.88)' }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-4.5 sm:h-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="6" y="4" width="4" height="16" />
              <rect x="14" y="4" width="4" height="16" />
            </svg>
          </button>
        </div>
      </div>

      {/* ACTIVITY & RELATIONSHIP TOAST NOTIFICATION */}
      {hud.toast && (
        <div
          className="fixed left-1/2 -translate-x-1/2 top-18 sm:top-5 z-20 pointer-events-none max-w-[90vw] sm:max-w-md"
          role="status"
          aria-live="polite"
          data-testid="hud-toast"
        >
          <div
            className={`px-4 py-2.5 rounded-lg border shadow-xl ${
              hud.toast.accent === 'green'
                ? 'border-emerald-400/55'
                : 'border-[#e5b869]/55'
            }`}
            style={{ backgroundColor: 'rgba(18, 22, 27, 0.94)' }}
          >
            <div className="text-xs sm:text-sm font-display font-semibold text-[#f5f2eb]">
              {hud.toast.title}
            </div>
            {hud.toast.detail && (
              <div className="text-[11px] sm:text-xs text-[#cbc5ba] mt-0.5 leading-snug">
                {hud.toast.detail}
              </div>
            )}
          </div>
        </div>
      )}

      {/* UNIVERSAL CONTEXTUAL INTERACTION PROMPT (Desktop / Tablet Center-Bottom) */}
      {!inDialogue && hud.contextualPrompt && (
        <div
          className={`hidden sm:block fixed left-1/2 -translate-x-1/2 z-20 pointer-events-auto transition-all ${
            dockExpanded ? 'bottom-40' : 'bottom-16'
          }`}
        >
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPrimaryInteract();
            }}
            data-testid="contextual-interact-btn"
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg border border-[#e5b869]/80 text-[#f5f2eb] shadow-xl hover:border-[#e5b869] active:scale-[0.98] transition-transform cursor-pointer"
            style={{ backgroundColor: 'rgba(20, 24, 30, 0.94)' }}
          >
            <span className="font-mono-num text-xs font-semibold px-1.5 py-0.5 rounded bg-[#e5b869] text-[#14171c]">
              E
            </span>
            <div className="text-left">
              <div className="text-sm font-medium leading-tight whitespace-nowrap">
                {hud.contextualPrompt.verb} {hud.contextualPrompt.label}
              </div>
              {hud.contextualPrompt.subtitle && (
                <div className="text-[11px] text-[#c7c1b6] leading-tight mt-0.5">
                  {hud.contextualPrompt.subtitle}
                </div>
              )}
            </div>
          </button>
        </div>
      )}

      {/* MOBILE / ANDROID LEFT-SIDE VIRTUAL ANALOG JOYSTICK (Safe inset from Android gesture bar) */}
      {showTouchControls && !dockExpanded && (
        <div
          className={`${touchVisibilityClass} fixed bottom-12 left-5 z-10 pointer-events-auto flex-col items-center`}
        >
          <div
            ref={stickRef}
            onPointerDown={handleStickStart}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickEnd}
            onPointerCancel={handleStickEnd}
            aria-label="Movement analog joystick"
            role="slider"
            aria-valuemin={-1}
            aria-valuemax={1}
            aria-valuenow={0}
            className={`w-28 h-28 rounded-full border flex items-center justify-center relative touch-none shadow-lg transition-colors ${
              knobOffset.x !== 0 || knobOffset.y !== 0
                ? 'border-[#e5b869]/75'
                : 'border-white/24'
            }`}
            style={{ backgroundColor: 'rgba(18, 22, 27, 0.68)' }}
          >
            {/* Subtle cardinal direction markers */}
            <span className="absolute top-2.5 w-1 h-1 rounded-full bg-white/30 pointer-events-none" />
            <span className="absolute bottom-2.5 w-1 h-1 rounded-full bg-white/30 pointer-events-none" />
            <span className="absolute left-2.5 w-1 h-1 rounded-full bg-white/30 pointer-events-none" />
            <span className="absolute right-2.5 w-1 h-1 rounded-full bg-white/30 pointer-events-none" />
            <div className="w-16 h-16 rounded-full border border-white/12 pointer-events-none" />
            <div
              className="w-11 h-11 rounded-full border border-[#f5d393] shadow-md absolute flex items-center justify-center"
              style={{
                backgroundColor: 'rgba(229, 184, 105, 0.92)',
                transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
              }}
            >
              <div className="w-3.5 h-3.5 rounded-full bg-[#14171c]/25 pointer-events-none" />
            </div>
          </div>
        </div>
      )}

      {/* MOBILE / ANDROID RIGHT-SIDE ERGONOMIC ACTION CLUSTER (Safe inset above Android nav edge) */}
      {showTouchControls && !dockExpanded && (
        <div
          className={`${touchVisibilityClass} fixed bottom-20 right-5 z-10 pointer-events-auto flex-col items-end gap-2.5`}
        >
          {/* Prominent Contextual Interaction Button when near Character / Door / Seat / Object */}
          {hud.contextualPrompt && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPrimaryInteract();
              }}
              data-testid="mobile-interact-btn"
              className="px-4 py-3 rounded-xl border border-[#f3d191] bg-[#e5b869] text-[#14171c] font-display font-semibold text-xs shadow-xl active:scale-95 transition-transform cursor-pointer max-w-[54vw] text-right flex items-center gap-2"
            >
              <span className="w-2 h-2 rounded-full bg-[#14171c]/70 shrink-0" />
              <span className="truncate">
                {hud.contextualPrompt.verb} {hud.contextualPrompt.label}
              </span>
            </button>
          )}

          {/* Secondary Ergonomic Touch Buttons: Cam Reset, Run, Jump (outdoors) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onResetCamera();
              }}
              aria-label="Reset camera behind player"
              className="w-12 h-12 rounded-full border border-white/22 text-[10px] font-medium text-[#f0ece4] flex flex-col items-center justify-center gap-0.5 shadow-lg active:scale-95 transition-transform cursor-pointer"
              style={{ backgroundColor: 'rgba(18, 22, 27, 0.86)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#e5b869]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              <span>Cam</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSprint();
              }}
              aria-pressed={hud.isSprinting}
              aria-label="Toggle sprint"
              className={`w-12 h-12 rounded-full border text-[10px] font-semibold flex flex-col items-center justify-center gap-0.5 shadow-lg active:scale-95 transition-transform cursor-pointer ${
                hud.isSprinting
                  ? 'border-[#f3d191] bg-[#e5b869] text-[#14171c]'
                  : 'border-white/22 text-[#f0ece4]'
              }`}
              style={
                hud.isSprinting
                  ? undefined
                  : { backgroundColor: 'rgba(18, 22, 27, 0.86)' }
              }
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
              <span>Run</span>
            </button>

            {!hud.isIndoor && !hud.activeInteraction && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onJump();
                }}
                aria-label="Jump"
                className="w-12 h-12 rounded-full border border-white/22 text-[10px] font-medium text-[#f0ece4] flex flex-col items-center justify-center gap-0.5 shadow-lg active:scale-95 transition-transform cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 22, 27, 0.86)' }}
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#e5b869]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
                <span>Jump</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK (Hidden during Dialogue so live 3D portrait stays unobstructed) */}
      {!inDialogue && (
        <div
          className={`fixed bottom-4 z-10 flex flex-col pointer-events-auto max-w-[94vw] ${
            dockExpanded
              ? 'left-1/2 -translate-x-1/2 items-center'
              : 'right-5 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 items-end sm:items-center'
          }`}
        >
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setDockExpanded((prev) => !prev);
            }}
            aria-expanded={dockExpanded}
            aria-label={dockExpanded ? 'Hide world controls' : 'Show world controls'}
            className={`px-3.5 py-2 sm:py-1 border border-white/14 text-xs sm:text-[11px] font-medium text-[#e6e1d7] hover:text-white transition-colors cursor-pointer whitespace-nowrap ${
              dockExpanded ? 'rounded-t-md border-b-0' : 'rounded-lg shadow-lg'
            }`}
            style={{ backgroundColor: 'rgba(18, 22, 27, 0.9)' }}
          >
            {dockExpanded ? '▾ Hide Controls' : '▴ Time & Map'}
          </button>

          {dockExpanded && (
            <div
              className="px-3 py-2 rounded-lg border border-white/12 shadow-xl flex flex-col gap-1.5"
              style={{ backgroundColor: 'rgba(18, 22, 27, 0.92)' }}
            >
              {/* Row 1: Lighting & Locations */}
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-2 sm:gap-3">
                <div className="flex items-center gap-1" role="group" aria-label="Time of day lighting">
                  {TIME_PRESETS.map((preset) => {
                    const active = hud.timePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectTimePreset(preset.id);
                        }}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#e5b869] text-[#14171c]'
                            : 'text-[#d4cec3] hover:text-white hover:bg-white/8'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="hidden md:flex items-center gap-2 pl-2 border-l border-white/12">
                  <label htmlFor="time-scrubber" className="sr-only">
                    Time of day hour
                  </label>
                  <input
                    id="time-scrubber"
                    type="range"
                    min={0}
                    max={23.9}
                    step={0.1}
                    value={hud.timeOfDayHours}
                    onChange={(e) => onScrubTimeHours(parseFloat(e.target.value))}
                    className="alder-slider w-24"
                  />
                </div>

                <div
                  className="flex items-center gap-1 pl-0 sm:pl-2 sm:border-l border-white/12"
                  role="group"
                  aria-label="Visit neighborhood locations"
                >
                  {QUICK_TRAVEL_POINTS.map((pt) => {
                    const isHere = !hud.inspectedCharacter && hud.buildingId === pt.buildingId;
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onQuickTravel(pt.id);
                        }}
                        title={pt.label}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isHere
                            ? 'bg-white/16 text-[#f5f2eb]'
                            : 'text-[#c2bbb0] hover:text-white hover:bg-white/8'
                        }`}
                      >
                        {pt.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 2: Residents Focus & Camera Reset */}
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-1.5 sm:gap-2 pt-1.5 border-t border-white/10">
                <div className="flex items-center gap-1" role="group" aria-label="Inspect neighborhood characters">
                  <span className="text-[11px] text-[#9b9488] px-1 hidden sm:inline">Cast</span>
                  {CHARACTER_LIST.map((ch) => {
                    const active = hud.inspectedCharacter?.id === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onInspectCharacter(active ? null : ch.id);
                        }}
                        title={`${ch.fullName} (${ch.roleLabel})`}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#e5b869] text-[#14171c]'
                            : 'text-[#d4cec3] hover:text-white hover:bg-white/8'
                        }`}
                      >
                        {ch.shortName}
                      </button>
                    );
                  })}
                </div>

                {hud.inspectedCharacter ? (
                  <div className="flex flex-wrap items-center justify-center gap-1 pl-0 sm:pl-2 sm:border-l border-white/12">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleInspectCloseFace();
                      }}
                      className={`px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        hud.inspectedCharacter.closeFace
                          ? 'bg-white/20 text-[#f5f2eb]'
                          : 'text-[#c2bbb0] hover:text-white hover:bg-white/8'
                      }`}
                    >
                      {hud.inspectedCharacter.closeFace ? 'Full Body' : 'Close-Up'}
                    </button>

                    {INSPECT_POSES.map((p) => {
                      const active = hud.inspectedCharacter?.pose === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSetInspectPose(p.id);
                          }}
                          className={`px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-white/18 text-[#f5f2eb]'
                              : 'text-[#c2bbb0] hover:text-white hover:bg-white/8'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onCycleOutfit();
                      }}
                      className="px-2 py-1 rounded-md text-xs font-medium text-[#d4cec3] hover:text-white hover:bg-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Outfit
                    </button>

                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onInspectCharacter(null);
                      }}
                      className="px-2 py-1 rounded-md text-xs font-medium text-[#e5b869] hover:bg-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Return
                    </button>
                  </div>
                ) : (
                  <div className="hidden sm:flex items-center gap-1 pl-2 border-l border-white/12">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onResetCamera();
                      }}
                      title="Align camera behind Daniel [F]"
                      className="px-2 py-1 rounded-md text-xs font-medium text-[#c2bbb0] hover:text-white hover:bg-white/8 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Reset Cam
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
