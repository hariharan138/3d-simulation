// Positions are in metres, matching src/data/room.json (origin at the back-left floor corner).
// Each zone is a standing spot next to the object.
export const ZONES = {
  bed: { label: 'Bed', pos: [1.875, 0, 0.825] }, // floor mattress
  desk: { label: 'Desk', pos: [1.95, 0, 3.35] }, // study table, chair side
  wardrobe: { label: 'Wardrobe', pos: [0.6, 0, 0.9] }, // in front of the wardrobe
  door: { label: 'Door', pos: [3.6, 0, 1.4] }, // inside the main door (notch wall)
  washroom: { label: 'Washroom', pos: [4.75, 0, 1.6] }, // inside the washroom (behind the right wall)
  away: { label: 'Away', pos: null },
};

// A sample day, in minutes from midnight. Replace with your real routine.
export const SCHEDULE = [
  { start: 0, end: 400, zone: 'bed' },
  { start: 400, end: 420, zone: 'washroom' },
  { start: 420, end: 440, zone: 'wardrobe' },
  { start: 440, end: 460, zone: 'door' },
  { start: 460, end: 1020, zone: 'away' },
  { start: 1020, end: 1040, zone: 'door' },
  { start: 1040, end: 1140, zone: 'desk' },
  { start: 1140, end: 1200, zone: 'wardrobe' },
  { start: 1200, end: 1275, zone: 'desk' },
  { start: 1275, end: 1290, zone: 'washroom' },
  { start: 1290, end: 1380, zone: 'bed' },
  { start: 1380, end: 1440, zone: 'bed' },
];

export function zoneAt(t) {
  return SCHEDULE.find((s) => t >= s.start && t < s.end) ?? SCHEDULE[SCHEDULE.length - 1];
}

function minutesIn(zone, t) {
  let total = 0;
  for (const s of SCHEDULE) {
    if (s.zone !== zone) continue;
    total += Math.max(0, Math.min(s.end, t) - s.start);
  }
  return total;
}

export function deriveRoomStats(t) {
  const current = zoneAt(t);
  const next = SCHEDULE.find((s) => s.start > t);
  const occupied = current.zone !== 'away';
  const hour = t / 60;

  return {
    status: occupied ? 'Occupied' : 'Empty',
    activity: ZONES[current.zone].label,
    lights: occupied && (hour >= 17 || hour < 7),
    trips: SCHEDULE.filter((s) => s.zone === 'away' && s.end <= t).length,
    sleepH: minutesIn('bed', t) / 60,
    deskH: minutesIn('desk', t) / 60,
    awayH: minutesIn('away', t) / 60,
    nextLabel: next ? ZONES[next.zone].label : 'None',
    nextAt: next ? next.start : null,
  };
}
