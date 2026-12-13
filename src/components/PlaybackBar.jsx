import { DAY_START, DAY_END, fmtTime } from '../sim/time.js';

const SPEEDS = [1, 2, 5, 10];

export default function PlaybackBar({ minutes, setMinutes, speed, setSpeed, playing, setPlaying }) {
  const pct = Math.round(((minutes - DAY_START) / (DAY_END - DAY_START)) * 100);

  return (
    <div className="playback">
      <div className="pb-controls">
        <button className="pb-main" onClick={() => setPlaying((p) => !p)}>
          {playing ? '❚❚ Pause' : '▶ Play'}
        </button>
        <button
          className="pb-icon"
          title="Restart the day"
          onClick={() => {
            setMinutes(DAY_START);
            setPlaying(true);
          }}
        >
          ↺
        </button>
      </div>

      <div className="speeds">
        {SPEEDS.map((s) => (
          <button key={s} className={s === speed ? 'active' : ''} onClick={() => setSpeed(s)}>
            {s}×
          </button>
        ))}
      </div>

      <div className="timeline">
        <div className="time-big">{fmtTime(minutes)}</div>
        <div className="day-meta">
          <span className="dot green" /> {playing ? 'Live' : 'Paused'}
          <span className="pct">{pct}% of the day</span>
        </div>
        <input
          type="range"
          min={DAY_START}
          max={DAY_END}
          value={minutes}
          onChange={(e) => setMinutes(Number(e.target.value))}
        />
        <div className="range-labels">
          <span>12:00 AM</span>
          <span>11:59 PM</span>
        </div>
      </div>
    </div>
  );
}
