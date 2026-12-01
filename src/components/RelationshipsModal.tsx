import React from 'react';
import { SOCIAL_ACTIVITIES } from '../gameplay/activities';
import type { NpcId, NpcStatusSummary } from '../gameplay/types';

interface RelationshipsModalProps {
  statuses: NpcStatusSummary[];
  dayNumber: number;
  onVisitNpc: (npcId: NpcId) => void;
  onClose: () => void;
}

export const RelationshipsModal: React.FC<RelationshipsModalProps> = ({
  statuses,
  dayNumber,
  onVisitNpc,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(10, 13, 17, 0.76)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="relationships-modal-title"
      data-testid="relationships-modal"
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] overflow-y-auto rounded-xl border border-white/12 p-5 sm:p-6 shadow-2xl"
        style={{ backgroundColor: '#161a20' }}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
          <div>
            <h2
              id="relationships-modal-title"
              className="font-display text-lg sm:text-xl font-semibold text-[#f5f2eb]"
            >
              Alder Lane Residents
            </h2>
            <p className="text-xs text-[#b5afa4] mt-0.5">
              Day {dayNumber} · Live Schedules &amp; Relationship Progression (3 Levels Each)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close relationships panel"
            className="px-3 py-1.5 rounded-lg border border-white/14 text-xs font-medium text-[#f0ece4] hover:bg-white/8 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          {statuses.map((item) => {
            const rel = item.relationship;
            const stage = item.stageInfo;
            const progressPct = Math.max(4, Math.min(100, rel.points));
            return (
              <div
                key={item.npcId}
                className="rounded-lg border border-white/10 p-4"
                style={{ backgroundColor: 'rgba(255, 255, 255, 0.03)' }}
                data-testid={`rel-card-${item.npcId}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-semibold text-base text-[#f5f2eb]">
                        {item.fullName}
                      </h3>
                      <span className="text-[11px] font-mono-num text-[#b5afa4]">
                        Age {item.age}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#e5b869]/18 text-[#e5b869] border border-[#e5b869]/35">
                        Level {stage.level} · {stage.title}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-rose-400/14 text-rose-200 border border-rose-300/30">
                        {item.moodLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#c7c1b6] mt-1">
                      {item.currentRoom} — <span className="text-[#f5f2eb]">{item.currentActivity}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onVisitNpc(item.npcId);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#e5b869] hover:bg-[#eec67f] text-[#14171c] font-display font-semibold text-xs shrink-0 transition-colors cursor-pointer"
                  >
                    Visit {item.shortName}
                  </button>
                </div>

                {/* Progress Bar & Trust / Respect Readout */}
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] text-[#b5afa4] mb-1">
                    <span>{stage.subtitle}</span>
                    <span className="font-mono-num text-[#f5f2eb] shrink-0 ml-2">
                      {rel.points}/100
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#e5b869] transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 mt-2 text-[11px] text-[#b5afa4]">
                    <span>
                      Trust <strong className="text-[#f5f2eb] font-mono-num">{rel.trustScore}</strong>
                    </span>
                    <span>
                      Respect <strong className="text-[#f5f2eb] font-mono-num">{rel.respectScore}</strong>
                    </span>
                    <span>
                      Friendship <strong className="text-[#f5f2eb] font-mono-num">{rel.friendshipScore}</strong>
                    </span>
                    <span>
                      Attraction <strong className="text-rose-200 font-mono-num">{rel.attractionScore}</strong>
                    </span>
                    <span>
                      Affection <strong className="text-rose-200 font-mono-num">{rel.affectionScore}</strong>
                    </span>
                    <span>
                      Chats <strong className="text-[#f5f2eb] font-mono-num">{rel.conversationsCompleted}</strong>
                    </span>
                  </div>
                </div>

                {/* Unlocked Activities */}
                <div className="mt-2.5 pt-2.5 border-t border-white/8 text-[11px] text-[#bdb7ac]">
                  <span className="text-[#9e988e]">Unlocked: </span>
                  {rel.unlockedActivities
                    .map((id) => SOCIAL_ACTIVITIES[id]?.label ?? id)
                    .join(' · ')}
                  <div className="text-[#e5b869]/90 mt-1">{item.nextUnlockHint}</div>
                </div>

                {/* Recent Memory Note */}
                {rel.memories.length > 0 && (
                  <div className="mt-2 text-[11px] text-[#d6d0c6] italic">
                    Latest memory: “{rel.memories[0]}”
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
