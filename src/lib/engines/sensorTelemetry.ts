import type { InspectionPoint, StreetUtilityType } from '@/data/inspectionPoints';

export interface UtilitySensorMetric {
  label: string;
  value: string;
  unit?: string;
  status?: 'ok' | 'warn' | 'crit';
}

export interface UtilitySensorChannel {
  utility: StreetUtilityType;
  pipeId: string;
  sensorNodeId: string;
  protocol: string;
  samplingHz: string;
  status: 'NOMINAL' | 'WATCH' | 'ALERT';
  metrics: UtilitySensorMetric[];
}

export interface CorridorSensorSuite {
  overallHealthIndex: number;
  sensorsOnline: number;
  telemetryTimestamp: string;
  gatewayId: string;
  gpr: {
    frequencyMhz: number;
    dielectricEr: number;
    waveVelocityMns: number;
    attenuationDbM: number;
    maxPenetrationM: number;
    peakHyperbolaDb: number;
    voidWashoutPct: number;
    emFreqKhz: number;
    emSignalDbUv: number;
    inducedCurrentMa: number;
    lateralDriftM: number;
    aScanTrace: number[];
  };
  geotech: {
    soilMoisturePct: number;
    porePressureKpa: number;
    soilResistivityOhmM: number;
    corrosivityClass: 'Low' | 'Moderate' | 'Aggressive' | 'Severe';
    claySwellKpa: number;
    surfaceTempC: number;
    subsurfaceTempC: number;
    thermalDeltaC: number;
    vibrationRmsMmS: number;
    surgeEvents24h: number;
    piezometerStatus: string;
  };
  acousticDas: {
    hydrophoneDb: number;
    peakFreqHz: number;
    correlationCoherence: number;
    wallThicknessLossMm: number;
    dasStrainUe: number;
    digTamperStatus: 'CLEAR' | 'HEAVY TRAFFIC' | 'NEARBY EXCAVATION WATCH';
    spectrumBins: number[];
  };
  channels: UtilitySensorChannel[];
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededUnit(seed: number, offset: number): number {
  const x = Math.sin(seed * 0.0017 + offset * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates deterministic, physically coherent multi-modal sensory telemetry
 * calibrated to every corridor inspection point's real utilities, materials,
 * soil type, groundwater table, depth, age, and clearance violations.
 */
export function buildCorridorSensorSuite(
  point: InspectionPoint,
  options?: {
    riskScore?: number;
    eraIndex?: number;
    hasRecordedDrift?: boolean;
  }
): CorridorSensorSuite {
  const seed = hashSeed(`${point.id}:${point.chainage}:${point.streetName}`);
  const u = (idx: number) => seededUnit(seed, idx);

  const isClay = /clay|black cotton/i.test(point.soilType);
  const isSandy = /sand|granular|murram/i.test(point.soilType);
  const hasViolation = point.clearances.some((c) => !c.passed);
  const hasAbandoned = point.pipes.some((p) => p.status === 'abandoned');
  const risk = options?.riskScore ?? (hasViolation ? 86 : hasAbandoned ? 72 : 34 + Math.round(u(1) * 32));
  const era = options?.eraIndex ?? (point.pipes[0]?.installYear < 1990 ? 0 : point.pipes[0]?.installYear < 2010 ? 1 : 2);

  // 1. GPR + EM Locator
  const shallowWaterTable = point.groundwaterLevelM < 3.0;
  const dielectricEr = Number(
    (isClay ? 14.2 + u(2) * 5.8 : isSandy ? 6.8 + u(2) * 3.4 : 10.4 + u(2) * 4.2).toFixed(1)
  );
  const waveVelocityMns = Number((0.2998 / Math.sqrt(dielectricEr)).toFixed(3));
  const attenuationDbM = Number(
    (isClay ? 9.5 + u(3) * 5.5 : isSandy ? 2.4 + u(3) * 2.1 : 5.2 + u(3) * 3.0).toFixed(1)
  );
  const maxPenetrationM = Number(Math.max(2.6, 5.8 - attenuationDbM * 0.18).toFixed(2));
  const voidWashoutPct = Math.round((isClay && shallowWaterTable ? 18 : 5) + (risk > 70 ? 19 : 0) + u(4) * 14);
  const lateralDriftM = options?.hasRecordedDrift
    ? Number((0.45 + u(5) * 0.95).toFixed(2))
    : Number((u(5) * 0.18).toFixed(2));

  // Build 48-sample A-Scan radar trace from surface (0m) to bedrockDepthM
  const buriedPipes = point.pipes.filter((p) => p.depthM < 0);
  const aScanTrace: number[] = [];
  for (let i = 0; i < 48; i++) {
    const depthAtBin = (i / 47) * Math.max(4.5, point.bedrockDepthM);
    let amp = 0.08 + u(20 + i) * 0.12;
    // Surface direct wave
    if (i <= 3) amp += (4 - i) * 0.18;
    // Pavement sub-base reflection
    if (Math.abs(depthAtBin - point.strata.subBaseEndM) < 0.22) amp += 0.28;
    // Hyperbolic spikes at actual pipe crown depths
    for (const bp of buriedPipes) {
      const dist = Math.abs(depthAtBin - Math.abs(bp.depthM));
      if (dist < 0.42) {
        const materialReflectivity =
          bp.material === 'Ductile Iron' || bp.material === 'Steel' ? 0.85 : bp.material === 'Concrete' ? 0.68 : 0.42;
        amp += materialReflectivity * Math.exp(-(dist * dist) / 0.045);
      }
    }
    // Groundwater reflection
    if (Math.abs(depthAtBin - point.groundwaterLevelM) < 0.25) amp += 0.24;
    aScanTrace.push(Number(Math.min(1, amp).toFixed(2)));
  }

  // 2. Geotechnical & Hydrogeological
  const soilMoisturePct = Number(
    Math.min(44, (shallowWaterTable ? 24 : 14) + (isClay ? 9.5 : 2.5) + u(6) * 5.2).toFixed(1)
  );
  const soilResistivityOhmM = Math.round(isClay ? 12 + u(7) * 18 : isSandy ? 62 + u(7) * 48 : 28 + u(7) * 32);
  const corrosivityClass: CorridorSensorSuite['geotech']['corrosivityClass'] =
    soilResistivityOhmM < 15 ? 'Severe' : soilResistivityOhmM < 25 ? 'Aggressive' : soilResistivityOhmM < 50 ? 'Moderate' : 'Low';
  const porePressureKpa = Number(Math.max(0, (4.2 - point.groundwaterLevelM) * 9.81 + u(8) * 6.5).toFixed(1));
  const claySwellKpa = Math.round(isClay ? 115 + u(9) * 85 : 18 + u(9) * 30);
  const surfaceTempC = Number((28.4 + u(10) * 8.2).toFixed(1));
  const subsurfaceTempC = Number((21.2 + u(11) * 3.1).toFixed(1));
  const thermalDeltaC = Number(((risk >= 72 ? 1.8 : 0.3) + u(12) * 0.9).toFixed(2));
  const vibrationRmsMmS = Number((point.kind === 'crossing' ? 1.9 + u(13) * 2.2 : 0.7 + u(13) * 1.1).toFixed(2));
  const surgeEvents24h = Math.round((risk > 68 ? 4 : 0) + u(14) * 3);

  // 3. Acoustic + DAS Fiber
  const hasWater = point.pipes.some((p) => p.utility === 'water' && p.status === 'active');
  const hydrophoneDb = Number(((hasWater && risk >= 70 ? 58 : 29) + u(15) * 16).toFixed(1));
  const peakFreqHz = Math.round(hasWater && risk >= 70 ? 640 + u(16) * 520 : 120 + u(16) * 140);
  const correlationCoherence = Number((hasWater && risk >= 70 ? 0.74 + u(17) * 0.21 : 0.14 + u(17) * 0.24).toFixed(2));
  const wallThicknessLossMm = Number(((era === 0 ? 1.8 : era === 1 ? 0.7 : 0.15) + u(18) * 0.9).toFixed(2));
  const dasStrainUe = Math.round(110 + (vibrationRmsMmS * 48) + u(19) * 65);
  const digTamperStatus: CorridorSensorSuite['acousticDas']['digTamperStatus'] =
    hasViolation ? 'NEARBY EXCAVATION WATCH' : vibrationRmsMmS > 2.6 ? 'HEAVY TRAFFIC' : 'CLEAR';

  const spectrumBins: number[] = [];
  for (let i = 0; i < 24; i++) {
    const center = peakFreqHz / 65;
    const dist = Math.abs(i - center);
    const val = 0.12 + u(90 + i) * 0.16 + Math.exp(-(dist * dist) / 10) * (hydrophoneDb / 78);
    spectrumBins.push(Number(Math.min(1, val).toFixed(2)));
  }

  // 4. Per-Utility Live Telemetry Channels (every pipe utility present at this location)
  const channels: UtilitySensorChannel[] = [];
  const seenUtil = new Set<StreetUtilityType>();
  for (const pipe of point.pipes) {
    if (seenUtil.has(pipe.utility)) continue;
    seenUtil.add(pipe.utility);

    if (pipe.utility === 'water') {
      const dead = pipe.status === 'abandoned';
      const pBar = dead ? 0 : Number((pipe.diameterMm >= 280 ? 3.8 + u(31) * 0.7 : 2.2 + u(31) * 0.8 - (risk >= 75 ? 0.5 : 0)).toFixed(2));
      const vel = dead ? 0 : Number((pipe.diameterMm >= 280 ? 1.18 + u(32) * 0.45 : 0.56 + u(32) * 0.35).toFixed(2));
      const flowLs = Number((Math.PI * Math.pow(pipe.diameterMm / 2000, 2) * vel * 1000).toFixed(1));
      const chl = dead ? 0 : Number((0.28 + u(33) * 0.35).toFixed(2));
      const turb = Number((dead ? 0 : 0.45 + u(34) * 1.1).toFixed(2));
      const status = dead || pBar < 1.6 ? 'WATCH' : hydrophoneDb > 56 ? 'ALERT' : 'NOMINAL';
      channels.push({
        utility: 'water',
        pipeId: pipe.id,
        sensorNodeId: `HYD-${point.id.replace(/[^A-Z0-9]/gi, '').slice(-5)}`,
        protocol: 'NB-IoT + SCADA Ultrasonic',
        samplingHz: '20 Hz Acoustic / 1 Hz Flow',
        status,
        metrics: [
          { label: 'Line Pressure', value: `${pBar.toFixed(2)} bar`, status: dead || pBar < 1.6 ? 'warn' : 'ok' },
          { label: 'Volumetric Flow', value: `${flowLs} L/s`, unit: `${vel} m/s` },
          { label: 'Free Chlorine', value: `${chl} mg/L`, status: chl < 0.2 && !dead ? 'warn' : 'ok' },
          { label: 'Turbidity / pH', value: `${turb} NTU`, unit: `pH ${(7.1 + u(35) * 0.4).toFixed(1)}` },
          { label: 'NRW Leak Prob', value: `${dead ? 0 : Math.min(92, Math.round(risk * 0.65))}%`, status: risk >= 75 && !dead ? 'crit' : 'ok' },
        ],
      });
    } else if (pipe.utility === 'sewer') {
      const fillPct = Math.round(36 + u(41) * 38);
      const vel = Number((0.62 + u(42) * 0.55).toFixed(2));
      const h2s = Number((risk >= 70 ? 6.8 + u(43) * 9.2 : 1.4 + u(43) * 3.6).toFixed(1));
      const ch4Lel = Number((1.1 + u(44) * 3.8).toFixed(1));
      const siltMm = Math.round(18 + (era === 0 ? 48 : 12) + u(45) * 32);
      const status = h2s > 10 || fillPct > 80 ? 'ALERT' : vel < 0.65 || h2s > 5 ? 'WATCH' : 'NOMINAL';
      channels.push({
        utility: 'sewer',
        pipeId: pipe.id,
        sensorNodeId: `SWR-${point.id.replace(/[^A-Z0-9]/gi, '').slice(-5)}`,
        protocol: 'LoRaWAN Radar + Electrochemical Gas',
        samplingHz: '0.2 Hz Level / 1 Hz Gas',
        status,
        metrics: [
          { label: 'Pipe Fill Level', value: `${fillPct}%`, unit: `${vel} m/s`, status: fillPct > 78 ? 'warn' : 'ok' },
          { label: 'H₂S Crown Gas', value: `${h2s} ppm`, status: h2s > 10 ? 'crit' : h2s > 5 ? 'warn' : 'ok' },
          { label: 'Biomethane CH₄', value: `${ch4Lel}% LEL`, unit: `O₂ ${(20.1 - u(46) * 0.8).toFixed(1)}%` },
          { label: 'Invert Silt Bed', value: `${siltMm} mm`, status: siltMm > 60 ? 'warn' : 'ok' },
          { label: 'Inflow Seepage', value: `${(0.12 + u(47) * 0.45).toFixed(2)} L/s` },
        ],
      });
    } else if (pipe.utility === 'electric') {
      const kv = /33/i.test(pipe.rating) ? 33 : 11;
      const amps = Math.round((kv === 33 ? 340 : 195) * (0.45 + u(51) * 0.45));
      const sagMm = Math.round(280 + (pipe.depthM < 5.0 ? 240 : 60) + u(52) * 140);
      const pdPc = Math.round(risk >= 75 || hasViolation ? 380 + u(53) * 420 : 45 + u(53) * 110);
      const condTemp = Number((46 + (amps / 360) * 28 + u(54) * 6).toFixed(1));
      const status = hasViolation || pdPc > 500 ? 'ALERT' : condTemp > 72 || sagMm > 480 ? 'WATCH' : 'NOMINAL';
      channels.push({
        utility: 'electric',
        pipeId: pipe.id,
        sensorNodeId: `PMU-${point.id.replace(/[^A-Z0-9]/gi, '').slice(-5)}`,
        protocol: 'IEC 61850 Line-Post Optical/RF',
        samplingHz: '50 Hz Phasor / 1 Hz Sag',
        status,
        metrics: [
          { label: 'Phase Load', value: `${kv} kV · ${amps} A`, unit: `${(amps * kv * 1.732 * 0.92 / 1000).toFixed(2)} MW` },
          { label: 'Conductor Temp', value: `${condTemp} °C`, status: condTemp > 72 ? 'warn' : 'ok' },
          { label: 'Thermal Sag', value: `${sagMm} mm`, status: sagMm > 460 ? 'crit' : 'ok' },
          { label: 'Partial Discharge', value: `${pdPc} pC`, status: pdPc > 400 ? 'crit' : pdPc > 200 ? 'warn' : 'ok' },
          { label: 'EMF Flux Density', value: `${(4.2 + u(55) * 9.8).toFixed(1)} µT` },
        ],
      });
    } else if (pipe.utility === 'gas') {
      const pBar = Number((pipe.diameterMm >= 160 ? 3.85 + u(61) * 0.25 : 0.85 + u(61) * 0.35).toFixed(2));
      const flowScmh = Math.round(90 + u(62) * 195);
      const ch4Ppm = Math.round(risk >= 75 ? 45 + u(63) * 85 : 2 + u(63) * 12);
      const cpMv = Math.round(-920 + u(64) * 160);
      const mercaptan = Number((4.8 + u(65) * 1.4).toFixed(1));
      const status = ch4Ppm > 80 ? 'ALERT' : cpMv > -820 || ch4Ppm > 35 ? 'WATCH' : 'NOMINAL';
      channels.push({
        utility: 'gas',
        pipeId: pipe.id,
        sensorNodeId: `CGD-${point.id.replace(/[^A-Z0-9]/gi, '').slice(-5)}`,
        protocol: 'ATEX Zone-1 LoRa + CP Logger',
        samplingHz: '1 Hz Methane / 0.1 Hz Pressure',
        status,
        metrics: [
          { label: 'Regulated Pressure', value: `${pBar.toFixed(2)} bar`, unit: `${flowScmh} SCM/hr` },
          { label: 'CH₄ Surface Sniffer', value: `${ch4Ppm} ppm`, status: ch4Ppm > 60 ? 'crit' : ch4Ppm > 25 ? 'warn' : 'ok' },
          { label: 'CP Potential (CSE)', value: `${cpMv} mV`, status: cpMv > -850 ? 'warn' : 'ok' },
          { label: 'Odorant Mercaptan', value: `${mercaptan} mg/m³` },
          { label: 'Sleeve Integrity', value: 'EF Weld Sealed' },
        ],
      });
    } else {
      // Telecom ADSS / Duct OFC
      const litPct = Math.round(48 + u(71) * 44);
      const otdrDbKm = Number((0.21 + (hasViolation ? 0.14 : 0) + u(72) * 0.08).toFixed(2));
      const spliceDb = Number((0.04 + u(73) * 0.11).toFixed(2));
      const swayDeg = Number((0.4 + u(74) * 1.9).toFixed(1));
      const status = hasViolation ? 'WATCH' : otdrDbKm > 0.32 ? 'WATCH' : 'NOMINAL';
      channels.push({
        utility: 'data',
        pipeId: pipe.id,
        sensorNodeId: `OTDR-${point.id.replace(/[^A-Z0-9]/gi, '').slice(-5)}`,
        protocol: '1550 nm Live OTDR + DAS Interrogation',
        samplingHz: '1 kHz DAS / Continuous OTDR',
        status,
        metrics: [
          { label: 'Optical Utilization', value: `${litPct}% Lit`, unit: pipe.rating },
          { label: 'OTDR Attenuation', value: `${otdrDbKm} dB/km`, status: otdrDbKm > 0.32 ? 'warn' : 'ok' },
          { label: 'Closure Splice Loss', value: `${spliceDb} dB` },
          { label: 'Messenger Sway', value: `±${swayDeg}°`, status: swayDeg > 1.8 ? 'warn' : 'ok' },
          { label: 'DAS Fiber Coupling', value: 'Online (99.4%)' },
        ],
      });
    }
  }

  const alertPenalty = channels.filter((c) => c.status === 'ALERT').length * 14 + channels.filter((c) => c.status === 'WATCH').length * 6;
  const overallHealthIndex = Math.max(22, Math.min(98, 96 - Math.round(risk * 0.38) - alertPenalty));
  const sensorsOnline = 14 + channels.length * 4;

  return {
    overallHealthIndex,
    sensorsOnline,
    telemetryTimestamp: 'LIVE SYNC · 2026-12-07 00:07 IST',
    gatewayId: `GW-BPL-${point.id.slice(-3).toUpperCase()}`,
    gpr: {
      frequencyMhz: point.bedrockDepthM > 4.0 ? 250 : 400,
      dielectricEr,
      waveVelocityMns,
      attenuationDbM,
      maxPenetrationM,
      peakHyperbolaDb: Number((-18 - u(75) * 14).toFixed(1)),
      voidWashoutPct,
      emFreqKhz: era === 0 ? 8.19 : 33,
      emSignalDbUv: Math.round(68 + u(76) * 26),
      inducedCurrentMa: Number((18 + u(77) * 44).toFixed(1)),
      lateralDriftM,
      aScanTrace,
    },
    geotech: {
      soilMoisturePct,
      porePressureKpa,
      soilResistivityOhmM,
      corrosivityClass,
      claySwellKpa,
      surfaceTempC,
      subsurfaceTempC,
      thermalDeltaC,
      vibrationRmsMmS,
      surgeEvents24h,
      piezometerStatus: shallowWaterTable ? 'Submerged Horizon Active' : 'Vadose Equilibrium',
    },
    acousticDas: {
      hydrophoneDb,
      peakFreqHz,
      correlationCoherence,
      wallThicknessLossMm,
      dasStrainUe,
      digTamperStatus,
      spectrumBins,
    },
    channels,
  };
}
