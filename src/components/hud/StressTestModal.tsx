'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileBarChart2,
  Flame,
  Gauge,
  IndianRupee,
  Info,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { UTILITY_BY_ID } from '@/lib/constants/colors';
import { getWardOfficer } from '@/lib/constants/wardOfficers';
import { evaluateSegmentFaultHistory } from '@/lib/engines/faultHistory';
import {
  hydrateSegmentStressDetails,
  STRESS_AXES,
  type CompactSegmentStressResult,
} from '@/lib/engines/stressTestEngine';
import type {
  SuiteLayer,
  SuitePriority,
  SuiteStatus,
} from '@/lib/engines/stressSuite250';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';
import type { UtilityLayer } from '@/types/groundtruth';

const UTILITIES_ORDER: UtilityLayer[] = ['water', 'sewage', 'electricity', 'gas', 'telecom'];
const SUITE_LAYERS: SuiteLayer[] = ['Water', 'Sewer', 'Power', 'Gas', 'Telecom'];

type ReportTab = 'summary' | 'matrix250' | 'pipes' | 'playbook' | 'earliest10k';
const TEN_K_PAGE_SIZE = 50;

function tierBadgeStyle(tier: string) {
  if (tier === 'FIRST-TO-FAIL') return 'border-rose-500/60 bg-rose-950/55 text-rose-200';
  if (tier === 'EARLY FRAGILE') return 'border-amber-500/55 bg-amber-950/45 text-amber-200';
  if (tier === 'MODERATE') return 'border-[#E196A1]/45 bg-[#E196A1]/12 text-[#F2C8CE]';
  return 'border-emerald-500/45 bg-emerald-950/35 text-emerald-200';
}

function statusPillStyle(status: SuiteStatus) {
  if (status === 'Failed') return 'border-rose-500/55 bg-rose-950/50 text-rose-200';
  if (status === 'Passed') return 'border-emerald-500/45 bg-emerald-950/35 text-emerald-200';
  return 'border-amber-500/45 bg-amber-950/35 text-amber-200';
}

export function StressTestModal() {
  const {
    stressModalOpen,
    stressSummary,
    stressResultsById,
    stressEarliest10k,
    stressSuiteReport,
    segmentsById,
    customRepairsById,
    selectedSegmentId,
    setStressModalOpen,
    runCitywideStressTest,
    resetStressTest,
    selectSegment,
  } = useGroundTruthStore();

  const [activeTab, setActiveTab] = useState<ReportTab>('summary');

  // Matrix 250 filters
  const [suiteLayerFilter, setSuiteLayerFilter] = useState<'all' | SuiteLayer>('all');
  const [suiteStatusFilter, setSuiteStatusFilter] = useState<'all' | SuiteStatus>('all');
  const [suitePriorityFilter, setSuitePriorityFilter] = useState<'all' | SuitePriority>('all');
  const [suiteQuery, setSuiteQuery] = useState('');

  // Segment Explorer filters
  const [utilityFilter, setUtilityFilter] = useState<'all' | UtilityLayer>('all');
  const [axisFilter, setAxisFilter] = useState<'all' | number>('all');
  const [inspectedId, setInspectedId] = useState<string | null>(null);

  // Earliest 10,000 Failing Segments filters & pagination
  const [tenKUtilityFilter, setTenKUtilityFilter] = useState<'all' | UtilityLayer>('all');
  const [tenKAxisFilter, setTenKAxisFilter] = useState<'all' | number>('all');
  const [tenKWardFilter, setTenKWardFilter] = useState<'all' | number>('all');
  const [tenKQuery, setTenKQuery] = useState('');
  const [tenKPage, setTenKPage] = useState(1);
  const [tenKExpandedId, setTenKExpandedId] = useState<string | null>(null);

  const filteredLeaderboard = useMemo<CompactSegmentStressResult[]>(() => {
    if (
      stressSummary.status === 'completed' &&
      stressResultsById.size > 0 &&
      (utilityFilter !== 'all' || axisFilter !== 'all')
    ) {
      const matches: CompactSegmentStressResult[] = [];
      for (const res of stressResultsById.values()) {
        if (utilityFilter !== 'all' && res.utility !== utilityFilter) continue;
        if (axisFilter !== 'all') {
          const bit = 1 << axisFilter;
          if (res.primaryAxisIndex !== axisFilter && (res.earlyFailBitmask & bit) === 0) continue;
        }
        matches.push(res);
      }
      matches.sort((a, b) => a.firstFailMultiplier - b.firstFailMultiplier);
      return matches.slice(0, 60);
    }

    let list = stressSummary.earliestFailures;
    if (utilityFilter !== 'all') list = list.filter((r) => r.utility === utilityFilter);
    if (axisFilter !== 'all') {
      const bit = 1 << axisFilter;
      list = list.filter((r) => r.primaryAxisIndex === axisFilter || (r.earlyFailBitmask & bit) !== 0);
    }
    return list.slice(0, 60);
  }, [stressSummary.status, stressSummary.earliestFailures, stressResultsById, utilityFilter, axisFilter]);

  useEffect(() => {
    if (!stressModalOpen) return;
    if (selectedSegmentId && stressResultsById.has(selectedSegmentId)) {
      setInspectedId((prev) => prev || selectedSegmentId);
      return;
    }
    if (filteredLeaderboard.length > 0) {
      setInspectedId((prev) => {
        if (prev && filteredLeaderboard.some((x) => x.segmentId === prev)) return prev;
        return filteredLeaderboard[0].segmentId;
      });
    }
  }, [stressModalOpen, selectedSegmentId, stressResultsById, filteredLeaderboard]);

  const inspectedDetails = useMemo(() => {
    if (!inspectedId) return null;
    const seg = segmentsById.get(inspectedId);
    if (!seg) return null;
    const compact =
      stressResultsById.get(inspectedId) ||
      filteredLeaderboard.find((r) => r.segmentId === inspectedId) ||
      null;
    if (!compact) return null;
    return {
      seg,
      officer: getWardOfficer(seg.wardNumber),
      details: hydrateSegmentStressDetails(seg, compact),
    };
  }, [inspectedId, segmentsById, stressResultsById, filteredLeaderboard]);

  const filtered250Conditions = useMemo(() => {
    if (!stressSuiteReport) return [];
    const q = suiteQuery.trim().toLowerCase();
    return stressSuiteReport.conditions.filter((c) => {
      if (suiteLayerFilter !== 'all' && c.layer !== suiteLayerFilter) return false;
      if (suiteStatusFilter !== 'all' && c.status !== suiteStatusFilter) return false;
      if (suitePriorityFilter !== 'all' && c.priority !== suitePriorityFilter) return false;
      if (
        q &&
        !`${c.id} ${c.layer} ${c.category} ${c.test} ${c.scenario} ${c.resultNotes} ${c.solverRef} ${c.precautionTitle}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [stressSuiteReport, suiteLayerFilter, suiteStatusFilter, suitePriorityFilter, suiteQuery]);

  const groupedPlaybook = useMemo(() => {
    if (!stressSuiteReport) return { zeroDig: [], targetedRehab: [] };
    const failedOrHigh = stressSuiteReport.conditions.filter((c) => c.status === 'Failed' || c.priority === 'High');
    const seen = new Set<string>();
    const unique: typeof failedOrHigh = [];
    for (const c of failedOrHigh) {
      const k = `${c.layer}::${c.precautionTitle}`;
      if (!seen.has(k)) {
        seen.add(k);
        unique.push(c);
      }
    }
    return {
      zeroDig: unique.filter((u) => u.zeroDigging),
      targetedRehab: unique.filter((u) => !u.zeroDigging),
    };
  }, [stressSuiteReport]);

  // Aggregate root-cause statistics across all 10,000 earliest-failing segments
  const tenKStats = useMemo(() => {
    const count = stressEarliest10k.length;
    const byAxis = [0, 0, 0, 0, 0, 0];
    const byUtility: Record<UtilityLayer, number> = {
      water: 0,
      sewage: 0,
      electricity: 0,
      gas: 0,
      telecom: 0,
    };
    const wardSet = new Set<number>();
    let oldEraCount = 0;
    let driftCount = 0;
    let shallowCount = 0;
    let patchworkCount = 0;

    for (let i = 0; i < count; i++) {
      const r = stressEarliest10k[i];
      byAxis[r.primaryAxisIndex] = (byAxis[r.primaryAxisIndex] || 0) + 1;
      byUtility[r.utility]++;
      wardSet.add(r.wardNumber);
      const seg = segmentsById.get(r.segmentId);
      if (seg) {
        if (seg.eraIndex === 0) oldEraCount++;
        if (seg.hasRecordedDrift) driftCount++;
        if (seg.meanDepthM < 0 && seg.meanDepthM > -1.0) shallowCount++;
        const fh = evaluateSegmentFaultHistory(seg, customRepairsById[seg.id] || []);
        if (fh.patchworkCount > 0) patchworkCount++;
      }
    }

    return {
      count,
      minLoadX: count > 0 ? stressEarliest10k[0].firstFailMultiplier : 0,
      maxLoadX: count > 0 ? stressEarliest10k[count - 1].firstFailMultiplier : 0,
      byAxis,
      byUtility,
      oldEraCount,
      driftCount,
      shallowCount,
      patchworkCount,
      wardsCovered: Array.from(wardSet).sort((a, b) => a - b),
    };
  }, [stressEarliest10k, segmentsById, customRepairsById]);

  const filtered10k = useMemo(() => {
    const q = tenKQuery.trim().toLowerCase();
    if (tenKUtilityFilter === 'all' && tenKAxisFilter === 'all' && tenKWardFilter === 'all' && !q) {
      return stressEarliest10k;
    }
    return stressEarliest10k.filter((r) => {
      if (tenKUtilityFilter !== 'all' && r.utility !== tenKUtilityFilter) return false;
      if (tenKAxisFilter !== 'all' && r.primaryAxisIndex !== tenKAxisFilter) return false;
      if (tenKWardFilter !== 'all' && r.wardNumber !== tenKWardFilter) return false;
      if (q) {
        const seg = segmentsById.get(r.segmentId);
        const hay = `${r.segmentId} ${r.streetName} ${seg?.material ?? ''} ward ${r.wardNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stressEarliest10k, tenKUtilityFilter, tenKAxisFilter, tenKWardFilter, tenKQuery, segmentsById]);

  useEffect(() => {
    setTenKPage(1);
    setTenKExpandedId(null);
  }, [tenKUtilityFilter, tenKAxisFilter, tenKWardFilter, tenKQuery]);

  const total10kPages = Math.max(1, Math.ceil(filtered10k.length / TEN_K_PAGE_SIZE));
  const safeTenKPage = Math.min(tenKPage, total10kPages);

  const hydrated10kPage = useMemo(() => {
    const start = (safeTenKPage - 1) * TEN_K_PAGE_SIZE;
    const slice = filtered10k.slice(start, start + TEN_K_PAGE_SIZE);
    return slice.map((item, idx) => {
      const seg = segmentsById.get(item.segmentId);
      const officer = getWardOfficer(item.wardNumber);
      if (!seg) {
        return { item, rankNum: item.rank ?? start + idx + 1, seg: null, officer, details: null, reasons: [] as string[] };
      }
      const details = hydrateSegmentStressDetails(seg, item);
      const faults = evaluateSegmentFaultHistory(seg, customRepairsById[seg.id] || []);
      const reasons: string[] = [];
      const primaryBreak = details.allAxisBreakdowns.find((b) => b.axis.code === details.primaryAxis.code);
      if (primaryBreak) reasons.push(`${details.primaryAxis.code} (${details.primaryAxis.shortName} @ ${primaryBreak.failAt.toFixed(2)}x): ${primaryBreak.note}`);
      const age = 2026 - seg.installYear;
      if (seg.eraIndex === 0) reasons.push(`Pre-1975 legacy corridor (${seg.installYear}, ${age} yrs) with ${seg.material} embrittlement`);
      if (faults.patchworkCount > 0) reasons.push(`${faults.patchworkCount} historical temporary patchwork clamp(s) reducing joint shear resistance`);
      if (seg.meanDepthM < 0 && seg.meanDepthM > -1.0) reasons.push(`Shallow buried depth (${seg.meanDepthM.toFixed(2)}m BGL) exposing wall to heavy axle shock`);
      if (seg.hasRecordedDrift) reasons.push('Recorded municipal alignment drifts from ground truth, raising blind-strike risk');
      if (seg.isAbandoned) reasons.push('Dead-end abandoned stub trapping pressure/stagnant water/gas pockets');
      const otherEarly = details.earlyFailedAxes.filter((ax) => ax.axis.code !== details.primaryAxis.code);
      if (otherEarly.length > 0) {
        reasons.push(`Secondary early yields: ${otherEarly.map((o) => `${o.axis.code} @ ${o.failAt.toFixed(2)}x`).join(', ')}`);
      }
      return {
        item,
        rankNum: item.rank ?? start + idx + 1,
        seg,
        officer,
        details,
        reasons,
      };
    });
  }, [filtered10k, safeTenKPage, segmentsById, customRepairsById]);

  if (!stressModalOpen) return null;

  const totalConduits = stressSummary.totalCount || segmentsById.size;

  const export10kCsv = () => {
    if (filtered10k.length === 0) return;
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = filtered10k.map((item, idx) => {
      const seg = segmentsById.get(item.segmentId);
      const primaryAx = STRESS_AXES[item.primaryAxisIndex] || STRESS_AXES[0];
      const officer = getWardOfficer(item.wardNumber);
      if (!seg) {
        return [
          item.rank ?? idx + 1,
          esc(item.segmentId),
          esc(item.utility),
          item.wardNumber,
          esc(officer.name),
          esc(item.streetName),
          '',
          '',
          item.firstFailMultiplier.toFixed(2),
          esc(primaryAx.code),
          esc(primaryAx.shortName),
          '',
          '',
        ].join(',');
      }
      const det = hydrateSegmentStressDetails(seg, item);
      const primaryBreak = det.allAxisBreakdowns.find((b) => b.axis.code === primaryAx.code);
      const topMit = det.mitigations[0];
      return [
        item.rank ?? idx + 1,
        esc(seg.id),
        esc(seg.utility),
        seg.wardNumber,
        esc(officer.name),
        esc(seg.streetName),
        esc(seg.material),
        seg.installYear,
        item.firstFailMultiplier.toFixed(2),
        esc(primaryAx.code),
        esc(primaryAx.shortName),
        esc(primaryBreak?.note || ''),
        esc(topMit ? `${topMit.actionTitle} (${topMit.estimatedCostInr})` : ''),
      ].join(',');
    });
    const header = [
      'City_Fail_Rank',
      'Segment_ID',
      'Utility',
      'Ward',
      'Ward_Officer',
      'Street',
      'Material',
      'Install_Year',
      'First_Fail_Load_X',
      'Primary_Failed_Test',
      'Primary_Failure_Mode',
      'Detailed_Failure_Diagnosis',
      'Lowest_Cost_Precaution',
    ].join(',');
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `terralens_bhopal_earliest_${filtered10k.length}_failures.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsvReport = () => {
    if (!stressSuiteReport) return;
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [
      ['ID', 'Layer', 'Category', 'Test', 'Scenario', 'Pass criteria', 'Priority', 'Status', 'Solver', 'Result / notes', 'Low-Cost Precaution', 'Est Cost', 'Avoided Burst Liability', 'Crew Effort'].join(','),
      ...stressSuiteReport.conditions.map((c) =>
        [
          esc(c.id),
          esc(c.layer),
          esc(c.category),
          esc(c.test),
          esc(c.scenario),
          esc(c.passCriteria),
          esc(c.priority),
          esc(c.status),
          esc(c.solverRef),
          esc(c.resultNotes),
          esc(c.precautionTitle),
          esc(c.estimatedCostInr),
          esc(c.avoidedCostInr),
          esc(c.crewEffort),
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `terralens_bhopal_250_stress_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Build SVG polyline path for load curve
  const curveCoords = stressSummary.curvePoints.map((pt) => {
    const x = 24 + ((pt.loadX - 1.0) / 2.6) * 352;
    const y = 94 - (pt.failedPct / 100) * 82;
    return { x, y, loadX: pt.loadX, failedPct: pt.failedPct };
  });
  const linePath =
    curveCoords.length > 0
      ? curveCoords.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
      : '';
  const areaPath =
    curveCoords.length > 1
      ? `${linePath} L ${curveCoords[curveCoords.length - 1].x.toFixed(1)} 94 L ${curveCoords[0].x.toFixed(1)} 94 Z`
      : '';
  const thresholdX = 24 + ((1.4 - 1.0) / 2.6) * 352;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/84 backdrop-blur-md p-2.5 md:p-4"
      onClick={() => setStressModalOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="TerraLens Municipal Stress Test Full Report"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-7xl max-h-[94vh] rounded-2xl border border-white/[0.14] bg-[#090709]/98 shadow-[0_38px_120px_rgba(0,0,0,0.94)] flex flex-col overflow-hidden"
      >
        {/* Top Modal Header */}
        <div className="px-5 py-3.5 border-b border-white/[0.09] bg-[#141013] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500/30 to-[#CE7A87]/10 border border-rose-400/50 flex items-center justify-center">
              <FileBarChart2 className="w-5 h-5 text-[#ECC0C7]" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#E196A1] flex items-center gap-2 flex-wrap">
                <span>TerraLens Comprehensive Engineering &amp; Resilience Audit</span>
                {stressSuiteReport && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/45 text-rose-200">
                    250 / 250 TESTS EVALUATED · {stressSuiteReport.generatedAt}
                  </span>
                )}
              </div>
              <h2 className="text-[16px] font-semibold text-white">
                Citywide Stress Test Report — {totalConduits.toLocaleString()} Conduits &amp; 5 Utility Benchmarks
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {stressSuiteReport && (
              <button
                type="button"
                onClick={exportCsvReport}
                className="px-3 py-1.5 rounded-full border border-white/[0.14] bg-white/[0.05] hover:border-[#E196A1]/60 text-[11px] font-mono text-[#F2C8CE] inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export 250-Test CSV</span>
              </button>
            )}

            <button
              type="button"
              onClick={runCitywideStressTest}
              className="px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] text-[11.5px] font-semibold hover:brightness-105 inline-flex items-center gap-1.5 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay Visual Red Demo</span>
            </button>

            <button
              type="button"
              onClick={resetStressTest}
              className="px-3 py-1.5 rounded-full border border-white/[0.14] bg-white/[0.05] hover:border-rose-400/55 text-[11px] font-mono text-white/80 hover:text-white transition-colors"
              title="Clear stress test results, turn off red map overlay, and restore initial state"
            >
              Reset Stress
            </button>

            <button
              type="button"
              onClick={() => setStressModalOpen(false)}
              className="p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/[0.08] transition-colors"
              aria-label="Close stress test report"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2 border-b border-white/[0.08] bg-[#100C0E] flex flex-wrap items-center gap-2">
          {[
            { id: 'summary' as ReportTab, label: '01 · Executive Summary & Cascades' },
            { id: 'matrix250' as ReportTab, label: '02 · All 250 Stress Conditions (W/S/P/G/T)' },
            { id: 'pipes' as ReportTab, label: '03 · Earliest Failing Pipes & 6-Axis Lab' },
            { id: 'playbook' as ReportTab, label: '04 · Low-Cost Precautionary Playbook' },
            {
              id: 'earliest10k' as ReportTab,
              label: `05 · Earliest ${tenKStats.count.toLocaleString()} Failed Segments`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-mono font-semibold transition-all border ${
                activeTab === t.id
                  ? 'border-[#ECC0C7] bg-[#E196A1]/20 text-white shadow-[0_0_16px_rgba(225,150,161,0.18)]'
                  : 'border-white/[0.08] bg-white/[0.02] text-white/55 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Report Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-5 space-y-4">
          {!stressSuiteReport ? (
            <div className="rounded-xl border border-white/[0.1] bg-[#120E11] p-10 text-center space-y-3">
              <Flame className="w-8 h-8 text-[#ECC0C7] mx-auto" />
              <div className="text-[14px] font-semibold text-white">No Stress Test Data Swept Yet</div>
              <p className="text-[12px] text-white/65 max-w-xl mx-auto">
                Click &quot;Replay Visual Red Demo&quot; above (or &quot;Test on Stress&quot; in the top bar) to paint failing conduits red across the 3D globe and populate the 250-condition resilience audit report.
              </p>
            </div>
          ) : (
            <>
              {/* TAB 1: EXECUTIVE SUMMARY & CASCADES */}
              {activeTab === 'summary' && (
                <div className="space-y-4">
                  {/* Synthetic Demo Verification Disclaimer (from Workbook Row 2) */}
                  <div className="rounded-xl border border-[#E196A1]/35 bg-[#E196A1]/8 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-[#F2C8CE]">
                    <Info className="w-4 h-4 text-[#ECC0C7] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-white">Engineering Scope Note:</strong> {stressSuiteReport.modelDisclaimer}
                    </div>
                  </div>

                  {/* Municipal Cost-Avoidance KPIs */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3.5 space-y-1">
                      <div className="text-[9.5px] font-mono uppercase text-emerald-300 flex items-center gap-1">
                        <IndianRupee className="w-3 h-3" /> Avoided Burst Liability
                      </div>
                      <div className="text-[17px] font-mono font-bold text-white">
                        {stressSuiteReport.budgetSummary.avoidedEmergencyLiabilityInr.split(' ')[0]}{' '}
                        {stressSuiteReport.budgetSummary.avoidedEmergencyLiabilityInr.split(' ')[1]}
                      </div>
                      <div className="text-[10px] text-emerald-100/70">
                        Preventive budget needed: <strong className="text-white">{stressSuiteReport.budgetSummary.totalPreventivePlanInr}</strong>
                      </div>
                    </div>

                    <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 p-3.5 space-y-1">
                      <div className="text-[9.5px] font-mono uppercase text-rose-300 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Early Fragile Pipes (&le;1.4x)
                      </div>
                      <div className="text-[17px] font-mono font-bold text-rose-300 tabular">
                        {stressSuiteReport.budgetSummary.criticalHotspotsCount.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-white/60">
                        of {totalConduits.toLocaleString()} conduits failed early
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-3.5 space-y-1">
                      <div className="text-[9.5px] font-mono uppercase text-amber-300 flex items-center gap-1">
                        <Zap className="w-3 h-3" /> Cross-Layer Clashes
                      </div>
                      <div className="text-[17px] font-mono font-bold text-amber-300 tabular">
                        {stressSuiteReport.budgetSummary.crossLayerClashesCount.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-white/60">
                        Water-sewer &amp; gas-power envelopes (&amp; {stressSuiteReport.budgetSummary.recordedDriftCount.toLocaleString()} drifts)
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E196A1]/35 bg-[#120E11] p-3.5 space-y-1">
                      <div className="text-[9.5px] font-mono uppercase text-[#E196A1] flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> Zero-Dig Share
                      </div>
                      <div className="text-[17px] font-mono font-bold text-[#ECC0C7] tabular">
                        {stressSuiteReport.budgetSummary.zeroDigSharePct}%
                      </div>
                      <div className="text-[10px] text-white/60">
                        Fixes require no street excavation
                      </div>
                    </div>
                  </div>

                  {/* Workbook Summary Rollup Table + SVG S-Curve */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                    <div className="lg:col-span-7 rounded-xl border border-white/[0.09] bg-[#120E11] p-3.5 space-y-2.5 overflow-x-auto">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#E196A1] font-bold">
                          250-Condition Benchmark Summary by Network Layer
                        </span>
                        <span className="text-[9.5px] font-mono text-white/50">
                          Click any layer to inspect tests
                        </span>
                      </div>

                      <table className="w-full text-left border-collapse font-mono text-[10.5px]">
                        <thead>
                          <tr className="border-b border-white/[0.1] text-white/50 text-[9.5px]">
                            <th className="py-1.5 pr-2">Layer</th>
                            <th className="py-1.5 px-2">Solver Standard</th>
                            <th className="py-1.5 px-2 text-right">Total</th>
                            <th className="py-1.5 px-2 text-right text-emerald-300">Passed</th>
                            <th className="py-1.5 px-2 text-right text-rose-300">Failed</th>
                            <th className="py-1.5 px-2 text-right text-amber-300">Blocked</th>
                            <th className="py-1.5 px-2 text-right">% Passed</th>
                            <th className="py-1.5 pl-2 text-right">High Pri</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {stressSuiteReport.layerRollups.map((r) => (
                            <tr
                              key={r.layer}
                              onClick={() => {
                                setSuiteLayerFilter(r.layer);
                                setActiveTab('matrix250');
                              }}
                              className="hover:bg-white/[0.04] cursor-pointer transition-colors"
                            >
                              <td className="py-2 pr-2 font-bold text-white flex items-center gap-1.5">
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: UTILITY_BY_ID[r.utility].hex }}
                                />
                                {r.layer}
                              </td>
                              <td className="py-2 px-2 text-white/60 text-[9.5px]">{r.solverRef}</td>
                              <td className="py-2 px-2 text-right text-white tabular">{r.totalTests}</td>
                              <td className="py-2 px-2 text-right text-emerald-300 font-semibold tabular">{r.passed}</td>
                              <td className="py-2 px-2 text-right text-rose-300 font-semibold tabular">{r.failed}</td>
                              <td className="py-2 px-2 text-right text-amber-300 tabular">{r.blocked}</td>
                              <td className="py-2 px-2 text-right text-[#F2C8CE] tabular">{r.pctPassed.toFixed(1)}%</td>
                              <td className="py-2 pl-2 text-right text-white/80 tabular">{r.highPriority}</td>
                            </tr>
                          ))}
                          <tr className="border-t-2 border-white/[0.15] bg-white/[0.03] font-bold text-white">
                            <td className="py-2 pr-2">Total</td>
                            <td className="py-2 px-2 text-[9.5px] text-white/45">5 Layers</td>
                            <td className="py-2 px-2 text-right tabular">{stressSuiteReport.totalRollup.totalTests}</td>
                            <td className="py-2 px-2 text-right text-emerald-300 tabular">
                              {stressSuiteReport.totalRollup.passed}
                            </td>
                            <td className="py-2 px-2 text-right text-rose-300 tabular">
                              {stressSuiteReport.totalRollup.failed}
                            </td>
                            <td className="py-2 px-2 text-right text-amber-300 tabular">
                              {stressSuiteReport.totalRollup.blocked}
                            </td>
                            <td className="py-2 px-2 text-right text-[#ECC0C7] tabular">
                              {stressSuiteReport.totalRollup.pctPassed.toFixed(1)}%
                            </td>
                            <td className="py-2 pl-2 text-right tabular">{stressSuiteReport.totalRollup.highPriority}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* SVG Curve */}
                    <div className="lg:col-span-5 rounded-xl border border-white/[0.09] bg-[#120E11] p-3.5 flex flex-col justify-between">
                      <div>
                        <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#E196A1] font-bold">
                          Progressive Physical Exhaustion Curve
                        </div>
                        <div className="text-[10.5px] text-white/60 mt-0.5">
                          Conduits turning red vs applied load multiplier (1.00x → 3.60x peak)
                        </div>
                      </div>
                      <div className="w-full h-[146px] rounded-lg bg-[#090709] border border-white/[0.07] p-1 mt-2">
                        <svg viewBox="0 0 400 108" className="w-full h-full overflow-visible">
                          <defs>
                            <linearGradient id="stressModalArea" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#EF4444" stopOpacity="0.45" />
                              <stop offset="100%" stopColor="#EF4444" stopOpacity="0.02" />
                            </linearGradient>
                          </defs>
                          {[0, 25, 50, 75, 100].map((pct) => {
                            const y = 94 - (pct / 100) * 82;
                            return (
                              <g key={pct}>
                                <line x1={24} y1={y} x2={376} y2={y} stroke="rgba(255,255,255,0.07)" strokeWidth="0.6" />
                                <text x={20} y={y + 2.5} textAnchor="end" fontSize="6" fill="rgba(255,255,255,0.4)" fontFamily="monospace">
                                  {pct}%
                                </text>
                              </g>
                            );
                          })}
                          {[1.0, 1.4, 2.0, 2.6, 3.2, 3.6].map((lx) => {
                            const x = 24 + ((lx - 1.0) / 2.6) * 352;
                            return (
                              <text key={lx} x={x} y={104} textAnchor="middle" fontSize="6" fill="rgba(255,255,255,0.45)" fontFamily="monospace">
                                {lx.toFixed(1)}x
                              </text>
                            );
                          })}
                          <line x1={thresholdX} y1={10} x2={thresholdX} y2={94} stroke="#FBBF24" strokeDasharray="3,2" strokeWidth="0.9" />
                          {areaPath && <path d={areaPath} fill="url(#stressModalArea)" />}
                          {linePath && <path d={linePath} fill="none" stroke="#F87171" strokeWidth="2" />}
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* Cross-Layer Cascades + Top Vulnerable Wards */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                    <div className="lg:col-span-6 rounded-xl border border-white/[0.09] bg-[#120E11] p-3.5 space-y-2.5">
                      <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#E196A1] font-bold flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        Cross-Layer Failure Cascades Detected in Bhopal
                      </div>
                      <div className="space-y-2">
                        {stressSuiteReport.cascades.map((cs) => (
                          <div key={cs.id} className="rounded-lg bg-[#090709] border border-white/[0.08] p-2.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11.5px] font-semibold text-white">{cs.title}</span>
                              <span className="px-2 py-0.5 rounded-full bg-rose-950/60 border border-rose-500/40 font-mono text-[9px] text-rose-200 shrink-0">
                                {cs.corridorsAffected.toLocaleString()} corridors
                              </span>
                            </div>
                            <p className="text-[10px] text-white/65 leading-snug">
                              <strong className="text-white/85">Impact:</strong> {cs.downstreamImpact}
                            </p>
                            <p className="text-[10px] text-emerald-200/90 leading-snug">
                              <strong>Low-Cost Fix:</strong> {cs.lowCostMitigation} ({cs.estSavingsInr})
                            </p>
                            {cs.sampleSegmentIds.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {cs.sampleSegmentIds.map((sid) => (
                                  <button
                                    key={sid}
                                    type="button"
                                    onClick={() => {
                                      selectSegment(sid, true);
                                      setStressModalOpen(false);
                                    }}
                                    className="px-2 py-0.5 rounded-full bg-[#E196A1]/15 border border-[#E196A1]/40 hover:bg-[#E196A1]/30 font-mono text-[9px] text-[#F2C8CE] inline-flex items-center gap-1"
                                  >
                                    <MapPin className="w-2.5 h-2.5" />
                                    {sid}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Top Vulnerable Wards */}
                    <div className="lg:col-span-6 rounded-xl border border-white/[0.09] bg-[#120E11] p-3.5 space-y-2.5 overflow-x-auto">
                      <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#E196A1] font-bold">
                        Top 12 Highest-Fragility Bhopal Wards (Out of 86)
                      </div>
                      <table className="w-full text-left font-mono text-[10px] border-collapse">
                        <thead>
                          <tr className="border-b border-white/[0.09] text-white/45 text-[9px]">
                            <th className="py-1 pr-2">Ward &amp; Zone</th>
                            <th className="py-1 px-2">Officer</th>
                            <th className="py-1 px-2 text-right">Early Fail</th>
                            <th className="py-1 px-2 text-right">Avg Yield</th>
                            <th className="py-1 pl-2 text-right">Hotspot</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {stressSuiteReport.topVulnerableWards.map((w) => (
                            <tr key={w.wardNumber} className="hover:bg-white/[0.03]">
                              <td className="py-1.5 pr-2 text-white font-semibold truncate max-w-[145px]">{w.wardName}</td>
                              <td className="py-1.5 px-2 text-white/65 truncate max-w-[115px]">{w.officerName}</td>
                              <td className="py-1.5 px-2 text-right text-rose-300 font-bold tabular">
                                {w.earlyFailPct}% ({w.earlyFailCount})
                              </td>
                              <td className="py-1.5 px-2 text-right text-amber-300 tabular">{w.avgFirstFailX.toFixed(2)}x</td>
                              <td className="py-1.5 pl-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    selectSegment(w.topSegmentId, true);
                                    setStressModalOpen(false);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-[#E196A1]/25 text-[#F2C8CE] text-[9px]"
                                >
                                  {w.topSegmentId} →
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ALL 250 STRESS CONDITIONS */}
              {activeTab === 'matrix250' && (
                <div className="space-y-3">
                  {/* Filters */}
                  <div className="rounded-xl border border-white/[0.09] bg-[#120E11] p-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSuiteLayerFilter('all')}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-mono border ${
                          suiteLayerFilter === 'all'
                            ? 'border-[#ECC0C7] bg-[#E196A1]/20 text-white'
                            : 'border-white/[0.1] text-white/60 hover:text-white'
                        }`}
                      >
                        All (250)
                      </button>
                      {SUITE_LAYERS.map((ly) => (
                        <button
                          key={ly}
                          type="button"
                          onClick={() => setSuiteLayerFilter(ly)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-mono border ${
                            suiteLayerFilter === ly
                              ? 'border-[#ECC0C7] bg-[#E196A1]/20 text-white'
                              : 'border-white/[0.1] text-white/60 hover:text-white'
                          }`}
                        >
                          {ly} (50)
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['all', 'Failed', 'Passed', 'Blocked'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setSuiteStatusFilter(st)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-mono border ${
                            suiteStatusFilter === st
                              ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                              : 'border-white/[0.1] text-white/55 hover:text-white'
                          }`}
                        >
                          {st === 'all' ? 'All Status' : st}
                        </button>
                      ))}

                      <select
                        value={suitePriorityFilter}
                        onChange={(e) => setSuitePriorityFilter(e.target.value as 'all' | SuitePriority)}
                        className="bg-[#090709] border border-white/[0.12] rounded-full px-2.5 py-1 text-[10px] font-mono text-white/85"
                      >
                        <option value="all">All Priorities</option>
                        <option value="High">High Priority</option>
                        <option value="Medium">Medium Priority</option>
                        <option value="Low">Low Priority</option>
                      </select>

                      <div className="flex items-center gap-1.5 bg-[#090709] border border-white/[0.12] rounded-full px-2.5 py-1">
                        <Search className="w-3 h-3 text-[#E196A1]" />
                        <input
                          value={suiteQuery}
                          onChange={(e) => setSuiteQuery(e.target.value)}
                          placeholder="Search W-049, storm, EPANET..."
                          className="w-40 bg-transparent text-[10px] font-mono text-white placeholder:text-white/40 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="text-[10.5px] font-mono text-white/55 px-1">
                    Showing {filtered250Conditions.length} of 250 stress test conditions
                  </div>

                  {/* Conditions Cards */}
                  <div className="space-y-2">
                    {filtered250Conditions.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-white/[0.08] bg-[#120E11] p-3 space-y-2 hover:border-white/[0.18] transition-colors"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-white/[0.08] font-mono text-[10.5px] font-bold text-white">
                              {c.id}
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-full font-mono text-[9.5px] text-white border border-white/[0.12]"
                              style={{ borderColor: `${UTILITY_BY_ID[c.utility].hex}66` }}
                            >
                              {c.layer} · {c.category}
                            </span>
                            <span className="text-[12.5px] font-semibold text-white">{c.test}</span>
                          </div>

                          <div className="flex items-center gap-1.5 font-mono text-[9.5px]">
                            <span className="text-white/45">{c.solverRef}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full border ${
                                c.priority === 'High'
                                  ? 'border-amber-400/45 text-amber-200 bg-amber-950/30'
                                  : 'border-white/[0.12] text-white/65'
                              }`}
                            >
                              {c.priority}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full border font-bold ${statusPillStyle(c.status)}`}>
                              {c.status}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10.5px]">
                          <div className="rounded-lg bg-[#090709] border border-white/[0.06] p-2">
                            <div className="font-mono text-[9px] text-white/45 uppercase">Scenario &amp; Pass Criteria</div>
                            <div className="text-white/80 mt-0.5">{c.scenario}</div>
                            <div className="text-[#F2C8CE]/85 text-[10px] mt-1">Pass: {c.passCriteria}</div>
                          </div>

                          <div className="rounded-lg bg-[#090709] border border-white/[0.06] p-2 space-y-1">
                            <div className="font-mono text-[9px] text-[#E196A1] uppercase">
                              Observed Bhopal Telemetry &amp; Hotspots
                            </div>
                            <div className="text-white/85">{c.resultNotes}</div>
                            {c.hotspotIds.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {c.hotspotIds.map((hid) => (
                                  <button
                                    key={hid}
                                    type="button"
                                    onClick={() => {
                                      selectSegment(hid, true);
                                      setStressModalOpen(false);
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-rose-950/50 border border-rose-500/40 hover:bg-rose-500/30 font-mono text-[9px] text-rose-200"
                                  >
                                    Inspect {hid} →
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Lowest-Cost Precaution Strip */}
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                            <span className="text-white font-semibold">{c.precautionTitle}:</span>
                            <span className="text-white/75 truncate">{c.precautionDetail}</span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[9px] shrink-0">
                            {c.zeroDigging && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-bold">
                                ZERO DIG
                              </span>
                            )}
                            <span className="text-emerald-300 font-bold">Cost: {c.estimatedCostInr}</span>
                            <span className="text-white/55">Saves: {c.avoidedCostInr}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: EARLIEST FAILING CONDUITS & 6-AXIS PIPE LAB */}
              {activeTab === 'pipes' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  <div className="lg:col-span-5 rounded-xl border border-white/[0.09] bg-[#120E11] flex flex-col overflow-hidden max-h-[520px]">
                    <div className="p-3 border-b border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.14em] text-[#E196A1] flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                          Earliest Failing Conduits (City Rank)
                        </span>
                        <span className="text-[10px] font-mono text-white/45">
                          Top {filteredLeaderboard.length}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => setUtilityFilter('all')}
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono border ${
                            utilityFilter === 'all'
                              ? 'border-[#E196A1] bg-[#E196A1]/20 text-[#ECC0C7]'
                              : 'border-white/[0.09] text-white/55 hover:text-white'
                          }`}
                        >
                          All
                        </button>
                        {UTILITIES_ORDER.map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => setUtilityFilter(u)}
                            className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono border inline-flex items-center gap-1 ${
                              utilityFilter === u
                                ? 'border-[#E196A1] bg-[#E196A1]/20 text-[#ECC0C7]'
                                : 'border-white/[0.09] text-white/55 hover:text-white'
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: UTILITY_BY_ID[u].hex }} />
                            {UTILITY_BY_ID[u].label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => setAxisFilter('all')}
                          className={`px-2 py-0.5 rounded-full text-[9px] font-mono border ${
                            axisFilter === 'all'
                              ? 'border-rose-400/70 bg-rose-500/15 text-rose-200'
                              : 'border-white/[0.08] text-white/50 hover:text-white'
                          }`}
                        >
                          Any Stress Axis
                        </button>
                        {STRESS_AXES.map((ax, idx) => (
                          <button
                            key={ax.code}
                            type="button"
                            onClick={() => setAxisFilter(idx)}
                            className={`px-2 py-0.5 rounded-full text-[9px] font-mono border ${
                              axisFilter === idx
                                ? 'border-rose-400/70 bg-rose-500/15 text-rose-200'
                                : 'border-white/[0.08] text-white/50 hover:text-white'
                            }`}
                          >
                            {ax.code}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-white/[0.05]">
                      {filteredLeaderboard.map((item, idx) => {
                        const active = inspectedId === item.segmentId;
                        const primaryAx = STRESS_AXES[item.primaryAxisIndex] || STRESS_AXES[0];
                        return (
                          <button
                            key={item.segmentId}
                            type="button"
                            onClick={() => setInspectedId(item.segmentId)}
                            className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 ${
                              active ? 'bg-[#E196A1]/14 border-l-2 border-l-[#ECC0C7]' : 'hover:bg-white/[0.03]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[9.5px] font-mono font-bold text-[#E196A1]">#{item.rank ?? idx + 1}</span>
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: UTILITY_BY_ID[item.utility].hex }}
                                />
                                <span className="text-[11px] font-mono font-bold text-white">{item.segmentId}</span>
                                <span className="text-[9px] font-mono text-white/45">Ward {item.wardNumber}</span>
                              </div>
                              <div className="text-[10.5px] text-white/70 truncate">{item.streetName}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-[11.5px] font-mono font-bold text-rose-300">
                                {item.firstFailMultiplier.toFixed(2)}x
                              </div>
                              <div className="text-[8.5px] font-mono text-rose-200">{primaryAx.code}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-7 rounded-xl border border-white/[0.09] bg-[#120E11] p-3.5 overflow-y-auto custom-scrollbar max-h-[520px] space-y-3">
                    {inspectedDetails ? (
                      <>
                        <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full bg-white/[0.07] font-mono text-[11px] font-bold text-white">
                                {inspectedDetails.seg.id}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full border font-mono text-[9.5px] font-bold ${tierBadgeStyle(inspectedDetails.details.failureTier)}`}>
                                {inspectedDetails.details.failureTier}
                                {inspectedDetails.details.rank ? ` · CITY RANK #${inspectedDetails.details.rank}` : ''}
                              </span>
                              <span className="text-[10px] font-mono text-[#E196A1]">
                                +{inspectedDetails.details.stressRiskDelta} Risk Pts
                              </span>
                            </div>
                            <div className="text-[13px] font-semibold text-white mt-1">{inspectedDetails.seg.streetName}</div>
                            <div className="text-[10px] font-mono text-white/55">
                              Ward {inspectedDetails.seg.wardNumber} · Officer: {inspectedDetails.officer.name} ·{' '}
                              {inspectedDetails.seg.material} · Ø{inspectedDetails.seg.diameterMm}mm
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              selectSegment(inspectedDetails.seg.id, true);
                              setStressModalOpen(false);
                            }}
                            className="px-3 py-1.5 rounded-full border border-[#E196A1]/50 bg-[#E196A1]/15 hover:bg-[#E196A1]/25 text-[#F2C8CE] text-[10.5px] font-mono font-semibold inline-flex items-center gap-1"
                          >
                            <span>Fly &amp; Attach on Map</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                          {inspectedDetails.details.allAxisBreakdowns.map((b) => {
                            const isPrimary = b.axis.code === inspectedDetails.details.primaryAxis.code;
                            return (
                              <div
                                key={b.axis.code}
                                className={`rounded-lg border p-2 text-[10px] space-y-0.5 ${
                                  isPrimary
                                    ? 'border-rose-500/60 bg-rose-950/35'
                                    : b.earlyBreach
                                    ? 'border-amber-500/40 bg-amber-950/20'
                                    : 'border-white/[0.08] bg-[#090709]'
                                }`}
                              >
                                <div className="flex items-center justify-between font-mono">
                                  <span className="font-bold text-white">
                                    {b.axis.code} · {b.axis.shortName}
                                  </span>
                                  <span className={isPrimary ? 'text-rose-300 font-bold' : b.earlyBreach ? 'text-amber-300 font-semibold' : 'text-emerald-300'}>
                                    {b.failAt.toFixed(2)}x {isPrimary ? '(FIRST)' : b.earlyBreach ? '(EARLY)' : '(OK)'}
                                  </span>
                                </div>
                                <div className="text-[9.5px] text-white/65">{b.note}</div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3 space-y-2">
                          <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-emerald-300 font-bold flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Lowest-Cost Municipal Prevention Plan
                          </div>
                          {inspectedDetails.details.mitigations.map((m, i) => (
                            <div key={`${m.axisCode}-${i}`} className="rounded-lg bg-[#090709]/90 border border-white/[0.09] p-2.5 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11.5px] font-semibold text-white">[{m.axisCode}] {m.actionTitle}</span>
                                {m.zeroDigging && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 font-mono text-[8.5px] font-bold">
                                    ZERO DIG
                                  </span>
                                )}
                              </div>
                              <p className="text-[10.5px] text-white/70">{m.explanation}</p>
                              <div className="flex flex-wrap gap-2 font-mono text-[9.5px]">
                                <span className="text-emerald-300 font-bold">Cost: {m.estimatedCostInr}</span>
                                <span className="text-[#F2C8CE]">Avoids: {m.avoidedBurstCostInr}</span>
                                <span className="text-white/65">{m.crewEffort}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className="py-16 text-center text-[11px] font-mono text-white/45">
                        Select any conduit on the left to inspect its 6-axis yield breakdown.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: LOW-COST PRECAUTIONARY PLAYBOOK */}
              {activeTab === 'playbook' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3.5 flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-emerald-300 font-bold flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4" />
                        Municipal Friendly Defense Strategy: Stop Failures Before Road Cuts
                      </div>
                      <p className="text-[11px] text-white/75 mt-0.5">
                        Prioritized non-destructive and minimal-pit interventions derived directly from the 250 benchmark scenarios to protect municipal budgets.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                    <div className="rounded-xl border border-white/[0.09] bg-[#120E11] p-3.5 space-y-2.5">
                      <div className="text-[10.5px] font-mono uppercase tracking-wider text-emerald-300 font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Tier 1 · Zero-Digging Immediate Wins ({groupedPlaybook.zeroDig.length})
                      </div>
                      {groupedPlaybook.zeroDig.map((p) => (
                        <div key={`${p.layer}-${p.id}`} className="rounded-lg bg-[#090709] border border-white/[0.08] p-2.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-semibold text-white">
                              {p.layer} · {p.precautionTitle}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-mono text-[8.5px] font-bold">
                              NO ROAD CUT
                            </span>
                          </div>
                          <p className="text-[10.5px] text-white/70 leading-snug">{p.precautionDetail}</p>
                          <div className="flex flex-wrap gap-2 font-mono text-[9.5px] pt-0.5">
                            <span className="text-emerald-300 font-bold">Cost: {p.estimatedCostInr}</span>
                            <span className="text-[#F2C8CE]">Saves: {p.avoidedCostInr}</span>
                            <span className="text-white/55">{p.crewEffort}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl border border-white/[0.09] bg-[#120E11] p-3.5 space-y-2.5">
                      <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#ECC0C7] font-bold flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5" />
                        Tier 2 · Targeted Keyhole Rehab &amp; Leak Clamp ({groupedPlaybook.targetedRehab.length})
                      </div>
                      {groupedPlaybook.targetedRehab.map((p) => (
                        <div key={`${p.layer}-${p.id}`} className="rounded-lg bg-[#090709] border border-white/[0.08] p-2.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-semibold text-white">
                              {p.layer} · {p.precautionTitle}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#E196A1]/20 text-[#F2C8CE] font-mono text-[8.5px] font-bold">
                              1M KEYHOLE
                            </span>
                          </div>
                          <p className="text-[10.5px] text-white/70 leading-snug">{p.precautionDetail}</p>
                          <div className="flex flex-wrap gap-2 font-mono text-[9.5px] pt-0.5">
                            <span className="text-emerald-300 font-bold">Cost: {p.estimatedCostInr}</span>
                            <span className="text-[#F2C8CE]">Saves: {p.avoidedCostInr}</span>
                            <span className="text-white/55">{p.crewEffort}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: EARLIEST 10,000 FAILING SEGMENTS & DETAILED FAILURE DIAGNOSIS */}
              {activeTab === 'earliest10k' && (
                <div className="space-y-3.5">
                  {/* Top Aggregate Breakdown Across All 10,000 Segments */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                    <div className="lg:col-span-5 rounded-xl border border-white/[0.09] bg-[#120E11] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-rose-300 font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          First {tenKStats.count.toLocaleString()} Failing Conduits Overview
                        </span>
                        <span className="font-mono text-[10px] text-[#ECC0C7] font-bold">
                          {tenKStats.minLoadX.toFixed(2)}x – {tenKStats.maxLoadX.toFixed(2)}x Load
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[9.5px]">
                        <div className="rounded-lg bg-[#090709] border border-white/[0.07] p-2">
                          <div className="text-white/45">Pre-1975 Era</div>
                          <div className="text-[13px] font-bold text-rose-300 tabular mt-0.5">
                            {tenKStats.oldEraCount.toLocaleString()}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#090709] border border-white/[0.07] p-2">
                          <div className="text-white/45">Patchwork Fixes</div>
                          <div className="text-[13px] font-bold text-amber-300 tabular mt-0.5">
                            {tenKStats.patchworkCount.toLocaleString()}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#090709] border border-white/[0.07] p-2">
                          <div className="text-white/45">Shallow Cover</div>
                          <div className="text-[13px] font-bold text-[#F2C8CE] tabular mt-0.5">
                            {tenKStats.shallowCount.toLocaleString()}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#090709] border border-white/[0.07] p-2">
                          <div className="text-white/45">Map Drift</div>
                          <div className="text-[13px] font-bold text-sky-300 tabular mt-0.5">
                            {tenKStats.driftCount.toLocaleString()}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 font-mono text-[9.5px] pt-1">
                        {UTILITIES_ORDER.map((u) => {
                          const cnt = tenKStats.byUtility[u];
                          const pct = tenKStats.count ? ((cnt / tenKStats.count) * 100).toFixed(1) : '0.0';
                          return (
                            <span
                              key={u}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#090709] border border-white/[0.08] text-white/85"
                            >
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: UTILITY_BY_ID[u].hex }} />
                              <span>{UTILITY_BY_ID[u].label}:</span>
                              <strong className="text-white">{cnt.toLocaleString()}</strong>
                              <span className="text-white/45">({pct}%)</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Why These 10,000 Failed First (Root-Cause Distribution ST-1..ST-6) */}
                    <div className="lg:col-span-7 rounded-xl border border-white/[0.09] bg-[#120E11] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#E196A1] font-bold">
                          Root Causes: Why These {tenKStats.count.toLocaleString()} Segments Failed First
                        </span>
                        <button
                          type="button"
                          onClick={export10kCsv}
                          className="px-2.5 py-1 rounded-full border border-[#E196A1]/45 bg-[#E196A1]/15 hover:bg-[#E196A1]/25 text-[10px] font-mono text-[#F2C8CE] inline-flex items-center gap-1 transition-colors"
                        >
                          <Download className="w-3 h-3" />
                          <span>Export Filtered ({filtered10k.length.toLocaleString()}) CSV</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {STRESS_AXES.map((ax, idx) => {
                          const cnt = tenKStats.byAxis[idx] || 0;
                          const pct = tenKStats.count ? Math.round((cnt / tenKStats.count) * 100) : 0;
                          const isSelected = tenKAxisFilter === idx;
                          return (
                            <button
                              key={ax.code}
                              type="button"
                              onClick={() => setTenKAxisFilter(isSelected ? 'all' : idx)}
                              className={`text-left rounded-lg border p-2 transition-colors space-y-1 ${
                                isSelected
                                  ? 'border-rose-400 bg-rose-950/35'
                                  : 'border-white/[0.08] bg-[#090709] hover:border-white/[0.18]'
                              }`}
                            >
                              <div className="flex items-center justify-between font-mono text-[10px]">
                                <span className="font-bold text-white">
                                  {ax.code} · {ax.shortName}
                                </span>
                                <span className="text-rose-300 font-bold tabular">
                                  {cnt.toLocaleString()} ({pct}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#E196A1] to-rose-500"
                                  style={{ width: `${Math.max(2, pct)}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Filter Bar & Pagination Controls */}
                  <div className="rounded-xl border border-white/[0.09] bg-[#120E11] p-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTenKUtilityFilter('all')}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-mono border ${
                          tenKUtilityFilter === 'all'
                            ? 'border-[#ECC0C7] bg-[#E196A1]/20 text-white'
                            : 'border-white/[0.1] text-white/60 hover:text-white'
                        }`}
                      >
                        All ({tenKStats.count.toLocaleString()})
                      </button>
                      {UTILITIES_ORDER.map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setTenKUtilityFilter(u)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-mono border inline-flex items-center gap-1 ${
                            tenKUtilityFilter === u
                              ? 'border-[#ECC0C7] bg-[#E196A1]/20 text-white'
                              : 'border-white/[0.1] text-white/60 hover:text-white'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: UTILITY_BY_ID[u].hex }} />
                          {UTILITY_BY_ID[u].label}
                        </button>
                      ))}

                      <select
                        value={tenKWardFilter === 'all' ? 'all' : String(tenKWardFilter)}
                        onChange={(e) => setTenKWardFilter(e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10))}
                        className="bg-[#090709] border border-white/[0.12] rounded-full px-2.5 py-1 text-[10px] font-mono text-white/85"
                      >
                        <option value="all">All Wards ({tenKStats.wardsCovered.length})</option>
                        {tenKStats.wardsCovered.map((wn) => (
                          <option key={wn} value={wn}>
                            Ward {wn}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1.5 bg-[#090709] border border-white/[0.12] rounded-full px-2.5 py-1">
                        <Search className="w-3 h-3 text-[#E196A1]" />
                        <input
                          value={tenKQuery}
                          onChange={(e) => setTenKQuery(e.target.value)}
                          placeholder="Search ID, street, material..."
                          className="w-40 bg-transparent text-[10px] font-mono text-white placeholder:text-white/40 focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Pagination + Quick Rank Jumps */}
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      <span className="text-white/55">
                        Showing ranks {(safeTenKPage - 1) * TEN_K_PAGE_SIZE + 1}–
                        {Math.min(safeTenKPage * TEN_K_PAGE_SIZE, filtered10k.length)} of{' '}
                        <strong className="text-white">{filtered10k.length.toLocaleString()}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setTenKPage((p) => Math.max(1, p - 1))}
                        disabled={safeTenKPage <= 1}
                        className="p-1 rounded-full border border-white/[0.12] bg-[#090709] text-white/80 hover:border-[#E196A1] disabled:opacity-35"
                        title="Previous 50 segments"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2 text-[#ECC0C7] font-bold">
                        {safeTenKPage} / {total10kPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTenKPage((p) => Math.min(total10kPages, p + 1))}
                        disabled={safeTenKPage >= total10kPages}
                        className="p-1 rounded-full border border-white/[0.12] bg-[#090709] text-white/80 hover:border-[#E196A1] disabled:opacity-35"
                        title="Next 50 segments"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      {total10kPages >= 20 && (
                        <div className="flex items-center gap-1 ml-1">
                          {[1, Math.ceil(total10kPages * 0.25), Math.ceil(total10kPages * 0.5), total10kPages].map((pg) => (
                            <button
                              key={pg}
                              type="button"
                              onClick={() => setTenKPage(pg)}
                              className={`px-1.5 py-0.5 rounded border text-[9px] ${
                                safeTenKPage === pg
                                  ? 'border-[#ECC0C7] bg-[#E196A1]/20 text-white'
                                  : 'border-white/[0.1] text-white/50 hover:text-white'
                              }`}
                            >
                              #{Math.min(filtered10k.length, (pg - 1) * TEN_K_PAGE_SIZE + 1)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Detailed Per-Segment Diagnostic Cards */}
                  <div className="space-y-2">
                    {hydrated10kPage.map(({ item, rankNum, seg, officer, details, reasons }) => {
                      const isExpanded = tenKExpandedId === item.segmentId;
                      const primaryAx = STRESS_AXES[item.primaryAxisIndex] || STRESS_AXES[0];
                      const utilMeta = UTILITY_BY_ID[item.utility];
                      return (
                        <div
                          key={item.segmentId}
                          className="rounded-xl border border-white/[0.09] bg-[#120E11] p-3 space-y-2 hover:border-white/[0.2] transition-colors"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/45 font-mono text-[10.5px] font-bold text-rose-200">
                                  RANK #{rankNum.toLocaleString()}
                                </span>
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: utilMeta.hex }}
                                />
                                <span className="font-mono text-[12px] font-bold text-white">{item.segmentId}</span>
                                <span className="text-[11px] font-medium text-white/90 truncate">{item.streetName}</span>
                                <span className="px-2 py-0.5 rounded-full bg-white/[0.06] font-mono text-[9.5px] text-white/75">
                                  Ward {item.wardNumber} · {officer.name}
                                </span>
                              </div>

                              {seg && (
                                <div className="flex flex-wrap items-center gap-2 font-mono text-[9.5px] text-white/60">
                                  <span>{utilMeta.label}</span>
                                  <span>·</span>
                                  <span>{seg.material}</span>
                                  <span>·</span>
                                  <span>Ø{seg.diameterMm}mm</span>
                                  <span>·</span>
                                  <span>Installed {seg.installYear} ({2026 - seg.installYear} yrs)</span>
                                  <span>·</span>
                                  <span>Depth {seg.meanDepthM >= 0 ? '+' : ''}{seg.meanDepthM.toFixed(2)}m</span>
                                  {seg.isTrunk && (
                                    <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-200">TRUNK</span>
                                  )}
                                  {seg.hasRecordedDrift && (
                                    <span className="px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-200">MAP DRIFT</span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <div className="text-right font-mono">
                                <div className="text-[12.5px] font-bold text-rose-300 tabular">
                                  {item.firstFailMultiplier.toFixed(2)}x fail
                                </div>
                                <div className="text-[9px] text-[#F2C8CE]">
                                  {primaryAx.code}: {primaryAx.shortName}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => setTenKExpandedId(isExpanded ? null : item.segmentId)}
                                className="px-2.5 py-1 rounded-full border border-white/[0.12] bg-white/[0.04] hover:border-[#E196A1]/50 text-[9.5px] font-mono text-white/85 inline-flex items-center gap-1"
                              >
                                <span>{isExpanded ? 'Hide 6 Axes' : 'Full Analysis'}</span>
                                {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  selectSegment(item.segmentId, true);
                                  setStressModalOpen(false);
                                }}
                                className="px-2.5 py-1 rounded-full border border-[#E196A1]/50 bg-[#E196A1]/15 hover:bg-[#E196A1]/25 text-[9.5px] font-mono text-[#F2C8CE] inline-flex items-center gap-1"
                              >
                                <MapPin className="w-3 h-3" />
                                <span>Fly</span>
                              </button>
                            </div>
                          </div>

                          {/* Why It Failed in Detail */}
                          <div className="rounded-lg bg-[#090709] border border-white/[0.07] p-2.5 space-y-1">
                            <div className="text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#E196A1] font-semibold">
                              Detailed Failure Diagnosis (Why #{rankNum.toLocaleString()} Failed)
                            </div>
                            <ul className="space-y-0.5 text-[10.5px] text-white/80 list-disc list-inside">
                              {reasons.map((r, rIdx) => (
                                <li key={rIdx} className="leading-snug">{r}</li>
                              ))}
                            </ul>
                          </div>

                          {isExpanded && details && (
                            <div className="space-y-2 pt-1">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5 font-mono text-[9.5px]">
                                {details.allAxisBreakdowns.map((b) => {
                                  const isPrimary = b.axis.code === details.primaryAxis.code;
                                  return (
                                    <div
                                      key={b.axis.code}
                                      className={`rounded-lg border p-2 ${
                                        isPrimary
                                          ? 'border-rose-500/60 bg-rose-950/35'
                                          : b.earlyBreach
                                          ? 'border-amber-500/40 bg-amber-950/20'
                                          : 'border-white/[0.08] bg-[#090709]'
                                      }`}
                                    >
                                      <div className="flex justify-between font-bold text-white">
                                        <span>{b.axis.code} {b.axis.shortName}</span>
                                        <span className={isPrimary ? 'text-rose-300' : b.earlyBreach ? 'text-amber-300' : 'text-emerald-300'}>
                                          {b.failAt.toFixed(2)}x
                                        </span>
                                      </div>
                                      <div className="text-[9px] text-white/65 font-sans mt-0.5 leading-snug">{b.note}</div>
                                    </div>
                                  );
                                })}
                              </div>

                              {details.mitigations[0] && (
                                <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                                  <div>
                                    <span className="font-mono text-emerald-300 font-bold">LOW-COST PREVENTION: </span>
                                    <span className="font-semibold text-white">{details.mitigations[0].actionTitle}</span>
                                    <span className="text-white/70"> — {details.mitigations[0].explanation}</span>
                                  </div>
                                  <div className="font-mono text-[9.5px] text-emerald-200 shrink-0">
                                    Cost: <strong>{details.mitigations[0].estimatedCostInr}</strong> · Saves{' '}
                                    <strong>{details.mitigations[0].avoidedBurstCostInr}</strong>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
