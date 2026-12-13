import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Html, OrbitControls } from '@react-three/drei';
import RoomModel from '../scene/RoomModel.jsx';
import { centroid } from './osm.js';

// Room footprint centre in room.json coordinates (the room is 4.15 x 4.1 m).
const ROOM_CENTER = [2.07, 2.05];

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
  const color = b.estimated ? '#e4ddd0' : '#d8cfc0';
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
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  );
}

// The chosen building: see-through, with a slab per floor, the room's floor highlighted,
// and the real room model placed inside.
function MyBuilding({ b, site, zone, lights }) {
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
      <mesh geometry={shell} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial color="#f2c89b" transparent opacity={0.18} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <lineSegments geometry={edges} rotation={[-Math.PI / 2, 0, 0]}>
        <lineBasicMaterial color="#c2410c" />
      </lineSegments>
      {Array.from({ length: floors + 1 }, (_, i) => (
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
  useEffect(() => {
    const m = new THREE.Matrix4();
    points.forEach(([x, z], i) => {
      m.compose(new THREE.Vector3(x, 4, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      ref.current.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [points]);
  if (!points.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, points.length]} castShadow>
      <sphereGeometry args={[2.6, 10, 8]} />
      <meshStandardMaterial color="#5f8f4e" roughness={1} />
    </instancedMesh>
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
      })),
    [roads],
  );
  return geos.map((g) => (
    <mesh key={g.id} geometry={g.geo} receiveShadow>
      <meshStandardMaterial color={g.color} roughness={0.95} side={THREE.DoubleSide} />
    </mesh>
  ));
}

export default function AreaScene({ area, site, pickMode, onPick, zone, lights, focus }) {
  const controls = useRef();
  const mine = area?.buildings.find((b) => b.id === site.buildingId);
  const others = useMemo(() => (area ? area.buildings.filter((b) => b.id !== site.buildingId) : []), [area, site.buildingId]);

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
      />

      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[r * 1.6, 64]} />
        <meshStandardMaterial color="#d6cdbb" roughness={1} />
      </mesh>

      {area && (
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
          <Trees points={area.trees} />
          {mine && <MyBuilding b={mine} site={site} zone={zone} lights={lights} />}
          {/* north marker */}
          <Html position={[0, 1, -r * 1.1]} center zIndexRange={[1, 0]}>
            <div className="tag">N ↑</div>
          </Html>
        </>
      )}
    </>
  );
}
