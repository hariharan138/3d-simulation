import * as THREE from 'three';

// Small procedural textures drawn on a canvas, created once and reused.
const cache = {};

function canvasTex(key, w, h, draw, repeat = [1, 1]) {
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache[key] = t;
  return t;
}

// Floor tiles, 0.6 m. The floor shape's UVs are in metres, so repeat = 1 / tile size.
export const tiles = () =>
  canvasTex('tiles', 256, 256, (g, w, h) => {
    g.fillStyle = '#d9ccb4';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(${(120 + Math.random() * 60) | 0},100,80,.08)`;
      g.fillRect(Math.random() * w, Math.random() * h, 6, 6);
    }
    g.strokeStyle = '#a99b84';
    g.lineWidth = 3;
    g.strokeRect(0, 0, w, h);
  }, [1 / 0.6, 1 / 0.6]);

export const marble = () =>
  canvasTex('marble', 256, 256, (g, w, h) => {
    g.fillStyle = '#ece9e4';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,90,100,.35)';
    for (let i = 0; i < 14; i++) {
      g.lineWidth = Math.random() * 1.5 + 0.3;
      g.beginPath();
      let x = Math.random() * w;
      let y = 0;
      g.moveTo(x, y);
      while (y < h) {
        x += (Math.random() - 0.5) * 30;
        y += 20;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }, [3, 1]);

export const granite = () =>
  canvasTex('granite', 128, 128, (g, w, h) => {
    g.fillStyle = '#2e2c2a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = (60 + Math.random() * 120) | 0;
      g.fillStyle = `rgb(${v},${v - 8},${v - 14})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, [2, 6]);

export const check = () =>
  canvasTex('check', 64, 64, (g, w, h) => {
    g.fillStyle = '#f6d5da';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(214,40,80,.55)';
    for (let i = 0; i < 4; i++) {
      g.fillRect(i * 16, 0, 8, h);
      g.fillRect(0, i * 16, w, 8);
    }
  }, [3, 3]);

export const stripes = () =>
  canvasTex('stripes', 64, 64, (g, w) => {
    ['#c8452f', '#e9c46a', '#3d7ea6', '#f1e3c8', '#6a994e', '#e07a5f', '#264653', '#f4a261'].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(0, i * 8, w, 8);
    });
  }, [1, 2]);

export const curtain = () =>
  canvasTex('curtain', 128, 128, (g, w, h) => {
    g.fillStyle = '#f3ead8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#8a5a3c';
    for (let y = 8; y < h; y += 22)
      for (let x = ((y / 22) % 2) * 11 + 6; x < w; x += 22) {
        g.beginPath();
        g.arc(x, y, 3.5, 0, 7);
        g.fill();
      }
  }, [2, 3]);

export const quilt = () =>
  canvasTex('quilt', 128, 128, (g, w, h) => {
    g.fillStyle = '#35a29b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2d33c';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 12, 0, 7);
      g.fill();
    }
  });

// Small grey anti-skid tiles for the washroom floor (0.3 m tiles).
export const bathFloor = () =>
  canvasTex('bathFloor', 128, 128, (g, w, h) => {
    g.fillStyle = '#9aa0a3';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(40,40,45,${Math.random() * 0.12})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    g.strokeStyle = '#6f7477';
    g.lineWidth = 3;
    g.strokeRect(0, 0, w, h);
  }, [1, 1]);

// Glossy white wall tiles with a thin blue band, 0.3 m.
export const bathWall = () =>
  canvasTex('bathWall', 128, 128, (g, w, h) => {
    g.fillStyle = '#f4f6f7';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(80,130,170,.15)';
    g.fillRect(0, h * 0.45, w, h * 0.1);
    g.strokeStyle = '#c9d0d4';
    g.lineWidth = 3;
    g.strokeRect(0, 0, w, h);
  }, [1, 1]);
