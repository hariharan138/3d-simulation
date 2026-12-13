// Street-level detail for the realistic style, generated from the map data (no imagery is copied):
// electric poles with wires and street lights, compound walls with gates, shop fronts (signboard +
// rolling shutter) on buildings that have a shop, and parked two-wheelers, autos and cars.

import { centroid } from './osm.js';

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const hash = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
};

const STREETS = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'trunk']);

function segDist(px, pz, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

// Oriented rectangle around a footprint, square to its longest wall.
export function orientedRect(points) {
  let best = 0;
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[(i + 1) % points.length];
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L > best) {
      best = L;
      a = Math.atan2(z1 - z0, x1 - x0);
    }
  }
  const ux = Math.cos(a);
  const uz = Math.sin(a);
  const [cx, cz] = centroid(points);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of points) {
    const u = (x - cx) * ux + (z - cz) * uz;
    const v = -(x - cx) * uz + (z - cz) * ux;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u);
    v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  const at = (u, v) => [cx + ux * u - uz * v, cz + uz * u + ux * v];
  return { cx, cz, ux, uz, a, u0, u1, v0, v1, at };
}

// The side of a rectangle that faces the nearest road: returns its two corners and outward normal.
function roadSide(rect, segs) {
  const { u0, u1, v0, v1, at, ux, uz } = rect;
  const sides = [
    { p: [at(u0, v0), at(u1, v0)], n: [uz, -ux] },
    { p: [at(u1, v0), at(u1, v1)], n: [ux, uz] },
    { p: [at(u1, v1), at(u0, v1)], n: [-uz, ux] },
    { p: [at(u0, v1), at(u0, v0)], n: [-ux, -uz] },
  ];
  let best = sides[0];
  let bd = Infinity;
  for (const s of sides) {
    const mx = (s.p[0][0] + s.p[1][0]) / 2;
    const mz = (s.p[0][1] + s.p[1][1]) / 2;
    for (const g of segs) {
      const d = segDist(mx, mz, g.a, g.b);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
  }
  return { ...best, dist: bd };
}

export function streetDetails(area, radius, seedText = '') {
  const rand = rng(hash(`details${seedText}`));
  const segs = [];
  for (const r of area.roads) {
    if (!STREETS.has(r.kind)) continue;
    for (let i = 0; i < r.points.length - 1; i++) segs.push({ a: r.points[i], b: r.points[i + 1], hw: r.width / 2, road: r });
  }
  const nearSegs = (x, z, R) => segs.filter((g) => segDist(x, z, g.a, g.b) < R);

  // --- poles, wires and street lights: one side of each street, about every 32 m ---
  const poles = [];
  const wires = [];
  for (const r of area.roads) {
    if (!STREETS.has(r.kind)) continue;
    const side = rand() < 0.5 ? 1 : -1;
    let prev = null;
    let carry = rand() * 20;
    for (let i = 0; i < r.points.length - 1; i++) {
      const [ax, az] = r.points[i];
      const [bx, bz] = r.points[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (!len) continue;
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      const off = r.width / 2 + 0.5;
      for (let t = carry; t < len; t += 32) {
        const x = ax + ux * t - uz * off * side;
        const z = az + uz * t + ux * off * side;
        carry = t + 32 - len;
        if (Math.hypot(x, z) > radius) {
          prev = null;
          continue;
        }
        const pole = { x, z, ax: -uz * side * -1, az: ux * side * -1, light: poles.length % 2 === 0 };
        poles.push(pole);
        if (prev) wires.push([prev, pole]);
        prev = pole;
      }
    }
  }

  // --- compound walls with a gate on the road side, for houses that stand apart ---
  const walls = [];
  const gates = [];
  const blds = area.buildings.filter((b) => b.points.length >= 4);
  const rects = blds.map((b) => ({ b, r: orientedRect(b.points) }));
  const boxes = rects.map(({ r }) => {
    const c = [r.at(r.u0 - 1.2, r.v0 - 1.2), r.at(r.u1 + 1.2, r.v0 - 1.2), r.at(r.u1 + 1.2, r.v1 + 1.2), r.at(r.u0 - 1.2, r.v1 + 1.2)];
    const xs = c.map((p) => p[0]);
    const zs = c.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  });
  rects.forEach(({ b, r }, i) => {
    if (walls.length > 2400) return;
    const w = r.u1 - r.u0;
    const d = r.v1 - r.v0;
    if (w * d > 450 || w < 4 || d < 4) return;
    const box = boxes[i];
    // skip if the wall would run into a neighbour
    for (let j = 0; j < boxes.length; j++) {
      if (j === i) continue;
      const o = boxes[j];
      if (box[0] < o[2] - 0.8 && box[2] > o[0] + 0.8 && box[1] < o[3] - 0.8 && box[3] > o[1] + 0.8) return;
    }
    const segsNear = nearSegs(r.cx, r.cz, 40);
    if (!segsNear.length) return;
    const e = 1.0;
    const R = { ...r, u0: r.u0 - e, u1: r.u1 + e, v0: r.v0 - e, v1: r.v1 + e };
    const front = roadSide(R, segsNear);
    if (front.dist < 0.8) return; // wall would sit on the road
    const corners = [R.at(R.u0, R.v0), R.at(R.u1, R.v0), R.at(R.u1, R.v1), R.at(R.u0, R.v1)];
    for (let k = 0; k < 4; k++) {
      const p = corners[k];
      const q = corners[(k + 1) % 4];
      const isFront =
        (Math.abs(p[0] - front.p[0][0]) < 1e-6 && Math.abs(p[1] - front.p[0][1]) < 1e-6) ||
        (Math.abs(q[0] - front.p[0][0]) < 1e-6 && Math.abs(q[1] - front.p[0][1]) < 1e-6 && Math.abs(p[0] - front.p[1][0]) < 1e-6);
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
      if (isFront && L > 4) {
        // leave a 3 m gate in the middle of the road side
        const gw = 3;
        const s1 = (L - gw) / 2;
        const dx = (q[0] - p[0]) / L;
        const dz = (q[1] - p[1]) / L;
        walls.push({ x: p[0] + dx * s1 / 2, z: p[1] + dz * s1 / 2, len: s1, ang });
        walls.push({ x: q[0] - dx * s1 / 2, z: q[1] - dz * s1 / 2, len: s1, ang });
        gates.push({ x: p[0] + dx * (s1 + gw / 2), z: p[1] + dz * (s1 + gw / 2), len: gw, ang });
      } else {
        walls.push({ x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, len: L, ang });
      }
    }
  });

  // --- shop fronts: a shop/food/bank/health place inside (or right by) a building gets a
  // signboard and a shutter on the building's road side ---
  const shops = [];
  const shopCats = new Set(['shop', 'food', 'bank', 'health']);
  const usedFaces = new Set();
  for (const p of area.places || []) {
    if (!shopCats.has(p.cat) || shops.length > 120) continue;
    let hit = null;
    let hd = Infinity;
    rects.forEach((x, i) => {
      const d = Math.hypot(x.r.cx - p.x, x.r.cz - p.z);
      if (d < hd) {
        hd = d;
        hit = i;
      }
    });
    if (hit === null || hd > 18) continue;
    const { r } = rects[hit];
    const side = roadSide(r, nearSegs(r.cx, r.cz, 40));
    const key = `${hit}:${side.n.join(',')}`;
    const slot = [...usedFaces].filter((k) => k.startsWith(`${hit}:`)).length;
    usedFaces.add(`${key}:${slot}`);
    const [a, b] = side.p;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const w = Math.min(4.5, L * 0.8);
    const t = Math.min(0.5, 0.25 + slot * 0.3); // several shops step along the face
    const mx = a[0] + (b[0] - a[0]) * t + side.n[0] * 0.08;
    const mz = a[1] + (b[1] - a[1]) * t + side.n[1] * 0.08;
    shops.push({ x: mx, z: mz, w, ang: Math.atan2(b[1] - a[1], b[0] - a[0]), nx: side.n[0], nz: side.n[1], name: p.name || p.kind || 'Shop', cat: p.cat, id: p.id });
  }

  // --- parked vehicles along streets ---
  const bikes = [];
  const autos = [];
  const cars = [];
  for (const g of segs) {
    const [ax, az] = g.a;
    const [bx, bz] = g.b;
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 6) continue;
    const ux = (bx - ax) / len;
    const uz = (bz - az) / len;
    for (let t = 3 + rand() * 8; t < len - 2; t += 9 + rand() * 18) {
      const side = rand() < 0.5 ? 1 : -1;
      const off = g.hw - 0.9;
      const x = ax + ux * t - uz * off * side;
      const z = az + uz * t + ux * off * side;
      if (Math.hypot(x, z) > radius) continue;
      const ang = Math.atan2(uz, ux);
      const k = rand();
      if (k < 0.62) {
        // two-wheelers usually park in a little row, at an angle
        const n = 1 + Math.floor(rand() * 3);
        for (let m = 0; m < n; m++) bikes.push({ x: x + ux * m * 0.8, z: z + uz * m * 0.8, ang: ang + 0.6 * side, color: rand() });
      } else if (k < 0.8) autos.push({ x, z, ang });
      else cars.push({ x, z, ang, color: rand() });
    }
  }

  return { poles, wires, walls, gates, shops, bikes, autos, cars };
}
