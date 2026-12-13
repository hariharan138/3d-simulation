// Loads buildings, roads, parks, water and trees around a point from OpenStreetMap (Overpass API)
// and projects them to local metres: x = east, z = south (so north is -z), origin at the centre.

// Public Overpass servers, tried in order. Each can be busy or rate-limited at times.
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

// Overpass reports errors (busy, rate limit, timeout) as an XML/HTML page, sometimes with status 200.
function serverError(text, status) {
  const msg =
    text.match(/<strong[^>]*>\s*Error\s*<\/strong>\s*:?\s*([^<]+)/i)?.[1] ||
    text.match(/<remark>\s*([^<]+)/i)?.[1] ||
    text.match(/<title>\s*([^<]+)/i)?.[1] ||
    `status ${status}`;
  return new Error(`Map server busy or refused the request (${msg.trim().slice(0, 140)})`);
}

export function projector({ lat, lng }) {
  const kx = 111320 * Math.cos((lat * Math.PI) / 180);
  const kz = 110540;
  return ([lo, la]) => [(lo - lng) * kx, -(la - lat) * kz];
}

function query({ lat, lng }, r) {
  const a = `(around:${r},${lat},${lng})`;
  return `[out:json][timeout:60];
(
  way["building"]${a};
  relation["building"]${a};
  way["highway"]${a};
  way["leisure"~"park|garden|playground|pitch"]${a};
  way["landuse"~"grass|recreation_ground|village_green"]${a};
  way["natural"~"water|wood|scrub"]${a};
  node["natural"="tree"]${a};
);
out body;
>;
out skel qt;`;
}

const ROAD_WIDTH = {
  motorway: 14, trunk: 14, primary: 12, secondary: 10, tertiary: 8,
  unclassified: 6, residential: 6, living_street: 5, service: 4,
  footway: 2, path: 1.5, pedestrian: 4, cycleway: 2, steps: 2, track: 3,
};

// Deterministic pseudo-random number from an id, so untagged buildings keep the same height.
const rand = (id) => {
  let x = Math.sin(Number(id) * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

function buildingHeight(tags, id) {
  const h = parseFloat(tags.height);
  if (Number.isFinite(h) && h > 0) return { height: h, estimated: false };
  const lv = parseFloat(tags['building:levels']);
  if (Number.isFinite(lv) && lv > 0) return { height: lv * 3.2, estimated: false };
  // Untagged: typical Banashankari houses are G+1 to G+3.
  return { height: (2 + Math.floor(rand(id) * 3)) * 3.2, estimated: true };
}

export function parse(json, center) {
  const proj = projector(center);
  const nodes = new Map();
  const ways = new Map();
  for (const e of json.elements) {
    if (e.type === 'node') nodes.set(e.id, e);
    if (e.type === 'way') ways.set(e.id, e);
  }
  const pts = (way) => (way.nodes || []).map((n) => nodes.get(n)).filter(Boolean).map((n) => proj([n.lon, n.lat]));

  const out = { buildings: [], roads: [], green: [], water: [], trees: [] };
  for (const e of json.elements) {
    const t = e.tags || {};
    if (e.type === 'way') {
      const p = pts(e);
      if (p.length < 2) continue;
      if (t.building) {
        if (p.length < 4) continue;
        out.buildings.push({ id: `w${e.id}`, name: t.name || t['addr:housename'] || '', points: p, ...buildingHeight(t, e.id) });
      } else if (t.highway) {
        out.roads.push({ id: `w${e.id}`, kind: t.highway, name: t.name || '', width: ROAD_WIDTH[t.highway] ?? 4, points: p });
      } else if (t.natural === 'water') {
        out.water.push({ id: `w${e.id}`, points: p });
      } else if (t.leisure || t.landuse || t.natural) {
        out.green.push({ id: `w${e.id}`, points: p });
      }
    } else if (e.type === 'relation' && t.building) {
      // Multipolygon buildings: draw each outer ring as its own footprint.
      for (const m of e.members || []) {
        if (m.type !== 'way' || m.role !== 'outer') continue;
        const w = ways.get(m.ref);
        const p = w ? pts(w) : [];
        if (p.length >= 4)
          out.buildings.push({ id: `r${e.id}_${m.ref}`, name: t.name || '', points: p, ...buildingHeight(t, e.id) });
      }
    } else if (e.type === 'node' && t.natural === 'tree') {
      out.trees.push(proj([e.lon, e.lat]));
    }
  }
  return out;
}

const cacheKey = (c, r) => `osm:${c.lat.toFixed(5)},${c.lng.toFixed(5)},${r}`;

export async function loadArea(center, radius, { signal } = {}) {
  try {
    const hit = localStorage.getItem(cacheKey(center, radius));
    if (hit) return parse(JSON.parse(hit), center);
  } catch {
    /* storage unavailable */
  }
  let lastErr;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        body: 'data=' + encodeURIComponent(query(center, radius)),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        signal,
      });
      const text = await res.text();
      if (!res.ok || !text.trimStart().startsWith('{')) throw serverError(text, res.status);
      const json = JSON.parse(text);
      if (json.remark && !json.elements?.length) throw new Error(`Map server: ${json.remark.slice(0, 140)}`);
      try {
        localStorage.setItem(cacheKey(center, radius), JSON.stringify(json));
      } catch {
        /* too big or storage unavailable: skip caching */
      }
      return parse(json, center);
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      lastErr = e;
    }
  }
  throw new Error(
    `Couldn't load the map from any OpenStreetMap server. ${lastErr?.message ?? ''} Wait a minute and press Try again.`.trim(),
  );
}

export function centroid(points) {
  let x = 0;
  let z = 0;
  for (const [px, pz] of points) {
    x += px;
    z += pz;
  }
  return [x / points.length, z / points.length];
}
