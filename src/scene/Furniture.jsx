import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { check, curtain, granite, marble, quilt, stripes } from './textures.js';
import FitModel, { PhotoMaterial } from './FitModel.jsx';
import { MODELS, PHOTO_TEXTURES } from './assets.js';

// Detailed furniture for every object in src/data/room.json.
// Parts are written in room coordinates (metres, origin at the back-left floor corner).
// Each piece is drawn around the object's original centre (BASE below); if you move an
// object's "center" in room.json, the whole piece moves with it. Sizes are not rescaled.

const BASE = {
  wardrobe: [0.175, 1.0, 0.9],
  wall_shelf: [0.1, 1.65, 1.87],
  kitchen_counter: [0.275, 0.46, 3.14],
  counter_chair: [0.775, 0.425, 3.425],
  study_table: [1.95, 0.44, 3.85],
  table_chair: [1.775, 0.425, 3.35],
  bags_under_table: [2.6, 0.25, 3.85],
  mattress: [1.875, 0.09, 0.825],
  backpack: [0.65, 0.2, 0.2],
  pink_cushion: [2.25, 0.05, 1.875],
  black_device: [1.45, 0.025, 2.275],
  chair_2: [3.4, 0.425, 2.725],
  washing_machine: [3.925, 0.475, 3.075],
  air_fryer: [3.95, 1.11, 3.05],
  fridge: [3.79, 0.575, 3.735],
  loft: [3.85, 2.185, 3.3],
  badminton_racket: [4.07, 1.7, 3.7],
  door_mat: [3.8, 0.005, 2.375],
  towels: [4.125, 1.175, 1.475],
  hanging_bag: [2.35, 1.6, 4.05],
};

export const STEEL = { color: '#9aa0a6', metalness: 0.7, roughness: 0.35 };
export const FRAME = '#4a2f1f';

// ---------- primitives ----------
export function Mat({ c = '#999999', rough = 0.85, ...rest }) {
  return <meshStandardMaterial color={c} roughness={rough} {...rest} />;
}

// Uses a photo from assets.js PHOTO_TEXTURES when one is set for this surface, else the built-in look.
function Surface({ surface, ...m }) {
  const photo = surface && PHOTO_TEXTURES[surface];
  if (photo) return <PhotoMaterial url={photo.url} repeat={photo.repeat} roughness={m.rough ?? 0.85} side={m.side} />;
  return <Mat {...m} />;
}

// Box from ranges: r = [x0, x1, y0, y1, z0, z1]
export function B({ r: [x0, x1, y0, y1, z0, z1], rotY = 0, ...m }) {
  return (
    <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} rotation={[0, rotY, 0]} castShadow receiveShadow>
      <boxGeometry args={[x1 - x0, y1 - y0, z1 - z0]} />
      <Surface {...m} />
    </mesh>
  );
}

// Rounded box from ranges, for soft things (mattress, pillows, cushions).
export function RB({ r: [x0, x1, y0, y1, z0, z1], radius = 0.03, ...m }) {
  return (
    <RoundedBox
      args={[x1 - x0, y1 - y0, z1 - z0]}
      radius={Math.min(radius, (y1 - y0) / 2 - 0.001)}
      smoothness={4}
      position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]}
      castShadow
      receiveShadow
    >
      <Surface {...m} />
    </RoundedBox>
  );
}

// Eases a value toward a goal each frame (used for doors that open).
export function useEase(goal, rate = 3) {
  const v = useRef(goal);
  return (dt) => {
    v.current += (goal - v.current) * Math.min(1, dt * rate);
    return v.current;
  };
}

export function Cyl({ p, rad, h, rot = [0, 0, 0], rTop, ...m }) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <cylinderGeometry args={[rTop ?? rad, rad, h, 24]} />
      <Mat {...m} />
    </mesh>
  );
}

// Squashed sphere, for soft things (bags, blankets, pillows, clothes).
export function Blob({ p, s, ...m }) {
  return (
    <mesh position={p} scale={s} castShadow receiveShadow>
      <sphereGeometry args={[1, 20, 14]} />
      <Mat {...m} />
    </mesh>
  );
}

// ---------- pieces ----------
// Wardrobe door on a hinge at (x, z). dir = +1 for the left door, -1 for the right one.
function WardrobeDoor({ hingeZ, width, dir, open }) {
  const g = useRef();
  const ease = useEase(open ? 1.25 * dir : 0, 2.5);
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y = ease(dt);
  });
  const mid = (width / 2) * dir;
  return (
    <group ref={g} position={[0.355, 0, hingeZ]}>
      <B r={[-0.005, 0.005, 0.05, 1.95, mid - width / 2, mid + width / 2]} c="#f7f5f0" rough={0.5} />
      <B r={[0.005, 0.025, 0.9, 1.15, (width - 0.055) * dir - 0.01, (width - 0.055) * dir + 0.01]} c={STEEL.color} metalness={0.7} rough={0.35} />
    </group>
  );
}

function Wardrobe({ zone }) {
  const open = zone === 'wardrobe';
  return (
    <>
      {/* carcass: back, top, bottom and sides, hollow so the inside shows when open */}
      <B r={[0, 0.03, 0, 2.0, 0.15, 1.65]} c="#f2efe9" rough={0.6} />
      <B r={[0, 0.35, 1.97, 2.0, 0.15, 1.65]} c="#f2efe9" rough={0.6} />
      <B r={[0, 0.35, 0, 0.05, 0.15, 1.65]} c="#f2efe9" rough={0.6} />
      <B r={[0, 0.35, 0, 2.0, 0.15, 0.17]} c="#f2efe9" rough={0.6} />
      <B r={[0, 0.35, 0, 2.0, 1.63, 1.65]} c="#f2efe9" rough={0.6} />
      {/* inside: shelves and folded clothes, seen when the doors open */}
      <B r={[0.05, 0.34, 0.7, 0.72, 0.18, 1.62]} c="#e6e1d8" />
      <B r={[0.05, 0.34, 1.3, 1.32, 0.18, 1.62]} c="#e6e1d8" />
      <B r={[0.08, 0.3, 0.72, 0.9, 0.3, 0.7]} c="#3d5a80" rough={1} />
      <B r={[0.08, 0.3, 0.72, 0.85, 0.9, 1.4]} c="#a8a29e" rough={1} />
      <B r={[0.08, 0.3, 1.32, 1.52, 0.4, 0.9]} c="#7c2d3a" rough={1} />
      <B r={[0.08, 0.3, 1.32, 1.45, 1.05, 1.5]} c="#e7e2d6" rough={1} />
      <WardrobeDoor hingeZ={0.17} width={0.725} dir={1} open={open} />
      <WardrobeDoor hingeZ={1.63} width={0.725} dir={-1} open={open} />
      {/* bags on top */}
      <Blob p={[0.18, 2.1, 0.5]} s={[0.16, 0.12, 0.22]} c="#2b2f36" />
      <Blob p={[0.2, 2.12, 0.95]} s={[0.15, 0.14, 0.2]} c="#c8d64a" />
      <Blob p={[0.17, 2.08, 1.35]} s={[0.14, 0.1, 0.18]} c="#3b5a8a" />
      {/* clothes hanging on the wardrobe's side, next to the doors */}
      <B r={[0.05, 0.36, 0.95, 1.95, 1.66, 1.72]} c="#2a2d33" rough={1} />
      <B r={[0.05, 0.3, 1.2, 1.9, 1.72, 1.77]} c="#7a6f68" rough={1} />
    </>
  );
}

function WallShelf() {
  const wood = { c: '#e9e4da', rough: 0.7 };
  return (
    <>
      {[1.4, 1.65, 1.9].map((y) => (
        <B key={y} r={[0, 0.2, y - 0.015, y + 0.015, 1.67, 2.07]} {...wood} />
      ))}
      <B r={[0, 0.2, 1.4, 1.9, 1.67, 1.69]} {...wood} />
      <B r={[0, 0.2, 1.4, 1.9, 2.05, 2.07]} {...wood} />
      <Cyl p={[0.1, 1.46, 1.78]} rad={0.03} h={0.09} c="#d98c3a" />
      <Cyl p={[0.1, 1.46, 1.9]} rad={0.03} h={0.08} c="#7fae5d" />
      <Cyl p={[0.1, 1.71, 1.85]} rad={0.035} h={0.1} c="#e7e0d0" />
      {/* kettle */}
      <Cyl p={[0.1, 2.015, 1.78]} rad={0.07} rTop={0.06} h={0.2} c="#1d1d1f" rough={0.4} />
    </>
  );
}

function KitchenCounter() {
  const g = useMemo(granite, []);
  const m = useMemo(marble, []);
  const cem = '#cfc8bc';
  const items = [
    [0.2, 2.4, '#d95a2b', 0.11],
    [0.15, 2.55, '#3f8f4f', 0.16],
    [0.25, 2.9, '#ffffff', 0.22],
    [0.18, 3.3, '#2f6eb5', 0.14],
    [0.3, 3.6, '#e7c04a', 0.1],
    [0.2, 3.85, '#9b4dca', 0.18],
  ];
  return (
    <>
      <B r={[0, 0.58, 0.88, 0.92, 2.18, 4.1]} c="#ffffff" map={g} rough={0.35} surface="counter_top" />
      {[2.2, 3.15, 4.07].map((z) => (
        <B key={z} r={[0, 0.55, 0, 0.88, z - 0.03, z + 0.03]} c={cem} />
      ))}
      <B r={[0, 0.55, 0.38, 0.42, 2.2, 4.07]} c={cem} />
      {/* marble backsplash on the left wall */}
      <B r={[0.05, 0.06, 0.92, 1.55, 2.18, 4.1]} c="#ffffff" map={m} rough={0.3} surface="backsplash" />
      {items.map(([x, z, c, h]) => (
        <Cyl key={z} p={[x, 0.92 + h / 2, z]} rad={0.04} h={h} c={c} rough={0.4} />
      ))}
      <Cyl p={[0.25, 1.08, 3.05]} rad={0.12} rTop={0.11} h={0.32} c="#dfe8ee" transparent opacity={0.55} rough={0.1} />
      {/* under-counter clutter */}
      <Blob p={[0.25, 0.12, 2.6]} s={[0.18, 0.12, 0.2]} c="#3b3b3b" />
      <Blob p={[0.28, 0.55, 3.5]} s={[0.16, 0.15, 0.18]} c="#b8a07c" />
      <B r={[0.1, 0.4, 0, 0.25, 3.55, 3.9]} c="#a37b52" />
      <Cyl p={[0.55, 0.14, 2.25]} rad={0.06} h={0.28} c="#2b8fd6" transparent opacity={0.8} />
    </>
  );
}

// Monobloc plastic chair. Built facing +Z, then rotated.
function PlasticChair({ at, rotY = 0, color, children }) {
  const legs = [
    [-0.21, 0.21],
    [0.21, 0.21],
    [-0.21, -0.18],
    [0.21, -0.18],
  ];
  return (
    <group position={[at[0], 0, at[1]]} rotation={[0, rotY, 0]}>
      <B r={[-0.22, 0.22, 0.425, 0.46, -0.18, 0.22]} c={color} rough={0.45} />
      <mesh position={[0, 0.66, -0.19]} rotation={[-0.12, 0, 0]} castShadow>
        <boxGeometry args={[0.42, 0.4, 0.03]} />
        <Mat c={color} rough={0.45} />
      </mesh>
      {legs.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.22, z]} rotation={[0, 0, x > 0 ? -0.05 : 0.05]} castShadow>
          <cylinderGeometry args={[0.018, 0.022, 0.44, 10]} />
          <Mat c={color} rough={0.45} />
        </mesh>
      ))}
      <B r={[-0.232, -0.198, 0.605, 0.635, -0.18, 0.18]} c={color} rough={0.45} />
      <B r={[0.198, 0.232, 0.605, 0.635, -0.18, 0.18]} c={color} rough={0.45} />
      {children}
    </group>
  );
}

function StudyTable() {
  const leg = { c: '#2f3134', metalness: 0.5, rough: 0.4 };
  return (
    <>
      <B r={[1.35, 2.55, 0.85, 0.88, 3.6, 4.1]} c="#6e6a64" rough={0.5} />
      {[
        [1.38, 3.63],
        [2.52, 3.63],
        [1.38, 4.07],
        [2.52, 4.07],
      ].map(([x, z]) => (
        <B key={`${x}${z}`} r={[x - 0.02, x + 0.02, 0, 0.85, z - 0.02, z + 0.02]} {...leg} />
      ))}
      <B r={[1.38, 2.52, 0.12, 0.14, 4.03, 4.07]} {...leg} />
      {/* laptop */}
      <B r={[1.75, 2.1, 0.88, 0.895, 3.7, 3.95]} c="#2a2b2e" rough={0.3} />
      <B r={[1.75, 2.1, 0.9, 1.12, 3.95, 3.965]} c="#1b1c1f" emissive="#22344a" rough={0.2} />
      {/* books, bottle, mug */}
      <B r={[1.45, 1.65, 0.88, 0.96, 3.75, 3.95]} c="#3360a8" />
      <B r={[1.46, 1.64, 0.96, 1.0, 3.76, 3.94]} c="#d24b3c" />
      <Cyl p={[2.35, 0.99, 3.8]} rad={0.035} h={0.22} c="#f2c14e" />
      <Cyl p={[2.45, 0.94, 3.95]} rad={0.04} h={0.12} c="#222222" />
    </>
  );
}

function BagsUnderTable() {
  return (
    <>
      <Blob p={[2.45, 0.25, 3.85]} s={[0.18, 0.25, 0.17]} c="#1e1f22" rough={0.6} />
      <Blob p={[2.75, 0.2, 3.9]} s={[0.16, 0.2, 0.15]} c="#26282c" rough={0.6} />
      <Blob p={[2.62, 0.12, 3.7]} s={[0.1, 0.12, 0.1]} c="#e0b23c" />
    </>
  );
}

function Mattress() {
  const q = useMemo(quilt, []);
  const soft = { rough: 1 };
  return (
    <>
      <RB r={[1.05, 2.7, 0, 0.16, 0.05, 1.6]} radius={0.05} c="#1f2436" rough={0.95} />
      <Blob p={[1.45, 0.18, 1.05]} s={[0.4, 0.07, 0.45]} c="#b8b4d4" {...soft} />
      <Blob p={[1.5, 0.19, 0.7]} s={[0.35, 0.06, 0.35]} c="#9e9cbc" {...soft} />
      <Blob p={[1.55, 0.25, 0.95]} s={[0.2, 0.1, 0.18]} c="#f1ecdc" {...soft} />
      <Blob p={[1.78, 0.24, 0.75]} s={[0.15, 0.09, 0.13]} c="#7e8b55" {...soft} />
      {/* patterned quilt / pillow at the head */}
      <RB r={[1.25, 1.85, 0.16, 0.26, 0.08, 0.42]} radius={0.04} c="#ffffff" map={q} surface="quilt" {...soft} />
      {/* pink blanket */}
      <Blob p={[2.32, 0.2, 0.5]} s={[0.25, 0.06, 0.35]} c="#f0a7a0" {...soft} />
      <Blob p={[2.25, 0.24, 0.2]} s={[0.14, 0.07, 0.15]} c="#f0a7a0" {...soft} />
      <RB r={[1.88, 2.3, 0.16, 0.22, 0.1, 0.4]} radius={0.025} c="#2c2c30" {...soft} />
    </>
  );
}

function Backpack() {
  return (
    <>
      <Blob p={[0.65, 0.2, 0.2]} s={[0.22, 0.2, 0.14]} c="#1c1e24" rough={0.7} />
      <B r={[0.55, 0.75, 0.05, 0.25, 0.3, 0.34]} c="#2a2d35" />
    </>
  );
}

function PinkCushion() {
  const t = useMemo(check, []);
  return <RB r={[2.05, 2.45, 0, 0.1, 1.7, 2.05]} radius={0.04} c="#ffffff" map={t} rough={1} surface="cushion" />;
}

function BlackDevice() {
  return (
    <group position={[1.45, 0, 2.275]} rotation={[0, 0.52, 0]}>
      <B r={[-0.2, 0.2, 0, 0.04, -0.2, 0.2]} c="#141416" rough={0.3} />
      <mesh position={[0, 0.043, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.12, 0.006, 6, 40]} />
        <Mat c="#c0392b" />
      </mesh>
    </group>
  );
}

// Semi-automatic top-load washing machine: white body, maroon base, wash + spin lids, knobs at the back.
function WashingMachine() {
  return (
    <>
      <RB r={[3.66, 4.08, 0, 0.12, 2.7, 3.45]} radius={0.03} c="#5a1f22" rough={0.5} />
      <RB r={[3.66, 4.08, 0.1, 0.92, 2.7, 3.45]} radius={0.04} c="#f6f6f3" rough={0.3} />
      {/* lids: wash (larger) and spin */}
      <RB r={[3.69, 3.96, 0.915, 0.95, 2.73, 3.12]} radius={0.012} c="#ecece8" rough={0.25} />
      <RB r={[3.69, 3.96, 0.915, 0.95, 3.14, 3.42]} radius={0.012} c="#dfe3e6" rough={0.2} />
      {/* control panel with knobs along the back */}
      <RB r={[3.96, 4.08, 0.92, 1.0, 2.72, 3.43]} radius={0.02} c="#ffffff" rough={0.3} />
      {[2.82, 2.95, 3.3].map((z) => (
        <Cyl key={z} p={[4.0, 1.015, z]} rad={0.025} h={0.03} c="#9aa3ab" metalness={0.4} rough={0.3} />
      ))}
      {/* label sticker and drain hose */}
      <B r={[3.655, 3.66, 0.45, 0.7, 2.85, 3.05]} c="#c9cdd1" rough={0.6} />
      <Cyl p={[3.64, 0.32, 2.74]} rad={0.018} h={0.5} c="#d8d8d8" rough={0.6} />
      <Cyl p={[3.5, 0.03, 2.74]} rad={0.018} h={0.28} rot={[0, 0, Math.PI / 2]} c="#d8d8d8" rough={0.6} />
    </>
  );
}

// Air fryer: rounded black body, silver dial, basket handle facing into the room.
function AirFryer() {
  return (
    <>
      <Cyl p={[3.95, 1.11, 3.05]} rad={0.13} rTop={0.12} h={0.3} c="#18181a" rough={0.35} />
      <Cyl p={[3.95, 1.265, 3.05]} rad={0.11} h={0.012} c="#2a2a2d" rough={0.3} />
      <Cyl p={[3.825, 1.17, 3.05]} rad={0.028} h={0.025} rot={[0, 0, Math.PI / 2]} c="#c9ccd0" metalness={0.8} rough={0.25} />
      <B r={[3.78, 3.83, 1.0, 1.05, 3.0, 3.1]} c="#111111" rough={0.4} />
    </>
  );
}

// Single-door fridge, dark brown gloss, handle on the left of the door, bottle on top.
function Fridge() {
  return (
    <>
      <B r={[3.5, 4.08, 0, 0.07, 3.47, 4.0]} c="#1c1c1c" rough={0.6} />
      <RB r={[3.52, 4.08, 0.06, 1.15, 3.47, 4.0]} radius={0.025} c="#4a2a26" metalness={0.25} rough={0.3} />
      {/* door */}
      <RB r={[3.49, 3.53, 0.08, 1.13, 3.48, 3.99]} radius={0.015} c="#552f2a" metalness={0.25} rough={0.28} />
      <B r={[3.475, 3.49, 0.55, 0.9, 3.51, 3.53]} c="#2a1a18" rough={0.4} />
      {/* energy-label sticker */}
      <B r={[3.485, 3.49, 0.92, 1.02, 3.75, 3.83]} c="#e5c43a" rough={0.6} />
      {/* water bottle */}
      <Cyl p={[3.75, 1.27, 3.85]} rad={0.035} h={0.22} c="#d9eef5" transparent opacity={0.6} rough={0.1} />
      <Cyl p={[3.75, 1.39, 3.85]} rad={0.015} h={0.03} c="#e8e8e8" />
    </>
  );
}

// Concrete loft shelf high on the right wall, with boxes on it.
function Loft() {
  return (
    <>
      <B r={[3.6, 4.1, 2.15, 2.22, 2.5, 4.1]} c="#ece9e3" rough={0.9} />
      <B r={[3.65, 4.05, 2.22, 2.5, 2.6, 3.05]} c="#b08a5a" />
      <B r={[3.68, 4.05, 2.22, 2.42, 3.15, 3.7]} c="#1f1f22" />
      <B r={[3.7, 4.05, 2.22, 2.36, 3.8, 4.05]} c="#c49a62" />
    </>
  );
}

// Badminton racket hanging flat on the right wall.
function BadmintonRacket() {
  return (
    <group position={[4.07, 0, 3.7]} rotation={[0, Math.PI / 2, 0]}>
      <mesh position={[0, 1.88, 0]} scale={[1, 1.3, 1]}>
        <torusGeometry args={[0.1, 0.008, 8, 40]} />
        <Mat c="#c0392b" rough={0.4} />
      </mesh>
      <mesh position={[0, 1.88, -0.002]} scale={[1, 1.3, 1]}>
        <circleGeometry args={[0.095, 32]} />
        <Mat c="#f2f2f2" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
      <Cyl p={[0, 1.6, 0]} rad={0.006} h={0.3} c="#2f6eb5" />
      <Cyl p={[0, 1.4, 0]} rad={0.014} h={0.12} c="#111111" />
    </group>
  );
}

function DoorMat() {
  const t = useMemo(stripes, []);
  return <B r={[3.6, 4.0, 0, 0.012, 2.15, 2.6]} c="#ffffff" map={t} rough={1} surface="door_mat" />;
}

function Towels() {
  return (
    <>
      {[1.35, 1.6].map((z) => (
        <B key={z} r={[4.02, 4.1, 1.82, 1.86, z - 0.01, z + 0.01]} {...STEEL} c={STEEL.color} />
      ))}
      <B r={[4.06, 4.09, 0.6, 1.8, 1.25, 1.47]} c="#9ea3a8" rough={1} />
      <B r={[4.06, 4.09, 0.75, 1.8, 1.5, 1.7]} c="#bcd0e2" rough={1} />
    </>
  );
}

function HangingBag() {
  return <Blob p={[2.35, 1.58, 4.0]} s={[0.1, 0.22, 0.05]} c="#141518" rough={0.6} />;
}

const PIECES = {
  wardrobe: Wardrobe,
  wall_shelf: WallShelf,
  kitchen_counter: KitchenCounter,
  counter_chair: () => <PlasticChair at={[0.775, 3.425]} rotY={-Math.PI / 2} color="#f0ead8" />,
  study_table: StudyTable,
  table_chair: () => <PlasticChair at={[1.775, 3.35]} color="#e2a052" />,
  bags_under_table: BagsUnderTable,
  mattress: Mattress,
  backpack: Backpack,
  pink_cushion: PinkCushion,
  black_device: BlackDevice,
  chair_2: () => (
    <PlasticChair at={[3.4, 2.725]} rotY={-Math.PI / 2} color="#eee6d2">
      {/* clothes piled on the seat */}
      <Blob p={[0, 0.53, 0.02]} s={[0.2, 0.09, 0.17]} c="#3a3f4b" rough={1} />
      <Blob p={[0.04, 0.6, -0.05]} s={[0.17, 0.08, 0.14]} c="#9fb3c8" rough={1} />
      <Blob p={[-0.08, 0.64, 0]} s={[0.12, 0.06, 0.12]} c="#8b2f3a" rough={1} />
    </PlasticChair>
  ),
  washing_machine: WashingMachine,
  air_fryer: AirFryer,
  fridge: Fridge,
  loft: Loft,
  badminton_racket: BadmintonRacket,
  door_mat: DoorMat,
  towels: Towels,
  hanging_bag: HangingBag,
};

// Draws one object from room.json, shifted by however far its centre moved from BASE.
export function FurniturePiece({ o, zone }) {
  const model = MODELS[o.id];
  if (model) return <FitModel url={model.url} o={o} rotY={model.rotY} />;
  const Piece = PIECES[o.id];
  const base = BASE[o.id];
  if (!Piece || !base) {
    // Unknown id: fall back to a plain box so new entries in room.json still show up.
    return (
      <mesh position={o.center} castShadow receiveShadow>
        <boxGeometry args={o.size} />
        <Mat c="#999999" />
      </mesh>
    );
  }
  const off = [o.center[0] - base[0], o.center[1] - base[1], o.center[2] - base[2]];
  return (
    <group position={off} name={o.id}>
      <Piece zone={zone} />
    </group>
  );
}

// ---------- door, closet opening, window, switchboard ----------
// Main door, drawn in the wall's own frame: the wall runs along s at z = 0, the room is on +z.
// RoomModel places and turns it onto the right wall. Clothes hang on hooks on the room side.
export function Door({ s0, s1, h }) {
  const clothes = [
    [0.15, '#5a7fa8', 1.0],
    [0.28, '#222428', 1.15],
    [0.41, '#8db1d1', 0.95],
    [0.54, '#8a2633', 1.25],
  ];
  return (
    <>
      {/* frame */}
      <B r={[s0 - 0.06, s0, 0, h + 0.06, -0.07, 0.07]} c={FRAME} rough={0.6} />
      <B r={[s1, s1 + 0.06, 0, h + 0.06, -0.07, 0.07]} c={FRAME} rough={0.6} />
      <B r={[s0 - 0.06, s1 + 0.06, h, h + 0.06, -0.07, 0.07]} c={FRAME} rough={0.6} />
      {/* closed leaf with two panels and a handle */}
      <B r={[s0, s1, 0, h, -0.06, -0.02]} c="#6b3d24" rough={0.55} surface="door" />
      <B r={[s0 + 0.08, s1 - 0.08, 0.3, 0.9, -0.02, -0.015]} c="#7a4a2e" rough={0.5} />
      <B r={[s0 + 0.08, s1 - 0.08, 1.05, h - 0.15, -0.02, -0.015]} c="#7a4a2e" rough={0.5} />
      <B r={[s1 - 0.13, s1 - 0.05, h / 2 - 0.02, h / 2 + 0.02, -0.015, 0.02]} {...STEEL} c={STEEL.color} />
      {/* hook rail and clothes on the room side */}
      <B r={[s0 + 0.08, s0 + 0.62, 1.88, 1.9, -0.015, 0.015]} {...STEEL} c={STEEL.color} />
      {clothes.map(([ds, c, y0]) => (
        <B key={ds} r={[s0 + ds - 0.055, s0 + ds + 0.055, y0, 1.87, -0.01, 0.06]} c={c} rough={1} />
      ))}
    </>
  );
}

function CurtainHalf({ x0, x1 }) {
  const t = useMemo(curtain, []);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(x1 - x0, 1.2, 24, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 38) * 0.025);
    g.computeVertexNormals();
    return g;
  }, [x0, x1]);
  return (
    <mesh geometry={geo} position={[(x0 + x1) / 2, 1.57, 4.0]} rotation={[0, Math.PI, 0]} castShadow>
      <Surface c="#ffffff" map={t} rough={1} side={THREE.DoubleSide} surface="curtain" />
    </mesh>
  );
}

export function Window({ x0, x1, y0, y1 }) {
  const bars = [];
  for (let x = x0 + 0.1; x < x1; x += 0.12) bars.push(x);
  return (
    <>
      <B r={[x0 - 0.05, x1 + 0.05, y0 - 0.05, y0, 4.03, 4.17]} c="#5b3a26" rough={0.6} />
      <B r={[x0 - 0.05, x1 + 0.05, y1, y1 + 0.05, 4.03, 4.17]} c="#5b3a26" rough={0.6} />
      <B r={[x0 - 0.05, x0, y0, y1, 4.03, 4.17]} c="#5b3a26" rough={0.6} />
      <B r={[x1, x1 + 0.05, y0, y1, 4.03, 4.17]} c="#5b3a26" rough={0.6} />
      <B r={[x0, x1, y0, y1, 4.13, 4.14]} c="#cfe6f5" emissive="#9fc6e0" emissiveIntensity={0.6} transparent opacity={0.7} rough={0.1} />
      {bars.map((x) => (
        <B key={x} r={[x - 0.008, x + 0.008, y0, y1, 4.1, 4.12]} c="#2b2b2b" metalness={0.6} />
      ))}
      <Cyl p={[(x0 + x1) / 2, y1 + 0.13, 4.0]} rad={0.012} h={x1 - x0 + 0.3} rot={[0, 0, Math.PI / 2]} {...STEEL} c={STEEL.color} />
      <CurtainHalf x0={x0 - 0.12} x1={x0 + 0.3} />
      <CurtainHalf x0={x1 - 0.28} x1={x1 + 0.12} />
      <pointLight position={[(x0 + x1) / 2, (y0 + y1) / 2, 3.7]} color="#dff0ff" intensity={0.6} distance={4} />
    </>
  );
}

// Switch plate. facing '+z' for the notch wall, '-x' for the right wall.
export function Switchboard({ pos: [x, y, z], facing = '+z' }) {
  const rotY = facing === '-x' ? -Math.PI / 2 : 0;
  return (
    <group position={[x, y, z]} rotation={[0, rotY, 0]}>
      <B r={[-0.1, 0.1, -0.06, 0.06, 0.05, 0.07]} c="#fafafa" rough={0.3} />
      {[-0.06, -0.02, 0.02].map((dx) => (
        <B key={dx} r={[dx - 0.012, dx + 0.012, -0.02, 0.02, 0.07, 0.076]} c="#333333" />
      ))}
    </group>
  );
}
