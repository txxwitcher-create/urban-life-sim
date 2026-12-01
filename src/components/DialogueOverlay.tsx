import React, { useState } from 'react';
import {
  getRelationshipStageInfo,
  type RomanticInteractionId,
} from '../gameplay/relationships';
import type {
  ActiveDialogueState,
  NpcId,
  RelationshipRecord,
  SocialActivityId,
} from '../gameplay/types';

interface DialogueOverlayProps {
  dialogue: ActiveDialogueState;
  relationship: RelationshipRecord;
  onSelectChoice: (choiceId: string) => void;
  onStartActivity: (npcId: NpcId, activityId: SocialActivityId) => void;
  onPerformRomanticAction: (npcId: NpcId, actionId: RomanticInteractionId) => void;
  onLeave: () => void;
}

export const DialogueOverlay: React.FC<DialogueOverlayProps> = ({
  dialogue,
  relationship,
  onSelectChoice,
  onStartActivity,
  onPerformRomanticAction,
  onLeave,
}) => {
  const [showHistory, setShowHistory] = useState(false);
  const stage = getRelationshipStageInfo(dialogue.npcId, relationship.level);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 pointer-events-none flex justify-center px-3 sm:px-6 pb-5 sm:pb-7"
      role="dialog"
      aria-label={`Conversation with ${dialogue.npcName}`}
      data-testid="dialogue-overlay"
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-white/14 shadow-2xl pointer-events-auto overflow-hidden"
        style={{ backgroundColor: 'rgba(18, 22, 27, 0.94)' }}
      >
        {/* Header: Character Identity, Relationship Stage & Exit */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-white/10">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display font-semibold text-base sm:text-lg text-[#f5f2eb] truncate">
                {dialogue.npcName}
              </h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#e5b869]/18 text-[#e5b869] border border-[#e5b869]/35 whitespace-nowrap">
                Lv {stage.level} · {stage.title}
              </span>
              <span
                className="text-[11px] font-medium px-2 py-0.5 rounded bg-rose-400/14 text-rose-200 border border-rose-300/30 whitespace-nowrap"
                data-testid="dialogue-mood-badge"
              >
                Mood: {dialogue.npcMoodLabel}
              </span>
            </div>
            <div className="text-xs text-[#b5afa4] truncate mt-0.5 flex items-center gap-2 flex-wrap">
              <span>
                {dialogue.npcRole} · {dialogue.topicTitle}
              </span>
              <span className="font-mono-num text-[11px] text-[#c7c1b6]">
                · Trust {relationship.trustScore} · Attraction {relationship.attractionScore} · Affection {relationship.affectionScore}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {dialogue.history.length > 1 && (
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[#d4cec3] hover:text-white border border-white/12 hover:bg-white/8 transition-colors cursor-pointer"
              >
                {showHistory ? 'Hide Log' : 'History'}
              </button>
            )}
            <button
              type="button"
              onClick={onLeave}
              data-testid="dialogue-leave-btn"
              className="px-3 py-1.5 rounded-md text-xs font-medium text-[#f0ece4] hover:bg-white/10 border border-white/14 transition-colors cursor-pointer"
            >
              Leave
            </button>
          </div>
        </div>

        {/* Optional Collapsible Conversation History */}
        {showHistory && (
          <div className="px-4 sm:px-5 py-2.5 border-b border-white/10 max-h-32 overflow-y-auto space-y-1.5 bg-black/25">
            {dialogue.history.map((entry, idx) => (
              <div key={idx} className="text-xs leading-relaxed">
                <span
                  className={
                    entry.isPlayer
                      ? 'font-semibold text-[#e5b869]'
                      : 'font-semibold text-[#f5f2eb]'
                  }
                >
                  {entry.speaker}:{' '}
                </span>
                <span className="text-[#cbc5ba]">{entry.text}</span>
              </div>
            ))}
          </div>
        )}

        {/* Spoken Dialogue Line */}
        <div className="px-4 sm:px-5 pt-3.5 pb-3">
          <p
            className="text-sm sm:text-[15px] leading-relaxed text-[#f5f2eb]"
            data-testid="dialogue-npc-line"
          >
            “{dialogue.npcLine}”
          </p>

          {dialogue.lastFeedback && (
            <div
              className="mt-2.5 text-xs text-[#e5b869] font-medium flex items-center justify-between gap-2"
              data-testid="dialogue-feedback"
            >
              <span>{dialogue.lastFeedback}</span>
              <span className="font-mono-num text-[11px] text-[#c7c1b6]">
                Bond {relationship.points}/100
              </span>
            </div>
          )}
        </div>

        {/* Dialogue Choices OR Post-Reply Activities & Continue */}
        <div className="px-4 sm:px-5 pb-4 space-y-2">
          {!dialogue.isConcluding && dialogue.choices.length > 0 ? (
            <div className="space-y-1.5" role="group" aria-label="Dialogue responses">
              {dialogue.choices.map((choice, idx) => (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => onSelectChoice(choice.id)}
                  data-testid={`dialogue-choice-${idx}`}
                  className="w-full text-left px-3.5 py-2.5 rounded-lg border border-white/12 hover:border-[#e5b869]/75 hover:bg-white/8 text-xs sm:text-sm text-[#f0ece4] transition-colors cursor-pointer flex items-start gap-2.5"
                >
                  <span className="font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white/10 text-[#e5b869] shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-snug">{choice.text}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {dialogue.availableActivities.length > 0 && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#a7a196] mb-1.5">
                    Spend Time Together
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {dialogue.availableActivities.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => onStartActivity(dialogue.npcId, act.id)}
                        data-testid={`activity-btn-${act.id}`}
                        title={act.shortDescription}
                        className="px-3 py-2 rounded-lg border border-[#e5b869]/45 bg-[#e5b869]/12 hover:bg-[#e5b869]/22 text-xs font-medium text-[#f5f2eb] transition-colors cursor-pointer"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={onLeave}
                  className="px-4 py-2 rounded-lg bg-[#e5b869] hover:bg-[#eec67f] text-[#14171c] font-display font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  End Conversation
                </button>
              </div>
            </div>
          )}

          {/* Consensual Adult Affection & Romance Actions */}
          {dialogue.availableRomanticActions.length > 0 && (
            <div className="pt-2 border-t border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-rose-200/80 mb-1.5">
                Affection &amp; Romance
              </div>
              <div className="flex flex-wrap gap-1.5">
                {dialogue.availableRomanticActions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() =>
                      onPerformRomanticAction(dialogue.npcId, act.id as RomanticInteractionId)
                    }
                    data-testid={`romantic-btn-${act.id}`}
                    title={act.shortDescription}
                    className="px-2.5 py-1.5 rounded-lg border border-rose-300/35 bg-rose-400/12 hover:bg-rose-400/24 hover:border-rose-300/65 text-[11px] sm:text-xs font-medium text-rose-100 transition-colors cursor-pointer"
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Contextual Activity Shortcuts also available directly while chatting */}
          {!dialogue.isConcluding && dialogue.availableActivities.length > 0 && (
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#9b9488] mr-1">Activities:</span>
              {dialogue.availableActivities.slice(0, 4).map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => onStartActivity(dialogue.npcId, act.id)}
                  data-testid={`activity-btn-${act.id}`}
                  title={act.shortDescription}
                  className="px-2.5 py-1.5 rounded-md border border-white/12 hover:border-[#e5b869]/65 text-[11px] font-medium text-[#d9d4ca] hover:text-white transition-colors cursor-pointer"
                >
                  {act.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
