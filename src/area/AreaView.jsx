import { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import AreaScene from './AreaScene.jsx';
import { CATEGORIES, centroid, loadArea } from './osm.js';
import { loadGooglePlaces } from './places.js';
import { buildGraph, walkRoute } from './route.js';
import { streetDetails } from './details.js';
import { fillHouses, sampleArea, streetTrees } from './fill.js';
import { useSite } from './useSite.js';

// Accepts "12.9241, 77.5512" or a Google Maps link containing @lat,lng or ?q=lat,lng.
function parseLatLng(text) {
  const m = text.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  return m ? { lat: parseFloat(m[1]), lng: parseFloat(m[2]) } : null;
}

// The Google key is kept apart from the site settings so "Copy settings" never includes it.
const KEY_STORE = 'gmaps-key';
const readKey = () => {
  try {
    return localStorage.getItem(KEY_STORE) || '';
  } catch {
    return '';
  }
};

const fmtDist = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);

export default function AreaView({ zone, lights }) {
  const { site, update, reset } = useSite();
  const [raw, setRaw] = useState(null); // what OpenStreetMap returned (or the sample streets)
  const [status, setStatus] = useState('Loading the map…');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [pickMode, setPickMode] = useState(!site.buildingId);
  const [focus, setFocus] = useState('building');
  const [where, setWhere] = useState(`${site.center.lat}, ${site.center.lng}`);
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState('map'); // 'map' | 'google'
  const [apiKey, setApiKey] = useState(readKey);
  const [keyDraft, setKeyDraft] = useState(readKey);
  const [googleError, setGoogleError] = useState('');
  const [gPlaces, setGPlaces] = useState([]);
  const [gStatus, setGStatus] = useState('');
  const [hidden, setHidden] = useState(() => new Set());
  const [selectedId, setSelectedId] = useState(null);
  const [showNames, setShowNames] = useState(true);
  const look = site.look === 'real' ? 'real' : 'clean';
  const [showStreets, setShowStreets] = useState(true);

  const saveKey = (e) => {
    e.preventDefault();
    const k = keyDraft.trim();
    try {
      if (k) localStorage.setItem(KEY_STORE, k);
      else localStorage.removeItem(KEY_STORE);
    } catch {
      /* storage unavailable: the key still works until reload */
    }
    setApiKey(k);
    setGoogleError('');
    if (k) setMode('google');
  };

  // Google places (only with a key and when switched on).
  const useGooglePlaces = !!apiKey && site.googlePlaces !== false;
  useEffect(() => {
    if (!useGooglePlaces) {
      setGPlaces([]);
      setGStatus('');
      return;
    }
    let live = true;
    setGStatus('Loading places from Google…');
    loadGooglePlaces(apiKey, site.center, site.radius)
      .then((p) => live && (setGPlaces(p), setGStatus(`${p.length} places from Google.`)))
      .catch((e) => live && (setGPlaces([]), setGStatus(`Google places: ${e.message}`)));
    return () => {
      live = false;
    };
  }, [useGooglePlaces, apiKey, site.center.lat, site.center.lng, site.radius]);

  useEffect(() => {
    const ctl = new AbortController();
    setError('');
    setStatus('Loading the map from OpenStreetMap…');
    loadArea(site.center, site.radius, { signal: ctl.signal, onProgress: setStatus })
      .then((a) => {
        setRaw(a);
        setStatus(`From OpenStreetMap: ${a.buildings.length} buildings, ${a.roads.length} roads, ${a.trees.length} trees.`);
      })
      .catch((e) => {
        if (e.name === 'AbortError') return;
        // Show sample streets so the view is never empty; say clearly that it isn't the real map.
        setRaw(sampleArea(site.radius));
        setStatus('');
        setError(`${e.message || 'Could not load the map.'} Showing sample streets for now, not your real area.`);
      });
    return () => ctl.abort();
  }, [site.center.lat, site.center.lng, site.radius, reload]);

  // Fill empty lots along the streets with typical houses (OpenStreetMap often lacks them here).
  // By default this happens only where the map is thin; where every building is mapped (as around
  // RBI Colony) the real footprints are used as they are.
  const fill = site.fillHouses ?? (raw ? raw.buildings.length < 120 : false);
  const area = useMemo(() => {
    if (!raw) return null;
    const seed = `${site.center.lat},${site.center.lng}`;
    const extra = fill ? fillHouses(raw, site.radius, seed) : [];
    const withHouses = { ...raw, buildings: [...raw.buildings, ...extra], filled: extra.length };
    // Street trees are placed after the houses so they stay on the pavements.
    return { ...withHouses, streetTrees: streetTrees(withHouses, site.radius, seed) };
  }, [raw, fill, site.radius, site.center.lat, site.center.lng]);

  // If your building isn't on OpenStreetMap, a plain footprint is placed at the coordinates you entered.
  const [cw, cd] = site.customSize ?? [12, 18];
  const withCustom = area && {
    ...area,
    buildings: [
      ...area.buildings,
      { id: 'custom', name: site.name, height: 0, estimated: true, points: [[-cw / 2, -cd / 2], [cw / 2, -cd / 2], [cw / 2, cd / 2], [-cw / 2, cd / 2]] },
    ],
  };
  const shown = site.buildingId === 'custom' ? withCustom : area;
  const mine = shown?.buildings.find((b) => b.id === site.buildingId);

  // All places: OpenStreetMap plus Google (Google entries that duplicate an OSM one nearby are dropped).
  const allPlaces = useMemo(() => {
    const osm = raw?.places ?? [];
    const extra = gPlaces.filter(
      (g) => !osm.some((o) => o.name && g.name && o.name.toLowerCase() === g.name.toLowerCase() && Math.hypot(o.x - g.x, o.z - g.z) < 40),
    );
    return [...osm, ...extra];
  }, [raw, gPlaces]);
  const home = mine ? centroid(mine.points) : [0, 0];
  const visiblePlaces = useMemo(() => allPlaces.filter((p) => !hidden.has(p.cat)), [allPlaces, hidden]);
  const nearby = useMemo(
    () =>
      visiblePlaces
        .map((p) => ({ ...p, d: Math.hypot(p.x - home[0], p.z - home[1]) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 40),
    [visiblePlaces, home[0], home[1]],
  );
  const counts = useMemo(() => {
    const c = {};
    for (const p of allPlaces) c[p.cat] = (c[p.cat] || 0) + 1;
    return c;
  }, [allPlaces]);

  // Street-level detail for the realistic style.
  const details = useMemo(
    () => (area && look === 'real' && mode === 'map' ? streetDetails({ ...area, places: allPlaces }, site.radius, `${site.center.lat},${site.center.lng}`) : null),
    [area, allPlaces, look, mode, site.radius, site.center.lat, site.center.lng],
  );

  // Your own scan: the file stays in this browser tab; its placement is remembered.
  const [scanUrl, setScanUrl] = useState(null);
  const [scanErr, setScanErr] = useState('');
  const scanPose = site.scan ?? { pos: null, rotDeg: 0, scale: 1 };
  const scanAt = scanPose.pos ?? [home[0], 0, home[1]];
  const setScan = (patch) => update({ scan: { ...scanPose, pos: scanAt, ...patch } });
  const onScanFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/\.(glb|gltf)$/i.test(f.name)) {
      setScanErr('Choose a .glb or .gltf file');
      return;
    }
    setScanErr('');
    if (scanUrl) URL.revokeObjectURL(scanUrl);
    setScanUrl(URL.createObjectURL(f));
  };
  const scan = scanUrl || site.scanUrl ? { url: scanUrl || site.scanUrl, pos: scanAt, rotDeg: scanPose.rotDeg, scale: scanPose.scale } : null;

  // Walking route along real streets from your building to the picked place.
  const graph = useMemo(() => (raw ? buildGraph(raw.roads) : null), [raw]);
  const selected = allPlaces.find((p) => p.id === selectedId) || null;
  const route = useMemo(
    () => (graph && selected ? walkRoute(graph, home, [selected.x, selected.z]) : null),
    [graph, selected, home[0], home[1]],
  );

  const goTo = (e) => {
    e.preventDefault();
    const c = parseLatLng(where);
    if (!c) {
      setError('Paste coordinates like 12.9241, 77.5512');
      return;
    }
    update({ center: c, buildingId: null });
    setPickMode(true);
  };

  const nudge = (dx, dz) => update({ room: { ...site.room, offset: [site.room.offset[0] + dx, site.room.offset[1] + dz] } });
  const turn = () => update({ room: { ...site.room, rotation: (site.room.rotation + 90) % 360 } });

  const copy = async () => {
    const { name, center, radius, floors, myFloor, floorHeight, buildingId, customSize, room } = site;
    try {
      await navigator.clipboard.writeText(JSON.stringify({ name, center, radius, floors, myFloor, floorHeight, buildingId, customSize, room }, null, 1));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError('Copy was blocked by the browser');
    }
  };

  return (
    <>
      <div className="canvas-wrap">
        <Canvas shadows camera={{ position: [140, 160, 200], fov: 45, near: 0.1, far: 3000 }}>
          <AreaScene
            area={shown}
            google={mode === 'google' && apiKey ? { apiKey } : null}
            onGoogleError={setGoogleError}
            places={visiblePlaces}
            selectedPlace={selectedId}
            onSelectPlace={setSelectedId}
            showNames={showNames}
            showStreets={showStreets}
            route={route}
            look={look}
            details={details}
            scan={scan}
            site={site}
            pickMode={pickMode}
            onPick={(id) => {
              update({ buildingId: id });
              setPickMode(false);
              setFocus('building');
            }}
            zone={zone}
            lights={lights}
            focus={focus}
          />
        </Canvas>
      </div>

      <div className="area-panel">
        <h3>{site.name}</h3>
        <div className="seg2" role="group" aria-label="Area view">
          <button className={mode === 'map' ? 'active' : ''} onClick={() => setMode('map')}>
            Map
          </button>
          <button
            className={mode === 'google' ? 'active' : ''}
            onClick={() => setMode('google')}
            title={apiKey ? '' : 'Add a Google Maps API key below first'}
          >
            Google 3D
          </button>
        </div>
        {mode === 'map' && (
          <div className="seg2 small-seg" role="group" aria-label="Map style">
            <button className={look === 'clean' ? 'active' : ''} onClick={() => update({ look: 'clean' })}>
              Clean map
            </button>
            <button className={look === 'real' ? 'active' : ''} onClick={() => update({ look: 'real' })}>
              Realistic
            </button>
          </div>
        )}
        {mode === 'google' && !apiKey && (
          <p className="small err">Google 3D needs your Google Maps API key. Add it under "Google key" below.</p>
        )}
        {mode === 'google' && apiKey && (
          <p className="muted small">
            {googleError ? (
              <span className="err">Google 3D: {googleError}. Check the key and that Map Tiles API is enabled.</span>
            ) : (
              'Real 3D from Google. Pick your building in Map view first; it shows as an orange outline here.'
            )}
          </p>
        )}
        <p className="muted small">{error ? <span className="err">{error}</span> : status}</p>
        {area?.filled > 0 && (
          <p className="muted small">Added {area.filled} houses along the streets where the map has none (estimated).</p>
        )}
        <label className="check">
          <input type="checkbox" checked={fill} onChange={(e) => update({ fillHouses: e.target.checked })} />
          Fill in houses missing from the map
        </label>
        {error && (
          <button className="btn" onClick={() => setReload((n) => n + 1)}>
            Try again
          </button>
        )}

        <form onSubmit={goTo} className="row">
          <input
            aria-label="Building coordinates"
            value={where}
            onChange={(e) => setWhere(e.target.value)}
            placeholder="12.9241, 77.5512"
          />
          <button className="btn" type="submit">
            Go
          </button>
        </form>
        <p className="muted small">In Google Maps, long-press your building, copy the coordinates and paste them here.</p>

        <button className={`btn wide ${pickMode ? 'on' : ''}`} onClick={() => setPickMode((p) => !p)}>
          {pickMode ? 'Click your building on the map…' : mine ? 'Pick a different building' : 'Pick my building'}
        </button>

        <div className="grid2">
          <label>
            Floors
            <input
              type="number"
              min={1}
              max={40}
              value={site.floors}
              onChange={(e) => update({ floors: Math.max(1, +e.target.value || 1) })}
            />
          </label>
          <label>
            My floor
            <input
              type="number"
              min={0}
              max={site.floors - 1}
              value={site.myFloor}
              onChange={(e) => update({ myFloor: Math.min(site.floors - 1, Math.max(0, +e.target.value || 0)) })}
            />
          </label>
        </div>
        <p className="muted small">Ground floor is 0. With 6 floors, floor 5 is the top one.</p>

        <button
          className="btn wide"
          onClick={() => {
            update({ buildingId: 'custom' });
            setPickMode(false);
            setFocus('building');
          }}
        >
          My building isn't on the map: place one here
        </button>

        {mine && (
          <>
            <div className="label">Move the room inside the building (it lines up with the walls by itself)</div>
            <div className="nudge">
              <span />
              <button className="btn" onClick={() => nudge(0, -0.5)} aria-label="Move north">↑</button>
              <span />
              <button className="btn" onClick={() => nudge(-0.5, 0)} aria-label="Move west">←</button>
              <button className="btn" onClick={turn} aria-label="Turn 90 degrees">⟳</button>
              <button className="btn" onClick={() => nudge(0.5, 0)} aria-label="Move east">→</button>
              <span />
              <button className="btn" onClick={() => nudge(0, 0.5)} aria-label="Move south">↓</button>
              <span />
            </div>
            <div className="row">
              <button className={`btn ${focus === 'room' ? 'on' : ''}`} onClick={() => setFocus('room')}>
                Go to my room
              </button>
              <button className={`btn ${focus === 'straight' ? 'on' : ''}`} onClick={() => setFocus('straight')}>
                Straight view
              </button>
              <button className={`btn ${focus === 'building' ? 'on' : ''}`} onClick={() => setFocus('building')}>
                Whole area
              </button>
            </div>
          </>
        )}

        <div className="label">Your own 3D scan (optional)</div>
        <p className="muted small">
          Scan your building's front or your street with Scaniverse (like your room), export a .glb, and load it here.
          It shows up at your building; move it into place.
        </p>
        <input type="file" accept=".glb,.gltf" onChange={onScanFile} aria-label="Load a 3D scan" />
        {scanErr && <p className="small err">{scanErr}</p>}
        {scan && (
          <>
            <div className="nudge">
              <span />
              <button className="btn" onClick={() => setScan({ pos: [scanAt[0], scanAt[1], scanAt[2] - 1] })} aria-label="Move scan north">↑</button>
              <span />
              <button className="btn" onClick={() => setScan({ pos: [scanAt[0] - 1, scanAt[1], scanAt[2]] })} aria-label="Move scan west">←</button>
              <button className="btn" onClick={() => setScan({ rotDeg: (scanPose.rotDeg + 15) % 360 })} aria-label="Turn scan 15 degrees">⟳</button>
              <button className="btn" onClick={() => setScan({ pos: [scanAt[0] + 1, scanAt[1], scanAt[2]] })} aria-label="Move scan east">→</button>
              <span />
              <button className="btn" onClick={() => setScan({ pos: [scanAt[0], scanAt[1], scanAt[2] + 1] })} aria-label="Move scan south">↓</button>
              <span />
            </div>
            <div className="row">
              <button className="btn" onClick={() => setScan({ pos: [scanAt[0], scanAt[1] + 0.5, scanAt[2]] })}>Raise</button>
              <button className="btn" onClick={() => setScan({ pos: [scanAt[0], scanAt[1] - 0.5, scanAt[2]] })}>Lower</button>
              <button className="btn" onClick={() => setScan({ scale: +(scanPose.scale * 1.1).toFixed(3) })}>Bigger</button>
              <button className="btn" onClick={() => setScan({ scale: +(scanPose.scale / 1.1).toFixed(3) })}>Smaller</button>
            </div>
            <p className="muted small">
              The file stays in this tab only. To keep it, put it in public/scans/ and set "scanUrl" in site.json (e.g.
              "/scans/street.glb").
            </p>
          </>
        )}

        <div className="label">Places nearby ({allPlaces.length})</div>
        <div className="chips">
          {Object.entries(CATEGORIES).map(([k, c]) => (
            <button
              key={k}
              className={`chip ${hidden.has(k) ? 'off' : ''}`}
              style={{ '--c': c.color }}
              onClick={() =>
                setHidden((h) => {
                  const n = new Set(h);
                  n.has(k) ? n.delete(k) : n.add(k);
                  return n;
                })
              }
            >
              {c.label} {counts[k] || 0}
            </button>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" checked={showNames} onChange={(e) => setShowNames(e.target.checked)} />
          Show place names
        </label>
        <label className="check">
          <input type="checkbox" checked={showStreets} onChange={(e) => setShowStreets(e.target.checked)} />
          Show street names
        </label>

        {selected && (
          <div className="pick-card">
            <b>{selected.name || selected.kind || CATEGORIES[selected.cat]?.label}</b>
            <span className="muted small">
              {[selected.kind, selected.source === 'google' ? 'Google' : 'OpenStreetMap'].filter(Boolean).join(' · ')}
            </span>
            {route ? (
              <span>
                Walk {fmtDist(route.metres)} · about {Math.max(1, Math.round(route.metres / 80))} min
                {mine ? ' from your building' : ' from the centre'}
              </span>
            ) : (
              <span className="muted small">No street route found to this place.</span>
            )}
            <div className="row">
              <button className="btn" onClick={() => setFocus('place')}>
                Street-level view
              </button>
              <button
                className="btn"
                onClick={() => {
                  setSelectedId(null);
                  if (focus === 'place') setFocus('building');
                }}
              >
                Clear route
              </button>
            </div>
          </div>
        )}

        <ul className="places">
          {nearby.map((p) => (
            <li key={p.id}>
              <button className={p.id === selectedId ? 'on' : ''} onClick={() => setSelectedId(p.id)}>
                <i style={{ background: CATEGORIES[p.cat]?.color }} />
                <span>{p.name || p.kind || CATEGORIES[p.cat]?.label}</span>
                <small>{fmtDist(p.d)}</small>
              </button>
            </li>
          ))}
          {!nearby.length && <li className="muted small">No places on the map here yet.</li>}
        </ul>

        <div className="label">Google key (optional)</div>
        <form onSubmit={saveKey} className="row">
          <input
            type="password"
            aria-label="Google Maps API key"
            value={keyDraft}
            onChange={(e) => setKeyDraft(e.target.value)}
            placeholder="Paste your Google Maps API key"
            autoComplete="off"
          />
          <button className="btn" type="submit">
            Save
          </button>
        </form>
        {apiKey && (
          <label className="check">
            <input
              type="checkbox"
              checked={site.googlePlaces !== false}
              onChange={(e) => update({ googlePlaces: e.target.checked })}
            />
            Add shops and places from Google
          </label>
        )}
        {gStatus && <p className="muted small">{gStatus}</p>}
        <p className="muted small">
          Enables Google 3D (Map Tiles API) and Google places (Places API, New). The key is saved in this browser only and
          never goes into the code or Copy settings.
        </p>

        <div className="row">
          <button className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy settings'}</button>
          <button className="btn" onClick={() => { reset(); setPickMode(true); }}>Reset</button>
        </div>
        <p className="muted small">
          Your location and building are saved in this browser only. Building heights without map data are estimated.
          Map data © OpenStreetMap contributors{apiKey ? '; Google 3D and places © Google' : ''}.
        </p>
      </div>
    </>
  );
}
