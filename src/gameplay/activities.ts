import type { TimeOfDayPreset, BuildingId } from '../world/types';
import type {
  NpcId,
  RelationshipRecord,
  SocialActivityDefinition,
  SocialActivityId,
} from './types';

export const SOCIAL_ACTIVITIES: Record<SocialActivityId, SocialActivityDefinition> = {
  coffee_tea: {
    id: 'coffee_tea',
    label: 'Share Coffee or Tea',
    shortDescription: 'Pause together over a freshly brewed cup and unhurried conversation.',
    durationHours: 0.45,
    minLevel: 1,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 10,
    trustReward: 8,
    respectReward: 6,
    timePeriods: ['morning', 'afternoon', 'sunset', 'night'],
  },
  sit_together: {
    id: 'sit_together',
    label: 'Sit Together',
    shortDescription: 'Take a relaxed seat nearby and enjoy quiet company without rushing.',
    durationHours: 0.35,
    minLevel: 1,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 8,
    trustReward: 7,
    respectReward: 6,
    timePeriods: ['morning', 'afternoon', 'sunset', 'night'],
  },
  watch_tv: {
    id: 'watch_tv',
    label: 'Watch Television',
    shortDescription: 'Settle in on the living room sofa to catch a film or evening documentary.',
    durationHours: 0.75,
    minLevel: 2,
    allowedNpcs: ['resident'],
    pointsReward: 12,
    trustReward: 9,
    respectReward: 5,
    timePeriods: ['afternoon', 'sunset', 'night'],
    requiresBuilding: 'house3',
  },
  gardening: {
    id: 'gardening',
    label: 'Tend the Garden',
    shortDescription: 'Water flower beds, trim herbs, and share quiet outdoor work.',
    durationHours: 0.5,
    minLevel: 1,
    allowedNpcs: ['neighbor', 'housekeeper'],
    pointsReward: 11,
    trustReward: 8,
    respectReward: 8,
    timePeriods: ['morning', 'afternoon', 'sunset'],
  },
  neighborhood_walk: {
    id: 'neighborhood_walk',
    label: 'Walk Along Alder Lane',
    shortDescription: 'Stroll side by side down the quiet tree-lined street together.',
    durationHours: 0.5,
    minLevel: 2,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 13,
    trustReward: 10,
    respectReward: 7,
    timePeriods: ['morning', 'afternoon', 'sunset'],
  },
  household_help: {
    id: 'household_help',
    label: 'Help with Household Tasks',
    shortDescription: 'Lend a steady hand organizing the kitchen counter and utility shelves.',
    durationHours: 0.5,
    minLevel: 1,
    allowedNpcs: ['housekeeper'],
    pointsReward: 12,
    trustReward: 9,
    respectReward: 10,
    timePeriods: ['morning', 'afternoon', 'sunset'],
    requiresBuilding: 'house3',
  },
  shared_meal: {
    id: 'shared_meal',
    label: 'Share a Home-Cooked Meal',
    shortDescription: 'Set the table and enjoy a relaxed homemade lunch or dinner together.',
    durationHours: 0.85,
    minLevel: 2,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 14,
    trustReward: 11,
    respectReward: 8,
    timePeriods: ['afternoon', 'sunset', 'night'],
  },
  visit_home: {
    id: 'visit_home',
    label: 'Invite Over to 12 Alder',
    shortDescription: 'Invite her across the street to visit your living room for a relaxed catch-up.',
    durationHours: 0.65,
    minLevel: 2,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 13,
    trustReward: 10,
    respectReward: 7,
    timePeriods: ['morning', 'afternoon', 'sunset', 'night'],
  },
  evening_talk: {
    id: 'evening_talk',
    label: 'Quiet Evening Conversation',
    shortDescription: 'Spend an unhurried, heartfelt evening together as the street lights glow.',
    durationHours: 0.75,
    minLevel: 3,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 15,
    trustReward: 12,
    respectReward: 10,
    attractionReward: 10,
    affectionReward: 12,
    timePeriods: ['sunset', 'night'],
  },
  flirt_compliment: {
    id: 'flirt_compliment',
    label: 'Sincere Compliment',
    shortDescription: 'Offer a warm, attentive compliment tailored to her personality.',
    durationHours: 0.15,
    minLevel: 1,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 6,
    trustReward: 4,
    respectReward: 3,
    attractionReward: 9,
    affectionReward: 7,
    isRomantic: true,
    timePeriods: ['morning', 'afternoon', 'sunset', 'night'],
  },
  hold_hands: {
    id: 'hold_hands',
    label: 'Hold Hands',
    shortDescription: 'Reach gently for her hand in a quiet moment of closeness.',
    durationHours: 0.2,
    minLevel: 2,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 8,
    trustReward: 7,
    respectReward: 5,
    attractionReward: 8,
    affectionReward: 11,
    isRomantic: true,
    minTrust: 42,
    timePeriods: ['morning', 'afternoon', 'sunset', 'night'],
  },
  warm_hug: {
    id: 'warm_hug',
    label: 'Warm Embrace',
    shortDescription: 'Pull her into a natural, unhurried hug.',
    durationHours: 0.2,
    minLevel: 2,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 9,
    trustReward: 8,
    respectReward: 6,
    attractionReward: 9,
    affectionReward: 13,
    isRomantic: true,
    minTrust: 44,
    timePeriods: ['morning', 'afternoon', 'sunset', 'night'],
  },
  romantic_kiss: {
    id: 'romantic_kiss',
    label: 'Tender Kiss',
    shortDescription: 'Lean in gently for a consensual, unhurried romantic kiss.',
    durationHours: 0.25,
    minLevel: 3,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 12,
    trustReward: 9,
    respectReward: 8,
    attractionReward: 14,
    affectionReward: 14,
    isRomantic: true,
    minTrust: 65,
    minAttraction: 52,
    timePeriods: ['morning', 'afternoon', 'sunset', 'night'],
  },
  cuddle_sofa: {
    id: 'cuddle_sofa',
    label: 'Cuddle Close',
    shortDescription: 'Settle closely side by side with her resting warmly against your shoulder.',
    durationHours: 0.55,
    minLevel: 3,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 12,
    trustReward: 10,
    respectReward: 8,
    attractionReward: 11,
    affectionReward: 15,
    isRomantic: true,
    minTrust: 65,
    timePeriods: ['afternoon', 'sunset', 'night'],
  },
  private_evening: {
    id: 'private_evening',
    label: 'Private Evening Together',
    shortDescription:
      'Share an unhurried, consensual adult evening behind closed doors with a quiet fade to morning glow.',
    durationHours: 2.5,
    minLevel: 3,
    allowedNpcs: ['neighbor', 'resident', 'housekeeper'],
    pointsReward: 15,
    trustReward: 12,
    respectReward: 10,
    attractionReward: 15,
    affectionReward: 15,
    isRomantic: true,
    minTrust: 72,
    minAttraction: 65,
    timePeriods: ['sunset', 'night'],
  },
};

export interface ActivityContext {
  npcId: NpcId;
  relationship: RelationshipRecord;
  timePreset: TimeOfDayPreset;
  buildingId: BuildingId;
}

/**
 * Returns only the genuinely contextual everyday social activities available for this NPC right now.
 */
export function getAvailableActivitiesForContext(
  ctx: ActivityContext,
): SocialActivityDefinition[] {
  const unlockedSet = new Set(ctx.relationship.unlockedActivities);
  const results: SocialActivityDefinition[] = [];

  for (const act of Object.values(SOCIAL_ACTIVITIES)) {
    if (act.isRomantic) continue;
    if (!act.allowedNpcs.includes(ctx.npcId)) continue;
    if (!unlockedSet.has(act.id)) continue;
    if (ctx.relationship.level < act.minLevel) continue;
    if (!act.timePeriods.includes(ctx.timePreset)) continue;
    if (act.requiresBuilding && ctx.buildingId !== act.requiresBuilding) continue;
    results.push(act);
  }

  return results;
}

/**
 * Returns contextual mature romantic interactions available for this adult character right now
 * (showing next-tier romantic options gracefully so boundary responses can also trigger organically).
 */
export function getAvailableRomanticActionsForContext(
  ctx: ActivityContext,
): SocialActivityDefinition[] {
  const results: SocialActivityDefinition[] = [];
  for (const act of Object.values(SOCIAL_ACTIVITIES)) {
    if (!act.isRomantic) continue;
    if (!act.allowedNpcs.includes(ctx.npcId)) continue;
    if (!act.timePeriods.includes(ctx.timePreset)) continue;
    // Always offer compliment/flirt; offer Lv2 touch options at Lv1+ so boundaries feel organic;
    // offer Lv3 intimate options from Lv2+
    if (act.minLevel === 3 && ctx.relationship.level < 2) continue;
    results.push(act);
  }
  return results;
}

export function getActivityOutcomeSummary(
  npcName: string,
  activityId: SocialActivityId,
): { title: string; detail: string; memory: string } {
  switch (activityId) {
    case 'coffee_tea':
      return {
        title: `Shared Tea & Coffee with ${npcName}`,
        detail: 'Easy conversation over warm mugs made the afternoon feel unhurried.',
        memory: 'Shared coffee and quiet conversation',
      };
    case 'sit_together':
      return {
        title: `Relaxed Together with ${npcName}`,
        detail: 'Sitting together in comfortable silence deepened your sense of ease.',
        memory: 'Spent quiet time sitting together',
      };
    case 'watch_tv':
      return {
        title: `Watched a Film with ${npcName}`,
        detail: 'Trading quiet commentary on the sofa turned a simple evening into a memory.',
        memory: 'Watched television together in the living room',
      };
    case 'gardening':
      return {
        title: `Tended the Garden with ${npcName}`,
        detail: 'Working side by side among the planters felt natural and grounding.',
        memory: 'Tended the neighborhood garden beds together',
      };
    case 'neighborhood_walk':
      return {
        title: `Neighborhood Walk with ${npcName}`,
        detail: 'Walking together along Alder Lane brought out easy laughter and candor.',
        memory: 'Walked together along Alder Lane',
      };
    case 'household_help':
      return {
        title: `Helped ${npcName} with Household Tasks`,
        detail: 'Pitching in without being asked earned her quiet appreciation.',
        memory: 'Helped organize the kitchen and household',
      };
    case 'shared_meal':
      return {
        title: `Shared a Meal with ${npcName}`,
        detail: 'Good food and attentive listening turned dinner into the highlight of the day.',
        memory: 'Shared a home-cooked meal together',
      };
    case 'visit_home':
      return {
        title: `Hosted ${npcName} at 12 Alder Lane`,
        detail: 'She lingered by your living room window, appreciating the calm space you built.',
        memory: 'Visited 12 Alder Lane together',
      };
    case 'evening_talk':
      return {
        title: `Evening Conversation with ${npcName}`,
        detail: 'As the street quieted down, the warmth between you felt unmistakable and sincere.',
        memory: 'Shared a heartfelt evening conversation',
      };
    case 'flirt_compliment':
      return {
        title: `Warm Moment with ${npcName}`,
        detail: 'A sincere compliment caught her off guard and lingered in her smile.',
        memory: 'Shared a warm, genuine compliment',
      };
    case 'hold_hands':
      return {
        title: `Held Hands with ${npcName}`,
        detail: 'A quiet, lingering touch spoke louder than conversation.',
        memory: 'Held hands in comfortable closeness',
      };
    case 'warm_hug':
      return {
        title: `Shared an Embrace with ${npcName}`,
        detail: 'She relaxed comfortably against you as the moment slowed down.',
        memory: 'Shared a long, warm embrace',
      };
    case 'romantic_kiss':
      return {
        title: `Shared a Kiss with ${npcName}`,
        detail: 'Unhurried, tender, and unmistakable—the closeness between you deepened.',
        memory: 'Shared a tender romantic kiss',
      };
    case 'cuddle_sofa':
      return {
        title: `Cuddled Close with ${npcName}`,
        detail: 'Settling closely together turned a quiet evening into something personal.',
        memory: 'Cuddled closely together during a quiet evening',
      };
    case 'private_evening':
      return {
        title: `Private Evening with ${npcName}`,
        detail: 'The house fell into warm evening quiet as you shared an unhurried private night together.',
        memory: 'Spent an unforgettable, unhurried private evening together',
      };
  }
}
