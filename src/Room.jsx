// Room dimensions in metres, estimated from the Scaniverse scan bounds
// (public/room.glb): 4.6 m wide (x), 4.8 m deep (z), 3.3 m high (y).
// Furniture positions are still placeholders; adjust them to your room.
const W = 4.6;
const D = 4.8;
const H = 3.3;
const WALL_T = 0.1;

function Box({ size, position, color, castShadow = true, receiveShadow = true }) {
  return (
    <mesh position={position} castShadow={castShadow} receiveShadow={receiveShadow}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

export default function Room() {
  return (
    <group>
      {/* Floor */}
      <Box size={[W, 0.05, D]} position={[0, -0.025, 0]} color="#c9a77c" />

      {/* Back wall (z = -D/2) */}
      <Box size={[W, H, WALL_T]} position={[0, H / 2, -D / 2]} color="#ffffff" />
      {/* Left wall (x = -W/2) */}
      <Box size={[WALL_T, H, D]} position={[-W / 2, H / 2, 0]} color="#ffffff" />
      {/* Right wall (x = W/2) with a door-sized gap is not modelled; full wall for now */}
      <Box size={[WALL_T, H, D]} position={[W / 2, H / 2, 0]} color="#ffffff" />

      {/* Window on back wall */}
      <mesh position={[0.8, 1.5, -D / 2 + 0.06]}>
        <boxGeometry args={[1.2, 1.1, 0.02]} />
        <meshStandardMaterial color="#9ed3ff" transparent opacity={0.5} />
      </mesh>

      {/* Bed */}
      <Box size={[1.4, 0.4, 2]} position={[-1.1, 0.2, 0.2]} color="#7a9cc6" />
      <Box size={[1.4, 0.15, 2]} position={[-1.1, 0.5, 0.2]} color="#f0f0f0" />
      <Box size={[1.4, 0.1, 0.4]} position={[-1.1, 0.7, -0.8]} color="#e8e0d0" />

      {/* Desk */}
      <Box size={[1.2, 0.04, 0.6]} position={[1.3, 0.75, -1.0]} color="#8b5e3c" />
      <Box size={[0.05, 0.75, 0.05]} position={[0.8, 0.375, -1.3]} color="#5a3c28" />
      <Box size={[0.05, 0.75, 0.05]} position={[1.8, 0.375, -1.3]} color="#5a3c28" />
      <Box size={[0.05, 0.75, 0.05]} position={[0.8, 0.375, -0.7]} color="#5a3c28" />
      <Box size={[0.05, 0.75, 0.05]} position={[1.8, 0.375, -0.7]} color="#5a3c28" />

      {/* Chair */}
      <Box size={[0.45, 0.05, 0.45]} position={[1.3, 0.45, -0.35]} color="#333333" />
      <Box size={[0.45, 0.5, 0.05]} position={[1.3, 0.75, -0.12]} color="#333333" />

      {/* Wardrobe */}
      <Box size={[0.6, 2.0, 1.2]} position={[1.7, 1.0, 1.2]} color="#b08968" />
    </group>
  );
}
