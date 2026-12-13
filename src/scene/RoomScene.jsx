import { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, useGLTF } from '@react-three/drei';
import { ZONES } from '../sim/roomDay.js';

const VIEWS = {
  isometric: [7, 6, 7],
  top: [0, 9, 0.01],
  front: [0, 2.5, 8],
};

// Moves the camera smoothly when a view button is pressed, then hands control back to OrbitControls.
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
    camera.lookAt(0, 1, 0);
    if (camera.position.distanceTo(goal.current) < 0.05) moving.current = false;
  });

  return null;
}

// Your room, from the Scaniverse GLB in public/room.glb.
function RoomModel() {
  const { scene } = useGLTF('/room.glb');
  return <primitive object={scene} />;
}
useGLTF.preload('/room.glb');

// The occupant. Walks to the current zone and disappears while away.
function Occupant({ zone }) {
  const group = useRef();
  const pos = ZONES[zone].pos;
  const target = useRef(new THREE.Vector3(...(pos ?? [0, 0, 0])));
  if (pos) target.current.set(pos[0], 0, pos[2]);

  useFrame((_, dt) => {
    if (group.current && pos) group.current.position.lerp(target.current, Math.min(1, dt * 2.5));
  });

  return (
    <group ref={group} position={pos ?? [0, 0, 0]} visible={!!pos}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <capsuleGeometry args={[0.17, 0.45, 4, 8]} />
        <meshStandardMaterial color="#5a7fb0" />
      </mesh>
      <mesh position={[0, 1.02, 0]} castShadow>
        <sphereGeometry args={[0.15, 12, 12]} />
        <meshStandardMaterial color="#e0b99a" />
      </mesh>
    </group>
  );
}

export default function RoomScene({ zone, cameraMode }) {
  return (
    <>
      <CameraRig mode={cameraMode} />
      <OrbitControls
        target={[0, 1, 0]}
        maxPolarAngle={Math.PI / 2.1}
        minDistance={2}
        maxDistance={20}
      />
      <color attach="background" args={['#f5f2ec']} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[4, 6, 3]} intensity={1} castShadow />

      <Suspense
        fallback={
          <Html center>
            <div className="tag">Loading room…</div>
          </Html>
        }
      >
        <RoomModel />
      </Suspense>

      {Object.entries(ZONES)
        .filter(([, z]) => z.pos)
        .map(([key, z]) => (
          <Html key={key} position={[z.pos[0], 1.3, z.pos[2]]} center>
            <div className={`tag ${zone === key ? 'tag-busy' : ''}`}>{z.label}</div>
          </Html>
        ))}

      <Occupant zone={zone} />
    </>
  );
}
