# Room 3D Simulation

A simple 3D model of a room built with React, Vite and Three.js (via React Three Fiber).

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

## Build

```bash
npm run build
```

## Customise

- Room size and wall thickness: `src/Room.jsx` (`W`, `D`, `H`, `WALL_T`)
- Furniture: add or move `<Box>` elements in `src/Room.jsx`
- Lighting and camera: `src/App.jsx`
