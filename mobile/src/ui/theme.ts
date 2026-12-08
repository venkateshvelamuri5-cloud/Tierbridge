// Tierbridge's look on the phone: the website's teal and its "lit window" gold,
// on calm off-white surfaces. One typeface, Plus Jakarta Sans, in four weights.
export const C = {
  bg: '#F1F4F6',
  surface: '#FFFFFF',
  ink: '#102330',
  ink2: '#44566A',
  ink3: '#6B7C8D',
  line: '#E1E7EC',
  brand: '#176475',
  brandDeep: '#0E4552',
  brandSoft: '#E2EFF1',
  lit: '#F2C14E',
  litInk: '#3A2E05',
  dark: '#2B3D4C',
  good: '#23704A', goodSoft: '#DDF1E5',
  warn: '#8A5A0C', warnSoft: '#FBEFD0',
  bad: '#A32424', badSoft: '#FBE3E3',
  info: '#1E4E8C', infoSoft: '#E1EAF8',
};

export const F = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  heavy: 'PlusJakartaSans_800ExtraBold',
};

export const R = { sm: 10, md: 14, lg: 20, pill: 999 };

export const T = {
  hero: { fontFamily: F.heavy, fontSize: 30, lineHeight: 36, color: C.ink, letterSpacing: -0.6 },
  title: { fontFamily: F.bold, fontSize: 24, lineHeight: 30, color: C.ink, letterSpacing: -0.4 },
  h2: { fontFamily: F.bold, fontSize: 18, lineHeight: 24, color: C.ink, letterSpacing: -0.2 },
  h3: { fontFamily: F.semibold, fontSize: 16, lineHeight: 22, color: C.ink },
  body: { fontFamily: F.regular, fontSize: 15, lineHeight: 22, color: C.ink },
  bodyStrong: { fontFamily: F.semibold, fontSize: 15, lineHeight: 22, color: C.ink },
  small: { fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: C.ink2 },
  smallStrong: { fontFamily: F.semibold, fontSize: 13, lineHeight: 18, color: C.ink2 },
  label: { fontFamily: F.semibold, fontSize: 14, lineHeight: 20, color: C.ink },
  num: { fontFamily: F.bold, fontVariant: ['tabular-nums' as const] },
} as const;
