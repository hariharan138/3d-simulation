import { useGLTF } from '@react-three/drei';

// Loads the Scaniverse export from public/room.glb.
// Scans are usually in metres; adjust `position` or `scale` if it looks off.
export default function ScanModel({ position = [0, 0, 0], scale = 1 }) {
  const { scene } = useGLTF('/room.glb');
  return <primitive object={scene} position={position} scale={scale} />;
}

useGLTF.preload('/room.glb');
