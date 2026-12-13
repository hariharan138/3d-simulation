const MODES = [
  ['isometric', 'Isometric'],
  ['top', 'Top'],
  ['front', 'Front'],
];

export default function CameraToolbar({ mode, onChange }) {
  return (
    <div className="camera-toolbar">
      {MODES.map(([key, label]) => (
        <button key={key} className={key === mode ? 'active' : ''} onClick={() => onChange(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}
