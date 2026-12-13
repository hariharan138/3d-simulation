// Walking routes along real streets: a graph of the map's roads and a shortest-path search.

const key = ([x, z]) => `${x.toFixed(2)},${z.toFixed(2)}`;

// Roads that share a node (same coordinates) are joined.
export function buildGraph(roads) {
  const nodes = new Map(); // key -> { p, edges: [{ to, w }] }
  const get = (p) => {
    const k = key(p);
    if (!nodes.has(k)) nodes.set(k, { k, p, edges: [] });
    return nodes.get(k);
  };
  for (const r of roads) {
    if (r.kind === 'motorway' || r.kind === 'steps') continue;
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = get(r.points[i]);
      const b = get(r.points[i + 1]);
      const w = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]);
      a.edges.push({ to: b.k, w });
      b.edges.push({ to: a.k, w });
    }
  }
  return nodes;
}

// Marks each node with the size of the street network it belongs to, so routes start and end on
// the main network rather than on a short lane the map doesn't connect to anything.
function markComponents(nodes) {
  if (nodes.__marked) return;
  let id = 0;
  for (const n of nodes.values()) {
    if (n.comp !== undefined) continue;
    const stack = [n];
    const members = [];
    n.comp = id;
    while (stack.length) {
      const c = stack.pop();
      members.push(c);
      for (const e of c.edges) {
        const t = nodes.get(e.to);
        if (t.comp === undefined) {
          t.comp = id;
          stack.push(t);
        }
      }
    }
    for (const m of members) m.compSize = members.length;
    id++;
  }
  nodes.__marked = true;
}

function nearest(nodes, [x, z], minSize = 0) {
  let best = null;
  let bd = Infinity;
  for (const n of nodes.values()) {
    if (n.compSize < minSize) continue;
    const d = (n.p[0] - x) ** 2 + (n.p[1] - z) ** 2;
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

// Small binary heap for Dijkstra.
class Heap {
  constructor() {
    this.a = [];
  }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
  get size() {
    return this.a.length;
  }
}

// Returns { points, metres } from one point to another along the streets, or null.
export function walkRoute(nodes, from, to) {
  if (!nodes.size) return null;
  markComponents(nodes);
  let biggest = 0;
  for (const n of nodes.values()) biggest = Math.max(biggest, n.compSize);
  const s = nearest(nodes, from, biggest);
  const t = nearest(nodes, to, biggest);
  const dist = new Map([[s.k, 0]]);
  const prev = new Map();
  const h = new Heap();
  h.push([0, s.k]);
  while (h.size) {
    const [d, k] = h.pop();
    if (k === t.k) break;
    if (d > (dist.get(k) ?? Infinity)) continue;
    for (const e of nodes.get(k).edges) {
      const nd = d + e.w;
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        prev.set(e.to, k);
        h.push([nd, e.to]);
      }
    }
  }
  if (!dist.has(t.k)) return null;
  const path = [];
  for (let k = t.k; k; k = prev.get(k)) path.push(nodes.get(k).p);
  path.reverse();
  const points = [from, ...path, to];
  let metres = 0;
  for (let i = 0; i < points.length - 1; i++) metres += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
  return { points, metres };
}
