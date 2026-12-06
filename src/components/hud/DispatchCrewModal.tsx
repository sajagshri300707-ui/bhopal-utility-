'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eraser,
  FileUp,
  Paperclip,
  Send,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { getWardOfficer } from '@/lib/constants/wardOfficers';
import { useGroundTruthStore } from '@/store/useGroundTruthStore';

export function DispatchCrewModal() {
  const { activeDispatchTarget, openDispatchModal, submitCrewDispatch } = useGroundTruthStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [message, setMessage] = useState('');
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [attachmentSizeKb, setAttachmentSizeKb] = useState<number | null>(null);
  const [hasSignature, setHasSignature] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const officer = activeDispatchTarget ? getWardOfficer(activeDispatchTarget.wardNumber) : null;

  useEffect(() => {
    if (!activeDispatchTarget) return;
    setMessage(
      `Inspect ${activeDispatchTarget.segmentId} (${activeDispatchTarget.material}) along ${activeDispatchTarget.streetName}. Verify cover depth, valve isolation, and repair permanence.`
    );
    setAttachmentName(null);
    setAttachmentSizeKb(null);
    setHasSignature(false);
    setErrorMsg(null);
  }, [activeDispatchTarget]);

  if (!activeDispatchTarget || !officer) return null;

  const initStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = '#F2C8CE';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    setIsDrawing(true);
    setHasSignature(true);
    setErrorMsg(null);
  };

  const moveStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (canvas) {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasSignature(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentName(file.name);
    setAttachmentSizeKb(Math.max(1, Math.round(file.size / 1024)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setErrorMsg('Please enter inspection work-order instructions.');
      return;
    }
    if (!hasSignature || !canvasRef.current) {
      setErrorMsg('Ward Officer digital signature is required before dispatching field crew.');
      return;
    }

    const sigUrl = canvasRef.current.toDataURL('image/png');
    submitCrewDispatch({
      segmentId: activeDispatchTarget.segmentId,
      streetName: activeDispatchTarget.streetName,
      wardNumber: activeDispatchTarget.wardNumber,
      officerName: officer.name,
      officerId: officer.officerId,
      message: message.trim(),
      attachmentName,
      attachmentSizeKb,
      signatureDataUrl: sigUrl,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onClick={() => openDispatchModal(null)}
      role="dialog"
      aria-modal="true"
      aria-label="Send Crew to Inspection"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-xl rounded-2xl border border-white/[0.14] bg-[#0E0B0E]/98 shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-white/[0.09] bg-[#141013] flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E196A1]">
              Work Order Authorization · {activeDispatchTarget.segmentId}
            </div>
            <h3 className="text-[16px] font-semibold text-white">
              Send Crew to Inspection
            </h3>
          </div>
          <button
            type="button"
            onClick={() => openDispatchModal(null)}
            className="p-1.5 rounded-full text-white/55 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto custom-scrollbar">
          {/* Assigned Ward Officer Badge */}
          <div className="p-3 rounded-xl border border-[#E196A1]/30 bg-[#171115] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E196A1]/15 border border-[#E196A1]/35 flex items-center justify-center">
                <UserCheck className="w-4 h-4 text-[#E196A1]" />
              </div>
              <div>
                <div className="text-[13px] font-semibold text-white">{officer.name}</div>
                <div className="text-[10.5px] font-mono text-white/60">
                  {officer.officerId} · Ward {activeDispatchTarget.wardNumber} · {officer.zone}
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-white/[0.06] border border-white/[0.1] text-[#F2C8CE]">
              Risk {activeDispatchTarget.riskScore}/100
            </span>
          </div>

          {/* 1. Attach Complaint / Inspection File */}
          <div className="space-y-1.5">
            <label className="block text-[10.5px] font-mono uppercase tracking-wider text-[#E196A1]">
              01 · Attach Complaint / Evidence File
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex-1 min-w-[200px] cursor-pointer rounded-xl border border-dashed border-white/[0.18] hover:border-[#E196A1]/60 bg-[#090709] px-3.5 py-2.5 flex items-center gap-2.5 text-[12px] text-white/75 transition-colors">
                <FileUp className="w-4 h-4 text-[#E196A1] shrink-0" />
                <span className="truncate">
                  {attachmentName
                    ? `${attachmentName} (${attachmentSizeKb} KB)`
                    : 'Choose complaint PDF, site photo, or GPR report...'}
                </span>
                <input
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.dwg"
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setAttachmentName(`CMP_${activeDispatchTarget.segmentId}_Evidence.pdf`);
                  setAttachmentSizeKb(284);
                }}
                className="px-3 py-2 rounded-xl border border-white/[0.12] bg-white/[0.04] hover:border-[#E196A1]/45 text-[11px] font-mono text-[#F2C8CE] inline-flex items-center gap-1.5"
                title="Attach sample field inspection dossier"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>Sample File</span>
              </button>
              {attachmentName && (
                <button
                  type="button"
                  onClick={() => {
                    setAttachmentName(null);
                    setAttachmentSizeKb(null);
                  }}
                  className="px-2.5 py-2 rounded-xl border border-rose-500/40 text-[10.5px] font-mono text-rose-300"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          {/* 2. Work Order / Complaint Message */}
          <div className="space-y-1.5">
            <label className="block text-[10.5px] font-mono uppercase tracking-wider text-[#E196A1]">
              02 · Field Directive &amp; Complaint Message
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="Enter field crew instructions, safety clearance directive, and observed fault details..."
              className="w-full rounded-xl border border-white/[0.12] focus:border-[#E196A1] bg-[#090709] px-3.5 py-2.5 text-[12.5px] text-white placeholder:text-white/35 focus:outline-none"
            />
          </div>

          {/* 3. Digital Signature Pad from Ward Officer */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10.5px] font-mono uppercase tracking-wider text-[#E196A1] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                03 · Ward Officer Digital Sign-Off ({officer.name})
              </label>
              <button
                type="button"
                onClick={clearSignature}
                className="text-[10.5px] font-mono text-white/60 hover:text-white inline-flex items-center gap-1"
              >
                <Eraser className="w-3 h-3" />
                <span>Clear Pad</span>
              </button>
            </div>
            <div className="relative rounded-xl border border-white/[0.14] bg-[#070507] overflow-hidden">
              <canvas
                ref={canvasRef}
                width={520}
                height={128}
                onPointerDown={initStroke}
                onPointerMove={moveStroke}
                onPointerUp={endStroke}
                onPointerCancel={endStroke}
                className="w-full h-32 touch-none cursor-crosshair block"
              />
              {!hasSignature && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[12px] font-mono text-white/30">
                  Draw Ward Officer signature here (Mouse or Touch)
                </div>
              )}
              <div className="px-3 py-1 border-t border-white/[0.07] bg-[#0D0A0C] flex items-center justify-between text-[9.5px] font-mono text-white/45">
                <span>Auth ID: {officer.officerId}</span>
                <span className={hasSignature ? 'text-emerald-300' : 'text-white/40'}>
                  {hasSignature ? 'Signature Captured ✓' : 'Awaiting Signature'}
                </span>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-xl border border-rose-500/50 bg-rose-950/40 text-[11.5px] text-rose-200 font-mono">
              {errorMsg}
            </div>
          )}

          {/* Footer Submit */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={() => openDispatchModal(null)}
              className="px-4 py-2 rounded-full border border-white/[0.12] text-[12px] text-white/70 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] text-[12px] font-semibold shadow-[0_6px_24px_rgba(225,150,161,0.3)] hover:brightness-105"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Authorize &amp; Dispatch Crew</span>
              {hasSignature && <CheckCircle2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
