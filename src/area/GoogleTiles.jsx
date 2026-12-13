import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { TilesRenderer, TilesPlugin, TilesAttributionOverlay } from '3d-tiles-renderer/r3f';
import {
  GoogleCloudAuthPlugin,
  ReorientationPlugin,
  GLTFExtensionsPlugin,
  TileCompressionPlugin,
  UnloadTilesPlugin,
} from '3d-tiles-renderer/plugins';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

// Google Photorealistic 3D Tiles around the site centre (needs a Google Maps API key with the
// Map Tiles API enabled). The tiles come in with X = west and Z = north; the map layer uses
// X = east and Z = south, so they are turned 180°. They are then lowered so the ground under
// the centre sits at height 0, matching the map layer and your building.
export default function GoogleTiles({ apiKey, center, onError }) {
  const tilesRef = useRef();
  const [groundY, setGroundY] = useState(null);
  const checks = useRef({ frame: 0, stable: 0, last: null });

  const draco = useMemo(() => {
    const d = new DRACOLoader();
    d.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    return d;
  }, []);

  const ray = useMemo(() => new THREE.Raycaster(new THREE.Vector3(0, 6000, 0), new THREE.Vector3(0, -1, 0), 0, 12000), []);

  // Find the ground under the centre once tiles arrive, and refine it as sharper tiles load.
  useFrame(() => {
    const c = checks.current;
    const tiles = tilesRef.current;
    if (!tiles || c.stable > 4 || ++c.frame % 30) return;
    const hit = ray.intersectObject(tiles.group, true)[0];
    if (!hit) return;
    const offset = groundY ?? 0;
    const ground = hit.point.y - offset;
    if (c.last !== null && Math.abs(ground - c.last) < 0.3) c.stable++;
    else c.stable = 0;
    c.last = ground;
    setGroundY(-ground);
  });

  const lat = (center.lat * Math.PI) / 180;
  const lon = (center.lng * Math.PI) / 180;

  return (
    <group rotation={[0, Math.PI, 0]} position={[0, groundY ?? 0, 0]}>
      <TilesRenderer
        ref={tilesRef}
        key={`${apiKey}|${center.lat}|${center.lng}`}
        errorTarget={12}
        onLoadError={(e) => onError?.(e?.error?.message || 'Google 3D tiles failed to load')}
      >
        <TilesPlugin plugin={GoogleCloudAuthPlugin} args={{ apiToken: apiKey, autoRefreshToken: true }} />
        <TilesPlugin plugin={ReorientationPlugin} args={{ lat, lon, height: 0 }} />
        <TilesPlugin plugin={GLTFExtensionsPlugin} args={{ dracoLoader: draco }} />
        <TilesPlugin plugin={TileCompressionPlugin} />
        <TilesPlugin plugin={UnloadTilesPlugin} />
        <TilesAttributionOverlay style={{ left: 16, right: 'auto', bottom: 64, fontSize: 11 }} />
      </TilesRenderer>
    </group>
  );
}
