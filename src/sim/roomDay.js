// Positions are in metres in the scan's own coordinates (floor at y = 0).
// The scan spans roughly x -2.2..2.4 and z -2.7..2.2.
// Edit these to match where your bed, desk, wardrobe and door really are.
export const ZONES = {
  bed: { label: 'Bed', pos: [-1.4, 0, -1.2] },
  desk: { label: 'Desk', pos: [1.4, 0, -1.6] },
  wardrobe: { label: 'Wardrobe', pos: [1.8, 0, 1.2] },
  door: { label: 'Door', pos: [-2.0, 0, 1.8] },
  away: { label: 'Away', pos: null },
};

// A sample day, in minutes from midnight. Replace with your real routine.
export const SCHEDULE = [
  { start: 0, end: 420, zone: 'bed' },
  { start: 420, end: 440, zone: 'wardrobe' },
  { start: 440, end: 460, zone: 'door' },
  { start: 460, end: 1020, zone: 'away' },
  { start: 1020, end: 1040, zone: 'door' },
  { start: 1040, end: 1140, zone: 'desk' },
  { start: 1140, end: 1200, zone: 'wardrobe' },
  { start: 1200, end: 1290, zone: 'desk' },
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
