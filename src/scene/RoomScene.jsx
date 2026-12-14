import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from '@react-three/drei';
import { ZONES } from '../sim/roomDay.js';
import RoomModel from './RoomModel.jsx';
import { BuildContext } from './BuildContext.js';

// Centre of the room footprint (4.15 x 4.1 m), and the camera views around it.
const CENTER = [2.07, 0.9, 2.05];
const VIEWS = {
  isometric: [CENTER[0] + 6, 7, CENTER[2] + 6],
  top: [CENTER[0], 10, CENTER[2] + 0.01],
  front: [CENTER[0], 2.5, CENTER[2] + 8],
};

// Camera path for the tour: high above, glide in, drop to the window,
// pass the front wall at street level, then rise for a last wide view.
const TOUR_POINTS = [
  [CENTER[0] + 7, 8, CENTER[2] + 7],
  [CENTER[0] + 2, 5, CENTER[2] + 3],
  [CENTER[0] + 2.5, 2.0, CENTER[2] + 5.5],
  [CENTER[0] + 3, 1.3, 7.0],
  [CENTER[0] - 1, 1.3, 7.4],
  [CENTER[0] - 3, 4.5, CENTER[2] + 8],
];
const TOUR_SECONDS = 20;
const BUILD_SECONDS = 6;

// Warm lights switched on at night (room centre, window, wardrobe side).
const WARM_POINTS = [
  [CENTER[0], 2.6, CENTER[2]],
  [3.4, 1.5, 3.8],
  [0.6, 1.6, 2.0],
];

const SKY_DAY = new THREE.Color('#dfeaf5');
const SKY_DUSK = new THREE.Color('#f2b6c6');
const SKY_NIGHT = new THREE.Color('#0b1433');

const tourCurve = new THREE.CatmullRomCurve3(TOUR_POINTS.map((p) => new THREE.Vector3(...p)));

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// Moves the camera to the chosen view, or along the tour path while the tour runs.
function CameraRig({ mode, tour }) {
  const { camera } = useThree();
  const goal = useRef(new THREE.Vector3(...VIEWS.isometric));
  const moving = useRef(true);

  useEffect(() => {
    goal.current.set(...VIEWS[mode]);
    moving.current = true;
  }, [mode]);

  useFrame((_, dt) => {
    const r = tour.current;
    if (r.active) {
      r.t = Math.min(1, r.t + dt / TOUR_SECONDS);
      camera.position.copy(tourCurve.getPointAt(easeInOut(r.t)));
      camera.lookAt(...CENTER);
      if (r.t >= 1) {
        r.active = false;
        goal.current.set(...VIEWS[mode]);
        moving.current = true;
      }
      return;
    }
    if (!moving.current) return;
    camera.position.lerp(goal.current, Math.min(1, dt * 3));
    camera.lookAt(...CENTER);
    if (camera.position.distanceTo(goal.current) < 0.05) moving.current = false;
  });

  return null;
}

// Sky and lights. Night fades the sky from day to dusk to night over 3 seconds.
// `lights` is the room's own Lights stat; it sets the daytime ambient level.
function Lighting({ isNight, lights }) {
  const { scene } = useThree();
  const ambient = useRef();
  const sun = useRef();
  const warm = useRef([]);
  const level = useRef(0);
  const sky = useMemo(() => new THREE.Color(), []);

  useFrame((_, dt) => {
    const target = isNight ? 1 : 0;
    const step = dt / 3;
    const diff = target - level.current;
    level.current = Math.abs(diff) <= step ? target : level.current + Math.sign(diff) * step;
    const n = level.current;

    if (n < 0.5) sky.copy(SKY_DAY).lerp(SKY_DUSK, n * 2);
    else sky.copy(SKY_DUSK).lerp(SKY_NIGHT, (n - 0.5) * 2);
    scene.background = sky;

    if (ambient.current) ambient.current.intensity = (lights ? 0.45 : 0.6) - 0.3 * n;
    if (sun.current) sun.current.intensity = 1 - n;
    warm.current.forEach((l) => {
      if (l) l.intensity = n * 3;
    });
  });

  return (
    <>
      <ambientLight ref={ambient} intensity={0.6} />
      <directionalLight ref={sun} position={[5, 8, 4]} intensity={1} castShadow shadow-mapSize={[2048, 2048]} />
      {WARM_POINTS.map((p, i) => (
        <pointLight
          key={i}
          ref={(el) => {
            warm.current[i] = el;
          }}
          position={p}
          color="#ffb85c"
          intensity={0}
          distance={7}
          decay={2}
        />
      ))}
    </>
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

export default function RoomScene({ zone, cameraMode, lights, isNight, tour, tourOn, replayKey }) {
  const build = useMemo(() => ({ t: 0 }), []);

  // Restart the build animation when Replay is pressed.
  useEffect(() => {
    build.t = 0;
  }, [replayKey, build]);

  useFrame((_, dt) => {
    build.t = Math.min(1, build.t + dt / BUILD_SECONDS);
  });

  return (
    <BuildContext.Provider value={build}>
      <CameraRig mode={cameraMode} tour={tour} />
      <OrbitControls
        target={CENTER}
        enabled={!tourOn}
        maxPolarAngle={Math.PI / 2.1}
        minDistance={2}
        maxDistance={25}
      />
      <Lighting isNight={isNight} lights={lights} />
      <RoomEnvironment />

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
    </BuildContext.Provider>
  );
}
