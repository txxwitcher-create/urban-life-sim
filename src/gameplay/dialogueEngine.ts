import type { BuildingId, TimeOfDayPreset } from '../world/types';
import { CHARACTER_PROFILES } from '../characters/characterRegistry';
import {
  getAvailableActivitiesForContext,
  getAvailableRomanticActionsForContext,
} from './activities';
import { DAILY_REFLECTION_NODES, DIALOGUE_NODES } from './dialogueData';
import {
  applyRelationshipDelta,
  deriveContextualMood,
  evaluateRomanticInteraction,
  MOOD_LABELS,
  type RelationshipDeltaResult,
  type RomanticEvaluationResult,
  type RomanticInteractionId,
} from './relationships';
import type {
  ActiveDialogueState,
  DialogueChoice,
  DialogueNode,
  NpcId,
  RelationshipRecord,
} from './types';

function pickNextDialogueNode(
  npcId: NpcId,
  relationship: RelationshipRecord,
): DialogueNode {
  const used = new Set(relationship.usedDialogueIds);
  const level = relationship.level;

  // 1. Prioritize unused milestone dialogue matching the character's current level first
  const exactLevelUnused = DIALOGUE_NODES.find(
    (n) =>
      n.npcId === npcId &&
      n.minLevel === level &&
      !used.has(n.id),
  );
  if (exactLevelUnused) return exactLevelUnused;

  // 2. Any other unlocked unused story dialogue for this NPC
  const anyUnused = DIALOGUE_NODES.find(
    (n) =>
      n.npcId === npcId &&
      n.minLevel <= level &&
      (!n.maxLevel || n.maxLevel >= level) &&
      !used.has(n.id),
  );
  if (anyUnused) return anyUnused;

  // 3. Fallback contextual reflection node so player can always check in & start activities
  const reflections = DAILY_REFLECTION_NODES[npcId];
  return reflections[relationship.conversationsCompleted % reflections.length];
}

export function startDialogueSession(params: {
  npcId: NpcId;
  relationship: RelationshipRecord;
  timePreset: TimeOfDayPreset;
  buildingId: BuildingId;
  currentHour?: number;
}): ActiveDialogueState {
  const profile = CHARACTER_PROFILES[params.npcId];
  const node = pickNextDialogueNode(params.npcId, params.relationship);
  const visibleChoices = node.choices.filter(
    (c) => !c.minLevel || params.relationship.level >= c.minLevel,
  );
  const actCtx = {
    npcId: params.npcId,
    relationship: params.relationship,
    timePreset: params.timePreset,
    buildingId: params.buildingId,
  };
  const availableActivities = getAvailableActivitiesForContext(actCtx);
  const availableRomanticActions = getAvailableRomanticActionsForContext(actCtx);
  const npcMood = deriveContextualMood(params.relationship, params.currentHour ?? 14);

  // Add subtle memory-aware callback line when returning to a familiar friend
  let openerLine = node.npcLine;
  if (node.repeatable && params.relationship.memories.length > 0) {
    const latestMem = params.relationship.memories[0];
    openerLine = `${node.npcLine} (Still glad about when you ${latestMem.toLowerCase()}.)`;
  }

  return {
    npcId: params.npcId,
    npcName: profile.fullName,
    npcRole: profile.roleLabel,
    npcMood,
    npcMoodLabel: MOOD_LABELS[npcMood],
    nodeId: node.id,
    topicTitle: node.topicTitle,
    npcLine: openerLine,
    npcExpression: node.npcExpression,
    choices: visibleChoices,
    history: [
      {
        speaker: profile.shortName,
        text: openerLine,
        isPlayer: false,
      },
    ],
    lastFeedback: null,
    isConcluding: false,
    availableActivities,
    availableRomanticActions,
  };
}

export interface DialogueChoiceOutcome {
  nextDialogue: ActiveDialogueState;
  relationshipResult: RelationshipDeltaResult;
  chosenChoice: DialogueChoice;
}

export function resolveDialogueChoice(params: {
  session: ActiveDialogueState;
  choiceId: string;
  relationship: RelationshipRecord;
  timePreset: TimeOfDayPreset;
  buildingId: BuildingId;
  currentHour: number;
}): DialogueChoiceOutcome | null {
  const choice = params.session.choices.find((c) => c.id === params.choiceId);
  if (!choice) return null;

  const isRepeatable = DAILY_REFLECTION_NODES[params.session.npcId].some(
    (n) => n.id === params.session.nodeId,
  );

  const relResult = applyRelationshipDelta(params.relationship, {
    pointsDelta: choice.pointsDelta,
    trustDelta: choice.trustDelta,
    respectDelta: choice.respectDelta,
    memoryNote: choice.memoryNote,
    usedDialogueId: isRepeatable ? undefined : params.session.nodeId,
    completedConversation: true,
    currentHour: params.currentHour,
  });

  const profile = CHARACTER_PROFILES[params.session.npcId];
  const actCtx = {
    npcId: params.session.npcId,
    relationship: relResult.record,
    timePreset: params.timePreset,
    buildingId: params.buildingId,
  };
  const updatedActivities = getAvailableActivitiesForContext(actCtx);
  const updatedRomantic = getAvailableRomanticActionsForContext(actCtx);

  let feedback = 'She listened thoughtfully.';
  if (relResult.leveledUp) {
    feedback =
      relResult.newLevel === 2
        ? `Relationship deepened — Level 2: Trust unlocked with ${profile.shortName}`
        : `Relationship deepened — Level 3: Close Relationship with ${profile.shortName}`;
  } else if (choice.pointsDelta >= 10) {
    feedback = `${profile.shortName} warmed up to your response (+Trust, +Attraction)`;
  } else if (choice.pointsDelta > 0) {
    feedback = `${profile.shortName} appreciated the conversation`;
  } else if (choice.pointsDelta < 0) {
    feedback = `${profile.shortName} seemed guarded — respect her pace`;
  }

  const nextHistory = [
    ...params.session.history,
    { speaker: 'Daniel', text: choice.text, isPlayer: true },
    { speaker: profile.shortName, text: choice.npcResponse, isPlayer: false },
  ];

  const nextMood = relResult.record.currentMood;
  const nextDialogue: ActiveDialogueState = {
    ...params.session,
    npcMood: nextMood,
    npcMoodLabel: MOOD_LABELS[nextMood],
    npcLine: choice.npcResponse,
    npcExpression: choice.npcExpression,
    choices: [],
    history: nextHistory,
    lastFeedback: feedback,
    isConcluding: true,
    availableActivities: updatedActivities,
    availableRomanticActions: updatedRomantic,
  };

  return {
    nextDialogue,
    relationshipResult: relResult,
    chosenChoice: choice,
  };
}

export interface RomanticDialogueOutcome {
  nextDialogue: ActiveDialogueState;
  relationshipResult: RelationshipDeltaResult;
  evaluation: RomanticEvaluationResult;
}

export function resolveRomanticDialogueAction(params: {
  session: ActiveDialogueState;
  actionId: RomanticInteractionId;
  actionLabel: string;
  relationship: RelationshipRecord;
  timePreset: TimeOfDayPreset;
  buildingId: BuildingId;
  currentHour: number;
}): RomanticDialogueOutcome {
  const evaluation = evaluateRomanticInteraction(
    params.session.npcId,
    params.actionId,
    params.relationship,
    params.currentHour,
  );
  const relResult = applyRelationshipDelta(params.relationship, evaluation.relationshipDelta);
  const profile = CHARACTER_PROFILES[params.session.npcId];
  const actCtx = {
    npcId: params.session.npcId,
    relationship: relResult.record,
    timePreset: params.timePreset,
    buildingId: params.buildingId,
  };
  const nextMood = relResult.record.currentMood;
  const nextHistory = [
    ...params.session.history,
    { speaker: 'Daniel', text: `[${params.actionLabel}]`, isPlayer: true },
    { speaker: profile.shortName, text: evaluation.npcReply, isPlayer: false },
  ];

  const nextDialogue: ActiveDialogueState = {
    ...params.session,
    npcMood: nextMood,
    npcMoodLabel: MOOD_LABELS[nextMood],
    npcLine: evaluation.npcReply,
    npcExpression: evaluation.npcExpression,
    choices: [],
    history: nextHistory,
    lastFeedback: evaluation.feedback,
    isConcluding: true,
    availableActivities: getAvailableActivitiesForContext(actCtx),
    availableRomanticActions: getAvailableRomanticActionsForContext(actCtx),
  };

  return {
    nextDialogue,
    relationshipResult: relResult,
    evaluation,
  };
}
