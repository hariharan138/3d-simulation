import { fmtTime } from '../sim/time.js';

function Stat({ label, value, sub }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">
        {value}
        {sub && <small> {sub}</small>}
      </span>
    </div>
  );
}

export default function StatPanels({ stats: s }) {
  return (
    <>
      <div className="panel panel-main">
        <Stat label="Status" value={s.status} />
        <Stat label="Current activity" value={s.activity} />
        <Stat label="Lights" value={s.lights ? 'On' : 'Off'} />
        <Stat label="Trips out" value={s.trips} />
      </div>
      <div className="panel panel-counters">
        <Stat label="Sleep so far" value={s.sleepH.toFixed(1)} sub="h" />
        <Stat label="Desk time so far" value={s.deskH.toFixed(1)} sub="h" />
        <Stat label="Away so far" value={s.awayH.toFixed(1)} sub="h" />
        <Stat
          label="Next"
          value={s.nextLabel}
          sub={s.nextAt !== null ? fmtTime(s.nextAt) : ''}
        />
      </div>
    </>
  );
}
