import type { UtilityLayer } from '@/types/groundtruth';

export interface UtilitySpec {
  id: Extract<UtilityLayer, 'water' | 'sewage' | 'electricity' | 'gas' | 'telecom'>;
  keyHint: '1' | '2' | '3' | '4' | '5';
  label: string;
  hex: string;
  hoverHex: string;
  rgb: [number, number, number];
  dashArray: number[] | null;
  svgDash: string;
  strokeWidthPx: number;
  depthM: number;
  depthBand: [number, number]; // [shallowest (closer to 0), deepest] in negative metres
}

// Strict engineering palette: Water blue, Sewer brown-olive, Power amber, Gas red-orange, Telecom teal
export const CORE_UTILITIES: UtilitySpec[] = [
  {
    id: 'telecom',
    keyHint: '5',
    label: 'Telecom',
    hex: '#14B8A6',
    hoverHex: '#5EEAD4',
    rgb: [20, 184, 166],
    dashArray: [2, 4],
    svgDash: '2,3',
    strokeWidthPx: 4.5,
    depthM: -0.8,
    depthBand: [-0.6, -1.0],
  },
  {
    id: 'electricity',
    keyHint: '3',
    label: 'Power',
    hex: '#D97706',
    hoverHex: '#FCD34D',
    rgb: [217, 119, 6],
    dashArray: [14, 3],
    svgDash: '10,2',
    strokeWidthPx: 5.5,
    depthM: -1.1,
    depthBand: [-0.8, -1.4],
  },
  {
    id: 'gas',
    keyHint: '4',
    label: 'Gas',
    hex: '#EA580C',
    hoverHex: '#FDBA74',
    rgb: [234, 88, 12],
    dashArray: [10, 3, 2, 3],
    svgDash: '8,2,2,2',
    strokeWidthPx: 5.5,
    depthM: -1.3,
    depthBand: [-1.0, -1.6],
  },
  {
    id: 'water',
    keyHint: '1',
    label: 'Water',
    hex: '#3B82F6',
    hoverHex: '#93C5FD',
    rgb: [59, 130, 246],
    dashArray: null,
    svgDash: '',
    strokeWidthPx: 6.5,
    depthM: -2.0,
    depthBand: [-1.5, -4.0],
  },
  {
    id: 'sewage',
    keyHint: '2',
    label: 'Sewer',
    hex: '#A39857',
    hoverHex: '#E7DC8D',
    rgb: [163, 152, 87],
    dashArray: [8, 4],
    svgDash: '6,3',
    strokeWidthPx: 7.5,
    depthM: -4.5,
    depthBand: [-2.0, -8.0],
  },
];

export const UTILITY_BY_ID: Record<UtilityLayer, { label: string; hex: string; rgb: [number, number, number] }> = {
  water: { label: 'Water', hex: '#3B82F6', rgb: [59, 130, 246] },
  sewage: { label: 'Sewer', hex: '#A39857', rgb: [163, 152, 87] },
  electricity: { label: 'Power', hex: '#D97706', rgb: [217, 119, 6] },
  gas: { label: 'Gas', hex: '#EA580C', rgb: [234, 88, 12] },
  telecom: { label: 'Telecom', hex: '#14B8A6', rgb: [20, 184, 166] },
};

// Single sequential risk ramp: pale yellow -> deep red (never rainbow)
export const RISK_SEQUENTIAL_RAMP: [number, number, number][] = [
  [254, 240, 138], // #FEF08A pale yellow
  [253, 224, 71],  // #FDE047
  [251, 146, 60],  // #FB923C
  [220, 38, 38],   // #DC2626
  [153, 27, 27],   // #991B1B deep red
];

export function riskScoreToHex(score: number): string {
  if (score >= 78) return '#991B1B';
  if (score >= 62) return '#DC2626';
  if (score >= 46) return '#EA580C';
  if (score >= 30) return '#CA8A04';
  return '#EAB308';
}

export function riskScoreToRgb(score: number): [number, number, number] {
  if (score >= 78) return [153, 27, 27];
  if (score >= 62) return [220, 38, 38];
  if (score >= 46) return [234, 88, 12];
  if (score >= 30) return [202, 138, 4];
  return [234, 179, 8];
}
