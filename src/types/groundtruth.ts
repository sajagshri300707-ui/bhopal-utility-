export type UtilityLayer =
  | 'water'
  | 'sewage'
  | 'electricity'
  | 'gas'
  | 'telecom';

export type TruthViewMode = 'ground_truth' | 'recorded_map';

export interface UndergroundSegment {
  id: string;
  utility: UtilityLayer;
  uNode: number;
  vNode: number;
  isTrunk: boolean;
  isAbandoned: boolean;
  wardNumber: number;
  eraIndex: number; // 0: Old Bhopal pre-1975, 1: 1975-90s Colonies, 2: Post-2000
  eraLabel: string;
  installYear: number;
  diameterMm: number;
  material: string;
  riskScore: number; // 0..97
  meanDepthM: number; // negative metres (-0.6 to -8.0)
  pts3D: number[]; // flat [lon, lat, depthM, ...]
  hasRecordedDrift: boolean;
  streetName: string;
  lengthM: number;
}

export interface VerticalRiser {
  lon: number;
  lat: number;
  zBottomM: number;
  zTopM: number;
  utility: UtilityLayer;
  kind: 'manhole' | 'valve' | 'junction';
}

export interface FacilityHub {
  id: string;
  name: string;
  kind: 'water_tower' | 'stp' | 'substation' | 'civic';
  lon: number;
  lat: number;
}

export interface WardSummary {
  wardNumber: number;
  name: string;
  zone: string;
  center: [number, number];
  segmentCount: number;
  avgRisk: number;
}

export interface GraphTwinMeta {
  seed: number;
  materials: string[];
  eraLabels: string[];
  utilities: UtilityLayer[];
  totalSegments: number;
  totalRisers: number;
  minSegmentLenM: number;
  connectedComponents: Record<UtilityLayer, number>;
  wardsCovered: number;
  wards: WardSummary[];
  countsByUtility: Record<UtilityLayer, number>;
  syntheticCaveat: string;
}
