'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Paperclip,
  Plus,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { getWardOfficer } from '@/lib/constants/wardOfficers';
import {
  APP_REFERENCE_DATE,
  useGroundTruthStore,
  type LodgedComplaint,
} from '@/store/useGroundTruthStore';

export function ComplaintsRegisterModal() {
  const {
    complaintsModalOpen,
    lodgedComplaints,
    setComplaintsModalOpen,
    updateComplaintStatus,
    lodgeManualComplaint,
    selectSegment,
  } = useGroundTruthStore();

  const [filterCat, setFilterCat] = useState<'all' | LodgedComplaint['category']>('all');
  const [showNewForm, setShowNewForm] = useState(false);
  const [newSegId, setNewSegId] = useState('W-1042');
  const [newWard, setNewWard] = useState(34);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const filtered = useMemo(() => {
    if (filterCat === 'all') return lodgedComplaints;
    return lodgedComplaints.filter((c) => c.category === filterCat);
  }, [lodgedComplaints, filterCat]);

  if (!complaintsModalOpen) return null;

  const activeCount = lodgedComplaints.filter((c) => c.status !== 'RESOLVED').length;
  const missedCount = lodgedComplaints.filter((c) => c.category === 'missed_inspection' && c.status !== 'RESOLVED').length;
  const dispatchCount = lodgedComplaints.filter((c) => c.category === 'crew_dispatch').length;
  const patchworkCount = lodgedComplaints.filter((c) => c.category === 'patchwork_hazard' && c.status !== 'RESOLVED').length;

  const handleLodge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const off = getWardOfficer(newWard);
    lodgeManualComplaint({
      segmentId: newSegId.trim() || 'GENERAL',
      streetName: `Ward ${off.wardNumber} Corridor (${off.zone})`,
      wardNumber: off.wardNumber,
      officerName: off.name,
      officerId: off.officerId,
      category: 'manual_report',
      title: newTitle.trim(),
      description: newDesc.trim() || 'Filed via TerraLens Complaints Console.',
      dueDate: APP_REFERENCE_DATE,
    });
    setNewTitle('');
    setNewDesc('');
    setShowNewForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/78 backdrop-blur-md p-4"
      onClick={() => setComplaintsModalOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Active Lodged Complaints Register"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] rounded-2xl border border-white/[0.13] bg-[#0B090B]/98 shadow-[0_32px_96px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/[0.09] bg-[#141013] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center">
              <ClipboardList className="w-4 h-4 text-rose-300" />
            </div>
            <div>
              <h3 className="text-[16px] font-semibold text-white">
                Active Lodged Complaints &amp; Accountability Register
              </h3>
              <p className="text-[11px] font-mono text-white/55">
                Auto-tracks missed Ward Officer inspections, signed crew dispatches &amp; temporary patchwork hazards
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm((v) => !v)}
              className="px-3 py-1.5 rounded-full bg-[#E196A1]/15 border border-[#E196A1]/40 text-[#F2C8CE] text-[11px] font-mono inline-flex items-center gap-1.5 hover:bg-[#E196A1]/25"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>File Complaint</span>
            </button>
            <button
              type="button"
              onClick={() => setComplaintsModalOpen(false)}
              className="p-1.5 rounded-full text-white/55 hover:text-white hover:bg-white/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Strip & Filters */}
        <div className="px-5 py-3 border-b border-white/[0.08] bg-[#100D10] space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono">
            <div className="rounded-xl bg-[#090709] border border-white/[0.08] p-2.5">
              <div className="text-[9.5px] text-white/45 uppercase">Active Open</div>
              <div className="text-[17px] font-bold text-rose-300">{activeCount}</div>
            </div>
            <div className="rounded-xl bg-[#090709] border border-white/[0.08] p-2.5">
              <div className="text-[9.5px] text-white/45 uppercase">Missed Deadline (Auto)</div>
              <div className="text-[17px] font-bold text-amber-300">{missedCount}</div>
            </div>
            <div className="rounded-xl bg-[#090709] border border-white/[0.08] p-2.5">
              <div className="text-[9.5px] text-white/45 uppercase">Signed Crew Orders</div>
              <div className="text-[17px] font-bold text-[#F2C8CE]">{dispatchCount}</div>
            </div>
            <div className="rounded-xl bg-[#090709] border border-white/[0.08] p-2.5">
              <div className="text-[9.5px] text-white/45 uppercase">Patchwork Alerts</div>
              <div className="text-[17px] font-bold text-orange-300">{patchworkCount}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `All (${lodgedComplaints.length})` },
              { id: 'missed_inspection', label: 'Missed Inspection (Officer)' },
              { id: 'crew_dispatch', label: 'Signed Dispatches' },
              { id: 'patchwork_hazard', label: 'Patchwork Hazards' },
              { id: 'manual_report', label: 'Field Reports' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterCat(tab.id as typeof filterCat)}
                className={`px-3 py-1 rounded-full text-[10.5px] font-mono border transition-colors ${
                  filterCat === tab.id
                    ? 'bg-[#E196A1] text-[#170C10] border-[#E196A1] font-semibold'
                    : 'border-white/[0.1] bg-white/[0.03] text-white/60 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {showNewForm && (
            <form onSubmit={handleLodge} className="p-3.5 rounded-xl border border-[#E196A1]/35 bg-[#151014] grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                value={newSegId}
                onChange={(e) => setNewSegId(e.target.value)}
                placeholder="Segment ID (e.g. W-1042)"
                className="sm:col-span-3 rounded-lg border border-white/[0.12] bg-[#090709] px-2.5 py-1.5 text-[11.5px] font-mono text-white"
              />
              <input
                type="number"
                min={1}
                max={86}
                value={newWard}
                onChange={(e) => setNewWard(parseInt(e.target.value, 10) || 1)}
                placeholder="Ward #"
                className="sm:col-span-2 rounded-lg border border-white/[0.12] bg-[#090709] px-2.5 py-1.5 text-[11.5px] font-mono text-white"
              />
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Complaint subject..."
                className="sm:col-span-7 rounded-lg border border-white/[0.12] bg-[#090709] px-2.5 py-1.5 text-[11.5px] text-white"
              />
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Detailed description & accountability reason..."
                className="sm:col-span-9 rounded-lg border border-white/[0.12] bg-[#090709] px-2.5 py-1.5 text-[11.5px] text-white"
              />
              <button
                type="submit"
                className="sm:col-span-3 rounded-full bg-gradient-to-b from-[#ECC0C7] to-[#CE7A87] text-[#170C10] text-[11.5px] font-semibold px-3 py-1.5"
              >
                Lodge Complaint
              </button>
            </form>
          )}
        </div>

        {/* Complaint List */}
        <div className="flex-1 p-5 space-y-3 overflow-y-auto custom-scrollbar">
          {filtered.map((c) => {
            const isAutoOfficer = c.category === 'missed_inspection';
            const isResolved = c.status === 'RESOLVED';
            return (
              <div
                key={c.id}
                className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                  isResolved
                    ? 'border-white/[0.07] bg-[#110E11]/60 opacity-70'
                    : isAutoOfficer
                    ? 'border-rose-500/50 bg-rose-950/20'
                    : 'border-white/[0.1] bg-[#141013]/90'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#F2C8CE]">{c.id}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-mono uppercase border ${
                          isAutoOfficer
                            ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                            : c.category === 'crew_dispatch'
                            ? 'border-[#E196A1]/45 bg-[#E196A1]/15 text-[#F2C8CE]'
                            : c.category === 'patchwork_hazard'
                            ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                            : 'border-white/15 bg-white/[0.06] text-white/80'
                        }`}
                      >
                        {c.category.replace('_', ' ')}
                      </span>
                      <span className="text-[10.5px] font-mono text-white/45">{c.createdAt}</span>
                    </div>
                    <h4 className="text-[14px] font-semibold text-white flex items-center gap-1.5">
                      {isAutoOfficer && <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />}
                      {c.category === 'patchwork_hazard' && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
                      <span>{c.title}</span>
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-mono font-bold border ${
                        c.status === 'RESOLVED'
                          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                          : c.status === 'ACKNOWLEDGED'
                          ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                          : 'border-rose-400/60 bg-rose-500/25 text-rose-100'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                </div>

                <p className="text-[12px] text-white/75 leading-relaxed">{c.description}</p>

                {/* Officer + Attachment + Signature Strip */}
                <div className="pt-2 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono">
                  <div className="flex flex-wrap items-center gap-3 text-white/70">
                    <span className="inline-flex items-center gap-1.5 text-white">
                      <UserCheck className="w-3.5 h-3.5 text-[#E196A1]" />
                      <span>{c.officerName}</span>
                      <span className="text-white/45">({c.officerId})</span>
                    </span>
                    <span className="text-white/30">·</span>
                    <span>
                      {c.segmentId} · {c.streetName}
                    </span>
                    {c.attachmentName && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[10px] text-[#F2C8CE]">
                        <Paperclip className="w-3 h-3" />
                        {c.attachmentName}
                      </span>
                    )}
                    {c.signatureDataUrl && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#090709] border border-[#E196A1]/35">
                        <span className="text-[9px] text-white/50">SIGNED:</span>
                        <img
                          src={c.signatureDataUrl}
                          alt="Ward Officer Digital Signature"
                          className="h-5 w-16 object-contain"
                        />
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        selectSegment(c.segmentId, true);
                        setComplaintsModalOpen(false);
                      }}
                      className="px-2.5 py-1 rounded-full border border-white/[0.12] hover:border-[#E196A1]/60 text-[10px] text-white/80 inline-flex items-center gap-1"
                    >
                      <span>Locate</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                    {!isResolved && (
                      <button
                        type="button"
                        onClick={() => updateComplaintStatus(c.id, 'RESOLVED')}
                        className="px-2.5 py-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 text-[10px] text-emerald-200 inline-flex items-center gap-1 hover:bg-emerald-500/25"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Mark Resolved</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
