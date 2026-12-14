import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { B, Blob, Cyl, FRAME, Mat, RB, STEEL, useEase } from './Furniture.jsx';
import { bathFloor, bathWall } from './textures.js';

// Attached washroom, drawn in the door wall's own frame:
//   s runs along the door wall, z = 0 is the wall, the washroom is on -z (the room is on +z).
// RoomModel places and turns it onto the right wall. Inside: western toilet, wash basin with
// mirror, shower with bucket and mug, ventilator, and a light that turns on while it's in use.

const steel = { c: STEEL.color, metalness: STEEL.metalness, rough: STEEL.roughness };
const ceramic = { c: '#fbfbfa', rough: 0.15 };

// Door leaf hinged at the far edge of the opening. Stays open, closes while in use.
function WashroomDoor({ s0, s1, h, inUse }) {
  const g = useRef();
  const ease = useEase(inUse ? 0 : -1.45, 2.5);
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y = ease(dt);
  });
  const w = s1 - s0;
  return (
    <group ref={g} position={[s1, 0, 0]}>
      <B r={[-w, 0, 0.01, h - 0.01, -0.035, 0]} c="#6b3d24" rough={0.55} surface="door" />
      <B r={[-w + 0.06, -0.06, 0.15, h - 0.15, -0.04, -0.035]} c="#7a4a2e" rough={0.5} />
      <B r={[-w + 0.04, -w + 0.1, 0.98, 1.02, 0, 0.03]} c={steel.c} metalness={0.7} rough={0.35} />
    </group>
  );
}

// Toilet against the back wall (zBack), centred at s = x.
function Toilet({ x, zBack }) {
  return (
    <group position={[x, 0, zBack + 0.45]}>
      <RB r={[-0.18, 0.18, 0.42, 0.8, -0.45, -0.27]} radius={0.03} {...ceramic} />
      <Cyl p={[0, 0.81, -0.36]} rad={0.03} h={0.015} {...steel} />
      <mesh position={[0, 0.19, -0.05]} scale={[1, 1, 1.25]} castShadow receiveShadow>
        <cylinderGeometry args={[0.12, 0.1, 0.38, 28]} />
        <Mat {...ceramic} />
      </mesh>
      <mesh position={[0, 0.39, 0.0]} scale={[1, 1, 1.3]} castShadow receiveShadow>
        <cylinderGeometry args={[0.18, 0.13, 0.08, 32]} />
        <Mat {...ceramic} />
      </mesh>
      <mesh position={[0, 0.44, 0.0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.3, 1]} castShadow>
        <torusGeometry args={[0.145, 0.03, 10, 32]} />
        <Mat c="#f1f1ee" rough={0.3} />
      </mesh>
      <mesh position={[0, 0.63, -0.25]} rotation={[-0.15, 0, 0]} scale={[1, 1.3, 1]} castShadow>
        <cylinderGeometry args={[0.16, 0.16, 0.02, 28]} />
        <Mat c="#f1f1ee" rough={0.3} />
      </mesh>
      <Cyl p={[0.3, 0.6, -0.3]} rad={0.015} h={0.12} {...steel} />
    </group>
  );
}

// Basin on the side wall at s = x, near the door.
function Basin({ x }) {
  return (
    <>
      <RB r={[x, x + 0.42, 0.8, 0.9, -0.7, -0.25]} radius={0.03} {...ceramic} />
      <RB r={[x + 0.06, x + 0.36, 0.86, 0.905, -0.64, -0.31]} radius={0.02} c="#e9ecee" rough={0.1} />
      <Cyl p={[x + 0.18, 0.4, -0.475]} rad={0.07} rTop={0.09} h={0.8} {...ceramic} />
      <Cyl p={[x + 0.03, 0.97, -0.475]} rad={0.012} h={0.12} {...steel} />
      <Cyl p={[x + 0.08, 1.03, -0.475]} rad={0.012} h={0.12} rot={[0, 0, Math.PI / 2]} {...steel} />
      <B r={[x - 0.01, x, 1.15, 1.65, -0.66, -0.29]} c="#dfe7ec" metalness={1} rough={0.05} />
      <B r={[x, x + 0.1, 1.08, 1.1, -0.6, -0.35]} c="#e9e6df" rough={0.4} />
      <Cyl p={[x + 0.05, 1.14, -0.55]} rad={0.025} h={0.08} c="#3fa7c9" />
    </>
  );
}

function Shower({ x, zBack }) {
  return (
    <>
      <Cyl p={[x, 2.0, zBack + 0.08]} rad={0.012} h={0.16} rot={[Math.PI / 2, 0, 0]} {...steel} />
      <Cyl p={[x, 1.97, zBack + 0.17]} rad={0.07} h={0.02} rot={[0.5, 0, 0]} {...steel} />
      <Cyl p={[x, 1.5, zBack + 0.01]} rad={0.012} h={0.95} {...steel} />
      <Cyl p={[x, 1.0, zBack + 0.03]} rad={0.04} h={0.05} rot={[Math.PI / 2, 0, 0]} {...steel} />
      <Cyl p={[x, 0.75, zBack + 0.06]} rad={0.012} h={0.1} rot={[Math.PI / 2, 0, 0]} {...steel} />
      <Cyl p={[x, 0.17, zBack + 0.25]} rad={0.13} rTop={0.16} h={0.34} c="#2f6eb5" rough={0.4} />
      <mesh position={[x, 0.36, zBack + 0.25]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.15, 0.006, 6, 30, Math.PI]} />
        <Mat c="#2a5c9a" />
      </mesh>
      <Cyl p={[x + 0.25, 0.06, zBack + 0.4]} rad={0.05} h={0.12} c="#e07a2f" rough={0.4} />
    </>
  );
}

// along: [s0, s1] of the washroom along the door wall; depth: how far it goes behind the wall;
// door: [s0, s1] of the doorway.
export default function Washroom({ along, depth, door, h = 2.0, drop = 0.02, zone }) {
  const inUse = zone === 'washroom';
  const [X0, X1] = [along[0] + 0.05, along[1] - 0.05];
  const [Z0, Z1] = [-depth + 0.05, -0.05];

  const floorT = useMemo(() => {
    const t = bathFloor().clone();
    t.needsUpdate = true;
    t.repeat.set((X1 - X0) / 0.3, (Z1 - Z0) / 0.3);
    return t;
  }, [X0, X1, Z0, Z1]);
  const wallT = useMemo(() => {
    const t = bathWall().clone();
    t.needsUpdate = true;
    t.repeat.set(5, 7);
    return t;
  }, []);
  const tile = { c: '#ffffff', map: wallT, rough: 0.2 };

  return (
    <group name="washroom">
      {/* floor a step lower than the room, marble threshold at the door */}
      <B r={[X0, X1, -0.06, -drop, Z0, Z1 + 0.05]} c="#ffffff" map={floorT} rough={0.7} />
      <B r={[door[0], door[1], -drop, 0.015, -0.05, 0.05]} c="#e8e4dc" rough={0.25} />

      {/* wall tiles to 2.1 m on the side wall and the door wall (the far wall stays see-through) */}
      <B r={[X0, X0 + 0.01, -drop, 2.1, Z0, Z1]} {...tile} />
      <B r={[X0, door[0] - 0.06, -drop, 2.1, Z1 - 0.01, Z1]} {...tile} />
      <B r={[door[1] + 0.06, X1, -drop, 2.1, Z1 - 0.01, Z1]} {...tile} />
      <B r={[door[0] - 0.06, door[1] + 0.06, h + 0.06, 2.1, Z1 - 0.01, Z1]} {...tile} />

      <Toilet x={X1 - 0.32} zBack={Z0} />
      <Basin x={X0 + 0.01} />
      <Shower x={X0 + 0.35} zBack={Z0} />

      {/* ventilator high on the back wall */}
      <B r={[X0 + 0.55, X0 + 0.85, 2.25, 2.45, Z0, Z0 + 0.03]} c="#b9bec2" rough={0.5} />
      {[2.29, 2.33, 2.37, 2.41].map((y) => (
        <B key={y} r={[X0 + 0.57, X0 + 0.83, y - 0.006, y + 0.006, Z0 + 0.03, Z0 + 0.04]} c="#7d8388" />
      ))}

      {/* bulb, on while the washroom is in use */}
      <Blob p={[X0 + 0.06, 2.35, -0.8]} s={[0.05, 0.06, 0.05]} c="#fffdf5" emissive="#fff1cc" emissiveIntensity={inUse ? 3 : 0} toneMapped={false} />
      <pointLight position={[X0 + 0.5, 2.2, -0.8]} color="#fff1d6" intensity={inUse ? 2.5 : 0} distance={3} decay={1.5} />

      {/* doorway frame and door */}
      <B r={[door[0] - 0.05, door[0], 0, h + 0.06, -0.06, 0.06]} c={FRAME} rough={0.6} />
      <B r={[door[1], door[1] + 0.05, 0, h + 0.06, -0.06, 0.06]} c={FRAME} rough={0.6} />
      <B r={[door[0] - 0.05, door[1] + 0.05, h, h + 0.06, -0.06, 0.06]} c={FRAME} rough={0.6} />
      <WashroomDoor s0={door[0]} s1={door[1]} h={h} inUse={inUse} />
    </group>
  );
}
