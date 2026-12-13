import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import {
  TABLES, SEATS, PARKING, TABLE_POSITIONS, SEAT_OFFSETS,
  ENTRANCE, EXIT, seatPosition, standingSpot, parkingSpot,
} from '../sim/layout.js';

const VIEWS = {
  isometric: [14, 13, 14],
  top: [0, 22, 0.01],
  front: [0, 5, 20],
};

function Box({ size, position, color }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

// Moves the camera smoothly when the view button changes, then hands control back to OrbitControls.
function CameraRig({ mode }) {
  const { camera } = useThree();
  const goal = useRef(new THREE.Vector3(...VIEWS.isometric));
  const moving = useRef(true);

  useEffect(() => {
    goal.current.set(...VIEWS[mode]);
    moving.current = true;
  }, [mode]);

  useFrame((_, dt) => {
    if (!moving.current) return;
    camera.position.lerp(goal.current, Math.min(1, dt * 3));
    camera.lookAt(0, 0, 0);
    if (camera.position.distanceTo(goal.current) < 0.05) moving.current = false;
  });

  return null;
}

// One customer. Walks from the entrance to their seat or standing spot.
function Person({ id, seated, table, seat, hue }) {
  const group = useRef();
  const target = useRef(new THREE.Vector3(...ENTRANCE));
  const [x, , z] = seated ? seatPosition(table, seat) : standingSpot(id);
  target.current.set(x, 0, z);

  useFrame((_, dt) => {
    if (group.current) group.current.position.lerp(target.current, Math.min(1, dt * 2.5));
  });

  return (
    <group ref={group} position={ENTRANCE}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <capsuleGeometry args={[0.17, 0.45, 4, 8]} />
        <meshStandardMaterial color={`hsl(${hue} 60% 55%)`} />
      </mesh>
      <mesh position={[0, 1.02, 0]} castShadow>
        <sphereGeometry args={[0.15, 12, 12]} />
        <meshStandardMaterial color="#e0b99a" />
      </mesh>
    </group>
  );
}

export default function CafeScene({ customers, cameraMode }) {
  const seatedAt = useMemo(() => {
    const counts = Array(TABLES).fill(0);
    customers.forEach((c) => {
      if (c.seated) counts[c.table]++;
    });
    return counts;
  }, [customers]);

  const occupiedSpots = useMemo(
    () => new Set(customers.filter((c) => c.spot >= 0).map((c) => c.spot)),
    [customers]
  );

  return (
    <>
      <CameraRig mode={cameraMode} />
      <OrbitControls
        target={[0, 0.5, 0]}
        maxPolarAngle={Math.PI / 2.1}
        minDistance={6}
        maxDistance={40}
      />
      <color attach="background" args={['#f5f2ec']} />
      <ambientLight intensity={0.6} />
      <directionalLight
        position={[8, 14, 6]}
        intensity={1.1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
      />

      {/* Ground, floor and walls */}
      <Box size={[8, 0.04, 14]} position={[-12.5, -0.03, 0]} color="#b8b2a7" />
      <Box size={[16, 0.1, 12]} position={[0, -0.05, 0]} color="#d8c3a5" />
      <Box size={[16, 3.2, 0.2]} position={[0, 1.6, -6]} color="#f7f3ec" />
      <Box size={[0.2, 3.2, 12]} position={[-8, 1.6, 0]} color="#f7f3ec" />
      <Box size={[0.2, 3.2, 12]} position={[8, 1.6, 0]} color="#f7f3ec" />

      {/* Counter and kitchen */}
      <Box size={[12, 1.1, 1]} position={[0, 0.55, -4.8]} color="#8b5e3c" />
      <Box size={[12.2, 0.08, 1.1]} position={[0, 1.12, -4.8]} color="#3b2a1f" />
      <Box size={[14, 2.2, 0.6]} position={[0, 1.1, -5.7]} color="#5a4636" />

      {/* Tables, chairs and live seat counts */}
      {TABLE_POSITIONS.map(([x, z], t) => (
        <group key={t}>
          <Box size={[1.8, 0.08, 1.8]} position={[x, 0.75, z]} color="#8b5e3c" />
          <mesh position={[x, 0.37, z]} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 0.75, 8]} />
            <meshStandardMaterial color="#5a3c28" />
          </mesh>
          {SEAT_OFFSETS.slice(0, SEATS).map(([ox, oz], s) => (
            <Box key={s} size={[0.5, 0.05, 0.5]} position={[x + ox * 0.9, 0.45, z + oz * 0.9]} color="#3f3f46" />
          ))}
          <Html position={[x, 1.4, z]} center>
            <div className={`tag ${seatedAt[t] ? 'tag-busy' : ''}`}>
              T{String(t + 1).padStart(2, '0')} · {seatedAt[t]}/{SEATS}
            </div>
          </Html>
        </group>
      ))}

      {/* Parking bays */}
      {Array.from({ length: PARKING }, (_, i) => {
        const [x, z] = parkingSpot(i);
        return (
          <Box
            key={i}
            size={[0.9, 0.03, 0.7]}
            position={[x, 0.02, z]}
            color={occupiedSpots.has(i) ? '#d9a441' : '#8bb88b'}
          />
        );
      })}
      <Html position={[-11, 0.3, 6.6]} center>
        <div className="tag">PARKING · {PARKING - occupiedSpots.size} FREE</div>
      </Html>

      {/* Entrance and exit */}
      <Html position={[ENTRANCE[0], 1.6, ENTRANCE[2]]} center>
        <div className="tag tag-dark">ENTRANCE</div>
      </Html>
      <Html position={[EXIT[0], 1.6, EXIT[2]]} center>
        <div className="tag tag-dark">EXIT</div>
      </Html>

      {/* Customers */}
      {customers.map((c) => (
        <Person key={c.id} id={c.id} seated={c.seated} table={c.table} seat={c.seat} hue={c.hue} />
      ))}
    </>
  );
}
