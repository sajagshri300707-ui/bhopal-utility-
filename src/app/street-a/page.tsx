'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  INSPECTION_POINTS,
  type StreetUtilityType,
} from '@/data/inspectionPoints';
import { StreetAScene3D } from '@/components/streetA/StreetAScene3D';
import { StreetAHudPanels } from '@/components/streetA/StreetAHudPanels';
import { CrossSectionModal } from '@/components/streetA/CrossSectionModal';
import { DispatchCrewModal } from '@/components/hud/DispatchCrewModal';
import { ComplaintsRegisterModal } from '@/components/hud/ComplaintsRegisterModal';
import { PipelineMapUpdateModal } from '@/components/hud/PipelineMapUpdateModal';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

export default function UndergroundStreetAPage() {
  const [visibleUtilities, setVisibleUtilities] = useState<Record<StreetUtilityType, boolean>>({
    water: true,
    electric: true,
    data: true,
    gas: true,
    sewer: true,
  });
  const [showRoadSlab, setShowRoadSlab] = useState(true);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  const mapOverridesById = useGroundTruthStore((s) => s.mapOverridesById);

  const selectedPoint = useMemo(() => {
    if (!selectedPointId) return null;
    const base = INSPECTION_POINTS.find((p) => p.id === selectedPointId);
    if (!base) return null;
    const patch = mapOverridesById[base.id];
    if (!patch) return base;
    return {
      ...base,
      streetName: patch.streetName ?? base.streetName,
      summaryDepthM: patch.meanDepthM ?? base.summaryDepthM,
      pipes: base.pipes.map((p, idx) =>
        idx === 0
          ? {
              ...p,
              depthM: patch.meanDepthM ?? p.depthM,
              diameterMm: patch.diameterMm ?? p.diameterMm,
              material: (patch.material as typeof p.material) ?? p.material,
              status: patch.isAbandoned ? ('abandoned' as const) : ('active' as const),
            }
          : p
      ),
    };
  }, [selectedPointId, mapOverridesById]);

  const handleToggleUtility = useCallback((u: StreetUtilityType) => {
    setVisibleUtilities((prev) => ({ ...prev, [u]: !prev[u] }));
  }, []);

  const handlePrevPoint = useCallback(() => {
    setSelectedPointId((cur) => {
      if (!cur) return INSPECTION_POINTS[INSPECTION_POINTS.length - 1].id;
      const idx = INSPECTION_POINTS.findIndex((p) => p.id === cur);
      const prevIdx = (idx - 1 + INSPECTION_POINTS.length) % INSPECTION_POINTS.length;
      return INSPECTION_POINTS[prevIdx].id;
    });
  }, []);

  const handleNextPoint = useCallback(() => {
    setSelectedPointId((cur) => {
      if (!cur) return INSPECTION_POINTS[0].id;
      const idx = INSPECTION_POINTS.findIndex((p) => p.id === cur);
      const nextIdx = (idx + 1) % INSPECTION_POINTS.length;
      return INSPECTION_POINTS[nextIdx].id;
    });
  }, []);

  // Keyboard navigation: ArrowLeft / ArrowRight jump between points, Esc closes modal, 1-5 toggle layers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        setSelectedPointId(null);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextPoint();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevPoint();
      } else if (e.key === '1') handleToggleUtility('water');
      else if (e.key === '2') handleToggleUtility('electric');
      else if (e.key === '3') handleToggleUtility('data');
      else if (e.key === '4') handleToggleUtility('gas');
      else if (e.key === '5') handleToggleUtility('sewer');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNextPoint, handlePrevPoint, handleToggleUtility]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#080608] text-[#F5F2F3] select-none">
      <StreetAScene3D
        visibleUtilities={visibleUtilities}
        selectedPointId={selectedPointId}
        onSelectPoint={(id) => setSelectedPointId(id)}
        showRoadSlab={showRoadSlab}
        isModalOpen={selectedPoint !== null}
      />

      <StreetAHudPanels
        visibleUtilities={visibleUtilities}
        onToggleUtility={handleToggleUtility}
        showRoadSlab={showRoadSlab}
        onToggleRoadSlab={() => setShowRoadSlab((v) => !v)}
        selectedPoint={selectedPoint}
        onSelectPoint={(id) => setSelectedPointId(id)}
      />

      <CrossSectionModal
        point={selectedPoint}
        visibleUtilities={visibleUtilities}
        onClose={() => setSelectedPointId(null)}
        onPrev={handlePrevPoint}
        onNext={handleNextPoint}
      />

      <DispatchCrewModal />
      <ComplaintsRegisterModal />
      <PipelineMapUpdateModal />
    </main>
  );
}
