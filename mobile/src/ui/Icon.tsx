import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C } from './theme';

// A small hand-drawn icon set (24px grid, 2px strokes) so the app needs no icon font.
const P: Record<string, string> = {
  home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z',
  pay: 'M7 5h10M7 9h10M7 5c4.5 0 6 2 6 4s-1.5 4-6 4l7 6',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
  more: 'M5 6h14M5 12h14M5 18h14',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  chat: 'M4 5h16v11H9l-5 4z',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18.5 14.5A6.5 6.5 0 0 1 21.5 20',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6L6 18',
  chevron: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20',
  logout: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  alert: 'M12 4 2.5 20h19zM12 10v4M12 17h.01',
  copy: 'M9 9h11v11H9zM5 15V4h11',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  plus: 'M12 5v14M5 12h14',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  whatsapp: 'M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9c0 3 3 6 6 6l1.2-1.4-2-1-1 .8c-1-.4-2.2-1.6-2.6-2.6l.8-1-1-2z',
  lock: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z',
  statement: 'M5 20V10M10 20V4M15 20v-7M20 20v-4M3 20h18',
  wallet: 'M4 7h15v13H4zM4 7l11-3v3M15 13.5h.01',
  pin: 'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z',
};

export type IconName = keyof typeof P | 'logo';

export function Icon({ name, size = 22, color = C.ink, stroke = 2 }: { name: IconName; size?: number; color?: string; stroke?: number }) {
  if (name === 'logo') return <Logo size={size} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={P[name]} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// The Tierbridge mark: a building at night, its lit gold windows the flats that have paid.
const WINDOWS: [number, number, boolean][] = [[11.5, 8.5, true], [15.5, 8.5, true], [11.5, 12, true], [15.5, 12, false], [11.5, 15.5, false], [15.5, 15.5, true]];
export function Logo({ size = 30, bg = C.brand, body = C.brandDeep }: { size?: number; bg?: string; body?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30">
      <Rect x={1} y={1} width={28} height={28} rx={8} fill={bg} />
      <Rect x={9.5} y={6} width={11} height={19} rx={2} fill={body} />
      {WINDOWS.map(([x, y, lit]) => <Rect key={`${x}-${y}`} x={x} y={y} width={3} height={2.6} rx={0.6} fill={lit ? C.lit : 'rgba(255,255,255,0.16)'} />)}
      <Rect x={13.5} y={20.5} width={3} height={4.5} rx={0.8} fill="rgba(0,0,0,0.28)" />
    </Svg>
  );
}

export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return <Svg width={size} height={size}><Circle cx={size / 2} cy={size / 2} r={size / 2} fill={color} /></Svg>;
}
