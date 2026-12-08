// The Tierbridge mark: a building at night, its lit gold windows the flats that have paid.
// The same drawing is used for the app icons (mobile/scripts/make-icons.js).
const WINDOWS: [number, number, boolean][] = [[11.5, 8.5, true], [15.5, 8.5, true], [11.5, 12, true], [15.5, 12, false], [11.5, 15.5, false], [15.5, 15.5, true]];

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <rect x="1" y="1" width="28" height="28" rx="8" fill="#176475" />
      <rect x="9.5" y="6" width="11" height="19" rx="2" fill="#0E4552" />
      {WINDOWS.map(([x, y, lit]) => <rect key={`${x}-${y}`} x={x} y={y} width="3" height="2.6" rx="0.6" fill={lit ? '#F2C14E' : 'rgba(255,255,255,0.14)'} />)}
      <rect x="13.5" y="20.5" width="3" height="4.5" rx="0.8" fill="rgba(0,0,0,0.28)" />
    </svg>
  );
}
