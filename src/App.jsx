import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import StatPanels from './components/StatPanels.jsx';
import PlaybackBar from './components/PlaybackBar.jsx';
import CameraToolbar from './components/CameraToolbar.jsx';
import RoomScene from './scene/RoomScene.jsx';
import AreaView from './area/AreaView.jsx';
import { useSimulation } from './hooks/useSimulation.js';

const TOUR_CAPTIONS = [
  'High above the room',
  'Gliding in',
  'Dropping to the window',
  'Street level, outside the front wall',
  'Following along the wall',
  'Rising for a last wide view',
];

export default function App() {
  const sim = useSimulation();
  const [view, setView] = useState('room'); // 'room' | 'area'
  const [cameraMode, setCameraMode] = useState('isometric');
  const [isNight, setIsNight] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [tourOn, setTourOn] = useState(false);
  const [caption, setCaption] = useState('');
  const tour = useRef({ active: false, t: 0 });

  // Keep the tour caption and button state in step with the 3D camera.
  useEffect(() => {
    const id = setInterval(() => {
      const r = tour.current;
      setTourOn(r.active);
      setCaption(
        r.active
          ? TOUR_CAPTIONS[Math.min(TOUR_CAPTIONS.length - 1, Math.floor(r.t * TOUR_CAPTIONS.length))]
          : ''
      );
    }, 200);
    return () => clearInterval(id);
  }, []);

  const startTour = () => {
    tour.current = { active: true, t: 0 };
    setTourOn(true);
  };

  return (
    <section className="stage">
      {view === 'room' ? (
        <>
          <div className="canvas-wrap">
            <Canvas shadows camera={{ position: [8.1, 7, 8.05], fov: 40 }}>
              <RoomScene
                zone={sim.zone}
                cameraMode={cameraMode}
                lights={sim.stats.lights}
                isNight={isNight}
                tour={tour}
                tourOn={tourOn}
                replayKey={replayKey}
              />
            </Canvas>
          </div>
          <StatPanels stats={sim.stats} />
          <CameraToolbar mode={cameraMode} onChange={setCameraMode} />
          <div className="scene-controls">
            <button className={isNight ? 'active' : ''} onClick={() => setIsNight((n) => !n)}>
              {isNight ? 'Day' : 'Night'}
            </button>
            <button onClick={() => setReplayKey((k) => k + 1)}>Replay build</button>
            <button onClick={startTour} disabled={tourOn}>
              Tour
            </button>
          </div>
          {caption && <div className="tour-caption">{caption}</div>}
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
