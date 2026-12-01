import type { DailyRoutineSlot, NpcId, Waypoint2D } from './types';

/**
 * Independent 24-hour schedules for all three adult female residents,
 * using verified unobstructed coordinates inside the existing three buildings & gardens.
 */
export const DAILY_ROUTINES: Record<NpcId, DailyRoutineSlot[]> = {
  // Character 2 — Claire Bennett (Building 2 — 14 Alder Lane)
  neighbor: [
    {
      id: 'claire-morning-coffee',
      npcId: 'neighbor',
      startHour: 6.5,
      endHour: 9.25,
      label: 'Brewing Morning Espresso',
      buildingId: 'house2',
      roomLabel: '14 Alder Kitchen',
      x: 15.2,
      z: -3.9,
      floorY: 0.185,
      yaw: Math.PI,
      posture: 'standing',
      expression: 'composed',
      gesture: 'none',
      activityKind: 'morning_coffee',
    },
    {
      id: 'claire-garden-care',
      npcId: 'neighbor',
      startHour: 9.25,
      endHour: 11.75,
      label: 'Tending Front Garden',
      buildingId: 'exterior',
      roomLabel: '14 Alder Garden',
      x: 16.0,
      z: 2.05,
      floorY: 0.0,
      yaw: Math.PI,
      posture: 'standing',
      expression: 'calm',
      gesture: 'open_explain',
      activityKind: 'gardening',
    },
    {
      id: 'claire-midday-lunch',
      npcId: 'neighbor',
      startHour: 11.75,
      endHour: 13.0,
      label: 'Preparing Light Lunch',
      buildingId: 'house2',
      roomLabel: '14 Alder Kitchen',
      x: 15.05,
      z: -3.65,
      floorY: 0.185,
      yaw: Math.PI,
      posture: 'standing',
      expression: 'calm',
      gesture: 'none',
      activityKind: 'eating',
    },
    {
      id: 'claire-afternoon-living',
      npcId: 'neighbor',
      startHour: 13.0,
      endHour: 15.5,
      label: 'Checking Messages & Reading',
      buildingId: 'house2',
      roomLabel: '14 Alder Living Room',
      x: 12.4,
      z: -3.85,
      floorY: 0.185,
      yaw: 0.15,
      posture: 'standing',
      expression: 'composed',
      gesture: 'phone_use',
      activityKind: 'phone_check',
    },
    {
      id: 'claire-afternoon-social',
      npcId: 'neighbor',
      startHour: 15.5,
      endHour: 16.75,
      label: 'Chatting on Alder Lane Green',
      buildingId: 'exterior',
      roomLabel: 'Alder Lane Green',
      x: 1.45,
      z: 2.55,
      floorY: 0.0,
      yaw: -Math.PI * 0.45,
      posture: 'standing',
      expression: 'warm_smile',
      gesture: 'open_explain',
      activityKind: 'socializing',
    },
    {
      id: 'claire-sunset-patio',
      npcId: 'neighbor',
      startHour: 16.75,
      endHour: 19.75,
      label: 'Relaxing on Garden Patio',
      buildingId: 'house2',
      roomLabel: '14 Alder Garden Patio',
      x: 19.8,
      z: -1.15,
      floorY: 0.12,
      yaw: -0.5,
      posture: 'standing',
      expression: 'calm',
      gesture: 'none',
      activityKind: 'patio_lounging',
    },
    {
      id: 'claire-evening-sofa',
      npcId: 'neighbor',
      startHour: 19.75,
      endHour: 22.5,
      label: 'Evening Unwind on Sofa',
      buildingId: 'house2',
      roomLabel: '14 Alder Living Room',
      x: 8.85,
      z: -3.3,
      floorY: 0.185,
      yaw: Math.PI / 2,
      posture: 'sitting',
      expression: 'calm',
      gesture: 'none',
      activityKind: 'evening_unwind',
    },
    {
      id: 'claire-night-rest',
      npcId: 'neighbor',
      startHour: 22.5,
      endHour: 6.5,
      label: 'Resting for the Night',
      buildingId: 'house2',
      roomLabel: '14 Alder Bedroom',
      x: 14.3,
      z: -8.2,
      floorY: 0.185,
      yaw: 0.25,
      posture: 'sitting',
      expression: 'tired',
      gesture: 'none',
      activityKind: 'sleeping',
    },
  ],

  // Character 3 — Hannah Mercer (Building 3 — 15 Alder Lane)
  resident: [
    {
      id: 'hannah-morning-tea',
      npcId: 'resident',
      startHour: 6.5,
      endHour: 9.5,
      label: 'Morning Tea & Breakfast',
      buildingId: 'house3',
      roomLabel: '15 Alder Kitchen',
      x: 0.35,
      z: 16.7,
      floorY: 0.185,
      yaw: 0.4,
      posture: 'standing',
      expression: 'warm_smile',
      gesture: 'none',
      activityKind: 'eating',
    },
    {
      id: 'hannah-deck-breeze',
      npcId: 'resident',
      startHour: 9.5,
      endHour: 12.25,
      label: 'Checking Phone on Front Deck',
      buildingId: 'house3',
      roomLabel: '15 Alder Front Deck',
      x: -3.45,
      z: 14.55,
      floorY: 0.14,
      yaw: Math.PI,
      posture: 'standing',
      expression: 'warm_smile',
      gesture: 'phone_use',
      activityKind: 'phone_check',
    },
    {
      id: 'hannah-afternoon-living',
      npcId: 'resident',
      startHour: 12.25,
      endHour: 15.5,
      label: 'Relaxing in Living Area',
      buildingId: 'house3',
      roomLabel: '15 Alder Living Area',
      x: -1.65,
      z: 18.6,
      floorY: 0.185,
      yaw: Math.PI,
      posture: 'standing',
      expression: 'warm_smile',
      gesture: 'none',
      activityKind: 'relaxing',
    },
    {
      id: 'hannah-sunset-bench',
      npcId: 'resident',
      startHour: 15.5,
      endHour: 19.0,
      label: 'Socializing by Park Bench',
      buildingId: 'exterior',
      roomLabel: 'Alder Lane Green',
      x: 0.25,
      z: 2.65,
      floorY: 0.0,
      yaw: 0.35,
      posture: 'standing',
      expression: 'warm_smile',
      gesture: 'open_explain',
      activityKind: 'socializing',
    },
    {
      id: 'hannah-evening-tv',
      npcId: 'resident',
      startHour: 19.0,
      endHour: 22.5,
      label: 'Watching Evening Show',
      buildingId: 'house3',
      roomLabel: '15 Alder Living Area',
      x: -3.55,
      z: 17.8,
      floorY: 0.185,
      yaw: -Math.PI / 2,
      posture: 'sitting',
      expression: 'warm_smile',
      gesture: 'none',
      activityKind: 'watching_tv',
    },
    {
      id: 'hannah-night-rest',
      npcId: 'resident',
      startHour: 22.5,
      endHour: 6.5,
      label: 'Resting in West Bedroom',
      buildingId: 'house3',
      roomLabel: '15 Alder West Bedroom',
      x: -3.7,
      z: 22.7,
      floorY: 0.185,
      yaw: Math.PI,
      posture: 'sitting',
      expression: 'tired',
      gesture: 'none',
      activityKind: 'sleeping',
    },
  ],

  // Character 4 — Nadia Lin (Building 3 — 15 Alder Lane Housekeeper)
  housekeeper: [
    {
      id: 'nadia-morning-kitchen',
      npcId: 'housekeeper',
      startHour: 6.0,
      endHour: 10.0,
      label: 'Cooking Breakfast & Kitchen Prep',
      buildingId: 'house3',
      roomLabel: '15 Alder Kitchen',
      x: 2.68,
      z: 17.8,
      floorY: 0.185,
      yaw: Math.PI / 2,
      posture: 'standing',
      expression: 'attentive',
      gesture: 'open_explain',
      activityKind: 'kitchen_prep',
    },
    {
      id: 'nadia-midday-tidy',
      npcId: 'housekeeper',
      startHour: 10.0,
      endHour: 13.25,
      label: 'Cleaning & Organizing Household',
      buildingId: 'house3',
      roomLabel: '15 Alder Living & Hall',
      x: 0.4,
      z: 19.1,
      floorY: 0.185,
      yaw: Math.PI,
      posture: 'standing',
      expression: 'attentive',
      gesture: 'none',
      activityKind: 'cleaning',
    },
    {
      id: 'nadia-afternoon-kitchen',
      npcId: 'housekeeper',
      startHour: 13.25,
      endHour: 16.25,
      label: 'Afternoon Tea & Checking Phone',
      buildingId: 'house3',
      roomLabel: '15 Alder Kitchen',
      x: 2.68,
      z: 18.65,
      floorY: 0.185,
      yaw: Math.PI,
      posture: 'standing',
      expression: 'calm',
      gesture: 'phone_use',
      activityKind: 'phone_check',
    },
    {
      id: 'nadia-sunset-garden',
      npcId: 'housekeeper',
      startHour: 16.25,
      endHour: 19.0,
      label: 'Tending 15 Alder Planters',
      buildingId: 'exterior',
      roomLabel: '15 Alder Front Garden',
      x: 3.1,
      z: 13.45,
      floorY: 0.08,
      yaw: 0,
      posture: 'standing',
      expression: 'calm',
      gesture: 'open_explain',
      activityKind: 'gardening',
    },
    {
      id: 'nadia-evening-unwind',
      npcId: 'housekeeper',
      startHour: 19.0,
      endHour: 22.5,
      label: 'Quiet Evening Tea & Dinner',
      buildingId: 'house3',
      roomLabel: '15 Alder Kitchen',
      x: 2.55,
      z: 17.1,
      floorY: 0.185,
      yaw: -Math.PI / 2,
      posture: 'standing',
      expression: 'calm',
      gesture: 'none',
      activityKind: 'eating',
    },
    {
      id: 'nadia-night-rest',
      npcId: 'housekeeper',
      startHour: 22.5,
      endHour: 6.0,
      label: 'Resting in East Bedroom',
      buildingId: 'house3',
      roomLabel: '15 Alder East Bedroom',
      x: 3.7,
      z: 22.7,
      floorY: 0.185,
      yaw: Math.PI,
      posture: 'sitting',
      expression: 'tired',
      gesture: 'none',
      activityKind: 'sleeping',
    },
  ],
};

function normalizeHour(h: number): number {
  const m = h % 24;
  return m < 0 ? m + 24 : m;
}

export function isHourInSlot(hour: number, slot: DailyRoutineSlot): boolean {
  const h = normalizeHour(hour);
  if (slot.startHour < slot.endHour) {
    return h >= slot.startHour && h < slot.endHour;
  }
  // Wraps across midnight (e.g., 22.5 -> 6.5)
  return h >= slot.startHour || h < slot.endHour;
}

export function getActiveRoutineSlot(npcId: NpcId, hour: number): DailyRoutineSlot {
  const slots = DAILY_ROUTINES[npcId];
  for (let i = 0; i < slots.length; i++) {
    if (isHourInSlot(hour, slots[i])) {
      return slots[i];
    }
  }
  return slots[0];
}

/**
 * Computes a collision-safe doorway-routed path between an NPC's current position and target
 * routine position so characters walk naturally through doors & hallways instead of clipping walls.
 */
export function buildSafeNpcPath(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  npcId: NpcId,
): Waypoint2D[] {
  const pts: Waypoint2D[] = [];
  const pushIfFar = (x: number, z: number) => {
    const prev = pts.length > 0 ? pts[pts.length - 1] : { x: fromX, z: fromZ };
    if (Math.hypot(x - prev.x, z - prev.z) > 0.35) {
      pts.push({ x, z });
    }
  };

  if (npcId === 'neighbor') {
    const fromInHouse = fromX >= 7.5 && fromX <= 18.5 && fromZ >= -11.0 && fromZ <= -1.0;
    const toInHouse = toX >= 7.5 && toX <= 18.5 && toZ >= -11.0 && toZ <= -1.0;
    const fromBed = fromInHouse && fromZ < -6.8;
    const toBed = toInHouse && toZ < -6.8;
    const toPatio = toX > 18.5 && toZ < 0.8;
    const fromPatio = fromX > 18.5 && fromZ < 0.8;

    if (fromBed && !toBed) {
      pushIfFar(14.2, -6.3);
      pushIfFar(13.0, -4.4);
    }
    if (fromPatio && !toPatio) {
      pushIfFar(19.2, -3.3);
      pushIfFar(17.5, -3.3);
    }
    if (fromInHouse && !toInHouse && !toPatio) {
      pushIfFar(13.0, -2.2);
      pushIfFar(13.0, 0.4);
    }
    if (!fromInHouse && !fromPatio && toInHouse) {
      pushIfFar(13.0, 0.4);
      pushIfFar(13.0, -2.2);
    }
    if (toPatio && !fromPatio) {
      if (!fromInHouse) {
        pushIfFar(13.0, 0.4);
        pushIfFar(13.0, -2.6);
      }
      pushIfFar(17.5, -3.3);
      pushIfFar(19.2, -3.3);
    }
    if (toBed && !fromBed) {
      pushIfFar(13.0, -4.4);
      pushIfFar(13.0, -6.3);
      pushIfFar(14.2, -6.3);
      pushIfFar(14.2, -7.8);
    }
  } else {
    // Building 3 residents (Hannah & Nadia)
    const fromInHouse = fromX >= -7.0 && fromX <= 7.0 && fromZ >= 15.5 && fromZ <= 25.5;
    const toInHouse = toX >= -7.0 && toX <= 7.0 && toZ >= 15.5 && toZ <= 25.5;
    const fromRear = fromInHouse && fromZ > 21.3;
    const toRear = toInHouse && toZ > 21.3;

    if (fromRear && !toRear) {
      const doorX = fromX < 0 ? -3.4 : 3.4;
      pushIfFar(doorX, 20.75);
      pushIfFar(-1.2, 20.75);
      pushIfFar(-1.2, 18.8);
    }
    if (fromInHouse && !toInHouse) {
      pushIfFar(-1.2, 16.5);
      pushIfFar(-1.2, 14.3);
      if (toZ < 12.0) {
        pushIfFar(-1.2, 12.8);
        pushIfFar(0.2, 5.0);
      }
    }
    if (!fromInHouse && toInHouse) {
      if (fromZ < 12.0) {
        pushIfFar(0.2, 5.0);
        pushIfFar(-1.2, 12.8);
      }
      pushIfFar(-1.2, 14.3);
      pushIfFar(-1.2, 16.5);
    }
    if (toRear && !fromRear) {
      pushIfFar(-1.2, 18.8);
      pushIfFar(-1.2, 20.75);
      const doorX = toX < 0 ? -3.4 : 3.4;
      pushIfFar(doorX, 20.75);
      pushIfFar(doorX, 22.3);
    }
  }

  pushIfFar(toX, toZ);
  return pts;
}
