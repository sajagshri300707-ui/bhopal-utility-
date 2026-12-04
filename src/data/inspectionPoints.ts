export type StreetUtilityType = 'water' | 'electric' | 'data' | 'gas' | 'sewer';

export type MarkerKind = 'crossing' | 'manhole' | 'junction' | 'valve' | 'bend';

export type AssetStatus = 'active' | 'planned' | 'abandoned';

export interface CrossSectionPipeSpec {
  id: string;
  utility: StreetUtilityType;
  label: string;
  material: 'PVC' | 'HDPE' | 'Ductile Iron' | 'Concrete' | 'Steel';
  diameterMm: number;
  depthM: number; // positive depth below road surface in metres (e.g. 1.80)
  lateralOffsetM: number; // horizontal X offset from street centerline in metres (e.g. -2.4 to +2.4)
  installYear: number;
  owner: string;
  status: AssetStatus;
  rating: string; // pressure or voltage or fiber capacity
  note?: string;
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
  scenePosition: [number, number, number]; // [x along street -14..14, y elevation -depth, z across road -5..5]
  summaryDepthM: number;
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
}

export const UTILITY_CONFIG: Record<
  StreetUtilityType,
  {
    label: string;
    hex: string;
    glowHex: string;
    standardDepthM: number;
    standardX: number; // lateral lane position across Street A in 3D scene (-4..+4)
    radius3D: number;
  }
> = {
  water: {
    label: 'Water',
    hex: '#38BDF8',
    glowHex: '#0EA5E9',
    standardDepthM: 1.8,
    standardX: -2.4,
    radius3D: 0.22,
  },
  electric: {
    label: 'Electric',
    hex: '#F87171',
    glowHex: '#EF4444',
    standardDepthM: 1.05,
    standardX: -1.1,
    radius3D: 0.14,
  },
  data: {
    label: 'Data',
    hex: '#4ADE80',
    glowHex: '#22C55E',
    standardDepthM: 0.85,
    standardX: 0.2,
    radius3D: 0.11,
  },
  gas: {
    label: 'Gas',
    hex: '#FACC15',
    glowHex: '#EAB308',
    standardDepthM: 1.45,
    standardX: 1.45,
    radius3D: 0.15,
  },
  sewer: {
    label: 'Sewer',
    hex: '#C68B59',
    glowHex: '#A16207',
    standardDepthM: 2.95,
    standardX: 2.75,
    radius3D: 0.28,
  },
};

/**
 * Editable inspection point registry for Street A.
 * Add or modify entries here to automatically update 3D markers,
 * cross-section slices, clearance audits, and depth analytics.
 */
export const INSPECTION_POINTS: InspectionPoint[] = [
  {
    id: 'P-01',
    name: 'Water & Electric Trunk Crossing',
    streetName: 'Street A',
    chainage: '0+060',
    coordinates: '23.2591° N, 77.4112° E',
    kind: 'crossing',
    utilitiesPresent: ['water', 'electric'],
    primaryUtility: 'water',
    scenePosition: [-9.2, -1.5, -1.75],
    summaryDepthM: 1.8,
    soilType: 'Silty Clay (CL) — Compacted Trench Fill',
    groundwaterLevelM: 3.1,
    bedrockDepthM: 3.6,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.4, subBaseEndM: 0.72, soilEndM: 3.6 },
    pipes: [
      {
        id: 'W-TRK-01',
        utility: 'water',
        label: '300mm Potable Trunk Main',
        material: 'Ductile Iron',
        diameterMm: 300,
        depthM: 1.8,
        lateralOffsetM: -1.4,
        installYear: 2014,
        owner: 'Municipal Water Works',
        status: 'active',
        rating: '4.2 bar',
      },
      {
        id: 'E-DUCT-01A',
        utility: 'electric',
        label: '11kV HV Duct Bank (East)',
        material: 'PVC',
        diameterMm: 150,
        depthM: 1.05,
        lateralOffsetM: -0.95,
        installYear: 2019,
        owner: 'Metro Power Grid',
        status: 'active',
        rating: '11 kV',
      },
      {
        id: 'E-DUCT-01B',
        utility: 'electric',
        label: '11kV Spare Duct (West)',
        material: 'PVC',
        diameterMm: 150,
        depthM: 1.05,
        lateralOffsetM: -1.45,
        installYear: 2019,
        owner: 'Metro Power Grid',
        status: 'planned',
        rating: '11 kV (Spare)',
      },
    ],
    clearances: [
      {
        id: 'CLR-01',
        pairLabel: 'Water Main ↔ 11kV Electric Duct',
        utilityA: 'water',
        utilityB: 'electric',
        actualM: 0.53,
        requiredMinM: 0.5,
        passed: true,
        note: 'Vertical crown-to-invert gap exceeds 0.50 m minimum threshold.',
      },
    ],
    riskNotes: [
      'Concrete protective tile verified between upper 11kV duct bank and 300 mm DI water main.',
      'No anomalous moisture reading on last acoustic leak sweep.',
    ],
    lastInspection: '2026-08-14',
    nextInspectionDue: '2027-02-14',
    attachments: [
      { id: 'ATT-101', title: 'Trial Pit P-01 Photo', kind: 'photo', date: '2026-08-14', code: 'IMG_P01_TP.jpg' },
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
    summaryDepthM: 3.4,
    soilType: 'Expansive Black Clay over Weathered Basalt',
    groundwaterLevelM: 3.8,
    bedrockDepthM: 4.1,
    strata: { asphaltEndM: 0.16, baseCourseEndM: 0.42, subBaseEndM: 0.75, soilEndM: 4.1 },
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
        depthM: 3.4,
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
        depthM: 2.55,
        lateralOffsetM: -1.15,
        installYear: 2016,
        owner: 'Sewerage Board',
        status: 'active',
        rating: 'Gravity Drop',
      },
      {
        id: 'W-DST-02',
        utility: 'water',
        label: '200mm Curb Distribution Main',
        material: 'Ductile Iron',
        diameterMm: 200,
        depthM: 1.75,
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
      'Lower benching shows minor hairline scaling above 3.40 m invert; monitor in pre-monsoon cycle.',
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
    name: 'Gas, Electric & Sewer Proximity Crossing',
    streetName: 'Street A',
    chainage: '0+240',
    coordinates: '23.2597° N, 77.4126° E',
    kind: 'crossing',
    utilitiesPresent: ['gas', 'electric', 'sewer'],
    primaryUtility: 'gas',
    scenePosition: [-1.8, -1.25, 1.45],
    summaryDepthM: 1.45,
    soilType: 'Dense Clayey Silt with Granular Backfill',
    groundwaterLevelM: 2.9,
    bedrockDepthM: 3.4,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.4, subBaseEndM: 0.7, soilEndM: 3.4 },
    pipes: [
      {
        id: 'E-FEED-03',
        utility: 'electric',
        label: '11kV Armored Feeder',
        material: 'PVC',
        diameterMm: 140,
        depthM: 0.98,
        lateralOffsetM: 0.65,
        installYear: 2018,
        owner: 'Metro Power Grid',
        status: 'active',
        rating: '11 kV / 320 A',
      },
      {
        id: 'G-MP-03',
        utility: 'gas',
        label: '180mm Medium-Pressure Gas Main',
        material: 'HDPE',
        diameterMm: 180,
        depthM: 1.45,
        lateralOffsetM: 0.85,
        installYear: 2021,
        owner: 'City Gas Distribution',
        status: 'active',
        rating: '4.0 bar',
      },
      {
        id: 'S-SUB-03',
        utility: 'sewer',
        label: '350mm Sanitary Branch Sewer',
        material: 'Concrete',
        diameterMm: 350,
        depthM: 2.35,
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
        pairLabel: 'Gas Main ↔ 11kV Electric Duct',
        utilityA: 'gas',
        utilityB: 'electric',
        actualM: 0.4,
        requiredMinM: 0.6,
        passed: false,
        note: 'Clearance 0.40 m is below the 0.60 m thermal/arc safety minimum.',
      },
      {
        id: 'CLR-03B',
        pairLabel: 'Gas Main ↔ Sanitary Sewer',
        utilityA: 'gas',
        utilityB: 'sewer',
        actualM: 0.72,
        requiredMinM: 0.5,
        passed: true,
        note: 'Diagonal separation between 1.45 m gas crown and 2.35 m sewer meets standard.',
      },
    ],
    riskNotes: [
      'CRITICAL VIOLATION: Gas line 0.4 m from electric duct, below the 0.6 m minimum.',
      'Prohibit mechanical excavation at chainage 0+240; install Class-1 insulating barrier sleeve during next trench opening.',
    ],
    lastInspection: '2026-10-08',
    nextInspectionDue: '2026-12-20',
    attachments: [
      { id: 'ATT-301', title: 'Conflict Audit Photo', kind: 'photo', date: '2026-10-08', code: 'CONF_P03.jpg' },
      { id: 'ATT-302', title: 'EM Locating Trace', kind: 'gpr', date: '2026-10-08', code: 'RD8200_240.png' },
      { id: 'ATT-303', title: 'Clearance Exception Brief', kind: 'permit', date: '2026-10-09', code: 'RISK_P03.pdf' },
    ],
  },
  {
    id: 'P-04',
    name: 'Fiber Duct & Water Valve Junction',
    streetName: 'Street A',
    chainage: '0+310',
    coordinates: '23.2600° N, 77.4133° E',
    kind: 'junction',
    utilitiesPresent: ['data', 'water'],
    primaryUtility: 'data',
    scenePosition: [1.1, -0.82, 0.2],
    summaryDepthM: 0.85,
    soilType: 'Granular Sandy Silt',
    groundwaterLevelM: 3.4,
    bedrockDepthM: 3.8,
    strata: { asphaltEndM: 0.14, baseCourseEndM: 0.38, subBaseEndM: 0.68, soilEndM: 3.8 },
    pipes: [
      {
        id: 'D-FBR-04A',
        utility: 'data',
        label: '110mm Backbone Fiber Twin-A',
        material: 'HDPE',
        diameterMm: 110,
        depthM: 0.76,
        lateralOffsetM: -0.25,
        installYear: 2022,
        owner: 'Metro Telecom Grid',
        status: 'active',
        rating: '288F Optical',
      },
      {
        id: 'D-FBR-04B',
        utility: 'data',
        label: '110mm Backbone Fiber Twin-B',
        material: 'HDPE',
        diameterMm: 110,
        depthM: 0.94,
        lateralOffsetM: 0.25,
        installYear: 2023,
        owner: 'Metro Telecom Grid',
        status: 'active',
        rating: '144F Optical',
      },
      {
        id: 'W-SPUR-04',
        utility: 'water',
        label: '250mm North Cross Spur',
        material: 'Ductile Iron',
        diameterMm: 250,
        depthM: 1.88,
        lateralOffsetM: -0.9,
        installYear: 2015,
        owner: 'Municipal Water Works',
        status: 'active',
        rating: '3.9 bar',
      },
    ],
    clearances: [
      {
        id: 'CLR-04',
        pairLabel: 'Fiber Twin-B ↔ Water Spur',
        utilityA: 'data',
        utilityB: 'water',
        actualM: 0.96,
        requiredMinM: 0.45,
        passed: true,
        note: 'Ample clearance; shallow telecom bank protected above sub-base.',
      },
    ],
    riskNotes: [
      'Surface warning tape located at 0.35 m depth directly over green fiber multi-ducts.',
    ],
    lastInspection: '2026-07-03',
    nextInspectionDue: '2027-07-03',
    attachments: [
      { id: 'ATT-401', title: 'HDPE Multi-Duct Handhole', kind: 'photo', date: '2026-07-03', code: 'OFC_HH04.jpg' },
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
    scenePosition: [3.8, -1.65, -2.4],
    summaryDepthM: 1.85,
    soilType: 'Silty Clay (CL)',
    groundwaterLevelM: 3.0,
    bedrockDepthM: 3.5,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.4, subBaseEndM: 0.7, soilEndM: 3.5 },
    pipes: [
      {
        id: 'W-VAL-05',
        utility: 'water',
        label: '300mm Resilient Seated Gate Valve',
        material: 'Ductile Iron',
        diameterMm: 300,
        depthM: 1.85,
        lateralOffsetM: 0.0,
        installYear: 2014,
        owner: 'Municipal Water Works',
        status: 'active',
        rating: 'PN16 (4.2 bar)',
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
    summaryDepthM: 3.85,
    soilType: 'Black Cotton Clay over Basal Gravel',
    groundwaterLevelM: 3.2,
    bedrockDepthM: 4.4,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.42, subBaseEndM: 0.74, soilEndM: 4.4 },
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
        depthM: 3.85,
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
        depthM: 1.4,
        lateralOffsetM: -1.65,
        installYear: 2021,
        owner: 'City Gas Distribution',
        status: 'active',
        rating: '4.0 bar',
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
      'Groundwater level intersects chamber barrel at 3.20 m BGL; elastomeric gasket tight.',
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
    name: 'All-Utility 5-Way Hub Intersection',
    streetName: 'Street A',
    chainage: '0+540',
    coordinates: '23.2608° N, 77.4154° E',
    kind: 'crossing',
    utilitiesPresent: ['water', 'electric', 'data', 'gas', 'sewer'],
    primaryUtility: 'water',
    scenePosition: [8.8, -1.35, 0.1],
    summaryDepthM: 1.9,
    soilType: 'Layered Alluvial Fill over Silty Clay',
    groundwaterLevelM: 3.3,
    bedrockDepthM: 4.0,
    strata: { asphaltEndM: 0.16, baseCourseEndM: 0.42, subBaseEndM: 0.72, soilEndM: 4.0 },
    pipes: [
      {
        id: 'D-HUB-07',
        utility: 'data',
        label: '100mm Ring Fiber Bundle',
        material: 'HDPE',
        diameterMm: 100,
        depthM: 0.82,
        lateralOffsetM: 0.15,
        installYear: 2022,
        owner: 'Metro Telecom Grid',
        status: 'active',
        rating: '432F Optical',
      },
      {
        id: 'E-HUB-07',
        utility: 'electric',
        label: '11kV Distribution Loop',
        material: 'PVC',
        diameterMm: 140,
        depthM: 1.1,
        lateralOffsetM: -1.1,
        installYear: 2018,
        owner: 'Metro Power Grid',
        status: 'active',
        rating: '11 kV',
      },
      {
        id: 'G-HUB-07',
        utility: 'gas',
        label: '160mm Arterial Gas Feeder',
        material: 'HDPE',
        diameterMm: 160,
        depthM: 1.48,
        lateralOffsetM: 1.35,
        installYear: 2021,
        owner: 'City Gas Distribution',
        status: 'active',
        rating: '4.0 bar',
      },
      {
        id: 'W-HUB-07',
        utility: 'water',
        label: '300mm Central Potable Main',
        material: 'Ductile Iron',
        diameterMm: 300,
        depthM: 1.9,
        lateralOffsetM: -2.25,
        installYear: 2014,
        owner: 'Municipal Water Works',
        status: 'active',
        rating: '4.1 bar',
      },
      {
        id: 'S-HUB-07',
        utility: 'sewer',
        label: '450mm Combined Spine Sewer',
        material: 'Concrete',
        diameterMm: 450,
        depthM: 3.15,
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
        pairLabel: 'Water Main ↔ Electric Loop',
        utilityA: 'water',
        utilityB: 'electric',
        actualM: 1.18,
        requiredMinM: 0.5,
        passed: true,
        note: 'Full corridor separation maintained across 5-utility prism.',
      },
      {
        id: 'CLR-07B',
        pairLabel: 'Gas Feeder ↔ Sewer Spine',
        utilityA: 'gas',
        utilityB: 'sewer',
        actualM: 1.65,
        requiredMinM: 0.6,
        passed: true,
        note: 'Meets vertical & lateral offset guidelines.',
      },
    ],
    riskNotes: [
      'Dense multi-agency hub; require joint-utility clearance sign-off prior to any directional bore.',
    ],
    lastInspection: '2026-10-18',
    nextInspectionDue: '2027-04-18',
    attachments: [
      { id: 'ATT-701', title: '3D BIM Clash Matrix', kind: 'cad', date: '2026-10-18', code: 'HUB_07_BIM.pdf' },
    ],
  },
  {
    id: 'P-08',
    name: 'East Gas Regulator Valve Pit',
    streetName: 'Street A',
    chainage: '0+615',
    coordinates: '23.2610° N, 77.4161° E',
    kind: 'valve',
    utilitiesPresent: ['gas', 'data'],
    primaryUtility: 'gas',
    scenePosition: [10.9, -1.35, 1.45],
    summaryDepthM: 1.38,
    soilType: 'Silty Sand Backfill',
    groundwaterLevelM: 3.5,
    bedrockDepthM: 3.9,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.39, subBaseEndM: 0.68, soilEndM: 3.9 },
    pipes: [
      {
        id: 'G-REG-08',
        utility: 'gas',
        label: '160mm PE100 Gas Service Line',
        material: 'HDPE',
        diameterMm: 160,
        depthM: 1.38,
        lateralOffsetM: 0.65,
        installYear: 2021,
        owner: 'City Gas Distribution',
        status: 'active',
        rating: '4.0 -> 0.8 bar',
      },
      {
        id: 'D-TEL-08',
        utility: 'data',
        label: '90mm SCADA Telemetry Conduit',
        material: 'HDPE',
        diameterMm: 90,
        depthM: 0.86,
        lateralOffsetM: -0.25,
        installYear: 2022,
        owner: 'Metro Telecom Grid',
        status: 'active',
        rating: 'SCADA Telemetry',
      },
    ],
    clearances: [
      {
        id: 'CLR-08',
        pairLabel: 'Gas Line ↔ SCADA Conduit',
        utilityA: 'gas',
        utilityB: 'data',
        actualM: 0.92,
        requiredMinM: 0.5,
        passed: true,
        note: 'Clearance passed cleanly.',
      },
    ],
    riskNotes: ['Cathodic/marker ball transponder detected on 2026-11 sweep.'],
    lastInspection: '2026-11-05',
    nextInspectionDue: '2027-05-05',
    attachments: [
      { id: 'ATT-801', title: 'Telemetry Valve Chamber', kind: 'photo', date: '2026-11-05', code: 'GAS_V08.jpg' },
    ],
  },
  {
    id: 'P-09',
    name: 'South Bend & Abandoned Steel Spur',
    streetName: 'Street A',
    chainage: '0+690',
    coordinates: '23.2613° N, 77.4168° E',
    kind: 'bend',
    utilitiesPresent: ['electric', 'water'],
    primaryUtility: 'electric',
    scenePosition: [12.4, -1.05, -1.1],
    summaryDepthM: 1.12,
    soilType: 'Clayey Gravel',
    groundwaterLevelM: 3.1,
    bedrockDepthM: 3.5,
    strata: { asphaltEndM: 0.15, baseCourseEndM: 0.4, subBaseEndM: 0.72, soilEndM: 3.5 },
    pipes: [
      {
        id: 'E-BND-09',
        utility: 'electric',
        label: '125mm Swept Conduit Bend',
        material: 'PVC',
        diameterMm: 125,
        depthM: 1.12,
        lateralOffsetM: -0.65,
        installYear: 2020,
        owner: 'Metro Power Grid',
        status: 'active',
        rating: '11 kV',
      },
      {
        id: 'W-ABD-09',
        utility: 'water',
        label: '150mm Legacy CI Stub (Capped)',
        material: 'Steel',
        diameterMm: 150,
        depthM: 1.62,
        lateralOffsetM: -1.35,
        installYear: 1984,
        owner: 'Legacy Municipal Archive',
        status: 'abandoned',
        rating: '0 bar (Decommissioned)',
      },
    ],
    clearances: [
      {
        id: 'CLR-09',
        pairLabel: 'Electric Bend ↔ Decommissioned Steel Stub',
        utilityA: 'electric',
        utilityB: 'water',
        actualM: 0.74,
        requiredMinM: 0.5,
        passed: true,
        note: 'Clearance compliant; legacy pipe confirmed grouted & capped.',
      },
    ],
    riskNotes: [
      'Unmapped 1984 decommissioned steel stub remains buried under bend; keep tagged so crews do not mistake for live feed.',
    ],
    lastInspection: '2026-08-29',
    nextInspectionDue: '2027-08-29',
    attachments: [
      { id: 'ATT-901', title: 'Decommission Cap Log', kind: 'permit', date: '2024-04-12', code: 'DECOMM_1984.pdf' },
    ],
  },
];
