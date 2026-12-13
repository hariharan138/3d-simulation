import { useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF, useTexture } from '@react-three/drei';

// Loads a .glb and scales/moves it to fill the object's box from room.json.
export default function FitModel({ url, o, rotY = 0 }) {
  const { scene } = useGLTF(url);
  const model = useMemo(() => {
    const m = scene.clone(true);
    m.rotation.y = rotY;
    m.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    m.scale.set(o.size[0] / (size.x || 1), o.size[1] / (size.y || 1), o.size[2] / (size.z || 1));
    m.updateMatrixWorld(true);
    const c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
    m.position.set(o.center[0] - c.x, o.center[1] - c.y, o.center[2] - c.z);
    m.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    return m;
  }, [scene, o, rotY]);
  return <primitive object={model} />;
}

// A material whose colour map is a photo from public/textures/.
export function PhotoMaterial({ url, repeat = [1, 1], roughness = 0.85, ...rest }) {
  const src = useTexture(url);
  const map = useMemo(() => {
    const t = src.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }, [src, repeat]);
  return <meshStandardMaterial map={map} roughness={roughness} {...rest} />;
}
