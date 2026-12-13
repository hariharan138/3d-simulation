# Room Digital Twin

A digital twin of your room. The room is your Scaniverse scan (`public/room.glb`), with a simulated day on top: an occupant moves between the bed, desk, wardrobe and door, and the stats update with the time.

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

- Zone positions (bed, desk, wardrobe, door): `src/sim/roomDay.js` (`ZONES`). Positions are in metres in the scan's coordinates.
- The sample day: `SCHEDULE` in `src/sim/roomDay.js`.
- Replace the room model: swap `public/room.glb` for a new GLB with the same name.
