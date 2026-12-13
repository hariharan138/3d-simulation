import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

// Ceiling fan: downrod, motor and three blades. Spins up and down smoothly.
export function CeilingFan({ pos: [x, y, z], spinning }) {
  const rotor = useRef();
  const speed = useRef(0);
  useFrame((_, dt) => {
    const goal = spinning ? 9 : 0;
    speed.current += (goal - speed.current) * Math.min(1, dt * 0.8);
    if (rotor.current) rotor.current.rotation.y += speed.current * dt;
  });
  const body = <meshStandardMaterial color="#e9e6df" roughness={0.4} metalness={0.2} />;
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.04, 20]} />
        {body}
      </mesh>
      <mesh position={[0, -0.2, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.36, 10]} />
        {body}
      </mesh>
      <group ref={rotor} position={[0, -0.42, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.13, 0.11, 0.1, 28]} />
          {body}
        </mesh>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, (i * Math.PI * 2) / 3, 0]}>
            <mesh position={[0.43, 0, 0]} rotation={[0.08, 0, 0]} castShadow>
              <boxGeometry args={[0.62, 0.01, 0.12]} />
              <meshStandardMaterial color="#d8d3c8" roughness={0.5} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

// Wall-mounted tube light. Glows and lights the room when on.
export function TubeLight({ pos: [x, y, z], on }) {
  return (
    <group position={[x, y, z]}>
      <mesh>
        <boxGeometry args={[1.22, 0.05, 0.06]} />
        <meshStandardMaterial color="#f2f2f2" roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.01, 0.035]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.016, 0.016, 1.16, 12]} />
        <meshStandardMaterial
          color={on ? '#ffffff' : '#dcdcdc'}
          emissive="#fff6e5"
          emissiveIntensity={on ? 2.5 : 0}
          toneMapped={false}
        />
      </mesh>
      <pointLight position={[0, -0.1, 0.6]} color="#fff3df" intensity={on ? 3 : 0} distance={6} decay={1.4} />
    </group>
  );
}
