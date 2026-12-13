// Optional real assets. Leave a map empty and the built-in models and textures are used.
//
// 3D models: put .glb files in public/models/ and map an object id from room.json to the file.
// Each model is scaled and moved to fill that object's box (center + size) in room.json.
// rotY turns the model first (radians) if it faces the wrong way.
//
// Example:
//   wardrobe: { url: '/models/wardrobe.glb' },
//   table_chair: { url: '/models/chair.glb', rotY: Math.PI },
export const MODELS = {};

// Photo textures: put .jpg/.png files in public/textures/ and map a surface name to the file.
// Surface names: floor, counter_top, backsplash, curtain, quilt, cushion, door_mat, door.
// repeat is how many times the photo tiles across the surface.
//
// Example:
//   floor: { url: '/textures/floor.jpg', repeat: [1 / 0.6, 1 / 0.6] },
//   curtain: { url: '/textures/curtain.jpg', repeat: [1, 1] },
export const PHOTO_TEXTURES = {};
