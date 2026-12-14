import { useContext, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import room from '../data/room.json';
import { BuildContext } from './BuildContext.js';

// Builds the room from src/data/room.json (units: metres, origin at back-left floor corner).
const WALL_T = 0.1;
const H = room.ceiling_height;
const WALL_COLOR = '#f7f3ec';
const WALL_OPACITY = 0.35; // see-through so the furniture stays visible
const CENTER = [2.07, 0.9, 2.05]; // room centre; objects rise outward from here

const OBJECT_COLORS = {
  wardrobe: '#f5f5f5',
  wall_shelf: '#b08968',
  kitchen_counter: '#8a8a8a',
  counter_chair: '#e8e8e8',
  study_table: '#a0785a',
  table_chair: '#e8833a',
  bags_under_table: '#222222',
  mattress: '#c9d6e8',
  backpack: '#222222',
  pink_cushion: '#e88fb0',
  black_device: '#111111',
  chair_2: '#d0d0d0',
  white_stand: '#fafafa',
  black_container: '#111111',
  door_mat: '#8fa37a',
  towels: '#7fb7c9',
  hanging_bag: '#222222',
};

const opening = (id) => room.openings.find((o) => o.id === id);

// Opening rectangles, along the wall (s) and up (y).
const CLOSET = { s0: opening('closet_opening').x[0], s1: opening('closet_opening').x[1], y0: opening('closet_opening').y[0], y1: opening('closet_opening').y[1] };
const DOOR = { s0: opening('door').z[0], s1: opening('door').z[1], y0: opening('door').y[0], y1: opening('door').y[1] };
const WINDOW = { s0: opening('window').x[0], s1: opening('window').x[1], y0: opening('window').y[0], y1: opening('window').y[1] };

// A box that rises out of the floor during the build animation. Objects nearer the
// centre start first, so the room builds outward from the middle.
function Box({ size, position, color, rotationY = 0, opacity = 1 }) {
  const ref = useRef();
  const build = useContext(BuildContext);
  const dist = Math.hypot(position[0] - CENTER[0], position[2] - CENTER[2]);
  const delay = Math.min(0.5, (dist / 6) * 0.5);

  useFrame(() => {
    if (!build || !ref.current) return;
    const p = Math.min(1, Math.max(0, (build.t - delay) / 0.5));
    const e = 1 - Math.pow(1 - p, 3); // ease-out
    ref.current.scale.y = Math.max(0.001, e);
    ref.current.position.y = position[1] - size[1] / 2 + (size[1] * e) / 2;
  });

  return (
    <mesh ref={ref} position={position} rotation={[0, rotationY, 0]} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
}

// Splits one wall (from s = start to end) into solid pieces around an optional opening.
function wallPieces(start, end, o) {
  if (!o) return [{ s0: start, s1: end, y0: 0, y1: H }];
  const pieces = [
    { s0: start, s1: o.s0, y0: 0, y1: H },
    { s0: o.s1, s1: end, y0: 0, y1: H },
    { s0: o.s0, s1: o.s1, y0: o.y1, y1: H },
  ];
  if (o.y0 > 0) pieces.push({ s0: o.s0, s1: o.s1, y0: 0, y1: o.y0 });
  return pieces.filter((p) => p.s1 - p.s0 > 1e-3 && p.y1 - p.y0 > 1e-3);
}

// Wall running along X at z = fixed, or along Z at x = fixed.
function Wall({ axis, fixed, start, end, opening: o }) {
  return wallPieces(start, end, o).map((p, i) => {
    const mid = (p.y0 + p.y1) / 2;
    const h = p.y1 - p.y0;
    return axis === 'x' ? (
      <Box key={i} size={[p.s1 - p.s0, h, WALL_T]} position={[(p.s0 + p.s1) / 2, mid, fixed]} color={WALL_COLOR} opacity={WALL_OPACITY} />
    ) : (
      <Box key={i} size={[WALL_T, h, p.s1 - p.s0]} position={[fixed, mid, (p.s0 + p.s1) / 2]} color={WALL_COLOR} opacity={WALL_OPACITY} />
    );
  });
}

export default function RoomModel() {
  // Floor: shape in (x, -z) and rotated flat, so world z matches the JSON z.
  const floorShape = useMemo(() => {
    const s = new THREE.Shape();
    room.floor_outline.forEach(([x, z], i) => (i === 0 ? s.moveTo(x, -z) : s.lineTo(x, -z)));
    s.closePath();
    return s;
  }, []);

  const angled = room.uncertain[0];
  const [ax0, az0] = angled.from;
  const [ax1, az1] = angled.to;
  const dx = ax1 - ax0;
  const dz = az1 - az0;
  const panelLen = Math.hypot(dx, dz);
  const panelAngle = Math.atan2(dz, dx);

  const sw = room.fixtures[0];

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <shapeGeometry args={[floorShape]} />
        <meshStandardMaterial color="#d8c3a5" />
      </mesh>

      {/* Walls, following the floor outline */}
      <Wall axis="x" fixed={0} start={0} end={2.75} />
      <Wall axis="z" fixed={2.75} start={0} end={1.0} />
      <Wall axis="x" fixed={1.0} start={2.75} end={4.15} opening={CLOSET} />
      <Wall axis="z" fixed={4.15} start={1.0} end={4.1} opening={DOOR} />
      <Wall axis="x" fixed={4.1} start={0} end={4.15} opening={WINDOW} />
      <Wall axis="z" fixed={0} start={0} end={4.1} />

      {/* Window glass and curtain */}
      <Box size={[1.0, 1.1, 0.02]} position={[3.4, 1.5, 4.1]} color="#9ed3ff" opacity={0.4} />
      <Box size={[1.1, 1.3, 0.05]} position={[3.4, 1.6, 4.05]} color="#e8dcc8" />

      {/* Switchboard on the notch wall */}
      <Box size={[0.3, 0.3, 0.03]} position={[sw.pos[0], sw.pos[1], sw.pos[2] + 0.06]} color="#eeeeee" />

      {/* Furniture and objects */}
      {room.objects.map((o) => (
        <Box key={o.id} size={o.size} position={o.center} color={OBJECT_COLORS[o.id] ?? '#999999'} />
      ))}

      {/* Uncertain tall panel (likely an open door leaf) */}
      <Box
        size={[panelLen, 2.0, 0.04]}
        position={[(ax0 + ax1) / 2, 1.0, (az0 + az1) / 2]}
        rotationY={-panelAngle}
        color="#8c7a68"
      />
    </group>
  );
}
