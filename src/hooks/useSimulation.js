import { useEffect, useMemo, useState } from 'react';
import { DAY_START, DAY_END } from '../sim/time.js';
import { deriveRoomStats, zoneAt } from '../sim/roomDay.js';

// Runs the day. At 1x, one real second equals one minute of room time.
export function useSimulation() {
  const [minutes, setMinutes] = useState(420); // starts at 7:00 AM
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      setMinutes((m) => Math.min(DAY_END, m + speed * 0.25));
    }, 250);
    return () => clearInterval(id);
  }, [playing, speed]);

  useEffect(() => {
    if (minutes >= DAY_END) setPlaying(false);
  }, [minutes]);

  const stats = useMemo(() => deriveRoomStats(minutes), [minutes]);
  const zone = useMemo(() => zoneAt(minutes).zone, [minutes]);

  return { minutes, setMinutes, speed, setSpeed, playing, setPlaying, stats, zone, DAY_START };
}
