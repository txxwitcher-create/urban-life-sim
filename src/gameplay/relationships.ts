import type {
  CharacterMood,
  NpcId,
  RelationshipLevel,
  RelationshipMap,
  RelationshipRecord,
  RelationshipStageInfo,
  SocialActivityId,
} from './types';
import type { CharacterGestureId, FacialExpressionId } from '../characters/types';

export const NPC_IDS: readonly NpcId[] = ['neighbor', 'resident', 'housekeeper'];

/**
 * Gradual thresholds across all 3 relationship levels so bonds never jump instantly:
 * Level 1 (Introduction): 0..34
 * Level 2 (Trust): 35..79 (requires ~4-5 thoughtful conversations/activities)
 * Level 3 (Close Relationship): 80..100 (requires sustained trust, respect, and shared activities)
 */
export const LEVEL_2_THRESHOLD = 35;
export const LEVEL_3_THRESHOLD = 80;

export const MOOD_LABELS: Record<CharacterMood, string> = {
  happy: 'Happy',
  relaxed: 'Relaxed',
  shy: 'Shy',
  curious: 'Curious',
  tired: 'Tired',
  irritated: 'Guarded',
  embarrassed: 'Flustered',
  affectionate: 'Affectionate',
  lonely: 'Reflective',
};

export function moodToExpression(mood: CharacterMood): FacialExpressionId {
  switch (mood) {
    case 'happy':
      return 'warm_smile';
    case 'relaxed':
      return 'calm';
    case 'shy':
    case 'embarrassed':
      return 'shy_blush';
    case 'curious':
      return 'curious';
    case 'tired':
      return 'tired';
    case 'irritated':
      return 'irritated';
    case 'affectionate':
      return 'affectionate';
    case 'lonely':
      return 'thoughtful';
  }
}

export const RELATIONSHIP_STAGE_CATALOG: Record<
  NpcId,
  Record<RelationshipLevel, RelationshipStageInfo>
> = {
  neighbor: {
    1: {
      level: 1,
      title: 'Introduction',
      subtitle: 'Polite neighbors — Claire stays poised, independent, and observant.',
      minPoints: 0,
      nextLevelPoints: LEVEL_2_THRESHOLD,
    },
    2: {
      level: 2,
      title: 'Trust',
      subtitle: 'Comfortable rapport — open patio conversations, shared walks, and warm closeness.',
      minPoints: LEVEL_2_THRESHOLD,
      nextLevelPoints: LEVEL_3_THRESHOLD,
    },
    3: {
      level: 3,
      title: 'Close Relationship',
      subtitle: 'Deep mutual romance — unhurried evenings, tender affection, and private closeness.',
      minPoints: LEVEL_3_THRESHOLD,
      nextLevelPoints: null,
    },
  },
  resident: {
    1: {
      level: 1,
      title: 'Introduction',
      subtitle: 'Friendly welcome — Hannah is warm and conversational while getting to know you.',
      minPoints: 0,
      nextLevelPoints: LEVEL_2_THRESHOLD,
    },
    2: {
      level: 2,
      title: 'Trust',
      subtitle: 'Easy closeness — shared meals, movie evenings, playful flirting, and warm embraces.',
      minPoints: LEVEL_2_THRESHOLD,
      nextLevelPoints: LEVEL_3_THRESHOLD,
    },
    3: {
      level: 3,
      title: 'Close Relationship',
      subtitle: 'Heartfelt romance — deep emotional trust, warm kisses, and intimate evening dates.',
      minPoints: LEVEL_3_THRESHOLD,
      nextLevelPoints: null,
    },
  },
  housekeeper: {
    1: {
      level: 1,
      title: 'Introduction',
      subtitle: 'Professional courtesy — Nadia is reserved, perceptive, and focused on her craft.',
      minPoints: 0,
      nextLevelPoints: LEVEL_2_THRESHOLD,
    },
    2: {
      level: 2,
      title: 'Trust',
      subtitle: 'Quiet respect — relaxed tea breaks, gentle compliments, and steady closeness.',
      minPoints: LEVEL_2_THRESHOLD,
      nextLevelPoints: LEVEL_3_THRESHOLD,
    },
    3: {
      level: 3,
      title: 'Close Relationship',
      subtitle: 'Trusted partner — guards lowered, understated tenderness, and quiet evenings together.',
      minPoints: LEVEL_3_THRESHOLD,
      nextLevelPoints: null,
    },
  },
};

export function computeRelationshipLevel(
  points: number,
  trustScore: number,
  respectScore: number,
): RelationshipLevel {
  if (points >= LEVEL_3_THRESHOLD && trustScore >= 68 && respectScore >= 65) {
    return 3;
  }
  if (points >= LEVEL_2_THRESHOLD && trustScore >= 42 && respectScore >= 45) {
    return 2;
  }
  return 1;
}

export function getUnlockedActivitiesForNpc(
  npcId: NpcId,
  level: RelationshipLevel,
): SocialActivityId[] {
  if (npcId === 'neighbor') {
    if (level === 1) return ['sit_together', 'gardening', 'flirt_compliment'];
    if (level === 2) {
      return [
        'sit_together',
        'gardening',
        'coffee_tea',
        'neighborhood_walk',
        'visit_home',
        'flirt_compliment',
        'hold_hands',
        'warm_hug',
      ];
    }
    return [
      'sit_together',
      'gardening',
      'coffee_tea',
      'neighborhood_walk',
      'visit_home',
      'shared_meal',
      'evening_talk',
      'flirt_compliment',
      'hold_hands',
      'warm_hug',
      'romantic_kiss',
      'cuddle_sofa',
      'private_evening',
    ];
  }
  if (npcId === 'resident') {
    if (level === 1) return ['coffee_tea', 'sit_together', 'flirt_compliment'];
    if (level === 2) {
      return [
        'coffee_tea',
        'sit_together',
        'watch_tv',
        'neighborhood_walk',
        'shared_meal',
        'visit_home',
        'flirt_compliment',
        'hold_hands',
        'warm_hug',
      ];
    }
    return [
      'coffee_tea',
      'sit_together',
      'watch_tv',
      'neighborhood_walk',
      'shared_meal',
      'visit_home',
      'evening_talk',
      'flirt_compliment',
      'hold_hands',
      'warm_hug',
      'romantic_kiss',
      'cuddle_sofa',
      'private_evening',
    ];
  }
  // housekeeper (Nadia)
  if (level === 1) return ['household_help', 'gardening', 'flirt_compliment'];
  if (level === 2) {
    return [
      'household_help',
      'gardening',
      'coffee_tea',
      'sit_together',
      'neighborhood_walk',
      'flirt_compliment',
      'hold_hands',
      'warm_hug',
    ];
  }
  return [
    'household_help',
    'gardening',
    'coffee_tea',
    'sit_together',
    'neighborhood_walk',
    'shared_meal',
    'visit_home',
    'evening_talk',
    'flirt_compliment',
    'hold_hands',
    'warm_hug',
    'romantic_kiss',
    'cuddle_sofa',
    'private_evening',
  ];
}

export function getNextUnlockHint(npcId: NpcId, level: RelationshipLevel): string {
  if (level === 3) {
    return 'All shared activities & close romantic moments unlocked';
  }
  if (npcId === 'neighbor') {
    return level === 1
      ? 'Build Trust (Lv 2) to unlock Patio Coffee, Walks, Holding Hands & Warm Hugs'
      : 'Build Close Bond (Lv 3) to unlock Kisses, Cuddling & Private Evenings';
  }
  if (npcId === 'resident') {
    return level === 1
      ? 'Build Trust (Lv 2) to unlock Movie Nights, Walks, Holding Hands & Hugs'
      : 'Build Close Bond (Lv 3) to unlock Kisses, Sofa Cuddles & Private Evenings';
  }
  return level === 1
    ? 'Build Trust (Lv 2) to unlock Tea Breaks, Walks, Holding Hands & Warm Hugs'
    : 'Build Close Bond (Lv 3) to unlock Kisses, Cuddling & Quiet Private Evenings';
}

export function deriveContextualMood(
  record: RelationshipRecord,
  hourOfDay: number,
): CharacterMood {
  const h = ((hourOfDay % 24) + 24) % 24;
  if (record.respectScore < 32) return 'irritated';
  if (h >= 22.25 || h < 6.25) return 'tired';
  if (record.currentMood === 'embarrassed' || record.currentMood === 'shy') {
    return record.currentMood;
  }
  if (record.level === 3 && record.affectionScore >= 62) return 'affectionate';
  if (record.level >= 2 && record.attractionScore >= 48) {
    return record.npcId === 'housekeeper' ? 'shy' : 'happy';
  }
  if (h >= 19.5 && record.conversationsCompleted === 0) return 'lonely';
  if (record.npcId === 'resident') return 'happy';
  if (record.npcId === 'neighbor') return h < 12 ? 'relaxed' : 'curious';
  return 'relaxed';
}

export function createInitialRelationshipRecord(npcId: NpcId): RelationshipRecord {
  const initialPoints = npcId === 'resident' ? 8 : 4;
  const initialTrust = npcId === 'resident' ? 28 : 22;
  const initialRespect = 45;
  const initialAttraction = npcId === 'resident' ? 18 : npcId === 'neighbor' ? 14 : 10;
  const initialAffection = npcId === 'resident' ? 16 : 10;
  const initialFriendship = npcId === 'resident' ? 24 : 14;
  const level: RelationshipLevel = 1;
  return {
    npcId,
    points: initialPoints,
    level,
    trustScore: initialTrust,
    respectScore: initialRespect,
    attractionScore: initialAttraction,
    affectionScore: initialAffection,
    friendshipScore: initialFriendship,
    currentMood: npcId === 'resident' ? 'happy' : 'relaxed',
    conversationsCompleted: 0,
    activitiesCompleted: 0,
    usedDialogueIds: [],
    unlockedActivities: getUnlockedActivitiesForNpc(npcId, level),
    memories: [],
    lastInteractionHour: null,
  };
}

export function createInitialRelationships(): RelationshipMap {
  return {
    neighbor: createInitialRelationshipRecord('neighbor'),
    resident: createInitialRelationshipRecord('resident'),
    housekeeper: createInitialRelationshipRecord('housekeeper'),
  };
}

export interface RelationshipDeltaInput {
  pointsDelta: number;
  trustDelta: number;
  respectDelta: number;
  attractionDelta?: number;
  affectionDelta?: number;
  friendshipDelta?: number;
  nextMood?: CharacterMood;
  memoryNote?: string;
  usedDialogueId?: string;
  completedConversation?: boolean;
  completedActivity?: boolean;
  currentHour?: number;
}

export interface RelationshipDeltaResult {
  record: RelationshipRecord;
  leveledUp: boolean;
  previousLevel: RelationshipLevel;
  newLevel: RelationshipLevel;
}

/**
 * Applies bounded, gradual relationship updates with character-specific respect sensitivity.
 * Single interactions are capped so relationships develop authentically over multiple meetings.
 */
export function applyRelationshipDelta(
  current: RelationshipRecord,
  delta: RelationshipDeltaInput,
): RelationshipDeltaResult {
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

  // Cap single-step positive jumps to enforce gradual progression
  const cappedPointsDelta = clamp(delta.pointsDelta, -14, 15);
  const cappedTrustDelta = clamp(delta.trustDelta, -14, 14);
  const cappedRespectDelta = clamp(delta.respectDelta, -16, 12);
  const cappedAttractionDelta = clamp(
    delta.attractionDelta ?? Math.round(cappedPointsDelta * 0.65),
    -14,
    15,
  );
  const cappedAffectionDelta = clamp(
    delta.affectionDelta ?? Math.round((cappedPointsDelta + cappedTrustDelta) * 0.4),
    -14,
    15,
  );
  const cappedFriendshipDelta = clamp(
    delta.friendshipDelta ?? Math.round(cappedPointsDelta * 0.75),
    -12,
    14,
  );

  // Respecting boundaries amplifies trust; pushing boundaries reduces gains for Claire & Nadia
  let adjustedPoints = cappedPointsDelta;
  if (cappedRespectDelta < 0 && (current.npcId === 'neighbor' || current.npcId === 'housekeeper')) {
    adjustedPoints = Math.min(adjustedPoints, cappedPointsDelta - 2);
  }

  const nextPoints = clamp(Math.round(current.points + adjustedPoints), 0, 100);
  const nextTrust = clamp(Math.round(current.trustScore + cappedTrustDelta), 0, 100);
  const nextRespect = clamp(Math.round(current.respectScore + cappedRespectDelta), 0, 100);
  const nextAttraction = clamp(Math.round(current.attractionScore + cappedAttractionDelta), 0, 100);
  const nextAffection = clamp(Math.round(current.affectionScore + cappedAffectionDelta), 0, 100);
  const nextFriendship = clamp(Math.round(current.friendshipScore + cappedFriendshipDelta), 0, 100);

  const prevLevel = current.level;
  const computedLevel = computeRelationshipLevel(nextPoints, nextTrust, nextRespect);
  const nextLevel: RelationshipLevel =
    computedLevel > prevLevel
      ? ((prevLevel + 1) as RelationshipLevel) // advance at most 1 level per interaction
      : nextRespect < 25 && prevLevel > 1
        ? ((prevLevel - 1) as RelationshipLevel)
        : prevLevel;

  const usedDialogueIds =
    delta.usedDialogueId && !current.usedDialogueIds.includes(delta.usedDialogueId)
      ? [...current.usedDialogueIds, delta.usedDialogueId]
      : current.usedDialogueIds;

  const memories =
    delta.memoryNote && !current.memories.includes(delta.memoryNote)
      ? [delta.memoryNote, ...current.memories].slice(0, 10)
      : current.memories;

  let nextMood: CharacterMood = delta.nextMood ?? current.currentMood;
  if (!delta.nextMood) {
    if (cappedRespectDelta < -3) nextMood = 'irritated';
    else if (cappedAttractionDelta >= 8 || nextAffection >= 70) nextMood = 'affectionate';
    else if (cappedPointsDelta >= 8) nextMood = 'happy';
    else if (cappedPointsDelta > 0) nextMood = 'relaxed';
  }

  const record: RelationshipRecord = {
    npcId: current.npcId,
    points: nextPoints,
    level: nextLevel,
    trustScore: nextTrust,
    respectScore: nextRespect,
    attractionScore: nextAttraction,
    affectionScore: nextAffection,
    friendshipScore: nextFriendship,
    currentMood: nextMood,
    conversationsCompleted:
      current.conversationsCompleted + (delta.completedConversation ? 1 : 0),
    activitiesCompleted: current.activitiesCompleted + (delta.completedActivity ? 1 : 0),
    usedDialogueIds,
    unlockedActivities: getUnlockedActivitiesForNpc(current.npcId, nextLevel),
    memories,
    lastInteractionHour: delta.currentHour ?? current.lastInteractionHour,
  };

  return {
    record,
    leveledUp: nextLevel > prevLevel,
    previousLevel: prevLevel,
    newLevel: nextLevel,
  };
}

export type RomanticInteractionId =
  | 'flirt_compliment'
  | 'hold_hands'
  | 'warm_hug'
  | 'romantic_kiss'
  | 'cuddle_sofa'
  | 'private_evening';

export interface RomanticEvaluationResult {
  accepted: boolean;
  npcReply: string;
  feedback: string;
  npcExpression: FacialExpressionId;
  npcGesture: CharacterGestureId;
  playerGesture: CharacterGestureId;
  voiceEvent: 'warm_reaction' | 'laugh' | 'sigh' | 'whisper' | 'kiss' | 'frustration';
  triggersCinematicEvening: boolean;
  relationshipDelta: RelationshipDeltaInput;
}

/**
 * Evaluates a mature consensual adult romantic interaction against character personality,
 * trust, respect, attraction, and boundaries — producing realistic acceptance or graceful
 * in-character boundary setting (never robotic or identical across Claire, Hannah, and Nadia).
 */
export function evaluateRomanticInteraction(
  npcId: NpcId,
  actionId: RomanticInteractionId,
  record: RelationshipRecord,
  currentHour: number,
): RomanticEvaluationResult {
  // Respectful boundary check if player previously hurt respect or pushed too early
  const lowRespect = record.respectScore < 35;

  if (actionId === 'flirt_compliment') {
    if (lowRespect) {
      return {
        accepted: false,
        npcReply:
          npcId === 'neighbor'
            ? "Smooth words don't erase rushing things earlier, Daniel. Give me a little space first."
            : npcId === 'resident'
              ? "That's sweet to say, though I'm still feeling a little guarded right now."
              : "I appreciate politeness, Daniel, but let's keep things steady and respectful.",
        feedback: 'She prefers rebuilding steady trust before flirting.',
        npcExpression: 'irritated',
        npcGesture: 'none',
        playerGesture: 'none',
        voiceEvent: 'sigh',
        triggersCinematicEvening: false,
        relationshipDelta: {
          pointsDelta: -1,
          trustDelta: 0,
          respectDelta: -1,
          attractionDelta: -1,
          nextMood: 'irritated',
          currentHour,
        },
      };
    }

    const replies: Record<NpcId, string> = {
      neighbor:
        record.level >= 2
          ? "You notice the details most people walk straight past, Daniel. It's... unexpectedly disarming."
          : "Careful—genuine compliments are rare on this street. Thank you, Daniel.",
      resident:
        record.level >= 2
          ? "Okay, now you're trying to make me blush—and honestly, it's working a little."
          : "Well, you certainly know how to brighten an afternoon. That was really sweet.",
      housekeeper:
        record.level >= 2
          ? "You always say that so calmly it catches me off guard... thank you, Daniel."
          : "That's very kind of you to notice. Most people never pay that much attention.",
    };
    return {
      accepted: true,
      npcReply: replies[npcId],
      feedback: 'Warm blush and genuine attraction (+Attraction, +Affection)',
      npcExpression: npcId === 'housekeeper' ? 'shy_blush' : 'warm_smile',
      npcGesture: 'romantic_flirt',
      playerGesture: 'romantic_flirt',
      voiceEvent: npcId === 'resident' ? 'laugh' : 'warm_reaction',
      triggersCinematicEvening: false,
      relationshipDelta: {
        pointsDelta: 6,
        trustDelta: 4,
        respectDelta: 3,
        attractionDelta: 9,
        affectionDelta: 7,
        nextMood: npcId === 'housekeeper' ? 'shy' : 'happy',
        memoryNote: 'Shared a genuine compliment that made her smile',
        completedActivity: true,
        currentHour,
      },
    };
  }

  if (actionId === 'hold_hands') {
    const ready = !lowRespect && record.level >= 2 && record.trustScore >= 42;
    if (!ready) {
      return {
        accepted: false,
        npcReply:
          npcId === 'neighbor'
            ? "Let's not get ahead of ourselves just yet, Daniel—I like getting to know you properly first."
            : npcId === 'resident'
              ? "Give me a little more time to get comfortable, okay? I like where this is going."
              : "I'm a bit reserved with touch until I really know someone. Thank you for understanding.",
        feedback: 'Build Trust (Lv 2) first before holding hands.',
        npcExpression: 'shy_blush',
        npcGesture: 'none',
        playerGesture: 'none',
        voiceEvent: 'sigh',
        triggersCinematicEvening: false,
        relationshipDelta: {
          pointsDelta: 0,
          trustDelta: 1,
          respectDelta: 1,
          nextMood: 'shy',
          currentHour,
        },
      };
    }

    const replies: Record<NpcId, string> = {
      neighbor: "Your hands are warm. It feels surprisingly natural just standing here like this.",
      resident: "I was kind of hoping you'd reach for my hand. Don't let go too quickly.",
      housekeeper: "It's quiet like this... I didn't realize how comforting that would feel.",
    };
    return {
      accepted: true,
      npcReply: replies[npcId],
      feedback: 'She laced her fingers warmly with yours (+Affection, +Trust)',
      npcExpression: 'affectionate',
      npcGesture: 'hold_hands',
      playerGesture: 'hold_hands',
      voiceEvent: 'warm_reaction',
      triggersCinematicEvening: false,
      relationshipDelta: {
        pointsDelta: 8,
        trustDelta: 7,
        respectDelta: 5,
        attractionDelta: 8,
        affectionDelta: 11,
        nextMood: 'affectionate',
        memoryNote: 'Held hands in quiet closeness',
        completedActivity: true,
        currentHour,
      },
    };
  }

  if (actionId === 'warm_hug') {
    const ready = !lowRespect && record.level >= 2 && record.trustScore >= 44;
    if (!ready) {
      return {
        accepted: false,
        npcReply:
          npcId === 'neighbor'
            ? "Easy there—I'm warm once I trust someone, just give us a little more time."
            : npcId === 'resident'
              ? "Rain check on the hug until we know each other a bit better, Daniel."
              : "I appreciate the warmth, though I prefer taking closeness slowly.",
        feedback: 'Deepen Trust (Lv 2) before sharing a warm embrace.',
        npcExpression: 'composed',
        npcGesture: 'none',
        playerGesture: 'none',
        voiceEvent: 'sigh',
        triggersCinematicEvening: false,
        relationshipDelta: {
          pointsDelta: 0,
          trustDelta: 0,
          respectDelta: 0,
          nextMood: 'shy',
          currentHour,
        },
      };
    }

    const replies: Record<NpcId, string> = {
      neighbor: "Mmm... you actually give a proper, steady hug. I didn't know how much I needed that.",
      resident: "Come here—I love how safe and unhurried this feels with you, Daniel.",
      housekeeper: "Just for a moment... thank you. My shoulders finally relaxed.",
    };
    return {
      accepted: true,
      npcReply: replies[npcId],
      feedback: 'She leaned gently into your embrace (+Affection, +Trust)',
      npcExpression: 'affectionate',
      npcGesture: 'hug',
      playerGesture: 'hug',
      voiceEvent: 'sigh',
      triggersCinematicEvening: false,
      relationshipDelta: {
        pointsDelta: 9,
        trustDelta: 8,
        respectDelta: 6,
        attractionDelta: 9,
        affectionDelta: 13,
        nextMood: 'affectionate',
        memoryNote: 'Shared a long, warm embrace',
        completedActivity: true,
        currentHour,
      },
    };
  }

  if (actionId === 'romantic_kiss') {
    const ready =
      !lowRespect &&
      record.level >= 3 &&
      record.trustScore >= 65 &&
      record.attractionScore >= 52;
    if (!ready) {
      return {
        accepted: false,
        npcReply:
          npcId === 'neighbor'
            ? "Not yet, Daniel—when I kiss someone, I want zero hesitation between us."
            : npcId === 'resident'
              ? "Tempting... but let's build a little more closeness first so it really means something."
              : "Daniel... I care about you, truly, just give me a little more time to feel completely ready.",
        feedback: 'Reach Close Relationship (Lv 3) & higher Attraction/Trust first.',
        npcExpression: 'shy_blush',
        npcGesture: 'none',
        playerGesture: 'none',
        voiceEvent: 'sigh',
        triggersCinematicEvening: false,
        relationshipDelta: {
          pointsDelta: 0,
          trustDelta: 0,
          respectDelta: 0,
          nextMood: 'embarrassed',
          currentHour,
        },
      };
    }

    const replies: Record<NpcId, string> = {
      neighbor: "I've been wondering what that would feel like for days... stay close a second longer.",
      resident: "That was even softer than I imagined. Look at you smiling like that.",
      housekeeper: "I wasn't sure I'd ever feel this calm with someone so close... don't rush away.",
    };
    return {
      accepted: true,
      npcReply: replies[npcId],
      feedback: 'A tender, unhurried kiss deepened your romance (+Attraction, +Affection)',
      npcExpression: 'affectionate',
      npcGesture: 'kiss',
      playerGesture: 'kiss',
      voiceEvent: 'kiss',
      triggersCinematicEvening: false,
      relationshipDelta: {
        pointsDelta: 12,
        trustDelta: 9,
        respectDelta: 8,
        attractionDelta: 14,
        affectionDelta: 14,
        nextMood: 'affectionate',
        memoryNote: 'Shared a tender romantic kiss',
        completedActivity: true,
        currentHour,
      },
    };
  }

  if (actionId === 'cuddle_sofa') {
    const ready = !lowRespect && record.level >= 3 && record.affectionScore >= 50;
    if (!ready) {
      return {
        accepted: false,
        npcReply:
          npcId === 'neighbor'
            ? "Let's stick to sitting comfortably side by side for now—I like taking our time."
            : npcId === 'resident'
              ? "Almost there, Daniel—spend a little more time with me and I won't say no."
              : "Let's keep a quiet evening chat for tonight until we're even closer.",
        feedback: 'Reach Close Relationship (Lv 3) & Affection 50+ to cuddle together.',
        npcExpression: 'shy_blush',
        npcGesture: 'none',
        playerGesture: 'none',
        voiceEvent: 'sigh',
        triggersCinematicEvening: false,
        relationshipDelta: {
          pointsDelta: 0,
          trustDelta: 0,
          respectDelta: 0,
          nextMood: 'shy',
          currentHour,
        },
      };
    }

    const replies: Record<NpcId, string> = {
      neighbor: "Leaning against your shoulder like this makes the whole neighborhood go quiet.",
      resident: "Best seat on Alder Lane—right here with your arm around me.",
      housekeeper: "I could stay right here listening to the evening wind with you for hours.",
    };
    return {
      accepted: true,
      npcReply: replies[npcId],
      feedback: 'You settled close together in quiet warmth (+Affection, +Trust)',
      npcExpression: 'affectionate',
      npcGesture: 'cuddle',
      playerGesture: 'cuddle',
      voiceEvent: 'whisper',
      triggersCinematicEvening: false,
      relationshipDelta: {
        pointsDelta: 12,
        trustDelta: 10,
        respectDelta: 8,
        attractionDelta: 11,
        affectionDelta: 15,
        nextMood: 'affectionate',
        memoryNote: 'Cuddled closely together during a quiet unwind',
        completedActivity: true,
        currentHour,
      },
    };
  }

  // 'private_evening' — Tasteful, consensual adult private evening date with non-graphic cinematic fade
  const readyEvening =
    !lowRespect &&
    record.level >= 3 &&
    record.trustScore >= 72 &&
    record.attractionScore >= 65 &&
    record.affectionScore >= 60;
  if (!readyEvening) {
    return {
      accepted: false,
      npcReply:
        npcId === 'neighbor'
          ? "I want a night like that to be completely earned and unhurried, Daniel. We're getting close."
          : npcId === 'resident'
            ? "You know I adore you—let's build a little more warmth and trust before staying the night."
            : "That means a great deal to me, Daniel. Give me a bit more time to feel completely ready.",
      feedback: 'Requires Close Relationship (Lv 3), Trust 72+, Attraction 65+, Affection 60+.',
      npcExpression: 'shy_blush',
      npcGesture: 'none',
      playerGesture: 'none',
      voiceEvent: 'sigh',
      triggersCinematicEvening: false,
      relationshipDelta: {
        pointsDelta: 1,
        trustDelta: 1,
        respectDelta: 2,
        nextMood: 'shy',
        currentHour,
      },
    };
  }

  const replies: Record<NpcId, string> = {
    neighbor: "Lock the porch light off and stay with me tonight, Daniel. No rush, just us.",
    resident: "Stay tonight—I don't want to say goodnight at the doorway anymore.",
    housekeeper: "Stay with me tonight, Daniel. Everything feels quiet and right when you're here.",
  };
  return {
    accepted: true,
    npcReply: replies[npcId],
    feedback: 'A private, deeply affectionate adult evening together (+Max Bond)',
    npcExpression: 'affectionate',
    npcGesture: 'kiss',
    playerGesture: 'kiss',
    voiceEvent: 'whisper',
    triggersCinematicEvening: true,
    relationshipDelta: {
      pointsDelta: 15,
      trustDelta: 12,
      respectDelta: 10,
      attractionDelta: 15,
      affectionDelta: 15,
      nextMood: 'affectionate',
      memoryNote: 'Spent an unforgettable, unhurried private evening together',
      completedActivity: true,
      currentHour,
    },
  };
}

export function getRelationshipStageInfo(
  npcId: NpcId,
  level: RelationshipLevel,
): RelationshipStageInfo {
  return RELATIONSHIP_STAGE_CATALOG[npcId][level];
}

