import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import StatPanels from './components/StatPanels.jsx';
import PlaybackBar from './components/PlaybackBar.jsx';
import CameraToolbar from './components/CameraToolbar.jsx';
import CafeScene from './scene/CafeScene.jsx';
import { useSimulation } from './hooks/useSimulation.js';

export default function App() {
  const sim = useSimulation();
  const [cameraMode, setCameraMode] = useState('isometric');

  return (
    <section className="stage">
      <div className="canvas-wrap">
        <Canvas shadows camera={{ position: [14, 13, 14], fov: 40 }}>
          <CafeScene customers={sim.inside} cameraMode={cameraMode} />
        </Canvas>
      </div>
      <StatPanels stats={sim.stats} />
      <CameraToolbar mode={cameraMode} onChange={setCameraMode} />
      <PlaybackBar
        minutes={sim.minutes}
        setMinutes={sim.setMinutes}
        speed={sim.speed}
        setSpeed={sim.setSpeed}
        playing={sim.playing}
        setPlaying={sim.setPlaying}
      />
    </section>
  );
}
