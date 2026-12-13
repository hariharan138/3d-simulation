import { PARKING } from '../sim/layout.js';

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
        <Stat label="Revenue today" value={`₹${s.revenue}`} />
        <Stat label="Total orders" value={s.orders} sub="today" />
        <Stat label="Customers inside" value={s.inside} />
        <Stat label="Pending orders" value={s.pending} />
        <Stat label="Tables occupied" value={s.tablesOccupied} sub={`/ ${s.tablesFree} free`} />
        <Stat label="Parking" value={`${s.parkingPct}%`} sub={`${s.parking}/${PARKING}`} />
        <Stat label="Stock alerts" value={s.lowStock} sub="low" />
        <Stat label="Staff on shift" value={s.staffOnShift} sub={`of ${s.staffTotal}`} />
      </div>
      <div className="panel panel-counters">
        <Stat label="Teas poured" value={s.teas} />
        <Stat label="Snacks sold" value={s.snacks} />
        <Stat label="Seated now" value={s.seated} />
        <Stat label="Entered today" value={s.entered} />
        <Stat label="Left today" value={s.left} />
      </div>
    </>
  );
}
