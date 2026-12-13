import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import Room from './Room.jsx';

export default function App() {
  return (
    <div className="app">
      <header className="topbar">
        <h1>Room 3D Simulation</h1>
        <span>Drag to rotate · scroll to zoom · right-drag to pan</span>
      </header>
      <Canvas shadows camera={{ position: [6, 5, 6], fov: 45 }}>
        <color attach="background" args={['#f5f2ec']} />
        <ambientLight intensity={0.5} />
        <directionalLight
          position={[4, 6, 3]}
          intensity={1.1}
          castShadow
          shadow-mapSize={[2048, 2048]}
        />
        <Room />
        <OrbitControls target={[0, 1, 0]} maxPolarAngle={Math.PI / 2 - 0.05} />
      </Canvas>
    </div>
  );
}
