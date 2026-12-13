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

## Building and area view

Switch to **Building and area** (bottom-left). It loads the real buildings, roads, parks and trees around your building from OpenStreetMap, in 3D, and puts your room inside your building.

1. In Google Maps, long-press your building and copy the coordinates. Paste them in the panel and press **Go**.
2. Click your building on the map. It becomes see-through, with a slab per floor and your floor highlighted. If it isn't on OpenStreetMap, press **My building isn't on the map** to place a 12 × 18 m footprint at those coordinates.
3. Set **Floors** and **My floor** (ground = 0; 6 floors means floor 5 is the top). The room lines up with your building's walls by itself; use the arrows and ⟳ to move and turn it to where it really is. **Go to my room** zooms in from above; **Straight view** looks level and head-on at the room from outside, with the other buildings hidden.

Your location and building are saved in your browser only, not in the repo. **Copy settings** gives you the JSON for `src/data/site.json` if you want it in the code (the repo is public, so only do that if you're fine with the location being public). Where OpenStreetMap has few buildings, empty lots along each street are filled with typical houses; where the area is fully mapped (more than 120 buildings), only the real footprints are used. You can switch this with **Fill in houses missing from the map**. Buildings without height data get floors estimated from their footprint size (small plots G+1/G+2, larger footprints apartment blocks). The realistic style adds a water tank and staircase room on flat roofs and trees along the streets. The public map servers are often busy; the app retries each one and moves to the next, showing which it's on. If no map server can be reached, sample streets are shown and the panel says so. Map data © OpenStreetMap contributors.

### Street detail and your own scan

In the **Realistic** style the streets get electric poles with wires (street lights on every other pole, lit at night), compound walls with gates around houses that stand apart, a signboard and rolling shutter on buildings that have a shop, and parked two-wheelers, autos and cars. All of it is generated from the open map data. Pick a place and press **Street-level view** to stand on the street in front of it.

Google's imagery can't be copied into the model (their terms don't allow it). For the real look, scan your building's front or your street with Scaniverse, export a `.glb`, and load it under **Your own 3D scan**; it appears at your building and can be moved, turned, raised and resized. To keep it, put the file in `public/scans/` and set `"scanUrl": "/scans/street.glb"` in `src/data/site.json`.

### Map style

**Map** view has two styles: **Clean map** (the default; a familiar street-map look with light grey land, white streets, yellow main roads, plain grey 3D buildings, teardrop place markers with icons, and a blue walking route) and **Realistic** (painted houses with windows, roof water tanks, trees and shadows).

### Shops, places and walking routes

The area view shows shops, food, health, schools, banks and ATMs, temples and bus stops as coloured pins (from OpenStreetMap; plus Google's if you add a key). Tap a category to hide or show it, and turn on place or street names. Click a pin or a place in the list to draw the walking route along real streets from your building, with distance and time.

### Real Google 3D (optional)

**Google 3D** streams Google's photorealistic 3D model of the area (real shops, houses, trees) in place of the drawn buildings. It needs your own Google Maps API key:

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and turn on billing (the Map Tiles API has a monthly free allowance).
2. Enable **Map Tiles API** (for Google 3D) and **Places API (New)** (for Google's shops and places).
3. Create an API key under *APIs & Services → Credentials*, and restrict it to those two APIs and to your site's address (e.g. `http://localhost:5173/*`).
4. In the area view, paste it under **Google key** and press **Save**.

The key is kept in your browser only; it is never written to the code or included in **Copy settings**. Pick your building in **Map** view first; in **Google 3D** it shows as an orange outline. If Google has no 3D coverage for the street, you'll see a lower-detail model.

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
