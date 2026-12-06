// Design tokens: the "Budh Peacock" teal brand (chosen Dec 2026), shared with
// the web app's globals.css so both products look like one brand.
// Every text/status pairing passes WCAG AA (4.5:1) in light and dark: farmers
// read this outdoors in sunlight. Keep the brand teal apart from the status
// colours. Success is a yellow-leaning leaf green so a "Paid" badge never
// looks like a button.

export const palette = {
  light: {
    primary: '#0B6B66',
    onPrimary: '#FFFFFF',
    primarySoft: '#D6EFEC',
    background: '#F5FAF9',
    card: '#FFFFFF',
    text: '#0F1F1D',
    textMuted: '#4C5F5C',
    border: '#D0DEDB',
    success: '#3A7414',
    successSoft: '#E4F2D7',
    warning: '#9A5800',
    warningSoft: '#FCEFD2',
    danger: '#BF1D1D',
    dangerSoft: '#FCE4E2',
    overlay: 'rgba(15, 31, 29, 0.45)',
  },
  dark: {
    primary: '#3CC4B8',
    onPrimary: '#052220',
    primarySoft: '#0F3431',
    background: '#0D1514',
    card: '#151F1E',
    text: '#EEF5F4',
    textMuted: '#9DB1AE',
    border: '#2A3937',
    success: '#86CC57',
    successSoft: '#1E3315',
    warning: '#F2B33F',
    warningSoft: '#3A2B0E',
    danger: '#FF8178',
    dangerSoft: '#3F1816',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = { [K in keyof (typeof palette)['light']]: string };

/** 4 dp grid. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
  fab: 28,
} as const;

/** Minimum touch target for gloved / wet hands. */
export const touch = {
  min: 56,
  compact: 44,
} as const;

export const type = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
} as const;

export type TypeVariant = keyof typeof type;
