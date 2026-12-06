'use client';

import React, { useCallback, useEffect, useMemo } from 'react';
import { BhopalCesiumViewport } from '@/components/map/BhopalCesiumViewport';
import { TopControlBar } from '@/components/hud/TopControlBar';
import { LeftLayerRail } from '@/components/hud/LeftLayerRail';
import { RightSegmentPanel } from '@/components/hud/RightSegmentPanel';
import { DepthAndExagControls } from '@/components/hud/DepthAndExagControls';
import { DispatchCrewModal } from '@/components/hud/DispatchCrewModal';
import { ComplaintsRegisterModal } from '@/components/hud/ComplaintsRegisterModal';
import { PipelineMapUpdateModal } from '@/components/hud/PipelineMapUpdateModal';
import { StressDemoOverlay } from '@/components/hud/StressDemoOverlay';
import { StressTestModal } from '@/components/hud/StressTestModal';
import { CrossSectionModal } from '@/components/streetA/CrossSectionModal';
import { buildBhopalLocationCrossSection } from '@/lib/engines/buildLocationCrossSection';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';
import type { StreetUtilityType } from '@/data/inspectionPoints';

export default function BhopalXRayTwinPage() {
  const {
    loadGraphTwin,
    loadError,
    segmentsById,
    segmentsByUtility,
    risers,
    visibleUtilities,
    selectedSegmentId,
    crossSectionModalOpen,
    toggleUtility,
    setShowRiskHeatmap,
    setShowRisers,
    showRiskHeatmap,
    showRisers,
    selectSegment,
    setCrossSectionModalOpen,
  } = useGroundTruthStore();

  useEffect(() => {
    loadGraphTwin();
  }, [loadGraphTwin]);

  const selectedSegment = useMemo(() => {
    if (!selectedSegmentId) return null;
    return segmentsById.get(selectedSegmentId) || null;
  }, [segmentsById, selectedSegmentId]);

  const mapRevision = useGroundTruthStore((s) => s.mapRevision);

  // Dynamically generate a bespoke 3D & 2D Cross-Section Point for the exact clicked Bhopal segment
  const locationCrossSection = useMemo(() => {
    if (!selectedSegment || !crossSectionModalOpen) return null;
    return buildBhopalLocationCrossSection(selectedSegment, segmentsByUtility, risers);
  }, [selectedSegment, crossSectionModalOpen, segmentsByUtility, risers, mapRevision]);

  // Peer segments in the same ward for ArrowLeft / ArrowRight & Previous / Next jumping
  const wardNeighborIds = useMemo(() => {
    if (!selectedSegment) return [];
    const list: string[] = [];
    for (const u of ['water', 'sewage', 'electricity', 'gas', 'telecom'] as const) {
      for (const s of segmentsByUtility[u]) {
        if (s.wardNumber === selectedSegment.wardNumber) {
          list.push(s.id);
          if (list.length >= 60) return list;
        }
      }
    }
    return list;
  }, [selectedSegment, segmentsByUtility]);

  const handlePrevSegment = useCallback(() => {
    if (!selectedSegmentId || wardNeighborIds.length === 0) return;
    const idx = wardNeighborIds.indexOf(selectedSegmentId);
    const prevIdx = idx <= 0 ? wardNeighborIds.length - 1 : idx - 1;
    selectSegment(wardNeighborIds[prevIdx], true);
  }, [selectedSegmentId, wardNeighborIds, selectSegment]);

  const handleNextSegment = useCallback(() => {
    if (!selectedSegmentId || wardNeighborIds.length === 0) return;
    const idx = wardNeighborIds.indexOf(selectedSegmentId);
    const nextIdx = idx === -1 ? 0 : (idx + 1) % wardNeighborIds.length;
    selectSegment(wardNeighborIds[nextIdx], true);
  }, [selectedSegmentId, wardNeighborIds, selectSegment]);

  const streetVisibleUtilities = useMemo<Record<StreetUtilityType, boolean>>(
    () => ({
      water: visibleUtilities.water,
      electric: visibleUtilities.electricity,
      data: visibleUtilities.telecom,
      gas: visibleUtilities.gas,
      sewer: visibleUtilities.sewage,
    }),
    [visibleUtilities]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '1') toggleUtility('water');
      else if (e.key === '2') toggleUtility('sewage');
      else if (e.key === '3') toggleUtility('electricity');
      else if (e.key === '4') toggleUtility('gas');
      else if (e.key === '5') toggleUtility('telecom');
      else if (e.key === 'r' || e.key === 'R') setShowRiskHeatmap(!showRiskHeatmap);
      else if (e.key === 'm' || e.key === 'M') setShowRisers(!showRisers);
      else if (e.key === 'ArrowLeft' && crossSectionModalOpen) {
        e.preventDefault();
        handlePrevSegment();
      } else if (e.key === 'ArrowRight' && crossSectionModalOpen) {
        e.preventDefault();
        handleNextSegment();
      } else if (e.key === 'Escape') {
        if (crossSectionModalOpen) setCrossSectionModalOpen(false);
        else selectSegment(null, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    toggleUtility,
    setShowRiskHeatmap,
    setShowRisers,
    showRiskHeatmap,
    showRisers,
    selectSegment,
    crossSectionModalOpen,
    setCrossSectionModalOpen,
    handlePrevSegment,
    handleNextSegment,
  ]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090709] text-[#F5F2F3]">
      <BhopalCesiumViewport />
      <TopControlBar />
      <LeftLayerRail />
      <RightSegmentPanel />
      <DepthAndExagControls />

      <CrossSectionModal
        point={locationCrossSection}
        visibleUtilities={streetVisibleUtilities}
        onClose={() => setCrossSectionModalOpen(false)}
        onPrev={handlePrevSegment}
        onNext={handleNextSegment}
      />

      <DispatchCrewModal />
      <ComplaintsRegisterModal />
      <PipelineMapUpdateModal />
      <StressDemoOverlay />
      <StressTestModal />

      {loadError && (
        <div className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 cad-panel px-4 py-2 text-[12px] font-mono text-[#FCA5A5] border-[#DC2626]">
          Load error: {loadError}
        </div>
      )}
    </main>
  );
}
