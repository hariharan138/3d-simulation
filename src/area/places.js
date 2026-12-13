// Nearby places from Google (Places API, New) — used only when you add your own API key.
// OpenStreetMap places are always shown; Google usually knows many more small shops in Bengaluru.
import { projector } from './osm.js';

// Google place types grouped into the same categories as the OpenStreetMap pins.
const GROUPS = [
  ['food', ['restaurant', 'cafe', 'bakery', 'meal_takeaway', 'fast_food_restaurant']],
  ['shop', ['grocery_store', 'supermarket', 'convenience_store', 'clothing_store', 'electronics_store', 'hardware_store', 'store']],
  ['health', ['hospital', 'pharmacy', 'doctor', 'dentist']],
  ['school', ['school', 'university', 'primary_school', 'secondary_school', 'library']],
  ['bank', ['bank', 'atm']],
  ['temple', ['hindu_temple', 'church', 'mosque']],
  ['bus', ['bus_station', 'bus_stop', 'transit_station']],
  ['other', ['gym', 'park', 'post_office', 'gas_station', 'beauty_salon', 'laundry']],
];

const cacheKey = (c, r) => `gplaces:${c.lat.toFixed(5)},${c.lng.toFixed(5)},${r}`;

export async function loadGooglePlaces(apiKey, center, radius) {
  try {
    const hit = localStorage.getItem(cacheKey(center, radius));
    if (hit) return JSON.parse(hit);
  } catch {
    /* storage unavailable */
  }
  const proj = projector(center);
  const out = [];
  const seen = new Set();
  let firstError = null;
  for (const [cat, types] of GROUPS) {
    try {
      const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'places.id,places.displayName,places.location,places.primaryTypeDisplayName',
        },
        body: JSON.stringify({
          includedTypes: types,
          maxResultCount: 20,
          rankPreference: 'DISTANCE',
          locationRestriction: { circle: { center: { latitude: center.lat, longitude: center.lng }, radius } },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || `Google Places said ${res.status}`);
      for (const p of json.places || []) {
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        const [x, z] = proj([p.location.longitude, p.location.latitude]);
        out.push({ id: `g_${p.id}`, name: p.displayName?.text || '', cat, kind: p.primaryTypeDisplayName?.text || '', x, z, source: 'google' });
      }
    } catch (e) {
      firstError ??= e;
    }
  }
  if (!out.length && firstError) throw firstError;
  try {
    localStorage.setItem(cacheKey(center, radius), JSON.stringify(out));
  } catch {
    /* skip caching */
  }
  return out;
}
