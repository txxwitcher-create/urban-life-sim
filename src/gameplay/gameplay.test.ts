import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRelationshipDelta,
  createInitialRelationships,
  evaluateRomanticInteraction,
  getRelationshipStageInfo,
  LEVEL_2_THRESHOLD,
  LEVEL_3_THRESHOLD,
  NPC_IDS,
} from './relationships';
import { buildSafeNpcPath, getActiveRoutineSlot } from './routines';
import {
  resolveDialogueChoice,
  resolveRomanticDialogueAction,
  startDialogueSession,
} from './dialogueEngine';
import { getAvailableActivitiesForContext } from './activities';
import {
  DEFAULT_PLAYER_SETTINGS,
  loadGameData,
  saveGameData,
  type StorageLike,
} from './saveSystem';
import type { GameSaveData } from './types';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('three independent relationship tracks cover 9 stages and never jump instantly', () => {
  const rels = createInitialRelationships();
  assert.equal(NPC_IDS.length, 3);

  for (const id of NPC_IDS) {
    assert.equal(rels[id].level, 1);
    assert.equal(getRelationshipStageInfo(id, 1).title, 'Introduction');
    assert.equal(getRelationshipStageInfo(id, 2).title, 'Trust');
    assert.equal(getRelationshipStageInfo(id, 3).title, 'Close Relationship');
  }

  // Single positive interaction cannot jump immediately to Level 2 or Level 3
  const singleStep = applyRelationshipDelta(rels.neighbor, {
    pointsDelta: 50, // even exaggerated input must be capped
    trustDelta: 50,
    respectDelta: 50,
    completedConversation: true,
  });
  assert.equal(singleStep.record.level, 1);
  assert.ok(singleStep.record.points < LEVEL_2_THRESHOLD);

  // Repeated thoughtful interactions gradually reach Level 2 then Level 3
  let cur = rels.neighbor;
  for (let i = 0; i < 4; i++) {
    cur = applyRelationshipDelta(cur, {
      pointsDelta: 11,
      trustDelta: 10,
      respectDelta: 8,
      completedConversation: true,
    }).record;
  }
  assert.equal(cur.level, 2);
  assert.ok(cur.unlockedActivities.includes('neighborhood_walk'));

  for (let i = 0; i < 5; i++) {
    cur = applyRelationshipDelta(cur, {
      pointsDelta: 12,
      trustDelta: 10,
      respectDelta: 8,
      completedActivity: true,
    }).record;
  }
  assert.equal(cur.level, 3);
  assert.ok(cur.points >= LEVEL_3_THRESHOLD);
  assert.ok(cur.unlockedActivities.includes('evening_talk'));

  // Pushy disrespect penalizes Claire more strongly
  const penalized = applyRelationshipDelta(rels.neighbor, {
    pointsDelta: -6,
    trustDelta: -8,
    respectDelta: -10,
  });
  assert.ok(penalized.record.points < rels.neighbor.points);
  assert.ok(penalized.record.respectScore < rels.neighbor.respectScore);
});

test('all three female NPCs follow distinct 24-hour routines across morning, daytime, evening, and night', () => {
  const sampleHours = [7.5, 11.0, 14.5, 17.5, 20.5, 23.5];

  for (const id of NPC_IDS) {
    const visitedRooms = new Set<string>();
    const visitedIds = new Set<string>();
    for (const h of sampleHours) {
      const slot = getActiveRoutineSlot(id, h);
      visitedRooms.add(slot.roomLabel);
      visitedIds.add(slot.id);
    }
    assert.ok(visitedIds.size >= 4, `${id} should transition across >=4 routine slots per day`);
    assert.ok(visitedRooms.size >= 3, `${id} should move across >=3 distinct locations per day`);

    // Late night puts every character in their bedroom resting
    const nightSlot = getActiveRoutineSlot(id, 23.5);
    assert.equal(nightSlot.activityKind, 'sleeping');
    assert.match(nightSlot.roomLabel, /Bedroom/);
  }

  // Doorway waypoint builder routes Claire out of her house through the front door (13, -1)
  const path = buildSafeNpcPath(12.4, -3.85, 16.0, 2.05, 'neighbor');
  assert.ok(path.length >= 2);
  assert.ok(path.some((p) => Math.abs(p.x - 13.0) < 0.1));
});

test('dialogue engine tracks used topics, applies consequences, and gates contextual activities', () => {
  const rels = createInitialRelationships();
  const s1 = startDialogueSession({
    npcId: 'housekeeper',
    relationship: rels.housekeeper,
    timePreset: 'afternoon',
    buildingId: 'house3',
  });
  assert.equal(s1.npcId, 'housekeeper');
  assert.ok(s1.choices.length >= 2);
  // Nadia starts with Household Help unlocked at Level 1 in Building 3
  assert.ok(s1.availableActivities.some((a) => a.id === 'household_help'));

  const firstChoice = s1.choices[0];
  const outcome = resolveDialogueChoice({
    session: s1,
    choiceId: firstChoice.id,
    relationship: rels.housekeeper,
    timePreset: 'afternoon',
    buildingId: 'house3',
    currentHour: 14.5,
  });
  assert.ok(outcome);
  assert.equal(outcome.nextDialogue.isConcluding, true);
  assert.ok(outcome.relationshipResult.record.usedDialogueIds.includes(s1.nodeId));
  assert.ok(outcome.relationshipResult.record.points > rels.housekeeper.points);

  // Starting a second conversation must advance to a fresh, non-repeated topic
  const s2 = startDialogueSession({
    npcId: 'housekeeper',
    relationship: outcome.relationshipResult.record,
    timePreset: 'afternoon',
    buildingId: 'house3',
  });
  assert.notEqual(s2.nodeId, s1.nodeId);

  // Evening talk must remain locked at Level 1 even at night
  const nightActsLv1 = getAvailableActivitiesForContext({
    npcId: 'housekeeper',
    relationship: outcome.relationshipResult.record,
    timePreset: 'night',
    buildingId: 'house3',
  });
  assert.equal(nightActsLv1.some((a) => a.id === 'evening_talk'), false);
});

test('save system persists and restores player state, relationships, dialogue history, and settings', () => {
  const store = createMemoryStorage();
  const rels = createInitialRelationships();
  rels.resident = applyRelationshipDelta(rels.resident, {
    pointsDelta: 12,
    trustDelta: 10,
    respectDelta: 8,
    usedDialogueId: 'hannah-lv1-welcome',
    memoryNote: 'Appreciated her welcome card',
    completedConversation: true,
    currentHour: 15.2,
  }).record;

  const payload: GameSaveData = {
    version: 1,
    savedAtIso: '2026-11-29T16:40:00.000Z',
    isAutosave: false,
    timeOfDayHours: 17.75,
    dayNumber: 2,
    player: {
      x: 11.4,
      y: 0.185,
      z: -3.2,
      yaw: 1.25,
      camYaw: 1.1,
      camPitch: 0.24,
      cameraMode: 'close-shoulder',
    },
    openDoorIds: ['b2-front'],
    relationships: rels,
    characterOutfits: { neighbor: 'evening_casual' },
    settings: {
      ...DEFAULT_PLAYER_SETTINGS,
      cameraSensitivity: 1.45,
      dynamicTimeFlow: false,
    },
  };

  assert.equal(saveGameData(payload, store), true);
  const loaded = loadGameData(store);
  assert.ok(loaded);
  assert.equal(loaded.dayNumber, 2);
  assert.equal(loaded.timeOfDayHours, 17.75);
  assert.equal(loaded.player.x, 11.4);
  assert.equal(loaded.player.cameraMode, 'close-shoulder');
  assert.deepEqual(loaded.openDoorIds, ['b2-front']);
  assert.equal(loaded.relationships.resident.points, rels.resident.points);
  assert.deepEqual(loaded.relationships.resident.usedDialogueIds, ['hannah-lv1-welcome']);
  assert.equal(loaded.settings.cameraSensitivity, 1.45);
  assert.equal(loaded.settings.dynamicTimeFlow, false);
  assert.equal(loaded.settings.musicVolume, DEFAULT_PLAYER_SETTINGS.musicVolume);
  assert.equal(loaded.settings.voiceVolume, DEFAULT_PLAYER_SETTINGS.voiceVolume);
});

test('consensual adult romance enforces boundaries at Lv 1 and unlocks full affection & private evening at Lv 3', () => {
  const rels = createInitialRelationships();

  // At Lv 1, Claire must gracefully decline a kiss while welcoming a sincere compliment
  const earlyKiss = evaluateRomanticInteraction('neighbor', 'romantic_kiss', rels.neighbor, 19.5);
  assert.equal(earlyKiss.accepted, false);
  assert.equal(earlyKiss.triggersCinematicEvening, false);

  const compliment = evaluateRomanticInteraction('neighbor', 'flirt_compliment', rels.neighbor, 19.5);
  assert.equal(compliment.accepted, true);
  assert.ok((compliment.relationshipDelta.attractionDelta ?? 0) > 0);

  // Build Hannah up to Level 3 with high trust, attraction, and affection
  let hannah = rels.resident;
  for (let i = 0; i < 8; i++) {
    hannah = applyRelationshipDelta(hannah, {
      pointsDelta: 12,
      trustDelta: 12,
      respectDelta: 10,
      attractionDelta: 12,
      affectionDelta: 12,
      currentHour: 20.5,
    }).record;
  }
  assert.equal(hannah.level, 3);
  assert.ok(hannah.attractionScore >= 65 && hannah.affectionScore >= 60);

  const session = startDialogueSession({
    npcId: 'resident',
    relationship: hannah,
    timePreset: 'night',
    buildingId: 'house3',
    currentHour: 21.0,
  });
  assert.ok(session.availableRomanticActions.some((a) => a.id === 'romantic_kiss'));
  assert.ok(session.availableRomanticActions.some((a) => a.id === 'private_evening'));

  const eveningOutcome = resolveRomanticDialogueAction({
    session,
    actionId: 'private_evening',
    actionLabel: 'Private Evening Together',
    relationship: hannah,
    timePreset: 'night',
    buildingId: 'house3',
    currentHour: 21.0,
  });
  assert.equal(eveningOutcome.evaluation.accepted, true);
  assert.equal(eveningOutcome.evaluation.triggersCinematicEvening, true);
  assert.equal(eveningOutcome.relationshipResult.record.currentMood, 'affectionate');

  // Verify Claire & Hannah meet socially on Alder Lane Green at 16:00
  const claireSocial = getActiveRoutineSlot('neighbor', 16.0);
  const hannahSocial = getActiveRoutineSlot('resident', 16.0);
  assert.equal(claireSocial.activityKind, 'socializing');
  assert.equal(hannahSocial.activityKind, 'socializing');
});

