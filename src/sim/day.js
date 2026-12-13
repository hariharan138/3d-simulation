import { TABLES, SEATS, PARKING } from './layout.js';

// Times are minutes from midnight. 6:00 AM = 360, 10:00 PM = 1320.
export const DAY_START = 360;
export const DAY_END = 1320;

// Small seeded random generator so the same seed gives the same day.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Builds one day of customers. Each customer gets a seat or parking bay
// only if one is free when they arrive.
export function generateDay(seed = 7) {
  const rand = mulberry32(seed);
  const raw = [];
  for (let i = 0; i < 140; i++) {
    const arrive = 380 + rand() * 900;
    raw.push({
      arrive,
      leave: arrive + 15 + rand() * 55,
      wantsSeat: rand() < 0.75,
      wantsParking: rand() < 0.45,
      tea: rand() < 0.6,
      snack: rand() < 0.4,
      orderAt: arrive + 2 + rand() * 6,
      hue: Math.floor(rand() * 360),
    });
  }
  raw.sort((a, b) => a.arrive - b.arrive);

  const seatFreeAt = Array.from({ length: TABLES }, () => Array(SEATS).fill(0));
  const spotFreeAt = Array(PARKING).fill(0);

  return raw.map((c, id) => {
    let table = -1;
    let seat = -1;
    let spot = -1;

    if (c.wantsSeat) {
      outer: for (let t = 0; t < TABLES; t++) {
        for (let s = 0; s < SEATS; s++) {
          if (seatFreeAt[t][s] <= c.arrive) {
            table = t;
            seat = s;
            seatFreeAt[t][s] = c.leave;
            break outer;
          }
        }
      }
    }

    if (c.wantsParking) {
      const i = spotFreeAt.findIndex((freeAt) => freeAt <= c.arrive);
      if (i >= 0) {
        spot = i;
        spotFreeAt[i] = c.leave;
      }
    }

    return { ...c, id, seated: table >= 0, table, seat, spot };
  });
}

// Numbers shown on the dashboard at minute t of the day.
export function deriveStats(customers, t) {
  const s = {
    entered: 0, left: 0, inside: 0, seated: 0, parking: 0,
    teas: 0, snacks: 0, orders: 0, pending: 0, revenue: 0,
  };
  const busyTables = new Set();

  for (const c of customers) {
    if (c.arrive <= t) s.entered++;
    if (c.leave <= t) s.left++;

    if (c.arrive <= t && t < c.leave) {
      s.inside++;
      if (c.seated) {
        s.seated++;
        busyTables.add(c.table);
      }
      if (c.spot >= 0) s.parking++;
    }

    if (c.orderAt <= t) {
      if (c.tea) {
        s.teas++;
        s.revenue += 30;
      }
      if (c.snack) {
        s.snacks++;
        s.revenue += 60;
      }
      if (c.tea || c.snack) {
        s.orders++;
        if (t < c.orderAt + 4) s.pending++; // served 4 minutes after ordering
      }
    }
  }

  return {
    ...s,
    tablesOccupied: busyTables.size,
    tablesFree: TABLES - busyTables.size,
    parkingPct: Math.round((s.parking / PARKING) * 100),
    lowStock: 4,
    staffOnShift: 4,
    staffTotal: 12,
  };
}

export function fmtTime(min) {
  const h = Math.floor(min / 60) % 24;
  const m = Math.floor(min % 60);
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
