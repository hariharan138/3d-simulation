# Room Digital Twin

A digital twin of your room, built from a measured layout (`src/data/room.json`). An occupant walks between the bed, desk, wardrobe and door through a simulated day, and the stats and playback update with the time.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Customise

- Room, walls, openings and furniture: `src/data/room.json` (metres; origin at the back-left floor corner, X right, Y up, Z toward the window wall). The room is drawn from this file in `src/scene/RoomModel.jsx`.
- Furniture models (wardrobe, counter, table, chairs, mattress, door, window, closet and the rest): `src/scene/Furniture.jsx`. Change an object's `center` in `room.json` and its model moves with it. An id with no model is drawn as a plain box.
- Floor tiles, granite, marble, curtain and other textures: `src/scene/textures.js`.
- Washroom: `washroom` in `room.json`, behind the right wall (X = 4.15). Its door is `washroom_door` (the brown door); the main entrance is `door` on the notch wall, with clothes on its hooks. The washroom's size isn't in the scan, so set `along_z` and `depth` to your real size. Contents (toilet, basin with mirror, shower, bucket, ventilator) are in `src/scene/Washroom.jsx`. The door closes and the light comes on while the occupant is in the washroom (zone `washroom` in `src/sim/roomDay.js`).
- Appliances by the right wall: `washing_machine`, `air_fryer` and `fridge` in `room.json`, modelled in `src/scene/Furniture.jsx`.
- Ceiling fan and tube light: `fixtures` in `room.json` (both marked `estimated`, since the scan missed the ceiling; move them to where yours are). The fan spins while the room is occupied and the tube light follows the Lights stat.

## Add real models and photo textures

1. **3D models:** put `.glb` files in `public/models/` (free sources: Poly Haven, Kenney Furniture Kit, Quaternius, or downloadable CC models on Sketchfab). In `src/scene/assets.js`, map an object id to the file:
   ```js
   export const MODELS = {
     wardrobe: { url: '/models/wardrobe.glb' },
     table_chair: { url: '/models/chair.glb', rotY: Math.PI },
   };
   ```
   The model is scaled to fill that object's box in `room.json`. Use `rotY` if it faces the wrong way.
2. **Photos of your own things:** take straight-on photos (floor tile, bedsheet, curtain, counter top, door), crop them square, keep them under 1024 px, and put them in `public/textures/`. In `src/scene/assets.js`:
   ```js
   export const PHOTO_TEXTURES = {
     floor: { url: '/textures/floor.jpg', repeat: [1 / 0.6, 1 / 0.6] },
     curtain: { url: '/textures/curtain.jpg', repeat: [1, 1] },
   };
   ```
   Surfaces: `floor`, `counter_top`, `backsplash`, `curtain`, `quilt`, `cushion`, `door_mat`, `door`.
- Zone positions (bed, desk, wardrobe, door): `ZONES` in `src/sim/roomDay.js`.
- The sample day: `SCHEDULE` in `src/sim/roomDay.js`.
- Wall transparency: `WALL_OPACITY` in `src/scene/RoomModel.jsx`.
