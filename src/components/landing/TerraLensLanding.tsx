'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Box,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  Layers,
  MapPin,
  Radar,
  ShieldCheck,
  TrendingDown,
  Users,
  Wrench,
} from 'lucide-react';
import {
  INSPECTION_POINTS,
  UTILITY_CONFIG,
  type StreetUtilityType,
} from '@/data/inspectionPoints';
import { CorridorCutaway3D } from '@/components/streetA/CorridorCutaway3D';
import { SubsurfaceStrataDiagram } from '@/components/landing/SubsurfaceStrataDiagram';

const HERO_FEATURED_IDS = ['P-01', 'P-02', 'P-03', 'P-07'] as const;
const UTILITIES_ORDER: StreetUtilityType[] = ['water', 'electric', 'data', 'gas', 'sewer'];

const PROBLEM_CARDS = [
  {
    code: '01 / SILOED RECORDS',
    title: 'Disconnected Utility Maps',
    body: 'Water, electricity, gas, and telecom CAD drawings sit in separate departmental archives with no shared 3D canvas.',
    icon: Layers,
    accent: '#38BDF8',
  },
  {
    code: '02 / UNKNOWN ACCURACY',
    title: 'Legacy CAD Drift',
    body: 'Years of undocumented valve swaps and emergency patchwork leave true buried pipe positions drifting from legacy records.',
    icon: Compass,
    accent: '#FACC15',
  },
  {
    code: '03 / BLIND EXCAVATION',
    title: 'Preventable Trench Strikes',
    body: 'Excavators dig blindly and rupture adjacent power feeders or potable water mains — triggering outages and delays.',
    icon: AlertTriangle,
    accent: '#F87171',
  },
  {
    code: '04 / REACTIVE REPAIRS',
    title: 'Wait-Until-It-Breaks Leaks',
    body: 'Cities discover silent underground water losses only after road cave-ins or service cuts surface above ground.',
    icon: Wrench,
    accent: '#D97706',
  },
];

const SOLUTION_PILLARS = [
  {
    step: '01',
    title: 'Confidence-Scored Mapping',
    tag: 'GREEN · YELLOW · RED',
    desc: 'Tags every underground segment as Verified, Estimated, or Outdated so engineers know map reliability before digging.',
    badge: 'Reliability First',
    icon: ShieldCheck,
    accent: '#10B981',
  },
  {
    step: '02',
    title: 'Self-Updating Field Loop',
    tag: 'LIVING FIELD SYNC',
    desc: 'Crews log geotagged photos, measured depths, and pipe repairs on site — automatically turning uncertain lines into verified ground truth.',
    badge: 'Zero Stale PDFs',
    icon: Activity,
    accent: '#38BDF8',
  },
  {
    step: '03',
    title: 'Cross-Utility Clash Detection',
    tag: '3D CLEARANCE GUARD',
    desc: 'Overlays water, sewer, electric, gas, and telecom lines vertically to flag dangerous clearance violations prior to road cuts.',
    badge: 'Strike Prevention',
    icon: Radar,
    accent: '#FACC15',
  },
  {
    step: '04',
    title: 'Explainable Fault Diagnosis',
    tag: 'TRANSPARENT RISK',
    desc: 'Combines asset age, material stress, and pressure anomalies to rank high-risk inspection corridors with clear engineering rationale.',
    badge: 'Audit-Ready',
    icon: CheckCircle2,
    accent: '#A78BFA',
  },
];

const COMPARISON_ROWS = [
  {
    metric: 'Cheaper',
    subtitle: '~70% lower upfront cost',
    traditional: 'Blanket GPR surveys across entire cities cost ₹24,000–₹32,000/km before a single repair starts.',
    terralens: 'Digitizes existing maps first and targets GPR only at high-risk Red corridors flagged by the twin.',
    icon: TrendingDown,
    accent: '#10B981',
  },
  {
    metric: 'Faster',
    subtitle: 'Instant pre-dig checks',
    traditional: 'Weeks of trial-pit digging and cross-department email threads to approve one urban road cut.',
    terralens: 'Inspect 3D depth strata, crossings, and clearance checks across utilities in seconds on one screen.',
    icon: Clock,
    accent: '#38BDF8',
  },
  {
    metric: 'Better',
    subtitle: 'Self-healing digital records',
    traditional: 'Static CAD files become obsolete immediately after the next undocumented repair or valve replacement.',
    terralens: 'Field updates continuously upgrade map confidence with full cross-utility visibility and audit logs.',
    icon: SparklesIcon,
    accent: '#FACC15',
  },
];

function SparklesIcon({ className }: { className?: string }) {
  return <ShieldCheck className={className} />;
}

const TEAM_MEMBERS = [
  { code: 'COR-01', name: 'Roshan Parihar', role: 'CoreFour · Product & Systems' },
  { code: 'COR-02', name: 'Sajag Shrivastava', role: 'CoreFour · Engineering & 3D GIS' },
  { code: 'COR-03', name: 'Mohit Kamatkar', role: 'CoreFour · Infrastructure Modeling' },
  { code: 'COR-04', name: 'Priyanshi Rai', role: 'CoreFour · Research & Strategy' },
];

export function TerraLensLanding() {
  const [heroPointId, setHeroPointId] = useState<string>('P-03');
  const [heroUtilities, setHeroUtilities] = useState<Record<StreetUtilityType, boolean>>({
    water: true,
    electric: true,
    data: true,
    gas: true,
    sewer: true,
  });

  const heroPoint = useMemo(() => {
    return INSPECTION_POINTS.find((p) => p.id === heroPointId) || INSPECTION_POINTS[0];
  }, [heroPointId]);

  const heroViolations = useMemo(() => {
    return heroPoint.clearances.filter((c) => !c.passed);
  }, [heroPoint]);

  // IntersectionObserver for smooth scroll-reveal transitions
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (els.length === 0) return;

    if (typeof IntersectionObserver === 'undefined') {
      els.forEach((el) => el.setAttribute('data-reveal', 'visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-reveal', 'visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -10px 0px' }
    );

    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const toggleHeroUtility = (u: StreetUtilityType) => {
    setHeroUtilities((prev) => ({ ...prev, [u]: !prev[u] }));
  };

  return (
    <div className="relative min-h-screen bg-[#040B1A] text-slate-100 tl-cad-grid overflow-x-hidden">
      {/* Subtle Top Atmospheric Depth Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 -top-48 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.18),transparent_68%)] z-0"
      />

      {/* STICKY HOLOGRAPHIC NAVBAR */}
      <header className="sticky top-0 z-50 border-b border-cyan-500/25 bg-[#040B1A]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 group shrink-0">
            <svg
              viewBox="0 0 36 36"
              className="w-8 h-8 shrink-0"
              aria-hidden="true"
            >
              <rect
                x="2"
                y="2"
                width="32"
                height="32"
                rx="4"
                fill="#06142E"
                stroke="#38BDF8"
                strokeOpacity="0.65"
                strokeWidth="1.5"
              />
              <circle cx="18" cy="18" r="10" fill="none" stroke="#67E8F9" strokeOpacity="0.4" strokeDasharray="3 3" />
              <line x1="7" y1="13" x2="29" y2="13" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="7" y1="19" x2="29" y2="19" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" />
              <line x1="7" y1="25" x2="29" y2="25" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="18" cy="18" r="3" fill="#67E8F9" />
            </svg>
            <div>
              <div className="font-semibold tracking-[0.16em] text-[14px] text-cyan-50 group-hover:text-cyan-300 transition-colors">
                TERRALENS
              </div>
              <div className="font-mono text-[9px] tracking-[0.2em] text-cyan-400/80 uppercase -mt-0.5">
                Subsurface Twin
              </div>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[12px] font-mono text-slate-300">
            <a href="#problem" className="hover:text-cyan-300 transition-colors">
              The Blind Spot
            </a>
            <a href="#solution" className="hover:text-cyan-300 transition-colors">
              Intelligence Layer
            </a>
            <a href="#why-terralens" className="hover:text-cyan-300 transition-colors">
              Why TerraLens
            </a>
            <a href="#platform" className="hover:text-cyan-300 transition-colors">
              Live Twins
            </a>
            <a href="#team" className="hover:text-cyan-300 transition-colors">
              CoreFour
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/street-a"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-cyan-500/40 bg-[#061229]/85 text-[11px] font-mono text-cyan-200 hover:border-cyan-300 hover:bg-cyan-500/15 transition-colors"
            >
              Street A 3D
            </a>
            <a
              href="/bhopal"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[3px] bg-cyan-400 text-[#030A18] font-mono font-semibold text-[11px] hover:bg-cyan-300 shadow-[0_0_20px_rgba(56,189,248,0.35)] transition-all"
            >
              <span>Bhopal X-Ray</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section id="top" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Pitch */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[2px] border border-cyan-400/35 bg-[#06132B]/90 text-[10px] font-mono uppercase tracking-[0.18em] text-cyan-300">
              <span className="relative flex h-2 w-2">
                <span className="tl-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              Urban Infrastructure · GIS · AI · Smart Cities
            </div>

            <div className="space-y-3">
              <h1 className="text-4xl sm:text-5xl xl:text-[52px] font-bold tracking-tight leading-[1.08] text-white">
                Making Invisible{' '}
                <span
                  className="block bg-gradient-to-r from-cyan-300 via-sky-300 to-cyan-100 bg-clip-text text-transparent"
                  style={{ filter: 'drop-shadow(0 0 18px rgba(56,189,248,0.28))' }}
                >
                  Infrastructure Visible.
                </span>
              </h1>
              <p className="text-[15px] sm:text-[16px] text-slate-300/95 leading-relaxed max-w-xl">
                Cities still dig on blind legacy paper plans. <strong className="text-cyan-200 font-medium">TerraLens</strong> builds a living 3D subsurface twin — combining confidence-scored records, field updates, and utility clash checks before excavation begins.
              </p>
            </div>

            {/* Dual Launch CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="/bhopal"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-[3px] bg-cyan-400 text-[#030A18] font-mono font-semibold text-[12px] tracking-wide hover:bg-cyan-300 shadow-[0_0_30px_rgba(56,189,248,0.38)] transition-all"
              >
                <span>Launch 86-Ward Bhopal X-Ray</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="/street-a"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-[3px] border border-cyan-400/50 bg-[#061229]/85 font-mono text-[12px] text-cyan-100 hover:border-cyan-300 hover:bg-cyan-500/15 transition-all"
              >
                <Box className="w-4 h-4 text-cyan-300" />
                <span>Explore Street A 3D Cutaway</span>
              </a>
            </div>

            {/* Concise Key Metrics */}
            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-cyan-500/20">
              <div className="rounded-[3px] bg-[#061126]/85 border border-cyan-500/20 p-3">
                <div className="font-mono text-lg sm:text-xl font-semibold text-amber-300 tabular">
                  35–50%
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  Urban water lost as Non-Revenue Water
                </div>
              </div>
              <div className="rounded-[3px] bg-[#061126]/85 border border-cyan-500/20 p-3">
                <div className="font-mono text-lg sm:text-xl font-semibold text-emerald-300 tabular">
                  ~70%
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  Lower upfront cost vs blanket GPR scans
                </div>
              </div>
              <div className="rounded-[3px] bg-[#061126]/85 border border-cyan-500/20 p-3">
                <div className="font-mono text-lg sm:text-xl font-semibold text-cyan-300 tabular">
                  5 Layers
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  Water · Power · Gas · Data · Sewer
                </div>
              </div>
            </div>
          </div>

          {/* Right Live Interactive 3D Subsurface Cutaway */}
          <div className="lg:col-span-6">
            <div className="relative rounded-[4px] border border-cyan-400/45 bg-[#061024]/95 shadow-[0_0_42px_rgba(6,182,212,0.18)] overflow-hidden">
              {/* Top CAD HUD Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-cyan-500/30 bg-[#040B1A]/90">
                <div className="flex items-center gap-2 font-mono text-[10px] tracking-wider uppercase text-cyan-200">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#38BDF8]" />
                  <span>Live 3D Subsurface Cutaway · Orbitable</span>
                </div>
                <div className="flex items-center gap-1">
                  {HERO_FEATURED_IDS.map((pid) => {
                    const active = heroPointId === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => setHeroPointId(pid)}
                        className={`px-2 py-0.5 rounded-[2px] font-mono text-[10px] border transition-colors ${
                          active
                            ? 'bg-cyan-500/25 border-cyan-300 text-white'
                            : 'border-cyan-500/25 text-slate-400 hover:text-cyan-200 hover:border-cyan-400/50'
                        }`}
                      >
                        {pid}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Actual Three.js WebGL Subsurface Slice */}
              <div className="relative h-[340px] sm:h-[385px]">
                <CorridorCutaway3D
                  point={heroPoint}
                  visibleUtilities={heroUtilities}
                  autoRotate
                  hideHint
                />

                {/* Animated Laser Scan Beam Overlay */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-cyan-400/10 to-transparent tl-scan-sweep" />

                {/* Floating Corner Telemetry Pill */}
                <div className="pointer-events-none absolute top-3 left-3 max-w-[260px] rounded-[2px] bg-[#040B1A]/85 border border-cyan-500/35 px-2.5 py-1.5 backdrop-blur-sm">
                  <div className="font-mono text-[10px] text-cyan-300">
                    {heroPoint.id} · {heroPoint.streetName} · CH {heroPoint.chainage}
                  </div>
                  <div className="text-[12px] font-medium text-white truncate">
                    {heroPoint.name}
                  </div>
                </div>

                {/* Clearance Status Badge Top-Right */}
                <div className="pointer-events-none absolute top-3 right-3">
                  {heroViolations.length > 0 ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-red-950/90 border border-red-400/60 font-mono text-[10px] text-red-200 shadow-[0_0_14px_rgba(239,68,68,0.28)]">
                      <AlertTriangle className="w-3 h-3 text-red-400" />
                      <span>CLASH ALERT: {heroViolations[0].actualM.toFixed(2)} m</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-emerald-950/85 border border-emerald-400/50 font-mono text-[10px] text-emerald-200">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      <span>CLEARANCE PASS</span>
                    </span>
                  )}
                </div>

                {/* Elevation & Depth Overlay Bottom-Left */}
                <div className="pointer-events-none absolute bottom-3 left-3 rounded-[2px] bg-[#040B1A]/85 border border-cyan-500/30 px-2.5 py-1 font-mono text-[10px] text-slate-300">
                  {(() => {
                    const vis = heroPoint.pipes.filter((p) => heroUtilities[p.utility]);
                    const hiZ = vis.length > 0 ? Math.max(...vis.map((p) => p.depthM)) : heroPoint.summaryDepthM;
                    const loZ = vis.length > 0 ? Math.min(...vis.map((p) => p.depthM)) : heroPoint.summaryDepthM;
                    const zSpan = `${hiZ >= 0 ? '+' : ''}${hiZ.toFixed(1)}m .. ${loZ >= 0 ? '+' : ''}${loZ.toFixed(1)}m`;
                    return `Z Span ${zSpan} · Groundwater -${heroPoint.groundwaterLevelM.toFixed(1)} m · Drag canvas to orbit`;
                  })()}
                </div>
              </div>

              {/* Bottom Layer Toggle Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-t border-cyan-500/25 bg-[#040B1A]/95">
                <div className="flex flex-wrap items-center gap-1.5">
                  {UTILITIES_ORDER.map((u) => {
                    const cfg = UTILITY_CONFIG[u];
                    const on = heroUtilities[u];
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() => toggleHeroUtility(u)}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-[2px] font-mono text-[10px] border transition-colors ${
                          on
                            ? 'border-cyan-500/40 bg-[#071530] text-slate-100'
                            : 'border-slate-700 bg-[#050B18] text-slate-500'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-[1px]"
                          style={{
                            backgroundColor: on ? cfg.hex : '#475569',
                            boxShadow: on ? `0 0 6px ${cfg.hex}` : 'none',
                          }}
                        />
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>
                <a
                  href="/street-a"
                  className="font-mono text-[10px] text-cyan-300 hover:text-cyan-100 inline-flex items-center gap-1"
                >
                  <span>Full Cross-Section Inspector</span>
                  <ArrowRight className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: THE PROBLEM — CITIES ARE DIGGING BLIND */}
      <section id="problem" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-cyan-500/15">
        <div data-reveal="hidden" className="max-w-3xl mx-auto text-center mb-10">
          <div className="inline-flex flex-col items-center">
            <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-cyan-300">
              The Blind Spot
            </span>
            <div className="mt-1.5 flex items-center w-44">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#67E8F9]" />
              <div className="flex-1 h-[1px] bg-gradient-to-r from-cyan-400/80 via-cyan-200 to-cyan-400/80" />
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#67E8F9]" />
            </div>
          </div>
          <h2 className="mt-4 text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Cities Are Digging Blind
          </h2>
          <p className="mt-3 text-[15px] text-slate-300 leading-relaxed">
            India&apos;s underground infrastructure sits beneath roads in fragmented legacy files — causing blind excavations, avoidable cable cuts, and silent potable water loss.
          </p>
        </div>

        {/* 4 Pain Cards */}
        <div data-reveal="hidden" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {PROBLEM_CARDS.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.code} className="tl-holo-card rounded-[4px] p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono text-[10px] tracking-wider text-cyan-400/90">
                      {item.code}
                    </span>
                    <Icon className="w-4 h-4 shrink-0" style={{ color: item.accent }} />
                  </div>
                  <h3 className="text-[16px] font-semibold text-white mb-2">{item.title}</h3>
                  <p className="text-[13px] text-slate-300/90 leading-relaxed">{item.body}</p>
                </div>
                <div
                  className="mt-4 h-[2px] w-12 rounded-full opacity-75"
                  style={{ backgroundColor: item.accent }}
                />
              </article>
            );
          })}
        </div>

        {/* Interactive Depth Strata Reality Check */}
        <div data-reveal="hidden" className="mb-8">
          <SubsurfaceStrataDiagram />
        </div>

        {/* Who Suffers Strip */}
        <div
          data-reveal="hidden"
          className="rounded-[4px] border border-cyan-500/25 bg-[#050E22]/80 px-5 py-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
        >
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-300 shrink-0">
            Who Pays The Price:
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full text-[13px]">
            <div className="flex items-start gap-2.5">
              <Building2 className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">Municipalities &amp; Water Boards</div>
                <div className="text-slate-400 text-[12px]">Lose budgets to repeated road cutting and leak waste.</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Wrench className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">Contractors &amp; DISCOMs</div>
                <div className="text-slate-400 text-[12px]">Suffer preventable utility strikes, liability, and crew delays.</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Users className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">Citizens &amp; Commuters</div>
                <div className="text-slate-400 text-[12px]">Face recurring supply cuts, traffic snarls, and dug-up roads.</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: THE SOLUTION — A LIVING INTELLIGENCE LAYER */}
      <section id="solution" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-cyan-500/15">
        <div data-reveal="hidden" className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-cyan-300 mb-2">
              Proposed Solution
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              A Living Intelligence Layer for Underground Utilities
            </h2>
            <p className="mt-2.5 text-[15px] text-slate-300">
              Unifying scattered CAD records, field updates, and diagnostic telemetry into one verified 3D map.
            </p>
          </div>

          {/* 3-Tier Confidence Legend */}
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="px-2.5 py-1 rounded-[2px] border border-emerald-400/40 bg-emerald-500/10 text-emerald-300">
              ● Verified
            </span>
            <span className="px-2.5 py-1 rounded-[2px] border border-amber-400/40 bg-amber-500/10 text-amber-300">
              ● Estimated
            </span>
            <span className="px-2.5 py-1 rounded-[2px] border border-red-400/40 bg-red-500/10 text-red-300">
              ● Outdated
            </span>
          </div>
        </div>

        <div data-reveal="hidden" className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SOLUTION_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div key={pillar.step} className="tl-holo-card rounded-[4px] p-6 relative overflow-hidden">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-[3px] flex items-center justify-center border"
                      style={{
                        borderColor: `${pillar.accent}55`,
                        backgroundColor: `${pillar.accent}18`,
                      }}
                    >
                      <Icon className="w-5 h-5" style={{ color: pillar.accent }} />
                    </div>
                    <div>
                      <div className="font-mono text-[10px] tracking-[0.18em] text-cyan-400">
                        {pillar.step} · {pillar.tag}
                      </div>
                      <h3 className="text-[18px] font-semibold text-white">{pillar.title}</h3>
                    </div>
                  </div>
                  <span
                    className="font-mono text-[10px] px-2 py-0.5 rounded-[2px] border shrink-0"
                    style={{
                      color: pillar.accent,
                      borderColor: `${pillar.accent}50`,
                      backgroundColor: `${pillar.accent}14`,
                    }}
                  >
                    {pillar.badge}
                  </span>
                </div>
                <p className="text-[14px] text-slate-300 leading-relaxed pl-12">{pillar.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: CHEAPER · FASTER · BETTER */}
      <section id="why-terralens" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-cyan-500/15">
        <div data-reveal="hidden" className="max-w-2xl mb-8">
          <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-cyan-300 mb-2">
            Core Advantage
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Why TerraLens Beats Static CAD &amp; Blanket Surveys
          </h2>
        </div>

        <div data-reveal="hidden" className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {COMPARISON_ROWS.map((row) => {
            const Icon = row.icon;
            return (
              <div key={row.metric} className="tl-holo-card rounded-[4px] p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <div className="text-2xl font-bold text-white">{row.metric}</div>
                      <div className="font-mono text-[11px] text-cyan-300">{row.subtitle}</div>
                    </div>
                    <Icon className="w-6 h-6" style={{ color: row.accent }} />
                  </div>

                  <div className="space-y-3 mt-4 text-[13px]">
                    <div className="rounded-[3px] bg-[#040B1A]/90 border border-slate-700/70 p-3">
                      <div className="font-mono text-[10px] uppercase text-slate-400 mb-1">
                        Traditional Workflow
                      </div>
                      <p className="text-slate-400 leading-snug">{row.traditional}</p>
                    </div>
                    <div
                      className="rounded-[3px] p-3 border"
                      style={{
                        backgroundColor: `${row.accent}12`,
                        borderColor: `${row.accent}45`,
                      }}
                    >
                      <div
                        className="font-mono text-[10px] uppercase mb-1 font-semibold"
                        style={{ color: row.accent }}
                      >
                        With TerraLens
                      </div>
                      <p className="text-slate-100 leading-snug">{row.terralens}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 4: EXPLORE LIVE DIGITAL TWINS */}
      <section id="platform" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-cyan-500/15">
        <div data-reveal="hidden" className="max-w-2xl mb-8">
          <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-cyan-300 mb-2">
            Interactive Workspace
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Explore the Live Subsurface Twins
          </h2>
          <p className="mt-2 text-[14px] text-slate-300">
            Jump directly into the active 3D environments running in this platform.
          </p>
        </div>

        <div data-reveal="hidden" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Bhopal Citywide 3D X-Ray */}
          <a
            href="/bhopal"
            className="group tl-holo-card rounded-[4px] p-6 flex flex-col justify-between hover:border-cyan-300"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="font-mono text-[10px] px-2.5 py-1 rounded-[2px] border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 uppercase">
                  CesiumJS Citywide Twin · 86 Wards
                </span>
                <ArrowRight className="w-4 h-4 text-cyan-300 group-hover:translate-x-1 transition-transform" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">
                Bhopal 3D Underground X-Ray
              </h3>
              <p className="text-[14px] text-slate-300 leading-relaxed mb-4">
                Translucent city terrain looking across overhead 11kV power &amp; telecom poles (+Z) and connected underground water, sewer, and gas networks (-Z) with 1x–10x vertical exaggeration and per-location 3D cross-sections.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-cyan-500/20 font-mono text-[11px] text-cyan-300">
              <span>+Z Overhead Poles · -Z Buried Mains</span>
              <span className="font-semibold">Open City View →</span>
            </div>
          </a>

          {/* Card 2: Street A Holographic Cutaway */}
          <a
            href="/street-a"
            className="group tl-holo-card rounded-[4px] p-6 flex flex-col justify-between hover:border-cyan-300"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="font-mono text-[10px] px-2.5 py-1 rounded-[2px] border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 uppercase">
                  Three.js Corridor Inspector · P-01 to P-09
                </span>
                <ArrowRight className="w-4 h-4 text-cyan-300 group-hover:translate-x-1 transition-transform" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">
                Street A Cross-Section Corridor
              </h3>
              <p className="text-[14px] text-slate-300 leading-relaxed mb-4">
                Interactive wireframe street slab with overhead utility poles, subsurface manholes, and 9 glowing inspection markers — inspect bespoke 3D cutaways, clearance alerts, and elevation profiles.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-cyan-500/20 font-mono text-[11px] text-cyan-300">
              <span>Asphalt → Soil → Groundwater · Export Audit</span>
              <span className="font-semibold">Inspect Street A →</span>
            </div>
          </a>
        </div>
      </section>

      {/* SECTION 5: FOCUS SCALE + TEAM COREFOUR */}
      <section id="team" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16 border-t border-cyan-500/15">
        <div
          data-reveal="hidden"
          className="rounded-[4px] border border-cyan-500/30 bg-[#061024]/90 p-6 sm:p-8"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-cyan-300">
                Built By Team CoreFour
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Built for India&apos;s Urban Infrastructure
              </h2>
              <p className="text-[13px] text-slate-300 leading-relaxed">
                Designed for Urban Local Bodies, Water Boards, and Smart-City SPVs across <span className="text-cyan-200 font-mono">3,331</span> AMRUT 2.0 cities — starting with underground potable water corridors before scaling across every municipal utility.
              </p>
              <div className="inline-flex items-center gap-2 pt-1 font-mono text-[11px] text-cyan-300">
                <MapPin className="w-3.5 h-3.5" />
                <span>Initial City Digital Twin Prototype: Bhopal (86 Wards)</span>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TEAM_MEMBERS.map((m) => (
                <div
                  key={m.code}
                  className="rounded-[3px] border border-cyan-500/25 bg-[#040B1A]/90 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-mono text-[10px] text-cyan-400">{m.code}</div>
                    <div className="text-[15px] font-semibold text-white">{m.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{m.role}</div>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#38BDF8] shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CLEAN FOOTER */}
      <footer className="relative z-10 border-t border-cyan-500/20 bg-[#030815]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 font-mono text-[11px] text-slate-400">
          <div>
            TERRALENS · TEAM COREFOUR · MAKING INVISIBLE INFRASTRUCTURE VISIBLE
          </div>
          <div className="flex items-center gap-4">
            <a href="/bhopal" className="text-cyan-300 hover:underline">
              Bhopal 3D Twin
            </a>
            <a href="/street-a" className="text-cyan-300 hover:underline">
              Street A Inspector
            </a>
            <a href="#top" className="text-slate-400 hover:text-cyan-200">
              Back to top ↑
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
