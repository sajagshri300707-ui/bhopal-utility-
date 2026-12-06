import { create } from 'zustand';
import type {
  FacilityHub,
  GraphTwinMeta,
  TruthViewMode,
  UndergroundSegment,
  UtilityLayer,
  VerticalRiser,
} from '@/types/groundtruth';

const UTILITIES: UtilityLayer[] = ['water', 'sewage', 'electricity', 'gas', 'telecom'];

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
  depthFocusM: number | null; // null = all depths, otherwise -0.5..-8.5 vertical focus slice
  globeAlpha: number; // ~0.25 translucent ground surface
  truthView: TruthViewMode;
  selectedWardFilter: number | null;

  hoveredSegmentId: string | null;
  hoverScreenPos: { x: number; y: number } | null;
  selectedSegmentId: string | null;
  crossSectionModalOpen: boolean;
  flyToNonce: number;
  resetCameraNonce: number;
  dispatchedCrewIds: string[];

  loadGraphTwin: () => Promise<void>;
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
  dispatchCrew: (id: string) => void;
}

type RawSegmentRow = [
  string, // id
  number, // uIdx
  number, // uNode
  number, // vNode
  number, // isTrunk
  number, // isAbandoned
  number, // wardNumber
  number, // eraIdx
  number, // installYear
  number, // diamMm
  number, // matCode
  number, // riskScore
  number, // meanDepthM
  number[], // pts3D
  number, // hasDrift
  string, // streetName
  number, // lenM
];

type RawRiserRow = [number, number, number, number, number, number];

let loadStarted = false;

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
  dispatchedCrewIds: [],

  loadGraphTwin: async () => {
    if (loadStarted) return;
    loadStarted = true;
    try {
      const metaRes = await fetch('/data/bhopal/twin_meta.json');
      if (!metaRes.ok) throw new Error(`HTTP ${metaRes.status} loading twin_meta.json`);
      const meta = (await metaRes.json()) as GraphTwinMeta;
      set({ meta, loadingStatus: `Streaming ${meta.totalSegments.toLocaleString()} conduits across ${meta.wardsCovered} wards...` });

      const segMap = new Map<string, UndergroundSegment>();

      // Stream all 5 utilities + risers in parallel
      await Promise.all([
        ...UTILITIES.map(async (u) => {
          const r = await fetch(`/data/bhopal/twin_${u}.json`);
          if (!r.ok) throw new Error(`HTTP ${r.status} loading twin_${u}.json`);
          const data = (await r.json()) as { segments: RawSegmentRow[] };
          const parsed: UndergroundSegment[] = new Array(data.segments.length);
          for (let i = 0; i < data.segments.length; i++) {
            const row = data.segments[i];
            const seg: UndergroundSegment = {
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
  dispatchCrew: (id) =>
    set((st) => ({
      dispatchedCrewIds: st.dispatchedCrewIds.includes(id)
        ? st.dispatchedCrewIds
        : [...st.dispatchedCrewIds, id],
    })),
}));
