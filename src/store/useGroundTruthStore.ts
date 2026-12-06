import { create } from 'zustand';
import { getWardOfficer } from '@/lib/constants/wardOfficers';
import type { FaultRepairEvent } from '@/lib/engines/faultHistory';
import {
  evaluateSingleSegmentStress,
  type CompactSegmentStressResult,
  type StressTestGlobalSummary,
} from '@/lib/engines/stressTestEngine';
import {
  evaluateFull250StressSuite,
  type StressSuiteReport,
} from '@/lib/engines/stressSuite250';
import type {
  FacilityHub,
  GraphTwinMeta,
  TruthViewMode,
  UndergroundSegment,
  UtilityLayer,
  VerticalRiser,
} from '@/types/groundtruth';

const UTILITIES: UtilityLayer[] = ['water', 'sewage', 'electricity', 'gas', 'telecom'];
const STORAGE_KEY = 'terralens_ops_v1';
export const APP_REFERENCE_DATE = '2026-12-07';

export interface CrewDispatchRecord {
  id: string;
  segmentId: string;
  streetName: string;
  wardNumber: number;
  officerName: string;
  officerId: string;
  message: string;
  attachmentName: string | null;
  attachmentSizeKb: number | null;
  signatureDataUrl: string;
  signedAtIso: string;
}

export interface LodgedComplaint {
  id: string;
  segmentId: string;
  streetName: string;
  wardNumber: number;
  officerName: string;
  officerId: string;
  category: 'missed_inspection' | 'crew_dispatch' | 'patchwork_hazard' | 'manual_report';
  title: string;
  description: string;
  dueDate?: string;
  createdAt: string;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  attachmentName?: string | null;
  signatureDataUrl?: string | null;
}

export interface PipelineSegmentPatch {
  meanDepthM?: number;
  diameterMm?: number;
  material?: string;
  streetName?: string;
  isAbandoned?: boolean;
  hasRecordedDrift?: boolean;
  lateralShiftLon?: number;
  lastInspection?: string;
  nextInspectionDue?: string;
}

export interface PipelineMapUpdateRecord {
  id: string;
  segmentId: string;
  streetName: string;
  wardNumber: number;
  updatedByOfficer: string;
  timestamp: string;
  changesSummary: string;
  patch: PipelineSegmentPatch;
}

const SEED_COMPLAINTS: LodgedComplaint[] = [
  {
    id: 'CMP-2026-3401',
    segmentId: 'W-1042',
    streetName: 'Hamidia Road / Ward 34',
    wardNumber: 34,
    officerName: getWardOfficer(34).name,
    officerId: getWardOfficer(34).officerId,
    category: 'missed_inspection',
    title: 'Auto-Escalated: Missed Subsurface Inspection Deadline',
    description:
      'Scheduled leak & joint audit due 2026-11-28 was missed. Automatic accountability complaint lodged against assigned Ward Nodal Officer.',
    dueDate: '2026-11-28',
    createdAt: '2026-11-29 09:00 IST',
    status: 'ACTIVE',
  },
  {
    id: 'CMP-2026-1208',
    segmentId: 'G-3081',
    streetName: 'MP Nagar Zone II Corridor',
    wardNumber: 45,
    officerName: getWardOfficer(45).name,
    officerId: getWardOfficer(45).officerId,
    category: 'patchwork_hazard',
    title: 'Repeated Patchwork Clamps Requiring Permanent Replacement',
    description:
      'Two temporary mechanical band clamps logged after backhoe strikes; elevated fatigue failure probability predicted.',
    createdAt: '2026-12-04 14:20 IST',
    status: 'ACTIVE',
  },
  {
    id: 'CMP-2026-0003',
    segmentId: 'E-80799',
    streetName: 'Ravindra Nath Tagore Marg · Ward 34',
    wardNumber: 34,
    officerName: getWardOfficer(34).name,
    officerId: getWardOfficer(34).officerId,
    category: 'manual_report',
    title: 'CEA 11kV / Aerial Fiber Sag Violation (<1.20m Minimum)',
    description:
      'Aerial OFC drop sits 0.63 m below live 11kV ACSR phase feeder; immediate pole bracket re-tensioning ordered.',
    dueDate: '2026-12-20',
    createdAt: '2026-12-05 11:15 IST',
    status: 'ACKNOWLEDGED',
  },
];

interface GroundTruthState {
  meta: GraphTwinMeta | null;
  segmentsByUtility: Record<UtilityLayer, UndergroundSegment[]>;
  segmentsById: Map<string, UndergroundSegment>;
  risers: VerticalRiser[];
  hubs: FacilityHub[];
  loadedUtilities: Record<UtilityLayer, boolean>;
  loadingStatus: string;
  loadError: string | null;

  visibleUtilities: Record<UtilityLayer, boolean>;
  showRisers: boolean;
  showRiskHeatmap: boolean;
  verticalExaggeration: number; // 1x..10x (default 5x)
  depthFocusM: number | null;
  globeAlpha: number;
  truthView: TruthViewMode;
  selectedWardFilter: number | null;

  hoveredSegmentId: string | null;
  hoverScreenPos: { x: number; y: number } | null;
  selectedSegmentId: string | null;
  crossSectionModalOpen: boolean;
  flyToNonce: number;
  resetCameraNonce: number;
  mapRevision: number;

  // Operations: Dispatches, Complaints, Map Updates, Repair Histories & Overdue Audit
  opsHydrated: boolean;
  dispatchedCrewIds: string[];
  dispatchRecords: CrewDispatchRecord[];
  lodgedComplaints: LodgedComplaint[];
  customRepairsById: Record<string, FaultRepairEvent[]>;
  mapOverridesById: Record<string, PipelineSegmentPatch>;
  mapUpdates: PipelineMapUpdateRecord[];

  // Shared Modal Triggers
  activeDispatchTarget: {
    segmentId: string;
    streetName: string;
    wardNumber: number;
    material: string;
    riskScore: number;
  } | null;
  activeMapUpdateTarget: {
    segmentId: string;
    streetName: string;
    wardNumber: number;
    meanDepthM: number;
    diameterMm: number;
    material: string;
    isAbandoned: boolean;
    hasRecordedDrift: boolean;
  } | null;
  complaintsModalOpen: boolean;
  stressModalOpen: boolean;
  stressRedMapActive: boolean;
  stressResultsById: Map<string, CompactSegmentStressResult>;
  stressEarliest10k: CompactSegmentStressResult[];
  stressFailureWaves: UndergroundSegment[][];
  stressSuiteReport: StressSuiteReport | null;
  stressSummary: StressTestGlobalSummary;

  loadGraphTwin: () => Promise<void>;
  hydrateOpsState: () => void;
  toggleUtility: (u: UtilityLayer) => void;
  setShowRisers: (v: boolean) => void;
  setShowRiskHeatmap: (v: boolean) => void;
  setVerticalExaggeration: (v: number) => void;
  setDepthFocusM: (v: number | null) => void;
  setGlobeAlpha: (v: number) => void;
  setTruthView: (mode: TruthViewMode) => void;
  setSelectedWardFilter: (wardNum: number | null) => void;
  setHoveredSegment: (id: string | null, pos: { x: number; y: number } | null) => void;
  selectSegment: (id: string | null, flyTo?: boolean) => void;
  setCrossSectionModalOpen: (v: boolean) => void;
  triggerCameraReset: () => void;

  // Dispatch, Complaint, Map Update & Fault Repair actions
  openDispatchModal: (target: GroundTruthState['activeDispatchTarget']) => void;
  openMapUpdateModal: (target: GroundTruthState['activeMapUpdateTarget']) => void;
  setComplaintsModalOpen: (v: boolean) => void;
  submitCrewDispatch: (payload: Omit<CrewDispatchRecord, 'id' | 'signedAtIso'>) => void;
  ensureMissedInspectionComplaint: (params: {
    segmentId: string;
    streetName: string;
    wardNumber: number;
    dueDate: string;
  }) => boolean;
  lodgeManualComplaint: (
    payload: Omit<LodgedComplaint, 'id' | 'createdAt' | 'status'>
  ) => void;
  updateComplaintStatus: (id: string, status: LodgedComplaint['status']) => void;
  addFaultRepairLog: (segmentId: string, event: Omit<FaultRepairEvent, 'id'>) => void;
  applyPipelineMapUpdate: (
    segmentId: string,
    streetName: string,
    wardNumber: number,
    patch: PipelineSegmentPatch,
    summary: string
  ) => void;
  setStressModalOpen: (v: boolean) => void;
  setStressRedMapActive: (v: boolean) => void;
  skipStressWaveToEnd: () => void;
  runCitywideStressTest: () => void;
  resetStressTest: () => void;
}

type RawSegmentRow = [
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number[],
  number,
  string,
  number,
];

type RawRiserRow = [number, number, number, number, number, number];

let loadStarted = false;
let activeStressToken = 0;
let finishStressRampImmediately: (() => void) | null = null;

function createIdleStressSummary(): StressTestGlobalSummary {
  return {
    status: 'idle',
    progressPct: 0,
    currentLoadMultiplier: 1.0,
    testedCount: 0,
    totalCount: 0,
    failedCountAtCurrentLoad: 0,
    earlyFragileCount: 0,
    moderateCount: 0,
    resilientCount: 0,
    activeWaveIndex: 0,
    totalWaves: 12,
    currentWaveTitle: 'Idle — Click Test on Stress to launch live progressive failure simulation',
    conditionsEvaluated: 0,
    cohortByUtility: {
      water: { total: 0, earlyFail: 0, avgFailX: 0 },
      sewage: { total: 0, earlyFail: 0, avgFailX: 0 },
      electricity: { total: 0, earlyFail: 0, avgFailX: 0 },
      gas: { total: 0, earlyFail: 0, avgFailX: 0 },
      telecom: { total: 0, earlyFail: 0, avgFailX: 0 },
    },
    earliestFailures: [],
    curvePoints: [],
    ranAtTimestamp: null,
  };
}

function persistOps(st: Pick<GroundTruthState, 'dispatchRecords' | 'lodgedComplaints' | 'customRepairsById' | 'mapOverridesById' | 'mapUpdates'>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function applyPatchToSeg(seg: UndergroundSegment, patch: PipelineSegmentPatch): UndergroundSegment {
  const newDepth = patch.meanDepthM ?? seg.meanDepthM;
  const depthDelta = newDepth - seg.meanDepthM;
  const lonShift = patch.lateralShiftLon ?? 0;

  let nextPts = seg.pts3D;
  if (Math.abs(depthDelta) > 0.001 || Math.abs(lonShift) > 1e-7) {
    nextPts = [...seg.pts3D];
    for (let i = 0; i < nextPts.length; i += 3) {
      nextPts[i] = nextPts[i] + lonShift;
      nextPts[i + 2] = nextPts[i + 2] + depthDelta;
    }
  }

  return {
    ...seg,
    meanDepthM: newDepth,
    diameterMm: patch.diameterMm ?? seg.diameterMm,
    material: patch.material ?? seg.material,
    streetName: patch.streetName ?? seg.streetName,
    isAbandoned: patch.isAbandoned ?? seg.isAbandoned,
    hasRecordedDrift: patch.hasRecordedDrift ?? seg.hasRecordedDrift,
    pts3D: nextPts,
  };
}

export const useGroundTruthStore = create<GroundTruthState>((set, get) => ({
  meta: null,
  segmentsByUtility: {
    water: [],
    sewage: [],
    electricity: [],
    gas: [],
    telecom: [],
  },
  segmentsById: new Map(),
  risers: [],
  hubs: [],
  loadedUtilities: {
    water: false,
    sewage: false,
    electricity: false,
    gas: false,
    telecom: false,
  },
  loadingStatus: 'Loading Bhopal 3D graph topology...',
  loadError: null,

  visibleUtilities: {
    water: true,
    sewage: true,
    electricity: true,
    gas: true,
    telecom: true,
  },
  showRisers: true,
  showRiskHeatmap: false,
  verticalExaggeration: 5,
  depthFocusM: null,
  globeAlpha: 0.25,
  truthView: 'ground_truth',
  selectedWardFilter: null,

  hoveredSegmentId: null,
  hoverScreenPos: null,
  selectedSegmentId: null,
  crossSectionModalOpen: false,
  flyToNonce: 0,
  resetCameraNonce: 0,
  mapRevision: 0,

  opsHydrated: false,
  dispatchedCrewIds: [],
  dispatchRecords: [],
  lodgedComplaints: SEED_COMPLAINTS,
  customRepairsById: {},
  mapOverridesById: {},
  mapUpdates: [],

  activeDispatchTarget: null,
  activeMapUpdateTarget: null,
  complaintsModalOpen: false,
  stressModalOpen: false,
  stressRedMapActive: false,
  stressResultsById: new Map(),
  stressEarliest10k: [],
  stressFailureWaves: [],
  stressSuiteReport: null,
  stressSummary: createIdleStressSummary(),

  hydrateOpsState: () => {
    if (get().opsHydrated || typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        set({ opsHydrated: true });
        return;
      }
      const parsed = JSON.parse(raw);
      const dispatches: CrewDispatchRecord[] = parsed.dispatchRecords || [];
      const complaints: LodgedComplaint[] =
        Array.isArray(parsed.lodgedComplaints) && parsed.lodgedComplaints.length > 0
          ? parsed.lodgedComplaints
          : SEED_COMPLAINTS;
      const overrides: Record<string, PipelineSegmentPatch> = parsed.mapOverridesById || {};

      set((st) => {
        const nextMap = new Map(st.segmentsById);
        for (const [id, patch] of Object.entries(overrides)) {
          const existing = nextMap.get(id);
          if (existing) nextMap.set(id, applyPatchToSeg(existing, patch));
        }
        return {
          opsHydrated: true,
          dispatchRecords: dispatches,
          dispatchedCrewIds: dispatches.map((d) => d.segmentId),
          lodgedComplaints: complaints,
          customRepairsById: parsed.customRepairsById || {},
          mapOverridesById: overrides,
          mapUpdates: parsed.mapUpdates || [],
          segmentsById: nextMap,
        };
      });
    } catch {
      set({ opsHydrated: true });
    }
  },

  loadGraphTwin: async () => {
    get().hydrateOpsState();
    if (loadStarted) return;
    loadStarted = true;
    try {
      const metaRes = await fetch('/data/bhopal/twin_meta.json');
      if (!metaRes.ok) throw new Error(`HTTP ${metaRes.status} loading twin_meta.json`);
      const meta = (await metaRes.json()) as GraphTwinMeta;
      set({ meta, loadingStatus: `Streaming ${meta.totalSegments.toLocaleString()} conduits across ${meta.wardsCovered} wards...` });

      const segMap = new Map<string, UndergroundSegment>();

      await Promise.all([
        ...UTILITIES.map(async (u) => {
          const r = await fetch(`/data/bhopal/twin_${u}.json`);
          if (!r.ok) throw new Error(`HTTP ${r.status} loading twin_${u}.json`);
          const data = (await r.json()) as { segments: RawSegmentRow[] };
          const parsed: UndergroundSegment[] = new Array(data.segments.length);
          const overrides = get().mapOverridesById;

          for (let i = 0; i < data.segments.length; i++) {
            const row = data.segments[i];
            let seg: UndergroundSegment = {
              id: row[0],
              utility: u,
              uNode: row[2],
              vNode: row[3],
              isTrunk: row[4] === 1,
              isAbandoned: row[5] === 1,
              wardNumber: row[6],
              eraIndex: row[7],
              eraLabel: meta.eraLabels[row[7]] || 'Mixed Era',
              installYear: row[8],
              diameterMm: row[9],
              material: meta.materials[row[10]] || 'Standard',
              riskScore: row[11],
              meanDepthM: row[12],
              pts3D: row[13],
              hasRecordedDrift: row[14] === 1,
              streetName: row[15] || `Ward ${row[6]} Corridor`,
              lengthM: row[16],
            };
            if (overrides[seg.id]) {
              seg = applyPatchToSeg(seg, overrides[seg.id]);
            }
            parsed[i] = seg;
            segMap.set(seg.id, seg);
          }
          set((st) => ({
            segmentsByUtility: { ...st.segmentsByUtility, [u]: parsed },
            loadedUtilities: { ...st.loadedUtilities, [u]: true },
            segmentsById: segMap,
          }));
        }),
        (async () => {
          const r = await fetch('/data/bhopal/twin_risers.json');
          if (!r.ok) return;
          const d = (await r.json()) as { risers: RawRiserRow[] };
          const kinds: VerticalRiser['kind'][] = ['manhole', 'valve', 'junction'];
          const parsedRisers: VerticalRiser[] = d.risers.map((row) => ({
            lon: row[0],
            lat: row[1],
            zBottomM: row[2],
            zTopM: row[3],
            utility: UTILITIES[row[4]] || 'water',
            kind: kinds[row[5]] || 'junction',
          }));
          set({ risers: parsedRisers });
        })(),
        (async () => {
          const r = await fetch('/data/bhopal/twin_hubs.json');
          if (!r.ok) return;
          const d = (await r.json()) as { hubs: FacilityHub[] };
          set({ hubs: d.hubs || [] });
        })(),
      ]);

      set({ loadingStatus: '' });
    } catch (err) {
      loadStarted = false;
      set({ loadError: err instanceof Error ? err.message : 'Failed to load graph twin' });
    }
  },

  toggleUtility: (u) =>
    set((st) => ({
      visibleUtilities: { ...st.visibleUtilities, [u]: !st.visibleUtilities[u] },
    })),

  setShowRisers: (v) => set({ showRisers: v }),
  setShowRiskHeatmap: (v) => set({ showRiskHeatmap: v }),
  setVerticalExaggeration: (v) => set({ verticalExaggeration: Math.max(1, Math.min(10, v)) }),
  setDepthFocusM: (v) => set({ depthFocusM: v }),
  setGlobeAlpha: (v) => set({ globeAlpha: Math.max(0.05, Math.min(0.6, v)) }),
  setTruthView: (mode) => set({ truthView: mode }),
  setSelectedWardFilter: (wardNum) => set({ selectedWardFilter: wardNum }),
  setHoveredSegment: (id, pos) => set({ hoveredSegmentId: id, hoverScreenPos: pos }),
  selectSegment: (id, flyTo = false) =>
    set((st) => ({
      selectedSegmentId: id,
      crossSectionModalOpen: Boolean(id),
      flyToNonce: flyTo && id ? st.flyToNonce + 1 : st.flyToNonce,
    })),
  setCrossSectionModalOpen: (v) => set({ crossSectionModalOpen: v }),
  triggerCameraReset: () => set((st) => ({ resetCameraNonce: st.resetCameraNonce + 1 })),

  openDispatchModal: (target) => set({ activeDispatchTarget: target }),
  openMapUpdateModal: (target) => set({ activeMapUpdateTarget: target }),
  setComplaintsModalOpen: (v) => set({ complaintsModalOpen: v }),

  submitCrewDispatch: (payload) =>
    set((st) => {
      const nowStr = new Date().toLocaleString('en-IN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
      const rec: CrewDispatchRecord = {
        ...payload,
        id: `DSP-${Date.now().toString().slice(-6)}`,
        signedAtIso: `${nowStr} IST`,
      };
      const complaintEntry: LodgedComplaint = {
        id: `CMP-${Date.now().toString().slice(-5)}`,
        segmentId: payload.segmentId,
        streetName: payload.streetName,
        wardNumber: payload.wardNumber,
        officerName: payload.officerName,
        officerId: payload.officerId,
        category: 'crew_dispatch',
        title: `Crew Inspection Dispatched · Signed Work Order`,
        description: payload.message || 'Field crew dispatched with Ward Officer digital sign-off.',
        createdAt: `${nowStr} IST`,
        status: 'ACKNOWLEDGED',
        attachmentName: payload.attachmentName,
        signatureDataUrl: payload.signatureDataUrl,
      };
      const next = {
        dispatchedCrewIds: st.dispatchedCrewIds.includes(payload.segmentId)
          ? st.dispatchedCrewIds
          : [...st.dispatchedCrewIds, payload.segmentId],
        dispatchRecords: [rec, ...st.dispatchRecords],
        lodgedComplaints: [complaintEntry, ...st.lodgedComplaints],
        activeDispatchTarget: null,
      };
      persistOps({ ...st, ...next });
      return next;
    }),

  ensureMissedInspectionComplaint: ({ segmentId, streetName, wardNumber, dueDate }) => {
    if (!dueDate || dueDate >= APP_REFERENCE_DATE) return false;
    const st = get();
    const alreadyExists = st.lodgedComplaints.some(
      (c) => c.segmentId === segmentId && c.category === 'missed_inspection'
    );
    if (alreadyExists) return false;
    const officer = getWardOfficer(wardNumber);
    const entry: LodgedComplaint = {
      id: `CMP-AUTO-${segmentId.replace(/[^A-Z0-9]/gi, '').slice(-6)}`,
      segmentId,
      streetName,
      wardNumber,
      officerName: officer.name,
      officerId: officer.officerId,
      category: 'missed_inspection',
      title: 'Auto-Registered: Missed Mandatory Inspection Date',
      description: `Due inspection deadline (${dueDate}) lapsed without verified clearance update. Automated complaint filed against ${officer.name} (${officer.officerId}).`,
      dueDate,
      createdAt: `${APP_REFERENCE_DATE} 00:05 IST`,
      status: 'ACTIVE',
    };
    const nextComplaints = [entry, ...st.lodgedComplaints];
    set({ lodgedComplaints: nextComplaints });
    persistOps({ ...st, lodgedComplaints: nextComplaints });
    return true;
  },

  lodgeManualComplaint: (payload) =>
    set((st) => {
      const nowStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const entry: LodgedComplaint = {
        ...payload,
        id: `CMP-${Date.now().toString().slice(-6)}`,
        createdAt: `${APP_REFERENCE_DATE} ${nowStr} IST`,
        status: 'ACTIVE',
      };
      const nextComplaints = [entry, ...st.lodgedComplaints];
      persistOps({ ...st, lodgedComplaints: nextComplaints });
      return { lodgedComplaints: nextComplaints };
    }),

  updateComplaintStatus: (id, status) =>
    set((st) => {
      const nextComplaints = st.lodgedComplaints.map((c) => (c.id === id ? { ...c, status } : c));
      persistOps({ ...st, lodgedComplaints: nextComplaints });
      return { lodgedComplaints: nextComplaints };
    }),

  addFaultRepairLog: (segmentId, event) =>
    set((st) => {
      const prev = st.customRepairsById[segmentId] || [];
      const newEvent: FaultRepairEvent = {
        ...event,
        id: `FLT-USR-${Date.now().toString().slice(-5)}`,
      };
      const nextRepairs = {
        ...st.customRepairsById,
        [segmentId]: [newEvent, ...prev],
      };
      let nextComplaints = st.lodgedComplaints;
      if (newEvent.repairQuality === 'patchwork') {
        const seg = st.segmentsById.get(segmentId);
        const wardNum = seg?.wardNumber ?? 12;
        const officer = getWardOfficer(wardNum);
        nextComplaints = [
          {
            id: `CMP-PW-${Date.now().toString().slice(-5)}`,
            segmentId,
            streetName: seg?.streetName ?? segmentId,
            wardNumber: wardNum,
            officerName: officer.name,
            officerId: officer.officerId,
            category: 'patchwork_hazard',
            title: 'Auto-Flagged Temporary Patchwork Repair',
            description: `${newEvent.faultType} patched using "${newEvent.fixMethod}". Scheduled permanent replacement required.`,
            createdAt: `${APP_REFERENCE_DATE} LIVE`,
            status: 'ACTIVE',
          },
          ...st.lodgedComplaints,
        ];
      }
      persistOps({ ...st, customRepairsById: nextRepairs, lodgedComplaints: nextComplaints });
      return {
        customRepairsById: nextRepairs,
        lodgedComplaints: nextComplaints,
        mapRevision: st.mapRevision + 1,
      };
    }),

  applyPipelineMapUpdate: (segmentId, streetName, wardNumber, patch, summary) =>
    set((st) => {
      const nextMap = new Map(st.segmentsById);
      const existing = nextMap.get(segmentId);
      if (existing) {
        const updated = applyPatchToSeg(existing, patch);
        nextMap.set(segmentId, updated);
        // Keep backing utility array in sync cleanly without triggering a full bin rebuild
        const arr = st.segmentsByUtility[existing.utility];
        const idx = arr.findIndex((x) => x.id === segmentId);
        if (idx >= 0) arr[idx] = updated;
      }

      const nextOverrides = {
        ...st.mapOverridesById,
        [segmentId]: { ...(st.mapOverridesById[segmentId] || {}), ...patch },
      };

      const officer = getWardOfficer(wardNumber);
      const updRec: PipelineMapUpdateRecord = {
        id: `MAP-${Date.now().toString().slice(-6)}`,
        segmentId,
        streetName: patch.streetName ?? streetName,
        wardNumber,
        updatedByOfficer: officer.name,
        timestamp: `${APP_REFERENCE_DATE} LIVE`,
        changesSummary: summary,
        patch,
      };

      const nextUpdates = [updRec, ...st.mapUpdates];
      persistOps({ ...st, mapOverridesById: nextOverrides, mapUpdates: nextUpdates });

      return {
        segmentsById: nextMap,
        mapOverridesById: nextOverrides,
        mapUpdates: nextUpdates,
        mapRevision: st.mapRevision + 1,
        activeMapUpdateTarget: null,
      };
    }),

  setStressModalOpen: (v) => set({ stressModalOpen: v }),

  setStressRedMapActive: (v) => set({ stressRedMapActive: v }),

  resetStressTest: () => {
    activeStressToken++;
    finishStressRampImmediately = null;
    set((st) => ({
      stressModalOpen: false,
      stressRedMapActive: false,
      stressResultsById: new Map(),
      stressEarliest10k: [],
      stressFailureWaves: [],
      stressSuiteReport: null,
      stressSummary: createIdleStressSummary(),
      mapRevision: st.mapRevision + 1,
    }));
  },

  skipStressWaveToEnd: () => {
    if (finishStressRampImmediately) {
      finishStressRampImmediately();
    }
  },

  runCitywideStressTest: () => {
    const state = get();
    const allSegments = Array.from(state.segmentsById.values());
    const totalCount = allSegments.length;
    if (totalCount === 0) return;

    const token = ++activeStressToken;
    finishStressRampImmediately = null;
    const customRepairs = state.customRepairsById;
    const batchSize = 18000;
    const allResults: CompactSegmentStressResult[] = [];
    const resultsMap = new Map<string, CompactSegmentStressResult>();

    const runningEarlyHeap: CompactSegmentStressResult[] = [];
    let cursor = 0;

    set({
      stressModalOpen: false,
      stressRedMapActive: true,
      stressFailureWaves: [],
      stressSummary: {
        ...createIdleStressSummary(),
        status: 'running',
        totalCount,
        totalWaves: 12,
        activeWaveIndex: 0,
        currentWaveTitle: 'Evaluating 6 physical axes & 250 benchmark conditions across city graph...',
        conditionsEvaluated: 0,
        currentLoadMultiplier: 1.0,
        progressPct: 2,
      },
    });

    const stepEvalBatch = () => {
      if (token !== activeStressToken) return;

      const end = Math.min(cursor + batchSize, totalCount);
      for (let i = cursor; i < end; i++) {
        const seg = allSegments[i];
        const res = evaluateSingleSegmentStress(seg, customRepairs[seg.id] || []);
        allResults.push(res);
        resultsMap.set(seg.id, res);
        if (res.firstFailMultiplier <= 1.38 && runningEarlyHeap.length < 180) {
          runningEarlyHeap.push(res);
        }
      }
      cursor = end;
      const evalPct = Math.max(3, Math.round((cursor / totalCount) * 14));
      runningEarlyHeap.sort((a, b) => a.firstFailMultiplier - b.firstFailMultiplier);

      set((st) => ({
        stressSummary: {
          ...st.stressSummary,
          status: 'running',
          testedCount: cursor,
          totalCount,
          progressPct: evalPct,
          currentLoadMultiplier: 1.0,
          earliestFailures: runningEarlyHeap.slice(0, 60),
        },
      }));

      if (cursor < totalCount) {
        setTimeout(stepEvalBatch, 16);
        return;
      }

      // Phase 2: Global ranking + cohort analytics + 250-condition matrix evaluation
      allResults.sort((a, b) => {
        if (a.firstFailMultiplier !== b.firstFailMultiplier) {
          return a.firstFailMultiplier - b.firstFailMultiplier;
        }
        return b.stressRiskDelta - a.stressRiskDelta;
      });

      const cohortAcc: Record<UtilityLayer, { total: number; earlyFail: number; sumX: number }> = {
        water: { total: 0, earlyFail: 0, sumX: 0 },
        sewage: { total: 0, earlyFail: 0, sumX: 0 },
        electricity: { total: 0, earlyFail: 0, sumX: 0 },
        gas: { total: 0, earlyFail: 0, sumX: 0 },
        telecom: { total: 0, earlyFail: 0, sumX: 0 },
      };

      let earlyFragileCount = 0;
      let moderateCount = 0;
      let resilientCount = 0;

      const stepCount = 27;
      const curveBuckets = new Array<number>(stepCount).fill(0);

      for (let i = 0; i < allResults.length; i++) {
        const res = allResults[i];
        res.rank = i + 1;
        const c = cohortAcc[res.utility];
        c.total++;
        c.sumX += res.firstFailMultiplier;
        if (res.firstFailMultiplier <= 1.4) {
          earlyFragileCount++;
          c.earlyFail++;
        } else if (res.firstFailMultiplier <= 2.0) {
          moderateCount++;
        } else {
          resilientCount++;
        }

        const bucketIdx = Math.min(
          stepCount - 1,
          Math.max(0, Math.ceil((res.firstFailMultiplier - 1.0) / 0.1))
        );
        curveBuckets[bucketIdx]++;
      }

      let cumulativeFailed = 0;
      const fullCurve: { loadX: number; failedPct: number }[] = [];
      for (let b = 0; b < stepCount; b++) {
        cumulativeFailed += curveBuckets[b];
        fullCurve.push({
          loadX: Number((1.0 + b * 0.1).toFixed(2)),
          failedPct: Number(((cumulativeFailed / totalCount) * 100).toFixed(1)),
        });
      }

      const cohortByUtility = {
        water: {
          total: cohortAcc.water.total,
          earlyFail: cohortAcc.water.earlyFail,
          avgFailX: cohortAcc.water.total ? Number((cohortAcc.water.sumX / cohortAcc.water.total).toFixed(2)) : 0,
        },
        sewage: {
          total: cohortAcc.sewage.total,
          earlyFail: cohortAcc.sewage.earlyFail,
          avgFailX: cohortAcc.sewage.total ? Number((cohortAcc.sewage.sumX / cohortAcc.sewage.total).toFixed(2)) : 0,
        },
        electricity: {
          total: cohortAcc.electricity.total,
          earlyFail: cohortAcc.electricity.earlyFail,
          avgFailX: cohortAcc.electricity.total
            ? Number((cohortAcc.electricity.sumX / cohortAcc.electricity.total).toFixed(2))
            : 0,
        },
        gas: {
          total: cohortAcc.gas.total,
          earlyFail: cohortAcc.gas.earlyFail,
          avgFailX: cohortAcc.gas.total ? Number((cohortAcc.gas.sumX / cohortAcc.gas.total).toFixed(2)) : 0,
        },
        telecom: {
          total: cohortAcc.telecom.total,
          earlyFail: cohortAcc.telecom.earlyFail,
          avgFailX: cohortAcc.telecom.total ? Number((cohortAcc.telecom.sumX / cohortAcc.telecom.total).toFixed(2)) : 0,
        },
      };

      const latestState = get();
      const suiteReport = evaluateFull250StressSuite({
        segmentsByUtility: latestState.segmentsByUtility,
        stressResultsById: resultsMap,
        risers: latestState.risers,
        hubs: latestState.hubs,
      });

      // Partition sorted conduits into 12 ordered red-map waves (earliest failing hotspots ignite FIRST)
      const waveBoundaries = [0.03, 0.07, 0.13, 0.21, 0.30, 0.40, 0.51, 0.62, 0.73, 0.84, 0.93, 1.0];
      const waves: UndergroundSegment[][] = [];
      let prevIdx = 0;
      for (const frac of waveBoundaries) {
        const endIdx = Math.min(allResults.length, Math.round(frac * allResults.length));
        const waveSegs: UndergroundSegment[] = [];
        for (let k = prevIdx; k < endIdx; k++) {
          const s = latestState.segmentsById.get(allResults[k].segmentId);
          if (s) waveSegs.push(s);
        }
        waves.push(waveSegs);
        prevIdx = endIdx;
      }

      // Attach full computed tables immediately so hovering/clicking any turning-red pipe shows live data!
      set((st) => ({
        stressResultsById: resultsMap,
        stressEarliest10k: allResults.slice(0, 10000),
        stressFailureWaves: waves,
        stressSuiteReport: suiteReport,
        mapRevision: st.mapRevision + 1,
      }));

      const waveSpecs = [
        { loadX: 1.12, cond: 22, title: 'Wave 1/12 · W-002 Morning Peak & W-049 Sewer Crossings (Critical Old Hotspots)' },
        { loadX: 1.25, cond: 45, title: 'Wave 2/12 · S-002 10-Yr Storm & S-011 Trunk Surcharge Backups' },
        { loadX: 1.40, cond: 70, title: 'Wave 3/12 · P-002 Heatwave +20% & P-029 45°C Ambient Derating' },
        { loadX: 1.58, cond: 95, title: 'Wave 4/12 · G-020 Shallow Cover Dig-Ins & G-031 Cast-Iron Microcracks' },
        { loadX: 1.78, cond: 118, title: 'Wave 5/12 · T-013 Metro Excavations & T-005 Shared-Duct Cuts' },
        { loadX: 2.00, cond: 142, title: 'Wave 6/12 · W-013 Pump Restart Surge & W-020 Intermittent Hammer' },
        { loadX: 2.25, cond: 165, title: 'Wave 7/12 · S-003 100-Yr Monsoon Cloudburst & Lake Backwater' },
        { loadX: 2.52, cond: 188, title: 'Wave 8/12 · P-003 Heatwave +40% & P-012 Substation N-1 Loss' },
        { loadX: 2.80, cond: 210, title: 'Wave 9/12 · W-050 Power->Pump Cascade & S-050 Indore Contamination' },
        { loadX: 3.08, cond: 228, title: 'Wave 10/12 · W-010 Dual Trunk Bursts & G-010 High-Pressure Rupture' },
        { loadX: 3.35, cond: 242, title: 'Wave 11/12 · P-023 Cable Joint Fatigue & Soil Swell Shear' },
        { loadX: 3.60, cond: 250, title: 'Wave 12/12 · 3.60x Terminal Exhaustion — All Conduits Failed (250/250 Tests)' },
      ];

      const top60 = allResults.slice(0, 60);
      let cumulativeWaveSegs = 0;
      let waveIdx = 0;

      const commitWaveState = (idx: number) => {
        const spec = waveSpecs[idx];
        cumulativeWaveSegs = waves.slice(0, idx + 1).reduce((sum, w) => sum + w.length, 0);
        const isLast = idx === waveSpecs.length - 1;
        const pct = isLast ? 100 : 18 + Math.round(((idx + 1) / waveSpecs.length) * 80);
        const curveSlice = fullCurve.filter((pt) => pt.loadX <= spec.loadX + 0.001);
        const liveEarly = top60.filter((r) => r.firstFailMultiplier <= spec.loadX);

        set({
          stressSummary: {
            status: isLast ? 'completed' : 'running',
            progressPct: pct,
            currentLoadMultiplier: spec.loadX,
            testedCount: totalCount,
            totalCount,
            failedCountAtCurrentLoad: isLast ? totalCount : cumulativeWaveSegs,
            earlyFragileCount,
            moderateCount,
            resilientCount,
            activeWaveIndex: idx + 1,
            totalWaves: 12,
            currentWaveTitle: spec.title,
            conditionsEvaluated: spec.cond,
            cohortByUtility,
            earliestFailures: liveEarly.length > 0 ? liveEarly : top60.slice(0, 12),
            curvePoints: curveSlice,
            ranAtTimestamp: isLast
              ? `${new Date().toLocaleTimeString('en-IN', { hour12: false })} IST`
              : null,
          },
        });
        if (isLast) {
          finishStressRampImmediately = null;
        }
      };

      finishStressRampImmediately = () => {
        if (token !== activeStressToken) return;
        activeStressToken++;
        commitWaveState(waveSpecs.length - 1);
      };

      const stepVisualWave = () => {
        if (token !== activeStressToken) return;
        commitWaveState(waveIdx);
        const isLast = waveIdx === waveSpecs.length - 1;
        waveIdx++;
        if (!isLast) {
          setTimeout(stepVisualWave, 700);
        }
      };

      setTimeout(stepVisualWave, 40);
    };

    setTimeout(stepEvalBatch, 16);
  },
}));
