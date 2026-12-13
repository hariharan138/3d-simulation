// OpenStreetMap usually has Bengaluru's roads but only some of its houses. These helpers fill the
// empty lots along each street with typical houses, and build a sample neighbourhood when the map
// can't be loaded at all. Everything made here is marked `generated: true`.

// Small seeded random generator, so the same area always gets the same houses.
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

// Paint colours seen on Banashankari houses.
const WALLS = ['#efe6d2', '#f3e3b5', '#e9d3c5', '#d9e4e8', '#f4f1ea', '#e7d9b9', '#dfe8d2', '#f0d9c9'];

const STREETS = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'trunk']);

// Spatial grid so overlap checks stay fast with thousands of items.
class Grid {
  constructor(cell) {
    this.cell = cell;
    this.map = new Map();
  }
  keys(x0, z0, x1, z1) {
    const c = this.cell;
    const out = [];
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++)
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) out.push(`${i},${j}`);
    return out;
  }
  add(box, item) {
    for (const k of this.keys(box[0], box[1], box[2], box[3])) {
      if (!this.map.has(k)) this.map.set(k, []);
      this.map.get(k).push(item);
    }
  }
  near(box) {
    const seen = new Set();
    for (const k of this.keys(box[0], box[1], box[2], box[3])) for (const it of this.map.get(k) || []) seen.add(it);
    return seen;
  }
}

const bbox = (pts) => {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of pts) {
    if (x < x0) x0 = x;
    if (z < z0) z0 = z;
    if (x > x1) x1 = x;
    if (z > z1) z1 = z;
  }
  return [x0, z0, x1, z1];
};
const overlap = (a, b, pad = 0) => a[0] < b[2] + pad && a[2] > b[0] - pad && a[1] < b[3] + pad && a[3] > b[1] - pad;

function segDist(px, pz, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

// Rectangle corners: centre (cx, cz), along-street direction (ux, uz), width w (along), depth d.
function rect(cx, cz, ux, uz, w, d) {
  const nx = -uz;
  const nz = ux;
  const hw = w / 2;
  const hd = d / 2;
  return [
    [cx - ux * hw - nx * hd, cz - uz * hw - nz * hd],
    [cx + ux * hw - nx * hd, cz + uz * hw - nz * hd],
    [cx + ux * hw + nx * hd, cz + uz * hw + nz * hd],
    [cx - ux * hw + nx * hd, cz - uz * hw + nz * hd],
  ];
}

export function fillHouses(area, radius, seedText = '') {
  const rand = rng(hash(`houses${seedText}`));
  const taken = new Grid(16);
  for (const b of area.buildings) taken.add(bbox(b.points), { box: bbox(b.points) });

  const roadGrid = new Grid(20);
  for (const r of area.roads)
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i];
      const b = r.points[i + 1];
      roadGrid.add(bbox([a, b]), { a, b, hw: r.width / 2 });
    }
  for (const g of [...area.green, ...area.water]) taken.add(bbox(g.points), { box: bbox(g.points) });

  const out = [];
  const limit = 2500;
  for (const r of area.roads) {
    if (!STREETS.has(r.kind)) continue;
    const setback = 1.5 + r.width / 2;
    for (let i = 0; i < r.points.length - 1 && out.length < limit; i++) {
      const [ax, az] = r.points[i];
      const [bx, bz] = r.points[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 8) continue;
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      for (const side of [1, -1]) {
        let t = 4;
        while (t < len - 4 && out.length < limit) {
          const w = 7 + rand() * 6; // plot frontage 7–13 m
          const d = 10 + rand() * 6; // depth 10–16 m
          const along = t + w / 2;
          if (along + w / 2 > len - 2) break;
          const off = setback + d / 2;
          const cx = ax + ux * along + -uz * off * side;
          const cz = az + uz * along + ux * off * side;
          t += w + 0.6 + (rand() < 0.12 ? 4 + rand() * 6 : 0); // small gaps, sometimes an empty plot
          if (Math.hypot(cx, cz) > radius) continue;
          const pts = rect(cx, cz, ux, uz, w, d);
          const box = bbox(pts);
          let ok = true;
          for (const it of taken.near(box))
            if (overlap(box, it.box, 0.4)) {
              ok = false;
              break;
            }
          if (!ok) continue;
          for (const s of roadGrid.near(box)) {
            if ([[cx, cz], ...pts].some(([px, pz]) => segDist(px, pz, s.a, s.b) < s.hw + 0.8)) {
              ok = false;
              break;
            }
          }
          if (!ok) continue;
          const floors = 2 + Math.floor(rand() * 2.6); // mostly G+1 to G+3
          const h = {
            id: `g${out.length}`,
            name: '',
            points: pts,
            center: [cx, cz],
            angle: Math.atan2(uz, ux),
            size: [w, d],
            height: floors * 3.2 + 0.9, // plus parapet
            estimated: true,
            generated: true,
            color: WALLS[Math.floor(rand() * WALLS.length)],
            tank: rand() < 0.75,
          };
          taken.add(box, { box });
          out.push(h);
        }
      }
    }
  }
  return out;
}

// A sample street grid, used only when OpenStreetMap can't be reached.
export function sampleArea(radius) {
  const roads = [];
  let n = 0;
  for (let z = -radius; z <= radius; z += 55) roads.push({ id: `s${n++}`, kind: 'residential', name: '', width: 7, points: [[-radius, z], [radius, z]] });
  for (let x = -radius; x <= radius; x += 90) roads.push({ id: `s${n++}`, kind: 'residential', name: '', width: 7, points: [[x, -radius], [x, radius]] });
  roads.push({ id: `s${n++}`, kind: 'primary', name: '100 Feet Ring Road', width: 14, points: [[-radius, -radius * 0.45], [radius, -radius * 0.4]] });
  const area = { buildings: [], roads, green: [], water: [], trees: [], sample: true };
  const r = rng(7);
  for (let i = 0; i < 60; i++) area.trees.push([(r() - 0.5) * radius * 1.8, (r() - 0.5) * radius * 1.8]);
  return area;
}

// Street trees along residential roads (Bengaluru streets are tree-lined), kept off buildings and roads.
export function streetTrees(area, radius, seedText = '') {
  const rand = rng(hash(`trees${seedText}`));
  const taken = new Grid(16);
  for (const b of area.buildings) taken.add(bbox(b.points), { box: bbox(b.points) });
  const roadGrid = new Grid(20);
  for (const r of area.roads)
    for (let i = 0; i < r.points.length - 1; i++) roadGrid.add(bbox([r.points[i], r.points[i + 1]]), { a: r.points[i], b: r.points[i + 1], hw: r.width / 2 });
  const out = [];
  for (const r of area.roads) {
    if (!STREETS.has(r.kind)) continue;
    for (let i = 0; i < r.points.length - 1 && out.length < 900; i++) {
      const [ax, az] = r.points[i];
      const [bx, bz] = r.points[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / (len || 1);
      const uz = (bz - az) / (len || 1);
      for (let t = 6 + rand() * 10; t < len - 4; t += 16 + rand() * 14) {
        const side = rand() < 0.5 ? 1 : -1;
        const off = r.width / 2 + 1.3;
        const x = ax + ux * t - uz * off * side;
        const z = az + uz * t + ux * off * side;
        if (Math.hypot(x, z) > radius) continue;
        const box = [x - 1.5, z - 1.5, x + 1.5, z + 1.5];
        let ok = true;
        for (const it of taken.near(box)) if (overlap(box, it.box)) { ok = false; break; }
        if (!ok) continue;
        for (const sg of roadGrid.near(box)) if (segDist(x, z, sg.a, sg.b) < sg.hw + 0.6) { ok = false; break; }
        if (!ok) continue;
        taken.add(box, { box });
        out.push([x, z, 0.8 + rand() * 0.6]);
      }
    }
  }
  return out;
}
