import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import StatPanels from './components/StatPanels.jsx';
import PlaybackBar from './components/PlaybackBar.jsx';
import CameraToolbar from './components/CameraToolbar.jsx';
import RoomScene from './scene/RoomScene.jsx';
import { useSimulation } from './hooks/useSimulation.js';

export default function App() {
  const sim = useSimulation();
  const [cameraMode, setCameraMode] = useState('isometric');

  return (
    <section className="stage">
      <div className="canvas-wrap">
        <Canvas shadows camera={{ position: [8.1, 7, 8.05], fov: 40 }}>
          <RoomScene zone={sim.zone} cameraMode={cameraMode} lights={sim.stats.lights} />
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
