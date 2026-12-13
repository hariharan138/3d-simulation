// Times are minutes from midnight (0 = 12:00 AM, 1440 = end of day).
export const DAY_START = 0;
export const DAY_END = 1440;

export function fmtTime(min) {
  const h = Math.floor(min / 60) % 24;
  const m = Math.floor(min % 60);
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
