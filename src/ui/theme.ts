export const colors = {
  bg: '#0B0B0C',
  card: '#151517',
  cardHigh: '#1D1D21',
  border: '#2A2A30',
  text: '#F5F5F7',
  muted: '#9A9AA3',
  faint: '#5E5E66',
  accent: '#FF5A1F',
  accentSoft: 'rgba(255,90,31,0.14)',
  green: '#30D158',
  greenSoft: 'rgba(48,209,88,0.14)',
  yellow: '#FFB020',
  yellowSoft: 'rgba(255,176,32,0.14)',
  red: '#FF453A',
  redSoft: 'rgba(255,69,58,0.14)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };

export const intensityColor = {
  easy: colors.green,
  moderate: colors.yellow,
  hard: colors.accent,
} as const;
