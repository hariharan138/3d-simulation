import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Html, OrbitControls } from '@react-three/drei';
import RoomModel from '../scene/RoomModel.jsx';
import { CATEGORIES, centroid } from './osm.js';
import GoogleTiles from './GoogleTiles.jsx';
import StreetDetails from './StreetDetails.jsx';
import { useGLTF } from '@react-three/drei';
import { Suspense } from 'react';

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

// Direction of a footprint's longest wall (radians, in the x/z plane), so the room can sit square to it.
export function buildingAngle(points) {
  let best = 0;
  let ang = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[(i + 1) % points.length];
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L > best) {
      best = L;
      ang = Math.atan2(z1 - z0, x1 - x0);
    }
  }
  // keep it within ±45° so "no extra turn" stays close to the room's own north
  while (ang > Math.PI / 4) ang -= Math.PI / 2;
  while (ang < -Math.PI / 4) ang += Math.PI / 2;
  return ang;
}

// Where the room sits and which way it faces, in the area's coordinates.
export function roomPose(b, site) {
  const [cx, cz] = centroid(b.points);
  const a = buildingAngle(b.points);
  return {
    x: cx + site.room.offset[0],
    z: cz + site.room.offset[1],
    y: site.myFloor * site.floorHeight,
    rotY: -a + (site.room.rotation * Math.PI) / 180, // local +X runs along the building's longest wall
    a,
  };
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

function Building({ b, pickMode, onPick, look }) {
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
      {look === 'clean' ? (
        <>
          <meshStandardMaterial attach="material-0" color="#f4f3f1" roughness={1} />
          <meshStandardMaterial attach="material-1" color="#d9d8d4" roughness={1} />
        </>
      ) : (
        <>
          <meshStandardMaterial attach="material-0" color="#cfc9bf" roughness={0.95} />
          <meshStandardMaterial attach="material-1" color={wall} map={windows()} roughness={0.9} />
        </>
      )}
    </mesh>
  );
}

// Houses filled in along the streets: all walls in one mesh and all roofs in another (fast),
// with per-house colours, windows, and a black water tank on most roofs.
function GeneratedHouses({ houses, pickMode, onPick, look }) {
  const clean = look === 'clean';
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
        {clean ? (
          <meshStandardMaterial key="c" color="#d9d8d4" roughness={1} side={THREE.DoubleSide} />
        ) : (
          <meshStandardMaterial key="r" vertexColors map={windows()} roughness={0.9} side={THREE.DoubleSide} />
        )}
      </mesh>
      <mesh geometry={roofs} castShadow receiveShadow>
        {clean ? (
          <meshStandardMaterial key="c" color="#f4f3f1" roughness={1} side={THREE.DoubleSide} />
        ) : (
          <meshStandardMaterial key="r" vertexColors roughness={0.95} side={THREE.DoubleSide} />
        )}
      </mesh>
      {!clean && tanks.length > 0 && (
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
  const pose = roomPose(b, site);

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
      {/* the room, turned square to the building's walls */}
      <group position={[pose.x, pose.y, pose.z]} rotation={[0, pose.rotY, 0]}>
        <group position={[-ROOM_CENTER[0], 0, -ROOM_CENTER[1]]}>
          <RoomModel zone={zone} lights={lights} />
        </group>
      </group>
      <Html position={[cx, height + 1, cz]} zIndexRange={[4, 3]}>
        <Marker color="#d93025" icon="home" name={`${site.name} · floor ${myFloor}`} big showName />
      </Html>
    </group>
  );
}

// Water tank and staircase room on flat roofs of real (map) buildings, as on most Bengaluru houses.
function RoofDetails({ buildings }) {
  const stairs = useRef();
  const tanks = useRef();
  const items = useMemo(
    () =>
      buildings
        .filter((b) => b.height > 5 && b.points.length >= 4)
        .map((b) => {
          const [cx, cz] = centroid(b.points);
          // longest edge gives the building's direction
          let best = 0;
          let ang = 0;
          for (let i = 0; i < b.points.length - 1; i++) {
            const [x0, z0] = b.points[i];
            const [x1, z1] = b.points[i + 1];
            const L = Math.hypot(x1 - x0, z1 - z0);
            if (L > best) {
              best = L;
              ang = Math.atan2(z1 - z0, x1 - x0);
            }
          }
          return { cx, cz, h: b.height, ang, big: (b.area ?? 100) > 60 };
        }),
    [buildings],
  );
  useEffect(() => {
    if (!stairs.current || !tanks.current) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    items.forEach((it, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -it.ang);
      m.compose(new THREE.Vector3(it.cx, it.h + 1.2, it.cz), q, it.big ? one : new THREE.Vector3(0.001, 0.001, 0.001));
      stairs.current.setMatrixAt(i, m);
      const dx = Math.cos(it.ang) * 2.4;
      const dz = Math.sin(it.ang) * 2.4;
      m.makeTranslation(it.cx + dx, it.h + 0.75, it.cz + dz);
      tanks.current.setMatrixAt(i, m);
    });
    stairs.current.instanceMatrix.needsUpdate = true;
    tanks.current.instanceMatrix.needsUpdate = true;
  }, [items]);
  if (!items.length) return null;
  return (
    <>
      <instancedMesh ref={stairs} args={[undefined, undefined, items.length]} castShadow receiveShadow>
        <boxGeometry args={[2.6, 2.4, 2.4]} />
        <meshStandardMaterial color="#e6dfd2" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={tanks} args={[undefined, undefined, items.length]} castShadow>
        <cylinderGeometry args={[0.65, 0.65, 1.5, 14]} />
        <meshStandardMaterial color="#1d1f22" roughness={0.6} />
      </instancedMesh>
    </>
  );
}

function Trees({ points }) {
  const ref = useRef();
  const trunks = useRef();
  useEffect(() => {
    if (!ref.current || !trunks.current) return;
    const m = new THREE.Matrix4();
    points.forEach(([x, z], i) => {
      const s = points[i][2] ?? 1;
      m.makeScale(s, s, s).setPosition(x, 4.4 * s, z);
      ref.current.setMatrixAt(i, m);
      m.makeScale(s, s, s).setPosition(x, 1.5 * s, z);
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

// Clean street-map palette: [fill, outline]. Main roads yellow, the rest white with a grey outline.
const CLEAN_ROAD = {
  motorway: ['#f8c967', '#e3a33a'],
  trunk: ['#fbd27a', '#e6ad45'],
  primary: ['#fde293', '#efc155'],
  secondary: ['#fff1bd', '#e8d394'],
  tertiary: ['#ffffff', '#d5d2cb'],
};
const FOOT = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway', 'track']);

function Roads({ roads, look }) {
  const clean = look === 'clean';
  const geos = useMemo(
    () =>
      roads.map((r) => {
        if (clean) {
          const [fill, edge] = CLEAN_ROAD[r.kind] ?? (FOOT.has(r.kind) ? ['#fbfaf8', '#e6e2db'] : ['#ffffff', '#d5d2cb']);
          return {
            id: r.id,
            color: fill,
            edgeColor: edge,
            geo: ribbon(r.points, r.width, 0.05),
            edge: ribbon(r.points, r.width + (FOOT.has(r.kind) ? 0.6 : 1.4), 0.03),
          };
        }
        return {
          id: r.id,
          color: ROAD_COLOR[r.kind] ?? '#56565c',
          edgeColor: '#b8b0a2',
          geo: ribbon(r.points, r.width, r.width > 5 ? 0.04 : 0.05),
          edge: r.width > 5 ? ribbon(r.points, r.width + 3, 0.02) : null,
        };
      }),
    [roads, clean],
  );
  return geos.map((g) => (
    <group key={g.id}>
      {g.edge && (
        <mesh geometry={g.edge} receiveShadow>
          <meshStandardMaterial color={g.edgeColor} roughness={1} side={THREE.DoubleSide} />
        </mesh>
      )}
      <mesh geometry={g.geo} receiveShadow>
        <meshStandardMaterial color={g.color} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
    </group>
  ));
}

// Small white icons for each kind of place.
const ICON = {
  shop: <path d="M4 6h8l-.7 7H4.7z M6 6V5a2 2 0 0 1 4 0v1" fill="none" stroke="#fff" strokeWidth="1.5" />,
  food: <path d="M5 2v4a1.5 1.5 0 0 0 1 1.4V14 M4 2v3 M7 2v3 M11 2c-1.6 1-1.6 4.5 0 5.5V14" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />,
  health: <path d="M6.5 3h3v3.5H13v3H9.5V13h-3V9.5H3v-3h3.5z" fill="#fff" />,
  school: <path d="M1.5 6.5 8 3.2l6.5 3.3L8 9.8z M4.5 8.2v2.6c1.6 1.4 5.4 1.4 7 0V8.2" fill="#fff" stroke="#fff" strokeWidth="0.6" />,
  bank: <path d="M2 6.2 8 3l6 3.2z M3.6 7.4v4.6 M6.5 7.4v4.6 M9.5 7.4v4.6 M12.4 7.4v4.6 M2 13.2h12" fill="none" stroke="#fff" strokeWidth="1.4" />,
  temple: <path d="M8 1.8 11.5 6h-7z M4.5 6.6h7v6.9h-7z M7 9.5h2v4H7z" fill="#fff" />,
  bus: <path d="M4 2.5h8a1.2 1.2 0 0 1 1.2 1.2v8H2.8v-8A1.2 1.2 0 0 1 4 2.5z M2.8 7.5h10.4 M5 11.7V14 M11 11.7V14" fill="none" stroke="#fff" strokeWidth="1.4" />,
  other: <circle cx="8" cy="8" r="2.6" fill="#fff" />,
  home: <path d="M2.5 8 8 3l5.5 5 M4 7v6h3v-3.5h2V13h3V7" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />,
};

// Map-style marker: a teardrop with an icon, and the name beside it in the category colour.
function Marker({ color, icon, name, big, onClick, showName }) {
  return (
    <div className={`gpin-wrap ${big ? 'big' : ''}`}>
      <button
        className="gpin"
        style={{ '--c': color }}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
        aria-label={name || 'Place'}
      >
        <svg viewBox="0 0 16 16" width={big ? 16 : 12} height={big ? 16 : 12}>
          {ICON[icon] ?? ICON.other}
        </svg>
      </button>
      {name && <span className={`gpin-name ${showName ? '' : 'hover-only'}`} style={{ color }}>{name}</span>}
    </div>
  );
}

// One marker per place. Click a marker to pick it (and get a walking route).
function PlacePins({ places, selectedId, onSelect, showNames, lift }) {
  return places.map((p) => {
    const c = CATEGORIES[p.cat]?.color ?? '#64748b';
    const on = p.id === selectedId;
    return (
      <Html key={p.id} position={[p.x, 0.5 + lift, p.z]} zIndexRange={on ? [3, 2] : [1, 0]}>
        <Marker
          color={c}
          icon={p.cat}
          name={p.name || p.kind}
          big={on}
          showName={on || (showNames && !!p.name)}
          onClick={() => onSelect(p.id)}
        />
      </Html>
    );
  });
}

// One label per named street, at the middle of its longest stretch.
function StreetNames({ roads, look }) {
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
      <div className={look === 'clean' ? 'street-g' : 'tag street'}>{name}</div>
    </Html>
  ));
}

function RouteLine({ route, lift, look }) {
  const clean = look === 'clean';
  const inner = useMemo(() => ribbon(route.points, clean ? 2.6 : 2.4, 0.14 + lift), [route, lift, clean]);
  const outer = useMemo(() => (clean ? ribbon(route.points, 4, 0.12 + lift) : null), [route, lift, clean]);
  const [sx, sz] = route.points[0];
  const [ex, ez] = route.points[route.points.length - 1];
  const main = clean ? '#3b82f6' : '#ff5a1f';
  return (
    <>
      {outer && (
        <mesh geometry={outer}>
          <meshBasicMaterial color="#1d4ed8" side={THREE.DoubleSide} />
        </mesh>
      )}
      <mesh geometry={inner}>
        <meshStandardMaterial color={main} emissive={main} emissiveIntensity={0.35} side={THREE.DoubleSide} />
      </mesh>
      {/* start: white dot with a blue ring; end: coloured dot */}
      <mesh position={[sx, 0.2 + lift, sz]}>
        <cylinderGeometry args={[2.1, 2.1, 0.25, 32]} />
        <meshBasicMaterial color={clean ? '#1d4ed8' : '#111827'} />
      </mesh>
      <mesh position={[sx, 0.35 + lift, sz]}>
        <cylinderGeometry args={[1.3, 1.3, 0.25, 32]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[ex, 0.25 + lift, ez]}>
        <cylinderGeometry args={[1.6, 1.6, 0.3, 24]} />
        <meshBasicMaterial color={main} />
      </mesh>
    </>
  );
}

// Your own 3D scan (.glb, e.g. from Scaniverse) of the building or street, placed by hand.
function ScanModel({ scan }) {
  const { scene } = useGLTF(scan.url);
  const model = useMemo(() => {
    const m = scene.clone(true);
    m.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    return m;
  }, [scene]);
  return (
    <group position={scan.pos} rotation={[0, (scan.rotDeg * Math.PI) / 180, 0]} scale={scan.scale}>
      <primitive object={model} />
    </group>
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
  look = 'clean', // 'clean' (street-map look) | 'real' (painted houses, windows)
  details = null, // street detail from details.js (realistic style)
  scan = null, // { url, pos, rotDeg, scale }
}) {
  const clean = look === 'clean';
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
      const p = roomPose(mine, site);
      c.target.set(p.x, p.y + 1, p.z);
      cam.position.set(p.x + 14, p.y + 12, p.z + 16);
    } else if (mine && focus === 'straight') {
      // Level with the room, looking straight at its front (the side facing +Z in room.json,
      // where the window and study table are), square to the building.
      const p = roomPose(mine, site);
      const fx = Math.sin(p.rotY);
      const fz = Math.cos(p.rotY);
      c.target.set(p.x, p.y + 1.5, p.z);
      cam.position.set(p.x + fx * 9, p.y + 1.6, p.z + fz * 9);
    } else if (focus === 'place' && selectedPlace) {
      // Street level, a few metres back from the place, looking at it.
      const p = places.find((q) => q.id === selectedPlace);
      if (p) {
        const [hx, hz] = mine ? centroid(mine.points) : [0, 0];
        let dx = hx - p.x;
        let dz = hz - p.z;
        const L = Math.hypot(dx, dz) || 1;
        dx /= L;
        dz /= L;
        c.target.set(p.x, 2.5, p.z);
        cam.position.set(p.x + dx * 16, 4.5, p.z + dz * 16);
      }
    } else if (mine) {
      const [cx, cz] = centroid(mine.points);
      c.target.set(cx, 4, cz);
      cam.position.set(cx + 35, 150, cz + 95); // map-like: mostly from above, slightly tilted
    } else {
      c.target.set(0, 0, 0);
      cam.position.set(140, 160, 200);
    }
    c.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, focus, site.myFloor, site.floorHeight, site.room.offset, site.room.rotation, focus === 'place' ? selectedPlace : null]);

  const treePoints = useMemo(() => (area ? [...area.trees, ...(area.streetTrees ?? [])] : []), [area]);
  const r = site.radius;
  return (
    <>
      <OrbitControls ref={controls} makeDefault maxPolarAngle={Math.PI / 2.05} minDistance={3} maxDistance={900} />
      <color attach="background" args={[clean ? '#eef2f5' : '#dfe9f2']} />
      <fog attach="fog" args={[clean ? '#eef2f5' : '#dfe9f2', r * 2.2, r * 5]} />
      <hemisphereLight args={clean ? ['#ffffff', '#d9d6d0', 1.15] : ['#fffaf0', '#9a8f7c', 0.8]} />
      <directionalLight
        position={[120, 200, 80]}
        intensity={clean ? 0.9 : 1.3}
        castShadow={!clean}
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
          <meshStandardMaterial color={clean ? '#e8e6e1' : '#d6cdbb'} roughness={1} />
        </mesh>
      )}

      {area && (
        <>
          {focus !== 'straight' && (
            <PlacePins places={places} selectedId={selectedPlace} onSelect={onSelectPlace} showNames={showNames} lift={google ? 14 : 0} />
          )}
          {showStreets && focus !== 'straight' && <StreetNames roads={area.roads} look={google ? 'real' : look} />}
          {route && <RouteLine route={route} lift={lift} look={google ? 'clean' : look} />}
        </>
      )}

      {area && !google && (
        <>
          {area.green.map((g) => (
            <Flat key={g.id} points={g.points} y={0.01} color={clean ? '#c6e7c1' : '#9cc48a'} />
          ))}
          {area.water.map((w) => (
            <Flat key={w.id} points={w.points} y={0.015} color={clean ? '#a3d3f3' : '#8ec5e8'} />
          ))}
          <Roads roads={area.roads} look={look} />
          {focus !== 'straight' &&
            others.map((b) => <Building key={b.id} b={b} pickMode={pickMode} onPick={onPick} look={look} />)}
          {focus !== 'straight' && generated.length > 0 && <GeneratedHouses houses={generated} pickMode={pickMode} onPick={onPick} look={look} />}
          {!clean && <Trees points={treePoints} />}
          {!clean && <RoofDetails buildings={others} />}
          {!clean && details && focus !== 'straight' && <StreetDetails d={details} lights={lights} />}
        </>
      )}
      {scan?.url && (
        <Suspense fallback={null}>
          <ScanModel scan={scan} />
        </Suspense>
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
