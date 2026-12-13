// Cafe layout in metres. Floor is x: -8..8, z: -6..6. Counter at the back (z = -4.8).

export const TABLES = 6;
export const SEATS = 4;
export const PARKING = 12;
export const CHAIR_DIST = 0.9; // chair distance from table centre

export const TABLE_POSITIONS = [
  [-4, -1.5], [-1, -1.5], [2.5, -1.5],
  [-4, 2], [-1, 2], [2.5, 2],
];

// Unit direction of each seat around a table (left, right, back, front)
export const SEAT_OFFSETS = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
];

export const ENTRANCE = [-7.4, 0, 4.5];
export const EXIT = [7.4, 0, 4.5];

export function seatPosition(table, seat) {
  const [tx, tz] = TABLE_POSITIONS[table];
  const [ox, oz] = SEAT_OFFSETS[seat];
  return [tx + ox * CHAIR_DIST, 0, tz + oz * CHAIR_DIST];
}

// Customers without a seat wait near the entrance side of the room.
export function standingSpot(id) {
  return [-3 + ((id * 7) % 7) * 0.9, 0, 4 + ((id * 3) % 3) * 0.4];
}

// Parking bays run along the left side, outside the cafe.
export function parkingSpot(i) {
  return [-11, -5.5 + i * 0.9];
}
