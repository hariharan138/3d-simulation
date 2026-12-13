import { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from '@react-three/drei';
import { ZONES } from '../sim/roomDay.js';
import RoomModel from './RoomModel.jsx';

// Centre of the room footprint (4.15 x 4.1 m), and the camera views around it.
const CENTER = [2.07, 0.9, 2.05];
const VIEWS = {
  isometric: [CENTER[0] + 6, 7, CENTER[2] + 6],
  top: [CENTER[0], 10, CENTER[2] + 0.01],
  front: [CENTER[0], 2.5, CENTER[2] + 8],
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
    camera.lookAt(...CENTER);
    if (camera.position.distanceTo(goal.current) < 0.05) moving.current = false;
  });

  return null;
}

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

// Soft studio-style reflections built in code, so nothing is downloaded at runtime.
function RoomEnvironment() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer intensity={1.2} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} color="#fff6ea" />
      <Lightformer intensity={0.8} position={[0, 2, 6]} scale={[6, 3, 1]} color="#e6f1ff" />
      <Lightformer intensity={0.4} position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} color="#ffffff" />
    </Environment>
  );
}

export default function RoomScene({ zone, cameraMode, lights }) {
  return (
    <>
      <CameraRig mode={cameraMode} />
      <OrbitControls
        target={CENTER}
        maxPolarAngle={Math.PI / 2.1}
        minDistance={2}
        maxDistance={25}
      />
      <color attach="background" args={['#f5f2ec']} />
      <ambientLight intensity={lights ? 0.45 : 0.6} />
      <RoomEnvironment />
      <directionalLight position={[5, 8, 4]} intensity={1} castShadow shadow-mapSize={[2048, 2048]} />

      <Suspense fallback={null}>
        <RoomModel zone={zone} lights={lights} />
      </Suspense>
      <ContactShadows position={[2.07, 0.003, 2.05]} scale={5} resolution={512} opacity={0.45} blur={2.2} far={1.2} />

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
