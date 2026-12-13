import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Html, OrbitControls } from '@react-three/drei';
import RoomModel from '../scene/RoomModel.jsx';
import { CATEGORIES, centroid } from './osm.js';
import GoogleTiles from './GoogleTiles.jsx';

// Room footprint centre in room.json coordinates (the room is 4.15 x 4.1 m).
const ROOM_CENTER = [2.07, 2.05];

const WALLS = ['#efe6d2', '#f3e3b5', '#e9d3c5', '#d9e4e8', '#f4f1ea', '#e7d9b9', '#dfe8d2', '#f0d9c9'];
const pickColor = (id) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return WALLS[h % WALLS.length];
};

// Wall texture: one 3.2 m floor x 3.2 m bay with a window; white so the wall colour shows through.
// Extruded and hand-built walls both use UVs in metres, so repeat = 1 / 3.2.
let windowTex;
function windows() {
  if (windowTex) return windowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#5c6670';
  g.fillRect(18, 22, 28, 22);
  g.fillStyle = '#d8d2c6';
  g.fillRect(16, 44, 32, 3);
  g.fillStyle = 'rgba(0,0,0,0.08)';
  g.fillRect(0, 62, 64, 2);
  windowTex = new THREE.CanvasTexture(c);
  windowTex.wrapS = windowTex.wrapT = THREE.RepeatWrapping;
  windowTex.repeat.set(1 / 3.2, 1 / 3.2);
  windowTex.colorSpace = THREE.SRGBColorSpace;
  windowTex.anisotropy = 4;
  return windowTex;
}

function shapeOf(points) {
  const s = new THREE.Shape();
  points.forEach(([x, z], i) => (i === 0 ? s.moveTo(x, -z) : s.lineTo(x, -z)));
  return s;
}

// Flat ribbon along a polyline, built from one quad per segment.
function ribbon(points, width, y) {
  const pos = [];
  const hw = width / 2;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * hw;
    const nz = (dx / len) * hw;
    const a = [x0 + nx, y, z0 + nz];
    const b = [x0 - nx, y, z0 - nz];
    const c = [x1 + nx, y, z1 + nz];
    const d = [x1 - nx, y, z1 - nz];
    pos.push(...a, ...c, ...b, ...b, ...c, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function Flat({ points, y, color }) {
  const geo = useMemo(() => new THREE.ShapeGeometry(shapeOf(points)), [points]);
  return (
    <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  );
}

function Building({ b, pickMode, onPick }) {
  const geo = useMemo(
    () => new THREE.ExtrudeGeometry(shapeOf(b.points), { depth: b.height, bevelEnabled: false }),
    [b],
  );
  const wall = useMemo(() => pickColor(b.id), [b.id]);
  return (
    <mesh
      geometry={geo}
      rotation={[-Math.PI / 2, 0, 0]}
      castShadow
      receiveShadow
      onClick={(e) => {
        if (!pickMode) return;
        e.stopPropagation();
        onPick(b.id);
      }}
      onPointerOver={(e) => pickMode && (e.stopPropagation(), (document.body.style.cursor = 'pointer'))}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <meshStandardMaterial attach="material-0" color="#cfc9bf" roughness={0.95} />
      <meshStandardMaterial attach="material-1" color={wall} map={windows()} roughness={0.9} />
    </mesh>
  );
}

// Houses filled in along the streets: all walls in one mesh and all roofs in another (fast),
// with per-house colours, windows, and a black water tank on most roofs.
function GeneratedHouses({ houses, pickMode, onPick }) {
  const { walls, roofs, faceToHouse, tanks } = useMemo(() => {
    const wp = [], wu = [], wc = [], rp = [], rc = [], f2h = [], tk = [];
    const col = new THREE.Color();
    houses.forEach((h, hi) => {
      col.set(h.color);
      const H = h.height;
      const pts = h.points;
      for (let i = 0; i < 4; i++) {
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[(i + 1) % 4];
        const L = Math.hypot(x1 - x0, z1 - z0);
        // two triangles, outward-facing (corners run clockwise seen from above)
        wp.push(x0, 0, z0, x1, 0, z1, x1, H, z1, x0, 0, z0, x1, H, z1, x0, H, z0);
        wu.push(0, 0, L, 0, L, H, 0, 0, L, H, 0, H);
        for (let k = 0; k < 6; k++) wc.push(col.r, col.g, col.b);
        f2h.push(hi, hi);
      }
      const [a, b, c, d] = pts;
      rp.push(a[0], H, a[1], c[0], H, c[1], b[0], H, b[1], a[0], H, a[1], d[0], H, d[1], c[0], H, c[1]);
      const shade = 0.78 + ((hi * 37) % 10) / 60;
      for (let k = 0; k < 6; k++) rc.push(shade, shade * 0.97, shade * 0.93);
      if (h.tank) tk.push([h.center[0] + Math.cos(h.angle) * h.size[0] * 0.25, H, h.center[1] + Math.sin(h.angle) * h.size[0] * 0.25]);
    });
    const walls = new THREE.BufferGeometry();
    walls.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    walls.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2));
    walls.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3));
    walls.computeVertexNormals();
    const roofs = new THREE.BufferGeometry();
    roofs.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    roofs.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
    roofs.computeVertexNormals();
    return { walls, roofs, faceToHouse: f2h, tanks: tk };
  }, [houses]);

  const tankRef = useRef();
  useEffect(() => {
    if (!tankRef.current) return;
    const m = new THREE.Matrix4();
    tanks.forEach(([x, y, z], i) => {
      m.makeTranslation(x, y + 0.75, z);
      tankRef.current.setMatrixAt(i, m);
    });
    tankRef.current.instanceMatrix.needsUpdate = true;
  }, [tanks]);

  const click = (e) => {
    if (!pickMode) return;
    e.stopPropagation();
    const hi = faceToHouse[e.faceIndex];
    if (hi !== undefined) onPick(houses[hi].id);
  };

  return (
    <>
      <mesh geometry={walls} castShadow receiveShadow onClick={click}>
        <meshStandardMaterial vertexColors map={windows()} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={roofs} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {tanks.length > 0 && (
        <instancedMesh ref={tankRef} args={[undefined, undefined, tanks.length]} castShadow>
          <cylinderGeometry args={[0.65, 0.65, 1.5, 14]} />
          <meshStandardMaterial color="#1d1f22" roughness={0.6} />
        </instancedMesh>
      )}
    </>
  );
}

// The chosen building: see-through, with a slab per floor, the room's floor highlighted,
// and the real room model placed inside.
function MyBuilding({ b, site, zone, lights, outlineOnly }) {
  const { floors, myFloor, floorHeight: fh } = site;
  const height = floors * fh;
  const shape = useMemo(() => shapeOf(b.points), [b]);
  const shell = useMemo(() => new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }), [shape, height]);
  const edges = useMemo(() => new THREE.EdgesGeometry(shell, 30), [shell]);
  const slab = useMemo(() => new THREE.ExtrudeGeometry(shape, { depth: 0.15, bevelEnabled: false }), [shape]);
  const [cx, cz] = centroid(b.points);
  const [ox, oz] = site.room.offset;
  const roomY = myFloor * fh;

  return (
    <group>
      {!outlineOnly && (
        <mesh geometry={shell} rotation={[-Math.PI / 2, 0, 0]}>
          <meshStandardMaterial color="#f2c89b" transparent opacity={0.18} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      )}
      <lineSegments geometry={edges} rotation={[-Math.PI / 2, 0, 0]}>
        <lineBasicMaterial color="#c2410c" />
      </lineSegments>
      {!outlineOnly && Array.from({ length: floors + 1 }, (_, i) => (
        <mesh key={i} geometry={slab} rotation={[-Math.PI / 2, 0, 0]} position={[0, i * fh - 0.15, 0]} receiveShadow>
          <meshStandardMaterial
            color={i === myFloor ? '#f59e0b' : '#e7e1d6'}
            transparent
            opacity={i === myFloor ? 0.55 : 0.35}
            depthWrite={false}
          />
        </mesh>
      ))}
      <group position={[cx + ox, roomY, cz + oz]} rotation={[0, (site.room.rotation * Math.PI) / 180, 0]}>
        <group position={[-ROOM_CENTER[0], 0, -ROOM_CENTER[1]]}>
          <RoomModel zone={zone} lights={lights} />
        </group>
      </group>
      <Html position={[cx, height + 3, cz]} center zIndexRange={[1, 0]}>
        <div className="tag tag-dark">
          {site.name} · your room on floor {myFloor}
        </div>
      </Html>
    </group>
  );
}

function Trees({ points }) {
  const ref = useRef();
  const trunks = useRef();
  useEffect(() => {
    if (!ref.current || !trunks.current) return;
    const m = new THREE.Matrix4();
    points.forEach(([x, z], i) => {
      m.makeTranslation(x, 4.4, z);
      ref.current.setMatrixAt(i, m);
      m.makeTranslation(x, 1.5, z);
      trunks.current.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    trunks.current.instanceMatrix.needsUpdate = true;
  }, [points]);
  if (!points.length) return null;
  return (
    <>
      <instancedMesh ref={ref} args={[undefined, undefined, points.length]} castShadow>
        <sphereGeometry args={[2.6, 10, 8]} />
        <meshStandardMaterial color="#5f8f4e" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={trunks} args={[undefined, undefined, points.length]} castShadow>
        <cylinderGeometry args={[0.18, 0.25, 3, 6]} />
        <meshStandardMaterial color="#6b4f3a" roughness={1} />
      </instancedMesh>
    </>
  );
}

const ROAD_COLOR = { footway: '#b9b2a5', path: '#b9b2a5', pedestrian: '#b9b2a5', steps: '#b9b2a5', cycleway: '#b9b2a5' };

function Roads({ roads }) {
  const geos = useMemo(
    () =>
      roads.map((r) => ({
        id: r.id,
        color: ROAD_COLOR[r.kind] ?? '#56565c',
        geo: ribbon(r.points, r.width, r.width > 5 ? 0.04 : 0.05),
        kerb: r.width > 5 ? ribbon(r.points, r.width + 3, 0.02) : null,
      })),
    [roads],
  );
  return geos.map((g) => (
    <group key={g.id}>
      {g.kerb && (
        <mesh geometry={g.kerb} receiveShadow>
          <meshStandardMaterial color="#b8b0a2" roughness={1} side={THREE.DoubleSide} />
        </mesh>
      )}
      <mesh geometry={g.geo} receiveShadow>
        <meshStandardMaterial color={g.color} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
    </group>
  ));
}

// A pin per place, coloured by category. Click a pin to pick it (and get a walking route).
function PlacePins({ places, selectedId, onSelect, showNames, lift }) {
  const [hover, setHover] = useState(null);
  return places.map((p) => {
    const c = CATEGORIES[p.cat]?.color ?? '#64748b';
    const on = p.id === selectedId;
    const h = (on ? 10 : 7) + lift;
    return (
      <group key={p.id} position={[p.x, 0, p.z]}>
        <mesh position={[0, h / 2, 0]}>
          <cylinderGeometry args={[0.12, 0.12, h, 6]} />
          <meshStandardMaterial color="#3b3b3b" />
        </mesh>
        <mesh
          position={[0, h + 0.9, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(p.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHover(p.id);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHover(null);
            document.body.style.cursor = '';
          }}
        >
          <sphereGeometry args={[on ? 1.6 : 1.1, 16, 12]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={on ? 0.5 : 0.15} />
        </mesh>
        {(on || hover === p.id || (showNames && p.name)) && (
          <Html position={[0, h + 2.6, 0]} center zIndexRange={[1, 0]}>
            <div className={`tag ${on ? 'tag-dark' : ''}`}>{p.name || p.kind || CATEGORIES[p.cat]?.label}</div>
          </Html>
        )}
      </group>
    );
  });
}

// One label per named street, at the middle of its longest stretch.
function StreetNames({ roads }) {
  const labels = useMemo(() => {
    const best = new Map();
    for (const r of roads) {
      if (!r.name || r.points.length < 2) continue;
      let len = 0;
      for (let i = 0; i < r.points.length - 1; i++)
        len += Math.hypot(r.points[i + 1][0] - r.points[i][0], r.points[i + 1][1] - r.points[i][1]);
      const prev = best.get(r.name);
      if (!prev || len > prev.len) best.set(r.name, { len, p: r.points[Math.floor(r.points.length / 2)] });
    }
    return [...best.entries()].filter(([, v]) => v.len > 40);
  }, [roads]);
  return labels.map(([name, v]) => (
    <Html key={name} position={[v.p[0], 1.5, v.p[1]]} center zIndexRange={[1, 0]}>
      <div className="tag street">{name}</div>
    </Html>
  ));
}

function RouteLine({ route, lift }) {
  const geo = useMemo(() => ribbon(route.points, 2.4, 0.12 + lift), [route, lift]);
  const [sx, sz] = route.points[0];
  const [ex, ez] = route.points[route.points.length - 1];
  return (
    <>
      <mesh geometry={geo}>
        <meshStandardMaterial color="#ff5a1f" emissive="#ff5a1f" emissiveIntensity={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[sx, 0.6 + lift, sz]}>
        <cylinderGeometry args={[1.6, 1.6, 0.3, 24]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[ex, 0.6 + lift, ez]}>
        <cylinderGeometry args={[1.6, 1.6, 0.3, 24]} />
        <meshStandardMaterial color="#ff5a1f" />
      </mesh>
    </>
  );
}

export default function AreaScene({
  area,
  site,
  pickMode,
  onPick,
  zone,
  lights,
  focus,
  google = null, // { apiKey } when showing Google 3D
  onGoogleError,
  places = [],
  selectedPlace = null,
  onSelectPlace = () => {},
  showNames = false,
  showStreets = true,
  route = null,
}) {
  // In Google 3D, pins and the route float a little higher so they clear the real buildings' ground mesh.
  const lift = google ? 1.2 : 0;
  const controls = useRef();
  const mine = area?.buildings.find((b) => b.id === site.buildingId);
  const others = useMemo(
    () => (area ? area.buildings.filter((b) => b.id !== site.buildingId && !b.generated) : []),
    [area, site.buildingId],
  );
  const generated = useMemo(
    () => (area ? area.buildings.filter((b) => b.id !== site.buildingId && b.generated) : []),
    [area, site.buildingId],
  );

  // Point the camera at your building (or at the centre) when it changes, or when asked.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const cam = c.object;
    if (mine && focus === 'room') {
      const [cx, cz] = centroid(mine.points);
      const y = site.myFloor * site.floorHeight;
      c.target.set(cx + site.room.offset[0], y + 1, cz + site.room.offset[1]);
      cam.position.set(cx + 14, y + 12, cz + 16);
    } else if (mine) {
      const [cx, cz] = centroid(mine.points);
      c.target.set(cx, 8, cz);
      cam.position.set(cx + 70, 60, cz + 90);
    } else {
      c.target.set(0, 0, 0);
      cam.position.set(140, 160, 200);
    }
    c.update();
  }, [mine, focus, site.myFloor, site.floorHeight, site.room.offset]);

  const r = site.radius;
  return (
    <>
      <OrbitControls ref={controls} makeDefault maxPolarAngle={Math.PI / 2.05} minDistance={3} maxDistance={900} />
      <color attach="background" args={['#dfe9f2']} />
      <fog attach="fog" args={['#dfe9f2', r * 2.2, r * 5]} />
      <hemisphereLight args={['#fffaf0', '#9a8f7c', 0.8]} />
      <directionalLight
        position={[120, 200, 80]}
        intensity={1.3}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-r * 1.3}
        shadow-camera-right={r * 1.3}
        shadow-camera-top={r * 1.3}
        shadow-camera-bottom={-r * 1.3}
        shadow-camera-far={800}
        shadow-bias={-0.0005}
        shadow-normalBias={0.35}
      />

      {google && <GoogleTiles apiKey={google.apiKey} center={site.center} onError={onGoogleError} />}

      {/* ground */}
      {!google && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <circleGeometry args={[r * 1.6, 64]} />
          <meshStandardMaterial color="#d6cdbb" roughness={1} />
        </mesh>
      )}

      {area && (
        <>
          <PlacePins places={places} selectedId={selectedPlace} onSelect={onSelectPlace} showNames={showNames} lift={google ? 14 : 0} />
          {showStreets && <StreetNames roads={area.roads} />}
          {route && <RouteLine route={route} lift={lift} />}
        </>
      )}

      {area && !google && (
        <>
          {area.green.map((g) => (
            <Flat key={g.id} points={g.points} y={0.01} color="#9cc48a" />
          ))}
          {area.water.map((w) => (
            <Flat key={w.id} points={w.points} y={0.015} color="#8ec5e8" />
          ))}
          <Roads roads={area.roads} />
          {others.map((b) => (
            <Building key={b.id} b={b} pickMode={pickMode} onPick={onPick} />
          ))}
          {generated.length > 0 && <GeneratedHouses houses={generated} pickMode={pickMode} onPick={onPick} />}
          <Trees points={area.trees} />
        </>
      )}
      {area && mine && <MyBuilding b={mine} site={site} zone={zone} lights={lights} outlineOnly={!!google} />}
      {area && (
        <>
          {/* north marker */}
          <Html position={[0, 1, -r * 1.1]} center zIndexRange={[1, 0]}>
            <div className="tag">N ↑</div>
          </Html>
        </>
      )}
    </>
  );
}
