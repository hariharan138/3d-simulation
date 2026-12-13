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
- Zone positions (bed, desk, wardrobe, door): `ZONES` in `src/sim/roomDay.js`.
- The sample day: `SCHEDULE` in `src/sim/roomDay.js`.
- Wall transparency: `WALL_OPACITY` in `src/scene/RoomModel.jsx`.
