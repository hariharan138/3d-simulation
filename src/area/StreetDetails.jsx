import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CATEGORIES } from './osm.js';

// Draws the street-level detail from details.js. Repeated things are instanced (one draw call each).

const Y = new THREE.Vector3(0, 1, 0);

// One instanced mesh from a list of { x, y, z, rotY, sx, sy, sz, color } entries.
function Instances({ items, children, castShadow = true }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      q.setFromAxisAngle(Y, it.rotY ?? 0);
      s.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
      p.set(it.x, it.y ?? 0, it.z);
      mesh.setMatrixAt(i, m.compose(p, q, s));
      if (it.color) mesh.setColorAt(i, c.set(it.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={castShadow} receiveShadow>
      {children}
    </instancedMesh>
  );
}

function Wires({ wires }) {
  const geo = useMemo(() => {
    const pos = [];
    for (const [a, b] of wires)
      for (const h of [7.0, 7.4, 7.8]) {
        // a little sag in the middle
        const mx = (a.x + b.x) / 2;
        const mz = (a.z + b.z) / 2;
        pos.push(a.x, h, a.z, mx, h - 0.35, mz, mx, h - 0.35, mz, b.x, h, b.z);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return g;
  }, [wires]);
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color="#26282b" />
    </lineSegments>
  );
}

// Rolling-shutter texture (shared by all shops).
let shutterTex;
function shutter() {
  if (shutterTex) return shutterTex;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#a9adb1';
  g.fillRect(0, 0, 32, 64);
  g.fillStyle = '#8c9094';
  for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 32, 1);
  shutterTex = new THREE.CanvasTexture(c);
  shutterTex.colorSpace = THREE.SRGBColorSpace;
  return shutterTex;
}

// A shop's signboard: its name in white on the category colour.
function signTexture(name, color) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 512, 96);
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.fillRect(0, 0, 512, 10);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 54;
  const text = name.toUpperCase();
  do {
    g.font = `700 ${size}px system-ui, sans-serif`;
    size -= 2;
  } while (g.measureText(text).width > 480 && size > 18);
  g.fillText(text, 256, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function ShopFront({ s }) {
  const color = CATEGORIES[s.cat]?.color ?? '#64748b';
  const tex = useMemo(() => signTexture(s.name, color), [s.name, color]);
  // face the road: local +Z along the outward normal
  const rotY = useMemo(() => {
    const base = -s.ang;
    const fz = [Math.sin(base), Math.cos(base)];
    return fz[0] * s.nx + fz[1] * s.nz < 0 ? base + Math.PI : base;
  }, [s]);
  return (
    <group position={[s.x, 0, s.z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 3.45, 0.12]} castShadow>
        <boxGeometry args={[s.w, 0.85, 0.12]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <mesh position={[0, 3.45, 0.185]}>
        <planeGeometry args={[s.w * 0.98, 0.8]} />
        <meshStandardMaterial map={tex} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.35, 0.05]}>
        <planeGeometry args={[s.w * 0.9, 2.7]} />
        <meshStandardMaterial map={shutter()} roughness={0.7} metalness={0.3} />
      </mesh>
    </group>
  );
}

const BIKE_COLORS = ['#1f2937', '#b91c1c', '#1d4ed8', '#e5e7eb', '#111827', '#6b7280', '#7c2d12'];
const CAR_COLORS = ['#f3f4f6', '#9ca3af', '#1f2937', '#b91c1c', '#1e3a8a', '#d1d5db'];

export default function StreetDetails({ d, lights }) {
  const poles = useMemo(() => d.poles.map((p) => ({ x: p.x, y: 4, z: p.z })), [d]);
  const arms = useMemo(
    () =>
      d.poles
        .filter((p) => p.light)
        .map((p) => ({ x: p.x + p.ax * 0.8, y: 7.2, z: p.z + p.az * 0.8, rotY: -Math.atan2(p.az, p.ax) })),
    [d],
  );
  const lamps = useMemo(
    () => d.poles.filter((p) => p.light).map((p) => ({ x: p.x + p.ax * 1.55, y: 7.12, z: p.z + p.az * 1.55, rotY: -Math.atan2(p.az, p.ax) })),
    [d],
  );
  const walls = useMemo(() => d.walls.map((w) => ({ x: w.x, y: 0.75, z: w.z, rotY: -w.ang, sx: w.len, sy: 1.5, sz: 0.2 })), [d]);
  const caps = useMemo(() => d.walls.map((w) => ({ x: w.x, y: 1.53, z: w.z, rotY: -w.ang, sx: w.len + 0.05, sy: 0.07, sz: 0.28 })), [d]);
  const gates = useMemo(() => d.gates.map((g) => ({ x: g.x, y: 0.8, z: g.z, rotY: -g.ang, sx: g.len, sy: 1.6, sz: 0.06 })), [d]);
  const bikes = useMemo(
    () => d.bikes.map((b) => ({ x: b.x, y: 0.5, z: b.z, rotY: -b.ang, color: BIKE_COLORS[Math.floor(b.color * BIKE_COLORS.length)] })),
    [d],
  );
  const autoBody = useMemo(() => d.autos.map((a) => ({ x: a.x, y: 0.55, z: a.z, rotY: -a.ang })), [d]);
  const autoTop = useMemo(() => d.autos.map((a) => ({ x: a.x, y: 1.3, z: a.z, rotY: -a.ang })), [d]);
  const carBody = useMemo(
    () => d.cars.map((c) => ({ x: c.x, y: 0.55, z: c.z, rotY: -c.ang, color: CAR_COLORS[Math.floor(c.color * CAR_COLORS.length)] })),
    [d],
  );
  const carTop = useMemo(
    () => d.cars.map((c) => ({ x: c.x, y: 1.25, z: c.z, rotY: -c.ang, color: CAR_COLORS[Math.floor(c.color * CAR_COLORS.length)] })),
    [d],
  );

  return (
    <group>
      {/* electric poles, wires, and street lights on every other pole */}
      <Instances items={poles}>
        <cylinderGeometry args={[0.1, 0.14, 8, 8]} />
        <meshStandardMaterial color="#b9b4aa" roughness={0.9} />
      </Instances>
      <Wires wires={d.wires} />
      <Instances items={arms} castShadow={false}>
        <boxGeometry args={[1.6, 0.07, 0.07]} />
        <meshStandardMaterial color="#5b5f63" />
      </Instances>
      <Instances items={lamps} castShadow={false}>
        <boxGeometry args={[0.5, 0.12, 0.22]} />
        <meshStandardMaterial
          color={lights ? '#fff3c4' : '#d8d8d8'}
          emissive="#ffd27a"
          emissiveIntensity={lights ? 2.2 : 0}
          toneMapped={!lights}
        />
      </Instances>

      {/* compound walls and gates */}
      <Instances items={walls}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#d8cfbd" roughness={1} />
      </Instances>
      <Instances items={caps} castShadow={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#b9ab92" roughness={1} />
      </Instances>
      <Instances items={gates}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#2f3337" metalness={0.5} roughness={0.5} />
      </Instances>

      {/* shop signboards and shutters */}
      {d.shops.map((s) => (
        <ShopFront key={s.id} s={s} />
      ))}

      {/* parked two-wheelers, autos and cars */}
      <Instances items={bikes}>
        <boxGeometry args={[1.8, 0.9, 0.35]} />
        <meshStandardMaterial color="#ffffff" roughness={0.5} />
      </Instances>
      <Instances items={autoBody}>
        <boxGeometry args={[2.6, 1.0, 1.35]} />
        <meshStandardMaterial color="#2e7d32" roughness={0.5} />
      </Instances>
      <Instances items={autoTop}>
        <boxGeometry args={[2.2, 0.5, 1.3]} />
        <meshStandardMaterial color="#f2c200" roughness={0.5} />
      </Instances>
      <Instances items={carBody}>
        <boxGeometry args={[4.1, 0.9, 1.75]} />
        <meshStandardMaterial color="#ffffff" roughness={0.35} metalness={0.3} />
      </Instances>
      <Instances items={carTop}>
        <boxGeometry args={[2.2, 0.55, 1.55]} />
        <meshStandardMaterial color="#ffffff" roughness={0.2} metalness={0.4} />
      </Instances>
    </group>
  );
}
