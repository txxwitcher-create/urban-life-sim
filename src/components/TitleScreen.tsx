import React from 'react';
import type { TimeOfDayPreset } from '../world/types';

interface TitleScreenProps {
  currentPreset: TimeOfDayPreset;
  hasSavedGame: boolean;
  lastSavedAt: string | null;
  onSelectPreset: (preset: TimeOfDayPreset) => void;
  onContinue: () => void;
  onStart: () => void;
}

const TIME_OPTIONS: Array<{ id: TimeOfDayPreset; label: string }> = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  currentPreset,
  hasSavedGame,
  lastSavedAt,
  onSelectPreset,
  onContinue,
  onStart,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Subtle left-edge contrast scrim strictly over negative space — zero backdrop-filter */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(100deg, rgba(14,17,20,0.78) 0%, rgba(14,17,20,0.44) 34%, rgba(14,17,20,0.04) 64%, rgba(14,17,20,0.0) 100%)',
        }}
      />

      {/* Upper-Left Architectural Title Lockup & Primary Start CTA */}
      <div className="relative z-10 flex-1 flex items-center px-6 sm:px-12 lg:px-16">
        <div className="max-w-md pointer-events-auto">
          <svg
            viewBox="0 0 460 118"
            className="w-[300px] sm:w-[390px] h-auto mb-5"
            role="img"
            aria-label="Alder Lane"
          >
            <g fill="none" stroke="#e5b869" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 30 H44" strokeOpacity="0.45" />
              <path d="M8 26 V14 H20 V26" />
              <path d="M6 14 H22" />
              <path d="M25 26 V16 L32 10 L39 16 V26" />
              <path d="M44 26 V15 L52 8 L60 15 V26" />
              <path d="M66 20 H128" strokeOpacity="0.35" />
            </g>
            <text
              x="2"
              y="78"
              fill="#f5f2eb"
              fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
              fontWeight="700"
              fontSize="50"
              letterSpacing="0.06em"
            >
              ALDER LANE
            </text>
            <line x1="4" y1="94" x2="215" y2="94" stroke="#e5b869" strokeWidth="1.5" strokeOpacity="0.72" />
            <text
              x="4"
              y="112"
              fill="#d6d0c6"
              fontFamily="'DM Sans', system-ui, sans-serif"
              fontWeight="500"
              fontSize="12.5"
              letterSpacing="0.14em"
            >
              PRIVATE RESIDENTIAL STREET · THREE HOMES
            </text>
          </svg>

          {/* Primary Action CTAs */}
          <div className="flex flex-col items-start gap-4 mt-6">
            {hasSavedGame ? (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-start="true"
                  onClick={onContinue}
                  className="group inline-flex items-center gap-3 px-7 py-3.5 rounded-lg bg-[#e5b869] hover:bg-[#eec67f] active:scale-[0.99] text-[#14171c] font-display font-semibold text-sm sm:text-base tracking-wide transition-colors cursor-pointer shadow-lg"
                >
                  <span>Continue ({lastSavedAt ?? 'Saved'})</span>
                  <svg
                    viewBox="0 0 20 20"
                    className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 10h12M11 5l5 5-5 5" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={onStart}
                  className="px-5 py-3.5 rounded-lg border border-white/18 text-[#f0ece4] hover:border-[#e5b869]/70 font-display font-medium text-sm transition-colors cursor-pointer"
                  style={{ backgroundColor: 'rgba(18, 22, 27, 0.85)' }}
                >
                  New Simulation
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="group inline-flex items-center gap-3 px-7 py-3.5 rounded-lg bg-[#e5b869] hover:bg-[#eec67f] active:scale-[0.99] text-[#14171c] font-display font-semibold text-sm sm:text-base tracking-wide transition-colors cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5f2eb]"
              >
                <span>Enter Alder Lane</span>
                <svg
                  viewBox="0 0 20 20"
                  className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 10h12M11 5l5 5-5 5" />
                </svg>
              </button>
            )}

            {/* Time of Day Atmosphere Preview Switcher */}
            <div className="flex flex-col gap-2">
              <span className="text-xs text-[#c7c1b6] tracking-wide">
                Lighting Atmosphere
              </span>
              <div
                className="inline-flex items-center gap-1 p-1 rounded-lg border border-white/10"
                style={{ backgroundColor: 'rgba(18, 22, 27, 0.86)' }}
                role="group"
                aria-label="Preview lighting time of day"
              >
                {TIME_OPTIONS.map((opt) => {
                  const active = currentPreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectPreset(opt.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#e5b869] text-[#14171c]'
                          : 'text-[#d9d4ca] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Single flat borderless control hint in bottom safe margin */}
      <div className="relative z-10 px-6 sm:px-12 lg:px-16 pb-6 flex items-center justify-between text-xs text-[#d6d0c6]/85">
        <p className="tracking-wide">
          WASD Move · Shift Sprint · Drag Look · E Interact &amp; Talk · R Residents · Esc Save &amp; Pause
        </p>
      </div>
    </div>
  );
};
