import { useContext, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import room from '../data/room.json';
import { BuildContext } from './BuildContext.js';
import { Door, FurniturePiece, Switchboard, Window } from './Furniture.jsx';
import Washroom from './Washroom.jsx';
import { CeilingFan, TubeLight } from './Fixtures.jsx';
import { PhotoMaterial } from './FitModel.jsx';
import { PHOTO_TEXTURES } from './assets.js';
import { tiles } from './textures.js';

// Builds the room from src/data/room.json (units: metres, origin at back-left floor corner).
const WALL_T = 0.1;
const H = room.ceiling_height;
const WALL_COLOR = '#f7f3ec';
const WALL_OPACITY = 0.35; // see-through so the furniture stays visible

const opening = (id) => room.openings.find((o) => o.id === id);
const fixture = (id) => room.fixtures.find((f) => f.id === id);

// Opening rectangles, along the wall (s) and up (y).
// Main door on the notch wall (along X); washroom door on the right wall (along Z).
const DOOR = { s0: opening('door').x[0], s1: opening('door').x[1], y0: opening('door').y[0], y1: opening('door').y[1] };
const WASHROOM_DOOR = { s0: opening('washroom_door').z[0], s1: opening('washroom_door').z[1], y0: opening('washroom_door').y[0], y1: opening('washroom_door').y[1] };
const WR = room.washroom;
const RIGHT_X = 4.15;
const WINDOW = { s0: opening('window').x[0], s1: opening('window').x[1], y0: opening('window').y[0], y1: opening('window').y[1] };

const CENTER = [2.07, 0.9, 2.05]; // room centre; parts rise outward from here

// A box that rises out of the floor during the build animation. Parts nearer the
// centre start first. Detailed furniture models are not animated.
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

// Wall running along X at height-line z = fixed, or along Z at x = fixed.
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

export default function RoomModel({ zone, lights }) {
  // Floor: shape in (x, -z) and rotated flat, so world z matches the JSON z.
  const floorShape = useMemo(() => {
    const s = new THREE.Shape();
    room.floor_outline.forEach(([x, z], i) => (i === 0 ? s.moveTo(x, -z) : s.lineTo(x, -z)));
    s.closePath();
    return s;
  }, []);

  const angled = room.uncertain?.[0];
  const [ax0, az0] = angled?.from ?? [0, 0];
  const [ax1, az1] = angled?.to ?? [0, 0];
  const dx = ax1 - ax0;
  const dz = az1 - az0;
  const panelLen = Math.hypot(dx, dz);
  const panelAngle = Math.atan2(dz, dx);

  const sw = fixture('switchboard');
  const sw2 = fixture('switchboard_2');
  const fan = fixture('ceiling_fan');
  const tube = fixture('tube_light');
  const floorPhoto = PHOTO_TEXTURES.floor;
  const occupied = zone !== 'away';
  const floorTex = useMemo(tiles, []);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <shapeGeometry args={[floorShape]} />
        {floorPhoto ? (
          <PhotoMaterial url={floorPhoto.url} repeat={floorPhoto.repeat} roughness={0.6} />
        ) : (
          <meshStandardMaterial color="#ffffff" map={floorTex} roughness={0.6} />
        )}
      </mesh>

      {/* Walls, following the floor outline */}
      <Wall axis="x" fixed={0} start={0} end={2.75} />
      <Wall axis="z" fixed={2.75} start={0} end={1.0} />
      <Wall axis="x" fixed={1.0} start={2.75} end={4.15} opening={DOOR} />
      <Wall axis="z" fixed={4.15} start={1.0} end={4.1} opening={WASHROOM_DOOR} />
      <Wall axis="x" fixed={4.1} start={0} end={4.15} opening={WINDOW} />
      <Wall axis="z" fixed={0} start={0} end={4.1} />

      {/* Washroom walls behind the right wall: two sides and the far wall */}
      {WR && (
        <>
          <Wall axis="x" fixed={WR.along_z[0]} start={RIGHT_X} end={RIGHT_X + WR.depth} />
          <Wall axis="x" fixed={WR.along_z[1]} start={RIGHT_X} end={RIGHT_X + WR.depth} />
          <Wall axis="z" fixed={RIGHT_X + WR.depth} start={WR.along_z[0]} end={WR.along_z[1]} />
        </>
      )}

      {/* Door, washroom, window and switchboards */}
      {/* Main door on the notch wall (its frame: s = x, room on +z) */}
      <group position={[0, 0, 1.0]}>
        <Door s0={DOOR.s0} s1={DOOR.s1} h={DOOR.y1} />
      </group>
      {/* Washroom behind the right wall (its frame: s = z, room on +z, turned onto X = 4.15) */}
      {WR && (
        <group position={[RIGHT_X, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <Washroom
            along={WR.along_z}
            depth={WR.depth}
            door={[WASHROOM_DOOR.s0, WASHROOM_DOOR.s1]}
            h={WASHROOM_DOOR.y1}
            drop={WR.floor_drop}
            zone={zone}
          />
        </group>
      )}
      <Window x0={WINDOW.s0} x1={WINDOW.s1} y0={WINDOW.y0} y1={WINDOW.y1} />
      <Switchboard pos={sw.pos} />
      {sw2 && <Switchboard pos={sw2.pos} facing="-x" />}

      {/* Fan runs while someone is in the room; the tube light follows the Lights stat */}
      {fan && <CeilingFan pos={fan.pos} spinning={occupied} />}
      {tube && (
        <group position={tube.pos} rotation={[0, Math.PI / 2, 0]}>
          <TubeLight pos={[0, 0, 0]} on={lights} />
        </group>
      )}

      {/* Furniture and objects (detailed models, placed from room.json) */}
      {room.objects.map((o) => (
        <FurniturePiece key={o.id} o={o} zone={zone} />
      ))}

      {/* Uncertain tall panel, only if room.json lists one */}
      {angled && (
        <Box
          size={[panelLen, 2.0, 0.04]}
          position={[(ax0 + ax1) / 2, 1.0, (az0 + az1) / 2]}
          rotationY={-panelAngle}
          color="#8c7a68"
          opacity={0.35}
        />
      )}
    </group>
  );
}
