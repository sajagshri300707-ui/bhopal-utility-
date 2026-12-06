'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Box,
  Building2,
  CheckCircle2,
  Compass,
  Globe,
  Layers,
  MapPin,
  Play,
  Radar,
  ShieldCheck,
  TrendingDown,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  INSPECTION_POINTS,
  UTILITY_CONFIG,
  type InspectionPoint,
  type StreetUtilityType,
} from '@/data/inspectionPoints';
import { CorridorCutaway3D } from '@/components/streetA/CorridorCutaway3D';

const BHOPAL_PREVIEW_CORRIDORS: {
  key: string;
  shortLabel: string;
  baseIdx: number;
  wardLabel: string;
  title: string;
  code: string;
  coords: string;
}[] = [
  {
    key: 'hamidia',
    shortLabel: 'Hamidia Rd',
    baseIdx: 2,
    wardLabel: 'Hamidia Rd · Ward 34',
    title: 'Overhead 11kV / Fiber Clash & Gas Corridor',
    code: 'W34-HAM',
    coords: '23.2597° N, 77.4126° E',
  },
  {
    key: 'mpnagar',
    shortLabel: 'MP Nagar',
    baseIdx: 6,
    wardLabel: 'MP Nagar Zone II · Ward 45',
    title: '5-Network Smart Arterial Boulevard',
    code: 'W45-MPN',
    coords: '23.2328° N, 77.4342° E',
  },
  {
    key: 'arera',
    shortLabel: 'Arera E-4',
    baseIdx: 1,
    wardLabel: 'Arera Colony E-4 · Ward 46',
    title: 'Deep Interceptor Manhole & Lateral Drop',
    code: 'W46-ARE',
    coords: '23.2149° N, 77.4375° E',
  },
  {
    key: 'kolar',
    shortLabel: 'Kolar Rd',
    baseIdx: 0,
    wardLabel: 'Kolar Spine · Ward 82',
    title: '300mm Potable Trunk & 11kV Feeder',
    code: 'W82-KOL',
    coords: '23.1892° N, 77.4191° E',
  },
];
const UTILITIES_ORDER: StreetUtilityType[] = ['water', 'electric', 'data', 'gas', 'sewer'];

const UTILITY_LAYERS = [
  {
    name: 'Overhead Power',
    band: '+4.6 m .. +7.2 m',
    placement: 'Pole Corridor (+Z)',
    detail: '11kV / 33kV ACSR & AAAC conductors rendered along secondary/tertiary poles with real-time sag alerts.',
    segments: '38,660 segments',
    accent: '#D97706',
  },
  {
    name: 'Overhead Telecom',
    band: '+3.2 m .. +4.8 m',
    placement: 'Aerial OFC (+Z)',
    detail: 'ADSS multi-core fiber spans audited automatically for CEA pole clearance beneath high-voltage lines.',
    segments: '22,447 segments',
    accent: '#14B8A6',
  },
  {
    name: 'Gas Distribution',
    band: '-1.0 m .. -1.6 m',
    placement: 'Road Shoulder (-Z)',
    detail: '3D extruded MDPE & coated-steel gas lines mapped across Mid/New Bhopal hubs and commercial streets.',
    segments: '18,082 segments',
    accent: '#EA580C',
  },
  {
    name: 'Potable Water',
    band: '-1.2 m .. -4.0 m',
    placement: 'Buried Mains (-Z)',
    detail: '3D trunk mains & Old Bhopal dead-end branches linked to 105 overhead water tanks with bar pressure telemetry.',
    segments: '44,895 segments',
    accent: '#3B82F6',
  },
  {
    name: 'Gravity Sewer',
    band: '-2.0 m .. -8.0 m',
    placement: 'Deep Outfall (-Z)',
    detail: 'Downhill river-tributary tree draining building clusters into real wastewater STPs with self-cleansing velocity.',
    segments: '35,434 segments',
    accent: '#A39857',
  },
];

const PROBLEM_CARDS = [
  {
    code: '01 / SILOED RECORDS',
    title: 'Disconnected Maps',
    desc: 'Water, power, gas, and telecom CAD drawings stay trapped in separate archives with zero shared 3D geometry.',
    icon: Layers,
  },
  {
    code: '02 / LEGACY CAD DRIFT',
    title: 'Unmapped Patchwork',
    desc: 'Decades of undocumented emergency repairs shift true buried pipe locations away from legacy paper plans.',
    icon: Compass,
  },
  {
    code: '03 / BLIND EXCAVATION',
    title: 'Preventable Strikes',
    desc: 'Road-cutting crews dig blind and rupture live 11kV feeders, gas mains, or potable trunks — delaying projects.',
    icon: AlertTriangle,
  },
  {
    code: '04 / NON-REVENUE WATER',
    title: '35–50% Silent Loss',
    desc: 'Leaks surface only after road damage or supply cuts, wasting water boards’ budgets on reactive repairs.',
    icon: TrendingDown,
  },
];

const SOLUTION_MODULES = [
  {
    num: '01',
    title: 'Confidence-Scored Mapping',
    badge: 'Verified · Estimated · Outdated',
    desc: 'Every underground conduit carries a live confidence status so field teams see exactly where legacy CAD drifts before issuing a dig permit.',
    icon: ShieldCheck,
  },
  {
    num: '02',
    title: 'Cross-Utility Clash Detection',
    badge: 'Overhead + Subsurface',
    desc: 'Evaluates both overhead HV-to-telecom sag clearance (< 1.2 m) and underground trench buffers before excavation starts.',
    icon: Radar,
  },
  {
    num: '03',
    title: 'Live Hydraulics & Feeder Physics',
    badge: 'Pressure · Flow · Load',
    desc: 'Inspect segment-level bar pressure, sewer grade/velocity, 11kV–33kV feeder Amps, soil swell profile, and co-located conduits.',
    icon: Activity,
  },
  {
    num: '04',
    title: 'Self-Updating Field Loop',
    badge: '~70% Lower Survey Cost',
    desc: 'Digitizes existing records first and targets GPR only at high-risk Red corridors — cutting upfront blanket survey costs by ~70%.',
    icon: Wrench,
  },
];

const TEAM_CORFOUR = [
  { code: 'COR-01', name: 'Roshan Parihar', role: 'CoreFour · Product & Systems' },
  { code: 'COR-02', name: 'Sajag Shrivastava', role: 'CoreFour · Engineering & 3D GIS' },
  { code: 'COR-03', name: 'Mohit Kamatkar', role: 'CoreFour · Infrastructure Modeling' },
  { code: 'COR-04', name: 'Priyanshi Rai', role: 'CoreFour · Research & Strategy' },
];

function BrandCompassEmblem({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="14.5" fill="none" stroke="#E598A3" strokeOpacity="0.45" strokeWidth="1" />
      <circle cx="20" cy="20" r="10.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="0.8" />
      <line x1="20" y1="2" x2="20" y2="38" stroke="#E598A3" strokeOpacity="0.6" strokeWidth="1" />
      <line x1="2" y1="20" x2="38" y2="20" stroke="#E598A3" strokeOpacity="0.6" strokeWidth="1" />
      {/* 4-point compass star */}
      <polygon points="20,6 23,17 20,20 17,17" fill="#F2C8CE" />
      <polygon points="20,34 23,23 20,20 17,23" fill="#B56A76" />
      <polygon points="34,20 23,23 20,20 23,17" fill="#DE95A0" />
      <polygon points="6,20 17,23 20,20 17,17" fill="#9E5763" />
    </svg>
  );
}

export function TerraLensLandingPro() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const [selectedCorridorKey, setSelectedCorridorKey] = useState<string>('hamidia');
  const [visibleUtilities, setVisibleUtilities] = useState<Record<StreetUtilityType, boolean>>({
    water: true,
    electric: true,
    data: true,
    gas: true,
    sewer: true,
  });
  const [demoModalOpen, setDemoModalOpen] = useState(false);

  const selectedPoint = useMemo<InspectionPoint>(() => {
    const preset = BHOPAL_PREVIEW_CORRIDORS.find((c) => c.key === selectedCorridorKey) || BHOPAL_PREVIEW_CORRIDORS[0];
    const base = INSPECTION_POINTS[preset.baseIdx] || INSPECTION_POINTS[0];
    return {
      ...base,
      id: preset.code,
      name: preset.title,
      streetName: preset.wardLabel,
      coordinates: preset.coords,
    };
  }, [selectedCorridorKey]);

  const violations = useMemo(() => {
    return selectedPoint.clearances.filter((c) => !c.passed);
  }, [selectedPoint]);

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (els.length === 0) return;
    if (typeof IntersectionObserver === 'undefined') {
      els.forEach((el) => el.setAttribute('data-reveal', 'visible'));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-reveal', 'visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -10px 0px' }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!demoModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDemoModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [demoModalOpen]);

  const toggleUtility = (u: StreetUtilityType) => {
    setVisibleUtilities((prev) => ({ ...prev, [u]: !prev[u] }));
  };

  return (
    <div className="relative min-h-screen bg-[#0B090B] text-white overflow-x-hidden selection:bg-[#E196A1]/30 selection:text-white">
      {/* HERO VIEWPORT (Strictly 100% Design Match to Reference Visual) */}
      <section className="relative min-h-screen flex flex-col justify-between overflow-hidden">
        {/* Aerial 3D Obsidian + Dusty-Rose City Topography Backdrop */}
        <div className="pointer-events-none absolute inset-0 z-0">
          <img
            src="/images/terralens-hero-bg.jpg"
            alt=""
            className="w-full h-full object-cover object-right opacity-95 select-none"
          />
          {/* Deep obsidian vignette left fade for crisp text readability */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, #0B090B 0%, rgba(11,9,11,0.92) 34%, rgba(11,9,11,0.52) 58%, rgba(11,9,11,0.18) 100%)',
            }}
          />
          {/* Bottom & top soft dark vignette */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(11,9,11,0.65) 0%, transparent 18%, transparent 72%, #0B090B 100%)',
            }}
          />
          {/* Soft dusty rose atmospheric haze bottom-left & top-right matching reference mist */}
          <div className="absolute -bottom-24 -left-24 w-[440px] h-[300px] rounded-full bg-[#D98E99]/20 blur-[110px]" />
          <div className="absolute -top-24 -right-12 w-[420px] h-[280px] rounded-full bg-[#E8B4BC]/16 blur-[100px]" />
        </div>

        {/* Bottom-Left Rose-Gold Topographic Contour Waves */}
        <svg
          viewBox="0 0 380 120"
          className="pointer-events-none absolute bottom-0 left-0 w-[300px] sm:w-[380px] h-auto opacity-55 z-[1]"
          aria-hidden="true"
        >
          {[0, 12, 24, 36].map((offset) => (
            <path
              key={offset}
              d={`M -10 ${78 + offset} Q 75 ${40 + offset * 0.7} 165 ${82 + offset * 0.6} T 360 ${96 + offset * 0.4}`}
              fill="none"
              stroke="#D98E99"
              strokeOpacity={0.42 - offset * 0.008}
              strokeWidth="1.15"
            />
          ))}
        </svg>

        {/* Right Side Focal Spatial Compass Rose + Radial Sighting Vectors (Over Urban River Bend) */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:block absolute right-[10%] xl:right-[13%] top-[24%] z-[2] w-[340px] h-[340px]"
        >
          {/* Long diagonal sighting vectors crossing city blocks */}
          <svg viewBox="0 0 600 600" className="absolute -inset-[130px] w-[600px] h-[600px] overflow-visible opacity-75">
            <line x1="-220" y1="540" x2="640" y2="20" stroke="#E598A3" strokeOpacity="0.28" strokeWidth="1" />
            <line x1="80" y1="-120" x2="540" y2="660" stroke="#E598A3" strokeOpacity="0.2" strokeWidth="1" />
            <line x1="300" y1="30" x2="300" y2="570" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1" />
            <line x1="30" y1="300" x2="570" y2="300" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1" />
          </svg>

          {/* Concentric Compass Rings & Rotating Tick Scale */}
          <svg viewBox="0 0 340 340" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="tlNeedleRose" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FCE7EB" />
                <stop offset="50%" stopColor="#E598A3" />
                <stop offset="100%" stopColor="#A95865" />
              </linearGradient>
              <linearGradient id="tlNeedleDark" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#3B2529" />
                <stop offset="100%" stopColor="#140C0F" />
              </linearGradient>
              <radialGradient id="tlSparkleGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="28%" stopColor="#F2B8C1" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#E598A3" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Outer Subtle Glow Halo */}
            <circle cx="170" cy="170" r="118" fill="none" stroke="#E598A3" strokeOpacity="0.28" strokeWidth="1" />
            <circle cx="170" cy="170" r="112" fill="none" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="0.75" />
            <circle cx="170" cy="170" r="88" fill="none" stroke="#E598A3" strokeOpacity="0.35" strokeWidth="1.2" />
            <circle cx="170" cy="170" r="46" fill="none" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="0.8" />

            {/* Slowly Rotating Degree Dial Ticks (rendered client-side to guarantee exact float precision) */}
            {mounted && (
              <g className="tl-slow-spin" style={{ transformOrigin: '170px 170px' }}>
                {Array.from({ length: 72 }).map((_, i) => {
                  const rad = (i * 5 * Math.PI) / 180;
                  const major = i % 6 === 0;
                  const r1 = major ? 96 : 103;
                  const r2 = 112;
                  return (
                    <line
                      key={i}
                      x1={(170 + r1 * Math.cos(rad)).toFixed(2)}
                      y1={(170 + r1 * Math.sin(rad)).toFixed(2)}
                      x2={(170 + r2 * Math.cos(rad)).toFixed(2)}
                      y2={(170 + r2 * Math.sin(rad)).toFixed(2)}
                      stroke={major ? '#F2C6CD' : '#FFFFFF'}
                      strokeOpacity={major ? 0.65 : 0.25}
                      strokeWidth={major ? 1.3 : 0.75}
                    />
                  );
                })}
              </g>
            )}

            {/* Cardinal N / E / S / W Labels */}
            <text x="170" y="34" textAnchor="middle" fill="#FFFFFF" fillOpacity="0.9" fontSize="15" fontWeight="400" letterSpacing="2">
              N
            </text>
            <text x="170" y="318" textAnchor="middle" fill="#FFFFFF" fillOpacity="0.85" fontSize="15" fontWeight="400" letterSpacing="2">
              S
            </text>
            <text x="24" y="175" textAnchor="middle" fill="#FFFFFF" fillOpacity="0.85" fontSize="15" fontWeight="400" letterSpacing="2">
              W
            </text>
            <text x="316" y="175" textAnchor="middle" fill="#FFFFFF" fillOpacity="0.85" fontSize="15" fontWeight="400" letterSpacing="2">
              E
            </text>

            {/* Central 3D Faceted Compass Needle (pointing North-East with smooth drift) */}
            <g className="tl-compass-needle" style={{ transformOrigin: '170px 170px' }}>
              {/* Shadow under needle */}
              <polygon points="170,104 186,174 170,238 154,174" fill="#000000" fillOpacity="0.45" transform="translate(4,6)" />
              {/* North-East Main Tip (Rose Left / Bright Rose Right) */}
              <polygon points="170,104 170,170 154,170" fill="#D58693" />
              <polygon points="170,104 186,170 170,170" fill="url(#tlNeedleRose)" />
              {/* South-West Counter Tip (Dark Obsidian Facets) */}
              <polygon points="170,236 170,170 154,170" fill="#1C1215" />
              <polygon points="170,236 186,170 170,170" fill="url(#tlNeedleDark)" />
              <circle cx="170" cy="170" r="3.5" fill="#F8E1E5" />
            </g>

            {/* Subtle Sun/Lens Sparkle on NE Horizon Rim */}
            <circle cx="246" cy="96" r="34" fill="url(#tlSparkleGlow)" />
            <line x1="226" y1="96" x2="266" y2="96" stroke="#FCE7EB" strokeOpacity="0.7" strokeWidth="1" />
            <line x1="246" y1="76" x2="246" y2="116" stroke="#FCE7EB" strokeOpacity="0.7" strokeWidth="1" />
          </svg>
        </div>

        {/* FLOATING TOP NAVBAR */}
        <header className="relative z-30 max-w-[1380px] w-full mx-auto px-6 sm:px-12 h-20 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5 group shrink-0">
            <BrandCompassEmblem className="w-7 h-7 transition-transform duration-500 group-hover:rotate-45" />
            <span className="text-[19px] font-semibold tracking-tight text-white">
              Terra<span className="text-[#E196A1]">lens</span>
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-10 text-[13.5px] font-normal text-white/70">
            <a href="#explore" className="hover:text-white transition-colors">
              Explore
            </a>
            <a href="#analytics" className="hover:text-white transition-colors">
              Analytics
            </a>
            <a href="#layers" className="hover:text-white transition-colors">
              Layers
            </a>
            <a href="#about" className="hover:text-white transition-colors">
              About
            </a>
          </nav>

          <a
            href="/bhopal"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] text-[12.5px] font-semibold shadow-[0_0_24px_rgba(225,150,161,0.3)] hover:brightness-105 transition-all shrink-0"
          >
            <span>Get Started</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </header>

        {/* HERO LEFT CONTENT COLUMN */}
        <div className="relative z-20 max-w-[1380px] w-full mx-auto px-6 sm:px-12 my-auto py-8">
          <div className="max-w-[540px] space-y-6">
            {/* Floating Pill Badge */}
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#191417]/80 border border-white/12 backdrop-blur-md">
              <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#F6D3D8] via-[#DC8D99] to-[#8F4A55] shadow-[0_0_8px_rgba(225,150,161,0.75)]" />
              <span className="text-[12px] font-normal text-white/85">
                Subsurface &amp; Overhead Intelligence for Bhopal
              </span>
            </div>

            {/* Hero Display Title */}
            <div className="space-y-1">
              <h1 className="text-[52px] sm:text-[64px] lg:text-[70px] font-bold tracking-[-0.03em] leading-[1.02] text-[#F5F2F3]">
                Terralens.
              </h1>
              <div className="text-[38px] sm:text-[50px] lg:text-[56px] font-light tracking-[-0.025em] leading-[1.08] text-white/95">
                See the <span className="font-semibold text-[#E196A1]">Hidden</span> Grid.
              </div>
            </div>

            {/* Subtitle */}
            <p className="text-[15px] sm:text-[16px] text-white/60 leading-[1.6] max-w-[440px] font-light">
              Explore, analyze and prevent utility strikes across 159,518 underground pipes and overhead spans before excavation begins.
            </p>

            {/* Primary & Secondary Action Row */}
            <div className="flex flex-wrap items-center gap-5 pt-2">
              <a
                href="/bhopal"
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-gradient-to-b from-[#ECC0C7] via-[#DF97A2] to-[#CE7A87] text-[#170C10] text-[13.5px] font-semibold shadow-[0_8px_28px_rgba(225,150,161,0.3)] hover:brightness-105 hover:-translate-y-0.5 transition-all"
              >
                <span>Explore the Map</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={() => setDemoModalOpen(true)}
                className="group inline-flex items-center gap-3 text-[13.5px] font-medium text-white/85 hover:text-white transition-colors"
              >
                <span className="w-11 h-11 rounded-full border border-white/40 bg-white/[0.03] group-hover:border-[#E196A1] group-hover:bg-[#E196A1]/10 flex items-center justify-center transition-all">
                  <Play className="w-3.5 h-3.5 fill-white text-white ml-0.5" />
                </span>
                <span>Watch Demo</span>
              </button>
            </div>
          </div>
        </div>

        {/* HERO BOTTOM GLASS STAT CAPSULE + SCROLL MOUSE INDICATOR */}
        <div className="relative z-20 max-w-[1380px] w-full mx-auto px-6 sm:px-12 pb-8 pt-2 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="rounded-2xl sm:rounded-full border border-white/10 bg-[#151114]/75 backdrop-blur-xl px-6 py-3.5 grid grid-cols-2 sm:inline-flex sm:items-center gap-5 sm:gap-0 shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-3 sm:pr-7 sm:border-r border-white/10">
              <Layers className="w-5 h-5 text-[#E196A1] shrink-0" />
              <div className="leading-tight">
                <div className="text-[13px] font-medium text-white">5 Utility</div>
                <div className="text-[12px] text-white/55">Data Layers</div>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:px-7 sm:border-r border-white/10">
              <BarChart3 className="w-5 h-5 text-[#E196A1] shrink-0" />
              <div className="leading-tight">
                <div className="text-[13px] font-medium text-white">Real-Time</div>
                <div className="text-[12px] text-white/55">Hydraulics &amp; Risk</div>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:px-7 sm:border-r border-white/10">
              <Globe className="w-5 h-5 text-[#E196A1] shrink-0" />
              <div className="leading-tight">
                <div className="text-[13px] font-medium text-white">86 Wards</div>
                <div className="text-[12px] text-white/55">Bhopal City Twin</div>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:pl-7">
              <Zap className="w-5 h-5 text-[#E196A1] shrink-0" />
              <div className="leading-tight">
                <div className="text-[13px] font-medium text-white">159K+ Pipes</div>
                <div className="text-[12px] text-white/55">OSM &amp; DEM GIS</div>
              </div>
            </div>
          </div>

          <a
            href="#explore"
            className="hidden sm:inline-flex items-center gap-3 text-[12px] text-white/70 hover:text-white transition-colors self-end lg:self-auto"
          >
            <span>Scroll to explore</span>
            <span className="w-5 h-8 rounded-full border border-white/55 flex items-start justify-center p-1">
              <span className="w-1 h-1.5 rounded-full bg-white tl-mouse-dot" />
            </span>
          </a>
        </div>
      </section>

      {/* SECTION 1: EXPLORE THE PROBLEM & LIVE 3D CORRIDOR CUTAWAY */}
      <section id="explore" className="relative z-10 max-w-[1380px] mx-auto px-6 sm:px-12 py-20 border-t border-white/[0.07]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div data-reveal="hidden" className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.22em] text-[#E196A1]">
              <span>01 · Cities Are Digging Blind</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              From Scattered Blueprints to a <span className="text-[#E196A1]">Living 3D Corridor</span>
            </h2>
            <p className="text-[15px] text-white/65 leading-relaxed">
              Indian cities lose 35–50% of treated water to unseen leaks while road crews dig through unmapped cables and gas mains. TerraLens fuses street geometry, Copernicus DEM slopes, and field verification into one orbitable 3D cutaway.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {PROBLEM_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.code}
                    className="rounded-2xl border border-white/10 bg-[#141013]/80 p-4 hover:border-[#E196A1]/40 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-[10px] text-[#E196A1]">{card.code}</span>
                      <Icon className="w-4 h-4 text-[#E196A1]" />
                    </div>
                    <h3 className="text-[15px] font-semibold text-white mb-1">{card.title}</h3>
                    <p className="text-[12.5px] text-white/60 leading-relaxed">{card.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive 3D Three.js Subsurface + Overhead Cutaway */}
          <div data-reveal="hidden" className="lg:col-span-6">
            <div className="rounded-2xl border border-white/12 bg-[#130F12]/95 overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/10 bg-[#181216]">
                <span className="font-mono text-[11px] text-[#E196A1] flex items-center gap-2">
                  <Box className="w-3.5 h-3.5" />
                  <span>BHOPAL 3D CUTAWAY · {selectedPoint.id}</span>
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {BHOPAL_PREVIEW_CORRIDORS.map((cor) => (
                    <button
                      key={cor.key}
                      type="button"
                      onClick={() => setSelectedCorridorKey(cor.key)}
                      className={`px-2.5 py-1 rounded-full font-mono text-[10px] border transition-colors ${
                        selectedCorridorKey === cor.key
                          ? 'bg-[#E196A1] text-[#170C10] border-[#E196A1] font-semibold'
                          : 'border-white/15 text-white/65 hover:text-white'
                      }`}
                    >
                      {cor.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative h-[360px]">
                <CorridorCutaway3D
                  point={selectedPoint}
                  visibleUtilities={visibleUtilities}
                  autoRotate
                  hideHint
                />
                <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-[#0B090B]/85 border border-white/12 px-3 py-1.5 backdrop-blur-md">
                  <div className="font-mono text-[10px] text-[#E196A1]">
                    {selectedPoint.streetName}
                  </div>
                  <div className="text-[12.5px] font-medium text-white">{selectedPoint.name}</div>
                </div>
                <div className="pointer-events-none absolute top-3 right-3">
                  {violations.length > 0 ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-950/90 border border-red-400/50 font-mono text-[10px] text-red-200">
                      <AlertTriangle className="w-3 h-3 text-red-400" />
                      <span>CLASH: {violations[0].actualM.toFixed(2)} m</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-950/90 border border-emerald-400/40 font-mono text-[10px] text-emerald-200">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      <span>CLEARANCE PASS</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-white/10 bg-[#141013]">
                <div className="flex flex-wrap gap-1.5">
                  {UTILITIES_ORDER.map((u) => {
                    const cfg = UTILITY_CONFIG[u];
                    const on = visibleUtilities[u];
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() => toggleUtility(u)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[10px] border transition-colors ${
                          on ? 'border-white/20 bg-white/[0.06] text-white' : 'border-white/10 text-white/35'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: on ? cfg.hex : '#555' }} />
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>
                <a href="/bhopal" className="text-[11px] font-mono text-[#E196A1] hover:underline flex items-center gap-1">
                  <span>Open Bhopal 3D X-Ray</span>
                  <ArrowRight className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: 5 UTILITY LAYERS (+Z OVERHEAD & -Z BURIED) + REAL HUBS */}
      <section id="layers" className="relative z-10 max-w-[1380px] mx-auto px-6 sm:px-12 py-20 border-t border-white/[0.07]">
        <div data-reveal="hidden" className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#E196A1] mb-2">
              02 · Spatial Elevation Model
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold text-white tracking-tight">
              Five Stratified Utility Networks Anchored to <span className="text-[#E196A1]">Real City Hubs</span>
            </h2>
          </div>
          <div className="font-mono text-[11px] text-white/60">
            105 Water Towers · 3 STPs · 15 Substations · 299 Civic Hubs
          </div>
        </div>

        <div data-reveal="hidden" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {UTILITY_LAYERS.map((layer) => (
            <div
              key={layer.name}
              className="rounded-2xl border border-white/10 bg-[#141013]/85 p-5 flex flex-col justify-between hover:border-[#E196A1]/45 transition-all"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: layer.accent }} />
                  <span className="font-mono text-[10px] text-white/55">{layer.placement}</span>
                </div>
                <h3 className="text-[16px] font-semibold text-white">{layer.name}</h3>
                <div className="font-mono text-[12px] text-[#E196A1] mt-1">{layer.band}</div>
                <p className="text-[12.5px] text-white/60 mt-3 leading-relaxed">{layer.detail}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/10 font-mono text-[11px] text-white/70">
                {layer.segments}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: ANALYTICS, INTELLIGENCE MODULES & LAUNCH TWINS */}
      <section id="analytics" className="relative z-10 max-w-[1380px] mx-auto px-6 sm:px-12 py-20 border-t border-white/[0.07]">
        <div data-reveal="hidden" className="max-w-2xl mb-10">
          <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#E196A1] mb-2">
            03 · Intelligence Layer
          </div>
          <h2 className="text-3xl sm:text-4xl font-semibold text-white tracking-tight">
            Cheaper. Faster. <span className="text-[#E196A1]">Audit-Ready.</span>
          </h2>
        </div>

        <div data-reveal="hidden" className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-10">
          {SOLUTION_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.num}
                className="rounded-2xl border border-white/10 bg-[#141013]/80 p-6 hover:border-[#E196A1]/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#E196A1]/15 border border-[#E196A1]/30 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-[#E196A1]" />
                    </div>
                    <div>
                      <div className="font-mono text-[10px] text-[#E196A1]">{mod.num} · {mod.badge}</div>
                      <h3 className="text-[17px] font-semibold text-white">{mod.title}</h3>
                    </div>
                  </div>
                </div>
                <p className="text-[13.5px] text-white/65 leading-relaxed pl-[52px]">{mod.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Dual Platform Launch Cards */}
        <div data-reveal="hidden" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <a
            href="/bhopal"
            className="group rounded-2xl border border-white/12 bg-gradient-to-br from-[#191317] to-[#110D10] p-7 hover:border-[#E196A1]/60 transition-all"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-[10.5px] px-3 py-1 rounded-full bg-[#E196A1]/15 text-[#F0B8C1] border border-[#E196A1]/30">
                CesiumJS 3D City Twin · 86 Wards
              </span>
              <ArrowRight className="w-4 h-4 text-[#E196A1] group-hover:translate-x-1 transition-transform" />
            </div>
            <h3 className="text-2xl font-semibold text-white mb-2">Bhopal Citywide X-Ray</h3>
            <p className="text-[14px] text-white/65 leading-relaxed mb-4">
              Look through translucent city terrain into 159,518 shaded 3D cylindrical pipes &amp; overhead cables with 1x–10x exaggeration, depth slicing, live pressure/load telemetry, and per-location cross-sections.
            </p>
            <div className="font-mono text-[11.5px] text-[#E196A1]">Launch /bhopal →</div>
          </a>

          <a
            href="/bhopal"
            className="group rounded-2xl border border-white/12 bg-gradient-to-br from-[#191317] to-[#110D10] p-7 hover:border-[#E196A1]/60 transition-all"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-[10.5px] px-3 py-1 rounded-full bg-white/10 text-white/85 border border-white/15">
                3D Cutaways · Sensory Suite · Officer Sign-Off
              </span>
              <ArrowRight className="w-4 h-4 text-[#E196A1] group-hover:translate-x-1 transition-transform" />
            </div>
            <h3 className="text-2xl font-semibold text-white mb-2">Per-Segment Engineering &amp; Governance</h3>
            <p className="text-[14px] text-white/65 leading-relaxed mb-4">
              Click any segment in Bhopal to open its bespoke X-Ray 3D cross-section with sub-pipes, multi-modal GPR &amp; acoustic sensors, patchwork repair risk forecasts, live pipeline editing, and Ward Officer signed crew dispatches.
            </p>
            <div className="font-mono text-[11.5px] text-[#E196A1]">Inspect Corridors in /bhopal →</div>
          </a>
        </div>
      </section>

      {/* SECTION 4: ABOUT TEAM COREFOUR */}
      <section id="about" className="relative z-10 max-w-[1380px] mx-auto px-6 sm:px-12 pt-10 pb-20 border-t border-white/[0.07]">
        <div data-reveal="hidden" className="rounded-2xl border border-white/10 bg-[#141013]/85 p-7 sm:p-9">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-[#E196A1]">
                Team CoreFour
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold text-white">
                Built for India&apos;s Urban Local Bodies
              </h2>
              <p className="text-[13.5px] text-white/65 leading-relaxed">
                Engineered for Municipalities, Water Boards, DISCOMs, and Smart-City SPVs across <span className="text-[#E196A1] font-mono">3,331</span> AMRUT 2.0 cities — starting with underground water corridors and scaling across every municipal network.
              </p>
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#E196A1] pt-1">
                <MapPin className="w-3.5 h-3.5" />
                <span>Prototype City Twin: Bhopal, Madhya Pradesh</span>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {TEAM_CORFOUR.map((m) => (
                <div
                  key={m.code}
                  className="rounded-xl border border-white/10 bg-[#0B090B]/90 px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-mono text-[10px] text-[#E196A1]">{m.code}</div>
                    <div className="text-[15px] font-semibold text-white">{m.name}</div>
                    <div className="text-[11.5px] text-white/55 mt-0.5">{m.role}</div>
                  </div>
                  <Building2 className="w-4 h-4 text-[#E196A1]/65 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-white/10 bg-[#090709]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-12 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 font-mono text-[11px] text-white/50">
          <div>TERRALENS · TEAM COREFOUR · MAKING INVISIBLE INFRASTRUCTURE VISIBLE</div>
          <div className="flex items-center gap-5">
            <a href="/bhopal" className="text-[#E196A1] hover:underline">
              Bhopal 86-Ward Twin
            </a>
            <a href="#" className="hover:text-white">
              Top ↑
            </a>
          </div>
        </div>
      </footer>

      {/* WATCH DEMO INTERACTIVE 3D CUTAWAY MODAL */}
      {demoModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="TerraLens Live 3D Corridor Demo"
          onClick={() => setDemoModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-2xl border border-[#E196A1]/35 bg-[#120E11] overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#181216]">
              <div className="flex items-center gap-2.5">
                <BrandCompassEmblem className="w-5 h-5" />
                <span className="font-mono text-[12px] text-[#E196A1]">
                  LIVE 3D CORRIDOR DEMO · {selectedPoint.id} ({selectedPoint.name})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                aria-label="Close demo"
                className="p-1.5 rounded-full hover:bg-white/10 text-white/70 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="h-[420px]">
              <CorridorCutaway3D point={selectedPoint} visibleUtilities={visibleUtilities} autoRotate hideHint />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-white/10 bg-[#141013]">
              <div className="flex flex-wrap items-center gap-1.5">
                {BHOPAL_PREVIEW_CORRIDORS.map((cor) => (
                  <button
                    key={cor.key}
                    type="button"
                    onClick={() => setSelectedCorridorKey(cor.key)}
                    className={`px-2.5 py-1 rounded-full font-mono text-[11px] border ${
                      selectedCorridorKey === cor.key
                        ? 'bg-[#E196A1] text-[#170C10] border-[#E196A1] font-semibold'
                        : 'border-white/15 text-white/70 hover:text-white'
                    }`}
                  >
                    {cor.shortLabel}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDemoModalOpen(false)}
                  className="px-4 py-1.5 rounded-full border border-white/20 text-[12px] text-white hover:border-[#E196A1]"
                >
                  Close Preview
                </button>
                <a
                  href="/bhopal"
                  className="px-4 py-1.5 rounded-full bg-gradient-to-b from-[#ECC0C7] to-[#CE7A87] text-[#170C10] text-[12px] font-semibold"
                >
                  Open Bhopal 86-Ward X-Ray →
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
