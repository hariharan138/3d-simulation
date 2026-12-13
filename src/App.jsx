import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import StatPanels from './components/StatPanels.jsx';
import PlaybackBar from './components/PlaybackBar.jsx';
import CameraToolbar from './components/CameraToolbar.jsx';
import RoomScene from './scene/RoomScene.jsx';
import AreaView from './area/AreaView.jsx';
import { useSimulation } from './hooks/useSimulation.js';

export default function App() {
  const sim = useSimulation();
  const [cameraMode, setCameraMode] = useState('isometric');
  const [view, setView] = useState('room'); // 'room' | 'area'

  return (
    <section className="stage">
      {view === 'room' ? (
        <>
          <div className="canvas-wrap">
            <Canvas shadows camera={{ position: [8.1, 7, 8.05], fov: 40 }}>
              <RoomScene zone={sim.zone} cameraMode={cameraMode} lights={sim.stats.lights} />
            </Canvas>
          </div>
          <StatPanels stats={sim.stats} />
          <CameraToolbar mode={cameraMode} onChange={setCameraMode} />
        </>
      ) : (
        <AreaView zone={sim.zone} lights={sim.stats.lights} />
      )}
      <div className="view-toggle" role="group" aria-label="View">
        <button className={view === 'room' ? 'active' : ''} onClick={() => setView('room')}>
          Room
        </button>
        <button className={view === 'area' ? 'active' : ''} onClick={() => setView('area')}>
          Building and area
        </button>
      </div>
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
