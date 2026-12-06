'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  History,
  MapPin,
  Save,
  Wrench,
  X,
} from 'lucide-react';
import { getWardOfficer } from '@/lib/constants/wardOfficers';
import type { RepairQuality } from '@/lib/engines/faultHistory';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

const MATERIAL_OPTIONS = [
  'Ductile Iron (DI K9)',
  'HDPE (PE100)',
  'PVC-U',
  'RCC NP3',
  'Cast Iron (CI)',
  'Coated Steel',
  'ACSR',
  'ADSS Fiber',
];

export function PipelineMapUpdateModal() {
  const {
    activeMapUpdateTarget,
    mapUpdates,
    openMapUpdateModal,
    applyPipelineMapUpdate,
    addFaultRepairLog,
  } = useGroundTruthStore();

  const [tab, setTab] = useState<'map' | 'repair'>('map');
  const [depthM, setDepthM] = useState(-1.8);
  const [diameterMm, setDiameterMm] = useState(250);
  const [material, setMaterial] = useState('Ductile Iron (DI K9)');
  const [streetName, setStreetName] = useState('');
  const [isAbandoned, setIsAbandoned] = useState(false);
  const [verifyDrift, setVerifyDrift] = useState(true);
  const [lateralShiftM, setLateralShiftM] = useState(0);

  // Repair log fields
  const [faultType, setFaultType] = useState('Circumferential Joint Leak');
  const [fixMethod, setFixMethod] = useState('Full 3.0m DI Pipe Spool Replacement + Electrofusion Sleeve');
  const [repairQuality, setRepairQuality] = useState<RepairQuality>('genuine');
  const [contractor, setContractor] = useState('Bhopal Municipal Maint. Cell');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!activeMapUpdateTarget) return;
    setDepthM(Number(activeMapUpdateTarget.meanDepthM.toFixed(2)));
    setDiameterMm(activeMapUpdateTarget.diameterMm);
    setMaterial(activeMapUpdateTarget.material);
    setStreetName(activeMapUpdateTarget.streetName);
    setIsAbandoned(activeMapUpdateTarget.isAbandoned);
    setVerifyDrift(activeMapUpdateTarget.hasRecordedDrift);
    setLateralShiftM(0);
    setSavedNotice(null);
  }, [activeMapUpdateTarget]);

  if (!activeMapUpdateTarget) return null;

  const officer = getWardOfficer(activeMapUpdateTarget.wardNumber);

  const handleSaveMapPatch = (e: React.FormEvent) => {
    e.preventDefault();
    const lonDelta = lateralShiftM / 102400;
    const summaryParts: string[] = [];
    if (Math.abs(depthM - activeMapUpdateTarget.meanDepthM) > 0.01) {
      summaryParts.push(`Depth Z: ${activeMapUpdateTarget.meanDepthM.toFixed(2)}m → ${depthM.toFixed(2)}m`);
    }
    if (diameterMm !== activeMapUpdateTarget.diameterMm) {
      summaryParts.push(`Ø: ${activeMapUpdateTarget.diameterMm}mm → ${diameterMm}mm`);
    }
    if (material !== activeMapUpdateTarget.material) {
      summaryParts.push(`Material: ${material}`);
    }
    if (verifyDrift && activeMapUpdateTarget.hasRecordedDrift) {
      summaryParts.push('CAD Drift Ground-Truth Confirmed');
    }
    if (Math.abs(lateralShiftM) > 0.01) {
      summaryParts.push(`Lateral Map Shift: ${lateralShiftM > 0 ? '+' : ''}${lateralShiftM}m`);
    }

    applyPipelineMapUpdate(
      activeMapUpdateTarget.segmentId,
      streetName || activeMapUpdateTarget.streetName,
      activeMapUpdateTarget.wardNumber,
      {
        meanDepthM: depthM,
        diameterMm,
        material,
        streetName: streetName || activeMapUpdateTarget.streetName,
        isAbandoned,
        hasRecordedDrift: verifyDrift ? false : activeMapUpdateTarget.hasRecordedDrift,
        lateralShiftLon: lonDelta,
      },
      summaryParts.length > 0 ? summaryParts.join(' · ') : 'Verified existing as-built attributes'
    );
  };

  const handleAddRepair = (e: React.FormEvent) => {
    e.preventDefault();
    addFaultRepairLog(activeMapUpdateTarget.segmentId, {
      date: '2026-12-07',
      faultType: faultType.trim() || 'Corridor Pipe Intervention',
      fixMethod: fixMethod.trim() || 'Field Intervention',
      repairQuality,
      contractor: contractor.trim() || 'Municipal Maintenance',
      stationRatio: 0.48,
      verifiedBy: `${officer.name} (${officer.officerId})`,
    });
    setSavedNotice(
      repairQuality === 'patchwork'
        ? 'Logged temporary Patchwork repair — risk score elevated & auto-flagged in Complaints.'
        : 'Logged Genuine permanent replacement — risk forecast lowered cleanly.'
    );
  };

  return (
    <div
      className="fixed inset-0 z-[72] flex items-center justify-center bg-black/76 backdrop-blur-md p-4"
      onClick={() => openMapUpdateModal(null)}
      role="dialog"
      aria-modal="true"
      aria-label="Update Pipeline Map & Repair Records"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] rounded-2xl border border-white/[0.13] bg-[#0B090B]/98 shadow-[0_28px_84px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-white/[0.09] bg-[#141013] flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E196A1]">
              As-Built Twin Editor · {activeMapUpdateTarget.segmentId} · Ward {activeMapUpdateTarget.wardNumber}
            </div>
            <h3 className="text-[16px] font-semibold text-white">
              Update Pipeline Map &amp; Fault Repairs
            </h3>
          </div>
          <button
            type="button"
            onClick={() => openMapUpdateModal(null)}
            className="p-1.5 rounded-full text-white/55 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-3 pb-2 border-b border-white/[0.08] bg-[#100D10] flex items-center justify-between gap-2">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#090709] border border-white/[0.08] w-full max-w-md">
            <button
              type="button"
              onClick={() => setTab('map')}
              className={`py-1 px-3 rounded-full text-[11px] font-mono flex items-center justify-center gap-1.5 ${
                tab === 'map'
                  ? 'bg-gradient-to-b from-[#ECC0C7] to-[#CE7A87] text-[#170C10] font-semibold'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Update Pipeline Geometry</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('repair')}
              className={`py-1 px-3 rounded-full text-[11px] font-mono flex items-center justify-center gap-1.5 ${
                tab === 'repair'
                  ? 'bg-gradient-to-b from-[#ECC0C7] to-[#CE7A87] text-[#170C10] font-semibold'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Log Fault / Repair Type</span>
            </button>
          </div>
          <span className="hidden sm:inline text-[10px] font-mono text-white/50">
            Officer: {officer.name}
          </span>
        </div>

        <div className="flex-1 p-5 overflow-y-auto custom-scrollbar space-y-4">
          {tab === 'map' ? (
            <form onSubmit={handleSaveMapPatch} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                <label className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#E196A1]">Elevation / Depth Z (m)</span>
                  <input
                    type="number"
                    step="0.05"
                    value={depthM}
                    onChange={(e) => setDepthM(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-xl border border-white/[0.12] bg-[#090709] px-3 py-2 font-mono text-white focus:border-[#E196A1] focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#E196A1]">Diameter Ø (mm)</span>
                  <input
                    type="number"
                    step="10"
                    value={diameterMm}
                    onChange={(e) => setDiameterMm(parseInt(e.target.value, 10) || 100)}
                    className="w-full rounded-xl border border-white/[0.12] bg-[#090709] px-3 py-2 font-mono text-white focus:border-[#E196A1] focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#E196A1]">Conduit Material</span>
                  <select
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.12] bg-[#090709] px-3 py-2 text-white focus:border-[#E196A1] focus:outline-none"
                  >
                    {MATERIAL_OPTIONS.includes(material) ? null : (
                      <option value={material} className="bg-[#120E11]">{material}</option>
                    )}
                    {MATERIAL_OPTIONS.map((m) => (
                      <option key={m} value={m} className="bg-[#120E11]">
                        {m}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#E196A1]">Lateral Map Offset ΔX (m)</span>
                  <input
                    type="number"
                    step="0.5"
                    min={-15}
                    max={15}
                    value={lateralShiftM}
                    onChange={(e) => setLateralShiftM(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-xl border border-white/[0.12] bg-[#090709] px-3 py-2 font-mono text-white focus:border-[#E196A1] focus:outline-none"
                  />
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[10px] font-mono uppercase text-[#E196A1]">Street / Corridor Designation</span>
                  <input
                    value={streetName}
                    onChange={(e) => setStreetName(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.12] bg-[#090709] px-3 py-2 text-white focus:border-[#E196A1] focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-[12px]">
                <label className="inline-flex items-center gap-2 cursor-pointer text-white/85">
                  <input
                    type="checkbox"
                    checked={verifyDrift}
                    onChange={(e) => setVerifyDrift(e.target.checked)}
                    className="accent-[#E196A1]"
                  />
                  <span>Mark GPS / GPR Verified (Clear Legacy CAD Drift)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-white/85">
                  <input
                    type="checkbox"
                    checked={isAbandoned}
                    onChange={(e) => setIsAbandoned(e.target.checked)}
                    className="accent-[#E196A1]"
                  />
                  <span>Capped / Abandoned Line</span>
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openMapUpdateModal(null)}
                  className="px-4 py-2 rounded-full border border-white/[0.12] text-[12px] text-white/70"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-b from-[#ECC0C7] to-[#CE7A87] text-[#170C10] text-[12px] font-semibold"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Apply Changes to Live Map</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleAddRepair} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                <label className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#E196A1]">Fault Observed</span>
                  <input
                    value={faultType}
                    onChange={(e) => setFaultType(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.12] bg-[#090709] px-3 py-2 text-white focus:border-[#E196A1] focus:outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#E196A1]">Repair Classification</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRepairQuality('genuine')}
                      className={`py-2 px-2.5 rounded-xl font-mono text-[11px] border ${
                        repairQuality === 'genuine'
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 font-semibold'
                          : 'border-white/[0.12] text-white/55'
                      }`}
                    >
                      GENUINE FIX
                    </button>
                    <button
                      type="button"
                      onClick={() => setRepairQuality('patchwork')}
                      className={`py-2 px-2.5 rounded-xl font-mono text-[11px] border ${
                        repairQuality === 'patchwork'
                          ? 'border-rose-400/60 bg-rose-500/20 text-rose-200 font-semibold'
                          : 'border-white/[0.12] text-white/55'
                      }`}
                    >
                      PATCHWORK
                    </button>
                  </div>
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[10px] font-mono uppercase text-[#E196A1]">How We Fixed It (Engineering Method)</span>
                  <input
                    value={fixMethod}
                    onChange={(e) => setFixMethod(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.12] bg-[#090709] px-3 py-2 text-white focus:border-[#E196A1] focus:outline-none"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[10px] font-mono uppercase text-[#E196A1]">Repair Contractor / Squad</span>
                  <input
                    value={contractor}
                    onChange={(e) => setContractor(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.12] bg-[#090709] px-3 py-2 text-white focus:border-[#E196A1] focus:outline-none"
                  />
                </label>
              </div>

              {savedNotice && (
                <div className="p-2.5 rounded-xl border border-emerald-400/40 bg-emerald-950/35 text-[11.5px] font-mono text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{savedNotice}</span>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-b from-[#ECC0C7] to-[#CE7A87] text-[#170C10] text-[12px] font-semibold"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Record Repair &amp; Recalculate Risk</span>
                </button>
              </div>
            </form>
          )}

          {/* Recent Map Revisions Log */}
          {mapUpdates.length > 0 && (
            <div className="pt-3 border-t border-white/[0.08] space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-white/50 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#E196A1]" />
                Recent Live Map Changes ({mapUpdates.length})
              </div>
              <div className="space-y-1.5 max-h-32 overflow-y-auto custom-scrollbar">
                {mapUpdates.slice(0, 6).map((u) => (
                  <div key={u.id} className="p-2 rounded-xl bg-[#090709] border border-white/[0.07] text-[10.5px] font-mono flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[#F2C8CE] font-semibold">{u.segmentId}</span>
                      <span className="text-white/40"> · </span>
                      <span className="text-white/85">{u.changesSummary}</span>
                    </div>
                    <span className="text-white/45 shrink-0">{u.updatedByOfficer}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
