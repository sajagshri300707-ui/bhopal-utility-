/**
 * Sample Water Infrastructure Management Data
 * Real-world scenarios from Indore and Bhopal cases
 */

import type {
  ComplaintRecord,
  ComplaintCluster,
  SewageProximityAlert,
  LoadScenario,
  ShutoffPlan,
  SinkholeRiskSegment,
  CriticalCustomer,
  ContractorDamageRecord,
  PlannedExcavation,
  CrewRepairLog,
  WardSupplyStatus,
  CitizenReport,
} from '@/types/waterManagement';

// ============================================================================
// COMPLAINT CLUSTERS (Indore 10-day ignored complaints case)
// ============================================================================

export const COMPLAINT_CLUSTERS: ComplaintCluster[] = [
  {
    id: 'CLU-001',
    centerCoordinates: [23.2598, 77.4135],
    radius: 180,
    complaints: [], // populated with individual complaints below
    avgDaysOpen: 12.4,
    oldestComplaintDate: '2026-11-18',
    ward: 'Ward 42',
    escalationTriggered: true,
    escalationThreshold: 7,
  },
  {
    id: 'CLU-002',
    centerCoordinates: [23.2615, 77.4172],
    radius: 220,
    complaints: [],
    avgDaysOpen: 8.1,
    oldestComplaintDate: '2026-11-25',
    ward: 'Ward 43',
    escalationTriggered: true,
    escalationThreshold: 7,
  },
];

export const SAMPLE_COMPLAINTS: ComplaintRecord[] = [
  {
    id: 'CMP-2026-1247',
    source: 'citizen',
    category: 'leak',
    status: 'open',
    priority: 'high',
    coordinates: [23.2598, 77.4135],
    address: 'Malviya Nagar Main Road near School',
    ward: 'Ward 42',
    landmark: 'Government Higher Secondary School',
    description: 'Continuous water leak from underground pipe causing road flooding',
    reportedDate: '2026-11-18',
    daysOpen: 15,
    reporterName: 'Rajesh Kumar',
    reporterPhone: '+91-98765-43210',
    reporterPhoto: '/uploads/complaints/cmp-1247-photo.jpg',
    affectedAssets: ['W-TRK-01', 'VAL-042-12'],
    affectedCustomers: 320,
    criticalCustomersAffected: ['HOSP-042-01'],
    photos: ['/uploads/complaints/cmp-1247-1.jpg', '/uploads/complaints/cmp-1247-2.jpg'],
    notes: ['Resident reports 10+ days without response', 'School requesting urgent repair'],
    escalated: true,
    escalationReason: 'Open > 10 days with critical customer affected',
    escalatedTo: 'Chief Engineer - Distribution',
  },
  {
    id: 'CMP-2026-1289',
    source: 'citizen',
    category: 'pressure',
    status: 'assigned',
    priority: 'medium',
    coordinates: [23.2601, 77.4138],
    address: 'Sector 7, Block C',
    ward: 'Ward 42',
    description: 'Very low water pressure during morning supply hours',
    reportedDate: '2026-11-20',
    assignedDate: '2026-11-28',
    daysOpen: 13,
    assignedTo: 'Crew Team Delta-5',
    estimatedResolutionDate: '2026-12-05',
    affectedAssets: ['W-DST-042-15'],
    affectedCustomers: 85,
    criticalCustomersAffected: [],
    photos: [],
    notes: ['Multiple families affected', 'May be related to CMP-2026-1247 leak'],
    escalated: true,
    escalationReason: 'Open > 10 days',
    escalatedTo: 'Ward Engineer',
  },
];

// ============================================================================
// SEWAGE PROXIMITY ALERTS (Indore contamination risk)
// ============================================================================

export const SEWAGE_PROXIMITY_ALERTS: SewageProximityAlert[] = [
  {
    id: 'SPA-001',
    waterMainId: 'W-TRK-23',
    waterMainMaterial: 'Ductile Iron',
    waterMainInstallYear: 1998,
    waterMainAge: 28,
    waterMainDiameter: 300,
    waterMainCoordinates: [23.2592, 77.4115],
    contaminationSource: {
      id: 'SEW-042-18',
      type: 'sewer-line',
      coordinates: [23.2592, 77.4116],
      installYear: 1995,
      condition: 'poor',
      capacity: '450mm gravity sewer',
      lastInspection: '2024-03-15',
    },
    proximityMeters: 0.85,
    riskScore: 92,
    riskLevel: 'critical',
    reasons: [
      'Distance < 1.0 m violates minimum separation standard',
      'Water main installed 3 years after sewer (potential trench settlement)',
      'Sewer line in poor condition with known joint failures',
      'Water main age 28 years approaching end of service life',
      'Historical leak in this segment (2023-07)',
    ],
    recommendations: [
      'URGENT: Conduct pressure test on water main within 7 days',
      'Collect water sample for coliform testing at nearest tap',
      'Inspect sewer line with CCTV to identify crack locations',
      'Schedule water main replacement in FY2027 budget',
      'Install isolation valves upstream and downstream of crossing',
    ],
  },
  {
    id: 'SPA-002',
    waterMainId: 'W-DST-15',
    waterMainMaterial: 'PVC',
    waterMainInstallYear: 2008,
    waterMainAge: 18,
    waterMainDiameter: 200,
    waterMainCoordinates: [23.2606, 77.4150],
    contaminationSource: {
      id: 'SEPTIC-043-05',
      type: 'septic-pit',
      coordinates: [23.2606, 77.4151],
      installYear: 2005,
      condition: 'fair',
      lastInspection: '2025-11-10',
    },
    proximityMeters: 2.4,
    riskScore: 68,
    riskLevel: 'high',
    reasons: [
      'Septic pit within 3.0 m of potable water main',
      'Groundwater flow direction toward water main (monsoon risk)',
      'PVC pipe vulnerable to external loading and soil movement',
      'Septic pit serving 8-unit apartment complex (high load)',
    ],
    recommendations: [
      'Mark water main with warning markers for future excavation',
      'Conduct annual water quality testing at downstream taps',
      'Inspect septic pit for leaks during next scheduled emptying',
      'Consider sewer connection for apartment complex',
    ],
  },
  {
    id: 'SPA-003',
    waterMainId: 'W-TRK-01',
    waterMainMaterial: 'Ductile Iron',
    waterMainInstallYear: 2014,
    waterMainAge: 12,
    waterMainDiameter: 300,
    waterMainCoordinates: [23.2591, 77.4112],
    contaminationSource: {
      id: 'DRAIN-042-08',
      type: 'drain',
      coordinates: [23.2591, 77.4113],
      installYear: 1988,
      condition: 'poor',
      capacity: 'Open concrete drain',
    },
    proximityMeters: 1.6,
    riskScore: 55,
    riskLevel: 'medium',
    reasons: [
      'Open drain carries household wastewater and stormwater',
      'Drain bottom 0.8 m above water main crown (flooding risk)',
      'Concrete lining deteriorated, allowing seepage',
    ],
    recommendations: [
      'Cover drain or convert to closed culvert',
      'Ensure water main cover depth > 1.2 m below drain invert',
      'Install check valves to prevent backflow during flooding',
    ],
  },
];

// ============================================================================
// LOAD SIMULATION SCENARIOS (Bhopal Kolar tank addition case)
// ============================================================================

export const LOAD_SCENARIOS: LoadScenario[] = [
  {
    id: 'SIM-2026-11-30-A',
    name: 'Kolar Zone: 15 Elevated Tanks + 4 MGD Supply Increase',
    description: 'Simulates Kolar area expansion with 15 new 50KL elevated storage tanks and 4 MGD supply boost from Kolar WTP',
    createdDate: '2026-11-30',
    createdBy: 'Sr. Engineer Verma',
    newTanks: 15,
    newTankLocations: [
      { coordinates: [23.2605, 77.4145], capacityMGD: 0.013 },
      { coordinates: [23.2610, 77.4155], capacityMGD: 0.013 },
      { coordinates: [23.2615, 77.4165], capacityMGD: 0.013 },
      // ... 12 more tanks
    ],
    supplyIncreaseMGD: 4.0,
    newConnectionCount: 1850,
    overstressedMains: [
      {
        pipeId: 'W-TRK-23',
        currentPressure: 3.8,
        projectedPressure: 5.6,
        ratedPressure: 4.2,
        stressExcess: 33.3,
        installYear: 1998,
        material: 'Ductile Iron',
        diameterMm: 300,
        lengthMeters: 850,
        burstRisk: 'high',
        recommendedAction: 'Replace with 400mm DI pipe before tank commissioning',
      },
      {
        pipeId: 'W-DST-042-07',
        currentPressure: 2.9,
        projectedPressure: 4.3,
        ratedPressure: 3.6,
        stressExcess: 19.4,
        installYear: 2006,
        material: 'PVC',
        diameterMm: 200,
        lengthMeters: 420,
        burstRisk: 'moderate',
        recommendedAction: 'Install pressure-reducing valve at tank outlet',
      },
    ],
    affectedValves: ['VAL-042-15', 'VAL-042-18', 'VAL-043-02'],
    estimatedPressureDrop: 0.6,
    criticalNodes: ['JUN-042-12', 'JUN-043-05'],
    status: 'simulated',
  },
];

// ============================================================================
// VALVE SHUTOFF PLANS (Bhopal Lok Bhavan 36-hour leak case)
// ============================================================================

export const SHUTOFF_PLANS: ShutoffPlan[] = [
  {
    id: 'SHP-2026-1201-LOKBHAVAN',
    triggeredBy: 'CMP-2026-1305',
    burstLocation: [23.2608, 77.4154],
    affectedPipeId: 'W-TRK-18',
    valvesToClose: [
      {
        id: 'VAL-043-08',
        type: 'gate',
        coordinates: [23.2606, 77.4150],
        pipeDiameterMm: 300,
        installYear: 2010,
        condition: 'operational',
        lastOperated: '2026-08-15',
        turnsToClose: 18,
        operationTimeMinutes: 8,
      },
      {
        id: 'VAL-043-12',
        type: 'gate',
        coordinates: [23.2610, 77.4158],
        pipeDiameterMm: 300,
        installYear: 2010,
        condition: 'stiff',
        lastOperated: '2024-02-20',
        turnsToClose: 18,
        operationTimeMinutes: 15,
      },
    ],
    closureSequence: [
      { valveId: 'VAL-043-12', order: 1, reason: 'Downstream valve - close first to minimize outflow' },
      { valveId: 'VAL-043-08', order: 2, reason: 'Upstream valve - close second to isolate segment' },
    ],
    estimatedIsolationTime: 25,
    affectedHouseholds: 2850,
    affectedBusinesses: 142,
    criticalCustomersAffected: [
      { id: 'HOSP-043-02', name: 'Hamidia Hospital Emergency Wing', type: 'hospital' },
      { id: 'SCHOOL-043-08', name: 'Carmel Convent School', type: 'school' },
    ],
    estimatedOutageDuration: 6,
    tankerRoutes: [
      { from: 'Kolar WTP Reserve', to: 'Hamidia Hospital', capacityLiters: 10000 },
      { from: 'Bag Sewania Storage', to: 'Carmel School', capacityLiters: 5000 },
    ],
    alternativeSupplyPoints: [
      { location: [23.2607, 77.4152], type: 'Public standpipe connection' },
      { location: [23.2609, 77.4156], type: 'Nearby distribution main tap' },
    ],
    status: 'draft',
  },
];

// ============================================================================
// SINKHOLE RISK SEGMENTS
// ============================================================================

export const SINKHOLE_RISKS: SinkholeRiskSegment[] = [
  {
    id: 'SINK-001',
    pipeId: 'W-TRK-23',
    coordinates: [
      [23.2590, 77.4114],
      [23.2592, 77.4116],
      [23.2594, 77.4118],
    ],
    lengthMeters: 285,
    leakLikelihood: 78,
    pipeAge: 28,
    pipeMaterial: 'Ductile Iron',
    pipeDiameterMm: 300,
    lastLeakDate: '2023-07-14',
    leakHistory: 3,
    soilType: 'Expansive Black Cotton Clay',
    soilErosionRisk: 'high',
    groundwaterLevel: 3.2,
    roadType: 'arterial',
    avgDailyTraffic: 18500,
    heavyVehiclePercent: 22,
    sinkholeRiskScore: 85,
    riskLevel: 'critical',
    recommendations: [
      'URGENT: Install road deflection monitoring sensors',
      'Conduct GPR survey to detect subsurface voids',
      'Schedule emergency pipe replacement within 60 days',
      'Reroute heavy vehicle traffic during monsoon season',
      'Notify traffic police and municipal roads department',
    ],
    inspectionPriority: 1,
  },
  {
    id: 'SINK-002',
    pipeId: 'W-DST-042-15',
    coordinates: [
      [23.2600, 77.4136],
      [23.2602, 77.4140],
    ],
    lengthMeters: 180,
    leakLikelihood: 65,
    pipeAge: 18,
    pipeMaterial: 'PVC',
    pipeDiameterMm: 200,
    leakHistory: 1,
    soilType: 'Silty Clay',
    soilErosionRisk: 'medium',
    groundwaterLevel: 2.8,
    roadType: 'collector',
    avgDailyTraffic: 6200,
    heavyVehiclePercent: 8,
    sinkholeRiskScore: 58,
    riskLevel: 'medium',
    recommendations: [
      'Visual road surface inspection every 3 months',
      'Acoustic leak detection survey during dry season',
      'Monitor for pavement cracking or settlement',
    ],
    inspectionPriority: 3,
  },
];

// ============================================================================
// CRITICAL CUSTOMERS
// ============================================================================

export const CRITICAL_CUSTOMERS: CriticalCustomer[] = [
  {
    id: 'HOSP-042-01',
    name: 'Chirayu Medical College & Hospital',
    type: 'hospital',
    coordinates: [23.2598, 77.4135],
    address: 'Malviya Nagar, Bhopal',
    ward: 'Ward 42',
    capacity: 350,
    operatingHours: '24/7',
    waterRequirementLPD: 52500,
    backupWaterStorage: true,
    backupCapacityLiters: 100000,
    backupDurationHours: 36,
    connectedPipeId: 'W-TRK-01',
    supplyStatus: 'normal',
    lastOutage: '2026-10-12',
    avgOutagesPerMonth: 0.5,
    contactPerson: 'Dr. Sharma (Admin)',
    contactPhone: '+91-98260-12345',
    priority: 1,
  },
  {
    id: 'SCHOOL-043-08',
    name: 'Carmel Convent Higher Secondary School',
    type: 'school',
    coordinates: [23.2609, 77.4155],
    address: 'TT Nagar, Bhopal',
    ward: 'Ward 43',
    capacity: 1850,
    operatingHours: '7:00 AM - 5:00 PM',
    waterRequirementLPD: 27750,
    backupWaterStorage: true,
    backupCapacityLiters: 20000,
    backupDurationHours: 12,
    connectedPipeId: 'W-TRK-18',
    supplyStatus: 'normal',
    avgOutagesPerMonth: 1.2,
    contactPerson: 'Sister Margaret (Principal)',
    contactPhone: '+91-98261-54321',
    priority: 2,
  },
  {
    id: 'DIAL-042-03',
    name: 'Apollo Dialysis Center',
    type: 'dialysis-center',
    coordinates: [23.2595, 77.4125],
    address: 'Arera Colony, Bhopal',
    ward: 'Ward 42',
    capacity: 24,
    operatingHours: '6:00 AM - 10:00 PM',
    waterRequirementLPD: 8400,
    backupWaterStorage: true,
    backupCapacityLiters: 5000,
    backupDurationHours: 8,
    connectedPipeId: 'W-DST-042-08',
    supplyStatus: 'normal',
    lastOutage: '2026-11-02',
    avgOutagesPerMonth: 0.8,
    contactPerson: 'Mr. Patel (Manager)',
    contactPhone: '+91-98262-98765',
    priority: 1,
  },
];

// ============================================================================
// CONTRACTOR DAMAGE LOG (NHAI ₹19.49 lakh fine case)
// ============================================================================

export const CONTRACTOR_DAMAGE_RECORDS: ContractorDamageRecord[] = [
  {
    id: 'DMG-2026-089',
    incidentDate: '2026-11-15',
    reportedDate: '2026-11-15',
    coordinates: [23.2612, 77.4165],
    address: 'NH-46 Widening Project, Chainage 12+450',
    ward: 'Ward 44',
    contractorName: 'Sharma Construction Pvt Ltd',
    contractorLicense: 'PWD-CON-2024-1587',
    contractorContact: '+91-98263-45678',
    projectName: 'NH-46 Four-Lane Widening',
    projectAuthority: 'NHAI',
    permitNumber: 'NHAI-EXC-2026-442',
    damagedAssetType: 'water',
    damagedAssetId: 'W-TRK-25',
    damageDescription: 'JCB excavator struck 300mm DI water main at 1.6m depth during trench excavation for drainage culvert. High-pressure burst resulted in 4-hour water loss estimated at 2.8 ML.',
    estimatedRepairCost: 1949000,
    photos: [
      '/uploads/damage/dmg-089-1.jpg',
      '/uploads/damage/dmg-089-2.jpg',
      '/uploads/damage/dmg-089-3.jpg',
    ],
    witnessNames: ['Municipal Inspector Rajesh Tiwari', 'NHAI Site Engineer Amit Verma'],
    policeReportNumber: 'TT-Nagar-PS-2026-1842',
    fineAmount: 1949000,
    fineStatus: 'issued',
    repairCompletedDate: '2026-11-16',
    status: 'fine-issued',
  },
];

// ============================================================================
// PLANNED EXCAVATIONS ("Dig Once" Calendar)
// ============================================================================

export const PLANNED_EXCAVATIONS: PlannedExcavation[] = [
  {
    id: 'EXC-2026-W-042',
    projectName: 'Ward 42 Water Main Replacement',
    department: 'water',
    department_full: 'Municipal Water Works Department',
    coordinates: [
      [23.2590, 77.4112],
      [23.2595, 77.4125],
      [23.2598, 77.4135],
    ],
    lengthMeters: 1250,
    ward: 'Ward 42',
    roadName: 'Malviya Nagar Main Road',
    plannedStartDate: '2027-01-15',
    plannedEndDate: '2027-02-28',
    estimatedDuration: 45,
    workType: 'replacement',
    description: 'Replace aging 300mm DI main with 400mm DI pipe, install new valves and hydrants',
    permitNumber: 'BMC-DIG-2027-012',
    permitIssueDate: '2026-12-20',
    coordinationOpportunity: true,
    interestedDepartments: ['sewer', 'telecom'],
    sharedTrenchApproved: true,
    status: 'approved',
  },
  {
    id: 'EXC-2027-T-042',
    projectName: 'BSNL Fiber Optic Cable Laying',
    department: 'telecom',
    department_full: 'BSNL Telecom Division',
    coordinates: [
      [23.2590, 77.4113],
      [23.2595, 77.4126],
    ],
    lengthMeters: 980,
    ward: 'Ward 42',
    roadName: 'Malviya Nagar Main Road',
    plannedStartDate: '2027-01-20',
    plannedEndDate: '2027-02-10',
    estimatedDuration: 22,
    workType: 'new-installation',
    description: 'Lay 144F fiber optic cable in PVC conduit',
    permitNumber: 'BMC-DIG-2027-018',
    permitIssueDate: '2026-12-22',
    coordinationOpportunity: true,
    interestedDepartments: ['water'],
    sharedTrenchApproved: true,
    status: 'approved',
  },
];

// ============================================================================
// CREW REPAIR LOGS (Mobile App Submissions)
// ============================================================================

export const CREW_REPAIR_LOGS: CrewRepairLog[] = [
  {
    id: 'REP-2026-1458',
    repairDate: '2026-11-28',
    completedDate: '2026-11-28',
    coordinates: [23.2594, 77.4120],
    address: 'Malviya Nagar, near Petrol Pump',
    geoAccuracyMeters: 5,
    assetId: 'W-DST-042-12',
    assetType: 'pipe',
    pipeMaterial: 'PVC',
    pipeDiameterMm: 200,
    pipeAge: 14,
    failureCause: 'joint-failure',
    failureDescription: 'Rubber gasket deteriorated, joint separation under pressure fluctuation',
    repairType: 'joint-seal',
    repairDuration: 85,
    crewSize: 3,
    materialsUsed: ['Rubber gasket 200mm', 'Joint sealant', 'Clamp collar'],
    beforePhotos: ['/uploads/repairs/rep-1458-before-1.jpg'],
    afterPhotos: ['/uploads/repairs/rep-1458-after-1.jpg'],
    crewLeadName: 'Ramesh Yadav',
    crewLeadId: 'CREW-042-05',
    crewMembers: ['Suresh Kumar', 'Dinesh Patel'],
    lessonsLearned: 'PVC joints in this area failing due to soil movement during monsoon',
    preventativeSuggestion: 'Recommend upgrading to flexible joints in expansive clay areas',
  },
];

// ============================================================================
// WARD SUPPLY STATUS (Public Dashboard)
// ============================================================================

export const WARD_SUPPLY_STATUS: WardSupplyStatus[] = [
  {
    wardNumber: '42',
    wardName: 'Malviya Nagar',
    population: 28500,
    households: 6200,
    supplyStatus: 'reduced',
    currentSupplyHours: 4,
    normalSupplyHours: 6,
    nextSupplyTime: '2026-12-04 06:00',
    activeComplaints: 8,
    avgResolutionTime: 5.2,
    burstsToday: 0,
    scheduledMaintenance: [
      {
        location: 'Sector 7 Valve Chamber',
        startTime: '2026-12-04 10:00',
        endTime: '2026-12-04 15:00',
        affectedAreas: ['Sector 7-A', 'Sector 7-B'],
      },
    ],
    openRepairs: [
      {
        id: 'REP-2026-1472',
        location: 'Main Road near School',
        type: 'Pipe replacement',
        startedDate: '2026-11-30',
        estimatedCompletion: '2026-12-05',
      },
    ],
    qualityStatus: 'safe',
    lastQualityTest: '2026-11-25',
    lastUpdated: '2026-12-03 14:30',
  },
];

// ============================================================================
// CITIZEN REPORTS
// ============================================================================

export const CITIZEN_REPORTS: CitizenReport[] = [
  {
    id: 'CIT-2026-3421',
    reportDate: '2026-12-02 08:15',
    coordinates: [23.2596, 77.4128],
    locationAccuracyMeters: 12,
    address: 'Arera Colony E-Block',
    ward: 'Ward 42',
    landmark: 'Near E-Block Park',
    reporterName: 'Priya Sharma',
    reporterPhone: '+91-98264-11223',
    reporterConsent: true,
    issueType: 'leak',
    description: 'Small leak from pipe joint, water pooling on footpath',
    severity: 'normal',
    photos: ['/uploads/citizen/cit-3421-1.jpg'],
    timestamp: '2026-12-02 08:15:30',
    status: 'assigned',
    acknowledgmentSent: true,
    linkedComplaintId: 'CMP-2026-1512',
    responseMessage: 'Thank you for reporting. Crew assigned to inspect within 24 hours.',
    verified: true,
    verifiedBy: 'Ward Inspector',
    validReport: true,
  },
];
