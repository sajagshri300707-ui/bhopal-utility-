'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Layers, BarChart2, Globe, Zap } from 'lucide-react';

export function TerraLensLandingFinal() {
  const router = useRouter();

  // Defer compass rose to client only — avoids SSR/client floating-point mismatch
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  return (
    <div className="relative w-full h-screen overflow-hidden bg-black font-sans">

      {/* ── LAYER 1: Full-bleed aerial photo ───────────────────────────── */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/city-aerial.jpg')" }}
      />

      {/* ── LAYER 2: Dark desaturate + depth gradient ────────────────────
           Heavy black at top-left where text lives, fades to semi-transparent
           over the city so the photo still reads on the right              */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(110deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.75) 38%, rgba(0,0,0,0.30) 65%, rgba(0,0,0,0.10) 100%)',
        }}
      />

      {/* ── LAYER 3: Pink / rose atmospheric glow (bottom-left + bottom) ─ */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 70% 55% at 0% 100%, rgba(190,30,80,0.55) 0%, transparent 70%)',
        }}
      />
      {/* Secondary softer pink bloom centre-left */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 50% 40% at 10% 85%, rgba(220,60,100,0.30) 0%, transparent 65%)',
        }}
      />
      {/* Top-right very faint pink tint to match reference */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 40% 50% at 100% 0%, rgba(180,40,80,0.18) 0%, transparent 60%)',
        }}
      />

      {/* ── LAYER 4: Subtle dark vignette around all edges ───────────────  */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          boxShadow: 'inset 0 0 160px 40px rgba(0,0,0,0.65)',
        }}
      />

      {/* ════════════════════════════════════════════════════════════════
          CONTENT
          ════════════════════════════════════════════════════════════════ */}
      <div className="relative z-10 flex flex-col h-full">

        {/* ── NAV ──────────────────────────────────────────────────────── */}
        <nav className="flex items-center justify-between px-10 pt-7 pb-0">
          {/* Logo */}
          <div className="flex items-center gap-3">
            {/* Compass-star icon */}
            <svg width="38" height="38" viewBox="0 0 38 38" fill="none">
              <circle cx="19" cy="19" r="18" stroke="#c0415a" strokeWidth="1.4" fill="none"/>
              {/* Four cardinal spikes */}
              <polygon points="19,2 21,17 19,19 17,17" fill="#e8637a"/>
              <polygon points="36,19 21,21 19,19 21,17" fill="#b03050"/>
              <polygon points="19,36 17,21 19,19 21,21" fill="#b03050"/>
              <polygon points="2,19 17,17 19,19 17,21" fill="#e8637a"/>
              {/* Diagonal half-spikes */}
              <polygon points="19,2 20.2,13 19,19 17.8,13" fill="#c0415a" opacity="0.5"/>
              <circle cx="19" cy="19" r="2.5" fill="#fff" opacity="0.9"/>
            </svg>
            <span className="text-white text-[22px] font-semibold tracking-tight">
              Terra<span className="text-[#e8637a]">lens</span>
            </span>
          </div>

          {/* Nav links */}
          <div className="hidden md:flex items-center gap-10">
            {['Explore', 'Analytics', 'Layers', 'About'].map((item) => (
              <a
                key={item}
                href="#"
                className="text-[14px] text-white/80 hover:text-white transition-colors tracking-wide"
              >
                {item}
              </a>
            ))}
          </div>

          {/* CTA */}
          <button className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#e8637a] hover:bg-[#d0506a] text-white text-[13.5px] font-medium transition-colors shadow-lg shadow-pink-900/40">
            Get Started
            <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
          </button>
        </nav>

        {/* ── HERO TEXT (vertically centred in remaining space) ────────── */}
        <div className="flex-1 flex flex-col justify-center px-10 pb-32">
          {/* Badge */}
          <div className="inline-flex items-center gap-2.5 self-start mb-7
                          px-4 py-1.5 rounded-full
                          bg-white/8 backdrop-blur-sm border border-white/15">
            <span className="w-2 h-2 rounded-full bg-[#e8637a] animate-pulse" />
            <span className="text-[12.5px] text-white/75 tracking-wide">
              Making Invisible Infrastructure Visible
            </span>
          </div>

          {/* Main headline */}
          <h1 className="text-[72px] leading-[1.0] font-extrabold text-white mb-3 tracking-tight">
            TerraLens.
          </h1>
          <h2 className="text-[62px] leading-[1.05] font-extrabold text-white mb-6 tracking-tight">
            See the{' '}
            <span
              style={{
                background: 'linear-gradient(90deg, #f07090 0%, #e8637a 50%, #c0415a 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Bigger
            </span>{' '}
            Picture.
          </h2>

          {/* Sub-copy */}
          <p className="text-[16px] text-white/65 max-w-[400px] leading-relaxed mb-10">
            Explore, analyze and understand underground infrastructure with
            next-generation geospatial intelligence.
          </p>

          {/* Buttons */}
          <div className="flex items-center gap-5">
            <button
              onClick={() => router.push('/bhopal')}
              className="flex items-center gap-2 px-7 py-3.5 rounded-full
                               bg-[#e8637a] hover:bg-[#d0506a]
                               text-white text-[14px] font-semibold
                               shadow-xl shadow-pink-900/40 transition-colors">
              Launch Bhopal X-Ray
              <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
            </button>

            <button
              onClick={() => router.push('/street-a')}
              className="flex items-center gap-3 text-white/80 hover:text-white
                               text-[14px] font-medium transition-colors">
              {/* Play circle */}
              <span className="flex items-center justify-center w-10 h-10
                               rounded-full border border-white/30 bg-white/10
                               backdrop-blur-sm">
                {/* Triangle */}
                <svg width="12" height="13" viewBox="0 0 12 13" fill="white">
                  <path d="M2 1.5l9 5-9 5V1.5z"/>
                </svg>
              </span>
              Explore Street A 3D Cutaway
            </button>
          </div>
        </div>

        {/* ── BOTTOM STATS BAR ─────────────────────────────────────────── */}
        <div className="absolute bottom-0 left-0 right-0
                        flex items-center justify-between
                        px-10 py-5
                        border-t border-white/10
                        bg-gradient-to-r from-black/60 via-black/40 to-transparent
                        backdrop-blur-[2px]">

          {/* Four stats */}
          <div className="flex items-center gap-12">
            <StatItem icon={<Layers className="w-5 h-5" />} value="5 Layers" label="Water · Power · Gas · Data · Sewer" />
            <StatItem icon={<BarChart2 className="w-5 h-5" />} value="Real-Time" label="Subsurface Insights" />
            <StatItem icon={<Globe className="w-5 h-5" />} value="86-Ward" label="Bhopal Coverage" />
            <StatItem icon={<Zap className="w-5 h-5" />} value="~70% Lower" label="Survey Cost vs Blanket GPR" />
          </div>

          {/* Scroll to explore */}
          <div className="hidden lg:flex items-center gap-3 text-white/40">
            <span className="text-[12px] tracking-widest uppercase">Scroll to explore</span>
            {/* Mouse icon */}
            <div className="w-6 h-9 rounded-full border-2 border-white/30 flex flex-col items-center pt-1.5 gap-1">
              <div className="w-1 h-2 rounded-full bg-white/50 animate-bounce" />
            </div>
          </div>
        </div>
      </div>

      {/* ── COMPASS ROSE (floats in right portion of photo) ─────────────── */}
      {mounted && (
      <div
        className="absolute"
        style={{
          /* Positioned in right half, vertically centred */
          right: '12%',
          top: '50%',
          transform: 'translateY(-50%)',
          width: '340px',
          height: '340px',
        }}
      >
        <CompassRose />
      </div>
      )}

      {/* Decorative wavy lines bottom-left (match reference) */}
      <svg
        className="absolute bottom-14 left-0 opacity-20 pointer-events-none"
        width="260" height="80" viewBox="0 0 260 80" fill="none"
      >
        {[0, 12, 24, 36].map((offset, i) => (
          <path
            key={i}
            d={`M0 ${40 + offset} Q65 ${20 + offset} 130 ${40 + offset} T260 ${40 + offset}`}
            stroke="#e8637a"
            strokeWidth="1"
            fill="none"
            opacity={1 - i * 0.2}
          />
        ))}
      </svg>
    </div>
  );
}

/* ── STAT ITEM ──────────────────────────────────────────────────────────── */
function StatItem({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="text-white/40">{icon}</div>
      <div>
        <div className="text-[14px] font-semibold text-white leading-tight">{value}</div>
        <div className="text-[11px] text-white/45 leading-tight">{label}</div>
      </div>
    </div>
  );
}

/* ── COMPASS ROSE SVG ───────────────────────────────────────────────────── */
function CompassRose() {
  const cx = 170;
  const cy = 170;
  const R = 155; // outer ring radius

  return (
    <svg
      width="340"
      height="340"
      viewBox="0 0 340 340"
      fill="none"
      className="drop-shadow-[0_0_60px_rgba(220,60,100,0.35)]"
    >
      {/* ── Outer ring ── */}
      <circle cx={cx} cy={cy} r={R} stroke="rgba(255,255,255,0.18)" strokeWidth="1" />

      {/* ── Degree tick marks ── */}
      {Array.from({ length: 72 }).map((_, i) => {
        const angle = (i * 5 * Math.PI) / 180;
        const isMajor = i % 9 === 0; // every 45°
        const isMid   = i % 3 === 0; // every 15°
        const inner   = R - (isMajor ? 16 : isMid ? 10 : 6);
        const x1 = cx + R * Math.sin(angle);
        const y1 = cy - R * Math.cos(angle);
        const x2 = cx + inner * Math.sin(angle);
        const y2 = cy - inner * Math.cos(angle);
        return (
          <line
            key={i}
            x1={x1} y1={y1} x2={x2} y2={y2}
            stroke={isMajor ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.20)'}
            strokeWidth={isMajor ? 1.5 : 0.8}
          />
        );
      })}

      {/* ── Second inner ring ── */}
      <circle cx={cx} cy={cy} r={R - 24} stroke="rgba(255,255,255,0.09)" strokeWidth="1" />

      {/* ── Cross-hair lines (N-S, E-W) ── */}
      {[0, 90, 180, 270].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <line
            key={deg}
            x1={cx} y1={cy}
            x2={cx + (R + 10) * Math.sin(rad)}
            y2={cy - (R + 10) * Math.cos(rad)}
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1"
          />
        );
      })}

      {/* ── Cardinal labels ── */}
      {[
        { label: 'N', deg: 0,   col: 'white' },
        { label: 'S', deg: 180, col: 'rgba(255,255,255,0.45)' },
        { label: 'E', deg: 90,  col: 'rgba(255,255,255,0.45)' },
        { label: 'W', deg: 270, col: 'rgba(255,255,255,0.45)' },
      ].map(({ label, deg, col }) => {
        const rad = (deg * Math.PI) / 180;
        const dist = R + 22;
        return (
          <text
            key={label}
            x={cx + dist * Math.sin(rad)}
            y={cy - dist * Math.cos(rad) + 5}
            textAnchor="middle"
            fill={col}
            fontSize="15"
            fontFamily="system-ui, sans-serif"
            fontWeight="600"
            letterSpacing="1"
          >
            {label}
          </text>
        );
      })}

      {/* ── 8-point star spikes (alternating long/short) ── */}
      {Array.from({ length: 8 }).map((_, i) => {
        const angle   = (i * 45 * Math.PI) / 180;
        const isMain  = i % 2 === 0;        // N, E, S, W
        const tipDist = isMain ? 110 : 68;  // long vs short
        const baseSep = isMain ? 7  : 4;    // half-width at base

        const tipX = cx + tipDist * Math.sin(angle);
        const tipY = cy - tipDist * Math.cos(angle);

        // Base perpendicular
        const perpAngle = angle + Math.PI / 2;
        const b1x = cx + baseSep * Math.sin(perpAngle);
        const b1y = cy - baseSep * Math.cos(perpAngle);
        const b2x = cx - baseSep * Math.sin(perpAngle);
        const b2y = cy + baseSep * Math.cos(perpAngle);

        // North and South spikes: pink; rest: dark/mid tone
        const isNorth = i === 0;
        const isSouth = i === 4;
        const fill = isNorth
          ? 'url(#pinkGrad)'
          : isSouth
          ? 'url(#darkGrad)'
          : isMain
          ? 'rgba(255,255,255,0.75)'
          : 'rgba(255,255,255,0.25)';

        return (
          <polygon
            key={i}
            points={`${tipX},${tipY} ${b1x},${b1y} ${b2x},${b2y}`}
            fill={fill}
          />
        );
      })}

      {/* ── Gradients ── */}
      <defs>
        <linearGradient id="pinkGrad" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#c0415a" />
          <stop offset="100%" stopColor="#f07090" />
        </linearGradient>
        <linearGradient id="darkGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#4a1020" />
          <stop offset="100%" stopColor="#2a0810" />
        </linearGradient>
      </defs>

      {/* ── Centre circle ── */}
      <circle cx={cx} cy={cy} r={16} fill="#1a0810" stroke="rgba(255,255,255,0.3)" strokeWidth="1" />
      <circle cx={cx} cy={cy} r={6}  fill="rgba(255,255,255,0.7)" />

      {/* ── Degree numbers at 45° intervals ── */}
      {[
        { deg: 45,  label: '45' },
        { deg: 135, label: '135' },
        { deg: 225, label: '225' },
        { deg: 315, label: '315' },
      ].map(({ deg, label }) => {
        const rad  = (deg * Math.PI) / 180;
        const dist = R - 36;
        return (
          <text
            key={label}
            x={cx + dist * Math.sin(rad)}
            y={cy - dist * Math.cos(rad) + 4}
            textAnchor="middle"
            fill="rgba(255,255,255,0.30)"
            fontSize="9"
            fontFamily="monospace"
          >
            {label}
          </text>
        );
      })}

      {/* ── Faint inner dotted ring ── */}
      <circle
        cx={cx} cy={cy} r={70}
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="1"
        strokeDasharray="3 4"
      />
    </svg>
  );
}
