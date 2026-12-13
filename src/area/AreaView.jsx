import { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import AreaScene from './AreaScene.jsx';
import { loadArea } from './osm.js';
import { fillHouses, sampleArea } from './fill.js';
import { useSite } from './useSite.js';

// Accepts "12.9241, 77.5512" or a Google Maps link containing @lat,lng or ?q=lat,lng.
function parseLatLng(text) {
  const m = text.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  return m ? { lat: parseFloat(m[1]), lng: parseFloat(m[2]) } : null;
}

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

  useEffect(() => {
    const ctl = new AbortController();
    setError('');
    setStatus('Loading the map from OpenStreetMap…');
    loadArea(site.center, site.radius, { signal: ctl.signal })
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
  const fill = site.fillHouses !== false;
  const area = useMemo(() => {
    if (!raw) return null;
    if (!fill) return raw;
    const extra = fillHouses(raw, site.radius, `${site.center.lat},${site.center.lng}`);
    return { ...raw, buildings: [...raw.buildings, ...extra], filled: extra.length };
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
            <div className="label">Move the room inside the building</div>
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
              <button className={`btn ${focus === 'building' ? 'on' : ''}`} onClick={() => setFocus('building')}>
                Whole area
              </button>
            </div>
          </>
        )}

        <div className="row">
          <button className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy settings'}</button>
          <button className="btn" onClick={() => { reset(); setPickMode(true); }}>Reset</button>
        </div>
        <p className="muted small">
          Your location and building are saved in this browser only. Building heights without map data are estimated.
          Map data © OpenStreetMap contributors.
        </p>
      </div>
    </>
  );
}
