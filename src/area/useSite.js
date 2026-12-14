import { useEffect, useState } from 'react';
import defaults from '../data/site.json';

// Site settings (location, chosen building, floors, room placement).
// Starts from src/data/site.json; your changes are kept in this browser only (localStorage).
const KEY = 'site-settings';

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) return { ...defaults, ...saved, room: { ...defaults.room, ...(saved.room || {}) } };
  } catch {
    /* storage unavailable */
  }
  return defaults;
}

export function useSite() {
  const [site, setSite] = useState(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(site));
    } catch {
      /* storage unavailable */
    }
  }, [site]);
  const update = (patch) => setSite((s) => ({ ...s, ...patch }));
  const reset = () => setSite(defaults);
  return { site, update, reset };
}
