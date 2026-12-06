/**
 * Water Infrastructure Management Types
 * Complaint tracking, risk assessment, load simulation, and operational planning
 */

// ============================================================================
// COMPLAINT TRACKING & ESCALATION
// ============================================================================

export type ComplaintStatus = 'open' | 'assigned' | 'in-progress' | 'resolved' | 'closed' | 'escalated';
export type ComplaintCategory = 'leak' | 'pressure' | 'quality' | 'supply' | 'burst' | 'contamination' | 'other';
export type ComplaintSource = 'citizen' | 'crew' | 'sensor' | 'inspection' | 'complaint-line';

export interface ComplaintRecord {
  id: string; // e.g. "CMP-2026-1247"
  source: ComplaintSource;
  category: ComplaintCategory;
  status: ComplaintStatus;
  priority: 'critical' | 'high' | 'medium' | 'low';
  
  // Location
  coordinates: [number, number]; // [lat, lng]
  address: string;
  ward: string;
  landmark?: string;
  
  // Details
  description: string;
  reportedDate: string; // ISO date
  assignedDate?: string;
  resolvedDate?: string;
  daysOpen: number;
  
  // Reporter (for citizen complaints)
  reporterName?: string;
  reporterPhone?: string;
  reporterPhoto?: string; // URL to uploaded photo
  
  // Assignment
  assignedTo?: string; // crew ID or name
  estimatedResolutionDate?: string;
  
  // Related assets
  affectedAssets: string[]; // pipe IDs, valve IDs, etc.
  affectedCustomers: number; // household count
  criticalCustomersAffected: string[]; // hospital IDs, school IDs
  
  // Evidence
  photos: string[]; // URLs
  notes: string[];
  
  // Escalation
  escalated: boolean;
  escalationReason?: string;
  escalatedTo?: string; // senior official
}

export interface ComplaintCluster {
  id: string;
  centerCoordinates: [number, number];
  radius: number; // meters
  complaints: ComplaintRecord[];
  avgDaysOpen: number;
  oldestComplaintDate: string;
  ward: string;
  escalationTriggered: boolean;
  escalationThreshold: number; // days
}

// ============================================================================
// SEWAGE PROXIMITY RISK ASSESSMENT
// ============================================================================

export type ContaminationSourceType = 'septic-pit' | 'sewer-line' | 'toilet' | 'drain' | 'treatment-plant';

export interface ContaminationSource {
  id: string;
  type: ContaminationSourceType;
  coordinates: [number, number];
  installYear?: number;
  condition: 'good' | 'fair' | 'poor' | 'failed';
  capacity?: string; // e.g. "450mm gravity sewer"
  lastInspection?: string;
}

export interface SewageProximityAlert {
  id: string;
  waterMainId: string;
  waterMainMaterial: string;
  waterMainInstallYear: number;
  waterMainAge: number;
  waterMainDiameter: number; // mm
  waterMainCoordinates: [number, number];
  
  contaminationSource: ContaminationSource;
  proximityMeters: number;
  riskScore: number; // 0-100
  riskLevel: 'critical' | 'high' | 'medium' | 'low';
  
  reasons: string[];
  recommendations: string[];
}

// ============================================================================
// LOAD SIMULATION & STRESS TESTING
// ============================================================================

export interface LoadScenario {
  id: string;
  name: string;
  description: string;
  createdDate: string;
  createdBy: string;
  
  // Changes to test
  newTanks: number;
  newTankLocations: Array<{ coordinates: [number, number]; capacityMGD: number }>;
  supplyIncreaseMGD: number;
  newConnectionCount: number;
  
  // Results
  overstressedMains: OverstressedMain[];
  affectedValves: string[];
  estimatedPressureDrop: number; // bar
  criticalNodes: string[]; // junction IDs with inadequate pressure
  
  status: 'draft' | 'simulated' | 'approved' | 'rejected';
}

export interface OverstressedMain {
  pipeId: string;
  currentPressure: number; // bar
  projectedPressure: number; // bar
  ratedPressure: number; // bar
  stressExcess: number; // %
  installYear: number;
  material: string;
  diameterMm: number;
  lengthMeters: number;
  burstRisk: 'critical' | 'high' | 'moderate' | 'low';
  recommendedAction: string;
}

// ============================================================================
// VALVE & SHUTOFF PLANNING
// ============================================================================

export interface ValveAsset {
  id: string;
  type: 'gate' | 'butterfly' | 'check' | 'pressure-reducing' | 'air-release';
  coordinates: [number, number];
  pipeDiameterMm: number;
  installYear: number;
  condition: 'operational' | 'stiff' | 'leaking' | 'failed';
  lastOperated?: string;
  turnsToClose: number;
  operationTimeMinutes: number;
}

export interface ShutoffPlan {
  id: string;
  triggeredBy: string; // complaint ID or burst report ID
  burstLocation: [number, number];
  affectedPipeId: string;
  
  // Isolation strategy
  valvesToClose: ValveAsset[];
  closureSequence: Array<{ valveId: string; order: number; reason: string }>;
  estimatedIsolationTime: number; // minutes
  
  // Impact assessment
  affectedHouseholds: number;
  affectedBusinesses: number;
  criticalCustomersAffected: Array<{ id: string; name: string; type: string }>;
  estimatedOutageDuration: number; // hours
  
  // Alternative supply
  tankerRoutes: Array<{ from: string; to: string; capacityLiters: number }>;
  alternativeSupplyPoints: Array<{ location: [number, number]; type: string }>;
  
  status: 'draft' | 'active' | 'completed';
}

// ============================================================================
// SINKHOLE & ROAD COLLAPSE RISK
// ============================================================================

export interface SinkholeRiskSegment {
  id: string;
  pipeId: string;
  coordinates: Array<[number, number]>; // polyline
  lengthMeters: number;
  
  // Pipe factors
  leakLikelihood: number; // 0-100
  pipeAge: number;
  pipeMaterial: string;
  pipeDiameterMm: number;
  lastLeakDate?: string;
  leakHistory: number; // count in last 5 years
  
  // Soil factors
  soilType: string;
  soilErosionRisk: 'high' | 'medium' | 'low';
  groundwaterLevel: number; // m BGL
  
  // Traffic factors
  roadType: 'arterial' | 'collector' | 'local' | 'highway';
  avgDailyTraffic: number; // vehicles
  heavyVehiclePercent: number;
  
  // Composite risk
  sinkholeRiskScore: number; // 0-100
  riskLevel: 'critical' | 'high' | 'medium' | 'low';
  
  recommendations: string[];
  inspectionPriority: number;
}

// ============================================================================
// CRITICAL CUSTOMERS
// ============================================================================

export type CriticalCustomerType = 'hospital' | 'school' | 'dialysis-center' | 'old-age-home' | 'fire-station' | 'government';

export interface CriticalCustomer {
  id: string;
  name: string;
  type: CriticalCustomerType;
  coordinates: [number, number];
  address: string;
  ward: string;
  
  // Criticality
  capacity?: number; // beds for hospital, students for school
  operatingHours: string;
  waterRequirementLPD: number; // liters per day
  backupWaterStorage: boolean;
  backupCapacityLiters?: number;
  backupDurationHours?: number;
  
  // Supply
  connectedPipeId: string;
  supplyStatus: 'normal' | 'reduced' | 'interrupted';
  lastOutage?: string;
  avgOutagesPerMonth: number;
  
  // Contact
  contactPerson: string;
  contactPhone: string;
  priority: 1 | 2 | 3; // 1 = highest
}

// ============================================================================
// CONTRACTOR DAMAGE LOG
// ============================================================================

export interface ContractorDamageRecord {
  id: string; // e.g. "DMG-2026-089"
  incidentDate: string;
  reportedDate: string;
  
  // Location
  coordinates: [number, number];
  address: string;
  ward: string;
  
  // Contractor details
  contractorName: string;
  contractorLicense: string;
  contractorContact: string;
  projectName: string;
  projectAuthority: string; // e.g. "NHAI", "Municipal Works"
  permitNumber?: string;
  
  // Damage details
  damagedAssetType: 'water' | 'sewer' | 'gas' | 'electric' | 'telecom';
  damagedAssetId: string;
  damageDescription: string;
  estimatedRepairCost: number; // INR
  
  // Evidence
  photos: string[]; // URLs with timestamp
  witnessNames: string[];
  policeReportNumber?: string;
  
  // Resolution
  fineAmount?: number; // INR
  fineStatus: 'pending' | 'issued' | 'paid' | 'disputed' | 'waived';
  repairCompletedDate?: string;
  
  status: 'reported' | 'under-investigation' | 'fine-issued' | 'resolved';
}

// ============================================================================
// "DIG ONCE" PROJECT COORDINATION
// ============================================================================

export type InfrastructureDepartment = 'water' | 'sewer' | 'roads' | 'electric' | 'telecom' | 'gas';

export interface PlannedExcavation {
  id: string;
  projectName: string;
  department: InfrastructureDepartment;
  department_full: string; // "Municipal Water Works", "NHAI", etc.
  
  // Location & scope
  coordinates: Array<[number, number]>; // polyline or polygon
  lengthMeters?: number;
  ward: string;
  roadName: string;
  
  // Timeline
  plannedStartDate: string;
  plannedEndDate: string;
  actualStartDate?: string;
  estimatedDuration: number; // days
  
  // Work type
  workType: 'new-installation' | 'replacement' | 'repair' | 'upgrade' | 'maintenance';
  description: string;
  
  // Coordination
  permitNumber: string;
  permitIssueDate: string;
  coordinationOpportunity: boolean; // can other depts share this trench?
  interestedDepartments: InfrastructureDepartment[];
  sharedTrenchApproved: boolean;
  
  status: 'planned' | 'approved' | 'in-progress' | 'completed' | 'delayed';
}

// ============================================================================
// CREW REPAIR LOG (Mobile App Data)
// ============================================================================

export interface CrewRepairLog {
  id: string; // e.g. "REP-2026-1458"
  repairDate: string;
  completedDate: string;
  
  // Location
  coordinates: [number, number];
  address: string;
  geoAccuracyMeters: number;
  
  // Asset
  assetId: string;
  assetType: 'pipe' | 'valve' | 'hydrant' | 'meter' | 'tank';
  pipeMaterial?: string;
  pipeDiameterMm?: number;
  pipeAge?: number;
  
  // Failure cause
  failureCause: 'corrosion' | 'joint-failure' | 'pressure-surge' | 'excavation-damage' | 'age' | 'freezing' | 'manufacturing-defect' | 'unknown';
  failureDescription: string;
  
  // Repair details
  repairType: 'clamp' | 'cut-and-replace' | 'joint-seal' | 'valve-replacement' | 'temporary-patch' | 'other';
  repairDuration: number; // minutes
  crewSize: number;
  materialsUsed: string[];
  
  // Evidence
  beforePhotos: string[];
  afterPhotos: string[];
  
  // Crew
  crewLeadName: string;
  crewLeadId: string;
  crewMembers: string[];
  
  // Learning
  lessonsLearned?: string;
  preventativeSuggestion?: string;
}

// ============================================================================
// PAPER RECORD DIGITIZATION
// ============================================================================

export interface DigitizedRecord {
  id: string;
  recordType: 'map' | 'register' | 'as-built' | 'inspection-log' | 'complaint-log';
  originalDocumentDate?: string;
  scanDate: string;
  scannedBy: string;
  
  // Source
  originalDocumentId?: string;
  archiveLocation: string; // "Ward 12 Office, Cabinet 3, Shelf 2"
  documentCondition: 'excellent' | 'good' | 'fair' | 'poor' | 'fragile';
  
  // Digital assets
  scanImageUrl: string;
  processedImageUrl?: string;
  ocrText?: string;
  
  // Georeferencing (for maps)
  georeferenced: boolean;
  controlPoints?: Array<{ imageX: number; imageY: number; lat: number; lng: number }>;
  projectionSystem?: string;
  
  // Extracted data
  assetsExtracted: Array<{
    type: string;
    coordinates: [number, number];
    attributes: Record<string, any>;
  }>;
  
  // Quality
  accuracyRating: 'high' | 'medium' | 'low' | 'uncertain';
  verifiedBy?: string;
  verificationDate?: string;
  
  status: 'scanned' | 'georeferenced' | 'extracted' | 'verified' | 'published';
}

// ============================================================================
// CITIZEN REPORTING
// ============================================================================

export interface CitizenReport {
  id: string; // e.g. "CIT-2026-3421"
  reportDate: string;
  
  // Location
  coordinates: [number, number];
  locationAccuracyMeters: number;
  address: string;
  ward: string;
  landmark?: string;
  
  // Reporter
  reporterName: string;
  reporterPhone: string;
  reporterConsent: boolean; // consent to follow-up
  
  // Issue
  issueType: ComplaintCategory;
  description: string;
  severity: 'emergency' | 'urgent' | 'normal';
  
  // Evidence
  photos: string[]; // citizen-uploaded
  timestamp: string;
  
  // Status & response
  status: ComplaintStatus;
  acknowledgmentSent: boolean;
  linkedComplaintId?: string; // created from this report
  responseMessage?: string;
  resolvedDate?: string;
  
  // Validation
  verified: boolean;
  verifiedBy?: string;
  validReport: boolean; // false if spam/duplicate
}

// ============================================================================
// WARD STATUS DASHBOARD (Public-facing)
// ============================================================================

export interface WardSupplyStatus {
  wardNumber: string;
  wardName: string;
  population: number;
  households: number;
  
  // Current supply
  supplyStatus: 'normal' | 'reduced' | 'interrupted' | 'scheduled-cutoff';
  currentSupplyHours: number; // hours per day
  normalSupplyHours: number;
  nextSupplyTime?: string;
  
  // Active issues
  activeComplaints: number;
  avgResolutionTime: number; // days
  burstsToday: number;
  scheduledMaintenance: Array<{
    location: string;
    startTime: string;
    endTime: string;
    affectedAreas: string[];
  }>;
  
  // Repairs in progress
  openRepairs: Array<{
    id: string;
    location: string;
    type: string;
    startedDate: string;
    estimatedCompletion: string;
  }>;
  
  // Quality
  lastQualityTest?: string;
  qualityStatus: 'safe' | 'caution' | 'boil-advisory';
  
  lastUpdated: string;
}
