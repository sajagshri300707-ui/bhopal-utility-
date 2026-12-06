export type StreetUtilityType = 'water' | 'electric' | 'data' | 'gas' | 'sewer';

export type MarkerKind = 'crossing' | 'manhole' | 'junction' | 'valve' | 'bend';

export type AssetStatus = 'active' | 'planned' | 'abandoned';

export type CorridorStyle =
  | 'arterial_boulevard'
  | 'old_city_lane'
  | 'junction_cross'
  | 'trunk_corridor'
  | 'slope_outfall'
  | 'residential_street';

export interface CorridorArchitecture {
  corridorStyle: CorridorStyle;
  corridorLabel: string;
  roadWidthM: number;
  sidewalkWidthM: number;
  hasMedian: boolean;
  hasSidewalks: boolean;
  hasStreetlight: boolean;
  hasCrossStreetCut: boolean;
  crossStreetAngleDeg: number;
  gradePct: number;
  headingDeg: number;
  strataDipDeg: number;
  soilColorHex: string;
  bedrockName: string;
}

export interface CrossSectionPipeSpec {
  id: string;
  utility: StreetUtilityType;
  label: string;
  material: 'PVC' | 'HDPE' | 'Ductile Iron' | 'Concrete' | 'Steel' | 'ACSR' | 'ADSS Fiber';
  diameterMm: number;
  /** Signed vertical elevation relative to road surface (0.0 m): +ve overhead on poles, -ve buried below street */
  depthM: number;
  lateralOffsetM: number; // horizontal Z offset from street centerline in metres (e.g. -2.4 to +2.4)
  installYear: number;
  owner: string;
  status: AssetStatus;
  rating: string; // pressure or voltage or fiber capacity
  note?: string;
  skewAngleDeg?: number;
  bendAngleDeg?: number;
  hasTeeJunction?: boolean;
  hasValveAssembly?: boolean;
  hasDuctBank?: boolean;
  hasSpliceClosure?: boolean;
  hasTransformer?: boolean;
  hasCathodicPost?: boolean;
}

export interface ClearanceCheck {
  id: string;
  pairLabel: string;
  utilityA: StreetUtilityType;
  utilityB: StreetUtilityType;
  actualM: number;
  requiredMinM: number;
  passed: boolean;
  note: string;
}

export interface AttachedDocument {
  id: string;
  title: string;
  kind: 'photo' | 'gpr' | 'cad' | 'permit';
  date: string;
  code: string;
}

export interface ManholeDetail {
  label: string;
  chamberDiameterMm: number;
  coverElevationM: number;
  invertDepthM: number;
  rungSpacingMm: number;
  condition: string;
}

export interface InspectionPoint {
  id: string; // e.g. 'P-01'
  name: string;
  streetName: string;
  chainage: string; // e.g. '0+060'
  coordinates: string;
  kind: MarkerKind;
  utilitiesPresent: StreetUtilityType[];
  primaryUtility: StreetUtilityType;
  scenePosition: [number, number, number]; // [x along street -14..14, y signed elevation/depth, z across road -5..5]
  summaryDepthM: number; // signed primary elevation/depth (+ overhead, - buried)
  soilType: string;
  groundwaterLevelM: number;
  bedrockDepthM: number;
  strata: {
    asphaltEndM: number;
    baseCourseEndM: number;
    subBaseEndM: number;
    soilEndM: number;
  };
  manhole?: ManholeDetail;
  pipes: CrossSectionPipeSpec[];
  clearances: ClearanceCheck[];
  riskNotes: string[];
  lastInspection: string;
  nextInspectionDue: string;
  attachments: AttachedDocument[];
  corridor?: CorridorArchitecture;
}

export function formatSignedZ(zM: number): string {
  return `${zM >= 0 ? '+' : ''}${zM.toFixed(2)} m`;
}

export const UTILITY_CONFIG: Record<
  StreetUtilityType,
  {
    label: string;
    hex: string;
    glowHex: string;
    standardDepthM: number; // +ve overhead, -ve buried
    standardX: number;
    radius3D: number;
  }
> = {
  water: {
    label: 'Water',
    hex: '#38BDF8',
    glowHex: '#0EA5E9',
    standardDepthM: -1.8,
    standardX: -2.4,
    radius3D: 0.22,
  },
  electric: {
    label: 'Electric',
    hex: '#F87171',
    glowHex: '#EF4444',
    standardDepthM: 5.4,
    standardX: -1.1,
    radius3D: 0.09,
  },
  data: {
    label: 'Data',
    hex: '#4ADE80',
    glowHex: '#22C55E',
    standardDepthM: 3.95,
    standardX: 0.2,
    radius3D: 0.07,
  },
  gas: {
    label: 'Gas',
    hex: '#FACC15',
    glowHex: '#EAB308',
    standardDepthM: -1.45,
    standardX: 1.45,
    radius3D: 0.15,
  },
  sewer: {
    label: 'Sewer',
    hex: '#C68B59',
    glowHex: '#A16207',
    standardDepthM: -2.95,
    standardX: 2.75,
    radius3D: 0.28,
  },
};

/**
 * Editable inspection point registry for Street A.
 * Overhead India distribution lines (Electric +5.1..+6.2m, Telecom/Data +3.6..+4.6m)
 * carry positive elevation Z (+m), while buried Water/Gas/Sewer conduits carry negative Z (-m).
 */
export const INSPECTION_POINTS: InspectionPoint[] = [
  {
    id: 'P-01',
    name: 'Water Main & Overhead 11kV Pole Span',
    streetName: 'Street A',
    chainage: '0+060',
    coordinates: '23.2591° N, 77.4112° E',
    kind: 'crossing',
    utilitiesPresent: ['water', 'electric'],
    primaryUtility: 'water',
    scenePosition: [-9.2, -1.8, -2.4],
    summaryDepthM: -1.8,
    soilType: 'Silty Clay (CL) — Compacted Trench Fill',
    groundwaterLevelM: 3.1,
    bedrockDepthM: 3.6,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.4, subBaseEndM: 0.72, soilEndM: 3.6 },
    corridor: {
      corridorStyle: 'arterial_boulevard',
      corridorLabel: 'Arterial Pole & Water Trunk',
      roadWidthM: 7.4,
      sidewalkWidthM: 1.2,
      hasMedian: true,
      hasSidewalks: true,
      hasStreetlight: true,
      hasCrossStreetCut: false,
      crossStreetAngleDeg: 0,
      gradePct: 0.4,
      headingDeg: 78,
      strataDipDeg: 1.2,
      soilColorHex: '#33241C',
      bedrockName: 'Upper Vindhyan Shale',
    },
    pipes: [
      {
        id: 'W-TRK-01',
        utility: 'water',
        label: '300mm Potable Trunk Main',
        material: 'Ductile Iron',
        diameterMm: 300,
        depthM: -1.8,
        lateralOffsetM: -1.4,
        installYear: 2014,
        owner: 'Municipal Water Works',
        status: 'active',
        rating: '4.2 bar',
        hasValveAssembly: false,
      },
      {
        id: 'E-OH-01A',
        utility: 'electric',
        label: '11kV Overhead Three-Phase Feeder',
        material: 'ACSR',
        diameterMm: 42,
        depthM: 5.5,
        lateralOffsetM: -1.05,
        installYear: 2019,
        owner: 'Metro Power DISCOM',
        status: 'active',
        rating: '11 kV (Overhead)',
        hasTransformer: true,
      },
      {
        id: 'E-OH-01B',
        utility: 'electric',
        label: '415V LT Service Circuit',
        material: 'ACSR',
        diameterMm: 32,
        depthM: 4.95,
        lateralOffsetM: -1.55,
        installYear: 2021,
        owner: 'Metro Power DISCOM',
        status: 'active',
        rating: '415 V (Overhead)',
      },
    ],
    clearances: [
      {
        id: 'CLR-01',
        pairLabel: '11kV HV Phase ↔ LT Overhead Circuit',
        utilityA: 'electric',
        utilityB: 'electric',
        actualM: 0.71,
        requiredMinM: 0.6,
        passed: true,
        note: 'Crossarm vertical-diagonal spacing exceeds 0.60 m CEA pole clearance minimum.',
      },
    ],
    riskNotes: [
      'Overhead 11kV steel pole sits 0.9 m north of 300 mm DI water trench edge; foundation pad insulated.',
      'No anomalous moisture reading on last acoustic leak sweep.',
    ],
    lastInspection: '2026-08-14',
    nextInspectionDue: '2027-02-14',
    attachments: [
      { id: 'ATT-101', title: 'Pole & Pit P-01 Photo', kind: 'photo', date: '2026-08-14', code: 'IMG_P01_TP.jpg' },
      { id: 'ATT-102', title: 'GPR B-Scan 400MHz', kind: 'gpr', date: '2026-08-14', code: 'GPR_060M.png' },
      { id: 'ATT-103', title: 'As-Built Crossing CAD', kind: 'cad', date: '2019-11-02', code: 'STR_A_060.dwg' },
    ],
  },
  {
    id: 'P-02',
    name: 'West Collector Manhole MH-01',
    streetName: 'Street A',
    chainage: '0+120',
    coordinates: '23.2594° N, 77.4119° E',
    kind: 'manhole',
    utilitiesPresent: ['sewer', 'water'],
    primaryUtility: 'sewer',
    scenePosition: [-6.4, -0.55, -2.95],
    summaryDepthM: -3.4,
    soilType: 'Expansive Black Clay over Weathered Basalt',
    groundwaterLevelM: 3.8,
    bedrockDepthM: 4.1,
    strata: { asphaltEndM: 0.16, baseCourseEndM: 0.42, subBaseEndM: 0.75, soilEndM: 4.1 },
    corridor: {
      corridorStyle: 'slope_outfall',
      corridorLabel: 'Deep Manhole Collector Shaft',
      roadWidthM: 6.2,
      sidewalkWidthM: 1.0,
      hasMedian: false,
      hasSidewalks: true,
      hasStreetlight: false,
      hasCrossStreetCut: true,
      crossStreetAngleDeg: 78,
      gradePct: -1.2,
      headingDeg: 92,
      strataDipDeg: -2.1,
      soilColorHex: '#231D1A',
      bedrockName: 'Weathered Deccan Basalt',
    },
    manhole: {
      label: 'MH-01 Concrete Chamber',
      chamberDiameterMm: 1200,
      coverElevationM: 0,
      invertDepthM: 3.7,
      rungSpacingMm: 300,
      condition: 'Structurally sound — step irons galvanized',
    },
    pipes: [
      {
        id: 'S-COL-02',
        utility: 'sewer',
        label: '450mm Foul Sewer Trunk',
        material: 'Concrete',
        diameterMm: 450,
        depthM: -3.4,
        lateralOffsetM: 0.0,
        installYear: 2009,
        owner: 'Sewerage Board',
        status: 'active',
        rating: 'Gravity (1.2% slope)',
      },
      {
        id: 'S-LAT-02',
        utility: 'sewer',
        label: '250mm North Lateral Drop',
        material: 'Concrete',
        diameterMm: 250,
        depthM: -2.55,
        lateralOffsetM: -1.15,
        installYear: 2016,
        owner: 'Sewerage Board',
        status: 'active',
        rating: 'Gravity Drop',
        skewAngleDeg: 90,
        hasTeeJunction: true,
      },
      {
        id: 'W-DST-02',
        utility: 'water',
        label: '200mm Curb Distribution Main',
        material: 'Ductile Iron',
        diameterMm: 200,
        depthM: -1.75,
        lateralOffsetM: -2.05,
        installYear: 2014,
        owner: 'Municipal Water Works',
        status: 'active',
        rating: '3.6 bar',
      },
    ],
    clearances: [
      {
        id: 'CLR-02',
        pairLabel: 'Manhole Wall ↔ Water Curb Main',
        utilityA: 'sewer',
        utilityB: 'water',
        actualM: 1.35,
        requiredMinM: 1.0,
        passed: true,
        note: 'Clearance between outer chamber barrel and water main satisfies 1.0 m standard.',
      },
    ],
    riskNotes: [
      'Lower benching shows minor hairline scaling above -3.40 m invert; monitor in pre-monsoon cycle.',
      'Step rungs intact; heavy-duty DI cover rated D400.',
    ],
    lastInspection: '2026-09-21',
    nextInspectionDue: '2027-03-21',
    attachments: [
      { id: 'ATT-201', title: 'CCTV Invert View MH-01', kind: 'photo', date: '2026-09-21', code: 'CCTV_MH01.jpg' },
      { id: 'ATT-202', title: 'Confined Space Permit', kind: 'permit', date: '2026-09-21', code: 'CSE_2026_09.pdf' },
    ],
  },
  {
    id: 'P-03',
    name: 'Overhead 11kV / Fiber Clash & Buried Gas',
    streetName: 'Street A',
    chainage: '0+240',
    coordinates: '23.2597° N, 77.4126° E',
    kind: 'crossing',
    utilitiesPresent: ['electric', 'data', 'gas', 'sewer'],
    primaryUtility: 'electric',
    scenePosition: [-1.8, 5.15, 0.9],
    summaryDepthM: 5.2,
    soilType: 'Dense Clayey Silt with Granular Backfill',
    groundwaterLevelM: 2.9,
    bedrockDepthM: 3.4,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.4, subBaseEndM: 0.7, soilEndM: 3.4 },
    corridor: {
      corridorStyle: 'junction_cross',
      corridorLabel: 'HV/Fiber Conflict Crossing',
      roadWidthM: 6.8,
      sidewalkWidthM: 1.1,
      hasMedian: false,
      hasSidewalks: true,
      hasStreetlight: true,
      hasCrossStreetCut: true,
      crossStreetAngleDeg: 58,
      gradePct: 0.8,
      headingDeg: 112,
      strataDipDeg: 1.8,
      soilColorHex: '#3A281E',
      bedrockName: 'Stratified Siltstone',
    },
    pipes: [
      {
        id: 'E-FEED-03',
        utility: 'electric',
        label: '11kV Bare Overhead Feeder',
        material: 'ACSR',
        diameterMm: 44,
        depthM: 5.2,
        lateralOffsetM: 0.65,
        installYear: 2018,
        owner: 'Metro Power DISCOM',
        status: 'active',
        rating: '11 kV / 320 A',
        hasTransformer: true,
      },
      {
        id: 'D-OFC-03',
        utility: 'data',
        label: 'Aerial Fiber Drop (Mid-Span Sag)',
        material: 'ADSS Fiber',
        diameterMm: 28,
        depthM: 4.55,
        lateralOffsetM: 0.82,
        installYear: 2023,
        owner: 'Metro Telecom Grid',
        status: 'active',
        rating: '144F Aerial OFC',
        skewAngleDeg: 0,
        hasSpliceClosure: true,
      },
      {
        id: 'G-MP-03',
        utility: 'gas',
        label: '180mm Medium-Pressure Gas Main',
        material: 'HDPE',
        diameterMm: 180,
        depthM: -1.45,
        lateralOffsetM: 0.95,
        installYear: 2021,
        owner: 'City Gas Distribution',
        status: 'active',
        rating: '4.0 bar',
        hasCathodicPost: true,
      },
      {
        id: 'S-SUB-03',
        utility: 'sewer',
        label: '350mm Sanitary Branch Sewer',
        material: 'Concrete',
        diameterMm: 350,
        depthM: -2.35,
        lateralOffsetM: 1.35,
        installYear: 2011,
        owner: 'Sewerage Board',
        status: 'active',
        rating: 'Gravity Flow',
      },
    ],
    clearances: [
      {
        id: 'CLR-03A',
        pairLabel: '11kV Overhead ↔ Aerial Fiber Cable',
        utilityA: 'electric',
        utilityB: 'data',
        actualM: 0.63,
        requiredMinM: 1.2,
        passed: false,
        note: 'Overhead pole clearance 0.63 m violates 1.20 m HV-to-telecom safety buffer.',
      },
      {
        id: 'CLR-03B',
        pairLabel: 'Gas Main ↔ Sanitary Sewer',
        utilityA: 'gas',
        utilityB: 'sewer',
        actualM: 0.72,
        requiredMinM: 0.5,
        passed: true,
        note: 'Diagonal separation between -1.45 m gas crown and -2.35 m sewer meets standard.',
      },
    ],
    riskNotes: [
      'CRITICAL VIOLATION: Aerial fiber sag sits 0.63 m below live 11kV bare ACSR conductor (< 1.20 m CEA min).',
      'Re-tension telecom messenger wire on lower pole bracket at chainage 0+240 before monsoon winds.',
    ],
    lastInspection: '2026-10-08',
    nextInspectionDue: '2026-12-20',
    attachments: [
      { id: 'ATT-301', title: 'Pole Span Audit Photo', kind: 'photo', date: '2026-10-08', code: 'CONF_P03.jpg' },
      { id: 'ATT-302', title: 'Laser Sag Clearance Scan', kind: 'gpr', date: '2026-10-08', code: 'LIDAR_240.png' },
      { id: 'ATT-303', title: 'Clearance Exception Brief', kind: 'permit', date: '2026-10-09', code: 'RISK_P03.pdf' },
    ],
  },
  {
    id: 'P-04',
    name: 'Overhead Fiber Pole & Water Spur Junction',
    streetName: 'Street A',
    chainage: '0+310',
    coordinates: '23.2600° N, 77.4133° E',
    kind: 'junction',
    utilitiesPresent: ['data', 'water'],
    primaryUtility: 'data',
    scenePosition: [1.1, 3.95, 0.25],
    summaryDepthM: 3.95,
    soilType: 'Granular Sandy Silt',
    groundwaterLevelM: 3.4,
    bedrockDepthM: 3.8,
    strata: { asphaltEndM: 0.14, baseCourseEndM: 0.38, subBaseEndM: 0.68, soilEndM: 3.8 },
    corridor: {
      corridorStyle: 'junction_cross',
      corridorLabel: 'Perpendicular Tee & Optical Hub',
      roadWidthM: 6.4,
      sidewalkWidthM: 1.15,
      hasMedian: false,
      hasSidewalks: true,
      hasStreetlight: false,
      hasCrossStreetCut: true,
      crossStreetAngleDeg: 88,
      gradePct: 0.2,
      headingDeg: 134,
      strataDipDeg: 0.6,
      soilColorHex: '#3D2F22',
      bedrockName: 'Upper Vindhyan Sandstone',
    },
    pipes: [
      {
        id: 'D-OFC-04A',
        utility: 'data',
        label: 'Aerial Backbone Fiber Trunk-A',
        material: 'ADSS Fiber',
        diameterMm: 32,
        depthM: 4.1,
        lateralOffsetM: -0.25,
        installYear: 2022,
        owner: 'Metro Telecom Grid',
        status: 'active',
        rating: '288F Overhead Optical',
        hasSpliceClosure: true,
      },
      {
        id: 'D-OFC-04B',
        utility: 'data',
        label: 'Aerial Distribution Ring-B',
        material: 'ADSS Fiber',
        diameterMm: 26,
        depthM: 3.75,
        lateralOffsetM: 0.25,
        installYear: 2023,
        owner: 'Metro Telecom Grid',
        status: 'active',
        rating: '144F Overhead Optical',
        skewAngleDeg: 0,
      },
      {
        id: 'W-SPUR-04',
        utility: 'water',
        label: '250mm North Cross Spur',
        material: 'Ductile Iron',
        diameterMm: 250,
        depthM: -1.88,
        lateralOffsetM: -0.9,
        installYear: 2015,
        owner: 'Municipal Water Works',
        status: 'active',
        rating: '3.9 bar',
        skewAngleDeg: 90,
        hasTeeJunction: true,
      },
    ],
    clearances: [
      {
        id: 'CLR-04',
        pairLabel: 'Fiber Trunk-A ↔ Ring-B Bracket',
        utilityA: 'data',
        utilityB: 'data',
        actualM: 0.58,
        requiredMinM: 0.35,
        passed: true,
        note: 'Pole splice closure mounted cleanly at +3.9 m elevation above sidewalk curb.',
      },
    ],
    riskNotes: [
      'Overhead ADSS closure loop inspected; stays 3.75 m+ above road deck with zero buried conflict.',
    ],
    lastInspection: '2026-07-03',
    nextInspectionDue: '2027-07-03',
    attachments: [
      { id: 'ATT-401', title: 'Pole Splice Enclosure Photo', kind: 'photo', date: '2026-07-03', code: 'OFC_POLE04.jpg' },
    ],
  },
  {
    id: 'P-05',
    name: '300mm Isolation Sluice Valve V-02',
    streetName: 'Street A',
    chainage: '0+385',
    coordinates: '23.2602° N, 77.4140° E',
    kind: 'valve',
    utilitiesPresent: ['water'],
    primaryUtility: 'water',
    scenePosition: [3.8, -1.85, -2.4],
    summaryDepthM: -1.85,
    soilType: 'Silty Clay (CL)',
    groundwaterLevelM: 3.0,
    bedrockDepthM: 3.5,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.4, subBaseEndM: 0.7, soilEndM: 3.5 },
    corridor: {
      corridorStyle: 'trunk_corridor',
      corridorLabel: 'Buried Sluice Valve Chamber',
      roadWidthM: 6.0,
      sidewalkWidthM: 0.9,
      hasMedian: false,
      hasSidewalks: true,
      hasStreetlight: false,
      hasCrossStreetCut: false,
      crossStreetAngleDeg: 0,
      gradePct: 0.1,
      headingDeg: 64,
      strataDipDeg: -0.8,
      soilColorHex: '#35251D',
      bedrockName: 'Dense Lateritic Breccia',
    },
    pipes: [
      {
        id: 'W-VAL-05',
        utility: 'water',
        label: '300mm Resilient Seated Gate Valve',
        material: 'Ductile Iron',
        diameterMm: 300,
        depthM: -1.85,
        lateralOffsetM: 0.0,
        installYear: 2014,
        owner: 'Municipal Water Works',
        status: 'active',
        rating: 'PN16 (4.2 bar)',
        hasValveAssembly: true,
      },
    ],
    clearances: [],
    riskNotes: [
      'Valve spindle key tested cleanly through 6 turns; surface box collar repaved flush.',
    ],
    lastInspection: '2026-11-02',
    nextInspectionDue: '2027-05-02',
    attachments: [
      { id: 'ATT-501', title: 'Valve Chamber Top Box', kind: 'photo', date: '2026-11-02', code: 'VAL_05.jpg' },
    ],
  },
  {
    id: 'P-06',
    name: 'East Trunk Manhole MH-02',
    streetName: 'Street A',
    chainage: '0+460',
    coordinates: '23.2605° N, 77.4147° E',
    kind: 'manhole',
    utilitiesPresent: ['sewer', 'gas'],
    primaryUtility: 'sewer',
    scenePosition: [6.8, -0.55, 2.75],
    summaryDepthM: -3.85,
    soilType: 'Black Cotton Clay over Basal Gravel',
    groundwaterLevelM: 3.2,
    bedrockDepthM: 4.4,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.42, subBaseEndM: 0.74, soilEndM: 4.4 },
    corridor: {
      corridorStyle: 'slope_outfall',
      corridorLabel: 'Deep Submerged Intercept Vault',
      roadWidthM: 6.6,
      sidewalkWidthM: 1.0,
      hasMedian: false,
      hasSidewalks: true,
      hasStreetlight: true,
      hasCrossStreetCut: false,
      crossStreetAngleDeg: 0,
      gradePct: -2.2,
      headingDeg: 148,
      strataDipDeg: -3.2,
      soilColorHex: '#201917',
      bedrockName: 'Fractured Basaltic Gravels',
    },
    manhole: {
      label: 'MH-02 Deep Intercept Chamber',
      chamberDiameterMm: 1350,
      coverElevationM: 0,
      invertDepthM: 4.15,
      rungSpacingMm: 300,
      condition: 'Active — groundwater seepage < 0.2 L/min at joint ring',
    },
    pipes: [
      {
        id: 'S-OUT-06',
        utility: 'sewer',
        label: '500mm Outfall Sewer Interceptor',
        material: 'Concrete',
        diameterMm: 500,
        depthM: -3.85,
        lateralOffsetM: 0.0,
        installYear: 2008,
        owner: 'Sewerage Board',
        status: 'active',
        rating: 'Gravity (0.85% slope)',
      },
      {
        id: 'G-CURB-06',
        utility: 'gas',
        label: '160mm Curbside Gas Main',
        material: 'HDPE',
        diameterMm: 160,
        depthM: -1.4,
        lateralOffsetM: -1.65,
        installYear: 2021,
        owner: 'City Gas Distribution',
        status: 'active',
        rating: '4.0 bar',
        hasCathodicPost: true,
      },
    ],
    clearances: [
      {
        id: 'CLR-06',
        pairLabel: 'Manhole Outer Ring ↔ Curbside Gas',
        utilityA: 'sewer',
        utilityB: 'gas',
        actualM: 0.9,
        requiredMinM: 0.6,
        passed: true,
        note: '0.90 m horizontal separation from concrete chamber wall clears 0.60 m threshold.',
      },
    ],
    riskNotes: [
      'Groundwater level intersects chamber barrel at -3.20 m BGL; elastomeric gasket tight.',
    ],
    lastInspection: '2026-09-29',
    nextInspectionDue: '2027-03-29',
    attachments: [
      { id: 'ATT-601', title: 'MH-02 Chamber Elevation CAD', kind: 'cad', date: '2008-06-15', code: 'MH02_SECT.dwg' },
      { id: 'ATT-602', title: 'Laser Lidar Shaft Scan', kind: 'gpr', date: '2026-09-29', code: 'LIDAR_MH02.laz' },
    ],
  },
  {
    id: 'P-07',
    name: 'All-Utility 5-Way Overhead & Buried Hub',
    streetName: 'Street A',
    chainage: '0+540',
    coordinates: '23.2608° N, 77.4154° E',
    kind: 'crossing',
    utilitiesPresent: ['electric', 'data', 'gas', 'water', 'sewer'],
    primaryUtility: 'water',
    scenePosition: [8.8, -1.85, -2.4],
    summaryDepthM: -1.9,
    soilType: 'Layered Alluvial Fill over Silty Clay',
    groundwaterLevelM: 3.3,
    bedrockDepthM: 4.0,
    strata: { asphaltEndM: 0.16, baseCourseEndM: 0.42, subBaseEndM: 0.72, soilEndM: 4.0 },
    corridor: {
      corridorStyle: 'arterial_boulevard',
      corridorLabel: '5-Network Smart Corridor Spine',
      roadWidthM: 8.2,
      sidewalkWidthM: 1.35,
      hasMedian: true,
      hasSidewalks: true,
      hasStreetlight: true,
      hasCrossStreetCut: true,
      crossStreetAngleDeg: 75,
      gradePct: 0.3,
      headingDeg: 84,
      strataDipDeg: 1.1,
      soilColorHex: '#33261F',
      bedrockName: 'Alluvial Vindhyan Shelf',
    },
    pipes: [
      {
        id: 'E-HUB-07',
        utility: 'electric',
        label: '11kV Overhead Distribution Loop',
        material: 'ACSR',
        diameterMm: 45,
        depthM: 5.65,
        lateralOffsetM: -1.1,
        installYear: 2018,
        owner: 'Metro Power DISCOM',
        status: 'active',
        rating: '11 kV (Overhead)',
        hasTransformer: true,
        hasDuctBank: true,
      },
      {
        id: 'D-HUB-07',
        utility: 'data',
        label: 'Overhead Ring Fiber Bundle',
        material: 'ADSS Fiber',
        diameterMm: 30,
        depthM: 4.0,
        lateralOffsetM: 0.15,
        installYear: 2022,
        owner: 'Metro Telecom Grid',
        status: 'active',
        rating: '432F Aerial OFC',
        hasSpliceClosure: true,
      },
      {
        id: 'G-HUB-07',
        utility: 'gas',
        label: '160mm Arterial Gas Feeder',
        material: 'HDPE',
        diameterMm: 160,
        depthM: -1.48,
        lateralOffsetM: 1.35,
        installYear: 2021,
        owner: 'City Gas Distribution',
        status: 'active',
        rating: '4.0 bar',
        hasCathodicPost: true,
      },
      {
        id: 'W-HUB-07',
        utility: 'water',
        label: '300mm Central Potable Main',
        material: 'Ductile Iron',
        diameterMm: 300,
        depthM: -1.9,
        lateralOffsetM: -2.25,
        installYear: 2014,
        owner: 'Municipal Water Works',
        status: 'active',
        rating: '4.1 bar',
        hasValveAssembly: true,
      },
      {
        id: 'S-HUB-07',
        utility: 'sewer',
        label: '450mm Combined Spine Sewer',
        material: 'Concrete',
        diameterMm: 450,
        depthM: -3.15,
        lateralOffsetM: 2.35,
        installYear: 2009,
        owner: 'Sewerage Board',
        status: 'active',
        rating: 'Gravity Flow',
      },
    ],
    clearances: [
      {
        id: 'CLR-07A',
        pairLabel: '11kV Overhead ↔ Aerial Fiber Bundle',
        utilityA: 'electric',
        utilityB: 'data',
        actualM: 2.04,
        requiredMinM: 1.2,
        passed: true,
        note: 'Full overhead diagonal clearance (+5.65 m vs +4.00 m) clears CEA threshold.',
      },
      {
        id: 'CLR-07B',
        pairLabel: 'Gas Feeder ↔ Sewer Spine',
        utilityA: 'gas',
        utilityB: 'sewer',
        actualM: 1.65,
        requiredMinM: 0.6,
        passed: true,
        note: 'Meets vertical & lateral offset guidelines below grade.',
      },
    ],
    riskNotes: [
      'Full 5-utility Indian corridor profile: overhead Power/Telecom poles above curb, buried Gas/Water/Sewer below street slab.',
    ],
    lastInspection: '2026-10-18',
    nextInspectionDue: '2027-04-18',
    attachments: [
      { id: 'ATT-701', title: '3D BIM Clash Matrix', kind: 'cad', date: '2026-10-18', code: 'HUB_07_BIM.pdf' },
    ],
  },
  {
    id: 'P-08',
    name: 'East Gas Regulator & Overhead SCADA Span',
    streetName: 'Street A',
    chainage: '0+615',
    coordinates: '23.2610° N, 77.4161° E',
    kind: 'valve',
    utilitiesPresent: ['gas', 'data'],
    primaryUtility: 'gas',
    scenePosition: [10.9, -1.38, 1.45],
    summaryDepthM: -1.38,
    soilType: 'Silty Sand Backfill',
    groundwaterLevelM: 3.5,
    bedrockDepthM: 3.9,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.39, subBaseEndM: 0.68, soilEndM: 3.9 },
    corridor: {
      corridorStyle: 'residential_street',
      corridorLabel: 'CGD Pressure Regulator & SCADA',
      roadWidthM: 5.4,
      sidewalkWidthM: 0.9,
      hasMedian: false,
      hasSidewalks: true,
      hasStreetlight: false,
      hasCrossStreetCut: false,
      crossStreetAngleDeg: 0,
      gradePct: 0.6,
      headingDeg: 42,
      strataDipDeg: 0.5,
      soilColorHex: '#3B2F21',
      bedrockName: 'Sandy Vindhyan Shelf',
    },
    pipes: [
      {
        id: 'G-REG-08',
        utility: 'gas',
        label: '160mm PE100 Gas Service Line',
        material: 'HDPE',
        diameterMm: 160,
        depthM: -1.38,
        lateralOffsetM: 0.65,
        installYear: 2021,
        owner: 'City Gas Distribution',
        status: 'active',
        rating: '4.0 -> 0.8 bar',
        hasValveAssembly: true,
        hasCathodicPost: true,
      },
      {
        id: 'D-SCADA-08',
        utility: 'data',
        label: 'Overhead SCADA Fiber Tap',
        material: 'ADSS Fiber',
        diameterMm: 26,
        depthM: 3.95,
        lateralOffsetM: -0.25,
        installYear: 2022,
        owner: 'Metro Telecom Grid',
        status: 'active',
        rating: 'Aerial Telemetry Link',
        hasSpliceClosure: true,
      },
    ],
    clearances: [],
    riskNotes: [
      'Overhead telemetry drop feeds underground valve sensor via armoured curb riser; transponder active.',
    ],
    lastInspection: '2026-11-05',
    nextInspectionDue: '2027-05-05',
    attachments: [
      { id: 'ATT-801', title: 'Telemetry Valve Chamber', kind: 'photo', date: '2026-11-05', code: 'GAS_V08.jpg' },
    ],
  },
  {
    id: 'P-09',
    name: '11kV Terminal Pole & Capped Water Stub',
    streetName: 'Street A',
    chainage: '0+690',
    coordinates: '23.2613° N, 77.4168° E',
    kind: 'bend',
    utilitiesPresent: ['electric', 'water'],
    primaryUtility: 'electric',
    scenePosition: [12.4, 5.35, -1.1],
    summaryDepthM: 5.35,
    soilType: 'Clayey Gravel',
    groundwaterLevelM: 3.1,
    bedrockDepthM: 3.5,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.4, subBaseEndM: 0.72, soilEndM: 3.5 },
    corridor: {
      corridorStyle: 'old_city_lane',
      corridorLabel: 'Dead-End Strain Pole & Capped Stub',
      roadWidthM: 4.8,
      sidewalkWidthM: 0.75,
      hasMedian: false,
      hasSidewalks: true,
      hasStreetlight: false,
      hasCrossStreetCut: true,
      crossStreetAngleDeg: 38,
      gradePct: 1.4,
      headingDeg: 18,
      strataDipDeg: -1.5,
      soilColorHex: '#281E19',
      bedrockName: 'Degraded Deccan Gravel',
    },
    pipes: [
      {
        id: 'E-POLE-09',
        utility: 'electric',
        label: '11kV Dead-End Strain Assembly',
        material: 'ACSR',
        diameterMm: 42,
        depthM: 5.35,
        lateralOffsetM: -0.65,
        installYear: 2020,
        owner: 'Metro Power DISCOM',
        status: 'active',
        rating: '11 kV (Overhead)',
        bendAngleDeg: 32,
      },
      {
        id: 'W-ABD-09',
        utility: 'water',
        label: '150mm Legacy CI Stub (Capped)',
        material: 'Steel',
        diameterMm: 150,
        depthM: -1.62,
        lateralOffsetM: -1.35,
        installYear: 1984,
        owner: 'Legacy Municipal Archive',
        status: 'abandoned',
        rating: '0 bar (Decommissioned)',
        hasValveAssembly: false,
      },
    ],
    clearances: [],
    riskNotes: [
      'Unmapped 1984 decommissioned steel stub sits buried beneath anchor pole stay-wire pit; tagged to prevent false excavation.',
    ],
    lastInspection: '2026-08-29',
    nextInspectionDue: '2027-08-29',
    attachments: [
      { id: 'ATT-901', title: 'Decommission Cap Log', kind: 'permit', date: '2024-04-12', code: 'DECOMM_1984.pdf' },
    ],
  },
];
