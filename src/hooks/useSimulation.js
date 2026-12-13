import { useEffect, useMemo, useState } from 'react';
import { generateDay, deriveStats, DAY_START, DAY_END } from '../sim/day.js';

// Runs the cafe day. At 1x, one real second equals one minute of cafe time.
export function useSimulation(seed = 7) {
  const customers = useMemo(() => generateDay(seed), [seed]);
  const [minutes, setMinutes] = useState(415); // starts at 6:55 AM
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

  const stats = useMemo(() => deriveStats(customers, minutes), [customers, minutes]);
  const inside = useMemo(
    () => customers.filter((c) => c.arrive <= minutes && minutes < c.leave),
    [customers, minutes]
  );

  return { minutes, setMinutes, speed, setSpeed, playing, setPlaying, stats, inside, DAY_START };
}
